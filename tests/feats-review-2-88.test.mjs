// 2.88.0 · Feat review: Tough, gear-dependent feats, missing proficiencies and technique feats.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const feats = JSON.parse(readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
const techniques = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const feat = (name) => structuredClone(feats.find((f) => f.name === name));
const advs = (item) => Object.values(item.system.advancement ?? {});

test("Tough: +2 hit points per level through dnd5e's level bonus", () => {
  const tough = feat("Tough");
  assert.deepEqual(tough.effects.map((e) => [e.transfer, e.disabled, e.changes.map((c) => [c.key, c.mode, c.value])]),
    [[true, false, [["system.attributes.hp.bonuses.level", 2, "2"]]]]);
  assert.equal(tough.flags.jjk5e.automation, "automated");
});

test("a hit point bonus on a character with a hand-typed maximum is reported", async () => {
  const env = createEnv();
  await env.boot();
  const { hpBonusIgnored } = env.jjk;
  const tough = { effects: feat("Tough").effects };
  const manual = { type: "character", _source: { system: { attributes: { hp: { max: 45 } } } } };
  const derived = { type: "character", _source: { system: { attributes: { hp: { max: null } } } } };
  assert.equal(hpBonusIgnored(manual, tough), true);
  assert.equal(hpBonusIgnored(derived, tough), false);
  assert.equal(hpBonusIgnored({ ...manual, type: "npc" }, tough), false);
  assert.equal(hpBonusIgnored(manual, { effects: feat("Mobile").effects }), false);
  for (const lang of ["en", "es"]) {
    const text = JSON.parse(readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E.Feats.ManualHP;
    assert.match(text, /\{item\}.*\{max\}/);
  }
});

test("gear-dependent feats: heavy armor, no armor and a melee weapon in each hand", async () => {
  const env = createEnv();
  await env.boot();
  const { gearSuppressed, wieldsTwoMeleeWeapons, wearsBodyArmor } = env.jjk;
  const gear = (heavy, armored, dual) => ({ heavy, armored, dual });
  assert.equal(gearSuppressed({ requiresHeavyArmor: true }, gear(false, true, false)), true);
  assert.equal(gearSuppressed({ requiresHeavyArmor: true }, gear(true, true, false)), false);
  assert.equal(gearSuppressed({ requiresNoArmor: true }, gear(false, true, false)), true);
  assert.equal(gearSuppressed({ requiresNoArmor: true }, gear(false, false, false)), false);
  assert.equal(gearSuppressed({ requiresDualWield: true }, gear(false, false, true)), false);
  assert.equal(gearSuppressed({ requiresDualWield: true }, gear(false, false, false)), true);
  assert.equal(gearSuppressed({}, gear(true, true, true)), null);
  const w = (type, props = []) => ({ type: "weapon", system: { equipped: true, type: { value: type }, properties: new Set(props) } });
  assert.equal(wieldsTwoMeleeWeapons({ items: [w("martialM"), w("simpleM")] }), true);
  assert.equal(wieldsTwoMeleeWeapons({ items: [w("martialM"), w("simpleR")] }), false);
  assert.equal(wieldsTwoMeleeWeapons({ items: [w("martialM", ["two"]), w("simpleM")] }), false);
  assert.equal(wieldsTwoMeleeWeapons({ items: [w("martialM"), { ...w("simpleM"), system: { ...w("simpleM").system, equipped: false } }] }), false);
  const armor = (type) => ({ type: "equipment", system: { equipped: true, type: { value: type } } });
  assert.equal(wearsBodyArmor({ items: [armor("shield")] }), false, "a shield is not armor");
  assert.equal(wearsBodyArmor({ items: [armor("light")] }), true);
  const ceb = feat("Curse Enhanced Body").effects.find((e) => e.name.includes("unarmored AC"));
  assert.equal(ceb.flags.jjk5e.requiresNoArmor, true);
  assert.equal(ceb.flags.jjk5e.ceChanges[0].tpl, "+{CEHALF}");
  const dw = feat("Dual Wielder").effects[0];
  assert.equal(dw.flags.jjk5e.requiresDualWield, true);
  assert.equal(dw.name, "Dual Wielder (a melee weapon in each hand)");
  assert.equal(feat("Heavy Armor Master").effects.find((e) => e.name.includes("damage reduction")).flags.jjk5e.requiresHeavyArmor, true);
});

test("feats grant the proficiencies the manual lists", () => {
  const lang = advs(feat("Linguist")).find((a) => a.type === "Trait");
  assert.deepEqual(lang.configuration.choices, [{ count: 3, pool: ["languages:*"] }]);
  assert.ok(advs(feat("Chef")).some((a) => a.type === "Trait" && a.configuration.grants.includes("tool:art:cook")));
  assert.ok(advs(feat("Chef")).some((a) => a.type === "AbilityScoreImprovement"), "the ability increase stays");
  assert.ok(advs(feat("Poisoner")).some((a) => a.type === "Trait" && a.configuration.grants.includes("tool:pois")));
});

test("Grounded Charge lowers Amber's deactivation by one stage; Master of Receipts halves receipts", async () => {
  const env = createEnv();
  await env.boot();
  const { amberBacklashStage, activityEnergyProfile } = env.jjk;
  assert.equal(amberBacklashStage(3, false), 3);
  assert.equal(amberBacklashStage(3, true), 2);
  assert.equal(amberBacklashStage(1, true), 0);
  const recreation = structuredClone(techniques.find((t) => t.name === "Recreation"));
  const master = feat("Master of Receipts");
  const cost = async (items) => {
    const actor = env.addActor({ type: "character", items: structuredClone(items), system: { details: { level: 6 } } });
    const item = actor.items.find((i) => i.name === "Recreation");
    const raw = item.system.activities.oapp2zTLnARxu4oQ;
    return activityEnergyProfile(actor, { ...raw, id: "oapp2zTLnARxu4oQ", item, actor }, {}).cost;
  };
  assert.equal(await cost([recreation]), 6);
  assert.equal(await cost([recreation, master]), 3);
});

test("every technique feat says what is automated and what stays by hand", () => {
  const silent = feats.filter((f) => f.flags.jjk5e?.forTechniques && !f.effects?.length &&
    !Object.keys(f.system.activities ?? {}).length && !f.flags.jjk5e.automationNotes);
  assert.deepEqual(silent.map((f) => f.name), []);
});
