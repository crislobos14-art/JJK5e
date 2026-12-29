// 2.30.0: table automation — fail-by margins, per-turn saves without Midi, damage reactions, corruption counter.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { marginOutcomes } from "../scripts/jjk5e-technique-passives.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;

test("margin tiers apply when the failure reaches them, and stack", () => {
  const tiers = [{ by: 5, effects: ["a"] }, { by: 10, effects: ["a"] }];
  assert.deepEqual(marginOutcomes(tiers, 14, 15), []);
  assert.deepEqual(marginOutcomes(tiers, 10, 15), ["a"]);
  assert.deepEqual(marginOutcomes(tiers, 5, 15), ["a", "a"]);
  assert.deepEqual(marginOutcomes(tiers, 15, 15), [], "a success earns nothing");
  assert.deepEqual(marginOutcomes(null, 1, 15), []);
});

test("every failBy map points to a save activity and to effects of the same item", () => {
  const withMap = techs.filter((d) => d.flags?.jjk5e?.failBy);
  assert.ok(withMap.length >= 6);
  for (const d of withMap) for (const [act, tiers] of Object.entries(d.flags.jjk5e.failBy)) {
    assert.equal(d.system.activities[act]?.type, "save", `${d.name}: ${act}`);
    for (const id of tiers.flatMap((x) => x.effects)) assert.ok(d.effects.some((e) => e._id === id), `${d.name}: ${id}`);
  }
});

import { parseOverTime, overTimeDamage } from "../scripts/jjk5e-technique-passives.mjs";

test("OverTime strings parse into what the module rolls without Midi", () => {
  const a = parseOverTime("turn=end, saveAbility=con, saveDC=15, label=Irradiated Light");
  assert.deepEqual([a.turn, a.ability, a.dc, a.label, a.rollType, a.damageRoll], ["end", "con", 15, "Irradiated Light", "save", null]);
  const b = parseOverTime("turn=start, damageRoll=1d(4 + 2 * floor(min(7, 10) / 10)), damageType=slashing, label=Bleeding, removeCondition=true");
  assert.equal(b.damageRoll, "1d(4 + 2 * floor(min(7, 10) / 10))");
  assert.equal(b.removeAfter, true);
  assert.equal(b.ability, null);
  const c = parseOverTime('turn=end, rollType=skill, saveAbility=ath, saveDC=14, saveDamage=nodamage, damageRoll=1d8, damageType=piercing, label="Cursed needles"');
  assert.deepEqual([c.rollType, c.ability, c.label], ["skill", "ath", "Cursed needles"]);
  assert.equal(parseOverTime("turn=start, saveAbility=JJKCESAVE, saveDC=JJKORIGINDC").ability, null, "unresolved placeholders are not rolled");
  assert.equal(parseOverTime("saveAbility=wis|cha, saveDC=12").ability, "wis");
});

test("OverTime damage follows saveDamage", () => {
  const half = { damageRoll: "10d4", ability: "con", saveDamage: "halfdamage" };
  assert.equal(overTimeDamage(half, 25, false), 25);
  assert.equal(overTimeDamage(half, 25, true), 12);
  assert.equal(overTimeDamage({ ...half, saveDamage: "nodamage" }, 25, true), 0);
  assert.equal(overTimeDamage({ damageRoll: "1d4", ability: null }, 3, null), 3);
  assert.equal(overTimeDamage({ damageRoll: null }, 3, false), 0);
});

import { soundFor, soundSteps, STEP_SOUNDS, stepsFor, DARK } from "../scripts/jjk-fx-choreo.mjs";

test("staged moments have their own sound files, one per shape", () => {
  for (const s of STEP_SOUNDS) assert.ok(fs.statSync(new URL(`../sounds/fx/${s}.ogg`, import.meta.url)).size > 2000, s);
  assert.equal(soundFor({ shape: "beam" }), "beam");
  assert.equal(soundFor({ shape: "smoke", color: DARK }), "dark");
  assert.equal(soundFor({ shape: "smoke", color: "#ffffff" }), null);
  assert.deepEqual(soundSteps(stepsFor({ id: "LightBeamAct0001" }, "hit")).map((x) => x.name), ["beam", "flare"]);
  assert.deepEqual(soundSteps([{ shape: "rain", delay: 150 }, { shape: "rain", delay: 400 }]), [{ name: "rain", delay: 150 }]);
});

const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
const feat = (id) => feats.find((d) => d._id === id);

test("feats automated in 2.30.0", () => {
  const hydra = Object.values(feat("uyP2Oqc2zwrrHjgj").system.activities)[0];
  assert.equal(hydra.effects.length, 22);
  const fortress = Object.values(feat("pG10aClodKwGc3Mu").system.activities)[0];
  assert.equal(fortress.healing.custom.formula, "4 * @jjk.ce");
  assert.ok(feat("pG10aClodKwGc3Mu").effects[0].flags.jjk5e.endsWithTempHP);
  assert.deepEqual(feat("RtNGGyzrpvxy3ZZI").system.activities.hNxdeIY6wB70pybA.save.ability, ["wis", "cha"]);
  assert.ok(feat("LPE9zxTJRfH6rLSE").system.activities.x1njwhz2S4Rktgmy.effects.length === 1);
  assert.match(feat("QaR3KqZVGmHngeBJ").system.activities.EWOYocikkp7cWCvj.roll.formula, /^1d6 \+ 2/);
  // Since 3.49 the module rolls the pain of Antithesis, twice the CE modifier: emulator-3-49 checks the 10 it deals.
  assert.equal(feat("K4zdSyPh9KprkqzG").flags.jjk5e.antithesis.transfer, "W2RKS4D4JHU27dIM");
});

test("damage reactions are declared with a formula and an existing activity", () => {
  const all = [...techs, ...feats].filter((d) => d.flags?.jjk5e?.damageReaction);
  assert.equal(all.length, 27);   // 3.65: Lesser and Greater Soul Guard; 3.57: ten more, whose reduction now applies to the hit that calls them; 3.35: Instant Manifestation and Meant to be Expendable; 3.44: five more; 3.45: Heat Extinguishment and Invert Causality; 3.46: the shadow clones
  for (const d of all) {
    const r = d.flags.jjk5e.damageReaction;
    assert.ok(d.system.activities[r.activity], d.name);
    assert.ok(r.formula, d.name);
  }
});

test("2.30.1: an OverTime formula still holding a JJK placeholder is never rolled", () => {
  assert.equal(parseOverTime("turn=start, damageRoll=2 * JJKORIGINLEVEL, damageType=necrotic, label=Sfumato").damageRoll, null);
  assert.equal(parseOverTime("turn=start, damageRoll=2d6, damageType=slashing, label=Bleeding").damageRoll, "2d6");
});
