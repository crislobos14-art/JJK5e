import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { marginOutcomes } from "../scripts/jjk5e-technique-passives.mjs";

const pack=name=>JSON.parse(fs.readFileSync(new URL("../data/jjk5e-"+name+".json",import.meta.url),"utf8")).documents;
const items=[...pack("feats"),...pack("equipment")];
const byName=name=>items.find(i=>i.name===name);
const save=name=>Object.values(byName(name).system.activities).find(a=>a.save);

test("3.0.1 | CD fijas de V.6 y CyC 3.1, efectos y áreas",()=>{
  for (const [name,ability,dc] of [
    ["Poisoner","con",14],["Walloping Ammunition","str",10],["Wailing Bell","con",14],
    ["Cursed Soaked Kukri","con",13],["Spiked Shield","dex",13],["Kamutoke","con",22]
  ]) {
    const act=save(name);
    assert.deepEqual(act.save.ability,[ability],name);
    assert.deepEqual(act.save.dc,{calculation:"",formula:String(dc)},name);
  }
  // Desde la 3.50 el módulo tira la salvación de la vasija, porque el VD del espíritu decide si hace falta.
  assert.deepEqual([byName("Poison Jar").flags.jjk5e.jar.ability, byName("Poison Jar").flags.jjk5e.jar.dc], ["cha", 15]);
  assert.deepEqual(byName("Poisoner").effects[0].flags.dae.specialDuration,["turnEndSource"]);
  assert.equal(save("Wailing Bell").target.template.size,"15");
  assert.equal(save("Wailing Bell").target.template.type,"radius");
  assert.equal(save("Wailing Bell").target.affects.count,undefined);
  const k=save("Kamutoke"),item=byName("Kamutoke");
  assert.equal(k.target.affects.count,"5");
  assert.equal(k.consumption.scaling.max,"10");
  assert.deepEqual(k.effects,[]);
  const tiers=item.flags.jjk5e.failBy[k._id];
  for(const total of [1,10,11,21,22,25]){
    assert.deepEqual(marginOutcomes(tiers,total,22),total<=10?[item.effects[0]._id]:[]);
  }
});

test("3.0.1 | validar el máximo de EM aun sin el diálogo nativo",async()=>{
  const env=createEnv(); await env.boot();
  const actor=env.addActor({system:{abilities:{cha:{value:20}}},flags:{jjk5e:{ceAbility:"cha"}}});
  for(const [id,cap] of [["heLHJOaREcBrjcgK",10],["tJOonTvdpcL7UqeC",3],["4OrVIBcE4ixwcXL0",3],["M7SThcbJ6cXlHZdy",6],["H7wfIq4qbug7hJOX",env.jjk.ceMod(actor)]]){
    const item=items.find(i=>i.system.activities?.[id]);
    const act={...item.system.activities[id],id,item};
    const allowed=scaling=>env.jjk.validActivityCE(actor,act,{scaling},{checkPool:false,silent:true});
    assert.ok(cap>0);
    assert.equal(allowed(cap-1),true,item.name);
    assert.equal(allowed(cap),false,item.name);
  }
});

test("3.0.1 | una salvación crítica no se transfiere a un ataque independiente",async()=>{
  for(const active of [false,true]){
    const env=createEnv({settings:{optionalRules:{criticalSaves:active}}});
    await env.boot();
    const actor=env.addActor({});
    for(const nat of [1,20]){
      env.jjk.recordSaveNatural(actor,{d20:{total:nat}});
      for(const type of ["attack","save"]){
        const parts=[{type:"fire",value:9}];
        env.jjk.optionalDamage(actor,parts,{originatingMessage:{getAssociatedActivity:()=>({type})}});
        assert.equal(parts[0].value,type==="attack"||!active?9:nat===20?0:18);
      }
    }
  }
});

test("3.0.1 | las dotes homónimas conservan su técnica, incluso con una de ellas aprendida",async()=>{
  for(const name of ["Shadow User","Blood Production","Shooting Star"]){
    const env=createEnv(); await env.boot();
    const pair=items.filter(i=>i.name===name);
    assert.equal(pair.length,2);
    env.game.packs.set("jjk5e.jjk5e-feats",{getDocuments:async()=>pair});
    const actor=env.addActor({items:pair.flatMap(i=>[
      {name:i.flags.jjk5e.forTechniques[0],flags:{jjk5e:{techniqueRoot:i.flags.jjk5e.forTechniques[0]}}},
      ...(i.flags.jjk5e.prereq.features??[]).flat().map(n=>({name:n}))
    ])});
    assert.equal((await env.jjk.eligibleFeats(actor)).length,2,name);
    const owned=env.addActor({items:[...actor.items.map(i=>i.toObject()),structuredClone(pair[0])]});
    const result=await env.jjk.eligibleFeats(owned);
    // 3.56: Shadow User says «This feat can be taken multiple times» in both techniques, so the learned one is offered again.
    if(name==="Shadow User"){assert.ok(pair.every(i=>/can be taken multiple times/.test(i.system.description.value)));assert.equal([...result.map(i=>i._id)].sort().join(),pair.map(i=>i._id).sort().join());continue;}
    assert.equal(result.length,1,name);
    assert.equal(result[0]._id,pair[1]._id);
  }
});

test("CyC | la descarga de Kamutoke rechaza un sexto objetivo antes de cobrar",async()=>{
  const env=createEnv();await env.boot();
  const actor=env.addActor({items:[structuredClone(byName("Kamutoke"))]});
  const item=actor.items.get(byName("Kamutoke")._id);
  const activity={...save("Kamutoke"),id:save("Kamutoke")._id,actor,item};
  for(let n=0;n<5;n++)env.game.user.targets.add({id:String(n)});
  assert.notEqual(env.jjk.jjkConsumptionGate(activity,{}),false);
  env.game.user.targets.add({id:"extra"});
  assert.equal(env.jjk.jjkConsumptionGate(activity,{}),false);
});
