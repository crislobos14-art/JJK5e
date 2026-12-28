/**
 * JJK5e — reverse cursed technique and soul: capacity, limits and who can be healed.
 * Moved out of jjk5e.js in 3.28 without changes.
 */
import { CE_TOKEN, MODULE_ID, baseName, ceMod, characterLevel, effChanges, findItemByName, hasReverseEnergyPact, isCursedSpiritPC, liveWard } from "./jjk5e-base.mjs";
import { isCursedSpiritData } from "./jjk5e-hard-rules.mjs";
import { rctPoolMax, rctStrength, rctUnitsFor, readLedger } from "./jjk5e-breakthrough-engine.mjs";
import { healthMax262 } from "./jjk5e-health-rules.mjs";

// Soul Damage lowers maximum HP. Reverse Cursed Technique and regeneration cannot restore it: the reduction is an
// effect on the actor (hp.tempmax), so healing stops at the reduced maximum. Sources that say "until a long rest"
// mark the reduction as restUntil and it ends on a long rest; other sources stay until the GM removes the effect.
export const soulEffect = actor => actor?.effects?.find(effect => effect.flags?.jjk5e?.kind === "soul");

export function soulInjury(actor) {
  const flags = soulEffect(actor)?.flags?.jjk5e;
  const total = Math.max(0, Number(flags?.soulDamage) || 0);
  const lasting = Math.min(total, Math.max(0, Number(flags?.soulLastingDamage ?? (flags?.lasting ? total : 0)) || 0));
  return { total, lasting };
}

export const soulDamageOf = actor => soulInjury(actor).total;

export function healingProhibited(actor, { natural = false } = {}) {
  return actor?.effects?.some(effect => liveWard(effect) && (effect.flags?.jjk5e?.noHealing || (!natural && effect.flags?.jjk5e?.noRevival) ||
    (baseName(effect) === "Mortal" && effect.flags?.jjk5e?.technique === "Eight Heads"))) ||
    (!natural && !!findItemByName(actor, "Heavenly Pact: Healing Incompatibility"));
}

/**
 * Cursed spirits (V.6 Rules of Thumb, RCT Weakness) cannot be healed by RCT: Cursed Spirit player races, curses made
 * by the generator (flags.jjk5e.curse) and NPCs whose type says Cursed Spirit or Vengeful Spirit. Shikigami are not
 * cursed spirits.
 */
export function isCursedSpiritBeing(actor) {
  if (!actor) return false;
  if (isCursedSpiritPC(actor) || isCursedSpiritData(actor)) return true;
  const type = actor.system?.details?.type ?? {};
  return /vengeful spirit|esp[ií]ritu maldito|maldici[oó]n/i.test(`${type.custom ?? ""} ${type.subtype ?? ""}`);
}

export function rctHealingItem(item) {
  return /^(Reverse Cursed Technique(?: \(Healing Pool\))?|Positive Energy Master)$/.test(baseName(item));
}

/**
 * The gap between two tokens in the units of the scene, from edge to edge: 0 when they are side by side, also in diagonal. `a` and `b`:
 * { x, y, w, h, elevation } in pixels; `size` pixels are `distance` units. Null when a number is missing. Pure.
 */
export function touchGap(a, b, { size, distance, square = true }) {
  const all = [a?.x, a?.y, a?.w, a?.h, b?.x, b?.y, b?.w, b?.h, size, distance].map(Number);
  if (!all.every(Number.isFinite) || !(size > 0) || !(distance > 0) || !(a.w > 0) || !(b.w > 0)) return null;
  const gap = (p, l, q, m) => Math.max(0, p > q ? p - (q + m) : q - (p + l)), x = gap(a.x, a.w, b.x, b.w), y = gap(a.y, a.h, b.y, b.h);
  const flat = (square ? Math.max(x, y) : Math.hypot(x, y)) / size * distance;
  // One space up or down is still beside it.
  return Math.max(flat, Math.max(0, Math.abs((Number(a.elevation) || 0) - (Number(b.elevation) || 0)) - distance));
}
/** Within 5 feet: a reach of 5 ends where the next space begins. Half a pixel of rounding is forgiven. Pure. */
export const withinTouch = (gap, metric) => gap !== null && gap < (metric ? 1.5 : 5) - 0.02;

/* ---- What broke or took each limb (3.57.2): flags.jjk5e.limbCauses = { [limb]: { cause, source, item, status, at } } ---- */
export const LIMB_CAUSES = ["physical", "soul"];

/** What is known of an injured limb: "physical", "soul" or null (nobody has said it, or a source of V.6 that does not). Pure. */
export function limbCause(flags, key) {
  const row = flags?.limbCauses?.[key];
  return LIMB_CAUSES.includes(row?.cause) ? row.cause : null;
}

/**
 * V.6, Soul Damage: «If Soul Damage removes a limb, it cannot be healed or regenerated». Soul Awareness 6 gives back maximum hit
 * points, never a limb. Returns null when it can be treated, "soul" when nothing regrows it and "ask" when the GM has to say it. Pure.
 */
export function limbRestriction(flags, key) {
  if (flags?.limbs?.[key] !== "lost") return null;
  const cause = limbCause(flags, key);
  return cause === "physical" ? null : cause ?? "ask";
}

/** The causes after a limb changes: forgotten when it is well, kept while the state is the same, replaced otherwise. Pure. */
export function causeAfter(causes, key, before, status, why = null) {
  const out = { ...(causes ?? {}) };
  if (status === "ok") { delete out[key]; return out; }
  if (why) out[key] = { cause: LIMB_CAUSES.includes(why.cause) ? why.cause : null, source: String(why.source ?? "").slice(0, 120), item: why.item ?? null, status, at: Number(why.at) || 0 };
  else if (before !== status) delete out[key];
  else if (out[key]) out[key] = { ...out[key], status };
  return out;
}

export const limbPrice = (status) => (status === "lost" ? 20 : status === "broken" ? 10 : 0);

/**
 * One use of RCT: hit points (in CE), limbs and Soul Damage (in CE) paid together. V.6: up to the Cursed Energy modifier in each use, and
 * «Limbs can be regenerated for 20 hit points» of that same use. Null when it is empty or malformed. Pure.
 */
export function rctPlan({ hp = 0, limbs = [], soul = 0 } = {}, { per, status = {}, soulDamage = 0 }) {
  const whole = (n) => Number.isSafeInteger(n) && n >= 0, keys = [...new Set(limbs)];
  if (!whole(hp) || !whole(soul) || !(per > 0) || keys.length !== limbs.length || keys.some((key) => !limbPrice(status[key]))) return null;
  const limbHP = keys.reduce((n, key) => n + limbPrice(status[key]), 0), soulHP = Math.min(Math.max(0, soulDamage), soul * per);
  if (soul > 0 && soul > Math.ceil(soulDamage / per)) return null;
  const units = hp + Math.ceil((limbHP + soulHP) / per);
  return units > 0 ? { hp, limbs: keys, soul, units, limbHP, soulHP, used: hp * per + limbHP + soulHP } : null;
}

// V.6 RCT. Only the active GM decides which injuries are physical. Limb and soul treatment have their own prices.
export function rctPhysicalCandidates(actor) {
  return [...(actor.effects??[])].filter(e=>{
    if (e.transfer || !liveWard(e) || e.flags?.jjk5e?.kind || e.flags?.jjk5e?.burnout || e.flags?.jjk5e?.domainOpen) return false;
    const statuses=[...(e.statuses??[])];
    if (statuses.some(s=>["dead","concentrating","exhaustion","unconscious","dying","incapacitated"].includes(s))) return false;
    return /\b(?:concussion|conmoci[oó]n(?: cerebral)?)\b/i.test(e.name) ||
      statuses.some(s=>["blinded","deafened","poisoned","paralyzed","stunned"].includes(s));
  });
}

export const pendingRestHealing = new WeakMap();

export const rctPoolOf = actor => findItemByName(actor, "Reverse Cursed Technique (Healing Pool)");

export const RCT_STRENGTH_ITEMS = /^(Reverse Cursed Technique|Reverse Technique Understanding|Mastered Reverse Technique|Reverse Cursed Master)$/;

export const RCT_POOL_GRANTS = new Map();

export const RCT_POOL_ACTIVITIES = ["BGwzqb2aPck3yZ7U", "xn3NjuJcSAg2sDW9"];

export const RCT_POOL_BASE = `5 * @details.level * ${CE_TOKEN}`;

export function supportSpecialistLevel(actor) {
  const cls = actor?.items?.find?.((i) => i.type === "class" && i.system?.identifier === "support-specialist");
  return Number(cls?.system?.levels) || 0;
}

/** Healing per CE and pool multipliers: Support Specialist tiers and the Reverse Cursed Master boon. */
export function rctStrengthOf(actor) {
  const level = supportSpecialistLevel(actor);
  const support = level >= 5 && !!findItemByName(actor, "Reverse Cursed Technique");
  return rctStrength({
    supportSpecialist: support,
    understanding: support && level >= 10 && !!findItemByName(actor, "Reverse Technique Understanding"),
    mastered: support && level >= 17 && !!findItemByName(actor, "Mastered Reverse Technique"),
    master: !!findItemByName(actor, "Reverse Cursed Master")
  });
}

export function rctCapacity(actor, pool) {
  const raw=pool?.system?.uses?.max;
  if (raw !== "" && raw != null && Number.isFinite(Number(raw))) return Math.max(0,Number(raw));
  const strength=rctStrengthOf(actor), mod=Math.max(0,ceMod(actor));
  return rctPoolMax(characterLevel(actor),mod)*(strength.ceTimes?mod:1)*strength.factor;
}

export const rctHealPerCE = (actor) => rctStrengthOf(actor).perCE;

/**
 * Keeps the RCT items in step with the rules: the Support Specialist gets the healing pool with the 5th-level
 * feature; the pool size and the healing per CE follow rctStrength; the Medicine proficiency of the feature is
 * the Support Specialist's (expertise if already proficient), not part of an RCT awakened by other means.
 */
/** Effects flagged requiresHeavyArmor (Heavy Armor Master) apply only while heavy armor is equipped. */
export function wearsHeavyArmor(actor) {
  return !!actor?.items?.some?.((i) => i.type === "equipment" && i.system?.equipped && i.system?.type?.value === "heavy");
}

/** Light, medium or heavy armor equipped (a shield is not armor here). */
export function wearsBodyArmor(actor) {
  return !!actor?.items?.some?.((i) => i.type === "equipment" && i.system?.equipped && ["light", "medium", "heavy"].includes(i.system?.type?.value));
}

/** A separate melee weapon in each hand: two equipped one-handed melee weapons (Dual Wielder). */
export function wieldsTwoMeleeWeapons(actor) {
  const props = (i) => i.system?.properties;
  const twoHanded = (i) => (props(i)?.has?.("two") ?? (Array.isArray(props(i)) && props(i).includes("two"))) || false;
  const melee = (actor?.items ?? []).filter((i) => i.type === "weapon" && i.system?.equipped && /M$/.test(String(i.system?.type?.value ?? "")));
  return melee.length >= 2 && !melee.some(twoHanded);
}

/**
 * 2.88: effects that depend on what the actor wears or wields. flags.jjk5e.requiresHeavyArmor (Heavy Armor Master),
 * requiresNoArmor (Curse Enhanced Body: "while not wearing armor"), requiresDualWield (Dual Wielder). Pure, tested.
 */
export function gearSuppressed(flags, gear) {
  if (flags?.requiresHeavyArmor) return !gear.heavy;
  if (flags?.requiresNoArmor) return gear.armored;
  if (flags?.requiresDualWield) return !gear.dual;
  return null;
}

export async function syncHeavyArmorEffects(actor) {
  if (!actor?.isOwner) return;
  const gear = { heavy: wearsHeavyArmor(actor), armored: wearsBodyArmor(actor), dual: wieldsTwoMeleeWeapons(actor) };
  for (const item of actor.items ?? []) {
    for (const effect of item.effects ?? []) {
      const off = gearSuppressed(effect.flags?.jjk5e, gear);
      if (off !== null && effect.disabled !== off) await effect.update({ disabled: off });
    }
  }
}

/**
 * 2.88: dnd5e ignores every hit point bonus (Tough's +2 per level, Durable…) while the sheet's maximum is typed in by
 * hand. Adding an item that carries one says so once, instead of silently doing nothing.
 */
export function hpBonusIgnored(actor, item) {
  if (actor?.type !== "character" || actor._source?.system?.attributes?.hp?.max == null) return false;
  return [...(item?.effects ?? [])].some((e) => !e.disabled && e.transfer !== false &&
    effChanges(e).some((c) => /^system\.attributes\.hp\.(bonuses\.(level|overall)|max)$/.test(c.key)));
}

/** RCT from a source other than Support Specialist 5: a breakthrough (awakening) or the Heavenly Pact. */
export function otherRCTSource(actor) {
  const ledger = readLedger(actor.flags?.[MODULE_ID]);
  return !!actor.getFlag(MODULE_ID, "rctUnlocked") || ledger.events.some((e) => e.kind === "rct" && e.delta > 0) ||
    ledger.folded.includes("rct:" + actor.id) || hasReverseEnergyPact(actor);
}

export function soulTreatmentReady268(actor) {
  const rank = Number(actor?.getFlag?.(MODULE_ID, "soulAwareness"));
  return Number.isFinite(rank) && rank >= 6;
}

export function rctRemaining(actor) {
  const pool = rctPoolOf(actor);
  const spent = Number(pool?.system?.uses?.spent ?? 0);
  const max = pool && rctCapacity(actor,pool);
  return Number.isSafeInteger(max) && Number.isSafeInteger(spent) && spent>=0 ? Math.max(0,max-spent) : 0;
}

// Injuries have a fixed HP price. A stronger healer does not need a full 35 HP left to repair a 10 HP injury.
export function rctInjuryLimit(actor, hp) {
  const per = rctHealPerCE(actor), remaining=rctRemaining(actor);
  if (!(hp>0 && per>0 && remaining>0)) return 0;
  return Math.min(Math.max(1,ceMod(actor)), remaining>=hp ? rctUnitsFor(hp,per) : Math.floor(remaining/per));
}

export function rctTreatmentLimit(actor) {
  const uses = rctPoolOf(actor)?.system?.uses;
  const per = rctHealPerCE(actor);
  if (!uses) return 0;
  const cap = rctCapacity(actor,rctPoolOf(actor)), spent = Number(uses.spent ?? 0);
  if (![cap,spent].every(Number.isSafeInteger) || spent < 0 || spent >= cap || !Number.isFinite(per) || per <= 0) return 0;
  return Math.min(Math.floor((cap - spent) / per), Math.max(1, ceMod(actor)));
}

export function rctMissingHP(actor) {
  const hp = actor?.system?.attributes?.hp;
  if (!actor?.isOwner || !hp || healingProhibited(actor) || isCursedSpiritBeing(actor)) return 0;
  const missing = healthMax262(hp) - Number(hp.value);
  return Number.isFinite(missing) ? Math.max(0,missing) : 0;
}

export async function restoreRCTHP(actor, pool, amount) {
  const value = Math.min(amount,rctMissingHP(actor));
  if (!(value>0) || !Number.isFinite(value)) return 0;
  const before=Number(actor.system.attributes.hp.value);
  const options={jjk5eHealingItemUuid:pool.uuid};
  // Use the system pipeline so that saving throws and healing restrictions still run.
  if (typeof actor.applyDamage==="function") await actor.applyDamage([{type:"healing",value}],options);
  else await actor.update({"system.attributes.hp.value":before+value},options);
  return Math.max(0,Number(actor.system.attributes.hp.value)-before);
}

export function poolHealActivity(activity) {
  return activity?.type==="heal" && RCT_POOL_ACTIVITIES.includes(activity.id) &&
    baseName(activity.item)==="Reverse Cursed Technique (Healing Pool)";
}

/**
 * Free RCT uses on your turn (V.6): once with Reverse Technique Understanding (Support Specialist 10th) or the
 * Reverse Technique Prodigy feat, twice with Mastered Reverse Technique (17th). They do not spend the bonus action.
 */
export function rctFreeUses(actor) {
  const level = supportSpecialistLevel(actor);
  const support = level >= 5 && !!findItemByName(actor, "Reverse Cursed Technique");
  if (support && level >= 17 && findItemByName(actor, "Mastered Reverse Technique")) return 2;
  if ((support && level >= 10 && findItemByName(actor, "Reverse Technique Understanding")) ||
      findItemByName(actor, "Reverse Technique Prodigy")) return 1;
  return 0;
}

export const RCT_FREE_CONDITION = "RCT use without an action";

export const RCT_OUTPUT_ACTIVITY = "MXBNujw1pfWIe1iH";

export const rctOutputHP = usage => 10 * (1 + Math.max(0, Math.floor(Number(usage?.scaling) || 0)));

export const rctFreeUse = activity => activity?.id === RCT_POOL_ACTIVITIES[0] && activity.activation?.type === "special" &&
  activity.activation?.condition === RCT_FREE_CONDITION;

// Configure the temporary activity before dnd5e builds its card and Midi picks a recipient.
export const rctRecipients = new WeakMap();

export const rctHealthDialogs=new WeakSet();

/** Is this damage Soul Damage? Item flag soulDamage: true | [activityIds]; or the attacker's Soul Strike effect. */
export function soulDamageSource(workflow) {
  const item = workflow?.item;
  const activity = workflow?.activity;
  const sd = item?.flags?.jjk5e?.soulDamage;
  if (sd === true || (Array.isArray(sd) && sd.includes(activity?.id))) return { source: item.name, lasting: !!item.flags.jjk5e.soulLasting };
  const fx = workflow?.actor?.effects?.find((e) => liveWard(e) && e.flags?.jjk5e?.soulStrike);
  const strike = fx?.flags?.jjk5e?.soulStrike;
  if (!strike) return null;
  const hit = { source: fx.name, lasting: !!fx.flags.jjk5e.soulLasting, output: !!fx.flags.jjk5e.outputPunch, attacker: workflow.actor };
  const unarmed = activity?.attack?.type?.classification === "unarmed" || item?.system?.type?.value === "natural"
    || /unarmed/i.test(item?.name ?? "");
  const types = new Set([...(workflow?.damageRolls ?? [])].flatMap((r) => [r.options?.type, ...(r.options?.types ?? [])]).filter(Boolean));
  if ((strike === "unarmed" && unarmed) || (strike === "fire" && types.has("fire")) || strike === "all") return hit;
  return null;
}

export const pendingSoulHits = new WeakMap();

export function amplificationOutcome(defenderRef,attackerRef,maximumOutput=false){
  if(!maximumOutput)return "immune";
  if(!Number.isFinite(defenderRef)||!Number.isFinite(attackerRef))return "unknown";
  const difference=attackerRef-defenderRef;
  return difference>=51?"normal":difference<=-51?"immune":"resistant";
}
