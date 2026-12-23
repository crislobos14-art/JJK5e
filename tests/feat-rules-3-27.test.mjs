// 3.27: rules of feats and equipment as pure functions, and every feat classified.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../scripts/jjk5e-feat-rules.mjs";
import { activityNameEs } from "../scripts/jjk-technique-names-es.mjs";

const docs = p => JSON.parse(readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url))).documents;

test("Dice: Elemental Adept, Condensed Decay and Technique Release", () => {
  assert.equal(F.elementalMinimum("8d6 + 3"), "8d6min2 + 3");
  assert.equal(F.elementalMinimum("(max(1, 2))d10"), "(max(1, 2))d10min2");
  assert.equal(F.elementalMinimum("4d6r1"), "4d6r1");
  assert.deepEqual([F.decayDice("3d8", 1), F.decayDice("3d8", 2), F.decayDice("3d10", 5), F.decayDice("3d6", 2)], ["3d10", "3d12", "3d12", "3d6"]);
  assert.deepEqual([[3, 1], [3, 6], [3, 11], [3, 18]].map(([c, l]) => F.ignitionReleaseDice(c, l)), ["3d6", "3d8", "3d10", "3d12"]);
  assert.equal(F.ignitionReleaseDice(4, 1, true), "4d12");
  assert.equal(F.ignitionReleaseDice(0, 20), null);
});

test("Reduced Harm, Extreme Inverse, Bulk Buyer and Greater Cursesight", () => {
  assert.equal(F.reducedHarmLoss(9, { con: 3, level: 3 }), 6);
  assert.equal(F.reducedHarmLoss(9, { con: -1, level: 3 }), 8);
  assert.equal(F.reducedHarmLoss(18, { con: 3, level: 6 }), 6);
  assert.equal(F.reducedHarmLoss(3, { con: 3, level: 6 }), 1);
  // Threshold 15: 20 damage inverts to 5 and loses 4 more; 10 becomes 40 and gains 4.
  assert.equal(F.extremeInverseDamage(20, 5, 15, 4), 1);
  assert.equal(F.extremeInverseDamage(20, 2, 15, 4), 0);
  assert.equal(F.extremeInverseDamage(10, 40, 15, 4), 44);
  assert.equal(F.extremeInverseDamage(15, 0, 15, 4), 0);
  assert.deepEqual([[4, 0], [4, 1], [4, 2], [4, 6], [1, 3]].map(([c, n]) => F.bulkReceiptCost(c, n)), [4, 4, 2, 1, 1]);
  assert.deepEqual([1, 5, 8, 12, 16, 20].map(F.greaterCursesightBonus), [2, 3, 4, 5, 6, 6]);
});

test("Mounted Combatant compares sizes and ignores mounted targets", () => {
  const t = (size, riding = false) => ({ size, riding });
  assert.equal(F.mountedAdvantage("lg", [t("med")]), true);
  assert.equal(F.mountedAdvantage("lg", [t("lg")]), false);
  assert.equal(F.mountedAdvantage("lg", [t("med", true)]), false);
  assert.equal(F.mountedAdvantage("lg", [t("med"), t("huge")]), false);
  assert.equal(F.mountedAdvantage("lg", []), false);
  assert.equal(F.mountedAdvantage(undefined, [t("sm")]), false);
});

test("Cursed weapons: which weapons qualify and what changes", () => {
  const w = (o = {}) => ({ type: "weapon", name: "Spear", flags: {}, system: { type: { value: "simpleM" }, properties: ["thr"], magicalBonus: null,
    activities: { a: { type: "attack", damage: { parts: [] } }, b: { type: "damage", damage: { parts: [] } } } }, ...o });
  assert.equal(F.imbuableWeapon(w(), { thrown: true }), true);
  assert.equal(F.imbuableWeapon(w({ system: { type: { value: "martialR" }, properties: [] } }), { melee: true }), false);
  assert.equal(F.imbuableWeapon(w({ system: { type: { value: "martialM" }, properties: [] } }), { thrown: true }), false);
  assert.equal(F.imbuableWeapon(w({ flags: { jjk5e: { weaponImbued: {} } } }), {}), false);
  assert.equal(F.imbuableWeapon({ type: "equipment" }, {}), false);
  const u = F.imbuedWeaponUpdate(w(), { bonus: 2, damage: [1, 6, "necrotic"], properties: ["ret"] }, "X");
  assert.equal(u["system.magicalBonus"], 2);
  assert.deepEqual(u["system.properties"], ["thr", "mgc", "ret"]);
  assert.equal(u["system.activities.a.damage.parts"].length, 1);
  assert.ok(!("system.activities.b.damage.parts" in u));
  const better = w(); better.system.magicalBonus = 3;
  assert.equal(F.imbuedWeaponUpdate(better, { bonus: 1 }, "X")["system.magicalBonus"], 3);
});

test("Medium armor: a house-ruled Dexterity limit is not touched", () => {
  const armor = (dex, flags = {}) => ({ type: "equipment", flags, system: { type: { value: "medium" }, armor: { dex }, properties: ["stealthDisadvantage"] } });
  assert.equal(F.mediumArmorChange(armor(null), true)["system.armor.dex"], 3);
  assert.equal(F.mediumArmorChange(armor(4), true), null);
  assert.equal(F.mediumArmorChange(armor(null), false), null);
  const back = F.mediumArmorChange({ ...armor(3), flags: { jjk5e: { mediumArmorMaster: { dex: null, stealth: true } } } }, false);
  assert.equal(back["system.armor.dex"], null);
  assert.ok(back["system.properties"].includes("stealthDisadvantage"));
});

test("Every feat says what is automatic, and every activity outside techniques has a Spanish name", () => {
  assert.deepEqual(docs("feats").filter(d => !d.flags?.jjk5e?.automation).map(d => d.name), []);
  const missing = new Set();
  for (const p of ["feats", "class-features", "equipment", "races", "shikigami"]) for (const d of docs(p)) for (const i of [d, ...(d.items ?? [])])
    for (const a of Object.values(i.system?.activities ?? {})) if (a.name && activityNameEs(a.name) === a.name && !SAME.has(a.name)) missing.add(a.name);
  assert.deepEqual([...missing], []);
});
/** Proper names of the manual, equal in both languages. */
const SAME = new Set(["Cursesight", "Fog of Exorcism"]);
