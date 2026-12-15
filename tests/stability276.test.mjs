import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import { createCEEngine } from "../scripts/jjk5e-ce-engine.mjs";

test("GM effect review protects renewed, foreign, missing-source and domain effects",async()=>{
 const env=createEnv();await env.boot();
 const actor=env.addActor({name:"Review"});
 const expired={flags:{jjk5e:{kind:"zone"}},duration:{expired:true}};
 const [old,renewed,missing,domain,foreign]=await actor.createEmbeddedDocuments("ActiveEffect",[
   {...expired,name:"Expired"},{...expired,name:"Renewed"},
   {name:"Missing",flags:{jjk5e:{kind:"zone"}},origin:actor.uuid+".Item.missing"},
   {...expired,flags:{jjk5e:{kind:"domain"}}},{...expired,flags:{other:{}}}
 ]);
 const api=env.game.modules.get("jjk5e").api.maintenance;
 assert.equal(api.effectIssues().length,3);
 env.context.foundry.applications.api.DialogV2.prompt=async()=>{
   renewed.duration.expired=false;
   return [0,0,1,2,3,4];
 };
 assert.equal(await api.reviewEffects(),true);
 assert.ok(!actor.effects.has(old.id));
 for(const effect of [renewed,missing,domain,foreign]) assert.ok(actor.effects.has(effect.id));
 env.game.user.isGM=false;
 assert.equal(api.effectIssues().length,0);
 assert.equal(await api.reviewEffects(),false);
});

test("Full CE recovery coalesces requests and retains off-scene coverage after a periodic tick",async()=>{
 const seen=[];
 globalThis.game={actors:[{uuid:"linked"}],scenes:[{tokens:[{actor:{uuid:"offscene"}}]}]};
 const engine=createCEEngine({isActiveGM:()=>true,setting:()=>true,findPool:a=>{seen.push(a.uuid);return null;}});
 await Promise.all([engine.recoverCEWorld({all:false}),engine.recoverCEWorld(),engine.recoverCEWorld()]);
 assert.deepEqual(seen,["linked","linked","offscene"]);
 seen.length=0;
 await Promise.all([engine.recoverCEWorld(),engine.recoverCEWorld({all:false})]);
 assert.deepEqual(seen,["linked","offscene"]);
});
