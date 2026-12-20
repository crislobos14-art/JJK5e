/**
 * Sealed Ink 2.0 — technique list helpers: availability reasons, ordering and recently used abilities.
 *
 * Pure presentation. The reason comes from the engine (combatInteractionActivity returns `reason`, the first gate that
 * refused the use); this file only names it. Ordering never changes which abilities exist or what they cost.
 */
const ID = "jjk5e";
export const RECENT_LIMIT = 6;

/** Engine gate → icon. The text lives in lang/*.json (JJK5E.SealedInk2.Reason.<key> and .<key>Detail). */
export const REASONS = Object.freeze({
  rct: "fa-solid fa-heart-pulse",
  pending: "fa-solid fa-clock",
  incapacitated: "fa-solid fa-bed",
  burnout: "fa-solid fa-fire-flame-curved",
  amplification: "fa-solid fa-shield",
  followUp: "fa-solid fa-link",
  turnLimit: "fa-solid fa-hourglass-end",
  invalid: "fa-solid fa-sliders",
  vow: "fa-solid fa-handshake",
  restriction: "fa-solid fa-ban",
  energy: "fa-solid fa-battery-empty",
  actionUsed: "fa-solid fa-hourglass-end",
  reactionUsed: "fa-solid fa-rotate-left",
  requirement: "fa-solid fa-puzzle-piece",
  level: "fa-solid fa-stairs",
  uses: "fa-solid fa-ban",
  effect: "fa-solid fa-triangle-exclamation",
  inspiration: "fa-solid fa-star-half-stroke",
  fusion: "fa-solid fa-people-arrows",
  pachinko: "fa-solid fa-dice",
  goldenWeek: "fa-solid fa-calendar-xmark",
  detector: "fa-solid fa-satellite-dish",
  domain: "fa-solid fa-dharmachakra",
  summon: "fa-solid fa-paw",
  unknown: "fa-solid fa-lock"
});

export function reasonInfo(row, i18n = globalThis.game?.i18n) {
  if (!row || row.allowed) return null;
  const key = REASONS[row.reason] ? row.reason : "unknown";
  const base = `JJK5E.SealedInk2.Reason.${key}`;
  return { key, icon: REASONS[key], label: i18n?.localize?.(base) ?? base, detail: i18n?.localize?.(`${base}Detail`) ?? base };
}

const ACTION_ORDER = { action: 0, bonus: 1, reaction: 2, free: 3, full: 4, other: 5 };
const num = (n) => (n == null || n === "" || !Number.isFinite(Number(n)) ? Infinity : Number(n));

/**
 * Order rows. `mode`: level | name | cost | action | custom. Custom puts favourites first, then the order the player set
 * in the workspace (`order`: list of "itemId/activityId"), then level. Ties always fall back to level, then name, so the
 * result is stable between renders.
 */
export function sortRows(rows, mode = "level", { favorites = new Set(), order = [] } = {}) {
  const position = new Map(order.map((key, i) => [key, i]));
  const name = (r) => String(r.name === r.itemName ? r.name : `${r.itemName} ${r.name}`);
  const byLevel = (a, b) => (num(a.level) - num(b.level)) || name(a).localeCompare(name(b));
  const compare = {
    level: byLevel,
    name: (a, b) => name(a).localeCompare(name(b)) || byLevel(a, b),
    cost: (a, b) => (num(a.cost) - num(b.cost)) || byLevel(a, b),
    action: (a, b) => ((ACTION_ORDER[a.kind] ?? 9) - (ACTION_ORDER[b.kind] ?? 9)) || byLevel(a, b),
    custom: (a, b) => (Number(favorites.has(rowKey(b))) - Number(favorites.has(rowKey(a))))
      || (num(position.get(rowKey(a))) - num(position.get(rowKey(b)))) || byLevel(a, b)
  }[mode] ?? byLevel;
  return [...rows].sort(compare);
}

export const rowKey = (row) => `${row.itemId}/${row.id}`;

/* ---- recently used (client setting, per actor, newest first) ---- */

function recentStore(settings) {
  try { return settings?.get?.(ID, "sealedRecent") ?? {}; } catch { return {}; }
}

export function recentKeys(actorUuid, settings = globalThis.game?.settings) {
  const list = recentStore(settings)?.[actorUuid];
  return Array.isArray(list) ? list.slice(0, RECENT_LIMIT) : [];
}

/** Remember a use. Called after the activity really ran; cancelled dialogs record nothing. */
export async function recordRecent(actorUuid, row, settings = globalThis.game?.settings) {
  if (!actorUuid || !row?.itemId || !row?.id || !settings?.set) return [];
  const store = { ...recentStore(settings) };
  const key = rowKey(row);
  store[actorUuid] = [key, ...(store[actorUuid] ?? []).filter((k) => k !== key)].slice(0, RECENT_LIMIT);
  // Keep the store small: at most 40 actors, dropping the oldest entries.
  const actors = Object.keys(store);
  for (const stale of actors.slice(0, Math.max(0, actors.length - 40))) if (stale !== actorUuid) delete store[stale];
  await settings.set(ID, "sealedRecent", store);
  return store[actorUuid];
}

export function registerSpellbookSettings(settings = globalThis.game?.settings) {
  settings.register(ID, "sealedRecent", { scope: "client", config: false, type: Object, default: {} });
}

if (globalThis.Hooks) globalThis.Hooks.once("init", () => registerSpellbookSettings());

/**
 * Read-only preview of a use: what the row and the activity already say, plus the current targets. Never runs the
 * activity, never reserves or spends CE, never resolves formulas that need a roll (those stay as written).
 * Returns [label, value] pairs; labels are i18n keys under JJK5E.SealedInk2.Preview.
 */
export function previewLines(actor, row, { targets = globalThis.game?.user?.targets } = {}) {
  if (!actor || !row) return [];
  const item = actor.items?.get?.(row.itemId) ?? Array.from(actor.items ?? []).find((i) => i.id === row.itemId);
  const acts = item?.system?.activities;
  const activity = acts?.get?.(row.id) ?? (acts && !acts.get ? acts[row.id] : null);
  const lines = [];
  if (row.cost != null) lines.push(["Cost", `${row.cost}${row.variable ? "+" : ""} ${row.energy === "reverseCE" ? "RCE" : "CE"}`]);
  if (row.variable) lines.push(["Scaling", "ScalingValue"]);
  const types = new Set();
  for (const part of activity?.damage?.parts ?? []) for (const type of part.types ?? []) types.add(type);
  if (activity?.healing?.types) for (const type of activity.healing.types) types.add(type);
  if (types.size) lines.push(["Damage", [...types].join(", ")]);
  const saves = Array.isArray(row.saves) ? row.saves : [];
  if (saves.length) lines.push(["Save", saves.map((s) => s.toUpperCase()).join("/") + (row.dc ? ` · DC ${row.dc}` : "")]);
  if (row.range) lines.push(["Range", String(row.range)]);
  if (row.area) lines.push(["Area", String(row.area)]);
  const names = Array.from(targets ?? [], (t) => t?.name ?? t?.document?.name).filter(Boolean);
  lines.push(["Targets", names.length ? names.join(", ") : "TargetsNone"]);
  if (!row.allowed && row.reason) lines.push(["Blocked", `Reason.${row.reason}`]);
  return lines;
}
