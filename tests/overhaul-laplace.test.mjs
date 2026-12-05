// Cursed Technique Overhaul — Laplace's Demon (V.6 "Demonic Intellect"; feat "Combat IQ").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const load = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/${pack}.json`, import.meta.url), "utf8")).documents;
const di = load("jjk5e-techniques").find((d) => d._id === "ys1D7UKVzPiTeAEA");
const ciq = load("jjk5e-feats").find((d) => d._id === "5btxwzaRUvTUxvM6");

test("The reaction action and Combat IQ's extra reaction need Demonic Intellect overclocked", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Brain", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const react = Object.entries(di.system.activities).find(([, x]) => x.name.startsWith("Action as a reaction"))[0];
  const use = (doc, id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  assert.equal(use(di, react), false);
  assert.equal(use(ciq, "SiejWGgxs13QdBxS"), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(di.effects[0])]);
  assert.notEqual(use(di, react), false);
  assert.notEqual(use(ciq, "SiejWGgxs13QdBxS"), false);
});
