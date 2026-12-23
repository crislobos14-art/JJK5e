/**
 * UI QA page: renders the module's real Sealed Ink surfaces with the real stylesheets, then exposes
 * window.QA.inspect() for the geometry and button checks in run.mjs. Scenario and width come from the query string.
 */
import { setup } from "./out/entry.js";

const params = new globalThis.URLSearchParams(globalThis.location.search);
const scenario = params.get("s") ?? "character";
const width = Number(params.get("w") ?? 800);
const height = Number(params.get("h") ?? 900);
const tab = params.get("tab") ?? "spells";
const lang = params.get("lang") ?? "es";
const body = document.body;
if (params.get("zoom")) document.documentElement.style.zoom = params.get("zoom");
for (const [k, v] of params) if (k.startsWith("pref.")) body.dataset[k.slice(5)] = v;

const manifest = await (await fetch("/modules/jjk5e/module.json")).json();
for (const href of manifest.styles) {
  const link = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "/modules/jjk5e/" + href });
  document.head.append(link);
  await new Promise((r) => { link.onload = link.onerror = r; });
}

const errors = [];
globalThis.addEventListener("error", (e) => errors.push(String(e.message)));
globalThis.addEventListener("unhandledrejection", (e) => errors.push(String(e.reason?.stack ?? e.reason)));
const warn = console.warn.bind(console);
const error = console.error.bind(console);
console.error = (...a) => { errors.push("error: " + a.map((x) => x?.stack ?? String(x)).join(" ")); error(...a); };
console.warn = (...a) => { errors.push("warn: " + a.map((x) => x?.stack ?? String(x)).join(" ")); warn(...a); };

const { env, rules, techniques, CharacterActorSheet, NPCActorSheet, registered } = await setup({ lang });
const stage = document.getElementById("stage");
const el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

const SPELLS = ["Divine Flame Open", "Forbidden Zone", "Boogie", "Divine Dogs", "Trial", "Power of Words", "Cursed Corpse Creation",
  "Resonance", "Transfiguration", "Vengeful Spirit Manifestation", "Hollow Purple", "Blue", "Red", "Infinity"];

function makeActor(type) {
  const spells = techniques.filter((i) => i.type === "spell" && SPELLS.includes(i.name)).map((i) => structuredClone(i));
  const actor = env.addActor({ type, name: type === "npc" ? "Maldición de grado especial con un nombre largo" : "Yuta Okkotsu de prueba",
    system: { details: { level: 11, cr: 9 }, attributes: { hp: { value: 61, max: 88 } } },
    flags: { jjk5e: { technique: "Limitless", grade: "2" } },
    items: [
      { type: "class", name: "Strategist", system: { identifier: "strategist", levels: 11 } },
      { type: "feat", name: "Technique Creativity" },
      { type: "feat", name: "Cursed Energy", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "40", spent: 31 } } },
      { type: "feat", name: "Healing Pool", flags: { jjk5e: { healingPool: true } }, system: { uses: { max: "20", spent: 6 } } },
      { type: "weapon", name: "Katana maldita" }, { type: "equipment", name: "Uniforme de Jujutsu Tech" },
      ...spells] });
  for (const item of actor.items) for (const [id, act] of Object.entries(item.system.activities ?? {})) Object.assign(act, { id, actor, item, use() { return { message: true }; } });
  if (params.get("open")) {
    // A busy turn: own effects with time left and upkeep, a rest behind and uses in the chat.
    const own = actor.items.at?.(-1) ?? [...actor.items].at(-1);
    for (const [name, remaining, upkeep] of [["Postura ofensiva de la Reversión del núcleo", 7, 2], ["Infinity", 60, 0], ["Mantle of Resolve con un nombre muy largo que ocupa dos líneas", 3, 1]])
      (actor.effects.set ? (e) => actor.effects.set(e.id, e) : (e) => actor.effects.push(e))({ id: name.slice(0, 12), name, origin: own.uuid ?? `${actor.uuid}.Item.${own.id}`, statuses: new Set(), flags: { jjk5e: { upkeep } }, duration: { remaining, label: remaining + " asaltos" } });
    actor.flags.jjk5e.lastRest = { long: true, at: 1, changes: [{ key: "hp", from: 12, to: 88 }, { key: "ce", from: 3, to: 40 }, { key: "burnout", from: true, to: false }] };
  }
  return actor;
}

function itemRows(actor, types) {
  return actor.items.filter((i) => types.includes(i.type)).map((i) =>
    `<li class="item" data-item-id="${i.id}" data-uuid="${i.uuid}"><div class="item-name"><img src="" alt=""><span>${i.name}</span></div><div class="item-detail">—</div><div class="item-controls"><button type="button" class="item-control" data-action="edit" aria-label="Editar"><i class="fas fa-pen"></i></button></div></li>`).join("");
}

function sheet(actor, Cls) {
  const app = new Cls();
  const root = el("div", `application sheet dnd5e2 actor ${actor.type} standard-form`);
  root.style.width = width + "px";
  root.style.height = height + "px";
  root.innerHTML = `<header class="window-header"><h1 class="window-title">${actor.name}</h1></header>
  <section class="window-content">
   <div class="sheet-header"><div class="name"><span>${actor.name}</span></div>
    <div class="meter-group"><div class="meter hit-points"><div class="progress" style="--bar-percentage:69%"><span class="value">61</span> / <span class="max">88</span></div></div></div></div>
   <nav class="tabs" aria-roledescription="tabs">${["details", "inventory", "features", "spells", "effects", "biography", ...(Cls.jjkSealedInk ? ["jjk"] : [])].map((t) => `<a class="item ${t === tab ? "active" : ""}" data-tab="${t}" data-group="primary">${t}</a>`).join("")}</nav>
   <div class="sheet-body"><div class="main-content">${params.get("sidebar") === "0" ? "" : `<aside class="sidebar"><div class="card"><div class="stats"><div class="meter-group"><div class="label">PG</div></div></div></div></aside>`}<div class="tab-body">
    <section class="tab details ${tab === "details" ? "active" : ""}" data-tab="details" data-group="primary"><ul class="ability-scores">${["str", "dex", "con", "int", "wis", "cha"].map((a) => `<li data-score="${a}"><span>${a}</span><span>14</span></li>`).join("")}</ul></section>
    <section class="tab inventory ${tab === "inventory" ? "active" : ""}" data-tab="inventory" data-group="primary"><div class="items-list"><div class="items-section" data-method="weapon"><ol class="item-list">${itemRows(actor, ["weapon", "equipment"])}</ol></div></div></section>
    <section class="tab features ${tab === "features" ? "active" : ""}" data-tab="features" data-group="primary"><div class="items-list"><div class="items-section"><ol class="item-list">${itemRows(actor, ["feat", "class"])}</ol></div></div></section>
    <section class="tab spells ${tab === "spells" ? "active" : ""}" data-tab="spells" data-group="primary"><section class="top"></section><div class="items-list"><div class="items-section" data-method="spell"><ol class="item-list">${itemRows(actor, ["spell"])}</ol></div></div></section>
    <section class="tab effects" data-tab="effects" data-group="primary"></section>
    <section class="tab biography" data-tab="biography" data-group="primary"></section>
    ${Cls.jjkSealedInk ? `<section class="tab jjk-sheet-tab ${tab === "jjk" ? "active" : ""}" data-tab="jjk" data-group="primary"><div class="jjk-tab-host"></div></section>` : ""}
   </div></div></div>
  </section>`;
  Object.assign(app, { actor, document: actor, element: root, rendered: true, id: "sheet-" + actor.id, tabGroups: { primary: tab }, render() {}, changeTab() {} });
  stage.append(root);
  return { app, root };
}

async function fire(app, root) {
  for (const h of ["renderApplicationV2", "renderActorSheetV2", app.actor.type === "npc" ? "renderNPCActorSheet" : "renderCharacterActorSheet"]) env.Hooks.callAll(h, app, root);
  await new Promise((r) => setTimeout(r, 50));
  // The technique book starts folded; open it so its rows are checked too.
  const head = root.querySelector('.jjk-book-head button[aria-expanded="false"]');
  if (head && params.get("book") !== "closed") { head.click(); await new Promise((r) => setTimeout(r, 50)); }
  const ws = params.get("ws");
  if (ws) { root.querySelector(`.jjk-actor-workspace nav [data-section="${ws}"]`)?.click(); await new Promise((r) => setTimeout(r, 80)); }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

const fixtures = {
  async character() { const actor = makeActor("character"); const { app, root } = sheet(actor, CharacterActorSheet); await fire(app, root); return root; },
  async sc() { const actor = makeActor("character"); const { app, root } = sheet(actor, registered.character); await fire(app, root); return root; },
  async sn() { const actor = makeActor("npc"); const { app, root } = sheet(actor, registered.npc); await fire(app, root); return root; },
  async npc() { const actor = makeActor("npc"); const { app, root } = sheet(actor, NPCActorSheet); await fire(app, root); return root; }
};

const MODULES = { monitor: () => import("../../scripts/jjk-monitor.mjs"), setup: () => import("../../scripts/jjk-setup.mjs"), inspector: () => import("../../scripts/jjk-inspector.mjs"), actorInspector: () => import("../../scripts/jjk-actor-inspector.mjs") };
// Dialogs and chat cards collected by tools/emulator/surfaces.mjs, drawn with the real styles.
const surfaces = async () => (await fetch("/modules/jjk5e/tools/ui-qa/out/surfaces.json")).json();
fixtures.dialogs = async () => {
  const { dialogs } = await surfaces(), DialogV2 = globalThis.foundry.applications.api.DialogV2;
  for (const d of dialogs) await DialogV2.wait({ classes: d.classes, window: { title: d.title }, position: { width: Math.min(width, d.width ?? 480) }, content: d.content, buttons: d.buttons.map((b, i) => ({ ...b, action: `${b.action}-${i}` })) });
  for (const [i, w] of (globalThis.QA_WINDOWS ?? []).entries()) w.element.dataset.site = dialogs[i]?.site ?? "";
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return null;
};
fixtures.cards = async () => {
  const { cards } = await surfaces(), sidebar = el("section", "sidebar-tab chat-sidebar"), log = el("ol", "chat-log");
  sidebar.style.width = width + "px"; sidebar.append(log); stage.append(sidebar);
  for (const [i, card] of cards.entries()) {
    const li = el("li", "chat-message message flexcol", `<header class="message-header"><h4 class="message-sender">${card.alias}</h4></header><div class="message-content">${card.content}</div>`);
    li.dataset.messageId = "s" + i; li.dataset.where = card.where; log.append(li);
    env.Hooks.callAll("renderChatMessageHTML", { id: "s" + i, getFlag: (scope, key) => key.split(".").reduce((o, k) => o?.[k], card.flags?.[scope]), rolls: [], isAuthor: true, isOwner: true, content: card.content, flags: card.flags, speaker: { alias: card.alias } }, li, {});
  }
  await new Promise((r) => setTimeout(r, 200));
  return sidebar;
};

// One module window or dialog: the API method opens it for a prepared character (or NPC with &npc=1).
fixtures.app = async () => {
  const actor = makeActor(params.get("npc") ? "npc" : "character");
  const method = params.get("app");
  const api = env.game.modules.get("jjk5e").api;
  const extra = (params.get("args") ?? "").split(",").filter(Boolean);
  // "setup.open" reaches a function inside an API group; "monitor.openMonitor" one the module loads on demand.
  const fn = MODULES[method.split(".")[0]] ? (await MODULES[method.split(".")[0]]())[method.split(".")[1]] : method.split(".").reduce((o, k) => o?.[k], api);
  if (!fn) errors.push("no api method " + method);
  const result = fn?.call(api, ...(params.get("noactor") ? [] : [actor]), ...extra);
  await Promise.race([Promise.resolve(result).catch((e) => errors.push(method + ": " + (e?.stack ?? e))), new Promise((r) => setTimeout(r, 400))]);
  await new Promise((r) => setTimeout(r, 80));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return null;
};

// Chat cards the module posts, in a 300 px chat log (Foundry's sidebar width), styled by the render hook.
fixtures.chat = async () => {
  const actor = makeActor("character");
  const api = env.game.modules.get("jjk5e").api;
  const calls = [() => api.spendCE(actor, 3, "Hollow Purple"), () => api.regainCE(actor, 2, "Descanso"), () => api.shortRestCE?.(actor),
    () => api.negativeEmotion?.(actor), () => api.rollLimb?.(actor), () => api.rollRCTAwakening?.(actor)];
  for (const call of calls) { try { await Promise.race([call(), new Promise((r) => setTimeout(r, 300))]); } catch (e) { errors.push("chat: " + (e?.stack ?? e)); } }
  await env.settle();
  const log = el("ol", "chat-log"); log.id = "chat-log";
  const sidebar = el("section", "sidebar-tab chat-sidebar"); sidebar.style.width = width + "px"; sidebar.append(log);
  stage.append(sidebar);
  for (const [i, data] of env.chat.entries()) {
    const message = { id: "msg" + i, ...data, flags: data.flags ?? {}, speaker: data.speaker ?? { alias: actor.name } };
    const li = el("li", "chat-message message flexcol", `<header class="message-header"><h4 class="message-sender">${message.speaker?.alias ?? ""}</h4></header><div class="message-content">${data.content ?? (data.roll ? `<div class="dice-roll"><div class="dice-total">${data.roll.total}</div></div>` : "")}</div>`);
    li.dataset.messageId = message.id;
    log.append(li);
    env.Hooks.callAll("renderChatMessageHTML", message, li, {});
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (!env.chat.length) errors.push("no chat card posted");
  return sidebar;
};

// Module journal pages and technique descriptions that hold tables, as Foundry's journal and item sheets show them.
fixtures.journal = async () => {
  const pages = [];
  for (const entry of rules) for (const page of entry.pages ?? []) if (/<table/.test(page.text?.content ?? "")) pages.push([entry.name + " · " + page.name, page.text.content]);
  for (const item of techniques) if (/<table/.test(item.system?.description?.value ?? "")) pages.push([item.name, item.system.description.value]);
  const out = [];
  for (const [name, html] of pages) {
    const root = el("div", "application sheet journal-sheet journal-entry-page text", `<header class="window-header"><h1 class="window-title"></h1></header><section class="window-content"><article class="journal-page-content">${html}</article></section>`);
    root.querySelector(".window-title").textContent = name;
    root.style.width = width + "px";
    stage.append(root);
    const app = { document: { documentName: "JournalEntryPage", name, pack: "jjk5e.jjk5e-rules", parent: { pack: "jjk5e.jjk5e-rules" } }, element: root };
    env.Hooks.callAll("renderApplicationV2", app, root);
    env.Hooks.callAll("renderJournalEntryPageSheet", app, root);
    out.push(root);
  }
  await new Promise((r) => setTimeout(r, 120));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  window.QA_JOURNALS = out;
  return null;
};

let target;
try { target = await (fixtures[scenario] ?? fixtures.character)(); }
catch (err) { errors.push("fixture: " + (err?.stack ?? err)); }
const targets = target ? [target] : (window.QA_JOURNALS ?? (globalThis.QA_WINDOWS ?? []).map((w) => w.element)).filter((e) => e?.isConnected);
if (!targets.length) errors.push("no window rendered");
for (const e of globalThis.QA_ERRORS ?? []) errors.push(e);

window.QA = { errors, env, target: targets[0], targets, ready: true };
document.title = "ready";
