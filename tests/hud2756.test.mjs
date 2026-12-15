import test from "node:test";
import assert from "node:assert/strict";

const handlers = new Map();
function register(name, fn) {
  if (!handlers.has(name)) handlers.set(name, []);
  handlers.get(name).push(fn);
}
globalThis.Hooks = { once: register, on: register };
const api = { findPool: () => ({}), poolValue: () => 1, poolMax: () => 10, ceMeterState: () => ({ reserved: -2 }) };
globalThis.game = {
  system: { id: "dnd5e" }, combat: { round: 4 },
  settings: { get: (_, key) => key === "sealedLowCE" ? 0 : true },
  modules: new Map([["jjk5e", { api }], ["combat-tracker-dock", { active: true }]])
};
const { roundsLeft, ceStatus, hudChanged } = await import("../scripts/jjk-combat-ce.mjs");
await import("../scripts/jjk-bridges.mjs");

test("missing remaining time falls back to rounds, preserving explicit zero", () => {
  const duration = { rounds: 5, startRound: 2, remaining: null };
  assert.equal(roundsLeft({ duration }), 3);
  assert.equal(roundsLeft({ duration }, { round: null }), 5);
  duration.remaining = 0;
  assert.equal(roundsLeft({ duration }), 0);
});

test("suppressed and expired effects stay off CE meters and legacy burnout counts down", () => {
  const state = ceStatus({ effects: [
    { flags: { jjk5e: { zone: true } }, isSuppressed: true },
    { flags: { jjk5e: { kind: "domain" } }, duration: { expired: true } },
    { flags: { jjk5e: { burnout: true } }, duration: { rounds: 2 } }
  ] });
  assert.equal(state.low, false);
  assert.equal(state.reserved, 0);
  assert.equal(state.zone, false);
  assert.equal(state.domainRounds, null);
  assert.equal(state.burnoutRounds, 2);
});

test("HUD change filters accept nested and dotted updates without matching other keys", () => {
  assert.ok(hudChanged({ system: { uses: { spent: 2 } } }, "system.uses"));
  assert.ok(hudChanged({ "system.uses.spent": 0 }, "system.uses"));
  assert.equal(hudChanged({ "flags.jjk5extra.test": 1 }, "flags.jjk5e"), false);
});

test("Carousel refreshes hidden portraits safely on pool, effect, round and flag changes", () => {
  const actor = { documentName: "Actor", uuid: "Actor.a" };
  const pool = { parent: actor, flags: { jjk5e: { cePool: true } } };
  const effect = { parent: actor, flags: { jjk5e: { zone: true } } };
  let removed = 0;
  game.combat.combatants = new Map([["a", { actor, hidden: true }]]);
  const frames = [];
  globalThis.requestAnimationFrame = fn => frames.push(fn);
  const flush = () => { for (const fn of frames.splice(0)) fn(); };
  globalThis.document = { querySelectorAll: selector => selector.includes(".combatant-portrait") ? [{
    dataset: { combatantId: "a" }, querySelector: sel => sel.includes("countdown") ? null : ({ remove: () => removed++ })
  }] : [] };
  function emit(name, ...args) { for (const fn of handlers.get(name) ?? []) fn(...args); }
  emit("ready");
  emit("createItem", pool);
  emit("updateActiveEffect", effect, { disabled: true });
  emit("updateActor", actor, { "flags.jjk5e.reducedOutput": 0 });
  emit("updateCombat", game.combat, { round: 5 });
  emit("deleteItem", pool);
  flush();
  assert.equal(removed, 1);
  emit("updateCombat", game.combat, { round: 6 });
  emit("updateActor", actor, { name: "another" });
  flush();
  assert.equal(removed, 1);
  emit("jjk5eRefreshMeters");
  flush();
  assert.equal(removed, 2);
});
