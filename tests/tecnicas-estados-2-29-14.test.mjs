import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { corruptionTotal, corruptionStage } from "../scripts/jjk5e-technique-passives.mjs";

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

test("Madness Inducement effects carry their corruption amount, and a −5% exists", () => {
  const m = item("KdemmuLMMISHWRIP");
  const amounts = m.effects.map((e) => e.flags?.jjk5e?.mentalCorruption).filter(Boolean).sort((a, b) => a - b);
  assert.deepEqual(amounts, [-5, 5, 10, 25]);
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

test("exhaustion outcomes add real levels (system.attributes.exhaustion ADD)", () => {
  for (const [id, n] of [["hNWzqiXlOG6WoDDP", 1], ["JP0V3A2SfLlehDRP", 1], ["xSoW2QmMDoKA0mY2", 2]]) {
    const ex = item(id).effects.flatMap((e) => e.changes).filter((c) => c.key === "system.attributes.exhaustion" && c.mode === 2);
    assert.ok(ex.some((c) => Number(c.value) === n), id);
  }
  const csa = item("xSoW2QmMDoKA0mY2").system.activities;
  assert.deepEqual(csa["0SCVuTK5YT7V07aX"].save.ability, ["con"]);
  assert.equal(csa["0SCVuTK5YT7V07aX"].target.affects.type, "self");
  assert.ok(Object.values(csa).some((a) => a.type === "save" && a.save.ability.includes("wis") && a.save.dc.formula === "10"));
  assert.ok(Object.values(csa).some((a) => a.type === "damage" && a.damage.parts[0].types.includes("necrotic") && a.consumption.scaling.allowed));
});
