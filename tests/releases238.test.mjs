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



test("Reaction cards reject expired rounds and invalid losses before payment",async()=>{
 const {actor,j,context}=await setup("Infinity");
 const i=actor.items.find(i=>i.name==="Infinity");
 i.flags.jjk5e.damageReaction={formula:"1d6",activity:"57UvuIahfVf5dojK"};
 context.fromUuid=async()=>actor;
 for(const lost of [{hp:1,round:"test:0"},{hp:0},{hp:-2},{hp:Infinity}])
   assert.equal(await j.useDamageReaction(actor.uuid,i.id,lost),false);
 const first=j.useDamageReaction(actor.uuid,i.id,{hp:0});
 assert.equal(await j.useDamageReaction(actor.uuid,i.id,{hp:1}),false);
 await first;
 assert.equal(j.resolvingDamage238.size,0);
});

test("Expired Amber suppression and Unlimited Void saves stop before effect cleanup",async()=>{
 const {actor,j}=await setup();
 const e={flags:{jjk5e:{amberSuppression:{left:2},unlimitedVoidSave:{dc:15,next:30}}},duration:{remaining:6}};
 actor.effects.set("timer",e);
 assert.equal(j.amberSuppressionEffect(actor),e);
 assert.equal(j.overTimeEntries(actor,"minute").length,1);
 e.duration.remaining=0;
 assert.ok(!j.amberSuppressionEffect(actor));
 assert.equal(j.overTimeEntries(actor,"minute").length,0);
});
