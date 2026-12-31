// JJK 5e without Midi-QOL: the compendium's Midi flags applied to native dnd5e rolls.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { midiFlagState, d20Plan, applyDamageReduction, flagOn, activeEffectsOf, scaleDamage, superSaverFactor, maximizeFormula } from "../scripts/jjk-midi-native.mjs";

const fx = (...changes) => ({ changes: changes.map(([key, value]) => ({ key, value, mode: 0 })) });

test("flag values: on, off and formulas", () => {
  assert.equal(flagOn("1"), true);
  assert.equal(flagOn("0"), false);
  assert.equal(flagOn(""), false);
  assert.equal(flagOn("floor(min(@details.level, 11) / 11)", () => 0), false);
  assert.equal(flagOn("floor(min(@details.level, 11) / 11)", () => 1), true);
});

test("state collects booleans, sums DR and skips OverTime", () => {
  const s = midiFlagState([
    fx(["flags.midi-qol.advantage.attack.all", "1"], ["flags.midi-qol.OverTime", "turn=end, saveAbility=con"]),
    fx(["flags.midi-qol.DR.all", "2"]), fx(["flags.midi-qol.DR.all", "@prof"]), fx(["system.attributes.ac.bonus", "+2"])
  ], (t) => (t === "@prof" ? 3 : Number(t)));
  assert.deepEqual(s, { "advantage.attack.all": true, "DR.all": 5 });
  // Foundry 14 typed changes live under system.changes.
  assert.deepEqual(midiFlagState([{ system: { changes: [{ key: "flags.midi-qol.critical.all", value: "1", type: "custom" }] } }]), { "critical.all": true });
});

test("d20 plans: own flags, target grants and automatic failure", () => {
  assert.deepEqual(d20Plan("attack", { actionType: "mwak" }, { "advantage.attack.mwak": true }), { advantage: true, disadvantage: false, fail: false });
  assert.equal(d20Plan("attack", { actionType: "rwak" }, { "advantage.attack.mwak": true }).advantage, false);
  assert.equal(d20Plan("attack", { actionType: "rsak" }, {}, [{ "grants.disadvantage.attack.all": true }]).disadvantage, true);
  assert.equal(d20Plan("attack", { actionType: "mwak" }, { "fail.attack.mwak": true }).fail, true);
  assert.equal(d20Plan("save", { ability: "dex" }, { "advantage.ability.save.dex": true }).advantage, true);
  assert.equal(d20Plan("save", { ability: "str" }, { "advantage.ability.save.dex": true }).advantage, false);
  assert.equal(d20Plan("save", { ability: "dex" }, { "fail.ability.save.all": true }).fail, true);
  assert.equal(d20Plan("skill", { ability: "wis", detail: "prc" }, { "disadvantage.skill.prc": true }).disadvantage, true);
  assert.equal(d20Plan("check", { ability: "str" }, { "advantage.ability.check.str": true }).advantage, true);
  assert.equal(d20Plan("death", {}, { "advantage.deathSave": true }).advantage, true);
  assert.equal(d20Plan("death", {}, { "fail.deathSave": true }).fail, true);
  assert.equal(d20Plan("save", { ability: "wis" }, { "advantage.all": true, "disadvantage.all": true }).advantage, true);
});

test("damage reduction cuts damage, never healing, never below 0, and keeps dnd5e's summary", () => {
  const d = Object.assign([{ type: "healing", value: -5 }, { type: "slashing", value: 3 }, { type: "fire", value: 4 }], { amount: 2 });
  applyDamageReduction(d, 5);
  assert.deepEqual(d.map((x) => x.value), [-5, 0, 2]);
  assert.equal(d.amount, -3);
});

test("super saver: none on a success, half on a failure; the summary follows", () => {
  assert.equal(superSaverFactor("success"), 0);
  assert.equal(superSaverFactor("failure"), 0.5);
  assert.equal(superSaverFactor(null), 1);
  const d = Object.assign([{ type: "fire", value: 9 }, { type: "cold", value: 4 }], { amount: 13 });
  scaleDamage(d, 0.5);
  assert.deepEqual(d.map((x) => x.value), [4, 2]);
  assert.equal(d.amount, 6);
});

test("max damage turns dice into their maximum and keeps flavor and bonuses", () => {
  assert.equal(maximizeFormula("2d6 + 1d8[fire] + 3"), "12 + 8[fire] + 3");
  assert.equal(maximizeFormula("d12 + @mod"), "12 + @mod");
  assert.equal(maximizeFormula("4d6kh3"), "18");
  // 3.63: a count in parenthesis is part of the dice.
  assert.equal(maximizeFormula("(@prof)d6 + 2"), "(@prof) * 6 + 2");
  assert.equal(maximizeFormula("2 * (@prof)d6[fire]"), "2 * (@prof) * 6[fire]");
});

test("only applied, active effects count", () => {
  assert.deepEqual(activeEffectsOf({ appliedEffects: [1, 2] }), [1, 2]);
  assert.deepEqual(activeEffectsOf({ effects: [{ disabled: true }, { id: "a" }, { isSuppressed: true }] }), [{ id: "a" }]);
});

test("every Midi flag key in the compendium is handled natively or listed as Midi-only", () => {
  // Since 2.33.1 every Midi flag in the compendium has a native counterpart.
  const handled = /^(superSaver\.\w+|magicResistance\.all|max\.damage\.all|ignoreCover|grants\.disadvantage\.save\.all)$|^(advantage|disadvantage)\.(all|attack\.(all|mwak|rwak|msak|rsak)|(ability\.)?(save|check)\.(all|str|dex|con|int|wis|cha)|skill\.\w+|deathSave)$|^grants\.(advantage|disadvantage)\.attack\.\w+$|^fail\.(attack\.\w+|ability\.save\.\w+|deathSave)$|^(grants\.)?critical\.all$|^DR\.all$|^noDisadvantage\.all$/; // noDisadvantage: Freedom, jjk5e-fate.mjs
  const keys = new Set();
  for (const f of ["techniques", "feats", "features", "items", "classes"]) {
    let docs = [];
    try { docs = JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${f}.json`, import.meta.url), "utf8")).documents; } catch { continue; }
    for (const d of docs) for (const e of d.effects ?? []) for (const c of [...(e.changes ?? []), ...(e.system?.changes ?? [])])
      if (c.key.startsWith("flags.midi-qol.") && !c.key.includes("OverTime")) keys.add(c.key.slice(15));
  }
  // 3.6: tiradas opcionales de Midi-QOL (repetir o sumar una vez por turno). Solo existen con Midi-QOL, que es un módulo requerido.
  const midiOnly = /^optional\.\w+\.(attack\.(fail\.)?all|damage\.(all|mwak|rwak|msak|rsak)|count|label)$/;
  // 3.30: Sharpshooter and Gunner lift penalties that only Midi-QOL applies (cover, long range, a hostile creature within 5 ft).
  const midiPenalty = /^(sharpShooter|ignoreNearbyFoes)$/;
  for (const k of keys) assert.ok(handled.test(k) || midiOnly.test(k) || midiPenalty.test(k), `unhandled ${k}`);
});
