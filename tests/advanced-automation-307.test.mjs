import test from "node:test";
import assert from "node:assert/strict";
import {createEnv} from "./harness/foundry-mock.mjs";

test("Blood Bags redirect native payment only on opt-in and sufficient balance",async()=>{
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({type:"character",name:"Blood",system:{attributes:{hp:{value:12,max:12}}}});
  await actor.setFlag("jjk5e","techTrackers",{bags:{value:2}});
  const activity={actor,id:"F4wHJtXWhPY2U4aV",item:{flags:{jjk5e:{technique:"Blood Manipulation"}}},
    consumption:{targets:[{type:"attribute",target:"attributes.hp.value"}]}};
  const pay=updates=>env.Hooks.callAll("dnd5e.activityConsumption",activity,{}, {}, {actor:updates});
  const key="system.attributes.hp.value", bags="flags.jjk5e.techTrackers.bags.value";
  const off={[key]:10};
  pay(off);
  assert.deepEqual(off,{[key]:10});
  await actor.setFlag("jjk5e","payBloodBags",true);
  const short={[key]:9};
  pay(short);
  assert.deepEqual(short,{[key]:9});
  const on={[key]:10};
  pay(on); pay(on);
  assert.equal(on[key],12);
  assert.equal(on[bags],0);
  const nested={system:{attributes:{hp:{value:11}}}};
  pay(nested);
  assert.equal(nested.system.attributes.hp.value,12);
  assert.equal(nested[bags],1);
  assert.equal(actor.getFlag("jjk5e","techTrackers").bags.value,2);
});

test("Convergence requires a different turn to double the charge",async()=>{
  const env=createEnv();
  await env.boot();
  const actor=env.addActor({type:"character",name:"Convergence"});
  env.game.combat={id:"battle",started:true,round:1,turn:0,combatant:{actor,id:"a"}};
  const activity={actor,id:"qNvp8X1IeGQJn56M",item:{flags:{jjk5e:{technique:"Blood Manipulation"}}}};
  const charge=async()=>{
    env.Hooks.callAll("dnd5e.postUseActivity",activity,{},{});
    await env.settle();
    return actor.getFlag("jjk5e","convergence").n;
  };
  assert.equal(await charge(),1);
  assert.equal(await charge(),1);
  env.game.combat.round++;
  assert.equal(await charge(),2);
});

test("Partial Manifestation uses the V.6 attack limits",async()=>{
  const env=createEnv();
  await env.boot();
  for (const [level,max] of [[1,1],[5,1],[6,2],[10,2],[11,3]]) {
    const actor=env.addActor({type:"character",name:"Spirit "+level,system:{details:{level}}});
    assert.equal(env.game.modules.get("jjk5e").api.techniqueClaws(actor).max,max);
  }
});
