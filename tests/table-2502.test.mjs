import {test} from "node:test";
import assert from "node:assert/strict";
import {installTokyo} from "../scripts/jjk-table.mjs";
import {createEnv} from "./harness/foundry-mock.mjs";

test("Japanese calendar keeps the Gregorian dates and runs only once",async()=>{
  const values = n => Array.from({length:n},(_,i)=>({ordinal:i+1}));
  const base = {days:{values:values(7)},months:{values:values(12)}};
  let saved, active, moves=0, state={};
  const notes=[];
  const ns={api:{ getCalendar:k=>k==="gregorian"?base:saved,getActiveCalendar:()=>active,
    setActiveCalendar:async()=>active=saved, createNote:async n=>({id:notes.push(n)}),
    setDateTime:async()=>moves++, getCurrentDateTime:()=>({year:2027,month:4,day:3}) },
    managers:{CalendarManager:{createCustomCalendar:async(id,data)=>saved=data}}};
  for(let i=0;i<2;i++) assert.ok(await installTokyo(ns,state,s=>state=s));
  assert.equal(saved.months.values[3].name,"4月");
  assert.equal(saved.days.values[6].name,"土曜日");
  assert.equal(moves,1);
  assert.deepEqual(notes.map(n=>n.startDate.month),[2,4]);
  assert.ok(notes.every(n=>n.visibility==="secret"));
});

test("basic strikes are granted once in all classes and inspiration restores resources",async()=>{
  const env=createEnv();
  await env.boot();
  for(const identifier of ["strategist","support-specialist","scout","warrior","heavenly-restriction","shikigami-user","juggernaut"]) {
    const actor=env.addActor({type:"character",items:[{type:"class",system:{identifier,levels:3}}]});
    assert.equal(await env.jjk.ensureUnarmedStrike(actor),true);
    assert.equal(await env.jjk.ensureUnarmedStrike(actor),false);
    assert.equal(actor.items.filter(i=>i.flags.jjk5e?.basicStrike).length,1);
  }
  const actor=env.addActor({type:"character",system:{attributes:{inspiration:true,hp:{value:0,max:31}}}});
  assert.equal(await env.jjk.useMindset(actor,{name:"Defiant"}),true);
  assert.equal(actor.system.attributes.hp.value,6);
  assert.equal(await env.jjk.useMindset(actor,{name:"Defiant"}),false);
});

test("Honored One reserves maximum damage for the next dice roll, once",async()=>{
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({type:"character",system:{attributes:{inspiration:true}}});
  assert.equal(await env.jjk.useMindset(actor,{name:"Honored One"}),true);
  const roll = {subject:{actor},rolls:[{parts:["3"]}]};
  env.Hooks.call("dnd5e.preRollDamageV2",roll,{},{});
  assert.ok(actor.getFlag("jjk5e","maximizeNextDamage"));
  roll.rolls[0].parts=["2d6 + 4"];
  env.Hooks.call("dnd5e.preRollDamageV2",roll,{},{});
  assert.equal(roll.rolls[0].parts[0],"12 + 4");
  await env.settle();
  assert.ok(!actor.getFlag("jjk5e","maximizeNextDamage"));
});

test("Balanced removes disadvantage and opponents' advantage only during the effect",async()=>{
  const env=createEnv();
  await env.boot();
  env.game.time={worldTime:42};
  const actor=env.addActor({type:"character",system:{attributes:{inspiration:true}}});
  assert.ok(await env.jjk.useMindset(actor,{name:"Balanced"}));
  const check={subject:actor,disadvantage:true,rolls:[{options:{disadvantage:true}}]};
  env.Hooks.call("dnd5e.preRollSkillV2",check);
  assert.equal(check.disadvantage,false);
  assert.equal(check.rolls[0].options.disadvantage,false);
  const enemy=env.addActor({type:"npc"});
  const attack={actor:enemy,targets:new Set([{actor}]),advantage:true};
  env.jjk.applyBalanced(attack,enemy,attack.targets);
  assert.equal(attack.advantage,false);
  attack.advantage=true;
  attack.targets.add({actor:enemy});
  env.jjk.applyBalanced(attack,enemy,attack.targets);
  assert.equal(attack.advantage,true);
  actor.effects.find(e=>e.flags.jjk5e.kind==="balancedMindset").disabled=true;
  check.disadvantage=true;
  env.jjk.applyBalanced(check,actor);
  assert.equal(check.disadvantage,true);
});
