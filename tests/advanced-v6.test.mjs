import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import { inheritTotality } from "../scripts/jjk5e-summon-engine.mjs";
import { projectionWalk } from "../scripts/jjk5e-hard-rules.mjs";

test("V6 Amber replaces extra attacks with whole actions, preserving Extra Attack", async () => {
  const env = createEnv();
  await env.boot();
  env.game.modules.get("midi-qol").active = false;
  const j = env.jjk;
  for (const [stage, actions, bonuses, attacks] of [[1,1,1,2],[2,1,1,3],[3,1,2,3],[4,2,2,2],[5,3,2,2]]) {
    const actor = env.addActor({items:[{name:"Extra Attack",type:"feat"}]});
    actor.effects.set("stage",{name:"Amber",flags:{jjk5e:{amberStage:stage}}});
    const item = {actor, flags:{jjk5e:{technique:"Mythical Beast Amber"}}};
    const action = {actor,item,id:"normal",type:"utility",activation:{type:"action"}};
    const bonus = {...action,activation:{type:"bonus"}};
    const strike = {...action,type:"attack",attack:{type:{classification:"unarmed"}}};
    env.game.combat = {id:"amber",started:true,round:stage,turn:0,combatant:{id:"user",actor}};
    for (const [activity,n] of [[action,actions],[bonus,bonuses]]) {
      for (let i=0;i<n;i++) {
        assert.ok(j.actionGate(actor,activity),stage+" "+activity.activation.type+" "+i);
        j.recordTurnActivity(activity,{});
      }
      assert.equal(j.actionGate(actor,activity),false);
    }
    env.game.combat.turn++;
    for (let i=0;i<actions*attacks;i++) {
      assert.ok(j.actionGate(actor,strike),stage+" strike "+i);
      j.recordTurnActivity(strike,{});
    }
    assert.equal(j.actionGate(actor,strike),false);
    env.game.modules.get("midi-qol").active = true;
    assert.ok(j.actionGate(actor,action),"ordinary action tracking delegates to Midi");
    env.game.modules.get("midi-qol").active = false;
    actor.effects.clear();
    assert.equal(j.extraAttacks(actor),1);
  }
});

test("Uzumaki requires distinct living, ready spirits from the current reserve", async () => {
  const env = createEnv();
  await env.boot();
  const caster = env.addActor({});
  const make = (afterRest=false,hp=1) => env.addActor({type:"npc",flags:{jjk5e:{cursedSpirit:{caster:caster.uuid,afterRest}}},
    system:{attributes:{hp:{value:hp}}}}).id;
  const a=make(), b=make(), c=make(true), d=make(false,0);
  assert.ok(env.jjk.validUzumaki(caster,[a,b]));
  for (const ids of [[a],[a,a],[a,c],[a,d],[a,"unknown"]]) assert.equal(env.jjk.validUzumaki(caster,ids),false);
  assert.equal(env.jjk.wombProfusionFree(caster),false);
});

test("Totality keeps both attacks and scales each from its own source, without touching the donor", () => {
  const build = (name,str) => ({name,system:{abilities:{str:{value:str}},traits:{di:{value:[name]}}},
    items:[{name:"Bite",type:"weapon",system:{damage:{base:{number:2}},activities:{a:{type:"attack",
      attack:{ability:"str"},damage:{includeBase:true}}}}}]});
  const base=build("Dog",14), donor=build("Serpent",18);
  donor.system.skills={prc:{value:1}};
  donor.system.abilities.str.proficient=1;
  donor.items.push({flags:{jjk5e:{cePool:true}}});
  inheritTotality(base,donor,{str:20});
  assert.deepEqual(base.items.map(i=>i.system.damage.base.number),[5,3]);
  assert.equal(donor.items[0].system.damage.base.number,2);
  assert.equal(base.system.skills.prc.value,1);
  assert.equal(base.system.abilities.str.proficient,1);
  assert.deepEqual(base.system.traits.di.value,["Dog","Serpent"]);
  assert.equal(projectionWalk(2,{fastest:true}),50);
});

test("Only a complete Womb Profusion with the caster inside provides free summons", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({items:["Womb Profusion","Unlimited Void"].map(name => ({
    name:"Domain Expansion: "+name,type:"spell",flags:{jjk5e:{domainActivity:"open"}} }))});
  const [womb,other] = [...actor.items];
  const scene = {id:"test",grid:{size:100,distance:5},tokens:[]};
  const token = {uuid:"Scene.test.Token.actor",actor,parent:scene,x:0,y:0};
  scene.tokens.push(token);
  env.game.scenes.set(scene.id,scene);
  await env.jjk.setKindEffect(actor,"domain",{name:womb.name,flags:{jjk5e:{domainOpen:true}}});
  await env.settle();
  for (const [item,incomplete,free] of [[other,false,false],[womb,true,false],[womb,false,true]]) {
    await env.jjk.setDomain(actor,{open:true,openingId:"test",incomplete,domainItemUuid:item.uuid,
      sceneId:scene.id,tokenUuid:token.uuid,x:50,y:50,radius:30});
    assert.equal(env.jjk.wombProfusionFree(actor),free);
  }
  token.x=2000;
  assert.equal(env.jjk.wombProfusionFree(actor),false);
});

test("Mimicry rechecks source eligibility after a dialog is opened", async () => {
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({system:{abilities:{wis:{value:18},cha:{value:18}},details:{level:8}}});
  const src=env.addActor({items:[{name:"Test",type:"spell",flags:{jjk5e:{technique:"Limitless",level:1}}}]});
  const [item]=[...src.items];
  const plan={src,item,replace:[]};
  assert.equal(env.jjk.validMimicrySelection(actor,plan),true);
  item.flags.jjk5e.level=11;
  assert.equal(env.jjk.validMimicrySelection(actor,plan),false);
  item.flags.jjk5e.level=1;
  item.flags.jjk5e.domainActivity="domain";
  assert.equal(env.jjk.validMimicrySelection(actor,plan),false);
});

test("A single absorption cannot consume two targets or ignore the proficiency threshold",async()=>{
  const env=createEnv();
  await env.boot();
  const caster=env.addActor({});
  const spirit=env.addActor({type:"npc",flags:{jjk5e:{curse:true}},system:{details:{cr:3}}});
  const doc={uuid:"Token.target",actor:spirit};
  env.game.user.targets=new Set([{document:doc},{document:doc}]);
  assert.equal(env.jjk.selectedAbsorptionTarget(caster),null);
  const parent={id:"map",grid:{units:"ft"}};
  doc.parent=parent;
  caster.getActiveTokens=()=>[{document:{parent}}];
  env.context.MidiQOL={computeDistance:()=>120};
  env.game.user.targets=new Set([{document:doc}]);
  assert.equal(env.jjk.selectedAbsorptionTarget(caster),null);
  spirit.system.attributes.hp.value=0;
  assert.equal(env.jjk.selectedAbsorptionTarget(caster),doc);
  const item={actor:caster,flags:{jjk5e:{technique:"Cursed Spirit Manipulation"}}};
  const act={item,actor:caster,id:"AbsorbAsAction01",type:"utility"};
  const usage={};
  assert.equal(env.jjk.jjkConsumptionGate(act,usage),true);
  assert.equal(usage.jjk5eAbsorbTarget,doc.uuid);
  env.context.MidiQOL.computeDistance=()=>121;
  assert.equal(env.jjk.jjkConsumptionGate(act,usage),false);
  env.context.MidiQOL.computeDistance=()=>-1;
  assert.equal(env.jjk.selectedAbsorptionTarget(caster),null);
  env.game.user.targets.clear();
  assert.equal(env.jjk.selectedAbsorptionTarget(caster),null);
});
