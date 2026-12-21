import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {createRequire} from "node:module";
import {createEnv} from "./harness/foundry-mock.mjs";
import {moduleApiProbe} from "../scripts/jjk5e-compat.mjs";

test("API diagnostics isolate throwing getters and accept FXMaster filters.stop",()=>{
  const root={get Sequencer(){throw Error("not ready");},FXMASTER:{api:{effects:{play(){},filters:{stop(){}}}}}};
  const rows=moduleApiProbe(root,id=>["sequencer","fxmaster"].includes(id));
  assert.equal(rows.find(r=>r.id==="sequencer").ok,false);
  assert.equal(rows.find(r=>r.id==="fxmaster").ok,true);
});

test("Calendaria: same date, changed visibility and failed deletion",async()=>{
  const env=createEnv();
  await env.boot();
  const notes=new Map();
  let fail=false,n=0;
  env.context.CALENDARIA={api:{
    timestampToDate:at=>({at}),
    createNote:o=>{const id=String(++n);notes.set(id,o);return {id};},
    deleteNote:id=>fail?false:notes.delete(id)
  }};
  const actor=env.addActor({name:"Test"});
  async function sync(visibility){
    await actor.setFlag("jjk5e","vows",[{id:"v",name:"V",active:true,visibility,duration:{since:0,seconds:60}}]);
    await env.settle();
    await env.jjk.syncCalendarNotes(actor);
  }
  await sync("visible");
  assert.equal(notes.get("1").visibility,"visible");
  await sync("gm");
  assert.equal(notes.size,1);
  assert.equal(notes.get("2").visibility,"secret");
  fail=true;
  await sync("visible");
  assert.equal(n,2);
  assert.equal(actor.getFlag("jjk5e","calendarNotes")["vow:v"].id,"2");
  fail=false;
  await sync("visible");
  assert.equal(notes.get("3").visibility,"visible");
});

test("Token Magic: rapid updates leave no expired or suppressed domain glow",async()=>{
  const env=createEnv({settings:{tmfxAuras:true}});
  env.game.modules.set("tokenmagic",{id:"tokenmagic",active:true});
  await env.boot();
  const filters=new Set(["other"]);
  env.context.TokenMagic={
    hasFilterId:async(_,id)=>filters.has(id),
    addUpdateFilters:async(_,[f])=>filters.add(f.filterId),
    deleteFilters:async(_,id)=>filters.delete(id)
  };
  const fx={flags:{jjk5e:{kind:"domain"}}};
  const actor={isOwner:true,effects:[fx],getActiveTokens:()=>[{}]};
  const sync=()=>env.game.modules.get("jjk5e").api.syncTokenAuras(actor);
  await sync();
  assert.ok(filters.has("jjk5e-domain"));
  fx.isSuppressed=true;
  await sync();
  assert.deepEqual([...filters],["other"]);
  fx.isSuppressed=false;
  const first=sync();
  await Promise.resolve();
  fx.isExpired=true;
  await Promise.all([first,sync()]);
  assert.deepEqual([...filters],["other"]);
});

let jsdom=true;
try {createRequire(import.meta.url).resolve("jsdom");} catch {jsdom=false;}
test("Foundry 14: boot the 28-module profile as GM and player",{skip:!jsdom},()=>{
  const run=spawnSync(process.execPath,["--experimental-vm-modules","tools/emulator/compat-311.mjs"],{encoding:"utf8"});
  assert.equal(run.status,0,run.stdout+run.stderr);
});
