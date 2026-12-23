// 3.32: the record of one use and its exact undo (jjk5e-operations.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { turnDelta, undoTurn, mergeTurn, limitUndo, trackerUndo, operationAdd, operationOf, OPERATIONS_KEPT } from "../scripts/jjk5e-operations.mjs";

const T = (extra = {}) => ({ key: "c:1:0", action: false, bonus: false, free: false, attacks: 0, ...extra });

test("the first of two attacks is undone and the action stays spent; undoing both frees it", () => {
  const a = T(), b = T({ action: true, actionsSpent: 1, attacks: 1, actionBy: "attack" }), c = { ...b, attacks: 2 };
  const one = turnDelta(a, b), two = turnDelta(b, c);
  const left = undoTurn(c, one);
  assert.deepEqual([left.action, left.attacks, left.actionsSpent], [true, 1, 1]);
  const free = undoTurn(undoTurn(c, two), one);
  assert.deepEqual([free.action, free.attacks, free.actionsSpent, free.actionBy], [false, 0, 0, undefined]);
});

test("undoing a bonus action keeps the action a later use spent", () => {
  const a = T(), b = T({ bonus: true, bonusesSpent: 1 }), c = { ...b, action: true, actionsSpent: 1, actionBy: "other" };
  const left = undoTurn(c, turnDelta(a, b));
  assert.deepEqual([left.bonus, left.action], [false, true]);
});

test("a change of another turn is never undone, and nothing changed is no record", () => {
  assert.equal(undoTurn(T({ key: "c:1:1" }), turnDelta(T(), T({ action: true, actionsSpent: 1 }))), null);
  assert.equal(turnDelta(T(), T()), null);
  assert.equal(turnDelta(T(), T({ key: "c:1:1", action: true })), null);
});

test("limits go back one use at a time, only where they were counted", () => {
  const used = { a: { at: "t1", n: 2 }, b: { at: "t1", n: 1 }, c: { at: "t2", n: 1 } };
  assert.deepEqual(limitUndo(used, [{ key: "a", at: "t1" }, { key: "b", at: "t1" }, { key: "c", at: "t1" }]), { a: { at: "t1", n: 1 }, c: { at: "t2", n: 1 } });
  assert.equal(used.a.n, 2, "the original is not changed");
});

test("counters keep later changes and never go below zero", () => {
  assert.equal(trackerUndo(7, { from: 0, to: 4 }), 3);
  assert.equal(trackerUndo(1, { from: 0, to: 4 }), 0);
  assert.equal(trackerUndo(0, { from: 5, to: 2 }), 3);
});

test("two owners: whatever either spent counts; another turn is ignored", () => {
  assert.deepEqual(mergeTurn(T({ action: true, actionsSpent: 1 }), T({ bonus: true, bonusesSpent: 1 })), { key: "c:1:0", action: true, bonus: true, free: false, haste: false, full: false, moved: false, lockMovement: false, attacks: 0, actionsSpent: 1, bonusesSpent: 1, receipts: 0, actionBy: undefined });
  const mine = T(); assert.equal(mergeTurn(mine, T({ key: "x", action: true })), mine);
});

test("only the last operations are kept, one per change of cursed energy", () => {
  let list = []; for (let i = 0; i < 12; i++) list = operationAdd(list, { ce: `id${i}` });
  assert.equal(list.length, OPERATIONS_KEPT); assert.equal(operationOf(list, "id3"), null); assert.equal(operationOf(list, "id11").ce, "id11");
  assert.equal(operationAdd(list, { ce: "id11", x: 1 }).length, OPERATIONS_KEPT); assert.equal(operationOf(list, null), null);
});
