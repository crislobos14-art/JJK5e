// 2.31.1: lighter clone tokens, Transfiguration reported from a player's client, and the storage activity.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("a combat clone has no vision, no light and no detection modes; a Body Clone keeps its senses", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const made = [];
  const scene = { id: "s", grid: { size: 100 }, tokens: [],
    createEmbeddedDocuments: async (_t, list) => { made.push(...list); return list.map((d, i) => ({ ...d, id: `c${made.length}${i}`, uuid: `Scene.s.Token.c${i}`, setFlag: async () => {} })); },
    deleteEmbeddedDocuments: async () => [] };
  const actor = env.addActor({ type: "character", name: "Mai", system: { attributes: { hp: { value: 30, max: 30 }, ac: { value: 14 } } } });
  actor.getTokenDocument = async (data) => ({ toObject: () => ({ _id: "x", ...data }) });
  const source = { id: "src", x: 500, y: 500, width: 1, height: 1, disposition: 1, baseActor: actor };
  const ok = await env.jjk.createCombatClone(actor, 1, { scene, source, body: false, energy: { cost: 0 } });
  assert.equal(ok, true);
  assert.equal(made[0].sight.enabled, false);
  assert.ok(!Array.isArray(made[0].detectionModes), "Foundry 14 keeps detection modes as an object; no array is written");
  assert.equal(made[0].light.dim, 0);
});

test("a kill seen on a player's client asks the GM through the technique query", async () => {
  // With "Ask before transfiguring" off: straight to the GM (with it on, the player gets the pop-up first).
  const env = createEnv({ settings: { transfigOffer: false } });
  await env.boot();
  env.game.user.isGM = false;
  const asked = [];
  env.game.users.activeGM = { query: async (name, data) => { asked.push([name, data]); return true; } };
  await env.jjk.requestTransfiguration({ targetUuid: "Actor.t", casterUuid: "Actor.c", eventId: "e" });
  assert.equal(asked.length, 1);
  assert.equal(asked[0][1].action, "transfigureTarget");
  assert.equal(asked[0][1].payload.actorUuid, "Actor.c");
  assert.equal(asked[0][1].payload.targetUuid, "Actor.t");
});

test("Transfiguration has a storage activity for the Transfigured Creatures", () => {
  const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
  const tr = techs.find((d) => d._id === "D6lKzdMZxIzyGlg6");
  assert.equal(tr.system.activities.TransfigStore001.type, "utility");
});

test("2.31.2: a standing creature's leftover 0-HP statuses are found for removal", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Grunt", system: { attributes: { hp: { value: 5, max: 10 } } } });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Unconscious", statuses: ["unconscious"], flags: { jjk5e: { autoDowned: true } } },
    { name: "Blessed", statuses: [], flags: {} }]);
  assert.equal(env.jjk.staleDownedEffects(a).map((e) => e.name).join(), "Unconscious");
  a.system.attributes.hp.value = 0;
  assert.equal(env.jjk.staleDownedEffects(a).length, 0, "still down: kept");
});

test("2.31.3: a detected kill offers the transfiguration to the caster; the button makes it", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const J = env.jjk;
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 3 }, abilities: { wis: { value: 14 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration" } } }] });
  const victim = env.addActor({ type: "npc", name: "Thug", system: { details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 20 } } } });
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: caster.uuid, eventId: "msg:x" }), true);
  assert.equal(J.transfigReserveOf(caster).length, 0, "nothing made yet");
  // 2.31.4: an online player who owns the caster gets the pop-up; with none online, the GM decides (no chat card).
  assert.ok(!env.chat.some((m) => /data-jjk5e-transfig-take/.test(m.content ?? "")), "an announcement, not a chat card");
  assert.equal(await J.GM_EXTRA.transfigure({ targetUuid: victim.uuid, casterUuid: caster.uuid, eventId: "midi:x" }), false, "offered once");
  // The harness answers the pop-up with "Transfigure"; a real "Leave it" would leave the button path below.
  await env.settle();
  if (!J.transfigReserveOf(caster).length) await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: victim.uuid });
  assert.equal(J.transfigReserveOf(caster).length, 1);
});

test("2.31.4: the pop-up goes to the online player who owns the caster", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const asked = [];
  const player = { id: "p1", active: true, isGM: false, query: async (name, data) => { asked.push([name, data]); return true; } };
  env.game.users.set?.("p1", player);
  if (!env.game.users.get?.("p1")) env.game.users.push?.(player);
  const caster = env.addActor({ type: "character", name: "Mahito" });
  caster.testUserPermission = (u, level) => u.id === "p1" && level === "OWNER";
  const sent = await env.jjk.announceTransfiguration(caster, { uuid: "Actor.t", name: "Thug" }, 0, 6);
  assert.equal(sent, true);
  assert.equal(asked[0]?.[0], "jjk5e.transfigOffer");
  assert.equal(asked[0]?.[1].targetUuid, "Actor.t");
});

test("2.31.3: the spells tab lists the technique storages", async () => {
  const env = createEnv();
  await env.boot();
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 3 }, abilities: { wis: { value: 14 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration" } } }] });
  const list = env.game.modules.get("jjk5e").api.techniqueStorages(caster);
  assert.equal(list[0].key, "transfig");
  assert.equal(list[0].method, "openTransfigReserve");
});

test("2.31.5: Mimicry copies stay copies through a compendium update; clone deaths also expire in real time", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const a = env.addActor({ type: "character", name: "Yuta", system: { attributes: { prof: 3 } },
    items: [{ name: "Lapse Blue (Mimicry 2/3)", type: "spell", flags: { jjk5e: { technique: "Limitless", copied: { uses: 2, max: 3 }, originalName: "Lapse Blue" } } }] });
  const item = a.items.contents?.[0] ?? [...a.items][0];
  const { flags } = J.freshData(item, { name: "Lapse Blue", system: { activities: {} }, flags: { jjk5e: { technique: "Limitless", rev: "x" } } });
  assert.equal(flags.jjk5e.copied.uses, 2);
  env.game.time = { worldTime: 0 };
  await a.setFlag("jjk5e", "cloneDeaths", [{ t: 0, at: Date.now() - 120000 }, { t: 0, at: Date.now() }]);
  assert.equal(J.cloneLimit(a), 2, "the one from two real minutes ago is over");
});
