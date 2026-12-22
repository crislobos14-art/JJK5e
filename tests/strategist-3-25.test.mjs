// 3.25.0: Technique Creativity reaches every technique the character casts, not only the ones stored as spells.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { creativePlan, extendedDuration } from "../scripts/jjk5e-creativity.mjs";

const docs = pack => JSON.parse(readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const feature = docs("class-features").find(d => d.name === "Technique Creativity");
const find = name => docs("techniques").find(d => d.name === name);

async function setup(name, known, { midi = false } = {}) {
  const env = createEnv();
  env.game.modules.get("midi-qol").active = midi;
  await env.boot();
  const actor = env.addActor({ type: "character", items: [
    { name: "Strategist", type: "class", system: { identifier: "strategist", levels: 20 } }, structuredClone(feature), structuredClone(find(name)),
    { type: "feat", name: "Cursed Energy", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "60", spent: 0 } } }],
    flags: { jjk5e: { creativity: known } }, system: { details: { level: 20 }, abilities: { wis: { value: 16 } } } });
  const item = [...actor.items].find(i => i.name === name);
  const act = prefix => {
    const a = Object.values(item.system.activities).find(x => x.name.startsWith(prefix));
    return Object.assign(a, { id: a._id, item, actor });
  };
  return { env, actor, item, act, J: env.jjk };
}

test("A reversal stored as a feat accepts the options its activity allows, at the V.6 price", async () => {
  const { actor, act, J } = await setup("Fine Line", ["careful", "heightened", "quickened", "extended"]);
  const cast = act("Action (4 CE)");
  for (const [key, extra] of [["careful", 1], ["heightened", 3], ["quickened", 2], ["extended", 1]]) {
    assert.equal(J.creativityPlanFor(actor, cast, key)?.cost, extra, key);
    assert.equal(J.activityEnergyProfile(actor, cast, { jjk5eModification: key }).cost, 4 + extra, key);
  }
  assert.equal(J.creativityPlanFor(actor, cast, "twinned"), null, "a cone never targets a single creature");
});

test("Paid reactions and on-hit casts count as casts; free riders and domains do not", () => {
  const state = { active: ["heightened", "careful"] };
  const make = (activation, cost, extra = {}) => {
    const item = { id: "i", type: "spell", flags: { jjk5e: { technique: "X", ceCosts: cost == null ? {} : { a: cost }, ...extra } },
      system: { activities: { a: { id: "a", type: "save", activation: { type: activation } } } } };
    return [{ items: new Map([["i", item]]) }, { id: "a", item }];
  };
  const plan = (...args) => creativePlan(...make(...args), "heightened", state, () => null);
  assert.ok(plan("special", 5));
  assert.ok(plan("reaction", 2));
  assert.ok(plan("action", null), "a free action is still a cast");
  assert.equal(plan("special", null), null);
  assert.equal(plan("special", 0), null);
  assert.equal(plan("special", 20, { domainActivity: "a" }), null);
  assert.equal(plan("minute", 5), null);
});

test("Midi sees a Quickened cast as a bonus action, and a Subtle one without V/S, before its own checks", async () => {
  const { env, actor, item, act } = await setup("Fine Line", ["quickened", "subtle"], { midi: true });
  const owned = act("Action (4 CE)");
  const clone = structuredClone({ system: item.system, flags: item.flags, type: item.type });
  Object.assign(clone, { id: item.id, actor });
  const activity = Object.assign(structuredClone({ ...owned, item: undefined, actor: undefined }), { item: clone, actor });
  for (const doc of [clone, activity]) doc.updateSource = changes => {
    for (const [k, v] of Object.entries(changes)) env.context.foundry.utils.setProperty(doc, k, v);
  };
  await env.Hooks.run("midi-qol.preTargeting", { activity, config: {} });
  assert.equal(activity.activation.type, "action", "an unmodified cast is untouched");
  await env.Hooks.run("midi-qol.preTargeting", { activity, config: { jjk5eModification: "quickened" } });
  assert.equal(activity.activation.type, "bonus");
  assert.equal(owned.activation.type, "action", "the sheet keeps the original");
  assert.deepEqual(env.errors, []);
});

test("Without Midi, an effect applied from the card of an Extended cast lasts twice as long, once", async () => {
  const plan = { key: "extended", value: 2, units: "minute", original: 1 };
  assert.deepEqual(extendedDuration({ rounds: 10 }, plan), { "duration.rounds": 20 });
  assert.deepEqual(extendedDuration({ value: 60, units: "seconds" }, plan), { "duration.value": 120 });
  assert.deepEqual(extendedDuration({ value: 1, units: "rounds" }, plan), {});
  assert.deepEqual(extendedDuration({ rounds: 10 }, { key: "distant" }), {});
  const { env } = await setup("Fine Line", ["extended"]);
  env.game.messages = new Map([["card", { flags: { jjk5e: { creativeCast: plan } } }]]);
  const effect = { duration: { value: 60, units: "seconds" }, flags: {}, statuses: new Set(), system: { origin: { message: "ChatMessage.card" } },
    updateSource(changes) { for (const [k, v] of Object.entries(changes)) env.context.foundry.utils.setProperty(this, k, v); } };
  await env.Hooks.run("preCreateActiveEffect", effect, {}, {}, "gm");
  assert.equal(effect.duration.value, 120);
  await env.Hooks.run("preCreateActiveEffect", effect, {}, {}, "gm");
  assert.equal(effect.duration.value, 120);
});

test("The dialog chooses the creatures: Careful can protect the caster, Heightened and Twinned cannot pick it", async () => {
  const { env, actor, act, J } = await setup("Fine Line", ["careful", "heightened"]);
  const [a, b] = ["A", "B"].map(name => env.addActor({ name, type: "npc" }));
  const token = (id, who) => ({ id, name: who.name, actor: who, document: { hidden: false }, visible: true });
  const mine = token("t0", actor);
  const tokens = [mine, token("t1", a), token("t2", b)];
  actor.getActiveTokens = () => [mine];
  env.context.canvas = { tokens: { placeables: tokens } };
  env.game.user.targets = new Set();
  const cast = act("Action (4 CE)");
  env.prompts.push(["t0", "t1"]);
  assert.deepEqual([...(await J.chooseCreativeTargets(actor, cast, "careful")).jjk5eCreativeTargets], [actor.uuid, a.uuid]);
  env.prompts.push(["t0"]);
  assert.equal(await J.chooseCreativeTargets(actor, cast, "heightened"), null);
  env.prompts.push(["t2"]);
  assert.deepEqual([...(await J.chooseCreativeTargets(actor, cast, "heightened")).jjk5eCreativeTargets], [b.uuid]);
  env.prompts.push(null);
  assert.equal(await J.chooseCreativeTargets(actor, cast, "careful"), null, "closing the dialog cancels the cast");
  env.game.user.targets = new Set([tokens[1]]);
  assert.deepEqual({ ...(await J.chooseCreativeTargets(actor, cast, "heightened")) }, {}, "one marked target needs no question");
  assert.deepEqual({ ...(await J.chooseCreativeTargets(actor, cast, "quickened")) }, {});
});

test("V.6: Scout, Strategist, Shikigami User and Support Specialist are proficient with handguns", () => {
  const grants = name => Object.values(docs("classes").find(d => d.name === name).system.advancement)
    .filter(a => a.type === "Trait").flatMap(a => a.configuration.grants);
  for (const name of ["Scout", "Strategist", "Shikigami User", "Support Specialist"]) assert.ok(grants(name).includes("weapon:mar:handgun"), name);
  for (const key of ["dagger", "dart", "sling", "quarterstaff"]) assert.ok(grants("Strategist").includes("weapon:sim:" + key), key);
});
