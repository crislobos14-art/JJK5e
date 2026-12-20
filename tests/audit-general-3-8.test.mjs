// 3.8: auditoría general contra los manuales (V.6, Creeps and Curses V.3.1, CT Reversals).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { brutalBlowsDice } from "../scripts/jjk5e-body.mjs";
import { rctStrength, rctPoolMax } from "../scripts/jjk5e-breakthrough-engine.mjs";
import { automationNote } from "../scripts/jjk5e-technique-notes.mjs";

const docs = pack => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const find = (pack, name) => docs(pack).find(d => d.name === name);
const advancement = cls => {
  const adv = cls.system.advancement ?? [];
  return Array.isArray(adv) ? adv : Object.values(adv);
};
/** Valor de una escala de clase en cada nivel 1–20, tal como la resuelve dnd5e (el último umbral alcanzado). */
function scaleByLevel(className, identifier) {
  const cls = docs("classes").find(d => d.type === "class" && d.name === className);
  const scale = advancement(cls).find(a => a.type === "ScaleValue" && a.configuration.identifier === identifier).configuration.scale;
  const fmt = v => v.faces ? `${v.number && v.number > 1 ? v.number : ""}d${v.faces}` : String(v.distance ?? v.value);
  const out = [];
  let current = null;
  for (let level = 1; level <= 20; level++) {
    if (scale[level]) current = fmt(scale[level]);
    out.push(current);
  }
  return out;
}
const run = (pairs) => pairs.flatMap(([value, count]) => Array(count).fill(value));

test("3.8 · las escalas de clase siguen las tablas de V.6", () => {
  const ce = Array.from({ length: 20 }, (_, i) => String(i + 1));
  for (const cls of ["Juggernaut", "Scout", "Shikigami User", "Support Specialist", "Warrior"])
    assert.deepEqual(scaleByLevel(cls, "cursed-energy"), ce, `${cls}: EM por nivel`);
  assert.deepEqual(scaleByLevel("Strategist", "cursed-energy"), ce.map(n => String(2 * Number(n))), "Strategist: 2 EM por nivel");
  const heavy = run([["d6", 4], ["d8", 6], ["d10", 6], ["d12", 4]]);
  for (const cls of ["Juggernaut", "Warrior", "Heavenly Restriction"]) assert.deepEqual(scaleByLevel(cls, "die"), heavy, `${cls}: dado`);
  const light = run([["d4", 4], ["d6", 6], ["d8", 6], ["d10", 4]]);
  for (const cls of ["Scout", "Shikigami User"]) assert.deepEqual(scaleByLevel(cls, "die"), light, `${cls}: dado`);
  assert.deepEqual(scaleByLevel("Scout", "speed-bonus"), run([["10", 4], ["15", 4], ["20", 4], ["25", 4], ["30", 3], ["35", 1]]));
  assert.deepEqual(scaleByLevel("Heavenly Restriction", "unarmored-movement"),
    run([["20", 3], ["30", 3], ["40", 3], ["50", 3], ["60", 3], ["70", 3], ["80", 2]]));
});

test("3.8 · Unparalleled Movement usa el bono de velocidad de la tabla del Scout", () => {
  const change = find("class-features", "Unparalleled Movement").effects.flatMap(e => e.changes)
    .find(c => c.key === "system.attributes.movement.walk");
  assert.equal(change.value, "@scale.scout.speed-bonus");
  assert.equal(change.mode, 2);
});

test("3.8 · Brutal Blows: 1, 2 y 3 dados extra a nivel 9, 13 y 17", () => {
  assert.deepEqual([1, 8, 9, 12, 13, 16, 17, 20].map(brutalBlowsDice), [0, 0, 1, 1, 2, 2, 3, 3]);
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /function applyClassDerived\(actor\)[\s\S]{0,400}brutalBlowsDice\(/);
  assert.match(src, /function applyBodyDerived\(actor\) \{\n  if \(!actor\?\.system\?\.abilities\) return;\n  applyClassDerived\(actor\);/);
});

test("3.8 · RCT sigue el manual: reserva, PG por EM y multiplicadores", () => {
  assert.equal(rctPoolMax(10, 4), 200);
  assert.deepEqual(rctStrength({}), { perCE: 10, ceTimes: false, factor: 1 });
  assert.equal(rctStrength({ supportSpecialist: true }).perCE, 20);
  assert.deepEqual(rctStrength({ supportSpecialist: true, understanding: true }), { perCE: 30, ceTimes: true, factor: 1 });
  assert.deepEqual(rctStrength({ supportSpecialist: true, understanding: true, mastered: true }), { perCE: 35, ceTimes: true, factor: 2 });
  assert.deepEqual(rctStrength({ master: true }), { perCE: 20, ceTimes: false, factor: 2 });
  const pool = find("class-features", "Reverse Cursed Technique (Healing Pool)");
  assert.equal(pool.system.uses.max, "5 * @details.level * max(@abilities.wis.mod, @abilities.cha.mod)");
  assert.equal(pool.system.uses.recovery[0].period, "lr");
});

test("3.8 · la tabla de Calamity (Miracle Reversal) es una tabla", () => {
  const html = find("techniques", "Calamity").system.description.value;
  assert.match(html, /<table>[\s\S]*<td>Opposite Numbers…<\/td>[\s\S]*<td>Failing with Ease…<\/td>[\s\S]*<\/table>/);
  assert.doesNotMatch(html, /<ul>/);
});

test("3.8 · Gavel Improvements declara la parte que el manual no define", () => {
  const flags = find("techniques", "Gavel Improvements").flags.jjk5e;
  assert.equal(flags.automation, "partial");
  assert.notEqual(automationNote(flags.automationNotes, "es"), flags.automationNotes);
});
