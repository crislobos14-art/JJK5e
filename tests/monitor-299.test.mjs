import test from "node:test";
import assert from "node:assert/strict";
import {combatSnapshot,participants,watchCombat,openMonitor} from "../scripts/jjk-monitor.mjs";

function fixture(n) {
  const actors=Array.from({length:n},(_,i)=>({uuid:"Actor."+i,name:"A"+i,type:"character",hasPlayerOwner:true,
    system:{attributes:{hp:{value:i,max:60,tempmax:2}}},concentration:{items:[{name:"A"}]},
    effects:[{name:"visible"},{name:"hidden",disabled:true},{name:"expired",duration:{expired:true}}]}));
  const combatants=actors.map(actor=>({actor}));
  combatants.push({actor:actors[1]},{actor:null});
  return {user:{isGM:true},actors,combat:{combatants,combatant:combatants[2]}};
}

test("Supervisión | 10, 20 y 30 combatientes, 100 ciclos por tamaño, sin escribir ni duplicar actores",()=>{
  for(const n of [10,20,30]){
    const world=fixture(n), before=JSON.stringify(world);
    let calls=0;
    const engine={combatInteractionState(a){
      calls++;
      return {active:true,bonus:false,reaction:true,ce:{value:3,max:5,pending:a.name==="A1"}};
    }};
    for(let i=0;i<100;i++){
      const rows=combatSnapshot(world,engine);
      assert.equal(rows.length,n);
      assert.equal(rows.filter(r=>r.issue).length,2);
      assert.equal(rows[2].current,true);
      assert.deepEqual(rows[2].spent,[undefined,false,true]);
      assert.equal(rows[2].max,62);
      assert.deepEqual(rows[2].effects,["visible"]);
      assert.deepEqual(rows[2].concentration,["A"]);
    }
    assert.equal(calls,n*100);
    assert.equal(JSON.stringify(world),before);
  }
});

test("Supervisión | permisos, tokens independientes, cambio de combate y fallo aislado",()=>{
  const world=fixture(10);
  globalThis.game=world;
  world.user.isGM=false;
  assert.deepEqual(combatSnapshot(world,{}),[]);
  assert.equal(openMonitor(),undefined);
  world.user.isGM=true;
  world.combat.combatants.push({actor:{...world.actors[0],uuid:"Scene.X.Token.Y.Actor.Z"}});
  const rows=combatSnapshot(world,{combatInteractionState(actor){
    if(actor.name==="A2")throw Error("desconectado");
    return {active:false};
  }});
  assert.equal(rows.length,11);
  assert.equal(rows.filter(r=>r.failed).length,1);
  world.combat=null;
  assert.equal(participants(world).length,10);
});

test("Supervisión | 600 avisos en una ráfaga, pérdida de permisos y cierre sin eventos pendientes",async()=>{
  globalThis.game=fixture(30);
  const hooks=new Map();
  let draws=0,closed=0;
  const stop=watchCombat({on(k,fn){hooks.set(k,fn);return fn;},off(k,fn){assert.equal(hooks.get(k),fn);hooks.delete(k);}},
    ()=>draws++,()=>{closed++;stop();});
  for(let i=0;i<600;i++)hooks.get(i%2?"updateItem":"updateActor")();
  await new Promise(resolve=>setTimeout(resolve,150));
  assert.equal(draws,1);
  hooks.get("updateCombat")();
  game.user.isGM=false;
  hooks.get("updateUser")();
  await new Promise(resolve=>setTimeout(resolve,150));
  assert.equal(draws,1);
  assert.equal(closed,1);
  assert.equal(hooks.size,0);
});
