// Cursed Technique Overhaul — G Warstaff (V.6 "Warstaff").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const staff = techs.find((d) => d._id === "lPvmTuuxb9GiKkQ4");
const panel = staff.effects.find((e) => e._id === "m9hneqV0Jrc1BMMd");

test("Panels stack one second each up to the proficiency bonus; foresight needs the seconds", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Reader", system: { attributes: { prof: 2 } },
    items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const [item] = await a.createEmbeddedDocuments("Item", [{ name: "Warstaff", type: "feat", flags: staff.flags }]);
  const foe = env.addActor({ type: "npc", name: "Foe" });
  env.game.user.targets = new Set([{ actor: foe }]);
  const foresight3 = { id: "U7F4yTcIZ447z471", actor: a, item };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", foresight3, {}, {}, {}), false);
  const data = { ...structuredClone(panel), origin: item.uuid };
  for (let i = 0; i < 3; i++) if (env.Hooks.call("preCreateActiveEffect", { ...data, parent: foe }) !== false) await foe.createEmbeddedDocuments("ActiveEffect", [structuredClone(data)]);
  assert.equal(env.jjk.secondsMarked(foe, a), 2, "capped at proficiency 2");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", foresight3, {}, {}, {}), false, "3 s is beyond proficiency 2");
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", { ...foresight3, id: "goNV077dC7CKHtnH" }, {}, {}, {}), false);
});
