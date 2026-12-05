// Cursed Technique Overhaul — Earth Manipulation (CT Reversals "Mass Disintegration") and Disaster Tides ("Dehydration").
// dnd5e consumption.scaling.max is the highest scaling VALUE (extra steps + 1), as the usage dialog shows it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const MOD = "max(@abilities.wis.mod, @abilities.cha.mod)";

test("Mass Disintegration: up to twice the CE modifier in CE at 2 CE per cube, so at most CE-modifier cubes", () => {
  const d = byId("u4btySeae1QOXECU");
  assert.equal(d.flags.jjk5e.ceSteps["5rKgXD7CCIyON09Q"], 2);
  assert.equal(d.system.activities["5rKgXD7CCIyON09Q"].consumption.scaling.max, MOD);
});

test("Dehydration: up to 10 × CE modifier gallons, 2 CE per 10 gallons", () => {
  assert.equal(byId("JP0V3A2SfLlehDRP").system.activities.FbMipC8WWqQSgfdW.consumption.scaling.max, MOD);
});
