import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { creativityState, CREATIVITY_OPTIONS } from "../scripts/jjk5e-creativity.mjs";
import { techniqueShortcuts } from "../scripts/jjk-spellbook.mjs";
import { useCombatActivity } from "../scripts/sealed-ink-combat.mjs";

const docs = pack => JSON.parse(readFileSync(new URL("../data/jjk5e-" + pack + ".json",import.meta.url))).documents;
const spells = docs("techniques").filter(d=>d.type==="spell");
const feature = docs("class-features").find(d=>d.name==="Technique Creativity");
const pool = { type:"feat", name:"Cursed Energy", flags:{jjk5e:{cePool:true}}, system:{uses:{max:"30",spent:0}} };
const strat = { name:"Strategist", type:"class", system:{identifier:"strategist",levels:2} };
const usage = key => ({jjk5eModification:key});

async function setup({name="Transfiguration",settings={},known=["subtle","distant"],spent=0}={}) {
  const env = createEnv({settings});
  await env.boot();
  const data = structuredClone(spells.find(s => s.name === name));
  const energy = structuredClone(pool);
  energy.system.uses.spent = spent;
  const actor = env.addActor({ type:"character", items:[structuredClone(strat),structuredClone(feature),data,energy],
    flags:{jjk5e:{creativity:known}},system:{details:{level:11},abilities:{wis:{value:16}}} });
  const api = env.game.modules.get("jjk5e").api;
  const item = actor.items.get(data._id);
  const id = Object.keys(item.system.activities)[0];
  const bind = (a, it) => Object.assign(a,{id:a._id,item:it,actor,use(){}});
  const native = bind(item.system.activities[id],item);
  // Like dnd5e.use, run hooks on an independent item, including source changes used after scaling.
  function temporary() {
    const temp = structuredClone(spells.find(s=>s.name===name));
    temp.id = item.id;
    temp.uuid = item.uuid;
    temp.actor = actor;
    const act = bind(temp.system.activities[id],temp);
    for (const doc of [temp,act]) doc.updateSource = changes => {
      for (const [k,v] of Object.entries(changes)) env.context.foundry.utils.setProperty(doc,k,v);
    };
    return act;
  }
  const value = () => env.jjk.poolValue(env.jjk.findPool(actor));
  return {env,actor,api,native,temporary,value,J:env.jjk};
}

test("V.6 counts only Strategist levels, handles a translated trait, extra choices and level loss",async()=>{
  const {actor,env,J} = await setup();
  const cls = actor.items.find(i=>i.type==="class");
  const trait = actor.items.get(feature._id);
  trait.flags.jjk5e.originalName = trait.name;
  trait.name = "Creatividad técnica";
  for (const [level,n] of [[1,0],[2,2],[9,2],[10,3],[16,3],[17,4]]) {
    cls.system.levels=level;
    assert.equal(creativityState(actor)?.limit??0,n);
  }
  await actor.createEmbeddedDocuments("Item",[{type:"feat",name:"Enhanced Creativity"}]);
  assert.equal(creativityState(actor).limit,6);
  assert.equal(CREATIVITY_OPTIONS.length,10);
  env.prompts.push(["subtle","distant","careful","quickened","extended"],null,["invalid"],["subtle","subtle"]);
  assert.equal(await J.configureCreativity(actor),true);
  cls.system.levels=2;
  for(let i=0;i<3;i++) assert.equal(await J.configureCreativity(actor),false);
  assert.equal(creativityState(actor).known.length,5);
  assert.deepEqual(creativityState(actor).active,[]);
  cls.system.identifier="warrior";
  assert.equal(creativityState(actor),null);
});

test("Subtle changes only V/S in the temporary spell and leaves personal materials and concentration intact",async()=>{
  const {env,actor,native,temporary,J,value} = await setup({name:"Divine Flame Open"});
  const act = temporary();
  act.item.system.properties = new Set(["vocal","somatic","concentration","material"]);
  act.item.system.materials.value="Focus";
  const config = usage("subtle"), message = {};
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},message),true);
  assert.deepEqual([...act.item.system.properties],["concentration","material"]);
  assert.equal(act.item.system.materials.value,"Focus");
  assert.deepEqual([...native.item.system.properties],["vocal"]);
  assert.equal(message.data.flags.jjk5e.creativeCast.key,"subtle");
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,J.activityEnergyProfile(actor,native,{}).cost+1);
  assert.equal(value(),30,"a cancelled dialog costs nothing");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",native,config),false);
});

test("Subtle respects activity-only V/S and cannot alter the maintenance action",async()=>{
  const {env,actor,temporary,native,J} = await setup({name:"Forbidden Zone"});
  const act = temporary();
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,usage("subtle"),{},{}),true);
  assert.deepEqual([...act.item.flags.jjk5e.activityComponents[act.id].properties],[]);
  assert.equal(native.item.flags.jjk5e.activityComponents[act.id].properties.length,2);
  assert.equal(J.activityEnergyProfile(actor,{...native,id:"C6UZzqpHi2SgpM44"},usage("subtle")).blocked,"invalid");
});

test("Idle Transfiguration uses 30 feet for touch, with one combined debit even on repeated post hooks",async()=>{
  const {env,actor,temporary,native,value,J} = await setup();
  const act = temporary(), config=usage("distant");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.equal(act.range.value,"30");
  assert.equal(native.range.value,"5");
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,2);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",act,config,{}),true);
  const results={};
  await env.Hooks.run("dnd5e.postUseActivity",act,config,results);
  await env.Hooks.run("dnd5e.postUseActivity",act,config,results);
  assert.equal(value(),28);
  assert.equal(J.activityEnergyProfile(actor,native).cost,1);
  assert.deepEqual(env.errors,[]);
});

test("Distant doubles only the cast range, preserves area and scaling, and never stacks with Subtle",async()=>{
  const {env,actor,temporary,native,J} = await setup({name:"Divine Flame Open"});
  const act = temporary(), config = {...usage("distant"),scaling:1};
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.equal(Number(act.range.value),Number(native.range.value)*2);
  assert.deepEqual(act.target.template,native.target.template);
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,J.activityEnergyProfile(actor,native,{scaling:1}).cost+1);
  for (const key of ["quickened","unknown",["distant","subtle"]]) {
    assert.equal(J.activityEnergyProfile(actor,native,usage(key)).blocked,"invalid");
  }
  const self = await setup({name:"Alteration"});
  assert.equal(self.J.activityEnergyProfile(self.actor,self.native,usage("distant")).blocked,"invalid");
});

test("The sheet sends a single native cast and rechecks learned options and remaining CE",async()=>{
  const {env,actor,api,native,temporary,value} = await setup({spent:29});
  const row=techniqueShortcuts(actor,api)[0];
  assert.equal(row.creative.length,1);
  assert.equal(row.creative[0].value,30);
  assert.equal(row.allowed,true);
  assert.equal(row.creative[0].total,2);
  assert.equal(row.creative[0].affordable,false);
  let calls=0;
  native.use = async (config,dialog) => {
    calls++;
    assert.equal(config.jjk5eModification,"distant");
    assert.equal(dialog.configure,true);
    return env.Hooks.call("dnd5e.preUseActivity",temporary(),config,dialog,{});
  };
  assert.equal(await useCombatActivity(actor,api,row,{modification:"distant"}),false);
  assert.equal(value(),1);
  await actor.setFlag("jjk5e","creativity",["subtle"]);
  assert.equal(await useCombatActivity(actor,api,row,{modification:"distant"}),false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",temporary(),usage("distant"),{}),false);
  assert.equal(calls,0,"insufficient CE and stale choices are rejected before opening a native dialog");
});

test("The GM reservation recomputes the modification and the committed receipt debits once",async()=>{
  const {env,actor,temporary,J,value} = await setup({settings:{transactionalCE:true}});
  const act=temporary(), config=usage("distant");
  J.CE_ADAPTER_TARGETS.add("CONFIG.DND5E.activityTypes."+act.type+".documentClass.prototype.consume");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.ok(await J.consumeWithCE(async()=>({item:[]}),act,config,{}));
  const receipt = J.ceLedger(J.findPool(actor)).at(-1);
  assert.equal(receipt.modification,"distant");
  assert.equal(receipt.cost,2);
  assert.equal(receipt.state,"committed");
  await env.Hooks.run("dnd5e.postUseActivity",act,config,{});
  assert.equal(value(),28);
  assert.deepEqual(env.errors,[]);
});

test("Distant summons retain the native profile and the original number of creatures",async()=>{
  const {env,actor,native,temporary,J} = await setup({name:"Divine Dogs"});
  const act=temporary();
  const config={...usage("distant"),summons:{profile:act.profiles[0]._id}};
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.equal(act.range.value,"20");
  assert.equal(native.range.value,"10");
  assert.deepEqual(act.profiles,native.profiles);
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,2);
});

test("Six Eyes discounts the combined cost once and manual spending never debits automatically",async()=>{
  const {env,actor,native,temporary,api,J,value} = await setup({settings:{autoSpendCE:false}});
  await actor.setFlag("jjk5e","sixEyesNext",true);
  const act = temporary(), config=usage("distant");
  assert.equal(techniqueShortcuts(actor,api)[0].creative[0].total,0.2);
  assert.equal(J.activityEnergyProfile(actor,native,config).cost,0.2);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  await env.Hooks.run("dnd5e.postUseActivity",act,config,{});
  assert.equal(value(),30);
  assert.deepEqual(env.errors,[]);
});

test("The active GM refuses an unlearned option without opening a reservation",async()=>{
  const {env,actor,native,J,value} = await setup({settings:{transactionalCE:true},known:["subtle"]});
  const payload = { actorUuid:actor.uuid, itemId:native.item.id, activityId:native.id,
    id:"notLearned", scaling:0, modification:"distant" };
  assert.equal(await J.handleCEAuthority({operation:"reserve",payload},{user:env.game.user}),false);
  assert.equal(value(),30);
  assert.equal(J.ceLedger(J.findPool(actor)).length,0);
});

test("Quickened uses a bonus action after the action is spent and charges two extra CE once", async()=>{
  const {env,actor,J,api,temporary,native,value}=await setup({known:["quickened"]});
  env.game.modules.get("midi-qol").active=false;
  env.game.combat={id:"round",started:true,round:1,turn:0,combatant:{id:"caster",actor,actorId:actor.id}};
  const turn=J.actionTurn(actor);
  turn.action=true;
  const row=techniqueShortcuts(actor,api).find(r=>r.id===native.id);
  assert.equal(row.allowed,false);
  assert.equal(row.creative[0].allowed,true);
  assert.equal(row.creative[0].total,3);
  const act=temporary(), config=usage("quickened");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.equal(act.activation.type,"bonus");
  assert.equal(native.activation.type,"action");
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",act,config,{}),true);
  await env.Hooks.run("dnd5e.postUseActivity",act,config,{});
  assert.equal(value(),27);
  assert.equal(turn.bonus,true);
  assert.equal(api.combatInteractionActivity(actor,native,"quickened").allowed,false);
  assert.deepEqual(env.errors,[]);
});

test("Extended doubles only linked, matching durations, preserving concentration and the original source",async()=>{
  const {env,actor,J,temporary,native}=await setup({name:"Bless",known:["extended"]});
  const act=temporary();
  const linked=act.item.effects[0];
  linked.updateSource = patch => { linked.duration.rounds = patch["duration.rounds"]; };
  const config=usage("extended");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.equal(act.duration.value,"2");
  assert.equal(act.duration.concentration,true);
  assert.equal(linked.duration.rounds,20);
  assert.equal(Array.from(native.item.effects)[0].duration.rounds,10);
  assert.equal(native.duration.value,"1");
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,4);
  native.duration={value:"16",units:"hour",override:true};
  assert.equal(J.creativityPlanFor(actor,native,"extended").value,24);
  native.duration.value="24";
  assert.equal(J.creativityPlanFor(actor,native,"extended"),null);
  native.duration={units:"inst",override:true};
  assert.equal(J.creativityPlanFor(actor,native,"extended"),null);
});
