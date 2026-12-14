// Runs every activity and every domain of the compendiums through the hooks, in child processes
// so each run gets a fresh module graph.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync } from "node:fs";

// Count the activities in the sources that actually build the packs, independently of the bundled JSON.
const loadJSON = file => JSON.parse(readFileSync(file, "utf8"));
const expected = loadJSON(new URL("../module.json", import.meta.url)).packs.filter(p => p.type === "Item")
  .reduce((n,p) => {
    const dir = new URL("../src/packs/"+p.name+"/", import.meta.url);
    return n + readdirSync(dir).filter(f => f.endsWith(".json")).reduce((sum,f) =>
      sum + Object.keys(loadJSON(new URL(f,dir)).system?.activities ?? {}).length,0);
  },0);

const run = (script, ...args) => JSON.parse(execFileSync(process.execPath,
  [fileURLToPath(new URL(`./smoke/${script}`, import.meta.url)), ...args], { maxBuffer: 64 << 20, encoding: "utf8" }));

for (const midi of [true, false]) {
  test(`every compendium activity runs through the hooks without errors (${midi ? "Midi-QOL" : "no Midi-QOL"})`, { timeout: 300_000 }, () => {
    const { total, failures } = run("run-activities.mjs", ...(midi ? [] : ["--nomidi"]));
    assert.equal(total,expected);
    assert.deepEqual(failures, []);
  });
}

for (const [label, args] of [["player, no GM online", ["--player"]], ["player, GM online", ["--player", "--withgm"]]]) {
  test(`every compendium activity runs without errors as a ${label}`, { timeout: 300_000 }, () => {
    const { total, failures } = run("run-activities.mjs", ...args);
    assert.equal(total,expected);
    assert.deepEqual(failures, []);
  });
}

test("every domain expansion opens and closes, with and without Midi-QOL", { timeout: 300_000 }, () => {
  const { total, failures } = run("run-domains.mjs");
  assert.ok(total > 100, `expected all domains twice, got ${total}`);
  assert.deepEqual(failures, []);
});
