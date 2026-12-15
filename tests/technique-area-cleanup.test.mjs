// The area a JJK technique leaves on the scene is removed a few seconds after the use (setting techniqueAreaCleanup).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup(seconds = 0.02) {
  const env = createEnv({ settings: { techniqueAreaCleanup: seconds } });
  env.game.modules.get("midi-qol").active=false;
  await env.boot();
  const actor = env.addActor({ name: "Gojo", items: [{ name: "Lapse Blue", type: "spell", system:{activities:{abc:{type:"save",duration:{units:"inst"},target:{template:{type:"radius"}}}}}, flags: { jjk5e: { technique: "Limitless" } } },
    { name: "Fireball", type: "spell", flags: {} }] });
  const jjk = actor.items.find((i) => i.name === "Lapse Blue"), plain = actor.items.find((i) => i.name === "Fireball");
  const scene = { id: "s", regions: new Map() };
  const deleted = [];
  const region = (id, item, extra = {}) => {
    const r = { id, uuid: `Scene.s.Region.${id}`, parent: scene, behaviors: new Map(),
      flags: { dnd5e: { activity: `${item.uuid}.Activity.abc` }, ...extra.flags }, async delete() { scene.regions.delete(id); deleted.push(id); } };
    if (extra.behaviors) r.behaviors.set("b", {});
    scene.regions.set(id, r);
    env.Hooks.callAll("createRegion", r, {}, env.game.user.id);
    return r;
  };
  const wait = () => new Promise((r) => setTimeout(r, 80));
  return { env, jjk, plain, region, deleted, wait, scene };
}

test("a technique area is removed after the delay; other areas stay", async () => {
  const { jjk, plain, region, deleted, wait } = await setup();
  region("r1", jjk);
  region("r2", plain);
  await wait();
  assert.deepEqual(deleted, ["r1"]);
});

test("concentration areas, areas with behaviours and the module's own regions stay", async () => {
  const { jjk, region, deleted, wait } = await setup();
  region("conc", jjk).flags.dnd5e.dependentOn = "Actor.x.ActiveEffect.c";
  region("zone", jjk, { behaviors: true });
  region("domain", jjk, { flags: { jjk5e: { domain: "Actor.x" } } });
  await wait();
  assert.deepEqual(deleted, []);
});

test("0 keeps every area", async () => {
  const { jjk, region, deleted, wait } = await setup(0);
  region("r1", jjk);
  await wait();
  assert.deepEqual(deleted, []);
});

test("Native fallback protects sustained spells, unresolved activities and Midi saves in progress",async()=>{
 const {env,jjk,region,deleted,wait}=await setup();
 const act=jjk.system.activities.abc;
 act.duration.units="minute";region("minute",jjk);
 act.duration.units="inst";act.duration.concentration=true;region("focus",jjk);
 act.duration.concentration=false;
 region("unknown",jjk,{flags:{dnd5e:{activity:jjk.uuid+".Activity.missing"}}});
 region("changed",jjk).flags.dnd5e.activity=jjk.uuid+".Activity.missing";
 await wait();
 env.game.modules.get("midi-qol").active=true;
 region("pending",jjk);
 await wait();assert.deepEqual(deleted,[]);
});
test("The original GM cannot remove an area after the active GM changes",async()=>{
 const {env,jjk,region,deleted,wait}=await setup();
 region("initial",jjk);
 env.game.users.activeGM={id:"other",isSelf:false};
 await wait();assert.deepEqual(deleted,[]);
});
