// Cursed Technique Overhaul — Teleportation (V.6 "Teleport", "Improved Marking").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Teleport marks: 2 × CE mod, 3 × from 11th level", () => {
  const max = techs.find((d) => d._id === "XgpkqX2WVbuoEe3W").system.uses.max;
  const at = (level, mod) => Function("floor", "min", "max", `return ${max
    .replaceAll("@details.level", level).replaceAll("@abilities.wis.mod", mod).replaceAll("@abilities.cha.mod", 0)}`)(Math.floor, Math.min, Math.max);
  assert.equal(at(10, 4), 8);
  assert.equal(at(11, 4), 12);
  assert.equal(at(20, 5), 15);
});
