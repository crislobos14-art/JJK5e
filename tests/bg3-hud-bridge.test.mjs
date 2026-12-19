// 2.85.0 · BG3 Inspired HUD bridge: ADV/DIS buttons and Bonus/Reaction filters on dnd5e 6.
import test from "node:test";
import assert from "node:assert/strict";
import { bg3MidiSpent, bg3BridgeNeeded, bg3RollActor as rollActor, bg3ApplyHudState as applyHudState, registerBG3Bridge } from "../scripts/jjk5e-bg3-bridge.mjs";

const game = (system = "6.1.0", active = true) => ({ system: { id: "dnd5e", version: system },
  modules: new Map([["bg3-hud-dnd5e", { active }]]) });

test("the bridge runs only with the dnd5e adapter active on dnd5e 6 or later", () => {
  assert.equal(bg3BridgeNeeded(game("6.1.0")), true);
  assert.equal(bg3BridgeNeeded(game("5.3.0")), false, "dnd5e 5 still has the HUD's own path");
  assert.equal(bg3BridgeNeeded(game("6.1.0", false)), false);
});

test("roll actor from an activity, an actor or a Midi-QOL workflow", () => {
  const actor = { documentName: "Actor", uuid: "Actor.a" };
  assert.equal(rollActor({ subject: actor }), actor);
  assert.equal(rollActor({ subject: { actor } }), actor);
  assert.equal(rollActor({ workflow: { actor } }), actor);
});

test("ADV/DIS state replaces the other mode", () => {
  const config = { advantage: false, disadvantage: true };
  assert.equal(applyHudState(config, "advBtn"), true);
  assert.deepEqual(config, { advantage: true, disadvantage: false });
  assert.equal(applyHudState(config, undefined), false);
});

function harness({ state = "advBtn", once = true, turn = { active: true, bonus: true, reaction: false } } = {}) {
  const hooks = new Map();
  globalThis.Hooks = { on: (name, fn) => hooks.set(name, [...(hooks.get(name) ?? []), fn]), once: () => {} };
  globalThis.game = game();
  const flags = { advState: state, advOnce: once };
  const actor = { documentName: "Actor", uuid: "Actor.a", isOwner: true, getFlag: (_scope, key) => flags[key],
    unsetFlag: async (_scope, key) => { delete flags[key]; } };
  const bonus = { data: { id: "bonus" } }, reaction = { data: { id: "reaction" } }, action = { data: { id: "action" } };
  const filters = { actor, _used: [reaction], get used() { return this._used; },
    set used(button) { this._used = this._used.includes(button) ? this._used.filter(b => b !== button) : [...this._used, button]; },
    getAllFilterButtons: () => [action, bonus, reaction] };
  globalThis.ui = { BG3HUD_APP: { currentActor: actor, components: { filters } } };
  const bridge = registerBG3Bridge({ turnState: () => turn, enabled: () => true });
  return { hooks, flags, actor, filters, bonus, reaction, bridge };
}

test("a HUD ADV state turns a roll of the HUD's actor into advantage once", async () => {
  const { hooks, flags, actor } = harness();
  const config = { subject: { actor } };
  for (const fn of hooks.get("dnd5e.preRollAttackV2")) fn(config);
  assert.equal(config.advantage, true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(flags.advState, undefined, "once: cleared after the roll");
  const other = { subject: { actor: { uuid: "Actor.b" } } };
  for (const fn of hooks.get("dnd5e.preRollAttackV2")) fn(other);
  assert.equal(other.advantage, undefined, "another actor's roll is left alone");
});

test("the Bonus and Reaction filters follow the turn state", () => {
  const { filters, bonus, reaction, bridge } = harness();
  bridge.sync();
  assert.ok(filters.used.includes(bonus));
  assert.ok(!filters.used.includes(reaction));
  bridge.sync();
  assert.ok(filters.used.includes(bonus), "a second sync does not toggle it back");
});

test("Midi-QOL action counts mark the filters even when JJK5e has not recorded the use", () => {
  assert.deepEqual(bg3MidiSpent({ getFlag: () => ({ bonusActionsUsed: 1, bonusActionsMax: 1, reactionsUsed: 0, reactionsMax: 1 }) }),
    { bonus: true, reaction: false });
  assert.deepEqual(bg3MidiSpent({ getFlag: () => ({ bonusActionsUsed: 1, bonusActionsMax: 2 }) }), { bonus: false, reaction: false });
  const { filters, reaction, actor, bridge } = harness({ turn: { active: true, bonus: false, reaction: false } });
  actor.getFlag = (scope, key) => (scope === "midi-qol" && key === "actions" ? { reactionsUsed: 1, reactionsMax: 1 } : undefined);
  filters._used = [];
  bridge.sync();
  assert.ok(filters.used.includes(reaction));
});

test("a pending ADV once clear cannot grant a second roll advantage", async () => {
  const { actor, bridge } = harness();
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  ui.BG3HUD_APP.components.situationalBonuses = { clearState: () => pending };
  const first = { subject: actor }, second = { subject: actor };
  bridge.onRoll(first);
  bridge.onRoll(second);
  finish();
  await pending;
  assert.equal(first.advantage, true);
  assert.equal(second.advantage, undefined);
});

test("filters work without an installed Midi-QOL flag scope", () => {
  const { actor, filters, bonus, bridge } = harness();
  actor.getFlag = () => { throw new Error("Invalid scope midi-qol"); };
  bridge.sync();
  assert.ok(filters.used.includes(bonus));
});

test("disabling Midi clears stale action counts in BG3 without removing JJK turn state", () => {
  const { actor, filters, bonus, reaction, bridge } = harness();
  globalThis.game.modules.set("midi-qol", { active: false });
  actor.flags = { "midi-qol": { actions: { reactionsUsed: 1 } } };
  bridge.sync();
  assert.ok(filters.used.includes(bonus));
  assert.ok(!filters.used.includes(reaction));
});
