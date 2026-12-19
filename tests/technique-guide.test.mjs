import assert from "node:assert/strict";
import test from "node:test";
import { categories, previewCost, previewStats, moveFavorite, rememberUse } from "../scripts/jjk-technique-guide.mjs";
globalThis.game={i18n:{lang:"es"},world:{id:"w"},user:{id:"p"}};
test("reaction, domain and reversal can share a tabbed activity",()=>{
  assert.deepEqual(categories({type:"attack",activation:{type:"reaction"},item:{flags:{jjk5e:{domain:true,reversal:true}}}}),
    ["all","reverse","domain","combat","defense"]);
});
test("no invented CE for unmanaged activities, zero and deficits stay visible",()=>{
  assert.equal(previewCost(null,10),"");
  assert.equal(previewCost(0,18),"0 EM → 18");
  assert.equal(previewCost(5,3),"5 EM → -2");
});
test("whole dice scale without altering source data",()=>{
  const a={damage:{parts:[{number:2,denomination:8,scaling:{mode:"whole",number:2}}]},target:{template:{type:"cone",size:15,units:"ft"}}};
  assert.equal(previewStats(a,3,"60 ft"),"8d8 · 60 ft · cone 15 ft");
  assert.equal(a.damage.parts[0].number,2);
});
test("reordering favorites is stable and does not duplicate",()=>{
  assert.deepEqual(moveFavorite(["a","b","c"],"c","a"),["c","a","b"]);
});
test("five distinct recent activities per actor and player, never for observers",()=>{
  const map=new Map();
  globalThis.localStorage={setItem:(k,v)=>map.set(k,JSON.parse(v)),getItem:()=>null};
  const actor={uuid:"Actor.a",isOwner:true};
  const use=id=>rememberUse({id,item:{actor,flags:{jjk5e:{technique:"Dark and Light"}}}});
  for (const id of "abcdefd") use(id);
  assert.deepEqual([...map.values()][0].history,["d","f","e","c","b"]);
  actor.uuid="Actor.b"; use("x");
  game.user.id="p2"; use("y");
  actor.isOwner=false; use("z");
  assert.deepEqual([...map.values()].slice(1).map(v=>v.history),[["x"],["y"]]);
});
test("live effects are escaped, disabled effects and foreign origins are excluded",async()=>{
  const {techniquePanel}=await import("../scripts/jjk-technique-panels.mjs");
  const actor={items:[{uuid:"Item.1",flags:{jjk5e:{technique:"Dark and Light"}}}],
    effects:[{name:"<Light>",origin:"Item.1",duration:{label:"8 rounds"}},{name:"disabled",origin:"Item.1",disabled:true},{name:"foreign",origin:"Item.10"}]};
  const html=techniquePanel(actor);
  assert.match(html,/&lt;Light&gt; · 8 rounds/);
  assert.doesNotMatch(html,/disabled|foreign/);
});
test("Spanish quick guide covers every Dark and Light activity by stable ID",async()=>{
  const {readFileSync}=await import("node:fs");
  const {guideSpanish}=await import("../scripts/jjk-technique-guide.mjs");
  const docs=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url),"utf8")).documents;
  for (const item of docs.filter(d=>d.flags.jjk5e.technique==="Dark and Light")) {
    for (const id of Object.keys(item.system.activities??{})) assert.ok(guideSpanish[item._id].activities[id],id);
  }
});
