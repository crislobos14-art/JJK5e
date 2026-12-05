// Cursed Technique Overhaul — Cursed Circuitry (V.6 "Circuit Breaker"; CT Reversals "Open Circuit").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Open Circuit: CE modifier necrotic per CE used, nothing on a regain", async () => {
  const env = createEnv();
  await env.boot();
  const { openCircuitDamage } = env.jjk;
  assert.equal(openCircuitDamage(2, 7, 4), 20);
  assert.equal(openCircuitDamage(7, 2, 4), 0);
  assert.equal(byId("akVQMI0iyN5ahs7B").effects[0].flags.jjk5e.openCircuit, true);
  const a = env.addActor({ type: "character", name: "Target",
    items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "20", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Open Circuit", flags: { jjk5e: { openCircuit: true, openCircuitMod: 3 } } }]);
  const hits = [];
  a.applyDamage = async (d) => { hits.push(d); };
  const pool = [...a.items][0];
  await pool.update({ "system.uses.spent": 0 });
  hits.length = 0;
  await pool.update({ "system.uses.spent": 4 });
  await env.settle();
  assert.equal(JSON.stringify(hits), JSON.stringify([[{ value: 12, type: "necrotic" }]]));
});

test("Circuit Breaker: circuits last 8 hours", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Engineer", items: [{ name: "Circuit Breaker", type: "feat", flags: { jjk5e: { technique: "Cursed Circuitry" } } }] });
  const fx = structuredClone(byId("LLsfnjkR98WtV2WQ").effects.find((e) => e.name === "Circuit"));
  const doc = { ...structuredClone(fx), parent: a, updateSource(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) { const x = p.shift(); o = o[x] ??= {}; } o[p[0]] = v; } } };
  env.Hooks.call("preCreateActiveEffect", doc);
  assert.equal(doc.duration.seconds, 28800);
  assert.equal(doc.duration.rounds, null);
  const b = env.addActor({ type: "character", name: "Novice" });
  const other = { ...structuredClone(fx), parent: b, updateSource(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) { const x = p.shift(); o = o[x] ??= {}; } o[p[0]] = v; } } };
  env.Hooks.call("preCreateActiveEffect", other);
  assert.equal(other.duration.rounds, 10, "without Circuit Breaker the minute stays");
  env.game.release.generation = 14;
  const modern = { ...doc, flags: structuredClone(fx.flags), duration: { value: 10, units: "rounds" } };
  env.Hooks.call("preCreateActiveEffect", modern);
  assert.deepEqual(modern.duration, { value: 28800, units: "seconds" });
});
