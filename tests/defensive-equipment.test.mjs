import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const equipment = JSON.parse(readFileSync(new URL("../data/jjk5e-equipment.json", import.meta.url), "utf8")).documents;
function weapon(name) {
  const item = structuredClone(equipment.find(i => i.name === name));
  item.system.equipped = true;
  return item;
}
function bonuses(actor) {
  const direct = actor.effects.filter(e => e.flags?.jjk5e?.defensiveWeapon && !e.disabled);
  const fromItems = actor.items.filter(i => i.system.equipped).flatMap(i =>
    i.effects.filter(e => e.flags?.jjk5e?.defensive && e.transfer && !e.disabled));
  return direct.length + fromItems.length;
}

test("Defensive contributes one AC bonus across transferred effects, fallback and re-equips", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ type: "character", items: [weapon("Tonfa"), weapon("War Fan")] });
  const sync = () => env.jjk.syncDefensiveWeapon(actor);
  await env.jjk.syncDefensive(actor);
  await sync();
  assert.equal(bonuses(actor), 1);
  const [first, second] = [...actor.items];
  first.system.equipped = false;
  await sync();
  assert.equal(bonuses(actor), 1);
  second.effects.clear();
  await Promise.all([sync(), sync()]);
  assert.equal(bonuses(actor), 1);
  first.system.equipped = true;
  await sync();
  assert.equal(bonuses(actor), 1);
  first.system.equipped = second.system.equipped = false;
  await sync();
  assert.equal(bonuses(actor), 0);
});

test("flat equipment updates recalculate unarmored feats", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ type: "character", items: [
    { name: "Armor", type: "equipment", system: { equipped: true, type: { value: "light" } } },
    { name: "Curse Enhanced Body", type: "feat", effects: [
      { name: "Unarmored", disabled: false, transfer: true, flags: { jjk5e: { requiresNoArmor: true } } }
    ] }
  ] });
  const [armor, feat] = [...actor.items];
  await env.Hooks.run("updateItem", armor, { "system.equipped": true }, {}, env.game.user.id);
  await env.settle();
  assert.equal([...feat.effects][0].disabled, true);
});
