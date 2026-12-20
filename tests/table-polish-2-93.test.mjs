import assert from "node:assert/strict";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false }, users: [], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const pn = await import("../scripts/jjk-technique-panels.mjs");
const pv = await import("../scripts/jjk-technique-preview.mjs");
const names = await import("../scripts/jjk-technique-names-es.mjs");

test("1 · formulas: dice modifiers, bracketed faces and unreadable roll data become plain text", () => {
  const data = { details: { level: 6 }, prof: 3 };
  assert.equal(pv.previewFormula("2d20kh + (2 * floor(min(@details.level, 3) / 3) + floor(min(@details.level, 6) / 6))", 0, data), "2d20kh + 3");
  assert.equal(pv.previewFormula("(2)d(6 + 2 * (floor(min(@details.level, 6) / 6) + floor(min(@details.level, 11) / 11)))", 0, data), "2d8");
  assert.equal(pv.previewFormula("(@jjk.resolveDice)d(6 + 2 * floor(min(@details.level, 6) / 6))", 0, data), "Resolve d8", "2.94: a die count from roll data names its source");
  assert.equal(pv.previewFormula("(@flags.jjk5e.ignition)d10", 0, data), "Ignition d10");
  assert.equal(pv.previewFormula("(@other.count)d8", 0, data), "Xd8", "an unknown count reads as X");
  assert.equal(pv.previewFormula("4d8r1 - 1", 0, data), "4d8r1 - 1");
  assert.equal(pv.previewFormula("1d20 + @skills.per.total", 0, {}), "1d20 + Persuasión");
  assert.equal(pv.previewFormula("3 * max(@abilities.str.mod, @abilities.dex.mod)", 0, {}), "3 × el mayor de mod. FUE/mod. DES");
  assert.equal(pv.previewFormula("floor(@attributes.hp.max / 2)", 0, {}), "PG máx. / 2");
  assert.equal(pv.previewFormula("@unknown + 1", 0, {}), "@unknown + 1", "unknown roll data is left as written");
});

test("2 · units follow the reader's language", () => {
  const a = { id: "x", range: { value: "30", units: "ft" }, duration: { value: "1", units: "minute" } };
  assert.equal(pv.previewStats(a, 0, "", { localize: true }), "30 pies · 1 minuto");
  assert.equal(pv.previewStats({ ...a, duration: { value: "10", units: "round" } }, 0, "", { localize: true }), "30 pies · 10 asaltos");
});

test("3 · long fold captions keep a short title and show the rest when opened", () => {
  assert.deepEqual(pn.splitCaption("Daño de atracción según tamaño (orden: Imai → Acrux → Mimosa)"), ["Daño de atracción según tamaño", "orden: Imai → Acrux → Mimosa"]);
  assert.deepEqual(pn.splitCaption("Death Swarm (en el dominio, acción): hasta 5 shikigami marinos, cada uno da un golpe"),
    ["Death Swarm (en el dominio, acción)", "hasta 5 shikigami marinos, cada uno da un golpe"]);
  assert.deepEqual(pn.splitCaption("Probabilidad del multiplicador (al terminar el evento, d10 asaltos) (mejor de 3d20)"),
    ["Probabilidad del multiplicador", "al terminar el evento, d10 asaltos · mejor de 3d20"]);
  assert.deepEqual(pn.splitCaption("Corta"), ["Corta", ""]);
  const html = pn.table("Daño de atracción según tamaño (orden: Imai → Acrux → Mimosa)", ["A", "B"], [{ cells: ["1", "2"] }]);
  assert.match(html, /<span>Daño de atracción según tamaño<\/span>/);
  assert.match(html, /<p class="jjk-tt-ref-note">orden: Imai → Acrux → Mimosa<\/p>/);
  assert.match(html, /title="Daño de atracción según tamaño \(orden/);
});

test("4 · every technique activity has a Spanish name; unknown names stay as they are", async () => {
  const fs = await import("node:fs");
  const data = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
  const missing = data.filter((i) => i.flags?.jjk5e?.technique).flatMap((i) => Object.values(i.system?.activities ?? {}))
    .filter((a) => a.name && !Object.hasOwn(names.ACTIVITY_ES, a.name)).map((a) => a.name);
  assert.deepEqual(missing, []);
  assert.equal(names.activityNameEs("Expand Domain (20 CE)"), "Expandir dominio (20 EM)");
  assert.equal(names.activityNameEs("Something new"), "Something new");
  for (const [en, es] of Object.entries(names.ACTIVITY_ES)) {
    assert.deepEqual((es.match(/\d+/g) ?? []).sort(), (en.match(/\d+/g) ?? []).sort(), `numbers kept: ${en}`);
    assert.doesNotMatch(es, /\bCE\b|\bHP\b|\bft\b/, `Spanish units: ${es}`);
  }
});

test("5 · profile tables: Spanish names, cost tag with the effect, no lone 'Especial'", () => {
  const acts = new Map([["r1", { id: "r1", name: "Reversion (1 CE): reroll your attack/save", activation: { type: "reaction" }, range: { value: "30", units: "ft" } }],
    ["r2", { id: "r2", name: "Reversion without a reaction (prof per round)", activation: { type: "special" } }]]);
  const item = { name: "Reversion", flags: { jjk5e: { technique: "Retrograde", level: 1, ceCosts: { r1: 1 } } }, system: { activities: acts, uses: {} } };
  const actor = { name: "A", isOwner: false, items: [item], effects: [], statuses: new Set(), getFlag: (_s, k) => (k === "technique" ? "Retrograde" : undefined),
    system: { details: { level: 6 }, attributes: { prof: 3 }, abilities: {} } };
  const html = pn.techniquePanel(actor);
  assert.match(html, /Reversion \(1 EM\): repite tu ataque o salvación/);
  assert.match(html, /<b class="jjk-tt-cost">1 EM<\/b> 30 pies · Reacción/);
  assert.doesNotMatch(html, /Especial/);
  assert.match(html, /<th>EM · /, "cost and effect share one column");
  assert.doesNotMatch(html, /<th>EM base<\/th>/);
});
