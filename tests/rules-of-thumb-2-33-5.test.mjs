// 2.33.5: Rules of Thumb and Optional Rules of V.6 checked against the manual.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
const envs = [];
test.afterEach(() => { for (const env of envs.splice(0)) assert.deepEqual(env.errors.map((e) => e.stack ?? String(e)), []); });

async function setup(rules = {}, items = [POOL]) {
  const env = createEnv({ settings: { optionalRules: rules } });
  envs.push(env);
  await env.boot();
  const actor = env.addActor({ name: "Toji", type: "character", items, system: { abilities: { wis: { value: 14 } }, attributes: { prof: 3 },
    skills: { prc: { total: 5 } } } });
  return { env, actor, J: env.jjk };
}
const fx = (actor, kind) => actor.effects.find((e) => e.flags?.jjk5e?.kind === kind);

test("Tough Trials: the GM applies any of the four increases, not all of them", async () => {
  const { env, J } = await setup({ toughTrials: true });
  const shiki = env.addActor({ name: "Nue", type: "npc", system: { details: { cr: 4 }, attributes: { hp: { value: 20, max: 20 } },
    abilities: { str: { value: 12 }, dex: { value: 16 }, con: { value: 14 } } } });
  env.game.user.targets = new Set([{ actor: shiki }]);
  env.prompts.push({ hp: false, dmg: true, dc: false, abilities: ["str", "dex", "con"] });
  await J.toughTrial(null);
  const keys = fx(shiki, "toughTrial").changes.map((c) => c.key);
  assert.ok(!keys.includes("system.attributes.hp.max"));
  assert.ok(!keys.includes("system.bonuses.spell.dc"));
  assert.ok(keys.includes("system.bonuses.mwak.damage"));
  assert.equal(keys.filter((k) => /abilities/.test(k)).length, 3);
  assert.equal(shiki.system.attributes.hp.value, 20, "no extra hit points");
  await J.toughTrial(null);
  env.prompts.push({ hp: false, dmg: false, dc: false, abilities: ["str", "dex", "con", "int"] });
  assert.equal(await J.toughTrial(null), false, "more than three abilities is refused");
  assert.equal(fx(shiki, "toughTrial"), undefined);
});

test("Six Eyes Dependency: Infinity costs 3 CE; its 2-CE sustain with automatic 6s costs 4", async () => {
  const { actor, J } = await setup({ sixEyesDependency: true });
  const item = { name: "Infinity", actor, flags: { jjk5e: { technique: "Limitless", ceCosts: { a1: 1, a2: 2 } } } };
  assert.equal(J.activityCost({ id: "a1", name: "Activate", actor, item }), 3);
  assert.equal(J.activityCost({ id: "a2", name: "Sustain", actor, item }), 4);
});

test("RCT Weakness: generated curses and Cursed Spirit NPCs count as cursed spirits; shikigami do not", async () => {
  const { env, J } = await setup();
  assert.equal(J.isCursedSpiritBeing(env.addActor({ name: "Curse", type: "npc", flags: { jjk5e: { curse: { grade: "3" } } } })), true);
  assert.equal(J.isCursedSpiritBeing(env.addActor({ name: "Rika", type: "npc", system: { details: { type: { value: "undead", custom: "Vengeful Spirit" } } } })), true);
  assert.equal(J.isCursedSpiritBeing(env.addActor({ name: "Nue", type: "npc", system: { details: { type: { value: "monstrosity", custom: "Shikigami" } } } })), false);
});

test("Heavenly Restriction senses a known curse with Perception against DC 18 − CR", async () => {
  const { env, actor, J } = await setup();
  const curse = env.addActor({ name: "Fly Head", type: "npc", system: { details: { cr: 6 } } });
  env.game.user.targets = new Set([{ actor: curse }]);
  env.dice.push(7); // 7 + 5 = 12 ≥ 12
  assert.equal(await J.senseCurse(actor), true);
  env.dice.push(6); // 11 < 12
  assert.equal(await J.senseCurse(actor), false);
});

test("Fall Collision: DC 15 +2 per size larger; a failed save splits the fall damage", async () => {
  const { env, J } = await setup();
  assert.equal(J.fallCollisionDC("med", "med"), 15);
  assert.equal(J.fallCollisionDC("huge", "med"), 19);
  assert.equal(J.fallCollisionDC("sm", "med"), 15);
  const hit = (a) => { a.applyDamage = async (d) => { a.taken = (a.taken ?? 0) + d[0].value; }; a.toggleStatusEffect = async () => {}; return a; };
  const faller = hit(env.addActor({ name: "Todo", system: { traits: { size: "med" }, attributes: { hp: { value: 50, max: 50 } } } }));
  const below = hit(env.addActor({ name: "Curse", type: "npc", system: { traits: { size: "med" }, attributes: { hp: { value: 50, max: 50 } }, abilities: { dex: { mod: 0 } } } }));
  env.dice.push(2); // the save: 2 < 15
  const total = await J.fallDamage(faller, 40, { onto: below });
  assert.equal(faller.taken + below.taken, total);
  assert.equal(faller.taken, Math.ceil(total / 2));
});
