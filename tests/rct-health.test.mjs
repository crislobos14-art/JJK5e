import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
const data=JSON.parse(readFileSync(new URL("../data/jjk5e-class-features.json",import.meta.url),"utf8")).documents;
const feature=name=>structuredClone(data.find(d=>d.name===name));
async function setup(level=0, awakened=true) {
  const env=createEnv({settings:{ceChat:false,selfHealAuto:true,autoSpendCE:true}});
  await env.boot();
  const pool=feature("Reverse Cursed Technique (Healing Pool)");
  pool.system.uses.max=400;
  const actor=env.addActor({type:"character",flags:{jjk5e:{rctUnlocked:awakened}},
    system:{abilities:{cha:{value:20}},attributes:{hp:{value:10,max:150}},details:{level:Math.max(level,8)}},
    items:[{type:"class",name:level?"Support Specialist":"Warrior",system:{identifier:level?"support-specialist":"warrior",levels:level||8}},
      {name:"Cursed Energy",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{max:"18",spent:0}}},
      feature("Reverse Cursed Technique"),pool,
      ...(level>=10?[feature("Reverse Technique Understanding")]:[]),...(level>=17?[feature("Mastered Reverse Technique")]:[])]});
  return {env,actor,api:env.jjk,pool:env.jjk.rctPoolOf(actor),ce:env.jjk.findPool(actor)};
}
for(const [level,awakened,per] of [[0,true,10],[4,true,10],[5,false,20],[10,false,30],[17,false,35],[10,true,30]]) {
  test("RCT health and Medicine, Support "+level+", awakening "+awakened,async()=>{
    const {actor,api,pool,ce}=await setup(level,awakened);
    await api.syncRCTStrength(actor);
    assert.equal(api.rctSourceLabel(actor).includes("Breakthrough"),awakened);
    assert.equal(api.rctSourceLabel(actor).includes("Support Specialist"),level>=5);
    assert.equal(api.rctHealPerCE(actor),per);
    assert.equal(actor.items.find(i=>i.name==="Reverse Cursed Technique").effects.find(()=>true).disabled,level<5);
    assert.equal(actor.items.filter(i=>i.name.endsWith("(Healing Pool)")).length,1);
    assert.equal(await api.commitBodyTreatment(actor,"hp",2),per*2);
    assert.equal(actor.system.attributes.hp.value,10+per*2);
    assert.equal(pool.system.uses.spent,per*2);
    assert.equal(ce.system.uses.spent,2);
    assert.equal(api.breakthroughTotal(actor),0);
  });
}
test("RCT respects the HP cap, unavailable healing and insufficient resources",async()=>{
  const {actor,api,pool,ce}=await setup(5,false);
  actor.system.attributes.hp.value=147;
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),3);
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),false);
  actor.system.attributes.hp.value=12;
  pool.system.uses.spent=390;
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),false);
  pool.system.uses.spent=20;
  assert.equal(await api.commitBodyTreatment(actor,"hp",6),false);
  await actor.createEmbeddedDocuments("Item",[{type:"feat",name:"Heavenly Pact: Healing Incompatibility"}]);
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),false);
  assert.equal(ce.system.uses.spent,1);
  assert.equal(pool.system.uses.spent,20);
});
test("RCT restores CE and pool on failed HP write",async()=>{
  const {actor,api,pool,ce}=await setup();
  actor.applyDamage=async()=>{throw Error("write failed");};
  await assert.rejects(api.commitBodyTreatment(actor,"hp",1),/write failed/);
  assert.equal(ce.system.uses.spent,0);
  assert.equal(pool.system.uses.spent,0);
});
test("Native RCT applies once after payment and ignores a second card roll",async()=>{
  const {actor,env,pool,ce}=await setup();
  env.game.modules.get("midi-qol").active=false;
  const act={id:"BGwzqb2aPck3yZ7U",item:pool,actor,type:"heal",activation:{type:"bonus"},target:{affects:{type:"self"}}};
  const usage={scaling:1};
  const message={uuid:"ChatMessage.rct123"};
  pool.system.uses.spent=20;
  await env.Hooks.run("dnd5e.postUseActivity",act,usage,{message});
  await env.settle();
  await env.Hooks.run("dnd5e.postUseActivity",act,usage,{message:{...message}});
  await env.Hooks.run("dnd5e.rollDamageV2",[{total:20}],{subject:act});
  await env.settle();
  assert.equal(actor.system.attributes.hp.value,30);
  assert.equal(ce.system.uses.spent,2);
  assert.equal(pool.system.uses.spent,20);
});
test("Midi owns its automatic heal, and an ally target does not heal the caster",async()=>{
  const {env,actor,api,pool}=await setup(10,false);
  const act={id:"BGwzqb2aPck3yZ7U",item:pool,actor,type:"heal"};
  env.game.modules.get("midi-qol").active=false;
  env.game.user.targets.add({actor:{uuid:"Actor.ally"}});
  await api.finishRCTHealth(actor,act,{});
  assert.equal(actor.system.attributes.hp.value,10);
  env.game.user.targets.clear();
  env.game.modules.set("midi-qol",{active:true});
  await api.finishRCTHealth(actor,act,{});
  assert.equal(actor.system.attributes.hp.value,10);
});

test("Native targeting uses a temporary copy and only touch-capable casters can redirect the bonus heal",async()=>{
  for(const level of [0,5,10,17]){
    const {env,api,actor,pool}=await setup(level);
    env.game.user.targets.add({actor:{uuid:"Actor.Ally"}});
    let changes;
    const act={id:"BGwzqb2aPck3yZ7U",type:"heal",item:{id:pool.id,name:pool.name},
      consumption:{targets:[{type:"itemUses",value:"10"}]},updateSource:patch=>{changes=patch;}};
    api.prepareRCTUse(actor,act);
    assert.equal(changes["target.affects.type"],level>=10?"creature":"self");
    assert.equal(changes["consumption.targets"][0].value,String(api.rctHealPerCE(actor)));
    act.id="xn3NjuJcSAg2sDW9";
    api.prepareRCTUse(actor,act);
    assert.equal(changes["target.affects.type"],"self");
    changes=null;
    api.prepareRCTUse(actor,{...act,item:pool});
    assert.equal(changes,null);
  }
});

test("The RCT panel consumes one bonus action and is not an out-of-turn reaction",async()=>{
  const {env,actor,api,ce}=await setup();
  env.game.combat={id:"fight",started:true,round:1,turn:0,combatant:{id:"B",actor:{uuid:"Actor.B"}}};
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),false);
  env.game.combat.combatant={actor,id:"A"};
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),10);
  assert.equal(await api.commitBodyTreatment(actor,"hp",1),false);
  assert.equal(ce.system.uses.spent,1);
});
test("Losing Support levels keeps a previous awakening and disables class-only tiers",async()=>{
  const {actor,api}=await setup(17,true);
  const cls=actor.items.find(d=>d.type==="class");
  cls.system.levels=4;
  await api.syncRCTStrength(actor);
  assert.equal(api.rctSourceLabel(actor),"Breakthrough");
  assert.equal(api.rctHealPerCE(actor),10);
  assert.equal(actor.items.find(i=>i.name==="Reverse Cursed Technique").effects.find(()=>true).disabled,true);
});

test("concurrent RCT self heals re-read missing HP and never over-heal", async()=>{
  const {actor,api,pool,env}=await setup(10,false);
  env.game.modules.get("midi-qol").active=false;
  const act={id:"BGwzqb2aPck3yZ7U",item:pool,actor,type:"heal",target:{affects:{type:"self"}}};
  actor.system.attributes.hp.value=110;
  const heals=[];
  actor.applyDamage=async ([part])=>{
    heals.push(part.value);
    await new Promise(resolve=>setTimeout(resolve,3));
    actor.system.attributes.hp.value+=part.value;
  };
  await Promise.all([api.finishRCTHealth(actor,act,{}),api.finishRCTHealth(actor,act,{}),api.finishRCTHealth(actor,act,{consume:false})]);
  assert.deepEqual(heals,[30,10]);
  assert.equal(actor.system.attributes.hp.value,150);
});
