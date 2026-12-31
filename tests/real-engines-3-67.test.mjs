/**
 * 3.67: what the source of dnd5e 6.1, DAE 14.6 and Midi-QOL 14.7 does, against what the compendiums and the scripts expected of them.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { spentShields, tookNothing } from "../scripts/jjk5e-turns.mjs";
import { parseOverTime } from "../scripts/jjk5e-technique-passives.mjs";
import { d20Plan } from "../scripts/jjk-midi-native.mjs";

const root = new URL("../", import.meta.url), read = (path) => readFileSync(new URL(path, root), "utf8");
const docs = readdirSync(new URL("data/", root)).filter((f) => /^jjk5e-.*\.json$/.test(f)).flatMap((f) => JSON.parse(read(`data/${f}`)).documents ?? []);
const items = docs.flatMap((d) => [d, ...(Array.isArray(d.items) ? d.items.filter((i) => typeof i === "object") : [])]);
const changes = items.flatMap((i) => (i.effects ?? []).flatMap((e) => (e.changes ?? []).map((c) => ({ ...c, from: `${i.name} · ${e.name}` }))));

/** The names that Midi-QOL 14.7 registers or maps (midi-qol.ts, rollFields.ts, patching.ts and FLAGS.md). Any other does nothing, and Midi says nothing. */
const ABILITY = "(all|str|dex|con|int|wis|cha)", ATTACK = "(all|mwak|rwak|msak|rsak)", SKILL = "(all|acr|ani|arc|ath|dec|his|ins|inv|itm|med|nat|per|prc|prf|rel|slt|ste|sur)";
const MIDI_NAMES = [`(grants\\.)?(advantage|disadvantage)\\.(attack\\.${ATTACK}|(save|check)\\.${ABILITY}|skill\\.${SKILL})`, "(advantage|disadvantage|noAdvantage|noDisadvantage)\\.(all|ability\\.all|concentration|deathSave)",
  `fail\\.(ability\\.(save|check)\\.${ABILITY}|attack\\.${ATTACK}|deathSave)`, `(grants\\.)?(critical|noCritical)\\.${ATTACK}`, `(max|min)\\.damage\\.${ATTACK}`, `(superSaver|magicResistance)\\.${ABILITY}`,
  "DR\\.all", "OverTime", "ignoreCover", "ignoreNearbyFoes", "sharpShooter", "actions\\.reactionsMax",
  `optional\\.\\w+\\.(label|count|attack\\.${ATTACK}|attack\\.fail\\.${ATTACK}|damage\\.${ATTACK})`].map((s) => new RegExp(`^flags\\.midi-qol\\.${s}$`));
const known = (key) => MIDI_NAMES.some((r) => r.test(key));

test("Every Midi-QOL key of the compendiums and the scripts is one that Midi reads", () => {
  assert.deepEqual(changes.filter((c) => c.key.startsWith("flags.midi-qol.") && !known(c.key)).map((c) => `${c.from}: ${c.key}`), []);
  assert.ok(!known("flags.midi-qol.advantage.ability.save.dex") && !known("flags.midi-qol.noReactions"));
  for (const file of readdirSync(new URL("scripts/", root)).filter((f) => f.endsWith(".mjs") || f === "jjk5e.js"))
    assert.doesNotMatch(read(`scripts/${file}`), /["'`]flags\.midi-qol\.(dis)?advantage\.ability\.(save|check|["'`])/, file);
});

test("No effect sets a field that dnd5e 6 writes again afterwards, and no OverTime uses the retired saveRemove", () => {
  // Added levels go through flags.jjk5e.tempExhaustion; only setting the field has no way to work.
  assert.deepEqual(changes.filter((c) => c.key === "system.attributes.exhaustion" && Number(c.mode) !== 2).map((c) => c.from), []);
  assert.deepEqual(changes.filter((c) => c.key.endsWith("OverTime") && /saveRemove=/.test(c.value)).map((c) => c.from), []);
  assert.deepEqual(["turn=start, saveAbility=str, saveDC=15, saveCount=0+", "turn=start, saveAbility=str, saveDC=15, saveRemove=false", "turn=end, saveAbility=con, saveDC=15, saveCount=1-", "turn=end, saveAbility=con, saveDC=15"]
    .map((v) => parseOverTime(v).saveRemove), [false, false, true, true]);
});

test("Without Midi-QOL both names of a save or a check give the same", () => {
  for (const [kind, name] of [["save", "save"], ["check", "check"], ["skill", "check"]]) for (const key of [`advantage.${name}.dex`, `advantage.ability.${name}.dex`, `advantage.${name}.all`, "advantage.ability.all"]) {
    assert.equal(d20Plan(kind, { ability: "dex" }, { [key]: true }).advantage, true, `${kind} ${key}`);
    if (key.endsWith("dex")) assert.equal(d20Plan(kind, { ability: "str" }, { [key]: true }).advantage, false, `${kind} ${key}`);
  }
});

test("A hit that takes nothing uses up what stopped it, and nothing else", () => {
  const entry = (value, hpDamage, tempDamage = 0, type = "slashing") => ({ damages: [{ value, type }], hpDamage, tempDamage });
  assert.deepEqual([entry(12, 0), entry(12, 3), entry(12, 0, 5), entry(0, 0), entry(9, 0, 0, "healing"), {}].map(tookNothing), [true, false, false, false, false, false]);
  const effect = (id, key, special = ["isDamaged"], disabled = false) => ({ id, disabled, changes: [{ key }], flags: { dae: { specialDuration: special } } });
  const list = [effect("dr", "flags.midi-qol.DR.all"), effect("resist", "system.traits.dr.all"), effect("hidden", "flags.midi-qol.advantage.attack.all"), effect("turn", "flags.midi-qol.DR.all", ["turnStart"]), effect("off", "flags.midi-qol.DR.all", undefined, true)];
  assert.deepEqual(spentShields(list, (e) => e.changes).map((e) => e.id), ["dr", "resist"]);
});

test("Flowing Red Scale gives its advantages with Midi-QOL and without it", { skip }, () => {
  for (const midi of [true, false]) {
    const r = run(`const [a] = kit("Blood Manipulation"), roll = async (f, o) => (await a[f](o, { configure: false }, { create: false }))[0].formula.split(" ")[0];
      const all = async () => [await roll("rollSavingThrow", { ability: "dex" }), await roll("rollAbilityCheck", { ability: "str" }), await roll("rollSkill", { skill: "ath" }), await roll("rollSavingThrow", { ability: "wis" })];
      const before = await all(); await use(act(a, "Flowing Red Scale", "")); await calm(10); return [before, await all()];`, midi);
    assert.deepEqual(r, [["1d20", "1d20", "1d20", "1d20"], ["2d20kh", "2d20kh", "2d20kh", "1d20"]], `midi ${midi}`);
  }
});

test("Swift Dodge ignores one attack, not the whole round; a shield that stops everything is spent as well", { skip }, () => {
  const r = run(`const [a, e] = kit(null, ["Improved Cursed Energy Output"]), sw = await arm(e); await a.createEmbeddedDocuments("Item", [docs("class-features").find(d => d.name === "Swift Dodge")]);
    await a.update({ "system.attributes.hp.max": 200, "system.attributes.hp.value": 200 }); w.foundryExtra.target(a);
    const two = async () => { const out = []; for (let i = 0; i < 2; i++) { const was = hp(a); dice(19, 5); await use(sw); await calm(12); out.push(hp(a) < was); } return out; };
    await use([...a.items.find(i => i.name === "Swift Dodge").system.activities.values()][0]); const dodge = [names(a).length, await two(), names(a).length];
    const shield = a.items.find(i => i.name === "Improved Cursed Energy Output"), data = [...shield.effects].find(x => /shield/.test(x.name)).toObject(); delete data._id;
    await a.createEmbeddedDocuments("ActiveEffect", [{ ...data, transfer: false, disabled: false, origin: shield.uuid, changes: [{ ...data.changes[0], value: "50" }] }]);
    return [dodge, [names(a).length, await two(), names(a).length]];`);
  assert.deepEqual(r, [[1, [false, true], 0], [1, [false, true], 0]]);
});

test("Kirin: exhaustion keeps its levels and has no effect while its temporary hit points last", { skip }, () => {
  const r = run(`const [a] = kit("Auspicious Beast Summon", undefined, { level: 8 }), see = () => [a.system.attributes.exhaustion, [...(a.system.traits.ci.value ?? [])].includes("exhaustion")];
    await a.update({ "system.attributes.exhaustion": 3 }); await use(act(a, "Auspicious Beast #3: Kirin", "Bonus Action")); await calm(10); const on = see();
    await a.update({ "system.attributes.hp.temp": 0 }); await calm(20); return [on, see()];`);
  assert.deepEqual(r, [[3, true], [3, false]]);
});

test("Curse Resistance also works against a technique that is a feature of the sheet", { skip }, () => {
  for (const [name, dice] of [["Curse Resistance", "2d20kh"], ["Alert", "1d20"]]) {
    const r = run(`const [a, e] = kit("Divergent Fist"), seen = []; await e.createEmbeddedDocuments("Item", [docs("feats").find(d => d.name === ${JSON.stringify(name)})]); await calm();
      w.context.Hooks.on("dnd5e.rollSavingThrow", rolls => seen.push(rolls[0].formula.split(" ")[0])); const it = a.items.find(i => i.name === "Extreme Divergent Flow");
      await use([...it.system.activities.values()].find(x => x.type === "save")); await calm(10); return [it.type, seen];`);
    assert.deepEqual(r, ["feat", [dice]], name);
  }
  for (const name of ["Rainbow Dragon", "Yamata no Orochi", "Yamata no Orochi Incarnate"])
    assert.ok(docs.find((d) => d.name === name).items.some((i) => /^(Curse|Magic) Resistance$/.test(i.name) && i.flags.jjk5e.saveEdges?.[0]?.technique && i.effects.length), name);
});

test("What the next technique, check or skill uses up ends with it", { skip }, () => {
  const r = run(`const [a, e] = kit("Solo Forbidden Zone"), give = async (x, item, starts) => { const i = x.items.find(k => k.name === item), d = [...i.effects].find(k => k.name.startsWith(starts)).toObject(); delete d._id; await x.createEmbeddedDocuments("ActiveEffect", [{ ...d, transfer: false, disabled: false, origin: i.uuid }]); };
    const [t] = await a.createEmbeddedDocuments("Item", [docs("techniques").find(d => d.name === "Gravity System")]); await give(a, "Maximize Output", "Maximized"); const on = names(a);
    await use([...t.system.activities.values()].find(x => x.type === "save")); await calm(10); const off = names(a);
    const [b] = kit("Pachinko Fever"), out = []; for (const go of [() => b.rollSkill({ skill: "ath" }, { configure: false }, { create: false }), () => b.rollAbilityCheck({ ability: "str" }, { configure: false }, { create: false }), () => b.rollSavingThrow({ ability: "str" }, { configure: false }, { create: false })]) {
      await give(b, "The Fever", "+10"); const n = names(b).length; await go(); await calm(6); out.push([n, names(b).length]); }
    return [t.type, on, off, out];`);
  assert.deepEqual(r, ["feat", ["Maximized"], [], [[1, 0], [1, 0], [1, 0]]]);
});
