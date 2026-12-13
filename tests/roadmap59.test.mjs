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



test("Builder JSON round trip, early domain slot and invalid inputs",async()=>{
 const {j}=await setup();
 const row={level:3,slot:18,name:"Eclipse",type:"domain",ce:20,range:0,area:0,activation:"action",damageType:"force",save:"con",dice:"2d8",extra:"drop"};
 const spec={name:" Night ",earlyDomain:true,features:[row]};
 const clean=j.builderDraft(spec);
 assert.equal(clean.name,"Night");assert.equal(clean.features[0].slot,18);
 assert.ok(!("extra" in clean.features[0]));
 assert.deepEqual(j.builderDraft(JSON.stringify(clean)),clean);
 for(const patch of [{ce:-1},{range:"?"},{save:"xyz"},{dice:"2d0"},{level:11},{activation:"bad"}])
   assert.throws(()=>j.builderDraft({...spec,features:[{...row,...patch}]}));
 assert.throws(()=>j.builderDraft({...spec,fxAs:"missing"}));
 assert.throws(()=>j.builderDraft({...spec,features:[row,row]}));
 assert.throws(()=>j.builderDraft("{"));
});
