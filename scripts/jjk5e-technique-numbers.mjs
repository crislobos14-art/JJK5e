/**
 * JJK5e — numbers of single techniques: jackpots, amber, abyss, words, resonance, metal dice and other tables of the manual.
 * Moved out of jjk5e.js in 3.28 without changes.
 */
import { AMBER_CLAW_TYPES, AMBER_ROUNDS, AMBER_SUPPRESSION, MODULE_ID, amberCurrent, amberItem, baseName, ceAbility, ceMod, ceSaveDCOf, characterLevel, convergenceCharges, convergenceTarget, hasFeatureNamed, laserLightDicePerCE, liveWard, techniqueLevel } from "./jjk5e-base.mjs";
import { TRIAL_TIERS } from "./jjk5e-trial-rules.mjs";
import { countsAsUnarmed } from "./jjk5e-character-tools.mjs";

export const pachinkoItem = (activity) => activity?.item?.flags?.jjk5e?.technique === "Pachinko Fever";

export const expectationOf = (actor) => Number(actor?.getFlag?.(MODULE_ID, "techTrackers")?.expectation?.value) || 0;

export async function setExpectation(actor, value) {
  if (!actor?.isOwner) return;
  await actor.setFlag(MODULE_ID, "techTrackers", { expectation: { value: Math.max(0, Math.min(190, Math.round(value))) } });
}

/** Jackpot, start of turn: RCT healing as if CE modifier CE were spent (twice that with Luckiest Sorcerer Alive), 10 HP per CE. */
export function jackpotHealAmount(actor) {
  const luckiest = actor?.items?.some?.((i) => baseName(i) === "Luckiest Sorcerer Alive");
  return 10 * Math.max(1, ceMod(actor)) * (luckiest ? 2 : 1);
}

export const jackpotTurns277=new WeakMap();

export function sweepingGravityFails(profile, actor) {
  const dex = actor?.system?.abilities?.dex?.value;
  return Number.isFinite(profile?.dc) && Number.isFinite(dex) && dex < profile.dc;
}

export const FLEXIBLE_UNARMED_IDS = new Set([
  "fqJLFhg38ukeM9oC", // Heavenly Restriction
  "TPa1n9yd5ZwYxzSy", // Scout
  "PWobZpIXP8JCnYX7" // Shikigami User
]);

export function carryUnarmedAttackAbility(workflow, activity, damageConfig) {
  if (!damageConfig || !FLEXIBLE_UNARMED_IDS.has(activity?.id) || !activity.item?.flags?.jjk5e ||
      activity.item.system?.type?.value !== "natural" || activity.attack?.type?.classification !== "unarmed") return;
  const ability = workflow?.attackRoll?.options?.ability;
  // Native chat cards pass the prior attack's ability. Midi can start damage in a separate workflow step.
  if (ability === "str" || ability === "dex") damageConfig.ability ??= ability;
}

export function money(actor) {
  const balance = Number(actor?.getFlag?.(MODULE_ID, "money"));
  return Number.isFinite(balance) && balance >= 0 ? balance : 0;
}

export function workHistory(actor) {
  const entries = actor.getFlag(MODULE_ID, "workHistory");
  return Array.isArray(entries) ? entries : [];
}

export function moneyChanges(actor, delta, why, details = {}) {
  const cents = Math.round((money(actor) + delta) * 100);
  if (!Number.isFinite(delta) || !Number.isSafeInteger(cents) || cents < 0) throw new RangeError("Invalid JJK balance");
  const entry = { ...details, delta, balance: cents / 100, why, time: Date.now() };
  return { "flags.jjk5e.money": entry.balance, "flags.jjk5e.workHistory": [entry, ...workHistory(actor)].slice(0, 50) };
}

export const TOOL_MULT = { 4: 1, 3: 10, 2: 25, 1: 50 };

export function saleQuote(item, grade) {
  if (!["weapon", "equipment"].includes(item?.type) || !Object.hasOwn(TOOL_MULT, grade)) return null;
  const quantity = Number(item.system.quantity ?? 1);
  const price = item.system.price;
  const rates = { pp: 1000, gp: 100, ep: 50, sp: 10, cp: 1 };
  const dollars = Number(price?.value) * rates[price?.denomination ?? "gp"];
  const value = Math.round(dollars * TOOL_MULT[grade] * 100) / 100;
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isFinite(value) || value <= 0) return null;
  return { quantity, value };
}

export const ABYSS_ALTERATIONS = {
  "Divine Dogs": ["PackTactics"], Gama: ["StandingLeap"], "Great Serpent": ["Constrict", 15],
  Nue: ["Flight"], "Round Deer": ["Antler"], "Piercing Ox": ["Charge"],
  "Mourn Tiger": ["Roar"], "Max Elephant": ["HitPoints", 50]
};

export const isAbyssFusion = activity => !!activity?.id && activity.item?.flags?.jjk5e?.abyssFusion === activity.id;

export const ABYSS_USES = new Map();

export function abyssUsePlan(actor, activity, usage) {
  const pending = ABYSS_USES.get(actor?.uuid);
  if (pending?.plan && pending.id === usage?.jjk5eAbyssId && pending.activityUuid === activity.uuid &&
      pending.plan.cost * 2 === Number(usage.scaling ?? 0)) return pending.plan;
  return null;
}

export const SHADOW_ATTACK_USES = new Map();

export const shadowAttackMode = (activity) => activity?.item?.flags?.[MODULE_ID]?.shadowAttack?.[activity.id];

export function shadowWeaponAttacks(actor, mode) {
  return [...(actor?.items ?? [])].flatMap(item => {
    const activities = item.system?.activities;
    return [...(activities?.contents ?? Object.values(activities ?? {}))].filter(activity => {
      if (activity.type !== "attack") return false;
      const unarmed = activity.attack?.type?.classification === "unarmed";
      if (mode === "binding") return item.type === "weapon" && !unarmed;
      return typeof activity.getDamageConfig === "function" && (item.type === "weapon" || unarmed);
    });
  });
}

export async function shadowDexV6(actor,target,hit) {
  if (!target?.isOwner || typeof target.rollSavingThrow!=="function") return null;
  const dc=ceSaveDCOf(actor);
  const rolls=await target.rollSavingThrow({ability:"dex",target:dc},{configure:false});
  const total=(Array.isArray(rolls)?rolls[0]:rolls)?.total;
  return Number.isFinite(total)?total<dc || hit:null;
}

export const ABYSS_DONOR_FEATURES = {
  PackTactics: /^Pack Tactics$/i, StandingLeap: /^Standing Leap$/i, Constrict: /^Constrict$/i,
  Antler: /^(Antler|Horn)$/i, Charge: /^Unrelenting Charge$/i, Roar: /^Mourning Roar(?: \(Recharge .+\))?$/i
};

export const SHIKIGAMI_TOKEN_SIZES = { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 };

export const ABYSS_CARD_BUSY = new Set();

export const ABYSS_REGISTERING_CASTERS = new Set();

export function abyssGroup240(tokens) {
  const scenes=new Set(tokens.map(t=>t?.parent?.id).filter(Boolean));
  return scenes.size<=1 && tokens.every(t=>!t?.flags?.jjk5e?.gardenCopy && !t?.flags?.jjk5e?.tenShadowsRitual);
}

export const isSummonDispelling = activity => !!activity?.id && activity.item?.flags?.jjk5e?.summonDispelling === activity.id;

export const summonDispellingCost = actor => {
  const details = actor?.system?.details;
  const rating = actor?.type === "character" ? details?.level : details?.cr ?? details?.level;
  if (rating == null || rating === "" || !Number.isFinite(Number(rating)) || Number(rating) < 0) return null;
  return Math.floor(Number(rating) / 2);
};

/** Pure: the evidence tier of a d20 total (table: 1 · 2–9 · 10–14 · 15–19 · 20). */
export function evidenceTier(total) {
  const n = Math.round(Number(total));
  return TRIAL_TIERS.find((tier) => (Number.isFinite(n) ? n : 1) <= tier.max) ?? TRIAL_TIERS[0];
}

/** The Confiscation sentence on this actor, if any ("items" | "technique" | "ce"). */
export function itemSeized277(actor,item) {
  if (!item?.id) return false;
  return !!actor?.effects?.some?.(e => {
    const f=e.flags?.jjk5e;
    return liveWard(e) && f?.confiscation==="items" && Array.isArray(f.seizedItems) && f.seizedItems.includes(item.id);
  });
}

export const confiscationOf = (actor) => actor?.effects?.find?.((e) => liveWard(e) && e.flags?.jjk5e?.confiscation)?.flags?.jjk5e?.confiscation ?? null;

export const isTrialItem = (item) => item?.flags?.jjk5e?.technique === "Deadly Sentencing" && !!item?.flags?.jjk5e?.domainActivity;

/** Better Evidence: 2 evidence rolls at 11th level, 3 at 18th; the judge keeps the best. */
export function evidenceDice(judge) {
  if (!judge?.items?.some?.((i) => baseName(i) === "Better Evidence")) return 1;
  return (techniqueLevel(judge) || characterLevel(judge)) >= 18 ? 3 : 2;
}

export const isAmberSuppression = activity => activity?.id === AMBER_SUPPRESSION && activity.item?.flags?.jjk5e?.amberSuppression === true;

export function amberClawDamage(config, actor) {
  const activity = config?.subject;
  const attackType = activity?.attack?.type;
  const roll = config?.rolls?.[0];
  if (!roll || roll.options?.jjkAmberClaw || activity?.type !== "attack" || attackType?.value === "ranged" ||
      !amberCurrent(actor) || !amberItem(actor)?.flags?.jjk5e?.amberClaw) return;
  const item = activity.item;
  if (!countsAsUnarmed({ classification: attackType?.classification, name: baseName(item),
    baseItem: item?.system?.type?.baseItem, properties: item?.system?.properties })) return;
  const faces = /(?:^|[^\w.])\d*d(\d+)/i.exec(roll.parts?.[0] ?? "")?.[1];
  if (faces) roll.parts.push(`1d${faces}`);
  const type = AMBER_CLAW_TYPES.includes(roll.options?.type) ? roll.options.type : "lightning";
  roll.options = { ...roll.options, type, types: [...AMBER_CLAW_TYPES], jjkAmberClaw: true };
  config.rolls.push({ ...roll, parts: ["1d10"], options: { ...roll.options, type: "lightning", types: ["lightning"] } });
}

/** Pure: where a transformation stands after `rounds` more rounds (stage up every 5; Stage 5 ends after 5). */
export function amberProgress(stage, spent, rounds) {
  let st = Number(stage) || 0, r = (Number(spent) || 0) + (Number(rounds) || 0), dead = false;
  while (st > 0 && r >= AMBER_ROUNDS) {
    if (st >= 5) { dead = true; r = AMBER_ROUNDS; break; }
    st += 1; r -= AMBER_ROUNDS;
  }
  return { stage: st, rounds: r, dead };
}

export function cursedSpeechHpLimit(kind, caster, steps) {
  if (kind === "stun") return 150 + 25 * steps;
  if (kind === "die") return 30 * Math.max(0, ceMod(caster)) + 10 * steps;
  return Infinity;
}

export const ALTERATION_CONFLICTS = {
  "Sword Arms": ["Spike Hands", "Wings"], "Spike Hands": ["Sword Arms", "Wings"], "Arm Shields": ["Wings"],
  "Long Arms": ["Wings"], "Wings": ["Spike Hands", "Sword Arms", "Arm Shields", "Long Arms"]
};

/** Pure: the alteration already on you that forbids this one (or null). */
export function alterationConflict(name, active = []) {
  const blocked = ALTERATION_CONFLICTS[name] ?? [];
  return active.find((n) => blocked.includes(n)) ?? null;
}

export function sizeForLevel(steps, actor) {
  const level = Number(actor?.system?.details?.level ?? actor?.system?.details?.cr) || 1;
  let size = null;
  for (const [min, value] of steps) if (level >= Number(min)) size = value;
  return size;
}

export const neuralDisruptionOf = (actor) => actor?.effects?.find?.((e) => !e.disabled && e.flags?.[MODULE_ID]?.neuralDisruption);

export const EARTHQUAKE_BONUS = "LvZX5Mfz0UdFWmOa";

export const shroudKind = (effect) => effect?.flags?.[MODULE_ID]?.centipedeShroud ?? null;

/**
 * V.6 Cursed Centipede: «You can only have one Cursed Centipede summoned at a time». CT Reversals Millipede Spear:
 * «You cannot have your centipede and millipede summoned at the same time until you reach level 11».
 * Returns a notification key when the new shroud is not allowed, or null.
 */
export function shroudConflict(kind, existing = [], level = 1) {
  if (!kind) return null;
  if (existing.includes(kind)) return "Centipede.AlreadySummoned";
  if (existing.length && Number(level) < 11) return "Centipede.OneOnly";
  return null;
}

/** flags.jjk5e.levelSwap = { level, from, to }: change keys starting with `from` use `to` once the actor reaches `level`. */
export function levelSwapChanges(changes = [], swap, level) {
  if (!swap?.from || !swap?.to || !(Number(level) >= Number(swap.level))) return null;
  return changes.map((c) => (String(c.key).startsWith(swap.from) ? { ...c, key: swap.to + String(c.key).slice(swap.from.length) } : c));
}

export const GRANITA_LUSSO = "K5tMSDrkCbisKcMD";

/** CT Reversals Open Circuit: «takes your CE modifier in necrotic damage for every cursed energy they use». */
export function openCircuitDamage(spentBefore, spentAfter, perCE) {
  const used = Math.floor((Number(spentAfter) || 0) - (Number(spentBefore) || 0));
  return used > 0 ? used * Math.max(1, Number(perCE) || 1) : 0;
}

export const openCircuitOf = (actor) => actor?.effects?.find?.((e) => !e.disabled && e.flags?.[MODULE_ID]?.openCircuit);

export const EIGHT_LIVES = "5SmXcppT0Hr5HzUQ";

export const EIGHT_DAYS = 8 * 86400;

/** V.6 Eight Lives: 8 lives; «You regain one expended life after eight days». */
export function livesState(saved, now) {
  const n = Number.isFinite(Number(saved?.n)) ? Math.max(0, Math.min(8, Number(saved.n))) : 8;
  if (n >= 8 || !Number.isFinite(Number(saved?.last))) return { n, last: Number(saved?.last) || now };
  const back = Math.max(0, Math.floor((now - Number(saved.last)) / EIGHT_DAYS));
  return { n: Math.min(8, n + back), last: Number(saved.last) + back * EIGHT_DAYS };
}

/**
 * V.6 Inversion: limit = prof × CE score, threshold = prof × CE modifier. Damage over the threshold loses the
 * threshold; damage under it becomes limit − damage («If the calculation results in a negative number, the damage
 * remains unchanged»). Extreme Opposites (3rd): under the threshold it is doubled (vulnerable), over it halved.
 * CT Reversals Power Inversion uses the same arithmetic on the damage you deal.
 */
export function invertDamage(dmg, { limit, threshold, extreme = false }) {
  const d = Math.max(0, Number(dmg) || 0);
  if (!(d > 0) || !(threshold > 0)) return d;
  if (d > threshold) return extreme ? Math.floor((d - threshold) / 2) : d - threshold;
  const flipped = limit - d;
  if (flipped < 0) return d;
  return extreme ? flipped * 2 : flipped;
}

export function inversionNumbers(actor) {
  const prof = Number(actor?.system?.attributes?.prof) || 0;
  const score = Number(actor?.system?.abilities?.[ceAbility(actor)]?.value) || 0;
  return { limit: prof * score, threshold: prof * Math.max(0, ceMod(actor)) };
}

export const activeEffectNamed = (actor, name) => actor?.effects?.some?.((e) => liveWard(e) && e.name === name);

export const HEALING_TYPES = new Set(["healing", "temphp"]);

export function virtualMassRounds(actor, factor = 1) {
  const level = Number(actor?.system?.details?.level ?? actor?.system?.details?.cr) || 1;
  const mult = level >= 18 ? 4 : level >= 11 ? 3 : level >= 3 ? 2 : 1;
  return Math.max(1, mult * Math.max(1, ceMod(actor))) * Math.max(1, Number(factor) || 1);
}

export function isWordV6(act) {
  return act?.item?.flags?.jjk5e?.technique === "Cursed Speech" &&
    Object.hasOwn(act.item.flags.jjk5e.ceCosts ?? {},act.id) && baseName(act.item) === "Power of Words";
}

export function v6Scaling(actor, act) {
  // CyC V.3.1 y V.6. El primer punto ya está incluido en el coste base.
  if (act?.id === "heLHJOaREcBrjcgK") return 9; // Kamutoke
  if (act?.id === "tJOonTvdpcL7UqeC" || act?.id === "4OrVIBcE4ixwcXL0") return 2; // Prayer Beads / Repelling Forces
  if (act?.id === "M7SThcbJ6cXlHZdy") return 5; // Maculation
  if (act?.id === "H7wfIq4qbug7hJOX" && actor) return Math.max(0, ceMod(actor) - 1);
  if (!actor || actor.type !== "character") return null;
  const level = characterLevel(actor);
  const flags=act?.item?.flags?.jjk5e;
  if (flags?.stepsRequire?.[act.id]==="Convergence") {
    if (!hasFeatureNamed(actor,"Convergence") || (convergenceTarget(act) && convergenceCharges(actor))) return 0;
    return 1+Number(level>=11)+Number(level>=18);
  }
  if (flags?.laserLightScaling && flags.ceSteps?.[act.id])
    return laserLightDicePerCE(techniqueLevel(actor)||level) ? Math.max(0,ceMod(actor)) : 0;
  const cap=Number(flags?.ceModCaps?.[act?.id]), step=Number(flags?.ceSteps?.[act?.id]);
  if (cap>0 && step>0) return Math.max(0,Math.floor((cap*ceMod(actor)-Number(flags.ceCosts?.[act.id]??0))/step));
  if (isWordV6(act)) return [3,6,11,18].filter(n=>level>=n).length;
  if (act?.id === "O3ZJjRkxSG0e9WMs") return level>=11 ? Math.max(0,ceMod(actor)) : 0;
  if (act?.id === "cuxPRyAQGDEgB5Up") return Math.max(0,(level>=11?4:level>=6?3:2)*ceMod(actor)-1);
  return null;
}

export function pieceV6(damage, hp) {
  if (!(hp>0 && Number.isFinite(damage))) return "";
  return damage>hp/2?"Major":damage>hp/4?"Medium":damage>hp/10?"Minor":"";
}

export function resonanceThresholdsV6(hp) {
  if (!Number.isFinite(hp) || hp <= 0) return ">10% Minor · >25% Medium · >50% Major";
  const thresholds = new Set([10,4,2].map(divisor => Math.floor(hp/divisor)+1));
  return [...thresholds].map(damage => pieceV6(damage,hp)+" ≥ "+damage).join(" · ");
}

export const pendingInterjections = new WeakSet();

/** Virtual Mass Decrease in effect on an actor: CE spent, 0 without it. */
export function massDecrease(actor) {
  const effect = actor?.effects?.find?.((e) => e.flags?.jjk5e?.virtualMass === 2 && liveWard(e));
  return Math.max(0, Number(effect?.flags?.jjk5e?.massDecrease) || 0);
}

export function offBeatChangesV6(n,prof,crescendo) {
  const change=(key,value)=>({key,value:String(value),priority:20,mode:2});
  const edits=[change("system.attributes.ac.bonus",n>=8?-5:crescendo?-3:-2)];
  if (n>=6) for (const k of ["mwak","rwak","msak","rsak"]) edits.push(change("system.bonuses."+k+".damage",-prof));
  if (n>=8) edits.push(change("system.bonuses.abilities.save",-5));
  return edits;
}

export async function horizonCheckV6(actor,start,stamp) {
  if (!actor?.rollSkill) return;
  for (const effect of actor.effects??[]) {
    const dc=effect.flags?.jjk5e?.horizonV6;
    if (!dc || !liveWard(effect) || effect.flags.jjk5e.horizonStamp===stamp) continue;
    const prone=effect.statuses?.has?.("prone") ?? effect.statuses?.includes?.("prone");
    if (start!==prone) continue;
    const roll=await actor.rollSkill({skill:"ath",target:dc});
    const total=Number((Array.isArray(roll)?roll[0]:roll)?.total);
    if (Number.isFinite(total)) await effect.update({statuses:total>=dc?[]:["prone"],"flags.jjk5e.horizonStamp":stamp});
  }
}

export function metalDiceV6(formula,steps) {
  const tiers=["1d4","1d6","1d8","1d10","1d12","2d6","2d8"];
  return String(formula).replace(/\b(?:1?d(?:12|10|8|6|4)|2d[68])\b/i,d=>{
    const i=tiers.indexOf(d.toLowerCase().replace(/^d/,"1d"));
    return i<0?d:tiers[Math.min(tiers.length-1,i+steps)];
  });
}

export function creativeDice(rolls,key) {
  const choices=[];
  for (const roll of rolls) {
    const dice=key==="seeking"?[roll.d20]:roll.dice;
    for (const die of dice??[]) for (const result of die?.results??[]) {
      if (result.active===false || result.discarded || result.rerolled || !Number.isInteger(die.faces)) continue;
      choices.push({roll,die,result});
    }
  }
  return choices;
}
