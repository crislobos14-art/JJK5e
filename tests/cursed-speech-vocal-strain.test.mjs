import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

let registerTrackers;
globalThis.Hooks = { once: (_name, callback) => { registerTrackers = callback; } };
const trackers = await import("../scripts/jjk-technique-trackers.mjs");
const pack = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8"));
const powerOfWords = pack.documents.find(item => item.name === "Power of Words");
const poolItem = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } },
  system: { uses: { max: "30", spent: 0 } } };

async function setup({ transactionalCE = false, autoSpendCE = true } = {}) {
  const env = createEnv({ settings: { transactionalCE, autoSpendCE } });
  await env.boot();
  for (const key of ["game", "Hooks", "ui", "foundry"]) globalThis[key] = env.context[key];
  registerTrackers();
  const actor = env.addActor({ type: "character", flags: { jjk5e: { technique: "Cursed Speech" } },
    system: { attributes: { hp: { value: 30, max: 30 } }, details: { level: 11 } },
    items: [poolItem, powerOfWords] });
  const item = actor.items.find(item => item.name === powerOfWords.name);
  const activityFor = prefix => {
    const data = Object.values(item.system.activities).find(act => act.name.startsWith(prefix));
    return { ...data, id: data._id, actor, item };
  };
  const [vocal] = trackers.trackersFor(actor);
  const cords = () => trackers.readState(actor, vocal).value;
  const setCords = value => actor.update({ "flags.jjk5e.techTrackers.vocal": { value } });
  const energy = () => env.jjk.poolValue(env.jjk.findPool(actor));
  const postUse = (activity, usage, results) => env.Hooks.run("dnd5e.postUseActivity", activity, usage, results);
  return { env, actor, item, activityFor, cords, setCords, energy, postUse };
}

test("Power of Words strains the vocal cords by the actual local CE debit once", async () => {
  const { env, actor, item, activityFor, cords, energy, postUse } = await setup();
  await item.update({ name: "Poder de las Palabras", "flags.jjk5e.originalName": "Power of Words" });
  const activity = activityFor("Run Away");
  const usage = { scaling: 2 };
  const message = {};
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", activity, usage), false);
  await postUse(activity, usage, { message });
  await postUse(activity, { ...usage }, { message });
  assert.deepEqual([energy(), cords()], [26, 6]);

  await actor.setFlag("jjk5e", "sixEyesNext", true);
  await postUse(activity, { scaling: 1 }, {});
  assert.deepEqual([energy(), cords()], [25.7, 5.7]);
  assert.equal(actor.getFlag("jjk5e", "sixEyesNext"), undefined);
  const free = activityFor("Sleep");
  await item.update({ [`flags.jjk5e.ceCosts.${free.id}`]: 0 });
  await postUse(free, {}, {});
  assert.deepEqual([energy(), cords()], [25.7, 5.7]);
  assert.deepEqual(env.errors, []);
});

test("empty cords block words before consumption, and a rejected payment does not strain them", async () => {
  const { env, activityFor, cords, setCords, energy, postUse } = await setup();
  const activity = activityFor("Run Away");
  await setCords(1);
  await postUse(activity, {}, {});
  assert.deepEqual([energy(), cords()], [28, 0]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}), false);
  assert.deepEqual([energy(), cords()], [28, 0]);

  await setCords(5);
  await postUse(activity, { scaling: 30 }, {});
  assert.deepEqual([energy(), cords()], [28, 5]);
  assert.deepEqual(env.errors, []);
});

test("a committed CE transaction uses the receipt cost, while a refused native use leaves the cords alone", async () => {
  const { env, actor, activityFor, cords, setCords, energy, postUse } = await setup({ transactionalCE: true });
  const activity = activityFor("Plummet");
  env.jjk.CE_ADAPTER_TARGETS.add(`CONFIG.DND5E.activityTypes.${activity.type}.documentClass.prototype.consume`);
  await actor.setFlag("jjk5e", "sixEyesNext", true);
  const usage = { scaling: 1 };
  assert.ok(await env.jjk.consumeWithCE(async () => ({ item: [] }), activity, usage, {}));
  assert.equal(actor.getFlag("jjk5e", "sixEyesNext"), undefined);
  await postUse(activity, usage, {});
  await postUse(activity, usage, {});
  assert.deepEqual([energy(), cords()], [29.3, 9.3]);

  const declined = {};
  assert.equal(await env.jjk.consumeWithCE(async () => false, activity, declined, {}), false);
  await postUse(activity, declined, {});
  assert.equal(cords(), 9.3);
  assert.ok(await env.jjk.reconcileCE(actor, env.jjk.ceLedger(env.jjk.findPool(actor)).at(-1).id, true));
  await setCords(0);
  assert.equal(await env.jjk.consumeWithCE(() => assert.fail("zero cords must refuse before native execution"), activity, {}, {}), false);
  assert.deepEqual([energy(), cords()], [29.3, 0]);
  assert.deepEqual(env.errors, []);
});

test("manual CE mode preserves manual tracking and still blocks words with empty cords", async () => {
  const { env, activityFor, cords, setCords, energy, postUse } = await setup({ autoSpendCE: false });
  const activity = activityFor("Run Away");
  await postUse(activity, { scaling: 2 }, {});
  assert.deepEqual([energy(), cords()], [30, 10]);
  await setCords(0);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}), false);
  assert.deepEqual(env.errors, []);
});

test("losing the voice adds one exhaustion level until the cords are restored", async () => {
  const { env, actor, activityFor, cords, setCords, postUse } = await setup();
  await actor.update({ "system.attributes.exhaustion": 2 });
  await setCords(1);
  await postUse(activityFor("Run Away"), {}, {});
  assert.deepEqual([cords(), actor.system.attributes.exhaustion], [0, 3]);
  await trackers.act(actor, { tracker: "vocal", op: "dec" });
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: false });
  await env.settle();
  assert.deepEqual([cords(), actor.system.attributes.exhaustion], [0, 3]);
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: true });
  await env.settle();
  assert.deepEqual([cords(), actor.system.attributes.exhaustion], [10, 2]);
});

test("manual cord restoration keeps exhaustion that the tracker could not add past the cap", async () => {
  const { actor, cords, setCords } = await setup();
  await actor.update({ "system.attributes.exhaustion": 6 });
  await setCords(1);
  await trackers.act(actor, { tracker: "vocal", op: "dec" });
  assert.deepEqual([cords(), actor.system.attributes.exhaustion], [0, 6]);
  await trackers.act(actor, { tracker: "vocal", op: "full" });
  assert.deepEqual([cords(), actor.system.attributes.exhaustion], [10, 6]);
});
