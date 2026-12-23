// 3.28: pure rules of the techniques that asked to edit a sheet.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../scripts/jjk5e-technique-rules.mjs";

test("Guided Control raises the die by one, two and three tiers and stops at 2d8", () => {
  assert.deepEqual(R.imbuedToolDie(1, 4, 1), [1, 6]);
  assert.deepEqual(R.imbuedToolDie(1, 8, 6), [2, 6]);
  assert.deepEqual(R.imbuedToolDie(1, 8, 11), [2, 8]);
  assert.deepEqual(R.imbuedToolDie(2, 8, 11), [2, 8]);
  assert.equal(R.imbuedToolDie(3, 6, 1), null);
  assert.deepEqual(R.imbuedToolChanges({ type: "equipment" }).map((c) => c.key), ["system.armor.value"]);
  assert.deepEqual(R.imbuedToolChanges({ type: "feat" }), []);
});

test("Technique Ignition: one tier up, d12 stays, formulas keep their shape", () => {
  assert.equal(R.ignitedDice("2d6 + 3"), "2d8 + 3");
  assert.equal(R.ignitedDice("(@prof + @scaling)d10"), "(@prof + @scaling)d12");
  assert.equal(R.ignitedDice("3d12 + 1d4"), "3d12 + 1d6");
  assert.equal(R.ignitedDice("1d20"), "1d20");
  assert.equal(R.ignitionRanOut({ time: 0 }, { time: 59 }), false);
  assert.equal(R.ignitionRanOut({ time: 0 }, { time: 60 }), true);
  assert.equal(R.ignitionRanOut({ time: 0, combat: "a", round: 2 }, { time: 0, combat: "a", round: 12 }), true);
  assert.equal(R.ignitionRanOut({ time: 0, combat: "a", round: 2 }, { time: 0, combat: "b", round: 12 }), false);
});

test("Love Rendezvous, Strong Destiny and the swarms", () => {
  assert.equal(R.collisionDice("4d6", "tiny"), "4d4");
  assert.equal(R.collisionDice("4d6", "grg"), "8d12");
  assert.equal(R.collisionDice("4d6", undefined), "4d6");
  assert.equal(R.fateRounds(5, 3), 10);
  assert.equal(R.fateRounds(6, 2), 30);
  assert.equal(R.fateRounds(11, 1), 1200);
  // A chain counts: the third is 5 ft from the second, not from the first. The fourth is apart.
  assert.deepEqual(R.connectedSwarms([0, 5, 10, 30], (a, b) => Math.abs(a - b)), [0, 5, 10]);
  assert.deepEqual(R.mergedSwarm([{ hp: 10, max: 20, size: "med" }, { hp: 5, max: 20, size: "med" }, { hp: 1, max: 20, size: "med" }]), { hp: 16, max: 60, size: "huge", width: 3, count: 3 });
  assert.equal(R.mergedSwarm([{ hp: 10 }]), null);
});

test("Voracity never offers legendary actions, cursed energy or domains, and counts by corpse and by creature", () => {
  const items = [{ id: "a", type: "feat", name: "Pack Tactics", system: {} }, { id: "b", type: "feat", name: "Domain", flags: { jjk5e: { domain: {} } }, system: {} },
    { id: "c", type: "feat", name: "Cursed Energy", flags: { jjk5e: { cePool: true } }, system: {} }, { id: "d", type: "feat", name: "Stride", system: { activities: { x: { activation: { type: "legendary" } } } } },
    { id: "e", type: "weapon", name: "Bite", system: {} }, { id: "f", type: "loot", name: "Coin", system: {} }];
  assert.deepEqual(R.devourableAbilities({ items, system: {} }).map((o) => o.name), ["Pack Tactics", "Bite"]);
  const held = (...sources) => sources.map((source) => ({ source }));
  assert.equal(R.devourRefusal(held("x", "x"), "x", { cemod: 2, level: 6 }), "corpse");
  assert.equal(R.devourRefusal(held("x", "y"), "z", { cemod: 2, level: 5 }), "total");
  assert.equal(R.devourRefusal(held("a", "b", "c", "d"), "e", { cemod: 2, level: 6 }), "creatures");
  assert.equal(R.devourRefusal(held("a", "b", "c", "d"), "a", { cemod: 2, level: 6 }), null);
});
