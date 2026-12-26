/**
 * JJK5e — one record per use (3.32): what a use took, so undoing it returns exactly that and nothing a later use took.
 * Pure functions. The records live in flags.jjk5e.operations (the last ones only); jjk5e-limit-wiring.mjs writes them.
 *   { ce, item, activity, message, at, turn, limits: [key], extra, trackers: [{ id, from, to }], acted: { key, add, set }, reaction }
 */
export const OPERATIONS_KEPT = 8;
const COUNTERS = ["attacks", "actionsSpent", "bonusesSpent", "receipts", "extraActions", "rctFree"], SWITCHES = ["action", "bonus", "free", "haste", "full"];

/** What one use changed on the turn's state. */
export function turnDelta(before, after) {
  if (!before || !after || before.key !== after.key) return null;
  const add = {}, set = {};
  for (const k of COUNTERS) { const n = (Number(after[k]) || 0) - (Number(before[k]) || 0); if (n) add[k] = n; }
  for (const k of SWITCHES) if (!!after[k] !== !!before[k]) set[k] = !!before[k];
  return Object.keys(add).length || Object.keys(set).length ? { key: after.key, add, set } : null;
}
/** Take that change back. A switch stays on while another use still explains it (a second attack, a second bonus action). */
export function undoTurn(state, delta) {
  if (!delta || state?.key !== delta.key) return null;
  const out = { ...state };
  for (const [k, n] of Object.entries(delta.add ?? {})) out[k] = Math.max(0, (Number(out[k]) || 0) - n);
  const still = { action: (Number(out.actionsSpent) || 0) > 0, bonus: (Number(out.bonusesSpent) || 0) > 0 };
  for (const [k, was] of Object.entries(delta.set ?? {})) out[k] = was || !!still[k];
  // An attack action opened by this use, with later attacks inside it, is still spent.
  if (Number(out.attacks) > 0 && state.actionBy === "attack") { out.action = true; out.actionsSpent = Math.max(1, Number(out.actionsSpent) || 0); }
  else if (!out.action) delete out.actionBy;
  return out;
}
/** Two clients on one actor: keep whatever either of them has spent this turn. */
export function mergeTurn(mine, theirs) {
  if (!theirs || mine?.key !== theirs.key) return mine;
  const out = { ...mine };
  for (const k of COUNTERS) if (!["extraActions", "rctFree"].includes(k) || mine[k] || theirs[k]) out[k] = Math.max(Number(mine[k]) || 0, Number(theirs[k]) || 0);
  for (const k of [...SWITCHES, "moved", "lockMovement"]) out[k] = !!mine[k] || !!theirs[k];
  out.actionBy = mine.actionBy ?? theirs.actionBy;
  return out;
}
/** Give back one use of each limit it took, only in the turn or round where it was counted. */
export function limitUndo(used, limits = []) {
  const out = { ...used };
  for (const { key, at } of limits) {
    if (out[key]?.at !== at) continue;
    if (out[key].n > 1) out[key] = { ...out[key], n: out[key].n - 1 };
    else delete out[key];
  }
  return out;
}
/** A counter moves back by what this use changed, on top of any later change. */
export const trackerUndo = (current, { from, to }) => Math.max(0, (Number(current) || 0) + (Number(from) || 0) - (Number(to) || 0));

export const operationAdd = (list, op) => [...(Array.isArray(list) ? list : []).filter((o) => o.ce !== op.ce), op].slice(-OPERATIONS_KEPT);
export const operationOf = (list, ce) => (Array.isArray(list) ? list : []).find((op) => ce && op.ce === ce) ?? null;
