// 2.24: passive level features of innate techniques (pure rules + runtime against the Foundry mock).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import * as P from "../scripts/jjk5e-technique-passives.mjs";
import { resolveBarrierDamage, cleanBarrier } from "../scripts/jjk5e-barrier-engine.mjs";
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game ??= { i18n: { lang: "en" }, user: { id: "p1", isGM: false }, users: [], modules: { get: () => ({ active: false }) } };
const { TRACKERS } = await import("../scripts/jjk-technique-trackers.mjs");

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "40", spent: 0 } } };
const envs = [];
test.afterEach(() => { for (const env of envs.splice(0)) assert.deepEqual(env.errors.map((e) => e.stack ?? String(e)), []); });
async function setup(items = [POOL], system = {}) {
  const env = createEnv();
  envs.push(env);
  await env.boot();
  const actor = env.addActor({ name: "Tsukumo", system: { abilities: { wis: { value: 18 }, cha: { value: 10 } },
    attributes: { prof: 3, spell: { dc: 15 } }, ...system }, items: [POOL, ...items.filter((i) => i !== POOL)] });
  return { env, actor, J: env.jjk };
}
const spent = (actor) => actor.items.find((i) => i.name === "Cursed Energy").system.uses.spent;
function addScene(env) {
  const scene = { id: "Scene1", uuid: "Scene.Scene1", name: "Test", documentName: "Scene", grid: { size: 100, distance: 5 }, flags: {}, tokens: [], regions: [],
    dimensions: { sceneRect: { x: 0, y: 0, width: 4000, height: 4000 }, width: 4000, height: 4000 },
    async update(changes) { for (const [k, v] of Object.entries(changes)) { const p = k.split("."); let c = this; while (p.length > 1) { const x = p.shift(); c = c[x] ??= {}; } c[p[0]] = v?.__forced ? v.value : v; } return this; },
    async createEmbeddedDocuments(type, list) { const out = list.map((d, i) => ({ ...d, id: `R${this.regions.length + i}`, delete: async () => {} })); this.regions.push(...out); return out; },
    async updateEmbeddedDocuments(type, updates) { for (const u of updates) Object.assign(this.tokens.get(u._id), u); return updates; },
    getEmbeddedDocument() { return null; } };
  const list = [];
  list.get = (id) => list.find((t) => t.id === id);
  scene.tokens = list;
  env.game.scenes.set(scene.id, scene);
  return scene;
}
function addToken(scene, actor, { x = 1000, y = 1000, disposition = 1, flags = {} } = {}) {
  const tk = { id: `T${scene.tokens.length}`, get uuid() { return `${scene.uuid}.Token.${this.id}`; }, documentName: "Token", parent: scene, actor,
    actorId: actor?.id, x, y, width: 1, height: 1, elevation: 0, disposition, flags, isOwner: true };
  scene.tokens.push(tk);
  if (actor) actor.getActiveTokens = () => [tk];
  return tk;
}

/* ------------------------------------------------------------------ pure rules */

test("Grape Choux: the split needs the feature; dice spread evenly and only two blasts add the modifier", () => {
  const flags = { activityFeature: { split: "Grape Choux" } };
  assert.equal(P.missingActivityFeature(flags, "split", ["Granite Blast"]), "Grape Choux");
  assert.equal(P.missingActivityFeature(flags, "split", ["Granite Blast", "Grape Choux"]), "");
  assert.equal(P.missingActivityFeature(flags, "other", []), "");
  assert.deepEqual(P.grapeChouxSplit(5, 3), [{ dice: 2, addMod: true }, { dice: 2, addMod: true }, { dice: 1, addMod: false }]);
  assert.equal(P.grapeChouxSplit(2, 9).length, 2, "never more blasts than dice");
});

test("Eternal Flames: 3+ CE, margin 2/3/4 by level, half Ignition dice by level; a hit or a natural 1 does nothing", () => {
  assert.equal(P.eternalFlamesOn(2, true), false);
  assert.equal(P.eternalFlamesOn(3, false), false);
  assert.equal(P.eternalFlamesOn(3, true), true);
  assert.deepEqual([6, 11, 18].map(P.eternalFlamesMargin), [2, 3, 4]);
  assert.deepEqual([1, 6, 11, 18].map(P.ignitionDie), [6, 8, 10, 12]);
  const base = { natural: 10, targetsAC: [16], ignitionCE: 4, level: 6 };
  assert.deepEqual(P.eternalFlamesNearMiss({ ...base, total: 14 }), { formula: "4d8", half: true, margin: 2 });
  assert.equal(P.eternalFlamesNearMiss({ ...base, total: 13 }), null, "missed by 3 at 6th level");
  assert.equal(P.eternalFlamesNearMiss({ ...base, total: 16 }), null, "a hit");
  assert.equal(P.eternalFlamesNearMiss({ ...base, total: 15, natural: 1 }), null);
  assert.equal(P.eternalFlamesNearMiss({ ...base, total: 13, level: 11 })?.margin, 3);
});

test("Three is a Crowd, Iron Chords and Splurge numbers", () => {
  assert.equal(P.cloneDownRegain({ before: 5, after: 0, hasFeature: true }), 1);
  assert.equal(P.cloneDownRegain({ before: 0, after: 0, hasFeature: true }), 0);
  assert.equal(P.cloneDownRegain({ before: 5, after: 0, hasFeature: true, claimed: true }), 0);
  assert.equal(P.cloneDownRegain({ before: 5, after: 0, hasFeature: false }), 0);
  assert.equal(P.vocalCordsMax(31, false), 11);
  assert.equal(P.vocalCordsMax(31, true), 16);
  const vocal = TRACKERS["Cursed Speech"][0];
  assert.equal(vocal.max({ hpMax: 31 }, { items: [{ name: "Iron Chords" }] }), 16);
  assert.equal(vocal.max({ hpMax: 31 }, { items: [] }), 11);
  assert.equal(P.splurgeAllows({ actionBy: "recreation", uses: 2 }, 3, true), true);
  assert.equal(P.splurgeAllows({ actionBy: "recreation", uses: 3 }, 3, true), false);
  assert.equal(P.splurgeAllows({ actionBy: "other", uses: 0 }, 3, true), false);
  assert.equal(P.splurgeAllows({ actionBy: "recreation", uses: 1 }, 3, false), false);
});

test("Black Box Reinforcement: cap, split and the Dark Cube's numbers; Toughness reduces each hit before resistance", () => {
  assert.equal(P.reinforcementCap(4, 10, true), 4);
  assert.equal(P.reinforcementCap(4, 11, true), 8);
  assert.equal(P.reinforcementCap(4, 11, false), 0);
  assert.deepEqual(P.cleanReinforcements(6, { toughness: 2, size: 3 }), { persistence: 2, toughness: 2, size: 2 }, "size in pairs");
  assert.deepEqual(P.cleanReinforcements(8, { size: 8 }), { persistence: 4, toughness: 0, size: 4 }, "size stops at 20 ft");
  assert.deepEqual(P.cleanReinforcements(3, { toughness: 9 }), { persistence: 0, toughness: 3, size: 0 });
  assert.deepEqual(P.darkCubeStats({ prof: 3, ceMod: 4, ceDC: 15 }), { size: 10, minutes: 1, reduce: 0, hp: 24, ac: 20 });
  assert.deepEqual(P.darkCubeStats({ prof: 3, ceMod: 4, ceDC: 15, persistence: 3, toughness: 2, size: 4 }), { size: 20, minutes: 2, reduce: 2, hp: 54, ac: 21 });
  const b = cleanBarrier({ id: "abcdefghij123456", kind: "darkCube", hp: 20, max: 20, ac: 20, reduce: 3, resist: ["fire"] }, "abcdefghij123456");
  assert.equal(resolveBarrierDamage(b, { amount: 10, type: "slashing", eventId: "e1" }).applied, 7);
  assert.equal(resolveBarrierDamage(b, { amount: 10, type: "fire", eventId: "e2" }).applied, 3, "(10 − 3) halved");
  assert.equal(resolveBarrierDamage(b, { amount: 50, type: "psychic", eventId: "e3" }).applied, 0, "immune");
  assert.equal(resolveBarrierDamage(b, { amount: 2, type: "slashing", eventId: "e4" }).applied, 0);
});

test("Round of Applause: pairs of 2 or 4, and advantage only for a swap that creates or breaks melee contact", () => {
  assert.deepEqual(P.applausePairs(["a", "b", "c", "d"]), [["a", "b"], ["c", "d"]]);
  assert.equal(P.applausePairs(["a", "b", "c"]), null);
  assert.deepEqual(P.applausePairs(["a", "b", "c", "d", "e", "f"]), [["a", "b"], ["c", "d"]], "at most four");
  const enemy = { id: "e", side: "enemy", at: { x: 0, y: 0 } };
  // An ally that stood next to the enemy is swapped away.
  assert.equal(P.applauseAdvantage([{ id: "a", side: "ally", from: { x: 5, y: 0 }, to: { x: 50, y: 0 } },
    { id: "me", side: "ally", from: { x: 50, y: 0 }, to: { x: 5, y: 0 } }], [enemy]), true);
  // Nobody near anybody before or after.
  assert.equal(P.applauseAdvantage([{ id: "a", side: "ally", from: { x: 30, y: 0 }, to: { x: 60, y: 0 } },
    { id: "me", side: "ally", from: { x: 60, y: 0 }, to: { x: 30, y: 0 } }], [enemy]), false);
  // An enemy teleported next to an ally.
  assert.equal(P.applauseAdvantage([{ id: "e", side: "enemy", from: { x: 100, y: 0 }, to: { x: 5, y: 0 } },
    { id: "x", side: null, from: { x: 5, y: 0 }, to: { x: 100, y: 0 } }], [{ id: "a", side: "ally", at: { x: 0, y: 0 } }]), true);
});

/* ------------------------------------------------------------------ runtime */

test("runtime: the Grape Choux split is blocked without the feature", async () => {
  const blast = { name: "Granite Blast", type: "spell", flags: { jjk5e: { technique: "Cursed Cannon", activityFeature: { split: "Grape Choux" } } } };
  const { env, actor } = await setup([blast]);
  const item = actor.items.find((i) => i.name === "Granite Blast");
  const use = (id) => env.Hooks.call("dnd5e.preUseActivity", { id, item, actor, type: "attack" }, {});
  assert.equal(use("split"), false);
  assert.match(env.notes.at(-1)[1], /ActivityFeature/);
  await actor.createEmbeddedDocuments("Item", [{ name: "Grape Choux", type: "feat" }]);
  env.notes.length = 0;
  use("split");
  assert.ok(!env.notes.some(([, m]) => /ActivityFeature/.test(m)));
});

test("runtime: Splurge lets Recreation reuse the action up to proficiency bonus; other actions still block", async () => {
  const rec = { name: "Recreation", type: "spell", flags: { jjk5e: { technique: "Contractual Recreation" } } };
  const { env, actor, J } = await setup([rec, { name: "Splurge", type: "feat" }]);
  env.game.combat = { id: "C1", started: true, round: 1, turn: 0, combatant: { id: "c1", actor } };
  env.game.modules.delete("midi-qol");
  const item = actor.items.find((i) => i.name === "Recreation");
  const act = { id: "obj", item, actor, activation: { type: "action" } };
  for (let i = 0; i < 3; i++) { assert.equal(J.actionGate(actor, act), true, `receipt ${i + 1}`); J.recordTurnActivity(act, {}); }
  assert.equal(J.actionGate(actor, act), false, "prof 3: a fourth receipt needs another action");
  // Without Splurge: one receipt per action.
  await actor.deleteEmbeddedDocuments("Item", [actor.items.find((i) => i.name === "Splurge").id]);
  env.game.combat = { id: "C2", started: true, round: 1, turn: 0, combatant: { id: "c1", actor } };
  J.recordTurnActivity(act, {});
  assert.equal(J.actionGate(actor, act), false);
});

test("runtime: Three is a Crowd gives the creator 1 CE once when a clone drops to 0 HP", async () => {
  const { env, actor, J } = await setup([{ name: "Three is a Crowd", type: "feat" }]);
  const clone = env.addActor({ name: "Clone", system: { attributes: { hp: { value: 10, max: 10 } } } });
  clone.token = { flags: { jjk5e: { cloneOrigin: actor.uuid } }, async setFlag(m, k, v) { this.flags.jjk5e[k] = v; } };
  await actor.items.find((i) => i.name === "Cursed Energy").update({ "system.uses.spent": 5 });
  await clone.update({ "system.attributes.hp.value": 0 }); await env.settle();
  assert.equal(spent(actor), 4);
  await clone.update({ "system.attributes.hp.value": 3 }); await env.settle();
  await clone.update({ "system.attributes.hp.value": 0 }); await env.settle();
  assert.equal(spent(actor), 4, "once per clone");
});

test("runtime: Eternal Flames posts half Ignition damage on a near miss with a melee weapon", async () => {
  const { env, actor, J } = await setup([{ name: "Eternal Flames", type: "feat" }], { details: { level: 6 } });
  await actor.setFlag("jjk5e", "ignition", 3);
  const weapon = { type: "weapon" };
  const activity = { item: weapon, actor, attack: { type: { value: "melee" } } };
  env.dice.push(4, 4, 3);
  assert.equal(await J.eternalFlamesMiss(actor, activity, { total: 13, natural: 9, targetsAC: [15] }), 5, "(4+4+3)/2");
  assert.match(String(env.chat.at(-1).flavor), /Eternal Flames/);
  assert.equal(await J.eternalFlamesMiss(actor, activity, { total: 12, natural: 9, targetsAC: [15] }), null, "missed by 3");
  await actor.setFlag("jjk5e", "ignition", 2);
  assert.equal(await J.eternalFlamesMiss(actor, activity, { total: 14, natural: 9, targetsAC: [15] }), null, "only at 3+ CE");
});

test("runtime: Eternal Flames makes the burning weapon's damage ignore fire resistance", async () => {
  const { env, actor } = await setup([{ name: "Eternal Flames", type: "feat" }, { name: "Katana", type: "weapon" }]);
  await actor.setFlag("jjk5e", "ignition", 4);
  const katana = actor.items.find((i) => i.name === "Katana");
  const target = env.addActor({ name: "Target" });
  const options = { originatingMessage: { system: { item: { uuid: katana.uuid } } } };
  env.Hooks.call("dnd5e.preCalculateDamage", target, [{ type: "fire", value: 10 }], options);
  assert.ok(options.ignore.resistance.has("fire"));
  const none = { originatingMessage: { system: { item: { uuid: katana.uuid } } } };
  env.Hooks.call("dnd5e.preCalculateDamage", target, [{ type: "slashing", value: 10 }], none);
  assert.equal(none.ignore, undefined);
});

test("runtime: Dark Cube with reinforcements becomes a barrier with the split applied by the GM", async () => {
  const cube = { name: "Dark Cube", type: "spell", flags: { jjk5e: { technique: "Black Box", ceCosts: { c: 2 } } } };
  const { env, actor, J } = await setup([cube, { name: "Black Box Reinforcement", type: "feat" }]);
  const scene = addScene(env);
  const tk = addToken(scene, actor);
  const item = actor.items.find((i) => i.name === "Dark Cube");
  actor.system.attributes.spell.dc = 26;
  const out = await J.handleBarrierQuery({ op: "create", requestId: "d", kind: "darkCube", sceneId: scene.id, actorUuid: actor.uuid,
    tokenUuid: tk.uuid, itemUuid: item.uuid, extra: 9, split: { toughness: 1, size: 2 } }, { user: env.game.user });
  const b = J.sceneBarriers(scene).entries[out.id];
  // CE mod +4 at level 5 → 4 reinforcements: toughness 1, size 2, persistence 1.
  assert.equal(b.kind, "darkCube");
  assert.equal(b.reduce, 1); assert.equal(b.size, 15); assert.equal(b.max, 3 * 2 * 4 + 10); assert.equal(b.ac, 20);
  assert.deepEqual([...b.immune], []);
  assert.equal(J.resolveBarrierDamage(b, { amount: 40, type: "poison", eventId: "p" }).applied, 0, "profile immunity");
});

test("runtime: Perfect Cube registers five paid reinforcements and resists typed and untyped damage", async () => {
  const { env, actor, J } = await setup([{ name: "Perfect Cube", type: "spell", flags: { jjk5e: { technique: "Black Box", perfectCubeCast: "cast", ceCosts: { cast: 7 } } } },
    { name: "Barrier Intruder", type: "feat" }]);
  const scene = addScene(env), token = addToken(scene, actor);
  const item = actor.items.find(owned => owned.name === "Perfect Cube");
  const out = await J.handleBarrierQuery({ op: "create", requestId: "pc", kind: "darkCube", sceneId: scene.id,
    actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, split: { toughness: 1, size: 2 } }, { user: env.game.user });
  const cube = J.sceneBarriers(scene).entries[out.id];
  assert.equal(cube.perfect, true);
  assert.equal(cube.reduce, 1);
  assert.equal(cube.size, 15);
  assert.equal(cube.max, 44);
  assert.equal(cube.ac, 21);
  for (const type of ["", "fire"]) assert.equal(J.resolveBarrierDamage(cube, { amount: 10, type, eventId: type || "none" }).applied, 4);
  assert.equal(J.resolveBarrierDamage(cube, { amount: 10, type: "psychic", eventId: "immune" }).applied, 0);
  const intrusion = await J.handleBarrierQuery({ op: "intrude", requestId: "try", sceneId: scene.id, barrierId: cube.id,
    actorUuid: actor.uuid, tokenUuid: token.uuid }, { user: env.game.user });
  assert.equal(intrusion, null);
  token.update = async () => token;
  const pool = actor.items.find(owned => owned.name === "Cursed Energy");
  await pool.update({ "system.uses.spent": 7 });
  const activity = { id: "cast", type: "save", item, actor };
  const placement = { kind: "darkCube", requestId: "out-of-range", sceneId: scene.id, actorUuid: actor.uuid,
    tokenUuid: token.uuid, itemUuid: item.uuid, point: { x: 2000, y: 1050 } };
  assert.equal(await J.finishBarrierRequest(actor, item, activity, {}, placement), null);
  assert.equal(spent(actor), 0, "the refused cast reimburses the paid CE");
  assert.equal(Object.keys(J.sceneBarriers(scene).entries).length, 1);
});

test("runtime: Primordial Gap upgrades a Dark Cube placed inside the caster's own domain", async () => {
  const { env, actor, J } = await setup([
    { name: "Dark Cube", type: "spell" },
    { name: "Domain Expansion: Primordial Gap", type: "spell", flags: { jjk5e: { domainActivity: "open" } } }
  ]);
  const scene = addScene(env), token = addToken(scene, actor);
  const item = actor.items.find(owned => owned.name === "Dark Cube");
  const domain = actor.items.find(owned => owned.name === "Domain Expansion: Primordial Gap");
  await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Primordial Gap", flags: { jjk5e: { domainOpen: true } } }]);
  await J.setDomain(actor, { open: true, domainItemUuid: domain.uuid, sceneId: scene.id, tokenUuid: token.uuid, x: 1050, y: 1050, radius: 10 });
  const placed = async (requestId, x) => {
    const out = await J.handleBarrierQuery({ op: "create", requestId, kind: "darkCube", sceneId: scene.id,
      actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point: { x, y: 1050 } }, { user: env.game.user });
    return J.sceneBarriers(scene).entries[out.id];
  };
  const inside = await placed("inside", 1100), outside = await placed("outside", 1450);
  assert.equal(inside.perfect, true);
  assert.equal(inside.max, 24, "the domain upgrade adds no paid reinforcements");
  assert.equal(outside.perfect, false);
});

test("runtime: Round of Applause swaps two pairs and grants advantage on the next attack", async () => {
  const { env, actor, J } = await setup([{ name: "Round of Applause", type: "feat", flags: { jjk5e: { technique: "Boogie Woogie" } } }]);
  const scene = addScene(env);
  const me = addToken(scene, actor, { x: 0, y: 0 });
  const ally = env.addActor({ name: "Ally" }), foe = env.addActor({ name: "Foe" }), foe2 = env.addActor({ name: "Foe 2" }), ally2 = env.addActor({ name: "Ally 2" });
  const a = addToken(scene, ally, { x: 100, y: 0 });          // 5 ft from the first foe
  const f = addToken(scene, foe, { x: 200, y: 0, disposition: -1 });
  const g = addToken(scene, foe2, { x: 600, y: 0, disposition: -1 });
  const b = addToken(scene, ally2, { x: 1000, y: 0 });
  await J.GM_EXTRA.tokenSwap({ sceneId: scene.id, sourceId: me.id, pairs: [[a.id, b.id], [g.id, me.id]], actorUuid: actor.uuid });
  assert.deepEqual([a.x, b.x, g.x, me.x], [1000, 100, 0, 600]);
  assert.ok(actor.getFlag("jjk5e", "applauseAdvantage"));
  const config = { subject: { actor, attack: { type: { value: "melee" } } } };
  J.onPreRollAttack(config); await env.settle();
  assert.equal(config.advantage, true);
  assert.equal(actor.getFlag("jjk5e", "applauseAdvantage"), undefined, "only the next attack");
  // Without the feature, pairs are refused.
  const before = [a.x, b.x];
  await actor.deleteEmbeddedDocuments("Item", [actor.items.find((i) => i.name === "Round of Applause").id]);
  await J.GM_EXTRA.tokenSwap({ sceneId: scene.id, sourceId: me.id, pairs: [[a.id, b.id]], actorUuid: actor.uuid });
  assert.deepEqual([a.x, b.x], before);
});
