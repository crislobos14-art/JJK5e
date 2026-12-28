// 3.13: auditoría de estabilización. Coherencia entre la clasificación declarada, las notas y los datos.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { automationNote } from "../scripts/jjk5e-technique-notes.mjs";

const docs = pack => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const all = ["techniques", "feats", "class-features"].flatMap(docs);
const withGear = [...all, ...docs("equipment")];

// Una nota que deja una parte a mano contradice «automated». Las excepciones son correcciones opcionales o casos límite.
const HAND = /not automatic|at the table|track (?:it|them|the)|manually|by hand|resolve (?:it|them|other|the rest) at|not automated|stays? (?:manual|with the GM)|(?:is|are|remains?) manual|the GM (?:decides|resolves|adjudicates|judges|rules|applies|places|moves)|GM resolves|adjudicate|\(GM\)|GM[- ](?:applies|ruled|handles|chooses|confirms|decides|removes|tracks)|(?:applied|handled|decided|ruled|tracked|confirmed) by the GM|for the GM to|adjust (?:the|if|it)|add the rest|edit your|to your inventory|tracked by the player|drag (?:the|its)\b[^.]{0,40}\bactor|edit (?:the|your) \w+|change the activation|replace (?:it |them )?with your|GM reveals|lower the crit|use your weapon's|Build the \w+ as|re-roll (?:the )?damage as|mark the area|Enter the \w+'s damage|Also roll your|enter the dead's|Control its token|changing its activation|\(enter them\)|— multiply|enter its HP|Copy the (?:past )?stolen|add it on the roll|add your CE modifier to the damage|remove the \+5|Add the creature's|then apply the outcome|Apply it once per|subtract it from|roll the attack as/i;
const OPTIONAL_HAND = new Set(["Prayer", "Marcado", "Tough", "Irradiated Light"]);

test("3.13 · ningún rasgo «automated» deja una parte a mano en su nota", () => {
  const wrong = withGear.filter(d => d.flags?.jjk5e?.automation === "automated" && !OPTIONAL_HAND.has(d.name) &&
    HAND.test(d.flags.jjk5e.automationNotes ?? "")).map(d => d.name);
  assert.deepEqual(wrong, []);
});

test("3.13 · los rasgos reclasificados son parciales y conservan su nota traducida", () => {
  // 3.55: Flower Field does all its rolls; the table only says which actions would help in the battle.
  // 3.61: the creativity window counts the two options of Enhanced Creativity by itself (creativityState).
  for (const [name, state] of [["Flower Field", "assisted"], ["Enhanced Creativity", "automated"]]) {
    const flags = all.find(d => d.name === name).flags.jjk5e;
    assert.equal(flags.automation, state, name);
    assert.notEqual(automationNote(flags.automationNotes, "es"), flags.automationNotes, `${name}: traducción`);
  }
});

test("3.49 · Focus suma solo con Fuerza y no vale con armadura pesada: ya no es parcial y conserva su nota traducida", () => {
  const { flags, effects } = all.find(d => d.name === "Focus");
  assert.deepEqual([flags.jjk5e.automation, ...effects.map(e => e.flags.jjk5e.heavyArmor)], ["automated", "none", "only"]);
  assert.notEqual(automationNote(flags.jjk5e.automationNotes, "es"), flags.jjk5e.automationNotes);
});

test("3.47 · las garras de Dark Claw se eligen en una ventana: ya no son parciales y conservan su nota traducida", () => {
  for (const name of ["Claws Modifications", "Ultimate Claws"]) {
    const { flags, system } = all.find(d => d.name === name);
    assert.ok(system.activities[flags.jjk5e.clawChoice], name);
    assert.equal(flags.jjk5e.automation, "automated", name);
    assert.notEqual(automationNote(flags.jjk5e.automationNotes, "es"), flags.jjk5e.automationNotes, `${name}: traducción`);
  }
});

test("3.28 · Pain Killer y Critical Focus hacen lo que antes pedían a mano", () => {
  const [pain, focus] = ["Pain Killer", "Critical Focus"].map(name => all.find(d => d.name === name));
  assert.ok(pain.effects.some(e => e.flags.jjk5e?.stopsDamageOverTime && e.flags.jjk5e.endsTempHP));
  assert.ok(focus.effects.some(e => e.changes.some(c => c.key === "flags.dnd5e.meleeCriticalDamageDice")));
  for (const { name, flags } of [pain, focus]) {
    assert.equal(flags.jjk5e.automation, "automated", name);
    assert.notEqual(automationNote(flags.jjk5e.automationNotes, "es"), flags.jjk5e.automationNotes, `${name}: traducción`);
  }
});

test("3.13 · Partial Manifestation describe lo que el módulo ya automatiza", () => {
  const item = docs("techniques").find(d => d.name === "Partial Manifestation" && d.flags.jjk5e.technique === "Vengeful Spirit Manipulation");
  assert.doesNotMatch(item.flags.jjk5e.automationNotes, /track the additional claws/);
  assert.match(item.flags.jjk5e.automationNotes, /charges 1 CE only for the first/);
  assert.notEqual(automationNote(item.flags.jjk5e.automationNotes, "es"), item.flags.jjk5e.automationNotes);
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /function clawLimit237\(actor\) \{\n  const level=characterLevel\(actor\);\n  return 1\+Number\(level>=6\)\+Number\(level>=11\);/);
  assert.match(src, /if \(partialClaw237\(activity\) && clawCount237\(actor\)>0\) return 0;/);
});

test("3.13 · una salvación con «half as much» en su frase aplica la mitad", () => {
  // Frases del manual verificadas una por una: la mitad pertenece a otra actividad del mismo rasgo o no existe.
  const NONE_OK = new Set(["Blood Burst (1 CE, 1 HP)", "Blood Spit (1 CE, 2 HP)", "Rain of Light (3 CE): 10-ft radius",
    "Rain of Light (3 CE): 15-ft cone", "Per thing passed through: CON vs your own DC", "Pit Trap (DEX): 2d6 + prone",
    "Spike Trap (DEX): 2d10 piercing + prone", "Object / vehicle receipt — Small (4 CE)", "Object / vehicle receipt — Medium (6 CE)",
    "Object / vehicle receipt — Large (8 CE)", "Action (5 CE): DEX save, 6d8 necrotic"]);
  const bad = [];
  for (const d of [...all, ...docs("equipment")]) {
    const text = String(d.system?.description?.value ?? "").toLowerCase();
    if (!/half as much|half damage|half the damage/.test(text)) continue;
    for (const a of Object.values(d.system?.activities ?? {})) {
      if (a.type === "save" && a.damage?.parts?.length && a.damage.onSave !== "half" && !NONE_OK.has(a.name)) bad.push(`${d.name}: ${a.name}`);
    }
  }
  assert.deepEqual(bad, []);
});

test("3.13 · las expansiones de dominio usan 20 EM, 175 pies y 1 minuto", () => {
  const odd = [];
  for (const d of docs("techniques")) {
    const f = d.flags.jjk5e, id = f.domainActivity;
    if (!id || d.name.startsWith("Incomplete")) continue;
    const a = d.system.activities[id], t = a.target?.template ?? {};
    if (f.ceCosts?.[id] !== 20 || t.type !== "radius" || String(t.size) !== "175" || String(a.duration?.value) !== "1" || a.duration?.units !== "minute")
      odd.push(d.name);
  }
  assert.deepEqual(odd, []);
});

test("3.13 · cada rasgo de técnica declara su estado de automatización", () => {
  const missing = docs("techniques").filter(d => d.flags?.jjk5e?.technique && d.name !== d.flags.jjk5e.technique &&
    !["automated", "partial", "assisted", "manual"].includes(d.flags.jjk5e.automation)).map(d => d.name);
  assert.deepEqual(missing, []);
});
