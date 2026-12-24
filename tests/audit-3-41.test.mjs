// 3.41: findings of the full audit (texts, dialogs, tables, diagnostics).
import { test } from "node:test";
import { mainSource } from "./harness/source.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { countWords } from "../scripts/jjk5e-rules.mjs";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const es = JSON.parse(read("lang/es.json")), en = JSON.parse(read("lang/en.json"));
const main = mainSource();
const at = (tree, path) => path.split(".").reduce((o, k) => o?.[k], tree.JJK5E ?? tree);

test("counted words agree with their number", () => {
  assert.equal(countWords("3 actor(es)"), "3 actores");
  assert.equal(countWords("1 ronda(s)"), "1 ronda");
  assert.equal(countWords("2 ronda(s)"), "2 rondas");
  assert.equal(countWords("4 región(es)"), "4 regiones");
});
test("counted words stay as written without a number, and other text is untouched", () => {
  assert.equal(countWords("Actor(es) elegidos"), "Actor(es) elegidos");
  assert.equal(countWords("1 voto(s) esperan"), "1 voto(s) esperan");
  assert.equal(countWords("Sin plural"), "Sin plural");
  assert.equal(countWords(undefined), undefined);
});
test("the two Blood Manipulation texts lost in 3.34 are back in both languages", () => {
  for (const key of ["Blood.Charged", "Blood.TooLarge", "Common.Close"]) for (const tree of [es, en])
    assert.equal(typeof at(tree, key), "string", key);
  assert.match(at(es, "Blood.Charged"), /\{n\}/);
});
test("Spanish texts say DJ, never GM", () => {
  const bad = [];
  (function walk(o, path) { for (const [k, v] of Object.entries(o)) typeof v === "string" ? /\bGM\b/.test(v) && bad.push(path + k) : walk(v, `${path}${k}.`); })(es, "");
  assert.deepEqual(bad, []);
});
test("no dialog wraps its content in a second form: the browser would drop it with its styles", () => {
  for (const file of fs.readdirSync(new URL("../scripts", import.meta.url)).filter((f) => /\.m?js$/.test(f)))
    for (const m of read(`scripts/${file}`).matchAll(/<form\b[^>]*>/g)) assert.match(m[0], /jjk-setup-quick/, file);
});
test("a critical range of 20 reads 20, not 20–20", () => {
  assert.doesNotMatch(main, /stat\(t\("Breakthrough\.(?:CritRange|BFRange)"\), `/);
  assert.match(main, /v\.crit>=20\?"20"/);
});
test("the integration report closes with one button and only required modules count as a problem", () => {
  const body = main.slice(main.indexOf("const deps=report.dependencies.map") - 400, main.indexOf("const deps=report.dependencies.map") + 5000);
  assert.match(body, /relationships\?\.requires/);
  assert.match(body, /action:"close",label:t\("Common\.Close"\)/);
});
test("direction dialogs are a compass with rotated free icons", () => {
  const css = read("styles/jjk5e.css");
  assert.match(css, /jjk-compass/);
  for (const file of ["scripts/jjk5e-limit-wiring.mjs", "scripts/jjk5e-feat-wiring.mjs"]) assert.match(read(file), /jjk-dir-/, file);
});
test("table cells wrap between words", () => {
  const rule = read("styles/sealed-ink.css").match(/\.jjk-sealed-surface table:not\(\.jjk-ink-table\) :is\(th,td\), [^}]*\}/)[0];
  assert.match(rule, /overflow-wrap: ?break-word/);
});
