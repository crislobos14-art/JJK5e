import assert from "node:assert/strict";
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

test("3.17 · el selector de una técnica inversa muestra la tabla de sus usos", () => {
  const act = (id, name, type) => [id, { id, name, sort: 0, activation: { type } }];
  const reversal = { id: "r1", name: "Dark Fog", flags: { jjk5e: { technique: "Starlight Symphony", reversal: true, ceCosts: { a1: 2 } } },
    system: { activities: new Map([act("a1", "Dark Fog (2 CE per 10 ft)", "action"), act("a2", "Dark Fog: end", "bonus")]) } };
  const actor = { isOwner: true, effects: [], items: [reversal], flags: { jjk5e: { technique: "Starlight Symphony" } },
    getFlag: (_n, k) => ({ technique: "Starlight Symphony" })[k] };
  reversal.actor = actor;
  const html = tt.choiceTable(reversal);
  assert.match(html, /jjk-tt-guide/);
  assert.match(html, /data-arg="a1"/);
  assert.match(html, /data-arg="a2"/);
  assert.match(html, /Inversión/);
});
