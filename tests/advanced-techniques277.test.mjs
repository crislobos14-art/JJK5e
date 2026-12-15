import test from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";
import {trialMagicItems} from "../scripts/jjk5e-trial-rules.mjs";

async function world() {
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({system:{details:{level:11}}});
  const combat=env.game.combat={started:true,id:"C",round:3,turn:0,combatant:{actor}};
  const effect=async (flags,name="Test")=>(await actor.createEmbeddedDocuments("ActiveEffect",[{name,flags:{jjk5e:flags}}]))[0];
  return {env,actor,combat,effect,j:env.jjk};
}

test("Idle Death Gamble pays once for a repeated turn and ignores a suppressed Jackpot",async()=>{
  const {actor,combat,effect,j}=await world();
  const jackpot=await effect({jackpot:true});
  actor.system.attributes.hp.value=2;
  await Promise.all([j.payJackpot277(actor,combat),j.payJackpot277(actor,combat)]);
  assert.equal(actor.system.attributes.hp.value,12);
  jackpot.isSuppressed=true;
  combat.round++;
  await j.payJackpot277(actor,combat);
  assert.equal(actor.system.attributes.hp.value,12);
});

test("Amber advances only once on overlapping updates and counts a different combat",async()=>{
  const {actor,combat,effect,j}=await world();
  combat.id="old";
  const stage=await effect({amberStage:1});
  combat.id="new";
  await Promise.all([j.advanceAmber(combat),j.advanceAmber(combat)]);
  assert.equal(stage.flags.jjk5e.amberRounds,1);
  await j.advanceAmber(combat);
  assert.equal(stage.flags.jjk5e.amberRounds,1);
  assert.equal(j.amberCurrent(actor),stage);
});

test("Vengeful Spirit counts distinct claws in order, bounded by level, and resets on turn change",async()=>{
  const {actor,combat,j}=await world();
  const usage={};
  await Promise.all([usage,usage,{}].map(u=>j.commitClaw277(actor,u)));
  assert.equal(j.clawCount237(actor),2);
  await Promise.all([{},{}].map(u=>j.commitClaw277(actor,u)));
  assert.equal(j.clawCount237(actor),3);
  combat.turn++;
  assert.equal(j.clawCount237(actor),0);
});

test("Deadly Sentencing confiscates by item ID and restores access on expiry",async()=>{
  const {actor,effect,j}=await world();
  const items=[{id:"held",type:"equipment",system:{properties:["mgc"]}},{id:"other",system:{}}];
  const seizedItems=trialMagicItems({items}).map(i=>i.id);
  const fx=await effect({confiscation:"items",seizedItems});
  assert.equal(j.itemSeized277(actor,items[0]),true);
  assert.equal(j.itemSeized277(actor,items[1]),false);
  fx.duration.expired=true;
  assert.equal(j.itemSeized277(actor,items[0]),false);
  assert.equal(j.confiscationOf(actor),null);
});

test("Dark and Light keeps renewed Light Fall and consumes the next landing",async()=>{
  const {env,actor,effect,j}=await world();
  env.context.CONFIG.DND5E.damageTypes={falling:{}};
  const fx=await effect({lightFall:true});
  const land=options=>j.rememberLightFallLanding(actor,[{type:"falling",value:7}],options);
  const first={};land(first);fx.duration.startTime=5;
  await j.finishLightFallLanding(actor,first);
  assert.ok(actor.effects.has(fx.id));
  const next={};land(next);await j.finishLightFallLanding(actor,next);
  assert.ok(!actor.effects.has(fx.id));
});

test("Construction rejects fractional Liquid Metal and limits duration",async()=>{
  const {env,actor,j}=await world();
  const [weapon]=await actor.createEmbeddedDocuments("Item",[{type:"weapon",name:"Prop"}]);
  const use=scaling=>j.commitSixV6(actor,{id:"QAL2FXDt3LBc2P1d"},{scaling,jjkSix:{weapon:weapon.id}});
  await use(1.5);assert.equal(j.liquidStepsV6(actor,weapon),0);
  await use(3);assert.equal(j.liquidStepsV6(actor,weapon),4);
  env.game.time={worldTime:60};
  assert.equal(j.liquidStepsV6(actor,weapon),0);
});

test("Projection Sorcery skips acceleration on a suppressed effect",async()=>{
  const {actor,effect,j}=await world();
  await actor.createEmbeddedDocuments("Item",[{name:"Acceleration",type:"feat",flags:{jjk5e:{technique:"Projection Sorcery"}}}]);
  const fx=await effect({projection:true});
  fx.isSuppressed=true;
  await j.projectionAccelerate(actor,fx);
  assert.equal(fx.flags.jjk5e.accelTurns,undefined);
  fx.isSuppressed=false;await j.projectionAccelerate(actor,fx);
  assert.equal(fx.flags.jjk5e.accelTurns,1);
});

test("Ten Shadows ignores a missing token on a known scene and preserves unavailable scenes",async()=>{
  const {env,j}=await world();
  const entry={sceneId:"s",tokenId:"t",tokenUuid:"Scene.s.Token.t",id:"summon"};
  assert.ok(j.summonPresent277(entry));
  const tokens=new Map();
  env.game.scenes.set("s",{tokens});
  assert.ok(!j.summonPresent277(entry));
  tokens.set("t",{uuid:entry.tokenUuid,flags:{jjk5e:{summon:{id:"other"}}}});
  assert.ok(!j.summonPresent277(entry));
  tokens.get("t").flags.jjk5e.summon.id="summon";
  assert.ok(j.summonPresent277(entry));
});

test("Limitless refuses malformed or repeated travelers",async()=>{
  const {j,actor}=await world();
  assert.equal(j.validTravel237(actor,{}, {jjkTravel237:{scene:"s"}}),false);
  const doc={id:"a"};
  assert.equal(j.travelOffsetV6({grid:{size:100},dimensions:{sceneRect:{}}},[doc,doc],1,0,10),null);
});

test("Idle Transfiguration rejects future, duplicate and missing fusion inputs",async()=>{
  const {j}=await world();
  const plan={activityId:"a",at:Date.now()+3600000,n:2,ids:["x","y"]};
  const valid=()=>j.validFusionSelection269(plan,{id:"a"},new Set(["x","y"]));
  assert.equal(valid(),false);
  plan.at=Date.now();assert.equal(valid(),true);
  plan.ids=["x","x"];assert.equal(valid(),false);
  plan.ids=["x","z"];assert.equal(valid(),false);
});

test("Cursed Spirit Manipulation serializes deployment of the same spirit",async()=>{
  const {env,actor,j}=await world();
  await env.game.settings.set("jjk5e","enableSummoning",true);
  const copy=env.addActor({flags:{jjk5e:{cursedSpirit:{caster:actor.uuid}}}});
  const tokens=new env.game.actors.constructor();
  tokens.set("source",{actorId:actor.id,actorLink:true,x:0,y:0,width:1,height:1});
  let created=0;
  env.game.scenes.set("s",{id:"s",tokens,createEmbeddedDocuments:async()=>{created++;return [{}];}});
  copy.getTokenDocument=async()=>({toObject:()=>({})});
  const request={actorUuid:actor.uuid,id:copy.id,sceneId:"s"};
  const results=await Promise.all([j.GM_EXTRA.deploySpirit(request),j.GM_EXTRA.deploySpirit(request)]);
  assert.equal(created,1);assert.equal(results.filter(Boolean).length,1);
});

test("Comedian spends one dodge even before deletion finishes",async()=>{
  const {env,actor,effect}=await world();
  const fx=await effect({negateNext:true});
  let count=0;
  fx.delete=async()=>{count++;};
  const hit=async()=>{
    const update={"system.attributes.hp.value":42};
    await env.Hooks.run("dnd5e.preApplyDamage",actor,8,update,{});
    return update["system.attributes.hp.value"];
  };
  assert.equal(await hit(),undefined);
  assert.equal(await hit(),42);
  assert.equal(count,1);
});

test("Deadly Sentencing requires a single defendant before spending resources",async()=>{
  const {env,actor,j}=await world();
  const item={actor,flags:{jjk5e:{technique:"Deadly Sentencing",domainActivity:"open",trialActivity:"trial"}}};
  const act={actor,item,id:"trial"}, usage={};
  const first=env.addActor({name:"First"}), second=env.addActor({name:"Second"});
  env.game.user.targets=new Set([{actor:first},{actor:second}]);
  assert.equal(j.prepareTrial277(act,usage),false);
  env.game.user.targets=new Set([{actor:first}]);
  assert.equal(j.prepareTrial277(act,usage),undefined);
  env.game.user.targets=new Set([{actor:second}]);
  assert.equal(j.trialTargets277.get(usage).target,first);
});
