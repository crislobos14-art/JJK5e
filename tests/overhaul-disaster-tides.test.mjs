// Cursed Technique Overhaul — Disaster Tides (V.6 "Water Defensive Ring").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const ring = techs.find((d) => d._id === "8R4ubskMKSNo9cjj");

test("Water Defensive Ring cannot be raised again while a ring is up (action or reaction)", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Dagon", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const use = (id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: ring.flags } }, {}, {}, {});
  const ids = Object.keys(ring.system.activities);
  assert.notEqual(use(ids[0]), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(ring.effects[0])]);
  for (const id of ids) assert.equal(use(id), false);
});
