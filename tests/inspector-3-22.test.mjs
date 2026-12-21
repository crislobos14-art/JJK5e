import assert from "node:assert/strict";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game ??= { i18n: { lang: "es" } };
const ins = await import("../scripts/jjk-inspector.mjs");

const SRC = "Compendium.jjk5e.jjk5e-feats.Item.AAAAAAAAAAAAAAAA";
const item = (over = {}) => ({ id: "IIIIIIIIIIIIIIII", name: "Spatial Skirmishing",
  _stats: { compendiumSource: SRC }, flags: { jjk5e: { rev: "new", ceCosts: { act1: 1 } } },
  system: { activities: new Map([["act1", { id: "act1" }]]) }, ...over });
const actor = (items, effects = [], flags = { technique: "Limitless" }) => ({ id: "ZZZZZZZZZZZZZZZZ", uuid: "Actor.ZZZZZZZZZZZZZZZZ", name: "Gojo", flags: { jjk5e: flags }, items, effects });
const index = new Map([["jjk5e-feats", new Map([["AAAAAAAAAAAAAAAA", { name: "Spatial Skirmishing", rev: "new" }]])]]);
const kinds = (findings) => findings.map((f) => f.kind).sort();

test("3.22 · un actor sano no da hallazgos salvo la técnica sin rasgos", () => {
  assert.deepEqual(kinds(ins.inspectWorld({ actors: [actor([item()])] }, index)), ["technique-missing"]);
  const limitless = item({ flags: { jjk5e: { rev: "new", technique: "Limitless", ceCosts: { act1: 1 } } } });
  assert.deepEqual(ins.inspectWorld({ actors: [actor([limitless])] }, index), []);
});

test("3.22 · detecta costes rotos o no válidos, origen perdido, versión antigua y duplicados", () => {
  const broken = item({ flags: { jjk5e: { rev: "old", technique: "Limitless", ceCosts: { gone: 2, act1: -1 } } } });
  const copy = item({ id: "JJJJJJJJJJJJJJJJ", flags: { jjk5e: { rev: "new", technique: "Limitless" } } });
  const lost = item({ id: "KKKKKKKKKKKKKKKK", _stats: { compendiumSource: "Compendium.jjk5e.jjk5e-feats.Item.BBBBBBBBBBBBBBBB" }, flags: { jjk5e: { technique: "Limitless" } } });
  const found = ins.inspectWorld({ actors: [actor([broken, copy, lost])] }, index);
  assert.deepEqual(kinds(found), ["bad-cost", "broken-cost", "broken-source", "duplicate", "outdated"]);
  assert.equal(found[0].severity, "error", "los errores van primero");
});

test("3.22 · detecta efectos huérfanos y rasgos de otra técnica", () => {
  const own = item({ flags: { jjk5e: { technique: "Limitless" } } });
  const other = item({ id: "OOOOOOOOOOOOOOOO", name: "Cleave", _stats: {}, flags: { jjk5e: { technique: "Shrine" } } });
  const effects = [{ name: "Blue", origin: "Actor.ZZZZZZZZZZZZZZZZ.Item.XXXXXXXXXXXXXXXX" }, { name: "Ok", origin: "Actor.ZZZZZZZZZZZZZZZZ.Item.IIIIIIIIIIIIIIII" },
    { name: "Off", disabled: true, origin: "Actor.ZZZZZZZZZZZZZZZZ.Item.XXXXXXXXXXXXXXXX" }];
  assert.deepEqual(kinds(ins.inspectWorld({ actors: [actor([own, other], effects)] }, index)), ["orphan-effect", "technique-other"]);
});

test("3.22 · ignora actores sin nada de JJK5e y el informe escapa el HTML", () => {
  assert.deepEqual(ins.inspectWorld({ actors: [{ id: "x", name: "Goblin", flags: {}, items: [{ name: "Scimitar", flags: {} }], effects: [] }] }, index), []);
  const html = ins.reportHTML([{ severity: "warn", kind: "duplicate", actor: "<b>", item: "x", detail: "d", fix: "f" }]);
  assert.match(html, /&lt;b&gt;/);
  assert.doesNotMatch(html, /<b>/);
});

test("3.22 · el Inspector está en el menú JJK solo para el GM", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /\["inspector", "fa-solid fa-stethoscope", "Tools\.Inspector", \(\) => game\.modules\.get\(MODULE_ID\)\?\.api\?\.inspector\?\.open\?\.\(\), true, true\]/);
  assert.ok(JSON.parse(fs.readFileSync(new URL("../module.json", import.meta.url))).esmodules.includes("scripts/jjk-inspector.mjs"));
});

test("3.22 · abrir el Inspector lee los compendios, muestra el informe y lo exporta en JSON", async () => {
  const saved = [], shown = [];
  const pack = { metadata: { packageName: "jjk5e", name: "jjk5e-feats" }, documentName: "Item",
    getIndex: async ({ fields }) => { assert.deepEqual(fields, ["flags.jjk5e.rev"]); return [{ _id: "AAAAAAAAAAAAAAAA", name: "Spatial Skirmishing", flags: { jjk5e: { rev: "new" } } }]; } };
  globalThis.game = { i18n: { lang: "es" }, user: { isGM: true }, version: "14.360", system: { id: "dnd5e", version: "6.1.2" },
    modules: { get: () => ({ version: "3.22.0" }) }, packs: [pack],
    actors: [actor([item({ flags: { jjk5e: { rev: "old", technique: "Limitless" } } })])] };
  globalThis.ui = { notifications: { warn() {} } };
  globalThis.foundry = { applications: { api: { DialogV2: { wait: async (o) => { shown.push(o.content); return "export"; } } } },
    utils: { saveDataToFile: (data, type, name) => saved.push({ data, type, name }) } };
  const report = await ins.openInspector();
  assert.deepEqual(report.findings.map((f) => f.kind), ["outdated"]);
  assert.match(shown[0], /Hay una versión más nueva/);
  assert.equal(saved[0].type, "application/json");
  assert.match(saved[0].name, /^jjk5e-inspector-\d{4}-\d{2}-\d{2}\.json$/);
  assert.equal(JSON.parse(saved[0].data).system, "dnd5e 6.1.2");
  game.user.isGM = false;
  assert.equal(await ins.openInspector(), undefined, "un jugador no puede abrirlo");
});
