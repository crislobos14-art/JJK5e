import assert from "node:assert/strict";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";
import { chaosEffect } from "../scripts/jjk5e-chaos.mjs";
import { maximumDamageDice } from "../scripts/jjk5e-rules.mjs";

test("Maximum Output amplifies scaled and literal dice without changing flavor or references", () => {
  assert.equal(maximumDamageDice("3d10[force] + ((2 + @scaling))d6 + @bonus.d8"),
    "5d10[force] + (((2 + @scaling)) + ceil((3 + ((2 + @scaling))) / 2) - ceil((3) / 2))d6 + @bonus.d8");
  assert.equal(maximumDamageDice("0d6 + 3"), "0d6 + 3");
  assert.equal(maximumDamageDice("1d6 + 1d8"), "2d6 + 1d8");
});

test("Maximum Output attaches to the originating damage roll and uses only one damage part", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Caster" });
  const item = { id: "i", actor, flags: { jjk5e: { technique: "Test" } } };
  const subject = { id: "a", actor, item, type: "attack" };
  const cast = { benefit: "damage", actorUuid: actor.uuid, itemId: "i", activityId: "a" };
  const used = { id: "used", getFlag: (_scope, key) => key === "maximumCast" ? cast : null };
  env.game.messages = {
    get: () => used,
    some: check => [used].some(check)
  };
  const message = { data: { system: { origin: "used" } } };
  const config = { subject, rolls: [{ parts: ["3d10", "1d6"] }, { parts: ["2d8"] }] };
  env.jjk.onPreRollDamage(config, message);
  assert.deepEqual(config.rolls.map(r => r.parts), [["5d10", "1d6"], ["2d8"]]);
  assert.equal(message.data.flags.jjk5e.maximumDamageOrigin, "used");
  env.jjk.maximumDamagePart(config, message);
  assert.deepEqual(config.rolls[0].parts, ["5d10", "1d6"], "a repeated callback cannot amplify the same roll twice");
  const fromButton = { subject, event: { target: { closest: () => ({ dataset: { messageId: "used" } }) } }, rolls: [{ parts: ["2d8"] }] };
  env.jjk.maximumDamagePart(fromButton, { data: {} });
  assert.equal(fromButton.rolls[0].parts[0], "3d8", "native buttons can identify their originating card through the event");
  const unrelated = { subject: { ...subject, id: "other" }, rolls: [{ parts: ["3d10"] }] };
  env.jjk.onPreRollDamage(unrelated, message);
  assert.equal(unrelated.rolls[0].parts[0], "3d10");
});

test("Maximum Output uses half the fixed attack bonus and adds half proficiency to a save DC", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Caster", system: { abilities: { wis: { value: 20 } }, attributes: { prof: 3 } } });
  const [item] = await actor.createEmbeddedDocuments("Item", [{ name: "Technique", type: "feat",
    flags: { jjk5e: { technique: "Test", ceCosts: { a: 6, s: 6 } } },
    system: { activities: { a: { id: "a", type: "attack", attack: {} }, s: { id: "s", type: "save", save: { dc: { value: 16 } } } } }
  }]);
  const planFor = key => {
    const activity = { ...item.system.activities[key], actor, item };
    const usage = { jjk5eMaximum: { benefit: "attack", itemId: item.id, activityId: key } };
    return [activity, env.jjk.maximumActivityPlan(actor, activity, usage)];
  };
  const [attack, plan] = planFor("a");
  assert.equal(plan.extra, 3);
  attack.flags = { jjk5e: { maximumCast: plan.cast } };
  attack.getAttackData = () => ({ parts: ["5", "2"], data: {} });
  const config = { subject: attack, rolls: [{ parts: [] }] };
  env.jjk.onPreRollAttack(config);
  assert.deepEqual(config.rolls[0].parts, ["4"]);
  const [, save] = planFor("s");
  assert.equal(save.changes["save.dc.formula"], "18");
});

test("Maximum Output shikigami benefits change only this summoned token", async () => {
  const env = createEnv();
  await env.boot();
  const owner = env.addActor({ name: "Summoner" });
  const actor = env.addActor({ name: "Shikigami", system: { traits: { size: "med" }, attributes: { hp: { max: 31, value: 31 } } } });
  const activity = { id: "s", actor: owner, item: { id: "i" }, flags: { jjk5e: {} } };
  for (const benefit of ["hp", "size", "summonAttack"]) {
    activity.flags.jjk5e.maximumCast = { benefit, actorUuid: owner.uuid, itemId: "i", activityId: "s", halfProf: 2 };
    const config = { actor, actorUpdates: {}, tokenUpdates: { actorLink: true } };
    env.jjk.prepareMaximumSummon(activity, config);
    assert.equal(config.tokenUpdates.actorLink, false);
    if (benefit === "hp") assert.equal(config.actorUpdates.system.attributes.hp.max, 47);
    if (benefit === "size") {
      assert.equal(config.actorUpdates.system.traits.size, "lg");
      assert.equal(config.tokenUpdates.width, 2);
      assert.equal(config.tokenUpdates.flags.jjk5e.maximumSummon.necrotic, true);
    }
    if (benefit === "summonAttack") assert.equal(config.tokenUpdates.flags.jjk5e.maximumSummon.attack, 2);
  }
  assert.equal(actor.system.attributes.hp.max, 31);
  assert.equal(actor.system.traits.size, "med");
});

test("Chaos covers each d100 result in both languages and resolves a paid roll only once", async () => {
  for (let number = 1; number <= 100; number++) {
    assert.ok(chaosEffect(number));
    assert.ok(chaosEffect(number, true));
  }
  assert.equal(chaosEffect(101), null);
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Caster", items: [
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } }
  ] });
  const id = "EVkeAwdT8A5NK2Wp";
  const activity = { id, actor, item: { id: "i", actor, flags: { jjk5e: { technique: "Vairocana", ceCosts: { [id]: 2 } } } } };
  env.dice.push(62, 30, 72);
  const usage = {}, results = {};
  await env.Hooks.run("dnd5e.postUseActivity", activity, usage, results);
  await env.Hooks.run("dnd5e.postUseActivity", activity, usage, results);
  assert.equal(env.jjk.poolValue(env.jjk.findPool(actor)), 8);
  for (const number of [62, 30, 72]) {
    assert.equal(env.chat.filter(card => card.content?.includes(chaosEffect(number))).length, 1, `result ${number}`);
  }
});

test("Mandala accepts only effects 1–90 and the initiative action can resolve once per round", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Caster" });
  const id = "Ashcb2IIpHOPvxbs";
  const [item] = await actor.createEmbeddedDocuments("Item", [{ name: "Mandala of Mutual Paradox", type: "feat",
    flags: { jjk5e: { technique: "Vairocana", domainActivity: "open" } },
    system: { activities: { [id]: { id, type: "utility" } } }
  }]);
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Mandala", flags: { jjk5e: { kind: "domain" } } }]);
  await env.jjk.setDomain(actor, { open: true, openingId: effect.uuid, domainItemUuid: item.uuid, lethal: true });
  env.game.combat = { id: "combat", started: true, round: 1 };
  const activity = { id, item, actor };
  env.prompts.push([91], [30]);
  assert.equal(await env.jjk.resolveChaosUse(actor, activity), false);
  assert.equal(await env.jjk.resolveChaosUse(actor, activity), true);
  assert.equal(await env.jjk.resolveChaosUse(actor, activity), false);
  assert.equal(env.chat.filter(card => card.content?.includes(chaosEffect(30))).length, 1);
  await env.jjk.setDomain(actor, null);
  assert.equal(await env.jjk.finishChaosChain(actor, [30], effect.uuid), true, "paid Chaos resolves after the domain closes");
  assert.equal(await env.jjk.finishChaosChain(actor, [30], effect.uuid, false, true), false, "Mandala requires an eligible opening");
});
