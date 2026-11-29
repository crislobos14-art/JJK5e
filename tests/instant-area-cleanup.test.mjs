import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const spirit = JSON.parse(readFileSync(new URL(
  "../src/packs/jjk5e-shikigami/vengeful-spirit_38AibNyyurlGFb0E.json", import.meta.url)));
const beam = spirit.items.find(item => item.name === "Cursed Energy Beam");

async function setup() {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ items: [beam] });
  const item = actor.items.find(item => item.name === beam.name);
  const source = Object.values(item.system.activities)[0];
  const activity = { ...source, id: source._id, uuid: `${item.uuid}.Activity.${source._id}`, item, actor };
  const scene = { id: "scene", documentName: "Scene" };
  const docs = new Map([[activity.uuid, activity]]);
  const timers = [];
  const deleted = [];
  const fromUuid = env.context.fromUuid;
  env.context.fromUuid = uuid => docs.has(uuid) ? Promise.resolve(docs.get(uuid)) : fromUuid(uuid);
  env.context.setTimeout = (fn, delay) => timers.push({ fn, delay });
  function area(id, { documentName = "Region", flags, ...data } = {}) {
    const uuid = `Scene.${scene.id}.${documentName}.${id}`;
    const doc = {
      uuid, id, parent: scene, documentName, flags: flags ?? { dnd5e: { activity: activity.uuid } },
      async delete() { deleted.push(id); docs.delete(uuid); },
      ...data
    };
    docs.set(uuid, doc);
    return doc;
  }
  async function finish(workflow) {
    await env.Hooks.run("midi-qol.RollComplete", { activity, ...workflow });
    assert.deepEqual(env.errors, []);
  }
  async function flush() {
    for (const { fn } of timers.splice(0)) await fn();
  }
  return { env, actor, item, activity, area, finish, flush, timers, deleted };
}

test("Midi cleans only Cursed Energy Beam regions for the completed card", async () => {
  const { area, activity, finish, flush, timers, deleted } = await setup();
  const first = area("first");
  const second = area("second");
  const unrelated = area("unrelated", { flags: { dnd5e: { activity: "Actor.other.Item.other.Activity.other" } } });
  const older = area("older", { flags: { dnd5e: { activity: activity.uuid }, "midi-qol": { itemCardUuid: "ChatMessage.older" } } });
  const workflow = { templateUuids: [first.uuid, second.uuid, unrelated.uuid, older.uuid, first.uuid], itemCardUuid: "ChatMessage.beam" };
  await finish(workflow);
  await finish(workflow);
  assert.deepEqual(deleted, []);
  assert.equal(timers.length, 4, "duplicates queue only one cleanup per UUID");
  assert.ok(timers.every(timer => timer.delay === 6000));
  await flush();
  assert.deepEqual(deleted, ["first", "second"]);
});

test("a legacy Midi template is safe when Midi already removed the same UUID", async () => {
  const { activity, item, area, finish, flush, deleted } = await setup();
  const region = area("legacy", { documentName: "MeasuredTemplate", flags: { dnd5e: { origin: item.uuid } } });
  const converted = area("converted", { flags: { dnd5e: { origin: activity.uuid } } });
  await finish({ templateUuid: region.uuid });
  await finish({ templateUuid: converted.uuid });
  await region.delete();
  await flush();
  assert.deepEqual(deleted, ["legacy", "converted"]);
});

test("ongoing regions, domain actions, foreign items and aborted workflows are kept", async () => {
  const { activity, area, finish, flush, timers, deleted } = await setup();
  const template = area("normal");
  const templateUuid = template.uuid;
  await finish({ templateUuid, aborted: true });
  await finish({ templateUuid, damageOnly: true });
  await finish({ templateUuid, activity: { ...activity, duration: { units: "round", value: 1 } } });
  await finish({ templateUuid, activity: { ...activity, id: "4LA53X4gsUOzmo1s" } });
  await finish({ templateUuid, activity: { ...activity, regionBehavior: { enabled: true } } });
  await finish({ templateUuid, activity: { ...activity, item: { flags: { jjk5e: { domainActivity: "domain" } } } } });
  await finish({ templateUuid, activity: { ...activity, item: {} } });
  assert.equal(timers.length, 0);
  await finish({ templateUuids: [
    area("terrain", { behaviors: [{ type: "difficultTerrain" }] }).uuid,
    area("domain", { flags: { jjk5e: { domain: "Actor.owner" }, dnd5e: { activity: activity.uuid } } }).uuid
  ] });
  await flush();
  assert.deepEqual(deleted, []);
});

test("native use cleans up after placement and never starts a timer for a pending Midi workflow", async () => {
  const { env, activity, area, timers, deleted, flush } = await setup();
  const region = area("native");
  await env.Hooks.run("dnd5e.postUseActivity", activity, { workflow: {} }, { templates: [region] });
  assert.equal(timers.length, 0);
  await env.Hooks.run("dnd5e.postUseActivity", activity, {}, { templates: [region] });
  assert.deepEqual(env.errors, []);
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 20000);
  assert.deepEqual(deleted, []);
  await flush();
  assert.deepEqual(deleted, ["native"]);
});

test("the active GM accepts cleanup only for a verified actor owner and matching placement", async () => {
  const { env, actor, activity, area, finish, flush, deleted } = await setup();
  const tile = area("protected", { canUserModify: () => false });
  const owner = { id: "owner", active: true };
  const gm = env.game.user;
  const query = env.context.CONFIG.queries["jjk5e.areaCleanup"];
  actor.testUserPermission = user => user === owner;
  const request = { uuid: tile.uuid, activityUuid: activity.uuid };
  assert.equal(await query(request, { user: { id: "observer", active: true } }), false);
  assert.equal(await query({ ...request, uuid: area("foreign", { flags: {} }).uuid }, { user: owner }), false);
  gm.query = async (_name, message) => {
    env.game.user = gm;
    try { return await query(message, { user: owner }); }
    finally { env.game.user = owner; }
  };
  env.game.user = owner;
  await finish({ templateUuid: tile.uuid });
  await flush();
  assert.deepEqual(deleted, ["protected"]);
});
