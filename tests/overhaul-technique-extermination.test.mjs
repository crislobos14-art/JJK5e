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

const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;

test("Sword of Michael's Extinguished effect also blocks cursed energy", () => {
  const fx = feats.find((d) => d._id === "kP7O0eTDhfNUku5J").effects.find((e) => e.name.startsWith("Extinguished"));
  assert.equal(fx.flags.jjk5e.noCE, true);
});

test("Blessed Blow: on-hit rider, +1d12 per extra CE up to the CE modifier", () => {
  const d = feats.find((x) => x._id === "K3aWNR7XSTbWOSXI");
  const a = d.system.activities.CoDekGZ15uizp6rY;
  assert.equal(a.activation.type, "special");
  assert.equal(a.consumption.scaling.allowed, true);
  assert.equal(a.consumption.scaling.max, "max(@abilities.wis.mod, @abilities.cha.mod) - 1");
  assert.equal(d.flags.jjk5e.ceSteps.CoDekGZ15uizp6rY, 1);
  assert.equal(a.damage.parts[0].scaling.number, 1);
});
