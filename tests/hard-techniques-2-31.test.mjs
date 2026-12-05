// 2.31.0: complex techniques, batch 3 — Mimicry, Cursed Spirit Manipulation, Cursed Speech, Projection Sorcery,
// Boogie Woogie, Clone, Deadly Sentencing, Pachinko Fever, Blood Manipulation and Idle Transfiguration.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { mimicryDC, mimicryUses, mimicryCap, mimicryEligible, mimicryReplacementCount, isCursedSpiritData, crValue, spiritAbsorbable,
  spiritSummonCost, spiritGlutDue, spiritGlutExhaustion, uzumakiScale, projectionWalk } from "../scripts/jjk5e-hard-rules.mjs";
import { pachinkoEvent, pachinkoMultiplier } from "../scripts/jjk5e-technique-passives.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
async function setup() {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  return { env, J: env.jjk };
}

test("Mimicry rules: DC, uses, cap, eligible copies and required replacements", () => {
  assert.equal(mimicryDC(15), 17);
  assert.equal(mimicryUses(3), 3);
  assert.equal(mimicryUses(3, true), 6);
  assert.equal(mimicryCap(0), 0);
  assert.equal(mimicryCap(-2), 0);
  assert.equal(mimicryCap(4), 4);
  const tech = (flags, name = "Lapse Blue") => ({ name, flags: { jjk5e: { technique: "Limitless", level: 1, ...flags } } });
  assert.equal(mimicryEligible(tech({}), { level: 6 }).ok, true);
  assert.equal(mimicryEligible(tech({ level: 11 }), { level: 6 }).reason, "level");
  assert.equal(mimicryEligible(tech({ domainActivity: "x" }), { level: 20 }).reason, "domain");
  assert.equal(mimicryEligible(tech({ copied: {} }), { level: 20 }).reason, "copy");
  assert.equal(mimicryEligible(tech({ reversal: true }), { level: 20 }).reason, "reversal");
  assert.equal(mimicryEligible({ name: "Longsword", flags: {} }, { level: 20 }).reason, "notTechnique");
  assert.equal(mimicryReplacementCount(3, 3), 1);
  assert.equal(mimicryReplacementCount(3, 2), 2);
  assert.equal(mimicryReplacementCount(1, 3), 0);
});

test("Cursed spirits: absorption, the CON save above your level, summon cost, glut and Uzumaki", () => {
  assert.equal(isCursedSpiritData({ system: { details: { type: { value: "aberration", subtype: "Cursed Spirit" } } } }), true);
  assert.equal(isCursedSpiritData({ flags: { jjk5e: { curse: true } } }), true);
  assert.equal(isCursedSpiritData({ system: { details: { type: { value: "humanoid" } } } }), false);
  assert.equal(crValue("1/2"), 0.5);
  // CR below proficiency or at 0 HP.
  assert.equal(spiritAbsorbable({ cr: 1, hp: 10, prof: 2, level: 3 }).ok, true);
  assert.equal(spiritAbsorbable({ cr: 3, hp: 10, prof: 2, level: 3 }).reason, "tooStrong");
  assert.equal(spiritAbsorbable({ cr: 8, hp: 0, prof: 3, level: 5 }).eatDC, 13);
  assert.equal(spiritAbsorbable({ cr: 8, hp: 0, prof: 3, level: 6, perfectControl: true, ceModifier: 4 }).eatDC, 9);
  assert.equal(spiritAbsorbable({ cr: 2, hp: 0, prof: 3, level: 5 }).eatDC, null);
  assert.equal(spiritAbsorbable({ cr: 1, hp: 0, prof: 3, level: 5, isSpirit: false }).reason, "notSpirit");
  assert.equal(spiritSummonCost(4), 4);
  assert.equal(spiritSummonCost(4, { perfectControl: true, ceModifier: 5 }), 1);
  assert.equal(spiritSummonCost(9, { domain: true }), 0);
  assert.equal(spiritGlutDue(9, 10), true);
  assert.equal(spiritGlutDue(10, 11), false);
  assert.equal(spiritGlutDue(10, 11, true), false);
  assert.equal(spiritGlutDue(19, 20, true), true);
  assert.deepEqual([spiritGlutExhaustion(12), spiritGlutExhaustion(9), spiritGlutExhaustion(4), spiritGlutExhaustion(0)], [0, 1, 2, 3]);
  assert.deepEqual(uzumakiScale(2), { dice: 2, cone: 30 });
  assert.deepEqual(uzumakiScale(5), { dice: 5, cone: 45 });
});

test("Projection: +10 ft, and each consecutive turn +10 (Acceleration) and +20 more (Fastest Sorcerer Alive)", () => {
  assert.equal(projectionWalk(3), 10);
  assert.equal(projectionWalk(2, { acceleration: true }), 30);
  assert.equal(projectionWalk(2, { acceleration: true, fastest: true }), 70);
});

test("Pachinko: event from the bet and multiplier from the end roll", () => {
  assert.deepEqual([pachinkoEvent(9).die, pachinkoEvent(10).die, pachinkoEvent(18).die, pachinkoEvent(25).die], [12, 10, 8, 6]);
  assert.deepEqual(pachinkoMultiplier(12), { rainbow: false, multiplier: 3 });
  assert.equal(pachinkoMultiplier(15).multiplier, 4);
  assert.equal(pachinkoMultiplier(17).multiplier, 5);
  assert.equal(pachinkoMultiplier(19).multiplier, 10);
  assert.equal(pachinkoMultiplier(20).rainbow, true);
});

test("Projection upkeep: 1 CE per turn, speed grows each turn with Acceleration, and +1 attack", async () => {
  const { env, J } = await setup();
  const a = env.addActor({ type: "character", name: "Naoya",
    items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } },
      { name: "Acceleration", type: "feat", flags: { jjk5e: { technique: "Projection Sorcery" } } }] });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Projection",
    changes: [{ key: "system.attributes.movement.walk", mode: 2, value: "+10" }], flags: { jjk5e: { projection: true, upkeep: 1, extraAttack: 1 } } }]);
  await J.chargeUpkeep(a);
  await J.chargeUpkeep(a);
  const fx = a.effects.find((e) => e.flags?.jjk5e?.projection);
  assert.equal(fx.flags.jjk5e.accelTurns, 2);
  assert.equal((fx.system?.changes ?? fx.changes).find((c) => c.key === "system.attributes.movement.walk").value, "+30");
  assert.equal(Number(a.items.find((i) => i.flags?.jjk5e?.cePool).system.uses.spent), 2);
  assert.equal(J.extraAttacks(a), 1);
});

test("Clone: a clone that died in the last minute lowers the limit by 1", async () => {
  const { env, J } = await setup();
  env.game.time = { worldTime: 100 };
  const a = env.addActor({ type: "character", name: "Clone user", system: { attributes: { prof: 3 } } });
  assert.equal(J.cloneLimit(a), 3);
  await a.setFlag("jjk5e", "cloneDeaths", [70, 90]);
  assert.equal(J.cloneLimit(a), 1);
  env.game.time.worldTime = 200;
  assert.equal(J.cloneLimit(a), 3, "after a minute the limit is back");
});

test("Deadly Sentencing: Better Evidence rolls 2 (3 at 18th) and Confiscation takes items, then technique, then CE", async () => {
  const { env, J } = await setup();
  const judge = env.addActor({ type: "character", name: "Higuruma", system: { details: { level: 11 } }, items: [{ name: "Better Evidence", type: "feat" }] });
  assert.equal(J.evidenceDice(judge), 2);
  judge.system.details.level = 18;
  assert.equal(J.evidenceDice(judge), 3);
  const plain = env.addActor({ type: "npc", name: "Thug" });
  assert.equal(J.confiscationPlan(plain).mode, "ce");
  const sorcerer = env.addActor({ type: "npc", name: "Sorcerer", items: [{ name: "Boogie", type: "feat", flags: { jjk5e: { technique: "Boogie Woogie" } } }] });
  assert.equal(J.confiscationPlan(sorcerer).mode, "technique");
  const rich = env.addActor({ type: "npc", name: "Rich", items: [{ name: "Ring", type: "equipment", system: { rarity: "rare" } }] });
  assert.equal(JSON.stringify(J.confiscationPlan(rich)), JSON.stringify({ mode: "items", items: ["Ring"] }));
});

test("Cursed Speech: HP limits of Don't Move and Die, and the twisted limb", async () => {
  const { env, J } = await setup();
  const toge = env.addActor({ type: "character", name: "Toge", system: { abilities: { wis: { value: 18, mod: 4 }, cha: { value: 10, mod: 0 } }, attributes: { prof: 4 } } });
  assert.equal(J.cursedSpeechHpLimit("stun", toge, 2), 200);
  assert.equal(J.cursedSpeechHpLimit("die", toge, 1), 130);
  assert.equal(J.alterationConflict("Wings", ["Arm Shields"]), "Arm Shields");
  assert.equal(J.alterationConflict("Horse Hooves", ["Wings"]), null);
});

test("Cursed Speech pack: DC and dice per extra CE, max-HP damage, HP limits, arm and leg", () => {
  const pow = byId("PYKTN7ypRA7nj61N");
  assert.deepEqual(pow.flags.jjk5e.dcSteps, { "7oQehAPpiUeAQzXx": 1, "2k2T3rPBNDGM0Tcw": 1, "3O7fpounYrWD2x7S": 1, "RT1IKhbXFrFVRm4K": 1 });
  assert.deepEqual(pow.flags.jjk5e.maxHpOnly, ["ghUeItNZ4mADHcrQ"]);
  assert.equal(pow.system.activities.EUqi3lvwbvbvBCCf.roll.formula, "(5 + 3 * @scaling.increase)d8");
  for (const id of ["MAGtF3ZAPGxVqSvx", "HaRzsEVdiUB58ePd"]) assert.equal(pow.system.activities[id].damage.parts[0].scaling.mode, "whole");
  const twisted = pow.effects.filter((e) => e.flags?.jjk5e?.twisted).map((e) => e.flags.jjk5e.twisted).sort();
  assert.deepEqual(twisted, ["arm", "leg"]);
  assert.equal(pow.system.activities["3O7fpounYrWD2x7S"].effects.length, 2);
  assert.deepEqual(pow.effects.filter((e) => e.flags?.jjk5e?.hpLimit).map((e) => e.flags.jjk5e.hpLimit).sort(), ["die", "stun"]);
});

test("Blood Techniques: Quick Convergence lives in the use dialog and needs Convergence", () => {
  const blood = byId("s8hzPznLcMB8vsLg");
  for (const id of ["LQwCsS5mLRIqnXs9", "PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq", "F4wHJtXWhPY2U4aV", "r1ByqvEfwSQ6F5Cy", "pyzvctFBrnf7glUx"]) {
    assert.equal(blood.system.activities[id].consumption.scaling.allowed, true, id);
    assert.equal(blood.flags.jjk5e.stepsRequire[id], "Convergence");
  }
  assert.equal(blood.system.activities.F4wHJtXWhPY2U4aV.damage.parts[0].scaling.formula, "3");
  assert.equal(blood.system.activities.r1ByqvEfwSQ6F5Cy.damage.parts[0].scaling.formula, "5");
  assert.equal(blood.flags.jjk5e.dcSteps.pyzvctFBrnf7glUx, 1);
});

test("Projection pack: the effect pays its upkeep and adds an attack", () => {
  const p = byId("C5RGYdyoQiko1drM");
  const fx = p.effects.find((e) => e._id === "HdA9l8OdhoqfE5Bi");
  assert.deepEqual([fx.flags.jjk5e.projection, fx.flags.jjk5e.upkeep, fx.flags.jjk5e.extraAttack], [true, 1, 1]);
});

test("Boogie: willing creatures only before Woogie", async () => {
  const { J } = await setup();
  const src = { disposition: 1 };
  assert.equal(J.boogieWilling(src, { disposition: 1 }), true, "an ally");
  assert.equal(J.boogieWilling(src, { disposition: -1, actor: { hasPlayerOwner: false } }), false, "an enemy");
  assert.equal(J.boogieWilling(src, { disposition: -1, actor: { hasPlayerOwner: true } }), true, "another player's character");
  assert.equal(J.boogieWilling(src, { disposition: -1, isOwner: true, actor: {} }, { gm: true }), false, "the GM owning it is not consent");
});
