// Cursed Technique Overhaul — Inverse (V.6 "Inversion"; CT Reversals "Power Inversion").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("Inversion arithmetic follows the manual's examples", async () => {
  const env = createEnv();
  await env.boot();
  const { invertDamage } = env.jjk;
  assert.equal(invertDamage(90, { limit: 100, threshold: 20 }), 70);
  assert.equal(invertDamage(10, { limit: 100, threshold: 20 }), 90);
  assert.equal(invertDamage(100, { limit: 80, threshold: 20 }), 80, "Power Inversion example");
  assert.equal(invertDamage(10, { limit: 5, threshold: 20 }), 10, "a negative result leaves the damage unchanged");
});

test("Inverse active: applied damage is rescaled; without it nothing changes", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Inv", system: { attributes: { prof: 4 }, abilities: { wis: { value: 18, mod: 4 }, cha: { value: 10, mod: 0 } } } });
  const hit = () => [{ value: 6, type: "fire" }, { value: 4, type: "slashing" }];
  const plain = hit();
  env.Hooks.call("dnd5e.calculateDamage", a, plain, {});
  assert.equal(plain[0].value + plain[1].value, 10);
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Inverse" }]);
  const d = hit();
  env.Hooks.call("dnd5e.calculateDamage", a, d, {});
  assert.equal(d[0].value + d[1].value, 72 - 10, "limit 4×18 = 72, threshold 16: 10 becomes 62");
});
