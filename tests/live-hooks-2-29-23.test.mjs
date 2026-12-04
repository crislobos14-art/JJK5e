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
  assert.equal(summary.name, "Mental Corruption 50%");
  assert.ok(!target.effects.some((e) => e.flags?.jjk5e?.mentalCorruption), "markers removed");
  assert.deepEqual(target.getFlag("jjk5e", "mentalCorruption"), { up: 50, down: 0, mania: false });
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
