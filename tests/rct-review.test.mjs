// 2.82.2 · Reverse Cursed Technique: free uses on your turn and RCT Output's pool cost.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
const read = name => JSON.parse(readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url), "utf8")).documents;
const classFeatures = read("class-features"), feats = read("feats");
const feature = name => structuredClone(classFeatures.find(d => d.name === name));
const feat = name => structuredClone(feats.find(d => d.name === name));

async function setup(level = 0, extra = []) {
  const env = createEnv({ settings: { ceChat: false, selfHealAuto: true, autoSpendCE: true } });
  await env.boot();
  const pool = feature("Reverse Cursed Technique (Healing Pool)");
  pool.system.uses.max = 400;
  const actor = env.addActor({ type: "character", flags: { jjk5e: { rctUnlocked: true } },
    system: { abilities: { cha: { value: 20 } }, attributes: { hp: { value: 10, max: 300 } }, details: { level: Math.max(level, 8) } },
    items: [{ type: "class", name: level ? "Support Specialist" : "Warrior", system: { identifier: level ? "support-specialist" : "warrior", levels: level || 8 } },
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "30", spent: 0 } } },
      feature("Reverse Cursed Technique"), pool,
      ...(level >= 10 ? [feature("Reverse Technique Understanding")] : []), ...(level >= 17 ? [feature("Mastered Reverse Technique")] : []),
      ...extra] });
  env.game.combat = { id: "fight", started: true, round: 1, turn: 0, combatant: { actor, id: "A" } };
  return { env, actor, api: env.jjk, pool: env.jjk.rctPoolOf(actor), ce: env.jjk.findPool(actor) };
}

test("free RCT uses: once with Understanding or Prodigy, twice with Mastered, none otherwise", async () => {
  for (const [level, extra, uses] of [[0, [], 0], [5, [], 0], [10, [], 1], [17, [], 2], [0, [feat("Reverse Technique Prodigy")], 1]]) {
    const { actor, api } = await setup(level, extra);
    assert.equal(api.rctFreeUses(actor), uses, `level ${level}`);
  }
});

test("the free uses come before the bonus action, then the bonus action, then nothing", async () => {
  const { actor, api, ce } = await setup(17);
  const per = api.rctHealPerCE(actor);
  for (let i = 0; i < 3; i++) assert.equal(await api.requestBodyTreatment(actor, "hp", 1), per, `use ${i + 1}`);
  assert.equal(await api.requestBodyTreatment(actor, "hp", 1), false);
  assert.equal(ce.system.uses.spent, 3);
  assert.equal(api.combatInteractionState(actor).bonus, true);
});

test("without a free use the panel spends the bonus action, as before", async () => {
  const { actor, api } = await setup(5);
  assert.equal(await api.requestBodyTreatment(actor, "hp", 1), 20);
  assert.equal(await api.requestBodyTreatment(actor, "hp", 1), false);
});

test("a free use left turns the native bonus heal into a use without an action", async () => {
  const { actor, api, pool } = await setup(10);
  let changes;
  const act = { id: "BGwzqb2aPck3yZ7U", type: "heal", activation: { type: "bonus" }, item: { id: pool.id, name: pool.name },
    consumption: { targets: [{ type: "itemUses", value: "10" }] }, updateSource: patch => { changes = patch; } };
  api.prepareRCTUse(actor, act);
  assert.equal(changes["activation.type"], "special");
  assert.equal(changes["activation.condition"], api.RCT_FREE_CONDITION);
  api.spendRCTFree(actor);
  api.prepareRCTUse(actor, act);
  assert.equal(changes["activation.type"], undefined);
});

test("Reverse Cursed Technique Output takes 10 HP per CE from the healing pool", async () => {
  const { env, actor, api, pool } = await setup(0, [feat("Reverse Cursed Technique Output")]);
  const item = actor.items.find(i => i.name === "Reverse Cursed Technique Output");
  const act = { id: "MXBNujw1pfWIe1iH", item, actor, type: "damage", activation: { type: "special" } };
  pool.system.uses.spent = 380;
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", act, { scaling: 2 }, {}), false, "30 needed, 20 left");
  pool.system.uses.spent = 100;
  assert.notEqual(env.Hooks.call("dnd5e.preActivityConsumption", act, { scaling: 2 }, {}), false);
  assert.equal(api.rctOutputHP({ scaling: 2 }), 30);
  await env.Hooks.run("dnd5e.postUseActivity", act, { scaling: 2 }, { message: { uuid: "ChatMessage.out1" } });
  await env.settle();
  assert.equal(pool.system.uses.spent, 130);
});

test("two simultaneous requests cannot spend the same free RCT slot", async () => {
  const { actor, api, ce } = await setup(10);
  const results = await Promise.all([1, 2].map(() => api.requestBodyTreatment(actor, "hp", 1)));
  assert.deepEqual(results, [30, false]);
  assert.equal(ce.system.uses.spent, 1);
  assert.equal(api.rctFreeLeft(actor), 0);
  assert.equal(await api.requestBodyTreatment(actor, "hp", 1), 30);
  assert.equal(api.combatInteractionState(actor).bonus, true);
});

test("a blocked RCT heal leaves CE, pool and free use intact", async () => {
  const { actor, api, ce, pool } = await setup(10);
  actor.applyDamage = async () => false;
  assert.equal(await api.requestBodyTreatment(actor, "hp", 1), false);
  assert.equal(ce.system.uses.spent, 0);
  assert.equal(pool.system.uses.spent, 0);
  assert.equal(api.rctFreeLeft(actor), 1);
});
