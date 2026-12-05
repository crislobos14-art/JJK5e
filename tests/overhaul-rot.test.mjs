// Cursed Technique Overhaul — Rot (V.6 "Rotten Blood", "Rot Techniques").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Rotten Blood is once per turn while hurt, not once per long rest", async () => {
  const rb = byId("P3P35yj02Ltq67v3");
  assert.equal(rb.system.activities.qxwr7MCLQF64tLOc.consumption.targets.length, 0);
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Rotten", system: { attributes: { hp: { value: 20, max: 20 } } } });
  const use = () => env.Hooks.call("dnd5e.preUseActivity", { id: "qxwr7MCLQF64tLOc", actor: a, item: { flags: rb.flags } }, {}, {}, {});
  assert.equal(use(), false, "full HP");
  await a.update({ "system.attributes.hp.value": 19 });
  assert.notEqual(use(), false);
});

test("Crimson Rain deals 1d10 piercing + 2d10 acid", () => {
  const parts = byId("8ob4DIhgqqluRPbD").system.activities.cXkMDciIera9V8e3.damage.parts;
  assert.deepEqual(parts.map((p) => `${p.number}d${p.denomination} ${p.types[0]}`), ["1d10 piercing", "2d10 acid"]);
});
