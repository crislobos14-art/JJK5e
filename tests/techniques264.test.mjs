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




const spells=pack.filter(i=>i.type==="spell");
const families=new Set(spells.map(i=>i.flags.jjk5e.technique));
for(const name of families) test("Activity links and progression · "+name,()=>{
 for(const item of spells.filter(i=>i.flags.jjk5e.technique===name)){
  const f=item.flags.jjk5e,acts=item.system.activities??{};
  for(const field of ["ceCosts","ceSteps","dmgScale","activityLevel","activityMinLevel","activityComponents","activityFeature","selfBuffs","tokenSwap","summons","dcSteps","activationByLevel","rangeByLevel"]){
    for(const id of Object.keys(f[field]??{}))assert.ok(acts[id],item.name+" "+field+" "+id);
  }
  for(const [id,tiers] of Object.entries(f.dmgScale??{})){
   assert.ok(acts[id].damage?.parts?.length,item.name+" "+id);
   let last=-1;
   for(const [level,dice] of tiers){assert.ok(level>last);assert.match(dice,/^[1-9]\d*d[1-9]\d*$/);last=level;}
  }
 }
});
test("Disaster Verdure: only Piercing Roots scales, on both sides of each boundary",async()=>{
 const {j}=await setup();
 const item=spells.find(i=>i._id==="rXXHBBI0bIPLLHsu");
 const table=item.flags.jjk5e.dmgScale;
 assert.deepEqual(Object.keys(table),["LarPsQsBfxjcvCe7"]);
 const part={};
 for(const level of [1,4,5,10,11,17,18,20,1]){
  j.setDamageTier(part,[...table.LarPsQsBfxjcvCe7].reverse(),level,false);
  assert.equal(part.number,1+Number(level>=5)+Number(level>=11)+Number(level>=18));
  assert.equal(part.denomination,12);
 }
 assert.equal(j.setDamageTier(part,[null,[1,{}]],20,false),false);
});
