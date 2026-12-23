// Cursed Technique Overhaul — Tool Manipulation (V.6 "Floating Tool", "Floating Tool Improvement").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const doc = (id) => structuredClone(techs.find((d) => d._id === id));

test("Floating Tool costs 1 CE with Floating Tool Improvement, 2 without", async () => {
  const env = createEnv();
  await env.boot();
  const item = (d) => ({ name: d.name, type: "feat", flags: d.flags });
  const act = (a) => ({ id: "U55lRROmCeODfjoZ", actor: a, item: [...a.items].find((i) => i.name === "Floating Tool"), consumption: { scaling: { allowed: false } } });
  const plain = env.addActor({ type: "npc", name: "Plain", items: [item(doc("mSD3lm8nPAmP6Uez"))] });
  assert.equal(env.jjk.activityCost(act(plain), plain), 2);
  const better = env.addActor({ type: "npc", name: "Better", items: [item(doc("mSD3lm8nPAmP6Uez")), item(doc("dODAFTjp3chNe4Qs"))] });
  assert.equal(env.jjk.activityCost(act(better), better), 1);
});

test("Guided Control: the imbuement lasts 1 hour per CE spent", async () => {
  const env = createEnv();
  await env.boot();
  const gc = doc("st3cozIWTsDaaE5B");
  const a = env.addActor({ type: "npc", name: "Imbuer", items: [{ name: gc.name, type: "feat", flags: gc.flags }, { name: "Axe", type: "weapon", system: { damage: { base: { number: 1, denomination: 6 } } } }] });
  const item = [...a.items].find((i) => i.name === "Guided Control"), axe = [...a.items].find((i) => i.name === "Axe");
  env.context.foundry.applications.api.DialogV2.prompt = async () => axe.id;
  // 3.28: the effect belongs to the tool; the character gets no bonus for every weapon.
  const { duration } = await env.jjk._sheetRules.imbueTool(a, item, 3);
  assert.equal(duration.value ?? duration.seconds, 3 * 3600);
  assert.equal([...axe.effects].length, 1);
  assert.equal([...a.effects].length, 0);
});
