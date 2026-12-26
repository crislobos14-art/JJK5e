// 3.57.2: Reverse Cursed Technique keeps the action economy, the touch and the cause of an injury.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
const data = JSON.parse(readFileSync(new URL("../data/jjk5e-class-features.json", import.meta.url), "utf8")).documents;
const feature = (name) => structuredClone(data.find((d) => d.name === name));
/** A level 8 Warrior who awakened RCT, 18 CE, a pool of 200 and both arms lost; or a Support Specialist of that level. */
async function setup({ support = 0, limbs = { rarm: "lost", larm: "lost" }, causes = { rarm: { cause: "physical" }, larm: { cause: "physical" } }, items = [], hp = 60, flags = {} } = {}) {
  const env = createEnv({ settings: { ceChat: false, selfHealAuto: true, autoSpendCE: true } });
  await env.boot();
  const pool = feature("Reverse Cursed Technique (Healing Pool)");
  pool.system.uses.max = 200;
  const actor = env.addActor({ type: "character", flags: { jjk5e: { rctUnlocked: true, limbs, limbCauses: causes, ...flags } },
    system: { abilities: { cha: { value: 20 }, con: { value: 14, mod: 2 } }, attributes: { hp: { value: hp, max: 100 } }, details: { level: support || 8 } },
    items: [{ type: "class", name: support ? "Support Specialist" : "Warrior", system: { identifier: support ? "support-specialist" : "warrior", levels: support || 8 } },
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "18", spent: 0 } } },
      feature("Reverse Cursed Technique"), pool, ...(support >= 10 ? [feature("Reverse Technique Understanding")] : []), ...(support >= 17 ? [feature("Mastered Reverse Technique")] : []), ...items] });
  const j = env.jjk, ce = j.findPool(actor), reserve = j.rctPoolOf(actor);
  const other = { id: "B", actor: { uuid: "Actor.B" } }, mine = { id: "A", actor };
  const fight = (whose, round = 1) => { env.game.combat = { id: "fight", started: true, round, turn: whose === "mine" ? 0 : 1, combatant: whose === "mine" ? mine : other, combatants: [mine, other], turns: [mine, other] }; };
  const state = () => ({ ce: Number(ce.system.uses.spent) || 0, pool: Number(reserve.system.uses.spent) || 0, limbs: { ...actor.getFlag("jjk5e", "limbs") } });
  return { env, actor, j, ce, reserve, fight, state };
}

test("Out of turn, a limb is refused like the hit points, and nothing is spent", async () => {
  const { actor, j, fight, state } = await setup();
  fight("other");
  const before = state();
  assert.deepEqual([await j.commitBodyTreatment(actor, "hp", 1), await j.commitBodyTreatment(actor, "rarm", 2), await j.commitBodyTreatment(actor, "larm", 2)], [false, false, false]);
  assert.deepEqual(state(), before);
});

test("On its turn a limb takes the bonus action: the second treatment waits for another use", async () => {
  const { actor, j, fight, state } = await setup();
  fight("mine");
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), 20);
  assert.equal(await j.commitBodyTreatment(actor, "larm", 2), false);
  assert.equal(await j.commitBodyTreatment(actor, "hp", 1), false);
  assert.deepEqual(state(), { ce: 2, pool: 20, limbs: { rarm: "ok", larm: "lost" } });
});

test("The hit points spend the bonus action that a limb would need", async () => {
  const { actor, j, fight, state } = await setup();
  fight("mine");
  assert.equal(await j.commitBodyTreatment(actor, "hp", 1), 10);
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), false);
  assert.deepEqual(state(), { ce: 1, pool: 10, limbs: { rarm: "lost", larm: "lost" } });
});

test("Several limbs are one use of RCT, up to the Cursed Energy modifier and with a single bonus action", async () => {
  const { actor, j, fight, state } = await setup();
  fight("mine");
  // 20 + 20 hit points at 10 for each CE: 4 CE. A use reaches 5.
  assert.equal(await j.commitBodyTreatment(actor, "plan", 0, { plan: { limbs: ["rarm", "larm"], hp: 2 } }), false);
  assert.equal(await j.commitBodyTreatment(actor, "plan", 0, { plan: { limbs: ["rarm", "larm"], hp: 1 } }), 50);
  assert.deepEqual(state(), { ce: 5, pool: 50, limbs: { rarm: "ok", larm: "ok" } });
  assert.equal(actor.system.attributes.hp.value, 70);
  assert.equal(await j.commitBodyTreatment(actor, "hp", 1), false);
});

test("A free use regrows a limb and leaves the bonus action; the next use takes it, and the third has nothing left", async () => {
  const { actor, j, fight, state } = await setup({ support: 10, limbs: { rarm: "lost", larm: "lost", rleg: "broken" }, causes: { rarm: { cause: "physical" }, larm: { cause: "physical" } } });
  actor.items.find((i) => i.name.endsWith("(Healing Pool)")).system.uses.max = 1000;
  fight("mine");
  assert.equal(j.rctHow(actor), "free");
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 1), 20);
  assert.equal(j.rctHow(actor), "bonus");
  assert.equal(await j.commitBodyTreatment(actor, "larm", 1), 20);
  assert.equal(j.rctHow(actor), null);
  assert.equal(await j.commitBodyTreatment(actor, "rleg", 1), false);
  assert.deepEqual(state().limbs, { rarm: "ok", larm: "ok", rleg: "broken" });
});

test("A hit of this turn opens one reaction, out of turn too; another turn or a spent reaction closes it", async () => {
  const { env, actor, j, fight, state } = await setup();
  fight("other");
  assert.equal(j.rctHow(actor), null);
  await actor.update({ "system.attributes.hp.value": 40 });
  await env.settle();
  assert.equal(j.rctHow(actor), "reaction");
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2, { how: "bonus" }), false, "the client saw something else");
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), 20);
  assert.equal(await j.commitBodyTreatment(actor, "larm", 2), false);
  assert.deepEqual(state(), { ce: 2, pool: 20, limbs: { rarm: "ok", larm: "lost" } });
});

test("Outside a fight, and in a fight of others, RCT has no action to spend; incapacitated it cannot be used", async () => {
  const { env, actor, j, fight } = await setup();
  assert.equal(j.rctHow(actor), "none");
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), 20);
  fight("other");
  env.game.combat.combatants = [{ id: "B", actor: { uuid: "Actor.B" } }];
  env.game.combat.turns = env.game.combat.combatants;
  assert.equal(await j.commitBodyTreatment(actor, "larm", 2), 20);
  env.game.combat = null;
  actor.statuses = new Set(["unconscious"]);
  assert.equal(await j.commitBodyTreatment(actor, "hp", 1), false);
});

test("Soul Damage that took a limb is final, whatever the Soul Awareness; the maximum hit points still come back at 6", async () => {
  for (const level of [0, 6, 10]) {
    const { actor, j, state } = await setup({ causes: { larm: { cause: "physical" }, rarm: { cause: "soul", source: "Soul Split Katana" } }, flags: { soulAwareness: level } });
    await j.applySoulDamage(actor, 10, { untilRest: false });
    assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), false, `awareness ${level}`);
    assert.equal(await j.commitBodyTreatment(actor, "larm", 2), 20);
    assert.equal(await j.commitBodyTreatment(actor, "soul", 1), level >= 6 ? 10 : false);
    assert.equal(state().limbs.rarm, "lost");
  }
});

test("The cause follows the injury: set with it, forgotten when it heals, asked to the GM when nobody recorded it", async () => {
  const { actor, j } = await setup({ limbs: {}, causes: {} });
  const cause = (key) => actor.getFlag("jjk5e", "limbCauses")?.[key]?.cause ?? null;
  await j.setLimb(actor, "rarm", "lost", { cause: "soul", source: "Soul Punch" });
  assert.deepEqual([cause("rarm"), actor.getFlag("jjk5e", "limbCauses").rarm.source], ["soul", "Soul Punch"]);
  await j.setLimb(actor, "rarm", "ok");
  assert.equal(cause("rarm"), null);
  await j.setLimb(actor, "rarm", "lost");
  assert.equal(j.limbRestriction(actor.flags.jjk5e, "rarm"), "ask");
  assert.equal(await j.setLimbCause(actor, "rarm", "physical"), true);
  assert.equal(j.limbRestriction(actor.flags.jjk5e, "rarm"), null);
  await j.settleLimb(actor, "lleg", 1000);
  assert.equal(cause("lleg"), "physical");
});

test("A failed write gives back the energy, the pool, the limb and its cause", async () => {
  const { actor, j, fight, state } = await setup();
  fight("mine");
  const before = state(), causes = structuredClone(actor.getFlag("jjk5e", "limbCauses")), apply = actor.applyDamage;
  actor.applyDamage = async () => { throw new Error("simulated write failure"); };
  await assert.rejects(j.commitBodyTreatment(actor, "plan", 0, { plan: { limbs: ["rarm"], hp: 1 } }), /simulated/);
  actor.applyDamage = apply;
  assert.deepEqual(state(), before);
  assert.deepEqual(actor.getFlag("jjk5e", "limbCauses"), causes);
  assert.equal(await j.commitBodyTreatment(actor, "rarm", 2), 20, "the bonus action was not lost");
});

test("Touch: 5 feet pass, 10 do not, and what cannot be measured never passes by itself", async () => {
  const { env, actor, j, reserve } = await setup({ support: 10 });
  const parent = { id: "S", grid: { units: "ft", size: 100, distance: 5, type: 1 } }, docs = new Map();
  parent.tokens = { get: (id) => docs.get(id) };
  const token = (id, who, x, more = {}) => { const doc = { id, uuid: `Token.${id}`, parent, x, y: 0, width: 1, height: 1, actor: who, disposition: 1, ...more }; docs.set(id, doc); return doc; };
  const ally = env.addActor({ system: { attributes: { hp: { value: 5, max: 50 } } } }), me = token("me", actor, 0);
  let mine = [me];
  actor.getActiveTokens = () => mine;
  const activity = { actor, id: "BGwzqb2aPck3yZ7U", type: "heal", item: { id: reserve.id, name: reserve.name }, updateSource() {} };
  const allowed = (target) => { env.game.user.targets.clear(); env.game.user.targets.add(target); j.prepareRCTUse(actor, activity); return j.rctRecipientAllowed(actor, activity); };
  const near = token("near", ally, 100), far = token("far", ally, 200);
  for (const measure of [undefined, () => NaN, () => Infinity, () => { throw new Error("no canvas"); }]) {
    env.context.MidiQOL = { computeDistance: measure };
    assert.deepEqual([allowed(near), allowed(far)], [true, false], "the scene answers when Midi-QOL cannot");
    assert.equal(allowed(token("big", ally, 100, { width: 3, height: 3 })), true);
    assert.equal(allowed(token("diagonal", ally, 100, { y: 100 })), true);
    assert.equal(allowed(token("high", ally, 100, { elevation: 30 })), false);
  }
  env.context.MidiQOL = { computeDistance: () => -1 };
  assert.equal(allowed(near), false, "a wall");
  env.context.MidiQOL = { computeDistance: () => 5 };
  assert.equal(allowed(near), true);
  docs.delete("near");
  assert.equal(allowed(near), false, "a token that was deleted");
  docs.set("near", near);
  env.context.MidiQOL = {};
  parent.grid.units = "m"; parent.grid.distance = 1.5;
  assert.deepEqual([allowed(near), allowed(far)], [true, false], "metres");
  parent.grid.type = 0;
  assert.deepEqual([allowed(near), allowed(far)], [true, false], "no grid");
  parent.grid.size = undefined;
  assert.equal(allowed(near), false, "a distance that nobody can work out");
  mine = [];
  assert.equal(allowed(near), false, "a healer without a token");
});
