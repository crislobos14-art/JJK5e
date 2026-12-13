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




test("HR · cambios consecutivos, varias fuentes y concesión del GM",async()=>{
 const {j}=await setup();
 const cls={type:"class",system:{identifier:"heavenly-restriction",levels:3}};
 const item=gmGranted=>({flags:{jjk5e:{hrAbilityMax:true,gmGranted}},effects:[{
  changes:[{key:"system.abilities.dex.max",value:"25",mode:5}],
  async update(d){this.changes=d.changes??d["system.changes"]??this.changes;this.disabled=d.disabled??this.disabled;cls.system.levels=11;}
 }]});
 const one=item(false),two=item(true),a={isOwner:true,items:[cls,one,two]};
 await Promise.all([j.syncHRAbilityMax(a),j.syncHRAbilityMax(a)]);
 for(const i of [one,two])assert.equal(i.effects[0].changes[0].value,"35");
 a.items.shift();await j.syncHRAbilityMax(a);
 assert.equal(one.effects[0].disabled,true);assert.ok(!two.effects[0].disabled);
});
test("HR · la ficha y el cobro bloquean una técnica innata incluso sin coste",async()=>{
 const {j,actor,act}=await setup("Trial");
 actor.items.set("hr",{type:"class",system:{identifier:"heavenly-restriction",levels:8}});
 const a=act("Trial","GIb9Yt3s4aeTqp4K");
 assert.equal(j.activityEnergyProfile(actor,a).blocked,"restriction");
 assert.equal(j.combatInteractionActivity(actor,a).allowed,false);
 actor.items.set("other",{type:"class",system:{identifier:"warrior",levels:1}});
 assert.equal(j.activityEnergyProfile(actor,a).blocked,null);
});
