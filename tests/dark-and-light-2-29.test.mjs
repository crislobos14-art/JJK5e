// 2.29: Light Beam on the Light Construct and Irradiated Light shown in the Spells tab.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { featShownAsSpell, featAsSpell } from "../scripts/jjk5e-technique-passives.mjs";

const read = (dir, prefix) => JSON.parse(fs.readFileSync(`src/packs/${dir}/${fs.readdirSync(`src/packs/${dir}`).find((f) => f.startsWith(prefix))}`, "utf8"));

test("Light Construct offers Light Beam from Hyperspeed (6th level, 1 CE, advantage)", () => {
  const lc = read("jjk5e-techniques", "light-constructs_");
  const id = "LightBeamAct0001";
  const a = lc.system.activities[id];
  assert.match(id, /^[A-Za-z0-9]{16}$/);
  assert.equal(a.type, "attack");
  assert.equal(a.attack.type.value, "ranged");
  assert.equal(a.range.value, "60");
  const f = lc.flags.jjk5e;
  assert.equal(f.ceCosts[id], 1);
  assert.ok(f.attackAdvantage.includes(id));
  assert.equal(f.activityFeature[id], "Hyperspeed");
  assert.equal(f.activityMinLevel[id], 6);
});

test("Irradiated Light becomes an Innate Technique spell with the same id, activity, effect and CE cost", () => {
  const feat = read("jjk5e-feats", "irradiated-light_");
  assert.equal(featShownAsSpell(feat), true);
  assert.equal(featShownAsSpell({ ...feat, type: "spell" }), false);
  const s = featAsSpell(feat);
  assert.equal(s.type, "spell");
  assert.equal(s._id, feat._id);
  assert.equal(s.system.method, "technique");
  assert.equal(s.system.level, 2);
  assert.deepEqual(Object.keys(s.system.activities), Object.keys(feat.system.activities));
  assert.equal(s.effects.length, feat.effects.length);
  assert.equal(s.flags.jjk5e.techniqueFeat, true);
  assert.equal(s.flags.jjk5e.technique, "Dark and Light");
  assert.equal(s.flags.jjk5e.ceCosts.W7hC5ELSyxOqFha5, 1);
  assert.equal(s.flags.jjk5e.asSpell, undefined);
  assert.equal(featShownAsSpell({ type: "feat", name: "Other", flags: {} }), false);
});

test("Rain of Light around yourself targets the creatures inside, never the caster (and only enemies for Dark of Dawn)", async () => {
  const { createEnv } = await import("./harness/foundry-mock.mjs");
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const casterActor = { id: "c" };
  const me = { id: "t0", actor: casterActor, center: { x: 0, y: 0 }, document: { disposition: 1, hidden: false, elevation: 0 } };
  const foe = { id: "t1", actor: { id: "f" }, center: { x: 50, y: 0 }, document: { disposition: -1, hidden: false, elevation: 0 } };
  const ally = { id: "t2", actor: { id: "a" }, center: { x: 0, y: 50 }, document: { disposition: 1, hidden: false, elevation: 0 } };
  const far = { id: "t3", actor: { id: "x" }, center: { x: 900, y: 0 }, document: { disposition: -1, hidden: false, elevation: 0 } };
  casterActor.getActiveTokens = () => [me];
  env.context.canvas = { tokens: { placeables: [me, foe, ally, far] } };
  globalThis.canvas = env.context.canvas;
  const area = { testPoint: ({ x, y }) => Math.hypot(x, y) <= 100 };
  const rain = { type: "save", actor: casterActor, item: { flags: { jjk5e: { technique: "Dark and Light" } } }, range: { units: "self" }, target: { template: { type: "radius" }, affects: { type: "creature" } } };
  assert.equal(J.selfAreaActivity(rain), true);
  assert.deepEqual(J.areaTargets(rain, [area]).map((t) => t.id), ["t1", "t2"]);
  const dawn = { ...rain, target: { template: { type: "radius" }, affects: { type: "enemy" } } };
  assert.deepEqual(J.areaTargets(dawn, [area]).map((t) => t.id), ["t1"]);
  const workflow = { activity: rain, actor: casterActor, targets: new Set([me, foe]), saveTargets: new Set([me]) };
  J.midiDropCaster(workflow);
  assert.deepEqual([...workflow.targets].map((t) => t.id), ["t1"]);
  assert.equal(workflow.saveTargets.size, 0);
});

test("Midi: the caster added by template placement is removed from targets and saves at every stage", async () => {
  const { createEnv } = await import("./harness/foundry-mock.mjs");
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const casterActor = { id: "c" };
  const me = { id: "t0", actor: casterActor, document: { uuid: "Scene.s.Token.t0", disposition: 1 } };
  me.document.actor = casterActor;
  casterActor.getActiveTokens = () => [me];
  const ally = { id: "t2", actor: { id: "a" }, document: { uuid: "Scene.s.Token.t2", disposition: 1 } };
  const rain = { type: "save", actor: casterActor, item: { flags: { jjk5e: { technique: "Dark and Light" } } }, range: { units: "self" }, target: { template: { type: "radius" }, affects: { type: "creature" } } };
  const wf = { activity: rain, actor: casterActor, token: me, targets: new Set([me.document, ally.document]), failedSaves: new Set([me.document]), saves: new Set([ally.document]) };
  J.midiDropCaster(wf);
  assert.deepEqual([...wf.targets].map((d) => d.uuid), ["Scene.s.Token.t2"]);
  assert.equal(wf.failedSaves.size, 0);
  assert.equal(wf.saves.size, 1, "allies stay for an area that affects every creature");
});

test("every JJK item's area around the user is covered: technique feats and class features too; barriers and ally buffs are not", async () => {
  const { createEnv } = await import("./harness/foundry-mock.mjs");
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const area = (type, affects, flags) => ({ type, item: { flags: { jjk5e: flags } }, range: { units: "self" }, target: { template: { type: "radius" }, affects: { type: affects } } });
  assert.equal(J.selfAreaActivity(area("save", "creature", { forTechniques: ["Hurricane"] })), true, "Maximum: Hurricane (feat)");
  assert.equal(J.selfAreaActivity(area("save", "enemy", { rev: "x" })), true, "Veil of the Faceless God");
  assert.equal(J.selfAreaActivity(area("utility", "enemy", { technique: "X" })), true, "utility aimed at enemies");
  assert.equal(J.selfAreaActivity(area("utility", "creature", { rev: "x" })), false, "Curtain / barrier");
  assert.equal(J.selfAreaActivity(area("heal", "ally", { technique: "X" })), false, "ally healing");
  assert.equal(J.selfAreaActivity(area("save", "creature", {})), false, "not a JJK item");
  assert.equal(J.selfAreaActivity({ ...area("save", "creature", { technique: "X" }), range: { units: "ft" } }), false, "area placed at range");
});
