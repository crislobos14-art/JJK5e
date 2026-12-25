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
  // 3.57: the offer is a card for its owner and the GM instead of a window that closed itself after 30 seconds.
  const offers = env.chat ? new Proxy([], { get: (_t, key) => { const list = cards(); return typeof list[key] === "function" ? list[key].bind(list) : list[key]; } }) : [];
  function cards() { return env.chat.filter((m) => String(m.content ?? "").includes("data-jjk5e-healreact")); }
  /** Draws a card and gives back its button, as each client does. */
  function draw(message) {
    const buttons = [...message.content.matchAll(/<button[^>]*data-jjk5e-healreact="([^"]*)"[^>]*data-turn="([^"]*)"/g)].map(([, id, turn]) => { const on = []; return { dataset: { jjk5eHealreact: id, turn }, disabled: false, addEventListener: (_type, fn) => on.push(fn), click() { for (const fn of on) fn({ preventDefault() {} }); } }; });
    env.Hooks.call("renderChatMessageHTML", message, { querySelectorAll: (selector) => (selector.includes("healreact") ? buttons : []), querySelector: () => null });
    return buttons[0];
  }
  const press = async (message) => { const button = draw(message); if (button.disabled) return false; button.click(); await env.settle(); return true; };
  async function damage(updates, { times = 1, amount = 5, options = {} } = {}) {
    env.Hooks.call("dnd5e.preApplyDamage", actor, amount, updates, options);
    await actor.update(updates);
    await Promise.all(Array.from({ length: times }, () => env.Hooks.run("dnd5e.applyDamage", actor, amount, options)));
    await env.settle();
    assert.deepEqual(env.errors, []);
  }
  return { actor, activity, item, uses, offers, env, draw, press, damage };
}

test("confirmed damage offers one card; accepting starts normal self-healing use", async () => {
  const { damage, activity, offers, uses, item, press } = await setup();
  await damage({ [HP]: 35 }, { times: 2 });
  assert.equal(offers.length, 1);
  assert.match(offers[0].content, /data-jjk5e-healreact[\s\S]*data-jjk5e-ignore/, "it can be used or ignored");
  assert.equal(activity.target.affects.type, "self");
  assert.equal(uses.length, 0, "nothing happens before its owner says so");
  await press(offers[0]);
  assert.equal(uses.length, 1);
  assert.equal(uses[0][1].configure, true);
  assert.equal(item.system.uses.spent, 0, "the card itself does not consume resources");
});

test("leaving a hit absorbed by temporary HP unanswered leaves the reaction available", async () => {
  const { damage, offers, uses, press } = await setup({ temp: 10 });
  await damage({ [TEMP]: 5 });
  assert.equal(offers.length, 1);
  assert.equal(uses.length, 0);
  await damage({ [HP]: 35, [TEMP]: 0 });
  assert.equal(offers.length, 2);
  await press(offers[1]);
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
  const { actor, damage, draw, env, offers, uses, item } = await setup();
  env.game.combat = { id: "combat", started: true, round: 2, turn: 0, turns: [{ actor }] };
  await damage({ [HP]: 35 });
  const early = draw(offers[0]);
  assert.equal(early.disabled, false);
  env.game.combat.turn++;
  early.click();
  await env.settle();
  assert.equal(uses.length, 0, "drawn before the change and pressed after it");
  assert.equal(draw(offers[0]).disabled, true);
  await damage({ [HP]: 30 });
  const second = draw(offers[1]);
  await item.update({ "system.uses.spent": 25 });
  second.click();
  await env.settle();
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

test("the card goes to the owner and the GM, and an outsider cannot use it", async () => {
  const { actor, damage, draw, env, offers, uses } = await setup();
  const player = { id: "player", active: true, isGM: false }, outsider = { id: "outsider", active: true, isGM: false };
  const gm = env.game.user;
  env.game.users.set(player.id, player);
  env.game.users.set(outsider.id, outsider);
  actor.testUserPermission = user => user.id === player.id;
  await damage({ [HP]: 35 });
  assert.equal(offers.length, 1);
  assert.deepEqual([...offers[0].whisper].sort(), [gm.id, player.id].sort());
  assert.equal(uses.length, 0);

  const owned = Object.getOwnPropertyDescriptor(actor, "isOwner");
  Object.defineProperty(actor, "isOwner", { configurable: true, value: false });
  assert.equal(draw(offers[0]).disabled, true);
  if (owned) Object.defineProperty(actor, "isOwner", owned); else delete actor.isOwner;
  draw(offers[0]).click();
  await env.settle();
  assert.equal(uses.length, 1);
});

test("a spent Midi-QOL reaction suppresses the JJK5e prompt", async () => {
  const { damage, env, offers } = await setup();
  env.context.MidiQOL = { hasUsedReaction: () => true };
  await damage({ [HP]: 35 });
  assert.equal(offers.length, 0);
});
