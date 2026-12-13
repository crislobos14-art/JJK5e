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




test("Creeps and Curses: Laser Light uses tiers per CE while Dark Vortex uses ordinary dice",async()=>{
 const {j,actor,act}=await setup("Light Techniques","Dark Vortex (Reversal)");
 const a=act("Light Techniques","DoKKYxnV31QiXUSk");
 const vortex=act("Dark Vortex (Reversal)","HYyYEzjQxtbFtOSu");
 for(const [level,n,extra,v] of [[6,5,1,10],[11,8,2,14],[18,10,3,18]]){
   const part={};
   j.setDamageTier(part,a.item.flags.jjk5e.dmgScale[a.id],level,true);
   assert.equal(part.number,n);
   assert.equal(part.scaling.number,extra);
   const other={};
   j.setDamageTier(other,vortex.item.flags.jjk5e.dmgScale[vortex.id],level,false);
   assert.equal(other.number,v);
   assert.equal(other.scaling,undefined);
 }
 actor.effects.clear();
 assert.equal(j.onPreRollDamage({subject:vortex,rolls:[]},{}),false);
});
