// Cursed Technique Overhaul — Retrograde (CT Reversals "Prograde").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const pg = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents.find((d) => d._id === "YbJkrXiiQXhlg5Xf");

test("Certain Victory applies its own effect", () => {
  const act = Object.values(pg.system.activities).find((a) => a.name.startsWith("Certain Victory"));
  assert.equal(act.effects[0]._id, "certainVictory01");
});

test("Certain Defeat adds necrotic once per round only", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Doomed" });
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(pg.effects.find((e) => e.name === "Certain Defeat"))]);
  const hits = [];
  a.applyDamage = async (d, o) => { hits.push(o?.jjk5eCertainDefeat); };
  env.Hooks.callAll("dnd5e.applyDamage", a, 5, {});
  await env.settle();
  env.Hooks.callAll("dnd5e.applyDamage", a, 5, {});
  await env.settle();
  assert.deepEqual(hits, [true]);
});
