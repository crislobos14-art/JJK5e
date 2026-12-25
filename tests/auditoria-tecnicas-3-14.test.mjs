// 3.14: revisión individual de Ten Shadows, Limitless, Cursed Spirit, Idle Transfiguration y Projection.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { totalityPlan } from "../scripts/jjk5e-summon-engine.mjs";
import { automationNote } from "../scripts/jjk5e-technique-notes.mjs";

const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
const docs = pack => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;

test("3.14 · Mass Impact reduce la velocidad con una clave que dnd5e 6 aplica", () => {
  assert.match(src, /const MASS_SPEED_KEY="system\.attributes\.movement\.multiplier";/);
  assert.match(src, /\{key:MASS_SPEED_KEY,\n      mode:mass>=4\?5:1,value:mass>=4\?"0":"0\.5",priority:30\}/);
  // Un cambio añadido con updateSource no pasa por la conversión de claves: no debe usar movement.all.
  const late = [...src.matchAll(/updateSource\([^;]*"system\.attributes\.movement\.all"/g)];
  assert.equal(late.length, 0);
});

test("3.14 · Totality sigue el ejemplo del manual (Nue 16 + Divine Dog 12 = 17)", () => {
  const profile = (id, str, extra) => ({ id, key: id, hp: 20, ac: 13, ce: 2, cr: 4, size: "med", speeds: { walk: 30 },
    abilities: { str, dex: 10, con: 10, wis: 10, cha: 10 }, ...extra });
  const plan = totalityPlan(profile("nue", 16, { living: true }), profile("dog", 12, { fallen: true, cr: 5, ce: 4 }));
  assert.equal(plan.abilities.str, 17);
  assert.equal(plan.cr, 7); // CR mayor (5) + la mitad del menor (4), redondeada hacia arriba
  assert.equal(plan.cost, 4 + 1);
  assert.equal(plan.speeds.walk, 60);
});

test("3.14 · Teleportation describe el movimiento automático", () => {
  const item = docs("techniques").find(d => d.name === "Teleportation" && d.flags.jjk5e.technique === "Limitless");
  assert.match(item.flags.jjk5e.automationNotes, /^Click the destination on the map/);
  assert.notEqual(automationNote(item.flags.jjk5e.automationNotes, "es"), item.flags.jjk5e.automationNotes);
});

test("3.14 · rasgos que dejan una parte al DJ quedan como parciales", () => {
  // 3.55: of the Dark Cube only the light inside is left, and the table decides it.
  for (const [name, state] of [["Boogie", "partial"], ["Dark Cube", "assisted"]])
    assert.equal(docs("techniques").find(d => d.name === name).flags.jjk5e.automation, state, name);
  // 3.44 completed the first four, 3.46 Uzumaki and 3.53 Cursed Doll Transformation; tests/emulator-3-44, -3-46 and -3-53 use each one.
  for (const name of ["Curse Infused Spirits", "Domain Expansion: Womb Profusion", "Projection", "Acceleration", "Maximum: Uzumaki", "Cursed Doll Transformation"])
    assert.equal(docs("techniques").find(d => d.name === name).flags.jjk5e.automation, "automated", name);
});

test("3.15 · Cursed Immutation da los PG temporales de la RCT del personaje", () => {
  const item = docs("techniques").find(d => d.name === "Cursed Immutation");
  const heal = Object.values(item.system.activities).find(a => a.type === "heal");
  assert.equal(heal.healing.custom.formula, "@scaling * @jjk.rctper");
  assert.match(src, /resolveDice: mantleOfResolveDice\(actor\), rctper: rctHealPerCE\(actor\) \};/);
  assert.equal(item.flags.jjk5e.automation, "assisted");
  assert.notEqual(automationNote(item.flags.jjk5e.automationNotes, "es"), item.flags.jjk5e.automationNotes);
});

test("3.55 · Graverobber hace el cambio de cuerpo (tests/emulator-3-55 lo usa)", () => {
  const flags = docs("techniques").find(d => d.name === "Graverobber").flags.jjk5e;
  assert.equal(flags.automation, "automated");
  assert.notEqual(automationNote(flags.automationNotes, "es"), flags.automationNotes);
});

test("3.15 · Heat Extinguishment se puede usar como acción o reacción (CT Reversals)", () => {
  const item = docs("techniques").find(d => d.name === "Heat Extinguishment");
  const acts = Object.values(item.system.activities).filter(a => /^Extinguish flames/.test(a.name));
  assert.deepEqual(acts.map(a => a.activation.type).sort(), ["action", "reaction"]);
  for (const a of acts) assert.equal(item.flags.jjk5e.ceCosts[a._id], 2);
});

test("3.15 · Stronger Explosions aplica ensordecido y cegado sin una salvación extra", () => {
  const item = docs("techniques").find(d => d.name === "Stronger Explosions");
  const acts = Object.values(item.system.activities);
  assert.equal(acts.length, 2);
  for (const a of acts) { assert.equal(a.type, "utility"); assert.equal(a.save, undefined); assert.ok(a.effects.length >= 1); }
  const late = acts.find(a => a.name.startsWith("Aftermath at 18th"));
  assert.equal(item.flags.jjk5e.activityLevel[late._id], 18);
  for (const e of item.effects) assert.match(e.changes[0].value, /saveAbility=con/);
});

// 3.42: V.6 dice «You add your proficiency bonus to the rolled amount» en la versión básica y «twice» en la reacción.
test("Blind Luck básico reduce Xd4 + competencia; la reacción usa d6 y el doble del bono", () => {
  const item = docs("techniques").find(d => d.name === "Blind Luck");
  const [base, reaction] = ["Blind Luck (Miracle): reduce damage CE-mod d4 + prof", "Blind Luck reaction (Miracle + 1 CE): d6s + 2× prof"]
    .map(name => Object.values(item.system.activities).find(a => a.name === name));
  assert.equal(base.healing.custom.formula, "(max(@abilities.wis.mod, @abilities.cha.mod))d4 + @prof");
  assert.equal(reaction.healing.custom.formula, "(max(@abilities.wis.mod, @abilities.cha.mod))d6 + 2 * @prof");
});

test("3.15 · Pain Breaker y Caesura explican lo que queda a la mesa", () => {
  for (const name of ["Pain Breaker", "Caesura"]) {
    const flags = docs("techniques").find(d => d.name === name).flags.jjk5e;
    assert.equal(flags.automation, "automated", name);   // 3.45: Pain Breaker ends the condition and stabilizes; 3.53: Caesura corrects the result
    assert.notEqual(automationNote(flags.automationNotes, "es"), flags.automationNotes, name);
  }
});

test("3.15 · Reversion y Enhanced Reversion explican la nueva tirada en la mesa", () => {
  for (const name of ["Reversion", "Enhanced Reversion"]) {
    const flags = docs("techniques").find(d => d.name === name).flags.jjk5e;
    assert.equal(flags.automation, "automated", name);   // 3.53: the new roll takes back what the first one did
    assert.notEqual(automationNote(flags.automationNotes, "es"), flags.automationNotes, name);
  }
});

test("3.15 · los dados por EM, carga, estrella o distancia escalan en dnd5e (scaling.mode «whole»)", () => {
  // dnd5e 6.1.2 (DamageData#scaledFormula) ignora el aumento si scaling.mode está vacío.
  const PER = /per (?:extra )?CE|per CE|per star|per orbiting|per charge|dice per|per 1[05] ft|per spirit|per extra|\+1d\d+ per|Xd\d+|2d6 per|2d8 .*per CE|1\+ CE\)|CE up to/i;
  const SKIP = new Set(["Mass Disintegration (2 CE per cube)"]);
  const bad = [];
  for (const pack of ["techniques", "feats"]) for (const d of docs(pack)) for (const a of Object.values(d.system.activities ?? {})) {
    if (!a.consumption?.scaling?.allowed || SKIP.has(a.name) || !PER.test(a.name)) continue;
    const parts = [...(a.damage?.parts ?? []), ...(a.type === "heal" && a.healing ? [a.healing] : [])];
    if (!parts.length || parts.every(p => p.custom?.enabled)) continue;
    if (!parts.some(p => p.scaling?.mode === "whole")) bad.push(`${d.name}: ${a.name}`);
  }
  assert.deepEqual(bad, []);
  const granite = docs("techniques").find(d => d.name === "Granite Blast");
  assert.equal(Object.values(granite.system.activities)[0].damage.parts[0].scaling.mode, "whole");
});

test("3.15 · Dark Fog: 2 EM por 10 pies hasta 2×, 4× (6.º) y 5× (11.º) el mod. EM", () => {
  const d = docs("techniques").find(i => i._id === "pAmeUGcvFrhgUKu9");
  const f = d.system.activities["3XdxfxM4hf2eM4ct"].consumption.scaling.max;
  const at = (l, m) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", l).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", m))(Math.floor, Math.min, Math.max);
  // pasos de 2 EM: EM total / 2
  assert.deepEqual([at(1, 3), at(6, 3), at(11, 3), at(11, 4)], [3, 6, 7, 10]);
});

test("3.15 · Creature Manipulation afecta a mod. de EM criaturas (mínimo 2) desde el nivel 11", () => {
  const d = docs("techniques").find(i => i.name === "Creature Manipulation");
  const f = d.system.activities.vwrCtHKftm0gQW66.target.affects.count;
  const at = (l, m) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", l).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", m))(Math.floor, Math.min, Math.max);
  assert.deepEqual([at(10, 4), at(11, 1), at(11, 4)], [1, 2, 4]);
});

test("3.15 · Tool Manipulation y Voracity: lo que se hace a mano figura como parcial", () => {
  const all = docs("techniques");
  // 3.28: Guided Control and Regurgitation no longer leave anything to do by hand (tests/emulator-3-28.test.mjs uses both).
  for (const n of ["Guided Control", "Regurgitation"]) assert.equal(all.find(i => i.name === n).flags.jjk5e.automation, "automated", n);
  // 3.30: the guard of Combat Tool Improvement asks for the size and does the sum (tests/emulator-3-30.test.mjs).
  assert.equal(all.find(i => i.name === "Combat Tool Improvement").flags.jjk5e.automation, "automated");
  // 3.51: the five benefits of Digestion change the stolen ability by themselves (tests/emulator-3-51.test.mjs).
  assert.equal(all.find(i => i.name === "Digestion").flags.jjk5e.automation, "automated");
  // 3.55: Hunger only leaves the description of the body to the table.
  for (const [n, state] of [["Hunger of the Accursed", "assisted"], ["Maximum: Body of the Devourer", "partial"]]) {
    const j = all.find(i => i.name === n).flags.jjk5e;
    assert.equal(j.automation, state, n);
    assert.notEqual(automationNote(j.automationNotes, "es"), j.automationNotes, `${n}: nota sin traducir`);
  }
});

test("3.20 · Spatial Skirmishing suma el daño de Lapse Blue y Red tiene su daño", () => {
  const d = docs("feats").find(i => i.name === "Spatial Skirmishing");
  const parts = d.system.activities.uOweOCwhKYX1KgkR.damage.parts;
  assert.deepEqual(parts.slice(1).map(p => [p.number, p.denomination, p.types[0], p.scaling?.mode ?? null]),
    [[2, 8, "force", null], [1, 8, "force", "whole"]]);
  const red = d.system.activities.SkirmishRedDmg01;
  assert.equal(red.type, "damage");
  assert.deepEqual([red.damage.parts[0].number, red.damage.parts[0].denomination, red.damage.parts[0].scaling.number], [4, 8, 2]);
  assert.equal(d.flags.jjk5e.ceCosts.SkirmishRedDmg01, 2);
});

test("3.20 · la mano izquierda de Hands of Madness hace 1d6 psíquico al impactar; la salvación solo asusta", () => {
  const d = docs("feats").find(i => i.name === "Hands of Madness");
  const acts = Object.values(d.system.activities);
  const left = acts.find(a => a.name.startsWith("Left Hand: unarmed strike"));
  assert.deepEqual([left.damage.parts[0].number, left.damage.parts[0].denomination, left.damage.parts[0].types[0]], [1, 6, "psychic"]);
  const save = acts.find(a => a.type === "save" && a.name.startsWith("Left Hand hit"));
  assert.equal(save.damage.parts.length, 0);
});
