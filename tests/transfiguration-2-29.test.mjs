// 2.29: Idle Transfiguration makes Transfigured Creatures; tokens at 0 HP are marked; domain zones stay out of sight.
import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../scripts/jjk5e-transfiguration.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const caster = { uuid: "Actor.c", type: "character" };
const npc = (extra = {}) => ({ uuid: "Actor.n", type: "npc", system: { details: { type: { value: "humanoid" } } }, flags: {}, ...extra });

test("eligibility: necrotic from the technique, NPC dropped to 0, never a Construct or a second time", () => {
  assert.equal(T.transfigEligible({ target: npc(), caster, before: 8, after: 0 }).ok, true);
  assert.equal(T.transfigEligible({ target: npc(), caster, before: 8, after: 3 }).reason, "notDown");
  assert.equal(T.transfigEligible({ target: npc(), caster, before: 0, after: 0 }).reason, "notDown", "already at 0");
  assert.equal(T.transfigEligible({ target: npc({ system: { details: { type: { value: "construct" } } } }), caster, before: 5, after: 0 }).reason, "construct");
  assert.equal(T.transfigEligible({ target: npc({ type: "character" }), caster, before: 5, after: 0 }).reason, "notNpc");
  assert.equal(T.transfigEligible({ target: npc({ flags: { jjk5e: { transfigured: { caster: "x" } } } }), caster, before: 5, after: 0 }).reason, "already");
  const item = { flags: { jjk5e: { technique: "Idle Transfiguration" } } };
  assert.equal(T.transfigSource(item, [{ options: { type: "necrotic" } }]), true);
  assert.equal(T.transfigSource(item, [{ options: { type: "slashing" } }]), false, "foreign damage type");
  assert.equal(T.transfigSource(item, [{ options: { type: "fire", types: ["fire", "necrotic"] } }]), false, "the chosen damage type takes precedence");
  assert.equal(T.transfigSource({ flags: { jjk5e: { technique: "Shrine" } } }, [{ options: { type: "necrotic" } }]), false, "foreign technique");
});

test("cap is level × CE modifier; mental scores drop to 4 and feed the physical ones", () => {
  assert.equal(T.transfigCap(6, 3), 18);
  assert.equal(T.transfigCap(6, -1), 0);
  assert.equal(T.transfigRoom(18, 18), 0);
  const { scores, spare } = T.transfigAbilities({ str: { value: 12 }, dex: { value: 10 }, con: { value: 14 }, int: { value: 10 }, wis: { value: 8 }, cha: { value: 3 } });
  assert.deepEqual([scores.int, scores.wis, scores.cha], [4, 4, 3]);
  assert.equal(spare, 10);
  assert.equal(scores.str + scores.dex + scores.con, 36 + 10);
});

test("transfigured data: undead, AC 10 + Dex, no techniques or proficiencies, a d6 strike, linked to the caster", () => {
  const src = { name: "Thug", type: "npc", img: "t.webp", system: { abilities: { str: { value: 14, proficient: 1 }, dex: { value: 14 }, con: { value: 12 }, int: { value: 10 }, wis: { value: 10 }, cha: { value: 10 } },
    skills: { ath: { value: 1 } }, details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 22 }, ac: { calc: "natural", flat: 15 } }, traits: { important: true } },
    items: [{ _id: "a", name: "Bite", type: "weapon", system: { type: { value: "natural" }, damage: { base: { number: 2, denomination: 8 } } } },
      { _id: "b", name: "Cleave", type: "feat", flags: { jjk5e: { technique: "Shrine" } } }, { _id: "c", name: "Sword", type: "weapon", system: { type: { value: "martialM" } } }],
    flags: { jjk5e: { ceCurrent: 5 } } };
  const d = T.transfiguredActorData(src, { caster: "Actor.c", eventId: "m:1", folder: "F" });
  assert.equal(d.system.details.type.value, "undead");
  assert.equal(d.system.attributes.ac.flat, 10 + Math.floor((d.system.abilities.dex.value - 10) / 2));
  assert.equal(d.system.attributes.hp.value, 22);
  assert.equal(d.system.skills.ath.value, 0);
  assert.equal(d.system.abilities.str.proficient, 0);
  assert.equal(d.system.traits.important, false);
  assert.deepEqual(d.items.map((i) => i.name), ["Bite", "Transfigured Strike"]);
  assert.equal(d.items[0].system.damage.base.denomination, 8, "the existing natural weapon keeps its damage");
  assert.equal(d.items[1].system.damage.base.denomination, 6, "the unarmed strike rolls a d6");
  assert.equal(d.items[1].system.proficient, 0);
  assert.equal(d.flags.jjk5e.transfigured.caster, "Actor.c");
  assert.equal(d.flags.jjk5e.personalFor, "Actor.c");
  assert.equal(d.flags.jjk5e.ceCurrent, undefined);
  assert.match(T.TRANSFIG_STRIKE_ID, /^[A-Za-z0-9]{16}$/);
});

test("downed: ordinary NPC dies, important NPC and PC fall unconscious, three failures kill, healing clears", () => {
  assert.deepEqual(T.downedStatus({ type: "npc", hp: 0 }), { apply: "dead" });
  assert.deepEqual(T.downedStatus({ type: "npc", important: true, hp: 0 }), { apply: "unconscious" });
  assert.deepEqual(T.downedStatus({ type: "character", hp: 0 }), { apply: "unconscious" });
  assert.deepEqual(T.downedStatus({ type: "character", hp: 0, failures: 3, statuses: ["unconscious"] }), { apply: "dead" });
  assert.equal(T.downedStatus({ type: "npc", hp: 0, statuses: ["dead"] }), null);
  assert.deepEqual(T.downedStatus({ type: "character", hp: 4, statuses: ["unconscious"] }), { remove: ["unconscious"] });
  assert.equal(T.downedStatus({ type: "vehicle", hp: 0 }), null);
  assert.equal(T.downedStatus({ type: "character", hp: 5, statuses: ["dead"] }), null, "a dead PC stays dead when healed");
  assert.deepEqual(T.downedStatus({ type: "npc", hp: 5, statuses: ["dead"] }), { remove: ["dead"] });
});

async function setup() {
  // 2.31.3: these tests check the creation itself; the default asks the caster first (see clones-transfig-2-31-1).
  const env = createEnv({ settings: { transfigOffer: false } });
  await env.boot();
  env.game.user.isGM = true;
  const sorcerer = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 3 }, abilities: { wis: { value: 14 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration" } } }] });
  const victim = env.addActor({ type: "npc", name: "Thug", system: { details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 20 } } } });
  return { env, sorcerer, victim, J: env.jjk };
}

test("GM creates one transfigured copy per event; duplicates, constructs and a full reserve do nothing", async () => {
  const { env, sorcerer, victim, J } = await setup();
  const cap = J.transfigCapOf(sorcerer);
  assert.equal(cap, 3 * 2);
  const [first, twin] = await Promise.all([
    J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: sorcerer.uuid, eventId: "m1:a" }),
    J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: sorcerer.uuid, eventId: "midi:a" })]);
  assert.deepEqual([first, twin], [true, false], "dnd5e and Midi reporting the same hit at once make one copy");
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: sorcerer.uuid, eventId: "m1:a" }), false, "same event");
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: sorcerer.uuid, eventId: "m2:a" }), false, "already transfigured");
  const copies = [...env.game.actors].filter((a) => a.flags?.jjk5e?.transfigured);
  assert.equal(copies.length, 1);
  assert.equal(copies[0].system.details.type.value, "undead");
  assert.equal(J.transfigReserveOf(sorcerer).length, 1);
  assert.equal(sorcerer.getFlag("jjk5e", "techTrackers").souls.value, 1, "Soul Multiplicity tracker follows the reserve");
  const golem = env.addActor({ type: "npc", name: "Golem", system: { details: { type: { value: "construct" } }, attributes: { hp: { value: 0, max: 30 } } } });
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: golem.uuid, casterUuid: sorcerer.uuid, eventId: "m3:g" }), false);
  for (let i = 0; i < 6; i++) {
    const v = env.addActor({ type: "npc", name: `V${i}`, system: { attributes: { hp: { value: 0, max: 5 } } } });
    await J.GM_EXTRA.transfigure({ targetUuid: v.uuid, casterUuid: sorcerer.uuid, eventId: `x${i}` });
  }
  assert.equal(J.transfigReserveOf(sorcerer).length, cap, "never above level × CE mod");
  const one = J.transfigReserveOf(sorcerer)[0];
  assert.equal(await J.GM_EXTRA.releaseTransfigured({ actorUuid: sorcerer.uuid, id: one.id }), true);
  assert.equal(J.transfigReserveOf(sorcerer).length, cap - 1);
  assert.equal(await J.GM_EXTRA.releaseTransfigured({ actorUuid: "Actor.other", id: J.transfigReserveOf(sorcerer)[0].id }), false, "only the caster's");
  assert.deepEqual(env.errors, []);
});

test("damage path: only necrotic from the technique that drops an NPC to 0 queues a transfiguration", async () => {
  const { sorcerer, J } = await setup();
  const item = sorcerer.items.find((i) => i.name === "Transfiguration");
  const target = { uuid: "Actor.t", type: "npc", system: { attributes: { hp: { value: 6 } }, details: { type: { value: "beast" } } }, flags: {} };
  const options = { originatingMessage: { id: "msg", rolls: [{ options: { type: "necrotic" } }], getAssociatedActivity: () => ({ item, actor: sorcerer }) } };
  J.captureTransfiguration(target, 6, { "system.attributes.hp.value": 0 }, options);
  assert.equal(J.pendingTransfig.get(options)?.get("Actor.t")?.eventId, "msg:Actor.t");
  const foreign = { originatingMessage: { id: "m2", rolls: [{ options: { type: "fire" } }], getAssociatedActivity: () => ({ item, actor: sorcerer }) } };
  J.captureTransfiguration(target, 6, { "system.attributes.hp.value": 0 }, foreign);
  assert.equal(J.pendingTransfig.get(foreign), undefined);
});

test("the owner can deploy and store a linked NPC without resetting its HP or duplicating it across scenes", async () => {
  const { env, sorcerer, victim, J } = await setup();
  const player = { id: "player", active: true, viewedScene: "table", isGM: false };
  sorcerer.ownership = { [player.id]: 3 };
  sorcerer.testUserPermission = (u, level) => u.id === player.id && level === "OWNER";
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: sorcerer.uuid, eventId: "test-deploy" }), true);
  const copy = [...env.game.actors].find(actor => actor.flags?.jjk5e?.transfigured?.caster === sorcerer.uuid);
  assert.equal(copy.ownership[player.id], 3);
  assert.equal(copy.items.find(item => item.flags?.jjk5e?.transfiguredStrike).system.activities[T.TRANSFIG_STRIKE_ID].attack.ability, "str");
  const scene = {
    id: "table", grid: { size: 100 }, dimensions: { sceneRect: { x: 0, y: 0, width: 600, height: 600 } },
    tokens: [{ id: "source", actorId: sorcerer.id, actorLink: true, x: 200, y: 200, width: 1, height: 1 }],
    async createEmbeddedDocuments(kind, entries) {
      assert.equal(kind, "Token");
      const tokens = entries.map(entry => ({ ...entry, id: "npc-token", actor: copy }));
      this.tokens.push(...tokens);
      return tokens;
    },
    async deleteEmbeddedDocuments(kind, ids) {
      assert.equal(kind, "Token");
      this.tokens = this.tokens.filter(token => !ids.includes(token.id));
    }
  };
  const second = { ...scene, id: "other", tokens: [...scene.tokens] };
  env.game.scenes.set(scene.id, scene);
  env.game.scenes.set(second.id, second);
  copy.getTokenDocument = async (data, { parent }) => ({ toObject: () => ({ ...data, actorId: copy.id, sceneId: parent.id }) });
  const payload = { sceneId: scene.id, actorUuid: sorcerer.uuid, id: copy.id };
  const request = (action, args, user = player) => J.handleTechQuery({ action, payload: args }, { user });
  assert.equal(await request("deployTransfigured", payload, { ...player, id: "bystander" }), false);
  assert.equal(await request("deployTransfigured", { ...payload, sceneId: second.id }), false);
  assert.equal(await request("deployTransfigured", payload), true);
  assert.equal(scene.tokens[1].actorLink, true);
  assert.equal(await request("deployTransfigured", { ...payload, sceneId: second.id }, { ...player, viewedScene: second.id }), false);
  await copy.update({ "system.attributes.hp.value": 6 });
  assert.equal(await request("storeTransfigured", payload), true);
  assert.equal(J.transfigReserveOf(sorcerer)[0].deployed, 0);
  assert.equal(await request("deployTransfigured", payload), true);
  assert.equal(scene.tokens[1].actor.system.attributes.hp.value, 6);
});

test("negative HP is raised to 0 before it is written", async () => {
  const { J } = await setup();
  const flat = { "system.attributes.hp.value": -2 };
  J.clampNegativeHP({}, flat);
  assert.equal(flat["system.attributes.hp.value"], 0);
  const nested = { system: { attributes: { hp: { value: -7 } } } };
  J.clampNegativeHP({}, nested);
  assert.equal(nested.system.attributes.hp.value, 0);
});

test("domain zones default to the Regions layer only", async () => {
  const { env, J } = await setup();
  env.context.CONST.REGION_VISIBILITY = { LAYER: 0, GAMEMASTER: 1, ALWAYS: 2 };
  assert.equal(J.zoneVisibility("layer"), 0);
  assert.equal(J.zoneVisibility("gm"), 1);
  assert.equal(J.zoneVisibility("always"), 2);
  assert.equal(J.zoneVisibility(), 0, "default setting");
});
