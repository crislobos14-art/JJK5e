// Cursed Technique Overhaul — Dragon Vein (V.6 "World Anchor").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("World Anchor: proficiency + CE modifier temporary hit points", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Anchor", system: { attributes: { prof: 4 }, abilities: { wis: { value: 18, mod: 4 }, cha: { value: 8, mod: -1 } } } });
  assert.equal(env.jjk.worldAnchorTemp(a), 8);
});
