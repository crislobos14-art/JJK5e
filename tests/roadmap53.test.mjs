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




test("Flat and nested HP loss, overkill and temporary HP agree",async()=>{
 const {actor,j}=await setup();
 actor.system.attributes.hp={value:6,max:12,temp:3};
 for(const u of [{"system.attributes.hp.value":-8,"system.attributes.hp.temp":0},{system:{attributes:{hp:{value:-8,temp:0}}}}]){
   assert.equal(j.healthChange253(actor,u).loss.hp,6);
   assert.equal(j.healthChange253(actor,u).loss.temp,3);
   j.writeHealth253(u,"value",9);
   assert.ok(j.isHealingUpdate(actor,0,u));
   j.writeHealth253(u,"value",undefined);
   assert.equal(j.healthChange253(actor,u).hp,0);
 }
});
test("Nonlethal damage stops at one only for conscious targets",async()=>{
 const {actor,Hooks}=await setup();
 for(const value of [8,0]){
   actor.system.attributes.hp={value,max:10,temp:0};
   const u={system:{attributes:{hp:{value:-4}}}};
   const options={originatingMessage:{getAssociatedActivity:()=>({item:{flags:{jjk5e:{nonLethal:true}}}})}};
   await Hooks.run("dnd5e.preApplyDamage",actor,12,u,options);
   assert.equal(u.system.attributes.hp.value,value?1:0);
   assert.equal(options.jjk5eLoss.hp,value?7:0);
 }
});
