// 3.26: a world that already imported the module gets the new creatures and the corrected traits, once, without losing edits.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const creatures = JSON.parse(readFileSync(new URL("../data/jjk5e-shikigami.json", import.meta.url))).documents;

test("An imported world gets the new creatures and keeps what the table edited", async () => {
  const env = createEnv({});
  await env.boot();
  const { game, context: ctx, jjk: J } = env;
  await game.settings.set("jjk5e", "creatureVersion", 0);
  const read = [];
  ctx.fetch = async url => { const file = String(url).split("modules/jjk5e/")[1]; read.push(file);
    return { ok: true, json: async () => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url))) }; };
  ctx.Actor.createDocuments = async list => list.map(d => env.addActor(structuredClone(d)));

  const source = creatures.find(d => d.name === "Round Deer"), heals = source.items.filter(i => Object.values(i.system.activities ?? {}).some(a => a.type === "heal"));
  assert.ok(heals.length >= 2);
  const old = structuredClone(source);
  old.name = "Our deer";
  old.flags.jjk5e = { ...old.flags.jjk5e, worldCopy: true };
  delete old.flags.jjk5e.automationVersion;
  for (const i of old.items) i.system.activities = {};
  old.items.find(i => i._id === heals[1]._id).system.description.value = "<p>House rule</p>";
  const deer = env.addActor(old);

  assert.equal(await J.updateWorldCreatures(), true);
  assert.equal([...game.actors.values()].filter(a => a.flags?.jjk5e?.worldCopy).length, creatures.length);
  assert.equal(game.actors.get(source._id), deer);
  assert.equal(deer.name, "Our deer");
  assert.ok(Object.keys(deer.items.get(heals[0]._id).system.activities).length > 0, "corrected trait");
  assert.equal(Object.keys(deer.items.get(heals[1]._id).system.activities).length, 0, "edited trait");
  assert.deepEqual(read, ["data/jjk5e-shikigami.json"], "tables and macros are not rebuilt");
  assert.equal(await J.updateWorldCreatures(), false);
});

test("3.28 · Each creature has its own picture; a world keeps the images the table chose", async () => {
  const tokens = creatures.filter(d => d.img.includes("/icons/tokens/"));
  assert.equal(tokens.length, 22);
  assert.equal(new Set(creatures.map(d => d.img)).size, creatures.length, "two creatures share a picture");
  for (const d of tokens) assert.equal(d.prototypeToken.texture.src, d.img, d.name);
  const env = createEnv({});
  await env.boot();
  const source = creatures.find(d => d.name === "Kitsune"), old = "modules/jjk5e/icons/techniques/starlight-symphony.svg";
  const make = (id, img, src) => env.addActor({ ...structuredClone(source), _id: id, img, prototypeToken: { texture: { src } }, flags: { jjk5e: { automationVersion: 327 } } });
  const plain = make("plainKitsune0001", old, old), edited = make("ourKitsune000001", old, "worlds/ours/fox.webp");
  await env.jjk.refreshShikigamiCopy(plain, source);
  await env.jjk.refreshShikigamiCopy(edited, source);
  assert.deepEqual([plain.img, plain.prototypeToken.texture.src], [source.img, source.img]);
  assert.deepEqual([edited.img, edited.prototypeToken.texture.src], [source.img, "worlds/ours/fox.webp"]);
});
