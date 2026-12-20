// 3.6: auditoría de rasgos y dotes que no hacían nada.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { jumpMultiplier, reactionAttackRule, greatWeaponParts, twoWeaponParts, fightingStyleLevels } from "../scripts/jjk5e-body.mjs";

const docs = pack => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const all = [...docs("class-features"), ...docs("feats"), ...docs("races")];
const item = name => all.find(d => d.name === name);
const keys = name => (item(name)?.effects ?? []).flatMap(e => e.changes.map(c => c.key));

test("3.6 · la auditoría no encuentra rasgos inertes sin declarar", () => {
  const out = execFileSync("python3", ["tools/audit-inert.py", "--check"], { cwd: new URL("..", import.meta.url), encoding: "utf8" });
  assert.match(out, / 0 without a declaration/);
});

test("3.6 · Great Weapon Fighting repite 1-2 (mejorado 1-3) y Two-Weapon Fighting suma el modificador", () => {
  assert.deepEqual(greatWeaponParts(["2d6 + @mod"], 2), ["2d6r<=2 + @mod"]);
  assert.deepEqual(greatWeaponParts(["1d10", "1d4[fire]"], 3), ["1d10r<=3", "1d4r<=3[fire]"]);
  assert.deepEqual(greatWeaponParts(["1d10r<=2"], 2), ["1d10r<=2"]);
  assert.deepEqual(twoWeaponParts(["1d6"], 0), ["1d6", "@mod"]);
  assert.deepEqual(twoWeaponParts(["1d6", "@mod"], 1), ["1d6", "@mod", "1"]);
  assert.deepEqual(twoWeaponParts(["1d6"], null), ["1d6"]);
  assert.deepEqual(fightingStyleLevels(["Great Weapon Fighting", "Improved Great Weapon Fighting"]), { greatWeapon: 3, twoWeapon: null });
  assert.deepEqual(fightingStyleLevels(["Two-Weapon Fighting"]), { greatWeapon: 0, twoWeapon: 0 });
});

test("3.6 · Record Breaker duplica el salto y Unfathomable Speed evita los ataques de oportunidad", () => {
  assert.equal(jumpMultiplier(["Record Breaker"]), 2);
  assert.equal(jumpMultiplier(["Record Breaker", "Strong Leap"]), 3);
  assert.deepEqual(reactionAttackRule({ targetNames: ["Unfathomable Speed"], isReaction: true, targetsTurn: true, attackerBlindsight: 60 }), { block: true, disadvantage: false });
  assert.deepEqual(reactionAttackRule({ targetNames: ["Unfathomable Speed"], isReaction: true, targetsTurn: false }), { block: false, disadvantage: false });
});

test("3.6 · los rasgos reparados tienen sus efectos y actividades", () => {
  assert.deepEqual(Object.values(item("Swift Movement").system.activities).map(a => a.activation.type), ["bonus", "bonus", "bonus"]);
  assert.ok(Object.values(item("Sharp Eyes").system.activities).some(a => a.type === "check" && a.check.associated.includes("ins")));
  const dodge = item("Swift Dodge");
  assert.equal(dodge.system.uses.max, "ceil(@prof / 2)");
  assert.ok(keys("Swift Dodge").includes("flags.midi-qol.DR.all"));
  assert.ok(keys("Unerring Blows").includes("flags.midi-qol.optional.unerring.attack.fail.all"));
  assert.ok(keys("Savage Attacker").includes("flags.midi-qol.optional.savage.damage.mwak"));
  for (const n of ["Protection", "Improved Protection"]) assert.ok(keys(n).includes("flags.midi-qol.disadvantage.attack.all"), n);
  for (const n of ["Interception", "Improved Interception"]) assert.ok(item(n).flags.jjk5e.interceptDie, n);
  for (const n of ["Tunnel Fighter", "Improved Tunnel Fighter"]) assert.ok(keys(n).includes("flags.jjk5e.tunnelStance"), n);
  assert.ok(keys("Defensive Duelist").includes("system.attributes.ac.bonus"));
  assert.deepEqual(keys("All Things I can Handle").sort(), ["flags.midi-qol.advantage.ability.save.all", "flags.midi-qol.grants.disadvantage.attack.all"]);
  const ico = item("Improved Cursed Energy Output");
  assert.ok(keys("Improved Cursed Energy Output").includes("flags.midi-qol.DR.all"));
  assert.equal(Object.values(ico.flags.jjk5e.ceCosts)[0], 1);
});

test("3.6 · jjk5e.js conecta los estilos, Grappler, Tunnel Fighter e Interception", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  for (const needle of ["greatWeaponParts(base.parts", "twoWeaponParts(base.parts", 'baseName(i) === "Grappler"', "MidiQOL.removeReactionUsed(actor)",
    'Hooks.on("dnd5e.rollFormulaV2"', "const SHARED_BODY_RULES"]) assert.ok(src.includes(needle), needle);
  for (const lang of ["en", "es"]) {
    const audit = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E.Audit;
    for (const k of ["InterceptTarget", "InterceptDone", "NoGM"]) assert.ok(audit[k], lang + " " + k);
  }
});
