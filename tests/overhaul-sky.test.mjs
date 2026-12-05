// Cursed Technique Overhaul — Sky Manipulation (feat "Spatial Shatter").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("Spatial Shatter replaces an attack instead of using the action", () => {
  const ss = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents.find((d) => d._id === "1Y20N2NZKbqyPu9e");
  assert.equal(ss.system.activities.g0crIV5HS69T5PLs.activation.type, "special");
});
