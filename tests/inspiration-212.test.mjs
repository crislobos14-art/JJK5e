import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createEnv} from "./harness/foundry-mock.mjs";
import {poolAfterChange,hasteActivity,recovering,recoveryWindow} from "../scripts/jjk5e-inspiration.mjs";

const items=JSON.parse(readFileSync(new URL("../data/jjk5e-backgrounds.json",import.meta.url))).documents;
const hp=a=>a.system.attributes.hp;
async function table(mindset) {
  const env=createEnv();
  env.game.release.generation=14;
  await env.boot();
  const {game,context,Hooks,addActor,jjk:j}=env;
  game.time={worldTime:30};
  const item=items.find(i=>i.name===mindset);
  const a=addActor({name:"A",items:[item],system:{attributes:{inspiration:true,hp:{value:12,max:15}}}});
  const b=addActor({name:"B",system:{attributes:{hp:{value:9,max:20}}}});
  const scene={id:"test",grid:{distance:5,units:"ft"},tokens:[]};
  const token=(actor,x)=>({id:actor.id,parent:scene,actor,actorId:actor.id,actorLink:true,x,disposition:1,width:1,height:1});
  scene.tokens.push(token(a,0),token(b,10));
  game.scenes.set(scene.id,scene);
  context.canvas={scene,tokens:{controlled:[]}};
  context.MidiQOL={computeDistance:(s,t)=>Math.abs(s.x-t.x)};
  const use=()=>j.useMindset(a,a.items.find(i=>i.name===mindset));
  game.user.targets=new Set([scene.tokens[1]]);
  async function hit(actor,amount,options={},repeat=false) {
    const {value,temp,max}=hp(actor);
    const spent=Math.min(temp,Math.max(0,amount));
    const updates={"system.attributes.hp.value":Math.max(0,Math.min(max,value-amount+spent)),
      "system.attributes.hp.temp":temp-spent,"system.attributes.hp.tempmax":0};
    const apply=()=>Hooks.call("dnd5e.preApplyDamage",actor,amount,updates,options);
    if (apply()!==false) {
      await actor.update(updates);
      Hooks.callAll("dnd5e.applyDamage",actor,amount,options);
    } else if (repeat) assert.equal(apply(),false);
    await env.settle();
    assert.deepEqual(env.errors.map(String),[]);
  }
  return {...env,a,b,j,use,scene,hit};
}

test("Exceptional conserves every possible total, including the last point and healing to both caps",()=>{
  for (let x=0;x<=15;x++) for (let y=0;y<=20;y++) for (let d=-40;d<=40;d++) {
    const v=poolAfterChange({value:x,max:15},{value:y,max:20},d);
    assert.equal(v.value+v.other,Math.max(0,Math.min(35,x+y+d)));
    assert.ok(v.value>=0 && v.value<=15 && v.other>=0 && v.other<=20);
    if (v.total>=2) assert.ok(v.value>0 && v.other>0);
  }
  assert.equal(poolAfterChange({value:1,max:4},{value:10,max:10},NaN),null);
});

test("Exceptional links two different allies, keeps temp HP personal and rolls over damage and healing once",async()=>{
  const {a,b,use,hit,j,game,Hooks,settle}=await table("Exceptional");
  assert.ok(await use());
  assert.equal(a.system.attributes.inspiration,false);
  assert.equal(j.combatInteractionState(b).sharedHP.value,21);
  assert.equal(j.combatInteractionState(a).sharedHP.max,35);
  hp(a).temp=4;
  hp(b).temp=7;
  await hit(a,19,{},true);
  assert.deepEqual([hp(a).value,hp(b).value,hp(a).temp,hp(b).temp],[1,5,0,7]);
  await hit(b,-25);
  assert.deepEqual([hp(a).value,hp(b).value],[11,20]);
  await hit(a,-100);
  assert.deepEqual([hp(a).value,hp(b).value],[15,20]);
  assert.equal(j.combatInteractionState(b).sharedHP.value,35);
  game.time.worldTime=3630;
  await Hooks.run("updateWorldTime",3630);
  await settle();
  assert.equal(j.combatInteractionState(b).sharedHP,null);
  assert.equal(j.kindEffect(a,"exceptionalMindset"),undefined);
  assert.equal(j.kindEffect(b,"exceptionalMindset"),undefined);
  await hit(b,28);
  assert.deepEqual([hp(a).value,hp(b).value],[15,0]);
});

test("Exceptional rejects hostile, hidden, duplicate and self targets, and cleans both effects when removed",async()=>{
  const {a,b,j,game,scene,use,settle}=await table("Exceptional");
  const [self,target]=scene.tokens;
  target.disposition=-1;
  assert.equal(await use(),false);
  target.disposition=1;
  target.hidden=true;
  const item=[...a.items][0];
  assert.equal(await j.GM_EXTRA.mindsetGroup({actorUuid:a.uuid,itemId:item.id,sceneId:scene.id,targets:[b.uuid],userId:"p"}),false);
  target.hidden=false;
  game.user.targets=new Set([self]);
  assert.equal(await use(),false);
  game.user.targets=new Set([self,target]);
  assert.equal(await use(),false);
  assert.equal(a.system.attributes.inspiration,true);
  game.user.targets=new Set([target]);
  assert.ok(await use());
  a.system.attributes.inspiration=true;
  assert.equal(await use(),false);
  assert.ok(a.system.attributes.inspiration);
  await j.kindEffect(b,"exceptionalMindset").delete();
  await settle();
  assert.equal(j.kindEffect(a,"exceptionalMindset"),undefined);
});

test("Exceptional rolls back incomplete links and never charges when the GM is missing",async()=>{
  const {game,a,b,use,j,settle}=await table("Exceptional");
  b.createEmbeddedDocuments=async()=>[];
  assert.equal(await use(),false);
  await settle();
  assert.equal(j.kindEffect(a,"exceptionalMindset"),undefined);
  game.user.isGM=false;
  game.users.activeGM=null;
  assert.equal(await use(),false);
  assert.equal(a.system.attributes.inspiration,true);
});

test("Honor at 10 feet protects the ally exactly once, rounds down, and takes the guard's temp HP first",async()=>{
  const {a,b,use,hit,prompts,j}=await table("Honor");
  assert.ok(await use());
  assert.ok(j.timedMindset(a,"honor"));
  hp(a).temp=3;
  prompts.push(true,false);
  await hit(b,11,{},true);
  assert.deepEqual([hp(a).value,hp(a).temp,hp(b).value],[10,0,9]);
  await hit(b,5);
  assert.deepEqual([hp(a).value,hp(b).value],[10,4]);
  assert.equal(prompts.length,0);
  await hit(b,-4);
  assert.equal(hp(b).value,8);
});

test("Honor respects range, walls, side, level, rechecking after the prompt and world-time expiry",async()=>{
  const {a,b,use,hit,scene,context,game}=await table("Honor");
  assert.ok(await use());
  let offered=0;
  const ally=scene.tokens[1];
  context.foundry.applications.api.DialogV2.confirm=async()=>{++offered;ally.x=11;return true;};
  ally.disposition=-1;
  await hit(b,1);
  ally.disposition=1;
  ally.level="upper";
  await hit(b,1);
  delete ally.level;
  ally.x=11;
  await hit(b,1);
  ally.x=10;
  const midi=context.MidiQOL;
  context.MidiQOL={computeDistance:()=>-1};
  await hit(b,1);
  context.MidiQOL=midi;
  await hit(b,1);
  assert.equal(offered,1);
  ally.x=10;
  game.time.worldTime=90;
  await hit(b,1);
  assert.equal(offered,1);
  assert.deepEqual([hp(a).value,hp(b).value],[12,3]);
});

test("Honor asks the active owner via the GM and ignores a fabricated offer or a damage preview",async()=>{
  const {a,b,use,hit,scene,game,context,Hooks,settle}=await table("Honor");
  assert.ok(await use());
  const sent=[];
  const owner={id:"P",active:true,isGM:false,query:async(...args)=>{sent.push(args);return true;}};
  game.users.set("P",owner);
  a.testUserPermission=user=>user.id==="P";
  const request={guardId:a.uuid,victimId:b.uuid,sceneId:scene.id,amount:7,expires:Date.now()+20000};
  assert.equal(await context.CONFIG.queries["jjk5e.honorChoice"](request,{user:owner}),false);
  await Hooks.run("midi-qol.preTargetDamageApplication",scene.tokens[1],{damageItem:{oldHP:9,newHP:2}});
  assert.equal(sent.length,0);
  await b.update({"system.attributes.hp.value":2},{midi:{itemCardUuid:"card"}});
  await settle();
  assert.equal(sent.length,1);
  assert.equal(sent[0][0],"jjk5e.honorChoice");
  assert.deepEqual([hp(a).value,hp(b).value],[9,9]);
  await b.update({"system.attributes.hp.value":8},{midi:{},midiUndo:true});
  assert.equal(sent.length,1);
  await hit(b,3);
  assert.deepEqual([hp(a).value,hp(b).value],[8,8]);
});

test("A player cannot use the GM resolver on someone else's sheet or write an unauthorised shared HP total",async()=>{
  const {a,b,use,scene,context,prompts}=await table("Exceptional");
  assert.ok(await use());
  const player={id:"P",active:true,viewedScene:scene.id};
  const invoke=context.CONFIG.queries["jjk5e.mindsetDamage"];
  const msg={actor:a.uuid,amount:15,expires:Date.now()+20000,sceneId:scene.id};
  assert.equal(await invoke(msg,{user:player}),false);
  a.testUserPermission=u=>u.id===player.id;
  assert.equal(await invoke({...msg,sceneId:"elsewhere"},{user:player}),false);
  assert.equal(await invoke({...msg,expires:0},{user:player}),false);
  prompts.push(false,true);
  assert.equal(await invoke(msg,{user:player}),false);
  assert.deepEqual([hp(a).value,hp(b).value],[12,9]);
  assert.equal(await invoke(msg,{user:player}),true);
  assert.deepEqual([hp(a).value,hp(b).value],[1,5]);
});

test("Professional grants only one restricted action, not an extra spell, another Attack action or a cancelled use",async()=>{
  const {a,use,j,game}=await table("Professional");
  game.combat={id:"c",started:true,round:1,turn:0,combatant:{actor:a,id:"a"}};
  assert.ok(await use());
  const act=(type,name)=>({actor:a,type,activation:{type:"action"},item:{actor:a,type:"feat",name}});
  const spell={...act("attack","Dash"),item:{actor:a,type:"spell"}};
  const weapon={...act("attack","Strike"),attack:{type:{classification:"weapon"}}};
  const dash=act("utility","Correr");
  assert.ok(hasteActivity(weapon));
  assert.ok(hasteActivity(dash));
  assert.equal(hasteActivity(spell),false);
  assert.equal(hasteActivity(act("utility","Use Magic Item")),false);
  j.recordTurnActivity(weapon,{consume:{action:false}});
  assert.ok(j.combatInteractionState(a).haste);
  j.recordTurnActivity(dash,{});
  assert.equal(j.combatInteractionState(a).haste,false);
  assert.ok(j.actionGate(a,spell));
  j.recordTurnActivity(spell,{});
  assert.equal(j.actionGate(a,weapon),false);
  assert.equal(j.actionGate(a,spell),false);
  game.combat.round++;
  j.recordTurnActivity(spell,{});
  assert.equal(j.actionGate(a,spell),false);
  assert.ok(j.actionGate(a,weapon));
  j.recordTurnActivity(weapon,{});
  assert.equal(j.actionGate(a,weapon),false);
});

test("Professional lethargy lasts through the next own turn and blocks voluntary movement, not forced moves or reactions",async()=>{
  const {a,b,use,j,game,Hooks,settle}=await table("Professional");
  const turns=[{actor:a,id:"a"},{actor:b,id:"b"}];
  game.combat={id:"c",started:true,round:1,turn:0,combatant:turns[0],turns};
  assert.ok(await use());
  game.time.worldTime=90;
  await Hooks.run("updateWorldTime",90);
  await settle();
  assert.equal(j.combatInteractionState(a).lethargy,true);
  const act={actor:a,item:{actor:a},activation:{type:"action"}};
  assert.equal(j.actionGate(a,act),false);
  assert.equal(j.actionGate(a,{...act,activation:{type:"bonus"}}),false);
  assert.equal(j.actionGate(a,{...act,activation:{type:"reaction"}}),true);
  game.user.isGM=false;
  assert.equal(Hooks.call("preMoveToken",{actor:a},{recorded:true,pending:{cost:5}}),false);
  assert.equal(Hooks.call("preMoveToken",{actor:a},{recorded:false,pending:{cost:5}}),true);
  game.user.isGM=true;
  game.combat.round=2;
  assert.ok(j.inspiration.fatigued(a));
  game.combat.turn=1;
  game.combat.combatant=turns[1];
  assert.equal(j.inspiration.fatigued(a),false);
  const end=recoveryWindow(game.combat,a,0);
  assert.ok(recovering(end,game.combat,a,0));
  assert.equal(recovering(end,{...game.combat,round:3},a,0),false);
});

test("Early removal of Professional imposes only six seconds of recovery outside combat",async()=>{
  const {a,use,j,game,settle,Hooks}=await table("Professional");
  assert.ok(await use());
  await j.timedMindset(a,"professional").delete();
  await settle();
  assert.ok(j.inspiration.fatigued(a));
  game.time.worldTime=36;
  await Hooks.run("updateWorldTime",36);
  assert.equal(j.inspiration.fatigued(a),false);
});

test("The combat panel exposes all 16 native inspiration actions and disables them without inspiration",async()=>{
  const {a,j}=await table("Honor");
  const mindsets=items.filter(i=>i.flags?.jjk5e?.mindset);
  assert.equal(mindsets.length,16);
  await a.createEmbeddedDocuments("Item",mindsets.filter(i=>i.name!=="Honor"));
  for (const item of a.items) {
    const [id,act]=Object.entries(item.system.activities)[0];
    const activity={...act,id,actor:a,item};
    a.system.attributes.inspiration=true;
    const meta=j.combatInteractionActivity(a,activity);
    assert.ok(meta.direct,item.name);
    assert.equal(meta.allowed,item.name!=="Defiant",item.name);
    a.system.attributes.inspiration=false;
    assert.equal(j.combatInteractionActivity(a,activity).allowed,false,item.name);
  }
});

const {JSDOM}=await import("jsdom").catch(error=>{
  if (error.code!=="ERR_MODULE_NOT_FOUND") throw error;
  return {};
});
test("A combat panel click uses the native activity and refreshes the shared pool without double spending",
  {skip:!JSDOM && "jsdom available in CI"},async()=>{
  const {enhanceCombatInteraction}=await import("../scripts/sealed-ink-combat.mjs");
  const {game,a,j,Hooks,settle,hit}=await table("Exceptional");
  const dom=new JSDOM('<div class="jjk5e-panel-app"><section class="jjk-panel" data-tab="combat"><div class="jjk-tab-body"></div></section></div>');
  const prior={document:globalThis.document,game:globalThis.game};
  globalThis.document=dom.window.document;
  globalThis.game=game;
  try {
    game.i18n.lang="es";
    const api=game.modules.get("jjk5e");
    api.api=j;
    const item=[...a.items][0];
    const [id,activity]=Object.entries(item.system.activities)[0];
    let calls=0;
    Object.assign(activity,{id,item,actor:a,use:async config=>{
      calls++;
      if (Hooks.call("dnd5e.preUseActivity",activity,config,{},{})!==false)
        await Hooks.run("dnd5e.postUseActivity",activity,config,{message:null});
    }});
    const root=document.querySelector(".jjk5e-panel-app"),app={actor:a};
    const draw=()=>enhanceCombatInteraction(app,root,true);
    draw();
    const run=()=>Array.from(root.querySelectorAll("button")).find(b=>b.textContent==="Usar");
    assert.ok(run());
    run().click(); run().click();
    await settle();
    assert.equal(api.api.inspiration.pool(a)?.value,21);
    assert.equal(calls,1);
    assert.equal(a.system.attributes.inspiration,false);
    draw();
    assert.equal(run().disabled,true);
    assert.match(root.textContent,/PG compartidos21 \/ 35/);
    await hit(a,13);
    draw();
    assert.match(root.textContent,/PG compartidos8 \/ 35/);
    assert.equal(root.querySelectorAll(".jjk-combat-engine").length,1);
  } finally {
    dom.window.close();
    for (const [k,v] of Object.entries(prior)) if (v===undefined) delete globalThis[k]; else globalThis[k]=v;
  }
});

test("Two isolated worlds do not share effects, action ledgers or pending damage when using cached code",async()=>{
  const first=await table("Honor");
  const second=await table("Honor");
  assert.ok(await first.use());
  assert.equal(second.a.effects.size,0);
  assert.equal(second.a.system.attributes.inspiration,true);
  await second.hit(second.b,4);
  assert.deepEqual([hp(first.b).value,hp(second.b).value],[9,5]);
  assert.equal(first.game.actors.get(second.a.id),undefined);
});

test("Professional keeps native resource consumption, does not spend on cancel and rejects a stale second dialog",async()=>{
  const {a,use,j,game,Hooks,context}=await table("Professional");
  game.combat={id:"c",started:true,round:1,turn:0,combatant:{actor:a,id:"a"}};
  assert.ok(await use());
  context.CONFIG.DND5E.activityActivationTypes={action:{consume:{property:"resources.actions"}}};
  const item={actor:a,id:"tool",type:"feat",system:{identifier:"dash"}};
  const activity={item,actor:a,id:"run",type:"utility",activation:{type:"action",value:1}};
  const config=()=>({consume:{action:true,resources:[0],spellSlot:false}});
  const first=config(),second=config();
  for (const choice of [first,second]) {
    assert.equal(Hooks.call("dnd5e.preUseActivity",activity,choice,{},{}),true);
    assert.deepEqual(choice.consume,{action:false,resources:[0],spellSlot:false});
  }
  assert.equal(j.combatInteractionState(a).haste,true);
  assert.ok(Hooks.call("dnd5e.preActivityConsumption",activity,second,{}));
  j.recordTurnActivity(activity,second);
  assert.equal(j.combatInteractionState(a).haste,false);
  assert.equal(j.actionTurn(a).action,false);
  assert.equal(Hooks.call("dnd5e.preActivityConsumption",activity,first,{}),false);
  game.combat.round++;
  assert.equal(Hooks.call("dnd5e.preActivityConsumption",activity,first,{}),false);
  assert.equal(j.combatInteractionState(a).haste,true);
});

test("Opposite concurrent hits on the same pair cannot spend the original HP twice",async()=>{
  const {a,b,use,hit,j}=await table("Exceptional");
  assert.ok(await use());
  await Promise.all([hit(a,12),hit(b,8)]);
  assert.equal(j.inspiration.pool(a).value,1);
  assert.equal(hp(a).value+hp(b).value,1);
  await hit(a,3);
  assert.deepEqual([hp(a).value,hp(b).value],[0,0]);
});

test("Balanced stops applying at 60 seconds even without a separate effect cleanup module",async()=>{
  const {a,use,j,game}=await table("Balanced");
  assert.ok(await use());
  const check={disadvantage:true};
  j.applyBalanced(check,a);
  assert.equal(check.disadvantage,false);
  game.time.worldTime=90;
  check.disadvantage=true;
  j.applyBalanced(check,a);
  assert.equal(check.disadvantage,true);
});

test("A native damage update that also carries other fields is left to dnd5e, untouched",async()=>{
  const {a,use,Hooks}=await table("Exceptional");
  assert.ok(await use());
  const updates={"system.attributes.hp.value":5,"system.attributes.hp.temp":0,"system.attributes.hp.tempmax":0,
    "system.attributes.death.success":0};
  assert.notEqual(Hooks.call("dnd5e.preApplyDamage",a,7,updates,{}),false);
});
