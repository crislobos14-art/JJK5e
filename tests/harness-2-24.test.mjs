// 2.24: the Foundry mock now counts flat bonuses, keep-highest/lowest and math, and resolves Active Effect UUIDs.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("mock Roll: flat bonuses, @data, kh/kl, floor and [flavor]", async () => {
  const env = createEnv();
  const { Roll } = env.context;
  env.dice.push(7);
  assert.equal((await new Roll("1d20 + 5").evaluate()).total, 12);
  env.dice.push(3, 15);
  const kl = await new Roll("2d20kl").evaluate();
  assert.equal(kl.total, 3);
  assert.deepEqual(kl.dice[0].results.map((r) => r.active), [true, false]);
  env.dice.push(3, 15);
  assert.equal((await new Roll("2d20kh + 1").evaluate()).total, 16);
  env.dice.push(5, 4);
  assert.equal((await new Roll("floor((2d6)/2)[fire]").evaluate()).total, 4);
  env.dice.push(6);
  assert.equal((await new Roll("1d8 + @mod", { mod: 3 }).evaluate()).total, 9);
  assert.equal((await new Roll("1d20 + (-2)").evaluate()).total, 8, "no scripted die: average rounded up");
  env.dice.push(20);
  assert.equal((await new Roll("1d20").evaluate()).isCritical, true);
});

test("mock fromUuid resolves actor and item Active Effects", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "A", items: [{ name: "I", effects: [{ name: "Item effect" }] }] });
  const [fx] = await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Actor effect" }]);
  assert.equal((await env.context.fromUuid(fx.uuid))?.name, "Actor effect");
  const itemFx = [...actor.items][0].effects.contents?.[0] ?? [...[...actor.items][0].effects][0];
  assert.equal(env.context.fromUuidSync(itemFx.uuid)?.name, "Item effect");
});
