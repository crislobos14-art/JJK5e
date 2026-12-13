/**
 * Idle Transfiguration — Transfigured Creatures (V.6, Transfiguration 1st level). Pure rules, no Foundry globals.
 *
 * "If Necrotic damage from any features of Idle Transfiguration reduces a creature's total hit points to 0, the
 * creature will become one of your Transfigured Creatures. This does not work on Constructs." The caster keeps up to
 * level × CE modifier of them; they are undead, mental scores drop to 4 (the points go to the physical scores), they
 * lose techniques and proficiencies, AC = 10 + Dex, and only use natural weapons or unarmed strikes rolling a d6.
 */

export const TRANSFIG_TECHNIQUE = "Idle Transfiguration";
export const TRANSFIG_FOLDER = "JJK: Transfigured";
export const TRANSFIG_STRIKE_ID = "jjkTransfigStrk1";
const TRANSFIG_MENTAL = ["int", "wis", "cha"];
const TRANSFIG_PHYSICAL = ["str", "con", "dex"];

/** Damage types of a list of rolls (dnd5e DamageRoll options.type / options.types). */
export function transfigDamageTypes(rolls = []) {
  return new Set([...(rolls ?? [])].flatMap(r => r?.options?.type ? [r.options.type] : [...(r?.options?.types ?? [])]).filter(Boolean));
}

/** Is this item an Idle Transfiguration feature dealing necrotic damage (with these rolls, when known)? */
export function transfigSource(item, rolls = null) {
  if (item?.flags?.jjk5e?.technique !== TRANSFIG_TECHNIQUE) return false;
  if (!rolls || ![...rolls].length) return true;
  return transfigDamageTypes(rolls).has("necrotic");
}

/** Creature type of an actor's data (dnd5e 5/6: system.details.type.value; a race item may override it). */
export function transfigCreatureType(actor) {
  const t = actor?.system?.details?.type;
  return String((typeof t === "string" ? t : t?.value) ?? "").toLowerCase();
}

/**
 * Should this damage turn the target into a Transfigured Creature? Pure: before/after are the target's HP around the
 * hit. Characters are left to the table (the GM decides about a player character), constructs never qualify, and an
 * actor that already is a transfigured creature is not transfigured again.
 */
export function transfigEligible({ target, caster, before, after, allowCharacter = false }) {
  if (!target || !caster || target === caster) return { ok: false, reason: "none" };
  if (target.uuid && target.uuid === caster.uuid) return { ok: false, reason: "self" };
  if (!(Number(before) > 0) || after == null || after === "" || !Number.isFinite(Number(after)) || Number(after) > 0) return { ok: false, reason: "notDown" };
  if (target.type !== "npc" && !(allowCharacter && target.type === "character")) return { ok: false, reason: "notNpc" };
  if (transfigCreatureType(target) === "construct") return { ok: false, reason: "construct" };
  if (target.flags?.jjk5e?.transfigured) return { ok: false, reason: "already" };
  return { ok: true, reason: "" };
}

/** Maximum transfigured creatures: level × CE modifier (never below 0). */
export function transfigCap(level, ceModifier) {
  return Math.max(0, Math.floor(Number(level) || 0) * Math.floor(Number(ceModifier) || 0));
}

/** Can one more be added to a reserve that already holds `count`? */
export function transfigRoom(count, cap) {
  return Math.max(0, Math.floor(Number(cap) || 0) - Math.max(0, Math.floor(Number(count) || 0)));
}

/**
 * New ability scores: mental scores become 4 and the points removed go round-robin to Str, Con and Dex (the rule
 * lets the player redistribute them freely, even above 20; this is the default split, editable on the sheet).
 */
export function transfigAbilities(abilities = {}) {
  const out = {};
  const gains = {};
  let spare = 0;
  for (const k of [...TRANSFIG_PHYSICAL, ...TRANSFIG_MENTAL]) out[k] = Math.max(1, Math.floor(Number(abilities?.[k]?.value ?? abilities?.[k]) || 10));
  for (const k of TRANSFIG_MENTAL) {
    gains[k] = Math.max(0, out[k] - 4);
    spare += gains[k];
    out[k] = Math.min(out[k], 4);
  }
  const even = transfigEven(spare);
  for (const k of TRANSFIG_PHYSICAL) out[k] += even[k];
  return { scores: out, spare, gains };
}

const transfigMod = (score) => Math.floor((Number(score) - 10) / 2);

/** The natural weapon every transfigured creature keeps: 1d6 + Str bludgeoning (V.6 Primitiveness). */
export function transfigStrike(name = "Transfigured Strike") {
  return {
    name, type: "weapon", img: "icons/skills/melee/unarmed-punch-fist.webp",
    system: {
      type: { value: "natural", baseItem: "" }, proficient: 0, equipped: true,
      damage: { base: { number: 1, denomination: 6, bonus: "", types: ["bludgeoning"] } },
      range: { value: 5, units: "ft" },
      activities: {
        [TRANSFIG_STRIKE_ID]: { _id: TRANSFIG_STRIKE_ID, type: "attack", name: "", activation: { type: "action", value: 1 },
          attack: { ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } }
      }
    },
    flags: { jjk5e: { transfiguredStrike: true } }
  };
}

/**
 * Actor data for the transfigured copy of `source` (plain object from actor.toObject()). Drops techniques and other
 * features (keeps only natural weapons and the new strike), removes proficiencies, sets AC 10 + Dex, undead type, full
 * HP and the caster link. Pure: ids are left to Foundry.
 */
export function transfiguredActorData(source, { caster, casterName = "", eventId = "", folder = null, strikeName, prefix = "Transfigured", target = "" } = {}) {
  const sys = transfigClone(source?.system ?? {});
  const { scores, spare, gains } = transfigAbilities(sys.abilities);
  // The physical scores before the spare points, so the player can redistribute them later (transfigRedistribute).
  const base = Object.fromEntries(TRANSFIG_PHYSICAL.map((k) => [k, Math.max(1, Math.floor(Number(sys.abilities?.[k]?.value ?? sys.abilities?.[k]) || 10))]));
  sys.abilities ??= {};
  for (const [k, v] of Object.entries(scores)) sys.abilities[k] = { ...(sys.abilities[k] ?? {}), value: v, proficient: 0 };
  for (const s of Object.values(sys.skills ?? {})) if (s && typeof s === "object") s.value = 0;
  sys.details ??= {};
  const type = typeof sys.details.type === "object" && sys.details.type ? sys.details.type : {};
  sys.details.type = { ...type, value: "undead", subtype: "", custom: "" };
  sys.attributes ??= {};
  sys.attributes.ac = { calc: "flat", flat: 10 + transfigMod(scores.dex) };
  const max = Math.max(1, Number(sys.attributes.hp?.max) || 1);
  sys.attributes.hp = { ...(sys.attributes.hp ?? {}), value: max, max, temp: 0, tempmax: 0 };
  if (sys.attributes.spellcasting !== undefined) sys.attributes.spellcasting = "";
  if (sys.traits) { sys.traits.important = false; if (sys.traits.weaponProf) sys.traits.weaponProf = { value: [], custom: "" }; if (sys.traits.armorProf) sys.traits.armorProf = { value: [], custom: "" }; }
  const kept = (source?.items ?? []).filter((i) => i?.type === "weapon" && i.system?.type?.value === "natural" && !i.flags?.jjk5e?.technique)
    .map((i) => { const c = transfigClone(i); delete c._id; c.system.proficient = 0; return c; });
  const name = `${prefix}: ${source?.name ?? "?"}`;
  const flags = transfigClone(source?.flags ?? {});
  flags.jjk5e = { ...(flags.jjk5e ?? {}), worldCopy: true, personalFor: caster, ceMax: 0,
    transfigured: { caster, casterName, eventId, target, source: source?._stats?.compendiumSource ?? source?.uuid ?? "", spare, base, gains } };
  for (const k of ["ceCurrent", "ceAbility", "domainState", "techTrackers", "technique"]) delete flags.jjk5e[k];
  return {
    name, type: "npc", img: source?.img ?? "icons/svg/mystery-man.svg", folder,
    system: sys, items: [...kept, transfigStrike(strikeName)], effects: [], flags,
    prototypeToken: { ...(source?.prototypeToken ?? {}), name, actorLink: true }
  };
}

/** Plain deep clone without Foundry (structuredClone exists in browsers and Node 17+). */
function transfigClone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }

/** Stable remainder order also matches the default on older actors. */
export function transfigEven(total) {
  return Object.fromEntries(TRANSFIG_PHYSICAL.map((k,i)=>[k,Math.floor(total/3)+(i<total%3?1:0)]));
}

// The editor and the final write share the exact same arithmetic. Never coerce an empty field to zero.
export function transfigPointPlan(base, total, allocation) {
  if (!Number.isSafeInteger(total) || total < 0) return null;
  let spent = 0;
  const scores = {}, points = {};
  for (const k of TRANSFIG_PHYSICAL) {
    const raw = allocation?.[k];
    const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : raw;
    if (!Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(base?.[k]) || base[k] < 1) return null;
    scores[k] = base[k] + value;
    points[k] = value;
    spent += value;
    if (!Number.isSafeInteger(scores[k]) || !Number.isSafeInteger(spent)) return null;
  }
  return { points, scores, spent, remaining:total-spent, ac:10+transfigMod(scores.dex) };
}

export function transfigRedistribute(base = {}, spare = 0, alloc = {}) {
  const plan = transfigPointPlan(base,spare,alloc);
  return plan?.remaining === 0 ? { scores:plan.scores, ac:plan.ac } : null;
}

/** One atomic update for all derived values and the exact allocation. The signed total is never stored as a new budget. */
export function transfigSplitPatch(base,spare,gains,allocation) {
  const plan=transfigPointPlan(base,spare,allocation);
  if (plan?.remaining !== 0) return null;
  if (gains && (!TRANSFIG_MENTAL.every(k=>Number.isSafeInteger(gains[k]) && gains[k]>=0) ||
      gains.int+gains.wis+gains.cha !== spare)) return null;
  const prefix="flags.jjk5e.transfigured.";
  return {
    ...Object.fromEntries(TRANSFIG_PHYSICAL.map(k=>["system.abilities."+k+".value",plan.scores[k]])),
    "system.attributes.ac.calc":"flat","system.attributes.ac.flat":plan.ac,
    [prefix+"base"]:base,[prefix+"alloc"]:plan.points,[prefix+"spare"]:spare,...(gains?{[prefix+"gains"]:gains}:{})
  };
}

/** Reserve rows from the world actors (pure: pass the actors, the caster's uuid or uuids, and the scene's tokens). */
export function transfigReserve(actors = [], casterUuid, tokens = []) {
  const ids = casterUuid instanceof Set ? casterUuid : new Set([casterUuid]);
  const deployed = new Map();
  for (const tk of tokens) if (tk?.actorId) deployed.set(tk.actorId,(deployed.get(tk.actorId) ?? 0)+1);
  return [...actors].filter((a) => ids.has(a?.flags?.jjk5e?.transfigured?.caster))
    .map((a) => ({ id: a.id, uuid: a.uuid, name: a.name, img: a.img, spare: Number(a.flags.jjk5e.transfigured.spare) || 0,
      deployed: deployed.get(a.id) ?? 0,
      hp: Number(a.system?.attributes?.hp?.value) || 0, max: Number(a.system?.attributes?.hp?.max) || 0 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Downed status the module applies when HP reaches 0 (pure). Ordinary NPCs die; important NPCs and characters fall
 * unconscious and make death saves (dead after three failures). Returns null when nothing should change.
 */
export function downedStatus({ type, important = false, hp, failures = 0, statuses = [] }) {
  const has = new Set(statuses);
  if (Number(hp) > 0) {
    // Healing wakes an unconscious creature; only an ordinary NPC marked dead by mistake comes back (a dead PC stays dead).
    const ordinary = type === "npc" && !important;
    const remove = (ordinary ? ["dead", "unconscious"] : ["unconscious"]).filter((st) => has.has(st));
    return remove.length ? { remove } : null;
  }
  if (has.has("dead")) return null;
  if (type === "npc" && !important) return { apply: "dead" };
  if (type === "npc" || type === "character") {
    if (Number(failures) >= 3) return { apply: "dead" };
    return has.has("unconscious") ? null : { apply: "unconscious" };
  }
  return null;
}
