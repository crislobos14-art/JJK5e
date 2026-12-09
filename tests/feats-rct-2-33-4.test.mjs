// 2.33.4: general feats and Reverse Cursed Technique checked against the manual.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { rctStrength, rctPoolFormula, rctUnitsFor } from "../scripts/jjk5e-breakthrough-engine.mjs";

const pack = (name) => JSON.parse(fs.readFileSync(`data/${name}.json`, "utf8")).documents;
const feats = pack("jjk5e-feats");
const feat = (name) => {
  const found = feats.filter((d) => d.name === name);
  assert.equal(found.length, 1, name);
  return found[0];
};
const changes = (doc) => doc.effects.flatMap((e) => e.changes);

test("RCT strength: base 10, Support Specialist 20/30/35, Reverse Cursed Master doubles", () => {
  assert.deepEqual(rctStrength(), { perCE: 10, ceTimes: false, factor: 1 });
  assert.equal(rctStrength({ supportSpecialist: true }).perCE, 20);
  assert.deepEqual(rctStrength({ supportSpecialist: true, understanding: true }), { perCE: 30, ceTimes: true, factor: 1 });
  assert.deepEqual(rctStrength({ supportSpecialist: true, understanding: true, mastered: true }), { perCE: 35, ceTimes: true, factor: 2 });
  assert.deepEqual(rctStrength({ master: true }), { perCE: 20, ceTimes: false, factor: 2 });
  assert.equal(rctPoolFormula("5 * @details.level * M", { ceTimes: true, factor: 2 }, "M"), "((5 * @details.level * M) * M) * 2");
  assert.equal(rctPoolFormula("B", {}, "M"), "B");
  assert.equal(rctUnitsFor(20, 10), 2);
  assert.equal(rctUnitsFor(20, 20), 1);
  assert.equal(rctUnitsFor(10, 35), 1);
});

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
const rctPool = () => {
  const doc = pack("jjk5e-class-features").find((d) => d.name === "Reverse Cursed Technique (Healing Pool)");
  return JSON.parse(JSON.stringify({ name: doc.name, type: "feat", flags: doc.flags, system: doc.system }));
};

test("the pool and its activities follow the Support Specialist tier", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Shoko", system: { abilities: { wis: { value: 16 }, cha: { value: 10 } }, attributes: { prof: 4 } },
    items: [POOL, rctPool(), { name: "Support Specialist", type: "class", system: { identifier: "support-specialist", levels: 10 } },
      { name: "Reverse Cursed Technique", type: "feat", flags: { jjk5e: {} } },
      { name: "Reverse Technique Understanding", type: "feat", flags: { jjk5e: {} } }] });
  const J = env.jjk;
  await J.syncRCTStrength(actor);
  const pool = J.rctPoolOf(actor);
  assert.equal(pool.system.uses.max, "(5 * @details.level * max(@abilities.wis.mod, @abilities.cha.mod)) * max(@abilities.wis.mod, @abilities.cha.mod)");
  for (const id of ["BGwzqb2aPck3yZ7U", "xn3NjuJcSAg2sDW9"]) {
    const act = pool.system.activities[id];
    assert.equal(act.healing.bonus, "30");
    assert.equal(act.healing.scaling.formula, "30");
    assert.equal(act.consumption.targets[0].value, "30");
    assert.equal(act.consumption.targets[0].scaling.formula, "30");
  }
  assert.equal(J.rctHealPerCE(actor), 30);
});

test("an RCT awakened outside the Support Specialist keeps 10 HP per CE and the plain pool", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Yuji", system: { abilities: { wis: { value: 16 }, cha: { value: 10 } }, attributes: { prof: 3 } },
    items: [POOL, rctPool(), { name: "Reverse Cursed Technique", type: "feat", flags: { jjk5e: {} } }] });
  const J = env.jjk;
  await J.syncRCTStrength(actor);
  const pool = J.rctPoolOf(actor);
  assert.equal(pool.system.uses.max, "5 * @details.level * max(@abilities.wis.mod, @abilities.cha.mod)");
  assert.equal(pool.system.activities.BGwzqb2aPck3yZ7U.healing.bonus, "10");
  assert.equal(J.rctHealPerCE(actor), 10);
});

test("the Support Specialist regrows a lost limb with 1 CE (20 HP per CE)", async () => {
  const env = createEnv();
  await env.boot();
  const pool = { ...rctPool(), system: { ...rctPool().system, uses: { max: "100", spent: 0 } } };
  const actor = env.addActor({ name: "Shoko", system: { abilities: { wis: { value: 16 }, cha: { value: 10 } }, attributes: { prof: 3 } },
    items: [POOL, pool, { name: "Support Specialist", type: "class", system: { identifier: "support-specialist", levels: 5 } },
      { name: "Reverse Cursed Technique", type: "feat", flags: { jjk5e: {} } }] });
  const J = env.jjk;
  actor.system.abilities.wis.mod = 3;
  await J.setLimb(actor, "larm", "lost");
  assert.equal(await J.commitBodyTreatment(actor, "larm", 2), false);
  assert.equal(await J.commitBodyTreatment(actor, "larm", 1), 20);
  assert.equal(J.rctPoolOf(actor).system.uses.spent, 20);
  assert.equal(actor.getFlag("jjk5e", "limbs").larm, "ok");
  // A broken limb needs 10 HP: 1 CE, and the pool loses only those 10.
  await J.setLimb(actor, "rarm", "broken");
  assert.equal(await J.commitBodyTreatment(actor, "rarm", 1), 10);
  assert.equal(J.rctPoolOf(actor).system.uses.spent, 30);
});

test("general feats: fixes against the manual", () => {
  for (const name of ["Tough", "Gunner"]) assert.ok(feat(name).effects.every((e) => !e.disabled), name);
  const cep = feat("Cursed Energy Perception");
  assert.equal(cep.effects.length, 1);
  assert.equal(changes(cep).find((c) => c.key === "system.skills.prc.value").value, "2");
  assert.deepEqual(feat("Darkvision (1 PP)").effects[0].flags.jjk5e.levelTable.table, [[0, "60"], [8, "120"]]);
  assert.deepEqual(feat("Increased Speed (1 PP)").effects[0].flags.jjk5e.levelTable.table, [[0, "5"], [10, "10"]]);
  const burrow = feat("Alternate Movement Improvement (2 PP)").effects.find((e) => e.changes.some((c) => c.key.endsWith("burrow")));
  assert.deepEqual(burrow.flags.jjk5e.levelTable.table, [[0, "10"], [10, "15"]]);
  const poison = feat("Poisonous Weapon (2 PP)");
  assert.deepEqual(Object.values(poison.flags.jjk5e.dmgScale)[0], [[0, "2d4"], [6, "3d4"], [12, "4d4"]]);
  for (const name of ["Curse Weapon: Fangs (2 PP)", "Curse Weapon: Gnarled Fist (2 PP)"]) {
    const save = Object.values(feat(name).system.activities).find((a) => a.type === "save");
    assert.equal(save.save.dc.formula, "8 + @prof + @abilities.str.mod", name);
  }
  const flight = feat("Greater Flight Improvement (4 PP)");
  assert.deepEqual(Object.keys(flight.system.activities), []);
  assert.equal(changes(flight).find((c) => c.key === "system.attributes.movement.fly").value, "30");
  assert.equal(changes(flight).find((c) => c.key === "system.attributes.movement.hover").value, "true");
  const ham = feat("Heavy Armor Master").effects.find((e) => e.flags?.jjk5e?.requiresHeavyArmor);
  assert.equal(ham.changes.filter((c) => c.value === "-3").length, 3);
  for (const name of ["Perfect Form (Stirring)", "Perfect Form (Awakened)"]) {
    assert.equal(changes(feat(name)).filter((c) => /abilities\.(str|dex|con)\.max/.test(c.key) && c.value === "4").length, 3, name);
  }
  assert.ok(changes(feat("Perfect Form (Dormant)")).some((c) => c.key === "system.skills.prc.roll.mode"));
});

test("Heavy Armor Master reduction follows equipped heavy armor", async () => {
  const env = createEnv();
  await env.boot();
  const ham = feat("Heavy Armor Master");
  const actor = env.addActor({ name: "Todo", items: [{ name: ham.name, type: "feat", flags: ham.flags, effects: ham.effects },
    { name: "Plate", type: "equipment", system: { equipped: false, type: { value: "heavy" } } }] });
  const J = env.jjk;
  const effect = () => actor.items.find((i) => i.name === "Heavy Armor Master").effects.find((e) => e.flags?.jjk5e?.requiresHeavyArmor);
  await J.syncHeavyArmorEffects(actor);
  assert.equal(effect().disabled, true);
  await actor.items.find((i) => i.name === "Plate").update({ "system.equipped": true });
  await J.syncHeavyArmorEffects(actor);
  assert.equal(effect().disabled, false);
});
