import test from "node:test";
import assert from "node:assert/strict";
import { combatRows, useCombatActivity } from "../scripts/sealed-ink-combat.mjs";
import { spellbookSections } from "../scripts/sealed-ink-workspace.mjs";
import { spellDetails, techniqueShortcuts } from "../scripts/jjk-spellbook.mjs";

test("Hidden reversals disappear from all panels and stale shortcuts cannot spend CE", async () => {
  let uses = 0;
  const act = { id:"cast", use(){ uses++; return true; } };
  const spell = { id:"s", name:"Reverse", type:"spell", flags:{jjk5e:{technique:"T",reversal:true}},
    system:{activities:{cast:act}} };
  const actor = {isOwner:true, items:[spell]};
  const api = {combatInteractionActivity:()=>({allowed:true,direct:true})};
  const [row] = techniqueShortcuts(actor,api);
  assert.equal(await useCombatActivity(actor,api,row),true);
  spell.isHidden = true;
  assert.deepEqual(combatRows(actor,api),[]);
  assert.deepEqual(techniqueShortcuts(actor,api,[spell]),[]);
  assert.equal(spellbookSections(actor,api),null);
  assert.equal(await useCombatActivity(actor,api,row),false);
  actor.items = [];
  assert.equal(await useCombatActivity(actor,api,row),false);
  assert.equal(uses,1);
});

test("Save labels stay whole for string and Set data, passives never acquire a Use button", () => {
  const spell = {id:"p", type:"spell", name:"Passive", system:{}, flags:{jjk5e:{technique:"T"}}};
  for (const ability of ["dex",new Set(["dex"]),["dex"]])
    assert.deepEqual(spellDetails(spell,{save:{ability}}).saves,["dex"]);
  const [row] = techniqueShortcuts({isOwner:true,items:[spell]}, {});
  assert.equal(row.kind,"passive");
  assert.equal(row.direct,false);
});
