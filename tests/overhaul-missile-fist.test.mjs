// Cursed Technique Overhaul — Missile Fist (V.6 "Missile Impact", "Maximum: Brutal Bombardment").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Free Missile Fists need the bonus-action activation this turn", async () => {
  const env = createEnv();
  await env.boot();
  const mi = byId("I0xFb7zyyLxQKE7A");
  const a = env.addActor({ type: "npc", name: "Fists", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const free = () => env.Hooks.call("dnd5e.preUseActivity", { id: "K6aEdttnEcMMU7Kc", actor: a, item: { flags: mi.flags } }, {}, {}, {});
  assert.equal(free(), false);
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "euBB1jHwDj5pSPJe", actor: a, item: { flags: mi.flags } }, {}, {});
  await env.settle();
  assert.notEqual(free(), false);
});

test("Brutal Bombardment charges its extra CE on the main wave (+3d8 each)", () => {
  const bb = byId("ExKo8huWEv4TTFFX");
  assert.equal(bb.flags.jjk5e.ceSteps.hEA4OYlwEM5hHr1X, 1);
  const a = bb.system.activities.hEA4OYlwEM5hHr1X;
  assert.equal(a.consumption.scaling.allowed, true);
  assert.equal(a.damage.parts[0].scaling.formula, "3d8");
});
