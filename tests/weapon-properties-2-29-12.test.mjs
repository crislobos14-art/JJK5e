// 2.29.12: V.6 Defensive and Fist weapon properties; module weapon types as dnd5e base weapons.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { defensiveBonus, countsAsUnarmed, JJK_BASE_WEAPONS, attackAbilityExtras } from "../scripts/jjk5e-character-tools.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const pack = (slug) => {
  const dir = "src/packs/jjk5e-equipment";
  return JSON.parse(fs.readFileSync(`${dir}/${fs.readdirSync(dir).find((f) => f.startsWith(`${slug}_`))}`, "utf8"));
};

test("Defensive gives +1 AC from one weapon at a time, only while equipped", () => {
  assert.equal(defensiveBonus([{ equipped: true, properties: ["def"] }, { equipped: true, properties: ["def"] }]), 1);
  assert.equal(defensiveBonus([{ equipped: false, properties: ["def"] }]), 0);
  assert.equal(defensiveBonus([{ equipped: true, properties: ["lgt"] }]), 0);
});

test("Fist counts as an unarmed strike and keeps the weapon's own options", () => {
  assert.equal(countsAsUnarmed({ properties: ["fist"] }), true);
  assert.equal(countsAsUnarmed({ classification: "weapon", properties: [] }), false);
  assert.deepEqual(attackAbilityExtras({ unarmed: countsAsUnarmed({ properties: ["fist"] }), features: ["Curse Enhanced Body"], ceAbility: "wis",
    weapon: { type: "simpleM", properties: ["fist"] } }), ["wis"]);
});

test("packs: V.6 properties and base weapons", () => {
  assert.deepEqual(pack("tonfa").system.properties.sort(), ["def", "lgt"]);
  assert.deepEqual(pack("gauntlets").system.properties.sort(), ["def", "fist"]);
  assert.deepEqual(pack("knuckle-dusters").system.properties, ["fist"]);
  assert.ok(pack("claws-of-calamity").system.properties.includes("fist"));
  assert.equal(pack("soul-split-katana").system.type.baseItem, "katana");
  for (const [key, id] of Object.entries(JJK_BASE_WEAPONS)) {
    const dir = "src/packs/jjk5e-equipment";
    const doc = JSON.parse(fs.readFileSync(`${dir}/${fs.readdirSync(dir).find((f) => f.endsWith(`_${id}.json`))}`, "utf8"));
    assert.equal(doc.system.type.baseItem, key, doc.name);
  }
});

test("runtime: one +1 AC effect while a defensive weapon is equipped", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const a = env.addActor({ type: "character", name: "Panda" });
  const [tonfa] = await a.createEmbeddedDocuments("Item", [{ name: "Tonfa", type: "weapon", system: { equipped: true, properties: ["lgt", "def"] } }]);
  await a.createEmbeddedDocuments("Item", [{ name: "War Fan", type: "weapon", system: { equipped: true, properties: ["def"] } }]);
  await J.syncDefensiveWeapon(a);
  assert.equal([...a.effects].filter((e) => e.flags?.jjk5e?.defensiveWeapon).length, 1);
  await tonfa.update({ "system.equipped": false });
  await J.syncDefensiveWeapon(a);
  assert.equal([...a.effects].filter((e) => e.flags?.jjk5e?.defensiveWeapon).length, 1, "the war fan still counts");
  await a.items.find((i) => i.name === "War Fan").update({ "system.equipped": false });
  await J.syncDefensiveWeapon(a);
  assert.equal([...a.effects].filter((e) => e.flags?.jjk5e?.defensiveWeapon).length, 0);
  assert.deepEqual(env.errors, []);
});
