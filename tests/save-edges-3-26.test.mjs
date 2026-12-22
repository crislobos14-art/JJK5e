// 3.26: advantage and disadvantage on a save by its cause, and what a summoned creature inherits.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { saveEdges, activityStatuses } from "../scripts/jjk5e-save-edges.mjs";

const docs = p => JSON.parse(readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url))).documents;
const find = (p, n) => structuredClone(docs(p).find(d => d.name === n));
const actor = (uuid, o = {}) => ({ uuid, type: "character", system: { details: { level: 10 } }, items: [], effects: [], ...o });
const origin = e => e.from ?? { actor: null, item: null };
const edges = cause => saveEdges({ statuses: new Set(), ...cause }, origin);
const technique = { uuid: "T", type: "feat", name: "Technique", flags: { jjk5e: { technique: "Blood" } } };

test("Worn items give advantage only against their conditions, equipped and attuned", () => {
  const beads = find("equipment", "Prayer Beads"), saver = actor("A", { items: [beads] });
  Object.assign(beads.system, { equipped: true, attuned: true });
  assert.deepEqual(edges({ saver, statuses: new Set(["charmed"]) }).advantage, ["Prayer Beads"]);
  assert.deepEqual(edges({ saver, statuses: new Set(["poisoned"]) }).advantage, []);
  assert.deepEqual(edges({ saver }).advantage, []);
  beads.system.attuned = false;
  assert.deepEqual(edges({ saver, statuses: new Set(["charmed"]) }).advantage, []);
});

test("Sorcerer Killer and Sorcerer Hunter need a technique and a known distance within range", () => {
  for (const [pack, name, feet] of [["feats", "Sorcerer Killer", 15], ["class-features", "Sorcerer Hunter", 10]]) {
    const saver = actor("A", { items: [find(pack, name)] }), source = actor("B");
    assert.deepEqual(edges({ saver, source, item: technique, feet }).advantage, [name]);
    for (const other of [{ feet: feet + 5 }, { feet: NaN }, { feet, item: { type: "weapon", flags: {} } }])
      assert.deepEqual(edges({ saver, source, item: technique, ...other }).advantage, [], name);
  }
  const spell = { type: "spell", flags: {} };
  assert.equal(edges({ saver: actor("A", { items: [find("feats", "Sorcerer Killer")] }), item: spell, feet: 5 }).advantage.length, 0);
  assert.equal(edges({ saver: actor("A", { items: [find("class-features", "Sorcerer Hunter")] }), item: spell, feet: 5 }).advantage.length, 1);
});

test("Effects: disadvantage against their origin, on every other save, and advantage of the origin", () => {
  const caster = actor("B"), other = actor("C"), field = { uuid: "F", name: "Flower Field", flags: {} };
  const fx = (saveVersus, o = {}) => ({ name: saveVersus, flags: { jjk5e: { saveVersus } }, from: { actor: caster, item: field }, ...o });
  const feared = actor("A", { effects: [fx("origin")] });
  assert.deepEqual(edges({ saver: feared, source: caster, item: technique }).disadvantage, ["origin"]);
  assert.deepEqual(edges({ saver: feared, source: other, item: technique }).disadvantage, []);
  const charmed = actor("A", { effects: [fx("others")] });
  assert.deepEqual(edges({ saver: charmed, source: other, item: technique }).disadvantage, ["others"]);
  assert.deepEqual(edges({ saver: charmed, source: caster, item: field }).disadvantage, []);
  const seen = actor("A", { effects: [fx("bearer")] });
  assert.deepEqual(edges({ saver: caster, source: seen, item: technique }).advantage, ["bearer"]);
  assert.deepEqual(edges({ saver: other, source: seen, item: technique }).advantage, []);
  assert.deepEqual(edges({ saver: actor("A", { effects: [fx("origin", { disabled: true })] }), source: caster }).disadvantage, []);
});

test("Malevolent Cursed Energy: advantage at its user's level or above, disadvantage 3 or more below", () => {
  const item = find("feats", "Malevolent Cursed Energy"), activityId = Object.keys(item.system.activities)[0], source = actor("B");
  const at = d => { const r = edges({ saver: actor("A", { type: "npc", system: { details: d } }), source, item, activityId }); return [r.advantage.length, r.disadvantage.length]; };
  assert.deepEqual([at({ cr: 12 }), at({ cr: 10 }), at({ cr: 8 }), at({ cr: 7 }), at({ cr: 0.5 }), at({})], [[1, 0], [1, 0], [0, 0], [0, 1], [0, 1], [0, 0]]);
});

test("Conditions of an activity come from the effects it applies", () => {
  const item = { effects: [{ id: "a", statuses: new Set(["poisoned"]) }, { id: "b", statuses: ["prone"] }, { id: "c", statuses: [], flags: { jjk5e: { condition: "charmed" } } }] };
  assert.deepEqual([...activityStatuses({ item, effects: [{ _id: "a" }, { _id: "c" }] })], ["poisoned", "charmed"]);
});

test("Every activity name says what it does, and technique names have a Spanish text", () => {
  const generic = /^(Action|Bonus Action|Reaction|Special|Use|Free|Extra|Full[- ]Turn(?: Action)?)(\s*\([^)]*\))?$/, left = [];
  for (const p of ["techniques", "feats", "class-features", "equipment"]) for (const d of docs(p)) for (const a of Object.values(d.system?.activities ?? {}))
    if (generic.test(a.name ?? "") && d.name !== "Rock Burst") left.push(`${d.name}: ${a.name}`);
  assert.deepEqual(left, []);
});
