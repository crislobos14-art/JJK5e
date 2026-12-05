// Auditoría global de técnicas — lote 2 (dados y alcances del manual V.6 que faltaban en el pack).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
const byName = (list, n) => list.find((d) => d.name === n);
const dice = (a) => a.damage.parts.map((p) => `${p.number}d${p.denomination}`);

test("Hellscape: lava save 8d8, lava strike attack 10d8", () => {
  const acts = byName(feats, "Hellscape").system.activities;
  assert.deepEqual(dice(acts.JGTPSWbBbVbL0qXu), ["8d8"]);
  assert.equal(acts.HellscapeStrike1.type, "attack");
  assert.deepEqual(dice(acts.HellscapeStrike1), ["10d8"]);
});

test("Transmute Aether: a split cube deals 10d4", () => {
  assert.deepEqual(dice(byName(feats, "Transmute Aether").system.activities.AetherSplitCube1), ["10d4"]);
});

test("Air Brush: 3d10, 4d10 at 6th, 5d10 at 11th; replaces an attack", () => {
  const d = byName(feats, "Air Brush");
  assert.deepEqual(d.flags.jjk5e.dmgScale.ahsdDDLy7vI1nanY, [[1, "3d10"], [6, "4d10"], [11, "5d10"]]);
  assert.equal(d.system.activities.ahsdDDLy7vI1nanY.activation.type, "special");
});

test("Oomukade Banzai: centipedes add 2d10 to attacks against restrained creatures", () => {
  assert.deepEqual(dice(byName(techs, "Domain Expansion: Oomukade Banzai").system.activities.OomukadeAssist01), ["2d10"]);
});

test("Dowsing Vibrations: tremorsense 100/150/200/300 ft by level", () => {
  const ch = byName(feats, "Dowsing Vibrations").effects[0].changes.find((c) => c.key === "system.attributes.senses.tremorsense");
  const at = (lvl) => Function("floor", "min", `return ${ch.value.replaceAll("@details.level", lvl)}`)(Math.floor, Math.min);
  assert.deepEqual([1, 6, 11, 18].map(at), [100, 150, 200, 300]);
});
