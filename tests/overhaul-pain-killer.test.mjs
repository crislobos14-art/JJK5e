// Cursed Technique Overhaul — Pain Killer (CT Reversals "Killer Pain").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const kp = techs.find((d) => d._id === "yzYSOexn4zFmK0Wh");

test("Killer Pain: up to the CE modifier at 2 CE per +5 psychic, added to every damage taken", async () => {
  assert.match(kp.system.activities["3drv7wD2oocnfAsX"].consumption.scaling.max, /floor\(max\(@abilities.wis.mod, @abilities.cha.mod\) \/ 2\)/);
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Victim" });
  await a.createEmbeddedDocuments("ActiveEffect", [{ ...structuredClone(kp.effects[0]), flags: { ...kp.effects[0].flags, dnd5e: { scaling: 1 } } }]);
  const dmg = [{ value: 7, type: "slashing" }];
  env.Hooks.call("dnd5e.preCalculateDamage", a, dmg, {});
  assert.equal(JSON.stringify(dmg.map((d) => [d.type, d.value])), JSON.stringify([["slashing", 7], ["psychic", 10]]));
  const heal = [{ value: 7, type: "healing" }];
  env.Hooks.call("dnd5e.preCalculateDamage", a, heal, {});
  assert.equal(heal.length, 1, "healing gets nothing");
});
