import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import {createEnv} from "./harness/foundry-mock.mjs";

async function fixture(count) {
  const env=createEnv();await env.boot();
  const scene={id:"perf",grid:{size:100,distance:5,units:"ft"}};
  const tokens=Array.from({length:count},(_,i)=>({
    uuid:"Scene.perf.Token."+i,id:String(i),parent:scene,width:1,height:1,x:0,y:0,
    name:"Token "+i,actor:{uuid:"Actor."+i,effects:[],isOwner:true}
  }));
  let visits=0;
  scene.tokens={*[Symbol.iterator](){for(const token of tokens){visits++;yield token;}}};
  env.game.scenes.set(scene.id,scene);
  const state={sceneId:scene.id,x:50,y:50,radius:100,openingId:"open",open:true};
  const caster={effects:[],isOwner:false,getFlag:()=>null};
  const render=()=>env.jjk.domainHudDetails(caster,state);
  return {env,scene,tokens,render,visits:()=>visits};
}

test("100 participants without wards require only two token passes in the GM domain HUD",async()=>{
  const {render,visits}=await fixture(100);
  const html=render();
  assert.equal(html.match(/<li>/g).length,100);
  assert.equal(visits(),200);
});

test("Ward lookup matches direct evaluation and never survives a new render",async()=>{
  const {env,tokens,scene,render}=await fixture(4);
  const j=env.jjk;
  const effect=(source,kind,props)=>({uuid:kind,flags:{jjk5e:{kind,originTokenUuid:source.uuid,...props}}});
  const wicker=effect(tokens[0],"hollowWickerProtection",{chosenTokens:[tokens[1].uuid]});
  const simple=effect(tokens[0],"simpleDomainBarrier",{hp:7,x:50,y:50});
  tokens[0].actor.effects.push(simple,wicker);
  tokens[2].level="upstairs";
  const sources=j.wardSources279(scene);
  for (const t of tokens) {
    assert.equal(j.domainWard(t,sources),j.domainWard(t));
    assert.equal(j.simpleDomainAt(t,sources),j.simpleDomainAt(t));
  }
  assert.equal(j.simpleDomainAt(tokens[2],sources),null);
  assert.match(render(),/Token 1 — Hollow Wicker Basket/);
  assert.match(render(),/Token 3 — Simple Domain · 7 HP/);
  wicker.disabled=true;simple.duration={expired:true};
  assert.doesNotMatch(render(),/Hollow Wicker Basket|Simple Domain/);
  env.game.user.isGM=false;tokens[1].hidden=true;
  assert.doesNotMatch(render(),/Token 1/);
});

test("A token move with crossing notices off never iterates world actors, even with a HUD open",async()=>{
  const {tokens,env}=await fixture(3);
  const app={rendered:true,actor:{flags:{jjk5e:{domainState:{sceneId:"perf"}}}},render(){}};
  env.jjk.DOMAIN_APPS.set("hud",app);
  let reads=0;
  const actors=env.game.actors;
  const iter=actors[Symbol.iterator].bind(actors);
  actors[Symbol.iterator]=()=>{reads++;return iter();};
  env.jjk.afterDomainMove278(tokens[0],{x:10});
  assert.equal(reads,0);
});

test("Sheet link and combat events share one frame and skip closed sheets",()=>{
  const source=readFileSync(new URL("../scripts/sealed-ink.mjs",import.meta.url),"utf8");
  const start=source.indexOf("const linkChanges ="),end=source.indexOf("const RESOURCE_ITEMS",start);
  const frames=[],calls=[];
  const live=new Map();
  const root={isConnected:true,classList:{contains:key=>key==="sheet"}};
  const app={actor:{uuid:"A"}};
  live.set(app,root);
  const ctx={live,ROOT:"sheet",nativeActor:app=>app.actor,linksAffectedBy:(actor,doc)=>doc.uuid===actor.uuid,
    requestAnimationFrame:fn=>frames.push(fn),resourceItems:[],renderLinks:()=>calls.push("links"),
    enhanceNativeSpellbook:()=>calls.push("spells"),enhanceActorWorkspace:()=>calls.push("workspace"),
    stopWatch(){},stopParticles(){},releaseSpellTab:sheet=>released.push(sheet),console};
  const released=[];
  const closeSheet=source.match(/function close\(app\) \{[\s\S]*?\n\}/)[0];
  vm.runInNewContext(source.slice(start,end)+"\n"+closeSheet,ctx);
  for(let i=0;i<25;i++){ctx.refreshLinks(app.actor);ctx.refreshCombat();}
  assert.equal(frames.length,1);
  frames.shift()();
  assert.deepEqual(calls,["links","spells","workspace"]);
  ctx.refreshCombat();root.isConnected=false;frames.shift()();
  assert.equal(live.size,0);
  assert.deepEqual(released,[app]);
  assert.equal(calls.length,3);
});

test("Combat bursts share a pass and unchanged bars keep their DOM nodes",async()=>{
  const handlers={},frames=[];
  const register=(key,fn)=>{(handlers[key]??=[]).push(fn);};
  globalThis.Hooks={on:register,once:register};
  const emit=(key,...args)=>{for(const fn of handlers[key]??[]) fn(...args);};
  const actor={uuid:"Actor.a",effects:[]},combatant={id:"a",actor};
  let value=8,scans=0,created=0,bar=null;
  const api={findPool:()=>({}),poolValue:()=>value,poolMax:()=>10};
  globalThis.game={user:{isGM:true},combat:{combatants:new Map([["a",combatant]])},system:{id:"dnd5e"},
    modules:new Map([["jjk5e",{api}]]),settings:{get:()=>true}};
  globalThis.requestAnimationFrame=fn=>frames.push(fn);
  globalThis.matchMedia=()=>({matches:true});
  const row={dataset:{combatantId:"a"},classList:{add(){},remove(){}},append:newBar=>{bar=newBar;},
    querySelector:key=>key===":scope .jjk-ct-ce"?bar:null};
  globalThis.document={querySelectorAll:()=>{scans++;return [row];},createElement:()=>{
    created++;
    return {content:{firstElementChild:{querySelector:()=>({style:{}}),replaceWith:b=>{bar=b;},remove:()=>{bar=null;}}}};
  }};
  await import("../scripts/jjk-combat-ce.mjs");
  emit("ready");
  const change=()=>emit("updateActor",actor,{"flags.jjk5e.ceNow":value});
  for(let i=0;i<20;i++){change();emit("updateCombat",game.combat,{turn:i});}
  assert.equal(frames.length,1);
  frames.shift()();assert.equal(scans,1);assert.equal(created,1);
  change();frames.shift()();assert.equal(created,1);
  value=6;change();frames.shift()();assert.equal(created,2);
  game.user.isGM=false;combatant.hidden=true;
  emit("updateCombatant",combatant,{hidden:true});frames.shift()();
  assert.equal(bar,null);
});
