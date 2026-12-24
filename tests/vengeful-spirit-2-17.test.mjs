// 2.17: Vengeful Spirit Manipulation can summon its Vengeful Spirit (V.6 stat block, scaled by the user's proficiency).
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const read = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"));
const shikigami = read("data/jjk5e-shikigami.json").documents;
const spirit = shikigami.find((a) => a.name === "Vengeful Spirit");
const manifestation = read("data/jjk5e-techniques.json").documents.find((d) => d._id === "QpphinJEtE0mIWIf");

test("the Vengeful Spirit follows its V.6 stat block", () => {
  assert.ok(spirit, "actor in the shikigami pack");
  const s = spirit.system;
  assert.equal(s.attributes.ac.flat, 13);
  assert.equal(s.attributes.hp.max, 80);
  assert.deepEqual([s.attributes.movement.walk, s.attributes.movement.fly], [90, 90]);
  assert.deepEqual(Object.fromEntries(Object.entries(s.abilities).map(([k, v]) => [k, v.value])), { str: 30, dex: 22, con: 25, int: 8, wis: 8, cha: 30 });
  assert.deepEqual(s.traits.ci.value, ["charmed", "exhaustion", "frightened"]);
  assert.equal(s.details.type.value, "undead");
  const names = spirit.items.map((i) => i.name);
  for (const n of ["Cursed Energy", "Magic Weapons", "Lingering Hatred", "Cursed Storage (6th level)", "Multiattack", "Claw", "Cursed Energy Beam"]) assert.ok(names.includes(n), n);
  const pool = spirit.items.find((i) => i.name === "Cursed Energy");
  assert.equal(pool.flags.jjk5e.cePool, true);
  assert.equal(pool.system.uses.max, "10 * @prof");
  const claw = spirit.items.find((i) => i.name === "Claw");
  assert.deepEqual([claw.system.damage.base.number, claw.system.damage.base.denomination, claw.system.ability], [2, 12, "str"]);
  const beam = Object.values(spirit.items.find((i) => i.name === "Cursed Energy Beam").system.activities)[0];
  assert.equal(beam.damage.parts[0].custom.formula, "(@prof + @flags.jjk5e.summonerCEMod)d6");
  assert.equal(beam.save.dc.formula, "8 + @prof + @flags.jjk5e.summonerCEMod");
  assert.equal(beam.consumption.scaling.max, "10");
  assert.equal(spirit.flags.jjk5e.summonerCEMod, 0);
  assert.ok(fs.existsSync(new URL("../icons/shikigami/vengeful-spirit.svg", import.meta.url)));
});

test("Partial Manifestation is exactly 1d12: V.6 does not add the user's CE modifier", () => {
  const partial = read("data/jjk5e-techniques.json").documents.find((d) => d._id === "uBsOHGjgsss8QfcX");
  const attack = Object.values(partial.system.activities)[0];
  assert.deepEqual(attack.damage.parts[0], {
    number: 1, denomination: 12, bonus: "", types: ["slashing"], custom: { enabled: false, formula: "" }, scaling: {}
  });
  assert.equal(partial.flags.jjk5e.automation, "automated", "3.46: the count, the exclusion and the Attack action are checked; tests/emulator-3-46 uses them");
});

test("Mimicry commands the manifested spirit's real Claw instead of inventing a user attack", () => {
  const mimicry = read("data/jjk5e-techniques.json").documents.find((d) => d._id === "PxLYScnzwfsspeiN");
  const command = mimicry.system.activities.XevAb7ioZnXN3hOR;
  assert.equal(command.type, "utility");
  assert.equal(command.activation.type, "bonus");
  assert.equal(command.range.units, "spec");
  assert.equal(command.attack, undefined);
  assert.equal(command.damage, undefined);
  assert.match(mimicry.flags.jjk5e.automationNotes, /confirm the hit/);
  assert.equal(mimicry.flags.jjk5e.automation, "automated");
});

test("Vengeful Spirit Manifestation summons it: on a failed save, and at will from 11th level", () => {
  const summons = Object.values(manifestation.system.activities).filter((a) => a.type === "summon");
  assert.equal(summons.length, 2);
  for (const a of summons) {
    assert.equal(a.profiles[0].uuid, `Actor.${spirit._id}`);
    assert.deepEqual([a.bonuses.ac, a.bonuses.hp, a.match.proficiency], ["@prof", "10 * @prof", true]);
    assert.equal(manifestation.flags.jjk5e.summons[a._id].name, "Vengeful Spirit");
  }
  const atWill = summons.find((a) => a.activation.type === "bonus");
  assert.equal(manifestation.flags.jjk5e.activityLevel[atWill._id], 11, "gated by character level (visibility.level reads the spell level)");
  assert.equal(atWill.uses.max, "max(0, ceil(@jjk.cemod / 2))");
  for (const a of summons) assert.equal(manifestation.flags.jjk5e.summonRules[a._id].limit, 1);
  assert.equal(atWill.duration.units, "minute");
});

const activeSpirit = { id: "spirit1", state: "active", activityId: "oCCxKr1vIWc7C6QN",
  technique: "Vengeful Spirit Manipulation" };

test("actual damage above level + CE modifier requests a DC 20 Wisdom save once, including temp HP damage", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ system: { details: { level: 6 }, abilities: { wis: { value: 16 } },
    attributes: { hp: { value: 30, max: 30, temp: 25 } } }, items: [structuredClone(manifestation)] });
  const saves = [];
  let total = 20;
  actor.rollSavingThrow = async config => { saves.push(config); return [{ total }]; };
  const hit = async (amount, options = {}, apply = true) => {
    const hp = actor.system.attributes.hp;
    const temp = Math.min(hp.temp, amount);
    const update = { "system.attributes.hp.temp": hp.temp - temp, "system.attributes.hp.value": hp.value - (amount - temp) };
    env.Hooks.call("dnd5e.preApplyDamage", actor, amount, update, options);
    if (apply) await actor.update(update);
    await env.Hooks.run("dnd5e.applyDamage", actor, amount, options);
    await env.Hooks.run("dnd5e.applyDamage", actor, amount, options);
    await env.settle();
  };
  await hit(9);
  assert.equal(saves.length, 0, "equal to the threshold still does nothing");
  await hit(10, { midiUndo: true });
  await hit(10, {}, false);
  assert.equal(saves.length, 0, "undo and an update with no damage applied do nothing");
  await hit(10);
  assert.equal(saves.length, 1);
  assert.deepEqual({ ...saves[0] }, { ability: "wis", target: 20 });
  assert.equal(env.chat.some(msg => msg.content?.includes("VengefulSpirit.Failed")), false);
  total = 19;
  await actor.update({ "system.attributes.hp.value": 30, "system.attributes.hp.temp": 0 });
  await hit(10, { midi: true });
  assert.equal(saves.length, 2);
  assert.ok(env.chat.some(msg => msg.content?.includes("VengefulSpirit.Failed") && msg.content?.includes("VengefulSpirit.Control")));
  await actor.setFlag("jjk5e", "summonRegistry", { entries: { spirit1: activeSpirit } });
  await hit(10);
  assert.equal(saves.length, 2, "a currently manifested spirit does not trigger another summon");
});

test("the full spirit blocks Partial Manifestation and enables Mimicry's confirmed Claw hit", async () => {
  const env = createEnv();
  await env.boot();
  const caster = env.addActor({ items: [{ name: "Mimicry", type: "spell" }] });
  const target = env.addActor({ name: "Target" });
  const second = env.addActor({ name: "Second" });
  const command = { id: "XevAb7ioZnXN3hOR", actor: caster, item: caster.items.find(i => i.name === "Mimicry") };
  const partial = { id: "Mxbd9ukf5kpkbMqD", actor: caster, item: { flags: { jjk5e: { technique: "Vengeful Spirit Manipulation" } } } };
  env.game.user.targets = new Set([{ actor: target }]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", command, {}), false);
  await caster.setFlag("jjk5e", "summonRegistry", { entries: { spirit1: activeSpirit } });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", partial, {}), false);
  assert.match(env.notes.at(-1)[1], /AlreadyManifested/);
  env.game.user.targets.add({ actor: second });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", command, {}), false);
  env.game.user.targets = new Set([{ actor: target }]);
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", command, {}), false);
  env.prompts.push(false);
  await env.jjk.recordMimicryDNA(caster);
  assert.equal(caster.getFlag("jjk5e", "mimicryDNA"), undefined);
  env.prompts.push(true, true);
  await env.jjk.recordMimicryDNA(caster);
  await env.jjk.recordMimicryDNA(caster);
  const recorded = caster.getFlag("jjk5e", "mimicryDNA");
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].uuid, target.uuid);
  await caster.setFlag("jjk5e", "summonRegistry", { entries: { spirit1: { ...activeSpirit, state: "dismissed" } } });
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", partial, {}), false);
});

test("Mimicry preserves sub-CR-5 summon choices and rejects stronger creatures from older copies", async () => {
  const env = createEnv();
  await env.boot();
  const eligible = env.addActor({ name: "Low CR", type: "npc", system: { details: { cr: 4 } } });
  const ineligible = env.addActor({ name: "High CR", type: "npc", system: { details: { cr: 5 } } });
  const caster = env.addActor({ items: [{ name: "Mixed copied summon", type: "spell", flags: { jjk5e: { copied: { uses: 2 } } },
    system: { activities: {
      mixed: { type: "summon", profiles: [{ uuid: eligible.uuid }, { uuid: ineligible.uuid }, { uuid: "Actor.missing" }] },
      high: { type: "summon", profiles: [{ uuid: ineligible.uuid }] },
      byCR: { type: "summon", summon: { mode: "cr" }, profiles: [{ cr: "1/2" }, { cr: "5" }, { cr: "@prof" }] }
    } } }, { name: "High-only summon", type: "spell",
    system: { activities: { high: { type: "summon", profiles: [{ uuid: ineligible.uuid }] } } } }] });
  const [mixed, high] = ["Mixed copied summon", "High-only summon"].map(name => caster.items.find(item => item.name === name));
  const data = await env.jjk.mimicryCopyData(mixed);
  assert.deepEqual(Array.from(data.system.activities.mixed.profiles, profile => profile.uuid), [eligible.uuid]);
  assert.deepEqual(Array.from(data.system.activities.byCR.profiles, profile => profile.cr), ["1/2"]);
  assert.equal(data.system.activities.high, undefined);
  assert.equal(mixed.system.activities.mixed.profiles.length, 3);
  assert.equal(await env.jjk.mimicryCopyData(high), null);
  assert.equal(env.Hooks.call("dnd5e.preSummonToken", { item: mixed }, {}, { actor: ineligible }), false);
  assert.equal(env.Hooks.call("dnd5e.preSummonToken", { item: mixed }, {}, { actor: eligible }), true);
  assert.equal(env.Hooks.call("dnd5e.preSummonToken", { item: high }, {}, { actor: ineligible }), true);
});

test("a summoned spirit records its user's CE modifier for the beam", async () => {
  const env = createEnv(); await env.boot();
  const user = env.addActor({ name: "Yuta", system: { abilities: { cha: { value: 20 } } } });
  await user.setFlag("jjk5e", "ceAbility", "cha");
  const summoned = env.addActor({ name: "Vengeful Spirit", flags: { jjk5e: { summonerCEMod: 0 } } });
  await env.Hooks.run("createToken", { actor: summoned, flags: { jjk5e: { summonedBy: user.uuid } } });
  await env.settle();
  assert.equal(summoned.getFlag("jjk5e", "summonerCEMod"), env.jjk.ceMod(user));
  assert.ok(env.jjk.ceMod(user) > 0);
});

test("Mimicry pays for a confirmed attempt and replaces only the chosen copy on success", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const source = read("data/jjk5e-techniques.json").documents.find(doc => doc.name === "Mimicry");
  source.flags.jjk5e.gmGranted = true;
  const donor = env.addActor({ name: "Donor", items: [{ name: "Seen feature", type: "spell", flags: { jjk5e: { technique: "Limitless" } } }] });
  const copy = (name, at) => ({ name, type: "spell", flags: { jjk5e: { copied: { uses: 2, max: 2, at } } } });
  const caster = env.addActor({ items: [source, copy("Old copy", 1), copy("Newer copy", 2),
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "12", spent: 0 } }, flags: { jjk5e: { cePool: true } } }],
  system: { details: { level: 6 }, abilities: { wis: { value: 14 } } },
  flags: { jjk5e: { mimicryDNA: [{ uuid: donor.uuid }] } } });
  const old = caster.items.find(owned => owned.name === "Old copy");
  const newer = caster.items.find(owned => owned.name === "Newer copy");
  const item = caster.items.find(owned => owned.name === "Mimicry");
  const config = item.system.activities["4fgZQbTNRVg0yeXw"];
  const activity = { ...config, id: config._id, uuid: `${item.uuid}.Activity.${config._id}`, item, actor: caster, use: async usage => {
    assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, usage, {}, {}), true);
    assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, usage, {}), true);
    await env.Hooks.run("dnd5e.postUseActivity", activity, usage, {});
    return true;
  } };
  const choice = { pick: 0, limb: true, replace: [newer.id] };
  const pool = env.jjk.findPool(caster);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {}), false);
  env.prompts.push(null, { ...choice, replace: [] }, choice, choice);
  assert.equal(await env.jjk.promptMimicry(caster, activity), false);
  assert.equal(await env.jjk.promptMimicry(caster, activity), false);
  assert.equal(pool.system.uses.spent, 0);
  env.dice.push(1, 20);
  assert.equal(await env.jjk.promptMimicry(caster, activity), true);
  assert.equal(pool.system.uses.spent, 3);
  assert.ok(caster.items.has(newer.id));
  assert.equal(await env.jjk.promptMimicry(caster, activity), true);
  assert.equal(pool.system.uses.spent, 6);
  assert.ok(caster.items.has(old.id));
  assert.equal(caster.items.has(newer.id), false);
  const copied = caster.items.find(owned => owned.flags?.jjk5e?.originalName === "Seen feature");
  assert.equal(copied.flags.jjk5e.copied.uses, 4);
  const useCopy = { id: "copied-use", item: copied, actor: caster, type: "utility" };
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", useCopy, { scaling: 2 }, {}), false);
  assert.match(env.notes.at(-1)[1], /Mimicry.BaseOnly/);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", useCopy, {}, {}), true);
  const useResult = {};
  await env.Hooks.run("dnd5e.postUseActivity", useCopy, {}, useResult);
  await env.Hooks.run("dnd5e.postUseActivity", useCopy, {}, useResult);
  assert.equal(copied.flags.jjk5e.copied.uses, 3);
  assert.deepEqual(env.errors, []);
});

test("2.18.1 · dnd5e summons: the summoner comes from flags.dnd5e.summon.origin on the summoned actor", async () => {
  const env = createEnv(); await env.boot();
  const user = env.addActor({ name: "Yuta", system: { abilities: { cha: { value: 18 } } } });
  await user.setFlag("jjk5e", "ceAbility", "cha");
  const [manifest] = await user.createEmbeddedDocuments("Item", [{ name: "Vengeful Spirit Manifestation", type: "feat" }]);
  const summoned = env.addActor({ name: "Vengeful Spirit", flags: { jjk5e: { summonerCEMod: 0 }, dnd5e: { summon: { origin: manifest.uuid } } } });
  await env.Hooks.run("createToken", { actor: summoned, flags: {} });
  await env.settle();
  assert.equal(summoned.getFlag("jjk5e", "summonerCEMod"), env.jjk.ceMod(user));
  assert.equal(env.jjk.ceMod(user), 4);
});

test("native placement uses the summoner proficiency for AC, HP and the CE pool", async () => {
  const env = createEnv(); await env.boot();
  const source = env.addActor(structuredClone(spirit));
  const basePool = env.jjk.findPool(source);
  for (const pb of [2, 4, 6]) {
    const caster = env.addActor({ system: { attributes: { prof: pb } } });
    const config = { actor: source, tokenUpdates: {}, actorUpdates: {
      effects: [{ _id: "dnd5eHPBonus0000" }, { _id: "dnd5eMatchProfic" }],
      items: [], "system.attributes.ac.override": 99
    } };
    env.Hooks.call("dnd5e.preSummonToken", { actor: caster }, {}, config);
    const delta = config.actorUpdates;
    assert.equal(config.tokenUpdates.actorLink, false);
    assert.equal(delta["system.attributes.ac.override"], undefined);
    assert.equal(delta["system.attributes.ac.flat"], 13 + pb);
    assert.equal(delta["system.attributes.hp.max"], 80 + 10 * pb);
    assert.equal(delta["system.attributes.hp.value"], 80 + 10 * pb);
    assert.equal(delta.items[0]._id, basePool.id);
    assert.equal(delta.items[0].system.uses.max, String(10 * pb));
    assert.equal(delta.items[0].system.uses.spent, 0);
    assert.deepEqual(Array.from(delta.effects, effect => effect._id), ["dnd5eMatchProfic"]);
  }
  assert.equal(source.system.attributes.ac.flat, 13);
  assert.equal(source.system.attributes.hp.max, 80);
  assert.equal(basePool.system.uses.max, "10 * @prof");
});

test("Stronger Bond applies the chosen abilities and temp HP only to the spirit token", async () => {
  const env = createEnv(); await env.boot();
  const source = env.addActor(structuredClone(spirit));
  const caster = env.addActor({ system: { attributes: { prof: 4, hp: { value: 37, max: 60 } } },
    items: [{ name: "Stronger Bond", type: "spell" }] });
  env.prompts.push(["str", "str"], ["str", "wis"]);
  assert.equal(await env.jjk.chooseStrongerBond(caster), false);
  assert.equal(await env.jjk.chooseStrongerBond(caster), true);
  const config = { actor: source, tokenUpdates: {}, actorUpdates: { effects: [], items: [] } };
  env.Hooks.call("dnd5e.preSummonToken", { actor: caster }, {}, config);
  assert.equal(config.actorUpdates["system.attributes.hp.temp"], 18);
  assert.equal(config.actorUpdates["flags.jjk5e.summonerCEMod"], env.jjk.ceMod(caster) + 1);
  assert.equal(config.actorUpdates["system.abilities.str.value"], 32);
  assert.equal(config.actorUpdates["system.abilities.str.max"], 32);
  assert.equal(config.actorUpdates["system.abilities.wis.value"], source.system.abilities.wis.value + 2);
  assert.equal(config.actorUpdates["system.abilities.wis.max"], 22);
  assert.equal(config.actorUpdates["system.abilities.dex.value"], undefined);
  assert.equal(source.system.abilities.str.value, 30);
  assert.equal(source.system.attributes.hp.temp ?? 0, 0);
});

test("Stronger Bond boosts the summoner's CE ability only while a full spirit remains active", async () => {
  const env = createEnv(); await env.boot();
  const caster = env.addActor({ items: [{ name: "Stronger Bond", type: "feat" }],
    flags: { jjk5e: { ceAbility: "cha" } } });
  const effect = () => caster.effects.find(entry => entry.flags?.jjk5e?.kind === "strongerBondCE");
  await env.jjk.syncStrongerBond(caster);
  assert.equal(effect(), undefined);
  await caster.setFlag("jjk5e", "summonRegistry", { entries: { spirit1: activeSpirit, spirit2: { ...activeSpirit, id: "spirit2" } } });
  await Promise.all([env.Hooks.run("jjk5e.summoned", caster, activeSpirit), env.Hooks.run("jjk5e.summoned", caster, activeSpirit)]);
  const id = effect().id;
  assert.deepEqual(env.jjk.effChanges(effect()).map(change => change.key), ["system.abilities.cha.value", "system.abilities.cha.max"]);
  await caster.setFlag("jjk5e", "ceAbility", "wis");
  await env.settle();
  assert.equal(effect().id, id);
  assert.deepEqual(env.jjk.effChanges(effect()).map(change => change.key), ["system.abilities.wis.value", "system.abilities.wis.max"]);
  await caster.setFlag("jjk5e", "summonRegistry", { entries: { spirit1: { ...activeSpirit, state: "dismissed" }, spirit2: { ...activeSpirit, id: "spirit2" } } });
  await env.Hooks.run("jjk5e.summonEnded", caster, activeSpirit);
  assert.equal(effect().id, id);
  await caster.setFlag("jjk5e", "summonRegistry", { entries: { spirit2: { ...activeSpirit, id: "spirit2", state: "dismissed" } } });
  await env.Hooks.run("jjk5e.summonEnded", caster, activeSpirit);
  assert.equal(effect(), undefined);
  assert.deepEqual(env.errors, []);
});

test("module fallback summons copy scaled stats without changing the actor template", async () => {
  const env = createEnv(); await env.boot();
  const caster = env.addActor({ system: { attributes: { prof: 5 } } });
  const source = env.addActor(structuredClone(spirit));
  source.getTokenDocument = async data => ({ toObject: () => data });
  const tokens = [];
  env.game.scenes.set("arena", { id: "arena", tokens,
    async createEmbeddedDocuments(type, data) { assert.equal(type, "Token"); tokens.push(...data); return data; }
  });
  assert.equal(await env.jjk.gmSummon({ actorUuid: caster.uuid, sourceUuid: source.uuid, name: source.name, sceneId: "arena" }), true);
  const token = tokens[0];
  assert.equal(token.actorLink, false);
  assert.equal(token.delta.system.attributes.ac.flat, 18);
  assert.equal(token.delta.system.attributes.hp.max, 130);
  assert.equal(token.delta.items[0].system.uses.max, "50");
  assert.equal(source.system.attributes.hp.max, 80);
});
