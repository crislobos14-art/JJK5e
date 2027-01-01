/**
 * JJK5e — small helpers shared by the main script and its modules: names, levels, effects and escapes.
 * Moved out of jjk5e.js in 3.28 without changes.
 */

import { stillRuns } from "./jjk5e-turns.mjs";
export const MODULE_ID = "jjk5e";

export const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

/**
 * A shape of the map with its centre in x and y. dnd5e 6 places every «radius» area as an emanation: it has no x and y of its own, they are on
 * its `base`, the token that it starts from, whose width and height are in squares. `spanX` and `spanY`: that base in pixels, because the
 * radius is measured from its edge. Any other shape comes back as it is. Pure.
 */
export function centredShape(shape, square = 100) {
  const base = shape?.type === "emanation" ? shape.base : null;
  if (!base) return shape;
  const unit = base.type === "token" ? square : 1, spanX = (Number(base.width ?? (unit > 1 ? 1 : 0)) || 0) * unit, spanY = (Number(base.height ?? (unit > 1 ? 1 : 0)) || 0) * unit;
  return { type: "emanation", hole: !!shape.hole, radius: Number(shape.radius) || 0, rotation: 0, x: Number(base.x) + spanX / 2, y: Number(base.y) + spanY / 2, spanX, spanY };
}
/** The same shape (plain data) moved by so many pixels. Pure. */
export const movedShape = (shape, by) => ({ ...shape, ...(Number.isFinite(shape.x) ? { x: shape.x + by.x, y: shape.y + by.y } : {}), ...(shape.points ? { points: shape.points.map((v, i) => v + (i % 2 ? by.y : by.x)) } : {}),
  ...(shape.type === "emanation" && shape.base ? { base: { ...shape.base, x: Number(shape.base.x) + by.x, y: Number(shape.base.y) + by.y } } : {}) });

/** A thing on the map with its own hit points (scripts/jjk5e-props.mjs): a cube, a wall, a hovering weapon… It is not a creature. */
export const isProp = (token) => !!(token?.document ?? token)?.flags?.[MODULE_ID]?.prop;

/** Multilevel Tokens draws copies of a token on other floors: same actor, own token. The original is the creature; its copy is only a picture of it. */
export const isCopy = (token) => !!(token?.document ?? token)?.flags?.["multilevel-tokens"]?.stoken;

/** What says that a token is somebody's summon, clone or swarm. A copy must not carry it: it would count twice, and removing it would end the original. */
const BELONGS = ["summon", "summonedBy", "cloneOrigin", "cloneCastId", "bodyClone", "shadowClone", "mergedSwarm", "tenShadowsRitual"];
/** The module's flags of a new copy, or null when there is nothing to take off. Pure. */
export function copyFlags(token) {
  const own = isCopy(token) ? (token?.document ?? token).flags?.[MODULE_ID] : null;
  return own && BELONGS.some((key) => key in own) ? Object.fromEntries(Object.entries(own).filter(([key]) => !BELONGS.includes(key))) : null;
}

/**
 * Feet in one unit of the scene's grid (dnd5e's own factors: 1 m = 10/3 ft, so 5 ft = 1.5 m). The rules of the manual are in feet: what is
 * measured on the map becomes feet here, and only then meets a number of the manual.
 */
const UNIT_FEET = { ft: 1, feet: 1, m: 10 / 3, meter: 10 / 3, meters: 10 / 3, metre: 10 / 3, metres: 10 / 3, metro: 10 / 3, metros: 10 / 3, km: 10000 / 3, mi: 5280, yd: 3 };
export function feetPerUnit(scene) {
  const units = String(scene?.grid?.units ?? "ft").trim().toLowerCase().replace(/\.$/, "");
  const conv = Number(globalThis.CONFIG?.DND5E?.movementUnits?.[units]?.conversion);
  return conv > 0 ? conv : (UNIT_FEET[units] ?? 1);
}
/** A distance of the scene in feet, without the noise of the division: 1.5 m is 5, not 4.9999. */
export const inFeet = (distance, scene) => Math.round(Number(distance) * feetPerUnit(scene) * 1000) / 1000;
/** How high a token is, in feet. */
export const heightFeet = (token) => { const doc = token?.document ?? token; return inFeet(Number(doc?.elevation) || 0, doc?.parent); };

/**
 * Where an applied effect came from: the uuid of its activity, or of its item. dnd5e 6 also writes it in `system.origin`, and `origin` may be
 * empty. What a technique with concentration gives has the concentration of its caster as origin (dnd5e 6, Midi-QOL and DAE), and a status that
 * comes with an effect has that effect: then `system.origin` says the activity, and otherwise the origin of that other effect.
 */
export function effectOriginUuid(effect) {
  const o = effect?.system?.origin ?? {}, own = effect?.origin;
  if (typeof own === "string" && /\.ActiveEffect\.[^.]+$/.test(own)) {
    if (o.activity || o.item) return o.activity || o.item;
    let from = null;
    try { from = fromUuidSync(own); } catch { from = null; }
    if (from?.parent?.documentName === "Actor" && from !== effect && from.origin !== own) return effectOriginUuid(from) ?? own;
  }
  return own || o.activity || o.item || o.actor || null;
}
/** Did this item, or one of its activities, give this effect? */
export function cameFrom(effect, itemUuid) {
  const from = itemUuid ? effectOriginUuid(effect) : null;
  return !!from && (from === itemUuid || String(from).startsWith(`${itemUuid}.`));
}

/**
 * The id of the card that a roll answers. dnd5e 6 keeps it in `system.origin`: an id in the data of a message that is about to be made, and the
 * message itself once it exists. Older cards have it in a flag.
 */
export const originCardId = (message) => { const o = message?.system?.origin; return (typeof o === "string" ? o : o?.id) || message?.flags?.dnd5e?.originatingMessage || null; };
/** The extra steps of cursed energy of the use behind a card (its own, or the one that its roll answers), or null when it does not say. */
export function usageSteps(message) {
  for (const card of [message, message?.getOriginatingMessage?.() ?? globalThis.game?.messages?.get?.(originCardId(message))]) {
    const steps = card?.system?.scaling ?? card?.flags?.dnd5e?.scaling;
    if (Number.isFinite(Number(steps ?? NaN))) return Number(steps);
  }
  return null;
}
/** The creature of a target written on a card: dnd5e 6 says `actor` and `token`, older cards `uuid`. */
export const cardTarget = (target) => (typeof target === "string" ? target : target?.actor ?? target?.uuid ?? null);

/** Targets of this user. Foundry 14 has no User#updateTokenTargets: they belong to the token layer. */
export const setTargets = (ids) => globalThis.canvas?.tokens?.setTargets?.([...ids]);

/** The tokens of an actor on the canvas without those copies, unless copies are all there is (its original stands in another scene). */
export const bodies = (actor, ...how) => { const all = [...(actor?.getActiveTokens?.(...how) ?? [])], own = all.filter((token) => !isCopy(token)); return own.length ? own : all; };

/** English name of an item, whatever language the compendium was imported in. */
export function baseName(item) { return item?.flags?.jjk5e?.originalName ?? item?.name ?? ""; }

export function ceAbility(actor) {
  const a = actor.system.abilities ?? {};
  return actor.getFlag(MODULE_ID, "ceAbility") ?? ((a.cha?.mod ?? 0) > (a.wis?.mod ?? 0) ? "cha" : "wis");
}

export function ceMod(actor) {
  return Number(actor.system.abilities?.[ceAbility(actor)]?.mod) || 0;
}

export const hasReverseEnergyPact = actor => !!findItemByName(actor, "Heavenly Pact: Reverse Cursed Energy Generation");

export const effChanges = (e) => e?.system?.changes ?? e?.changes ?? [];

export function techniqueLevel(actor) {
  const classes = actor.items.filter((i) => i.type === "class" && i.system.identifier !== "heavenly-restriction");
  return Math.max(0, ...classes.map((c) => Number(c.system.levels) || 0));
}

export function characterLevel(actor) {
  return Number(actor.system?.details?.level) || techniqueLevel(actor) || 0;
}

export const CE_TOKEN = "max(@abilities.wis.mod, @abilities.cha.mod)";

export function laserLightDicePerCE(level) {
  if (level >= 18) return 3;
  if (level >= 11) return 2;
  return level >= 6 ? 1 : 0;
}

// dnd5e picks the best of the abilities an attack may use. Martial Arts, Quick Strikes, Cursed Imbuement and Curse
// Enhanced Body widen that set (Dex or the CE ability), so the attack and damage use the higher modifier.
// Feat names per actor, kept until the actor's items change: the getter runs for every attack on every data preparation.
export const FEAT_NAMES = new WeakMap();

export function liveWard(effect) {
  return !!effect && !effect.disabled && effect.isExpired!==true && effect.isSuppressed!==true && stillRuns(effect.duration);
}

export const DOMAIN_PROFILE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];

export const DOMAIN_PROFILE_SAVES = ["none", "str", "dex", "con", "int", "wis", "cha"];

export const DOMAIN_PROFILE_CONDITIONS = ["none", "restrained", "poisoned", "prone", "frightened", "blinded", "deafened", "stunned"];

export function sourceItemId(item) {
  const source = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId;
  return typeof source === "string" && source.startsWith("Compendium.") ? source.split(".").at(-1) : null;
}

export const findItemByName = (actor, name) => actor?.items?.find?.((i) => baseName(i) === name);

/** Awaken the Reverse Cursed Technique: grant its features and 1 Breakthrough (Awakened Understanding). */
export const isCursedSpiritPC = (actor) => !!actor?.items?.some((i) => i.type === "race" && /^Cursed Spirit \(/i.test(baseName(i)));

export const AMBER_ROUNDS = 5;

export const AMBER_SUPPRESSION = "4X6RNuHFao1ebYqd";

export const amberStageOf = (effect) => Number(effect?.flags?.jjk5e?.amberStage) || 0;

export const amberEffects = (actor) => actor?.effects?.filter?.((e) => amberStageOf(e) > 0) ?? [];

export const amberCurrent = (actor) => amberEffects(actor).filter(liveWard).sort((x, y) => amberStageOf(y) - amberStageOf(x))[0] ?? null;

export const amberItem = (actor) => actor?.items?.find?.((i) => /^Mythical Beast Amber Release/i.test(baseName(i)));

export const AMBER_CLAW_TYPES = ["thunder", "lightning", "fire", "force", "cold"];

export const hasFeatureNamed = (actor, name) => !!actor?.items?.some?.((i) => baseName(i) === name);

/** Charges of Convergence waiting for the next action technique: 1, or 2 after charging an additional turn. */
export const convergenceCharges = (actor) => Math.min(2, Math.max(0, Number(actor?.getFlag?.(MODULE_ID, "convergence")?.n) || 0));

/** Blood Manipulation techniques Convergence can enhance: those with a casting time of one action (V.6). */
export function convergenceTarget(activity) {
  const f = activity?.item?.flags?.[MODULE_ID];
  return f?.technique === "Blood Manipulation" && !f.reversal && !f.conjured && activity?.activation?.type === "action" &&
    ["attack", "save", "damage"].includes(activity.type);
}

export const ceSaveDCOf = (actor) => 8 + (Number(actor?.system?.attributes?.prof) || 2) + (Number(actor?.system?.abilities?.[ceAbility(actor)]?.mod) || 0);

/**
 * What a change of turn means, from the record that Foundry keeps of the turn before. Pure.
 * `forward` is false when the GM steps back, and when a new initiative only moves the same creature to another place of the order:
 * nothing starts or ends then. `before` is the combatant whose turn ended; null when the combat has just begun.
 */
export function turnStep(combat) {
  const was = combat?.previous, now = { round: Number(combat?.round) || 0, turn: Number(combat?.turn) || 0 }, round = Number(was?.round) || 0;
  if (!(round > 0)) return { forward: true, before: null };
  const turn = Number(was.turn) || 0, same = !!was.combatantId && was.combatantId === combat.combatant?.id && round === now.round;
  const list = combat.combatants, before = was.combatantId ? list?.get?.(was.combatantId) ?? [...(list ?? [])].find((c) => c.id === was.combatantId) ?? null : [...(combat.turns ?? [])][turn] ?? null;
  return { forward: !same && (now.round > round || (now.round === round && now.turn > turn)), before };
}
