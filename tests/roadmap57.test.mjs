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



test("HR limits, removal, manual suppression and return",async()=>{
 const {actor,j}=await setup();
 const make=disabled=>({disabled,flags:{jjk5e:{}},changes:[{key:"system.abilities.str.max",value:"25",mode:5}],
 async update(d){this.changes=d.changes??d["system.changes"]??this.changes;this.disabled=d.disabled??this.disabled;this.flags.jjk5e.hrPaused=d["flags.jjk5e.hrPaused"];}});
 const active=make(false),manual=make(true);
 const item={flags:{jjk5e:{hrAbilityMax:true}},effects:[active,manual]};
 const cls={type:"class",system:{identifier:"heavenly-restriction",levels:20}};
 const a={isOwner:true,items:[item,cls]};
 await j.syncHRAbilityMax(a);assert.equal(active.changes[0].value,"40");
 a.items.pop();await j.syncHRAbilityMax(a);assert.equal(active.disabled,true);
 cls.system.levels=5;a.items.push(cls);await j.syncHRAbilityMax(a);
 assert.equal(active.disabled,false);assert.equal(manual.disabled,true);assert.equal(active.changes[0].value,"29");
});
test("obsolete CE score effect is removed",async()=>{
 const {actor,j}=await setup();
 let removed=false;
 const items=[{name:"Test",flags:{jjk5e:{ceScoreBonus:0}},effects:[{changes:[],flags:{jjk5e:{kind:"ceScore"}},async delete(){removed=true;}}]}];
 await j.applyCEEffects(Object.assign(Object.create(actor),{items}));assert.equal(removed,true);
});
