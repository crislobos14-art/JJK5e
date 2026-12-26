import test from "node:test";
import assert from "node:assert/strict";
import { createEnv, expectErrors } from "./harness/foundry-mock.mjs";
// Failures that this file makes on purpose.
expectErrors(/domain Error: test/);

async function setup(){
  const env=createEnv();await env.boot();
  const {game,jjk:j}=env;
  await game.settings.set("jjk5e","domainZones",true);
  const Collection=game.actors.constructor;
  let seq=0;
  const scene={id:"arena",grid:{size:100,distance:5,units:"ft"},tokens:new Collection(),regions:new Collection(),
    getEmbeddedDocument(kind,id){return kind==="Region"?this.regions.get(id):null;},
    async createEmbeddedDocuments(kind,rows){
      assert.equal(kind,"Region");
      return rows.map(data=>{
        const id="region"+(++seq);
        const doc={...data,id,parent:scene,async delete(){scene.regions.delete(id);},
          async update(patch){this.shapes=patch.shapes;this.flags.jjk5e.clashGeometry=patch["flags.jjk5e.clashGeometry"];}};
        scene.regions.set(id,doc);return doc;
      });
    }};
  game.scenes.set(scene.id,scene);
  async function caster(name,x=100){
    const actor=env.addActor({name});
    const fx=new env.ActiveEffect({flags:{jjk5e:{kind:"domain"}}},actor);
    actor.effects.set(fx.id,fx);
    actor.flags.jjk5e={domainState:{open:true,openingId:fx.uuid,sceneId:scene.id,x,y:100,radius:10,hp:40,max:40,zone:null}};
    return actor;
  }
  return {env,j,scene,game,caster};
}

test("Simultaneous reconnects restore a live zone once and relink it without another cast",async()=>{
  const {j,scene,caster}=await setup(),owner=await caster("A");
  await Promise.all([j.recoverScene278(scene),j.recoverScene278(scene)]);
  assert.equal(scene.regions.size,1);
  const first=owner.flags.jjk5e.domainState.zone.id;
  owner.flags.jjk5e.domainState.zone=null;
  await j.recoverScene278(scene);
  assert.equal(owner.flags.jjk5e.domainState.zone.id,first);
  scene.regions.clear();
  owner.effects.contents[0].disabled=true;
  await j.recoverScene278(scene);
  assert.equal(scene.regions.size,0);
});

test("Reused IDs and earlier openings do not get adopted or overwritten",async()=>{
  const {j,scene,caster}=await setup(),owner=await caster("A");
  const [old]=await scene.createEmbeddedDocuments("Region",[{flags:{jjk5e:{domain:owner.uuid,openingId:"old"}}}]);
  owner.flags.jjk5e.domainState.zone={kind:"Region",id:old.id};
  await j.recoverScene278(scene);
  assert.equal(scene.regions.size,2);
  assert.notEqual(owner.flags.jjk5e.domainState.zone.id,old.id);
  assert.equal(old.flags.jjk5e.openingId,"old");
});

test("Three linked clash participants share one zone which moves in place and disappears on resolution",async()=>{
  const {j,scene,caster}=await setup();
  const actors=[await caster("A"),await caster("B",150),await caster("C",180)];
  for(const a of actors) a.flags.jjk5e.domainState.clash={with:actors.filter(b=>b!==a).map(b=>b.uuid)};
  await j.syncClashZones(scene);
  assert.equal(scene.regions.size,1);
  const region=scene.regions.contents[0],before=region.shapes[0].x;
  actors[1].flags.jjk5e.domainState.x+=30;
  await j.syncClashZones(scene);
  assert.equal(scene.regions.size,1);
  assert.equal(region.shapes[0].x,before+10);
  for (const actor of actors) actor.flags.jjk5e.domainState.clash.resolved=true;
  await j.syncClashZones(scene);
  assert.equal(scene.regions.size,0);
});

test("Simple Domain uses the indicated token and never guesses between two unselected tokens",async()=>{
  const {j}=await setup();
  const first={id:"a",uuid:"Scene.s.Token.a"},second={id:"b",uuid:"Scene.s.Token.b"};
  const actor={getActiveTokens:()=>[{document:first},{document:second}]};
  assert.equal(j.damageToken278(actor,{}),null);
  assert.equal(j.damageToken278(actor,{tokenUuid:second.uuid}),second);
  assert.equal(j.damageToken278(actor,{tokenId:first.id}),first);
  assert.equal(j.damageToken278(actor,{tokenUuid:"Scene.other.Token.b"}),null);
});

test("GM observes actual boundary changes, without duplicate notifications or player disclosures",async()=>{
  const {env,game,scene,caster,j}=await setup();await caster("Owner");
  await game.settings.set("jjk5e","domainCrossings",true);
  const token={name:"Traveler",parent:scene,x:800,y:50,width:1,height:1};
  j.rememberPosition278(token);
  const n=env.notes.length;
  for (const x of [60,65,800]) {token.x=x;j.afterDomainMove278(token,{x});}
  assert.equal(env.notes.length,n+2);
  game.user.isGM=false;token.x=10;j.afterDomainMove278(token,{x:10});
  assert.equal(env.notes.length,n+2);
  assert.equal(await j.recoverScene278(scene),0);
});

test("Maintenance protects player access and aggregates local errors",async()=>{
  const {game,j}=await setup();
  const api=game.modules.get("jjk5e").api.maintenance;
  const old=api.errors().length;
  j.reportError("domain",new Error("test"));
  j.reportError("domain",new Error("test"));
  assert.equal(api.errors().length,old+1);
  assert.equal(api.errors()[0].count,2);
  game.user.isGM=false;
  assert.equal(api.errors().length,0);
  assert.equal(await api.run("domains"),false);
});

test("Repeated barrier hits serialize across nested and flat HP changes",async()=>{
  const {env,j,caster}=await setup(),owner=await caster("D");
  const state=owner.flags.jjk5e.domainState;
  const marker=env.addActor({type:"npc",flags:{jjk5e:{barrierMarker:{actorUuid:owner.uuid,openingId:state.openingId}}},
    system:{attributes:{hp:{value:40,max:40}}}});
  assert.equal(j.guardBarrierMarker(marker,{"system.attributes.hp.value":37},{}),false);
  assert.equal(j.guardBarrierMarker(marker,{system:{attributes:{hp:{value:38}}}},{}),false);
  assert.equal(j.guardBarrierMarker(marker,{"system.attributes.hp.value":null},{}),false);
  await j.queueDomainWork(async()=>true);
  assert.equal(owner.flags.jjk5e.domainState.hp,30);
  assert.equal(marker.system.attributes.hp.value,30);
});

test("Health actions coalesce concurrent test clicks and release the lock after completion",async()=>{
  const {game}=await setup();
  const api=game.modules.get("jjk5e").api;
  let runs=0;
  api.selfTest=async()=>++runs;
  await Promise.all([api.maintenance.run("test"),api.maintenance.run("test")]);
  assert.equal(runs,1);
  await api.maintenance.run("test");
  assert.equal(runs,2);
});
