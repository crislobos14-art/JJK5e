/**
 * JJK5e — Advanced Barrier Engine.
 *
 * One registry per scene (flags.jjk5e.barriers = { v, entries: { [id]: barrier } }) holds every non-domain barrier:
 * Curtains, Glass Box cubes, Pure Barriers, enclosures that close an Incomplete Domain and GM-made custom barriers.
 * Domain Expansion barriers stay in the Advanced Domain Engine (getDomain state), which keeps the domain rules
 * (refinement, clashes, sure hit, inside/outside multipliers); the Barrier Manager lists them read-only. Personal
 * anti-domain wards (Simple Domain, Hollow Wicker Basket, Falling Blossom Emotion, Domain Amplification) stay Active
 * Effects on their user, because V.6 calls them zones with no physical presence. This engine gives them the shared
 * rules they need (one absorption per area effect for Simple Domain).
 *
 * V.6 (Rules of Thumb, Barriers): zones (Simple Domain, Hollow Wicker Basket) do not stop movement; physical barriers
 * (Curtains, Domain Expansions) prevent entry and exit, have AC and hit points and can be attacked.
 *
 * Authority: the active GM writes the registry (query jjk5e.barrier). Players request; the GM validates every value.
 * Access rules are data (validated selectors), never code.
 */

export const BARRIER_SCHEMA = 1;
export const BARRIER_FLAG = "barriers";
export const BARRIER_STATES = ["active", "destroyed", "expired", "closed"];
const BARRIER_ID = /^[A-Za-z0-9]{16}$/;
const BARRIER_KEEP_ENDED = 20;
const BARRIER_KEEP_LOG = 60;
export const BARRIER_DAMAGE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic",
  "radiant", "slashing", "thunder"];

/**
 * Profiles: what each kind of barrier is. physical: blocks movement by its access rules; attackable: has HP/AC;
 * shape: dome (half-sphere, 3D), circle (2D, any elevation), cube (square of `size` feet, from the floor up).
 */
export const BARRIER_PROFILES = {
  curtain: { physical: true, attackable: true, shape: "dome", autoFailSaves: true, immune: ["poison", "psychic"],
    source: "JJK 5e V.6 — Barrier Feats: Basic Curtain" },
  glassBox: { physical: true, attackable: true, shape: "cube", autoFailSaves: false, immune: [],
    source: "JJK 5e V.6 — Black Box, Cursed Technique Reversal: Glass Box" },
  darkCube: { physical: true, attackable: true, shape: "cube", autoFailSaves: false, immune: ["poison", "psychic"],
    source: "JJK 5e V.6 — Black Box: Dark Cube, Black Box Reinforcement" },
  classBarrier: { physical: true, attackable: true, shape: "dome", autoFailSaves: false, immune: ["poison", "psychic"],
    source: "JJK 5e V.6 — Support Specialist: Barrier Technique" },
  talisman: { physical: true, attackable: true, shape: "cube", autoFailSaves: true, immune: ["poison", "psychic"],
    source: "JJK 5e V.6 — Cursed Items: Lesser Warding Talisman" },
  lightPanel: { physical: true, attackable: true, shape: "cube", autoFailSaves: false, immune: ["radiant", "poison", "psychic"],
    source: "Creeps and Curses V.3.1 — Dark and Light: Defensive Constructs" },
  pureBarrier: { physical: false, attackable: false, shape: "circle", autoFailSaves: false, immune: [],
    source: "JJK 5e V.6 — Optional Rules: Pure Barrier" },
  enclosure: { physical: true, attackable: true, shape: "circle", autoFailSaves: false, immune: [],
    source: "JJK 5e V.6 — Rules of Thumb: Incomplete Domains (Shortcuts)" },
  custom: { physical: true, attackable: true, shape: "circle", autoFailSaves: false, immune: [], source: "GM" }
};

export function emptyBarrierRegistry() { return { v: BARRIER_SCHEMA, entries: {} }; }

/* ------------------------------------------------------------------ access rules (data, validated) */

/**
 * A selector matches a creature by facts the GM client derives from the actor (never from a player's message):
 *   { by: "actor", uuid } | { by: "creatureType", value } | { by: "hasCE", value: bool } | { by: "sorcerer" }
 *   | { by: "curse" } | { by: "summon" } | { by: "summonOf", uuid } | { by: "disposition", value: -1|0|1 } | { by: "any" }
 * A rule set is { enter: { allow: [], deny: [] }, exit: { allow: [], deny: [] } }. Deny wins; an empty allow list
 * keeps everyone but the owner on its side (a physical barrier is sealed, V.6); an allow list lets its matches through.
 */
const BARRIER_SELECTORS = new Set(["actor", "creatureType", "hasCE", "sorcerer", "curse", "summon", "summonOf", "disposition", "any"]);
export function cleanBarrierSelector(s) {
  if (!s || typeof s !== "object" || !BARRIER_SELECTORS.has(s.by)) return null;
  if ((s.by === "actor" || s.by === "summonOf") && !(typeof s.uuid === "string" && /^[\w.-]{3,200}$/.test(s.uuid))) return null;
  if (s.by === "creatureType" && !(typeof s.value === "string" && /^[a-z]{2,20}$/.test(s.value))) return null;
  if (s.by === "hasCE" && typeof s.value !== "boolean") return null;
  if (s.by === "disposition" && ![-1, 0, 1].includes(s.value)) return null;
  const out = { by: s.by };
  if ("uuid" in s && (s.by === "actor" || s.by === "summonOf")) out.uuid = s.uuid;
  if ("value" in s && ["creatureType", "hasCE", "disposition"].includes(s.by)) out.value = s.value;
  if (typeof s.label === "string") out.label = s.label.slice(0, 80);
  return out;
}
export function cleanAccessRules(r) {
  const side = (x) => ({
    allow: (Array.isArray(x?.allow) ? x.allow : []).map(cleanBarrierSelector).filter(Boolean).slice(0, 30),
    deny: (Array.isArray(x?.deny) ? x.deny : []).map(cleanBarrierSelector).filter(Boolean).slice(0, 30)
  });
  return { enter: side(r?.enter), exit: side(r?.exit) };
}
export function barrierSelectorMatches(s, facts) {
  switch (s.by) {
    case "any": return true;
    case "actor": return facts.actorUuid === s.uuid;
    case "creatureType": return facts.creatureType === s.value;
    case "hasCE": return !!facts.hasCE === s.value;
    case "sorcerer": return !!facts.sorcerer;
    case "curse": return !!facts.curse;
    case "summon": return !!facts.summonerUuid;
    case "summonOf": return facts.summonerUuid === s.uuid;
    case "disposition": return facts.disposition === s.value;
    default: return false;
  }
}
/**
 * May this creature cross? direction: "enter" | "exit". A summon is judged by its own facts: it does not share its
 * summoner's identity (a rule for the summoner's uuid does not match the summon; use summonOf for that).
 * Passes (Barrier Intruder successes) let one creature enter once.
 */
export function accessDecision(barrier, facts, direction) {
  const profile = BARRIER_PROFILES[barrier?.kind] ?? BARRIER_PROFILES.custom;
  if (!profile.physical) return { allowed: true, reason: "zone" };
  if (facts?.actorUuid && facts.actorUuid === barrier.ownerUuid) return { allowed: true, reason: "owner" };
  if (direction === "enter" && (barrier.passes ?? []).some((p) => p.actorUuid === facts?.actorUuid && !p.used))
    return { allowed: true, reason: "intruder" };
  const rules = cleanAccessRules(barrier.rules)[direction === "exit" ? "exit" : "enter"];
  if (rules.deny.some((s) => barrierSelectorMatches(s, facts))) return { allowed: false, reason: "denied" };
  // V.6 (Rules of Thumb, Barriers): a physical barrier prevents entry and exit. With no rule for this direction only
  // its owner crosses; to let others through, add an allow rule (for example { by: "any" }).
  if (!rules.allow.length) return { allowed: false, reason: "sealed" };
  if (!rules.allow.some((s) => barrierSelectorMatches(s, facts))) return { allowed: false, reason: "notAllowed" };
  return { allowed: true, reason: "allowed" };
}

/* ------------------------------------------------------------------ geometry (scene pixels; feet via ppf) */

/** Is a point inside? point = { x, y, z } with z the elevation in feet; b = { x, y, radius (ft), elevation, shape, size }. */
export function barrierContains(b, p, ppf) {
  if (!b || !p || !(ppf > 0)) return false;
  const dx = (p.x - b.x) / ppf, dy = (p.y - b.y) / ppf, dz = (Number(p.z) || 0) - (Number(b.elevation) || 0);
  const shape = b.shape ?? BARRIER_PROFILES[b.kind]?.shape ?? "circle";
  if (shape === "cube") {
    const half = (Number(b.size) || 10) / 2;
    return Math.abs(dx) <= half && Math.abs(dy) <= half && dz >= -0.01 && dz <= (Number(b.size) || 10) + 0.01;
  }
  if (shape === "dome") return dz >= -0.01 && Math.hypot(dx, dy, dz) <= b.radius + 0.01;
  return Math.hypot(dx, dy) <= b.radius + 0.01;
}
/**
 * Boundary barrierCrossings on a straight move from a to b (sampled every ~half a foot, so a fast or long move that passes
 * through a barrier is still caught). A teleport is judged by its endpoints only. Returns ["enter"], ["exit"],
 * ["enter", "exit"] (passing through) or [].
 */
/** Whether a move passes through a hole that somebody cut: one of its ends is beside it. Pure; pixels. */
export const throughHole = (barrier, a, b, ppf) => (barrier.holes ?? []).some((h) => [a, b].some((p) => Math.hypot(p.x - h.x, p.y - h.y) <= 7.5 * ppf));
export function barrierCrossings(barrier, a, b, ppf, { teleport = false } = {}) {
  const inA = barrierContains(barrier, a, ppf), inB = barrierContains(barrier, b, ppf);
  if (teleport) return inA === inB ? [] : [inB ? "enter" : "exit"];
  // Fast reject: both ends outside and the path never comes within the barrier's footprint (most barriers, most moves).
  if (!inA && !inB) {
    const reach = ((barrier.shape ?? BARRIER_PROFILES[barrier.kind]?.shape) === "cube" ? (Number(barrier.size) || 10) * Math.SQRT1_2 : barrier.radius) * ppf;
    const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((barrier.x - a.x) * dx + (barrier.y - a.y) * dy) / len2)) : 0;
    if (Math.hypot(a.x + dx * t - barrier.x, a.y + dy * t - barrier.y) > reach + 1) return [];
  }
  const dist = Math.hypot((b.x - a.x) / ppf, (b.y - a.y) / ppf, (Number(b.z) || 0) - (Number(a.z) || 0));
  const steps = Math.min(4000, Math.max(1, Math.ceil(dist * 2)));
  const out = [];
  let prev = inA;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const now = barrierContains(barrier, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: (Number(a.z) || 0) + ((Number(b.z) || 0) - (Number(a.z) || 0)) * t }, ppf);
    if (now !== prev) { out.push(now ? "enter" : "exit"); prev = now; }
  }
  return out;
}
/** The drawn shape is clipped to the scene; the mechanical radius never changes. */
export function barrierVisualRadius(b, sceneRect, ppf) {
  const r = b.radius * ppf;
  if (!sceneRect) return r;
  const far = Math.max(Math.hypot(b.x - sceneRect.x, b.y - sceneRect.y), Math.hypot(b.x - sceneRect.x - sceneRect.width, b.y - sceneRect.y),
    Math.hypot(b.x - sceneRect.x, b.y - sceneRect.y - sceneRect.height), Math.hypot(b.x - sceneRect.x - sceneRect.width, b.y - sceneRect.y - sceneRect.height));
  return Math.min(r, far);
}

/* ------------------------------------------------------------------ stats by profile */

/**
 * V.6 Basic Curtain: action, 5 CE, 2165-ft radius dome, 10 minutes; each extra CE adds 1 minute and +10 HP.
 * HP = CE modifier × level (+10 per extra CE). AC = caster's CE save DC. Fails every save; immune to poison and psychic.
 */
export function curtainStats({ ceMod, level, ceDC, extra = 0 }) {
  const x = Math.max(0, Math.floor(Number(extra) || 0));
  const hp = Math.max(1, Math.floor(Number(ceMod) || 0) * Math.max(1, Math.floor(Number(level) || 1)) + 10 * x);
  return { radius: 2165, minutes: 10 + x, hp, ac: Math.max(1, Math.floor(Number(ceDC) || 10)) };
}
/**
 * V.6 Support Specialist, Curtain: like the feat, but each extra CE only adds a minute, and its HP are the CE modifier times
 * the level, times 25 from 7th level and times 50 from 13th.
 */
export function classCurtainStats({ ceMod, level, ceDC, extra = 0 }) {
  const lv = Math.max(1, Math.floor(Number(level) || 1)), x = Math.max(0, Math.floor(Number(extra) || 0));
  return { radius: 2165, minutes: 10 + x, hp: Math.max(1, Math.floor(Number(ceMod) || 0) * (lv >= 13 ? 50 : lv >= 7 ? 25 : lv)), ac: Math.max(1, Math.floor(Number(ceDC) || 10)) };
}
/**
 * V.6 Support Specialist, Barrier Technique: a dome of 5 ft of radius, 10 ft wider and higher for each CE; 10 HP per CE (20
 * from 9th level); the CE modifier in minutes; from 15th level it resists what comes from outside. The manual gives it no
 * AC: it takes the one of the Curtain, the CE save DC, and the GM can change it in the Barrier Manager.
 */
export function classBarrierStats({ ceMod, level, ceDC, ce = 1 }) {
  const mod = Math.max(1, Math.floor(Number(ceMod) || 1)), n = Math.min(mod, Math.max(1, Math.floor(Number(ce) || 1)));
  return { radius: 5 + 5 * n, minutes: mod, hp: (level >= 9 ? 20 : 10) * n, ac: Math.max(1, Math.floor(Number(ceDC) || 10)), resistOutside: level >= 15 };
}
/**
 * V.6 Glass Box: 10-ft cube, AC = CE save DC − 5, HP = 2 × proficiency, 1 minute. Glass Weakening (2 CE each, up to
 * the CE modifier in weakenings): per weakening −1 HP, −1 AC and +5 ft up to 20 ft; +1 minute per 2 weakenings.
 */
export function glassWeakeningCap(ceMod) { return Math.max(0, Math.floor(Number(ceMod) || 0)); }
export function glassBoxStats({ prof, ceDC, weakenings = 0 }) {
  const w = Math.max(0, Math.floor(Number(weakenings) || 0));
  return { size: Math.min(20, 10 + 5 * w), minutes: 1 + Math.floor(w / 2), hp: Math.max(1, 2 * Math.floor(Number(prof) || 2) - w),
    ac: Math.max(1, Math.floor(Number(ceDC) || 10) - 5 - w), weakenings: w };
}
/** V.6 Pure Barrier: those the holder authorised spend 1 CE (instead of 5) to cast a Curtain inside it. */
export function curtainCost({ base = 5, pureBarriers = [], actorUuid, point, ppf }) {
  const ok = pureBarriers.some((b) => b.kind === "pureBarrier" && b.state === "active" && b.enabled !== false &&
    (b.ownerUuid === actorUuid || (b.authorized ?? []).includes(actorUuid)) && (!point || barrierContains(b, point, ppf)));
  return ok ? Math.min(base, 1) : base;
}

/* ------------------------------------------------------------------ registry */

export function cleanBarrier(raw, id) {
  if (!raw || typeof raw !== "object" || raw.id !== id || !BARRIER_ID.test(id) || !BARRIER_PROFILES[raw.kind]) return null;
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const str = (v, n = 200) => (typeof v === "string" ? v.slice(0, n) : null);
  const defenses = (list) => (Array.isArray(list) ? list.filter((x) => BARRIER_DAMAGE_TYPES.includes(x)) : []);
  return {
    id, kind: raw.kind, name: str(raw.name, 80) ?? raw.kind, state: BARRIER_STATES.includes(raw.state) ? raw.state : "active",
    ownerUuid: str(raw.ownerUuid), sceneId: str(raw.sceneId, 40), itemUuid: str(raw.itemUuid), source: str(raw.source),
    x: num(raw.x), y: num(raw.y), elevation: num(raw.elevation), radius: Math.max(0, num(raw.radius)), size: Math.max(0, num(raw.size, 10)),
    shape: ["dome", "circle", "cube"].includes(raw.shape) ? raw.shape : BARRIER_PROFILES[raw.kind].shape,
    hp: Math.max(0, num(raw.hp)), max: Math.max(0, num(raw.max)), ac: Math.max(0, num(raw.ac)),
    immune: defenses(raw.immune), resist: defenses(raw.resist), vuln: defenses(raw.vuln),
    reduce: Math.max(0, Math.min(60, Math.floor(num(raw.reduce)))),
    ...(num(raw.weakenings) > 0 ? { weakenings: Math.min(60, Math.floor(num(raw.weakenings))) } : {}),
    ...(Array.isArray(raw.holes) && raw.holes.length ? { holes: raw.holes.filter((h) => Number.isFinite(h?.x) && Number.isFinite(h?.y)).slice(-10).map((h) => ({ x: h.x, y: h.y })) } : {}),
    ...(raw.resistOutside === true ? { resistOutside: true } : {}),
    rules: cleanAccessRules(raw.rules), passes: (Array.isArray(raw.passes) ? raw.passes : []).filter((p) => p && typeof p.actorUuid === "string").slice(-20),
    authorized: (Array.isArray(raw.authorized) ? raw.authorized : []).filter((u) => typeof u === "string").slice(0, 60),
    enabled: raw.enabled !== false, homebrew: raw.homebrew === true, perfect: raw.kind === "darkCube" && raw.perfect === true,
    started: { worldTime: num(raw.started?.worldTime), combatId: str(raw.started?.combatId, 40), round: num(raw.started?.round) },
    expiresAt: raw.expiresAt == null ? null : num(raw.expiresAt, null), regionId: str(raw.regionId, 40), linkedDomain: str(raw.linkedDomain),
    vows: (Array.isArray(raw.vows) ? raw.vows : []).filter((v) => v && typeof v.vowId === "string").slice(0, 10),
    log: (Array.isArray(raw.log) ? raw.log : []).slice(-BARRIER_KEEP_LOG), events: (Array.isArray(raw.events) ? raw.events : []).filter((x) => typeof x === "string").slice(-100),
    endReason: str(raw.endReason, 40), origin: str(raw.origin, 40), usage: str(raw.usage, 40)
  };
}
export function readBarrierRegistry(scene, ID = "jjk5e") {
  const raw = scene?.flags?.[ID]?.[BARRIER_FLAG];
  const reg = emptyBarrierRegistry();
  for (const [id, e] of Object.entries(raw?.entries ?? {})) { const c = cleanBarrier(e, id); if (c) reg.entries[id] = c; }
  return reg;
}
export function activeBarriers(reg) { return Object.values(reg?.entries ?? {}).filter((b) => b.state === "active"); }
/** Keep every active barrier and only the newest ended ones. */
export function pruneBarrierRegistry(reg) {
  const ended = Object.values(reg.entries).filter((b) => b.state !== "active").sort((a, b) => (b.started.worldTime || 0) - (a.started.worldTime || 0));
  for (const b of ended.slice(BARRIER_KEEP_ENDED)) delete reg.entries[b.id];
  return reg;
}
export function barrierLog(b, entry) { return [...(b.log ?? []).slice(-(BARRIER_KEEP_LOG - 1)), entry]; }

/* ------------------------------------------------------------------ damage, destruction, lifecycle */

/**
 * Resolve damage to a barrier. Immunity → 0; resistance halves (rounded down); vulnerability doubles; resistance and
 * vulnerability together cancel. A request id applied twice changes nothing (two clients, a retry, a double click).
 * Destruction happens on the transition to 0 HP only, so it resolves once.
 */
export function resolveBarrierDamage(b, { amount, type = "", eventId, outside = false }) {
  if (!b || b.state !== "active") return { barrier: b, applied: 0, destroyed: false, duplicate: false, ignored: "inactive" };
  if (typeof eventId !== "string" || !eventId || eventId.length > 120) return { barrier: b, applied: 0, destroyed: false, ignored: "noEvent" };
  if ((b.events ?? []).includes(eventId)) return { barrier: b, applied: 0, destroyed: false, duplicate: true };
  const profile = BARRIER_PROFILES[b.kind] ?? BARRIER_PROFILES.custom;
  if (!profile.attackable) return { barrier: b, applied: 0, destroyed: false, ignored: "zone" };
  let dmg = Math.max(0, Math.floor(Number(amount) || 0));
  const t = BARRIER_DAMAGE_TYPES.includes(type) ? type : "";
  const immune = new Set([...(profile.immune ?? []), ...(b.immune ?? [])]);
  if (t && immune.has(t)) dmg = 0;
  else {
    // Flat reduction (Black Box Reinforcement: Toughness) comes before resistance and vulnerability.
    dmg = Math.max(0, dmg - (Number(b.reduce) || 0));
    const r = b.perfect === true || (outside && b.resistOutside === true) || (t && (b.resist ?? []).includes(t)), v = t && (b.vuln ?? []).includes(t);
    if (r && !v) dmg = Math.floor(dmg / 2);
    else if (v && !r) dmg *= 2;
  }
  const hp = Math.max(0, b.hp - dmg);
  const destroyed = b.hp > 0 && hp === 0;
  const next = { ...b, hp, events: [...(b.events ?? []).slice(-99), eventId],
    log: barrierLog(b, { at: Date.now(), kind: "damage", amount: dmg, type: t, eventId }) };
  if (destroyed) Object.assign(next, { state: "destroyed", endReason: "destroyed" });
  return { barrier: next, applied: dmg, destroyed, duplicate: false };
}
export function endBarrier(b, reason) {
  if (!b || b.state !== "active") return null;
  const state = reason === "expired" ? "expired" : reason === "destroyed" ? "destroyed" : "closed";
  return { ...b, state, endReason: reason, log: barrierLog(b, { at: Date.now(), kind: "end", reason }) };
}
/** Expired by world time (seconds) — combat rounds advance world time in Foundry, so one clock serves both. */
export function expiredBarriers(reg, worldTime) {
  return activeBarriers(reg).filter((b) => b.expiresAt != null && Number(worldTime) >= b.expiresAt);
}

/* ------------------------------------------------------------------ Barrier Intruder */

/**
 * V.6 Barrier Intruder (18+ CE score): from outside, an action and a CE check against the creator's CE save DC lets
 * the creature enter (the creator learns of it). From inside, a success lets it change who may enter or leave.
 */
export function intruderOutcome({ total, dc, inside }) {
  const ok = Number.isFinite(Number(total)) && Number(total) >= Number(dc);
  return { success: ok, mode: inside ? "alter" : "enter" };
}
/** Changes an Intruder (or the owner) may make: add/remove access selectors. Everything else stays GM-only. */
export function alterBarrier(b, change) {
  const dir = change?.direction === "exit" ? "exit" : "enter";
  const list = change?.list === "deny" ? "deny" : "allow";
  const sel = cleanBarrierSelector(change?.selector);
  if (!sel || !["add", "remove"].includes(change?.op)) return null;
  const rules = cleanAccessRules(b.rules);
  const key = JSON.stringify(sel);
  const cur = rules[dir][list].filter((s) => JSON.stringify(s) !== key);
  rules[dir][list] = change.op === "add" ? [...cur, sel] : cur;
  return { ...b, rules };
}

/* ------------------------------------------------------------------ binding vows */

/**
 * The vow engine decides which modifiers a vow grants (terms of type "barrier"); this engine only applies them.
 * term: { type: "barrier", field: "hp"|"ac"|"radius"|"minutes", value: integer }. Removing a vow subtracts exactly
 * what it added, recorded on the barrier.
 */
const BARRIER_VOW_FIELDS = new Set(["hp", "ac", "radius", "minutes"]);
export function applyBarrierVow(b, vowId, terms) {
  if (!b || typeof vowId !== "string" || (b.vows ?? []).some((v) => v.vowId === vowId)) return b;
  const mods = (terms ?? []).filter((x) => x?.type === "barrier" && BARRIER_VOW_FIELDS.has(x.field) && Number.isSafeInteger(Number(x.value)) && Math.abs(Number(x.value)) <= 1000)
    .map((x) => ({ field: x.field, value: Number(x.value) }));
  if (!mods.length) return b;
  const next = { ...b, vows: [...(b.vows ?? []), { vowId, mods }] };
  for (const m of mods) shiftBarrier(next, m.field, m.value);
  return next;
}
export function removeBarrierVow(b, vowId) {
  const entry = (b?.vows ?? []).find((v) => v.vowId === vowId);
  if (!entry) return b;
  const next = { ...b, vows: b.vows.filter((v) => v.vowId !== vowId) };
  for (const m of entry.mods) shiftBarrier(next, m.field, -m.value);
  return next;
}
function shiftBarrier(b, field, d) {
  if (field === "hp") { b.max = Math.max(1, b.max + d); b.hp = Math.max(0, Math.min(b.max, b.hp + d)); }
  else if (field === "ac") b.ac = Math.max(1, b.ac + d);
  else if (field === "radius") b.radius = Math.max(5, b.radius + d);
  else if (field === "minutes" && b.expiresAt != null) b.expiresAt += d * 60;
}

/* ------------------------------------------------------------------ Simple Domain (shared absorption) */

/**
 * V.6: "If multiple creatures are within a single Simple Domain and are targeted by a damaging area effect, it takes
 * the damage once." Targets roll and save separately, so the barrier takes the largest share once. Call once per
 * target in any order: `shared` is { damage, absorbed } so far for this barrier and effect; `absorbedNow` is what the
 * barrier really took for the extra amount (min of its hit points). Returns the amount to ask the barrier to absorb
 * now (`ask`, 0 if this share is not larger) and, once applied, the overflow for this target.
 */
export function simpleDomainAsk(shared, value) {
  const s = shared ?? { damage: 0, absorbed: 0 };
  const v = Math.max(0, Math.floor(Number(value) || 0));
  return v > s.damage ? v - s.damage : 0;
}
export function simpleDomainAfter(shared, value, absorbedNow = 0) {
  const s = { ...(shared ?? { damage: 0, absorbed: 0 }) };
  const v = Math.max(0, Math.floor(Number(value) || 0));
  if (v > s.damage) { s.absorbed += Math.max(0, Math.floor(Number(absorbedNow) || 0)); s.damage = v; }
  return { shared: s, overflow: Math.max(0, v - s.absorbed) };
}

/* ------------------------------------------------------------------ Incomplete Domain enclosure */

/**
 * V.6 (Incomplete Domains, Shortcuts): an incomplete domain can be closed with the structures around it (a room).
 * Is a centre enclosed by movement-blocking walls within the radius? Casts `rays` rays and checks that each one hits a
 * wall segment before `radiusPx`. walls: [[x1, y1, x2, y2], ...] (only walls that block movement). Pure, tested.
 */
export function wallEnclosure(center, radiusPx, walls, rays = 48) {
  let open = 0, far = 0;
  for (let i = 0; i < rays; i++) {
    const ang = (2 * Math.PI * i) / rays, dx = Math.cos(ang), dy = Math.sin(ang);
    let best = Infinity;
    for (const [x1, y1, x2, y2] of walls ?? []) {
      const ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((x1 - center.x) * ey - (y1 - center.y) * ex) / den;
      const u = ((x1 - center.x) * dy - (y1 - center.y) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
    }
    if (!(best <= radiusPx)) open++; else far = Math.max(far, best);
  }
  return { enclosed: open === 0, open, reach: far };
}
/** Object stats for the structure (DMG "Statistics for Objects": AC by material; a Large resilient object has 27 HP). */
export const ENCLOSURE_MATERIALS = { wood: { ac: 15, hp: 27 }, stone: { ac: 17, hp: 27 }, iron: { ac: 19, hp: 27 }, glass: { ac: 13, hp: 5 } };

/* ------------------------------------------------------------------ diagnostics */

export function diagnoseBarriers(reg, { sceneId, ownerExists = () => true, regionExists = () => true, worldTime = 0 } = {}) {
  const issues = [];
  for (const b of Object.values(reg?.entries ?? {})) {
    if (b.state !== "active") continue;
    // A Pure Barrier may belong to an NPC that is not in the world (Tengen): the GM holds it.
    if (b.kind !== "pureBarrier" && (!b.ownerUuid || !ownerExists(b.ownerUuid))) issues.push({ kind: "noOwner", barrier: b });
    if (b.sceneId && sceneId && b.sceneId !== sceneId) issues.push({ kind: "wrongScene", barrier: b });
    if (b.regionId && !regionExists(b.regionId)) issues.push({ kind: "noRegion", barrier: b });
    if (BARRIER_PROFILES[b.kind]?.attackable && b.hp <= 0) issues.push({ kind: "destroyedActive", barrier: b });
    if (b.expiresAt != null && worldTime >= b.expiresAt) issues.push({ kind: "expiredActive", barrier: b });
  }
  return issues;
}
