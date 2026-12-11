// 2.34: without Midi-QOL, JJK activities that affect only their user apply their effects at once.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const release = JSON.parse(fs.readFileSync("data/jjk5e-techniques.json", "utf8")).documents
  .find((d) => d.name === "Mythical Beast Amber Release");

async function setup() {
  const env = createEnv();
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const actor = env.addActor({ name: "Kashimo", items: [{ name: release.name, type: release.type, flags: release.flags,
    system: release.system, effects: release.effects }] });
  const item = actor.items.find((i) => i.name === release.name);
  const activity = (id) => ({ ...release.system.activities[id], id, item, actor });
  return { env, actor, item, activity, J: env.jjk };
}

test("Amber Release applies Stage 1 to its user without the chat card", async () => {
  const { actor, activity, J } = await setup();
  assert.deepEqual([...J.autoSelfEffectIds(activity("KCuyWY0C4k6wvr81"))], ["suQwUhLhKWfQA6ch"]);
  await J.applyAutoSelfEffects(activity("KCuyWY0C4k6wvr81"), null);
  const stage = actor.effects.filter((e) => e.flags?.jjk5e?.amberStage === 1);
  assert.equal(stage.length, 1);
  assert.equal(stage[0].disabled, false);
  // Using it twice does not stack a second copy.
  await J.applyAutoSelfEffects(activity("KCuyWY0C4k6wvr81"), null);
  assert.equal(actor.effects.filter((e) => e.flags?.jjk5e?.amberStage === 1).length, 1);
});

test("only self-affecting utility or healing activities with one or two effects", async () => {
  const { activity, J } = await setup();
  assert.deepEqual([...J.autoSelfEffectIds(activity("mF6qqggdpt7QB4d9"))], [], "Cursed Beam is a save against others");
  assert.deepEqual([...J.autoSelfEffectIds(activity("VqSBK13O6BXb6dY3"))], [], "no effects");
  const many = { ...activity("KCuyWY0C4k6wvr81"), effects: [{ _id: "a" }, { _id: "b" }, { _id: "c" }] };
  assert.deepEqual([...J.autoSelfEffectIds(many)], [], "three or more effects are a choice");
});

test("the setting turns it off", async () => {
  const { env, actor, activity, J } = await setup();
  await env.game.settings.set("jjk5e", "autoSelfEffects", false);
  await J.applyAutoSelfEffects(activity("KCuyWY0C4k6wvr81"), null);
  assert.equal(actor.effects.filter((e) => e.flags?.jjk5e?.amberStage).length, 0);
});

test("domain floor: sigil and wave stay around the caster; no wall ring when the barrier is off the map", async () => {
  globalThis.Hooks ??= { once() {}, on() {} };
  const fx = await import("../scripts/jjk-fx.mjs");
  // 175 ft radius on a 100 px / 5 ft grid: 3500 px, clipped to a 2000 × 1500 map.
  const clipped = { id: "R", shapes: [{ type: "polygon", points: [0, 0, 2000, 0, 2000, 1500, 0, 1500] }] };
  const layers = fx.domainFloorLayers(clipped, null, { center: { x: 600, y: 700 }, grid: 100 });
  assert.deepEqual(layers.map((l) => l.layer), ["core", "wave"]);
  assert.deepEqual(layers[0].at, { x: 600, y: 700 }, "centred on the caster, not on the map");
  assert.equal(layers[0].size, fx.FLOOR_CORE_SQUARES * 100);
  assert.equal(layers[1].size, fx.FLOOR_WAVE_SQUARES * 100);
  const small = { id: "S", shapes: [{ type: "circle", x: 500, y: 500, radius: 300 }] };
  const fit = fx.domainFloorLayers(small, null, { center: { x: 500, y: 500 }, grid: 100 });
  assert.deepEqual(fit.map((l) => l.layer), ["core", "wall", "wave"]);
  assert.equal(fit[0].size, 600 * 0.92, "a small domain keeps its own size");
  assert.equal(fx.backdropDrawing({ ...clipped, flags: {} }, "t.webp").strokeWidth, 0, "no frame around the map");
});

test("the self effect comes after the payment: Intangibility still costs 6 CE", async () => {
  const src = JSON.parse(fs.readFileSync("data/jjk5e-techniques.json", "utf8")).documents.find((d) => d.name === "Intangibility");
  const env = createEnv();
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const actor = env.addActor({ name: "Quincy", system: { attributes: { prof: 6 }, details: { level: 20 } }, flags: { jjk5e: { technique: "Schrift X" } },
    items: [structuredClone(src), { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }] });
  const item = actor.items.find((i) => i.name === src.name);
  const id = "g0O4BVsbYrP8wuHQ";
  const activity = { ...src.system.activities[id], id, item, actor, uuid: `${item.uuid}.Activity.${id}` };
  const usage = { scaling: 0 };
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", activity, usage, {}, {}), false);
  await env.Hooks.run("dnd5e.postUseActivity", activity, usage, {});
  assert.equal(env.jjk.poolValue(env.jjk.findPool(actor)), 14);
  assert.ok(actor.effects.some((e) => e.name === "Intangible"));
});
