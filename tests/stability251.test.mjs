import test from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";

async function setup(){
  const env=createEnv({settings:{transactionalCE:true,autoSpendCE:true}});
  await env.boot();
  const actor=env.addActor({items:[{name:"CE",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{spent:4,max:10}}}]});
  const j=env.jjk,pool=j.findPool(actor);
  const clone={documentName:"Actor",uuid:"Actor.clone",isToken:true,token:{flags:{jjk5e:{cloneOrigin:actor.uuid}}},items:[]};
  return {...env,actor,j,pool,clone};
}
test("Creator and combat clone serialize the same pool. Body clones stay independent",async()=>{
  const {actor,j,pool,clone}=await setup();
  assert.equal(j.findPool(clone),pool);
  const order=[];
  await Promise.all([j.queueCE(actor,async()=>{order.push(1);await Promise.resolve();order.push(2);}),
    j.queueCE(clone,async()=>order.push(3))]);
  assert.deepEqual(order,[1,2,3]);
  assert.equal(j.CE_QUEUES.size,0);
  clone.token.flags.jjk5e.bodyClone=true;
  assert.equal(j.resourceOwner251(clone),clone);
});
test("A cycle in imported clone origins cannot recurse or spend CE",async()=>{
  const {j,context,clone}=await setup();
  const other={...clone,uuid:"Actor.other",token:{flags:{jjk5e:{cloneOrigin:clone.uuid}}}};
  context.fromUuidSync=id=>id===clone.uuid?clone:other;
  assert.equal(j.findPool(clone),null);
});
test("Queued undo cannot overwrite a later change to the same balance",async()=>{
  const {actor,j,pool}=await setup();
  const id=j.recordCEUndo(actor,8,6,"old");
  const first=j.queueCE(actor,async()=>{await pool.update({"system.uses.spent":5});});
  const undo=j.undoLastCE(actor,id);
  await first;
  assert.equal(await undo,false);
  assert.equal(j.poolValue(pool),5);
});
test("Recovery preserves live leases, flags corrupt costs and refunds exactly once",async()=>{
  const {actor,j,pool}=await setup();
  const now=Date.now();
  const rec={state:"reserved",created:now-86400000,expires:now-1,protocol:2,nativeStarted:false,cost:1};
  await pool.setFlag("jjk5e","ceLedger",[{...rec,id:"live",expires:now+60000},{...rec,id:"corrupt",cost:-1},{...rec,id:"valid"}]);
  await Promise.all([j.recoverCEActor(actor,now),j.recoverCEActor(actor,now)]);
  const ledger=pool.getFlag("jjk5e","ceLedger");
  for(const [id,state] of [["live","reserved"],["corrupt","review"],["valid","refunded"]])
    assert.equal(ledger.find(r=>r.id===id).state,state);
  assert.equal(j.poolValue(pool),7);
});
