// 2.83.0 · class features against JJK 5e V.6.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
const features = JSON.parse(readFileSync(new URL("../data/jjk5e-class-features.json", import.meta.url), "utf8")).documents;
const feature = name => {
  const hits = features.filter(item => item.name === name);
  assert.equal(hits.length, 1, name);
  return structuredClone(hits[0]);
};
const changes = effect => effect.changes.map(change => [change.key, change.mode, change.value]);

test("Focus grants advantage on Strength checks and saves and adds the proficiency bonus to melee damage", () => {
  const [effect, heavy] = feature("Focus").effects;
  assert.equal(effect.flags.jjk5e.group, "focus");
  for (const row of [["system.abilities.str.check.roll.mode", 2, "1"], ["system.abilities.str.save.roll.mode", 2, "1"],
    ["system.traits.dr.value", 2, "slashing"]])
    assert.ok(changes(effect).some(change => JSON.stringify(change) === JSON.stringify(row)), row[0]);
  // Since 3.49 the bonus goes only to the melee damage that uses Strength, so it left the general melee bonus
  // (emulator-3-49 rolls both), and heavy armor keeps the focus without its benefits.
  assert.equal(effect.flags.jjk5e.strengthDamage, "@prof");
  assert.ok(!changes(effect).some(([key]) => key === "system.bonuses.mwak.damage"));
  assert.deepEqual([effect.flags.jjk5e.heavyArmor, heavy.flags.jjk5e.heavyArmor, heavy.flags.jjk5e.group, heavy.changes.length], ["none", "only", "focus", 0]);
});

test("Restrained Body adds Perception proficiency, or expertise when already proficient", () => {
  const [effect] = feature("Restrained Body").effects;
  assert.ok(changes(effect).some(([key, mode, value]) => key === "system.skills.prc.value" && mode === 2 && value === "1"));
  assert.ok(effect.flags.jjk5e.levelTable.keys.every(key => key.endsWith(".max")), "the level table only rewrites score maximums");
});

test("God of War raises the physical scores by 4 and grants every save and nonmagical physical immunity", () => {
  const [effect] = feature("God of War").effects;
  const rows = changes(effect);
  for (const ability of ["str", "dex", "con"]) {
    assert.ok(rows.some(([key, mode, value]) => key === `system.abilities.${ability}.value` && mode === 2 && value === "4"));
    assert.ok(rows.some(([key]) => key === `system.abilities.${ability}.check.roll.mode`));
  }
  assert.equal(rows.filter(([key]) => key.endsWith(".proficient")).length, 6);
  assert.deepEqual(rows.filter(([key]) => key.startsWith("system.traits.di")).map(([, , value]) => value), ["bludgeoning", "piercing", "slashing", "mgc"]);
  assert.equal(effect.transfer, true);
});

test("Interception rolls the damage it prevents", () => {
  for (const [name, die] of [["Interception", "1d10"], ["Improved Interception", "1d12"]]) {
    const [use] = Object.values(feature(name).system.activities);
    assert.equal(use.roll.formula, `${die} + @prof`);
  }
});

test("Reckless Blows gives advantage to attacks against the reckless Juggernaut", async () => {
  const env = createEnv();
  await env.boot();
  const reckless = feature("Reckless Blows");
  const juggernaut = env.addActor({ name: "Juggernaut", type: "character", items: [reckless] });
  const attacker = env.addActor({ name: "Attacker", type: "character" });
  const target = { actor: juggernaut };
  env.game.user.targets = new Set([target]);
  const calm = { subject: { actor: attacker, attack: { type: { value: "ranged" } } } };
  env.jjk.onPreRollAttack(calm, {});
  assert.notEqual(calm.advantage, true);
  await juggernaut.items.find(item => item.name === "Reckless Blows").effects.find(() => true).update({ disabled: false });
  const attack = { subject: { actor: attacker, attack: { type: { value: "ranged" } } } };
  env.jjk.onPreRollAttack(attack, {});
  assert.equal(attack.advantage, true);
});
