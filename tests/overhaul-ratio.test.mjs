// Cursed Technique Overhaul — Ratio (V.6 "Critical Focus", "Ratio", "Collapse", "Improved Ratio").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const critDice = (id) => byId(id).effects.filter((e) => e.transfer).flatMap((e) => e.changes).filter((c) => c.key === "flags.dnd5e.meleeCriticalDamageDice").length;

test("Each Ratio feature adds one critical die: 1 / 2 / 3 / 4 as the manual's totals", () => {
  for (const id of ["uF0UM0ezJcLv0lIp", "2n2TueL9H08LTHZ5", "reU5zR7aPdvrc8di", "789EsITMhxKabOtH"]) assert.equal(critDice(id), 1, id);
});

test("Ratio rolls one d10 before 11th level; extra d10s per CE only with Improved Ratio", () => {
  const f = byId("2n2TueL9H08LTHZ5").system.activities.O3ZJjRkxSG0e9WMs.consumption.scaling.max;
  const at = (l, m) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", l).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", m))(Math.floor, Math.min, Math.max);
  assert.deepEqual([at(10, 4), at(11, 4)], [1, 5]);
});
