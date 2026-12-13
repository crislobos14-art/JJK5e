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




test("Soul treatment requires actual awareness at rank six",async()=>{
 const {j}=await setup();
 for(const rank of [undefined,NaN,Infinity,5,"?",6,7])assert.equal(j.soulTreatmentReady268({getFlag:()=>rank}),[6,7].includes(rank));
});
test("Broken RCT pools never increase treatment capacity",async()=>{
 const {j,actor}=await setup();
 const uses={max:30,spent:-5};
 actor.items.set("pool",{name:"Reverse Cursed Technique (Healing Pool)",system:{uses}});
 for(const spent of [-5,1.5,"?",31]){uses.spent=spent;assert.equal(j.rctTreatmentLimit(actor),0);}
});
