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




test("Attack replacements share live slots with normal attacks and reset on turn change",async()=>{
 const {actor,j,game,context}=await setup();
 context.MidiQOL={hasUsedAction:()=>false};
 await actor.createEmbeddedDocuments("Item",[{name:"Extra Attack",type:"feat"}]);
 const item={actor,flags:{jjk5e:{technique:"Cursed Speech"}}};
 const replace={item,actor,id:"EUqi3lvwbvbvBCCf",activation:{type:"action"}};
 const strike={item,actor,id:"strike",type:"attack",attack:{type:{classification:"weapon"}},activation:{type:"action"}};
 const left=()=>j.combatInteractionState(actor).attacks.available;
 assert.equal(left(),2);
 j.recordTurnActivity(strike,{consume:{action:false}});assert.equal(left(),2);
 j.recordTurnActivity(strike,{});assert.equal(left(),1);
 assert.equal(j.actionGate(actor,replace),true);
 j.recordTurnActivity(replace,{});assert.equal(left(),0);
 assert.equal(j.actionGate(actor,replace),false);
 game.combat.round++;assert.equal(left(),2);
 game.combat.combatant.actor=null;assert.equal(j.combatInteractionState(actor).attacks,null);
});
test("Expired, disabled and DAE-suppressed effects cannot grant attacks",async()=>{
 const {actor,j}=await setup();
 const effect=props=>({flags:{jjk5e:{extraAttack:1}},...props});
 await actor.createEmbeddedDocuments("ActiveEffect",[effect({disabled:true}),effect({isSuppressed:true}),effect({duration:{expired:true}}),effect({duration:{remaining:0}}),effect({})]);
 assert.equal(j.extraAttacks(actor),1);
});
test("A reaction is spent until the reacting actor's turn",async()=>{
 const {actor,j,game}=await setup();
 game.combat.turns=[{actor:{uuid:"other"}},{actor}];
 j.recordReaction(actor);assert.equal(j.reactionSpent(actor),true);
 game.combat.turn=1;assert.equal(j.reactionSpent(actor),false);
});
