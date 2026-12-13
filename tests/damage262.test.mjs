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




test("Soul and healing use effective max including zero, negative and positive modifiers",async()=>{
 const {j}=await setup();
 assert.equal(j.healthMax262({max:12,tempmax:-4}),8);
 assert.equal(j.healthMax262({max:12,tempmax:4}),16);
 assert.equal(j.healthMax262({max:12,tempmax:-4,effectiveMax:0}),0);
 assert.equal(j.healthMax262({max:12,tempmax:-20}),0);
});
test("Optional defenses update the total while leaving temporary HP, healing and max changes alone",async()=>{
 const {actor,j}=await setup();
 const effect=(kind,flags={})=>({name:kind,flags:{jjk5e:{kind,...flags}}});
 await actor.createEmbeddedDocuments("ActiveEffect",[effect("takeHit"),effect("weaponClash",{clashTotal:3})]);
 const parts=[{type:"fire",value:6},{type:"psychic",value:2},{type:"temphp",value:5},{type:"healing",value:2},{type:"maximum",value:3}];
 parts.amount=8;j.optionalDamage(actor,parts,{});
 assert.deepEqual(parts.map(d=>d.value),[9,4,5,2,3]);
 assert.equal(parts.amount,13);
});
test("Disabled defenses do not change incoming damage",async()=>{
 const {j,actor}=await setup();
 await actor.createEmbeddedDocuments("ActiveEffect",[{name:"Take",disabled:true,flags:{jjk5e:{kind:"takeHit"}}}]);
 const parts=[{type:"fire",value:5}];parts.amount=5;
 j.optionalDamage(actor,parts,{});
 assert.equal(parts[0].value,5);assert.equal(parts.amount,5);
});
