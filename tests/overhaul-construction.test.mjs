// Cursed Technique Overhaul — Construction (V.6 "Insectoid Armor").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const armor = techs.find((d) => d._id === "BQMHIhgw7gdse8gy").effects[0];

test("Insectoid Armor: resistance below 18th level, immunity from 18th", async () => {
  const env = createEnv();
  await env.boot();
  const { levelSwapChanges } = env.jjk;
  assert.equal(levelSwapChanges(armor.changes, armor.flags.jjk5e.levelSwap, 17), null);
  const at18 = levelSwapChanges(armor.changes, armor.flags.jjk5e.levelSwap, 18);
  assert.deepEqual(at18.filter((c) => c.key === "system.traits.di.value").map((c) => c.value).sort(), ["bludgeoning", "piercing", "slashing"]);
  assert.ok(at18.some((c) => c.key === "system.traits.di.bypasses" && c.value === "mgc"));
  assert.ok(!at18.some((c) => c.key.startsWith("system.traits.dr.")));
  assert.ok(at18.some((c) => c.key === "system.attributes.ac.bonus"), "other changes stay");
});
