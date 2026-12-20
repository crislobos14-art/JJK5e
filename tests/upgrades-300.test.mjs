import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import { scanUpgrades,reviewUpgrade,openUpgrades } from "../scripts/jjk-monitor.mjs";

async function oldWorld(){
  const env=createEnv();
  await env.boot();
  const pack="jjk5e.jjk5e-feats",id="abcdefghijklmnop";
  const source={_id:id,name:"Rasgo",type:"feat",system:{uses:{spent:0,max:6},activities:{}},effects:[],flags:{jjk5e:{rev:"new"}}};
  env.game.packs.set(pack,{getIndex:async()=>[source],getDocument:async()=>({toObject:()=>structuredClone(source)})});
  const actor=env.addActor({name:"Prueba",items:[
    {...structuredClone(source),_id:"original",system:{uses:{spent:2,max:4},activities:{local:{name:"Personal"}}},
      flags:{jjk5e:{rev:"old"},core:{sourceId:"Compendium."+pack+".Item."+id}}},
    {_id:"custom",name:"Local",type:"feat",flags:{jjk5e:{rev:"home"}}}
  ]});
  return {env,actor,item:actor.items.get("original")};
}

test("3.0 | migración con el motor real, cancelar, confirmar, repetir y deshacer",async()=>{
  const {env,actor,item}=await oldWorld();
  const {game,jjk,prompts}=env;
  const before=JSON.stringify(item.toObject());
  const [preview]=await scanUpgrades(game,jjk);
  assert.deepEqual([...preview.items],["Rasgo"]);
  assert.equal(JSON.stringify(item.toObject()),before);
  prompts.push(null);
  assert.equal(await reviewUpgrade(game,jjk,preview),0);
  assert.equal(JSON.stringify(item.toObject()),before);
  prompts.push([0]);
  assert.equal(await reviewUpgrade(game,jjk,preview),1);
  assert.equal(actor.items.get("original"),item);
  assert.equal(item.system.uses.spent,2);
  assert.equal(item.system.uses.max,6);
  assert.equal(actor.items.get("custom").flags.jjk5e.rev,"home");
  assert.equal((await scanUpgrades(game,jjk))[0].items.length,0);
  assert.equal(await reviewUpgrade(game,jjk,preview),false);
  prompts.push(true);
  await jjk.undoAutomation(actor);
  assert.equal(item.flags.jjk5e.rev,"old");
  assert.equal(item.system.activities.local.name,"Personal");
  assert.equal(item.system.uses.spent,2);
});

test("3.0 | actualización bloqueada durante combate, EM pendiente, revisión obsoleta o cambio de DJ",async()=>{
  const {env,actor,item}=await oldWorld();
  const {game,jjk}=env;
  const [preview]=await scanUpgrades(game,jjk);
  let calls=0;
  const engine={...jjk,updateAutomation:()=>++calls};
  game.combat={started:true};
  assert.equal(await reviewUpgrade(game,engine,preview),false);
  game.combat=null;
  assert.equal(await reviewUpgrade(game,{...engine,cePending:()=>true},preview),false);
  game.users.activeGM={id:"other"};
  assert.equal(await reviewUpgrade(game,engine,preview),false);
  game.users.activeGM=game.user;
  item.flags.jjk5e.rev="another";
  assert.equal(await reviewUpgrade(game,engine,preview),false);
  game.user.isGM=false;
  globalThis.game=game;
  assert.equal(openUpgrades(),undefined);
  assert.deepEqual(await scanUpgrades(game,engine),[]);
  assert.equal(await reviewUpgrade(game,engine,preview),false);
  assert.equal(calls,0);
  assert.equal(actor.items.size,2);
});

test("3.0 | deduplica actores, detecta fuentes locales, aísla fallos y evita doble confirmación",async()=>{
  const actor={uuid:"Actor.A",type:"character",isOwner:true,items:[{name:"Vínculo",flags:{core:{sourceId:"Compendium.world.jjk5e-feats.Item.X"}}}]};
  const token={...actor,uuid:"Scene.X.Token.Y.Actor.A"};
  const world={user:{isGM:true},actors:[actor],scenes:[{tokens:[{actorLink:true,actor},{actor:token},{actor:token}]}]};
  let calls=0;
  const engine={cePending:()=>false,findPool:()=>null,outdatedItems:async a=>{
    if(a===token)throw Error("no disponible");
    return [{item:actor.items[0],src:{pack:"p",id:"x"}}];
  },updateAutomation:async (a,options)=>{
    assert.equal(a,actor);
    assert.deepEqual(options,{prompt:true,allowUndo:false});
    return ++calls;
  }};
  const rows=await scanUpgrades(world,engine);
  assert.equal(rows.length,2);
  assert.equal(rows[1].failed,true);
  assert.deepEqual(rows[0].legacy,["Vínculo"]);
  assert.deepEqual(await Promise.all([reviewUpgrade(world,engine,rows[0]),reviewUpgrade(world,engine,rows[0])]),[1,false]);
  assert.equal(calls,1);
  assert.deepEqual(await scanUpgrades(world,engine,()=>false),[]);
});
