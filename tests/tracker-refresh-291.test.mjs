import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const hooks={},api={};
globalThis.Hooks={on(k,f){(hooks[k]??=[]).push(f)},once(k,f){if(k==="ready") hooks.boot=f}};
globalThis.game={i18n:{lang:"es"},system:{id:"dnd5e"},user:{id:"u"},users:[],settings:{get:()=>({})},modules:{get:()=>({api,active:false})}};
let scans=0,draws=0;
class ApplicationV2 {constructor(opts){this.id=opts.id;this.rendered=true;apps.set(this.id,this)} render(){draws++}}
const apps=new Map();
globalThis.foundry={utils:{hasProperty:()=>false},applications:{api:{ApplicationV2},instances:{get:id=>apps.get(id),values(){scans++;return apps.values()}}}};
const t=await import("../scripts/jjk-technique-trackers.mjs");
hooks.boot();
const docs=JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url))).documents;
const all=Array.from({length:40},(_,id)=>{
const tech="Dark and Light",items=structuredClone(docs.filter(i=>i.flags.jjk5e.technique===tech));
for(const i of items)i.system.activities=new Map(Object.entries(i.system.activities||{}).map(([id,a])=>[id,{...a,id}]));
return {uuid:"Actor."+id,id:String(id),documentName:"Actor",isOwner:true,items,system:{details:{level:12}},effects:[],getFlag:(_,k)=>k==="technique"?tech:null};
});

test("2.91 | five combat notifications share a scan for 5, 10, 20 and 40 actors",async()=>{
  for(const n of [5,10,20,40]){
    apps.clear();
    const actors=all.slice(0,n);
    for(const a of actors)t.openTrackerWindow(a,"guide");
    const closed=t.openTrackerWindow(actors[0],"panel");
    scans=draws=0;
    for(let i=0;i<5;i++) for(const cb of hooks.updateCombat) cb({combatants:actors.map(actor=>({actor}))},{turn:i});
    closed.rendered=false;
    await new Promise(resolve=>setTimeout(resolve,80));
    assert.equal(scans,1);
    assert.equal(draws,n);
  }
});

test("2.91 | a rebuilt token and its summoner refresh once without touching a sibling",async()=>{
  apps.clear();
  const a=all[0], owner=all[1];
  const win=t.openTrackerWindow(a,"guide");
  t.openTrackerWindow(owner,"guide");
  t.openTrackerWindow(all[2],"guide");
  const replacement={...a,flags:{jjk5e:{summon:{summonerUuid:owner.uuid}}}};
  scans=draws=0;
  for(const cb of hooks.updateCombat) cb({combatants:[{actor:a},{actor:replacement}]},{turn:1});
  await new Promise(resolve=>setTimeout(resolve,80));
  assert.equal(win.actor,replacement);
  assert.equal(draws,2);
  assert.equal(scans,1);
});

test("2.91 | collapsed views skip markup and expanded views use fresh data",()=>{
  let open={panel:false,guide:false};
  game.settings.get=()=>({open});
  try {
    const a=all[0], folded=t.panelSection(a);
    assert.match(folded,/data-op="fold"/);
    assert.doesNotMatch(folded,/class="jjk-tt-guide-use"|class="jjk-tt-panel /);
    open={panel:true,guide:true};
    const expanded=t.panelSection(a);
    assert.match(expanded,/class="jjk-tt-guide-use"/);
    assert.match(expanded,/class="jjk-tt-panel /);
    assert.ok(expanded.length>folded.length);
  } finally { game.settings.get=()=>({}); }
});

test("2.91 | table and guide share a lock while awaiting use and release it on failure",async()=>{
  const a=all[0], activity=a.items.flatMap(i=>[...i.system.activities.values()])[0];
  const d={tracker:"panel",op:"use",arg:activity.id};
  let finish,calls=0;
  activity.use=()=>{calls++;return new Promise(resolve=>{finish=resolve})};
  const first=t.act(a,d);
  assert.equal(await t.act(a,{...d,tracker:"guide"}),false);
  assert.equal(calls,1);
  finish();
  assert.equal(await first,true);
  activity.use=async()=>{throw Error("cancelled")};
  await assert.rejects(t.act(a,d),/cancelled/);
  activity.use=async()=>{calls++};
  assert.equal(await t.act(a,d),true);
  assert.equal(await t.act({...a,isOwner:false},d),false);
  assert.equal(calls,2);
});

test("2.91 | replacing a table keeps scroll on the same tab only",()=>{
  const app={}, content={scrollTop:190,scrollLeft:3,querySelectorAll:()=>[],querySelector:()=>null};
  api.trackers.restoreGuide(app,content);
  content.scrollTop=0;
  t.bindTrackerSearch(app,content);
  assert.equal(content.scrollTop,190);
  api.trackers.restoreGuide(app,content);
  app._focusTab=true;
  content.scrollTop=0;
  t.bindTrackerSearch(app,content);
  assert.equal(content.scrollTop,0);
});

test("2.95 | los metadatos de organización no redibujan las técnicas", async () => {
  apps.clear();
  const actor = all[0];
  t.openTrackerWindow(actor, "guide");
  scans = draws = 0;
  for (const fn of hooks.updateActor) fn(actor, { _id: actor.id, folder: "F", sort: 100 });
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(scans, 0);
  for (const fn of hooks.updateActor) fn(actor, { sort: 200, "system.attributes.hp.value": 9 });
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(draws, 1);
});

test("the JJK panel keeps counters and the native selector owns technique tables", () => {
  assert.ok(hooks.renderActivityChoiceDialog.includes(t.renderTechniqueChoice));
  for (const [tech, name, cls] of [["Blood Manipulation", /Blood Techniques/i, "jjk-tt-blood-manipulation"],
    ["Pachinko Fever", /Idle Death Gamble/i, "jjk-tt-pachinko"]]) {
    const actor = { ...all[0], getFlag: (_, key) => key === "technique" ? tech : undefined, items: [] };
    for (const source of docs.filter(i => i.flags.jjk5e.technique === tech)) {
      const item = structuredClone(source);
      item.actor = actor;
      item.system.activities = new Map(Object.entries(item.system.activities ?? {}).map(([id,a]) => [id,{...a,id}]));
      actor.items.push(item);
    }
    const item = actor.items.find(i => name.test(i.name));
    assert.match(t.choiceTable(item), new RegExp(cls));
    const panel = api.trackers.panelSection(actor);
    assert.doesNotMatch(panel, /jjk-tt-panel|jjk-tt-guide|jjk-tt-fold|jjk-tt-odds/);
    if (tech === "Pachinko Fever") assert.match(panel, /data-tracker="expectation"/);
    actor.isOwner = false;
    assert.equal(t.choiceTable(item), "");
  }
  assert.equal(t.choiceTable({actor:all[0]}), "");
});

test("tracker clicks read the result of the prior write, recover after failure and reject stale permissions",async()=>{
  let value=0, writes=0, fail=true;
  const actor={...all[0],uuid:"Actor.counter",items:[{name:"Idle Death Gamble"}],
    getFlag:(_,k)=>k==="technique"?"Pachinko Fever":{expectation:{value}},
    async update(changes){
      await new Promise(resolve=>setTimeout(resolve,2));
      if (fail) { fail=false; throw Error("rejected"); }
      writes++;
      value=changes["flags.jjk5e.techTrackers.expectation"].value;
    }};
  const add=arg=>t.act(actor,{tracker:"expectation",op:"add",arg});
  const results=await Promise.allSettled([add(10),add(25),add(50)]);
  assert.equal(results[0].status,"rejected");
  assert.equal(value,75);
  const old=game.user, gm={id:"gm",isGM:true,active:true};
  const oldResolve=globalThis.fromUuid;
  try {
    game.user=gm; game.users.activeGM=gm;
    const user={id:"u1",active:true};
    actor.testUserPermission=u=>u===user;
    globalThis.fromUuid=async()=>actor;
    const msg={actorUuid:actor.uuid,tech:"Pachinko Fever",tracker:"expectation",id:"1234567890abcdef",op:"add",arg:10};
    const send=(id,arg=10,u=user)=>t.handleCounterStep({...msg,id,arg},{user:u});
    await Promise.all([send(msg.id),send(msg.id),send("1234567890abcdff",25)]);
    assert.equal(value,110);
    assert.equal(writes,4);
    assert.equal(await send("1234567890abcdfe",999),false);
    assert.equal(await send("1234567890abcdfd",10,{id:"other",active:true}),false);
    assert.equal(writes,4);
  } finally { game.user=old; delete game.users.activeGM; globalThis.fromUuid=oldResolve; }
});

test("copied technique shows only the stored action, no scaling or family controls",()=>{
  const actor=all[0];
  const item={ actor, name:"Stored copy", id:"copied", flags:{jjk5e:{technique:"Pachinko Fever",copied:{uses:2,max:3},ceCosts:{x:2},ceSteps:{x:1}}},
    system:{activities:new Map([["x",{id:"x",name:"Stored action"}]])} };
  const html=t.choiceTable(item);
  assert.match(html,/data-arg="x"/);
  assert.match(html,/2 EM/);
  assert.doesNotMatch(html,/2\+ EM|jjk-choice-counter|jjk-tt-pachinko/);
});

test("10, 20 and 40 actors: 100 queued counter steps per actor, independent state and no dropped writes", async()=>{
  for (const size of [10,20,40]) {
    const actors=Array.from({length:size},(_,i)=>{
      let value=0;
      return {uuid:"Actor.stress"+i,isOwner:true,items:[{name:"Idle Death Gamble"}],
        getFlag:(_,k)=>k==="technique"?"Pachinko Fever":{expectation:{value}},
        async update(patch){await Promise.resolve();value=patch["flags.jjk5e.techTrackers.expectation"].value}};
    });
    const start=performance.now(), memory=process.memoryUsage().heapUsed;
    await Promise.all(actors.flatMap(actor=>Array.from({length:100},()=>t.act(actor,{tracker:"expectation",op:"inc"}))));
    for(const actor of actors)assert.equal(actor.getFlag("jjk5e","techTrackers").expectation.value,100);
    console.log("JJK counter stress",size,"actors",size*100,"updates",Math.round(performance.now()-start),"ms",process.memoryUsage().heapUsed-memory,"heap delta");
  }
});
