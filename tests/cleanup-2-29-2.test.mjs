// 2.29.2: clear technique effects after a battle (GM and players).
import assert from "node:assert/strict";
import test from "node:test";
import { clearableTechniqueEffect } from "../scripts/jjk5e-character-tools.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("technique effects are cleared; vows, soul damage, burnout, CE score and 0 HP state are kept", () => {
  assert.equal(clearableTechniqueEffect({ flags: {} }, { jjk5e: { technique: "Dark and Light" } }), true, "origin is a technique");
  assert.equal(clearableTechniqueEffect({ flags: { jjk5e: { condition: "restrained" } } }), true);
  assert.equal(clearableTechniqueEffect({ flags: { jjk5e: { kind: "maxOutputActive" } } }), true);
  assert.equal(clearableTechniqueEffect({ flags: {} }, { dnd5e: {} }), false, "a normal spell or item");
  assert.equal(clearableTechniqueEffect({ flags: {} }, null), false);
  for (const keep of [{ kind: "ceScore" }, { vow: "x" }, { soulDamage: 3 }, { burnout: true }, { autoDowned: true }, { vowPunishment: 1 }]) {
    assert.equal(clearableTechniqueEffect({ flags: { jjk5e: keep } }, { jjk5e: { technique: "X" } }), false, JSON.stringify(keep));
  }
});

test("a player clears their own actor without touching others; nothing to clear says so", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const me = env.addActor({ type: "character", name: "Me" });
  await me.createEmbeddedDocuments("ActiveEffect", [
    { name: "Light Shield", flags: { jjk5e: { condition: "x" } } },
    { name: "Vow", flags: { jjk5e: { vow: "v1" } } },
    { name: "Bless", flags: {} }]);
  const n = await J.clearTechniqueEffects(me, { everyone: false, confirm: false });
  assert.equal(n, 1);
  assert.deepEqual([...me.effects].map((e) => e.name).sort(), ["Bless", "Vow"]);
  assert.equal(await J.clearTechniqueEffects(me, { everyone: false, confirm: false }), 0);
  assert.deepEqual(env.errors, []);
});
