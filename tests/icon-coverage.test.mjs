// Every document the module ships shows its own icon: no Foundry placeholder art on effects, tables or actors.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const generic = img => !img || /^icons\/svg\/(mystery-man|d20|d20-black|d20-grey|aura|item-bag|book|chest|daze|cancel)\.svg$/.test(img);

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : path.endsWith(".json") ? [path] : [];
  });
}

const docs = walk(join(root, "src/packs")).map(path => ({ path, doc: JSON.parse(readFileSync(path, "utf8")) }));

test("pack effects, tables and actors use a specific icon", () => {
  const bad = [];
  for (const { path, doc } of docs) {
    if (doc._key?.startsWith("!folders")) continue;
    if ((doc.results || doc.formula !== undefined) && "img" in doc && generic(doc.img)) bad.push(path + " (table)");
    if (doc.prototypeToken && generic(doc.img)) bad.push(path + " (actor)");
    if (doc.prototypeToken && generic(doc.prototypeToken.texture?.src)) bad.push(path + " (token)");
    for (const effect of doc.effects ?? []) if (typeof effect === "object" && generic(effect.img)) bad.push(path + " effect " + effect.name);
    for (const item of doc.items ?? []) for (const effect of item.effects ?? []) if (typeof effect === "object" && generic(effect.img)) bad.push(path + " item effect " + effect.name);
  }
  assert.deepEqual(bad, []);
});

test("every module icon a pack points to exists", () => {
  const missing = new Set();
  const visit = value => {
    if (typeof value === "string" && value.startsWith("modules/jjk5e/") && /\.(svg|webp|png|jpg)$/.test(value)) {
      if (!existsSync(join(root, value.slice("modules/jjk5e/".length)))) missing.add(value);
    } else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  for (const { doc } of docs) visit(doc);
  assert.deepEqual([...missing], []);
});
