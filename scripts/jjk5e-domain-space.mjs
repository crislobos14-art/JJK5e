/**
 * JJK5e — the inside of a domain is a separate space (3.68; V.6, «Domain Expansion»). jjk5e.js calls connectDomainSpace once.
 *
 * «Expanding one's innate domain […] while using a barrier to construct it inside a separate space»: while the GM's setting is on, the walls and
 * doors of the map inside an open domain with a barrier neither block nor hide anything. Nothing is deleted: each wall keeps what it was in
 * flags.jjk5e.domainSpace and gets it back when the domain closes, when the setting is turned off or when the GM comes in and finds it so.
 */
const FIELDS = ["move", "sight", "light", "sound", "door", "ds"];
/** Whether both ends of a wall [x1, y1, x2, y2] are inside one of these circles { x, y, r }: a wall that crosses the barrier stays. Pure. */
export const wallInside = (c, circles) => circles.some((o) => [[c[0], c[1]], [c[2], c[3]]].every(([x, y]) => Math.hypot(x - o.x, y - o.y) <= o.r));

export function connectDomainSpace({ MODULE_ID, setting, isActiveGM, reportError, onHook, openDomains, stateOf, pixels, loop }) {
  const kept = (wall) => wall.flags?.[MODULE_ID]?.domainSpace, onLevel = (wall, level) => !level || ![...(wall.levels ?? [])].length || [...wall.levels].includes(level);
  const lines = new Map();
  async function write(scene) {
    const spaces = setting("domainSpace") ? openDomains(scene).map(stateOf).filter((s) => !s.noBarrier && [s.x, s.y, s.radius].every(Number.isFinite)).map((s) => ({ x: s.x, y: s.y, r: pixels(scene, s.radius), level: s.levelId })) : [], updates = [];
    for (const wall of scene.walls ?? []) {
      const inside = wallInside([...wall.c], spaces.filter((s) => onLevel(wall, s.level))), was = kept(wall);
      if (inside && !was) updates.push({ _id: wall.id, ...Object.fromEntries(FIELDS.map((k) => [k, 0])), [`flags.${MODULE_ID}.domainSpace`]: Object.fromEntries(FIELDS.map((k) => [k, Number(wall[k]) || 0])) });
      else if (!inside && was) updates.push({ _id: wall.id, ...Object.fromEntries(FIELDS.filter((k) => k in was).map((k) => [k, was[k]])), [`flags.${MODULE_ID}.domainSpace`]: null });
    }
    if (updates.length) await scene.updateEmbeddedDocuments("Wall", updates);
    return updates.length;
  }
  function sync(scene) {
    if (!isActiveGM() || !scene?.walls) return Promise.resolve(0);
    const next = (lines.get(scene.id) ?? Promise.resolve()).then(() => write(scene)).catch((err) => { reportError("domain space", err); return 0; });
    lines.set(scene.id, next);
    return next;
  }
  const all = () => Promise.all([...(game.scenes ?? [])].map(sync));
  onHook("updateActor", (_actor, changes) => (["domainState", "-=domainState"].some((key) => key in (changes?.flags?.[MODULE_ID] ?? {})) ? all() : undefined));
  // A creature that leaves the map with its domain open, and what a session that closed in the middle of one left behind.
  for (const hook of ["deleteToken", "deleteActor"]) onHook(hook, () => all());
  Hooks.once("ready", () => setTimeout(all, loop ?? 5000));
  return { sync, all };
}
