/**
 * JJK5e — technique rules the table used to resolve by editing a sheet (3.28): imbued tools, ignited techniques, merged
 * swarms and devoured abilities. Pure functions: plain data in, plain data out. scripts/jjk5e.js connects them.
 */

const TOOL_DICE = [[1, 4], [1, 6], [1, 8], [1, 10], [2, 6], [2, 8]];
/** Guided Control: the tool's damage die goes up one tier, two from level 6 and three from level 11. */
export function imbuedToolDie(number, denomination, level) {
  const steps = 1 + Number(level >= 6) + Number(level >= 11);
  // The manual's list has no d12: it counts as a d10 that is one tier up.
  const at = number === 1 && denomination === 12 ? 3 : TOOL_DICE.findIndex(([n, d]) => n === number && d === denomination);
  return at < 0 ? null : TOOL_DICE[Math.min(TOOL_DICE.length - 1, at + steps)];
}
/** Changes of the enchantment: +2 to attack, the new die and, with Combat Tool Improvement, +1 per CE; +1 AC on armor. */
export function imbuedToolChanges(item, { level = 1, ce = 1, combat = false } = {}) {
  if (item?.type === "equipment") return [{ key: "system.armor.value", mode: 2, value: "1" }];
  if (item?.type !== "weapon") return [];
  const extra = combat ? Math.max(0, Math.floor(ce)) : 0, base = item.system?.damage?.base ?? {};
  const out = [{ key: "activities[attack].attack.bonus", mode: 2, value: `+${2 + extra}` }];
  if (extra) out.push({ key: "system.damage.base.bonus", mode: 2, value: `+${extra}` });
  const die = base.custom?.enabled ? null : imbuedToolDie(Number(base.number) || 1, Number(base.denomination), level);
  if (die) out.push({ key: "system.damage.base.number", mode: 5, value: String(die[0]) }, { key: "system.damage.base.denomination", mode: 5, value: String(die[1]) });
  return out;
}

/** Technique Ignition: each damage die of a technique goes up one tier (d4, d6, d8, d10, d12). */
export function ignitedDice(part) {
  const tiers = [4, 6, 8, 10, 12];
  return String(part ?? "").replace(/d(\d+)(?!\d)/gi, (whole, faces) => {
    const at = tiers.indexOf(Number(faces));
    return at < 0 ? whole : `d${tiers[Math.min(tiers.length - 1, at + 1)]}`;
  });
}
/** Whether an ignition ran its whole minute. Ended before that (a successful save), it has no aftermath. */
export function ignitionRanOut(started, now) {
  if (!started) return false;
  if (Number(now.time) - Number(started.time) >= 60) return true;
  return !!started.combat && started.combat === now.combat && Number(now.round) - Number(started.round) >= 10;
}

/** Love Rendezvous: dice of the collision by the size of who receives it; 2d12 for a Gargantuan creature. */
export function collisionDice(part, size) {
  const die = { tiny: 4, sm: 6, med: 8, lg: 10, huge: 12, grg: 12 }[size];
  return die ? String(part ?? "").replace(/(\d+)d\d+/, (_, n) => `${size === "grg" ? 2 * Number(n) : n}d${die}`) : part;
}

/** Strong Destiny: rounds a Fate lasts. One minute, or one hour from level 11, plus as much again per extra CE. */
export function fateRounds(level, extra = 0) {
  return level >= 6 ? (level >= 11 ? 600 : 10) * (1 + Math.max(0, Math.floor(Number(extra) || 0))) : 10;
}

const SWARM_SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
const SWARM_WIDTH = { tiny: 0.5, sm: 1, med: 1, lg: 2, huge: 3, grg: 4 };
/** Swarms joined to the first one: each within 5 ft of another already in the group. */
export function connectedSwarms(tokens, distance) {
  const group = tokens.slice(0, 1), rest = tokens.slice(1);
  for (let found = true; found;) {
    const at = rest.findIndex((tk) => group.some((g) => distance(g, tk) <= 5));
    found = at >= 0;
    if (found) group.push(...rest.splice(at, 1));
  }
  return group;
}
/** Almighty Swarm: hit points added together, one size larger per additional swarm, all their damage dice. */
export function mergedSwarm(swarms) {
  if (!(swarms?.length >= 2)) return null;
  const sum = (key) => swarms.reduce((n, s) => n + (Number(s[key]) || 0), 0);
  const size = SWARM_SIZES[Math.min(SWARM_SIZES.length - 1, Math.max(0, SWARM_SIZES.indexOf(swarms[0].size)) + swarms.length - 1)];
  return { hp: sum("hp"), max: sum("max"), size, width: SWARM_WIDTH[size], count: swarms.length };
}

const TITLE = (key) => String(key).replace(/(^|[\s_-])\w/g, (c) => c.toUpperCase());
const LIST = (value) => (value?.value ? [...value.value] : []);
/**
 * Hunger of the Accursed: what can be taken from a stat block. Never legendary actions, cursed energy or domains.
 * Each option carries either `item` (id of the feature or attack) or `changes` for an effect.
 * Cannibalism adds the innate techniques of a humanoid, never its domains: `technique(item)` says which ones its eater can take.
 */
export function devourableAbilities(actor, label = TITLE, technique = null) {
  const s = actor?.system ?? {}, out = [];
  const add = (group, name, detail, rest) => out.push({ key: `${group}:${name}`, group, name, detail, ...rest });
  for (const item of actor?.items ?? []) {
    const f = item.flags?.jjk5e ?? {}, acts = Object.values(item.system?.activities?.contents ?? item.system?.activities ?? {});
    if (technique && f.technique && !f.domain && !f.cePool && !f.devouredCopy) { if (technique(item)) out.push({ key: `item:${item.id ?? item._id}`, group: "technique", name: item.name, detail: f.technique, item: item.id ?? item._id }); continue; }
    if (!["feat", "weapon"].includes(item.type) || f.cePool || f.domain || f.technique || f.rawCE) continue;
    if (acts.some((a) => ["legendary", "mythic", "lair"].includes(a?.activation?.type)) || /legendary|spellcasting|domain/i.test(item.name)) continue;
    out.push({ key: `item:${item.id ?? item._id}`, group: item.type === "weapon" ? "attack" : "feature", name: item.name, detail: "", item: item.id ?? item._id });
  }
  const upgrade = (key, value) => [{ key, mode: 4, value: String(value) }], append = (key, value) => [{ key, mode: 2, value: String(value) }];
  const move = s.attributes?.movement ?? {};
  for (const kind of ["walk", "fly", "swim", "climb", "burrow"]) if (Number(move[kind]) > 0)
    add("movement", label(kind, "movement"), `${move[kind]} ${move.units ?? "ft"}`, { changes: upgrade(`system.attributes.movement.${kind}`, move[kind]) });
  const senses = s.attributes?.senses ?? {};
  for (const kind of ["darkvision", "blindsight", "tremorsense", "truesight"]) {
    const range = Number(senses.ranges?.[kind] ?? senses[kind]);
    if (range > 0) add("sense", label(kind, "sense"), `${range} ${senses.units ?? "ft"}`, { changes: upgrade(`system.attributes.senses.ranges.${kind}`, range) });
  }
  for (const [trait, group] of [["dr", "resistance"], ["di", "immunity"], ["ci", "condition"]])
    for (const type of LIST(s.traits?.[trait])) add(group, label(type, trait === "ci" ? "condition" : "damage"), "", { changes: append(`system.traits.${trait}.value`, type) });
  const ac = Number(s.attributes?.ac?.value ?? s.attributes?.ac?.flat);
  if (ac > 0) add("statistic", label("ac", "statistic"), String(ac), { changes: upgrade("system.attributes.ac.min", ac) });
  for (const [ability, data] of Object.entries(s.abilities ?? {})) if (Number(data?.value) > 0)
    add("statistic", label(ability, "ability"), String(data.value), { changes: upgrade(`system.abilities.${ability}.value`, data.value) });
  return out;
}
/** A technique taken with Cannibalism: «you can only use the technique in its base form». No cursed energy is added, unless Digestion allows it. Pure. */
export function baseForm(data) {
  for (const a of Object.values(data?.system?.activities ?? {})) if (a?.consumption?.scaling?.allowed) a.consumption.scaling = { ...a.consumption.scaling, max: "1" };
  return data;
}
/** Days that a corpse can wait for Necrophage: the CE modifier, twice at 11th level and three times at 18th. Pure. */
export const corpseDays = (cemod, level) => Math.max(1, Math.floor(cemod)) * (level >= 18 ? 3 : level >= 11 ? 2 : 1);
/**
 * How many abilities can be held: below level 6, as many as the CE modifier; from 6th, from CE modifier + 2 creatures.
 * In both cases no more than the CE modifier from one corpse. Returns the reason of the refusal, or null.
 */
export function devourRefusal(held, source, { cemod = 0, level = 1, minor = 0 } = {}) {
  const limit = Math.max(1, Math.floor(cemod));
  // The Minor Innate Technique: up to the proficiency bonus from one corpse, from as many creatures as the CE modifier.
  if (minor) return held.filter((h) => h.source === source).length >= minor ? "corpse" : !held.some((h) => h.source === source) && new Set(held.map((h) => h.source)).size >= limit ? "creatures" : null;
  if (held.filter((h) => h.source === source).length >= limit) return "corpse";
  if (level < 6) return held.length >= limit ? "total" : null;
  const creatures = new Set(held.map((h) => h.source));
  return !creatures.has(source) && creatures.size >= limit + 2 ? "creatures" : null;
}
