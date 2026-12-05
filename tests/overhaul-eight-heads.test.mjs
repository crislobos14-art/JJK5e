// Cursed Technique Overhaul — Eight Heads (V.6 "Eight Lives").
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

const DAY = 86400;

test("Eight lives in all, one back every eight days", async () => {
  const env = createEnv();
  await env.boot();
  const { livesState } = env.jjk;
  assert.deepEqual(JSON.parse(JSON.stringify(livesState(undefined, 100))), { n: 8, last: 100 });
  assert.equal(livesState({ n: 5, last: 0 }, 7 * DAY).n, 5);
  assert.deepEqual(JSON.parse(JSON.stringify(livesState({ n: 5, last: 0 }, 17 * DAY))), { n: 7, last: 16 * DAY });
  assert.equal(livesState({ n: 7, last: 0 }, 100 * DAY).n, 8);
});

test("Reviving spends a life and clears harmful conditions but not exhaustion; no life left blocks it", async () => {
  const env = createEnv();
  await env.boot();
  env.context.CONFIG.DND5E = { ...(env.context.CONFIG.DND5E ?? {}), conditionTypes: { prone: {}, stunned: {}, exhaustion: {} } };
  const a = env.addActor({ type: "character", name: "Orochi" });
  await a.createEmbeddedDocuments("ActiveEffect", [
    { name: "Prone", statuses: ["prone"] }, { name: "Dead", statuses: ["dead"] }, { name: "Exhaustion", statuses: ["exhaustion"] }]);
  const life = { id: "5SmXcppT0Hr5HzUQ", actor: a, item: {} };
  env.Hooks.callAll("dnd5e.postUseActivity", life, {}, {});
  await env.settle();
  assert.equal(a.getFlag("jjk5e", "eightLives").n, 7);
  assert.deepEqual([...a.effects].map((e) => e.name), ["Exhaustion"]);
  await a.setFlag("jjk5e", "eightLives", { n: 0, last: 0 });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", life, {}, {}, {}), false);
});
