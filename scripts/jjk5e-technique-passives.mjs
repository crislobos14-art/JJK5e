/**
 * Passive level features of innate techniques (JJK 5e V.6) that change numbers the module already handles.
 * Pure rules only: no Foundry globals, so tests import this file directly. jjk5e.js wires them to hooks.
 *
 *   Grape Choux (Cursed Cannon 3)        split Granite Blast only with the feature; two rolls add the CE modifier
 *   Eternal Flames (Blazing Courage 6)   Ignition at 3+ CE: +10 ft reach, ignore fire resistance, half Ignition on a near miss
 *   Three is a Crowd (Clone 6)           a clone dropped to 0 HP gives its creator 1 CE
 *   Iron Chords (Cursed Speech 6)        vocal cords: half your maximum HP (rounded up) instead of a third
 *   Splurge (Contractual Recreation 6)   up to proficiency bonus receipts with one action
 *   Black Box Reinforcement (Black Box 3) extra CE on a Dark Cube = reinforcements split between Persistence/Toughness/Size
 *   Round of Applause (Boogie Woogie 11) 60 ft, up to four creatures, advantage on your next attack after a useful swap
 */

const toInt = (v, d = 0) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : d);

/* ------------------------------------------------------------------ Grape Choux */
/** Activities that need a named feature on the same actor: flags.jjk5e.activityFeature.<activityId> = "Feature". */
export function missingActivityFeature(flags, activityId, featureNames) {
  const need = flags?.activityFeature?.[activityId];
  if (typeof need !== "string" || !need) return "";
  return [...(featureNames ?? [])].includes(need) ? "" : need;
}
/** Granite Blast split: `dice` dice spread evenly over `blasts` blasts; only the first two add the CE modifier. */
export function grapeChouxSplit(dice, blasts) {
  const d = Math.max(1, toInt(dice, 1)), n = Math.min(d, Math.max(2, toInt(blasts, 2)));
  return Array.from({ length: n }, (_, i) => ({ dice: Math.floor(d / n) + (i < d % n ? 1 : 0), addMod: i < 2 }));
}

/* ------------------------------------------------------------------ Eternal Flames */
export const ETERNAL_FLAMES_MIN_CE = 3;
/** Ignition's die size by level (the effect formula: d6, d8 at 6th, d10 at 11th, d12 at 18th). */
export function ignitionDie(level) {
  const l = toInt(level, 1);
  return 6 + 2 * ((l >= 6) + (l >= 11) + (l >= 18));
}
/** How far below the target's AC still counts as a near miss: 2, 3 at 11th, 4 at 18th. */
export function eternalFlamesMargin(level) {
  const l = toInt(level, 1);
  return l >= 18 ? 4 : l >= 11 ? 3 : 2;
}
export function eternalFlamesOn(ignitionCE, hasFeature) {
  return !!hasFeature && toInt(ignitionCE) >= ETERNAL_FLAMES_MIN_CE;
}
/**
 * A missed weapon attack by `margin` or less: every target missed (no critical, no natural 1) and the best one was
 * missed by at most the margin. Returns the dice for half Ignition damage, or null.
 */
export function eternalFlamesNearMiss({ total, natural, targetsAC = [], ignitionCE, level }) {
  const acs = targetsAC.map(Number).filter(Number.isFinite);
  if (!acs.length || natural === 20 || natural === 1 || !Number.isFinite(Number(total))) return null;
  if (acs.some((ac) => Number(total) >= ac)) return null;
  const margin = eternalFlamesMargin(level);
  if (Math.min(...acs) - Number(total) > margin) return null;
  const n = Math.max(1, Math.min(6, toInt(ignitionCE)));
  return { formula: `${n}d${ignitionDie(level)}`, half: true, margin };
}

/* ------------------------------------------------------------------ Three is a Crowd */
/** CE the creator regains when a clone drops to 0 HP: 1 with the feature, once per clone (pure). */
export function cloneDownRegain({ before, after, hasFeature, claimed }) {
  return hasFeature && !claimed && Number(before) > 0 && Number(after) <= 0 ? 1 : 0;
}

/* ------------------------------------------------------------------ Iron Chords */
export function vocalCordsMax(hpMax, ironChords) {
  return Math.ceil(Math.max(0, Number(hpMax) || 0) / (ironChords ? 2 : 3));
}

/* ------------------------------------------------------------------ Splurge */
/**
 * One action, several receipts: a Recreation used with the action already spent on Recreation this turn is allowed
 * while fewer than `prof` receipts were used with it. Without Splurge, one receipt per action.
 */
export function splurgeAllows({ actionBy, uses }, prof, hasSplurge) {
  if (!hasSplurge || actionBy !== "recreation") return false;
  return toInt(uses) < Math.max(1, toInt(prof, 2));
}

/* ------------------------------------------------------------------ Black Box Reinforcement */
export function reinforcementCap(ceMod, level, hasFeature) {
  if (!hasFeature) return 0;
  return Math.max(0, toInt(ceMod)) * (toInt(level, 1) >= 11 ? 2 : 1);
}
/**
 * Reinforcements are split between Persistence, Toughness and Size (one reinforcement per extra CE). Invalid or
 * missing splits go to Persistence; Size stops at a 20-ft cube (4 reinforcements), the rest goes to Persistence.
 */
export function cleanReinforcements(total, split = {}) {
  const n = Math.max(0, toInt(total));
  let toughness = Math.max(0, toInt(split.toughness)), size = Math.max(0, toInt(split.size));
  if (toughness + size > n) { toughness = Math.min(toughness, n); size = Math.min(size, n - toughness); }
  size = Math.min(size, 4) - (Math.min(size, 4) % 2);
  return { persistence: n - toughness - size, toughness, size };
}
/** V.6 Dark Cube: 10-ft cube, AC = CE save DC + 5, HP = proficiency × 2 × CE modifier, 1 minute, immune to psychic and poison. */
export function darkCubeStats({ prof, ceMod, ceDC, persistence = 0, toughness = 0, size = 0 }) {
  const p = Math.max(0, toInt(persistence)), t = Math.max(0, toInt(toughness)), s = Math.max(0, toInt(size));
  return {
    size: Math.min(20, 10 + 5 * Math.floor(s / 2)), minutes: 1 + Math.floor(p / 3), reduce: t,
    hp: Math.max(1, toInt(prof, 2) * 2 * Math.max(0, toInt(ceMod)) + 10 * p), ac: Math.max(1, toInt(ceDC, 10) + 5 + Math.floor(p / 2))
  };
}

/* ------------------------------------------------------------------ Round of Applause */
export const APPLAUSE_MAX_CREATURES = 4;
const withinReach = (a, b, reach) => Math.hypot(a.x - b.x, a.y - b.y) <= reach;
/**
 * Advantage on the caster's next attack after a swap (positions in feet). `moved`: [{ id, side, from, to }], side
 * "ally" (the caster's side, the caster included) or "enemy". `others`: creatures that did not move [{ id, side, at }].
 * True when an ally that moved was in melee range of an enemy right before the swap, or a moved creature ends in
 * melee range of a creature of the other side.
 */
export function applauseAdvantage(moved = [], others = [], reach = 7.5) {
  const before = [...others.map((o) => ({ ...o, pos: o.at })), ...moved.map((m) => ({ ...m, pos: m.from }))];
  const after = [...others.map((o) => ({ ...o, pos: o.at })), ...moved.map((m) => ({ ...m, pos: m.to }))];
  for (const m of moved) {
    if (m.side === "ally" && before.some((o) => o.id !== m.id && o.side === "enemy" && withinReach(m.from, o.pos, reach))) return true;
    if (after.some((o) => o.id !== m.id && o.side && o.side !== m.side && withinReach(m.to, o.pos, reach))) return true;
  }
  return false;
}
/** Round of Applause pairs up to four creatures in the order they were targeted: 1↔2, 3↔4. */
export function applausePairs(ids = []) {
  const list = [...new Set(ids)].slice(0, APPLAUSE_MAX_CREATURES);
  if (list.length < 2 || list.length % 2) return null;
  const pairs = [];
  for (let i = 0; i < list.length; i += 2) pairs.push([list[i], list[i + 1]]);
  return pairs;
}

/**
 * Technique feats shown in the Spells tab (2.29.1). A feat flagged `asSpell` (or listed here) becomes a spell of the
 * Innate Technique method on the actor: same id, name, activities, uses, effects and flags, marked `techniqueFeat` so
 * the sheet labels it as the technique's feat. Pure: returns new item data.
 */
export const FEATS_AS_SPELLS = new Set(["Irradiated Light"]);
export function featShownAsSpell(item) {
  return item?.type === "feat" && (item.flags?.jjk5e?.asSpell === true || FEATS_AS_SPELLS.has(item.name));
}
export function featAsSpell(feat, level = null) {
  const src = JSON.parse(JSON.stringify(feat ?? {}));
  const sys = src.system ?? {};
  const acts = Object.values(sys.activities ?? {});
  const first = acts[0] ?? {};
  const jjk = { ...(src.flags?.jjk5e ?? {}) };
  const lvl = Math.max(1, Math.min(9, Math.floor(Number(level ?? jjk.spellLevel) || 1)));
  jjk.techniqueFeat = true;
  jjk.spellFrom = "feat";
  jjk.technique ??= jjk.forTechniques?.[0];
  delete jjk.asSpell;
  const out = {
    name: src.name, type: "spell", img: src.img, effects: src.effects ?? [], sort: src.sort, folder: src.folder,
    flags: { ...(src.flags ?? {}), jjk5e: jjk },
    system: {
      description: sys.description ?? { value: "" }, source: sys.source ?? {}, identifier: sys.identifier,
      activities: sys.activities ?? {}, uses: sys.uses ?? { max: "", recovery: [], spent: 0 },
      level: lvl, school: "jjk", method: "technique", prepared: 1, properties: [],
      activation: first.activation ? { ...first.activation, override: false } : { type: "action", value: 1 },
      range: first.range ? { ...first.range, override: false } : { units: "self" },
      target: first.target ? { ...first.target, override: false } : {},
      duration: first.duration ? { ...first.duration, override: false } : { units: "inst" }
    }
  };
  if (src._id) out._id = src._id;
  if (src._stats) out._stats = src._stats;
  if (out.system.identifier === undefined) delete out.system.identifier;
  return out;
}

/* ------------------------------------------------------------------ 2.29.5: Pachinko Fever (Idle Death Gamble) */
/** Expectation each domain attack adds (Green Balls 10 %, Red Rod 25 %, Golden Train Door 50 %). */
export const PACHINKO_GAIN = { TXwXx9fXzICCIwJX: 10, "2YBYxZ5VY36SuFOh": 25, "9tZPXV2hWCQnKAV3": 50 };
export const PACHINKO_BET = "XqirC5HlyduiZnUJ";
export const PACHINKO_MULTIPLIER = new Set(["lCJvMV7ilsXNpeYs", "1Vzkeb3xIOtzq6y4"]);
export const PACHINKO_JACKPOT_DICE = new Set(["SJauT0beJfqGoXwS", "JfyV0rpkejrL2IBd", "lXMK1RskNkp5PhpW", "3kdkGNbt0P3vooG1"]);
export const PACHINKO_JACKPOT_EFFECT = "MSLu7K7JzfmbZ2tk";
export const PACHINKO_MAX = 190;
/** +1 per 10 % of expectation, at most +19 (190 %). */
export function pachinkoBonus(expectation) {
  return Math.max(0, Math.min(19, Math.floor((Number(expectation) || 0) / 10)));
}
export function pachinkoAdd(expectation, activityId) {
  return Math.min(PACHINKO_MAX, Math.max(0, Number(expectation) || 0) + (PACHINKO_GAIN[activityId] ?? 0));
}
/** Idle Death Gamble event from the bet roll (d20 + expectation): 1-9 · 10-14 · 15-18 · 19+ and its jackpot die. */
export const PACHINKO_EVENTS = [
  { key: "transport", max: 9, die: 12 }, { key: "seat", max: 14, die: 10 },
  { key: "squeeze", max: 18, die: 8 }, { key: "lastTrain", max: Infinity, die: 6 }
];
export function pachinkoEvent(total) {
  const n = Math.floor(Number(total) || 0);
  return PACHINKO_EVENTS.find((e) => n <= e.max) ?? PACHINKO_EVENTS[0];
}
/** Multiplier from the end-of-event roll: 1-12 ×3 · 13-15 ×4 · 16-17 ×5 · 18-19 ×10 · 20+ Rainbow (automatic jackpot). */
export function pachinkoMultiplier(total) {
  const n = Math.floor(Number(total) || 0);
  if (n >= 20) return { rainbow: true, multiplier: 0 };
  return { rainbow: false, multiplier: n >= 18 ? 10 : n >= 16 ? 5 : n >= 13 ? 4 : 3 };
}
/** Chance of each total of 1dN keep-highest-of-k d20 (k = 1 plain, 2 On a Roll, 3 Luckiest Sorcerer), natural 1–20 (pure). */
function d20Weights(keep = 1) {
  const k = Math.max(1, Math.min(3, Math.floor(Number(keep) || 1)));
  return Array.from({ length: 20 }, (_, i) => ((i + 1) ** k - i ** k) / 20 ** k);
}
/**
 * 2.86: the odds the Pachinko panel shows. Each Idle Death Gamble event for a bet of d20 + bonus, with its range and
 * jackpot die; `keep` is the number of d20 kept-highest (On a Roll 2) (pure, tested).
 */
export function pachinkoEventOdds(bonus = 0, keep = 1) {
  const b = Math.max(0, Math.floor(Number(bonus) || 0)), w = d20Weights(keep);
  const ranges = { transport: "1–9", seat: "10–14", squeeze: "15–18", lastTrain: "19+" };
  return PACHINKO_EVENTS.map((e) => ({ key: e.key, die: e.die, range: ranges[e.key],
    chance: w.reduce((sum, p, i) => sum + (pachinkoEvent(i + 1 + b).key === e.key ? p : 0), 0) }));
}
/** Each multiplier for an end-of-event roll of d20 + bonus (Rainbow = automatic jackpot) (pure, tested). */
export function pachinkoMultiplierOdds(bonus = 0, keep = 1) {
  const b = Math.max(0, Math.floor(Number(bonus) || 0)), w = d20Weights(keep);
  const rows = [{ multiplier: 3, range: "1–12" }, { multiplier: 4, range: "13–15" }, { multiplier: 5, range: "16–17" },
    { multiplier: 10, range: "18–19" }, { multiplier: 0, rainbow: true, range: "20+" }];
  return rows.map((r) => ({ ...r, chance: w.reduce((sum, p, i) => {
    const m = pachinkoMultiplier(i + 1 + b);
    return sum + ((r.rainbow ? m.rainbow : !m.rainbow && m.multiplier === r.multiplier) ? p : 0);
  }, 0) }));
}
/** Chance that 3dN shows triples at least once in the first roll plus `rerolls` re-rolls (pure, tested). */
export function jackpotChance(die, rerolls = 0) {
  const n = Math.floor(Number(die) || 0);
  if (n < 1) return 0;
  return 1 - (1 - 1 / (n * n)) ** (1 + Math.max(0, Math.floor(Number(rerolls) || 0)));
}
/** Chance of a jackpot in an event with die N once the multiplier is rolled: Rainbow wins outright (pure, tested). */
export function pachinkoJackpotOdds(die, bonus = 0, keep = 1) {
  return pachinkoMultiplierOdds(bonus, keep).reduce((sum, r) => sum + r.chance * (r.rainbow ? 1 : jackpotChance(die, r.multiplier)), 0);
}
/** Three equal jackpot dice win (pure). */
export function jackpotTriple(values = []) {
  const v = [...values].map(Number).filter(Number.isFinite);
  return v.length === 3 && v[0] === v[1] && v[1] === v[2];
}

/* ---- Faceless God: Mental Corruption (V.6 table) ---- */
/**
 * Total Mental Corruption from the "+X%" and "−X%" effects on a creature (pure, tested).
 * Above 25% the madness takes root: reductions cannot bring it under 25% (a long-rest save, GM-ruled, lifts that).
 */
export function corruptionTotal(deltas = []) {
  let up = 0, down = 0;
  for (const raw of deltas) { const d = Math.trunc(Number(raw)) || 0; if (d > 0) up += d; else down -= d; }
  up = Math.min(up, 100);
  const floor = up > 25 ? 25 : 0;
  return Math.max(floor, Math.min(100, up - down));
}

/** Keep the current percentage separate from whether corruption has ever taken root. */
export function corruptionLedger(ledger = {}, delta = 0, { cap = 100, mania = false, recoveryDC } = {}) {
  const total = ledger.total ?? corruptionTotal([ledger.up, -ledger.down]);
  const rooted = ledger.rooted ?? (Number(ledger.up) > 25);
  const next = Math.max(rooted ? 25 : 0, Math.min(Math.max(total, cap), total + delta));
  const state = { total: next, rooted: rooted || next > 25, mania: !!ledger.mania || (mania && next > total) };
  const dc = next > total && recoveryDC ? recoveryDC : ledger.recoveryDC;
  if (Number.isInteger(dc) && dc > 0) state.recoveryDC = dc;
  return state;
}

export function corruptionParanoia(total) {
  if (total >= 100) return { die: null };
  if (total >= 75) return { die: 4 };
  if (total >= 50) return { die: 6 };
  if (total >= 25) return { die: 10 };
  return null;
}
/** The table rows reached at a corruption total: changes, statuses and reminders (pure, tested). */
export function corruptionStage(total) {
  const t = Number(total) || 0;
  const ac = t >= 80 ? 4 : t >= 40 ? 2 : t >= 10 ? 1 : 0;
  const save = t >= 80 ? 4 : t >= 40 ? 2 : t >= 20 ? 1 : 0;
  const changes = [];
  if (ac) changes.push({ key: "system.attributes.ac.bonus", mode: 2, value: `-${ac}` });
  if (save) changes.push({ key: "system.bonuses.abilities.save", mode: 2, value: `-${save}` });
  if (t >= 30) changes.push({ key: "system.skills.prc.bonuses.passive", mode: 2, value: "-4" });
  if (t >= 60) changes.push({ key: "flags.midi-qol.disadvantage.skill.all", mode: 0, value: "1" });
  const statuses = t >= 70 ? ["charmed"] : [];
  const notes = [];
  const paranoia = corruptionParanoia(t);
  if (paranoia) notes.push(paranoia.die
    ? `Roll a d${paranoia.die} at the start of each turn (1–2: attack the nearest creature)`
    : "At the start of each turn, spend your action attacking the nearest creature");
  if (t >= 50) notes.push("Can't maintain concentration");
  if (t >= 60) notes.push("Disadvantage on skill checks");
  if (t >= 70) notes.push("Charmed by the Faceless God");
  if (t >= 90) notes.push("Make a Wisdom save at the start of your turn. On failure, move in a random direction.");
  if (t >= 100) notes.push("Can't talk, only scream");
  return { changes, statuses, notes };
}

/** True Mania: temporary exhaustion levels at a corruption total (pure, tested). */
export function corruptionExhaustion(total) {
  const t = Number(total) || 0;
  return t >= 100 ? 2 : t >= 50 ? 1 : 0;
}
/** Frostbite's −2 to attack rolls and ability checks (pure, tested). */
export function frostbiteChanges() {
  return [
    ...["mwak", "rwak", "msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.attack`, mode: 2, value: "-2" })),
    { key: "system.bonuses.abilities.check", mode: 2, value: "-2" }
  ];
}

/* ---- "If it fails the save by 5 or more" ---- */
/**
 * The effects a failed save earns by its margin (pure, tested). `tiers` = [{ by: 5, effects: [...] }, …]; every tier
 * the margin reaches applies, so tiers stack (Cursed Spirit Absorption: +1 at 5, +1 more at 10).
 */
export function marginOutcomes(tiers, total, dc) {
  const t = Number(total), d = Number(dc);
  if (!Array.isArray(tiers) || !Number.isFinite(t) || !Number.isFinite(d) || t >= d) return [];
  const margin = d - t;
  return tiers.filter((x) => Number(x?.by) > 0 && margin >= Number(x.by)).flatMap((x) => x.effects ?? []);
}

/* ---- Midi-QOL OverTime without Midi ---- */
/** Parses a flags.midi-qol.OverTime value into the fields the module resolves natively (pure, tested). */
export function parseOverTime(value) {
  const out = {};
  for (const part of String(value ?? "").split(/,\s*(?=[A-Za-z]+\s*=)/)) {
    const m = part.match(/^\s*([A-Za-z]+)\s*=\s*([\s\S]*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
  }
  const dc = Number(out.saveDC);
  return {
    turn: out.turn === "end" ? "end" : "start",
    label: out.label ?? "",
    rollType: ["skill", "check"].includes(out.rollType) ? out.rollType : "save",
    ability: out.saveAbility && !/^JJK/.test(out.saveAbility) ? out.saveAbility.split("|")[0] : null,
    dc: Number.isFinite(dc) ? dc : null,
    // A JJK placeholder still in the formula (an effect that did not land through the module) is never rolled.
    damageRoll: out.damageRoll && !/JJK/.test(out.damageRoll) ? out.damageRoll : null,
    damageType: out.damageType ?? null,
    saveDamage: ["halfdamage", "fulldamage"].includes(out.saveDamage) ? out.saveDamage : "nodamage",
    // «saveCount=0+»: a success does not end it. Copies made before 3.67 say saveRemove=false.
    saveRemove: out.saveRemove !== "false" && !/^0\+/.test(out.saveCount ?? ""),
    removeAfter: out.removeCondition === "true"
  };
}
/** Damage after the roll: full on a failure, by saveDamage on a success (pure, tested). */
export function overTimeDamage(spec, rolled, saved) {
  const n = Math.max(0, Math.floor(Number(rolled) || 0));
  if (!spec?.damageRoll) return 0;
  if (!spec.ability || saved === null || saved === undefined || !saved) return n;
  return spec.saveDamage === "fulldamage" ? n : spec.saveDamage === "halfdamage" ? Math.floor(n / 2) : 0;
}
