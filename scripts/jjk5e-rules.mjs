/**
 * Pure, side-effect-free mechanics used by JJK 5e.
 * No Foundry globals: these functions can be tested in Node and reused by the VTT.
 */
/** Native properties for one activity. Keep table-specific vows, even on a component-free base spell. */
export function techniqueComponents(item, activity) {
  const flags = item.flags?.jjk5e ?? {};
  const id = activity.id ?? activity._id;
  const specific = flags.activityComponents?.[id];
  const properties = new Set(item.system.properties ?? []);
  if (flags.domainSign && id && id !== flags.domainActivity) properties.delete("somatic");
  for (const key of specific?.properties ?? []) properties.add(key);
  const duration = activity.duration?.override ? activity.duration : item.system.duration ?? activity.duration;
  if (duration?.concentration) properties.add("concentration");
  else if (activity.duration?.override) properties.delete("concentration");
  const materials = item.system.materials ?? {};
  const material = properties.has("material") ? materials.value || specific?.material || "" : "";
  const consumed = properties.has("material") && Boolean(materials.value ? materials.consumed : specific?.consumed ?? materials.consumed);
  return { properties, duration, material, consumed, exempt: !!specific?.none };
}

export const finiteNonNegative = (value) =>
  Number.isFinite(Number(value)) && Number(value) >= 0;

/** Calculates the complete CE cost, including configurable scaling and Six Eyes. */
export function activityCECost({ base = 0, step = 0, scaling = 0, factor = 1 } = {}) {
  if (![base, step, scaling, factor].every(finiteNonNegative)) return NaN;
  if (Number(factor) > 1) return NaN;
  return Math.round((Number(base) + Number(step) * Number(scaling)) * Number(factor) * 1000) / 1000;
}

/** A resource transaction must never silently clamp an unaffordable cost. */
export function ceTransaction(remaining, max, amount) {
  if (![remaining, max, amount].every((n) => Number.isFinite(Number(n)))) return null;
  const cap = Number(max), have = Number(remaining), cost = Number(amount);
  if (cap < 0 || have < 0 || have > cap || (cost > 0 && cost > have)) return null;
  const next = Math.max(0, Math.min(cap, have - cost));
  return { remaining: Math.round(next * 1000) / 1000, spent: Math.round((cap - next) * 1000) / 1000 };
}

/** The second Black Flash d20 needs its natural face, not a modified total. */
export function blackFlashCheck(face, rangeBonus = 0) {
  if (!Number.isInteger(face) || face < 1 || face > 20) return false;
  return face >= Math.max(2, 20 - Math.max(0, Number(rangeBonus) || 0));
}

/** Core V.6 domain clash: 100+ points immediately wins, 10..90 takes 9..1 rounds. */
export function clashRoundsFromRefinement(diff) {
  if (!Number.isFinite(Number(diff)) || diff <= 0) return null;
  if (diff >= 100) return 0;
  return diff < 10 ? 10 : 10 - Math.floor(diff / 10);
}

/** Resolve the common V.6 progression for a clash of two or more domains. */
export function multiDomainClash(domains = []) {
  const byId=new Map();
  for (const d of domains) {
    if (!d?.id || d.refinement==null || String(d.refinement).trim()==="") continue;
    const refinement=Number(d.refinement);
    if (!Number.isFinite(refinement) || refinement<0 || byId.has(d.id)) continue;
    byId.set(d.id,{...d,refinement});
  }
  const valid=[...byId.values()];
  if (valid.length < 2) return [];
  const highest = Math.max(...valid.map((d) => d.refinement));
  const leaders = valid.filter((d) => d.refinement === highest);
  return valid.map((d) => ({
    id: d.id,
    role: d.refinement === highest ? (leaders.length > 1 ? "equal" : "winner") : "loser",
    rounds: d.refinement === highest ? null : clashRoundsFromRefinement(highest - d.refinement),
    opponents: valid.filter((x) => x.id !== d.id).map((x) => x.id)
  }));
}

/** Domain sure-hit can only affect selected, inside, eligible targets of a lethal domain. */
export function domainSureHitEligible({ selected, inside, lethal = true, clash = false, warded = false }) {
  return !!selected && !!inside && !!lethal && !clash && !warded;
}

/** A mutual-vow penalty that prohibits use must be checked by the activity gate. */
export function vowBlocksUsage(effects, { costsCE = false, innateTechnique = false } = {}) {
  return Array.from(effects ?? []).some((effect) => !effect.disabled && !effect.isSuppressed &&
    effect.duration?.expired !== true && (effect.duration?.remaining == null || effect.duration.remaining > 0) &&
    ((costsCE && effect.flags?.jjk5e?.noCE) ||
     (innateTechnique && effect.flags?.jjk5e?.noTechnique)));
}

/* ---------------------------------------------------------------------------------------------- */
/*  Original Innate Technique builder (V.6 "Original Innate Techniques" guidelines)                */
/* ---------------------------------------------------------------------------------------------- */

/** Default slots: 1st Lapse, 3rd Lapse/Extension, 6th Extension, 11th Maximum, 18th Domain Expansion. */
export const TECHNIQUE_SLOTS = [
  { level: 1, kind: "Lapse" }, { level: 3, kind: "Lapse or Extension" }, { level: 6, kind: "Extension" },
  { level: 11, kind: "Maximum" }, { level: 18, kind: "Domain Expansion" }
];

const CE_MOD = "max(@abilities.wis.mod, @abilities.cha.mod)";
const ABILITIES = new Set(["str", "dex", "con", "int", "wis", "cha"]);
const ACTIVATIONS = new Set(["action", "bonus", "reaction", "special", "minute", "hour"]);

/** Stable 16-char id from a seed string (Foundry-style alphanumerics). */
export function seededId(seed) {
  const A = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  // FNV-1a over the whole seed, then a xorshift stream for the 16 characters.
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  let x = h || 1;
  let out = "";
  while (out.length < 16) {
    x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    out += A[x % A.length];
  }
  return out;
}

/** "2d8" → {number: 2, denomination: 8}; anything else → null. */
export function parseDice(text) {
  const m = /^\s*(\d*)\s*d\s*(\d+)\s*$/i.exec(String(text ?? ""));
  return m ? { number: Number(m[1] || 1), denomination: Number(m[2]) } : null;
}

const scaleMaxOf = (v) => (v === "ce" ? CE_MOD : v === "prof" ? "@prof" : v === "ce2" ? `2 * ${CE_MOD}` : /^\d+$/.test(String(v)) ? String(v) : "");

/**
 * Build innate technique items from a builder spec.
 * spec: { name, earlyDomain?: boolean, features: [{ level, name, description, activation, type, ce, scaleMax,
 *         dice, damageType, perCE, save, range, area, onSave }] }
 * Returns plain Item data (type "spell", like the compendium techniques) with JJK flags (technique, level, ceCosts…).
 */
export function buildTechniqueItems(spec) {
  const tech = String(spec?.name ?? "").trim();
  if (!tech) throw new Error("Technique name required");
  const items = [];
  for (const f of spec.features ?? []) {
    const name = String(f.name ?? "").trim();
    if (!name) continue;
    const level = Number(f.level) || 1;
    const domain = f.type === "domain";
    const id = seededId(`${tech}|${level}|${name}`);
    const aid = seededId(`${tech}|${level}|${name}|act`);
    const ceRaw = String(f.ce ?? "").trim();
    const ce = Math.max(0, ceRaw !== "" && Number.isFinite(Number(ceRaw)) ? Number(ceRaw) : (domain ? 20 : 0));
    const scaleMax = scaleMaxOf(f.scaleMax);
    const activation = domain ? { type: "special", value: null, condition: "Full turn: Action + Bonus Action + Movement", override: true }
      : { type: ACTIVATIONS.has(f.activation) ? f.activation : "action", value: 1, condition: "", override: true };
    const range = domain ? { units: "self", override: true }
      : Number(f.range) > 0 ? { value: String(Number(f.range)), units: "ft", override: true } : { units: "self", override: true };
    const target = domain
      ? { template: { type: "radius", size: "175", units: "ft", count: "1", contiguous: false }, affects: { type: "creature", choice: true }, override: true }
      : Number(f.area) > 0 ? { template: { type: "radius", size: String(Number(f.area)), units: "ft", count: "1", contiguous: false }, affects: { type: "creature" }, override: true }
        : { affects: { type: "creature", count: "1", choice: true }, override: true };
    const dice = parseDice(f.dice);
    const types = [String(f.damageType || "force")];
    const part = dice ? { number: dice.number, denomination: dice.denomination, bonus: "", types,
      custom: { enabled: false, formula: "" }, scaling: f.perCE ? { mode: "whole", number: dice.number } : {} } : null;
    const act = { _id: aid, sort: 0, name: domain ? `Expand Domain (${ce} CE)` : `${name}${ce ? ` (${ce}${scaleMax ? "+" : ""} CE)` : ""}`,
      activation, range, target, duration: domain ? { value: "1", units: "minute", concentration: false, override: true } : { units: "inst", override: true },
      consumption: { targets: [], scaling: { allowed: !!scaleMax, max: scaleMax }, spellSlot: false } };
    let type = domain ? "utility" : f.type;
    if (type === "attack") Object.assign(act, { attack: { ability: "spellcasting", bonus: "", critical: { threshold: null }, flat: false,
      type: { value: Number(f.range) > 5 ? "ranged" : "melee", classification: "spell" } }, damage: { includeBase: false, parts: part ? [part] : [] } });
    else if (type === "save") Object.assign(act, { save: { ability: [ABILITIES.has(f.save) ? f.save : "con"], dc: { calculation: "spellcasting", formula: "" } },
      damage: { onSave: f.onSave === "none" ? "none" : "half", parts: part ? [part] : [] } });
    else if (type === "damage") Object.assign(act, { damage: { critical: { allow: false }, parts: part ? [part] : [] } });
    else if (type === "heal") Object.assign(act, { healing: part ? { ...part, types: ["healing"] } : { number: null, denomination: null, bonus: "", types: ["healing"], custom: { enabled: false, formula: "" }, scaling: {} } });
    else if (type !== "passive") type = "utility";
    const activities = type === "passive" ? {} : { [aid]: { ...act, type } };
    const flags = { technique: tech, level, custom: true, spellFrom: "feat" };
    // Sound and ink effect of an existing technique, chosen in the builder (else picked from the theme).
    if (typeof spec.fxAs === "string" && spec.fxAs.trim()) flags.fxAs = spec.fxAs.trim().slice(0, 80);
    if (type !== "passive" && ce) { flags.ceCosts = { [aid]: ce }; if (scaleMax) flags.ceSteps = { [aid]: 1 }; }
    if (domain) Object.assign(flags, { domain: true, domainActivity: aid });
    const kind = String(f.kind ?? TECHNIQUE_SLOTS.find((s) => s.level === level)?.kind ?? "");
    const header = `<p><em>${escHTML(tech)} — Innate Technique (${level}${["st", "nd", "rd"][((level + 90) % 100 - 10) % 10 - 1] ?? "th"} level${kind ? `, ${kind}` : ""})</em></p>`;
    const body = escHTML(String(f.description ?? "").trim());
    items.push({
      _id: id, name, type: "spell", img: domain ? "icons/magic/symbols/runes-star-pentagon-orange-purple.webp" : "icons/magic/symbols/question-stone-yellow.webp",
      system: {
        description: { value: header + (body ? body.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("") : "") },
        source: { book: "Custom", custom: "Original Innate Technique", rules: "2014" },
        level: domain ? 9 : Math.min(9, Math.ceil(level / 2)), school: "jjk", method: "technique", prepared: 1,
        activities, uses: { max: "", recovery: [], spent: 0 }, properties: []
      },
      effects: [], flags: { jjk5e: flags }
    });
  }
  return items;
}

/** Escape user text before it is inserted into item HTML. */
function escHTML(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/** JJK 5e V.6, Reduced Output Table. Penalties persist until replaced at a higher level. */
export function reducedOutputLimits(value) {
  const level = Math.max(0, Math.min(9, Math.trunc(Number(value) || 0)));
  return {
    level, max: level >= 9 ? 3 : level >= 6 ? 6 : level >= 3 ? 8 : null,
    tiers: [2, 4, 6, 9].filter(threshold => level >= threshold).length,
    distance: level >= 8 ? 0.5 : level >= 5 ? 0.75 : 1,
    duration: level >= 7 ? 0.5 : 1
  };
}

export function reducedDamageDice(formula, tiers) {
  const sizes = [12, 10, 8, 6, 4];
  return typeof formula === "string" && tiers > 0 ? formula.replace(
    /\[[^\]]*\]|(?<![\w@.])(\d*)d(12|10|8|6|4)(?!\d)/gi,
    (term, count, faces) => faces ? `${count}d${sizes[Math.min(4, sizes.indexOf(Number(faces)) + tiers)]}` : term
  ) : formula;
}

/** Each group of dice of a formula through `change(count, faces, modifiers)`. The count is a number, or the whole
 *  parenthesis in "(@prof + 10)d10"; `first` stops after the first group. Text in brackets is left alone. Pure. */
export function changeDice(formula, change, first = false) {
  const text = String(formula ?? "");
  let result = "", start = 0;
  for (const match of text.matchAll(/\[[^\]]*\]|(?<![\w@.])(\d*)d(\d+)((?:[a-z][a-z0-9<>=]*)?)/gi)) {
    if (!match[2]) continue;
    let open = match.index, count = Number(match[1] || 1);
    if (!match[1] && text[open - 1] === ")") {
      let depth = 0, at = open - 1;
      do { depth += text[at] === ")" ? 1 : text[at] === "(" ? -1 : 0; at--; } while (depth && at >= start);
      if (depth) continue;
      // The name of a function goes with its parenthesis: "max(1, @mod)d6".
      while (at >= start && /[\w.]/.test(text[at])) at--;
      count = text.slice(at + 1, open); open = at + 1;
    }
    result += text.slice(start, open) + change(count, Number(match[2]), match[3] ?? "");
    start = match.index + match[0].length;
    if (first) break;
  }
  return result + text.slice(start);
}

/** Dice in a damage formula at their maximum (pure): "2d6 + 1d8[fire] + 3" → "12 + 8[fire] + 3"; "(@prof)d6" → "(@prof) * 6". */
export function maximizeFormula(formula) {
  return changeDice(formula, (count, faces, mods) => {
    const keep = /k[h]?(\d+)/i.exec(mods);
    if (typeof count !== "number") return `${keep ? `min(${count}, ${keep[1]})` : count} * ${faces}`;
    return String((keep ? Math.min(count, Number(keep[1])) : count) * faces);
  });
}

/** Amplify literal dice and Foundry's parenthesized scaling counts within one damage roll. */
export function maximumDamageDice(formula) {
  if (typeof formula !== "string") return formula;
  const dice = /\[[^\]]*\]|(?<![\w@.])(\d*)d(\d+)(?!\d)/gi;
  let result = "", start = 0, prior = 0;
  for (const match of formula.matchAll(dice)) {
    const [term, count, faces] = match;
    if (!faces) continue;
    let offset = match.index, number = Number(count || 1);
    if (!count && formula[offset - 1] === ")") {
      let depth = 1, open = offset - 2;
      while (open >= 0 && depth) {
        if (formula[open] === ")") depth++;
        if (formula[open] === "(") depth--;
        if (depth) open--;
      }
      if (depth || open < start) continue;
      const expression = formula.slice(open + 1, offset - 1);
      offset = open;
      number = `(${expression})`;
    }
    // Use the total dice count for rounding, including mixed die sizes in the same roll.
    const next = typeof prior === "number" && typeof number === "number" ? prior + number : `${prior} + ${number}`;
    const increased = typeof next === "number" ? number + Math.ceil(next / 2) - Math.ceil(prior / 2) :
      `(${number} + ceil((${next}) / 2) - ceil((${prior}) / 2))`;
    result += formula.slice(start, offset) + `${increased}d${faces}`;
    start = match.index + term.length;
    prior = next;
  }
  return result + formula.slice(start);
}

export function reducedDistance(value, factor) {
  return Math.max(5, Math.floor(value * factor));
}

/** Return the revised duration, including a unit change when one round is the minimum. */
export function reducedDuration(value, units, factor) {
  const seconds = { round: 6, minute: 60, hour: 3600, day: 86400 }[units];
  if (!seconds || !Number.isFinite(value) || value <= 0 || factor === 1) return null;
  // 3.3: asaltos enteros, redondeando hacia abajo (V.6: −50 %, mínimo 1 asalto).
  if (units === "round") return { value: Math.max(1, Math.floor(value * factor)), units };
  const rounds = Math.floor(value * factor * seconds / 6);
  return { value: Math.max(1, rounds), units: "round" };
}

/**
 * "3 actor(es)" → "3 actores", "1 ronda(s)" → "1 ronda". It follows the last number written before the word and leaves the
 * text alone when there is none, or when one thing is followed by a plural verb the text cannot conjugate (pure, tested).
 */
export function countWords(text) {
  if (typeof text !== "string" || !/\((?:s|es)\)/.test(text)) return text;
  return text.replace(/([\p{L}]+)\((s|es)\)(?=(\s+[\p{L}]+)?)/gu, (all, word, end, next, at) => {
    const number = [...text.slice(0, at).replace(/\{\w+\}/g, "").matchAll(/\d+(?:[.,]\d+)?/g)].at(-1)?.[0];
    if (number === undefined) return all;
    if (Number(number) === 1) return /(?:an|en|on|have|need|are|were|os|as)$/i.test(next ?? "") ? all : word;
    // Spanish drops the accent of a last syllable that is no longer last: región, regiones.
    return end === "es" ? `${word.replace(/ón$/, "on").replace(/án$/, "an")}es` : `${word}s`;
  });
}
