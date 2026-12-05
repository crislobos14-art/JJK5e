// Cursed Technique Overhaul — Cursed Transmutation (V.6 "Transmute Self", "Areal Transmute").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const pool = { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } };

test("Shell: 5 temporary HP per CE, from 1 CE up to the CE modifier", () => {
  const chem = byId("EK3gaDikW90ogzkX");
  const shell = chem.system.activities.vXAXQp4RV4HyCbqB;
  assert.equal(chem.flags.jjk5e.ceCosts.vXAXQp4RV4HyCbqB, 1);
  assert.equal(shell.healing.bonus, "5");
  assert.equal(shell.healing.scaling.formula, "5");
  assert.equal(shell.consumption.scaling.max, "max(@abilities.wis.mod, @abilities.cha.mod)", "dnd5e scaling.max is the highest scaling value, not the extra steps");
});

test("Areal Transmute: every option costs 6 CE; detonation needs primed ground and spends it", async () => {
  const areal = byId("639LoXhgerK4Iwgw");
  const costs = areal.flags.jjk5e.ceCosts;
  for (const [id, a] of Object.entries(areal.system.activities)) {
    if (/Slippery|prime|Spikey: form|Shifting/.test(a.name)) assert.equal(costs[id], 6, a.name);
  }
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Alchemist", items: [pool] });
  const use = (id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: areal.flags } }, {}, {}, {});
  assert.equal(use("AtIu9kGGzCe2w3Fr"), false, "no detonation without priming");
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(areal.effects.find((e) => e.flags.jjk5e.primedGround))]);
  assert.notEqual(use("AtIu9kGGzCe2w3Fr"), false);
  env.Hooks.callAll("dnd5e.postUseActivity", { id: "AtIu9kGGzCe2w3Fr", actor: a, item: { flags: areal.flags } }, {}, {});
  await env.settle();
  assert.equal([...a.effects].length, 0, "the primed ground is spent");
});
