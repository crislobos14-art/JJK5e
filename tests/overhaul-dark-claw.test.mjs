// Cursed Technique Overhaul — Dark Claw (V.6 "Claw", "Claws Modifications", "Ultimate Claws").
import { clawStrike } from "../scripts/jjk5e-damage-rules.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);
const pool = { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } };

test("Claw strike needs the claw formed", async () => {
  const env = createEnv();
  await env.boot();
  const claw = byId("uaZXduMgpa7QEYE3");
  const a = env.addActor({ type: "character", name: "Clawed", items: [pool] });
  const strike = () => env.Hooks.call("dnd5e.preUseActivity", { id: "j3TBu97mUuGqUgA6", actor: a, item: { flags: claw.flags } }, {}, {}, {});
  assert.equal(strike(), false);
  await a.createEmbeddedDocuments("ActiveEffect", [structuredClone(claw.effects[0])]);
  assert.notEqual(strike(), false);
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", { id: "BV6prZgzvg7vJ9kx", actor: a, item: { flags: claw.flags } }, {}, {}, {}), false, "forming the claw is free of the gate");
});

test("Brutal Claws adds one die of the claw's current size", () => {
  // Since 3.47 the die goes to the claws in the damage roll; the old effect counted for every melee weapon.
  assert.ok(!byId("QHFUIT3ubv4jRSHX").effects.some((e) => e.name === "Brutal Claws"));
  assert.deepEqual([1, 3, 6, 11, 18].map((level) => clawStrike({ options: { brutal: 1 } }, level, 4).parts), [["1d6"], ["1d8"], ["1d10"], ["1d12"], ["1d8"]]);
});

test("Absorbing Claws heals the rolled necrotic total, never above max", async () => {
  const env = createEnv();
  await env.boot();
  assert.equal(env.jjk.absorbingHeal([{ total: 4 }, { total: 3 }]), 7);
  const a = env.addActor({ type: "character", name: "Absorber", system: { attributes: { hp: { value: 10, max: 15 } } } });
  env.Hooks.callAll("dnd5e.rollDamageV2", [{ total: 9 }], { subject: { id: "ESTS1iLHgsGqA5o2", actor: a, item: {} } });
  await env.settle();
  assert.equal(a.system.attributes.hp.value, 15);
});
