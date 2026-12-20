import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false }, users: [], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const pn = await import("../scripts/jjk-technique-panels.mjs");
const tt = await import("../scripts/jjk-technique-trackers.mjs");
const notes = await import("../scripts/jjk5e-technique-notes.mjs");
const data = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

const acts = (list) => new Map(list.map(([id, name, type = "action", extra = {}]) => [id, { id, name, activation: { type }, ...extra }]));
const actorOf = (tech, items, flags = {}) => ({ name: "A", isOwner: true, items, effects: [], statuses: new Set(),
  getFlag: (_s, k) => (k === "technique" ? tech : flags[k]), system: { details: { level: 6 }, attributes: { prof: 3 }, abilities: {} } });

test("1 · automation notes read in Spanish, keyed by their English text; unknown notes stay", () => {
  const all = data.filter((i) => i.flags?.jjk5e?.technique && i.flags.jjk5e.automationNotes).map((i) => i.flags.jjk5e.automationNotes);
  assert.ok(all.length > 300);
  assert.deepEqual(all.filter((n) => !Object.hasOwn(notes.NOTES_ES, notes.noteKey(n))), []);
  assert.equal(notes.automationNote("Crow count is tracked by the player (you start with 3).", "es"), "El jugador lleva la cuenta de cuervos (empiezas con 3).");
  assert.equal(notes.automationNote("Crow count is tracked by the player (you start with 3).", "en"), "Crow count is tracked by the player (you start with 3).");
  assert.equal(notes.automationNote("A note nobody translated.", "es"), "A note nobody translated.");
  for (const es of Object.values(notes.NOTES_ES)) assert.doesNotMatch(es, /\bCE\b|\bHP\b/, es.slice(0, 60));
});

test("2 · profile tables: the fold lists only the other abilities; empty rows say target and effect; saves in Spanish", () => {
  const list = [["a1", "Reversion (1 CE): reroll your attack/save", "reaction", { range: { value: "30", units: "ft" } }],
    ["a2", "Reversion on a creature within 30 ft (+2 CE, no bonus)", "special"],
    ["a3", "Severe burns (failed by 5+)", "special", { target: { affects: { type: "creature" } }, effects: [{ _id: "e1" }] }],
    ["a4", "Blocking creature (DEX): prof d8 + pushed", "special", { save: { ability: ["dex"] } }],
    ["a5", "Initiative 20: extra clone", "special", { target: { affects: { type: "self" } } }]];
  const item = { name: "Reversion", flags: { jjk5e: { technique: "Retrograde", level: 1 } }, system: { activities: acts(list), uses: {} },
    effects: [{ _id: "e1", name: "Prone (Maximum: Conflagration)" }] };
  const html = pn.techniquePanel(actorOf("Retrograde", [item]));
  const fold = html.slice(html.indexOf("Otras habilidades"));
  const lead = html.slice(0, html.indexOf("Otras habilidades"));
  for (const name of ["Reversion (1 EM): repite tu ataque o salvación"]) {
    assert.match(lead, new RegExp(name.replace(/[()+]/g, "\\$&")));
    assert.doesNotMatch(fold, new RegExp(name.replace(/[()+]/g, "\\$&")), "lead rows are not repeated in the fold");
  }
  assert.match(html, /Criatura · Aplica Derribado \(Maximum: Conflagration\)/);
  assert.match(html, /Sobre ti/);
  assert.match(html, /<div>DES<\/div>|>DES</, "save abilities use Spanish abbreviations");
});

test("3 · one-word fold titles get a short title of their own", () => {
  assert.deepEqual(pn.splitCaption("Reacción: una herramienta imbuida te protege (incluye sus bonificadores)"),
    ["Guardia con herramienta (reacción)", "una herramienta imbuida te protege (incluye sus bonificadores)"]);
  assert.equal(pn.splitCaption("Pruebas: d20, la mejor de 2 · luego Persuasión enfrentada")[0], "Pruebas y Persuasión");
  assert.equal(pn.splitCaption("Milagros: qué da uno (tú o un aliado que veas)")[0], "Milagros · qué da uno");
});

test("4 · the guide shows only the cost of a special activation and keeps it for the filter", () => {
  const item = { name: "Domain", flags: { jjk5e: { technique: "Rot", level: 18, ceCosts: { d1: 20 } } }, system: { activities: acts([["d1", "Expand Domain (20 CE)", "special"]]) } };
  const guide = pn.techniqueGuide(actorOf("Rot", [item]));
  // 3.1: el coste ya está en la etiqueta; el nombre visible no lo repite y el title conserva el nombre completo.
  assert.match(guide, /title="Expandir dominio \(20 EM\)"><span data-en="Expand Domain \(20 CE\)">Expandir dominio<\/span><span class="jjk-tt-sub">20 EM<\/span>/);
  assert.match(guide, /data-activation="special" data-when="Especial"/);
});

test("5 · Ten Shadows folds its untamed shikigami under the ones you can summon", () => {
  const owner = actorOf("Ten Shadows", [], { techTrackers: { shadows: { list: { "Divine Dogs": "tamed" } } } });
  const html = tt.panelSection(owner);
  const tamed = html.indexOf("Divine Dogs"), fold = html.indexOf("Sin domar (9)");
  assert.ok(tamed > 0 && fold > tamed, "tamed first, then the fold");
  assert.match(html, /<details class="jjk-tt-roster-more"><summary data-action="techTracker" data-tracker="view" data-op="fold" data-arg="ref:roster:shadows">/);
  assert.match(html.slice(fold), /data-op="cycle" data-arg="Gama"/, "untamed ones still have their button");
  const fresh = tt.panelSection(actorOf("Ten Shadows", [], { techTrackers: { shadows: { list: { "Divine Dogs": "untamed" } } } }));
  assert.match(fresh, /<details class="jjk-tt-roster-more" open>/, "nothing tamed yet: the list stays open");
});

test("6 · a die count from roll data names its source", async () => {
  const pv = await import("../scripts/jjk-technique-preview.mjs");
  assert.equal(pv.previewFormula("(@flags.jjk5e.ignition)d10", 0, {}), "Ignition d10");
});
