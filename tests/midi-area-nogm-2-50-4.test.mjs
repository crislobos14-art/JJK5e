// 2.50.4: Rain of Light's radius with Midi-QOL and no GM connected stops before paying, with a clear message.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const LIGHT = docs.find((d) => d._id === "HTujAuWtwUzZQr2G");

test("Midi-QOL: a self radius needs a GM; a cone or a GM connected does not", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const radius = LIGHT.system.activities.DoKKYxnV31QiXUSk, cone = LIGHT.system.activities.OtKbgunrTjifi2uE;
  const player = { isGM: false };
  assert.equal(J.midiNeedsGMForArea(radius, player, null, true), true);
  assert.equal(J.midiNeedsGMForArea(cone, player, null, true), false);
  assert.equal(J.midiNeedsGMForArea(radius, player, { id: "gm" }, true), false);
  assert.equal(J.midiNeedsGMForArea(radius, { isGM: true }, null, true), false);
  assert.equal(J.midiNeedsGMForArea(radius, player, null, false), false, "without Midi dnd5e places it");
});

test("the use stops in preUseActivity with the message and no CE spent", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  env.game.user.isGM = false;
  env.game.users.activeGM = null;
  const actor = env.addActor({ name: "Light user", system: { details: { level: 3 } },
    items: [{ name: "Cursed Energy (Sorcerer)", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } }, structuredClone(LIGHT)] });
  const item = actor.items.find((i) => i._id === "HTujAuWtwUzZQr2G" || i.name === LIGHT.name);
  const act = { ...LIGHT.system.activities.DoKKYxnV31QiXUSk, id: "DoKKYxnV31QiXUSk", item, actor };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", act, {}, {}, {}), false);
  assert.match(String(env.notes.at(-1)?.message ?? env.notes.at(-1)), /AreaNeedsGM|connected GM|DJ conectado/);
  assert.equal(J.poolValue(J.findPool(actor)), 10);
});
