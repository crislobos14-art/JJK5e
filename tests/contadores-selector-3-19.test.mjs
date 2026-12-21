import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false },
  users: [{ id: "p1", isGM: false, active: true }], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } },
  modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const tt = await import("../scripts/jjk-technique-trackers.mjs");
const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

function actorOf(technique, flags = {}) {
  const items = docs.filter((i) => i.flags?.jjk5e?.technique === technique).map((i) => structuredClone(i));
  const store = { technique, techTrackers: {}, ...flags };
  const actor = { id: "a", name: "Hakari", isOwner: true, effects: [], items, flags: { jjk5e: store },
    getFlag: (_n, k) => store[k], system: { details: { level: 11 }, attributes: { prof: 4, hp: { max: 90 } }, abilities: { wis: { mod: 4 }, cha: { mod: 2 } } } };
  items.get = (id) => items.find((i) => i.id === id);
  for (const i of items) { i.id = i._id; i.actor = actor; i.system.activities = new Map(Object.entries(i.system.activities ?? {}).map(([id, a]) => [id, { ...a, id }])); }
  return actor;
}

test("3.19 · el selector de Pachinko Fever muestra la expectativa con pasos rápidos", () => {
  const actor = actorOf("Pachinko Fever", { techTrackers: { expectation: { value: 60 } } });
  const item = actor.items.find((i) => i.name === "Domain Expansion: Idle Death Gamble");
  const html = tt.choiceTable(item);
  assert.match(html, /jjk-choice-counters/);
  for (const n of [-10, 10, 25, 50]) assert.match(html, new RegExp(`data-tracker="expectation" data-op="add" data-arg="${n}"`));
  assert.match(html, /Apostar: d20 \+ 6/);
});

test("3.19 · con un evento activo aparece el botón para tirar los dados del jackpot", () => {
  const actor = actorOf("Pachinko Fever", { pachinkoEvent: { key: "seat", die: 10, rounds: 5, time: 0 } });
  const item = actor.items.find((i) => i.name === "Domain Expansion: Idle Death Gamble");
  assert.match(tt.choiceTable(item), /data-arg="JfyV0rpkejrL2IBd"[^]*Jackpot: tirar 3d10/);
  const idle = actorOf("Pachinko Fever");
  assert.doesNotMatch(tt.choiceTable(idle.items.find((i) => i.name === "Domain Expansion: Idle Death Gamble")), /Jackpot: tirar/);
});

test("3.19 · Fa Jin muestra sus cargas de Jin con botones para sumar y gastar", () => {
  const actor = actorOf("Fa Jin", { techTrackers: { jin: { value: 2 } } });
  const html = tt.choiceTable(actor.items.find((i) => i.name === "Store and Release"));
  assert.match(html, /Cargas de Jin/);
  assert.match(html, /data-tracker="jin" data-op="inc"/);
  assert.match(html, /data-tracker="jin" data-op="dec"/);
});
