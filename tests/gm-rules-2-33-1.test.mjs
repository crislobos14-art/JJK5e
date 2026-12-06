// 2.33.1: rules once left to the GM.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const all = ["techniques", "feats"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url), "utf8")).documents);
const byId = (id) => all.find((d) => d._id === id);

test("Dismantle: critical range by level and advantage against unseeing targets", async () => {
  const env = createEnv();
  await env.boot();
  const d = byId("7EnbbkEp3o7f0VLb");
  const attack = (level, passive) => {
    const a = env.addActor({ type: "character", name: `S${level}`, system: { details: { level }, attributes: { prof: 3 }, abilities: { wis: { value: 16, mod: 3 } } },
      items: [{ name: d.name, type: "feat", flags: d.flags }] });
    const target = env.addActor({ type: "npc", name: "T", system: { skills: { prc: { passive } } } });
    env.game.user.targets = new Set([{ actor: target }]);
    const config = { subject: { id: "JFolT83oXSYI2EbK", item: [...a.items][0], actor: a }, rolls: [{ options: {} }] };
    env.Hooks.call("dnd5e.preRollAttackV2", config, {}, {});
    return config;
  };
  assert.equal(attack(2, 20).rolls[0].options.criticalSuccess ?? 20, 20);
  assert.equal(attack(6, 20).rolls[0].options.criticalSuccess, 18);
  assert.equal(attack(18, 20).rolls[0].options.criticalSuccess, 16);
  assert.equal(attack(1, 10).advantage, true, "passive 10 < DC 14");
  assert.notEqual(attack(1, 20).advantage, true);
});

test("Teleport marks last a week from 6th level; marking is a free action at 11th", () => {
  const d = byId("XgpkqX2WVbuoEe3W");
  assert.deepEqual(d.effects.find((e) => e._id === "1j3uCWbTk9THYKCU").flags.jjk5e.durationByLevel, [[1, 7200], [6, 100800]]);
  assert.equal(d.flags.jjk5e.activationByLevel.wqrqC6e1z4KlqTfS[0], 11);
});

test("Divebomb: +1d4 per 15 ft in a straight line; Fortissimo maximizes the next damage roll", async () => {
  const fc = byId("bWsg0w91O42mU8As").system.activities.DivebombStraight;
  assert.equal(fc.damage.parts[0].denomination, 4);
  assert.equal(fc.damage.parts[0].scaling.number, 1);
  const env = createEnv();
  await env.boot();
  const f = byId("rCDSPQOLsec0G2cg");
  const a = env.addActor({ type: "npc", name: "Singer", items: [{ name: f.name, type: "feat", flags: f.flags }] });
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "jtwAr9qjqwfeHwW5", item: [...a.items][0], actor: a }, {}, {});
  await env.settle();
  const config = { subject: { actor: a }, rolls: [{ parts: ["2d8 + 1d6[fire] + 3"] }] };
  env.Hooks.call("dnd5e.preRollDamageV2", config, {}, {});
  assert.equal(config.rolls[0].parts[0], "16 + 6[fire] + 3");
  await env.settle();
  assert.ok(!a.getFlag("jjk5e", "maximizeNextDamage"), "only the next roll");
});

test("Cursed Doll Transformation shares a quarter of the damage, ignoring resistances", async () => {
  const env = createEnv();
  await env.boot();
  const doll = env.addActor({ type: "npc", name: "Doll" });
  const victim = env.addActor({ type: "npc", name: "Victim", system: { attributes: { hp: { value: 30, max: 30 } } } });
  const calls = [];
  victim.applyDamage = async (d, o) => { calls.push([d, o]); };
  await doll.createEmbeddedDocuments("ActiveEffect", [{ name: "Living Straw Doll", disabled: false }]);
  await doll.setFlag("jjk5e", "strawDollLink", { uuid: victim.uuid, until: 1e9 });
  env.Hooks.callAll("dnd5e.applyDamage", doll, 13, {});
  await env.settle();
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0][0].value, 4);
  assert.equal(calls[0][1].ignore, true);
});
