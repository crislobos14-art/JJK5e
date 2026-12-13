import test from "node:test";
import assert from "node:assert/strict";
globalThis.Hooks={once(){},on(){}};
const {installProbe260,probeClients260}=await import("../scripts/jjk5e-selftest.mjs");
delete globalThis.Hooks;
function table(){
 const listeners=new Set();
 const socket={on:(k,f)=>listeners.add(f),off:(k,f)=>listeners.delete(f),emit:(k,p)=>{for(const f of [...listeners])f(p);}};
 const users=["gm","a","b"].map(id=>({id,active:true,isGM:id==="gm"}));
 users.activeGM=users[0];
 const worlds=users.map(user=>({user,users,socket,version:"14",system:{id:"dnd5e",version:"6.1"},
 modules:new Map([["jjk5e",{active:true,version:"2.60",relationships:{requires:[{id:"dae"}]}}],["dae",{active:true,version:"14"}]])}));
 return {worlds,listeners};
}
test("GM checks two players, detects mismatches, releases listeners",async()=>{
 const {worlds:[gm,a,b],listeners}=table();
 installProbe260(a);installProbe260(b);
 assert.equal(await probeClients260(a),null);
 assert.deepEqual(await probeClients260(gm),{players:2,replies:2,different:0});
 b.modules.get("dae").active=false;
 assert.equal((await probeClients260(gm)).different,1);
 assert.equal(listeners.size,2);
});
test("quiet and duplicate clients do not masquerade as two replies",async()=>{
 const {worlds:[gm,a],listeners}=table();
 installProbe260(a);installProbe260(a);
 assert.deepEqual(await probeClients260(gm,10),{players:2,replies:1,different:0});
 assert.equal(listeners.size,2);
});
