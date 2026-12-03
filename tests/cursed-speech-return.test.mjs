import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const words = JSON.parse(fs.readFileSync(new URL("../src/packs/jjk5e-techniques/power-of-words_PYKTN7ypRA7nj61N.json", import.meta.url), "utf8"));
const activity = Object.values(words.system.activities).find(entry => entry.name.startsWith("Return"));
const sourceEffect = words.effects.find(effect => effect._id === activity.effects[0]._id);

async function setup() {
  const env = createEnv();
  await env.boot();
  const caster = env.addActor({ name: "Speaker", type: "character", items: [words] });
  const summoner = env.addActor({ name: "Summoner", type: "character" });
  const item = caster.items.get(words._id);
  const source = item.effects.get(sourceEffect._id);
  const scene = { id: "combat", tokens: new env.game.scenes.constructor() };
  env.game.scenes.set(scene.id, scene);
  env.context.canvas = { scene: { id: "gm-is-on-a-different-scene" } };

  function token(actor, id, { flags = {}, linked = false } = {}) {
    const doc = { id, parent: scene, uuid: `Scene.${scene.id}.Token.${id}`, name: actor.name, actor, actorId: actor.id, actorLink: linked, flags,
      async delete() { scene.tokens.delete(id); await env.Hooks.run("deleteToken", this); } };
    if (!linked) {
      Object.defineProperty(actor, "isToken", { value: true });
      actor.token = doc;
    }
    scene.tokens.set(id, doc);
    return doc;
  }
  const apply = async (target, changes = {}) => {
    const [effect] = await target.createEmbeddedDocuments("ActiveEffect", [{ ...sourceEffect, origin: source.uuid, ...changes }]);
    await env.settle();
    return effect;
  };
  return { ...env, caster, summoner, item, source, scene, token, apply };
}

test("the native failed-save effect withdraws only the marked summon and updates its registry", async () => {
  const env = await setup();
  const summon = env.addActor({ name: "Dog", type: "npc", system: { attributes: { hp: { value: 10 } } } });
  const normal = env.addActor({ name: "Guard", type: "npc" });
  const dog = env.token(summon, "summoned");
  env.jjk.SUMMONS.stamp(dog, { summoner: env.summoner });
  await env.Hooks.run("createToken", dog, {}, env.game.user.id);
  const recordId = dog.flags.jjk5e.summon.id;
  assert.equal(env.summoner.getFlag("jjk5e", "summonRegistry").entries[recordId].state, "active");
  env.token(normal, "normal");

  await env.apply(summon);
  assert.equal(env.scene.tokens.has("summoned"), false);
  assert.equal(env.scene.tokens.has("normal"), true);
  assert.equal(env.game.actors.get(summon.id), summon, "the world actor survives");
  assert.equal(env.summoner.getFlag("jjk5e", "summonRegistry").entries[recordId].state, "dismissed");
  assert.deepEqual(env.errors, []);
});

test("Midi-QOL and DAE effect data work with a native summon and an item origin", async () => {
  const env = await setup();
  const summon = env.addActor({ name: "Spirit", type: "npc", flags: { dnd5e: { summon: { origin: "Actor.summoner.Item.summoning" } } } });
  env.token(summon, "spirit");
  assert.equal(activity.effects[0].onSave, false);
  await env.apply(summon, { origin: env.item.uuid,
    flags: { ...sourceEffect.flags, dae: { activity: `${env.item.uuid}.Activity.${activity._id}` } } });
  assert.equal(env.scene.tokens.has("spirit"), false);
  assert.deepEqual(env.errors, []);
});

test("unrelated effects, ordinary creatures and ambiguous linked tokens leave the map intact", async () => {
  const env = await setup();
  const normal = env.addActor({ name: "Guard", type: "npc" });
  env.token(normal, "normal");
  const effect = await env.apply(normal);
  assert.equal(normal.effects.has(effect.id), false);
  assert.equal(env.scene.tokens.has("normal"), true);

  const links = env.addActor({ name: "Linked", type: "npc" });
  const flags = { jjk5e: { summonedBy: env.summoner.uuid } };
  env.token(links, "one", { linked: true, flags });
  env.token(links, "two", { linked: true });
  await env.apply(links);
  assert.equal(env.scene.tokens.has("one"), true);
  assert.equal(env.scene.tokens.has("two"), true);

  const summon = env.addActor({ name: "Other summoned creature", type: "npc" });
  env.token(summon, "other", { flags });
  const copied = await env.apply(summon, { origin: env.item.effects.find(entry => entry.id !== env.source.id).uuid });
  assert.equal(summon.effects.has(copied.id), true);
  assert.equal(env.scene.tokens.has("other"), true);
  assert.deepEqual(env.errors, []);
});

test("the active GM refuses an effect applied by a player who does not own its source", async () => {
  const env = await setup();
  const player = { id: "player", isGM: false, active: true };
  env.game.users.set(player.id, player);
  env.caster.testUserPermission = () => false;
  const summon = env.addActor({ name: "Summoned", type: "npc" });
  env.token(summon, "summoned", { flags: { jjk5e: { summonedBy: env.summoner.uuid } } });
  const effect = new env.ActiveEffect({ ...sourceEffect, origin: env.source.uuid }, summon);
  await env.Hooks.run("createActiveEffect", effect, {}, player.id);
  assert.equal(env.scene.tokens.has("summoned"), true);
  assert.deepEqual(env.errors, []);
});
