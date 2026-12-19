import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { previewStats,previewFormula,areaLabel,adjacentStep } from "../scripts/jjk-technique-preview.mjs";
import { TECHNIQUE_PANELS,techniquePanel,hasTechniqueTable } from "../scripts/jjk-technique-panels.mjs";
globalThis.game={i18n:{lang:"es"},modules:new Map(),user:{id:"test"},settings:{get:()=>false},time:{worldTime:0}};
const docs=JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json",import.meta.url),"utf8")).documents;
const data={details:{level:11},abilities:{wis:{mod:3},cha:{mod:5},con:{mod:2}},jjk:{cemod:5,cedc:17},mod:5,prof:4,skills:{slt:{total:6}}};
const actions=new Map();
for (const item of docs) for (const [id,a] of Object.entries(item.system.activities??{})) actions.set(id,{...a,id,item});
const show=(id,n,ctx={})=>previewStats(actions.get(id),n,"",{data,...ctx});
test("scaling tokens distinguish selected value and extra steps without rolling",()=>{
  assert.equal(previewFormula("(5 + 3 * @scaling.increase)d8",2,data),"11d8");
  assert.equal(previewFormula("(@prof + @scaling)d10",2,data),"7d10");
  assert.equal(previewFormula("(max(@abilities.wis.mod, @abilities.cha.mod))d10",3,data),"5d10");
  assert.equal(previewFormula("10 * @scaling",2,data),"30");
  assert.equal(previewFormula("@unknown + 1",2,data),"@unknown + 1");
  assert.equal(previewFormula("1/0",2,data),"1/0");
  assert.equal(previewFormula("globalThis.sideEffect()",0,data),"globalThis.sideEffect()");
});
test("healing, temporary HP, formula bonuses and extra dice",()=>{
  const part={bonus:"5",types:["temphp"],scaling:{mode:"whole",formula:"5"}};
  assert.equal(previewStats({healing:part},3),"PV temporales 20");
  assert.equal(previewStats({damage:{parts:[{custom:{enabled:true,formula:"(2 + @prof)d8"},scaling:{mode:"whole",formula:"3d8"}}]}},2,"",{data}),"12d8");
  assert.equal(previewStats({healing:{number:1,denomination:8,scaling:{number:2}}},3),"Curación 7d8");
});
test("Light techniques use level tiers, not discounted CE",()=>{
  for (const [level,dice] of [[3,3],[6,7],[11,12],[18,16]]) assert.match(show("DoKKYxnV31QiXUSk",2,{level}),new RegExp("^"+dice+"d10"));
});
test("radii, movement, DC, HP and special quantities are computed without spending",()=>{
  assert.match(show("0XCLedJf9yzGwtvr",2),/15 ft/);
  assert.match(show("5B8fy04xt5snjVur",0),/25 ft/);
  assert.match(show("B59JyS0jgQ8whyQG",2),/30 ft/);
  assert.match(show("wVNUhJj3IichuJs5",2),/PV del constructo 33/);
  assert.match(show("2k2T3rPBNDGM0Tcw",3,{targets:3}),/CD 18/);
  assert.match(show("JwvU7XUNyvApOkhe",4),/50 ft/);
  assert.match(show("dcQm0JQlx7Bps7r8",3),/4d8/);
});
test("every scalable entry has a stable non-mutating preview at several levels",()=>{
  const before=JSON.stringify(docs);
  let count=0;
  for (const [id,a] of actions) {
    if (!a.item.flags.jjk5e.ceSteps?.[id]) continue;
    count++;
    for (const level of [1,6,11,18]) for (const n of [0,1,3]) {
      const text=show(id,n,{level,data:{...data,details:{level}}});
      assert.ok(text && !/NaN|Infinity|undefined|@scaling|@details|@abilities|@jjk|@prof|@mod|@skills/.test(text),id+" "+text);
    }
  }
  assert.ok(count>=115);
  assert.equal(JSON.stringify(docs),before);
});
test("each shipped technique has a table built from its own features",()=>{
  const names=new Set(docs.map(d=>d.flags.jjk5e.technique).filter(Boolean));
  assert.ok(names.size>=81);
  for (const tech of names) {
    const items=docs.filter(d=>d.flags.jjk5e.technique===tech).map(d=>({...d,system:{...d.system,activities:new Map(Object.keys(d.system.activities??{}).map(id=>[id,actions.get(id)]))}}));
    const actor={items,effects:[],isOwner:true,system:{...data,attributes:{prof:4,hp:{max:70}}},getFlag:(_,k)=>k==="technique"?tech:undefined};
    assert.equal(typeof TECHNIQUE_PANELS[tech],"function",tech);
    assert.ok(hasTechniqueTable(actor),tech);
    const panel=techniquePanel(actor);
    assert.ok(panel.length>80 && !/NaN|\[object Object\]/.test(panel),tech);
    assert.doesNotMatch(panel,/class="jjk-tt-guide"/);
  }
});
test("Rain of Light names use the displayed template at level 8 and reduced output",()=>{
  const ctx={data:{details:{level:8}}};
  const rain=actions.get("DoKKYxnV31QiXUSk"), cone=actions.get("OtKbgunrTjifi2uE");
  assert.equal(areaLabel(rain,"radio de 10 pies",ctx),"radio de 15 pies");
  assert.equal(areaLabel(cone,"15-ft cone",ctx),"30-ft cone");
  assert.equal(areaLabel(rain,"radio de 10 pies",{...ctx,distance:()=>10}),"radio de 10 pies");
});
test("extra steps preview quantities and non-damage benefits for utility actions",()=>{
  assert.match(show("UDfkfCSGbLDQ98xX",2),/aturdir \+50/);
  assert.match(show("UNgkJB1hNYCx1HyF",3),/3 refuerzos/);
  assert.match(show("suUDV5DHvN6DKUim",1),/6 refuerzos/);
  assert.match(show("3drv7wD2oocnfAsX",2),/\+15 de daño/);
  assert.match(show("AnnihilateAction",2),/VD 5–6/);
  assert.match(show("gFS3FTelaA2euILe",5),/Enorme/);
  assert.match(show("BbMsDIlRoSMylz1C",2),/3 turnos/);
});
test("discrete sizes and grades skip unavailable costs and respect lower output limits",()=>{
  const grade="oDmto0UToZTftTUX";
  assert.equal(adjacentStep(grade,1,1),3);
  assert.equal(adjacentStep(grade,3,1,5),3);
  assert.equal(adjacentStep(grade,7,-1),3);
  assert.equal(adjacentStep("gFS3FTelaA2euILe",5,1),9);
  assert.equal(adjacentStep("Ax6kkdh9ljdOKEzP",0,1),2);
  assert.match(show("Yvnov7vqStqVLRed",3),/VD o nivel 6–7/);
});
