// Cursed Technique Overhaul — Voracity (V.6 "Digestion": Hunger of the Accursed and Regurgitation cost 1 less).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const item = (id) => { const d = techs.find((x) => x._id === id); return { name: d.name, type: "feat", flags: d.flags }; };

test("Digestion lowers Hunger of the Accursed and Regurgitation by 1", async () => {
  const env = createEnv();
  await env.boot();
  const act = (a, name, id) => ({ id, actor: a, item: [...a.items].find((i) => i.name === name), consumption: { scaling: { allowed: false } } });
  const kit = () => [item("i2elcnfEM3PqD4Xu"), item("r1eIkRbHNYcdzsvl")];
  const young = env.addActor({ type: "npc", name: "Young", items: kit() });
  assert.equal(env.jjk.activityCost(act(young, "Hunger of the Accursed", "nCXaUY7ZzL3xGLo4"), young), 3);
  assert.equal(env.jjk.activityCost(act(young, "Regurgitation", "Ve8rA5LYWi4pxv0v"), young), 4);
  const fed = env.addActor({ type: "npc", name: "Fed", items: [...kit(), item("gigQp0SO5fgfeziK")] });
  assert.equal(env.jjk.activityCost(act(fed, "Hunger of the Accursed", "nCXaUY7ZzL3xGLo4"), fed), 2);
  assert.equal(env.jjk.activityCost(act(fed, "Hunger of the Accursed", "RLvJZSjxqfsF9Swz"), fed), 2);
  assert.equal(env.jjk.activityCost(act(fed, "Regurgitation", "Ve8rA5LYWi4pxv0v"), fed), 3);
});
