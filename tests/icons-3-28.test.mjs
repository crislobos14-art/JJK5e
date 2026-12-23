// 3.28: every icon and token is the drawing its list says, and the packs only use the module's own art.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
test("Icons and tokens match their scripts", () => {
  for (const script of ["build-icons", "build-tokens"])
    assert.match(execFileSync(process.execPath, [fileURLToPath(new URL(`tools/${script}.mjs`, root)), "--check"], { encoding: "utf8" }), /checked/);
});

test("Every document of the packs uses the module's art, except D&D conditions", () => {
  const foreign = [];
  const visit = (doc) => {
    if (!doc || typeof doc !== "object") return;
    if (typeof doc.img === "string" && doc.img && !/^(?:modules\/jjk5e\/|systems\/dnd5e\/icons\/svg\/statuses\/)/.test(doc.img)) foreign.push(`${doc.name}: ${doc.img}`);
    for (const child of Object.values(doc)) visit(child);
  };
  for (const file of readdirSync(new URL("data/", root)).filter((f) => f.endsWith(".json"))) visit(JSON.parse(readFileSync(new URL(`data/${file}`, root), "utf8")));
  assert.deepEqual(foreign, []);
});
