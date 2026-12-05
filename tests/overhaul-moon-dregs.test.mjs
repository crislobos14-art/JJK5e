// Cursed Technique Overhaul — Moon Dregs (V.6 "Lunar Jellyfish").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Moon Dregs lasts 8 hours however it is summoned", () => {
  const lj = techs.find((d) => d._id === "u6sqYNJyHeifcShB");
  for (const a of Object.values(lj.system.activities).filter((x) => x.name.startsWith("Summon Moon Dregs"))) {
    assert.equal(`${a.duration.value} ${a.duration.units}`, "8 hour", a.name);
  }
});
