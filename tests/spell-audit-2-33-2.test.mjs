// 2.33.2: auditoría de los spells de técnica (salvaciones, plantillas y curaciones del manual V.6).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const all = ["techniques", "feats"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url), "utf8")).documents);
const doc = (name) => all.find((d) => d.name === name);

test("Technique Ignition: an unwilling creature makes a CE save and repeats it each turn", () => {
  const d = doc("Technique Ignition");
  const a = d.system.activities.IgnitionUnwil001;
  assert.equal(a.type, "save");
  assert.deepEqual(a.save.ability, ["wis", "cha"]);
  assert.equal(d.flags.jjk5e.ceCosts.IgnitionUnwil001, 4);
  const fx = d.effects.find((e) => e._id === "IgnitedUnwilling");
  assert.ok(fx.changes.some((c) => c.key === "flags.midi-qol.OverTime" && /turn=start, saveAbility=JJKCESAVE/.test(c.value)));
});

test("Spatial Skirmishing: Red on the fist forces a Strength save", () => {
  assert.deepEqual(doc("Spatial Skirmishing").system.activities.SkirmishRedSave1.save.ability, ["str"]);
});

test("Slow Dance repeats a Cursed Energy save; Nail Volley's cone grows 10 ft per nail", () => {
  const ot = doc("Slow Dance").effects.flatMap((e) => e.changes).find((c) => c.key === "flags.midi-qol.OverTime");
  assert.match(ot.value, /saveAbility=JJKCESAVE/);
  assert.equal(doc("Nail Volley").flags.jjk5e.radiusPerStep.FuwD32PXDnCWS2LR, 10);
});

test("Ascetic Void heals 2 × CE mod; Dragon Pulse gives 5 temporary HP per failed creature; Impasto terrain is a 15-ft radius", () => {
  assert.equal(doc("Ascetic Void").system.activities.AsceticVoidHeal1.healing.custom.formula, "2 * @jjk.cemod");
  const dp = doc("Maximum: Dragon Pulse").system.activities.DragonPulseTemp1;
  assert.deepEqual(dp.healing.types, ["temphp"]);
  assert.equal(dp.healing.scaling.formula, "5");
  assert.equal(doc("Impasto Canvas").system.activities.QPAVOztx1gMeUXal.target.template.size, "15");
});
