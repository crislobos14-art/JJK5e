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
  // 3.51: each attack against somebody the centipedes hold adds the 2d10 by itself; no activity is needed any more.
  assert.equal(byName(techs, "Domain Expansion: Oomukade Banzai").effects.find((e) => e.name.startsWith("Restrained")).flags.jjk5e.attackedHarder.dice, "2d10");
});

test("Dowsing Vibrations: tremorsense 100/150/200/300 ft by level", () => {
  const ch = byName(feats, "Dowsing Vibrations").effects[0].changes.find((c) => c.key === "system.attributes.senses.ranges.tremorsense");
  const at = (lvl) => Function("floor", "min", `return ${ch.value.replaceAll("@details.level", lvl)}`)(Math.floor, Math.min);
  assert.deepEqual([1, 6, 11, 18].map(at), [100, 150, 200, 300]);
});

test("Wind Scythe from a Floating Tool costs 1 more CE and keeps the level dice", () => {
  const d = byName(techs, "Wind Scythe");
  assert.equal(d.flags.jjk5e.ceCosts.WindScytheFloat1, 4);
  assert.deepEqual(d.flags.jjk5e.dmgScale.WindScytheFloat1, d.flags.jjk5e.dmgScale.FFSv2ilzd3aMzoWD);
});

import { createEnv } from "./harness/foundry-mock.mjs";
test("Hunger of the Accursed: devoured abilities last 1 hour, 24 hours from 6th level", async () => {
  const env = createEnv();
  await env.boot();
  const d = byName(techs, "Hunger of the Accursed");
  // 3.28: the effect is created with the chosen ability, so its duration is read from the real creation.
  const activity = (item) => ({ id: "nCXaUY7ZzL3xGLo4", item });
  const rounds = async (level) => {
    const a = env.addActor({ type: "character", name: `V${level}`, system: { details: { level } }, items: [{ name: d.name, type: "feat", flags: d.flags }] });
    await env.jjk._sheetRules.applyDevoured(a, activity([...a.items].find((i) => i.name === d.name)), { manual: true, from: "Curse", source: "Actor.x" });
    const { duration } = [...a.effects].find((e) => e.flags?.jjk5e?.devoured);
    return duration.value ?? duration.rounds;
  };
  assert.equal(await rounds(5), 600);
  assert.equal(await rounds(6), 14400);
});

test("Supernova: orb within 30 ft, 10-ft explosion; Bites the Dust: 20-ft blast, up to ⌈prof/2⌉ extra CE", () => {
  for (const a of Object.values(byName(feats, "Supernova").system.activities)) {
    assert.equal(a.range.value, "30");
    assert.equal(a.target.template.size, "10");
  }
  const bd = byName(feats, "Maximum: Bites the Dust").system.activities["3uRL0UCei479AbzW"];
  assert.equal(bd.target.template.size, "20");
  assert.equal(bd.consumption.scaling.max, "1 + ceil(@prof / 2)");
});

test("Scaling max is the scaling value (1 + extra CE) where the manual says «additional CE up to N»", () => {
  const max = (list, name, id) => byName(list, name).system.activities[id].consumption.scaling.max;
  const M = "1 + max(@abilities.wis.mod, @abilities.cha.mod)";
  assert.equal(max(techs, "Granite Blast", "GRtFwNVKyLM2wqbq"), M);
  assert.equal(max(techs, "Granite Blast", "awxsvgBcsMNap7x9"), M);
  assert.equal(max(techs, "Maximum: Granita Lusso", "K5tMSDrkCbisKcMD"), M);
  assert.equal(max(techs, "Madness Enhancement", "G0keUGeOLwqn2zt8"), "1 + @prof");
  assert.equal(max(techs, "Mythical Beast Amber Release", "mF6qqggdpt7QB4d9"), "5");
  assert.equal(max(techs, "Storm Creation", "r4vulKLiD0Z95JXC"), "1 + @prof");
  assert.equal(max(feats, "Offensive Shunt", "acmaIpHw7Z4eipIV"), "1 + @prof * floor(min(@details.level, 6) / 6)");
});

test("Storm Creation radius: 10 ft + 5 ft per extra CE", async () => {
  const env = createEnv();
  await env.boot();
  const d = byName(techs, "Storm Creation");
  const a = env.addActor({ type: "npc", name: "Storm", items: [{ name: d.name, type: "feat", flags: d.flags }] });
  const item = [...a.items].find((i) => i.name === d.name);
  let changes = null;
  const act = { id: "r4vulKLiD0Z95JXC", item, actor: a, target: { template: { type: "radius", size: "10" } }, updateSource: (c) => { changes = c; } };
  env.Hooks.call("dnd5e.preActivityConsumption", act, { scaling: 2 }, {});
  assert.equal(changes?.["target.template.size"], "20");
});
