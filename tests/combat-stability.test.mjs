import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup() {
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({name:"Caster",type:"character",system:{details:{level:11}}});
  return {env,actor,j:env.jjk};
}

test("domain close cannot clear a replacement opening or apply old Burnout",async()=>{
  const {j,actor}=await setup();
  await j.setDomain(actor,{open:true,openingId:"replacement"});
  await j.finishDomain(actor,"previous",true);
  assert.equal(j.getDomain(actor).openingId,"replacement");
  assert.notEqual(actor.getFlag("jjk5e","lastDomainBurnout"),"previous");
  const one=j.domainClosed(actor),two=j.domainClosed(actor);
  await Promise.all([one,two]);
  assert.equal(j.getDomain(actor),null);
});

test("Blood Manipulation: a late consumption cannot remove a newer charge",async()=>{
  const {j,actor}=await setup();
  const act={id:"attack",type:"attack",activation:{type:"action"},item:{flags:{jjk5e:{technique:"Blood Manipulation"}}}};
  await actor.setFlag("jjk5e","convergence",{n:2,at:20});
  await j.paidTechniqueState(actor,act,{jjk5eConverged:2,jjk5eConvergenceStamp:10});
  assert.equal(j.convergenceCharges(actor),2);
  await j.paidTechniqueState(actor,act,{jjk5eConverged:2,jjk5eConvergenceStamp:20});
  assert.equal(j.convergenceCharges(actor),0);
});

test("Pachinko Fever: concurrent gains retain both increments",async()=>{
  const {j,actor}=await setup();
  const use=id=>j.paidTechniqueState(actor,{id,item:{flags:{jjk5e:{technique:"Pachinko Fever"}}}},{});
  await Promise.all([use("TXwXx9fXzICCIwJX"),use("2YBYxZ5VY36SuFOh")]);
  assert.equal(j.expectationOf(actor),35);
});

test("Dark and Light: localized construct origin remains valid only while active",async()=>{
  const {j,actor}=await setup();
  const act={actor,id:"LWbfaI1BvAmLEHo5",item:{flags:{jjk5e:{technique:"Dark and Light"}}}};
  const fx={name:"Constructo de luz",origin:"Actor.A.Item.B.ActiveEffect.sPeGpWAiD6mGsa6M",duration:{remaining:1}};
  actor.effects.set("light",fx);
  assert.equal(j.effectGateRefusal(act),null);
  fx.duration.remaining=0;
  assert.ok(j.effectGateRefusal(act));
});

test("Ten Shadows and Vengeful Spirit ignore a replacement token sharing a scene id",async()=>{
  const {env,j,actor}=await setup();
  const entry={id:"spirit",state:"active",technique:"Vengeful Spirit Manipulation",activityId:"oCCxKr1vIWc7C6QN",
    sceneId:"scene",tokenId:"token",tokenUuid:"Scene.scene.Token.token",summonerUuid:actor.uuid};
  await actor.setFlag("jjk5e","summonRegistry",{entries:{spirit:entry}});
  const token={uuid:entry.tokenUuid,flags:{jjk5e:{summon:{id:"spirit",summonerUuid:actor.uuid}}}};
  env.game.scenes.set("scene",{tokens:new Map([["token",token]])});
  assert.equal(j.hasManifestedSpirit(actor),true);
  token.flags.jjk5e.summon.id="another";
  assert.equal(j.hasManifestedSpirit(actor),false);
  assert.equal(j.summonPresent277({...entry,technique:"Ten Shadows"}),false);
});

test("Copy: stale cards cannot debit a newly replaced copy",async()=>{
  const {env,j}=await setup();
  const actor=env.addActor({items:[{type:"feat",name:"Copy",flags:{jjk5e:{copied:{uses:2,max:2,at:7}}}}]});
  const item=actor.items.find(i=>i.name==="Copy");
  await j.spendMimicryUse(actor,item.id,null,{flags:{jjk5e:{copied:{at:5}}}});
  assert.equal(item.flags.jjk5e.copied.uses,2);
  await j.spendMimicryUse(actor,item.id,null,item);
  assert.equal(item.flags.jjk5e.copied.uses,1);
});
