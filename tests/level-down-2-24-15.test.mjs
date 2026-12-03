// 2.24.15: level down through dnd5e's advancement manager.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup(levels = 5, xp = 7000) {
  const env = createEnv();
  await env.boot();
  const calls = [];
  const actor = env.addActor({ name: "Yuji", system: { details: { level: levels, xp: { value: xp, max: 14000 } } },
    items: [{ name: "Sorcerer", type: "class", system: { levels } }] });
  env.context.dnd5e = { applications: { advancement: { AdvancementManager: {
    forLevelChange(a, id, delta) { calls.push({ id, delta }); return { steps: [1], render: async () => "rendered" }; } } } } };
  env.context.CONFIG.DND5E = { CHARACTER_EXP_LEVELS: [0, 300, 900, 2700, 6500, 14000, 23000] };
  return { env, actor, calls, J: env.jjk };
}

test("level down asks, lowers extra XP and hands the -1 change to dnd5e", async () => {
  const { env, actor, calls, J } = await setup(5, 14000);
  env.prompts.push(true);
  assert.equal(await J.levelDown(actor), "rendered");
  assert.deepEqual(calls, [{ id: actor.items.find((i) => i.type === "class").id, delta: -1 }]);
  assert.equal(actor.system.details.xp.value, 14000, "unchanged until dnd5e finishes");
  await actor.items.find((i) => i.type === "class").update({ "system.levels": 4 });
  await actor.update({ "system.details.level": 4 });
  env.Hooks.call("dnd5e.advancementManagerComplete", { actor }); await env.settle();
  assert.equal(actor.system.details.xp.value, 2700, "back to the start of level 4");
  assert.deepEqual(env.errors, []);
});

test("cancel does nothing; level 1 is refused", async () => {
  const { env, actor, calls, J } = await setup(5, 7000);
  env.prompts.push(false);
  assert.equal(await J.levelDown(actor), false);
  assert.equal(calls.length, 0);
  assert.equal(actor.system.details.xp.value, 7000);
  const low = await setup(1, 0);
  await low.J.levelDown(low.actor);
  assert.equal(low.calls.length, 0);
  assert.match(low.env.notes.at(-1)[1], /LevelDown\.Min|nivel 1|level 1/);
});

test("2.26.1: a closed level-down manager does not lower XP on a later level-up", async () => {
  const { env, actor, J } = await setup(5, 14000);
  env.prompts.push(true);
  await J.levelDown(actor);               // manager closed without finishing: level stays 5
  env.Hooks.call("dnd5e.advancementManagerComplete", { actor }); await env.settle();
  assert.equal(actor.system.details.xp.value, 14000);
});
