// Cursed Technique Overhaul — Cursed Corpse Creation (V.6 "Imbuement").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

const pool = (max, spent) => ({ name: "Cursed Energy", type: "feat", system: { uses: { max: String(max), spent } }, flags: { jjk5e: { cePool: true } } });

test("Imbue moves CE from the creator into the core, capped by the core's free space", async () => {
  const env = createEnv();
  await env.boot();
  assert.equal(env.jjk.imbueAmount(30, 20, 8), 8);
  assert.equal(env.jjk.imbueAmount(-3, 20, 8), 0);
  const maker = env.addActor({ type: "character", name: "Maker", items: [pool(20, 0)] });
  const corpse = env.addActor({ type: "npc", name: "Corpse", items: [pool(10, 10)] });
  await [...maker.items][0].update({ "system.uses.spent": 0 });
  await [...corpse.items][0].update({ "system.uses.spent": 4 });
  env.game.user.targets = new Set([{ actor: corpse }]);
  env.prompts.push(50);
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "KqygVhuTM4tZcTPS", actor: maker, item: {} }, {}, {});
  await env.settle();
  assert.equal(env.jjk.poolValue([...corpse.items][0]), 10, "full core");
  assert.equal(env.jjk.poolValue([...maker.items][0]), 16, "the creator paid what the core took");
});

test("Imbue without a targeted core does nothing", async () => {
  const env = createEnv();
  await env.boot();
  const maker = env.addActor({ type: "character", name: "Maker", items: [pool(20, 0)] });
  await [...maker.items][0].update({ "system.uses.spent": 0 });
  env.game.user.targets = new Set();
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "KqygVhuTM4tZcTPS", actor: maker, item: {} }, {}, {});
  await env.settle();
  assert.equal(env.jjk.poolValue([...maker.items][0]), 20);
});
