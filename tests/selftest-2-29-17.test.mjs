import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const hooks = {};
globalThis.Hooks = { on: (n, f) => { hooks[n] = f; }, once: (n, f) => { hooks[n] = f; } };
const st = await import("../scripts/jjk5e-selftest.mjs");

test("the built-in runner follows describe/it/before/after and reports failures", async () => {
  const order = [];
  const batch = { demo: { name: "Demo", run({ describe, it, assert, before, after }) {
    describe("suite", () => {
      before(() => order.push("before"));
      after(() => order.push("after"));
      it("passes", () => { order.push("a"); assert.equal(1, 1); });
      it("fails", () => { order.push("b"); assert.ok(false, "boom"); });
      it("skips", function () { this.skip(); });
    });
  } } };
  const res = await st.runBatches(batch);
  assert.deepEqual(order, ["before", "a", "b", "after"]);
  assert.deepEqual(res.map((r) => [r.ok, !!r.skipped]), [[true, false], [false, false], [true, true]]);
  assert.equal(res[1].error, "boom");
  assert.match(st.reportHtml(res), /1\/3/);
  assert.match(st.reportHtml(res), /1 failed · 1 skipped/);
  assert.deepEqual(st.testCounts(res),{passed:1,failed:1,skipped:1});
});

test("a failing setup fails its tests instead of crashing the run", async () => {
  const res = await st.runBatches({ x: { name: "X", run({ describe, it, before }) {
    describe("s", () => { before(() => { throw new Error("no pack"); }); it("t", () => {}); });
  } } });
  assert.equal(res[0].ok, false);
  assert.match(res[0].error, /setup: no pack/);
});

test("waitFor resolves when the condition holds and gives up after the timeout", async () => {
  let n = 0;
  assert.equal(await st.waitFor(() => ++n >= 3, { step: 1 }), true);
  assert.equal(await st.waitFor(() => false, { timeout: 20, step: 5 }), false);
});

test("Quench batches register, and the file is a module entry", () => {
  const seen = [];
  hooks.quenchReady({ registerBatch: (key, fn, opts) => seen.push([key, opts.displayName]) });
  assert.deepEqual(seen.map((s) => s[0]).sort(), ["jjk5e.combat", "jjk5e.effects", "jjk5e.items", "jjk5e.live", "jjk5e.maintenance", "jjk5e.module"]);
  const manifest = JSON.parse(fs.readFileSync(new URL("../module.json", import.meta.url), "utf8"));
  assert.ok(manifest.esmodules.includes("scripts/jjk5e-selftest.mjs"));
  assert.ok(manifest.relationships.recommends.some((r) => r.id === "quench"));
});

test("report escapes test titles and errors", () => {
  const html = st.reportHtml([{ title: "<b>x</b>", ok: false, error: "<script>" }]);
  assert.ok(!html.includes("<script>") && !html.includes("<b>x</b>"));
});
