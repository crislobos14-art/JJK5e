// Cursed Technique Overhaul — Shrine (CT Reversals "Assemble").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Assemble: up to twice the CE modifier in CE at 2 CE per 2d8 → value up to the modifier", () => {
  const f = techs.find((d) => d._id === "33mkZ4KhWtcnQ0DB").system.activities.cSW5YTGpeDa5NTJo.consumption.scaling.max;
  const at = (l, m) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", l).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", m))(Math.floor, Math.min, Math.max);
  assert.equal(at(10, 4), 4);
  assert.equal(at(18, 4), 6, "the 18th-level increase keeps its previous proportion");
});
