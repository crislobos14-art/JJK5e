// Cursed Technique Overhaul — Disaster Storms (CT Reversals "Sunny Day").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const pool = { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } };

test("Sunny Day and Storm Creation exclude each other; the Maximum too", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Weather", items: [pool] });
  const first = (doc) => Object.keys(doc.system.activities)[0];
  const use = (doc, id = first(doc)) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  const sunny = byId("JtzBatC6Xo3Km19m"), storm = byId("ujyEsUgfQSrgLbJD"), sov = byId("3mJStu8usYRZi2wT");
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Sunny Day" }]);
  assert.equal(use(storm), false);
  assert.equal(use(sov, Object.entries(sov.system.activities).find(([, x]) => x.name.startsWith("Divine Storm Sovereign"))[0]), false);
  const b = env.addActor({ type: "npc", name: "Stormy", items: [pool] });
  await b.createEmbeddedDocuments("ActiveEffect", [{ name: "Storm Creation (caster)" }]);
  const sunnyAct = Object.entries(sunny.system.activities).find(([, x]) => x.name.startsWith("Action"))[0];
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { id: sunnyAct, actor: b, item: { flags: sunny.flags } }, {}, {}, {}), false);
});
