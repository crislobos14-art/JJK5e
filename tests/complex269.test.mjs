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
  assert.equal(j.combatInteractionActivity(actor,a).allowed,false,"sin constructo");
  actor.effects.set("light",{name:"Light Construct"});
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

test("Manifestación parcial · límite, cobro único y reinicio",async()=>{
 const {actor,act,j,game}=await setup("Partial Manifestation");
 const a=act("Partial Manifestation","Mxbd9ukf5kpkbMqD");
 for(const [level,count] of [[5,1],[6,2],[10,2],[11,3]]){
  actor.system.details.level=level;
  assert.equal(j.clawLimit237(actor),count);
  assert.equal(j.activityCost(a,actor),1);
  await actor.setFlag("jjk5e","partialClaws237",{key:j.reactionTurnKey(),count});
  assert.equal(j.activityCost(a,actor),0);
  assert.equal(j.actionGate(actor,a),false);
  game.combat.round++;
 }
});
test("Deadly Sentencing · la expansión gratuita no se aplica a la segunda apertura",async()=>{
 const name="Domain Expansion: Deadly Sentencing";
 const {actor,act,j}=await setup(name);
 const a=act(name,"MGIi4U05pEvEsoP9");
 a.item.system.uses={max:1,spent:0};
 assert.equal(j.activityEnergyProfile(actor,a).cost,0);
 a.item.system.uses.spent=1;
 assert.equal(j.activityEnergyProfile(actor,a).cost,20);
});
test("Idle Death Gamble · control del GM y apuesta única",async()=>{
 const name="Domain Expansion: Idle Death Gamble";
 const {actor,j,act,game}=await setup(name);
 game.user.isGM=false;
 const bet=act(name,"XqirC5HlyduiZnUJ");
 assert.equal(j.pachinkoAllowed(actor,bet),true);
 await actor.setFlag("jjk5e","pachinkoEvent",{die:8});
 assert.equal(j.pachinkoAllowed(actor,bet),false);
 const jackpot=act(name,"d995EM1EwEGI1PlX");
 assert.equal(j.pachinkoAllowed(actor,jackpot),false);
 game.user.isGM=true;assert.equal(j.pachinkoAllowed(actor,jackpot),true);
});
test("Projection · progreso sin duplicar cambios de velocidad",async()=>{
 const {actor,j}=await setup("Projection");
 actor.items.set("acc",{name:"Acceleration",flags:{jjk5e:{technique:"Projection Sorcery"}}});
 const effect={flags:{jjk5e:{}},changes:[{key:"system.attributes.movement.walk",value:"+0",mode:2}],
 async update(d){this.changes=d.changes??d["system.changes"];this.flags.jjk5e.accelTurns=d["flags.jjk5e.accelTurns"];}};
 await j.projectionAccelerate(actor,effect);
 const start=Number(effect.changes[0].value);
 await j.projectionAccelerate(actor,effect);
 assert.equal(effect.changes.length,1);
 assert.equal(Number(effect.changes[0].value)-start,10);
});
test("Limitless · Lapse Blue respeta el máximo por modificador",async()=>{
 const {actor,j,act}=await setup("Lapse Blue");
 const a=act("Lapse Blue","0XCLedJf9yzGwtvr");
 const max=j.ceMod(actor);
 assert.ok(max>0);
 assert.equal(j.activityEnergyProfile(actor,a,{scaling:max-1}).blocked,null);
 assert.equal(j.activityEnergyProfile(actor,a,{scaling:max}).blocked,"invalid");
});

test("Idle Transfiguration · nunca consume una selección parcial o repetida",async()=>{
 const {actor,j,act,addActor}=await setup("Soul Multiplicity");
 actor.system.details.level=11;
 const a=act("Soul Multiplicity","Qa1Z5K8PGagni1yp");
 assert.equal(j.combatInteractionActivity(actor,a).allowed,false);
 const ids=["A","B"].map(name=>addActor({name,flags:{jjk5e:{transfigured:{caster:actor.uuid}}}}).id);
 const plan={activityId:a.id,n:2,ids,at:Date.now()};
 assert.equal(j.validFusionSelection269(plan,a,new Set(ids)),true);
 assert.equal(j.validFusionSelection269({...plan,at:Date.now()-61000},a,new Set(ids)),false);
 assert.equal(j.validFusionSelection269({...plan,ids:[ids[0],ids[0]]},a,new Set(ids)),false);
 await actor.setFlag("jjk5e","soulFusion",{...plan,n:3,ids:[...ids,"lost"]});
 assert.equal(await j.spendSoulFusion(actor,a),0);
 assert.equal(j.transfigReserveOf(actor).length,2);
});
