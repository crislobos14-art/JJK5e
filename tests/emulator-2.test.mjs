// 3.40: Emulator 2.0 plays ten-round combats and the same seed gives the same result; the universal audit is clean.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

let jsdom = true;
try { createRequire(import.meta.url).resolve("jsdom"); } catch { jsdom = false; }
const root = new URL("..", import.meta.url).pathname;

test("Seeded combats: no errors, nothing outside its limits, and repeatable", { skip: jsdom ? false : "jsdom not installed" }, () => {
  const run = spawnSync(process.execPath, ["tools/emulator/combat.mjs", "--runs", "4", "--repeat", "2"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  const end = run.stdout.indexOf("\n}\n"), out = JSON.parse(run.stdout.slice(0, end + 2));
  assert.equal(out.combats, 4); assert.equal(out.turns, 160); assert.ok(out.uses > 60, String(out.uses));
  assert.deepEqual([out.errors, out.unresolved, out.limits, out.leftovers], [0, 0, 0, 0], run.stdout.slice(end, end + 1500));
  assert.deepEqual(out.repeated, { played: 2, different: [] }); assert.equal(run.status, 0);
});

test("Universal audit: files, links, macros, texts, settings and windows", () => {
  const run = spawnSync(process.execPath, ["tools/audit-universal.mjs", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout);
});
