/**
 * One Foundry hook per event for the module's own handlers, run in an explicit order.
 *
 * Foundry runs hooks in the order they were registered, and the module registers some at load time and others at
 * "ready", so which handler ran first used to depend on where the line sat. Here every handler of an event shares
 * one Foundry registration and runs by `priority` (lower first), then by registration order.
 *
 * Semantics match Foundry's: a handler returning `false` stops the rest (Hooks.call); an error in one handler does
 * not stop the others and is rethrown once all have run, so Foundry (or a test) still reports it. Promises are not
 * awaited between handlers, as in Foundry; the returned promise settles when every async handler has.
 */

import { isCopy } from "./jjk5e-base.mjs";

// One registry per Hooks object (in Foundry there is one; tests build a fresh one per world).
const BUSES = new WeakMap();
function registry() {
  const hooks = globalThis.Hooks;
  let bus = BUSES.get(hooks);
  if (!bus) { bus = new Map(); BUSES.set(hooks, bus); }
  return bus;
}

/** Named priorities. Gates (checks that may cancel a use) run before anything that costs or changes state. */
export const HOOK_PRIORITY = Object.freeze({ gate: -100, normal: 0, late: 100 });

export function onHook(event, fn, { priority = HOOK_PRIORITY.normal, label = "", anyUse = false } = {}) {
  const bus = registry();
  let entry = bus.get(event);
  if (!entry) {
    entry = { handlers: [], seq: 0 };
    bus.set(event, entry);
    globalThis.Hooks.on(event, (...args) => dispatchHook(event, entry, args));
  }
  entry.handlers.push({ fn, priority: Number(priority) || 0, seq: entry.seq++, label, anyUse });
  entry.handlers.sort((a, b) => a.priority - b.priority || a.seq - b.seq);
  return fn;
}

export function offHook(event, fn) {
  const entry = registry().get(event);
  if (!entry) return false;
  const before = entry.handlers.length;
  entry.handlers = entry.handlers.filter((h) => h.fn !== fn);
  return entry.handlers.length !== before;
}

/** The handlers of an event in the order they run (for diagnostics and tests). */
export function hookOrder(event) {
  return (registry().get(event)?.handlers ?? []).map(({ priority, seq, label, fn }) => ({ priority, seq, label: label || fn.name || "" }));
}

/**
 * Uses of an activity. Every real one has an id; what another module makes up on the fly may not, and then «the activity of this rule is
 * the one used» compares nothing with nothing and is true: a rule that the item does not have would run. A handler that only looks at the
 * item says `anyUse`.
 */
const USES = new Set(["dnd5e.preUseActivity", "dnd5e.postUseActivity"]);

/** What happens to a copy of a token on another floor happened to its original, which has its own hook call. */
const TOKENS = new Set(["preCreateToken", "createToken", "preUpdateToken", "updateToken", "preDeleteToken", "deleteToken", "moveToken"]);

function dispatchHook(event, entry, args) {
  if (TOKENS.has(event) && isCopy(args[0])) return undefined;
  const nameless = USES.has(event) && !args[0]?.id;
  const handlers = entry.handlers.filter((h) => !nameless || h.anyUse);
  const pending = [];
  let error = null;
  for (const { fn } of handlers) {
    let result;
    try { result = fn(...args); }
    catch (err) {
      // The first error is rethrown once every handler has run; any later one is logged here so none is lost.
      if (error) console.error(`jjk5e | ${event}`, err);
      else error = err;
      continue;
    }
    if (result === false) {
      if (error) console.error(`jjk5e | ${event}`, error);
      return false;
    }
    if (result && typeof result.then === "function") pending.push(result);
  }
  if (error) throw error;
  if (!pending.length) return undefined;
  return Promise.allSettled(pending).then((results) => {
    const rejected = results.find((r) => r.status === "rejected");
    if (rejected) throw rejected.reason;
  });
}
