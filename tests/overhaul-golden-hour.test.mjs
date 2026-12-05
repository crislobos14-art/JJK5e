// Cursed Technique Overhaul — Golden Hour (V.6 "Majestic Pose"; CT Reversals "Blue Hour").
// dnd5e consumption.scaling.max is the highest scaling value: total CE = base + (value − 1) × step.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const maxValue = (formula, prof, mod) => Function("floor", "max", "return " + formula.replaceAll("@prof", prof).replace("max(@abilities.wis.mod, @abilities.cha.mod)", mod))(Math.floor, Math.max);

test("Majestic Pose: up to twice the proficiency bonus in CE, one turn per 3 CE", () => {
  const f = byId("by9eHzYOCKk4O6zh").system.activities["8vWFnEg9QnfiwtPh"].consumption.scaling.max;
  assert.deepEqual([2, 3, 4, 6].map((p) => maxValue(f, p, 0)), [1, 2, 2, 4]);
});

test("Blue Hour: up to twice the CE modifier at 2 CE per turn slowed", () => {
  const f = byId("PPFj206I5gCYs0IM").system.activities.BbMsDIlRoSMylz1C.consumption.scaling.max;
  assert.equal(maxValue(f, 2, 4), 4);
});
