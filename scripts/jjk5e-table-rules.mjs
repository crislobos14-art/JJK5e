/**
 * JJK5e — pushes, pulls and rerolls (3.29). Pure functions: plain data in, plain data out.
 * scripts/jjk5e-table-wiring.mjs connects them to Foundry.
 *
 * Data on an item, by activity id: flags.jjk5e.forcedMove = { [activityId]: {
 *   feet      distance after a failed save (or after a hit, with onHit)
 *   levels    { 11: 20 } replaces `feet` from that level
 *   perStep   feet added by each extra step of cursed energy
 *   success   distance after a successful save: a number of feet, or "half"
 *   pull      towards the origin instead of away from it
 *   origin    "template" moves around the centre of the placed area; "strongest" around the target with the most cursed energy; the user's token otherwise
 *   toEnd     length of a line: the creature is pushed to its end, wherever it was
 *   choose    the user decides between push and pull
 *   onHit     an attack that moves whoever it hits, with no save; onUse: whoever is targeted, with neither
 *   impact    dice when something solid stops the movement: "fall" (1d6 per 10 ft left) or a formula. `prone` adds the condition
 *   impactLevels  { 10: "2d4" } replaces `impact` from that level
 *   bodies    another creature stops the movement like a wall
 *   needs     only while its user has an effect with that flag
 *   stepsFrom id of the activity whose cursed energy sets the distance } }
 */
const byLevel = (base, levels, level) => Object.entries(levels ?? {}).sort((a, b) => a[0] - b[0]).reduce((v, [min, next]) => (level >= Number(min) ? next : v), base);

/** Feet one creature moves. `distance`: feet between it and the origin, for lines pushed to their end. */
export function forcedFeet(spec, { failed = true, steps = 1, level = 1, distance = 0 } = {}) {
  if (!spec) return 0;
  const full = spec.toEnd ? Math.max(0, spec.toEnd - distance) : (Number(byLevel(spec.feet, spec.levels, level)) || 0) + (Number(spec.perStep) || 0) * (Math.max(1, steps) - 1);
  if (failed) return full;
  return spec.success === "half" ? full / 2 : Math.min(full, Number(spec.success) || 0);
}

/**
 * Where a creature ends. Everything in squares: `from` and `origin` are centres, `size` its side.
 * blocked(a, b) says whether something solid is between two centres; occupied(c) whether another creature holds that space.
 * snap(point) puts a point of a hexagonal grid on its nearest centre; without it, `gridless` moves in a straight line.
 * It stops at the last free space before the obstacle. { x, y, moved, left, hit }: squares travelled, squares left, obstacle.
 */
export function forcedPath({ from, origin, squares, size = 1, originSize = 1, pull = false, gridless = false, bodies = false, blocked = () => false, occupied = () => false, snap = (point) => point }) {
  const total = Math.floor(Number(squares) + 1e-6);
  let dx = (from.x - origin.x) * (pull ? -1 : 1), dy = (from.y - origin.y) * (pull ? -1 : 1);
  const none = { x: from.x, y: from.y, moved: 0, left: Math.max(0, total), hit: false };
  // On the same point there is no direction: the table decides.
  if (!(total > 0) || Math.hypot(dx, dy) < 0.01) return none;
  const unit = gridless ? Math.hypot(dx, dy) : Math.max(Math.abs(dx), Math.abs(dy));
  dx /= unit; dy /= unit;
  const reach = gridless ? Math.hypot(from.x - origin.x, from.y - origin.y) : Math.max(Math.abs(from.x - origin.x), Math.abs(from.y - origin.y));
  // A pull ends next to its origin; with no body there (an area), on it.
  const limit = pull ? Math.min(total, Math.max(0, Math.ceil(reach - (originSize ? (size + originSize) / 2 : 0) - 1e-6))) : total;
  let last = none, at = from;
  for (let i = 1; i <= limit; i++) {
    const far = pull && i > reach ? reach : i;
    const off = gridless ? (v) => v : (v) => Math.round(v);
    const next = snap({ x: from.x + off(dx * far), y: from.y + off(dy * far) });
    if (blocked(at, next) || (bodies && occupied(next))) return { ...last, left: total - (i - 1), hit: true };
    at = next;
    if (!occupied(next)) last = { ...next, moved: i, left: total - i, hit: false };
  }
  return { ...last, left: pull ? 0 : last.left };
}
/** Several creatures at once: the front one moves first, so nobody stops against a space that is about to be free. */
export const forcedOrder = (rows, pull) => [...rows].sort((a, b) => (pull ? a.distance - b.distance : b.distance - a.distance));
/** Two creatures share a space only when their heights meet. `bottom` and `height` in the units of the scene. */
export const sameHeight = (a, b) => a.bottom < b.bottom + b.height - 0.01 && b.bottom < a.bottom + a.height - 0.01;
/** Points of a creature that a wall can stop, in squares from its centre: the centre alone up to Medium, the corners too if it is bigger. */
export function bodyPoints(width, height) {
  if (width <= 1 && height <= 1) return [[0, 0]];
  const x = Math.max(0, width / 2 - 0.4), y = Math.max(0, height / 2 - 0.4);
  return [[0, 0], [-x, -y], [x, -y], [-x, y], [x, y]];
}
/** Dice of a crash: a fall of the distance left, or the feature's own formula. */
export function impactFormula(spec, feetLeft, level = 1) {
  const impact = byLevel(spec?.impact, spec?.impactLevels, level);
  if (!impact) return "";
  if (impact !== "fall") return impact;
  const dice = Math.min(20, Math.floor(feetLeft / 10));
  return dice > 0 ? `${dice}d6` : "";
}

/* ---- rerolls ---- */
/** The formula rolled again: a second d20 with advantage, and the bonus of the feature. */
export function rerollFormula(formula, { advantage = false, bonus = 0 } = {}) {
  let out = String(formula ?? "").trim();
  if (advantage) out = out.replace(/(\d*)d20(k[hl]\d*)?/i, (_, n, keep) => (/kl/i.test(keep ?? "") ? "1d20" : `${Math.max(2, Number(n) || 1)}d20kh`));
  return bonus ? `${out} + ${bonus}` : out;
}
/** Reversion: +2 to the second attempt from level 3, +3 from 6, +4 from 11 and +5 from 18. */
export const reversionBonus = (level) => (level >= 18 ? 5 : level >= 11 ? 4 : level >= 6 ? 3 : level >= 3 ? 2 : 0);
/**
 * Rolls a feature can repeat, newest first. `rolls`: what each creature rolled last ({ type, actor, targets, at, … }).
 * mode "self": the user's own attacks and saves, and attacks against it; "other": another creature's within `reach`; "any": every kind of roll.
 */
export function rerollable(rolls, { mode, user, now, near = () => true, fixed = () => false, window = 180000 }) {
  return rolls.filter((r) => r && now - r.at <= window && !fixed(r.actor) && (mode === "any" ? r.actor !== user && near(r.actor)
    : r.type !== "damage" && (mode === "self" ? r.actor === user || (r.type === "attack" && (r.targets ?? []).some((x) => x.actor === user)) : r.actor !== user && near(r.actor))))
    .sort((a, b) => b.at - a.at);
}
/** What the new total means: against each target's Armor Class, or against the DC of the save. */
export function rerollOutcome(roll, total, natural = null) {
  if (roll.type === "attack") return (roll.targets ?? []).filter((x) => Number.isFinite(x.ac)).map((x) => ({ name: x.name, ok: natural === 20 || (natural !== 1 && total >= x.ac) }));
  if (roll.type === "save" && Number.isFinite(roll.dc)) return [{ name: roll.name, ok: total >= roll.dc }];
  return [];
}
/** Damage dice that repeat their low results once: every 1 (and 2) rolls again and the new result stands. */
export function rerollLow(part, max = 2) {
  return String(part ?? "").replace(/d(\d+)(?![\d])(?!r)/gi, (whole, faces) => (Number(faces) > max && Number(faces) !== 20 ? `${whole}r<=${max}` : whole));
}
