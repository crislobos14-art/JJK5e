/**
 * Complex techniques, batch 3 (V.6): pure rules without Foundry globals, so they can be tested on their own.
 *
 * - Mimicry (Vengeful Spirit Manipulation, 6th): copy a technique feature you have seen.
 * - Cursed Spirit Manipulation: absorb cursed spirits, keep them, summon them, Uzumaki.
 * - Projection Sorcery: speed of consecutive turns.
 */

/* ------------------------------------------------------------------ Mimicry */

/** DC to replicate a technique: the original user's Cursed Energy save DC + 2. */
export function mimicryDC(sourceCEDC) {
  return Math.floor(Number(sourceCEDC) || 0) + 2;
}

/** Uses of a copied feature: proficiency bonus, doubled with a limb or body part of the user. */
export function mimicryUses(prof, hasLimb = false) {
  return Math.max(1, Math.floor(Number(prof) || 2)) * (hasLimb ? 2 : 1);
}

/** Copied features kept at once: your Cursed Energy modifier (at least 1). */
export function mimicryCap(ceModifier) {
  return Math.max(1, Math.floor(Number(ceModifier) || 0));
}

/**
 * Can this technique feature be copied? Not a Domain Expansion, not a reversal without its requirements, of a level
 * you qualify for, and not one of your own copies. `item` is plain data or a document.
 */
export function mimicryEligible(item, { level = 0, reversalOk = false } = {}) {
  const f = item?.flags?.jjk5e ?? {};
  if (!f.technique) return { ok: false, reason: "notTechnique" };
  if (f.domainActivity || f.domain || /^Domain Expansion/i.test(String(item?.name ?? ""))) return { ok: false, reason: "domain" };
  if (f.copied) return { ok: false, reason: "copy" };
  if (f.reversal && !reversalOk) return { ok: false, reason: "reversal" };
  const need = f.reversal ? Number(f.reversalLevel) || 1 : Number(f.level) || 1;
  if (need > Math.floor(Number(level) || 0)) return { ok: false, reason: "level" };
  return { ok: true, reason: "" };
}

/** Oldest copies to drop so that `count + adding` fits in `cap` (list ordered oldest first). */
export function mimicryOverflow(copies = [], cap = 1, adding = 1) {
  const extra = Math.max(0, copies.length + adding - Math.max(0, cap));
  return copies.slice(0, extra);
}

/* ------------------------------------------------------------------ Cursed Spirit Manipulation */

/** A cursed spirit by data: the module's curse flag, a "curse" subtype or custom type. */
export function isCursedSpiritData(actor) {
  if (actor?.flags?.jjk5e?.curse) return true;
  const type = actor?.system?.details?.type ?? {};
  const text = `${type.subtype ?? ""} ${type.custom ?? ""} ${typeof type === "string" ? type : ""}`;
  return /curse/i.test(text);
}

/** Challenge rating as a number (1/2 → 0.5). */
export function crValue(cr) {
  if (typeof cr === "string" && cr.includes("/")) { const [a, b] = cr.split("/").map(Number); return b ? a / b : 0; }
  return Math.max(0, Number(cr) || 0);
}

/**
 * Can this spirit be absorbed? It must be a cursed spirit at 0 HP, or one whose CR is below your proficiency bonus.
 * `eat`: a CON save is needed when its CR is above your level (DC 5 + CR, minus your CE modifier with Perfect Control).
 */
export function spiritAbsorbable({ cr, hp, prof, level, isSpirit = true, perfectControl = false, ceModifier = 0 }) {
  if (!isSpirit) return { ok: false, reason: "notSpirit" };
  const c = crValue(cr);
  if (!(Number(hp) <= 0) && !(c < Number(prof))) return { ok: false, reason: "tooStrong" };
  const eat = c > Number(level) ? Math.max(1, 5 + Math.ceil(c) - (perfectControl ? Math.max(0, Number(ceModifier) || 0) : 0)) : null;
  return { ok: true, reason: "", eatDC: eat };
}

/** CE to summon a stored spirit: its CR; Perfect Control lowers it by your CE modifier (minimum 1); free in Womb Profusion. */
export function spiritSummonCost(cr, { perfectControl = false, ceModifier = 0, domain = false } = {}) {
  if (domain) return 0;
  const base = Math.ceil(crValue(cr));
  if (!perfectControl) return base;
  return Math.max(1, base - Math.max(0, Math.floor(Number(ceModifier) || 0)));
}

/** Every 10 spirits eaten (20 with Perfect Control) a DC 10 Wisdom save. True when this meal crosses a threshold. */
export function spiritGlutDue(before, after, perfectControl = false) {
  const step = perfectControl ? 20 : 10;
  return Math.floor(Math.max(0, Number(after) || 0) / step) > Math.floor(Math.max(0, Number(before) || 0) / step);
}

/** Exhaustion from a failed glut save: 1, 2 when failed by 5+, 3 when failed by 10+. 0 on a success. */
export function spiritGlutExhaustion(total, dc = 10) {
  const margin = Number(dc) - Number(total);
  if (!(margin > 0)) return 0;
  return margin >= 10 ? 3 : margin >= 5 ? 2 : 1;
}

/** Maximum: Uzumaki with n spirits (minimum 2): 2d12 + 1d12 and +5 ft of cone per spirit above 2. */
export function uzumakiScale(n) {
  const extra = Math.max(0, Math.floor(Number(n) || 0) - 2);
  return { dice: 2 + extra, cone: 30 + 5 * extra };
}

/** Uzumaki: CE to extract an action from a spirit consumed in it. */
export const UZUMAKI_EXTRACT = { bonus: 3, action: 4, reaction: 5, legendary: 10 };

/* ------------------------------------------------------------------ Projection Sorcery */

/** Projection speed bonus: +10 ft; each consecutive turn +10 (Acceleration) and +20 more (Fastest Sorcerer Alive). */
export function projectionWalk(turns, { acceleration = false, fastest = false } = {}) {
  const n = acceleration ? Math.max(0, Math.floor(Number(turns) || 0)) : 0;
  return 10 + n * (10 + (fastest ? 20 : 0));
}
