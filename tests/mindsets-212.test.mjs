import test from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";
import {readFileSync} from "node:fs";

const items=JSON.parse(readFileSync(new URL("../data/jjk5e-backgrounds.json",import.meta.url))).documents.filter(i=>i.flags?.jjk5e?.mindset);
async function setup(name) {
  const env=createEnv();
  await env.boot();
  const {game,jjk:j}=env;
  game.time={worldTime:30};
  const actor=env.addActor({type:"character",items:[structuredClone(items.find(i=>i.name===name))],
    system:{attributes:{inspiration:true,hp:{value:40,max:40}}}});
  const item=actor.items.find(i=>i.name===name);
  const scene={id:"tt",tokens:[],grid:{units:"ft",distance:5}};
  function token(a,disposition=1,x=0) {
    const t={parent:scene,id:a.id,actorId:a.id,actorLink:true,actor:a,disposition,x,width:1,height:1};
    scene.tokens.push(t);
    return t;
  }
  game.scenes.set(scene.id,scene);
  env.context.canvas={scene,tokens:{controlled:[]}};
  env.context.MidiQOL={computeDistance:(a,b)=>Math.abs(a.x-b.x)};
  token(actor);
  return {...env,actor,j,item,token,scene,use:()=>j.useMindset(actor,item)};
}

test("Just affects the selected opponents for the caster and allies, then prevents zero HP only once",async()=>{
  const {actor,game,j,use,token,addActor}=await setup("Just");
  assert.equal(await use(),false);
  assert.equal(actor.system.attributes.inspiration,true);
  const villain=token(addActor({type:"npc"}),-1);
  const other=token(addActor({type:"npc"}),-1);
  const ally=token(addActor({})).actor;
  game.user.targets=new Set([villain]);
  assert.equal(await use(),true);
  const check=(a,targets)=>{
    const config={rolls:[{}]};
    j.mindsetAttack(a,config,targets);
    return !!config.advantage;
  };
  assert.ok(check(actor,[villain]));
  assert.ok(check(ally,[villain]));
  assert.ok(!check(other.actor,[villain]));
  assert.ok(!check(ally,[villain,other]));
  await actor.update({"system.attributes.hp.value":0});
  assert.equal(actor.system.attributes.hp.value,1);
  await actor.update({"system.attributes.hp.value":0});
  assert.equal(actor.system.attributes.hp.value,0);
  game.time.worldTime=90;
  assert.ok(!check(actor,[villain]));
});

test("Rush counts each hit and damage event once and adds a single bonus across damage parts",async()=>{
  const {actor,game,j,use,token,addActor}=await setup("Rush");
  assert.ok(await use());
  const target=token(addActor({type:"npc"}),-1);
  const hit={actor,attackRoll:{},hitTargets:new Set([target])};
  await Promise.all([j.resolveRushWorkflow(hit),j.resolveRushWorkflow(hit)]);
  await j.resolveRushWorkflow({actor:target.actor,damageList:[{actorUuid:actor.uuid,oldHP:40,newHP:32}]});
  await j.resolveRushWorkflow({actor:target.actor,damageList:[{actorUuid:actor.uuid,oldHP:32,newHP:40}]});
  const stacks=j.timedMindset(actor,"rush").flags.jjk5e.mindset.stacks;
  assert.equal(stacks,2);
  const config={rolls:[{parts:["2d6"]},{parts:["1d8"]}]};
  for(let i=0;i<2;i++) j.addRushBonus(config,stacks,true);
  assert.deepEqual(config.rolls.map(r=>r.parts),[["2d6","2"],["1d8"]]);
  game.time.worldTime=91;
  assert.equal(j.timedMindset(actor,"rush"),null);
});

test("Free offers one bonus action OR another reaction each turn, and expires",async()=>{
  const {actor,game,j,use}=await setup("Free");
  game.modules.get("midi-qol").active=false;
  const combatant={actor,id:"a"};
  game.combat={id:"c",started:true,turn:0,round:1,combatant,turns:[combatant,{actor:{uuid:"other"}}]};
  const act={actor,item:{actor,flags:{jjk5e:{technique:"Test"}}},activation:{type:"bonus"}};
  assert.ok(await use());
  j.recordTurnActivity(act,{});
  j.recordReaction(actor);
  assert.equal(j.reactionSpent(actor),false);
  assert.equal(j.actionGate(actor,act),true);
  j.recordTurnActivity(act,{});
  assert.equal(j.reactionSpent(actor),true);
  assert.equal(j.actionGate(actor,act),false);
  game.combat.turn=1;
  assert.equal(j.reactionSpent(actor),false);
  j.recordReaction(actor);
  assert.equal(j.reactionSpent(actor),true);
  game.time.worldTime=95;
  game.combat.turn=2;
  assert.equal(j.reactionSpent(actor),true);
});

test("Professional creates the AC, movement and Dexterity save changes on one timed effect",async()=>{
  const {actor,use,j,game}=await setup("Professional");
  game.release.generation=14;
  assert.ok(await use());
  const fx=j.timedMindset(actor,"professional");
  assert.equal(fx.duration.value,60);
  const list=fx.system.changes;
  assert.equal(list.filter(c=>c.type==="multiply"&&c.key.startsWith("system.attributes.movement.speeds.")).length,5);
  assert.ok(list.some(c=>c.key==="system.attributes.ac.bonus"&&Number(c.value)===2));
  assert.ok(list.some(c=>c.key==="system.abilities.dex.save.roll.mode"&&Number(c.value)===1));
});

test("Reserved protects concentration, enhances communication only and respects expiry",async()=>{
  const {actor,Hooks,context,j,use,game}=await setup("Reserved");
  assert.ok(await use());
  const check=skill=>{
    const config={subject:actor,rolls:[{parts:[]}],skill};
    Hooks.call("dnd5e.preRollAbilityCheckV2",config);
    return config.rolls[0].parts;
  };
  assert.deepEqual(check("itm"),["5"]);
  assert.deepEqual(check("per"),["5"]);
  assert.deepEqual(check("ste"),[]);
  context.foundry.dice={terms:{NumericTerm:class{constructor({number}){this.number=number;}},OperatorTerm:class{}}};
  const roll={total:7,terms:[],options:{target:14},_evaluateTotal(){return this.total+this.terms[1].number;}};
  await j.resolveMindsetRoll([roll],{subject:actor,hookNames:["concentration","SavingThrow"]});
  assert.equal(roll._total,14);
  game.time.worldTime=100;
  assert.deepEqual(check("per"),[]);
});

test("Earnest replaces only the active d20, keeps modifiers and ignores unrelated rolls",async()=>{
  const {actor,j,use,prompts}=await setup("Earnest");
  assert.ok(await use());
  const roll={d20:{faces:20,total:3,results:[{result:1,active:false},{result:3,active:true}]},
    _evaluateTotal(){return this.d20.results.find(r=>r.active).result+4;}};
  prompts.push(false,true);
  for (const name of ["deathSave","SavingThrow"]) await j.resolveMindsetRoll([roll],{subject:actor,hookNames:[name]});
  assert.equal(roll.d20.results.length,2);
  await j.resolveMindsetRoll([roll],{subject:{actor},hookNames:["attack"]});
  assert.equal(roll._total,14);
  assert.equal(roll.d20.results.filter(r=>r.active).length,1);
});

test("Disgraced One uses the source token, honours range and never applies fear to immune creatures",async()=>{
  const {actor,j,use,token,addActor}=await setup("Disgraced One");
  const inRange=token(addActor({type:"npc"}),-1,30);
  const far=token(addActor({type:"npc"}),-1,31);
  const immune=token(addActor({type:"npc"}),-1,15);
  immune.actor.system.traits={ci:{value:new Set(["frightened"])}};
  assert.ok(await use());
  const effect=j.kindEffect(inRange.actor,"disgraced-"+actor.id);
  assert.ok([...effect.statuses].includes("frightened"));
  assert.equal(actor.effects.size+far.actor.effects.size+immune.actor.effects.size,0);
});

test("Reliable validates the selection on the GM and preserves better temporary HP",async()=>{
  const {actor,item,scene,token,addActor,j}=await setup("Reliable");
  const target=token(addActor({}),1,10);
  target.actor.system.attributes.hp.temp=42;
  const use=targets=>j.GM_EXTRA.mindsetGroup({actorUuid:actor.uuid,itemId:item.id,sceneId:scene.id,targets});
  assert.equal(await use(["Actor.unknown"]),false);
  assert.equal(actor.system.attributes.inspiration,true);
  assert.ok(await use([target.actor.uuid]));
  assert.equal(target.actor.system.attributes.hp.temp,42);
  assert.equal(actor.system.attributes.hp.temp,12);
  assert.equal(await use([target.actor.uuid]),false);
});
