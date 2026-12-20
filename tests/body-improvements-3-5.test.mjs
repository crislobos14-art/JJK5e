// 3.5: Body Improvements de Heavenly Restriction (JJK 5e V.6), las 21 automatizadas.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { strengthTechniqueAllowance, martialDieStep, martialDieSteps, jumpMultiplier, reactionAttackRule,
  unseenAdvantageCleared, destructiveForceTargets, destructiveForceDamage, isStrengthWeaponAttack } from "../scripts/jjk5e-body.mjs";

const pack = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-class-features.json", import.meta.url), "utf8")).documents;
const item = name => pack.find(d => d.name === name && d.flags?.jjk5e?.bodyCost);
const changes = name => (item(name)?.effects ?? []).flatMap(e => e.changes.map(c => [c.key, c.mode, c.value]));

test("3.5 · las 21 mejoras existen, cuestan puntos de cuerpo y están automatizadas", () => {
  const names = ["Superhuman Might", "Monstrous Might", "Godly Might", "Destructive Force", "Strong Leap", "Strength Technique",
    "Sonic Speed", "Sight Speed", "Light Speed", "Supersonic Reflexes", "Lighting Reflexes", "Hardened Skin", "Iron Skin",
    "Adamantine Skin", "Minor Precognition", "Precognition", "Major Precognition", "Minor Enhanced Senses",
    "Medium Enhanced Senses", "Major Enhanced Senses"];
  for (const n of names) {
    assert.ok(item(n), n);
    assert.equal(item(n).flags.jjk5e.automation, "automated", n);
  }
});

test("3.5 · Might: tamaño para carga y presa, y doble daño a estructuras", () => {
  assert.deepEqual(changes("Superhuman Might"), [["flags.dnd5e.powerfulBuild", 5, "true"], ["flags.jjk5e.sizeBonus", 4, "1"]]);
  assert.deepEqual(changes("Monstrous Might"), [["flags.jjk5e.sizeBonus", 4, "2"], ["system.attributes.encumbrance.multipliers.overall", 1, "2"]]);
  assert.deepEqual(changes("Godly Might"), [["flags.jjk5e.sizeBonus", 4, "3"], ["system.attributes.encumbrance.multipliers.overall", 1, "2"],
    ["flags.jjk5e.objectDamageMultiplier", 4, "2"]]);
});

test("3.5 · dado de artes marciales: un tamaño más por Might, o un dado más si el DJ lo elige", () => {
  assert.equal(martialDieSteps(["Monstrous Might"]), 1);
  assert.equal(martialDieSteps(["Monstrous Might", "Godly Might"]), 2);
  assert.deepEqual(martialDieStep(null, 10, 1), { number: 1, faces: 12 });
  assert.deepEqual(martialDieStep(null, 12, 2), { number: 2, faces: 8 });
  assert.deepEqual(martialDieStep(1, 12, 1), { number: 2, faces: 6 });
  assert.deepEqual(martialDieStep(2, 12, 2), { number: 4, faces: 12 });
  assert.deepEqual(martialDieStep(null, 10, 2, "count"), { number: 3, faces: 10 });
  assert.deepEqual(martialDieStep(null, 10, 0), { number: 1, faces: 10 });
});

test("3.5 · Strong Leap triplica el salto; Strength Technique solo a nivel 2, 5, 11 y 17", () => {
  assert.equal(jumpMultiplier(["Strong Leap"]), 3);
  assert.equal(jumpMultiplier(["Sonic Speed"]), 1);
  assert.deepEqual(strengthTechniqueAllowance(1, 0), { allowed: 0, ok: false });
  assert.deepEqual(strengthTechniqueAllowance(4, 0), { allowed: 1, ok: true });
  assert.deepEqual(strengthTechniqueAllowance(4, 1), { allowed: 1, ok: false });
  assert.deepEqual(strengthTechniqueAllowance(17, 3), { allowed: 4, ok: true });
  assert.deepEqual(strengthTechniqueAllowance(20, 4), { allowed: 4, ok: false });
});

test("3.5 · Sight Speed da desventaja a las reacciones; Light Speed las impide en su turno salvo vista ciega", () => {
  assert.deepEqual(reactionAttackRule({ targetNames: ["Sight Speed"], isReaction: true, targetsTurn: true }), { block: false, disadvantage: true });
  assert.deepEqual(reactionAttackRule({ targetNames: ["Light Speed"], isReaction: true, targetsTurn: true }), { block: true, disadvantage: false });
  assert.deepEqual(reactionAttackRule({ targetNames: ["Light Speed"], isReaction: true, targetsTurn: true, attackerBlindsight: 30 }), { block: false, disadvantage: true });
  assert.deepEqual(reactionAttackRule({ targetNames: ["Light Speed"], isReaction: true, targetsTurn: false }), { block: false, disadvantage: true });
  assert.deepEqual(reactionAttackRule({ targetNames: ["Sight Speed"], isReaction: false, targetsTurn: true }), { block: false, disadvantage: false });
});

test("3.5 · Minor Precognition quita la ventaja solo cuando no ser visto es la única fuente", () => {
  assert.equal(unseenAdvantageCleared({ targetNames: ["Minor Precognition"], attackerUnseen: true, advantageCount: 1 }), true);
  assert.equal(unseenAdvantageCleared({ targetNames: ["Minor Precognition"], attackerUnseen: true, advantageCount: 2 }), false);
  assert.equal(unseenAdvantageCleared({ targetNames: ["Minor Precognition"], attackerUnseen: false, advantageCount: 1 }), false);
  assert.equal(unseenAdvantageCleared({ targetNames: [], attackerUnseen: true, advantageCount: 1 }), false);
});

test("3.5 · Destructive Force: criaturas a 20 pies a las que alcanza la tirada, mitad de daño hacia abajo", () => {
  const c = [{ id: "a", ac: 15, distance: 10 }, { id: "b", ac: 19, distance: 10 }, { id: "c", ac: 10, distance: 25 },
    { id: "t", ac: 5, distance: 0, isTarget: true }, { id: "me", ac: 5, distance: 5, isAttacker: true }, { id: "d", ac: 18, distance: 20 }];
  assert.deepEqual(destructiveForceTargets(c, 18).map(x => x.id), ["a", "d"]);
  assert.equal(destructiveForceDamage(17), 8);
  assert.equal(isStrengthWeaponAttack({ itemType: "weapon", ability: "str" }), true);
  assert.equal(isStrengthWeaponAttack({ itemType: "feat", attackType: "unarmed", ability: "str" }), true);
  assert.equal(isStrengthWeaponAttack({ itemType: "weapon", ability: "dex" }), false);
  assert.equal(isStrengthWeaponAttack({ itemType: "spell", attackType: "spell", ability: "str" }), false);
});

test("3.5 · reflejos (Midi-QOL), Adamantine Skin, Major Precognition y sentidos acumulativos", () => {
  assert.deepEqual(changes("Supersonic Reflexes"), [["flags.midi-qol.actions.reactionsMax", 4, "2"]]);
  assert.deepEqual(changes("Lighting Reflexes"), [["flags.midi-qol.actions.reactionsMax", 4, "3"]]);
  assert.ok(item("Adamantine Skin").effects[0].changes.some(c => c.key === "system.traits.dm.bypasses" && c.mode === 2 && c.value === "-mgc" && c.priority === 30));
  const major = item("Major Precognition");
  const acts = Object.values(major.system.activities);
  const react = acts.find(a => a.activation.type === "reaction"), save = acts.find(a => a.activation.type === "special");
  const byId = Object.fromEntries(major.effects.map(e => [e._id, e]));
  assert.equal(byId[react.effects[0]._id].changes[0].key, "flags.midi-qol.grants.disadvantage.attack.all");
  assert.equal(byId[save.effects[0]._id].changes[0].key, "flags.midi-qol.advantage.ability.save.all");
  assert.equal(save.uses.max, "1");
  assert.equal(save.uses.recovery[0].period, "turnStart");
  assert.deepEqual(changes("Minor Enhanced Senses"), [["system.attributes.senses.ranges.blindsight", 2, "10"]]);
  assert.deepEqual(changes("Medium Enhanced Senses"), [["system.attributes.senses.ranges.blindsight", 2, "20"], ["system.attributes.senses.ranges.tremorsense", 4, "30"]]);
  assert.deepEqual(changes("Major Enhanced Senses"), [["system.attributes.senses.ranges.blindsight", 2, "60"], ["system.attributes.senses.ranges.tremorsense", 4, "60"]]);
});

test("3.5 · jjk5e.js conecta cada regla", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  for (const needle of ["function applyBodyDerived(actor)", "strengthTechniqueBlock(actor, item)", 'Hooks.on("dnd5e.postUseActivity", (activity)',
    "reactionAttackRule({ targetNames: names", "unseenAdvantageCleared({", "async function destructiveForce(workflow)",
    'Hooks.on("dnd5e.preCalculateDamage"', 'Hooks.on("dnd5e.preConfigureInitiative"', '"bodyMightDie"'])
    assert.ok(src.includes(needle), needle);
  for (const lang of ["en", "es"]) {
    const j = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E;
    for (const k of ["StrengthTechniqueLimit", "StrengthTechniquePick", "ReflexChoose", "ReflexReady", "LightSpeedBlock", "AC",
      "DestructiveChoose", "DestructiveApply", "DestructiveSkip", "DestructiveDone"]) assert.ok(j.Body[k], lang + " " + k);
    assert.ok(j.Settings.bodyMightDie.Name && j.Settings.bodyMightDie.Size && j.Settings.bodyMightDie.Count);
  }
});
