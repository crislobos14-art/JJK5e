// 2.29.23: the hooks added in 2.29.14–2.29.21 run end to end through the Foundry mock (create/delete fire hooks).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup() {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  return { env, J: env.jjk };
}
const settle = () => new Promise((r) => setTimeout(r, 30));

test("Mental Corruption: two +25% markers stack to 50%, markers vanish, deleting the summary clears it", async () => {
  const { env } = await setup();
  const target = env.addActor({ type: "npc", name: "Target" });
  const marker = { name: "Mental Corruption +25%", flags: { jjk5e: { mentalCorruption: 25 } } };
  await target.createEmbeddedDocuments("ActiveEffect", [marker]);
  await settle();
  await target.createEmbeddedDocuments("ActiveEffect", [marker]);
  await settle();
  const summary = target.effects.find((e) => e.flags?.jjk5e?.mentalCorruptionState !== undefined);
  assert.ok(summary, "summary exists");
  assert.equal(summary.flags.jjk5e.mentalCorruptionState, 50);
  assert.match(summary.name, / 50%$/);
  assert.ok(!target.effects.some((e) => e.flags?.jjk5e?.mentalCorruption), "markers removed");
  assert.deepEqual(target.getFlag("jjk5e", "mentalCorruption"), { total: 50, rooted: true, mania: false });
  await summary.delete();
  await settle();
  assert.equal(target.getFlag("jjk5e", "mentalCorruption"), undefined);
  assert.deepEqual(env.errors, []);
});

test("exhaustion outcomes add real levels each time and cap at 6", async () => {
  const { env } = await setup();
  const a = env.addActor({ type: "character", name: "PC", system: { attributes: { exhaustion: 4 } } });
  const m = { name: "+1 exhaustion", flags: { jjk5e: { addExhaustion: 1 } } };
  await a.createEmbeddedDocuments("ActiveEffect", [m]); await settle();
  await a.createEmbeddedDocuments("ActiveEffect", [m]); await settle();
  await a.createEmbeddedDocuments("ActiveEffect", [m]); await settle();
  assert.equal(a.system.attributes.exhaustion, 6);
  assert.ok(!a.effects.some((e) => e.flags?.jjk5e?.addExhaustion), "markers removed");
});

test("only the active GM writes: a player creating the marker changes nothing", async () => {
  const { env } = await setup();
  env.game.user.isGM = false;
  const a = env.addActor({ type: "character", name: "PC", system: { attributes: { exhaustion: 0 } } });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "x", flags: { jjk5e: { addExhaustion: 2 } } }]);
  await settle();
  assert.equal(a.system.attributes.exhaustion, 0);
});

test("a sorcerer NPC created in the world gets its CE bar from the createActor/createItem hooks", async () => {
  const { env } = await setup();
  const npc = env.addActor({ type: "npc", name: "Sorcerer", system: { details: { cr: 2 } } });
  await npc.createEmbeddedDocuments("Item", [{ name: "Blood Manipulation", type: "spell", flags: { jjk5e: { technique: "Blood Manipulation" } } }]);
  await settle();
  const pools = npc.items.filter((i) => i.flags?.jjk5e?.cePool);
  assert.equal(pools.length, 1);
  assert.equal(pools[0].system.uses.max, "10");
});

test("Frostbite: the ice's restrained brings −2 and 1 temporary exhaustion, and leaves with it", async () => {
  const { env } = await setup();
  const caster = env.addActor({ type: "character", name: "Ice user" });
  const [ice] = await caster.createEmbeddedDocuments("Item", [
    { name: "Ice Creation", type: "spell", flags: { jjk5e: { technique: "Ice Formation" } } },
    { name: "Frostbite", type: "feat" }]);
  const target = env.addActor({ type: "npc", name: "Target" });
  const [r] = await target.createEmbeddedDocuments("ActiveEffect", [{ name: "Restrained", statuses: ["restrained"], origin: ice.uuid }]);
  await settle();
  const frost = target.effects.find((e) => e.flags?.jjk5e?.frostbiteOf === r.id);
  assert.ok(frost, "Frostbite created");
  await r.delete();
  await settle();
  assert.ok(!target.effects.some((e) => e.flags?.jjk5e?.frostbiteOf), "Frostbite removed");
});

test("2.30.0: the panel's ±5 moves the corruption and back to zero clears it", async () => {
  const { env, J } = await setup();
  const a = env.addActor({ type: "character", name: "PC" });
  assert.equal(await J.adjustCorruption(a, 5), 5);
  assert.equal(await J.adjustCorruption(a, 5), 10);
  assert.ok(a.effects.some((e) => e.flags?.jjk5e?.mentalCorruptionState === 10));
  assert.equal(await J.adjustCorruption(a, -5), 5);
  assert.equal(await J.adjustCorruption(a, -5), 0);
  assert.equal(a.getFlag("jjk5e", "mentalCorruption"), undefined);
  assert.ok(!a.effects.some((e) => e.flags?.jjk5e?.mentalCorruptionState !== undefined));
});

test("2.30.0: a damage reaction spends its CE, rolls the reduction and gives the HP back", async () => {
  const { env, J } = await setup();
  const a = env.addActor({ type: "character", name: "PC", system: { attributes: { hp: { value: 10, max: 40 } }, abilities: { wis: { value: 16, mod: 3 }, cha: { value: 10, mod: 0 } } },
    items: [
      { name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } },
      { name: "Kinetic Absorption", type: "feat", system: { activities: { onP8BwiFSEOWGej5: { _id: "onP8BwiFSEOWGej5", type: "utility", name: "Reaction (1 CE)" } } },
        flags: { jjk5e: { ceCosts: { onP8BwiFSEOWGej5: 1 }, damageReaction: { activity: "onP8BwiFSEOWGej5", formula: "5", label: "Kinetic Absorption" } } } }] });
  const item = a.items.find((i) => i.name === "Kinetic Absorption");
  assert.equal(await J.useDamageReaction(a.uuid, item.id, { hp: 12, temp: 0 }), true);
  assert.equal(a.system.attributes.hp.value, 15);
  const pool = a.items.find((i) => i.flags?.jjk5e?.cePool);
  assert.equal(Number(pool.system.uses.spent), 1);
});

test("2.30.0: Fortress's resistance ends with its temporary hit points", async () => {
  const { env } = await setup();
  const a = env.addActor({ type: "character", name: "PC", system: { attributes: { hp: { value: 20, max: 20, temp: 12 } } } });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Fortress", flags: { jjk5e: { endsWithTempHP: true } } }]);
  await a.update({ "system.attributes.hp.temp": 4 });
  await settle();
  assert.ok(a.effects.some((e) => e.flags?.jjk5e?.endsWithTempHP));
  await a.update({ "system.attributes.hp.temp": 0 });
  await settle();
  assert.ok(!a.effects.some((e) => e.flags?.jjk5e?.endsWithTempHP));
});

test("2.30.1: the reduction gives back hit points first, then the temporary ones the hit ate", async () => {
  const { env, J } = await setup();
  const a = env.addActor({ type: "character", name: "PC", system: { attributes: { hp: { value: 18, max: 40, temp: 0 } } },
    items: [{ name: "Flow Technique", type: "feat", system: { activities: { F1: { _id: "F1", type: "utility", name: "Flow" } } },
      effects: [{ _id: "Resid", name: "Flow: residual damage", transfer: false }],
      flags: { jjk5e: { damageReaction: { activity: "F1", formula: "6", label: "Flow", applyEffects: ["Resid"] } } } }] });
  const item = a.items.find((i) => i.name === "Flow Technique");
  assert.equal(await J.useDamageReaction(a.uuid, item.id, { hp: 2, temp: 3 }), true);
  assert.equal(a.system.attributes.hp.value, 20);
  assert.equal(a.system.attributes.hp.temp, 3);
  assert.ok(a.effects.some((e) => e.name === "Flow: residual damage"));
});

test("2.30.1: lowering Mental Corruption stops at its floor, so a later rise shows", async () => {
  const { env, J } = await setup();
  const a = env.addActor({ type: "character", name: "PC", flags: { jjk5e: { mentalCorruption: { up: 30, down: 0, mania: false } } } });
  await J.adjustCorruption(a, -5);
  await J.adjustCorruption(a, -5);
  assert.equal(a.getFlag("jjk5e", "mentalCorruption").total, 25);
  await J.adjustCorruption(a, 5);
  assert.equal(J.corruptionTotalOf(a), 30);
});

test("Mental Corruption can fall below 100 and rise again through an applied effect", async () => {
  const { env, J } = await setup();
  const target = env.addActor({ type: "npc", flags: { jjk5e: { mentalCorruption: { up: 100, down: 0, mania: false } } } });
  assert.equal(await J.adjustCorruption(target, -5), 95);
  await target.createEmbeddedDocuments("ActiveEffect", [{ flags: { jjk5e: { mentalCorruption: 5 } } }]);
  await settle();
  assert.equal(J.corruptionTotalOf(target), 100);
  assert.ok(target.effects.some((effect) => effect.flags?.jjk5e?.mentalCorruptionState === 100));
  assert.deepEqual(env.errors, []);
});

test("the Madness Inducement pulse respects the caster cap and the GM can adjust separately", async () => {
  const { env, J } = await setup();
  const source = env.addActor({ type: "character", system: { details: { level: 11 } } });
  const [madness] = await source.createEmbeddedDocuments("Item", [{ name: "Madness Inducement", type: "spell" }]);
  const target = env.addActor({ type: "npc", flags: { jjk5e: { mentalCorruption: { total: 25, rooted: false } } } });
  const flags = { jjk5e: { mentalCorruption: 5, madnessCap: true } };
  await target.createEmbeddedDocuments("ActiveEffect", [{ origin: madness.uuid, flags }]);
  await settle();
  assert.equal(J.corruptionTotalOf(target), 25);
  await source.createEmbeddedDocuments("Item", [{ name: "Obsession and Insanity", type: "feat" }]);
  await target.createEmbeddedDocuments("ActiveEffect", [{ origin: madness.uuid, flags: { jjk5e: { ...flags.jjk5e, mentalCorruption: 80 } } }]);
  await settle();
  assert.equal(J.corruptionTotalOf(target), 75);
  assert.equal(await J.adjustCorruption(target, 5), 80);
  await target.createEmbeddedDocuments("ActiveEffect", [{ origin: madness.uuid, flags }]);
  await settle();
  assert.equal(J.corruptionTotalOf(target), 80);
  assert.deepEqual(env.errors, []);
});

test("the affected actor's panel rolls the current Paranoia die and skips the roll at 100%", async () => {
  const { env, J } = await setup();
  const target = env.addActor({ type: "npc", name: "Target" });
  await J.rollCorruptionParanoia(target);
  assert.equal(env.chat.length, 0);
  for (const [total, die] of [[25, 10], [50, 6], [75, 4]]) {
    await target.setFlag("jjk5e", "mentalCorruption", { total, rooted: total > 25 });
    env.dice.push(2);
    await J.rollCorruptionParanoia(target);
    assert.equal(env.chat.at(-1).roll.dice[0].faces, die);
    assert.equal(env.chat.at(-1).roll.total, 2);
    assert.match(env.chat.at(-1).flavor, /AttackNearest/);
  }
  await target.setFlag("jjk5e", "mentalCorruption", { total: 100, rooted: true });
  await J.rollCorruptionParanoia(target);
  assert.equal(env.chat.at(-1).roll, undefined);
  assert.match(env.chat.at(-1).content, /AttackNearest/);
});
