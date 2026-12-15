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
  assert.ok(timers.every(timer => timer.delay === 5000));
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
  assert.equal(timers[0].delay, 5000);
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
  assert.equal(await query({ ...request, cancelled:true, cardUuid:"ChatMessage.A" }, { user:owner }),false);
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

test("Midi accepts Sets, placeables and Region references without losing the singular template",async()=>{
 const {area,finish,flush,deleted}=await setup();
 const one=area("one"),two=area("two"),three=area("three");
 await finish({templateUuids:new Set([one.uuid]),templateUuid:two.uuid,regions:[{document:three},one]});
 await flush();
 assert.deepEqual(deleted.sort(),["one","three","two"]);
});
test("Native Region results support collections and placed objects",async()=>{
 const {env,activity,area,flush,deleted}=await setup();
 const one=area("one"),two=area("two");
 await env.Hooks.run("dnd5e.postUseActivity",activity,{}, {regions:new Set([one,[{document:two}]])});
 await flush();assert.deepEqual(deleted,["one","two"]);
});
test("Native results travel with the exact Midi workflow, including aborts",async()=>{
 const {env,activity,area,flush,deleted,timers}=await setup();
 const a={activity}, b={activity,aborted:true};
 for(const [workflow,id] of [[a,"finished"],[b,"aborted"]]){
  await env.Hooks.run("dnd5e.postUseActivity",activity,{workflow},{templates:[area(id)]});
 }
 assert.equal(timers.length,0);
 await env.Hooks.run("midi-qol.RollComplete",b);
 await env.Hooks.run("midi-qol.RollComplete",a);
 await flush();assert.deepEqual(deleted,["finished"]);
});
test("Recover a missing reference only by matching the completed card and activity",async()=>{
 const {env,activity,area,finish,flush,deleted}=await setup();
 const linked=id=>({dnd5e:{activity:activity.uuid},"midi-qol":{itemCardUuid:"ChatMessage."+id}});
 const target=area("target",{flags:linked("A")});
 env.context.canvas={scene:{regions:[target,area("older",{flags:linked("B")}),area("plain"),
   area("clash",{flags:{...linked("A"),jjk5e:{clashZone:"zone"}}})]}};
 await finish({itemCardId:"A"});await flush();
 assert.deepEqual(deleted,["target"]);
});
test("Manual cleanup requires a GM selection, and rechecks the area before removal",async()=>{
 const {env,area,deleted}=await setup();
 const keep=area("keep"),remove=area("remove"),changed=area("changed");
 env.context.canvas={scene:keep.parent};
 keep.parent.regions=[keep,remove,changed];
 env.context.foundry.applications.api.DialogV2.prompt=async()=>{changed.behaviors=[{}];return [1,2];};
 env.game.user.isGM=false;await env.jjk.clearInstantAreas274();assert.deepEqual(deleted,[]);
 env.game.user.isGM=true;await env.jjk.clearInstantAreas274();assert.deepEqual(deleted,["remove"]);
});

test("Dark and Light · all eight area activities from the pack, with and without Midi",async()=>{
 const pack=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url))).documents;
 const items=pack.filter(i=>i.flags?.jjk5e?.technique==="Dark and Light");
 const instant=["DoKKYxnV31QiXUSk","dVjIsbJKfQ0R0yOC","OtKbgunrTjifi2uE","tW4lM8f36bJueMrg"];
 for(const midi of [false,true]){
  const {env,actor,area,flush,deleted}=await setup();
  env.game.modules.get("midi-qol").active=midi;
  let count=0;
  for(const item of items)for(const [id,source] of Object.entries(item.system?.activities??{})){
   if(!source.target?.template?.type)continue;
   count++;
   const activity={...source,id,item,actor,uuid:actor.uuid+".Item."+item._id+".Activity."+id};
   const region=area(id,{flags:{dnd5e:{activity:activity.uuid,origin:"Scene.scene.Token.Kanata"}}});
   await env.Hooks.run("dnd5e.postCreateMeasuredTemplate",activity,[region]);
   if(midi){
    const message={uuid:"ChatMessage."+id,flags:{"midi-qol":{}}};
    await env.Hooks.run("dnd5e.postUseActivity",activity,{}, {message,regions:[region]});
    await flush();
    assert.deepEqual(deleted,[],"pending Midi rolls keep their region");
   }
  }
  assert.equal(count,8);
  if(midi)for(const item of items)for(const [id,source] of Object.entries(item.system?.activities??{})){
   if(!source.target?.template?.type)continue;
   const activity={...source,id,item,actor,uuid:actor.uuid+".Item."+item._id+".Activity."+id};
   await env.Hooks.run("midi-qol.RollComplete",{activity,itemCardId:id});
  }
  await flush();
  assert.deepEqual(deleted.sort(),instant.slice().sort());
 }
});

test("One delay setting controls Midi, native use and queued removals",async()=>{
 const {env,area,activity,finish,timers,flush,deleted}=await setup();
 const change=n=>env.game.settings.set("jjk5e","techniqueAreaCleanup",n);
 await change(0);
 await finish({templateUuid:area("midi").uuid});
 await env.Hooks.run("dnd5e.postUseActivity",activity,{}, {templates:[area("native")]});
 assert.equal(timers.length,0);
 await change(12);
 await finish({templateUuid:area("pending").uuid});
 assert.equal(timers[0].delay,12000);
 await change(0);await flush();assert.deepEqual(deleted,[]);
 await change(5);
 const linked=area("linked");await finish({templateUuid:linked.uuid});
 linked.flags.dnd5e.dependentOn="Actor.a.ActiveEffect.focus";
 await flush();assert.deepEqual(deleted,[]);
});

test("Confirmed Midi cancellation removes only the exact card once, after live checks",async()=>{
 const {env,activity,area,finish,flush,deleted}=await setup();
 const linked=id=>({dnd5e:{activity:activity.uuid},"midi-qol":{itemCardUuid:"ChatMessage."+id}});
 const changed=area("changed",{flags:linked("A")});
 const workflow={activity,aborted:true,itemCardUuid:"ChatMessage.A",
   regions:[area("match",{flags:linked("A")}),changed,area("other",{flags:linked("B")}),area("unlinked")]};
 await env.Hooks.run("midi-qol.preAbort",workflow);
 await flush();
 await finish(workflow);
 changed.flags.dnd5e.dependentOn="Actor.held";
 await flush();
 assert.deepEqual(deleted,["match"]);
});
test("A preAbort without confirmation never removes a placement",async()=>{
 const {env,activity,area,flush,deleted}=await setup();
 const region=area("pending",{flags:{dnd5e:{activity:activity.uuid},"midi-qol":{itemCardUuid:"ChatMessage.A"}}});
 await env.Hooks.run("midi-qol.preAbort",{activity,region,itemCardUuid:"ChatMessage.A"});
 await flush();await flush();assert.deepEqual(deleted,[]);
});
