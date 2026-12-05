// Cursed Technique Overhaul — Disaster Verdure (V.6 "Cursed Buds").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const bud = techs.find((d) => d._id === "rAbsflTzfT1qFbq4").effects.find((e) => e.name === "Cursed Bud");
const pool = (max) => ({ name: "Cursed Energy", type: "feat", system: { uses: { max: String(max), spent: 0 } }, flags: { jjk5e: { cePool: true } } });

async function infected() {
  const env = createEnv();
  await env.boot();
  const caster = env.addActor({ type: "npc", name: "Hanami", items: [pool(30)] });
  const target = env.addActor({ type: "npc", name: "Victim", items: [pool(10)], system: { attributes: { hp: { value: 40, max: 40 } } } });
  for (const x of [caster, target]) await [...x.items][0].update({ "system.uses.spent": 5 });
  const hits = [];
  target.applyDamage = async (d) => { hits.push(d); };
  await target.createEmbeddedDocuments("ActiveEffect", [{ ...structuredClone(bud), flags: { jjk5e: { cursedBud: true, budMod: 4, budProf: 3, budCaster: caster.uuid } } }]);
  return { env, caster, target, hits };
}

test("Cursed Bud no longer relies on a Midi OverTime that applied nothing", () => {
  assert.equal(bud.flags.jjk5e.cursedBud, true);
  assert.ok(!bud.changes.some((c) => c.key === "flags.midi-qol.OverTime"));
});

test("Spending CE while infected costs proficiency-bonus hit points; regaining does not", async () => {
  const { target, hits, env } = await infected();
  const p = [...target.items][0];
  await p.update({ "system.uses.spent": 7 });
  await env.settle();
  assert.deepEqual(hits, [3]);
  await p.update({ "system.uses.spent": 2 });
  await env.settle();
  assert.deepEqual(hits, [3]);
});
