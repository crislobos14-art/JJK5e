import test from "node:test";
import assert from "node:assert/strict";
import {createIntegrations} from "../scripts/jjk5e-integrations.mjs";
test("Midi accepts iterable document targets, still rejects barrier markers",()=>{
 let checked=0;
 const bridge=createIntegrations({barrierMarkerMeta:t=>t.marker,ceTransactional:()=>false,excludeDomainWardedTargets:()=>checked++});
 const workflow={targets:{documents:new Set([{}])}};
 assert.equal(bridge.midiDomainGuard(workflow),true);
 workflow.targets.documents.add({marker:true});
 assert.equal(bridge.midiDomainGuard(workflow),false);
 assert.equal(checked,1);
});
test("Native saves accept strings and sets and defer to Midi when enabled",async()=>{
 const hooks=new Map(),modules=new Map(),old=globalThis.game,prev=globalThis.Hooks;
 try {
  globalThis.game={modules,settings:{get:()=>true}};
  globalThis.Hooks={once(){},on:(k,fn)=>hooks.set(k,fn)};
  await import("../scripts/jjk-midi-native.mjs");
  const actor={uuid:"A",effects:[{changes:[{key:"flags.midi-qol.superSaver.dex",value:1}]}]};
  for(const ability of ["dex",new Set(["dex"]),["dex"]]){
   const origin={system:{outcomes:new Map([["A","failure"]])},getAssociatedActivity:()=>({save:{ability}})};
   const damages=[{type:"fire",value:12}];
   const run=()=>hooks.get("dnd5e.calculateDamage")(actor,damages,{originatingMessage:{system:{origin}}});
   modules.clear();run();assert.equal(damages[0].value,6);
   modules.set("midi-qol",{active:true});run();assert.equal(damages[0].value,6);
  }
 } finally {globalThis.game=old;globalThis.Hooks=prev;}
});
test("Expiry respects DAE and Times Up and handles expired groups without remaining",async()=>{
 const old=globalThis.game,modules=new Map(),updates=[];
 const effect={flags:{jjk5e:{group:"test"}},duration:{expired:true},update:d=>updates.push(d)};
 try{
  globalThis.game={modules,release:{generation:14},actors:[{effects:[],items:[{effects:[effect]}]}]};
  const bridge=createIntegrations({isActiveGM:()=>true,setting:()=>true});
  for(const name of ["dae","times-up"]){modules.clear();modules.set(name,{active:true});await bridge.expireEffects();}
  assert.equal(updates.length,0);modules.clear();await bridge.expireEffects();assert.deepEqual(updates,[{disabled:true}]);
 }finally{globalThis.game=old;}
});
