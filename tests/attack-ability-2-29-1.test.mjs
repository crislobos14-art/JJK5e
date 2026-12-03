// 2.29.1: Dexterity / CE ability for attacks granted by class features and feats.
import assert from "node:assert/strict";
import test from "node:test";
import { attackAbilityExtras, scoutWeapon } from "../scripts/jjk5e-character-tools.mjs";

test("Heavenly Restriction Martial Arts: Dex for unarmed strikes and martial weapons only", () => {
  const base = { features: ["Martial Arts"], classes: ["heavenly-restriction"] };
  assert.deepEqual(attackAbilityExtras({ ...base, unarmed: true }), ["dex"]);
  assert.deepEqual(attackAbilityExtras({ ...base, weapon: { type: "martialM" } }), ["dex"]);
  assert.deepEqual(attackAbilityExtras({ ...base, weapon: { type: "simpleM" } }), []);
});

test("Scout Quick Strikes and Shikigami Martial Arts: shortswords and light simple melee weapons", () => {
  assert.equal(scoutWeapon({ type: "martialM", baseItem: "shortsword" }), true);
  assert.equal(scoutWeapon({ type: "simpleM", properties: ["hvy"] }), false);
  assert.equal(scoutWeapon({ type: "simpleM", properties: ["two"] }), false);
  assert.deepEqual(attackAbilityExtras({ features: ["Quick Strikes"], weapon: { type: "simpleM" } }), ["dex"]);
  assert.deepEqual(attackAbilityExtras({ features: ["Martial Arts"], classes: ["shikigami-user"], weapon: { type: "martialM" } }), []);
  assert.deepEqual(attackAbilityExtras({ features: ["Martial Arts"], classes: ["shikigami-user"], weapon: { type: "martialM", baseItem: "shortsword" } }), ["dex"]);
});

test("Warrior and Juggernaut stay Strength; CE feats add the CE ability", () => {
  assert.deepEqual(attackAbilityExtras({ features: ["Fighting Style"], classes: ["warrior"], unarmed: true }), []);
  assert.deepEqual(attackAbilityExtras({ features: ["Cursed Imbuement"], ceAbility: "wis", weapon: { type: "martialM" }, proficient: true }), ["wis"]);
  assert.deepEqual(attackAbilityExtras({ features: ["Cursed Imbuement"], ceAbility: "wis", weapon: { type: "martialM" }, proficient: false }), []);
  assert.deepEqual(attackAbilityExtras({ features: ["Curse Enhanced Body"], ceAbility: "cha", unarmed: true }), ["cha"]);
  assert.deepEqual(attackAbilityExtras({ features: ["Curse Enhanced Body"], ceAbility: "cha", weapon: { type: "simpleM" } }), []);
});
