// Cursed Technique Overhaul — Heart Catch (V.6 "Hands of Love", "Hand Shield"; feat "Maximum: Love at First Sight").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const load = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/${pack}.json`, import.meta.url), "utf8")).documents;
const techs = load("jjk5e-techniques"), feats = load("jjk5e-feats");
const byId = (id) => techs.find((d) => d._id === id);

test("Love Hand strikes need the hands created", async () => {
  const env = createEnv();
  await env.boot();
  const hands = byId("hhllCgATbWx58n7P");
  const strike = Object.entries(hands.system.activities).find(([, a]) => a.name.startsWith("Love Hand strike"))[0];
  const a = env.addActor({ type: "npc", name: "Lover", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const use = () => env.Hooks.call("dnd5e.preUseActivity", { id: strike, actor: a, item: { flags: hands.flags } }, {}, {}, {});
  assert.equal(use(), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(hands.effects[0])]);
  assert.notEqual(use(), false);
});

test("Hand Shield offers ¾ cover on one creature or ½ cover on two", () => {
  const hs = byId("OFmBZhtl0SCMuKe9");
  const half = hs.effects.find((e) => e._id === "handShieldHalf01");
  assert.ok(half.changes.every((c) => c.value === "+2"));
  assert.equal(hs.system.activities.handShieldHalfAc.target.affects.count, "2");
});

test("Love at First Sight applies Cutie Honey's charm", () => {
  const lafs = feats.find((d) => d._id === "2w1h3Fzi9gRqiPoF");
  const fx = lafs.effects.find((e) => e._id === "lafsCharmEff0001");
  assert.deepEqual(fx.statuses, ["charmed"]);
  assert.equal(lafs.system.activities.ti1l9yJ2isF0L3RF.effects[0]._id, "lafsCharmEff0001");
});
