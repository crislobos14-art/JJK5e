import {test} from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";
import {transfigReserve,transfigEven,transfigPointPlan,transfigRedistribute,transfiguredActorData} from "../scripts/jjk5e-transfiguration.mjs";

const {JSDOM}=await import("jsdom").catch(error=>{
  if (error.code!=="ERR_MODULE_NOT_FOUND") throw error;
  return {};
});
const stats={str:12,dex:12,con:10,int:14,wis:12,cha:10};
const source=()=>({type:"npc",name:"Test",system:{attributes:{hp:{max:39,value:0}},
  abilities:Object.fromEntries(Object.entries(stats).map(([k,value])=>[k,{value}]))}});
const createCopy=env=>env.addActor(transfiguredActorData(source(),{}));
async function start(){
  const env=createEnv({settings:{transfigAtZero:true}});
  await env.boot();
  return env;
}

test("all exact allocations preserve total points, even when crossing 20, and derive AC from the new Dex",()=>{
  for (let total=0;total<=45;total++) {
    const even=transfigEven(total);
    assert.equal(even.str+even.dex+even.con,total);
    for(let str=0;str<=total;str++) for(let dex=0;dex<=total-str;dex++) {
      const plan=transfigPointPlan(stats,total,{str,dex,con:total-str-dex});
      assert.equal(plan.remaining,0);
      assert.equal(plan.scores.str+plan.scores.dex+plan.scores.con,34+total);
      assert.equal(plan.ac,10+Math.floor((12+dex-10)/2));
    }
  }
  assert.equal(transfigPointPlan(stats,24,{str:12,dex:2,con:2}).remaining,8);
  assert.equal(transfigPointPlan(stats,24,{str:12,dex:12,con:1}).remaining,-1);
  for (const str of [null,undefined,true,false,"",NaN,"2e1",-1,3.8,25,Infinity,Number.MAX_SAFE_INTEGER]) {
    assert.equal(transfigRedistribute(stats,24,{str,dex:0,con:0}),null);
  }
});

test("the actual dialog credits and debits points, previews AC, blocks bad/partial commits, and restores the saved plan",
  {skip:!JSDOM && "jsdom available in CI"},async()=>{
  const env=await start(),copy=createCopy(env);
  const original=copy.system.abilities.str.value;
  let opens=0;
  env.context.foundry.applications.api.DialogV2.prompt=async opts=>{
    const {window}=new JSDOM('<main><form>'+opts.content+'<button type="submit" data-action="ok">OK</button></form></main>');
    const doc=window.document, form=doc.querySelector("form"), ok=doc.querySelector("[data-action=ok]");
    opts.render({}, {element:doc.querySelector("main")});
    const pick=s=>doc.querySelector(s);
    const click=(key,stat)=>pick('[data-spend="'+key+'"]'+(stat?'[data-part="'+stat+'"]':'')).click();
    const set=(k,v)=>{form.elements[k].value=v; form.elements[k].dispatchEvent(new window.Event("input",{bubbles:true}));};
    const left=()=>Number(pick("[data-left]").textContent);
    const send=()=>form.dispatchEvent(new window.Event("submit",{bubbles:true,cancelable:true}));
    if (opens++===0) {
      assert.equal(left(),24);
      assert.ok(ok.disabled);
      assert.equal(send(),false);
      click("+","str");
      assert.equal(left(),23);
      click("-","str");
      assert.equal(left(),24);
      set("str","16");
      assert.equal(left(),8);
      set("dex","4");
      assert.equal(left(),4);
      assert.equal(pick("[data-ac]").textContent,"13");
      assert.equal(form.elements.con.max,"4");
      set("con","5");
      assert.ok(ok.disabled);
      assert.equal(send(),false);
      set("con","2.5");
      assert.ok(ok.disabled);
      set("con","");
      assert.ok(ok.disabled);
      set("con","2");
      click("max","con");
      assert.equal(left(),0);
      assert.ok(pick('[data-part="dex"][data-spend="+"]').disabled);
      assert.equal(send(),true);
      assert.equal(ok.disabled,false);
      assert.equal(copy.system.abilities.str.value,original);
      assert.equal(pick("[data-score=str]").textContent,"28 (+9)");
      return opts.ok.callback({},ok);
    }
    assert.equal(left(),0);
    assert.equal(form.elements.str.value,"16");
    click("clear");
    assert.equal(left(),24);
    click("even");
    assert.equal(form.elements.str.value,"8");
    click("restore");
    assert.equal(form.elements.str.value,"16");
    click("-","dex");
    assert.equal(left(),1);
    assert.ok(ok.disabled);
    return null;
  };
  assert.equal(await env.jjk.transfigSplitDialog(copy),true);
  assert.equal(await env.jjk.transfigSplitDialog(copy),false);
  assert.deepEqual([copy.system.abilities.str.value,copy.system.abilities.dex.value,copy.system.abilities.con.value,copy.system.attributes.ac.flat],[28,16,14,13]);
  assert.equal(copy.flags.jjk5e.transfigured.spare,24);
  assert.equal(copy.flags.jjk5e.transfigured.alloc.str,16);
});

test("an open editor cannot overwrite another allocation or a deleted actor and never saves a malformed distribution",async()=>{
  const env=await start(),copy=createCopy(env),edit=()=>env.jjk.transfigSplitDialog(copy);
  for (const answer of [{str:22,dex:1,con:2},{str:23,dex:0,con:0},{str:"",dex:24,con:0},null]) {
    env.prompts.push(answer);
    assert.equal(await edit(),false);
  }
  env.context.foundry.applications.api.DialogV2.prompt=async()=>{
    assert.equal(await edit(),false);
    await copy.update({"system.abilities.str.value":37});
    return {str:1,dex:23,con:0};
  };
  assert.equal(await edit(),false);
  assert.equal(copy.system.abilities.str.value,37);
  env.context.foundry.applications.api.DialogV2.prompt=async()=>{
    await copy.delete();
    return {str:1,dex:23,con:0};
  };
  assert.equal(await edit(),false);
  assert.equal(copy.flags.jjk5e.transfigured.alloc,undefined);
});

test("accepting the 0 HP offer opens the allocation once, keeps the creature on cancel and never requests GM approval",async()=>{
  const env=await start(),j=env.jjk;
  const caster=env.addActor({type:"character",name:"Arthur",system:{details:{level:11},abilities:{wis:{value:16}}},
    items:[{type:"spell",name:"Transfiguration",flags:{jjk5e:{technique:"Idle Transfiguration"}}}]});
  let dialogs=0;
  env.context.foundry.applications.api.DialogV2.confirm=()=>assert.fail("unexpected confirmation");
  env.context.foundry.applications.api.DialogV2.prompt=async()=>{dialogs++;return null;};
  for (const type of ["character","npc"]) {
    const victim=env.addActor({...source(),type});
    for(let i=0;i<2;i++) assert.equal(await j.takeTransfigured(caster,victim.uuid,"",true),true);
  }
  assert.equal(dialogs,2);
  assert.equal(j.transfigReserveOf(caster).length,2);
  assert.ok(j.transfigHTML(caster).includes("jjk-pool-summary"));
  for (const hp of ["",false," ",null,-1,1]) {
    const victim=env.addActor(source());
    victim.system.attributes.hp.value=hp;
    assert.equal(await j.takeTransfigured(caster,victim.uuid,"",true),false);
  }
  assert.equal(j.transfigReserveOf(caster).length,2);
});

test("the reserve counts scene tokens in one pass, including multiple linked copies",()=>{
  const entries=[{id:"a"},{id:"b"}].map(a=>({...a,flags:{jjk5e:{transfigured:{caster:"A"}}},name:a.id}));
  const tokens=[{actorId:"b"},{actorId:"b"},{actorId:"a"}].values();
  assert.deepEqual(transfigReserve(entries,"A",tokens).map(r=>r.deployed),[1,2]);
});
