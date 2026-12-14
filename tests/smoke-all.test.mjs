// Runs every activity and every domain of the compendiums through the hooks, in child processes
// so each run gets a fresh module graph.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync } from "node:fs";

import { createHash } from "node:crypto";
import { tableActivities } from "../scripts/jjk5e-creativity.mjs";

// Compare the identities in the built sources with the ones actually exercised from bundled data.
const loadJSON=file=>JSON.parse(readFileSync(file,"utf8"));
const expected=loadJSON(new URL("../module.json",import.meta.url)).packs.filter(p=>p.type==="Item")
  .flatMap(p=>{
    const dir=new URL("../src/packs/"+p.name+"/",import.meta.url);
    return readdirSync(dir).filter(f=>f.endsWith(".json")).flatMap(f=>{
      const doc=tableActivities(loadJSON(new URL(f,dir)));
      return Object.keys(doc.system?.activities??{}).map(id=>p.name+"/"+doc._id+"/"+id);
    });
  });
const digest=createHash("sha256").update(expected.sort().join("\n")).digest("hex");

const run = (script, ...args) => JSON.parse(execFileSync(process.execPath,
  [fileURLToPath(new URL(`./smoke/${script}`, import.meta.url)), ...args], { maxBuffer: 64 << 20, encoding: "utf8" }));

for (const midi of [true, false]) {
  test(`every compendium activity runs through the hooks without errors (${midi ? "Midi-QOL" : "no Midi-QOL"})`, { timeout: 300_000 }, () => {
    const { total, failures, fingerprint } = run("run-activities.mjs", ...(midi ? [] : ["--nomidi"]));
    assert.equal(total,expected.length);
    assert.equal(fingerprint,digest,"Bundled and compiled activity IDs differ");
    assert.deepEqual(failures, []);
  });
}

for (const [label, args] of [["player, no GM online", ["--player"]], ["player, GM online", ["--player", "--withgm"]]]) {
  test(`every compendium activity runs without errors as a ${label}`, { timeout: 300_000 }, () => {
    const { total, failures, fingerprint } = run("run-activities.mjs", ...args);
    assert.equal(total,expected.length);
    assert.equal(fingerprint,digest,"Bundled and compiled activity IDs differ");
    assert.deepEqual(failures, []);
  });
}

test("every domain expansion opens and closes, with and without Midi-QOL", { timeout: 300_000 }, () => {
  const { total, failures } = run("run-domains.mjs");
  assert.ok(total > 100, `expected all domains twice, got ${total}`);
  assert.deepEqual(failures, []);
});
