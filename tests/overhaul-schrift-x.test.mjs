// Cursed Technique Overhaul — Schrift X (V.6 "Intangibility"; CT Reversals "Schrift Y").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Schrift Y's cover penalty follows the caster's level, not the target's", () => {
  for (const c of byId("eCKjj9iTaIKuyVZe").effects[0].changes) {
    assert.ok(!c.value.includes("@details.level"));
    assert.match(c.value, /JJKORIGINLEVEL/);
  }
});

test("Intangibility blocks innate technique features while active", () => {
  assert.equal(byId("djiYzCUqNqKK4eqo").effects[0].flags.jjk5e.noTechnique, true);
});
