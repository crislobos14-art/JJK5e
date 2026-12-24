import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { corruptionExhaustion, frostbiteChanges } from "../scripts/jjk5e-technique-passives.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
const feat = (id) => docs.find((d) => d._id === id);
const acts = (id) => Object.values(feat(id).system.activities ?? {});
const effectsOf = (id, a) => (a.effects ?? []).map((r) => feat(id).effects.find((e) => e._id === r._id));
const statuses = (id) => acts(id).flatMap((a) => effectsOf(id, a)).flatMap((e) => e?.statuses ?? []);
const formulas = (id) => acts(id).flatMap((a) => a.damage?.parts ?? []).map((p) => p.custom?.enabled ? p.custom.formula : `${p.number}d${p.denomination}`);

test("True Mania and Frostbite", () => {
  assert.deepEqual([0, 49, 50, 99, 100].map(corruptionExhaustion), [0, 0, 1, 1, 2]);
  const ch = frostbiteChanges();
  assert.equal(ch.length, 5);
  assert.ok(ch.every((c) => c.value === "-2" && c.mode === 2));
});

test("conditions the manual imposes are on the feats", () => {
  // Since 3.49 Granita Lusso applies it to whoever Parfait Singulier added and fails the save.
  const parfait = feat("Af1ZMKcggMOUNFMt"), after = parfait.effects.find((e) => e._id === parfait.flags.jjk5e.failAlso.effect);
  for (const s of ["stunned", "prone"]) assert.ok(after.statuses.includes(s), `Parfait Singulier ${s}`);
  assert.ok(statuses("0q3ahvpQt9wPwRJn").includes("stunned"), "Dragon Pulse");
  assert.ok(statuses("pnmkM59H5o15rIF7").includes("stunned"), "Beguiling Tactics");
  // Since 3.49 the nails that Hairpin adds carry it.
  const needles = feat("zxs9MWNjgO0B3bA5");
  assert.ok(needles.effects.find((e) => e._id === needles.flags.jjk5e.failAlso.effect).statuses.includes("restrained"), "1000 Needles");
  assert.ok(statuses("dbu4srFZYGuADwOI").includes("invisible"), "Cloak of Invisibility");
  // Since 3.47 the module gives them from the result of the save, not from an activity.
  const { neurotoxin } = feat("HpNz9JDqjejv7kjA").flags.jjk5e;
  const neuro = [...neurotoxin.success, ...neurotoxin.fail, ...neurotoxin.badly].flatMap((id) => feat("HpNz9JDqjejv7kjA").effects.find((e) => e._id === id).statuses);
  for (const s of ["stunned", "paralyzed", "poisoned"]) assert.ok(neuro.includes(s), `Neurotoxin ${s}`);
});

test("damage the manual describes is rolled", () => {
  assert.ok(formulas("WzeUzFWsk9AFiCzV").includes("(@prof)d6"), "Wu Gong");
  assert.ok(formulas("WedoBXBgswX8XnKw").includes("(@jjk.cemod)d10"), "Air Shatter");
  assert.ok(formulas("s0C6Qf1Wwda7WOMq").includes("(@jjk.cemod * @scaling)d12"), "Bites the Dust");
  assert.ok(formulas("2la5H1XEBmhFRdGl").some((f) => f.startsWith("(@prof)d(")), "Offensive Shunt");
  assert.ok(formulas("nTIk1d8lhMAJ6Xv1").includes("@jjk.cemod"), "Exploding Fighting Spirit");
  assert.equal(feat("Af1ZMKcggMOUNFMt").flags.jjk5e.offers.damage, "score", "Parfait Singulier: rolled by the module since 3.49");
});

test("exhaustion and passive bonuses", () => {
  for (const id of ["LMOXAAoH42D7H9GN", "c2JA0xohKR192xc4", "sjyaBBHVXLM1HL5k"]) {
    assert.ok(feat(id).effects.some((e) => e.flags?.jjk5e?.addExhaustion === 1), id);
  }
  const iq = feat("5btxwzaRUvTUxvM6").effects.find((e) => e.transfer);
  assert.equal(iq.changes[0].key, "system.attributes.init.bonus");
  const scales = feat("LECwUVuqHERu3YYU").effects[0].changes.map((c) => `${c.key}=${c.value}`);
  assert.ok(scales.includes("system.attributes.ac.min=14 + @prof") && scales.includes("system.traits.dr.value=poison"));
});
