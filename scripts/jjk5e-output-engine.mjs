/**
 * JJK5e — Reduced Output by source (3.31). Pure functions: plain data in, plain data out.
 * Every penalty keeps its own entry in flags.jjk5e.outputSources, keyed by id:
 *   { kind, levels, actor, by, item, activity, effect, message, at, recover }
 * V.6: "If a technique has a Reduced Output Effect, it will list when levels of Reduced Output disappear."
 * flags.jjk5e.reducedOutput keeps the total, for older readers. scripts/jjk5e-output-wiring.mjs writes both.
 */
export const OUTPUT_MAX = 9;
/** How each kind ends. "minute": 1 level per minute without spending CE; "effect": with its effect; "rest": any rest. */
export const OUTPUT_KINDS = Object.freeze({ overuse: "minute", manual: "minute", burnout: "burnout", cube: "effect", punch: "rest" });
/** Order in which a Black Flash or a lower level set by the GM takes levels away. The cube goes last: it still holds the creature. */
const ORDER = ["overuse", "manual", "punch", "cube", "burnout"];

const whole = (value) => Math.max(0, Math.floor(Number(value) || 0));
const entriesOf = (sources) => Object.entries(sources ?? {}).filter(([, row]) => row && whole(row.levels) > 0);

export const outputTotal = (sources) => Math.min(OUTPUT_MAX, entriesOf(sources).reduce((sum, [, row]) => sum + whole(row.levels), 0));

/**
 * The sources of an actor. Worlds before 3.31 hold only a total, the burnout part and, on the cube's effect, its part:
 * what those do not explain came from Maximum Output or the GM, and nothing records when, so `at` stays null.
 */
export function outputSources({ sources, total, burnout = 0, cubes = [] } = {}) {
  const live = Object.fromEntries(entriesOf(sources).map(([id, row]) => [id, { ...row, levels: whole(row.levels) }]));
  if (sources && Object.keys(live).length) return live;
  let left = Math.min(OUTPUT_MAX, whole(total));
  const out = {};
  const take = (id, row, levels) => { const n = Math.min(left, whole(levels)); if (n) { out[id] = { ...row, levels: n, at: null }; left -= n; } };
  take("burnout", { kind: "burnout", recover: "burnout" }, burnout);
  for (const { effect, levels } of cubes) take(`cube-${effect}`, { kind: "cube", recover: "effect", effect }, levels);
  take("overuse", { kind: "overuse", recover: "minute" }, left);
  return out;
}

/** Add levels to one source, up to its own cap (Soul Punch: your CE modifier per target). */
export function addOutput(sources, id, row, levels = 1, cap = Infinity) {
  const old = whole(sources?.[id]?.levels), next = Math.min(Math.max(old, whole(cap)), old + whole(levels));
  if (next === old) return { ...sources };
  return { ...sources, [id]: { ...sources?.[id], ...row, recover: row.recover ?? OUTPUT_KINDS[row.kind] ?? "minute", levels: next } };
}

/** Take levels away following ORDER; `kinds` limits which sources may lose them. */
export function lowerOutput(sources, levels, kinds = ORDER) {
  const out = { ...sources };
  let left = whole(levels);
  for (const kind of kinds) for (const [id, row] of entriesOf(out).filter(([, r]) => r.kind === kind)) {
    if (!left) return out;
    const n = Math.min(left, whole(row.levels));
    left -= n;
    if (row.levels - n > 0) out[id] = { ...row, levels: row.levels - n };
    else delete out[id];
  }
  return out;
}

/** The GM sets a total by hand: raising adds manual levels, lowering takes them in ORDER, 0 clears everything. */
export function setOutput(sources, level, at = null) {
  const now = outputTotal(sources), next = Math.min(OUTPUT_MAX, whole(level));
  if (!next) return {};
  if (next > now) return addOutput(sources, "manual", { kind: "manual", at }, next - now);
  // Levels over the table's ninth do not count, so they go first.
  const sum = entriesOf(sources).reduce((n, [, row]) => n + whole(row.levels), 0);
  return lowerOutput(sources, sum - next);
}

/** Without spending cursed energy, Maximum Output's levels fall by 1 each minute. Everything else has its own ending. */
export function decayOutput(sources, now, lastSpent) {
  const rows = entriesOf(sources).filter(([, row]) => (row.recover ?? OUTPUT_KINDS[row.kind]) === "minute");
  if (!rows.length) return null;
  const from = Math.max(...[lastSpent, ...rows.map(([, row]) => row.at)].filter(Number.isFinite), -Infinity);
  if (!Number.isFinite(from)) return { sources, clock: now, start: true };
  const minutes = Math.floor((now - from) / 60);
  if (minutes < 1) return null;
  const lose = Math.min(minutes, rows.reduce((n, [, row]) => n + whole(row.levels), 0));
  return { sources: lowerOutput(sources, lose, ["overuse", "manual"]), clock: from + 60 * minutes };
}

/** A Black Flash ends Technique Burnout with its levels and lowers any Reduced Output by 1. */
export const blackFlashOutput = (sources) => lowerOutput(dropOutput(sources, (row) => row.kind === "burnout"), 1);
/** A rest ends "until a rest" levels; it also is more than nine minutes without spending, so overuse ends too. */
export const restOutput = (sources) => dropOutput(sources, (row) => ["rest", "minute"].includes(row.recover ?? OUTPUT_KINDS[row.kind]));
export const dropOutput = (sources, test) => Object.fromEntries(entriesOf(sources).filter(([id, row]) => !test(row, id)));

/** Did this update mark an effect as expired? Foundry 14 marks it; DAE's special durations disable it with a reason. */
export function effectRanOut(changes, options) {
  return changes?.duration?.expired === true || changes?.["duration.expired"] === true ||
    ((changes?.disabled === true) && !!options?.["expiry-reason"]);
}
/** Rounds of this combat that an effect of so many rounds still has when only the world clock ended it; 0 when its rounds did pass. Pure. */
export function roundsStillLeft(effect, combat) {
  const { value, rounds, units } = effect?.duration ?? {}, total = units === "rounds" || units === undefined ? Number(value ?? rounds) || 0 : 0, start = effect?.start ?? {};
  if (!combat?.started || !total || (start.combat?.id ?? start.combat) !== combat.id || !Number.isFinite(Number(start.round ?? NaN))) return 0;
  return Math.max(0, total - (Number(combat.round) - Number(start.round)));
}
/** Seconds an effect lasts in total, or null when it has no fixed length. */
export function effectSeconds(duration) {
  const unit = { seconds: 1, second: 1, rounds: 6, round: 6, turns: 6, turn: 6, minutes: 60, minute: 60, hours: 3600, hour: 3600, days: 86400, day: 86400 };
  const typed = Number(duration?.value);
  if (typed > 0 && unit[duration.units]) return typed * unit[duration.units];
  const seconds = Number(duration?.seconds);
  if (seconds > 0) return seconds;
  const rounds = Number(duration?.rounds);
  return rounds > 0 ? rounds * 6 : null;
}
