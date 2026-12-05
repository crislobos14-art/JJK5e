// Cursed Technique Overhaul — Illusive Mirage (V.6 "Cursed Illusion"; CT Reversals "Materialization").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const evalMax = (f, level, mod) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", level).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", mod))(Math.floor, Math.min, Math.max);

test("Cursed Illusion: one target before 6th level, then up to the CE modifier (2 CE each)", () => {
  const a = byId("wFUB8DfdT2QqwFQg").system.activities["8hp6SOVXqIlsCq8r"];
  assert.deepEqual([[5, 4], [6, 4], [11, 1]].map(([l, m]) => evalMax(a.consumption.scaling.max, l, m)), [1, 4, 1]);
  assert.equal(a.target.affects.count, "@scaling");
});

test("Materialization: disadvantage on INT, WIS and CHA checks and saves", () => {
  const keys = byId("h95j6GUOkYac5elZ").effects[0].changes.map((c) => c.key);
  for (const k of ["check.int", "check.wis", "check.cha", "save.int", "save.wis", "save.cha"]) assert.ok(keys.includes(`flags.midi-qol.disadvantage.ability.${k}`), k);
});
