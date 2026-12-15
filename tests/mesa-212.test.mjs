import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEnv} from "./harness/foundry-mock.mjs";
import {tableActivities} from "../scripts/jjk5e-creativity.mjs";
import {installTokyo} from "../scripts/jjk-table.mjs";
import {transfiguredActorData} from "../scripts/jjk5e-transfiguration.mjs";

const items = ["class-features","techniques"].flatMap(pack=>JSON.parse(readFileSync("data/jjk5e-"+pack+".json")).documents);
const named = name=>tableActivities(structuredClone(items.find(item=>item.name===name)));
async function start(){
 const env=createEnv();
 await env.boot();
 return env;
}

test("Vengeful grants one attack advantage, survives cancellation and ignores saves",async()=>{
 const env=await start();
 const actor=env.addActor({type:"character",system:{attributes:{inspiration:true}}});
 assert.equal(await env.jjk.useMindset(actor,{name:"Vengeful"}),true);
 assert.equal(actor.system.attributes.inspiration,false);
 const attack=()=>({subject:{actor},rolls:[{options:{}}]});
 const first=attack();
 env.Hooks.call("dnd5e.preRollAttackV2",first,{},{});
 assert.equal(first.advantage,true);
 assert.equal(first.rolls[0].options.advantage,true);
 await env.Hooks.run("dnd5e.rollAttackV2",[],first);
 const save=attack();
 env.Hooks.call("dnd5e.preRollSavingThrowV2",save,{},{});
 assert.ok(!save.advantage);
 assert.equal(actor.getFlag("jjk5e","vengefulNext"),true);
 const second=attack();
 env.Hooks.call("dnd5e.preRollAttackV2",second,{},{});
 assert.equal(second.advantage,true);
 await env.Hooks.run("dnd5e.rollAttackV2",[{total:1,options:{}}],second);
 const third=attack();
 env.Hooks.call("dnd5e.preRollAttackV2",third,{},{});
 assert.ok(!third.advantage);
 assert.deepEqual(env.errors,[]);
});

test("Ally Alteration has six distinct activities and replaces one effect within proficiency",async()=>{
 const env=await start();
 const caster=env.addActor({type:"character",items:[named("Alteration")],system:{attributes:{prof:3}}});
 const target=env.addActor({type:"character",system:{attributes:{senses:{ranges:{darkvision:0}},movement:{speeds:{walk:"30"}}}}});
 const item=caster.items.find(i=>i.name==="Alteration");
 assert.equal(new Set(Object.values(item.flags.jjk5e.allyAlterations)).size,6);
 const apply=(picks,skin="piercing")=>env.jjk.GM_EXTRA.allyAlter({actorUuid:caster.uuid,targetUuid:target.uuid,picks,skin});
 assert.equal(await apply(["smell","sight","hearing","skin"]),false);
 assert.equal(await apply(["skin"],"fire"),false);
 assert.equal(await apply(["gills","gills"]),false);
 assert.equal(await apply(["darkvision","skin","gills"]),true);
 const changes=()=>env.jjk.effChanges(env.jjk.kindEffect(target,"allyAlteration"));
 assert.equal(changes().find(c=>c.key.endsWith("darkvision")).value,"60");
 assert.equal(changes().find(c=>c.key==="system.traits.dr.value").value,"piercing");
 assert.ok(changes().some(c=>c.key.endsWith("swim")));
 target.system.attributes.senses.ranges.darkvision=60;
 assert.equal(await apply(["darkvision","hearing"]),true);
 assert.equal(target.effects.size,1);
 assert.equal(changes().find(c=>c.key.endsWith("darkvision")).value,"60");
 assert.equal(changes().length,1);
 env.prompts.push(false,true);
 assert.ok(!(await env.jjk.sensoryCheck(target,{skill:"prc"})).advantage);
 assert.equal((await env.jjk.sensoryCheck(target,{skill:"prc"})).advantage,true);
 assert.ok(!(await env.jjk.sensoryCheck(target,{skill:"ste"})).advantage);
 assert.deepEqual(env.errors,[]);
});

test("Darkvision extends an existing sense by 30 feet",async()=>{
 const env=await start();
 const target=env.addActor({system:{attributes:{senses:{ranges:{darkvision:90}}}}});
 assert.equal(env.jjk.allyChanges(target,["darkvision"])[0].value,"30");
});

test("V.6 counts each mental point removed down to four and never stacks a reallocation",async()=>{
 const env=await start();
 const stats={str:12,dex:12,con:10,int:14,wis:12,cha:10};
 const source={type:"npc",system:{abilities:Object.fromEntries(Object.entries(stats).map(([k,value])=>[k,{value}]))}};
 const fresh=transfiguredActorData(source,{});
 assert.deepEqual(fresh.flags.jjk5e.transfigured.gains,{int:10,wis:8,cha:6});
 assert.equal(fresh.flags.jjk5e.transfigured.spare,24);
 assert.equal(fresh.system.abilities.int.value,4);
 assert.equal(source.system.abilities.int.value,14);
 const copy=env.addActor(fresh);
 for (let i=0;i<2;i++) {
   env.prompts.push({str:16,dex:4,con:4});
   assert.equal(await env.jjk.transfigSplitDialog(copy),true);
   assert.equal(copy.system.abilities.str.value,28);
   assert.equal(copy.system.abilities.dex.value,16);
   assert.equal(copy.system.attributes.ac.flat,13);
 }
 assert.equal(transfiguredActorData({system:{}},{}).flags.jjk5e.transfigured.spare,18);
});

test("Existing Tokyo calendar migrates its display only once, repairs one missing note and preserves time",async()=>{
 const values=n=>Array.from({length:n},(_,i)=>({ordinal:i+1,name:"previous"}));
 let calendar={metadata:{id:"custom-jjk-tokyo"},months:{values:values(12)},days:{values:values(7)},festivals:{school:"A"}};
 let switched=0, updated=0, notes=0, state={started:true,month2:"missing",month4:"kept"};
 const ns={managers:{CalendarManager:{updateCustomCalendar:async(id,data)=>{updated++;return calendar=data;}}},
  api:{getCalendar:()=>calendar,getActiveCalendar:()=>calendar,getNote:id=>id!=="missing",
    setActiveCalendar:(id,opts)=>{switched++;assert.equal(opts.useCalendarDefaults,true);return true;},
    createNote:data=>{notes++;assert.equal(data.startDate.month,2);return {id:"ok"};},
    setDateTime:()=>assert.fail("no rewind")}};
 for(let i=0;i<2;i++)assert.equal(await installTokyo(ns,state,value=>state=value),true);
 assert.deepEqual([switched,updated,notes],[1,1,1]);
 assert.equal(calendar.dateFormats.long,"Y年M月D日（dddd）");
 assert.equal(calendar.days.values[3].name,"水曜日");
 assert.equal(calendar.months.values[3].name,"4月");
 assert.equal(calendar.festivals.school,"A");
});

test("Build and import agree on stable Foundry activity IDs after repeated normalization",()=>{
 for (const [name,n] of [["Alteration",16],["Technique Creativity",10],["Signature Move",1]]) {
   const item=named(name), before=structuredClone(item);
   assert.deepEqual(tableActivities(item),before);
   const actions=Object.entries(item.system.activities);
   assert.equal(actions.length,n);
   for (const [id,a] of actions) {
     assert.match(id,/^[a-zA-Z0-9]{16}$/);
     assert.equal(a._id,id);
   }
 }
});

test("Midi-QOL applies Vengeful to one attack and ignores an empty workflow",async()=>{
 const env=await start();
 env.game.modules.set("midi-qol",{active:true});
 const actor=env.addActor({type:"character",system:{attributes:{inspiration:true}}});
 await env.jjk.useMindset(actor,{name:"Vengeful"});
 const workflow={actor};
 env.Hooks.call("midi-qol.preAttackRoll",workflow);
 env.Hooks.call("midi-qol.preAttackRollConfig",workflow);
 assert.equal(workflow.advantage,true);
 await env.Hooks.run("midi-qol.AttackRollComplete",workflow);
 assert.equal(actor.getFlag("jjk5e","vengefulNext"),true);
 workflow.attackRoll={total:1};
 await env.Hooks.run("midi-qol.AttackRollComplete",workflow);
 const next={actor};
 env.Hooks.call("midi-qol.preAttackRoll",next);
 env.Hooks.call("midi-qol.preAttackRollConfig",next);
 assert.ok(!next.advantage);
});

test("GM repair restores Japanese names and display formats even after another module resets them",async()=>{
 const values=n=>Array.from({length:n},(_,i)=>({ordinal:i+1,name:"previous"}));
 const calendar={metadata:{id:"custom-jjk-tokyo"},months:{values:values(12)},days:{values:values(7)}};
 const state={started:true,japaneseFormat:true,month2:"a",month4:"b"};
 let reset;
 const ns={managers:{CalendarManager:{updateCustomCalendar:async(id,data)=>Object.assign(calendar,data)}},
  api:{getCalendar:()=>calendar,getActiveCalendar:()=>calendar,getNote:()=>true,
    setActiveCalendar:(id,opts)=>reset=opts.useCalendarDefaults,createNote:()=>assert.fail("no duplicates"),
    setDateTime:()=>assert.fail("no rewind")}};
 assert.ok(await installTokyo(ns,state,()=>{},{repair:true}));
 assert.ok(reset);
 assert.equal(calendar.days.values[6].name,"土曜日");
 assert.equal(calendar.months.values[3].name,"4月");
});
