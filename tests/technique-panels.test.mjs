import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false }, users: [], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const pn = await import("../scripts/jjk-technique-panels.mjs");
const tt = await import("../scripts/jjk-technique-trackers.mjs");

// Table cells carry a data-label and a wrapper <div> for the narrow layout; the checks read the plain cells.
const flat = (h) => h.replace(/ data-label="[^"]*"/g, "").replace(/<\/?div>/g, "");
const panel = (a) => flat(pn.techniquePanel(a));
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
const activities = (list, used = []) => new Map(list.map(([id, name, type = "action", sort = 0]) =>
  [id, { id, name: name ?? id, sort, activation: { type }, use: async () => { used.push(id); } }]));
const item = (name, technique, acts = [], extra = {}) => ({ name, flags: { jjk5e: { technique, ...(extra.flags ?? {}) } },
  system: { uses: extra.uses, activities: activities(acts, extra.used) } });
function actor(technique, items, { level = 6, flags = {}, effects = [], con = 2 } = {}) {
  const store = { technique, ceAbility: "wis", techTrackers: {}, ...flags };
  return { id: "a1", name: "Test", isOwner: true, effects, items, getFlag: (_n, k) => store[k],
    system: { details: { level }, attributes: { prof: Math.floor((level + 7) / 4), hp: { max: 60 } }, abilities: { wis: { mod: 3 }, con: { mod: con } } } };
}

test("1 · Amber: Electric Energy dice by level, stage table with the current stage and its buttons", () => {
  const ee = item("Electric Energy", "Mythical Beast Amber", [["RTkzKBIlRPkP4yDy", "Electric Energy", "special"]],
    { flags: { dmgScale: { RTkzKBIlRPkP4yDy: [[1, "1d10"], [3, "2d10"], [6, "3d10"], [11, "4d10"]] } } });
  const rel = item("Mythical Beast Amber Release", "Mythical Beast Amber", [["KCuyWY0C4k6wvr81"], ["cVKrpaZ3MezN66DU"], ["nnPZ4RpD5UlygSib"],
    ["mF6qqggdpt7QB4d9"], ["VqSBK13O6BXb6dY3"], ["O7Lv9UqDYo0UTJHp"], ["vGFkGvgrLsRDAU0T"]], { uses: { max: 1, spent: 1 } });
  const calm = actor("Mythical Beast Amber", [ee, rel], { level: 11 });
  let html = panel(calm);
  assert.equal(pn.electricDice(calm), "4d10");
  assert.match(html, /\+4d10 de relámpago/);
  assert.match(html, /Release ya usado/);
  assert.doesNotMatch(html, /data-arg="KCuyWY0C4k6wvr81"/, "no second Release");
  const stage3 = actor("Mythical Beast Amber", [ee, rel], { level: 11, effects: [{ flags: { jjk5e: { amberStage: 3, amberRounds: 2 } } }] });
  assert.deepEqual(JSON.parse(JSON.stringify(pn.amberState(stage3))), { stage: 3, rounds: 2, left: 3, toDeath: 13 });
  html = panel(stage3);
  assert.match(html, /Etapa 3: 3 ronda\(s\) para la siguiente/);
  assert.match(html, /muerte en 13 rondas/);
  assert.match(html, /<tr class="on"><td>3<\/td>/);
  assert.match(html, /Desactivar \(CD 20 CON\)/);
  assert.match(html, /data-arg="vGFkGvgrLsRDAU0T"/);
  assert.match(html, /Loud Blast \(acción\)/);
  assert.doesNotMatch(html, /Cursed Beam · 6 EM<\/button>/, "the beam waits for Stage 5");
});

test("2 · Blood: known techniques, HP costs, Convergence charge and Quick Convergence by level", () => {
  const bt = item("Blood Techniques", "Blood Manipulation", [["pyzvctFBrnf7glUx"], ["LQwCsS5mLRIqnXs9"], ["fGNq4PZAPtSUfT4N"], ["F4wHJtXWhPY2U4aV"],
    ["PmibjlGyLJHcNUUJ"], ["mTfa2oqNcRd1A2Rq"], ["r1ByqvEfwSQ6F5Cy"]]);
  const conv = item("Convergence", "Blood Manipulation", [["qNvp8X1IeGQJn56M", "Charge", "bonus"]]);
  const a = actor("Blood Manipulation", [bt, conv], { level: 6, flags: { bloodKnownV6: ["LQwCsS5mLRIqnXs9", "F4wHJtXWhPY2U4aV", "nope"], convergence: { n: 2 } } });
  assert.deepEqual(JSON.parse(JSON.stringify(pn.bloodKnown(a))), { limit: 5, known: ["LQwCsS5mLRIqnXs9", "F4wHJtXWhPY2U4aV"], open: 3 });
  const html = panel(a);
  assert.match(html, /<b>2<\/b> de 5 conocidas/);
  assert.match(html, /Aprender una técnica \(eliges 3\)/);
  assert.match(html, /Convergence cargada ×2: .*\+6 dados.*\+60 pies/);
  assert.match(html, /Cargar Convergence \(2\/2\)<\/button>/);
  assert.match(html, /data-arg="qNvp8X1IeGQJn56M"\s+disabled/);
  assert.match(html, /3 EM · 2 PG/);
  assert.match(html, /EM ≤ mod\. EM · Libre/);
  const at11 = actor("Blood Manipulation", [bt], { level: 11 });
  assert.equal(pn.bloodKnown(at11).known.length, 7, "all seven at 11th");
});

test("3 · Blood Bags tracker: CON modifier bags of up to proficiency HP each", () => {
  const a = actor("Blood Manipulation", [item("Blood Constructs", "Blood Manipulation", [["wVNUhJj3IichuJs5"]])], { level: 5, con: 3 });
  const def = tt.trackersFor(a).find((d) => d.id === "bags");
  assert.ok(def);
  assert.equal(tt.readState(a, def).max, 9);
});

test("4 · Deadly Sentencing: evidence odds with Better Evidence, free domain uses, gavel forms", () => {
  const one = pn.evidenceOdds(1);
  [0.05, 0.4, 0.25, 0.25, 0.05].forEach((p, i) => close(one[i].chance, p));
  for (const k of [1, 2, 3]) close(pn.evidenceOdds(k).reduce((s, r) => s + r.chance, 0), 1);
  close(pn.evidenceOdds(2)[4].chance, 1 - (19 / 20) ** 2);
  const dom = item("Domain Expansion: Deadly Sentencing", "Deadly Sentencing", [["MGIi4U05pEvEsoP9"], ["ZrZLCkaELzSTs9w3"], ["ntA78JqzibjeNcT8"]],
    { uses: { max: 1, spent: 0 }, flags: { domainActivity: "MGIi4U05pEvEsoP9" } });
  const gavel = item("Judge’s Gavel", "Deadly Sentencing", [["JlbrFRiWuFCCoI5D"], ["7dh0pRNk1WUwM33y"], ["opYdHRz0jtOq1m0z"], ["ucdauH38da5JjYYJ"], ["WIxxgdPXb65MOYzR"]], { uses: { max: 1, spent: 1 } });
  const imp = item("Gavel Improvements", "Deadly Sentencing", [["i3XrSuMfGBZEYwb7"], ["YcdY6qSwX3tuOvYg"]]);
  const better = item("Better Evidence", "Deadly Sentencing");
  const a = actor("Deadly Sentencing", [dom, gavel, imp, better], { level: 11, effects: [{ name: "Enlarged Gavel" }] });
  assert.equal(pn.evidenceKeep(a), 2);
  const html = panel(a);
  assert.match(html, /te quedan 1 expansión\(es\) gratis/);
  assert.match(html, /la mejor de 2/);
  assert.match(html, /Pena de muerte \+ Confiscación/);
  assert.match(html, /Mazo del Juez: reinvócalo como acción libre/);
  assert.match(html, /<td>2d8<\/td><td>4d8<\/td>/);
  assert.match(html, /Mazo · 2d8<\/button>/);
  assert.match(html, /Invocar mazo · 1 EM/);
  assert.doesNotMatch(html, /data-arg="YcdY6qSwX3tuOvYg"\s+disabled/, "slam is ready while enlarged");
  // 3.68: with the gavel in the hand, only its form can strike, and it can change.
  const change = item("Judge’s Gavel", "Deadly Sentencing", [["opYdHRz0jtOq1m0z"], ["ucdauH38da5JjYYJ"], ["WIxxgdPXb65MOYzR"], ["GavelChangeForm1"]]), held = item("Judge’s Gavel: Maul", "Deadly Sentencing", [["ucdauH38da5JjYYJ"]], { flags: { conjured: "x", conjuredAs: "Judge’s Gavel", conjuredKey: "maul|2|6|0" } });
  const armed = panel(actor("Deadly Sentencing", [change, held], { level: 11 }));
  assert.deepEqual([/data-arg="ucdauH38da5JjYYJ"/, /data-arg="opYdHRz0jtOq1m0z"/, /data-arg="WIxxgdPXb65MOYzR"/, /Cambiar su forma/].map((re) => re.test(armed)), [true, false, false, true]);
});

test("5 · lookup tables follow the character: Explosive Flesh costs, Faceless cap, Warstaff seconds, Fate levels", () => {
  assert.match(panel(actor("Explosive Flesh", [], { level: 6, con: 3 })), /<td>2 · 9<\/td>.*<td>3d8 fuerza/s);
  const faceless = panel(actor("Faceless God", [], { level: 6 }));
  assert.match(faceless, /Tu límite: 50 %/);
  assert.match(faceless, /<tr class="off"><td>60 %/);
  const staff = panel(actor("G Warstaff", [], { level: 5 }));
  assert.match(staff, /hasta 3 s, en hasta 3 criaturas/);
  assert.match(staff, /<tr class="off"><td>4<\/td>/);
  assert.match(panel(actor("Fate", [], { level: 3 })), /<tr class="off"><td>Shared Strengths/);
  assert.match(panel(actor("Straw Doll Technique", [], { level: 5 })), /<td>6d8<\/td>/);
  for (const t of Object.keys(pn.TECHNIQUE_PANELS)) assert.ok(panel(actor(t, [], { level: 18 })).length > 50, t);
});

test("6 · Disaster Tides: two free expansions are read from the domain's uses", () => {
  const dom = item("Domain Expansion: Horizon of Captivating Skhanda", "Disaster Tides", [["aJSJ7qoeHXBkDKzX"]], { uses: { max: 2, spent: 1 }, flags: { domainActivity: "aJSJ7qoeHXBkDKzX" } });
  const html = panel(actor("Disaster Tides", [dom], { level: 3 }));
  assert.match(html, /te quedan 1 expansión\(es\) gratis \(2 por descanso largo\)/);
  assert.match(html, /Expandir dominio · gratis \(1\)/);
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "src/packs/jjk5e-techniques/domain-expansion-horizon-of-captivating-_NUoFYdG435JZWnLM.json"), "utf8"));
  assert.equal(doc.flags.jjk5e.freeDomainUses, true);
  assert.ok(!doc.system.activities.PL6dqN3e7hSY5JKm);
  assert.equal(doc.system.activities.aJSJ7qoeHXBkDKzX.name, "Expand Domain (free twice per long rest, then 20 CE)");
});

test("7 · quick guide: every activity of the technique by level, with its action and CE, usable from the panel", async () => {
  const used = [];
  const a = actor("Rot", [
    { name: "Domain", flags: { jjk5e: { technique: "Rot", level: 18, ceCosts: { d1: 20 } } }, system: { activities: activities([["d1", "Expand Domain", "special"]], used) } },
    { name: "Rot Touch", flags: { jjk5e: { technique: "Rot", level: 1, ceCosts: { t1: 2 }, ceSteps: { t1: 1 } } }, system: { activities: activities([["t1", "Touch", "action"]], used) } },
    { name: "Other", flags: { jjk5e: { technique: "Fate", level: 1 } }, system: { activities: activities([["x", "Bind"]], used) } }
  ]);
  const guide = pn.techniqueGuide(a);
  assert.ok(guide.indexOf("Rot Touch") < guide.indexOf("Domain"), "level order");
  assert.match(guide, /Acción · 2\+ EM/);
  assert.match(guide, /<span class="jjk-tt-sub">20 EM<\/span>/, "2.94: a special activation shows only its cost");
  assert.match(guide, /data-activation="special" data-when="Especial"/, "the activation filter still knows it");
  assert.doesNotMatch(guide, /Bind/);
  const section = tt.panelSection(a);
  assert.match(section, /Guía rápida: todos los usos de la técnica/);
  assert.equal(await tt.act(a, { tracker: "guide", op: "use", arg: "t1" }), true);
  assert.deepEqual(used, ["t1"]);
  assert.equal(tt.panelSection(actor("Rot", [])), "", "nothing to show without technique items");
});

test("8 · pop-up window: opens for the table, the guide and a tracker; its buttons use activities; closing keeps it closed for auto", async () => {
  const instances = new Map();
  class ApplicationV2 {
    constructor(options = {}) { this.options = options; this.id = options.id; instances.set(this.id, this); }
    setPosition(p) { return { ...(this.options.position ?? {}), ...p }; }
    async render() { const html = await this._renderHTML(); const content = { innerHTML: "" }; this._replaceHTML(html, content); this.html = content.innerHTML; this.rendered = true; this._onFirstRender?.({}, {}); return this; }
    async close() { instances.delete(this.id); this._onClose({}); }
    _onClose() {}
  }
  globalThis.foundry.applications = { api: { ApplicationV2 }, instances };
  const used = [];
  const a = actor("Deadly Sentencing", [item("Domain Expansion: Deadly Sentencing", "Deadly Sentencing", [["MGIi4U05pEvEsoP9", "Expand"], ["ZrZLCkaELzSTs9w3", "Trial"]],
    { uses: { max: 1, spent: 0 }, flags: { domainActivity: "MGIi4U05pEvEsoP9" }, used })]);
  const win = tt.openTrackerWindow(a, "panel");
  await win.render();
  const twin = { ...a, uuid: "Scene.s1.Token.t2.Actor.a1", isToken: true };
  const second = tt.openTrackerWindow(twin, "panel");
  assert.notEqual(second.id, win.id, "unlinked tokens sharing a base actor get separate windows");
  assert.equal(second.actor, twin);
  await second.close();
  assert.match(win.title, /Deadly Sentencing/);
  assert.match(win.html, /Expandir dominio · gratis \(1\)/);
  assert.equal(win.constructor.DEFAULT_OPTIONS.actions.techTracker.length, 2);
  await win.constructor.DEFAULT_OPTIONS.actions.techTracker.call(win, {}, { disabled: false, dataset: { tracker: "panel", op: "use", arg: "ZrZLCkaELzSTs9w3" } });
  assert.deepEqual(used, ["ZrZLCkaELzSTs9w3"]);
  let prevented = false;
  await win.constructor.DEFAULT_OPTIONS.actions.techTracker.call(win, { preventDefault: () => { prevented = true; } },
    { tagName: "SUMMARY", disabled: false, dataset: { tracker: "view", op: "fold", arg: "ref:Deadly Sentencing:test" } });
  assert.ok(prevented, "a folding summary does not also toggle natively");
  assert.equal(tt.isOpen(tt.viewPrefs(), "ref:Deadly Sentencing:test"), true, "the fold is saved and the window redraws from it");
  const guide = tt.openTrackerWindow(a, "guide");
  await guide.render();
  assert.match(guide.title, /Guía: Deadly Sentencing/);
  assert.match(guide.html, /data-tracker="guide" data-op="use" data-arg="MGIi4U05pEvEsoP9"/);
  assert.equal(tt.openTrackerWindow(a, "expectation"), null, "no table for a tracker the actor lacks");
  assert.equal(tt.openTrackerWindow(actor("Rot", []), "panel"), null, "nothing to open without a table");
  await win.close();
  assert.equal(tt.openTrackerWindow(a, "panel", { auto: true }), null, "a closed window does not reopen by itself");
  assert.ok(tt.openTrackerWindow(a, "panel"), "the button still opens it");
  delete globalThis.foundry.applications;
});

test("9 · table size: text scale per table, folding and remembered window size (this client only)", async () => {
  assert.equal(tt.scaleOf({}, "panel"), 1);
  assert.equal(tt.scaleOf({ scale: { panel: 9 } }, "panel"), tt.SCALE.max);
  assert.equal(tt.nextScale(1, "zoomIn"), 1.1);
  assert.equal(tt.nextScale(tt.SCALE.min, "zoomOut"), tt.SCALE.min);
  assert.equal(tt.nextScale(1.4, "zoomReset"), 1);
  assert.equal(tt.isOpen({}, "panel"), true);
  assert.equal(tt.isOpen({}, "guide"), false);
  const a = actor("Deadly Sentencing", [item("Domain Expansion: Deadly Sentencing", "Deadly Sentencing", [["MGIi4U05pEvEsoP9", "Expand"]],
    { uses: { max: 1, spent: 0 }, flags: { domainActivity: "MGIi4U05pEvEsoP9" } })]);
  let html = tt.panelSection(a);
  assert.match(html, /<details class="jjk-tt jjk-tt-fold" data-tracker="panel" open>/);
  assert.match(html, /<details class="jjk-tt jjk-tt-fold" data-tracker="guide" >/);
  assert.match(html, /style="zoom: 1"/);
  assert.equal(await tt.act(null, { tracker: "view", op: "zoomIn", arg: "inline" }), true, "no owner needed: only the view changes");
  await tt.act(a, { tracker: "view", op: "zoomIn", arg: "inline" });
  await tt.act(a, { tracker: "view", op: "fold", arg: "panel" });
  await tt.act(a, { tracker: "view", op: "fold", arg: "guide" });
  html = tt.panelSection(a);
  assert.match(html, /style="zoom: 1.2"/);
  assert.match(html, /<span class="jjk-tt-sub jjk-num" aria-live="polite">120 %<\/span>/);
  assert.match(html, /data-tracker="panel" >/);
  assert.match(html, /data-tracker="guide" open>/);
  assert.equal(await tt.act(a, { tracker: "view", op: "nope" }), false);
  // A pop-up reopens with the size the user left it at, and only saves once it is on screen.
  // The window class is built once per session, on the stand-in ApplicationV2 of test 8.
  const instances = new Map();
  globalThis.foundry.applications = { api: {}, instances };
  const win = tt.openTrackerWindow(a, "panel");
  await win.render();
  assert.match(win.html, /Restablecer el tamaño de la ventana/);
  win.setPosition({ width: 620, height: 500, left: 40, top: 30 });
  await new Promise((r) => setTimeout(r, 450));
  assert.deepEqual(JSON.parse(JSON.stringify(tt.viewPrefs().windows.panel)), { width: 620, height: 500, left: 40, top: 30 });
  // Foundry returns the persisted object while the debounce timer is running.
  const settings = game.settings;
  let saved = tt.viewPrefs();
  game.settings = { get: () => saved, set: async (_id, _key, value) => { saved = structuredClone(value); } };
  try {
    const guide = tt.openTrackerWindow(a, "guide");
    await guide.render();
    win.setPosition({ width: 640, height: 480, left: 5, top: 15 });
    guide.setPosition({ width: 390, height: 350 });
    await tt.act(a, { tracker: "view", op: "zoomIn", arg: "guide" });
    await new Promise((r) => setTimeout(r, 450));
    assert.equal(saved.windows.panel.width, 640);
    assert.equal(saved.windows.guide.width, 390);
    assert.equal(saved.scale.guide, 1.1);
    win.setPosition({ width: 620, height: 500 });
    assert.equal(tt.viewPrefs().windows.panel.width, 620);
    assert.equal(tt.viewPrefs().windows.panel.left, 5);
  } finally { game.settings = settings; }
  instances.clear();
  const again = tt.openTrackerWindow(a, "panel");
  assert.equal(again.options.position.width, 620);
  await tt.act(a, { tracker: "view", op: "sizeReset", arg: "panel" });
  assert.equal(tt.viewPrefs().windows.panel, undefined);
  for (const op of ["zoomReset"]) await tt.act(a, { tracker: "view", op, arg: "inline" });
  delete globalThis.foundry.applications;
});

test("guide filters combine words, accents and activation without executing activities", () => {
  assert.equal(tt.trackerMatch("Expansión del dominio · Acción · 4 EM", "4 em expansion", "action", "action"), true);
  assert.equal(tt.trackerMatch("Expansión · 4 EM", "expansion", "action", "bonus"), false);
  assert.equal(tt.trackerMatch("Sangre", "luz", "bonus", ""), false);
  assert.equal(tt.trackerMatch("Sangre", "", "bonus", ""), true);
  assert.equal(tt.trackerMatch("Acción · 12 EM", "2 EM", "action", ""), false);
  assert.equal(tt.trackerMatch("Acción · 2+ EM", "2 CE", "action", ""), true);
});
