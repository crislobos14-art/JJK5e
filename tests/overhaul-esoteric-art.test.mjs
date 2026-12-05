// Cursed Technique Overhaul — Esoteric Art (V.6 "Cursed Painting", "Impasto Canvas", "Sgraffito", "Panoramic Composition").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Paintings take Medium creatures, Large from 6th level and Huge from 11th", async () => {
  const env = createEnv();
  await env.boot();
  const fx = byId("uTkKYysExKqyTfA0").effects[0];
  const steps = fx.flags.jjk5e.maxSizeByLevel;
  const at = (level) => env.jjk.sizeForLevel(steps, { system: { details: { level } } });
  assert.deepEqual([1, 5, 6, 11].map(at), ["med", "med", "lg", "huge"]);
  const painter = env.addActor({ type: "character", name: "Painter", system: { details: { level: 6 } } });
  const [item] = await painter.createEmbeddedDocuments("Item", [{ name: "Cursed Painting", type: "feat" }]);
  const huge = env.addActor({ type: "npc", name: "Giant", system: { traits: { size: "huge" } } });
  const big = env.addActor({ type: "npc", name: "Ogre", system: { traits: { size: "lg" } } });
  const data = { ...structuredClone(fx), origin: item.uuid };
  assert.equal(env.Hooks.call("preCreateActiveEffect", { ...data, parent: huge }), false);
  assert.notEqual(env.Hooks.call("preCreateActiveEffect", { ...data, parent: big }), false);
});

test("Traps: Spike Trap has no half damage; trap dice grow with Sgraffito; Panoramic targets one creature per CE", () => {
  const imp = byId("geIiULNWftqTgOLM");
  const spike = Object.entries(imp.system.activities).find(([, a]) => a.name.startsWith("Spike"));
  assert.equal(spike[1].damage.onSave, "none");
  assert.deepEqual(imp.flags.jjk5e.dmgScale[spike[0]], [[1, "2d10"], [6, "4d10"], [11, "6d10"]]);
  assert.equal(byId("1j8EyDLkddYqXHmE").system.activities.P6OcM4dm9NqJuBYB.target.affects.count, "@scaling");
});
