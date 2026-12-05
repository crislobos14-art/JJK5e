// Cursed Technique Overhaul — Triple Core (V.6 "First Core": Divebomb, Unblockable Blows).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const core = techs.find((d) => d._id === "bWsg0w91O42mU8As");

test("Divebomb: +10 ft speed per CE spent (JJKSCALING is the CE spent)", () => {
  const fx = core.effects.find((e) => e.name === "Divebomb");
  const walk = fx.changes.find((c) => c.key === "system.attributes.movement.walk").value;
  assert.equal(walk, "+ (10 * JJKSCALING)");
});

test("Unblockable Blows costs a flat 1 CE (no scaling)", () => {
  assert.equal(core.system.activities.ttjyPQhLJHFeGaog.consumption.scaling.allowed, false);
});

import { createEnv } from "./harness/foundry-mock.mjs";
const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;

async function divebomb(withBlitz) {
  const env = createEnv();
  await env.boot();
  const blitz = feats.find((d) => d._id === "QIFx9TDRUTBCFMAO");
  const items = [{ name: core.name, type: "feat", flags: { ...core.flags, jjk5e: { ...core.flags.jjk5e, lastScaling: 3 } } }];
  if (withBlitz) items.push({ name: blitz.name, type: "feat", flags: blitz.flags });
  const a = env.addActor({ type: "npc", name: "Core", items });
  const item = [...a.items].find((i) => i.name === "First Core");
  const fx = structuredClone(core.effects.find((e) => e.name === "Divebomb"));
  let out = null;
  const effect = { parent: a, flags: fx.flags, origin: item.uuid, changes: fx.changes, _source: { changes: fx.changes }, updateSource: (u) => { out = u; } };
  env.jjk.resolveOverTimeDC(effect, { changes: fx.changes });
  const changes = out?.changes ?? fx.changes;
  return Object.fromEntries(changes.map((c) => [c.key, c.value]));
}

test("Divebomb with 3 CE: +30 ft and +2 AC; with Maximum: Blitz +45 ft and +4 AC", async () => {
  const plain = await divebomb(false);
  assert.equal(plain["system.attributes.movement.walk"], "+ (10 * 3)");
  assert.equal(plain["system.attributes.ac.bonus"], "+2");
  const blitz = await divebomb(true);
  assert.equal(blitz["system.attributes.movement.walk"], "+ (15 * 3)");
  assert.equal(blitz["system.attributes.ac.bonus"], "+4");
  assert.equal(feats.find((d) => d._id === "QIFx9TDRUTBCFMAO").effects.length, 0, "no stacking toggle");
});
