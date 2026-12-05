// Cursed Technique Overhaul — Fa Jin (V.6 "Fist of Explosive Power", "Maximize Potential Energy"; CT Reversals "Negative Jin").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

async function fighter(extra = []) {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Jin", items: [
    { name: "Store and Release", type: "feat", system: { uses: { max: "6", spent: 0 } }, flags: { jjk5e: { technique: "Fa Jin" } } }, ...extra] });
  await [...a.items][0].update({ "system.uses.spent": 2 });
  return { env, a, store: [...a.items][0] };
}

test("Fist of Explosive Power spends the Jin charges used and refuses without enough", async () => {
  const { env, a, store } = await fighter();
  const blast = { id: "5bGgr3ZlxuYKmqhs", actor: a, item: {}, target: { template: { size: "30" } }, damage: { parts: [] } };
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", blast, { scaling: 4 }, {}), false, "5 needed, 4 stored");
  const cfg = { scaling: 2 };
  assert.notEqual(env.Hooks.call("dnd5e.preActivityConsumption", blast, cfg, {}), false);
  env.Hooks.callAll("dnd5e.postUseActivity", blast, cfg, {});
  await env.settle();
  assert.equal(Number(store.system.uses.spent), 5);
  assert.equal(byId("Qg7EnOsToGuy1kOy").system.activities["5bGgr3ZlxuYKmqhs"].consumption.scaling.allowed, true, "the edged blast scales too");
});

test("Maximize Potential Energy: 3+ charges widen the blast by 30 ft and turn it to thunder", async () => {
  const { env, a } = await fighter([{ name: "Maximize Potential Energy", type: "feat", flags: { jjk5e: { technique: "Fa Jin" } } }]);
  const blast = { id: "fZFMhutSZEES7qco", actor: a, item: {}, target: { template: { size: "15" } }, damage: { parts: [{ number: 2, denomination: 6, types: ["bludgeoning"] }] },
    updateSource(c) { this.target.template.size = c["target.template.size"]; this.damage.parts = c["damage.parts"]; } };
  env.Hooks.call("dnd5e.preActivityConsumption", blast, { scaling: 2 }, {});
  assert.equal(blast.target.template.size, "45");
  assert.equal(JSON.stringify(blast.damage.parts[0].types), "[\"thunder\"]");
});

test("Negative Jin is spent on the bearer's next damage roll", async () => {
  const env = createEnv();
  await env.boot();
  const foe = env.addActor({ type: "npc", name: "Foe" });
  await foe.createEmbeddedDocuments("ActiveEffect", [structuredClone(byId("LyztajWyOpeblwfk").effects[0])]);
  env.Hooks.callAll("dnd5e.rollDamageV2", [{ total: 3 }], { subject: { actor: foe, item: {} } });
  await env.settle();
  assert.equal([...foe.effects].length, 0);
});

test("Negative Jin is not spent by a healing roll", async () => {
  const env = createEnv();
  await env.boot();
  const foe = env.addActor({ type: "npc", name: "Healer" });
  await foe.createEmbeddedDocuments("ActiveEffect", [structuredClone(byId("LyztajWyOpeblwfk").effects[0])]);
  env.Hooks.callAll("dnd5e.rollDamageV2", [{ total: 5, options: { type: "healing" } }], { subject: { type: "heal", actor: foe, item: {} } });
  await env.settle();
  assert.equal([...foe.effects].length, 1);
});
