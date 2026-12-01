import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const pack = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8"));
const technique = name => pack.documents.find(item => item.name === name);

test("all Laser Light modes scale from level 6 using the chosen CE modifier", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Light Techniques");
  const actor = env.addActor({
    type: "character",
    flags: { jjk5e: { ceAbility: "cha" } },
    system: { abilities: { wis: { value: 20 }, cha: { value: 14 } }, details: { level: 3 } },
    items: [structuredClone(source)]
  });
  const item = actor.items.find(entry => entry.name === "Light Techniques");
  for (const [level, perCE, damage] of [[3, 0, [3, 2, 3]], [6, 1, [5, 3, 5]], [11, 2, [8, 5, 8]], [18, 3, [10, 8, 10]]]) {
    await actor.update({ "system.details.level": level });
    await env.jjk.applyScaling(actor);
    const acts = Object.values(item.system.activities);
    assert.deepEqual(acts.map(act => act.damage.parts[0].number), damage);
    for (const act of acts) {
      assert.equal(act.damage.parts[0].scaling.mode, "whole");
      assert.equal(act.damage.parts[0].scaling.number, perCE);
      const activity = { ...act, id: act._id, item };
      const price = source.flags.jjk5e.ceCosts[act._id];
      assert.equal(env.jjk.activityEnergyProfile(actor, activity).cost, price);
      const scaled = env.jjk.activityEnergyProfile(actor, activity, { scaling: 2 });
      assert.equal(scaled.blocked, perCE ? null : "invalid");
      assert.equal(scaled.cost, price + 2);
      assert.equal(env.jjk.activityEnergyProfile(actor, activity, { scaling: 3 }).blocked, "invalid");
    }
  }
});

test("Cosmic Genesis uses its caster's CE modifier and the active Foundry duration schema", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Cosmic Genesis (Reversal)");
  const caster = env.addActor({
    type: "character",
    flags: { jjk5e: { ceAbility: "cha" } },
    system: { abilities: { wis: { value: 20 }, cha: { value: 16 } } },
    items: [structuredClone(source)]
  });
  const target = env.addActor({ type: "npc", system: { abilities: { cha: { value: 6 } } } });
  const item = caster.items.find(entry => entry.name === source.name);
  let update;
  const effect = { ...source.effects[0], parent: target, origin: item.uuid, updateSource: patch => { update = patch; } };
  for (const generation of [13, 14]) {
    env.game.release.generation = generation;
    env.jjk.resolveOverTimeDC(effect, {});
    assert.equal(update[generation === 14 ? "duration.value" : "duration.rounds"], 6);
  }
  await caster.update({ "system.abilities.cha.value": 6 });
  env.jjk.resolveOverTimeDC(effect, {});
  assert.equal(update["duration.value"], 2);
  assert.equal(update["duration.units"], "rounds");
});

test("Reverse Transcendence can select creatures regardless of disposition", () => {
  const domain = technique("Domain Expansion: Reverse Transcendence");
  const pulse = Object.values(domain.system.activities).find(act => act.name.startsWith("Initiative 20"));
  assert.equal(pulse.target.affects.type, "creature");
  const [damage] = pulse.damage.parts;
  assert.deepEqual([damage.number, damage.denomination, damage.types], [6, 12, ["radiant"]]);
});

test("actors using the legacy Dark and Light name gain later features without duplicates", async () => {
  const env = createEnv();
  await env.boot();
  const oldName = "████ and Light";
  const first = technique("Light Constructs");
  const next = technique("Light Techniques");
  const entries = [first, next];
  env.game.packs.set("jjk5e.jjk5e-techniques", {
    getIndex: async () => entries,
    getDocument: async id => ({
      ...entries.find(item => item._id === id),
      uuid: "Compendium.jjk5e.jjk5e-techniques.Item." + id,
      toObject: () => structuredClone(entries.find(item => item._id === id))
    })
  });
  const owned = structuredClone(first);
  owned.flags.jjk5e.technique = oldName;
  const actor = env.addActor({
    type: "character",
    flags: { jjk5e: { technique: oldName } },
    system: { details: { level: 3 } },
    items: [owned]
  });
  assert.equal(await env.jjk.syncTechnique(actor, { notify: false }), 1);
  assert.equal(await env.jjk.syncTechnique(actor, { notify: false }), 0);
  assert.equal(actor.items.filter(item => item.name === first.name).length, 1);
  assert.ok(actor.items.some(item => item.name === next.name));
});
