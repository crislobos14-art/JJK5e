// Cursed Technique Overhaul — Explosive Flesh (V.6 "Self-Destruction", "Stronger Explosions", "True Art").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Tiny throws cost at least 1 HP (Con mod is treated as min of 1); True Art makes body parts free", () => {
  assert.equal(byId("xHgNg53HKZU5LCTU").system.activities.NLcCKxIkkfcTz8Aw.consumption.targets[0].value, "max(1, @abilities.con.mod)");
  assert.deepEqual(byId("Rzlgaj4eRo9sh64x").flags.jjk5e.freeInDomain, ["Self-Destruction", "Guerilla Tactics"]);
});

test("Stronger Explosions widen the explosion radius by 5 ft", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Bomber", items: [
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } },
    { name: "Stronger Explosions", type: "feat", flags: { jjk5e: { technique: "Explosive Flesh" } } }] });
  const activity = { id: "NU0xajTEMJzTa0in", actor: a, item: { name: "Self-Destruction", flags: { jjk5e: { technique: "Explosive Flesh" } } },
    target: { template: { size: "15" } }, updateSource(c) { this.target.template.size = c["target.template.size"]; } };
  env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}, {});
  assert.equal(activity.target.template.size, "20");
});
