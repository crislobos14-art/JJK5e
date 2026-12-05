// Cursed Technique Overhaul — Fate (V.6 "Fate Manipulation", "Strong Destiny").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const fate = techs.find((d) => d._id === "745MVTDDNhtfctQQ");
const fx = (part) => structuredClone(fate.effects.find((e) => e.name.includes(part)));

async function weaver(level, extra = []) {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "character", name: "Weaver", system: { details: { level } } });
  const [item] = await a.createEmbeddedDocuments("Item", [{ name: "Fate Manipulation", type: "feat" }, ...extra]);
  const target = env.addActor({ type: "npc", name: "Thread" });
  const doc = (part) => ({ ...fx(part), origin: item.uuid, parent: target,
    updateSource(u) { for (const [k, v] of Object.entries(u)) { const p = k.split("."); let o = this; while (p.length > 1) { const x = p.shift(); o = o[x] ??= {}; } o[p[0]] = v; } } });
  return { env, doc };
}

test("One Fate per 2 CE above the base, up to the proficiency bonus", () => {
  assert.equal(fate.system.activities.y0xkFff9ta46MTeq.consumption.scaling.max, "@prof");
});

test("Linked Suffering needs 6th level and Destined Death 11th", async () => {
  const { env, doc } = await weaver(5);
  assert.equal(env.Hooks.call("preCreateActiveEffect", doc("Linked Suffering")), false);
  assert.notEqual(env.Hooks.call("preCreateActiveEffect", doc("Bonds")), false);
  const hi = await weaver(11);
  assert.notEqual(hi.env.Hooks.call("preCreateActiveEffect", hi.doc("Destined Death")), false);
});

test("Strong Destiny at 11th level: Fates last an hour", async () => {
  const { env, doc } = await weaver(11, [{ name: "Strong Destiny", type: "feat" }]);
  const d = doc("Bonds");
  env.Hooks.call("preCreateActiveEffect", d);
  assert.equal(d.duration.seconds, 3600);
  env.game.release.generation = 14;
  const modern = doc("Bonds");
  modern.duration = { value: 10, units: "rounds" };
  env.Hooks.call("preCreateActiveEffect", modern);
  assert.deepEqual(modern.duration, { value: 3600, units: "seconds" });
});
