import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const RCT = JSON.parse(readFileSync(new URL(
  "../src/packs/jjk5e-class-features/reverse-cursed-technique-healing-pool_SOknojCOGZUNpqj8.json", import.meta.url)));
const REACT = "xn3NjuJcSAg2sDW9";
const HP = "system.attributes.hp.value";
const TEMP = "system.attributes.hp.temp";

async function setup({ spent = 0, energy = 10, hp = 40, temp = 0 } = {}) {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({
    system: { attributes: { hp: { value: hp, max: 50, temp } } },
    items: [
      { ...RCT, system: { ...RCT.system, uses: { max: "30", spent } } },
      { name: "Cursed Energy", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 10 - energy } } }
    ]
  });
  const item = actor.items.find(i => i.name === RCT.name);
  const uses = [];
  const activity = item.system.activities[REACT];
  Object.assign(activity, { id: activity._id, uuid: `${item.uuid}.Activity.${REACT}`, use: (...args) => uses.push(args) });
  Object.defineProperty(activity, "item", { value: item });
  const offers = [];
  const dialog = env.context.foundry.applications.api.DialogV2;
  const wait = dialog.wait;
  dialog.wait = config => { offers.push(config); return wait(config); };
  async function damage(updates, { times = 1, amount = 5, options = {} } = {}) {
    env.Hooks.call("dnd5e.preApplyDamage", actor, amount, updates, options);
    await actor.update(updates);
    await Promise.all(Array.from({ length: times }, () => env.Hooks.run("dnd5e.applyDamage", actor, amount, options)));
    await env.settle();
    assert.deepEqual(env.errors, []);
  }
  return { actor, activity, item, uses, offers, env, dialog, damage };
}

test("confirmed damage offers one prompt; accepting starts normal self-healing use", async () => {
  const { damage, activity, env, offers, uses, item } = await setup();
  env.prompts.push("0");
  await damage({ [HP]: 35 }, { times: 2 });
  assert.equal(offers.length, 1);
  assert.deepEqual(Array.from(offers[0].buttons, button => button.action), ["use", "skip"]);
  assert.equal(activity.target.affects.type, "self");
  assert.equal(uses.length, 1);
  assert.equal(uses[0][1].configure, true);
  assert.equal(item.system.uses.spent, 0, "the prompt itself does not consume resources");
});

test("skipping a hit absorbed by temporary HP leaves the reaction available", async () => {
  const { damage, env, offers, uses } = await setup({ temp: 10 });
  env.prompts.push("skip", "0");
  await damage({ [TEMP]: 5 });
  assert.equal(offers.length, 1);
  assert.equal(uses.length, 0);
  await damage({ [HP]: 35, [TEMP]: 0 });
  assert.equal(offers.length, 2);
  assert.equal(uses.length, 1);
});

test("recovery, cancelled damage, full HP and insufficient resources do not prompt", async () => {
  const empty = await setup({ spent: 25 });
  await empty.damage({ [HP]: 35 });
  assert.equal(empty.offers.length, 0);
  const exhausted = await setup({ energy: 0 });
  await exhausted.damage({ [HP]: 35 });
  assert.equal(exhausted.offers.length, 0);
  const full = await setup({ hp: 50, temp: 10 });
  await full.damage({ [TEMP]: 5 });
  await full.damage({ [HP]: 50 });
  await full.damage({ [HP]: 45 }, { options: { midiUndo: true } });
  await full.damage({ [HP]: 50 }, { amount: -5 });
  assert.equal(full.offers.length, 0);
  const options = {};
  full.env.Hooks.call("dnd5e.preApplyDamage", full.actor, 5, { [HP]: 45 }, options);
  await full.env.Hooks.run("dnd5e.applyDamage", full.actor, 5, options);
  assert.equal(full.offers.length, 0);
});

test("accepting after a turn change or after the reserve was spent cannot start healing", async () => {
  const { actor, damage, dialog, env, offers, uses, item } = await setup();
  env.game.combat = { id: "combat", started: true, round: 2, turn: 0, turns: [{ actor }] };
  const wait = dialog.wait;
  dialog.wait = async config => { await wait(config); env.game.combat.turn++; return "0"; };
  await damage({ [HP]: 35 });
  dialog.wait = async config => { await wait(config); await item.update({ "system.uses.spent": 25 }); return "0"; };
  await damage({ [HP]: 30 });
  assert.equal(offers.length, 2);
  assert.equal(uses.length, 0);
});

test("Midi-QOL delegates only the shared reactions, leaving its other candidates intact", async () => {
  const { activity, env } = await setup();
  const keep = { id: "shield", uuid: "Actor.test.Item.shield.Activity.shield" };
  const activities = [keep, activity];
  const references = [keep.uuid, activity.uuid];
  env.Hooks.call("midi-qol.ReactionFilter", activities, {}, "reactiondamage", references);
  assert.deepEqual(references, [keep.uuid]);
  assert.deepEqual(activities, [keep]);
});

test("the damage host routes the offer to the active owner, where an outsider cannot open it", async () => {
  const { actor, damage, env, offers, uses } = await setup();
  const requests = [];
  const player = {
    id: "player", active: true, isGM: false,
    async query(query, offer) { requests.push({ query, offer }); }
  };
  const gm = env.game.user;
  env.game.users.set(player.id, player);
  actor.testUserPermission = user => user.id === player.id;
  await damage({ [HP]: 35 });
  assert.equal(requests.length, 1);
  assert.equal(offers.length, 0);

  env.game.user = player;
  const { query, offer } = requests[0];
  const receive = env.context.CONFIG.queries[query];
  receive(offer, { user: { id: "outsider", active: true } });
  await env.settle();
  assert.equal(offers.length, 0);
  env.prompts.push("0");
  receive(offer, { user: gm });
  await env.settle();
  assert.equal(offers.length, 1);
  assert.equal(uses.length, 1);
});

test("a spent Midi-QOL reaction suppresses the JJK5e prompt", async () => {
  const { damage, env, offers } = await setup();
  env.context.MidiQOL = { hasUsedReaction: () => true };
  await damage({ [HP]: 35 });
  assert.equal(offers.length, 0);
});
