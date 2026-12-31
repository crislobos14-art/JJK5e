/**
 * JJK5e — the picture of a domain clash (3.68): each side of the shared ground shows its own domain.
 *
 * V.6, «Domain Clashes»: each domain keeps 175 ft of the area, and «the loser's domain area will shrink by 15 ft per round passed». So the ground
 * is split halfway between both casters, and the side of the loser closes in on it as its radius goes down. The other domain fills the rest of its
 * own. The picture says what the rules read: the zone of each domain. Everything here is pure: jjk-fx.mjs draws it.
 */
const ID = "jjk5e";
const good = (s) => !!s?.open && [s.x, s.y, s.radius].every(Number.isFinite);

/** Whether these two domains are in a clash of two that is still going on. */
export const clashing = (a, b, idA, idB) => good(a) && good(b) && a.sceneId === b.sceneId && (a.levelId ?? null) === (b.levelId ?? null)
  && !!a.clash && !!b.clash && !a.clash.resolved && !b.clash.resolved && !a.clash.multi && !b.clash.multi && a.clash.with === idB && b.clash.with === idA;

/**
 * The front between `a` and `b`: the point { x, y } halfway between both casters and the unit vector (nx, ny) from a's side to b's.
 * `square`: the front follows the grid, for a side that shows a picture, which cannot be cut askew.
 */
export function clashFront(a, b, { square = false } = {}) {
  const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy);
  let [nx, ny] = far > 1 ? [dx / far, dy / far] : [1, 0];
  if (square) [nx, ny] = Math.abs(nx) >= Math.abs(ny) ? [Math.sign(nx) || 1, 0] : [0, Math.sign(ny)];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, nx, ny };
}

/** What a convex polygon ([[x, y], …]) keeps on the side where (p - at) · n <= 0. */
export function halfPlane(points, at, nx, ny) {
  const side = ([x, y]) => (x - at.x) * nx + (y - at.y) * ny, out = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length], d = side(p), e = side(q);
    if (d <= 0) out.push(p);
    if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const k = d / (d - e); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); }
  });
  return out;
}
/** The circle of a domain inside the map, as a polygon. */
export function domainOutline(x, y, r, rect, steps = 72) {
  let out = Array.from({ length: steps }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / steps), y + r * Math.sin((2 * Math.PI * i) / steps)]);
  if (!rect) return out;
  for (const [at, nx, ny] of [[{ x: rect.x, y: 0 }, -1, 0], [{ x: rect.x + rect.width, y: 0 }, 1, 0], [{ x: 0, y: rect.y }, 0, -1], [{ x: 0, y: rect.y + rect.height }, 0, 1]]) out = halfPlane(out, at, nx, ny);
  return out;
}
/** The teeth of the front between two distances along it, measured from its point. */
export function frontTeeth(front, from, to, tooth) {
  const out = [], [lo, hi] = [Math.min(from, to), Math.max(from, to)], at = (s, o) => [front.x - front.ny * s + front.nx * o, front.y + front.nx * s + front.ny * o];
  for (let i = Math.floor(lo / tooth) + 1; i * tooth < hi; i++) out.push(at(i * tooth, ((i % 2 ? 1 : -1) * (0.18 + 0.12 * ((((i * 7) % 5) + 5) % 5) / 4)) * tooth));
  return from <= to ? out : out.reverse();
}
const flat = (points) => points.flatMap(([x, y]) => [Math.round(x), Math.round(y)]);
/**
 * The ground of both sides, as flat closed polygons of the scene: { inner, outer }, or null when the smaller one has nothing left in sight.
 * `inner` is what the domain that is losing (or `b` when they are equal) still holds on its side of the front; `outer` is the other domain without it.
 */
export function clashGround(a, b, front, { rect = null, perFoot = 1, tooth = 0 } = {}) {
  const ring = (s) => domainOutline(s.x, s.y, s.radius * perFoot, rect), outer = ring(a), kept = halfPlane(ring(b), front, -front.nx, -front.ny);
  if (kept.length < 3 || outer.length < 3) return null;
  const along = ([x, y]) => -(x - front.x) * front.ny + (y - front.y) * front.nx, on = ([x, y]) => Math.abs((x - front.x) * front.nx + (y - front.y) * front.ny) < 0.01, inner = [];
  kept.forEach((p, i) => {
    const q = kept[(i + 1) % kept.length];
    inner.push(p);
    if (tooth && on(p) && on(q)) inner.push(...frontTeeth(front, along(p), along(q), tooth));
  });
  // The other domain goes round it: the part of `inner` that lies in it is left out, through a cut of no width.
  let hole = inner;
  outer.forEach((p, i) => { const q = outer[(i + 1) % outer.length], nx = q[1] - p[1], ny = p[0] - q[0]; if (hole.length) hole = halfPlane(hole, { x: p[0], y: p[1] }, nx, ny); });
  let near = [Infinity, 0, 0];
  outer.forEach((p, i) => hole.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < near[0]) near = [d, i, j]; }));
  const [, i, j] = near, turned = [...outer.slice(i), ...outer.slice(0, i), outer[i]];
  const round = hole.length < 3 ? turned : [...turned, ...[...hole.slice(j), ...hole.slice(0, j), hole[j]].reverse(), outer[i]];
  return { inner: flat([...inner, inner[0]]), outer: flat(round) };
}
/** Fields of a Drawing or a Tile for a flat list of points of the scene. */
export function boxOf(points) {
  const xs = points.filter((_, i) => i % 2 === 0), ys = points.filter((_, i) => i % 2), x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y, points: points.map((v, i) => v - (i % 2 ? y : x)) };
}
/** The line around what the losing domain still holds. */
export function frontDrawing(key, inner, { grid, color, elevation = 0, levels = null }) {
  const { x, y, width, height, points } = boxOf(inner);
  return { x, y, shape: { type: "p", width, height, points }, fillType: 0, strokeWidth: Math.max(4, Math.round(grid / 8)), strokeColor: color, strokeAlpha: 0.9, locked: true, hidden: false, elevation, sort: -990,
    flags: { [ID]: { clashFront: key } }, ...(levels?.length ? { levels } : {}) };
}
