// Cursed Technique Overhaul — Centipede Shroud (V.6 "Centipede Shroud"; CT Reversals "Millipede Spear").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Shroud bonus damage also reaches melee cursed energy attacks; the millipede's reaches ranged ones", () => {
  const cen = byId("21lnu8kbAphhST0q").effects[0];
  const mil = byId("4b2nNZYJdJX7Yi64").effects[0];
  assert.equal(cen.flags.jjk5e.centipedeShroud, "centipede");
  assert.ok(cen.changes.some((c) => c.key === "system.bonuses.msak.damage" && c.value === "+ 1d10"));
  assert.ok(!cen.changes.some((c) => c.key.includes("rsak")), "the centipede only helps melee attacks");
  assert.equal(mil.flags.jjk5e.centipedeShroud, "millipede");
  for (const k of ["mwak", "rwak", "msak", "rsak"]) assert.ok(mil.changes.some((c) => c.key === `system.bonuses.${k}.damage`), k);
});

test("One shroud at a time: a second centipede is refused, the millipede only joins it from level 11", async () => {
  const env = createEnv();
  await env.boot();
  const { shroudConflict } = env.jjk;
  assert.equal(shroudConflict("centipede", ["centipede"], 15), "Centipede.AlreadySummoned");
  assert.equal(shroudConflict("millipede", ["centipede"], 10), "Centipede.OneOnly");
  assert.equal(shroudConflict("millipede", ["centipede"], 11), null);
  assert.equal(shroudConflict("centipede", [], 1), null);
  const a = env.addActor({ type: "character", name: "Shroud", system: { details: { level: 5 } } });
  const cen = structuredClone(byId("21lnu8kbAphhST0q").effects[0]);
  await a.createEmbeddedDocuments("ActiveEffect", [cen]);
  assert.equal(env.Hooks.call("preCreateActiveEffect", { ...structuredClone(cen), parent: a }), false);
  const mil = structuredClone(byId("4b2nNZYJdJX7Yi64").effects[0]);
  assert.equal(env.Hooks.call("preCreateActiveEffect", { ...mil, parent: a }), false);
});

test("Earthquake as a bonus action needs the centipede summoned", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Quake" });
  const quake = { id: "LvZX5Mfz0UdFWmOa", actor: a, item: { flags: { jjk5e: { technique: "Centipede Shroud" } } } };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", quake, {}, {}, {}), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(byId("21lnu8kbAphhST0q").effects[0])]);
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", quake, {}, {}, {}), false);
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", { ...quake, id: "7pKnjFDhrMXc50tL" }, {}, {}, {}), false, "the action version needs nothing");
});
