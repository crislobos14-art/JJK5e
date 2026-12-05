// Cursed Technique Overhaul — Cursed Cannon (V.6 "Maximum: Granita Lusso", "Il Gran Dolce").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

async function cannoneer() {
  const env = createEnv();
  await env.boot();
  const dolce = byId("fXBj2a32DG28BgH1");
  const a = env.addActor({ type: "character", name: "Cannon", items: [
    { name: dolce.name, type: "feat", flags: dolce.flags },
    { name: "Granite Blast", type: "feat", flags: { jjk5e: { technique: "Cursed Cannon" } } },
    { name: "Dessert Deluge", type: "feat", flags: { jjk5e: { technique: "Cursed Cannon" } } }] });
  return { env, a, item: (n) => [...a.items].find((i) => i.name === n) };
}

test("After Il Gran Dolce, burnout still allows Granite Blast and nothing else", async () => {
  const { env, a, item } = await cannoneer();
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Technique Burnout", flags: { jjk5e: { kind: "burnout" } } }]);
  assert.equal(env.jjk.burnoutBlocks(a, item("Granite Blast")), false);
  assert.equal(env.jjk.burnoutBlocks(a, item("Dessert Deluge")), true);
});

test("Granita Lusso's own burnout blocks Granite Blast too", async () => {
  const { env, a, item } = await cannoneer();
  const fx = byId("0Vvjb032PUzeQY5O").effects[0];
  assert.equal(fx.flags.jjk5e.burnout, true);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(fx)]);
  assert.equal(env.jjk.burnoutBlocks(a, item("Granite Blast")), true);
});

test("Using Granita Lusso applies its burnout once", async () => {
  const { env, a } = await cannoneer();
  const lusso = byId("0Vvjb032PUzeQY5O");
  const [it] = await a.createEmbeddedDocuments("Item", [{ name: lusso.name, type: "feat", flags: lusso.flags, effects: lusso.effects }]);
  const activity = { id: "K5tMSDrkCbisKcMD", actor: a, item: it };
  env.Hooks.callAll("dnd5e.postUseActivity", activity, {}, {});
  await env.settle();
  env.Hooks.callAll("dnd5e.postUseActivity", activity, {}, {});
  await env.settle();
  assert.equal([...a.effects].filter((e) => e.flags?.jjk5e?.burnout).length, 1);
});
