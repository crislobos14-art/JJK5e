/**
 * Clone (V.6) table rules, pure. A combat clone is an unlinked token of its creator flagged `cloneOrigin`; a Body Clone
 * (Idle Transfiguration) is flagged `bodyClone` too and keeps its own HP and CE, so none of these rules apply to it.
 *
 * - "Any cursed energy or features used is treated as if you spent it": the clone spends its creator's CE and uses.
 * - "Your Clones act on your turn, but can only make one attack on their turn even if you have Extra Attack."
 * - "...but not innate technique features." From 11th level (Four is a Party) a clone may create clones, spending your
 *   CE and counting against your limit.
 */
export const CLONE_CREATORS = new Set(["One Man Army", "Twice the Fun"]);
export const FOUR_IS_A_PARTY_SWAP = "RXgYAERWoLMPOHZ8";

/** Is this token data a combat clone (not a Body Clone)? */
export function isCombatClone(flags) {
  return !!flags?.cloneOrigin && !flags?.bodyClone;
}

/** Key of the creator's current turn, or null outside an active combat. */
export function cloneTurnKey(combat) {
  if (!combat?.started || !combat.id) return null;
  return `${combat.id}:${Number(combat.round) || 0}:${Number(combat.turn) || 0}`;
}

/**
 * May this clone use the activity now? Pure: pass facts.
 * reasons: "notYourTurn" (combat: only during the creator's turn; reactions are free), "oneAttack" (one attack per
 * turn), "technique" (innate technique features, except clone creation with Four is a Party).
 */
export function cloneActivityGate({ inCombat = false, creatorsTurn = true, isReaction = false, isAttack = false, attacksThisTurn = 0,
  isTechnique = false, createsClone = false, fourIsAParty = false } = {}) {
  if (isTechnique && !(createsClone && fourIsAParty)) return { ok: false, reason: "technique" };
  if (inCombat && !creatorsTurn && !isReaction) return { ok: false, reason: "notYourTurn" };
  if (isAttack && attacksThisTurn >= 1) return { ok: false, reason: "oneAttack" };
  return { ok: true, reason: "" };
}

/**
 * Four is a Party: swapping bodies trades current HP; the clone's HP is capped by the clone's own maximum.
 * Transfer at 0 HP: you take the clone's current HP and the clone is gone.
 */
export function cloneSwapHP({ casterHP, casterMax, cloneHP, cloneMax }) {
  return { caster: Math.max(0, Math.min(Number(casterMax) || 0, Number(cloneHP) || 0)),
    clone: Math.max(0, Math.min(Number(cloneMax) || Number(casterMax) || 0, Number(casterHP) || 0)) };
}
