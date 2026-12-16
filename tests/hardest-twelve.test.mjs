// 2.80.0 · review of the twelve hardest techniques against their manual text.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const { documents } = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8"));
const technique = (name, root) => documents.find(item => item.name === name && (!root || item.flags.jjk5e.technique === root));
const scaleMax = (item, id) => item.system.activities[id].consumption.scaling.max;

async function evaluate(env, formula, actor) {
  return (await new env.context.Roll(formula, actor.getRollData()).evaluate()).total;
}

test("Summon Dispelling keeps the summon inverted until the end of the caster's next turn", async () => {
  const env = createEnv();
  await env.boot();
  const light = technique("Light Manipulation", "Ten Shadows");
  const source = light.effects.find(effect => effect.name === "Summon inverted");
  assert.equal(source.flags.dae, undefined, "no DAE expiry at the end of the current turn");
  assert.equal(source.flags.jjk5e.originTurnEnd, true);
  assert.deepEqual(source.statuses, ["incapacitated"]);
  const caster = env.addActor({ name: "Megumi", items: [structuredClone(light)] });
  const summon = env.addActor({ name: "Rival summon" });
  const item = caster.items.find(owned => owned.name === light.name);
  const combat = { id: "dispel", started: true, round: 3, turn: 0, turns: [{ actor: caster }, { actor: summon }],
    combatants: [{ actor: caster }, { actor: summon }] };
  env.game.combat = combat;
  // Applied on the caster's own turn (a bonus action).
  const draft = { ...structuredClone(source), origin: item.uuid, parent: summon,
    updateSource(updates) { this.flags.jjk5e.originTurnEnd = updates["flags.jjk5e.originTurnEnd"]; } };
  env.jjk.resolveOverTimeDC(draft, draft);
  assert.deepEqual({ ...draft.flags.jjk5e.originTurnEnd }, { combatId: "dispel", round: 4, turn: 0 });
  const { parent: _parent, updateSource: _update, ...data } = draft;
  const [effect] = await summon.createEmbeddedDocuments("ActiveEffect", [data]);
  const step = async (round, turn) => {
    Object.assign(combat, { round, turn });
    await env.Hooks.run("updateCombat", combat, { round, turn });
  };
  await step(3, 1);
  assert.equal(summon.effects.has(effect.id), true, "still inverted on the summoner's turn");
  await step(4, 0);
  assert.equal(summon.effects.has(effect.id), true, "still inverted during the caster's next turn");
  await step(4, 1);
  assert.equal(summon.effects.has(effect.id), false, "ends once the caster's next turn is over");
  assert.deepEqual(env.errors, []);
});

test("Laser Light Techniques and Lasting Field allow additional CE up to the CE modifier", async () => {
  const env = createEnv();
  await env.boot();
  const lights = technique("Light Techniques", "Dark and Light");
  const field = technique("Antigravity", "Antigravity System");
  const actor = (level) => env.addActor({ system: { details: { level }, abilities: { wis: { value: 18 }, cha: { value: 10 } } } });
  // dnd5e's scaling max is the highest scaling value (1 = base cost): 1 + modifier extra CE.
  for (const id of ["DoKKYxnV31QiXUSk", "dVjIsbJKfQ0R0yOC", "OtKbgunrTjifi2uE"]) {
    assert.equal(await evaluate(env, scaleMax(lights, id), actor(5)), 1, "no Laser Light before 6th level");
    assert.equal(await evaluate(env, scaleMax(lights, id), actor(6)), 5, "+4 CE with a +4 modifier");
  }
  assert.equal(await evaluate(env, scaleMax(field, "MMpYKCffDsrJ2Qfk"), actor(10)), 1, "no Lasting Field before 11th level");
  assert.equal(await evaluate(env, scaleMax(field, "MMpYKCffDsrJ2Qfk"), actor(11)), 5);
});

test("Lightning Armor reduces damage by the chosen CE ability modifier", async () => {
  const env = createEnv();
  await env.boot();
  const amber = technique("Mythical Beast Amber Release", "Mythical Beast Amber");
  const values = amber.effects.flatMap(effect => effect.changes.filter(change => change.key === "flags.midi-qol.DR.all"));
  assert.equal(values.length, 3, "stages 3, 4 and 5");
  const actor = env.addActor({ flags: { jjk5e: { ceAbility: "wis" } }, system: { abilities: { wis: { value: 14 }, cha: { value: 20 } } } });
  for (const change of values) assert.equal(await evaluate(env, change.value, actor), 2);
});

test("Face of Wisdom lasts two minutes in and out of combat", () => {
  const wisdom = technique("Face of Wisdom", "Faceless God");
  const effect = wisdom.effects.find(entry => entry.flags.jjk5e.faceOfWisdom);
  assert.deepEqual(effect.duration, { rounds: 20, seconds: 120 });
});
