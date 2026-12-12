// 2.34: cases D1–D2 of the domain brief (geometry, cost, preview, barrier statistics, profiles).
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { domainBarrierStats, domainGeometry } from "../scripts/jjk5e-domain-lifecycle.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const POOL = { name: "Cursed Energy (Sorcerer)", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "30", spent: 0 } } };

test("D1: barrier 51 HP / AC 15 at refinement 1 with CE mod +5; D2: 250 / 17 at 200; 800 doubles", () => {
  assert.deepEqual(domainBarrierStats(5, 1), { hp: 51, ac: 15 });
  assert.deepEqual(domainBarrierStats(5, 200), { hp: 250, ac: 17 });
  assert.deepEqual(domainBarrierStats(5, 800), { hp: 1650, ac: 23 });
});

test("D1/D2: 175 ft is 35 squares at 5 ft and 17.5 at 10 ft; 655 ft is 131 squares", () => {
  assert.deepEqual(domainGeometry(175, 5), { radius: 175, diameter: 350, perimeter: 1100, squares: 35 });
  assert.equal(domainGeometry(175, 10).squares, 17.5);
  assert.equal(domainGeometry(655, 5).squares, 131);
});

async function setup() {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const dom = docs.find((d) => d.flags?.jjk5e?.domainActivity && d.flags.jjk5e.technique === "Shrine");
  const actor = env.addActor({ name: "S", system: { abilities: { wis: { value: 20 } }, attributes: { prof: 6 }, details: { level: 18 } }, items: [POOL, structuredClone(dom)] });
  const item = actor.items.find((i) => i.flags?.jjk5e?.domainActivity);
  const id = item.flags.jjk5e.domainActivity;
  const act = item.system.activities.get?.(id) ?? item.system.activities[id];
  let uses = 0;
  Object.assign(act, { id, item, actor, use: async () => { uses++; } });
  return { env, J, actor, act, uses: () => uses };
}

test("D1: the preview stops the first use; cancelling keeps 30 CE, Expand reuses the activity once", async () => {
  const { env, J, actor, act, uses } = await setup();
  env.prompts.push(false);
  const usage = { scaling: 0 };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}), false, "preview first");
  await env.settle();
  assert.equal(uses(), 0, "cancelled");
  assert.equal(J.poolValue(J.findPool(actor)), 30);
  env.prompts.push(true);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", act, { scaling: 0 }, {}, {}), false);
  await env.settle();
  assert.equal(uses(), 1, "Expand runs the activity again");
  const again = { scaling: 0 };
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", act, again, {}, {}), false, "the accepted preview lets it through");
  assert.equal(again.create.measuredTemplate, false, "no template to place");
  assert.equal(J.domainPreviewData(actor, act).radius, 175);
});

test("D1: cancelling an on-map preview destroys the overlay and leaves the scene untouched", async () => {
  const { env, actor, act, uses } = await setup();
  const scene = { id: "room", grid: { size: 100, distance: 1.5, units: "m" } };
  const origin = { actor, center: { x: 90, y: 120 }, document: { parent: scene } };
  let drawn, destroyed = 0;
  env.context.canvas = { scene, tokens: { controlled: [origin] }, interface: { addChild: () => {} } };
  env.context.PIXI = { Graphics: class {
    circle(...args) { drawn = args; return this; }
    fill() { return this; }
    stroke() { return this; }
    destroy() { destroyed++; }
  } };
  env.prompts.push(false);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", act, { scaling: 0 }, {}, {}), false);
  await env.settle();
  assert.deepEqual(drawn, [90, 120, 3500]);
  assert.equal(destroyed, 1);
  assert.equal(uses(), 0);
});

test("D2: incomplete domains preview 100 ft", async () => {
  const { J, actor, act } = await setup();
  act.item.flags.jjk5e.incompleteDomain = true;
  assert.equal(J.domainPreviewData(actor, act).radius, 100);
});
