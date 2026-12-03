// Clone (V.6): turns, one attack, shared CE and uses; Four is a Party swap. Body Clones are left alone.
import assert from "node:assert/strict";
import test from "node:test";
import { isCombatClone, cloneTurnKey, cloneActivityGate, cloneSwapHP } from "../scripts/jjk5e-clone-rules.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("gate: creator's turn, one attack per turn, no technique except clone creation with Four is a Party", () => {
  assert.deepEqual(cloneActivityGate({ inCombat: true, creatorsTurn: false }), { ok: false, reason: "notYourTurn" });
  assert.equal(cloneActivityGate({ inCombat: true, creatorsTurn: false, isReaction: true }).ok, true, "reactions are free");
  assert.equal(cloneActivityGate({ inCombat: false, creatorsTurn: false }).ok, true, "outside combat");
  assert.deepEqual(cloneActivityGate({ isAttack: true, attacksThisTurn: 1 }), { ok: false, reason: "oneAttack" });
  assert.equal(cloneActivityGate({ isAttack: true, attacksThisTurn: 0 }).ok, true);
  assert.deepEqual(cloneActivityGate({ isTechnique: true }), { ok: false, reason: "technique" });
  assert.equal(cloneActivityGate({ isTechnique: true, createsClone: true, fourIsAParty: true }).ok, true);
  assert.equal(cloneActivityGate({ isTechnique: true, createsClone: true, fourIsAParty: false }).ok, false);
  assert.equal(isCombatClone({ cloneOrigin: "Actor.a" }), true);
  assert.equal(isCombatClone({ cloneOrigin: "Actor.a", bodyClone: {} }), false);
  assert.equal(cloneTurnKey({ started: true, id: "c", round: 2, turn: 3 }), "c:2:3");
  assert.equal(cloneTurnKey({ started: false, id: "c" }), null);
});

test("Four is a Party trades current HP within each maximum", () => {
  assert.deepEqual(cloneSwapHP({ casterHP: 5, casterMax: 40, cloneHP: 38, cloneMax: 40 }), { caster: 38, clone: 5 });
  assert.deepEqual(cloneSwapHP({ casterHP: 40, casterMax: 40, cloneHP: 10, cloneMax: 20 }), { caster: 10, clone: 20 });
});

function cloneOf(env, creator, { body = false } = {}) {
  const synthetic = env.addActor({ type: "character", name: "Clone", system: { attributes: { hp: { value: 10, max: 10 } } } });
  Object.defineProperty(synthetic, "isToken", { value: true });
  synthetic.token = { uuid: "Scene.s.Token.k1", flags: { jjk5e: { cloneOrigin: creator.uuid, ...(body ? { bodyClone: { hpMax: 5 } } : {}) } } };
  return synthetic;
}

test("a combat clone spends its creator's CE pool; a Body Clone keeps its own", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const creator = env.addActor({ type: "character", name: "Creator" });
  const [pool] = await creator.createEmbeddedDocuments("Item", [{ name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }]);
  const clone = cloneOf(env, creator);
  assert.equal(J.findPool(clone), pool);
  assert.equal(J.combatCloneCreator(clone), creator);
  const body = cloneOf(env, creator, { body: true });
  assert.equal(J.combatCloneCreator(body), null);
  assert.equal(J.findPool(body), null, "the Body Clone's own (empty here) pool");
});

test("a clone attacks once per creator turn and not on another combatant's turn", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const creator = env.addActor({ type: "character", name: "Creator" });
  const clone = cloneOf(env, creator);
  const item = { id: "w1", name: "Sword", flags: {}, system: {} };
  const attack = { type: "attack", actor: clone, item, activation: { type: "action" } };
  env.game.combat = { started: true, id: "cb", round: 1, turn: 0, combatant: { actor: creator } };
  assert.equal(J.cloneUseRefused(attack), false);
  J.noteCloneAttack(attack);
  assert.equal(J.cloneUseRefused(attack), true, "second attack in the same turn");
  env.game.combat = { started: true, id: "cb", round: 1, turn: 1, combatant: { actor: { id: "other" } } };
  assert.equal(J.cloneUseRefused({ ...attack }), true, "another combatant's turn");
  env.game.combat = { started: true, id: "cb", round: 2, turn: 0, combatant: { actor: creator } };
  assert.equal(J.cloneUseRefused(attack), false, "next round, creator's turn again");
});
