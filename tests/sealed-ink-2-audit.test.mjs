// Sealed Ink 2.0: static audit gates (scoped CSS, handled controls, released observers) and the ink-table observer fix.
import test from "node:test";
import assert from "node:assert/strict";
import { audit, splitSelectors, unscopedSelectors, cssRules, contrast } from "../tools/audit-sealed-ink.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("every module stylesheet rule is anchored to a JJK5e scope", () => {
  for (const file of audit().css) assert.deepEqual(file.unscoped, [], file.file);
  assert.deepEqual(splitSelectors(".jjk5e :is(a, b), .x [data-y='1,2']"), [".jjk5e :is(a, b)", ".x [data-y='1,2']"]);
  assert.deepEqual(unscopedSelectors(cssRules(".jjk5e .a{} .window-app .b{}")).map((u) => u.selector), [".window-app .b"]);
});

test("every data-action has a handler and every observer, interval and global listener is released or marked", () => {
  const report = audit();
  assert.deepEqual(report.controls.missing, []);
  assert.deepEqual(report.lifecycle, []);
});

test("contrast helper follows WCAG", () => {
  assert.equal(Math.round(contrast("#000000", "#ffffff")), 21);
  assert.equal(contrast("#777777", "#777777"), 1);
});

test("the ink-table observer follows a replaced root and is released on close", async () => {
  const env = createEnv();
  await env.boot();
  const observed = [], disconnected = [];
  class Observer { observe(root) { this.root = root; observed.push(root.name); } disconnect() { disconnected.push(this.root.name); } }
  env.context.MutationObserver = Observer;
  const root = (name) => ({ name, isConnected: true, classList: { add() {} }, querySelectorAll: () => [] });
  env.context.HTMLElement ??= class {};
  const app = { document: { documentName: "JournalEntry", pack: "jjk5e.jjk5e-rules" } };
  const first = root("first"), second = root("second");
  env.jjk.inkTables(app, [first]);
  env.jjk.inkTables(app, [first]);
  assert.deepEqual(observed, ["first"], "one observer per root");
  env.jjk.inkTables(app, [second]);
  assert.deepEqual(disconnected, ["first"], "the replaced root is released");
  assert.deepEqual(observed, ["first", "second"], "the new root is watched");
  env.Hooks.callAll("closeApplicationV2", app);
  assert.deepEqual(disconnected, ["first", "second"]);
  assert.equal(app._jjkInkObserver, null);
});

test("ink tables: dice ranges and short keys are marked, a prose first column is not", async () => {
  const env = createEnv();
  await env.boot();
  const table = (firsts) => {
    const classes = new Set();
    return { classes, classList: { add: (c) => classes.add(c), contains: (c) => classes.has(c) }, closest: () => null,
      querySelectorAll: () => firsts.map((textContent) => ({ textContent })) };
  };
  const roll = table(["1", "2–3", "04-05"]);
  const keyed = table(["Level 1", "Nivel 2"]);
  const prose = table(["For 1 minute, every time they try to use a feature that costs CE, they must save."]);
  env.jjk.markInkTables({ querySelectorAll: () => [roll, keyed, prose] });
  assert.deepEqual([...roll.classes], ["jjk-ink-table", "jjk-ink-roll"]);
  assert.deepEqual([...keyed.classes], ["jjk-ink-table", "jjk-ink-keyed"]);
  assert.deepEqual([...prose.classes], ["jjk-ink-table"]);
});
