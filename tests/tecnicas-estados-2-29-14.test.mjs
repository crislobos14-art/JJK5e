import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { corruptionTotal, corruptionStage, corruptionLedger, corruptionParanoia } from "../scripts/jjk5e-technique-passives.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const item = (id) => docs.find((d) => d._id === id);
const effectsOf = (doc, act) => (act.effects ?? []).map((r) => doc.effects.find((e) => e._id === r._id));

test("Mental Corruption stacks, caps at 100 and takes root above 25%", () => {
  assert.equal(corruptionTotal([5, 5, 10]), 20);
  assert.equal(corruptionTotal([5, -5]), 0);
  assert.equal(corruptionTotal([25, 10, -5, -5, -5]), 25);
  assert.equal(corruptionTotal([25, 25, 25, 25, 25]), 100);
});

test("Mental Corruption follows the V.6 table", () => {
  const ch = (t) => Object.fromEntries(corruptionStage(t).changes.map((c) => [c.key, c.value]));
  assert.deepEqual(ch(5), {});
  assert.equal(ch(10)["system.attributes.ac.bonus"], "-1");
  assert.equal(ch(20)["system.bonuses.abilities.save"], "-1");
  assert.equal(ch(30)["system.skills.prc.bonuses.passive"], "-4");
  assert.equal(ch(40)["system.attributes.ac.bonus"], "-2");
  assert.equal(ch(60)["flags.midi-qol.disadvantage.skill.all"], "1");
  assert.deepEqual(corruptionStage(70).statuses, ["charmed"]);
  assert.equal(ch(80)["system.bonuses.abilities.save"], "-4");
  assert.ok(corruptionStage(100).notes.some((n) => /scream/.test(n)));
});

test("Madness takes root only when the current total exceeds 25%; Paranoia follows its four tiers", () => {
  let ledger = corruptionLedger({}, 20);
  ledger = corruptionLedger(ledger, -10);
  ledger = corruptionLedger(ledger, 10);
  assert.deepEqual(ledger, { total: 20, rooted: false, mania: false });
  assert.equal(corruptionLedger(ledger, -20).total, 0);
  assert.equal(corruptionLedger(corruptionLedger(ledger, 10), -30).total, 25);
  assert.deepEqual([24, 25, 49, 50, 74, 75, 99, 100].map((total) => corruptionParanoia(total)?.die),
    [undefined, 10, 10, 6, 6, 4, 4, null]);
  assert.match(corruptionStage(100).notes[0], /spend your action/);
});

test("Madness Inducement effects carry their corruption amount, and a −5% exists", () => {
  const m = item("KdemmuLMMISHWRIP");
  const amounts = m.effects.map((e) => e.flags?.jjk5e?.mentalCorruption).filter(Boolean).sort((a, b) => a - b);
  assert.deepEqual(amounts, [-5, 5, 10, 25]);
  assert.equal(m.system.activities.bNsokXCoOhCb9NUg.target.affects.type, "self");
  assert.deepEqual(m.effects.find((effect) => effect._id === "M8VgNOXmtFhtfene").duration, { rounds: 10, seconds: 60 });
  assert.equal(m.system.activities.nv0GCDZBAV6BOylh.target.affects.type, "creature");
  assert.equal(m.system.activities.nv0GCDZBAV6BOylh.save.dc.formula, "@jjk.cedc");
});

test("Shadow Strike and Zero Hour reference weapon resolution without assuming a damage die", () => {
  const source = item("STzACDlhuJvyy7Il");
  const strike = item("STzACDlhuJvyy7Il").system.activities;
  assert.equal(source.flags.jjk5e.shadowAttack.HlmIkdzNN0hw6cen, "strike");
  assert.equal(source.flags.jjk5e.ceCosts.HlmIkdzNN0hw6cen, 1);
  assert.equal(strike["48ScpBXiNZWdB6O3"].save.dc.formula, "@jjk.cedc");
  const pulse = item("dK1MasxExSPNNJSp").system.activities.uNcUpSwyi7pjPVQy;
  assert.equal(pulse.target.affects.count, "3");
  assert.equal(pulse.target.affects.type, "creature");
  assert.equal(pulse.type, "utility");
  assert.equal(item("dK1MasxExSPNNJSp").flags.jjk5e.shadowAttack[pulse._id], "zero");
});

test("Shadows of Mortality spends one CE without setting a critical on later attacks", () => {
  const mortality = item("waS7WxGlqH3cHO7I");
  const ability = mortality.system.activities["11e01xD5dgvWWq2W"];
  assert.equal(mortality.flags.jjk5e.ceCosts[ability._id], 1);
  assert.deepEqual(ability.effects, []);
  assert.ok(!mortality.effects.some((effect) => effect.changes.some((change) => change.key === "flags.midi-qol.critical.all")));
  assert.equal(mortality.flags.jjk5e.shadowAttack[ability._id], "mortality");
});

test("Shadow Killer reversals use the attack's real roll and offer the full-turn CE check", () => {
  const merciful = docs.find((doc) => doc.name === "Merciful Shadow");
  const healing = merciful.system.activities["4GIP7jlbxOCUYosw"];
  assert.equal(healing.type, "utility");
  assert.equal(merciful.flags.jjk5e.ceCosts[healing._id], 2);
  assert.equal(merciful.flags.jjk5e.shadowAttack[healing._id], "merciful");
  const release = docs.find((doc) => doc.name === "Shadow Release");
  const [bonus, full] = Object.values(release.system.activities);
  assert.equal(bonus.roll.formula, "1d20 + @jjk.cemod + @prof");
  assert.equal(full.roll.formula, "2d20kh + @jjk.cemod + @prof");
  assert.match(full.activation.condition, /^Full turn/);
  assert.equal(release.flags.jjk5e.ceCosts[full._id], 2);
});

test("conditions the manual inflicts now have their status", () => {
  const status = (id, actId) => effectsOf(item(id), item(id).system.activities[actId] ?? Object.values(item(id).system.activities).find((a) => a.name.startsWith(actId))).flatMap((e) => e.statuses);
  assert.ok(status("HlC6hqoZAtbyQ2hV", "Moved out of star order").includes("restrained"));
  assert.ok(status("745MVTDDNhtfctQQ", "Magnetic").includes("prone"));
  const pv = item("tUu7Y7Fpc26s97zh").system.activities.By1iifz3o9klqhw7;
  assert.equal(pv.type, "save"); assert.deepEqual(pv.save.ability, ["dex"]); assert.equal(pv.effects.length, 1);
  const ll = Object.values(item("qTsOx6OCHUpYLbgX").system.activities).find((a) => /11th/.test(a.name));
  const ci = effectsOf(item("qTsOx6OCHUpYLbgX"), ll).flatMap((e) => e.changes).filter((c) => c.key === "system.traits.ci.value").map((c) => c.value);
  assert.deepEqual(ci.sort(), ["grappled", "prone", "restrained"]);
});

test("exhaustion outcomes add real levels (flags.jjk5e.addExhaustion)", () => {
  for (const [id, n] of [["hNWzqiXlOG6WoDDP", 1], ["JP0V3A2SfLlehDRP", 1], ["xSoW2QmMDoKA0mY2", 2]]) {
    assert.ok(item(id).effects.some((e) => e.flags?.jjk5e?.addExhaustion === n), id);
  }
  const csa = item("xSoW2QmMDoKA0mY2").system.activities;
  assert.deepEqual(csa["0SCVuTK5YT7V07aX"].save.ability, ["con"]);
  assert.equal(csa["0SCVuTK5YT7V07aX"].target.affects.type, "self");
  assert.ok(Object.values(csa).some((a) => a.type === "save" && a.save.ability.includes("wis") && a.save.dc.formula === "10"));
  assert.ok(Object.values(csa).some((a) => a.type === "damage" && a.damage.parts[0].types.includes("necrotic") && a.consumption.scaling.allowed));
});
