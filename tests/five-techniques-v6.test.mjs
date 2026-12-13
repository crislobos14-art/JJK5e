import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEnv} from "./harness/foundry-mock.mjs";
const pack=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url))).documents;
async function setup(...names) {
  const env=createEnv();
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
test("Power of Words spends an attack, not a full action, and scales at four milestones",async()=>{
  const {actor,act,j}=await setup("Power of Words");
  const sleep=act("Power of Words","EUqi3lvwbvbvBCCf");
  for(const [level,extra] of [[1,0],[3,1],[6,2],[11,3],[18,4]]){
    actor.system.details.level=level;
    assert.equal(j.v6Scaling(actor,sleep),extra);
    assert.equal(j.validReducedOutput(actor,sleep,{scaling:extra+1},true),false);
  }
  for(const [id,word] of Object.entries(sleep.item.system.activities))
    assert.equal(j.attackReplacement({...sleep,...word,id}),/^(Sleep|Return|Run Away|Blast Away)/.test(word.name));
  assert.equal(j.attackReplacement({...sleep,activation:{type:"reaction"}}),false);
  actor.effects.set("extra",{flags:{jjk5e:{extraAttack:1}}});
  j.recordTurnActivity(sleep,{});
  assert.equal(j.actionGate(actor,sleep),true);
  j.recordTurnActivity(sleep,{});
  assert.equal(j.actionGate(actor,sleep),false);
});
test("Crescendo sustains Caesura and adds a real seventh-beat attack",async()=>{
  const {actor,act,j}=await setup("Prayer","Crescendo","Caesura");
  actor.effects.set("dance",{name:"Crescendo (turn 5+)",flags:{jjk5e:{beatEffect:"cRsc5ProfDmg5plu"}}});
  await actor.setFlag("jjk5e","techTrackers",{beat:{active:true,value:7}});
  assert.equal(j.extraAttacks(actor),1);
  assert.equal(j.effectGateRefusal(act("Caesura","GyzMO0Gq5npdBKci")),null);
  assert.equal(j.offBeatChangesV6(8,4,true)[0].value,"-5");
  actor.effects.clear();
  assert.equal(j.extraAttacks(actor),0);
});
test("Marcado follows the last die and Ratio reads individual dice, not the sum",async()=>{
  const {actor,act,j,Hooks}=await setup("Marcado","Ratio");
  const hit={actor,id:"axe",type:"attack",item:{actor,id:"weapon",name:"Axe"},
    getDamageConfig:()=>({rolls:[{parts:["1d12","4"],options:{type:"slashing"}}]})};
  await Hooks.run("dnd5e.rollAttackV2",[{total:18}],{subject:hit});
  const bonus={subject:act("Marcado","6vfB7yNFal6DmnTZ"),rolls:[{parts:["2d8"]}]};
  j.damageFiveV6(bonus,actor);
  assert.equal(bonus.rolls[0].parts[0],"2d12");
  assert.equal(bonus.rolls[0].options.type,"slashing");
  const ratio=act("Ratio","O3ZJjRkxSG0e9WMs");
  for(const [values,expected] of [[[2,5],false],[[3,5],true],[[7],true]]){
    await Hooks.run("dnd5e.rollFormulaV2",[{dice:[{faces:10,results:values.map(result=>({result}))}]}],{subject:ratio});
    const config={subject:hit,rolls:[{parts:["1d12"]}]};
    j.damageFiveV6(config,actor);
    assert.equal(!!config.isCritical,expected);
  }
});
test("Virtual mass upgrades the unarmed die only once and Event Horizon checks Athletics at both boundaries",async()=>{
  const {actor,j}=await setup("Virtual Mass Increase");
  actor.effects.set("mass",{flags:{jjk5e:{virtualMass:1,massV6:4}}});
  const config={subject:{type:"attack",item:{name:"Fist"},attack:{type:{classification:"unarmed"}}},rolls:[{parts:["1d8"]}]};
  j.massStrikeV6(config,actor);
  j.massStrikeV6(config,actor);
  assert.deepEqual(config.rolls[0].parts,["1d12","4"]);
  const fx={flags:{jjk5e:{horizonV6:15}},statuses:["prone"],update:async d=>{fx.statuses=d.statuses;}};
  actor.effects.set("horizon",fx);
  let total=15;
  actor.rollSkill=async ({skill})=>{assert.equal(skill,"ath");return [{total}];};
  await j.horizonCheckV6(actor,true,"start");
  assert.equal(fx.statuses.length,0);
  total=14;
  await j.horizonCheckV6(actor,false,"end");
  assert.equal(fx.statuses[0],"prone");
});
test("Resonance has strict thresholds and the pack agrees",async()=>{
  const {j}=await setup("Resonance");
  assert.deepEqual([10,11,25,26,50,51].map(v=>j.pieceV6(v,100)),["","Minor","Minor","Medium","Medium","Major"]);
  assert.match(pack.find(i=>i.name==="Resonance").flags.jjk5e.automationNotes,/>10% minor/);
});
