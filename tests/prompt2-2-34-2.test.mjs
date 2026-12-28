// 2.34.2: priority-1 cases of the second brief (last place, kill evidence, panel = reserve, fusion after payment, Isomer).
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv, expectErrors } from "./harness/foundry-mock.mjs";
// 3.62: this mock serves no files: the Isomer takes the way back, and says so.
expectErrors(/Soul Isomer sheet/);

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const SOUL = docs.find((d) => d.name === "Soul Multiplicity");
const POOL = { name: "Cursed Energy (Sorcerer)", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "14", spent: 2 } } };

async function setup() {
  const env = createEnv({ settings: { transfigOffer: false } });
  await env.boot();
  env.game.user.isGM = true;
  const J = env.jjk;
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 11 }, abilities: { wis: { value: 16 } } },
    items: [structuredClone(SOUL), structuredClone(POOL)] });
  const fill = (n) => { for (let i = 0; i < n; i++) env.addActor({ type: "npc", name: `R${i}`, system: { attributes: { hp: { value: 10, max: 10 + i } } },
    flags: { jjk5e: { transfigured: { caster: caster.uuid } } } }); };
  const down = (name) => env.addActor({ type: "npc", name, system: { details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 30 } } } });
  return { env, J, caster, fill, down };
}

test("I2: two kills at once at 32/33 make one creature; the other is refused as full", async () => {
  const { J, caster, fill, down } = await setup();
  fill(32);
  const [a, b] = [down("A"), down("B")];
  const out = [{}, {}];
  const made = await Promise.all([a, b].map((tg, i) => J.GM_EXTRA.transfigure({ casterUuid: caster.uuid, targetUuid: tg.uuid, eventId: `hit-${tg.id}` }, out[i])));
  assert.deepEqual(made, [true, false]);
  assert.equal(out[1].reason, "full");
  assert.equal(J.transfigReserveOf(caster).length, 33);
});

test("I3: the manual button needs a real Idle kill; a detected kill leaves the mark it needs", async () => {
  const { J, caster, down } = await setup();
  const other = down("Downed elsewhere");
  const r = await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: other.uuid });
  assert.deepEqual([r.ok, r.reason], [false, "noEvent"]);
  const mine = down("Mine");
  await mine.setFlag("jjk5e", "idleKill", { caster: caster.uuid, eventId: "msg1:x", at: Date.now() });
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: mine.uuid })).ok, true);
});

test("I2: the panel line reads the reserve and cap, with no +/- buttons", async () => {
  const { env, J, caster, fill } = await setup();
  fill(5);
  env.game.modules.get("jjk5e").api.transfigReserveOf ??= J.transfigReserveOf;
  env.game.modules.get("jjk5e").api.transfigCapOf ??= J.transfigCapOf;
  globalThis.game = env.game;
  globalThis.Hooks = env.Hooks;
  const tr = await import("../scripts/jjk-technique-trackers.mjs");
  tr.setReserveProvider({ rows: J.transfigReserveOf, cap: J.transfigCapOf, open: () => true });
  await caster.setFlag("jjk5e", "techTrackers", { souls: { value: 9 } });
  const def = tr.trackersFor(caster).find((d) => d.id === "souls");
  const st = tr.readState(caster, def);
  assert.deepEqual([st.value, st.max, st.legacy], [5, 33, 9]);
  assert.equal(await tr.act(caster, { tracker: "souls", op: "inc" }), false);
  assert.equal(tr.readState(caster, def).value, 5);
});

function fusionAct(caster, id) {
  const item = caster.items.find((i) => i.name === "Soul Multiplicity");
  return { ...SOUL.system.activities[id], id, item, actor: caster, use: async () => {} };
}

test("M1: a failed payment spends no creature", async () => {
  const { env, J, caster, fill } = await setup();
  fill(5);
  const act = fusionAct(caster, "Qa1Z5K8PGagni1yp");
  const ids = J.transfigReserveOf(caster).slice(0, 3).map((r) => r.id);
  await caster.setFlag("jjk5e", "soulFusion", { activityId: act.id, n: 3, ids, at: Date.now() });
  await J.findPool(caster).update({ "system.uses.spent": 13 });
  env.Hooks.call("dnd5e.postUseActivity", act, { scaling: 0 }, {});
  await env.settle();
  assert.equal(J.transfigReserveOf(caster).length, 5);
});

test("M1: Isomer of two makes a token next to the caster, keeps 3 and lasts one minute", async () => {
  const { env, J, caster, fill } = await setup();
  fill(5);
  const scene = { id: "s", grid: { size: 100, distance: 5 }, dimensions: { sceneRect: { x: 0, y: 0, width: 1000, height: 1000 } },
    tokens: [{ id: "src", actorId: caster.id, actorLink: true, x: 200, y: 200, width: 1, height: 1 }],
    async createEmbeddedDocuments(_k, list) { const out = list.map((d, i) => ({ ...d, id: `t${i}` })); this.tokens.push(...out); return out; },
    async deleteEmbeddedDocuments(_k, ids) { this.tokens = this.tokens.filter((t) => !ids.includes(t.id)); } };
  env.game.scenes.set(scene.id, scene);
  env.context.canvas = { scene };
  env.Actor.prototype.getTokenDocument = async function (data) { return { toObject: () => ({ ...data, actorId: this.id }) }; };
  const act = fusionAct(caster, "DkMPUGZUeB2uIync");
  const ids = J.transfigReserveOf(caster).slice(0, 2).map((r) => r.id);
  await caster.setFlag("jjk5e", "soulFusion", { activityId: act.id, n: 2, ids, at: Date.now() });
  assert.equal(await J.spendSoulFusion(caster, act), 2);
  const iso = [...env.game.actors].find((a) => a.flags?.jjk5e?.isomer);
  assert.equal(iso.flags.jjk5e.isomer.souls, 2);
  assert.equal(J.transfigReserveOf(caster).length, 3);
  assert.equal(scene.tokens.filter((t) => t.actorId === iso.id).length, 1);
  env.game.time = { worldTime: 61 };
  await J.sweepIsomers();
  assert.equal([...env.game.actors].some((a) => a.flags?.jjk5e?.isomer), false);
  assert.equal(scene.tokens.some((t) => t.actorId === iso.id), false);
});

test("M1: Isomer creation failing (no room) keeps the 5 creatures and returns the CE", async () => {
  const { env, J, caster, fill } = await setup();
  fill(5);
  env.game.scenes.set("s", { id: "s", tokens: [] });
  env.context.canvas = { scene: env.game.scenes.get("s") };
  const act = fusionAct(caster, "DkMPUGZUeB2uIync");
  await caster.setFlag("jjk5e", "soulFusion", { activityId: act.id, n: 2, ids: J.transfigReserveOf(caster).slice(0, 2).map((r) => r.id), at: Date.now() });
  await J.findPool(caster).update({ "system.uses.spent": 7 });   // 12 → 7 after paying 5
  assert.equal(await J.spendSoulFusion(caster, act), 0, "0 tells the usage handler to give the CE back");
  assert.equal(J.transfigReserveOf(caster).length, 5);
});

test("D1: a 1.5 m grid shows 52.5 m / 35 squares; 175 ft is 3500 px; a token 40 squares away is outside", async () => {
  const { env, J, caster } = await setup();
  const scene = { id: "room", grid: { size: 100, distance: 1.5, units: "m" }, tokens: [], regions: [], drawings: [], templates: [], flags: {},
    getFlag(sc, k) { return this.flags[sc]?.[k]; } };
  env.context.canvas = { scene };
  env.game.scenes.set(scene.id, scene);
  const domain = docs.find((i) => i.flags?.jjk5e?.domainActivity && i.flags.jjk5e.technique === "Shrine");
  const p = J.domainPreviewData(caster, { item: domain, id: domain.flags.jjk5e.domainActivity, actor: caster });
  assert.deepEqual([p.radius, p.units, p.squares], [52.5, "m", 35]);
  assert.equal(Math.round(J.ftToPx(scene, 175)), 3500);
  const state = { open: true, openingId: "a", sceneId: scene.id, x: 0, y: 0, radius: 175 };
  assert.equal(J.insideDomain(state, { parent: scene, center: { x: 4000, y: 0 } }), false);
  assert.equal(J.insideDomain(state, { parent: scene, center: { x: 3400, y: 0 } }), true);
  for (const [dist, units, sq] of [[5, "ft", 35], [10, "ft", 17.5], [3, "m", 17.5]]) {
    const sc = { id: `g${dist}${units}`, grid: { size: 100, distance: dist, units } };
    env.context.canvas = { scene: sc };
    assert.equal(J.domainPreviewData(caster, { item: domain, id: domain.flags.jjk5e.domainActivity, actor: caster }).squares, sq, `${dist} ${units}`);
  }
});

test("D3: the sweep keeps the floor layers of an open domain and ends orphans", async () => {
  const { env, J, caster } = await setup();
  const scene = { id: "room", grid: { size: 100, distance: 5 }, tokens: [], regions: [], drawings: [], templates: [], flags: {},
    getFlag(sc, k) { return this.flags[sc]?.[k]; } };
  env.game.scenes.set(scene.id, scene);
  scene.regions.push({ id: "regionA", parent: scene, flags: { jjk5e: { domain: caster.uuid, openingId: "liveA" } } });
  await J.setDomain(caster, { open: true, openingId: "liveA", sceneId: scene.id, x: 0, y: 0, radius: 175, zone: { kind: "Region", id: "regionA" } });
  const names = [..."core wall wave".split(" ").map((l) => `jjk5e-domain-floor-regionA-${l}`), ..."core wall wave".split(" ").map((l) => `jjk5e-domain-floor-gone-${l}`)];
  const ended = [];
  env.context.Sequencer = { EffectManager: { getEffects: () => [...names.map((name) => ({ data: { name, sceneId: scene.id } })),
    // Sequencer lists the viewed scene's effects whatever sceneId is asked: another scene's floor must survive.
    { data: { name: "jjk5e-domain-floor-elsewhere-core", sceneId: "otherScene" } }], endEffects: ({ name }) => ended.push(name) } };
  await J.sweepDomainLeftovers(scene);
  await J.sweepDomainLeftovers(scene);
  assert.equal(J.getDomain(caster).open, true);
  assert.deepEqual([...new Set(ended)].sort(), names.slice(3).sort());
});

test("H1/S1: Spells gets a summons group; Divine Dogs costs 1 CE per dog and availability follows the roster", async () => {
  const { env } = await setup();
  globalThis.game = env.game; globalThis.Hooks = env.Hooks;
  const ws = await import("../scripts/sealed-ink-workspace.mjs");
  const tr = await import("../scripts/jjk-technique-trackers.mjs");
  const dogs = structuredClone(docs.find((i) => i.name === "Divine Dogs"));
  const sh = env.addActor({ type: "character", name: "Megumi", system: { details: { level: 3 } }, items: [dogs], flags: { jjk5e: { technique: "Ten Shadows" } } });
  assert.deepEqual(Object.keys(ws.spellbookSections(sh, {})), ["rct", "reversals", "summons"]);
  const rows = ws.summonRows(sh, { out: 1, limit: 2 });
  assert.equal(rows.length, 2);
  assert.match(rows[0].cost, /1 (CE|EM)/);
  assert.match(rows[0].cost, /per dog|por perro/);
  assert.equal(rows[0].available, true);
  assert.equal(ws.summonRows(sh, { out: 2, limit: 2 })[0].available, false, "2/2 out at level 3: no room");
  assert.doesNotMatch(tr.panelSection(sh), /Divine Dogs[^]*?class="jjk-tt-sub">(free|gratis)</);
});

test("D1/D2: the preview names the activation of the refinement: full turn at 1, action at 200, bonus action at 1000", async () => {
  const { J, caster } = await setup();
  const domain = docs.find((i) => i.flags?.jjk5e?.domainActivity && i.flags.jjk5e.technique === "Shrine");
  const act = { item: domain, id: domain.flags.jjk5e.domainActivity, actor: caster };
  for (const [ref, want] of [[1, "full"], [200, "action"], [1000, "bonus"]]) {
    await caster.setFlag("jjk5e", "refinement", ref);
    assert.equal(J.domainPreviewData(caster, act).act, want, String(ref));
  }
});

test("R1: one property + Special cost 4; 9 CE is over the 8 limit; dismissing restores only what changed", async () => {
  const { J, caster } = await setup();
  caster.system.attributes = { ...(caster.system.attributes ?? {}), prof: 4 };
  assert.equal(J.objectTransfigCost({ add: ["fin"], special: "glows" }), 4);
  assert.equal(J.objectTransfigCost({ add: ["fin", "lgt", "rch", "thr", "two", "ver", "hvy"], steps: 2 }), 9);
  const [sword] = await caster.createEmbeddedDocuments("Item", [{ name: "Sword", type: "weapon", system: { properties: ["ver", "mgc"] } }]);
  assert.equal(await J.applyObjectTransfig(caster, { item: sword.id, add: ["fin", "lgt", "rch", "thr", "two", "hvy", "ver"], remove: [], steps: 2, special: "" }, 9), false, "over 2 × prof");
  assert.deepEqual([...sword.system.properties].sort(), ["mgc", "ver"]);
  assert.equal(await J.applyObjectTransfig(caster, { item: sword.id, add: ["fin"], remove: ["ver"], steps: 0, special: "hums" }, 5), true);
  assert.deepEqual([...sword.system.properties].sort(), ["fin", "mgc"]);
  assert.equal(sword.flags.jjk5e.objectTransfig.cost, 5);
  await sword.update({ "system.properties": [...sword.system.properties, "sil"] });   // another change, kept
  assert.equal(await J.undoObjectTransfig(sword), true);
  assert.deepEqual([...sword.system.properties].sort(), ["mgc", "sil", "ver"]);
});

test("2.35.3 R1: with manual CE nothing is refunded; with auto CE a cancel or no object gives the CE back", async () => {
  const { env, J, caster } = await setup();
  const before = J.poolValue(J.findPool(caster));
  env.prompts.push(null);
  assert.equal(await J.objectTransfigure(caster, 0, { refundable: false }), false, "no object: nothing happens");
  await caster.createEmbeddedDocuments("Item", [{ name: "Knife", type: "weapon", system: { properties: [] } }]);
  env.prompts.push(null);
  assert.equal(await J.objectTransfigure(caster, 4, { refundable: false }), false, "cancelled");
  assert.equal(J.poolValue(J.findPool(caster)), before, "manual CE: no free CE");
  await J.findPool(caster).update({ "system.uses.spent": 6 });   // 12 → 8 after paying 4
  env.prompts.push(null);
  await J.objectTransfigure(caster, 4, { refundable: true });
  assert.equal(J.poolValue(J.findPool(caster)), 12, "auto CE: the 4 come back");
  const [knife] = [...caster.items].filter((i) => i.name === "Knife");
  assert.equal(await J.applyObjectTransfig(caster, { item: knife.id, add: ["fin"], remove: [], steps: 0, special: "" }, 4, { refundable: false }), true);
  assert.equal(J.poolValue(J.findPool(caster)), 12, "manual CE: no change for the unused 3");
});
