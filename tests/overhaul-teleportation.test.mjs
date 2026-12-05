// Cursed Technique Overhaul — Teleportation (V.6 "Teleport", "Improved Marking").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Teleport marks: 2 × CE mod, 3 × from 11th level", () => {
  const max = techs.find((d) => d._id === "XgpkqX2WVbuoEe3W").system.uses.max;
  const at = (level, mod) => Function("floor", "min", "max", `return ${max
    .replaceAll("@details.level", level).replaceAll("@abilities.wis.mod", mod).replaceAll("@abilities.cha.mod", 0)}`)(Math.floor, Math.min, Math.max);
  assert.equal(at(10, 4), 8);
  assert.equal(at(11, 4), 12);
  assert.equal(at(20, 5), 15);
});

import { createEnv } from "./harness/foundry-mock.mjs";
const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;

test("Perfected Teleport: teleporting costs 1 CE, casting Teleport 8 − CE mod", async () => {
  const env = createEnv();
  await env.boot();
  const item = (id, list = techs) => { const d = list.find((x) => x._id === id); return { name: d.name, type: "feat", flags: d.flags }; };
  const act = (a, name, id) => ({ id, actor: a, item: [...a.items].find((i) => i.name === name), consumption: { scaling: { allowed: false } } });
  const kit = ["XgpkqX2WVbuoEe3W", "BqyAkex2Rh3zkicX", "HNOXHeofJKDjUaXx"].map((id) => item(id));
  const abilities = { wis: { value: 18, mod: 4 }, cha: { value: 10, mod: 0 } };
  const plain = env.addActor({ type: "npc", name: "Plain", system: { abilities }, items: kit });
  assert.equal(env.jjk.activityCost(act(plain, "Teleport", "HDAzFniPvfLmVc8K"), plain), 2);
  assert.equal(env.jjk.activityCost(act(plain, "Mastered Teleport", "Lu6UGCZdxpVaSSdR"), plain), 8);
  const pro = env.addActor({ type: "npc", name: "Pro", system: { abilities }, items: [...kit.map((k) => structuredClone(k)), item("Me90W7kGtBmtDa4X", feats)] });
  assert.equal(env.jjk.activityCost(act(pro, "Teleport", "HDAzFniPvfLmVc8K"), pro), 1);
  assert.equal(env.jjk.activityCost(act(pro, "Improved Teleport", "ZYDoOOjcalF9uP1m"), pro), 1);
  assert.equal(env.jjk.activityCost(act(pro, "Mastered Teleport", "dAzQeggwaJmbasVJ"), pro), 1);
  assert.equal(env.jjk.activityCost(act(pro, "Mastered Teleport", "Lu6UGCZdxpVaSSdR"), pro), 8 - env.jjk.ceMod(pro));
  assert.ok(env.jjk.ceMod(pro) > 0);
});
