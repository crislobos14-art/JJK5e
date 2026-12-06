// Auditoría global — lote 5: tipo de activación según el manual (V.6).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const all = ["techniques", "feats"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url), "utf8")).documents);
const doc = (name) => all.find((d) => d.name === name);
const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");

test("Cursed Spirit Absorption and Annihilation: action or reaction, same cost", () => {
  const ab = doc("Cursed Spirit Absorption");
  assert.equal(ab.system.activities.AbsorbAsAction01.activation.type, "action");
  assert.equal(ab.system.activities["5vgr5IVvwIXwGnMd"].activation.type, "reaction");
  assert.equal(ab.flags.jjk5e.ceCosts.AbsorbAsAction01, ab.flags.jjk5e.ceCosts["5vgr5IVvwIXwGnMd"]);
  assert.match(src, /SPIRIT_ABSORB_ACTION = "AbsorbAsAction01"/);
  const an = doc("Cursed Spirit Annihilation");
  assert.equal(an.system.activities.AnnihilateAction.activation.type, "action");
  assert.equal(an.flags.jjk5e.ceCosts.AnnihilateAction, an.flags.jjk5e.ceCosts.iDDMRSZhS7reJKiU);
});

test("Shooting Star (Disaster Flames): bonus action, CE up to the modifier, fly 60 ft for CE mod rounds per CE", () => {
  const d = all.find((x) => x._id === "ReMXNeMg9fvewRn1");
  const a = d.system.activities.H7wfIq4qbug7hJOX;
  assert.equal(a.activation.type, "bonus");
  assert.equal(a.consumption.scaling.max, "max(1, @jjk.cemod)");
  assert.equal(d.flags.jjk5e.ceCosts.H7wfIq4qbug7hJOX, 1);
  assert.equal(d.flags.jjk5e.ceSteps.H7wfIq4qbug7hJOX, 1);
  const fx = d.effects.find((e) => e._id === "ShootingStarFly1");
  assert.equal(fx.flags.jjk5e.durationPerScaling, "cemod");
  assert.ok(fx.changes.some((c) => c.key === "system.attributes.movement.fly" && c.value === "60"));
  assert.deepEqual(a.effects.map((r) => r._id), ["ShootingStarFly1"]);
});

test("Abyss Draft flight writes dnd5e 6 movement.speeds.fly when the data has speeds", () => {
  assert.match(src, /movement\.speeds\.fly = Math\.max\(Number\(movement\.speeds\.fly\) \|\| 0, fly\)/);
});
