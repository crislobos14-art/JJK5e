import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const src = fs.readFileSync(new URL("../scripts/jjk-technique-trackers.mjs", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../styles/jjk-fx.css", import.meta.url), "utf8");

test("3.18 · el selector no abre por la fuerza las tablas de consulta y pliega lo automático", () => {
  assert.doesNotMatch(src, /first\.open = true/);
  assert.match(src, /details\.open = isOpen\(viewPrefs\(\), key\)/);
  assert.match(src, /li:has\(> button\.is-auto\)/);
  assert.match(src, /Se aplican solos/);
  assert.match(src, /jjk-choice-hint/);
});

test("3.18 · el selector se puede redimensionar y recuerda su tamaño", () => {
  assert.match(src, /rememberWindow\("choice"/);
  assert.match(src, /viewPrefs\(\)\.windows\?\.choice/);
  assert.match(css, /\.activity-choice\.jjk-choice-resizable \{\s*resize: both/);
});
