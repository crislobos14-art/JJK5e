/**
 * JJK5e emulator: a Foundry-like world in Node that loads EVERY esmodule listed in module.json, in manifest order,
 * inside one shared realm, with a jsdom DOM. Built on tests/harness/foundry-mock.mjs (documents, hooks, dice, settings).
 *
 * What it adds over the test harness:
 *  - all 17 esmodules boot together (the harness only runs scripts/jjk5e.js), so load order and hook collisions show;
 *  - version profiles: Foundry 14 + dnd5e 6.1 (the module's real target) or Foundry 13 + dnd5e 5.3 (the harness default);
 *  - Midi-QOL on or off, GM or player, other modules marked active;
 *  - a per-module load report: errors, console errors, hooks each script registered.
 *
 * It is still NOT Foundry: no canvas, no real sheets, no real dnd5e DataModels. Use it for the module's own logic,
 * hook wiring and DOM it builds; confirm anything about rendering or dnd5e internals in Foundry.
 *
 * Needs Node 22 with --experimental-vm-modules, and jsdom in node_modules (npm install --no-save jsdom@26.1.0).
 */
import fs from "node:fs";
import { installPermissions } from "./permissions.mjs";
import { AsyncLocalStorage } from "node:async_hooks";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { createEnv } from "../../tests/harness/foundry-mock.mjs";
import { installDnd5e } from "./dnd5e-lite.mjs";
import { installFoundryExtra } from "./foundry-extra.mjs";
import { installWorldDocuments } from "./extras.mjs";
import { installAdvancement } from "./advancement.mjs";
import { installMidi } from "./midi-lite.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, "module.json"), "utf8"));

/** Version profiles. "v14" is what module.json requires; "v13" is what the test harness reports. */
export const PROFILES = {
  v14: { generation: 14, foundry: MANIFEST.compatibility.verified, dnd5e: dnd5eVerified() },
  v13: { generation: 13, foundry: "13.351", dnd5e: "5.3.3" }
};

function dataVersion() {
  return fs.readFileSync(path.join(ROOT, "scripts/jjk5e.js"), "utf8").match(/^const DATA_VERSION = "([^"]+)"/m)?.[1];
}

function dnd5eVerified() {
  return MANIFEST.relationships?.systems?.find((s) => s.id === "dnd5e")?.compatibility?.verified ?? "6.1.2";
}

/** DOM globals copied from jsdom into the world. */
const DOM_GLOBALS = ["window", "document", "navigator", "HTMLElement", "Element", "Node", "NodeList", "Text", "DocumentFragment",
  "HTMLInputElement", "HTMLSelectElement", "HTMLButtonElement", "HTMLTemplateElement", "Event", "CustomEvent", "KeyboardEvent",
  "MouseEvent", "PointerEvent", "FocusEvent", "InputEvent", "MutationObserver", "getComputedStyle", "DOMParser", "CSS", "FormData",
  "localStorage", "sessionStorage", "matchMedia"];

/**
 * Build a world.
 * @param {object} o
 * @param {"v14"|"v13"} [o.profile="v14"]
 * @param {boolean} [o.midi=true]           Midi-QOL (and DAE) active.
 * @param {"gm"|"player"} [o.user="gm"]
 * @param {string[]} [o.modules=[]]         Extra module ids to mark active (their APIs are NOT emulated).
 * @param {string} [o.lang="en"]
 * @param {object} [o.settings]             jjk5e setting overrides, as in createEnv.
 * @param {string[]} [o.only]               Load only these esmodules (paths as in module.json); default: all.
 * @param {boolean} [o.dnd5e=true]          Install dnd5e-lite (activities, rolls, damage, rests, conditions). false = bare harness.
 * @param {boolean} [o.randomDice=false]    Unscripted dice roll at random (default: each die gives its average, rounded up).
 * @param {(env) => void} [o.onEnv]       Called before any esmodule loads (instrumentation, e.g. tools/emulator/audit.mjs).
 * @param {(rel, src) => string} [o.transform]  Rewrites a script's source in memory before it loads (try a fix without editing files).
 * @param {boolean} [o.firstRun=false]      Run the first-start world import (tables, macros and creatures). Off by default, as in the tests.
 */
export async function createWorld({ profile = "v14", midi = true, user = "gm", gmClient = false, modules = [], lang = "en", settings = {}, only, firstRun = false, dnd5e = true, randomDice = false, onEnv, transform } = {}) {
  const prof = PROFILES[profile];
  if (!prof) throw new Error(`Unknown profile "${profile}". Use: ${Object.keys(PROFILES).join(", ")}`);

  const imported = firstRun ? { creatureVersion: 0 } : { importedVersion: dataVersion(), lastSeenVersion: MANIFEST.version, creatureVersion: Infinity };
  const env = createEnv({ settings: { ...imported, ...settings }, load: false });
  const { context: ctx, game } = env;

  env.randomDice = randomDice;
  env.strictRolls = true;
  if (dnd5e) {
    env.dnd5e = installDnd5e(env);
    Object.assign(env, { documents: installWorldDocuments(env) });
    env.foundryExtra = installFoundryExtra(env, { ROOT, MANIFEST });
    env.advancement = installAdvancement(env);
  }

  // Version profile.
  game.release = { generation: prof.generation, version: prof.foundry };
  game.version = prof.foundry;
  game.system.version = prof.dnd5e;
  // dnd5e 6 has the turns of the bearer and of the source as ends of an effect (config.mjs).
  if (dnd5e && prof.generation >= 14) env.context.CONFIG.DND5E.pseudoExpiryEvents = { sourceStart: "Source's turn start", sourceEnd: "Source's turn end", targetStart: "Target's turn start", targetEnd: "Target's turn end" };
  game.i18n.lang = lang;
  // Real translations from lang/<lang>.json (English fills gaps), so chat cards read as in Foundry.
  const dict = { ...flatLang("en"), ...(lang === "en" ? {} : flatLang(lang)) };
  game.i18n.has = (k) => k in dict;
  game.i18n.localize = (k) => dict[k] ?? k;
  game.i18n.format = (k, data = {}) => String(dict[k] ?? k).replace(/\{(\w+)\}/g, (m, n) => (n in data ? String(data[n]) : m));
  const entry = game.modules.get("jjk5e");
  Object.assign(entry, { version: MANIFEST.version, title: MANIFEST.title, relationships: MANIFEST.relationships });

  // Modules. Required modules count as installed (their APIs are NOT emulated), as at a real table.
  for (const r of MANIFEST.relationships?.requires ?? []) if (!game.modules.has(r.id)) game.modules.set(r.id, { id: r.id, active: true, title: r.id, version: r.compatibility?.verified ?? r.compatibility?.minimum });
  game.modules.get("midi-qol").active = midi;
  game.modules.get("dae").active = midi;
  // Midi-QOL replaces the activity classes and defines MidiQOL at a real table; only when it is active.
  if (dnd5e && midi) env.midi = installMidi(env);
  for (const id of modules) game.modules.set(id, { id, active: true, title: id });

  // User.
  if (user === "player") {
    const gm = game.user;
    const player = { id: "p1", isGM: false, isSelf: true, active: true, name: "Player", targets: new Set(), character: null, can: () => false };
    game.user = player;
    game.users.set(player.id, player);
    // The GM is online: queries (CONFIG.queries) run as the GM, as Foundry's User#query does.
    game.users.activeGM = { ...gm, isSelf: false, async query(key, payload) {
      game.user = { ...gm, isSelf: true, targets: player.targets };
      try { return await ctx.CONFIG.queries[key]?.(payload, { user: player }); } finally { game.user = player; }
    } };
  }

  // gmClient: the GM's own client also hears what a player's client writes, and answers its queries. The same handlers run a
  // second time as the GM, with the player's id as the author; whatever they await goes on as the GM (AsyncLocalStorage).
  env.documents?.hotbar(game.user);
  if (user === "player" && gmClient) {
    const client = new AsyncLocalStorage(), player = game.user, gm = { ...game.users.activeGM, isGM: true, targets: new Set() };
    Object.defineProperty(gm, "isSelf", { get: () => client.getStore() === "gm" });
    gm.query = (key, payload) => client.run("gm", async () => ctx.CONFIG.queries[key]?.(payload, { user: player }));
    Object.defineProperty(game, "user", { configurable: true, get: () => (client.getStore() === "gm" ? gm : player), set() {} });
    game.users.activeGM = gm; game.users.set(gm.id, gm);
    // What Midi-QOL and DAE send to the GM's client (their socket) runs there, hooks included; a save rolls on the client of its owner.
    env.asGM = (fn) => client.run("gm", fn);
    const both = /^(create|update|delete)[A-Z]|^combat(Start|Turn|Round|TurnChange)/, on = env.Hooks.on;
    env.Hooks.on = env.Hooks.once = (name, fn) => on(name, !both.test(name) ? fn : (...args) => {
      const own = fn(...args), other = client.run(client.getStore() === "gm" ? "player" : "gm", () => fn(...args));
      return own?.then || other?.then ? Promise.all([own, other]) : own;
    });
  }

  // Two clients: what a player does not own, only the GM can write.
  if (dnd5e && user === "player" && gmClient && process.env.JJK_FREE !== "1") env.permissions = installPermissions(env);

  // DOM.
  const dom = new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>", { pretendToBeVisual: true, url: "http://localhost/game" });
  for (const k of DOM_GLOBALS) if (dom.window[k] !== undefined) ctx[k] = typeof dom.window[k] === "function" && /^[a-z]/.test(k) ? dom.window[k].bind(dom.window) : dom.window[k];
  const matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  dom.window.matchMedia ??= matchMedia;
  ctx.matchMedia = dom.window.matchMedia;
  // fetch("modules/jjk5e/<path>") reads the file from this checkout, as Foundry would serve it.
  ctx.fetch = async (url) => {
    const rel = String(url).replace(/^.*?modules\/jjk5e\//, "");
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) return { ok: false, status: 404, json: async () => null, text: async () => "" };
    const body = fs.readFileSync(file, "utf8");
    return { ok: true, status: 200, json: async () => JSON.parse(body), text: async () => body };
  };
  ctx.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 0);
  ctx.cancelAnimationFrame = () => {};
  ctx.queueMicrotask = queueMicrotask;
  ctx.URL = URL;
  ctx.TextEncoder = TextEncoder;
  ctx.crypto = globalThis.crypto;
  ctx.performance = performance;
  ctx.AbortController = AbortController;

  // Capture console errors and warnings per module.
  const log = [];
  let loading = null;
  ctx.console = {
    ...console,
    log: () => {}, info: () => {}, debug: () => {},
    warn: (...a) => log.push({ level: "warn", module: loading, text: a.map(String).join(" ") }),
    error: (...a) => log.push({ level: "error", module: loading, text: a.map((x) => x?.stack ?? String(x)).join(" ") })
  };

  // Load esmodules in manifest order, sharing one module graph.
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file);
    const source = fs.readFileSync(file, "utf8");
    const mod = new vm.SourceTextModule(transform ? transform(path.relative(ROOT, file), source) : source, { context: ctx, identifier: file,
      initializeImportMeta(meta) { meta.url = `file://${file}`; },
      importModuleDynamically: async (spec) => { const m = load(path.resolve(path.dirname(file), spec)); if (m.status === "unlinked") await m.link(linker); if (m.status === "linked") await m.evaluate(); return m; } });
    cache.set(file, mod);
    return mod;
  };
  const linker = (spec, ref) => {
    if (!spec.startsWith(".")) throw new Error(`Bare import "${spec}" in ${path.relative(ROOT, ref.identifier)} is not emulated`);
    return load(path.resolve(path.dirname(ref.identifier), spec));
  };

  onEnv?.(env);
  const report = [];
  const files = (only ?? MANIFEST.esmodules);
  for (const rel of files) {
    const before = hookCounts(env.hooks);
    const logBefore = log.length;
    loading = rel;
    let error = null;
    try {
      const mod = load(path.join(ROOT, rel));
      if (mod.status === "unlinked") await mod.link(linker);
      if (mod.status === "linked") await mod.evaluate();
    } catch (e) { error = e?.stack ?? String(e); }
    report.push({ module: rel, error, hooks: hookDiff(before, hookCounts(env.hooks)), log: log.slice(logBefore) });
  }

  // Lifecycle.
  const lifecycle = [];
  for (const h of ["init", "i18nInit", "setup", "ready"]) {
    loading = `hook:${h}`;
    const errBefore = env.errors.length, logBefore = log.length;
    await env.Hooks.run(h);
    await env.settle();
    lifecycle.push({ hook: h, errors: env.errors.slice(errBefore).map((e) => e?.stack ?? String(e)), log: log.slice(logBefore) });
  }
  loading = "runtime";

  // A few items call creatures of dnd5e's own monsters pack, which is not here: a plain creature takes the place of each one.
  const find = env.context.fromUuid, creatures = new Map();
  env.context.fromUuid = async (uuid, ...rest) => {
    const found = await find(uuid, ...rest);
    if (found || !/^Compendium\.dnd5e\.monsters\.Actor\./.test(uuid ?? "")) return found;
    if (!creatures.has(uuid)) creatures.set(uuid, env.addActor({ name: "dnd5e creature", type: "npc", system: { details: { cr: 1 }, attributes: { hp: { value: 20, max: 20 }, ac: { flat: 12, value: 12 } } } }));
    return creatures.get(uuid);
  };

  return Object.assign(env, { profile: prof, dom, window: dom.window, document: dom.window.document, log, report, lifecycle,
    api: entry.api, modulesLoaded: cache.size,
    /** Free the DOM (jsdom window). The world is unusable afterwards. */
    dispose() { try { dom.window.close(); } catch { /* already closed */ } },
    /** True when no module or lifecycle hook threw and nothing logged an error. */
    get healthy() {
      return report.every((r) => !r.error && !r.log.some((l) => l.level === "error"))
        && lifecycle.every((l) => !l.errors.length && !l.log.some((x) => x.level === "error"));
    } });
}

function flatLang(lang) {
  const file = path.join(ROOT, "lang", `${lang}.json`);
  if (!fs.existsSync(file)) return {};
  const out = {};
  const walk = (o, pre) => { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}.${k}` : k; if (v && typeof v === "object") walk(v, key); else out[key] = v; } };
  walk(JSON.parse(fs.readFileSync(file, "utf8")), "");
  return out;
}

function hookCounts(hooks) { return new Map([...hooks].map(([k, v]) => [k, v.length])); }
function hookDiff(a, b) {
  const out = {};
  for (const [k, n] of b) if (n > (a.get(k) ?? 0)) out[k] = n - (a.get(k) ?? 0);
  return out;
}

/** Item documents from data/<pack>.json, by name. */
export function findSource(name) {
  const want = String(name).toLowerCase();
  for (const pack of MANIFEST.packs.filter((p) => p.type === "Item")) {
    const file = path.join(ROOT, "data", `${pack.name}.json`);
    if (!fs.existsSync(file)) continue;
    const doc = JSON.parse(fs.readFileSync(file, "utf8")).documents.find((d) => d.name.toLowerCase() === want);
    if (doc) return { pack: pack.name, doc: structuredClone(doc) };
  }
  return null;
}

/** A level-20 test sorcerer with a Cursed Energy pool and the given items (names from data/*.json or item data). */
export function addCharacter(world, { name = "Tester", level = 20, ce = 200, items = [], flags = {}, system = {} } = {}) {
  const docs = items.map((i) => {
    if (typeof i !== "string") return i;
    const src = findSource(i);
    if (!src) throw new Error(`No item named "${i}" in data/*.json`);
    return src.doc;
  });
  const technique = docs.find((d) => d.flags?.jjk5e?.technique)?.flags.jjk5e.technique;
  return world.addActor({ name, type: "character",
    system: structuredClone({ abilities: { str: { value: 16 }, dex: { value: 16 }, con: { value: 16 }, int: { value: 12 }, wis: { value: 20 }, cha: { value: 18 } },
      attributes: { prof: 2 + Math.ceil(level / 4), spellcasting: "wis", hp: { value: 150, max: 150 } }, details: { level }, ...system }),
    flags: { jjk5e: { ...(technique ? { technique } : {}), ...(flags.jjk5e ?? {}) }, ...flags },
    items: [...docs, { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } },
      system: { uses: { max: String(ce), spent: 0, recovery: [{ period: "lr", type: "recoverAll" }] } } }] });
}

/** Cursed Energy left on an actor's pool. */
export function ceOf(actor) {
  const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool);
  if (!pool) return null;
  const max = Number(pool.system.uses?.max) || 0;
  return { value: max - (Number(pool.system.uses?.spent) || 0), max };
}

function updateSource(changes) {
  for (const [p, v] of Object.entries(changes ?? {})) {
    const keys = p.split(".");
    let node = this;
    for (const k of keys.slice(0, -1)) node = node[k] ??= {};
    node[keys.at(-1)] = v;
  }
  return changes;
}

/**
 * Use one activity. With dnd5e-lite this is the real dnd5e 6 path: activity.use() → preUseActivity → consume()
 * (preActivityConsumption, activityConsumption, postActivityConsumption, wrapped by the module's libWrapper adapters)
 * → usage card → postUseActivity. Then, with `roll: true`, the card's buttons: attack, damage or healing.
 * Without dnd5e-lite it fires the three hooks by hand, as tests/smoke does.
 * Returns what changed: CE, HP, chat cards, notifications, errors, effects, and whether a gate cancelled the use.
 */
export async function useActivity(world, actor, itemName, activityName, { scaling = 0, dice = [], answers = [], roll = false, target = null, pick = null } = {}) {
  const item = actor.items.find((i) => i.name.toLowerCase() === String(itemName).toLowerCase());
  if (!item) throw new Error(`${actor.name} has no item "${itemName}"`);
  const all = [...(item.system.activities?.values?.() ?? Object.values(item.system.activities ?? {}))];
  if (!all.length) throw new Error(`"${item.name}" has no activities`);
  const activity = pick ? all.find((a) => (a._id ?? a.id) === pick) : activityName ? all.find((a) => a.name?.toLowerCase().includes(String(activityName).toLowerCase())) : all[0];
  if (!activity) throw new Error(`"${item.name}" has no activity matching "${activityName}". Options: ${all.map((a) => a.name).join(" | ")}`);

  world.dice.push(...dice);
  world.prompts.push(...answers);
  if (world.foundryExtra) {
    if (!actor.getActiveTokens().length) world.foundryExtra.placeToken(actor);
    world.foundryExtra.target(...(target ? [target] : []));
  } else if (target) world.game.user.targets = new Set([{ actor: target, document: { actor: target } }]);
  const mark = { chat: world.chat.length, notes: world.notes.length, errors: world.errors.length, log: world.log.length };
  const ceBefore = ceOf(actor), hpBefore = hpOf(target ?? actor);
  let cancelled = false, threw = null, workflow = null;
  const rolls = [];
  try {
    if (typeof activity.use === "function") {
      const result = await activity.use({ scaling }, { configure: false }, {});
      cancelled = !result;
      workflow = result?.workflow ?? null;
      if (!cancelled && roll && !workflow) {
        let isCritical = false;
        if (typeof activity.rollAttack === "function") {
          const [attack] = (await activity.rollAttack({}, { configure: false })) ?? [];
          if (attack) { rolls.push(attack); isCritical = !!attack.isCritical; }
        }
        if (activity.damage?.parts?.length || activity.healing) rolls.push(...(await activity.rollDamage({ scaling, isCritical }, { configure: false })) ?? []);
        const dmg = rolls.filter((r) => r.options?.type !== undefined && !("isSuccess" in r && r.dice?.[0]?.faces === 20 && r.formula.includes("d20")));
        if (target && dmg.length) await target.applyDamage(dmg.map((r) => ({ value: r.total, type: r.options.type || "none" })));
      }
    } else {
      const act = { ...structuredClone(activity), id: activity._id, item, actor, uuid: `${item.uuid}.Activity.${activity._id}`, updateSource };
      const usage = { scaling };
      if (world.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}) === false) cancelled = true;
      else { world.Hooks.call("dnd5e.preActivityConsumption", act, usage, {}); await world.Hooks.run("dnd5e.postUseActivity", act, usage, { message: null }); }
    }
    await world.settle();
  } catch (e) { threw = e?.stack ?? String(e); }
  return {
    item: item.name, activity: activity.name, type: activity.type, cancelled,
    saveDC: activity.save?.dc?.value, attackBonus: activity.attackBonus,
    ceBefore, ceAfter: ceOf(actor), hpBefore, hpAfter: hpOf(target ?? actor),
    rolls: rolls.map((r) => ({ formula: r.formula, total: r.total, type: r.options?.type })),
    chat: world.chat.slice(mark.chat).map(cardText),
    notifications: world.notes.slice(mark.notes),
    errors: [threw, ...world.errors.slice(mark.errors).map((e) => e?.stack ?? String(e)), ...world.log.slice(mark.log).filter((l) => l.level === "error").map((l) => l.text)].filter(Boolean),
    effects: [...actor.effects].map((e) => e.name),
    targetEffects: target ? [...target.effects].map((e) => e.name) : [],
    workflow: workflow ? summarizeWorkflow(workflow) : null
  };
}

/** What a Midi workflow did, for reports. */
export function summarizeWorkflow(w) {
  const names = (set) => (set?.documents ?? []).map((d) => d.name);
  return { outcome: w.outcome ?? (w.aborted ? "aborted" : "completed"), state: w.nameForState(w.currentAction), aborted: w.aborted,
    attack: w.attackRoll ? { formula: w.attackRoll.formula, total: w.attackRoll.total, critical: w.isCritical, fumble: w.isFumble } : null,
    damage: w.damageRolls.map((r) => ({ formula: r.formula, total: r.total, type: r.options?.type })),
    targets: names(w.targets), hit: names(w.hitTargets), saved: names(w.saves), failed: names(w.failedSaves),
    damageList: w.damageList.map((e) => ({ target: e.actorUuid, oldHP: e.oldHP, newHP: e.newHP, total: e.totalDamage })),
    transitions: w.stateTransitionCount, cancelledBy: [...new Set(w.cancelledBy ?? [])],
    rollComplete: w.log.filter((h) => h === "midi-qol.RollComplete").length, completed: w.nameForState(w.currentAction) === "Completed",
    triggered: w.triggered ?? null, wantsTrigger: !!w.activity?.midiProperties?.triggeredActivityId, hooks: w.log };
}

function hpOf(actor) { const hp = actor?.system?.attributes?.hp; return hp ? { value: hp.value, max: hp.max, temp: hp.temp } : null; }

/** A plain target dummy (NPC) for attacks, saves and damage. */
export function addTarget(world, { name = "Dummy", hp = 100, ac = 13, traits = {} } = {}) {
  return world.addActor({ name, type: "npc", system: { details: { cr: 5 }, attributes: { hp: { value: hp, max: hp }, ac: { flat: ac, value: ac } },
    traits: Object.fromEntries(Object.entries(traits).map(([k, v]) => [k, { value: v }])) } });
}

function cardText(m) {
  const html = String(m?.content ?? m?.flavor ?? "").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<(\/?)(p|div|li|br|h\d)\b/g, " <$1$2");
  const text = html.replace(/<[^>]+>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/\s+/g, " ").trim();
  return { text: text.slice(0, 400), roll: m?.roll?.total };
}

/**
 * Write an HTML page with every chat card of the world, after the module's renderChatMessageHTML hooks ran on it,
 * styled with the module's real CSS (Sealed Ink). Open it in any browser. Returns the file path.
 */
export function writeChatPreview(world, outFile, { title = "JJK5e emulator — chat" } = {}) {
  const doc = world.document;
  const log = doc.createElement("ol");
  log.id = "chat-log";
  log.className = "chat-log";
  doc.body.append(log);
  world.chat.forEach((m, i) => {
    const message = { id: `msg${i}`, content: m.content ?? "", flavor: m.flavor ?? "", flags: m.flags ?? {}, speaker: m.speaker ?? {},
      rolls: m.roll ? [m.roll] : [], author: world.game.user, isAuthor: true, isOwner: true, visible: true, whisper: m.whisper ?? [],
      getFlag(s, k) { return this.flags?.[s]?.[k]; } };
    const li = doc.createElement("li");
    li.className = "chat-message message flexcol";
    li.dataset.messageId = message.id;
    li.innerHTML = `<header class="message-header flexrow"><h4 class="message-sender">${message.speaker.alias ?? "JJK5e"}</h4></header>`
      + (message.flavor ? `<span class="flavor-text">${message.flavor}</span>` : "")
      + `<div class="message-content">${message.content}${m.roll ? `<div class="dice-roll"><h4 class="dice-total">${m.roll.total}</h4></div>` : ""}</div>`;
    log.append(li);
    try { world.Hooks.callAll("renderChatMessageHTML", message, li, {}); } catch (e) { world.errors.push(e); }
  });
  const rel = (p) => path.relative(path.dirname(path.resolve(outFile)), path.join(ROOT, p)).split(path.sep).join("/");
  const css = MANIFEST.styles.map((s) => `<link rel="stylesheet" href="${rel(s)}">`).join("\n");
  const page = `<!DOCTYPE html><html lang="${world.game.i18n.lang}"><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>/* Stand-in for Foundry's core chat CSS. :where() keeps it below the module's own rules. */
body{background:#1b1622;margin:0;padding:16px;font-family:Signika,system-ui,sans-serif;color:#ddd}
#chat-log{list-style:none;margin:0 auto;padding:0;max-width:340px;display:flex;flex-direction:column;gap:8px}
:where(.chat-message){background:#e9e3d6;color:#191813;border-radius:4px;padding:6px 8px;border:1px solid #444}
.emu-note{max-width:340px;margin:0 auto 12px;font-size:12px;opacity:.7}</style>
${css}</head>
<body><p class="emu-note">${title} · Foundry ${world.profile.foundry} · dnd5e ${world.profile.dnd5e} · ${world.chat.length} cards. Emulated: Foundry's own chat CSS is approximated.</p>
${log.outerHTML}</body></html>`;
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, page);
  log.remove();
  return path.resolve(outFile);
}
