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





async function dashboard(){
 const env=await setup();
 env.game.combat.combatants=[env.game.combat.combatant];
 const app=await env.j.openGMTable();
 const actions=app.constructor.DEFAULT_OPTIONS.actions;
 const click=(action,a=env.actor,key="")=>actions[action].call(app,{}, {dataset:{uuid:a.uuid,key}});
 return {...env,app,actions,click};
}
test("Campaign includes characters outside combat, escapes names, filters and paginates",async()=>{
 const {app,actor,addActor,j,click}=await dashboard();
 actor.name="Óscar <b>GM</b>";
 addActor({name:"Outside",type:"npc"});
 assert.equal(j.gmTableActors().length,1);
 let html=await app._renderHTML();
 assert.match(html,/Outside/);assert.doesNotMatch(html,/<b>GM/);assert.match(html,/&lt;b&gt;/);
 app.query="oscar";assert.match(await app._renderHTML(),/Óscar/);
 app.query="";await click("dashScope");assert.doesNotMatch(await app._renderHTML(),/Outside/);
 for(let i=0;i<25;i++)addActor({name:"A"+i});
 assert.equal((await app._renderHTML()).match(/<article/g).length,24);
 await click("dashNext");assert.equal((await app._renderHTML()).match(/<article/g).length,2);
});
test("All dashboard tabs render with registered controls",async()=>{
 const {actor,actions,click,j,app}=await dashboard();
 await actor.setFlag("jjk5e","domainState",{open:true,radius:30});
 await actor.setFlag("jjk5e","career",{grade:"2",rep:{},missions:[{id:"m",title:"Osaka",status:"active"}]});
 await actor.setFlag("jjk5e","summonRegistry",{v:1,entries:{beast:{id:"beast",name:"Nue",state:"active"}}});
 await actor.setFlag("jjk5e","vows",[{name:"Pact",id:"p",terms:[]}]);
 for(const tab of Object.keys(j.dashTabs274())){
  await click("dashTab",actor,tab);const html=await app._renderHTML();
  assert.match(html,/aria-pressed="true"/);
  if(tab!=="combat")assert.match(html,/<header>/,tab);
  for(const [,id] of html.matchAll(/data-action="([^"]+)"/g))assert.equal(typeof actions[id],"function",id);
  if(tab==="missions")assert.match(html,/Osaka/);
  if(tab==="summons")assert.match(html,/Nue/);
  if(tab==="vows")assert.match(html,/Pact/);
 }
});
test("Losing GM rights disables the dashboard and stale controls",async()=>{
 const {app,game,actor,click,j}=await dashboard();
 const before=actor.system.attributes.hp.value;
 game.user.isGM=false;
 assert.equal(await app._renderHTML(),"");
 assert.equal(j.dashActors274().length,0);
 await click("hpDown");
 assert.equal(actor.system.attributes.hp.value,before);
});
test("XP changes use the sheet, reject invalid totals and remain visible in history",async()=>{
 const {app,actor,click,prompts}=await dashboard();
 actor.system.details.xp={value:20,max:100};
 for(const delta of [null,-25,2.1,10,-5]){prompts.push(delta);await click("dashXP");}
 assert.equal(actor.system.details.xp.value,25);
 await click("dashTab",actor,"history");
 assert.match(await app._renderHTML(),/EXP → 25/);
});
test("Inactive effects are excluded. Repeated clicks cannot double debit HP",async()=>{
 const {actor,click,app}=await dashboard();
 actor.system.attributes.hp={value:8,max:10};
 actor.effects.set("on",{name:"Guard"});
 actor.effects.set("off",{name:"ExpiredWard",disabled:true});
 await click("dashTab",actor,"effects");
 const html=await app._renderHTML();assert.match(html,/Guard/);assert.doesNotMatch(html,/ExpiredWard/);
 await Promise.all([click("hpDown"),click("hpDown")]);assert.equal(actor.system.attributes.hp.value,7);
});

test("CE undo checks identity, cancellation and the current balance",async()=>{
 const {actor,j,click,prompts,app}=await dashboard();
 const [pool]=await actor.createEmbeddedDocuments("Item",[{name:"Pool",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{max:10,spent:2}}}]);
 const id=j.recordCEUndo(actor,10,8,"Test");
 await click("dashTab",actor,"history");
 assert.match(await app._renderHTML(),/dashUndoCE/);
 await click("dashUndoCE",actor,"old");assert.equal(j.poolValue(pool),8);
 prompts.push(false);await click("dashUndoCE",actor,id);assert.equal(j.poolValue(pool),8);
 await pool.update({"system.uses.spent":3});
 await click("dashUndoCE",actor,id);assert.equal(j.poolValue(pool),7);
 assert.doesNotMatch(await app._renderHTML(),/dashUndoCE/);
 const next=j.recordCEUndo(actor,8,7,"Test2");
 await click("dashUndoCE",actor,next);assert.equal(j.poolValue(pool),8);
});
test("Breakthrough undo targets only the latest eligible event",async()=>{
 const {actor,j,click}=await dashboard();
 await j.addBreakthrough(actor,1,"Event A",{eventId:"first"});
 await j.addBreakthrough(actor,1,"Event B",{eventId:"second"});
 await click("dashUndoBT",actor,"first");assert.equal(j.lastBT274(actor).id,"second");
 await click("dashUndoBT",actor,"second");assert.equal(j.lastBT274(actor).id,"first");
});
test("Mission decision can be cancelled and cannot be applied twice",async()=>{
 const {actor,j,click,prompts}=await dashboard();
 await actor.setFlag("jjk5e","career",{grade:"3",missions:[{id:"test",title:"X",status:"active",grade:"3"}]});
 prompts.push(false);await click("dashFail",actor,"test");
 assert.equal(j.getCareer(actor).missions[0].status,"active");
 await click("dashFail",actor,"test");await click("dashPass",actor,"test");
 assert.equal(j.getCareer(actor).missions[0].status,"failed");
});

test("GM menu and API open the same dashboard, XP cannot overwrite a concurrent edit",async()=>{
 const {game,actor,app,click,context}=await dashboard();
 assert.equal(await game.modules.get("jjk5e").api.openGMDashboard(),app);
 actor.system.details.xp={value:20,max:100};
 context.foundry.applications.api.DialogV2.prompt=async()=>{
  await actor.update({"system.details.xp.value":35});
  return 10;
 };
 await click("dashXP");
 assert.equal(actor.system.details.xp.value,35);
});
test("Dashboard preserves a player's reward after GM permissions change mid-confirmation",async()=>{
 const {actor,j,click,game,context}=await dashboard();
 await j.addBreakthrough(actor,1,"Award",{eventId:"reward"});
 context.foundry.applications.api.DialogV2.confirm=async()=>{game.user.isGM=false;return true;};
 await click("dashUndoBT",actor,"reward");
 assert.equal(j.lastBT274(actor).id,"reward");
});

test("Stored CE after reload is actionable in the GM dashboard",async()=>{
 const {actor,j,click,app}=await dashboard();
 const [pool]=await actor.createEmbeddedDocuments("Item",[{name:"Pool",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{max:12,spent:3}}}]);
 await pool.setFlag("jjk5e","ceUndo",{id:"stored",before:12,after:9,label:"Reload",at:Date.now()});
 await click("dashTab",actor,"history");
 assert.match(await app._renderHTML(),/data-action="dashUndoCE"[^>]+data-key="stored"/);
 await click("dashUndoCE",actor,"stored");
 assert.equal(j.poolValue(pool),12);
});
test("Undo picker cannot revert a newer change while the dialog is open",async()=>{
 const {actor,j,context}=await dashboard();
 const [pool]=await actor.createEmbeddedDocuments("Item",[{name:"Pool",type:"feat",flags:{jjk5e:{cePool:true}},system:{uses:{max:12,spent:3}}}]);
 j.recordCEUndo(actor,10,9,"First");
 context.foundry.applications.api.DialogV2.prompt=async()=>{j.recordCEUndo(actor,12,9,"Second");return "ce";};
 assert.equal(await j.undoMenu(actor),false);
 assert.equal(j.poolValue(pool),9);
});
test("Combat shows effective HP and safe status text. Training skips unrelated data",async()=>{
 const {actor,app,click}=await dashboard();
 actor.system.attributes.hp={value:11,max:10,tempmax:3};
 Object.defineProperty(actor,"statuses",{value:new Set(["<guard>"])});
 await click("dashTab",actor,"combat");
 const html=await app._renderHTML();
 assert.match(html,/11 \/ 13/);assert.match(html,/&lt;guard&gt;/);
 const fields=[],get=actor.getFlag.bind(actor);
 actor.getFlag=(module,k)=>{fields.push(k);return get(module,k);};
 await click("dashTab",actor,"training");await app._renderHTML();
 for(const f of ["career","domainState","vows","summonRegistry"])assert.ok(!fields.includes(f),f);
});
