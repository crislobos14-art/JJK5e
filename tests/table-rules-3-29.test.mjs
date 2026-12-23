// 3.29: pure rules of pushes, pulls and rerolls.
import { test } from "node:test";
import assert from "node:assert/strict";
import { forcedFeet, forcedPath, forcedOrder, sameHeight, bodyPoints, impactFormula, rerollFormula, reversionBonus, rerollable, rerollOutcome, rerollLow } from "../scripts/jjk5e-table-rules.mjs";

test("Distance: cursed energy, level, half on a success and the end of a line", () => {
  const red = { feet: 20, perStep: 20, success: "half" };
  assert.equal(forcedFeet(red, { steps: 3 }), 60);
  assert.equal(forcedFeet(red, { steps: 3, failed: false }), 30);
  assert.equal(forcedFeet({ feet: 10, levels: { 11: 20 } }, { level: 11 }), 20);
  assert.equal(forcedFeet({ feet: 10 }, { failed: false }), 0);
  assert.equal(forcedFeet({ toEnd: 60 }, { distance: 15 }), 45);
});

test("Path: straight and diagonal, walls, occupied spaces and pulls", () => {
  const from = { x: 5, y: 5 };
  assert.deepEqual(forcedPath({ from, origin: { x: 4, y: 5 }, squares: 4 }), { x: 9, y: 5, moved: 4, left: 0, hit: false });
  const diagonal = forcedPath({ from, origin: { x: 4, y: 4 }, squares: 2 });
  assert.deepEqual([diagonal.x, diagonal.y], [7, 7]);
  const wall = forcedPath({ from, origin: { x: 4, y: 5 }, squares: 6, blocked: (a, b) => b.x > 7 });
  assert.deepEqual(wall, { x: 7, y: 5, moved: 2, left: 4, hit: true });
  const busy = forcedPath({ from, origin: { x: 4, y: 5 }, squares: 2, occupied: (c) => c.x === 7 });
  assert.deepEqual([busy.x, busy.moved], [6, 1]);
  // Pulled next to the user, never on top; with an area, to its centre.
  assert.equal(forcedPath({ from, origin: { x: 1, y: 5 }, squares: 10, pull: true }).x, 2);
  assert.equal(forcedPath({ from, origin: { x: 1, y: 5 }, squares: 10, pull: true, originSize: 0 }).x, 1);
  assert.equal(forcedPath({ from, origin: from, squares: 4 }).moved, 0);
});

test("Crash dice", () => {
  assert.equal(impactFormula({ impact: "fall" }, 45), "4d6");
  assert.equal(impactFormula({ impact: "fall" }, 5), "");
  assert.equal(impactFormula({ impact: "1d4", impactLevels: { 10: "2d4" } }, 5, 10), "2d4");
  assert.equal(impactFormula({}, 40), "");
});

test("Rerolls: formula, bonus, who can be affected and outcome", () => {
  assert.equal(rerollFormula("1d20 + 7", { bonus: 3 }), "1d20 + 7 + 3");
  assert.equal(rerollFormula("1d20 + 7", { advantage: true }), "2d20kh + 7");
  assert.equal(rerollFormula("2d20kl + 7", { advantage: true }), "1d20 + 7");
  assert.deepEqual([1, 3, 6, 11, 18].map(reversionBonus), [0, 2, 3, 4, 5]);
  const now = 1e6, rolls = [{ type: "attack", actor: "me", at: now - 5 }, { type: "attack", actor: "foe", targets: [{ actor: "me" }], at: now - 1 }, { type: "save", actor: "foe", at: now - 2 },
    { type: "damage", actor: "foe", at: now - 3 }, { type: "save", actor: "me", at: now - 999999 }];
  const pick = (mode, extra = {}) => rerollable(rolls, { mode, user: "me", now, ...extra }).map((r) => `${r.actor} ${r.type}`);
  assert.deepEqual(pick("self"), ["foe attack", "me attack"]);
  assert.deepEqual(pick("other"), ["foe attack", "foe save"]);
  assert.deepEqual(pick("any"), ["foe attack", "foe save", "foe damage"]);
  assert.deepEqual(pick("any", { fixed: (a) => a === "foe" }), []);
  assert.deepEqual(rerollOutcome({ type: "attack", targets: [{ name: "A", ac: 15 }] }, 14, 20), [{ name: "A", ok: true }]);
  assert.deepEqual(rerollOutcome({ type: "save", name: "B", dc: 15 }, 14), [{ name: "B", ok: false }]);
});

test("Low damage dice roll once more", () => {
  assert.equal(rerollLow("2d6 + 1d12 + 3"), "2d6r<=2 + 1d12r<=2 + 3");
  assert.equal(rerollLow("(@prof)d10", 1), "(@prof)d10r<=1");
  assert.equal(rerollLow("2d6r<=2"), "2d6r<=2");
});

test("3.37 · order of several creatures, heights and the corners of a big token", () => {
  const rows = [{ id: "near", distance: 1 }, { id: "far", distance: 3 }];
  assert.deepEqual(forcedOrder(rows, false).map((r) => r.id), ["far", "near"]); assert.deepEqual(forcedOrder(rows, true).map((r) => r.id), ["near", "far"]);
  assert.equal(sameHeight({ bottom: 0, height: 5 }, { bottom: 5, height: 5 }), false); assert.equal(sameHeight({ bottom: 0, height: 10 }, { bottom: 5, height: 5 }), true);
  assert.equal(bodyPoints(1, 1).length, 1); assert.equal(bodyPoints(3, 3).length, 5);
  const big = forcedPath({ from: { x: 5, y: 5 }, origin: { x: 1, y: 5 }, squares: 6, size: 3, gridless: true, snap: (p) => ({ x: Math.round(p.x), y: p.y }) });
  assert.deepEqual([big.x, big.y, big.moved], [11, 5, 6]);
});
