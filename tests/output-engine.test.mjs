// 3.31: Reduced Output keeps one entry per source (scripts/jjk5e-output-engine.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { outputSources, outputTotal, addOutput, setOutput, lowerOutput, decayOutput, dropOutput, restOutput, blackFlashOutput, effectRanOut, effectSeconds } from "../scripts/jjk5e-output-engine.mjs";

const overuse = (levels, at = 0) => ({ kind: "overuse", recover: "minute", levels, at });
const cube = (levels = 6) => ({ kind: "cube", recover: "effect", levels, at: 0 });
const levels = (s) => Object.fromEntries(Object.entries(s).map(([k, r]) => [k, r.levels]));

test("two levels of overuse and six of a Sealing Cube: minutes only take the overuse", () => {
  const both = { overuse: overuse(2), "cube-a": cube() };
  assert.equal(outputTotal(both), 8);
  const three = decayOutput(both, 180, 0);
  assert.deepEqual(levels(three.sources), { "cube-a": 6 }); assert.equal(three.clock, 180);
  assert.equal(decayOutput(three.sources, 6000, 180), null, "nothing left that time recovers");
  assert.deepEqual(levels(dropOutput(both, (_r, id) => id === "cube-a")), { overuse: 2 });
});
test("the clock counts from the later of the last CE spent and the newest level, and starts when neither is known", () => {
  assert.equal(decayOutput({ overuse: overuse(3, 100) }, 159, 0), null);
  assert.deepEqual(levels(decayOutput({ overuse: overuse(3, 100) }, 220, 0).sources), { overuse: 1 });
  assert.equal(decayOutput({ overuse: overuse(3, null) }, 500, undefined).start, true);
});
test("the table stops at 9 but each source remembers its own levels", () => {
  const many = { overuse: overuse(5), "cube-a": cube(), punch: { kind: "punch", recover: "rest", levels: 3 } };
  assert.equal(outputTotal(many), 9);
  assert.equal(outputTotal(dropOutput(many, (r) => r.kind === "cube")), 8);
  assert.equal(outputTotal(setOutput(many, 8)), 8, "one level below what counts");
  assert.deepEqual(setOutput(many, 0), {});
});
test("two cubes stack and end one by one", () => {
  const two = addOutput(addOutput({}, "cube-a", { kind: "cube" }, 6, 6), "cube-b", { kind: "cube" }, 6, 6);
  assert.equal(outputTotal(two), 9);
  assert.equal(outputTotal(dropOutput(two, (_r, id) => id === "cube-a")), 6);
  assert.deepEqual(levels(addOutput(two, "cube-a", { kind: "cube" }, 6, 6)), { "cube-a": 6, "cube-b": 6 }, "the same cube never counts twice");
});
test("Soul Punch stops at the attacker's modifier and ends with a rest; the cube does not", () => {
  let s = { "cube-a": cube() };
  for (let i = 0; i < 7; i++) s = addOutput(s, "punch-x", { kind: "punch" }, 1, 4);
  assert.deepEqual(levels(s), { "cube-a": 6, "punch-x": 4 });
  assert.deepEqual(levels(restOutput({ ...s, overuse: overuse(2) })), { "cube-a": 6 });
});
test("a Black Flash ends the burnout levels and lowers the rest by one, the cube last", () => {
  const s = { burnout: { kind: "burnout", levels: 2 }, "cube-a": cube(), overuse: overuse(1) };
  assert.deepEqual(levels(blackFlashOutput(s)), { "cube-a": 6 });
  assert.deepEqual(levels(blackFlashOutput({ "cube-a": cube() })), { "cube-a": 5 });
  assert.deepEqual(levels(lowerOutput({ overuse: overuse(3), punch: { kind: "punch", levels: 2 } }, 4)), { punch: 1 });
});
test("a world before 3.31 keeps its total and learns its sources without inventing dates", () => {
  const old = outputSources({ total: 9, burnout: 2, cubes: [{ effect: "e1", levels: 6 }] });
  assert.deepEqual(levels(old), { burnout: 2, "cube-e1": 6, overuse: 1 });
  assert.ok(Object.values(old).every((r) => r.at === null));
  assert.deepEqual(outputSources({ total: 0 }), {});
  assert.deepEqual(levels(outputSources({ total: 3, sources: { overuse: overuse(1) } })), { overuse: 1 }, "the entries win over an old total");
});
test("expiry marks and effect lengths are read in every shape Foundry and DAE write", () => {
  assert.ok(effectRanOut({ duration: { expired: true } })); assert.ok(effectRanOut({ "duration.expired": true }));
  assert.ok(effectRanOut({ disabled: true }, { "expiry-reason": "turnEnd" })); assert.ok(!effectRanOut({ disabled: true }, {})); assert.ok(!effectRanOut({ name: "x" }));
  assert.deepEqual([{ value: 10, units: "rounds" }, { value: 1, units: "hours" }, { seconds: 90 }, { rounds: 2 }, {}, null].map(effectSeconds), [60, 3600, 90, 12, null, null]);
});
