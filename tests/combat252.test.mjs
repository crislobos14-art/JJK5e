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




test("Reaction renews on the actor's turn, not at the round boundary",async()=>{
 const {actor,game,j}=await setup("Infinity");
 game.combat.turns=[{actor:{uuid:"other"}},{actor}];
 game.combat.turn=1;
 const stamp=j.reactionStamp252(actor);
 await actor.setFlag("jjk5e","reactionCycle252",stamp);
 assert.equal(j.reactionSpent(actor),true);
 game.combat.round++;
 game.combat.turn=0;
 assert.equal(j.reactionSpent(actor),true);
 game.combat.turn=1;
 assert.equal(j.reactionSpent(actor),false);
 game.combat.started=false;
 assert.equal(j.reactionStamp252(actor),null);
});
test("Damage cards reject stale cycles and spent reactions before deducting CE",async()=>{
 const {actor,act,j,game}=await setup("Infinity");
 game.combat.turns=[{actor}];
 const a=act("Infinity","57UvuIahfVf5dojK");
 a.item.flags.jjk5e.damageReaction={formula:"1d6",activity:a.id};
 const cycle=j.reactionStamp252(actor);
 j.recordReaction(actor);
 assert.ok(j.reactionSpent(actor));
 assert.equal(await j.useDamageReaction(actor.uuid,a.item.id,{hp:2,cycle}),false);
 game.combat.round++;
 assert.equal(await j.useDamageReaction(actor.uuid,a.item.id,{hp:2,cycle}),false);
});
test("Reaction variants and bonus speech do not spend the Attack action",async()=>{
 const {j,act}=await setup("Power of Words");
 const a=act("Power of Words","EUqi3lvwbvbvBCCf");
 for(const type of ["reaction","reactiondamage","reactionmanual","bonus"]) assert.equal(j.usesAttackSlot({...a,activation:{type}}),false);
 assert.ok(j.usesAttackSlot({...a,activation:{type:"action"}}));
});
