// Cursed Technique Overhaul — Paralyzing Gaze (V.6 "Peripheral Vision").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Peripheral Vision: full-turn action, 2 CE for the first creature + 1 per extra, one target per value", () => {
  const pv = techs.find((d) => d._id === "tUu7Y7Fpc26s97zh");
  const a = pv.system.activities.By1iifz3o9klqhw7;
  assert.equal(a.activation.type, "special");
  assert.match(a.activation.condition, /^Full-turn/);
  assert.equal(pv.flags.jjk5e.ceCosts.By1iifz3o9klqhw7, 2);
  assert.equal(pv.flags.jjk5e.ceSteps.By1iifz3o9klqhw7, 1);
  assert.equal(a.target.affects.count, "@scaling");
});
