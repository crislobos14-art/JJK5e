// Cursed Technique Overhaul — Regalia (V.6 "Regalia", "Cursed Wave").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Regalia strikes and Cursed Wave need the Regalia manifested", async () => {
  const env = createEnv();
  await env.boot();
  const reg = byId("akoptGrJDbodhSRV"), wave = byId("PGx9JDu1JoHTHWuk");
  const a = env.addActor({ type: "npc", name: "Bearer", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const use = (doc, id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  const waveId = Object.keys(wave.system.activities)[0];
  assert.equal(use(reg, "6n7ztqbNWA03K4hw"), false);
  assert.equal(use(wave, waveId), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(reg.effects[0])]);
  assert.notEqual(use(reg, "6n7ztqbNWA03K4hw"), false);
  assert.notEqual(use(wave, waveId), false);
});
