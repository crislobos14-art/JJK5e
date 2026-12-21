// #309: findings of the emulator audit (tools/emulator/audit.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const features = JSON.parse(readFileSync(new URL("../data/jjk5e-class-features.json", import.meta.url), "utf8")).documents;
const feature = (name) => structuredClone(features.find((d) => d.name === name));
const lang = (l) => JSON.parse(readFileSync(new URL(`../lang/${l}.json`, import.meta.url), "utf8")).JJK5E;

async function supportSpecialist(level, { flags = {}, pool = {}, rct = true } = {}) {
  const env = createEnv({ settings: { ceChat: false } });
  await env.boot();
  const healing = feature("Reverse Cursed Technique (Healing Pool)");
  healing.flags = { ...healing.flags, ...pool };
  const actor = env.addActor({ type: "character", flags: { jjk5e: flags }, system: { details: { level } },
    items: [{ type: "class", name: "Support Specialist", system: { identifier: "support-specialist", levels: level } },
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } },
      ...(rct ? [feature("Reverse Cursed Technique")] : []), healing] });
  return { env, actor, api: env.jjk, has: () => actor.items.some((i) => i.name === "Reverse Cursed Technique (Healing Pool)") };
}

test("H2 · the pool granted at Support Specialist 5 goes when the class drops below 5", async () => {
  const { actor, api, has } = await supportSpecialist(4, { pool: { jjk5e: { autoRCTPool: true } } });
  await api.syncRCTStrength(actor);
  assert.equal(has(), false);
});

test("H2 · an older, unflagged pool goes after a level down (RCT feature gone)", async () => {
  const { actor, api, has } = await supportSpecialist(4, { rct: false });
  await api.syncRCTStrength(actor);
  assert.equal(has(), false);
});

test("H2 · the pool stays with another RCT source or from an advancement", async () => {
  for (const setup of [
    { flags: { rctUnlocked: true }, pool: { jjk5e: { autoRCTPool: true } } },                 // breakthrough
    { rct: true },                                                                            // older, RCT still there
    { pool: { dnd5e: { advancementOrigin: "cls.adv" }, jjk5e: { autoRCTPool: true } } }       // advancement
  ]) {
    const { actor, api, has } = await supportSpecialist(4, setup);
    await api.syncRCTStrength(actor);
    assert.equal(has(), true, JSON.stringify(setup));
  }
});

test("H2 · at Support Specialist 5 the pool is kept and the new grant is flagged", async () => {
  const { actor, api, has } = await supportSpecialist(5);
  await api.syncRCTStrength(actor);
  assert.equal(has(), true);
  const env2 = await supportSpecialist(5);
  const pool = env2.actor.items.find((i) => i.name.endsWith("(Healing Pool)"));
  await env2.actor.deleteEmbeddedDocuments("Item", [pool.id]);
  env2.env.game.packs.set("jjk5e.jjk5e-class-features", { getIndex: async () => features.map((d) => ({ _id: d._id, name: d.name })),
    getDocument: async (id) => ({ toObject: () => structuredClone(features.find((d) => d._id === id)) }) });
  await env2.api.syncRCTStrength(env2.actor);
  await env2.env.settle();
  const granted = env2.actor.items.find((i) => i.name.endsWith("(Healing Pool)"));
  assert.ok(granted, "syncRCTStrength grants the pool at Support Specialist 5");
  assert.equal(granted.flags?.jjk5e?.autoRCTPool, true);
});

test("H3 · an optional action blocked by its rule names the rule", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ items: [feature("Distract")] });
  const item = actor.items.find((i) => i.name === "Distract");
  const [id, data] = Object.entries(item.system.activities)[0];
  const activity = { ...data, id, item, actor, uuid: `${item.uuid}.Activity.${id}` };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}, {}), false);
  assert.ok(env.notes.some(([, m]) => /OptionalActionOff/.test(m)), JSON.stringify(env.notes));
  assert.ok(!env.notes.some(([, m]) => /CombatActivityUnavailable/.test(m)));
});

test("H4 · notifications go through lang/*.json (no fixed text)", () => {
  const files = readdirSync(new URL("../scripts/", import.meta.url)).filter((f) => /\.(m?js)$/.test(f));
  const fixed = files.flatMap((f) => readFileSync(new URL(`../scripts/${f}`, import.meta.url), "utf8").split("\n")
    .map((line, i) => [f, i + 1, line]).filter(([, , line]) => /notifications\??\.(warn|info|error)\("[^"]/.test(line)));
  assert.deepEqual(fixed.map(([f, n]) => `${f}:${n}`), []);
  for (const l of ["en", "es"]) {
    const notify = lang(l).Notify;
    for (const key of ["OptionalActionOff", "RunAwayTargets", "RunAwayDC", "InterjectionNoWords", "InterjectionLocked", "CrescendoTiming",
      "ResonanceThresholds", "MassImpactTarget", "GavelEnlarged", "PartialManifestation", "SignatureMoveChosen"]) {
      assert.equal(typeof notify[key], "string", `${l}: Notify.${key}`);
    }
  }
});
