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

test("Blood Manipulation learns 3/5/7 forms and limits Blood Burst to one per turn",async()=>{
  const {actor,j,game,act}=await setup("Blood Techniques");
  game.user.isGM=false;
  const burst=act("Blood Techniques","PmibjlGyLJHcNUUJ");
  actor.system.details.level=1;
  assert.equal(j.bloodLimitV6(actor),3);
  assert.equal(j.sixGateV6(actor,burst,{}),false);
  await actor.setFlag("jjk5e","bloodKnownV6",[burst.id,burst.id,"invalid"]);
  assert.equal(j.bloodKnownV6(actor).length,1);
  assert.ok(j.sixGateV6(actor,burst,{}));
  await j.commitSixV6(actor,burst,{});
  assert.equal(j.sixGateV6(actor,burst,{}),false);
  game.combat.turn++;
  assert.ok(j.sixGateV6(actor,burst,{}));
  actor.system.details.level=6;
  assert.equal(j.bloodLimitV6(actor),5);
  actor.system.details.level=11;
  assert.equal(j.bloodLimitV6(actor),7);
});
test("Liquid Metal affects only the selected item until one minute has elapsed",async()=>{
  const {actor,j,act,game}=await setup("Liquid Metal");
  const a=act("Liquid Metal","QAL2FXDt3LBc2P1d");
  game.time={worldTime:30};
  assert.equal(j.sixGateV6(actor,a,{scaling:4}),false);
  const use=()=>j.commitSixV6(actor,a,{scaling:2,jjkSix:{weapon:"blade"}});
  await use();
  assert.equal(j.liquidStepsV6(actor,{id:"blade"}),0);
  await actor.createEmbeddedDocuments("Item",[{_id:"blade",name:"Selected item",type:"weapon"}],{keepId:true});
  await use();
  assert.equal(j.liquidStepsV6(actor,{id:"blade"}),3);
  assert.equal(j.liquidStepsV6(actor,{id:"other"}),0);
  assert.deepEqual([1,2,3,4].map(n=>j.metalDiceV6("1d8 + 4",n)),["1d10 + 4","1d12 + 4","2d6 + 4","2d8 + 4"]);
  game.time.worldTime=90;
  assert.equal(j.liquidStepsV6(actor,{id:"blade"}),0);
});
test("Construction pays normally when another domain is active",async()=>{
  const {actor,j}=await setup("Domain Expansion: Threefold Affliction","Domain Expansion: Unlimited Void","Construct");
  const [,other,item]=[...actor.items];
  await j.setKindEffect(actor,"domain",{name:other.name,flags:{jjk5e:{domainOpen:true}}});
  await j.setDomain(actor,{open:true,domainItemUuid:other.uuid});
  assert.equal(j.freeInOwnDomain(actor,item),false);
});
test("Deadly Sentencing changes only a gavel and resummons it as a free action",async()=>{
  const {actor,j,act}=await setup("Judge’s Gavel","Gavel Improvements");
  const summon=act("Judge’s Gavel","JlbrFRiWuFCCoI5D");
  let changes;
  summon.updateSource=data=>{changes=data;};
  j.prepareSixV6(summon,{});
  assert.equal(changes["activation.type"],"special");
  actor.effects.set("big",{name:"Enlarged Gavel"});
  const cfg={subject:act("Judge’s Gavel","WIxxgdPXb65MOYzR"),rolls:[{parts:["1d10 + 3"]}]};
  j.damageSixV6(cfg,actor);
  assert.equal(cfg.rolls[0].parts[0],"1d12 + 3");
});
test("Pachinko Fever reserves advantage for only the chosen phase",async()=>{
  const {actor,j,act}=await setup("On a Roll","Domain Expansion: Idle Death Gamble");
  await actor.setFlag("jjk5e","pachinkoOnARoll",true);
  await actor.setFlag("jjk5e","pachinkoChoice","multiplier");
  for (const [id,die] of [["XqirC5HlyduiZnUJ","1d20"],["lCJvMV7ilsXNpeYs","2d20kh"]]) {
    const cfg={subject:act("Domain Expansion: Idle Death Gamble",id),rolls:[{parts:["1d20"]}]};
    j.pachinkoPreRoll(cfg);
    assert.equal(cfg.rolls[0].parts[0],die);
  }
});
test("A Punchline narrows one save and damage type without mutating the embedded activity",async()=>{
  const {j,act}=await setup("Commit to the Bit");
  const a=act("Commit to the Bit","uenzuFk571nNCSdD");
  let changes;
  a.updateSource=data=>{changes=data;};
  assert.equal(j.prepareSixV6(a,{jjkSix:{ability:"int",type:"fire"}}),false);
  assert.ok(j.prepareSixV6(a,{jjkSix:{ability:"con",type:"psychic"}}));
  assert.equal(changes["save.ability"].join(),"con");
  assert.equal(changes["damage.parts"][0].types.join(),"psychic");
  assert.equal(a.save.ability.length,3);
});
test("Idle Transfiguration leaves other weapons alone and allows Soul Multiplicity on the caster's turn",async()=>{
  const {actor,j,act,game}=await setup("Alteration","Soul Multiplicity");
  const a=act("Alteration","umaLfsVFRKb6ge7w");
  let changes;
  a.updateSource=data=>{changes=data;};
  actor.system.details.level=11;
  j.prepareSixV6(a,{});
  assert.equal(changes["activation.type"],"special");
  game.combat.combatant.actor={uuid:"other"};
  changes=null;
  j.prepareSixV6(a,{});
  assert.equal(changes,null);
  actor.effects.set("spikes",{name:"Spike Hands"});
  const cfg={subject:{type:"attack",item:{name:"Sword"},attack:{type:{classification:"weapon"}}},rolls:[{parts:["1d8"]}]};
  j.damageSixV6(cfg,actor);
  assert.equal(cfg.rolls[0].parts.length,1);
  cfg.subject.attack.type.classification="unarmed";
  j.damageSixV6(cfg,actor);
  assert.equal(cfg.rolls[0].options.type,"piercing");
  assert.equal(cfg.rolls[0].parts.length,2);
});

test("Quick Convergence cannot be combined with a charge or exceed the level cap",async()=>{
  const {j,actor,act}=await setup("Blood Techniques","Convergence");
  const rain=act("Blood Techniques","F4wHJtXWhPY2U4aV");
  for(const [level,max] of [[6,1],[11,2],[18,3]]) {
    actor.system.details.level=level;
    assert.ok(j.sixGateV6(actor,rain,{scaling:max}));
    assert.equal(j.sixGateV6(actor,rain,{scaling:max+1}),false);
  }
  await actor.setFlag("jjk5e","convergence",{n:1});
  assert.equal(j.sixGateV6(actor,rain,{scaling:1}),false);
  assert.equal(j.sixGateV6(actor,rain,{scaling:0}),true);
});
test("All technique entries have resolvable costs, conditions, activity references and saves",()=>{
  for(const item of pack) {
    const flags=item.flags?.jjk5e??{},actions=item.system.activities??{};
    for(const key of ["ceCosts","ceSteps","dmgScale","activityLevel","activityMinLevel","activityFeature","trackerUse","dcSteps"])
      for (const id of Object.keys(flags[key]??{})) assert.ok(actions[id],item.name+" "+key+" "+id);
    for(const act of Object.values(actions)) {
      for(const ref of act.effects??[]) assert.ok(item.effects?.some(e=>e._id===ref._id),item.name);
      if(act.type==="save") assert.ok(act.save?.ability?.length,item.name);
      if(flags.ceSteps?.[act._id]) assert.ok(act.consumption?.scaling?.allowed,item.name);
    }
  }
});

test("Pachinko requires one bet per event and reserves manual Jackpot controls for the GM",async()=>{
  const name="Domain Expansion: Idle Death Gamble";
  const {actor,act,j,game}=await setup(name);
  game.user.isGM=false;
  const bet=act(name,"XqirC5HlyduiZnUJ"), mult=act(name,"lCJvMV7ilsXNpeYs");
  assert.ok(j.sixGateV6(actor,bet,{}));
  assert.equal(j.sixGateV6(actor,mult,{}),false);
  await actor.setFlag("jjk5e","pachinkoOnARoll",true);
  await j.pachinkoAfterRoll([{total:20}],mult);
  assert.equal(actor.getFlag("jjk5e","pachinkoOnARoll"),true);
  await actor.setFlag("jjk5e","pachinkoEvent",{die:8});
  assert.equal(j.sixGateV6(actor,bet,{}),false);
  assert.ok(j.sixGateV6(actor,mult,{}));
  for(const id of ["SJauT0beJfqGoXwS","JfyV0rpkejrL2IBd","lXMK1RskNkp5PhpW","3kdkGNbt0P3vooG1","d995EM1EwEGI1PlX"]) {
    game.user.isGM=false;
    assert.equal(j.sixGateV6(actor,act(name,id),{}),false);
    game.user.isGM=true;
    assert.ok(j.sixGateV6(actor,act(name,id),{}));
  }
});
test("Luckiest Sorcerer Alive permits any rolled d20 plus the original bonus",async()=>{
  const {actor,j,prompts}=await setup("Luckiest Sorcerer Alive");
  actor.system.details.level=18;
  const roll={total:22,dice:[{faces:20,results:[{result:5,active:false},{result:19,active:true},{result:12,active:false}]}]};
  for(const [pick,want] of [[8,8],[15,15],[20,22],[null,22]]) {
    prompts.push(pick);
    assert.equal(await j.chooseMultiplierV6(actor,roll),want);
  }
});
