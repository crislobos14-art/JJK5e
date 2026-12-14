import test from "node:test";
import assert from "node:assert/strict";
import {installTokyo,showTokyoSetup,syncTokyoOnReady,tokyoCalendar,tokyoDateLabel,tokyoDisplayPatch} from "../scripts/jjk-table.mjs";
const id="custom-jjk-tokyo";
const rows=n=>Object.fromEntries(Array.from({length:n},(_,i)=>["row"+i,{ordinal:i+1,name:"original",abbreviation:"orig"}]));
const base={metadata:{id:"gregorian"},months:{values:rows(12)},days:{values:rows(7)},years:{yearZero:1970,firstWeekday:4},
  festivals:{existing:{name:"Festival"}},dateFormats:{time12:"hh:mm a"}};
function fixture() {
  let seq=0,active=base,calendar,now={year:2029,month:7,day:8,hour:17,minute:24};
  const calls=[],notes=new Map();
  const data={tokyoNotes:{},tokyoSync:true,displayFormats:{hudDate:{gm:"dateLong",player:"dateShort"},
    hudTime:{gm:"custom",player:"time12"},external:{custom:true}}};
  const settings={settings:new Map([["calendaria.displayFormats",{}]]),get:(_id,k)=>data[k],
    set:async(_id,k,v)=>{calls.push(k);data[k]=structuredClone(v);}};
  const world={settings,user:{id:"gm",isGM:true},users:{activeGM:{id:"gm"}},modules:new Map([["calendaria",{active:true}]]),
    i18n:{localize:k=>k}};
  const api={getCalendar:k=>k===id?calendar:base,getActiveCalendar:()=>active,
    setActiveCalendar:async(k,o)=>{calls.push("active");assert.equal(k,id);assert.equal(o.useCalendarDefaults,false);active=calendar;return true;},
    getNote:k=>notes.get(k),getAllNotes:()=>[...notes.values()],
    createNote:async({name,...flagData})=>{calls.push("note");const key="n"+(++seq);
      const note={id:key,name,calendarId:active.metadata.id,flagData};notes.set(key,note);return note;},
    setDateTime:async v=>{calls.push("time");now=v;return 0;},getCurrentDateTime:()=>now};
  const ns={api,managers:{CalendarManager:{
    createCustomCalendar:async(_,v)=>{calls.push("create");return calendar=v;},
    updateCustomCalendar:async(_,v)=>{calls.push("update");return calendar=v;}},
    NoteManager:{updateNote:async(key,{noteData})=>{
      calls.push("updateNote");
      const d=noteData.startDate;
      assert.deepEqual([d.year,d.month,d.dayOfMonth],[2027,1,2]);
      Object.assign(notes.get(key).flagData,noteData,{startDate:{year:d.year,month:d.month+1,day:d.dayOfMonth+1}});
      return notes.get(key);
    }}}};
  return {ns,api,notes,calls,data,world,settings,activate:v=>active=v,
    setup:(extra={})=>installTokyo(ns,{...data.tokyoNotes},v=>settings.set("jjk5e","tokyoNotes",v),{settings,...extra})};
}

test("Japanese campaign dates are civil dates and independent of browser timezone",()=>{
  assert.equal(tokyoDateLabel({year:2027,month:2,day:3}),"2027年2月3日（水曜日）");
  assert.equal(tokyoDateLabel({year:2027,month:4,day:3}),"2027年4月3日（土曜日）");
  assert.equal(tokyoDateLabel({year:2027,month:2,day:29}),"");
  assert.match(tokyoDateLabel({year:2028,month:2,day:29}),/火曜日/);
  const c=tokyoCalendar(base);
  assert.deepEqual(c.years,base.years);
  assert.equal(c.days.values.row3.name,"水曜日");
  assert.equal(c.months.values.row11.name,"12月");
  assert.equal(base.months.values.row11.name,"original");
  assert.equal(c.dateFormats.time12,base.dateFormats.time12);
  const invalid=structuredClone(base);
  invalid.days.values.row0.ordinal=2;
  assert.throws(()=>tokyoCalendar(invalid));
});

test("First install applies the two dates once and only updates date slots, including the player HUD",async()=>{
  const {setup,data,calls,api,notes}=fixture();
  assert.ok(await setup());
  assert.deepEqual(api.getCurrentDateTime(),{year:2027,month:4,day:3,hour:0,minute:0,second:0});
  assert.equal(notes.size,2);
  assert.ok([...notes.values()].every(n=>n.flagData.visibility==="secret" && n.flagData.allDay && n.calendarId===id));
  for (const k of ["hudDate","miniCalHeader","bigCalHeader"]) assert.deepEqual(data.displayFormats[k],{gm:"calendarDefault",player:"calendarDefault"});
  assert.deepEqual(data.displayFormats.hudTime,{gm:"custom",player:"time12"});
  assert.ok(data.displayFormats.external.custom);
  assert.equal(tokyoDisplayPatch(data.displayFormats),null);
  calls.length=0;
  assert.ok(await setup());
  assert.deepEqual(calls,[]);
});

test("The active GM restores the display and a missing event without losing the world clock or festivals",async()=>{
  const {setup,world,ns,api,notes,data,calls}=fixture();
  await setup({keepTime:true});
  const now=api.getCurrentDateTime();
  data.displayFormats.hudDate.player="dateLong";
  api.getCalendar(id).days.values.row6.name="Saturday";
  notes.delete(data.tokyoNotes.month4);
  calls.length=0;
  await Promise.all([syncTokyoOnReady(ns,world),syncTokyoOnReady(ns,world)]);
  assert.equal(notes.size,2);
  assert.equal(calls.filter(k=>k==="note").length,1);
  assert.equal(data.displayFormats.hudDate.player,"calendarDefault");
  assert.deepEqual(api.getCalendar(id).festivals,base.festivals);
  assert.equal(api.getActiveCalendar().days.values.row6.name,"土曜日");
  assert.equal(calls.includes("time"),false);
  assert.equal(api.getCurrentDateTime(),now);
  calls.length=0;
  await syncTokyoOnReady(ns,world);
  assert.deepEqual(calls,[]);
});

test("No startup writes for another calendar, GM, player, disabled sync or unconfigured world",async()=>{
  const {setup,world,ns,data,calls,activate}=fixture();
  await syncTokyoOnReady(ns,world);
  assert.deepEqual(calls,[]);
  await setup({keepTime:true});
  calls.length=0;
  data.displayFormats.hudDate.gm="bad";
  await syncTokyoOnReady(ns,{...world,user:{id:"other",isGM:true}});
  await syncTokyoOnReady(ns,{...world,user:{id:"p",isGM:false}});
  data.tokyoSync=false;
  await syncTokyoOnReady(ns,world);
  data.tokyoSync=true;
  activate(base);
  await syncTokyoOnReady(ns,world);
  assert.deepEqual(calls,[]);
});

test("Lost settings reuse only exact Tokyo events and do not restart an existing campaign",async()=>{
  const {setup,notes,data,calls,api}=fixture();
  await setup({keepTime:true});
  const old={...data.tokyoNotes};
  data.tokyoNotes={};
  calls.length=0;
  assert.ok(await setup());
  assert.equal(data.tokyoNotes.month2,old.month2);
  assert.equal(data.tokyoNotes.month4,old.month4);
  assert.ok(data.tokyoNotes.started);
  assert.equal(api.getCurrentDateTime().year,2029);
  assert.equal(notes.size,2);
  assert.ok(!calls.includes("time"));
});

test("Repair fixes the date and privacy of a tracked note, preserving custom text and unrelated notes",async()=>{
  const {setup,notes,data,calls}=fixture();
  await setup();
  const entry=notes.get(data.tokyoNotes.month2);
  entry.content="Private GM text";
  entry.flagData.startDate.month=5;
  entry.flagData.visibility="visible";
  const other=notes.get(data.tokyoNotes.month4);
  other.calendarId="another";
  calls.length=0;
  assert.ok(await setup({repair:true}));
  assert.equal(calls.filter(k=>k==="updateNote").length,1);
  assert.equal(entry.content,"Private GM text");
  assert.deepEqual(entry.flagData.startDate,{year:2027,month:2,day:3});
  assert.equal(entry.flagData.visibility,"secret");
  assert.notEqual(other.id,data.tokyoNotes.month4);
  assert.equal(other.calendarId,"another");
  assert.equal(calls.includes("time"),false);
});

test("If Calendaria reports a switch but the wrong calendar is active, create no notes and move no clock",async()=>{
  const {setup,api,calls,notes}=fixture();
  api.setActiveCalendar=async()=>true;
  assert.equal(await setup(),false);
  assert.equal(notes.size,0);
  assert.equal(calls.includes("time"),false);
});

test("Calendar dialog shows Japanese dates, lets a GM keep the clock, respects cancel and blocks non-GMs",async()=>{
  const {world,ns,calls,api}=fixture();
  const prior={game:globalThis.game,CALENDARIA:globalThis.CALENDARIA,foundry:globalThis.foundry,ui:globalThis.ui};
  const buttons=["cancel","keep"];
  const configs=[];
  try {
    globalThis.game=world;globalThis.CALENDARIA=ns;
    globalThis.ui={notifications:{info(){},warn(){},error(){}}};
    globalThis.foundry={applications:{api:{DialogV2:{wait:async config=>{configs.push(config);return buttons.shift();}}}}};
    assert.equal(await showTokyoSetup(),false);
    assert.deepEqual(calls,[]);
    assert.match(configs[0].content,/2027年2月3日（水曜日）/);
    assert.match(configs[0].content,/2027年4月3日（土曜日）/);
    assert.ok(await showTokyoSetup());
    assert.equal(api.getCurrentDateTime().year,2029);
    assert.equal(calls.includes("time"),false);
    world.user.isGM=false;
    await showTokyoSetup();
    assert.equal(configs.length,2);
  } finally {for(const [k,v] of Object.entries(prior)) if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});

test("A single surviving Tokyo event protects the clock even if restoring its sibling fails",async()=>{
  for (const key of ["month2","month4"]) {
    const {setup,notes,data,calls,api}=fixture();
    await setup({keepTime:true});
    const survivor=data.tokyoNotes[key];
    notes.delete(data.tokyoNotes[key==="month2"?"month4":"month2"]);
    const before={...api.getCurrentDateTime()};
    data.tokyoNotes={};
    calls.length=0;
    const create=api.createNote;
    api.createNote=async()=>null;
    assert.equal(await setup(),false);
    assert.ok(data.tokyoNotes.started);
    api.createNote=create;
    assert.ok(await setup());
    assert.equal(data.tokyoNotes[key],survivor);
    assert.equal(notes.size,2);
    assert.deepEqual(api.getCurrentDateTime(),before);
    assert.equal(calls.includes("time"),false);
  }
});

test("An existing time format is not a reason to repair Tokyo and survives a month repair",async()=>{
  const {setup,ns,world,api,calls}=fixture();
  await setup({keepTime:true});
  const calendar=api.getActiveCalendar();
  calendar.dateFormats.time="hh:mm a";
  calls.length=0;
  await syncTokyoOnReady(ns,world);
  assert.deepEqual(calls,[]);
  calendar.months.values.row4.name="May";
  await syncTokyoOnReady(ns,world);
  assert.equal(api.getActiveCalendar().months.values.row4.name,"5月");
  assert.equal(api.getActiveCalendar().dateFormats.time,"hh:mm a");
});
