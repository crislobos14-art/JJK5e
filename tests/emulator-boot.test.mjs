// tools/emulator: every esmodule boots together, and the dnd5e-lite layer runs the module through dnd5e 6 paths.
// Skipped when jsdom is not installed (CI installs it in the "Test spell tab ... in a DOM" step).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const EMU = fileURLToPath(new URL("../tools/emulator/emu.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [EMU, ...args], { encoding: "utf8" });
const emu = (...args) => {
  const r = run(...args);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return r.stdout;
};
const json = (out) => JSON.parse(out.slice(out.indexOf("\n{") + 1));

test("emulator: all esmodules boot in Foundry 14/13, Midi on/off, GM/player", { skip }, () => {
  assert.equal((emu("matrix").match(/ OK$/gm) ?? []).length, 8);
});

test("emulator: no warning at boot (Sealed Ink sheets register on the dnd5e sheet classes)", { skip }, () => {
  const out = emu("damage", "0");
  assert.doesNotMatch(out, /warn:/);
});

test("emulator: activity.use() spends CE through consume() and posts the dnd5e usage card", { skip }, () => {
  const out = json(emu("use", "Antigravity", "--nomidi", "--json"));
  assert.equal(out.cancelled, false);
  assert.equal(out.ceBefore.value - out.ceAfter.value, 3);
  assert.equal(out.saveDC, 19);                                   // 8 + prof 6 + Wis 5
  assert.ok(out.chat.some((c) => /Dexterity save DC 19/.test(c.text)));
  assert.deepEqual(out.errors, []);
});

test("emulator: item effects that do not transfer do not touch the user (no false Stunned)", { skip }, () => {
  assert.deepEqual(json(emu("use", "Antigravity", "--nomidi", "--json")).effects, []);
});

test("emulator: applyDamage, long rest recovery and saving throws", { skip }, () => {
  assert.match(emu("damage", "30", "fire"), /HP 150\/150 \(\+0 temp\) → 120\/150/);
  const rest = emu("rest", "long");
  assert.match(rest, /After: {2}HP 150, CE 200\/200/);
  assert.match(emu("save", "wis", "1"), /WIS save 1d20 \+ 5 = \d+ vs DC 1: success/);
});

test("emulator: the sheet renders through the class-chain hooks with the JJK tab", { skip }, () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "jjk-emu-")), "sheet.html");
  const out = emu("sheet", "Antigravity", "--out", file);
  assert.match(out, /renderSealedInkCharacterSheet, renderCharacterActorSheet/);
  const html = fs.readFileSync(file, "utf8");
  assert.match(html, /jjk-sealed-sheet/);
  assert.match(html, /jjk-actor-workspace/);
});

test("emulator: class through AdvancementManager, then the module's level-up and level-down", { skip }, () => {
  const out = emu("level", "Juggernaut", "5", "--technique", "Antigravity", "--down");
  assert.match(out, /Add Juggernaut: level 0 → 1 · HP 14\/14 · prof \+2 · CE 2\/2/);
  assert.match(out, /\+ .*Antigravity/);                            // ItemChoice "Innate Technique"
  assert.match(out, /api\.levelUp: level 4 → 5 · HP 50\/50 · prof \+3 · CE 6\/6/);
  assert.match(out, /flow AbilityScoreImprovement .* the module decorated it/);
  assert.match(out, /api\.levelDown: level 5 → 4 · HP 41\/41 · prof \+2 · CE 5\/5/);
  assert.doesNotMatch(out, /ERROR/);
});

test("emulator: Midi workflow rolls the attack, checks the hit, rolls and applies damage", { skip }, () => {
  const out = emu("use", "Auspicious Beast #1: Kaichi", "Horn", "--target", "--dice", "15,5");
  assert.match(out, /attack 1d20 \+ 11 = 26 → hit: Dummy/);
  assert.match(out, /damage 1d6 = 5 piercing/);
  assert.match(out, /applied: HP 100 → 95/);
  assert.match(out, /midi-qol\.targetingComplete/);
});

// #309: Midi awaits its pre/post state hooks and cancels on `false`. The module's postCleanup hook used to return
// linkMidiCard's promise (false with no CE committed), so workflows never reached Completed.
test("emulator: a Midi workflow completes once and launches its triggered activity (#309)", { skip }, () => {
  const out = emu("use", "Maximum: Railgun", "Action (8", "--target", "--dice", "18,4,4,4,4,4,4,4,4,4,4,4,4,4,4,4");
  assert.match(out, /Midi workflow: completed/);
  assert.match(out, /RollComplete fired 1×/);
  assert.match(out, /triggeredActivity: Action — save/);
});

test("emulator: Support Specialist loses the healing pool when it levels down below 5 (#309)", { skip }, () => {
  const out = emu("level", "Support Specialist", "5", "--down");
  assert.match(out, /\+ Reverse Cursed Technique, Reverse Cursed Technique \(Healing Pool\)/);
  assert.match(out, /− Reverse Cursed Technique, Reverse Cursed Technique \(Healing Pool\)/);
});
