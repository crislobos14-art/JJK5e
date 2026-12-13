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





const families=["Ten Shadows","Limitless","Pachinko Fever","Deadly Sentencing","Cursed Spirit Manipulation","Vengeful Spirit Manipulation","Idle Transfiguration","Dark and Light","Projection Sorcery","Construction","Mythical Beast Amber","Comedian"];
for(const name of families) test(name+" · ficha, energía y controles de todas las actividades",async()=>{
 const spells=pack.filter(i=>i.type==="spell" && i.flags.jjk5e.technique===name);
 const {actor,j,act,game}=await setup(...spells.map(i=>i.name));
 game.user.isGM=false;
 assert.ok(spells.length);
 for(const i of spells)for(const id of Object.keys(i.system.activities)){
  const a=act(i.name,id),label=i.name+" "+id;
  const profile=j.activityEnergyProfile(actor,a);
  assert.ok(Number.isFinite(profile.cost)&&profile.cost>=0,label);
  const row=j.combatInteractionActivity(actor,a);
  assert.equal(typeof row.allowed,"boolean",label);
  if(row.cost!==null)assert.equal(row.cost,profile.cost,label);
  if(profile.blocked||j.effectGateRefusal(a)||!j.pachinkoAllowed(actor,a))assert.equal(row.allowed,false,label);
 }
});
test("Comedian · los gags se habilitan solo mientras dure Comedy",async()=>{
 const {actor,act,j}=await setup("Commit to the Bit");
 const a=act("Commit to the Bit",Object.keys(actor.items.find(i=>i.name==="Commit to the Bit").system.activities)[0]);
 const ready=()=>j.combatInteractionActivity(actor,a).allowed;
 assert.equal(ready(),false);
 const fx={name:"Comedy (active)",disabled:false};actor.effects.set("active",fx);
 assert.equal(ready(),true);fx.disabled=true;assert.equal(ready(),false);
});
test("Construction · Liquid Metal admite de 1 a 4 EM",async()=>{
 const {actor,act,j}=await setup("Liquid Metal");
 const a=act("Liquid Metal","QAL2FXDt3LBc2P1d");
 for(const scaling of [-1,0,1,2,3,4,0.5]){
  const p=j.activityEnergyProfile(actor,a,{scaling});
  assert.equal(!p.blocked,Number.isInteger(scaling)&&scaling>=0&&scaling<=3);
  if(!p.blocked)assert.equal(p.cost,1+scaling);
 }
});
test("Dark and Light · Light Beam requiere Hyperspeed y nivel 6",async()=>{
 for(const has of [false,true]){
  const {actor,j,act}=await setup("Light Constructs",...(has?["Hyperspeed"]:[]));
  const a=act("Light Constructs","LightBeamAct0001");
  for(const level of [5,6,8]){
   actor.system.details.level=level;
   assert.equal(j.combatInteractionActivity(actor,a).allowed,has&&level>=6);
  }
 }
});
test("Amber · el rayo se habilita en etapa 5, con hasta 4 aumentos",async()=>{
 const {actor,j,act}=await setup("Mythical Beast Amber Release");
 const a=act("Mythical Beast Amber Release","mF6qqggdpt7QB4d9");
 for(const amberStage of [1,4,5]){
  actor.effects.set("stage",{flags:{jjk5e:{amberStage}}});
  assert.equal(j.amberUseAllowed(actor,a),amberStage===5);
 }
 assert.equal(j.activityEnergyProfile(actor,a,{scaling:4}).cost,10);
 assert.equal(j.activityEnergyProfile(actor,a,{scaling:5}).blocked,"invalid");
});
test("Absorción y ritual · el coste distingue las variantes",async()=>{
 const {actor,j,act}=await setup("Trial","Cursed Spirit Absorption");
 for(const [id,cost] of [["5vgr5IVvwIXwGnMd",1],["AbsorbAsAction01",1],["GIb9Yt3s4aeTqp4K",0],["EEmAyNxjNLkLCRhI",20]]){
  assert.equal(j.activityEnergyProfile(actor,act(cost===1?"Cursed Spirit Absorption":"Trial",id)).cost,cost);
 }
});
