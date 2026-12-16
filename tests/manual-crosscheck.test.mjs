// 2.80.2 · cross-check of the module against JJK 5e V.6, Creeps and Curses V.3.1 and CT Reversals.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const pack = name => JSON.parse(readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url), "utf8")).documents;
const techniques = pack("techniques");

test("Creeps and Curses' +3 Cursed Weapon completes the cursed weapon series", () => {
  const equipment = pack("equipment");
  const series = ["Basic Cursed Weapon", "+1 Cursed Weapon", "+2 Cursed Weapon", "+3 Cursed Weapon"].map(name => equipment.find(item => item.name === name));
  assert.ok(series.every(Boolean));
  const weapon = series[3];
  assert.equal(weapon.flags.jjk5e.grade, "1st Grade");
  assert.equal(weapon.folder, "TBXVbdCh1Kxu8AKz", "Creeps and Curses tools › 1st Grade");
  assert.match(weapon.system.description.value, /\+3 bonus to attack and damage rolls/);
  assert.equal(weapon.system.source.book, "Creeps and Curses V.3.1");
  assert.equal(weapon.img, "modules/jjk5e/icons/items/3-cursed-weapon.svg");
  const src = JSON.parse(readFileSync(new URL("../src/packs/jjk5e-equipment/3-cursed-weapon_Jjk3CursedWeapon.json", import.meta.url), "utf8"));
  assert.equal(src.flags.jjk5e.rev, weapon.flags.jjk5e.rev);
});

for (const [name, effectName] of [["Maximum: Granita Lusso", "Technique Burnout (Granita Lusso)"], ["Projection", "Frame missed"]]) {
  test(`${effectName} lasts until the end of your next turn`, async () => {
    const env = createEnv();
    await env.boot();
    const source = techniques.find(item => item.name === name);
    const template = source.effects.find(effect => effect.name === effectName);
    assert.equal(template.flags.dae, undefined, "no DAE expiry at the end of the current turn");
    assert.equal(template.flags.jjk5e.originTurnEnd, true);
    const actor = env.addActor({ items: [structuredClone(source)] });
    const rival = env.addActor();
    const item = actor.items.find(owned => owned.name === name);
    const combat = { id: "next", started: true, round: 2, turn: 0, turns: [{ actor }, { actor: rival }], combatants: [{ actor }, { actor: rival }] };
    env.game.combat = combat;
    // Applied to yourself, on your own turn.
    const draft = { ...structuredClone(template), origin: item.uuid, parent: actor,
      updateSource(updates) { this.flags.jjk5e.originTurnEnd = updates["flags.jjk5e.originTurnEnd"]; } };
    env.jjk.resolveOverTimeDC(draft, draft);
    const { parent: _parent, updateSource: _update, ...data } = draft;
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
    const step = async (round, turn) => { Object.assign(combat, { round, turn }); await env.Hooks.run("updateCombat", combat, { round, turn }); };
    await step(2, 1);
    assert.equal(actor.effects.has(effect.id), true, "survives the end of the turn it was applied in");
    await step(3, 0);
    assert.equal(actor.effects.has(effect.id), true, "still active during your next turn");
    await step(3, 1);
    assert.equal(actor.effects.has(effect.id), false, "ends when your next turn is over");
    assert.deepEqual(env.errors, []);
  });
}
