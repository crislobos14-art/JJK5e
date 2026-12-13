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


test("Theia uses one stamp per round, Amber only one charge packet per actor",async()=>{
 const {actor,j,game}=await setup();
 const stamp=j.pulseKeyV6(actor,"theiaPulse");
 game.combat.turn++;
 assert.equal(stamp,j.pulseKeyV6(actor,"theiaPulse"));
 game.combat.round++;
 assert.notEqual(stamp,j.pulseKeyV6(actor,"theiaPulse"));
 assert.equal(j.uniquePulseV6([{actor},{actor},{actor:{uuid:"different"}}]).length,2);
});
test("Shadow Strike automatic hits are restricted to strike, copies reject invalid scaling",async()=>{
 const {j}=await setup();
 for(const outcome of ["unaware","failedDex"]) {
   assert.ok(j.shadowOutcomeV6("strike",outcome));
   assert.equal(j.shadowOutcomeV6("binding",outcome),false);
 }
 for(const scaling of [-1,1,"oops"]) assert.equal(j.mimicryBaseUseAllowed({item:{flags:{jjk5e:{copied:{uses:1}}}}},{scaling}),false);
});
test("Teleportation validates party, cost and destination, Madness aura respects distance",async()=>{
 const {j,actor,game,act,context}=await setup("Teleportation","Madness Inducement");
 const single=act("Teleportation","JwvU7XUNyvApOkhe"),pair=act("Teleportation","QdXYPPF95EqhZQSF");
 const scene={id:"s",grid:{size:100,units:"ft"},dimensions:{sceneRect:{contains:(x,y)=>x>=0&&y>=0&&x<500&&y<500}}};
 const doc={parent:scene,isOwner:true,id:"a",x:0,y:0,width:1,height:1};
 context.canvas={scene,grid:{measurePath:([a,b])=>({distance:Math.abs(a.x-b.x)/20})}};
 const source={center:{x:0,y:0},document:doc};
 actor.getActiveTokens=()=>[source];
 game.user.targets=new Set([source,{center:{x:100,y:0},document:{...doc,id:"b"}}]);
 assert.equal(j.travelRangeV6(actor,single,{}),false);
 assert.equal(j.travelRangeV6(actor,pair,{scaling:-1}),false);
 assert.equal(j.travelOffsetV6(scene,[doc],2,0,10)[0].x,200);
 assert.equal(j.travelOffsetV6(scene,[doc],3,0,10),null);
 assert.equal(j.travelOffsetV6(scene,[doc],-1,0,10),null);
 context.MidiQOL={computeDistance:()=>65};
 assert.equal(j.travelRangeV6(actor,act("Madness Inducement","J2PhiePWYSQxYhfD"),{}),false);
});

test("Shadow Strike falls back to AC only after a successful DEX save",async()=>{
 const {actor,j}=await setup();
 for(const [margin,hit,result] of [[-1,false,true],[0,false,false],[1,true,true]]) {
   const target={isOwner:true,rollSavingThrow:async cfg=>{assert.equal(cfg.ability,"dex");return [{total:cfg.target+margin}]}};
   assert.equal(await j.shadowDexV6(actor,target,hit),result);
 }
 assert.equal(await j.shadowDexV6(actor,{isOwner:false},true),null);
});
