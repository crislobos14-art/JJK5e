/**
 * JJK5e — tests that run inside a live Foundry world.
 *
 * The Node tests (tests/*.test.mjs) check the module against a mock of Foundry. These check what the mock cannot:
 * real documents, real hooks, dnd5e's effect application and the Foundry 14 data shapes.
 *
 * Two ways to run them, both GM-only and both cleaning up after themselves:
 *  - Quench (module "quench"): the batches appear in its test runner as "JJK5e: …".
 *  - Without Quench: GM tools → "Module self-test", or `game.modules.get("jjk5e").api.selfTest()`. A small runner
 *    with the same describe/it/assert shape posts a report to the GM in chat.
 * Every test creates its own temporary actors (named "[JJK5e test] …") and deletes them at the end.
 */

import {transfiguredActorData, transfigSplitPatch} from "./jjk5e-transfiguration.mjs";

const ID = "jjk5e";
const PREFIX = "[JJK5e test]";
const PACK = (name) => game.packs.get(`${ID}.${ID}-${name}`);
const api = () => game.modules.get(ID)?.api ?? {};
const IDS = {
  immobilizingEyes: "hVxwa4zAWjFsDhiB", gazeEffect: "Ndd2hq3mgyimlDpF", gazeActivity: "hHZRC41mn5brBCkQ",
  iceCreation: "6d05GBnkO9d2vAY9", iceRestrained: "9dgt9hnF33yz3Uyu",
  madness: "KdemmuLMMISHWRIP", corruption25: "bWwpHvHXZw3EqLGK",
  lightConstructs: "XX6Rnw19OtQjYBnb", lightBeam: "LightBeamAct0001",
  frostbite: "zliBMhDvTF5VnDGP", tonfa: "yYIdNAPlc2dcgiJe",
  objectTransfig: "xfJBKbdNqyCjifVU", lightTechniques: "HTujAuWtwUzZQr2G", rainOfLightRadius: "DoKKYxnV31QiXUSk",
  formulae: "EK3gaDikW90ogzkX", acceleration: "sbId7whXWQQyGwaz", rct: "BeVLJ5BkBoixGBRJ", rctPool: "SOknojCOGZUNpqj8",
  rainOfLightCone: "OtKbgunrTjifi2uE", club: "SZFGRhQ6CbVYZrlo"
};

/* ------------------------------------------------------------------ helpers */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits until fn() is truthy (hooks run after the document call returns). */
export async function waitFor(fn, { timeout = 4000, step = 50 } = {}) {
  const end = Date.now() + timeout;
  for (;;) {
    let v = null;
    try { v = await fn(); } catch { v = null; }
    if (v) return v;
    if (Date.now() > end) return v;
    await sleep(step);
  }
}
const v14 = () => (Number(game.release?.generation) || 0) >= 14;
const changesOf = (e) => [...(e?.system?.changes ?? e?.changes ?? [])];
async function packItem(pack, id) {
  const doc = await PACK(pack)?.getDocument(id);
  if (!doc) throw new Error(`${pack}.${id} not found`);
  const data = doc.toObject();
  delete data._id;
  return data;
}
async function makeActor(name, items = []) {
  const actor = await Actor.implementation.create({ name: `${PREFIX} ${name}`, type: "character" });
  try {
    if (items.length) await actor.createEmbeddedDocuments("Item", items);
  } catch (error) {
    await actor.delete();
    throw error;
  }
  return actor;
}
/** An effect applied from a caster's item the way dnd5e 6 on Foundry 14 does it (system.origin, no origin). */
function appliedEffectData(item, effectId, activityId = null) {
  const src = item.effects.get(effectId);
  const data = src.toObject();
  delete data._id;
  Object.assign(data, { transfer: false, disabled: false });
  if (v14()) {
    data.origin = null;
    data.system ??= {};
    data.system.origin = activityId ? { activity: item.system.activities.get(activityId)?.uuid } : { item: item.uuid };
  } else data.origin = item.uuid;
  return data;
}
const exhaustion = (actor) => Number(actor.system?.attributes?.exhaustion) || 0;
export function isActiveGM() {
  return !!game.user?.isGM && (game.users?.activeGM ? game.users.activeGM.id === game.user.id : true);
}

/* ------------------------------------------------------------------ the tests */
/**
 * Registers the tests on any describe/it/assert/before/after (Mocha + Chai in Quench, or the built-in runner).
 * Each batch is a function so Quench can register them separately.
 */
export const BATCHES = {
  "jjk5e.maintenance": {
    name: "JJK5e: recovery and effect diagnostics",
    run({ describe, it, assert, before, after }) {
      describe("Effect source tracking", () => {
        let actor;
        before(async () => { actor = await makeActor("Maintenance"); });
        after(async () => { await actor?.delete(); });
        it("detects a removed source item without deleting the effect", async () => {
          const [item] = await actor.createEmbeddedDocuments("Item", [{ name: "Source", type: "feat" }]);
          const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [{
            name: "Source check", origin: item.uuid, transfer: false, flags: { jjk5e: { maintenanceProbe: true } }
          }]);
          const flagged = () => api().maintenance.effectIssues().some(row => row.effect.uuid === effect.uuid && row.reason === "missing");
          assert.notOk(flagged(), "source is present");
          await item.delete();
          assert.ok(flagged(), "missing source detected");
          assert.ok(actor.effects.has(effect.id), "read-only scan");
        });
      });
    }
  },
  "jjk5e.module": {
    name: "JJK5e: module and compendiums",
    run({ describe, it, assert }) {
      describe("Module", () => {
        it("is active and exposes its API", () => {
          assert.ok(game.modules.get(ID)?.active, "module active");
          assert.ok(typeof api().findPool === "function", "api.findPool");
          assert.ok(api().fx && typeof api().fx.fxFor === "function", "api.fx");
        });
        it("has every compendium of its manifest", () => {
          for (const p of game.modules.get(ID).packs ?? []) assert.ok(game.packs.get(`${ID}.${p.name}`), p.name);
        });
      });
      describe("Mesa · reserva y actividades", () => {
        it("la ficha de PNJ conserva un reparto de 24 puntos al aplicarlo dos veces",async()=>{
          const values={str:12,dex:12,con:10,int:14,wis:12,cha:10};
          const abilities=Object.fromEntries(Object.entries(values).map(([k,value])=>[k,{value}]));
          const data=transfiguredActorData({name:"Reserva",system:{abilities,attributes:{hp:{max:20}}}},
            {prefix:PREFIX,caster:"Actor.jjkSelfTestActor"});
          const copy=await Actor.implementation.create(data);
          try {
            const tr=copy.getFlag(ID,"transfigured");
            assert.equal(tr.spare,24);
            const patch=transfigSplitPatch(tr.base,tr.spare,tr.gains,{str:16,dex:4,con:4});
            for (let n=0;n<2;n++) {
              await copy.update({...patch});
              for (const [k,v] of Object.entries({str:28,dex:16,con:14,int:4,wis:4,cha:4})) {
                assert.equal(copy.system.abilities[k].value,v,k);
              }
              assert.equal(copy.system.attributes.ac.value,13,"CA");
            }
          } finally { await copy?.delete(); }
        });
        it("los compendios instalados conservan las variantes de aliados y las diez actividades del Estratega",async()=>{
          for (const [pack,id,field,count] of [["techniques","VAvGtxSod2JL2DbT","allyAlterations",6],
            ["class-features","jCYKfu1uDbtYvTfi","creativeActions",10]]) {
            const doc=await PACK(pack)?.getDocument(id);
            const choices=doc?.getFlag(ID,field)??{};
            assert.equal(new Set(Object.values(choices)).size,count,field);
            for (const key of Object.keys(choices)) assert.ok(doc.system.activities.get(key),key);
          }
          const capstone=await PACK("class-features")?.getDocument("V6zTNgTn332yUeWB");
          assert.ok(capstone?.system.activities.get(capstone.getFlag(ID,"signatureChoice")),"Signature Move");
        });
      });
      describe("Compendium integrity in this world", () => {
        for (const name of ["techniques", "feats", "class-features", "equipment"]) {
          it(`${name}: every activity points to effects that exist`, async () => {
            const docs = await PACK(name).getDocuments();
            assert.isAtLeast(docs.length, 1);
            const broken = [];
            for (const item of docs) for (const act of item.system?.activities ?? []) {
              for (const ref of act.effects ?? []) {
                const id = ref._id ?? ref.effect?.id;
                if (!item.effects.get(id)) broken.push(`${item.name} → ${act.name}`);
              }
            }
            assert.equal(broken.length, 0, broken.slice(0, 5).join("; "));
          });
        }
      });
    }
  },

  "jjk5e.effects": {
    name: "JJK5e: applied effects (Foundry 14, without Midi)",
    run({ describe, it, assert, before, after }) {
      describe("Effects applied to a target", () => {
        let caster, target, eyes, ice;
        before(async () => {
          caster = await makeActor("Caster", [
            await packItem("techniques", IDS.immobilizingEyes), await packItem("techniques", IDS.iceCreation),
            await packItem("techniques", IDS.madness), await packItem("feats", IDS.frostbite)]);
          target = await makeActor("Target");
          eyes = caster.items.find((i) => i.flags?.[ID]?.technique && i.name === "Immobilizing Eyes");
          ice = caster.items.find((i) => i.name === "Ice Creation");
        });
        after(async () => { for (const a of [caster, target]) await a?.delete().catch(() => null); });

        it("JJKORIGIN placeholders resolve from system.origin (caster CE modifier)", async () => {
          const [eff] = await target.createEmbeddedDocuments("ActiveEffect", [appliedEffectData(eyes, IDS.gazeEffect, IDS.gazeActivity)]);
          const values = changesOf(eff).map((c) => String(c.value));
          assert.ok(values.every((v) => !v.includes("JJKORIGIN")), values.join(", "));
          const ac = changesOf(eff).find((c) => c.key === "system.attributes.ac.bonus");
          assert.ok(/^-\d+$/.test(String(ac?.value)), `AC change ${ac?.value}`);
          const mod = Number(api().testing?.ceMod?.(caster));
          if (Number.isFinite(mod)) assert.equal(String(ac.value), `-${Math.max(1, mod)}`);
          await eff.delete();
        });

        it("exhaustion outcomes stack as real levels and the marker goes away", async () => {
          const start = exhaustion(target);
          const marker = { name: `${PREFIX} exhaustion`, img: "icons/svg/downgrade.svg", flags: { [ID]: { addExhaustion: 1 } } };
          await target.createEmbeddedDocuments("ActiveEffect", [marker]);
          await waitFor(() => exhaustion(target) === start + 1);
          await target.createEmbeddedDocuments("ActiveEffect", [marker]);
          await waitFor(() => exhaustion(target) === start + 2);
          assert.equal(exhaustion(target), start + 2);
          assert.ok(await waitFor(() => !target.effects.some((e) => e.flags?.[ID]?.addExhaustion)), "markers removed");
          await target.update({ "system.attributes.exhaustion": start });
        });

        it("Mental Corruption stacks when the same effect is applied twice, and clears with its summary", async () => {
          const madness = caster.items.find((i) => i.name === "Madness Inducement");
          await target.createEmbeddedDocuments("ActiveEffect", [appliedEffectData(madness, IDS.corruption25)]);
          await waitFor(() => target.effects.find((e) => e.flags?.[ID]?.mentalCorruptionState === 25));
          await target.createEmbeddedDocuments("ActiveEffect", [appliedEffectData(madness, IDS.corruption25)]);
          const summary = await waitFor(() => target.effects.find((e) => e.flags?.[ID]?.mentalCorruptionState === 50));
          assert.ok(summary, "summary at 50%");
          assert.ok(changesOf(summary).some((c) => c.key === "system.attributes.ac.bonus" && String(c.value) === "-2"), "−2 AC at 50%");
          await summary.delete();
          assert.ok(await waitFor(() => !target.getFlag(ID, "mentalCorruption")), "ledger cleared");
        });

        it("Frostbite rides along with the ice's restrained and leaves with it", async () => {
          const [restrained] = await target.createEmbeddedDocuments("ActiveEffect", [appliedEffectData(ice, IDS.iceRestrained)]);
          const frost = await waitFor(() => target.effects.find((e) => e.flags?.[ID]?.frostbiteOf === restrained.id));
          assert.ok(frost, "Frostbite created");
          assert.ok(changesOf(frost).some((c) => c.key === "system.bonuses.abilities.check" && String(c.value) === "-2"), "−2 checks");
          await restrained.delete();
          assert.ok(await waitFor(() => !target.effects.some((e) => e.flags?.[ID]?.frostbiteOf)), "Frostbite removed");
        });

        it("the cleanup button recognises a technique effect applied through system.origin", async () => {
          const [eff] = await target.createEmbeddedDocuments("ActiveEffect", [appliedEffectData(eyes, IDS.gazeEffect, IDS.gazeActivity)]);
          const list = api().testing?.techniqueEffectsOf?.(target) ?? [];
          assert.ok(list.some((e) => e.id === eff.id), "listed for cleanup");
          await eff.delete();
        });
      });
    }
  },

  "jjk5e.items": {
    name: "JJK5e: item automation",
    run({ describe, it, assert, before, after }) {
      describe("Weapons and effects on the sheet", () => {
        let actor;
        before(async () => { actor = await makeActor("Wielder"); });
        after(async () => { await actor?.delete().catch(() => null); });

        it("an equipped defensive weapon gives one +1 AC effect, removed when unequipped", async () => {
          const data = await packItem("equipment", IDS.tonfa);
          data.system.equipped = true;
          const [tonfa] = await actor.createEmbeddedDocuments("Item", [data]);
          const eff = await waitFor(() => actor.effects.find((e) => e.flags?.[ID]?.defensiveWeapon));
          assert.ok(eff, "defensive effect");
          assert.ok(changesOf(eff).some((c) => c.key === "system.attributes.ac.bonus"), "AC change");
          await tonfa.update({ "system.equipped": false });
          assert.ok(await waitFor(() => !actor.effects.some((e) => e.flags?.[ID]?.defensiveWeapon)), "removed");
        });

        it("Light Beam has its own choreography when Sequencer is active", async function () {
          // Automated Animations draws it instead when it is active: the module steps aside.
          if (!game.modules.get("sequencer")?.active || game.modules.get("autoanimations")?.active) { this?.skip?.(); return; }
          const [item] = await actor.createEmbeddedDocuments("Item", [await packItem("techniques", IDS.lightConstructs)]);
          const act = item.system.activities.get(IDS.lightBeam);
          assert.ok(act, "Light Beam activity");
          assert.ok(api().fx?.hasChoreo?.(item, act) || api().fx?.visualMode?.() === "off", "choreographed");
        });
      });
    }
  },
  "jjk5e.combat": {
    name: "JJK5e: combat engine (3.58)",
    run({ describe, it, assert, before, after }) {
      describe("Effects that a second use renews", () => {
        let caster, target;
        const from = (itemName, effectName) => { const item = caster.items.find((i) => i.name === itemName), effect = [...(item?.effects ?? [])].find((e) => e.name === effectName), activity = [...(item?.system.activities ?? [])].find((a) => (a.effects ?? []).some((x) => x._id === effect?.id)); return appliedEffectData(item, effect.id, activity?.id); };
        const apply = async (itemName, effectName) => { const [made] = await target.createEmbeddedDocuments("ActiveEffect", [from(itemName, effectName)]); await sleep(300); return made; };
        const copies = (name) => target.effects.filter((e) => e.name === name);
        before(async () => {
          caster = await makeActor("Renewer", [await packItem("techniques", IDS.formulae), await packItem("techniques", IDS.acceleration)]);
          target = await makeActor("Renewed");
        });
        after(async () => { for (const a of [caster, target]) await a?.delete().catch(() => null); });

        it("two uses of «+4 AC» leave one effect, which starts over", async () => {
          const armor = () => Number(target.system.attributes.ac.bonus) || 0, start = armor();
          const first = await apply("Chemical Formulae", "Harden"); await apply("Chemical Formulae", "Harden");
          assert.ok(await waitFor(() => copies("Harden").length === 1), `${copies("Harden").length} copies`);
          assert.ok(target.effects.has(first.id), "the one that was there stays");
          assert.equal(armor() - start, 4, "Armor Class");
          await first.delete();
        });
        it("what the manual makes cumulative still adds up", async () => {
          for (let i = 0; i < 2; i++) await apply("Acceleration", "Acceleration +10 ft");
          assert.equal(copies("Acceleration +10 ft").length, 2);
          await target.deleteEmbeddedDocuments("ActiveEffect", copies("Acceleration +10 ft").map((e) => e.id));
        });
      });
      describe("Reverse Cursed Technique", () => {
        let healer;
        before(async () => { healer = await makeActor("Healer", [await packItem("class-features", IDS.rct), await packItem("class-features", IDS.rctPool)]); });
        after(async () => { await healer?.delete().catch(() => null); });
        it("outside a combat it takes no use of the turn", () => { assert.equal(api().rct?.how?.(healer), "none"); });
        it("asking how it would be used writes nothing", async () => {
          const before = JSON.stringify(healer.toObject());
          api().rct?.how?.(healer); await sleep(100);
          assert.equal(JSON.stringify(healer.toObject()), before);
        });
      });
    }
  },

  "jjk5e.live": {
    name: "JJK5e: checks that need a real Foundry world",
    run({ describe, it, assert, before, after }) {
      const T = () => api().testing ?? {};
      describe("Object Transfiguration on a real item", () => {
        let actor, club;
        before(async () => {
          actor = await makeActor("Transfigurer", [await packItem("techniques", IDS.objectTransfig), await packItem("equipment", IDS.club)]);
          club = actor.items.find((i) => i.type === "weapon");
        });
        after(async () => { await actor?.delete().catch(() => null); });

        it("adds and removes properties within 2 × proficiency, and the undo restores only its own changes", async () => {
          const before = new Set(club.system.properties ?? []);
          const add = Object.keys(CONFIG.DND5E.itemProperties ?? {}).filter((k) => !before.has(k) && ["fin", "thr"].includes(k));
          assert.isAtLeast(add.length, 1, "a property to add");
          const plan = { item: club.id, add, remove: [], steps: 0, special: "" };
          assert.equal(T().objectTransfigCost(plan), add.length);
          assert.ok(await T().applyObjectTransfig(actor, plan, add.length, { refundable: false }), "applied");
          for (const k of add) assert.ok(club.system.properties.has?.(k) ?? club.system.properties.includes(k), `has ${k}`);
          assert.equal(club.getFlag(ID, "objectTransfig")?.cost, add.length);
          assert.ok(await T().undoObjectTransfig(club), "undone");
          assert.deepEqual([...club.system.properties].sort(), [...before].sort());
          assert.notOk(club.getFlag(ID, "objectTransfig"), "flag cleared");
        });
      });

      describe("Senses written where Vision 5e reads them", () => {
        let actor;
        before(async () => { actor = await makeActor("Seer"); });
        after(async () => { await actor?.delete().catch(() => null); });

        it("an effect on system.attributes.senses.ranges.darkvision reaches prepared data", async () => {
          const [eff] = await actor.createEmbeddedDocuments("ActiveEffect", [{ name: `${PREFIX} darkvision`, img: "icons/svg/eye.svg",
            changes: [{ key: "system.attributes.senses.ranges.darkvision", mode: 4, value: "60" }] }]);
          const ranges = actor.system.attributes.senses?.ranges ?? actor.system.attributes.senses;
          assert.equal(Number(ranges?.darkvision), 60);
          await eff.delete();
        });
      });

      describe("Uses that need a GM online", () => {
        let actor, item;
        before(async () => {
          actor = await makeActor("Lightcaster", [await packItem("techniques", IDS.lightTechniques)]);
          item = actor.items.find((i) => i.name === "Light Techniques");
        });
        after(async () => { await actor?.delete().catch(() => null); });

        it("Rain of Light's self radius is stopped before payment without a GM when Midi-QOL is on; the cone is not", () => {
          const radius = item.system.activities.get(IDS.rainOfLightRadius), cone = item.system.activities.get(IDS.rainOfLightCone);
          const player = { isGM: false };
          assert.ok(T().midiNeedsGMForArea(radius, player, null, true), "radius needs a GM");
          assert.notOk(T().midiNeedsGMForArea(cone, player, null, true), "cone does not");
          assert.notOk(T().midiNeedsGMForArea(radius, player, { id: "gm" }, true), "fine with a GM online");
          assert.notOk(T().midiNeedsGMForArea(radius, player, null, false), "fine without Midi-QOL");
        });
      });

      describe("Domain size on this scene's grid", () => {
        it("the opening preview converts the manual's feet into the scene's units", function () {
          const scene = canvas?.scene;
          if (!scene) { this?.skip?.(); return; }
          const units = T().feetToUnits(scene, 60);
          const geo = T().domainGeometry(units, Number(scene.grid?.distance) || 5);
          assert.ok(Number.isFinite(units) && units > 0, `60 ft = ${units} ${scene.grid?.units}`);
          assert.ok(geo && Object.values(geo).every((v) => typeof v !== "number" || Number.isFinite(v)), "finite geometry");
        });
      });

      describe("Body Repel dice pool", () => {
        it("takes the chosen split, else everything left", () => {
          assert.equal(T().soulRepelTake({ left: 6, next: 2 }), 2);
          assert.equal(T().soulRepelTake({ left: 6 }), 6);
          assert.equal(T().soulRepelTake({ left: 1, next: 4 }), 1);
          assert.equal(T().soulRepelTake({ left: 0, next: 3 }), 0);
        });
      });
    }
  }
};

/* ------------------------------------------------------------------ built-in runner (no Quench) */
class AssertionError extends Error {}
const fail = (msg) => { throw new AssertionError(msg); };
/** The subset of Chai's assert the batches use. */
export const miniAssert = {
  ok: (v, m) => { if (!v) fail(m ?? `expected truthy, got ${v}`); },
  notOk: (v, m) => { if (v) fail(m ?? `expected falsy, got ${v}`); },
  equal: (a, b, m) => { if (a != b) fail(`${m ? `${m}: ` : ""}${a} ≠ ${b}`); },
  isAtLeast: (a, b, m) => { if (!(a >= b)) fail(`${m ? `${m}: ` : ""}${a} < ${b}`); },
  deepEqual: (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m ? `${m}: ` : ""}${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`); },
  include: (h, n, m) => { if (!h?.includes?.(n)) fail(m ?? `${n} not in ${h}`); }
};

/** Runs batches with describe/it/before/after semantics; returns [{title, ok, skipped, error}] (pure apart from the tests). */
export async function runBatches(batches = BATCHES) {
  const results = [];
  for (const batch of Object.values(batches)) {
    const suites = [];
    let current = null;
    const describe = (title, fn) => { const s = { title, tests: [], before: [], after: [] }; suites.push(s); const prev = current; current = s; fn(); current = prev; };
    const it = (title, fn) => current?.tests.push({ title, fn });
    const before = (fn) => current?.before.push(fn);
    const after = (fn) => current?.after.push(fn);
    batch.run({ describe, it, assert: miniAssert, before, after });
    for (const s of suites) {
      let setupError = null;
      for (const fn of s.before) { try { await fn(); } catch (err) { setupError = err; break; } }
      for (const t of s.tests) {
        const title = `${batch.name} › ${s.title} › ${t.title}`;
        if (setupError) { results.push({ title, ok: false, error: `setup: ${setupError.message}` }); continue; }
        let skipped = false;
        const ctx = { skip: () => { skipped = true; } };
        try { await t.fn.call(ctx); results.push({ title, ok: true, skipped }); }
        catch (err) { results.push({ title, ok: false, error: err?.message ?? String(err) }); }
      }
      for (const fn of s.after) { try { await fn(); } catch { /* cleanup is best effort */ } }
    }
  }
  return results;
}

const escHtml = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/** Formats a report (pure, tested). */
export function testCounts(results) {
  const failed = results.filter(r=>!r.ok).length;
  const skipped = results.filter(r=>r.ok && r.skipped).length;
  return {passed:results.length-failed-skipped,failed,skipped};
}
export function testEnvironment(world) {
  if (!world?.modules?.get) return "";
  const versions = [...new Set([ID,"midi-qol","dae","times-up","quench",...Array.from(world.modules.get(ID)?.relationships?.requires?.values?.() ?? [],r=>r.id)])].map(id=>{
    const mod=world.modules.get(id);
    return id+" "+(mod?.active ? mod.version ?? "?" : "off");
  });
  return ["Foundry "+(world.version??"?"),(world.system?.id??"?")+" "+(world.system?.version??"?"),...versions].join(" · ");
}
/** What this world let the run see: a pass here says nothing about what is missing from this line. Reads only. */
export function tableFacts(world, scene = globalThis.canvas?.scene) {
  if (!world?.users) return "";
  const on = [...world.users].filter((u) => u.active), grid = scene?.grid, tokens = [...(scene?.tokens ?? [])], levels = [...(scene?.levels ?? [])].length;
  const kind = !scene ? "no scene" : `${Number(grid?.type) === 0 ? "gridless" : Number(grid?.type) === 1 ? "square" : "hex"} ${grid?.distance ?? "?"} ${grid?.units ?? ""}`.trim();
  return [`GMs ${on.filter((u) => u.isGM).length}`, `players ${on.filter((u) => !u.isGM).length}`, `combats ${[...(world.combats ?? [])].filter((c) => c.started).length}`, `scenes ${[...(world.scenes ?? [])].length}`, kind,
    `levels ${levels}`, `tokens ${tokens.filter((x) => x.actorLink).length} linked, ${tokens.filter((x) => !x.actorLink).length} unlinked`].join(" · ");
}
export function reportHtml(results) {
  const {passed,failed,skipped} = testCounts(results);
  const rows = results.map((r) => `<li class="${r.ok ? "pass" : "fail"}">${r.ok ? (r.skipped ? "–" : "✔") : "✘"} ${escHtml(r.title)}`
    + `${r.ok ? "" : `<br><small>${escHtml(r.error)}</small>`}</li>`).join("");
  return `<h3>JJK5e self-test: ${passed}/${results.length}</h3><p>${failed} failed · ${skipped} skipped</p><p>${escHtml(testEnvironment(globalThis.game))}</p><p>${escHtml(tableFacts(globalThis.game))}</p><ul class="jjk5e-selftest">${rows}</ul>`;
}

/** GM entry point: runs every batch in this world and whispers the report to the GMs. */
export async function selfTest() {
  if (!isActiveGM()) { ui.notifications?.warn?.("JJK5e: the self-test runs on the active GM."); return null; }
  ui.notifications?.info?.("JJK5e: running the self-test…");
  if (!probe260) probe260=runSelfTest260().finally(()=>{probe260=null;});
  return probe260;
}

// Diagnostic packets never authorize actions. Compare the required stack without sending actor data.
const channel260 = "module."+ID;
let probe260 = null;
export function stack260(world) {
  const ids = [ID,...Array.from(world.modules.get(ID)?.relationships?.requires?.values?.() ?? [], r=>r.id)].sort();
  return JSON.stringify([world.version,world.system?.id,world.system?.version,...ids.map(id=>{
    const mod=world.modules.get(id);
    return [id,mod?.active ? mod.version : null];
  })]);
}
export function installProbe260(world) {
  if (!world.socket?.on) return;
  let last = null;
  world.socket.on(channel260,packet=>{
    if (packet?.type !== "jjk-probe-260" || typeof packet.nonce !== "string" || packet.nonce.length>64) return;
    if (packet.gm !== world.users.activeGM?.id || world.user.isGM || last === packet.nonce) return;
    last = packet.nonce;
    world.socket.emit(channel260,{type:"jjk-reply-260",nonce:last,user:world.user.id,match:packet.stack===stack260(world)});
  });
}
export async function probeClients260(world, timeout=3500) {
  if (!world.user?.isGM || world.users?.activeGM?.id!==world.user.id) return null;
  const players=new Set(world.users.filter(u=>u.active&&!u.isGM).map(u=>u.id));
  if (!players.size || !world.socket?.off || !world.socket?.on || !world.socket?.emit) return null;
  const nonce=globalThis.crypto?.randomUUID?.() ?? globalThis.foundry.utils.randomID(),stack=stack260(world);
  const seen=new Set();
  let different=0;
  return new Promise((resolve,reject)=>{
    const finish=()=>{
      clearTimeout(timer);
      world.socket.off(channel260,receive);
      resolve({players:players.size,replies:seen.size,different});
    };
    const receive=packet=>{
      if (packet?.type!=="jjk-reply-260" || packet.nonce!==nonce || typeof packet.match!=="boolean" ||
          !players.has(packet.user) || seen.has(packet.user)) return;
      seen.add(packet.user);
      if (!packet.match) different++;
      if (seen.size===players.size) finish();
    };
    const timer=setTimeout(finish,timeout);
    world.socket.on(channel260,receive);
    try {world.socket.emit(channel260,{type:"jjk-probe-260",gm:world.user.id,nonce,stack});}
    catch(error){clearTimeout(timer);world.socket.off(channel260,receive);reject(error);}
  });
}
async function runSelfTest260() {
  const results = await runBatches();
  try {
    const p=await probeClients260(game);
    const title=game.i18n.lang.startsWith("es")?"Clientes conectados y versiones":"Connected clients and versions";
    if (!p) results.push({title,ok:true,skipped:true});
    else {
      const ok=p.players===p.replies && !p.different;
      const detail=game.i18n.lang.startsWith("es") ? "versiones diferentes" : "different versions";
      results.push({title:title+" ("+p.replies+"/"+p.players+", "+detail+" "+p.different+")",ok,
        skipped:ok && p.players<2,error:ok?"":title});
    }
  } catch(err) { results.push({title:"JJK5e client check",ok:false,error:String(err)}); }

  const {passed,failed,skipped} = testCounts(results);
  await ChatMessage.implementation.create({ content: reportHtml(results), whisper: ChatMessage.getWhisperRecipients?.("GM")?.map((u) => u.id) ?? [] });
  ui.notifications?.[failed ? "error" : skipped ? "warn" : "info"]?.(`JJK5e self-test: ${passed}/${results.length} passed, ${failed} failed, ${skipped} skipped.`);
  // Batch teardown owns its temporary actors. A matching name is not proof of ownership.
  return results;
}

/* ------------------------------------------------------------------ wiring */
Hooks.on("quenchReady", (quench) => {
  for (const [key, batch] of Object.entries(BATCHES)) {
    quench.registerBatch(key, (context) => batch.run(context), { displayName: batch.name, preSelected: true });
  }
});
Hooks.once("ready", () => {
  const mod = game.modules.get(ID);
  if (mod?.api) mod.api.selfTest = selfTest;
  installProbe260(game);
});
