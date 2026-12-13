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



const names=["Antigravity","Gravity Field","Antigravity Shield","Boosted System","Domain Expansion: Zero Gravity","Auspicious Beast #1: Kaichi","Auspicious Beast #3: Kirin","Auspicious Beast #4: Ryu","Domain Expansion: Auspicious Beasts’ Realm","Bird Strike","Domain Expansion: Black Mahakala","Perfect Cube","Maximum: Midnight Armor","Maximum: Conflagration","Domain Expansion: Fire of the Heart","Light Constructs","Light Techniques","Hyperspeed","Maximum: Light Speed","Dark Vortex (Reversal)","Maximum: Rumination","Infinity","Lapse Blue","Offensive Infinity","Domain Expansion: Unlimited Void","Electric Energy","Lightning Discharge","Mythical Beast Amber Release","Dark Binding","Void Steps","Shadows of Mortality","Domain Expansion: Zero Hour","Divine Dogs","Trial","Totality","Shadow Manipulation","Well’s Unknown Abyss","Domain Expansion: Chimera Shadow Garden","Partial Manifestation","Vengeful Spirit Manifestation","Domain Expansion: True Mutual Love"];
test("41 techniques and utilities resolve their action gates, costs and panel at four levels",async()=>{
 const {actor,j,act}=await setup(...names);
 for(const level of [1,6,11,18]) {
   actor.system.details.level=level;
   for(const name of names) {
     const item=actor.items.find(i=>i.name===name);
     const ids=Object.keys(item.system.activities);
     assert.ok(ids.length,name);
     for(const id of ids) {
       const a=act(name,id);
       const cost=j.activityEnergyProfile(actor,a,{}).cost;
       assert.ok(Number.isFinite(cost)&&cost>=0,name+" "+id);
       j.actionGate(actor,a);
       for(const e of a.effects??[]) assert.ok(item.effects.get(e._id),name);
     }
   }
   assert.ok(j.panelHTML(actor,"combat").length>100);
 }
});
test("Partial Manifestation spends once and caps attacks by turn",async()=>{
 const {actor,act,j,game}=await setup("Partial Manifestation");
 const a=act("Partial Manifestation","Mxbd9ukf5kpkbMqD");
 for(const [level,n] of [[1,1],[6,2],[11,3]]) {
   actor.system.details.level=level;
   game.combat.round++;
   for(let i=0;i<n;i++) {
     assert.ok(j.sixGateV6(actor,a,{}));
     assert.equal(j.activityEnergyProfile(actor,a,{}).cost,i?0:1);
     await j.commitSixV6(actor,a,{});
   }
   assert.equal(j.sixGateV6(actor,a,{}),false);
 }
});
test("Infinity sustained six expires on next turn, disabled Void Steps can be renewed",async()=>{
 const {actor,j,act,game}=await setup("Infinity","Void Steps");
 actor.effects.set("i",{name:"Infinity"});
 await j.commitSixV6(actor,act("Infinity","ZJCylOjU0rD0bJAx"),{});
 const cfg={subject:act("Infinity","nh6GR34DTNeMkjI8"),rolls:[{parts:["1d6"]}]};
 j.infinityRoll237(cfg);
 assert.equal(cfg.rolls[0].parts[0],"6");
 game.combat.round++;
 assert.equal(j.infinity237(actor),false);
 const hide=act("Void Steps","YgXQZUcwA6N7kZuc");
 actor.effects.set("v",{flags:{jjk5e:{voidStepsInvisible:true}}});
 assert.equal(j.sixGateV6(actor,hide,{}),false);
 actor.effects.get("v").disabled=true;
 assert.ok(j.sixGateV6(actor,hide,{}));
});
test("Pachinko waits for the correct turn or the end of the domain",async()=>{
 const {actor,j,game}=await setup();
 actor.effects.set("d",{flags:{jjk5e:{kind:"domain"}}});
 await actor.setFlag("jjk5e","domainState",{openingId:"x"});
 const event={opening:"x",combat:"test",round:1,turn:2,rounds:2};
 game.combat.round=3;
 assert.equal(j.eventReady237(actor,event),false);
 game.combat.turn=2;
 assert.ok(j.eventReady237(actor,event));
 game.combat.round=1;
 actor.effects.clear();
 assert.ok(j.eventReady237(actor,event));
});
