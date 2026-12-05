// Cursed Technique Overhaul — Disaster Flames (V.6 "Erupting Volcanoes").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("Erupting Volcanoes: eruptions spend the volcanoes created, capped by the CE modifier", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Jogo", system: { abilities: { wis: { value: 16, mod: 3 }, cha: { value: 10, mod: 0 } } },
    items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const erupt = { id: "AuEcnTkTPSeA0KJa", actor: a, item: {} };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", erupt, {}, {}, {}), false, "no volcano yet");
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "3Z7NwylVtsjnbOEp", actor: a, item: {} }, { scaling: 5 }, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "volcanoes"), 3, "capped at the CE modifier");
  for (let i = 0; i < 3; i++) {
    assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", erupt, {}, {}, {}), false);
    env.Hooks.callAll("dnd5e.postUseActivity", erupt, {}, {});
    await env.settle();
  }
  assert.equal(a.getFlag("jjk5e", "volcanoes"), undefined);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", erupt, {}, {}, {}), false);
});
