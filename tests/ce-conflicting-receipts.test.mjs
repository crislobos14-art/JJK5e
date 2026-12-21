import test from "node:test";
import assert from "node:assert/strict";
import {createCEEngine} from "../scripts/jjk5e-ce-engine.mjs";

test("Conflicting receipts cannot authorize effects or refunds before recovery", async t=>{
  const prior=globalThis.foundry;
  t.after(()=>{globalThis.foundry=prior;});
  globalThis.foundry={utils:{deepClone:structuredClone}};
  const actor={uuid:"Actor.A"}, user={id:"u",active:true,isGM:true};
  const receipt={id:"same",actorUuid:actor.uuid,userId:user.id,state:"reserved",
    created:1,expires:Date.now()+120000,cost:2,protocol:2,nativeStarted:false};
  let ledger=[receipt,{...receipt,state:"committed",nativeStarted:true},null,
    {...receipt,id:"invalid",expires:0}];
  let writes=0,enabled=true;
  const pool={getFlag:()=>ledger,update:async data=>{
    writes++;
    ledger=data["flags.jjk5e.ceLedger"];
    assert.equal(data["system.uses.spent"],4);
  }};
  const engine=createCEEngine({setting:()=>enabled,isActiveGM:()=>true,
    domainActor:async()=>actor,canDirectDomain:()=>true,findPool:()=>pool,
    poolValue:()=>6,poolMax:()=>10,queueCE:(_,fn)=>fn()});
  for(const operation of ["start","cancel","review","commit","settle"]){
    assert.equal(await engine.handleCEAuthority({operation,payload:{
      id:"same",actorUuid:actor.uuid,refund:true}},{user}),false);
  }
  assert.equal(writes,0);
  await engine.recoverCEActor(actor,receipt.expires+1);
  assert.equal(writes,1);
  assert.equal(ledger.find(r=>r?.id==="same").duplicates.length,2);
  assert.equal(ledger.find(r=>r?.id==="invalid").state,"review");
  await engine.recoverCEActor(actor,receipt.expires+2);
  assert.equal(writes,1);
});
