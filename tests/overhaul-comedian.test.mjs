// Cursed Technique Overhaul — Comedian (V.6 "Comedian"; CT Reversals "Straight Man", "Deadpan").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const actOf = (doc, prefix) => Object.entries(doc.system.activities).find(([, a]) => a.name.startsWith(prefix))[0];

async function setup() {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Comic", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }], system: { attributes: { hp: { value: 20, max: 20 } } } });
  return { env, a };
}

test("Gags need Comedy active; Straight Man and Comedy exclude each other", async () => {
  const { env, a } = await setup();
  const bit = byId("ddEwns90CtDAv2iC");
  const use = (doc, id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  assert.equal(use(bit, actOf(bit, "Props")), false, "no gag without Comedy");
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Comedy (active)" }]);
  assert.notEqual(use(bit, actOf(bit, "Props")), false);
  const straight = byId("kyuX2MVL2eJkB6xw");
  assert.equal(use(straight, actOf(straight, "Action")), false, "Straight Man refused while Comedy is up");
  const comedy = byId("Jl4NsvTGrLe6S2DE");
  const b = env.addActor({ type: "character", name: "Straight", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  await b.createEmbeddedDocuments("ActiveEffect", [{ name: "Straight Man" }]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { id: actOf(comedy, "Action"), actor: b, item: { flags: comedy.flags } }, {}, {}, {}), false);
  // 3.51: the save to regain control is rolled by the module at the end of the turn; its activity is gone.
  assert.deepEqual(comedy.flags.jjk5e.blockedBy.activities, [actOf(comedy, "Action")], "only the activation is gated");
});

test("Gag dodge negates one hit, not a whole round", async () => {
  const { env, a } = await setup();
  const fx = byId("Jl4NsvTGrLe6S2DE").effects.find((e) => e.name === "Gag dodge");
  assert.equal(fx.changes.length, 0, "no blanket immunity");
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(fx)]);
  const updates = { "system.attributes.hp.value": 5 };
  env.Hooks.call("dnd5e.preApplyDamage", a, 15, updates, {});
  await env.settle();
  assert.equal("system.attributes.hp.value" in updates, false);
  assert.equal([...a.effects].length, 0, "spent");
  const next = { "system.attributes.hp.value": 5 };
  env.Hooks.call("dnd5e.preApplyDamage", a, 15, next, {});
  assert.equal(next["system.attributes.hp.value"], 5);
});

test("Powerful Punchline stops at 1 HP; other damage still kills", async () => {
  const { env, a } = await setup();
  const bit = byId("ddEwns90CtDAv2iC");
  const id = actOf(bit, "Powerful Punchline");
  const msg = (actId) => ({ getAssociatedActivity: () => ({ id: actId, item: { flags: bit.flags } }) });
  const u = { "system.attributes.hp.value": 0 };
  env.Hooks.call("dnd5e.preApplyDamage", a, 40, u, { originatingMessage: msg(id) });
  assert.equal(u["system.attributes.hp.value"], 1);
  const v = { "system.attributes.hp.value": 0 };
  env.Hooks.call("dnd5e.preApplyDamage", a, 40, v, { originatingMessage: msg(actOf(bit, "Blasting")) });
  assert.equal(v["system.attributes.hp.value"], 0);
});
