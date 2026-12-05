// Cursed Technique Overhaul — Divergent Fist (V.6 "Divergent Flow", "Extreme Divergent Flow").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Divergent Flow stores the last hit and deals it again as necrotic; Extreme adds the disorient save", async () => {
  const env = createEnv();
  await env.boot();
  const flowDoc = byId("WwsOi9d6vXukT6rB"), extremeDoc = byId("LopSrEEkD6jZme5o");
  assert.equal(flowDoc.effects[0].flags.dae, undefined, "no DAE expiry racing the module");
  const yuji = env.addActor({ type: "character", name: "Yuji", items: [
    { name: flowDoc.name, type: "feat", flags: flowDoc.flags, effects: flowDoc.effects },
    { name: extremeDoc.name, type: "feat", flags: extremeDoc.flags, effects: extremeDoc.effects }] });
  env.Hooks.callAll("dnd5e.rollDamageV2", [{ total: 9 }, { total: 4 }], { subject: { type: "attack", actor: yuji, item: { name: "Unarmed Strike" } } });
  await env.settle();
  assert.equal(yuji.getFlag("jjk5e", "lastHitDamage"), 13);
  const foe = env.addActor({ type: "npc", name: "Foe" });
  const hits = [];
  foe.applyDamage = async (d) => { hits.push(d); };
  foe.rollSavingThrow = async () => [{ total: 1 }];
  const flowItem = [...yuji.items].find((i) => i.name === "Divergent Flow");
  const fx = { ...structuredClone(flowDoc.effects[0]), origin: flowItem.uuid };
  const doc = { ...fx, updateSource(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) { const x = p.shift(); o = o[x] ??= {}; } o[p[0]] = v; } } };
  env.Hooks.call("preCreateActiveEffect", doc);
  assert.equal(doc.flags.jjk5e.divergentDamage, 13);
  const { updateSource: _updateSource, ...data } = doc;
  await foe.createEmbeddedDocuments("ActiveEffect", [data]);
  await env.jjk.resolveDivergentFlow(foe, [...foe.effects]);
  assert.equal(JSON.stringify(hits), JSON.stringify([[{ value: 13, type: "necrotic" }]]));
  assert.deepEqual([...foe.effects].map((e) => e.name), ["Disoriented"]);
});
