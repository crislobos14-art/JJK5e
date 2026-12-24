import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { RETIRED } from "../scripts/jjk5e-retired.mjs";

const packId = "jjk5e.jjk5e-techniques";
const techniques = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url))).documents;
const technique = name => structuredClone(techniques.find(item => item.name === name));
const uuidFor = item => `Compendium.${packId}.Item.${item._id}`;

function setPack(env, collection, entries) {
  env.game.packs.set(collection, {
    getIndex: async () => entries,
    getDocument: async id => {
      const entry = entries.find(item => item._id === id);
      return entry && { ...entry, uuid: `Compendium.${collection}.Item.${id}`, toObject: () => structuredClone(entry) };
    }
  });
}

test("the automation updater refreshes sourced technique spells in place and keeps actor state", async () => {
  const env = createEnv();
  await env.boot();
  const fresh = technique("Light Techniques");
  const old = structuredClone(fresh);
  old.flags.jjk5e.rev = "previous-version";
  delete old.flags.jjk5e.laserLightScaling;
  old._stats = { compendiumSource: "Compendium.world.jjk5e-techniques.Item." + old._id };
  old.flags.core = { sourceId: uuidFor(fresh) };
  old.system.uses = { spent: 1 };
  const actor = env.addActor({
    type: "character",
    flags: { jjk5e: { ceAbility: "cha" } },
    system: { details: { level: 11 } },
    items: [old, { type: "spell", name: "Ordinary D&D spell", flags: { core: { sourceId: "Compendium.dnd5e.spells.Item.other" } } }]
  });
  const item = actor.items.find(entry => entry.name === fresh.name);
  setPack(env, "world.jjk5e-techniques", []);
  setPack(env, packId, [fresh]);
  assert.equal((await env.jjk.itemAutomationStatus(item)).state, "outdated");
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 1);
  assert.equal(actor.items.get(item.id), item);
  assert.equal(item.flags.jjk5e.rev, fresh.flags.jjk5e.rev);
  assert.equal(item.system.uses.spent, 1);
  assert.deepEqual(Object.values(item.system.activities).map(act => act.damage.parts[0].scaling.number), [2, 2, 2]);
  assert.equal((await env.jjk.itemAutomationStatus(item)).state, "current");
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 0);
  assert.ok(actor.items.some(entry => entry.name === "Ordinary D&D spell"));
});

test("refreshing a reversal preserves a GM grant already attached to that reversal", async () => {
  const env = createEnv();
  await env.boot();
  const fresh = technique("Cosmic Genesis (Reversal)");
  const old = structuredClone(fresh);
  old.flags.jjk5e.rev = "previous-version";
  old.flags.jjk5e.gmGranted = true;
  old.flags.core = { sourceId: uuidFor(fresh) };
  const actor = env.addActor({ type: "character", items: [old] });
  setPack(env, packId, [fresh]);
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 1);
  const item = actor.items.find(entry => entry.name === fresh.name);
  assert.equal(item.flags.jjk5e.gmGranted, true);
  assert.equal(item.flags.jjk5e.rev, fresh.flags.jjk5e.rev);
});

test("the version update repairs existing techniques on an unlinked token from an old Spanish compendium", async () => {
  const env = createEnv();
  await env.boot();
  env.game.modules.get("jjk5e").version = "next";
  await env.game.settings.set("jjk5e", "dataLanguage", "es");

  const fresh = technique("Body Clone");
  const old = structuredClone(fresh);
  const world = "world.jjk5e-techniques";
  old.flags.jjk5e.rev = "previous-version";
  delete old.flags.jjk5e.cloneSpawn;
  delete old.flags.jjk5e.bodyClone;
  setPack(env, packId, [fresh]);
  setPack(env, world, [old]);
  env.context.fetch = async () => ({
    ok: true, json: async () => ({ "jjk5e-techniques": { [old._id]: { name: "Clon corporal" } } })
  });

  const data = structuredClone(old);
  data._stats = { compendiumSource: `Compendium.${world}.Item.${old._id}` };
  const actor = env.addActor({ type: "npc", items: [data] });
  const synthetic = env.addActor({ type: "npc", items: [data] });
  env.game.actors.delete(synthetic.id);
  env.game.scenes.set("previous-scene", { tokens: [{ actorLink: true, actor }, { actorLink: false, actor: synthetic }] });
  const local = structuredClone(data);
  local.system.activities.local = { name: "Personal action", type: "utility" };
  const customActor = env.addActor({ type: "npc", items: [local] });

  assert.equal(await env.jjk.autoUpdateAutomation(), 2);
  for (const owner of [actor, synthetic]) {
    const item = owner.items.get(old._id);
    assert.equal(item.name, "Clon corporal");
    assert.equal(item.flags.jjk5e.rev, fresh.flags.jjk5e.rev);
    assert.deepEqual(item.flags.jjk5e.cloneSpawn, fresh.flags.jjk5e.cloneSpawn);
  }
  assert.equal(customActor.items.get(old._id).system.activities.local.name, "Personal action");
  assert.equal(customActor.items.get(old._id).flags.jjk5e.rev, "previous-version");
  assert.equal(await env.jjk.autoUpdateAutomation(), 0);

  const newCaster = env.addActor({
    type: "character", system: { details: { level: 20 } },
    flags: { jjk5e: { technique: fresh.flags.jjk5e.technique } }
  });
  assert.equal(await env.jjk.syncTechnique(newCaster, { notify: false }), 1);
  const granted = newCaster.items.find(item => item.name === "Clon corporal");
  assert.equal(granted.flags.jjk5e.rev, fresh.flags.jjk5e.rev);
  assert.deepEqual(granted.flags.jjk5e.cloneSpawn, fresh.flags.jjk5e.cloneSpawn);
  assert.deepEqual(env.errors, []);
});

test("choosing Dark and Light across old and new compendia keeps the existing technique items", async () => {
  const env = createEnv();
  await env.boot();
  await env.game.settings.set("jjk5e", "dataLanguage", "es");
  const current = technique("Light Constructs");
  const legacy = technique("Light Techniques");
  legacy.flags.jjk5e.technique = "████ and Light";
  setPack(env, packId, [current, technique("Light Techniques")]);
  setPack(env, "world.jjk5e-techniques", [legacy]);
  const actor = env.addActor({ type: "character", flags: { jjk5e: { technique: "████ and Light" } }, items: [current] });
  const owned = actor.items.find(entry => entry.name === current.name);
  const dialogs = env.context.foundry.applications.api.DialogV2;
  dialogs.prompt = async ({ content }) => {
    assert.equal((content.match(/<option /g) ?? []).length, 1);
    assert.match(content, /value="Dark and Light" selected/);
    return "████ and Light";
  };
  dialogs.confirm = async () => assert.fail("selecting the same technique must never confirm deletion");
  await env.jjk.chooseTechnique(actor);
  assert.equal(actor.items.get(owned.id), owned);
});

test("a technique change confirmed after the actor's selection changed leaves the actor alone", async () => {
  const env = createEnv();
  await env.boot();
  const item = technique("Light Constructs");
  setPack(env, packId, [item, technique("Harmony")]);
  const actor = env.addActor({ type: "character", flags: { jjk5e: { technique: "Dark and Light" } }, items: [item] });
  const existing = actor.items.find(entry => entry.name === item.name);
  const dialogs = env.context.foundry.applications.api.DialogV2;
  dialogs.prompt = async () => "Vairocana";
  dialogs.confirm = async () => {
    await actor.setFlag("jjk5e", "technique", "Boogie Woogie");
    return true;
  };
  await env.jjk.chooseTechnique(actor);
  assert.equal(actor.getFlag("jjk5e", "technique"), "Boogie Woogie");
  assert.equal(actor.items.get(existing.id), existing);
});

test("only one technique selector can be open per actor and changes invalidate a pending confirmation", async () => {
  const env = createEnv();
  await env.boot();
  const item = technique("Light Constructs");
  setPack(env, packId, [item, technique("Harmony")]);
  const actor = env.addActor({ type: "character", flags: { jjk5e: { technique: "Dark and Light" } }, items: [item] });
  const dialogs = env.context.foundry.applications.api.DialogV2;
  let opened = 0;
  dialogs.prompt = async () => { opened++; return "Vairocana"; };
  dialogs.confirm = async () => {
    await actor.createEmbeddedDocuments("Item", [technique("Light Techniques")]);
    return true;
  };
  await Promise.all([env.jjk.chooseTechnique(actor), env.jjk.chooseTechnique(actor)]);
  assert.equal(opened, 1);
  assert.equal(actor.getFlag("jjk5e", "technique"), "Dark and Light");
  assert.ok(actor.items.some(entry => entry.name === "Light Constructs"));
  assert.ok(actor.items.some(entry => entry.name === "Light Techniques"));
});

test("an existing character of the five 3.46 techniques gets the new activities once, and keeps its uses, trackers and own Totality", async () => {
  const env = createEnv();
  await env.boot();
  const names = ["Ten Shadows", "Vengeful Spirit Manipulation", "Limitless", "Dark and Light", "Cursed Spirit Manipulation"];
  const fresh = techniques.filter((item) => names.includes(item.flags.jjk5e.technique) && item.flags.jjk5e.rev);
  setPack(env, packId, fresh);
  const old = fresh.map((item) => {
    const copy = structuredClone(item), last = Object.keys(copy.system.activities ?? {}).at(-1);
    if (Object.keys(copy.system.activities ?? {}).length > 1) delete copy.system.activities[last];
    copy.flags.jjk5e.rev = "previous-version";
    copy.flags.core = { sourceId: uuidFor(item) };
    copy.system.uses = { ...copy.system.uses, spent: 1 };
    return copy;
  });
  const made = { type: "feat", name: "Totality: Divine Dogs + Gama", system: { activities: {} }, flags: { jjk5e: { technique: "Ten Shadows", originalName: "Totality", totalityMade: { use: "ChatMessage.x" } } } };
  const actor = env.addActor({ type: "character", flags: { jjk5e: { techTrackers: { shadows: { list: { Nue: "tamed" } } } } }, system: { details: { level: 11 } }, items: [...old, made] });
  const before = [...actor.items].length;
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), fresh.length);
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 0, "a second run changes nothing");
  assert.equal([...actor.items].length, before);
  for (const item of fresh) {
    const mine = [...actor.items].filter((entry) => entry.flags.jjk5e.rev === item.flags.jjk5e.rev && entry.name === item.name), acts = mine[0]?.system.activities;
    assert.equal(mine.length, 1, item.name);
    assert.equal(mine[0].system.uses.spent, 1, item.name);
    for (const id of Object.keys(item.system.activities ?? {})) assert.ok(acts?.get?.(id) ?? acts?.[id], `${item.name} ${id}`);
  }
  assert.ok([...actor.items].some((entry) => entry.flags.jjk5e.totalityMade));
  assert.deepEqual(actor.flags.jjk5e.techTrackers.shadows.list, { Nue: "tamed" });
});

test("3.51.1 · an update removes by itself what a version retired, and asks about what the table added", async () => {
  const env = createEnv();
  await env.boot();
  const fresh = technique("Domain Expansion: Hallowed Zone"), old = structuredClone(fresh), local = structuredClone(technique("Lightning"));
  // Published until 3.50: the button that gave the effect of the domain by hand.
  const spare = { _id: "H5IrIv", type: "utility", name: "Domain: max Ritual Zone for all allies" };
  const [id] = [...RETIRED].filter((x) => x.startsWith("H5IrIv"));
  old.system.activities[id] = { ...spare, _id: id };
  local.system.activities.madeAtMyTable01 = { _id: "madeAtMyTable01", type: "utility", name: "House rule" };
  for (const item of [old, local]) { item.flags.jjk5e.rev = "previous-version"; item.flags.core = { sourceId: uuidFor(item) }; }
  const actor = env.addActor({ type: "character", items: [old, local] });
  setPack(env, packId, [fresh, technique("Lightning")]);
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 1);
  const activities = (name) => { const list = actor.items.find((i) => i.name === name).system.activities; return list.keys ? [...list.keys()] : Object.keys(list); };
  assert.ok(!activities(fresh.name).includes(id));
  assert.ok(activities("Lightning").includes("madeAtMyTable01"), "what the table added stays until somebody says so");
});

test("3.51.1 · an update keeps what happened to an item, and leaves a transformed weapon alone", async () => {
  const env = createEnv();
  await env.boot();
  const fresh = technique("Lightning"), old = structuredClone(fresh), blade = structuredClone(technique("Decay"));
  const kept = { devouredCopy: "memory1", sealed: { cr: 2 }, resting: { a: 5 }, elementType: "cold", shattered: true, animTheme: "ice" };
  Object.assign(old.flags.jjk5e, kept, { rev: "previous-version", selfEffects: { gone: [] } });
  Object.assign(blade.flags.jjk5e, { rev: "previous-version", weaponImbued: { name: "Imbued" } });
  for (const item of [old, blade]) item.flags.core = { sourceId: uuidFor(item) };
  const actor = env.addActor({ type: "character", items: [old, blade] });
  setPack(env, packId, [fresh, technique("Decay")]);
  assert.equal(await env.jjk.updateAutomation(actor, { prompt: false }), 1);
  const flags = actor.items.find((i) => i.name === "Lightning").flags.jjk5e;
  for (const [key, value] of Object.entries(kept)) assert.deepEqual(flags[key], value, key);
  assert.equal(flags.selfEffects, undefined, "a rule that the module retired is not a state of the item");
  assert.equal(actor.items.find((i) => i.name === "Decay").flags.jjk5e.rev, "previous-version");
});

test("3.51.1 · nothing retired is still in the compendium", () => {
  const live = new Set(["techniques", "feats", "class-features", "equipment", "races", "backgrounds"].flatMap((pack) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents)
    .flatMap((d) => [...Object.keys(d.system?.activities ?? {}), ...(d.effects ?? []).map((e) => e._id)]));
  assert.deepEqual([...RETIRED].filter((id) => live.has(id)), []);
  assert.ok(RETIRED.size > 100);
});
