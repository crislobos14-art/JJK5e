// 3.57.2: an activity without an id (an improvised strike, what another module makes up) must not start any rule of the module.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const BODY = `const seen = () => w.log.filter(l => l.level === "error").map(l => l.text.slice(0, 200));
const [a, e] = kit("Shrine", ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)"], { level: 12 });
const plain = (await a.createEmbeddedDocuments("Item", [{ name: "Foreign", type: "weapon", system: {} }]))[0];
const out = []; const ctx = w.context;
const bare = [
  { type: "attack", actor: a, item: plain, damage: { parts: [] }, target: {}, range: {}, consumption: {}, activation: { type: "action" }, getRollData: () => ({}) },
  { type: "attack", actor: a, item: { name: "Unarmed", type: "weapon", actor: a, system: {}, flags: {}, effects: [] }, activation: {}, getRollData: () => ({}) },
  { type: "damage", actor: a, item: undefined, getRollData: () => ({}) },
  { type: "utility", actor: e, item: plain, activation: { type: "bonus" }, getRollData: () => ({}) },
  undefined
];
const snap = () => JSON.stringify([a, e].map(x => [[...x.effects].map(f => [f.name, f.disabled]), x.system.attributes.hp.value, x.flags?.jjk5e, [...x.items].map(i => [i.name, i.system?.uses?.spent])])) + [...w.game.messages].length;
const roll = () => { const r = { total: 5, formula: "1d6", dice: [], terms: [], options: { type: "slashing" }, parts: ["1d6"] }; return r; };
const calls = {
  "dnd5e.preUseActivity": (x) => [x, {}, {}, {}], "dnd5e.activityConsumption": (x) => [x, {}, {}, { actor: {}, item: [], create: [], delete: [] }], "dnd5e.preActivityConsumption": (x) => [x, {}, {}], "dnd5e.postActivityConsumption": (x) => [x, {}, {}, {}],
  "dnd5e.postUseActivity": (x) => [x, {}, { effects: [], templates: [] }], "dnd5e.preCreateUsageMessage": (x) => [x, { data: {} }],
  "dnd5e.preRollAttackV2": (x) => [{ subject: x, rolls: [roll()] }, {}, { data: {} }], "dnd5e.rollAttackV2": (x) => [[roll()], { subject: x, ammoUpdate: null }], "dnd5e.postRollAttackV2": (x) => [[roll()], { subject: x }],
  "dnd5e.preRollDamageV2": (x) => [{ subject: x, rolls: [roll()] }, {}, { data: {} }], "dnd5e.rollDamageV2": (x) => [[roll()], { subject: x }], "dnd5e.preRollFormulaV2": (x) => [{ subject: x, rolls: [roll()] }, {}, {}], "dnd5e.rollFormulaV2": (x) => [[roll()], { subject: x }],
  "midi-qol.preTargeting": (x) => [{ activity: x, config: {} }],
};
const wf = (x) => ({ activity: x, actor: x?.actor, item: x?.item, targets: new Set(), hitTargets: new Set(), hitTargetsEC: new Set(), failedSaves: new Set(), saves: new Set(), damageList: [], damageRolls: [], damageDetail: [], attackRoll: null, options: {}, workflowOptions: {} });
for (const h of ["preItemRoll", "preAttackRoll", "preAttackRollConfig", "AttackRollComplete", "preCheckHits", "hitsChecked", "preDamageRoll", "DamageRollComplete", "preCheckSaves", "postCheckSaves", "preDamageApplication", "preActiveEffects", "RollComplete", "postActiveEffects"]) calls["midi-qol." + h] = (x) => [wf(x)];
const world = async (label) => { for (const [name, args] of Object.entries(calls)) for (const [i, x] of bare.entries()) { if (!x && !/Roll|midi/.test(name)) continue; const before = seen().length, was = snap(), given = args(x), mark = JSON.stringify(given, (k, v) => ["actor", "item", "subject", "activity"].includes(k) ? undefined : v instanceof Set ? [...v] : v); try { w.Hooks.callAll(name, ...given); } catch (err) { out.push([label, name, i, "THROW " + String(err?.stack).split("\\n").slice(0,2).join(" ")]); } await calm(2); if (snap() !== was) out.push([label, name, i, "CHANGED the world"]); { const after = JSON.stringify(given, (k, v) => ["actor", "item", "subject", "activity"].includes(k) ? undefined : v instanceof Set ? [...v] : v); if (after !== mark && !/^\\[\\[/.test(after)) out.push([label, name, i, "TOUCHED " + after.slice(0, 160)]); } for (const m of seen().slice(before)) out.push([label, name, i, m]); } };
await world("plain");
return out.filter(([, name, , what]) => !(name === "dnd5e.preCreateUsageMessage" && what.startsWith("TOUCHED")));`;

for (const midi of [true, false]) test(`Every hook of a use takes an activity without an id and leaves the world as it was (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  assert.deepEqual(run(BODY, midi), []);
});
