import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEnv} from "./harness/foundry-mock.mjs";
const pack=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url))).documents;
async function setup(...names) {
  const env=createEnv({settings:{autoSpendCE:false}});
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




import {createCEEngine} from "../scripts/jjk5e-ce-engine.mjs";
test("One pool shared by two actors is reported once under the casting actor",async()=>{
 const {j}=await setup();
 const pool={uuid:"Pool.1",getFlag:()=>[{id:"record",state:"reserved",actorUuid:"clone"}]};
 const rows=j.pendingPools263([{uuid:"creator"},{uuid:"clone"}],()=>pool);
 assert.equal(rows.length,1);assert.equal(rows[0].actorUuid,"clone");
});
test("Recovery preserves ambiguous receipts, honors expiry and credits a fractional cost just once",async()=>{
 const prev=globalThis.foundry;
 globalThis.foundry={utils:{deepClone:structuredClone}};
 try{
  const old={id:"a",state:"reserved",created:1,expires:120001,nativeStarted:false,cost:1.5,protocol:2};
  let ledger=[old,{...old},{...old,id:"b",created:null},{...old,id:"c",expires:500000},{...old,id:"d"}],balance=4;
  const pool={getFlag:()=>ledger,update:async data=>{
   ledger=data["flags.jjk5e.ceLedger"];
   balance=10-data["system.uses.spent"]-data["flags.jjk5e.fractionalSpent"];
  }};
  const engine=createCEEngine({isActiveGM:()=>true,setting:()=>true,queueCE:(_,fn)=>fn(),
   findPool:()=>pool,poolValue:()=>balance,poolMax:()=>10,ceTransaction:(v,m,c)=>({remaining:Math.min(m,v-c)})});
  const actor={};
  await engine.recoverCEActor(actor,200000);
  assert.equal(balance,5.5);
  assert.equal(ledger.find(x=>x.id==="a").duplicates.length,2);
  assert.equal(ledger.find(x=>x.id==="b").state,"review");
  assert.equal(engine.ceRecoveryDue(actor,200000),false);
  assert.equal((await engine.recoverCEActor(actor,200000)).length,0);
  assert.equal(engine.ceRecoveryDue(actor,500000),true);
  await engine.recoverCEActor(actor,500000);assert.equal(balance,7);
 }finally{globalThis.foundry=prev;}
});
