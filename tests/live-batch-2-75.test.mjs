// The "JJK5e: checks that need a real Foundry world" Quench batch reaches its helpers through api.testing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("api.testing exposes what the live batch calls", async () => {
  const env = createEnv();
  await env.boot();
  env.Hooks.callAll("ready");
  await env.settle();
  const testing = env.game.modules.get("jjk5e").api?.testing ?? {};
  for (const name of ["objectTransfigCost", "applyObjectTransfig", "undoObjectTransfig", "midiNeedsGMForArea", "domainGeometry", "feetToUnits", "soulRepelTake"])
    assert.equal(typeof testing[name], "function", name);
  assert.equal(testing.soulRepelTake({ left: 6, next: 2 }), 2);
  assert.equal(testing.feetToUnits({ grid: { units: "m" } }, 60), 18);
});
