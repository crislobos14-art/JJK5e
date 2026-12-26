// Cursed Technique Overhaul — Blood Manipulation (V.6 "Blood Manipulation"; CT Reversals "Blood Puppet").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { convergeDamageParts, sizeExceeds } from "../scripts/jjk5e-hard-rules.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Convergence adds proficiency dice of the technique's own die and raises it one step", () => {
  // Blood Burst 4d6 with proficiency +3: 7d8 — before, Midi offered (prof)d10 whatever the technique.
  assert.deepEqual(convergeDamageParts([{ number: 4, denomination: 6, types: ["necrotic"] }], { prof: 3 }),
    [{ number: 7, denomination: 8, types: ["necrotic"] }]);
  // Slicing Exorcism 1d10 + mod, charged two turns: 1+3 → d12, then 4+3 = 7d12 → 14d8.
  assert.deepEqual(convergeDamageParts([{ number: 1, denomination: 10, bonus: "@mod" }], { prof: 3, times: 2 }),
    [{ number: 14, denomination: 8, bonus: "@mod" }]);
  // A flat part is left alone.
  assert.deepEqual(convergeDamageParts([{ number: null, denomination: null, bonus: "5" }], { prof: 3 }), [{ number: null, denomination: null, bonus: "5" }]);
});

test("Crimson Binding holds Large or smaller: a Huge target is not restrained", async () => {
  assert.equal(sizeExceeds("huge", "lg"), true);
  assert.equal(sizeExceeds("lg", "lg"), false);
  assert.equal(sizeExceeds(undefined, "lg"), false);
  const env = createEnv();
  await env.boot();
  const huge = env.addActor({ type: "npc", name: "Giant", system: { traits: { size: "huge" } } });
  const big = env.addActor({ type: "npc", name: "Ogre", system: { traits: { size: "lg" } } });
  const fx = byId("s8hzPznLcMB8vsLg").effects.find((e) => e.name.startsWith("Restrained (Crimson"));
  assert.equal(fx.flags.jjk5e.maxSize, "lg");
  // The harness does not run pre-create hooks itself: call the hook the way Foundry does (false cancels).
  // An effect being created is a document: it takes updateSource.
  const made = (parent) => ({ ...structuredClone(fx), parent, updateSource(changes) { return this.changed = changes; } });
  assert.equal(env.Hooks.call("preCreateActiveEffect", made(huge)), false);
  assert.notEqual(env.Hooks.call("preCreateActiveEffect", made(big)), false);
});

test("Convergence charge: no Midi-only d10 bonus; the module keeps the charge (×2 when charged again)", async () => {
  const conv = byId("NY4mXqV70GgnVRot");
  const fx = conv.effects.find((e) => e._id === "ETccBK8zHfpz4vuN");
  assert.equal(fx.changes.length, 0);
  assert.equal(fx.flags.jjk5e.convergence, true);
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Choso" });
  const charge = { id: "qNvp8X1IeGQJn56M", actor: a, item: { flags: { jjk5e: { technique: "Blood Manipulation" } } } };
  env.Hooks.callAll("dnd5e.postUseActivity", charge, {}, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "convergence").n, 1);
  env.Hooks.callAll("dnd5e.postUseActivity", charge, {}, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "convergence").n, 2);
  env.Hooks.callAll("dnd5e.postUseActivity", charge, {}, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "convergence").n, 2, "never more than two turns");
  // Spent by the next charged technique.
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "x", actor: a, item: {} }, { jjk5eConverged: 2 }, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "convergence"), undefined);
});

test("Blood Puppet stops its target from using its cursed technique", () => {
  const fx = byId("edCyL9QtUDCgwJiI").effects.find((e) => e._id === "zdO8zRf3oVPsCmM5");
  assert.equal(fx.flags.jjk5e.noTechnique, true);
});

test("Brain Manipulation: a disrupted creature saves before its technique; a failure wastes the CE", async () => {
  const fx = byId("2KOOpcMW3gZLEZ4N").effects[0];
  assert.equal(fx.flags.jjk5e.neuralDisruption, true);
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Victim",
    items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } },
      { name: "Lapse Blue", type: "spell", system: { activities: { A1: { _id: "A1", type: "save", name: "Blue" } } }, flags: { jjk5e: { technique: "Limitless", ceCosts: { A1: 3 } } } }] });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Neural disruption", flags: { jjk5e: { neuralDisruption: true, neuralDC: 99 } } }]);
  a.rollSavingThrow = async () => [{ total: 5 }];
  const item = [...a.items].find((i) => i.name === "Lapse Blue");
  const activity = { id: "A1", type: "save", actor: a, item };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}, {}), false);
  await env.settle();
  assert.equal(Number([...a.items].find((i) => i.flags?.jjk5e?.cePool).system.uses.spent), 3, "the CE is wasted");
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", activity, { jjk5eNeuralOk: true }, {}, {}), false, "after a success the use goes ahead");
});
