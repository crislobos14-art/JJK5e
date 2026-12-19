import assert from "node:assert/strict";
import test from "node:test";

const hooks = new Map();
globalThis.Hooks = { once() {}, on(event, fn) { hooks.set(event, fn); } };
globalThis.game = { user: { targets: new Set() }, settings: { get: () => true }, modules: new Map() };
const { activeEffectsOf } = await import("../scripts/jjk-midi-native.mjs");
function actorWith(...flags) {
  return { appliedEffects: [{ changes: flags.map(name => ({ key: "flags.midi-qol." + name, value: "1" })) }] };
}

test("native compatibility ignores expired, disabled and suppressed effects", () => {
  const live = { name: "live" };
  assert.deepEqual(activeEffectsOf({ appliedEffects: [live, { disabled: true }, { isSuppressed: true },
    { duration: { expired: true } }, { isExpired: true }] }), [live]);
});

test("native fallback recognizes structured attack classifications and leaves Midi rolls alone", () => {
  const roll = hooks.get("dnd5e.preRollD20TestV2");
  for (const [value, classification, code] of [["melee", "weapon", "mwak"], ["melee", "unarmed", "mwak"],
    ["melee", "spell", "msak"], ["ranged", "weapon", "rwak"], ["ranged", "spell", "rsak"]]) {
    const actor = actorWith("advantage.attack." + code);
    const config = { hookNames: ["attack"], subject: { actor, attack: { type: { value, classification } } } };
    roll(config);
    assert.equal(config.advantage, true, code);
    game.modules.set("midi-qol", { active: true });
    try {
      const midi = { ...config, advantage: false };
      roll(midi);
      assert.equal(midi.advantage, false);
    } finally { game.modules.clear(); }
  }
});

test("critical and maximum damage effects leave healing and temporary HP alone", () => {
  const actor = actorWith("critical.all", "max.damage.all");
  for (const type of ["healing", "temphp"]) {
    const config = { subject: { actor }, rolls: [{ parts: ["2d8"], options: { types: new Set([type]) } }] };
    hooks.get("dnd5e.preRollDamageV2")(config);
    assert.equal(config.rolls[0].parts[0], "2d8");
    assert.ok(!config.isCritical);
  }
  const hit = { subject: { actor }, rolls: [{ parts: ["2d8"], options: { type: "fire" } }] };
  hooks.get("dnd5e.preRollDamageV2")(hit);
  assert.equal(hit.rolls[0].parts[0], "16");
  assert.ok(hit.isCritical);
});
