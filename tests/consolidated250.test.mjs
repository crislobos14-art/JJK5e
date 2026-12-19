import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEnv} from "./harness/foundry-mock.mjs";
const pack=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url))).documents;
async function setup(...names) {
  const env=createEnv({settings:{autoSpendCE:false}});
  await env.boot();
  const actor=env.addActor({items:names.map(name=>structuredClone(pack.find(i=>i.name===name))),
    system:{details:{level:8},abilities:{cha:{value:18}}}});
  env.game.combat={id:"test",started:true,round:1,turn:0,combatant:{id:"a",actor}};
  const act=(name,id)=>{
    const item=actor.items.find(i=>i.name===name);
    return {...item.system.activities[id],id,actor,item};
  };
  return {...env,actor,act,j:env.jjk};
}



test("Repeated timed-effect clicks share a lock and release it after cancellation",async()=>{
 const {j,context}=await setup();
 let calls=0;
 context.fromUuid=async()=>{calls++;return null;};
 await Promise.all([j.resolveOverTime("Effect.a","end","round"),j.resolveOverTime("Effect.a","end","round")]);
 assert.equal(calls,1);
 await j.resolveOverTime("Effect.a","end","round");
 assert.equal(calls,2);
});

test("Faster Throws restricts activation edits to valid timings and owned features",async()=>{
 const {j,actor,act}=await setup("Self-Destruction","Faster Throws");
 const a=act("Self-Destruction","NU0xajTEMJzTa0in");
 a.updateSource=changes=>{a.activation={...a.activation,type:changes["activation.type"]};};
 assert.equal(j.prepareSixV6(a,{jjkSix:{timing:"reaction"}}),false);
 assert.ok(j.prepareSixV6(a,{jjkSix:{timing:"bonus"}}));
 assert.equal(a.activation.type,"bonus");
 assert.equal(a.item.system.activities[a.id].activation.type,"action");
 assert.ok(actor.isOwner);
});

test("GM review links actions, forecasts claws and reports stale references without editing",async()=>{
 const {actor,j,game}=await setup("Partial Manifestation","Infinity");
 game.user.isGM=true;
 game.combat.combatants=[{actor},{actor}];
 const item=actor.items.find(i=>i.name==="Infinity");
 item.flags.jjk5e.ceCosts.missing=4;
 const review=j.characterReview250(actor);
 assert.ok(review.notes.some(x=>x.includes("missing")));
 assert.equal(review.actions.find(a=>a.label.startsWith("Partial")).dice[3],"3 × 1d12");
 assert.equal(j.gmTableActors().length,1);
 assert.match(j.gmTableHTML(),/review250/);
 assert.equal(item.flags.jjk5e.ceCosts.missing,4);
 assert.ok(!j.reviewTable250(["test"],[["<img>"]]).includes("<img>"));
});

test("Catalog simulation at 1/3/6/11/18/20 evaluates every spell and every base CE profile",async()=>{
 const env=createEnv({settings:{autoSpendCE:false}});
 await env.boot();
 const spells=pack.filter(i=>i.type==="spell");
 assert.ok(spells.length>=360);
 let count=0;
 for(const tech of new Set(spells.map(i=>i.flags.jjk5e.technique))){
   const items=spells.filter(i=>i.flags.jjk5e.technique===tech);
   const actor=env.addActor({items:structuredClone(items),system:{details:{level:1},abilities:{cha:{value:18}}}});
   for(const level of [1,3,6,11,18,20]){
     actor.system.details.level=level;
     for(const item of actor.items) {
       const flags=item.flags?.jjk5e;
       if (!flags?.technique) continue;
       for(const [id,raw] of Object.entries(item.system.activities??{})){
         const a={...raw,id,item,actor};
         const label=tech+" "+item.name+" "+id+" L"+level;
         const profile=env.jjk.activityEnergyProfile(actor,a,{});
         assert.ok(Number.isFinite(profile.cost)&&profile.cost>=0,label);
         const max=env.jjk.maximumActivityCost(actor,a);
         if(max) assert.ok(Number.isSafeInteger(max.scaling)&&max.scaling>=0&&Number.isFinite(max.cost),label);
         const tiers=flags.dmgScale?.[id]??[];
         for(let n=0;n<tiers.length;n++) assert.ok(tiers[n][0]>(tiers[n-1]?.[0]??-1),label);
         if(a.type==="save") assert.ok(a.save.ability.length,label);
         count++;
       }
     }
   }
 }
 // 2.86.0 removed two dead "Free expansion" entries (Idle Death Gamble, Horizon of Captivating Skhanda): the free use is now on Expand Domain.
 assert.ok(count>=807*6);
});
test("Summon upkeep accepts a turn once, including when its engine is reloaded",async()=>{
 const {createSummonEngine}=await import("../scripts/jjk5e-summon-engine.mjs");
 const previous=globalThis.foundry;
 globalThis.foundry={data:{}};
 try {
   let paid=0;
   const actor={uuid:"Actor.once",flags:{jjk5e:{summonRegistry:{v:1,entries:{a:{id:"a",state:"active",rules:{upkeep:2}}}}}},
     async update(u){this.flags.jjk5e.summonRegistry=u["flags.jjk5e.summonRegistry"];}};
   const make=()=>createSummonEngine({MODULE_ID:"jjk5e",isActiveGM:()=>true,t:x=>x,spendCE:async()=>{paid++;return true;}});
   const engine=make();
   await Promise.all([engine.chargeUpkeep(actor,"c:1"),engine.chargeUpkeep(actor,"c:1")]);
   await make().chargeUpkeep(actor,"c:1");
   assert.equal(paid,1);
   await make().chargeUpkeep(actor,"c:2");
   assert.equal(paid,2);
 } finally {globalThis.foundry=previous;}
});

test("Practice mode caps CE and computes full, half and zero damage without actor changes",async()=>{
 const {j}=await setup();
 const cfg={dice:"3 × 1d12",uses:4,ce:5,cost:2,save:true,half:true,bonus:2,dc:13};
 const rows=j.simulate250(cfg,()=>0.5);
 assert.equal(rows.length,2);
 assert.equal(rows[1][1],1);
 assert.equal(rows[0][4],10);
 assert.equal(j.simulate250({...cfg,half:false},()=>0.5)[0][4],0);
 assert.equal(j.simulate250({...cfg,dc:14},()=>0.5)[0][4],21);
 assert.equal(j.simulate250({...cfg,dice:"999999d6"}),null);
 assert.equal(cfg.ce,5);
});

test("Concurrent owners get one authorization from GM, stale cards stay spent and non-owners cannot claim",async()=>{
 const {j,context,game}=await setup();
 game.user.isGM=true;
 game.users.activeGM=game.user;
 const actor={documentName:"Actor",testUserPermission:u=>u.owner,effects:[]};
 const flags={};
 const e={uuid:"Actor.a.ActiveEffect.b",id:"b",parent:actor,
   changes:[{key:"flags.midi-qol.OverTime",value:"turn=end,damageRoll=1d6,damageType=fire"}],
   getFlag:(_m,k)=>flags[k],update:async u=>{for(const [k,v] of Object.entries(u))flags[k.split(".").at(-1)]=v;}};
 actor.effects.push(e);
 context.fromUuid=async()=>e;
 const call=(key,owner=true)=>j.authorizeTimed250({uuid:e.uuid,key,turn:"end"},{user:{active:true,owner}});
 assert.equal(await call("c:1:0",false),false);
 const results=await Promise.all([call("c:1:0"),call("c:1:0")]);
 assert.deepEqual(results,[true,"done"]);
 assert.equal(await call("c:2:0"),true);
 assert.equal(await call("c:1:0"),"done");
 assert.equal(j.timedClaims250.size,0);
});

test("Practice previews Resonance dice, successful saves can retain full damage",async()=>{
 const {j,actor}=await setup("Resonance");
 actor.system.abilities.cha.mod=4;
 actor.system.abilities.wis={mod:1};
 const review=j.characterReview250(actor);
 const major=review.actions.find(a=>a.label.includes("Major"));
 assert.equal(major.full,true);
 assert.equal(major.dice[2],"11d10");
 assert.equal(major.dice[5],"14d10");
 const rows=j.simulate250({...major,dice:major.dice[2],uses:1,ce:10,bonus:20,dc:10},()=>0.5);
 assert.equal(rows[0][4],66);
});
test("GM diagnostic and practice dialog use real selection callbacks, leave actor unchanged",async()=>{
 const {context,actor,j,game}=await setup("Partial Manifestation");
 game.user.isGM=true;
 const api=context.foundry.applications.api.DialogV2;
 const before=JSON.stringify(actor.flags);
 let calls=0;
 context.fromUuid=async()=>actor;
 api.prompt=async cfg=>{
   calls++;
   if(calls===1) {
     assert.match(cfg.content,/value="practice"/);
     return cfg.ok.callback(null,{form:{elements:{tool:{value:"practice"}}}});
   }
   assert.match(cfg.content,/value="0-3"/);
   const elements={skill:{value:"0-3"},uses:{valueAsNumber:2},ce:{valueAsNumber:3},dc:{valueAsNumber:14},bonus:{valueAsNumber:2}};
   return cfg.ok.callback(null,{form:{elements}});
 };
 api.wait=async cfg=>{calls++;assert.match(cfg.content,/3 × 1d12/);};
 await j.openReview250(actor);
 assert.equal(calls,3);
 assert.equal(JSON.stringify(actor.flags),before);
});
test("Invalid periodic damage never marks the card spent, valid retry applies only once",async()=>{
 const {context,j}=await setup();
 const flags={};
 let damage=0;
 const actor={documentName:"Actor",isOwner:true,effects:new Map(),applyDamage:async()=>{damage++;}};
 const e={uuid:"Actor.a.ActiveEffect.x",id:"x",parent:actor,changes:[{key:"flags.midi-qol.OverTime",value:"turn=end,damageRoll=1d6,damageType=fire"}],getFlag:(_m,k)=>flags[k],setFlag:async(_m,k,v)=>{flags[k]=v}};
 actor.effects.set("x",e);
 actor.effects[Symbol.iterator]=actor.effects.values;
 context.fromUuid=async()=>e;
 let total=NaN;
 context.Roll=class {async evaluate(){return {total};}};
 assert.equal(await j.resolveOverTime(e.uuid,"end","testKey"),false);
 assert.equal(flags.overTimeDone,undefined);
 total=4;
 await j.resolveOverTime(e.uuid,"end","testKey");
 await j.resolveOverTime(e.uuid,"end","testKey");
 assert.equal(damage,1);
});

test("Projection pays once per turn through concurrent and repeated upkeep events",async()=>{
 const {actor,j,game}=await setup("Projection","Acceleration");
 game.user.isGM=true;
 game.users.activeGM=game.user;
 const [pool]=await actor.createEmbeddedDocuments("Item",[{name:"CE",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{spent:0,max:8}}}]);
 const [effect]=await actor.createEmbeddedDocuments("ActiveEffect",[{name:"Projection",flags:{jjk5e:{projection:true,upkeep:1}}}]);
 await Promise.all([j.chargeUpkeep(actor,"c:1:1"),j.chargeUpkeep(actor,"c:1:1")]);
 await j.chargeUpkeep(actor,"c:1:1");
 assert.equal(j.poolValue(pool),7);
 assert.equal(effect.flags.jjk5e.accelTurns,1);
 await j.chargeUpkeep(actor,"c:2:1");
 assert.equal(j.poolValue(pool),6);
 assert.equal(effect.flags.jjk5e.accelTurns,2);
 assert.equal(j.upkeepQueue251.size,0);
});
