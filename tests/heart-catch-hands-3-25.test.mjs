// 3.25.0: the Love Hands of Heart Catch are creatures (V.6: medium constructs with their own AC and HP).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { loveHandStats, loveHandShare, unarmedDie, LOVE_HANDS_CREATE, LOVE_HAND_STRIKE } from "../scripts/jjk5e-love-hands.mjs";

const docs = pack => JSON.parse(readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const technique = name => structuredClone(docs("techniques").find(d => d.name === name));
const handActor = () => structuredClone(docs("shikigami").find(d => d.name === "Love Hand"));

test("V.6 stats: AC is the CE save DC (+ proficiency with Handy); HP is 2, 3 or 4 times the CE score", () => {
  assert.deepEqual(loveHandStats({ dc: 13, score: 16, level: 1, prof: 2 }), { ac: 13, hp: 32 });
  assert.deepEqual(loveHandStats({ dc: 13, score: 16, level: 3, prof: 2 }), { ac: 15, hp: 32 });
  assert.deepEqual(loveHandStats({ dc: 15, score: 18, level: 6, prof: 3 }), { ac: 18, hp: 54 });
  assert.deepEqual(loveHandStats({ dc: 17, score: 20, level: 11, prof: 4 }), { ac: 21, hp: 80 });
  assert.equal(loveHandStats({}), null);
  assert.deepEqual([0, 9, 10, 25, -4, "x"].map(loveHandShare), [0, 0, 1, 2, 0, 0]);
});

test("The hands deal the user's unarmed die, the best among its classes, and keep 1d4 without one", () => {
  assert.equal(unarmedDie({ warrior: { die: { number: 1, faces: 8 } }, scout: { die: { number: 1, faces: 6 } } }), "1d8");
  assert.equal(unarmedDie({ juggernaut: { die: { number: 2, denomination: 6 } }, warrior: { die: { faces: 10 } } }), "2d6");
  assert.equal(unarmedDie({ strategist: {} }), null);
  assert.equal(unarmedDie(undefined), null);
});

async function world(level = 3) {
  const env = createEnv();
  await env.boot();
  const { game, context } = env;
  const scene = { id: "s1", name: "Dojo", uuid: "Scene.s1", grid: { size: 100, distance: 5, units: "ft" }, tokens: new Map() };
  scene.tokens[Symbol.iterator] = function () { return this.values(); };
  scene.tokens.filter = fn => [...scene.tokens.values()].filter(fn);
  scene.tokens.find = fn => [...scene.tokens.values()].find(fn);
  let n = 0;
  scene.createEmbeddedDocuments = async (_type, list) => list.map(data => {
    const id = "hand" + ++n;
    const token = { ...data, id, uuid: `Scene.s1.Token.${id}`, parent: scene };
    const actor = env.addActor({ ...handActor(), _id: "copy" + n, name: data.name });
    context.foundry.utils.mergeObject(actor.system, data.delta?.system ?? {});
    Object.defineProperty(actor, "token", { value: token });
    token.actor = actor;
    token.delete = async () => scene.tokens.delete(id);
    scene.tokens.set(id, token);
    return token;
  });
  game.scenes.set("s1", scene);
  context.canvas = { scene, tokens: { placeables: [] } };
  const base = env.addActor(handActor());
  base.getTokenDocument = async extra => ({ toObject: () => ({ name: "Love Hand", ...structuredClone(extra) }) });
  const caster = env.addActor({ name: "Todo", type: "character", items: [technique("Hands of Love"),
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }],
    flags: { jjk5e: { technique: "Heart Catch" } },
    system: { details: { level }, attributes: { prof: 2, hp: { value: 50, max: 50 } }, abilities: { wis: { value: 16 } } } });
  caster.getActiveTokens = () => [{ document: { x: 0, y: 0 } }];
  caster.applyDamage = async amount => { caster.system.attributes.hp.value -= amount; };
  const item = [...caster.items].find(i => i.name === "Hands of Love");
  const acts = item.system.activities;
  acts.get = id => acts[id];
  const uuids = context.fromUuid;
  context.fromUuid = async uuid => [...scene.tokens.values()].find(t => t.uuid === uuid) ?? uuids(uuid);
  const create = async () => {
    await env.Hooks.run("dnd5e.postUseActivity", { ...acts[LOVE_HANDS_CREATE], id: LOVE_HANDS_CREATE, item, actor: caster }, {}, { message: null });
    await env.settle?.();
  };
  return { env, scene, caster, item, create };
}

test("Creating the hands places two tokens with their AC and HP, and a second use replaces them", async () => {
  const { env, scene, caster, create } = await world(3);
  await create();
  assert.deepEqual(env.errors, []);
  assert.equal(scene.tokens.size, 2);
  const { cedc } = caster.getRollData().jjk;
  for (const token of scene.tokens) {
    assert.equal(token.actor.system.attributes.hp.max, 32);
    assert.equal(token.actor.system.attributes.ac.flat, cedc + 2);
    assert.equal(token.flags.jjk5e.summonedBy, caster.uuid);
  }
  await create();
  assert.equal(scene.tokens.size, 2, "never a third hand");
});

test("The user takes a tenth of the damage, and the effect ends when both hands fall", async () => {
  const { env, scene, caster, create } = await world(3);
  await create();
  const [effect] = await caster.createEmbeddedDocuments("ActiveEffect", [{ name: "Love Hands", flags: { jjk5e: { technique: "Heart Catch" } } }]);
  assert.ok(effect);
  const [one, two] = [...scene.tokens];
  await env.Hooks.run("dnd5e.applyDamage", one.actor, 25, {});
  await new Promise(r => setTimeout(r, 5));
  assert.equal(caster.system.attributes.hp.value, 48);
  await env.Hooks.run("dnd5e.applyDamage", one.actor, 9, {});
  await env.Hooks.run("dnd5e.applyDamage", one.actor, 40, { midiUndo: true });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(caster.system.attributes.hp.value, 48);
  await one.actor.update({ "system.attributes.hp.value": 0 });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(scene.tokens.size, 1);
  assert.equal(caster.effects.size, 1, "one hand is still there");
  await two.actor.update({ "system.attributes.hp.value": 0 });
  await new Promise(r => setTimeout(r, 5));
  assert.equal(scene.tokens.size, 0);
  assert.equal(caster.effects.size, 0);
  assert.deepEqual(env.errors, []);
});

test("Dropping the Love Hands effect removes both tokens", async () => {
  const { scene, caster, create } = await world(1);
  await create();
  assert.equal(scene.tokens.size, 2);
  const [effect] = await caster.createEmbeddedDocuments("ActiveEffect", [{ name: "Love Hands", flags: { jjk5e: { technique: "Heart Catch" } } }]);
  await effect.delete();
  await new Promise(r => setTimeout(r, 5));
  assert.equal(scene.tokens.size, 0);
});

test("A hand strikes 5 ft beyond the distance it can be at", () => {
  const strike = technique("Hands of Love").system.activities[LOVE_HAND_STRIKE];
  const at = level => Number(new Function("return " + strike.range.value.replace("floor(min(@details.level, 3) / 3)", `Math.floor(Math.min(${level}, 3) / 3)`))());
  assert.deepEqual([1, 2, 3, 20].map(at), [20, 20, 35, 35]);
});
