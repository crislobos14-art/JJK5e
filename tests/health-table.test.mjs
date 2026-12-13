import test from "node:test";
import assert from "node:assert/strict";
import {installTokyo,applyTable} from "../scripts/jjk-table.mjs";

function fixture(){
 const log=[],calendar={id:"custom-jjk-tokyo"};
 let now={year:2030,month:7,day:2};
 const api={
  getCalendar:async()=>calendar,getActiveCalendar:async()=>calendar,
  setActiveCalendar:async()=>{log.push("activate");return true;},
  createNote:async note=>{log.push(note.startDate.month);assert.equal(note.visibility,"secret");return {id:"n"+note.startDate.month};},
  setDateTime:async date=>{log.push("clock");now=date;},
  getCurrentDateTime:async()=>now
 };
 return {api,log};
}
test("Tokyo checks clock APIs before creating private notes",async()=>{
 const ns=fixture();
 delete ns.api.getCurrentDateTime;
 assert.equal(await installTokyo(ns,{},()=>{}),false);
 assert.deepEqual(ns.log,[]);
});
test("Tokyo supports async APIs, resuming without duplicate notes or rewinding time",async()=>{
 const ns=fixture();
 let saved={};
 const save=state=>{saved=state;};
 const set=ns.api.setDateTime;
 ns.api.setDateTime=async()=>false;
 assert.equal(await installTokyo(ns,{},save),false);
 assert.deepEqual(saved,{month2:"n2",month4:"n4"});
 ns.api.setDateTime=set;
 assert.equal(await installTokyo(ns,{...saved},save),true);
 assert.equal(saved.started,true);
 assert.equal(await installTokyo(ns,{...saved},save),true);
 assert.deepEqual(ns.log,[2,4,"clock"]);
});
test("Table profile does not change combat settings without Calendaria and only the GM can apply it",async()=>{
 const oldGame=globalThis.game,oldUI=globalThis.ui;
 const writes=[],alerts=[];
 try {
  globalThis.game={user:{isGM:false},modules:new Map(),i18n:{localize:k=>k},
   settings:{settings:new Map([["jjk5e.transfigAtZero",{}]]),get:()=>false,set:async(...args)=>writes.push(args)}};
  globalThis.ui={notifications:{warn:k=>alerts.push(k)}};
  await applyTable();
  assert.deepEqual(alerts,[]);
  game.user.isGM=true;
  assert.equal(await applyTable(),false);
  assert.deepEqual(alerts,["JJK5E.Table.CalendarUnavailable"]);
  assert.deepEqual(writes,[]);
 }finally{globalThis.game=oldGame;globalThis.ui=oldUI;}
});
