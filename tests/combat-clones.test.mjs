import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv, expectErrors } from "./harness/foundry-mock.mjs";
// Failures that this file makes on purpose.
expectErrors(/Foundry rejected placement/, /Token update timed out/);

const sourceItem = (filename) => JSON.parse(fs.readFileSync(new URL(`../src/packs/jjk5e-techniques/${filename}.json`, import.meta.url), "utf8"));
const oneManArmy = sourceItem("one-man-army_BTUW78kwj863OxX0");
const twiceTheFun = sourceItem("twice-the-fun_huWZEPcUrmqk36im");
const bodyClone = sourceItem("body-clone_LyLbkXAvBNfW1loQ");

async function setup({ item, midi = false, reject = false, canvasOnGM = true, settings } = {}) {
  const env = createEnv({ settings });
  env.game.modules.get("midi-qol").active = midi;
  await env.boot();
  const caster = env.addActor({ name: "Caster", system: { attributes: { hp: { value: 31, max: 42, tempmax: 4, effectiveMax: 46 } } } });
  const [technique] = await caster.createEmbeddedDocuments("Item", [item]);
  const [pool] = await caster.createEmbeddedDocuments("Item", [
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "22", spent: 0 } } }
  ]);
  const activity = Object.values(technique.system.activities)[0];
  Object.assign(activity, { id: activity._id, actor: caster, item: technique });
  if (settings?.transactionalCE) env.jjk.CE_ADAPTER_TARGETS.add(`CONFIG.DND5E.activityTypes.${activity.type}.documentClass.prototype.consume`);
  const tokens = new env.game.scenes.constructor();
  const gmCanvas = { scene: { id: "gm-scene" } };
  const scene = {
    id: "test-scene", grid: { size: 100, distance: 5 }, dimensions: { sceneRect: { x: 0, y: 0, width: 400, height: 400 } }, tokens,
    async createEmbeddedDocuments(type, entries) {
      assert.equal(type, "Token");
      if (reject === true) return [];
      const create = (entry, n) => {
        const id = `clone-${tokens.size}-${n}`;
        const token = { ...structuredClone(entry), id, uuid: `Scene.${this.id}.Token.${id}`, parent: this,
          actor: { system: entry.delta.system, items: pool ? [{ ...pool, flags: pool.flags, system: { uses: { ...pool.system.uses, ...entry.delta.items?.[0]?.system?.uses } } }] : [] },
          async setFlag(namespace, key, value) { this.flags[namespace][key] = value; },
          async delete() { tokens.delete(id); await env.Hooks.run("deleteToken", this); } };
        tokens.set(id, token);
        return token;
      };
      if (reject === "throw") {
        create(entries[0], 0);
        throw new Error("Foundry rejected placement after creating an embedded document");
      }
      return entries.map(create);
    },
    async deleteEmbeddedDocuments(type, ids) {
      assert.equal(type, "Token");
      for (const id of ids) await tokens.get(id)?.delete();
    }
  };
  const origin = { id: "caster-token", actorId: caster.id, actorLink: true, x: 300, y: 100, width: 1, height: 1, parent: scene, disposition: 1 };
  tokens.set(origin.id, origin);
  env.game.scenes.set(scene.id, scene);
  env.context.canvas = { scene, tokens: { controlled: [{ document: origin }] } };
  caster.getTokenDocument = async (data, options) => {
    assert.equal(options.parent, scene);
    for (const [index, entry] of (data.delta.items ?? []).entries()) {
      assert.ok(entry._id && entry.name && entry.type, `items[${index}]: missing Item fields`);
    }
    return { toObject: () => ({ ...data, actorId: caster.id }) };
  };
  const owner = { id: "player", active: true, viewedScene: scene.id };
  caster.testUserPermission = (user, level) => user === owner && level === "OWNER";
  const gm = { ...env.game.user, isSelf: true };
  const useAsPlayer = async (scaling = 0, results = {}) => {
    env.game.user = { ...owner, isGM: false, targets: new Set(), can: () => false };
    env.game.users.activeGM = { ...gm, async query(key, payload) {
      const player = env.game.user, playerCanvas = env.context.canvas;
      env.game.user = gm;
      if (canvasOnGM) env.context.canvas = gmCanvas;
      try { return await env.context.CONFIG.queries[key](payload, { user: owner }); }
      finally { env.game.user = player; env.context.canvas = playerCanvas; }
    } };
    const config = { scaling, ...(midi ? { workflow: { activity } } : {}) };
    assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, config), true);
    if (settings?.transactionalCE) assert.ok(await env.jjk.consumeWithCE(async () => ({}), activity, config, { create: false }));
    else assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, config), true);
    await env.Hooks.run("dnd5e.postUseActivity", activity, config, results);
    await env.settle();
  };
  const clones = () => tokens.filter(tk => tk.flags?.jjk5e?.cloneOrigin === caster.uuid);
  return { env, caster, activity, pool, scene, origin, owner, gm, useAsPlayer, clones };
}

test("player using One Man Army without token creation permission spawns a clone on their own scene", async () => {
  const { env, pool, origin, useAsPlayer, clones } = await setup({ item: oneManArmy });
  const results = {};
  await useAsPlayer(0, results);
  await useAsPlayer(0, results);
  assert.equal(clones().length, 1);
  const [clone] = clones();
  assert.equal(clone.actorLink, false);
  assert.equal(clone.disposition, origin.disposition);
  assert.equal(clone.actor.system.attributes.hp.value, 12);
  assert.equal(clone.actor.system.attributes.hp.tempmax, -30);
  assert.equal(env.jjk.poolValue(pool), 19);
  assert.deepEqual(env.errors, []);
});

test("Twice the Fun creates distinct clones inside the scene and spends 3 CE per clone with Midi-QOL", async () => {
  const { env, pool, scene, useAsPlayer, clones } = await setup({ item: twiceTheFun, midi: true });
  await useAsPlayer(1);
  assert.equal(clones().length, 2);
  assert.equal(new Set(clones().map(tk => `${tk.x},${tk.y}`)).size, 2);
  assert.ok(clones().every(tk => tk.x >= 0 && tk.x + 100 <= scene.dimensions.sceneRect.width));
  assert.equal(env.jjk.poolValue(pool), 16);
  assert.deepEqual(env.errors, []);
});

test("Body Clone spends 6 CE then splits HP and remaining CE; failed creation preserves both", async () => {
  const failed = await setup({ item: bodyClone, reject: true });
  await failed.useAsPlayer();
  assert.equal(failed.clones().length, 0);
  assert.equal(failed.env.jjk.poolValue(failed.pool), 22);
  assert.equal(failed.caster.system.attributes.hp.value, 31);
  assert.equal(failed.caster.system.attributes.hp.tempmax, 4);
  assert.ok(failed.env.notes.some(([type, key]) => type === "warn" && key === "Clone.CreationFailed"));
  const { env, pool, caster, gm, useAsPlayer, clones } = await setup({ item: bodyClone });
  await useAsPlayer();
  assert.equal(clones().length, 1);
  const clone = clones()[0];
  assert.equal(clone.flags.jjk5e.bodyClone.ce, 8);
  assert.equal(clone.flags.jjk5e.cloneExpiry, undefined);
  assert.equal(clone.actor.system.attributes.hp.value, 16);
  assert.equal(caster.system.attributes.hp.value, 15);
  assert.equal(caster.system.attributes.hp.tempmax, -19);
  assert.equal(env.jjk.poolValue(pool), 8);
  env.game.user = gm;
  await clone.delete();
  assert.equal(caster.system.attributes.hp.tempmax, 4);
  assert.equal(env.jjk.poolValue(pool), 8);
  assert.deepEqual(env.errors, []);
});

test("an older Body Clone already on a sheet works without the new automation flags", async () => {
  const old = structuredClone(bodyClone);
  delete old.flags.jjk5e.cloneSpawn;
  delete old.flags.jjk5e.bodyClone;
  const { env, pool, caster, gm, useAsPlayer, clones, scene } = await setup({ item: old });
  await useAsPlayer();
  const [clone] = clones();
  assert.ok(clone);
  env.game.user = gm;
  clone.actor.items[0].system.uses.spent += 3;
  clone.x = 0;
  const request = { actorUuid: caster.uuid, tokenUuid: clone.uuid };
  assert.equal(await env.jjk.gmRejoinClone(request), false, "out of touch range");
  clone.x = 200;
  assert.deepEqual(await Promise.all([env.jjk.gmRejoinClone(request), env.jjk.gmRejoinClone(request)]), [true, false]);
  assert.equal(scene.tokens.has(clone.id), false);
  assert.equal(caster.system.attributes.hp.tempmax, 4);
  assert.equal(env.jjk.poolValue(pool), 13, "only the 5 CE the clone still had comes back");
});

test("transactional CE commits and replays a successful clone once, and refunds a refused creation once", async () => {
  for (const reject of [false, true, "throw"]) {
    const { env, pool, caster, activity, scene, origin, useAsPlayer, clones } = await setup({ item: oneManArmy, reject, settings: { transactionalCE: true } });
    await useAsPlayer();
    assert.deepEqual(env.errors, []);
    const [receipt] = env.jjk.ceLedger(pool);
    assert.equal(receipt.state, reject ? "refunded" : "committed");
    assert.equal(receipt.cloneResolved, !reject);
    const replay = await env.jjk.viaTech("createClone", { actorUuid: caster.uuid, sceneId: scene.id, sourceId: origin.id,
      itemId: activity.item.id, activityId: activity.id, scaling: 0, receipt: receipt.id });
    assert.equal(replay, !reject);
    assert.equal(clones().length, reject ? 0 : 1);
    assert.equal(env.jjk.poolValue(pool), reject ? 22 : 19);
  }
});

test("rejoining retries token removal without restoring HP or CE twice", async () => {
  const { env, pool, caster, gm, useAsPlayer, clones } = await setup({ item: bodyClone });
  await useAsPlayer();
  const [clone] = clones();
  const remove = clone.delete.bind(clone);
  clone.delete = async () => { throw new Error("Token update timed out"); };
  env.game.user = gm;
  const request = { actorUuid: caster.uuid, tokenUuid: clone.uuid };
  assert.equal(await env.jjk.gmRejoinClone(request), false);
  assert.equal(env.jjk.poolValue(pool), 16);
  assert.equal(caster.system.attributes.hp.tempmax, 4);
  clone.delete = remove;
  assert.equal(await env.jjk.gmRejoinClone(request), true);
  assert.equal(env.jjk.poolValue(pool), 16);
  assert.equal(caster.system.attributes.hp.tempmax, 4);
  assert.equal(clones().length, 0);
});
