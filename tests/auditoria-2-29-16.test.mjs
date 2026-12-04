import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
const pack = (name) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url), "utf8")).documents;

test("applied effects are traced through system.origin as well as origin (dnd5e 6 on Foundry 14)", () => {
  assert.match(src, /function effectOriginUuid\(effect\)/);
  assert.doesNotMatch(src, /effect\?\.origin \? fromUuidSync\(effect\.origin\)/);
  const life = fs.readFileSync(new URL("../scripts/jjk5e-domain-lifecycle.mjs", import.meta.url), "utf8");
  assert.match(life, /o\.activity \|\| o\.item/);
});

test("effects created by the module go through fxData (Foundry 14 changes and durations)", () => {
  for (const marker of ['name: t("Output.Sustained")', 'name: t("WeaponProperty.DefensiveEffect")', 'name: "Frostbite"']) {
    const at = src.indexOf(marker);
    assert.ok(at > 0, marker);
    assert.match(src.slice(Math.max(0, at - 120), at), /fxData\(\{\s*$/, marker);
  }
});

test("one-off exhaustion outcomes are markers that add real levels", () => {
  const all = [...pack("techniques"), ...pack("feats")].flatMap((d) => d.effects ?? []);
  const markers = all.filter((e) => e.flags?.jjk5e?.addExhaustion);
  assert.ok(markers.length >= 11);
  for (const e of markers) assert.ok(!(e.changes ?? []).some((c) => c.key === "system.attributes.exhaustion"), e.name);
  assert.match(src, /async function addExhaustionOutcome/);
});

test("Mental Corruption is a ledger on the creature, so re-applying the same effect still stacks", () => {
  assert.match(src, /getFlag\(MODULE_ID, "mentalCorruption"\)/);
  assert.match(src, /effect\.delete\(\{ jjk5eCorruption: true \}\)/);
});

test("Improved Body grants what the manual says", () => {
  const ib = pack("class-features").find((d) => d._id === "Tl2YydqV92juMHnp");
  const ch = ib.effects[0].changes.map((c) => `${c.key}=${c.value}`);
  for (const k of ["system.abilities.str.value=4", "system.abilities.dex.value=4", "system.abilities.con.value=4",
    "system.abilities.dex.proficient=1", "system.traits.ci.value=poisoned", "system.traits.ci.value=diseased", "system.traits.dr.value=poison"]) assert.ok(ch.includes(k), k);
});
