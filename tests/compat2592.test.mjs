import test from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";
import {midiVisualTargets} from "../scripts/jjk5e-compat.mjs";

const mods = Object.fromEntries(Object.entries({
 autoanimations:"8.0.10","bg3-hud-core":"0.8.0",dae:"14.6.14",
 "lib-wrapper":"1.13.5.1","midi-qol":"14.7.5","monks-enhanced-journal":"14.02",
 sequencer:"4.3.2",socketlib:"v1.1.4","vision-5e":"3.2.3","mock-system": "1.1.1"
}).map(([id,version])=>[id,{id,version,active:true,title:id==="mock-system"?"TheRipper93's System Abstraction":id}]));
test("Core without its dnd5e adapter reports a warning, not a combat failure",async()=>{
 const prev=globalThis.Hooks;
 try {
  globalThis.Hooks={once(){},on(){}};
  const {compatibilityIssues}=await import("../scripts/jjk-setup.mjs");
  const env={modules:{...mods},dnd5e:"6.1.0",foundry:"14.371",settings:{transactionalCE:true}};
  const issues=compatibilityIssues(env);
  assert.ok(issues.some(i=>i.id==="bg3-adapter"&&i.severity==="warn"));
  assert.ok(!issues.some(i=>i.severity==="error"));
  env.modules["bg3-hud-dnd5e"]={active:true};
  assert.ok(!compatibilityIssues(env).some(i=>i.id.startsWith("bg3-")));
 }finally{globalThis.Hooks=prev;}
});
test("An AA override only wins on the customized activity, even when its item has no AA settings",async()=>{
 const env=createEnv({settings:{jjkAnimationsFirst:true}});
 await env.boot();
 for(const [id,m] of Object.entries(mods))env.game.modules.set(id,m);
 const item={flags:{jjk5e:{technique:"Test"}}};
 const act={flags:{autoanimations:{isCustomized:true,version:5,isEnabled:true}}};
 assert.equal(env.jjk.aaHandles(item,act),true);
 assert.equal(env.jjk.aaHandles(item,{}),false);
 act.flags.autoanimations.killAnim=true;
 assert.equal(env.jjk.aaHandles(item,act),false);
 const deps=env.jjk.integrationReport().dependencies;
 for(const id of Object.keys(mods))assert.ok(deps.some(d=>d.id===id&&d.active),id);
});
test("Midi visual routing handles mixed targets, including document-only collections",()=>{
 const token={document:{uuid:"Scene.1.Token.a"}},other={uuid:"Scene.1.Token.b"};
 const plan=midiVisualTargets({targets:{documents:new Set([token,other])},hitTargets:new Set([token.document])});
 assert.equal(plan.targets.length,2);
 assert.equal(plan.isHit(token),true);
 assert.equal(plan.isHit(other),false);
 assert.equal(midiVisualTargets({}).isHit({}),false);
});

import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
test("Area placements defer to AA for the originating activity only",()=>{
 const src=readFileSync(new URL("../scripts/jjk-fx.mjs",import.meta.url),"utf8");
 const activity={item:{}};
 let custom=true,plays=0;
 const place=runInNewContext(src.slice(src.indexOf("function areaOrigin("),src.indexOf("/* ---",src.indexOf("function onAreaPlaced(")))+";onAreaPlaced",{
   game:{user:{id:"local"}},hasMoment:()=>true,fromUuidSync:()=>activity,
   aaHandles:(item,act)=>custom&&act===activity&&item===activity.item,zoneCircle:()=>({}),stepsFor:()=>[],runChoreo:()=>plays++
 });
 for(const key of ["activity","origin"]){
  const zone={flags:{dnd5e:{[key]:"Actor.A.Item.I.Activity.Z"}}};
  custom=true;place(zone,"local");assert.equal(plays,0);
  custom=false;place(zone,"remote");assert.equal(plays,0);
  place(zone,"local");assert.equal(plays,1);plays=0;
 }
});

test("GM diagnostics include every table requirement once, even when packages are missing",async()=>{
 const env=createEnv();
 await env.boot();
 const {readFileSync}=await import("node:fs");
 const manifest=JSON.parse(readFileSync(new URL("../module.json",import.meta.url)));
 const required=new Set(manifest.relationships.requires);
 env.game.modules.get("jjk5e").relationships={requires:required};
 env.game.modules.set("calendaria",{active:true,version:"1.1.3"});
 const report=env.jjk.integrationReport().dependencies;
 for(const {id} of required) assert.equal(report.filter(m=>m.id===id).length,1,id);
 assert.equal(report.find(m=>m.id==="calendaria").active,true);
 assert.equal(report.find(m=>m.id==="beneos-module").active,false);
 assert.equal(report.some(m=>m.id==="3ds-atlas"),false);
});
test("With JJK animations not first, AA autorec matches the activity name first and ignores empty excluded terms",async()=>{
 const env=createEnv({settings:{jjkAnimationsFirst:false}});
 await env.boot();
 for(const [id,m] of Object.entries(mods))env.game.modules.set(id,m);
 const get=env.game.settings.get.bind(env.game.settings);
 const menus={melee:[{label:"Blade Slash",advanced:{excludedTerms:[""]}}]};
 env.game.settings.get=(ns,key)=>ns!=="autoanimations"?get(ns,key):key==="disableAutoRec"?false:(menus[key.replace("aaAutorec-","")]??[]);
 const item={name:"Cursed Tool",flags:{}};
 assert.equal(env.jjk.aaHandles(item,{name:"Blade Slash",flags:{}}),true,"activity name matches");
 assert.equal(env.jjk.aaHandles(item,{name:"Kick",flags:{}}),false,"no match, and the empty term excluded nothing else");
 assert.equal(env.jjk.aaHandles(item,{name:"Blade Slash",flags:{autoanimations:{killAnim:true}}}),false,"activity turned off in AA");
});
