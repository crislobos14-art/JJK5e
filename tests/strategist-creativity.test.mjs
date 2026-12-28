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
  // The world has the creatures that its GM imported.
  for (const { uuid, name } of act.profiles) if (!env.game.actors.get(uuid.split(".").at(-1))) env.addActor({ _id: uuid.split(".").at(-1), name, type: "npc" });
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

test("Extended supports v14 typed effects without extending unrelated riders or charging cancelled uses",async()=>{
  const {env,temporary,value}=await setup({name:"Bless",known:["extended"]});
  const act=temporary();
  const linked=act.item.effects[0];
  const changed=[];
  linked.duration={value:60,units:"seconds"};
  linked.updateSource=patch=>changed.push(patch["duration.value"]);
  act.item.effects.push({_id:"other",duration:{value:60,units:"seconds"},updateSource:()=>assert.fail("unlinked")});
  act.effects.push({_id:"rider"});
  act.item.effects.push({_id:"rider",duration:{value:1,units:"rounds"},updateSource:()=>assert.fail("short rider")});
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,usage("extended"),{},{}),true);
  assert.deepEqual(changed,[120]);
  assert.equal(value(),30);
});

test("Transmuted changes just the elemental part of Meteor, preserves dice and leaves a cancelled cast free",async()=>{
  const {env,actor,native,temporary,J,value} = await setup({name:"Maximum: Meteor",known:["transmuted"]});
  const act = temporary(), config = usage("transmuted:fire:cold"), card = {};
  const before = structuredClone(native.damage.parts);
  const part = act.damage.parts[1];
  part.types = new Set(["fire"]);
  part.toObject = () => before[1];
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},card),true);
  assert.deepEqual(JSON.parse(JSON.stringify(act.damage.parts)),[before[0],{...before[1],types:["cold"]}]);
  assert.deepEqual(native.damage.parts,before);
  assert.match(card.data.flavor,/→/);
  assert.equal(J.activityEnergyProfile(actor,act,config).cost,J.activityEnergyProfile(actor,native).cost+1);
  assert.equal(value(),30);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",native,config),false);
  assert.deepEqual(env.errors,[]);
});

test("Transmuted chat damage is isolated by actor, item, activity and roll part",async()=>{
  const {env,native,temporary} = await setup({name:"Maximum: Meteor",known:["transmuted"]});
  const card={};
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",temporary(),usage("transmuted:fire:cold"),{},card),true);
  const cast=card.data.flags.jjk5e.creativeCast;
  const roll = (patch, types) => {
    const config={subject:native,rolls:["bludgeoning","fire","fire","healing"].map(type =>
      ({parts:["2d6"],data:{roll:{damage:{type}}},options:{type,types:type==="fire" ? types : [type]}}))};
    const origin={documentName:"ChatMessage", flags:{jjk5e:{creativeCast:{...cast,...patch}}}};
    env.game.messages=new Map([["card",origin]]);
    env.Hooks.call("dnd5e.preRollDamageV2",config,{},{data:{system:{origin:"ChatMessage.card"}}});
    for (const r of config.rolls) assert.equal(r.data.roll.damage.type,r.options.type);
    return config.rolls.map(r=>r.options);
  };
  for (const types of [["fire"],new Set(["fire"])]) {
    const result=roll({},types);
    assert.deepEqual(result.map(r=>r.type),["bludgeoning","cold","fire","healing"]);
    assert.deepEqual([...result[1].types],["cold"]);
    assert.equal(Array.isArray(result[1].types),Array.isArray(types));
    assert.deepEqual([...types],["fire"]);
  }
  for(const field of ["actorUuid","itemId","activityId","key","to"]) assert.equal(roll({[field]:"other"},["fire"])[1].type,"fire");
  assert.deepEqual(env.errors,[]);
});

test("Transmuted validates all six elements and rejects missing, stale or forged options",async()=>{
  const {env,api,actor,native,temporary,J} = await setup({name:"Divine Flame Open",known:["transmuted"]});
  const row=techniqueShortcuts(actor,api).find(r=>r.id===native.id);
  const plan=row.creative[0];
  assert.deepEqual(plan.choices.map(o=>o.to),["acid","cold","lightning","poison","thunder"]);
  assert.equal(plan.total,J.activityEnergyProfile(actor,native).cost+1);
  for (const key of ["transmuted","transmuted:fire:fire","transmuted:fire:force","transmuted:acid:cold",
    "transmuted:fire:cold:subtle",["transmuted:fire:cold"]]) {
    assert.equal(env.Hooks.call("dnd5e.preUseActivity",temporary(),usage(key),{},{}),false);
  }
  await actor.setFlag("jjk5e","creativity",[]);
  assert.equal(await useCombatActivity(actor,api,row,{modification:plan.choices[0].key}),false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",temporary(),usage(plan.choices[0].key),{}),false);
  const necrotic=await setup({known:["transmuted"]});
  assert.equal(necrotic.api.creativityPlanFor(necrotic.actor,necrotic.native,"transmuted:necrotic:cold"),null);
});

test("Transmuted pays its surcharge once through the GM even after the clone changes damage",async()=>{
  const {env,actor,native,temporary,J,value} = await setup({name:"Divine Flame Open",known:["transmuted"],settings:{transactionalCE:true}});
  const act=temporary(), config=usage("transmuted:fire:lightning");
  const expected=J.activityEnergyProfile(actor,native).cost+1;
  J.CE_ADAPTER_TARGETS.add("CONFIG.DND5E.activityTypes."+act.type+".documentClass.prototype.consume");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
  assert.ok(await J.consumeWithCE(async()=>({item:[]}),act,config,{}));
  const receipt=J.ceLedger(J.findPool(actor)).at(-1);
  assert.equal(receipt.modification,config.jjk5eModification);
  assert.equal(receipt.cost,expected);
  assert.equal(receipt.state,"committed");
  await env.Hooks.run("dnd5e.postUseActivity",act,config,{});
  assert.equal(value(),30-expected);
  assert.deepEqual(env.errors,[]);
});

test("Twinned needs distinct targets, doubles minimum CE and edits only the cast",async()=>{
  const {env,actor,J,temporary,native}=await setup({known:["twinned","careful"]});
  const first=env.addActor({type:"npc"}), second=env.addActor({type:"npc"});
  env.game.user.targets=new Set([{actor:first},{actor:first}]);
  const cast=act=>env.Hooks.call("dnd5e.preUseActivity",act,usage("twinned"),{},{});
  assert.equal(cast(temporary()),false);
  env.game.user.targets.add({actor:second});
  const act=temporary();
  assert.equal(cast(act),true);
  assert.equal(Number(act.target.affects.count),2);
  assert.notEqual(Number(native.target?.affects?.count),2);
  assert.equal(J.activityEnergyProfile(actor,act,usage("twinned")).cost,2);
});

test("Careful and Heightened use marked saves only and do not leak to the next roll",async()=>{
  const {env,J,temporary}=await setup({known:["careful","heightened"]});
  const actor=env.addActor({type:"npc"});
  env.game.user.targets=new Set([{actor}]);
  function cast(key) {
    const msg={};
    assert.equal(env.Hooks.call("dnd5e.preUseActivity",temporary(),usage(key),{},msg),true);
    return {id:key,flags:msg.data.flags};
  }
  const card=cast("heightened");
  env.game.messages=new Map([[card.id,card]]);
  const save=subject=>{
    const config={subject};
    env.Hooks.call("dnd5e.preRollSavingThrowV2",config,{},{data:{system:{origin:card.id}}});
    return config;
  };
  assert.ok(!save(env.addActor({type:"npc"})).disadvantage);
  const first=save(actor);
  assert.equal(first.disadvantage,true);
  await J.resolveCreativeRoll([{}],first);
  assert.ok(!save(actor).disadvantage);
  let passed=0;
  env.Hooks.call("midi-qol.preTargetSave",{actor},{itemCard:cast("careful")},{modifierTracker:{succeed(){passed++;}}});
  assert.equal(passed,1);
  const workflow={itemCard:cast("heightened")};
  for (const expected of [true, false]) {
    const details={};
    env.Hooks.call("midi-qol.preTargetSave",{actor},workflow,details);
    assert.equal(!!details.disadvantage,expected);
  }
});

test("Empowered and Seeking reroll only the selected dice and charge once on acceptance",async()=>{
  const {env,actor,J,value}=await setup({known:["empowered","seeking"]});
  for (const [key,faces,total,remaining] of [["empowered",6,6,29],["seeking",20,18,27]]) {
    assert.equal(await J.launchCreativity(actor,key),true);
    const die={faces,results:[{result:2,active:true}]};
    const roll={d20:die,dice:[die],_evaluateTotal(){return die.results.find(r=>r.active).result;}};
    env.dice.push(total);
    env.prompts.push(null,key==="seeking"?true:[0]);
    assert.equal(await J.creativeReroll(actor,key,[roll]),false);
    assert.equal(die.results.length,1);
    await J.creativeReroll(actor,key,[roll]);
    assert.equal(roll._total,total);
    assert.equal(value(),remaining);
    assert.equal(await J.creativeReroll(actor,key,[roll]),false);
  }
});

test("Strategist activities launch an owned technique and Signature Move respects level, scaling and surcharges",async()=>{
  const {env,actor,native,J}=await setup();
  native.use=config=>config.jjk5eModification;
  env.prompts.push(0);
  assert.equal(await J.launchCreativity(actor,"distant"),"distant");
  await actor.createEmbeddedDocuments("Item",[{type:"feat",name:"Signature Move"}]);
  const cls=actor.items.find(i=>i.type==="class");
  assert.equal(await J.chooseSignatureMove(actor),false);
  cls.system.levels=20;
  env.prompts.push(0);
  assert.equal(await J.chooseSignatureMove(actor),true);
  const cost=(use={})=>J.activityEnergyProfile(actor,native,use).cost;
  assert.equal(cost(),0);
  assert.equal(cost(usage("distant")),1);
  assert.ok(cost({scaling:1})>0);
  cls.system.levels=19;
  assert.equal(cost(),1);
});

test("Seeking cannot reroll a hit or roll a replacement with insufficient energy",async()=>{
  const {env,actor,J,value}=await setup({known:["seeking","distant"],spent:29});
  await J.launchCreativity(actor,"seeking");
  const die={faces:20,results:[{result:15,active:true}]};
  const roll={d20:die,options:{target:10},isSuccess:true,_evaluateTotal(){return 15;}};
  env.prompts.push(true);
  env.dice.push(19);
  assert.equal(await J.creativeReroll(actor,"seeking",[roll]),false);
  assert.equal(env.prompts.length,1);
  roll.isSuccess=false;
  assert.equal(await J.creativeReroll(actor,"seeking",[roll]),false);
  assert.equal(value(),1);
  assert.equal(env.dice.length,1);
  assert.equal(die.results.length,1);
});

test("a free single-target cast can be twinned for 1 CE through both payment paths",async()=>{
  for (const transactionalCE of [false,true]) {
    const {env,actor,J,temporary,native,value,api}=await setup({known:["distant","twinned"],settings:{transactionalCE}});
    const act=temporary();
    for(const a of [native,act]){
      delete a.item.flags.jjk5e.ceCosts;
      delete a.item.flags.jjk5e.ceSteps;
    }
    assert.equal(J.managedCE(native),false);
    assert.equal(J.activityEnergyProfile(actor,native).cost,0);
    const row=techniqueShortcuts(actor,api).find(r=>r.id===act.id);
    assert.equal(row.creative.find(o=>o.key==="twinned").total,1);
    env.game.user.targets=new Set([{actor:env.addActor({type:"npc"})},{actor:env.addActor({type:"npc"})}]);
    const config=usage("twinned");
    J.CE_ADAPTER_TARGETS.add("CONFIG.DND5E.activityTypes."+act.type+".documentClass.prototype.consume");
    assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,config,{},{}),true);
    if(transactionalCE){
      assert.ok(await J.consumeWithCE(async()=>({item:[]}),act,config,{}));
      assert.equal(J.ceLedger(J.findPool(actor)).at(-1).cost,1);
    }
    await env.Hooks.run("dnd5e.postUseActivity",act,config,{});
    assert.equal(value(),29);
    assert.equal(J.ceTransactional(native),false);
    assert.deepEqual(env.errors,[]);
  }
});

test("prepared rerolls are visible to the spell sheet and do not charge on toggle",async()=>{
  const {actor,value,api}=await setup({known:["seeking","empowered"]});
  await api.launchCreativity(actor,"seeking");
  assert.deepEqual([...api.creativityState(actor).armed],["seeking"]);
  await api.launchCreativity(actor,"seeking");
  assert.deepEqual([...api.creativityState(actor).armed],[]);
  assert.equal(value(),30);
});

test("Distant reads inherited range consistently in the picker, combat row and usage clone",async()=>{
  const {env,actor,J,api,native,temporary}=await setup();
  native.item.system.range={units:"ft",value:"25",long:"60"};
  native.range={override:false,units:"self"};
  const plan=J.creativityPlanFor(actor,native,"distant");
  assert.equal(plan.value,50);
  assert.equal(plan.long,120);
  assert.equal(api.combatInteractionActivity(actor,native).range,"25 ft");
  assert.match(J.creativeChoices(actor,"distant")[0].label,/50 ft/);
  const temp=temporary();
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",temp,usage("distant"),{},{}),true);
  assert.equal(temp.range.value,"50");
  assert.equal(temp.range.long,"120");
  assert.equal(temp.range.override,true);
  assert.equal(native.range.units,"self");
  assert.equal(native.item.system.range.value,"25");
});

test("Distant honors the explicit metric override and leaves self or sub-square ranges alone",async()=>{
  const {actor,native,J}=await setup();
  const plan=range=>{
    native.range={override:true,...range};
    return J.creativityPlanFor(actor,native,"distant");
  };
  const ranged=plan({units:"m",value:"6",long:"18"});
  assert.equal(ranged.value,12);
  assert.equal(ranged.long,36);
  assert.equal(ranged.units,"m");
  assert.equal(plan({units:"m",value:"1.5"}).value,9);
  for(const [units,value] of [["self",30],["ft",4],["m",1],["km",0.001]]) {
    assert.equal(plan({units,value}),null);
  }
});
