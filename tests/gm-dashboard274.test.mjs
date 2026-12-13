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
