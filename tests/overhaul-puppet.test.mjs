// Cursed Technique Overhaul — Puppet Manipulation (feat "Puppet Armor").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;

test("Puppet Armor grants +2 AC to the wearer", () => {
  const pa = feats.find((d) => d._id === "iYhKMrlnDLL145nM");
  assert.deepEqual(pa.effects.find((e) => e._id === "puppetArmorEff01").changes.map((c) => [c.key, c.value]), [["system.attributes.ac.bonus", "+2"]]);
  assert.equal(pa.system.activities.weu7XX5L5A1Fh0qY.effects[0]._id, "puppetArmorEff01");
});
