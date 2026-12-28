/**
 * JJK5e — geometry of templates, domains, curtains and clones on the scene.
 * Moved out of jjk5e.js in 3.28 without changes.
 */
import { inFeet, DOMAIN_PROFILE_CONDITIONS, DOMAIN_PROFILE_SAVES, DOMAIN_PROFILE_TYPES, MODULE_ID, baseName, clamp, sourceItemId } from "./jjk5e-base.mjs";
import { readBarrierRegistry } from "./jjk5e-barrier-engine.mjs";

// Read-only diagnostic: overlapping effects may be intentional. Never remove them.
export function effectOverlaps281(actors) {
  let count=0;
  for (const actor of actors) {
    const seen=new Set();
    for (const e of actor.effects ?? []) {
      if (!e.flags?.jjk5e || !e.origin || !e.name || e.disabled || e.isSuppressed || e.isExpired || e.duration?.expired || e.transfer) continue;
      const key=JSON.stringify([e.origin,e.name,e.flags.jjk5e.kind ?? "",e.changes ?? []]);
      if (seen.has(key)) count++;
      else seen.add(key);
    }
  }
  return count;
}

export function isBodyClone(activity) {
  const item = activity?.item;
  return !!item?.flags?.jjk5e?.bodyClone?.[activity.id] ||
    (activity?.id === "mnV7x8492brd81Dd" && (sourceItemId(item) === "LyLbkXAvBNfW1loQ" ||
      (item?.flags?.jjk5e?.technique === "Idle Transfiguration" && baseName(item) === "Body Clone")));
}

export function clonePositions(scene, source, quantity) {
  const grid = scene.grid?.size ?? 100;
  const width = (Number(source.width) || 1) * grid, height = (Number(source.height) || 1) * grid;
  const rect = scene.dimensions?.sceneRect;
  const candidates = scene.grid?.isHexagonal && source.width === 1 && source.height === 1
    ? scene.grid.getAdjacentOffsets(scene.grid.getOffset({ x: source.x + width / 2, y: source.y + height / 2 }))
      .map(offset => scene.grid.getTopLeftPoint(offset))
    : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([dx, dy]) => ({ x: source.x + dx * width, y: source.y + dy * height }));
  return candidates.filter(({ x, y }) => {
    if (rect && (x < rect.x || y < rect.y || x + width > rect.x + rect.width || y + height > rect.y + rect.height)) return false;
    return !scene.tokens.some(tk => {
      if (tk.id === source.id || (tk.levels?.size && source.levels?.size && ![...source.levels].some(level => tk.levels.has(level)))) return false;
      if (scene.grid?.isHexagonal) return Math.hypot(x - tk.x, y - tk.y) < grid / 2;
      return x < tk.x + (Number(tk.width) || 1) * grid && x + width > tk.x &&
        y < tk.y + (Number(tk.height) || 1) * grid && y + height > tk.y;
    });
  }).slice(0, quantity);
}

// A JJK save technique centred on the caster ("in a 10 ft radius around yourself") targets the creatures inside its
// area, never the caster. Without targets dnd5e applies the card's effects to the controlled token, so the caster
// ended up Restrained by their own Rain of Light. With Midi-QOL the caster is removed from the workflow targets.
/**
 * An area centred on the user ("around yourself") of any JJK item: techniques, technique feats (Maximum: Hurricane,
 * Veil of the Faceless God, Spiderweb…) and class features. Harmful activities (save, damage, attack) never include
 * the user; a utility only when it is aimed at enemies, so curtains, barriers and ally buffs keep their own rules.
 */
export function selfAreaActivity(activity) {
  const jjk = activity?.item?.flags?.jjk5e;
  if (!jjk || !(jjk.technique || jjk.forTechniques || jjk.rev || jjk.spellFrom)) return false;
  const affects = activity.target?.affects?.type;
  const harmful = ["save", "damage", "attack"].includes(activity.type) || (activity.type === "utility" && affects === "enemy");
  if (!harmful) return false;
  const units = activity.range?.units ?? activity.item?.system?.range?.units;
  return units === "self" && !!activity.target?.template?.type && affects !== "self" && affects !== "ally";
}

export function pointInArea(doc, x, y, elevation = 0) {
  try {
    if (typeof doc?.testPoint === "function") return !!doc.testPoint({ x, y, elevation }, elevation);
    if (typeof doc?.object?.testPoint === "function") return !!doc.object.testPoint({ x, y, elevation }, elevation);
    const shape = doc?.object?.shape;
    if (shape?.contains) return shape.contains(x - doc.x, y - doc.y);
  } catch { /* */ }
  return false;
}

export const regionShape = (type, x, y, r) => (type === "circle" ? { type, x, y, radius: r, rotation: 0, hole: false }
  : { type: "ellipse", x, y, radiusX: r, radiusY: r, rotation: 0, hole: false });

/** The drawn barrier: the rules circle (its radius stays in feet) clipped to the map, so it never covers the padding. */
export function sceneRectOf(scene) {
  const rect = scene?.dimensions?.sceneRect;
  return rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) && rect.width > 0 && rect.height > 0 ? rect : null;
}

export function domainFits(scene, x, y, r) {
  const rect = sceneRectOf(scene);
  return !rect || (x - r >= rect.x && y - r >= rect.y && x + r <= rect.x + rect.width && y + r <= rect.y + rect.height);
}

export function clippedDomainPolygon(scene, x, y, r, steps = 72) {
  const rect = sceneRectOf(scene);
  const points = [];
  for (let i = 0; i < steps; i++) {
    const a = (2 * Math.PI * i) / steps;
    // Projection onto the rectangle never moves a point away from a centre inside it: the outline stays within the rules circle.
    const px = Math.round(clamp(x + r * Math.cos(a), rect.x, rect.x + rect.width));
    const py = Math.round(clamp(y + r * Math.sin(a), rect.y, rect.y + rect.height));
    const last = points.length - 2;
    if (last >= 0 && points[last] === px && points[last + 1] === py) continue;
    points.push(px, py);
  }
  return { type: "polygon", points, hole: false };
}

/**
 * V.6 clash area: two clashing domains share a 350 ft area (175 ft each); every extra domain widens it by 175 ft.
 * Drawn as one Region per clash group, centred between the casters and clipped to the map. Rules still use each
 * domain's own radius: this is the picture of the shared battlefield.
 */
export const CLASH_ZONE_COLOR = "#c41e3a";

export function clashPeers256(states) {
  const links=new Map([...states.keys()].map(id=>[id,new Set()]));
  for (const [id,state] of states) for (const peer of [state.clash.with].flat()) {
    const other=states.get(peer);
    if (!other || peer===id || (other.levelId??null)!==(state.levelId??null)) continue;
    links.get(id).add(peer); links.get(peer).add(id);
  }
  return links;
}

export function validateDomainProfile(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { name, damage, damageType, save, dc, onSave, condition, rounds } = input;
  if (typeof name !== "string" || !name.trim() || name.length > 80 || typeof damage !== "string" ||
      !/^\d{1,2}d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d{1,3})?$/.test(damage.trim()) ||
      !DOMAIN_PROFILE_TYPES.includes(damageType) || !DOMAIN_PROFILE_SAVES.includes(save) ||
      !Number.isInteger(dc) || dc < 1 || dc > 40 || !["half", "none", "full"].includes(onSave) ||
      !DOMAIN_PROFILE_CONDITIONS.includes(condition) || !Number.isInteger(rounds) || rounds < 1 || rounds > 10) return null;
  const text = (v) => (typeof v === "string" ? v.trim().slice(0, 500) : "");
  return { version: 1, name: name.trim(), damage: damage.trim(), damageType, save, dc, onSave, condition, rounds,
    environment: text(input.environment), improvement: text(input.improvement) };
}

export const sceneBarriers = (scene) => readBarrierRegistry(scene, MODULE_ID);

export function tokenPoint(doc, at = {}) {
  const scene = doc?.parent;
  const size = Number(scene?.grid?.size) || 100;
  const x = Number(at.x ?? doc?.x) || 0, y = Number(at.y ?? doc?.y) || 0;
  return { x: x + ((Number(doc?.width) || 1) * size) / 2, y: y + ((Number(doc?.height) || 1) * size) / 2, z: inFeet(Number(at.elevation ?? doc?.elevation) || 0, scene) };
}

/** Curtain access presets: sealed (V.6 default: only the caster crosses), allies (same disposition), open. */
export function curtainRules(access, ownerToken) {
  const both = (sel) => ({ enter: { allow: [sel], deny: [] }, exit: { allow: [sel], deny: [] } });
  if (access === "open") return both({ by: "any" });
  if (access === "allies") return both({ by: "disposition", value: clamp(Number(ownerToken?.disposition) || 0, -1, 1) });
  return { enter: { allow: [], deny: [] }, exit: { allow: [], deny: [] } };
}
