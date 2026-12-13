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
