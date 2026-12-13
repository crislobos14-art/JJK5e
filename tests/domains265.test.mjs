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




import {multiDomainClash} from "../scripts/jjk5e-rules.mjs";
test("Repeated actors and invalid domains cannot create a fictitious equal clash",()=>{
 const a={id:"a",refinement:8};
 const r=multiDomainClash([a,null,a,{id:"b",refinement:4},{id:"c",refinement:8},{id:"d",refinement:null}]);
 assert.equal(r.length,3);
 assert.deepEqual(r.map(x=>x.role),["equal","loser","equal"]);
 assert.deepEqual(r[1].opponents,["a","c"]);
 assert.deepEqual(multiDomainClash([a,a]),[]);
});
test("Invalid geometry does not enter a clash",async()=>{
 const {j}=await setup();
 const state={open:true,sceneId:"s",x:0,y:1,radius:15,refinement:0};
 assert.equal(j.clashReady265(state),true);
 for(const change of [{radius:0},{refinement:null},{refinement:-1},{open:false},{x:NaN}])
  assert.equal(j.clashReady265({...state,...change}),false);
});
test("Wicker protection checks every active origin and stays on its scene level",async()=>{
 const {j}=await setup();
 const scene={id:"s",grid:{size:100,distance:5}};
 const ward=id=>({flags:{jjk5e:{kind:"hollowWickerProtection",originTokenUuid:id,chosenTokens:["t"]}}});
 const source={uuid:"source",parent:scene,level:"top",actor:{effects:[ward("other"),ward("source")]},x:0,y:0};
 const target={uuid:"t",parent:scene,actor:{effects:[]},level:"top",x:100,y:0};
 scene.tokens=[source];
 assert.equal(j.domainWard(target),"Hollow Wicker Basket");
 target.level="below";assert.equal(j.domainWard(target),null);
});
