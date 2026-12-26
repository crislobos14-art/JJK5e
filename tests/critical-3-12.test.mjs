import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv, expectErrors } from "./harness/foundry-mock.mjs";
// Failures that this file makes on purpose.
expectErrors(/simulated write failure/);
import { explain, automationDetail } from "../scripts/jjk-technique-guide.mjs";

const docs=pack=>JSON.parse(readFileSync(new URL("../data/jjk5e-"+pack+".json",import.meta.url),"utf8")).documents;
const techniques=docs("techniques"), classes=docs("class-features");
const feature=name=>structuredClone(classes.find(d=>d.name===name));
const tech=name=>structuredClone(techniques.find(d=>d.name===name));
const feat=name=>({type:"feat",name,flags:{jjk5e:{}}});
async function setup(items=[],level=10) {
  const env=createEnv({settings:{autoSpendCE:true,selfHealAuto:true,ceChat:false}});
  await env.boot();
  const pool=feature("Reverse Cursed Technique (Healing Pool)");
  pool.system.uses.max=400;
  const actor=env.addActor({type:"character",system:{details:{level},abilities:{cha:{value:20}},
    attributes:{hp:{value:5,max:100}}},items:[
      {type:"class",name:"Support Specialist",system:{identifier:"support-specialist",levels:level}},
      {...feat("Cursed Energy"),flags:{jjk5e:{cePool:true}},system:{uses:{max:"30",spent:0}}},
      feature("Reverse Cursed Technique"),pool,
      ...(level>=10?[feature("Reverse Technique Understanding")]:[]),
      ...(level>=17?[feature("Mastered Reverse Technique")]:[]),...items]});
  const act=(name,id)=>{
    const item=actor.items.find(i=>i.name===name);
    return {...item.system.activities[id],actor,item,id};
  };
  return {env,actor,j:env.jjk,act,pool:env.jjk.rctPoolOf(actor),ce:env.jjk.findPool(actor)};
}

test("3.9 · A change during targeting blocks consumption without spending CE",async()=>{
  const {actor,act,j,ce}=await setup([tech("Light Techniques")]);
  const a=act("Light Techniques","DoKKYxnV31QiXUSk");
  assert.equal(j.combatInteractionActivity(actor,a).allowed,true);
  for(const [kind,reason] of [["burnout","burnout"],["domainAmplification","amplification"]]) {
    const [fx]=await actor.createEmbeddedDocuments("ActiveEffect",[{flags:{jjk5e:{kind}}}]);
    assert.equal(j.combatInteractionActivity(actor,a).reason,reason);
    assert.equal(j.jjkConsumptionGate(a,{}),false);
    fx.disabled=true;
  }
  assert.equal(ce.system.uses.spent,0);
});

test("3.9 · target range hints do not override native resolution",async()=>{
  const {actor,act,j,env}=await setup([tech("Hyperspeed")]);
  const a=act("Hyperspeed","IF6ShpMab1LGYOdF");
  const parent={id:"S",grid:{units:"ft"}};
  actor.getActiveTokens=()=>[{parent}];
  env.game.user.targets.add({parent});
  env.context.MidiQOL={computeDistance:()=>61};
  assert.ok(j.targetAdvice(actor,a,60));
  env.context.MidiQOL.computeDistance=()=>60;
  assert.equal(j.targetAdvice(actor,a,60),"");
});

test("3.10 · each technique has a root, a usable classification and coherent activity costs",()=>{
  globalThis.game={i18n:{lang:"en"}};
  const roots=techniques.filter(d=>d.flags.jjk5e.techniqueRoot).map(d=>d.flags.jjk5e.techniqueRoot);
  assert.equal(new Set(roots).size,81);
  const covered=new Set();
  for(const d of techniques){
    const f=d.flags.jjk5e;
    if(f.techniqueRoot)continue;
    assert.ok(roots.includes(f.technique),d.name);
    covered.add(f.technique);
    assert.ok(automationDetail(f).length,d.name);
    for(const a of Object.values(d.system.activities??{})){
      if(f.ceSteps?.[a._id]){
        assert.notEqual(a.consumption?.scaling?.allowed,false,d.name);
        assert.ok(Number.isFinite(f.ceCosts?.[a._id]),d.name);
      }
      const label=a.name?.match(/\((\d+) CE\)/);
      if(label)assert.equal(f.ceCosts?.[a._id],Number(label[1]),a.name);
    }
  }
  assert.deepEqual(covered,new Set(roots));
  assert.match(explain({allowed:false,reason:"amplification"}),/Amplification/);
  assert.match(automationDetail({automation:"partial",automationNotes:"Requires GM"}),/Partial.*Requires GM/);
});

test("3.10 · Light Beam and strikes need a live construct, forming the bar never does",async()=>{
  const {actor,act,j}=await setup([tech("Hyperspeed"),tech("Light Constructs")]);
  const attacks=[act("Hyperspeed","IF6ShpMab1LGYOdF"),act("Light Constructs","LightBeamAct0001"),act("Light Constructs","LWbfaI1BvAmLEHo5")];
  assert.equal(j.effectGateRefusal(act("Light Constructs","S6EdYAtrPkgs1rHd")),null);
  for (const a of attacks) assert.ok(j.effectGateRefusal(a));
  const [fx]=await actor.createEmbeddedDocuments("ActiveEffect",[{name:"Light Construct"}]);
  for (const a of attacks) assert.equal(j.effectGateRefusal(a),null);
  fx.duration.remaining=0;
  assert.ok(j.effectGateRefusal(attacks[0]));
});

test("3.10 · Quick Convergence allows 1/2/3 additional CE and excludes charged uses",async()=>{
  for(const [level,expected] of [[6,1],[11,2],[18,3]]){
    const {actor,act,j}=await setup([tech("Blood Techniques"),tech("Convergence")],level);
    const a=act("Blood Techniques","LQwCsS5mLRIqnXs9");
    assert.equal(j.v6Scaling(actor,a),expected);
    assert.equal(j.validReducedOutput(actor,a,{scaling:expected+1},true),false);
    await actor.setFlag("jjk5e","convergence",{n:1});
    assert.equal(j.v6Scaling(actor,a),0);
  }
});

test("3.11 · RCT preview accounts for the pact, overheal, CE availability and pool",async()=>{
  const {actor,j,ce,pool}=await setup([feat("Heavenly Pact: Reverse Cursed Energy Generation")]);
  ce.system.uses.spent=29;
  actor.system.attributes.hp.value=54;
  const rows=j.rctHealOptions(actor);
  assert.equal(rows.length,2);
  assert.equal(rows[1].cost,1);
  assert.equal(rows[1].restored,46);
  assert.equal(rows[1].remaining,340);
  assert.equal(pool.system.uses.spent,0);
  assert.equal(ce.system.uses.spent,29);
  assert.equal(await j.commitBodyTreatment(actor,"hp",2),46);
  assert.equal(pool.system.uses.spent,60);
  assert.equal(ce.system.uses.spent,30);
});

test("3.11 · a limb costs 20 HP even if the healer restores 35 per CE",async()=>{
  const {actor,j,pool,ce}=await setup([],17);
  await actor.setFlag("jjk5e","limbs",{rarm:"lost"});
  pool.system.uses.spent=381;
  assert.equal(await j.commitBodyTreatment(actor,"rarm",1),false);
  assert.equal(ce.system.uses.spent,0);
  pool.system.uses.spent=380;
  assert.equal(await j.commitBodyTreatment(actor,"rarm",1),20);
  assert.equal(pool.system.uses.spent,400);
  assert.equal(actor.getFlag("jjk5e","limbs").rarm,"ok");
});

test("3.11 · touch heals recheck recipient, healing ban and distance at payment",async()=>{
  const {env,actor,j,pool}=await setup();
  const parent={id:"s",grid:{units:"ft"}};
  actor.getActiveTokens=()=>[{parent}];
  const target={uuid:"Token.A",actor:env.addActor({}),parent};
  env.game.user.targets.add(target);
  const a={actor,id:"BGwzqb2aPck3yZ7U",type:"heal",item:{id:pool.id,name:pool.name},updateSource(){}};
  j.prepareRCTUse(actor,a);
  env.context.MidiQOL={computeDistance:()=>5};
  assert.equal(j.rctRecipientAllowed(actor,a),false,"full health");
  target.actor.system.attributes.hp.value=5;
  assert.equal(j.rctRecipientAllowed(actor,a),true);
  env.context.MidiQOL.computeDistance=()=>10;
  assert.equal(j.rctRecipientAllowed(actor,a),false);
  env.context.MidiQOL.computeDistance=()=>5;
  await target.actor.createEmbeddedDocuments("ActiveEffect",[{flags:{jjk5e:{noHealing:true}}}]);
  assert.equal(j.rctRecipientAllowed(actor,a),false);
  env.game.user.targets.clear();
  env.game.user.targets.add({...target,uuid:"Token.B",actor:env.addActor({})});
  assert.equal(j.rctRecipientAllowed(actor,a),false);
});

async function wardFixture(){
  const {actor,env,j}=await setup();
  const scene={id:"S",grid:{size:100,distance:5,units:"ft"},tokens:new env.game.actors.constructor()};
  env.game.scenes.set(scene.id,scene);
  const token=(id,owner,x)=>{
    const t={id,uuid:"Scene.S.Token."+id,parent:scene,x,y:0,actor:owner};
    scene.tokens.set(id,t);return t;
  };
  const caster=token("A",actor,0),ally=token("B",env.addActor({}),100);
  const [effect]=await actor.createEmbeddedDocuments("ActiveEffect",[{flags:{jjk5e:{kind:"simpleDomainBarrier",originTokenUuid:caster.uuid,hp:10,x:50,y:50,radius:10}}}]);
  const a={type:"attack",item:{type:"weapon"}};
  const message={id:"card",author:env.game.user,getAssociatedActivity:()=>a,rolls:[{total:14}]};
  env.game.messages=new Map([[message.id,message]]);
  const hit=t=>j.handleSimpleQuery({effectUuid:effect.uuid,messageId:message.id,targetUuid:t.uuid,amount:14},{user:env.game.user});
  return {env,j,actor,caster,ally,effect,a,hit};
}

test("3.12 · a weapon attack hits only the caster's barrier and carries over excess once",async()=>{
  const {caster,ally,effect,hit}=await wardFixture();
  assert.equal(await hit(ally),null);
  const [one,two]=await Promise.all([hit(caster),hit(caster)]);
  assert.equal(one.overflow,4);
  assert.equal(two.overflow,4);
  assert.equal(effect.flags.jjk5e.hp,0);
  assert.equal(effect.flags.jjk5e.events.length,1);
  assert.equal(await hit(ally),null);
});
test("3.12 · an area still hits the circle, movement and token deletion end protection",async()=>{
  const {env,actor,j,caster,ally,a,effect}=await wardFixture();
  a.target={template:{type:"cone"}};
  assert.equal(j.simpleDomainAt(ally),effect);
  caster.x=100;
  assert.equal(j.simpleDomainAt(ally),null);
  await env.Hooks.run("deleteToken",caster);
  assert.equal(actor.effects.get(effect.id),undefined);
});

test("3.12 · unresolved clashes and open counter windows suspend guaranteed effects",async()=>{
  const {actor,j}=await setup();
  const state={open:true,openingId:"current",clash:{resolved:false}};
  await actor.setFlag("jjk5e","domainState",state);
  assert.equal(j.sureHitBlocked(actor),true);
  await actor.setFlag("jjk5e","domainState",{...state,clash:{resolved:true}});
  await actor.setFlag("jjk5e","domainReactionWindow",{status:"open",openingId:"current"});
  assert.equal(j.sureHitBlocked(actor),true);
  await actor.setFlag("jjk5e","domainReactionWindow",{status:"open",openingId:"old"});
  assert.equal(j.sureHitBlocked(actor),false);
});

test("3.10 · Electric Energy is available once per turn, including a different combatant's turn",async()=>{
  const {actor,j,env,act,ce}=await setup([tech("Electric Energy")]);
  const a=act("Electric Energy","RTkzKBIlRPkP4yDy");
  env.game.combat={started:true,id:"c",round:1,turn:0,combatant:{actor,id:"A"}};
  assert.equal(j.amberUseAllowed(actor,a),true);
  await env.Hooks.run("dnd5e.postUseActivity",a,{}, {message:{uuid:"ChatMessage.electric"}});
  await env.settle();
  assert.equal(ce.system.uses.spent,1);
  assert.equal(j.combatInteractionActivity(actor,a).reason,"turnLimit");
  assert.equal(j.jjkConsumptionGate(a,{}),false);
  env.game.combat.turn++;
  assert.equal(j.amberUseAllowed(actor,a),true);
});

test("3.11 · simultaneous radiant uses cannot overdraw the last 10 HP",async()=>{
  const {actor,j,pool}=await setup();
  pool.system.uses.spent=390;
  const uses=await Promise.all([j.debitRCTOutput(actor,{}),j.debitRCTOutput(actor,{})]);
  assert.deepEqual(uses,[true,false]);
  assert.equal(pool.system.uses.spent,400);
});

test("3.11 · failed radiant pool write refunds CE only once",async()=>{
  const {actor,act,pool,env,ce}=await setup();
  const item=actor.items.find(i=>i.name==="Reverse Technique Understanding");
  const a=act(item.name,item.flags.jjk5e.rctOutput);
  pool.update=async()=>{throw Error("simulated write failure");};
  const message={uuid:"ChatMessage.failedOutput"};
  for(let i=0;i<2;i++){
    await env.Hooks.run("dnd5e.postUseActivity",a,{}, {message});
    await env.settle();
  }
  assert.equal(ce.system.uses.spent,0);
});

test("3.12 · Fire of the Heart respects selected Hollow Wicker Basket tokens and clashes",async()=>{
  const {actor,caster,ally,j}=await wardFixture();
  const [domain]=await actor.createEmbeddedDocuments("Item",[tech("Domain Expansion: Fire of the Heart")]);
  await actor.createEmbeddedDocuments("ActiveEffect",[{flags:{jjk5e:{kind:"domain"}}},
    {flags:{jjk5e:{kind:"hollowWickerProtection",originTokenUuid:caster.uuid,chosenTokens:[ally.uuid],radius:15}}}]);
  const state={open:true,domainItemUuid:domain.uuid,sceneId:"S",tokenUuid:caster.uuid,x:50,y:50,radius:175};
  await actor.setFlag("jjk5e","domainState",state);
  const item={type:"weapon",system:{equipped:true}};
  const workflow={actor,item,activity:{type:"attack",actionType:"mwak",item},targets:new Set([ally]),hitTargets:new Set([ally])};
  assert.equal(j.excludeDomainWardedTargets(workflow).length,1);
  assert.equal(workflow.hitTargets.size,0);
  workflow.targets.add(ally);
  await actor.setFlag("jjk5e","domainState",{...state,clash:{resolved:false}});
  assert.equal(j.excludeDomainWardedTargets(workflow).length,0);
  assert.equal(workflow.targets.size,1);
});

test("RCT · a prepared self heal cannot silently switch to an ally",async()=>{
  const {env,actor,j,pool}=await setup();
  const a={actor,id:"BGwzqb2aPck3yZ7U",type:"heal",item:{id:pool.id,name:pool.name},updateSource(){}};
  j.prepareRCTUse(actor,a);
  assert.equal(j.rctRecipientAllowed(actor,a),true);
  env.game.user.targets.add({actor:env.addActor({system:{attributes:{hp:{value:10,max:50}}}})});
  assert.equal(j.rctRecipientAllowed(actor,a),false);
  assert.equal(pool.system.uses.spent,0);
});

test("RCT · GM confirms physical injuries, only one per ten actual HP",async()=>{
  const {env,actor,j,pool}=await setup();
  const [one,two,locked]=await actor.createEmbeddedDocuments("ActiveEffect",[
    {name:"Concussion"},{name:"Conmoción cerebral"},{name:"Concussion",flags:{jjk5e:{kind:"limb:rarm"}}}]);
  env.prompts.push([one.id,two.id]);
  await j.offerRCTConditions(actor,9);
  assert.equal(env.prompts.length,1);
  await j.offerRCTConditions(actor,19);
  assert.ok(actor.effects.has(one.id)&&actor.effects.has(two.id));
  env.prompts.push([one.id,two.id]);
  await actor.update({"system.attributes.hp.value":25},{jjk5eHealingItemUuid:pool.uuid});
  await env.settle();
  assert.ok(!actor.effects.has(one.id)&&!actor.effects.has(two.id));
  assert.ok(actor.effects.has(locked.id));
});

test("Mimicry · base only, active copies from another family and stale uses",async()=>{
  const items=[tech("Light Techniques"),tech("Blood Techniques")];
  for(const d of items)d.flags.jjk5e.copied={uses:1,max:3};
  const {j,actor,act}=await setup(items);
  const a=act("Light Techniques","DoKKYxnV31QiXUSk");
  const b=actor.items.find(i=>i.name==="Blood Techniques");
  assert.equal(j.combatInteractionActivity(actor,a).variable,false);
  assert.equal(j.combatInteractionActivity(actor,a,null,undefined,1).allowed,false);
  assert.equal(j.mimicryBaseUseAllowed(a,{}),true);
  const [fx]=await actor.createEmbeddedDocuments("ActiveEffect",[{origin:b.uuid+".Activity.abc",name:"Other copy"}]);
  assert.equal(j.mimicryBaseUseAllowed(a,{}),false);
  fx.disabled=true;
  assert.equal(j.mimicryBaseUseAllowed(a,{}),true);
  a.item.flags.jjk5e.copied.uses=0;
  assert.equal(j.mimicryBaseUseAllowed(a,{}),false);
});

test("Simple Domain · sequential area damage uses original occupants even after breaking",async()=>{
  const {caster,ally,effect,a,hit,env,j}=await wardFixture();
  a.target={template:{type:"cone"}};
  const outside={...ally,uuid:"Scene.S.Token.C",id:"C",x:500};
  caster.parent.tokens.set("C",outside);
  assert.equal((await hit(caster)).overflow,4);
  assert.equal(effect.disabled,true);
  const message=env.game.messages.get("card");
  const src=j.simpleOrigin({originatingMessage:message});
  assert.equal(j.priorAreaBarrier(ally,src).uuid,effect.uuid);
  assert.equal((await hit(ally)).overflow,4);
  outside.x=20;
  assert.equal(await hit(outside),null);
  assert.equal(j.priorAreaBarrier(ally,{...src,origin:{id:"new"}}),null);
  assert.equal(effect.flags.jjk5e.events.length,1);
});

test("Projection · automatic upkeep cannot be paid again from the sheet",async()=>{
  const {actor,j,env,ce,act}=await setup([tech("Projection")]);
  const a=act("Projection","I3xaPqqLKDp84C76");
  assert.ok(j.upkeepRefusal(actor,a));
  await actor.createEmbeddedDocuments("ActiveEffect",[{name:"Projection",flags:{jjk5e:{projection:true,upkeep:1}}}]);
  env.game.combat={started:true,id:"c",turn:0,round:1,combatant:{id:"A",actor}};
  await j.chargeUpkeep(actor,"c:1:0:A");
  assert.equal(j.combatInteractionActivity(actor,a).allowed,false);
  assert.equal(j.jjkConsumptionGate(a,{}),false);
  assert.equal(ce.system.uses.spent,1);
  env.game.combat.round++;
  assert.equal(j.upkeepRefusal(actor,a),"");
});

test("Light Beam · losing a required feature in the native dialog cancels before payment",async()=>{
  const {actor,j,act,ce}=await setup([tech("Light Constructs"),tech("Hyperspeed")]);
  await actor.createEmbeddedDocuments("ActiveEffect",[{name:"Light Construct"}]);
  const a=act("Light Constructs","LightBeamAct0001");
  assert.equal(j.combatInteractionActivity(actor,a).allowed,true);
  actor.items.delete(actor.items.find(i=>i.name==="Hyperspeed").id);
  assert.equal(j.jjkConsumptionGate(a,{}),false);
  assert.equal(ce.system.uses.spent,0);
});
