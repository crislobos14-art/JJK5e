// Cursed Technique Overhaul — Technique Extermination (V.6 "Extinguishment", "Maximum: Jacob's Ladder").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("Extinguished creatures cannot use cursed energy", () => {
  for (const id of ["ksvKQksG46ElTLQX", "xwJtNVF6QPcHKkK2"]) {
    const fx = techs.find((d) => d._id === id).effects.find((e) => e.name.startsWith("Extinguished"));
    assert.equal(fx.flags.jjk5e.noCE, true, id);
  }
});
