import test from "node:test";
import assert from "node:assert/strict";
import {abyssPlan,inheritTotality} from "../scripts/jjk5e-summon-engine.mjs";
test("Abyss rejects invalid pools, zero HP, malformed shrinking and proficiency",()=>{
 const a={id:"a",living:true,cr:1,hp:20,ce:3,size:"med"};
 const b={id:"b",living:true,cr:1,alteration:"wings"};
 const opts={count:2,proficiency:3};
 assert.equal(abyssPlan(a,b,opts).cost,3);
 assert.equal(abyssPlan({...a,hp:1},b,opts),null);
 assert.equal(abyssPlan(a,{...b,bonusHP:"2"},opts),null);
 assert.equal(abyssPlan(a,b,{...opts,shrink:"false"}),null);
});
test("Totality reads single save abilities in three formats without copying a CE pool",()=>{
 for(const ability of ["dex",["dex"],new Set(["dex"])]){
  const base={system:{},items:[{name:"Wave",type:"feat",system:{}}]};
  const part={number:1};
  const donor={name:"Nue",system:{abilities:{dex:{value:12}}},items:[
   {name:"Pool",flags:{jjk5e:{cePool:true}}},
   {name:"Wave",type:"feat",system:{activities:{a:{type:"save",save:{ability},damage:{parts:[part]}}}}}]};
  inheritTotality(base,donor,{dex:16});
  assert.equal(base.items.length,2);
  assert.equal(base.items[1].system.activities.a.damage.parts[0].number,3);
  assert.equal(part.number,1);
 }
});
