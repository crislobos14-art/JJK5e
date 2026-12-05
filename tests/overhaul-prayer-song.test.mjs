// Cursed Technique Overhaul — Prayer Song (V.6 "Caesura"; CT Reversals "Sad Song").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Caesura only while dancing; Prayer cannot start during Sad Song", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Dancer", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const cae = byId("tigG746ROVPhGTyr"), prayer = byId("O8EAishBxZWvLMqb");
  const use = (doc, id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  const caeId = Object.keys(cae.system.activities)[0];
  assert.equal(use(cae, caeId), false);
  const [beat] = await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Prayer (turn 3)" }]);
  assert.notEqual(use(cae, caeId), false);
  await beat.delete();
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Sad Song" }]);
  assert.equal(use(prayer, "JFf7uuFbevBJos36"), false);
});

test("Fortissimo is an on-hit option that needs Prayer", () => {
  const fo = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents.find((d) => d._id === "rCDSPQOLsec0G2cg");
  assert.equal(fo.system.activities.jtwAr9qjqwfeHwW5.activation.type, "special");
  assert.deepEqual(fo.flags.jjk5e.needsEffect.names, ["Prayer"]);
});
