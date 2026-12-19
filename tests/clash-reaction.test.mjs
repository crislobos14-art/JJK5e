// 2.84.0 · Clash: reaction that rolls a melee weapon's damage against a hit you just took.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
const features = JSON.parse(readFileSync(new URL("../data/jjk5e-class-features.json", import.meta.url), "utf8")).documents;
const clashItem = () => structuredClone(features.find(item => item.name === "Clash"));

test("the Clash item: reaction, proficiency-bonus uses per long rest, offered after damage", () => {
  const item = clashItem();
  const use = item.system.activities.JjkClashReact01b;
  assert.equal(use.activation.type, "reaction");
  assert.deepEqual(use.consumption.targets.map(target => [target.type, target.value]), [["itemUses", "1"]]);
  assert.equal(item.system.uses.max, "@prof");
  assert.deepEqual(item.system.uses.recovery, [{ period: "lr", type: "recoverAll" }]);
  assert.equal(item.flags.jjk5e.clash, true);
});

async function setup({ rolled = 9, damage = 6, attack = true, psychic = false, distance = 5 } = {}) {
  const env = createEnv();
  await env.boot();
  const sword = { name: "Sword", type: "weapon", system: { equipped: true, range: { reach: 5 }, damage: { base: { types: ["slashing"] } } } };
  const actor = env.addActor({ name: "Defender", type: "character",
    system: { attributes: { hp: { value: 20 - damage, max: 20, temp: 0 } } }, items: [clashItem(), sword] });
  const attacker = env.addActor({ name: "Attacker", type: "npc", system: { attributes: { hp: { value: 30, max: 30 } } },
    items: [{ name: "Claw", type: "weapon" }] });
  const clashDoc = actor.items.find(item => item.name === "Clash");
  const raw = clashDoc.system.activities.JjkClashReact01b;
  clashDoc.system.activities = new Map([[raw._id, { ...raw, id: raw._id, item: clashDoc, actor, use: async () => null }]]);
  const weapon = actor.items.find(item => item.name === "Sword");
  const activity = { id: "swordAtk", item: weapon, actor, attack: { type: { value: "melee" } },
    rollDamage: async () => [{ total: rolled }] };
  weapon.system.activities = { swordAtk: activity };
  const applied = [];
  attacker.applyDamage = async (damages) => { applied.push(damages); };
  actor.getActiveTokens = () => [{ id: "me", x: 0, y: 0 }];
  attacker.getActiveTokens = () => [{ id: "them", x: distance, y: 0 }];
  env.context.MidiQOL = { computeDistance: (a, b) => Math.abs(a.x - b.x) };
  const message = {
    rolls: psychic ? [{ total: 4, options: { type: "psychic" } }, { total: 4, options: { type: "slashing" } }] : [{ total: damage, options: { type: "slashing" } }],
    getAssociatedActivity: () => (attack ? { type: "attack" } : { type: "save" }),
    system: { item: { uuid: attacker.items.find(item => item.name === "Claw").uuid } }
  };
  return { env, actor, attacker, applied, message, damage };
}

test("psychic damage is only partly clashable without a psychic feature", async () => {
  const { env, actor, message } = await setup({ psychic: true });
  assert.equal(env.jjk.clashContext(actor, { originatingMessage: message }, 8).reducible, 4);
});

test("the clash gives back the damage it stops", async () => {
  const { env, actor, message, damage } = await setup({ rolled: 4, damage: 6 });
  const clash = env.jjk.clashContext(actor, { originatingMessage: message }, damage);
  env.jjk.rememberClashHit(actor, { clash, damage, before: { value: 20, temp: 0 }, turn: env.jjk.reactionTurnKey(), expires: Date.now() + 30000 });
  const result = await env.jjk.resolveClash(actor);
  assert.deepEqual([result.rolled, result.reduced, result.excess], [4, 4, 0]);
  assert.equal(actor.system.attributes.hp.value, 18);
});

test("the Clash reaction is offered for a reducible hit and not without one", async () => {
  const { env, actor, message, damage } = await setup();
  const offer = { damage, before: { value: 20, temp: 0 }, turn: env.jjk.reactionTurnKey(), expires: Date.now() + 30000,
    clash: env.jjk.clashContext(actor, { originatingMessage: message }, damage) };
  assert.ok(env.jjk.availableDamageReactions(actor, offer).some(activity => activity.id === "JjkClashReact01b"));
  assert.ok(!env.jjk.availableDamageReactions(actor, { ...offer, clash: { ...offer.clash, reducible: 0 } })
    .some(activity => activity.id === "JjkClashReact01b"));
});

test("an attack roll clashed past 0 returns the rest to an attacker in reach, not to one out of reach", async () => {
  for (const [distance, expected] of [[5, 3], [30, 0]]) {
    const { env, actor, attacker, applied, message, damage } = await setup({ rolled: 9, damage: 6, distance });
    const clash = env.jjk.clashContext(actor, { originatingMessage: message }, damage);
    env.jjk.rememberClashHit(actor, { clash, damage, before: { value: 20, temp: 0 }, turn: env.jjk.reactionTurnKey(), expires: Date.now() + 30000 });
    const result = await env.jjk.resolveClash(actor);
    assert.equal(result.reduced, 6);
    assert.equal(result.excess, expected, `distance ${distance}`);
    assert.equal(actor.system.attributes.hp.value, 20);
    assert.equal(JSON.stringify(applied), JSON.stringify(expected ? [[{ value: 3, type: "slashing" }]] : []));
  }
});

test("a hit past 0 HP counts whole: the clash only stops what it rolled", async () => {
  const { env, actor, message } = await setup({ rolled: 12, damage: 20 });
  actor.system.attributes.hp.value = 0;
  const clash = env.jjk.clashContext(actor, { originatingMessage: message }, 30);
  env.jjk.rememberClashHit(actor, { clash, damage: 20, before: { value: 20, temp: 0 }, turn: env.jjk.reactionTurnKey(), expires: Date.now() + 30000 });
  const offered = env.jjk.availableDamageReactions(actor);
  assert.ok(offered.some(activity => activity.id === "JjkClashReact01b"), "still offered at 0 HP");
  const result = await env.jjk.resolveClash(actor);
  assert.deepEqual([result.reduced, result.excess], [12, 0]);
  assert.equal(actor.system.attributes.hp.value, 2, "30 - 12 = 18 damage from 20 HP");
});

test("Clash recognizes psychic base damage and incoming types stored as Sets", async () => {
  const { env, actor, message } = await setup({ psychic: true });
  const weapon = actor.items.find(i => i.name === "Sword");
  weapon.system.damage.base.types = new Set(["psychic"]);
  assert.equal(env.jjk.clashContext(actor, { originatingMessage: message }, 8).reducible, 8);
  weapon.system.damage.base.types = new Set(["slashing"]);
  message.rolls[0].options = { types: new Set(["psychic"]) };
  assert.equal(env.jjk.clashContext(actor, { originatingMessage: message }, 8).reducible, 4);
});

test("Clash refunds only the first hit's prevented loss after a later hit", async () => {
  const { env, actor, message, damage } = await setup({ rolled: 4, damage: 6 });
  const clash = env.jjk.clashContext(actor, { originatingMessage: message }, damage);
  env.jjk.rememberClashHit(actor, { clash, damage, before: { value: 20, temp: 0 },
    turn: env.jjk.reactionTurnKey(), expires: Date.now() + 30000 });
  actor.system.attributes.hp.value = 9;
  await env.jjk.resolveClash(actor);
  assert.equal(actor.system.attributes.hp.value, 13);
});
