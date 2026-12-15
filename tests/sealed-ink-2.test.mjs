// Sealed Ink 2.0: client preferences, status chips, availability reasons, ordering and recent uses.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VISUAL_PREFS, applyVisualPrefs, readPref, registerVisualPrefs, resetVisualPrefs, LEGACY_VISUAL_KEYS } from "../scripts/sealed-ink-prefs.mjs";
import { statusChips, renderStatusStrip } from "../scripts/sealed-ink-status.mjs";
import { REASONS, reasonInfo, sortRows, recentKeys, recordRecent, RECENT_LIMIT, rowKey } from "../scripts/sealed-ink-spellbook2.mjs";
import { contrast, tokenValues, CONTRAST_PAIRS } from "../tools/audit-sealed-ink.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

function settingsStub(values = {}) {
  const store = new Map(Object.entries(values).map(([k, v]) => [`jjk5e.${k}`, v]));
  const registry = new Map();
  return {
    store, registry,
    register(mod, key, cfg) { registry.set(`${mod}.${key}`, { ...cfg, key }); if (!store.has(`${mod}.${key}`)) store.set(`${mod}.${key}`, cfg.default); },
    registerMenu(mod, key, cfg) { registry.set(`menu:${key}`, cfg); },
    get(mod, key) { if (!registry.has(`${mod}.${key}`) && !store.has(`${mod}.${key}`)) throw new Error("not registered"); return store.get(`${mod}.${key}`); },
    async set(mod, key, v) { store.set(`${mod}.${key}`, v); return v; },
    get settings() { return registry; }
  };
}

test("visual preferences are client-scoped, never world, and write nothing but <body> attributes", () => {
  const settings = settingsStub();
  registerVisualPrefs(settings);
  for (const key of Object.keys(VISUAL_PREFS)) {
    const cfg = settings.registry.get(`jjk5e.${key}`);
    assert.equal(cfg.scope, "client", key);
    assert.equal(cfg.config, true, key);
  }
  assert.ok(settings.registry.get("menu:resetVisualPrefs"), "reset entry in module settings");
  const body = { dataset: {} };
  settings.store.set("jjk5e.sheetDensity", "compact");
  settings.store.set("jjk5e.sheetContrast", "high");
  settings.store.set("jjk5e.sheetShowCosts", false);
  settings.store.set("jjk5e.sheetMotion", "off");
  applyVisualPrefs(body, settings);
  assert.equal(body.dataset.jjkSiDensity, "compact");
  assert.equal(body.dataset.jjkSiContrast, "high");
  assert.equal(body.dataset.jjkSiCosts, "false");
  assert.equal(body.dataset.jjkSiMotion, "off");
});

test("an invalid stored value falls back to the default", () => {
  const settings = settingsStub({ sheetDensity: "huge", sheetShowBlocked: "yes" });
  assert.equal(readPref("sheetDensity", settings), "normal");
  assert.equal(readPref("sheetShowBlocked", settings), true);
  assert.equal(readPref("sheetSpellSort", { get() { throw new Error("x"); } }), "level");
});

test("reset returns every client visual key (new and legacy) to its default and keeps favourites", async () => {
  const settings = settingsStub();
  registerVisualPrefs(settings);
  for (const key of LEGACY_VISUAL_KEYS) settings.register("jjk5e", key, { scope: "client", default: "inherit" });
  settings.register("jjk5e", "sealedFavorites", { scope: "client", default: [] });
  settings.register("jjk5e", "worldThing", { scope: "world", default: 1 });
  settings.store.set("jjk5e.sheetDensity", "spacious");
  settings.store.set("jjk5e.sheetDesign", "sealed");
  settings.store.set("jjk5e.sealedFavorites", ["a"]);
  settings.store.set("jjk5e.worldThing", 7);
  const done = await resetVisualPrefs(settings);
  assert.equal(settings.store.get("jjk5e.sheetDensity"), "normal");
  assert.equal(settings.store.get("jjk5e.sheetDesign"), "inherit");
  assert.deepEqual(settings.store.get("jjk5e.sealedFavorites"), ["a"], "favourites are not visual preferences");
  assert.equal(settings.store.get("jjk5e.worldThing"), 7, "world settings untouched");
  assert.ok(done.includes("sheetDensity") && done.includes("sheetDesign") && !done.includes("worldThing"));
});

test("every token text pair meets WCAG AA", () => {
  const tokens = tokenValues(readFileSync(new URL("../styles/sealed-ink-tokens.css", import.meta.url), "utf8"));
  for (const [fg, bg, min] of CONTRAST_PAIRS) {
    assert.ok(tokens[fg] && tokens[bg], `${fg}/${bg} defined`);
    assert.ok(contrast(tokens[fg], tokens[bg]) >= min, `${fg} on ${bg}: ${contrast(tokens[fg], tokens[bg]).toFixed(2)} < ${min}`);
  }
  const manifest = JSON.parse(readFileSync(new URL("../module.json", import.meta.url), "utf8"));
  assert.ok(manifest.styles.indexOf("styles/sealed-ink-tokens.css") < manifest.styles.indexOf("styles/sealed-ink.css"));
  assert.ok(manifest.styles.indexOf("styles/sealed-ink-2.css") > manifest.styles.indexOf("styles/sealed-ink.css"));
  assert.ok(manifest.esmodules.includes("scripts/sealed-ink-prefs.mjs"));
});

test("status chips show only what the native sheet does not, from the API and the actor's documents", () => {
  const api = {
    careerSummary: () => ({ grade: "2", label: "Grade 2", semi: true }),
    ceMeterState: () => ({ value: 10, max: 20, reserved: 3, pending: false }),
    outputStatus: () => "Reduced Output 1"
  };
  const actor = { type: "character", flags: { jjk5e: { technique: "Limitless", reducedOutput: 1 } },
    items: [{ name: "Reverse Cursed Technique (Healing Pool)", system: { uses: { max: 6, spent: 2 } }, flags: {} }],
    effects: [{ flags: { jjk5e: { kind: "zone", zone: 2 } }, duration: {} }, { flags: { jjk5e: { kind: "burnout" } }, duration: {} },
      { disabled: true, flags: { jjk5e: { kind: "domain" } }, duration: {} }] };
  const chips = statusChips(actor, api);
  assert.deepEqual(chips.map((c) => c.key), ["grade", "technique", "reserved", "rct", "output", "zone", "burnout"]);
  assert.equal(chips.find((c) => c.key === "rct").value, "4 / 6");
  assert.equal(chips.find((c) => c.key === "zone").value, "×2");
  assert.ok(chips.every((c) => c.icon && c.label && c.detail), "icon, words and a tooltip for each chip");
  assert.deepEqual(statusChips({ type: "npc", flags: {}, items: [], effects: [] }, {}), []);
  assert.equal(chips.find((c) => c.key === "grade").value.includes("Semi") || chips.find((c) => c.key === "grade").value.includes("SealedInk2"), true);
});

test("the strip is a read-out list with accessible labels and no controls", async () => {
  const env = createEnv();
  await env.boot();
  const made = [];
  const doc = { createElement: (tag) => { const n = { tag, dataset: {}, children: [], attrs: {}, className: "", textContent: "",
    setAttribute(k, v) { this.attrs[k] = v; }, append(...c) { this.children.push(...c); } }; made.push(n); return n; } };
  const strip = renderStatusStrip({ type: "npc", flags: { jjk5e: { technique: "Ten Shadows" } }, items: [], effects: [] }, {}, doc);
  assert.equal(strip.tag, "ul");
  assert.ok(strip.attrs["aria-label"]);
  assert.equal(strip.children.length, 1);
  assert.ok(strip.children[0].attrs["aria-label"].includes("Ten Shadows"));
  assert.ok(!made.some((n) => n.tag === "button"));
  assert.equal(renderStatusStrip({ type: "npc", flags: {}, items: [], effects: [] }, {}, doc), null);
});

test("availability reasons map every engine gate to an icon and words", async () => {
  const env = createEnv();
  await env.boot();
  const src = readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  const gates = [...src.matchAll(/\["([a-zA-Z]+)", \(\) =>/g)].map((m) => m[1]);
  for (const key of [...gates, "reactionUsed"]) assert.ok(REASONS[key], `icon for ${key}`);
  const en = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8")).JJK5E.SealedInk2.Reason;
  const es = JSON.parse(readFileSync(new URL("../lang/es.json", import.meta.url), "utf8")).JJK5E.SealedInk2.Reason;
  for (const key of Object.keys(REASONS)) for (const lang of [en, es]) assert.ok(lang[key] && lang[`${key}Detail`], key);
  assert.equal(reasonInfo({ allowed: true }), null);
  assert.equal(reasonInfo({ allowed: false, reason: "zzz" }).key, "unknown");
});

test("the engine names the first gate that refuses a use, and allowed stays the same rule", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const actor = env.addActor({ items: [{ name: "CE", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: 1, spent: 1 } } },
    { name: "Blast", type: "spell", flags: { jjk5e: { technique: "Limitless", ceCosts: { a1: 2 } } },
      system: { activities: { a1: { type: "attack", activation: { type: "action" }, consumption: { targets: [] } } } } }] });
  const item = actor.items.find((i) => i.name === "Blast");
  const act = item.system.activities.a1 ?? item.system.activities.get?.("a1");
  Object.assign(act, { id: "a1", item, actor });
  const meta = env.jjk.combatInteractionActivity(actor, act);
  assert.equal(meta.allowed, meta.reason === null);
  if (!meta.allowed) assert.ok(REASONS[meta.reason], meta.reason);
});

test("ordering is stable and only reorders", () => {
  const rows = [
    { itemId: "a", id: "1", name: "Zeta", itemName: "Zeta", level: 2, cost: 5, kind: "bonus" },
    { itemId: "b", id: "1", name: "Alpha", itemName: "Alpha", level: 1, cost: null, kind: "reaction" },
    { itemId: "c", id: "1", name: "Mid", itemName: "Mid", level: 1, cost: 1, kind: "action" }
  ];
  assert.deepEqual(sortRows(rows, "level").map((r) => r.name), ["Alpha", "Mid", "Zeta"]);
  assert.deepEqual(sortRows(rows, "name").map((r) => r.name), ["Alpha", "Mid", "Zeta"]);
  assert.deepEqual(sortRows(rows, "cost").map((r) => r.name), ["Mid", "Zeta", "Alpha"]);
  assert.deepEqual(sortRows(rows, "action").map((r) => r.name), ["Mid", "Zeta", "Alpha"]);
  assert.deepEqual(sortRows(rows, "custom", { favorites: new Set(["a/1"]) }).map((r) => r.name), ["Zeta", "Alpha", "Mid"]);
  assert.deepEqual(sortRows(rows, "custom", { order: ["c/1", "b/1"] }).map((r) => r.name), ["Mid", "Alpha", "Zeta"]);
  assert.equal(rows[0].name, "Zeta", "input untouched");
  assert.equal(sortRows(rows, "nonsense").length, 3);
});

test("recent uses: newest first, no duplicates, capped, per actor", async () => {
  const settings = settingsStub();
  settings.register("jjk5e", "sealedRecent", { scope: "client", default: {} });
  for (let i = 0; i < RECENT_LIMIT + 3; i++) await recordRecent("Actor.a", { itemId: "i", id: String(i) }, settings);
  await recordRecent("Actor.a", { itemId: "i", id: "8" }, settings);
  const keys = recentKeys("Actor.a", settings);
  assert.equal(keys.length, RECENT_LIMIT);
  assert.equal(keys[0], "i/8");
  assert.equal(new Set(keys).size, keys.length);
  assert.deepEqual(recentKeys("Actor.b", settings), []);
  assert.equal(rowKey({ itemId: "x", id: "y" }), "x/y");
  assert.deepEqual(await recordRecent("Actor.a", { itemId: "", id: "" }, settings), []);
});

test("the barrier meter carries numbers, a state word and meter semantics", async () => {
  const env = createEnv();
  await env.boot();
  const html = env.jjk.barrierMeter(20, "6 / 30", 6, 30);
  assert.match(html, /role="meter"/);
  assert.match(html, /aria-valuenow="6"/);
  assert.match(html, /aria-valuemax="30"/);
  assert.match(html, /data-integrity="low"/);
  assert.match(env.jjk.barrierMeter(100, "100%"), /data-integrity="high"/);
  assert.match(env.jjk.barrierMeter(0, "0 / 30", 0, 30), /data-integrity="broken"/);
  assert.match(env.jjk.barrierMeter(50, "a<b"), /a&lt;b/);
});

test("chat card kind comes from flags and markers before text", async () => {
  const { runInNewContext } = await import("node:vm");
  const src = readFileSync(new URL("../scripts/sealed-ink.mjs", import.meta.url), "utf8");
  const body = src.slice(src.indexOf("export function chatKind"), src.indexOf("function styleChat"));
  const chatKind = runInNewContext(`(${body.replace("export function chatKind", "function chatKind")})`);
  const root = (text, marker = null) => ({ textContent: text, querySelector: (sel) => (marker && sel.includes(marker) ? {} : null) });
  assert.equal(chatKind({ flags: { jjk5e: { vow: {} } } }, root("Black Flash")), "vow");
  assert.equal(chatKind({ flags: { jjk5e: { summonedBy: "x" } } }, root("")), "summon");
  assert.equal(chatKind({}, root("", "data-jjk5e-clash")), "domain");
  assert.equal(chatKind({}, root("", "data-jjk5e-rct")), "rct");
  assert.equal(chatKind({}, root("BLACK FLASH! 2.5×")), "blackFlash");
  assert.equal(chatKind({}, root("Expansión de dominio")), "domain");
  assert.equal(chatKind({}, root("Cursed Strike")), "technique");
});

test("preview lists what the row and activity say, the current targets, and runs nothing", async () => {
  const { previewLines } = await import("../scripts/sealed-ink-spellbook2.mjs");
  let ran = 0;
  const activity = { damage: { parts: [{ types: new Set(["force"]) }] }, use: () => ran++ };
  const actor = { items: new Map([["i1", { system: { activities: new Map([["a1", activity]]) } }]]) };
  const row = { itemId: "i1", id: "a1", cost: 4, variable: true, energy: "ce", saves: ["dex"], dc: 15, range: "60 ft", allowed: false, reason: "energy" };
  const lines = Object.fromEntries(previewLines(actor, row, { targets: new Set([{ name: "Jogo" }]) }));
  assert.equal(lines.Cost, "4+ CE");
  assert.equal(lines.Scaling, "ScalingValue");
  assert.equal(lines.Damage, "force");
  assert.equal(lines.Save, "DEX · DC 15");
  assert.equal(lines.Targets, "Jogo");
  assert.equal(lines.Blocked, "Reason.energy");
  assert.equal(ran, 0);
  assert.equal(Object.fromEntries(previewLines(actor, { ...row, allowed: true, reason: null }, { targets: [] })).Targets, "TargetsNone");
  assert.deepEqual(previewLines(null, row), []);
});
