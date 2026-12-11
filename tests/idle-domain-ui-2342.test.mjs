import test from "node:test";
import assert from "node:assert/strict";
import { expiringSummons } from "../scripts/jjk5e-summon-engine.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { techniqueShortcuts } from "../scripts/sealed-ink-workspace.mjs";
import { readFileSync } from "node:fs";

const docs = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
let env, J, api, scene, trackers, presetChanges;
test.beforeEach(async () => {
  env = createEnv({ settings: { transfigOffer: false } });
  await env.boot();
  globalThis.Hooks = env.Hooks;
  globalThis.game = env.game;
  ({ presetChanges } = await import("../scripts/jjk-setup.mjs"));
  trackers = await import("../scripts/jjk-technique-trackers.mjs");
  J = env.jjk;
  api = env.game.modules.get("jjk5e").api;
  scene = { id: "room", grid: { size: 100, distance: 1.5, units: "m" },
    tokens: [], regions: [], drawings: [], templates: [], flags: {},
    getFlag(scope, key) { return this.flags[scope]?.[key]; } };
  env.context.canvas = { scene };
  env.game.scenes.set(scene.id, scene);
});
const soul = docs.find(item => item.name === "Soul Multiplicity");
const pool = { name: "Cursed Energy (Sorcerer)", type: "feat",
  flags: { jjk5e: { cePool: true } }, system: { uses: { max: "14", spent: 2 } } };
function caster(name) {
  return env.addActor({ name, type: "character", system: {
    details: { level: 11 }, abilities: { wis: { value: 16 } }
  }, items: [structuredClone(soul), structuredClone(pool)] });
}
function fill(actor, n) {
  for (let i = 0; i < n; i++) {
    env.addActor({ type: "npc", name: "Reserva " + i,
      flags: { jjk5e: { transfigured: { caster: actor.uuid } } } });
  }
}
function down(name) {
  return env.addActor({ type: "npc", name, system: {
    details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 30 } }
  } });
}
const count = actor => J.transfigReserveOf(actor).length;
const dogs = docs.find(item => item.name === "Divine Dogs");
test("The panel cannot manufacture souls and concurrent kills respect the last slot", async () => {
  const panel = caster("Panel");
  const def = trackers.trackersFor(panel).find(d => d.id === "souls");
  await trackers.act(panel, { tracker: "souls", op: "inc" });
  assert.equal(trackers.readState(panel, def).value, 0);
  fill(panel, 32);
  const created = await Promise.all([down("A"), down("B")].map(target => J.GM_EXTRA.transfigure({
    casterUuid: panel.uuid, targetUuid: target.uuid, eventId: "hit-" + target.id
  })));
  assert.equal(created.filter(Boolean).length, 1);
  assert.equal(count(panel), 33);
  const state = trackers.readState(panel, def);
  assert.equal(state.value, state.max);
  assert.equal(state.value, 33);
});

test("The recovery button cannot claim an unrelated unconscious NPC", async () => {
  const actor = caster("Manual");
  const input = { actorUuid: actor.uuid, targetUuid: down("Unrelated").uuid };
  assert.equal((await J.GM_EXTRA.transfigureTarget({ ...input, recovery: true })).reason, "noHit");
  actor.testUserPermission = () => true;
  const reply = await J.handleTechQuery({ action: "transfigureTarget", payload: input }, { user: { id: "p", active: true } });
  assert.equal(reply.reason, "noHit");
  assert.equal(count(actor), 0);
});

test("A player can accept a recent matching takedown once without GM confirmation", async () => {
  await env.game.settings.set("jjk5e", "transfigOffer", true);
  const actor = caster("Caster"), target = down("Detected");
  actor.testUserPermission = () => true;
  env.prompts.push(false);
  await J.GM_EXTRA.transfigure({ casterUuid: actor.uuid, targetUuid: target.uuid, eventId: "hit-1" });
  await env.settle();
  const msg = { action: "transfigureTarget", payload: { actorUuid: actor.uuid, targetUuid: target.uuid } };
  const ctx = { user: { id: "p", active: true } };
  assert.equal((await J.handleTechQuery(msg, ctx)).ok, true);
  assert.equal((await J.handleTechQuery(msg, ctx)).ok, true);
  assert.equal(count(actor), 1);
});

test("Spell shortcuts preserve both Divine Dogs costs and exclude hidden actions", () => {
  const actor = env.addActor({ type: "character", system: { details: { level: 11 } },
    items: [structuredClone(soul), structuredClone(dogs), structuredClone(pool)] });
  for (const item of actor.items) for (const [id, act] of Object.entries(item.system.activities ?? {})) {
    Object.assign(act, { id, item, actor, use() {} });
  }
  const shortcuts = techniqueShortcuts(actor, api);
  assert.deepEqual(shortcuts.filter(row => row.summon).map(row => row.cost).sort(), [1, 2]);
  assert.equal(shortcuts.filter(row => row.level === 11 && row.cost === 5).length, 2);
  actor.items.find(i => i.name === soul.name).system.activities.DkMPUGZUeB2uIync.isHidden = true;
  assert.equal(techniqueShortcuts(actor, api).length, 3);
});

test("Visual presets use active providers and retain the rules area with visuals off", () => {
  const set = presetChanges({ visuals: "all" }, {}, null, { sequencer: { active: true }, fxmaster: { active: false } });
  assert.equal(set.domainFloorFX, true);
  assert.equal(set.fxDomains, false);
  assert.equal(set.tmfxAuras, false);
  assert.equal(presetChanges({ visuals: "none" }).domainZones, true);
  assert.equal(presetChanges({ automation: "full" }).transfigOffer, false);
});

test("A 175 ft domain is 35 squares on a 1.5 m grid and live layers survive cleanup", async () => {
  const panel = caster("Domain");
  const domain = docs.find(i => i.flags?.jjk5e?.domainActivity && i.flags.jjk5e.technique === "Shrine");
  const preview = J.domainPreviewData(panel, { item: domain, id: domain.flags.jjk5e.domainActivity, actor: panel });
  const zone = { id: "regionA", parent: scene, flags: { jjk5e: { domain: panel.uuid, openingId: "liveA" } } };
  scene.regions.push(zone);
  const state = { open: true, openingId: "liveA", sceneId: scene.id, x: 0, y: 0, radius: 175,
    zone: { kind: "Region", id: zone.id } };
  const outside = { parent: scene, center: { x: 4000, y: 0 } };
  assert.equal(preview.radius, 52.5);
  assert.equal(preview.squares, 35);
  assert.equal(J.insideDomain(state, outside), false);
  await J.setDomain(panel, state);
  const names = ["core", "wall", "wave"].map(layer => "jjk5e-domain-floor-regionA-" + layer);
  const ended = [];
  env.context.Sequencer = { EffectManager: {
    getEffects: () => [...names, "jjk5e-domain-liveA", "other", "jjk5e-domain-floor-regionOld-wall"].map(name => ({ data: { name } })),
    endEffects: ({ name }) => ended.push(name)
  } };
  await J.sweepDomainLeftovers(scene);
  assert.equal(J.getDomain(panel).open, true);
  assert.deepEqual(ended, ["jjk5e-domain-floor-regionOld-wall"]);
});

test("Body Repel does not replace a lost input with another creature before consumption", async () => {
  const actor = caster("Repel");
  fill(actor, 3);
  const item = actor.items.find(i => i.name === soul.name);
  const id = "Qa1Z5K8PGagni1yp";
  const act = { ...soul.system.activities[id], id, item, actor };
  const ids = J.transfigReserveOf(actor).slice(0, 2).map(row => row.id);
  await actor.setFlag("jjk5e", "soulFusion", { activityId: id, n: 2, ids, at: Date.now() });
  const usage = { scaling: 0 };
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}), false);
  await env.game.actors.get(ids[0]).delete();
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", act, usage, {}), false);
  assert.equal(J.poolValue(J.findPool(actor)), 12);
  assert.equal(count(actor), 2);
});

for (const mode of ["missing", "no-CE", "placement-failed", "success"]) {
  test("Soul Multiplicity / Isomer: " + mode, async () => {
    const fusion = caster(mode);
    fill(fusion, 5);
    const profile = env.addActor({ name: "Isomer", type: "npc" });
    await env.game.settings.set("jjk5e", "isomerActor", mode === "missing" ? "" : profile.uuid);
    profile.getTokenDocument = async data => ({ toObject: () => ({ ...data, actorId: profile.id }) });
    scene.tokens = [{ id: "src", actorId: fusion.id, actorLink: true, x: 0, y: 0, width: 1, height: 1 }];
    scene.createEmbeddedDocuments = async (_, data) => {
      if (mode === "placement-failed") return [];
      scene.tokens.push(...data);
      return data;
    };
    const item = fusion.items.find(i => i.name === soul.name);
    const id = "DkMPUGZUeB2uIync";
    const act = { ...soul.system.activities[id], id, item, actor: fusion };
    await fusion.setFlag("jjk5e", "soulFusion", { activityId: id, n: 2, at: Date.now() });
    const usage = { scaling: 0 };
    const allowed = env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}) !== false
      && env.Hooks.call("dnd5e.preActivityConsumption", act, usage, {}) !== false;
    assert.equal(allowed, mode !== "missing");
    if (mode === "no-CE") await J.findPool(fusion).update({ "system.uses.spent": 13 });
    if (allowed) env.Hooks.call("dnd5e.postUseActivity", act, usage, {});
    await env.settle();
    const success = mode === "success";
    assert.equal(J.poolValue(J.findPool(fusion)), success ? 7 : mode === "no-CE" ? 1 : 12);
    assert.equal(count(fusion), success ? 3 : 5);
    assert.equal(scene.tokens.length, success ? 2 : 1);
    if (!success) return;
    const token = scene.tokens[1];
    assert.equal(token.actorLink, false);
    assert.equal(token.actorId, profile.id);
    assert.equal(token.flags.jjk5e.isomerSouls, 2);
    const rules = token.flags.jjk5e.summon.rules;
    assert.equal(rules.rounds, 10);
    const entry = { state: "active", rules, worldTime: 50 };
    const reg = { entries: { token: entry } };
    assert.equal(expiringSummons(reg, null, 0, 109).length, 0);
    assert.equal(expiringSummons(reg, null, 0, 110).length, 1);
  });
}
