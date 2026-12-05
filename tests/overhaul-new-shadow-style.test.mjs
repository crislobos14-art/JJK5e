// Cursed Technique Overhaul — New Shadow Style (V.6 "Evening Moon Sword Drawing", "Perfect Shadow Style").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const load = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/${pack}.json`, import.meta.url), "utf8")).documents;
const techs = load("jjk5e-techniques"), feats = load("jjk5e-feats");
const pool = { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } };

test("Perfect Shadow Style: Simple Domain costs no CE", async () => {
  const env = createEnv();
  await env.boot();
  const sd = feats.find((d) => d._id === "rzC1hLKUv2W4uYXK");
  const ps = techs.find((d) => d._id === "QTcy6dQu1j5Lv2Mu");
  const a = env.addActor({ type: "character", name: "Shadow", items: [pool, { name: sd.name, type: "feat", flags: sd.flags }] });
  const item = () => [...a.items].find((i) => i.name === "Simple Domain");
  const act = () => ({ id: "tHOSbbzwvdYegJ6X", actor: a, item: item(), consumption: { scaling: { allowed: false } } });
  assert.equal(env.jjk.activityEnergyProfile(a, act(), {}).cost, 4);
  await a.createEmbeddedDocuments("Item", [{ name: ps.name, type: "feat", flags: ps.flags }]);
  assert.equal(env.jjk.activityCost(act(), a), 0);
  assert.equal(env.jjk.activityEnergyProfile(a, act(), {}).cost, 0);
});

test("Evening Moon interception needs the Simple Domain up", async () => {
  const env = createEnv();
  await env.boot();
  const em = techs.find((d) => d._id === "4hYbnnqfMh0jEC5Y");
  const a = env.addActor({ type: "npc", name: "Draw", items: [pool] });
  const use = () => env.Hooks.call("dnd5e.preUseActivity", { id: "LibkVXhrWQuBNhX9", actor: a, item: { flags: em.flags } }, {}, {}, {});
  assert.equal(use(), false);
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Simple Domain (15 ft)" }]);
  assert.notEqual(use(), false);
});
