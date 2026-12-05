// Cursed Technique Overhaul — Star Rage (V.6 "Virtual Mass Increase", "Improved Duration"; CT Reversals "Virtual Mass Decrease").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Virtual Mass rounds: CE mod, ×2 at 3rd, ×3 at 11th, ×4 at 18th; Decrease lasts double", async () => {
  const env = createEnv();
  await env.boot();
  const { virtualMassRounds } = env.jjk;
  const actor = (level) => env.addActor({ type: "character", name: `L${level}`, system: { details: { level }, abilities: { wis: { value: 16, mod: 3 }, cha: { value: 10, mod: 0 } } } });
  assert.deepEqual([1, 3, 11, 18].map((l) => virtualMassRounds(actor(l))), [3, 6, 9, 12]);
  assert.equal(virtualMassRounds(actor(3), 2), 12);
});

test("Increase and Decrease cannot run together or be renewed early", async () => {
  const env = createEnv();
  await env.boot();
  const inc = byId("IqCosBDfGxvNyaCw"), dec = byId("UdVYnIUWtZ7jQTVa");
  const a = env.addActor({ type: "npc", name: "Mass", items: [{ name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const use = (doc, id) => env.Hooks.call("dnd5e.preUseActivity", { id, actor: a, item: { flags: doc.flags } }, {}, {}, {});
  assert.notEqual(use(inc, "cuxPRyAQGDEgB5Up"), false);
  const [active] = await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Virtual Mass" }]);
  assert.equal(use(inc, "cuxPRyAQGDEgB5Up"), false);
  assert.equal(use(dec, "MBFVtqxWvJil5f3W"), false);
  await active.update({ "duration.expired": true });
  assert.notEqual(use(inc, "cuxPRyAQGDEgB5Up"), false);
});

test("Virtual Mass updates the typed duration in Foundry 14", async () => {
  const env = createEnv();
  env.game.release.generation = 14;
  await env.boot();
  const actor = env.addActor({ system: { details: { level: 3 }, abilities: { wis: { value: 16 } } } });
  let updated;
  const effect = { parent: actor, flags: { jjk5e: { virtualMass: 2 } }, updateSource: changes => { updated = changes; } };
  env.Hooks.call("preCreateActiveEffect", effect);
  assert.equal(updated["duration.value"], 12);
  assert.equal(updated["duration.units"], "rounds");
  assert.equal(Object.hasOwn(updated, "duration.rounds"), false);
});

test("Shooting Star needs the mass increased", () => {
  const ss = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents.find((d) => d._id === "K3ECG09F5qxLV88I");
  assert.deepEqual(ss.flags.jjk5e.needsEffect.names, ["Virtual Mass"]);
});
