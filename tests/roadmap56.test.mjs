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




test("Clash links are symmetric within the same level",async()=>{
 const {j}=await setup();
 const links=j.clashPeers256(new Map([["a",{clash:{with:[]}}],["b",{clash:{with:["a","c"]}}],["c",{levelId:"up",clash:{with:"a"}}]]));
 assert.ok(links.get("a").has("b"));
 assert.equal(links.get("c").size,0);
});
test("Guaranteed saves preserve document collections, protected tokens and existing failed saves",async()=>{
 const {j}=await setup();
 const a={uuid:"a"},b={uuid:"b"},c={uuid:"c"};
 const saves={documents:new Set([a,b,c]),delete(t){this.documents.delete(t)}};
 const failedSaves=new Set([{document:a}]);
 const w={saves,failedSaves};
 j.moveForcedSaves256(w,t=>t!==b);
 assert.equal(w.saves,saves);
 assert.equal(saves.documents.size,1);
 assert.ok(saves.documents.has(b));
 assert.equal(failedSaves.size,2);
});