import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("CE projection coalesces concurrent updates and catches changes during a write", async () => {
  const env=createEnv({settings:{ceResource:"none",autoTokenBar:false}});
  await env.boot();
  const actor=env.addActor({type:"character",items:[{name:"Cursed Energy",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{max:"12",spent:1}}}]});
  const api=env.jjk;
  const pool=api.findPool(actor);
  const writes=[];
  let finish;
  const first=new Promise(resolve=>{finish=resolve;});
  actor.update=async data=>{
    writes.push(data["flags.jjk5e.ceNow"]);
    if(writes.length===1)await first;
    actor.flags.jjk5e={ceNow:data["flags.jjk5e.ceNow"]};
  };
  const batch=Array.from({length:20},()=>api.syncResource(actor));
  await Promise.resolve();
  assert.deepEqual(writes,[11]);
  pool.system.uses.spent=4;
  batch.push(api.syncResource(actor));
  finish();
  await Promise.all(batch);
  assert.deepEqual(writes,[11,8]);
  assert.equal(api.uiStats281.joined,20);
  assert.equal(api.uiStats281.writes,2);
  assert.equal(pool.system.uses.spent,4);
  pool.system.uses.spent=5;
  actor.update=async()=>{throw Error("offline");};
  await assert.rejects(api.syncResource(actor),/offline/);
  actor.update=async data=>writes.push(data["flags.jjk5e.ceNow"]);
  await api.syncResource(actor);
  assert.equal(writes.at(-1),7);
});

test("JJK diagnostics count only matching active effects per actor and do not delete them",async()=>{
  const env=createEnv();
  await env.boot();
  const effect={name:"Focus",origin:"Actor.A.Item.B",flags:{jjk5e:{kind:"focus"}},changes:[{key:"a",value:1}]};
  const effects=[effect,{...effect},{...effect,disabled:true},{...effect,transfer:true},{...effect,isSuppressed:true},
    {...effect,origin:"C"},{...effect,changes:[]},{...effect,flags:{}}];
  assert.equal(env.jjk.effectOverlaps281([{effects},{effects:[effect]}]),1);
  assert.equal(effects.length,8);
  const report=env.jjk.integrationReport();
  assert.equal(report.performance.overlaps,0);
  env.game.user.isGM=false;
  assert.equal(env.jjk.integrationReport(),null);
});

test("Unrelated scenes skip domain windows, simultaneous local changes render once",async()=>{
  const env=createEnv();
  await env.boot();
  const frames=[];
  env.context.requestAnimationFrame=cb=>frames.push(cb);
  let renders=0;
  const app={actor:{flags:{jjk5e:{domainState:{sceneId:"home"}}}},rendered:true,render:()=>renders++};
  env.jjk.DOMAIN_APPS.set("Actor.Test",app);
  env.Hooks.callAll("deleteToken",{parent:{id:"away"}});
  assert.equal(env.jjk.uiStats281.skippedScenes,1);
  assert.equal(env.jjk.uiStats281.requested,0);
  env.Hooks.callAll("deleteToken",{parent:{id:"home"}});
  env.jjk.renderSoon(app);
  for(const f of frames) f();
  assert.equal(renders,1);
  assert.equal(env.jjk.uiStats281.requested,2);
});
