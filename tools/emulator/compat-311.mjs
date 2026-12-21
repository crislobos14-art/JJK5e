import assert from "node:assert/strict";
import {createWorld,addCharacter,useActivity} from "./world.mjs";

// IDs for indirect add-ons are fixture labels only. Never enable packages in a real world.
const versions={
  "3ds-atlas":"1.7.7",autoanimations:"8.0.10",barbrawl:"1.9.4","beneos-module":"14.4.13",
  "bg3-hud-core":"0.8.0","bg3-hud-dnd5e":"0.8.0",calendaria:"1.4.13","combat-tracker-dock":"5.1.0",
  "dnd5e-animations":"3.3.0","dice-so-nice":"6.4.6",dae:"14.6.13",fxmaster:"8.5.1",JB2A_DnD5e:"0.9.5",
  "lib-wrapper":"1.13.5.1","midi-qol":"14.7.4","monks-active-tiles":"14.01","monks-enhanced-journal":"14.02",
  "monks-tokenbar":"14.01","multilevel-tokens":"14.1.7","point-of-interest-teleporter":"14.4.0",
  sequencer:"4.3.2","freeform-sheets":"0.7.0",socketlib:"v1.1.4",splatter:"7.1.2",
  "system-abstraction":"1.1.2",tokenmagic:"0.8.4","vision-5e":"3.2.3","visual-active-effects":"14.0.3"
};
assert.equal(Object.keys(versions).length,28);
for(const user of ["gm","player"]){
  const w=await createWorld({user,profile:"v14",midi:true,lang:"es",onEnv:({game})=>{
    for(const [id,version] of Object.entries(versions)){
      const mod=game.modules.get(id)??{id,title:id};
      game.modules.set(id,Object.assign(mod,{active:true,version}));
    }
  }});
  try {
    assert.ok(w.healthy,JSON.stringify(w.lifecycle));
    const report=w.api.integrationReport();
    if(user==="gm"){
      for(const [id,version] of Object.entries(versions)){
        assert.ok(report.dependencies.some(m=>m.id===id && m.active && m.version===version),id);
      }
    }else assert.equal(report,null);
    const calls=[];
    w.game.MonksTokenBar={requestRoll:(tokens,config)=>calls.push([tokens.length,config.request])};
    const token={uuid:"Scene.A.Token.T"};
    await w.api.bridges.requestGroupSave({tokens:new Set([token,{document:token}]),ability:"dex"});
    await w.api.bridges.requestGroupSave({tokens:[token],dc:NaN});
    assert.deepEqual(calls,user==="gm"?[[1,"save:dex"]]:[]);
    const actor=addCharacter(w,{items:["Antigravity"]});
    const use=await useActivity(w,actor,"Antigravity");
    assert.deepEqual(use.errors,[]);
    assert.equal(use.cancelled,false,JSON.stringify(use.notifications));
    assert.equal(use.ceBefore.value-use.ceAfter.value,3);
  } finally {w.dispose();}
}
