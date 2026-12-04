import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

let registerTrackers;
globalThis.Hooks = { once: (_name, callback) => { registerTrackers = callback; } };
const trackers = await import("../scripts/jjk-technique-trackers.mjs");
const pack = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8"));
const powerOfWords = pack.documents.find(item => item.name === "Power of Words");
const healingPool = JSON.parse(fs.readFileSync(new URL("../src/packs/jjk5e-class-features/reverse-cursed-technique-healing-pool_SOknojCOGZUNpqj8.json", import.meta.url), "utf8"));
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

async function applyHealing(env, actor, hp, options = {}) {
  const updates = { "system.attributes.hp.value": hp };
  const amount = Number(actor.system.attributes.hp.value) - hp;
  assert.equal(env.Hooks.call("dnd5e.preApplyDamage", actor, amount, updates, options), true);
  await actor.update(updates, options);
  await env.settle();
}

test("the native healing card restores the voice only with Reverse Cursed Technique at zero", async () => {
  const { env, actor, cords, setCords } = await setup();
  const healer = env.addActor({ name: "Healer", items: [healingPool] });
  const rct = healer.items.get(healingPool._id);
  await rct.update({ name: "Reserva de curación", "flags.jjk5e.originalName": healingPool.name });
  await actor.update({ "system.attributes.hp.value": 10, "system.attributes.exhaustion": 2 });
  await setCords(1);
  await trackers.act(actor, { tracker: "vocal", op: "dec" });

  await applyHealing(env, actor, 14);
  assert.deepEqual([actor.system.attributes.hp.value, cords(), actor.system.attributes.exhaustion], [14, 0, 3]);
  await applyHealing(env, actor, 20, { originatingMessage: { getAssociatedActivity: () => ({ item: rct }) } });
  assert.deepEqual([actor.system.attributes.hp.value, cords(), actor.system.attributes.exhaustion], [20, 6, 2]);
  await applyHealing(env, actor, 30);
  assert.equal(cords(), 10, "ordinary healing also restores active cords up to their max");
  assert.deepEqual(env.errors, []);
});

test("Midi carries the actual healing item's UUID to the GM without treating other heals as RCT", async () => {
  const { env, actor, cords, setCords } = await setup();
  const healer = env.addActor({ items: [healingPool] });
  const rct = healer.items.get(healingPool._id);
  await actor.update({ "system.attributes.hp.value": 10 });
  await setCords(0);
  const damageItem = { calcDamageOptions: { midi: { sourceActorUuid: healer.uuid } } };
  await env.Hooks.run("midi-qol.preTargetDamageApplication", { actor }, { item: { name: "Cure Wounds" }, damageItem });
  await applyHealing(env, actor, 12, structuredClone(damageItem.calcDamageOptions));
  assert.equal(cords(), 0);

  await env.Hooks.run("midi-qol.preTargetDamageApplication", { actor }, { item: rct, damageItem });
  assert.equal(damageItem.calcDamageOptions.midi.jjk5eHealingItemUuid, rct.uuid);
  const options = structuredClone(damageItem.calcDamageOptions);
  await applyHealing(env, actor, 16, { ...options, midiUndo: true });
  assert.equal(cords(), 0);
  await applyHealing(env, actor, 20, options);
  assert.equal(cords(), 4);
  assert.deepEqual(env.errors, []);
});

test("native self-healing preserves its source when there is no Apply button click", async () => {
  const { env, actor, cords, setCords } = await setup();
  env.game.modules.get("midi-qol").active = false;
  const [item] = await actor.createEmbeddedDocuments("Item", [healingPool]);
  const heal = Object.values(item.system.activities).find(entry => entry.target?.affects?.type === "self");
  await actor.update({ "system.attributes.hp.value": 10 });
  await setCords(0);
  actor.applyDamage = async ([damage], options) => {
    assert.equal(damage.type, "healing");
    await applyHealing(env, actor, 10 + damage.value, options);
  };
  await env.Hooks.run("dnd5e.rollDamageV2", [{ total: 10 }], { subject: { ...heal, item, actor } });
  await env.settle();
  assert.deepEqual([actor.system.attributes.hp.value, cords()], [20, 10]);
  assert.deepEqual(env.errors, []);
});

test("when a rule blocks HP recovery, the same healing cannot restore the voice", async () => {
  const { env, actor, cords, setCords } = await setup();
  const healer = env.addActor({ items: [healingPool] });
  const rct = healer.items.get(healingPool._id);
  await actor.update({ "system.attributes.hp.value": 10 });
  await setCords(0);
  await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Mortal", flags: { jjk5e: { noHealing: true } } }]);
  await applyHealing(env, actor, 20, { jjk5eHealingItemUuid: rct.uuid });
  assert.deepEqual([actor.system.attributes.hp.value, cords()], [10, 0]);
  assert.deepEqual(env.errors, []);
});
