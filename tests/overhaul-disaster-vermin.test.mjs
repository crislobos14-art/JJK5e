// Cursed Technique Overhaul — Disaster Vermin (CT Reversals "Stillbirth Colony").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function colony(save) {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Patient", system: { attributes: { hp: { value: 10, max: 30, temp: 0 } } } });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Stillbirth Colony", flags: { jjk5e: { rejectHealing: true, rejectDC: 15 } } }]);
  a.rollSavingThrow = async () => [{ total: save }];
  return { env, a };
}

test("Stillbirth Colony: a failed save wastes the healing", async () => {
  const { env, a } = await colony(5);
  assert.equal(env.Hooks.call("dnd5e.preApplyDamage", a, -8, { "system.attributes.hp.value": 18 }, {}), false);
  await env.settle();
  assert.equal(a.system.attributes.hp.value, 10);
});

test("Stillbirth Colony: a success lets the healing in; damage is never held", async () => {
  const { env, a } = await colony(20);
  assert.equal(env.Hooks.call("dnd5e.preApplyDamage", a, -8, { "system.attributes.hp.value": 18 }, {}), false);
  await env.settle();
  assert.equal(a.system.attributes.hp.value, 18);
  assert.notEqual(env.Hooks.call("dnd5e.preApplyDamage", a, 5, { "system.attributes.hp.value": 13 }, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preApplyDamage", a, 0, { "system.attributes.hp.temp": 6 }, {}), false, "temporary hit points are checked too");
});
