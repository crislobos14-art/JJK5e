/**
 * Character creation and table tools (2.26): archetypes, the character review, technique previews, NPC builds,
 * multiattack results, the reference search and undo records. Pure rules and data, no Foundry globals;
 * jjk5e.js wires them to dialogs and documents.
 */

const toNum = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
export const ABILITY_ORDER = ["str", "dex", "con", "int", "wis", "cha"];

/* ------------------------------------------------------------------ archetypes */
/**
 * Ready-made level-1 builds. Abilities are the standard array (15, 14, 13, 12, 10, 8), which is also a legal
 * 27-point buy; species and background bonuses come later from their own advancements.
 */
export const ARCHETYPES = [
  { id: "warrior", className: "Warrior", ceAbility: "wis", abilities: { str: 15, con: 14, dex: 13, wis: 12, cha: 10, int: 8 } },
  { id: "juggernaut", className: "Juggernaut", ceAbility: "wis", abilities: { con: 15, str: 14, dex: 13, wis: 12, cha: 10, int: 8 } },
  { id: "scout", className: "Scout", ceAbility: "wis", abilities: { dex: 15, con: 14, wis: 13, str: 12, cha: 10, int: 8 } },
  { id: "strategist", className: "Strategist", ceAbility: "wis", abilities: { int: 15, wis: 14, con: 13, dex: 12, cha: 10, str: 8 } },
  { id: "support", className: "Support Specialist", ceAbility: "wis", abilities: { wis: 15, con: 14, dex: 13, int: 12, cha: 10, str: 8 } },
  { id: "shikigami", className: "Shikigami User", ceAbility: "cha", abilities: { cha: 15, con: 14, dex: 13, wis: 12, int: 10, str: 8 } },
  { id: "heavenly", className: "Heavenly Restriction", ceAbility: null, abilities: { str: 15, dex: 14, con: 13, wis: 12, int: 10, cha: 8 } }
];
export function archetype(id) { return ARCHETYPES.find((a) => a.id === id) ?? null; }
/** Update data for an archetype's abilities (dnd5e paths). */
export function archetypeAbilityUpdate(a) {
  return Object.fromEntries(ABILITY_ORDER.map((k) => [`system.abilities.${k}.value`, a.abilities[k] ?? 10]));
}

/* ------------------------------------------------------------------ level target */
/** Levels to add with one dnd5e level change to reach `target` (1–20) from `current`. */
export function levelsToAdd(current, target) {
  const c = Math.max(0, Math.floor(toNum(current))), tg = Math.min(20, Math.max(1, Math.floor(toNum(target, 1))));
  return Math.max(0, tg - c);
}

/* ------------------------------------------------------------------ technique preview */
/** Technique entries grouped by level: [{ level, items: [{ name, type, ce }] }], level 1 first. */
export function techniquePreview(entries = [], technique) {
  const by = new Map();
  for (const e of entries) {
    const f = e?.flags?.jjk5e ?? {};
    if (f.technique !== technique) continue;
    const level = Math.max(1, Math.floor(toNum(f.reversal ? f.reversalLevel ?? f.level : f.level, 1)));
    const costs = Object.values(f.ceCosts ?? {}).map(Number).filter(Number.isFinite);
    const ce = costs.length ? (Math.min(...costs) === Math.max(...costs) ? `${costs[0]}` : `${Math.min(...costs)}–${Math.max(...costs)}`) : "";
    if (!by.has(level)) by.set(level, []);
    by.get(level).push({ name: e.name, type: e.type, ce });
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0])
    .map(([level, items]) => ({ level, items: items.sort((a, b) => a.name.localeCompare(b.name)) }));
}

/* ------------------------------------------------------------------ character review */
/**
 * Problems a sheet can have after creation or hand edits. Input is a plain snapshot:
 * { type, level, classes: [{ name, levels }], technique, heavenly, ceAbility, hasPool, poolMax, expectedCE,
 *   abilities: { str: 10, … }, hpMax, items: [{ name, type, level, technique, duplicateOk }] }
 * Returns [{ id, severity: "error" | "warn", data }].
 */
export function reviewCharacter(s) {
  const out = [];
  const add = (id, severity, data = {}) => out.push({ id, severity, data });
  if (s.type === "character" && !(s.classes?.length)) add("noClass", "error");
  if (s.type === "character" && s.classes?.length && !s.heavenly) {
    if (!s.technique) add("noTechnique", "error");
    if (!s.ceAbility) add("noCEAbility", "warn");
  }
  if (!s.heavenly && (s.classes?.length || s.type === "npc") && !s.hasPool && s.type === "character") add("noPool", "error");
  if (s.hasPool && Number.isFinite(s.expectedCE) && s.expectedCE > 0 && toNum(s.poolMax) !== s.expectedCE) {
    add("ceMismatch", "warn", { have: toNum(s.poolMax), want: s.expectedCE });
  }
  const scores = ABILITY_ORDER.map((k) => toNum(s.abilities?.[k], 10));
  if (s.type === "character" && scores.every((v) => v === 10)) add("defaultAbilities", "warn");
  if (s.type === "character" && toNum(s.hpMax) <= 0 && s.classes?.length) add("noHP", "error");
  const seen = new Map();
  for (const i of s.items ?? []) {
    if (i.duplicateOk || !["feat", "spell", "class", "subclass", "race", "background"].includes(i.type)) continue;
    const key = `${i.type}:${i.name}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const [key, n] of seen) if (n > 1) add("duplicate", "warn", { name: key.split(":").slice(1).join(":"), n });
  for (const i of s.items ?? []) {
    if (i.technique && toNum(i.level) > toNum(s.level)) add("techniqueAhead", "warn", { name: i.name, level: toNum(i.level) });
    if (i.technique && s.technique && i.technique !== s.technique && !i.foreignOk) add("otherTechnique", "warn", { name: i.name, technique: i.technique });
  }
  for (const c of s.classes ?? []) if (toNum(c.pending) > 0) add("pendingChoices", "warn", { name: c.name, n: toNum(c.pending) });
  return out;
}

/* ------------------------------------------------------------------ NPC builds */
/** Extra pieces for a generated sorcerer NPC by grade and CR (same bands as the curse generator). */
export function sorcererExtras(grade, cr) {
  const c = Math.max(0, toNum(cr));
  const g = String(grade);
  const attacks = c >= 17 ? 4 : c >= 11 ? 3 : c >= 4 ? 2 : 1;
  const breakthroughs = { 4: 0, 3: 0, 2: 1, 1: 2, special: 4 }[g] ?? 0;
  const rct = g === "1" || g === "special";
  // The NPC uses technique features up to a character level matching its CR (CR 1 ≈ level 1, capped at 20).
  const techniqueLevel = Math.min(20, Math.max(1, Math.round(c)));
  return { attacks, breakthroughs, rct, techniqueLevel };
}

/* ------------------------------------------------------------------ multiattack */
/** Summary of N attack rolls against one AC: hits (crit counts, natural 1 misses) and the damage they add up to. */
export function multiattackResult(rolls = [], ac) {
  const target = toNum(ac, NaN);
  const rows = rolls.map((r) => {
    const crit = r.natural === 20, fumble = r.natural === 1;
    const hit = crit || (!fumble && Number.isFinite(target) && toNum(r.total) >= target);
    return { total: toNum(r.total), natural: r.natural, hit, crit, damage: hit ? toNum(r.damage) : 0 };
  });
  return { rows, hits: rows.filter((r) => r.hit).length, damage: rows.reduce((a, r) => a + r.damage, 0), known: Number.isFinite(target) };
}

/* ------------------------------------------------------------------ reference search */
/** Search rules pages: every word must appear in the title or text; title matches first. */
export function searchReference(pages = [], query = "") {
  const words = String(query).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/\s+/).filter(Boolean);
  const norm = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const scored = [];
  for (const p of pages) {
    const title = norm(p.name), text = norm(p.text);
    if (!words.every((w) => title.includes(w) || text.includes(w))) continue;
    const score = words.reduce((a, w) => a + (title.includes(w) ? 10 : 0) + (text.split(w).length - 1), 0);
    scored.push({ page: p, score });
  }
  return scored.sort((a, b) => b.score - a.score || String(a.page.name).localeCompare(String(b.page.name))).map((s) => s.page);
}
/** Plain-text excerpt around the first match (for result lists). */
export function referenceExcerpt(text, query, size = 160) {
  const plain = String(text ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const w = String(query).toLowerCase().split(/\s+/).find(Boolean) ?? "";
  const at = w ? plain.toLowerCase().indexOf(w) : -1;
  const start = Math.max(0, at - Math.floor(size / 3));
  const cut = plain.slice(start, start + size);
  return `${start > 0 ? "…" : ""}${cut}${start + size < plain.length ? "…" : ""}`;
}

/* ------------------------------------------------------------------ undo */
/** An undo record is valid only while the current value still equals what the change left. */
export function canUndo(record, currentValue) {
  return !!record && Number.isFinite(toNum(record.after, NaN)) && toNum(currentValue, NaN) === toNum(record.after);
}

/* ------------------------------------------------------------------ Cursed Strike on weapons */
/** The weapon activity added to every melee weapon and unarmed strike of an actor with Cursed Strike. */
export const CURSED_STRIKE_ACTIVITY = "jjkCursedStrike1";
/**
 * Best Cursed Strike the actor knows, by feature name: base d6, Skilled d8, Advanced d12, Mastered 2d8 per CE
 * (CE spent up to the proficiency bonus). Null without any of them.
 */
export function cursedStrikeTier(names = []) {
  const has = new Set(names);
  if (has.has("Mastered Cursed Energy Manipulation")) return { source: "Mastered Cursed Energy Manipulation", number: 2, denomination: 8 };
  if (has.has("Advanced Cursed Energy Manipulation")) return { source: "Advanced Cursed Energy Manipulation", number: 1, denomination: 12 };
  if (has.has("Skilled Cursed Energy Manipulation")) return { source: "Skilled Cursed Energy Manipulation", number: 1, denomination: 8 };
  if (has.has("Cursed Strike")) return { source: "Cursed Strike", number: 1, denomination: 6 };
  return null;
}
/** Melee weapons and unarmed strikes: a weapon item with a melee attack activity. */
export function isMeleeWeaponData(item) {
  if (item?.type !== "weapon") return false;
  const acts = item.system?.activities;
  const list = [...(acts?.values?.() ?? Object.values(acts ?? {}))];
  if (list.some((a) => a?.type === "attack" && a.attack?.type?.value === "melee")) return true;
  return !list.some((a) => a?.type === "attack") && /M$|^natural$/.test(String(item.system?.type?.value ?? ""));
}
/** The activity data for a tier (dnd5e damage activity; CE is charged by the module from the item's ceCosts). */
export function cursedStrikeActivity(tier, label) {
  return {
    _id: CURSED_STRIKE_ACTIVITY, type: "damage", name: label, sort: 900000,
    activation: { type: "special", value: null, condition: "On a hit with this weapon", override: true },
    consumption: { targets: [], scaling: { allowed: true, max: "@prof" }, spellSlot: false },
    range: { units: "self", override: true }, target: { affects: { type: "creature", count: "1" }, override: true },
    duration: { units: "inst", override: true },
    damage: { critical: { allow: true }, parts: [{ number: tier.number, denomination: tier.denomination, bonus: "", types: ["necrotic"],
      custom: { enabled: false, formula: "" }, scaling: { mode: "whole", number: tier.number } }] },
    effects: [], description: { chatFlavor: "" },
    // 3.24.2: Midi-QOL pairs an attack with the only other compatible activity of its item, so every weapon attack rolled
    // Cursed Strike on its own. It is an optional CE spend: never an automatic "other activity".
    midiProperties: { otherActivityCompatible: false }, otherActivityId: "none"
  };
}

/* ------------------------------------------------------------------ 2.29.1: attack ability by class feature */
/**
 * Extra abilities an attack may use because of a class feature or feat (V.6), the best one being used by dnd5e:
 * - Martial Arts (Heavenly Restriction): Dex for unarmed strikes and martial weapons.
 * - Martial Arts (Shikigami User) / Quick Strikes (Scout): Dex for unarmed strikes, shortswords and simple melee
 *   weapons without the two-handed or heavy property.
 * - Cursed Imbuement: CE ability for unarmed strikes and proficient weapons. Curse Enhanced Body: for unarmed strikes.
 * Warrior and Juggernaut unarmed strikes stay Strength only. Pure: pass plain facts.
 */
export function scoutWeapon({ type = "", baseItem = "", properties = [] } = {}) {
  const props = new Set(properties);
  return baseItem === "shortsword" || (type === "simpleM" && !props.has("two") && !props.has("hvy"));
}
export function attackAbilityExtras({ unarmed = false, weapon = null, proficient = false, features = [], classes = [], ceAbility = null }) {
  const f = new Set(features), c = new Set(classes), out = new Set();
  const martial = weapon && /^martial/.test(weapon.type ?? "");
  const scout = weapon && scoutWeapon(weapon);
  if (f.has("Martial Arts") && c.has("heavenly-restriction") && (unarmed || martial)) out.add("dex");
  if (f.has("Martial Arts") && c.has("shikigami-user") && (unarmed || scout)) out.add("dex");
  if (f.has("Quick Strikes") && (unarmed || scout)) out.add("dex");
  if (ceAbility && f.has("Cursed Imbuement") && (unarmed || (weapon && proficient))) out.add(ceAbility);
  if (ceAbility && f.has("Curse Enhanced Body") && unarmed) out.add(ceAbility);
  return [...out];
}

/* ------------------------------------------------------------------ 2.29.2: clear technique effects after a battle */
/** Module effects that are not battle effects: score bonuses, vows, soul damage, burnout, 0 HP state, missions… */
export const KEEP_EFFECT_KINDS = new Set(["defensiveWeapon", "ceScore", "vow", "vowPunishment", "soulDamage", "burnout", "autoDowned",
  "mission", "cePool", "curse", "hp", "multiattack", "hotbar"]);
/**
 * Is this actor effect a technique effect to clear after a battle? `effect` is plain data (flags, transfer);
 * `originFlags` the flags of the item named by its origin (null when unknown). An effect counts when its origin is a
 * JJK item (technique, technique feat or module feature) or it carries a module flag that is not in the keep list.
 */
export function clearableTechniqueEffect(effect, originFlags = null) {
  const own = effect?.flags?.jjk5e ?? null;
  if (own && Object.keys(own).some((k) => KEEP_EFFECT_KINDS.has(k) || KEEP_EFFECT_KINDS.has(own.kind))) return false;
  const jjkOrigin = !!originFlags?.jjk5e && Object.keys(originFlags.jjk5e).length > 0;
  return jjkOrigin || (!!own && Object.keys(own).length > 0);
}

/* ------------------------------------------------------------------ 2.29.12: V.6 weapon properties */
/** Module weapon types (V.6 equipment table), registered as dnd5e base weapons: key -> item id in jjk5e-equipment. */
export const JJK_BASE_WEAPONS = { tonfa: "yYIdNAPlc2dcgiJe", warfan: "TpKg4ls569h9NlGs", gauntlets: "hWEJShflMtfS98WD",
  knuckledusters: "AuxWpqHkU3eB1Ri4", katana: "PgVGn8OFHGDwAqQc", threesegmentstaff: "4aVfIq83lTFGmOw6",
  weightedchain: "WbToRkqrrG7j5Ifd", throwingknives: "uzDEAzRP9Jc8wUXy", rifle: "8sQ9UIMTfqwBmi99", handgun: "6hXUNOX2sEtZkQBn",
  revolver: "LtrP2V1Yxa569B0C" };
/** Defensive: +1 AC while wielding a defensive weapon, from one weapon at a time (pure). */
export function defensiveBonus(weapons = []) {
  return [...weapons].some((w) => w?.equipped && new Set(w.properties ?? []).has("def")) ? 1 : 0;
}
/** Fist: the weapon counts as an unarmed strike (and as a weapon) for features and techniques (pure). */
export function countsAsUnarmed({ classification = "", baseItem = "", name = "", properties = [] } = {}) {
  return classification === "unarmed" || baseItem === "unarmed" || /^unarmed strike/i.test(name) || new Set(properties).has("fist");
}
