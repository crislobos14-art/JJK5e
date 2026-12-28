// 3.62.1: Cursed Energy Trait is «choose one»: the sheet asks, and keeps only the one that was chosen.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { chosenTrait, onlyTrait, traitFits } from "../scripts/jjk5e-energy-trait.mjs";

const NAMES = ["Cursed Energy Trait", "Cursed Energy Trait Mastery", "Ultimate Cursed Energy Trait"];
const FEATS = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents, feat = (name) => structuredClone(FEATS.find((d) => d.name === name));
const HELP = `const T = ${JSON.stringify(NAMES)}, feat = n => { const d = structuredClone(docs("feats").find(x => x.name === n)); return d; }, asked = [], errors = [];
  const answer = (trait, element = "cold") => w.foundryExtra.autoDialogs({ pick: f => { if (!f.querySelector('[name="trait"]')) return; asked.push(trait); for (const b of f.querySelectorAll('[name="trait"]')) b.checked = b.value === trait; for (const b of f.querySelectorAll('[name="element"]')) b.checked = b.value === element; } });
  const add = async (a, ...names) => { for (const n of names) { await a.createEmbeddedDocuments("Item", [feat(n)]); await calm(12); } };
  const of = (a, n) => [...a.items].find(i => i.name === n), sheet = (a, n) => { const i = of(a, n); return [[...i.effects].filter(e => e.transfer).map(e => e.name + (e.disabled ? " off" : "")), [...i.system.activities.values()].map(x => x.name)]; };`;

test("Gaining the feat asks for one of the three, and the sheet has only that one", { skip }, () => {
  for (const [midi, player] of [[true, false], [false, false], [true, true]]) {
    const out = run(`${HELP} const res = {}; for (const trait of ["rough", "smooth", "elemental"]) { const [a] = kit(null, [], { level: 10 }); asked.length = 0; answer(trait); await add(a, T[0]); res[trait] = [asked.length, ...sheet(a, T[0]), a.flags.jjk5e?.traitElement ?? null]; } return res;`, midi, player);
    assert.deepEqual(out, {
      rough: [1, ["Trait: Rough"], ["Choose your trait"], null],
      smooth: [1, ["Trait: Smooth"], ["Smooth: AC + CE mod (1 CE)", "Choose your trait"], null],
      elemental: [1, ["Trait: Elemental"], ["Choose your trait"], "cold"]
    }, `midi ${midi} player ${player}`);
  }
});

test("Choosing again brings the other one back from the compendium; the Mastery and the Ultimate follow", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 20 }); answer("rough"); await add(a, ...T); res.asked = asked.length; res.rough = T.map(n => sheet(a, n));
    answer("smooth"); await use(act(a, T[0], "Choose")); await calm(15); res.smooth = T.map(n => sheet(a, n)); answer("elemental", "fire"); await use(act(a, T[0], "Choose")); await calm(15); res.elemental = T.map(n => sheet(a, n)); res.riders = [...of(a, T[1]).effects].filter(e => !e.transfer).length; return res;`);
  assert.equal(out.asked, 1);
  assert.deepEqual(out.rough, [[["Trait: Rough"], ["Choose your trait"]], [["Mastery: Rough"], []], [["Ultimate: Rough"], []]]);
  assert.deepEqual(out.smooth, [[["Trait: Smooth"], ["Smooth: AC + CE mod (1 CE)", "Choose your trait"]], [["Mastery: Smooth"], ["Smooth: AC + 2× CE mod (1 CE)"]], [["Ultimate: Smooth"], ["Smooth: AC + 3× CE mod (1 CE)"]]]);
  assert.deepEqual(out.elemental, [[["Trait: Elemental"], ["Choose your trait"]], [["Mastery: Elemental"], ["Elemental rider"]], [["Ultimate: Elemental"], []]]);
  assert.ok(out.riders >= 11, String(out.riders));
});

test("A character from before keeps the trait that was on; turning one on by hand chooses it", { skip }, () => {
  const out = run(`${HELP} const res = {}; answer("rough");
    const old = async (...on) => { const [a] = kit(null, [], { level: 10 }), d = feat(T[0]); d.flags.jjk5e.rev = "old"; delete d.flags.jjk5e.traitActs; for (const e of d.effects) if (e.transfer) e.disabled = !on.includes(e.flags.jjk5e.ceTrait); await a.createEmbeddedDocuments("Item", [d], { jjk5eSync: true }); await calm(6); return a; };
    const a = await old("smooth"), shipped = structuredClone(docs("feats").find(x => x.name === T[0])); const it = of(a, T[0]); await it.update({ "_stats.compendiumSource": "Compendium.jjk5e.jjk5e-feats.Item." + shipped._id }); res.before = sheet(a, T[0])[0].length; await api.updateAutomation(a, { prompt: false }); await calm(12); res.kept = sheet(a, T[0]); res.asked = asked.length;
    const [b] = kit(null, [], { level: 10 }); await b.createEmbeddedDocuments("Item", [feat(T[0])], { jjk5eSync: true }); await calm(6); const rough = [...of(b, T[0]).effects].find(e => e.flags.jjk5e.ceTrait === "rough"); await rough.update({ disabled: false }); await calm(15); res.hand = sheet(b, T[0]); return res;`);
  assert.deepEqual(out, { before: 3, kept: [["Trait: Smooth"], ["Smooth: AC + CE mod (1 CE)", "Choose your trait"]], asked: 0, hand: [["Trait: Rough"], ["Choose your trait"]] });
});

test("Closing the window leaves nothing on, and the reaction of Smooth asks before it can be used", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 10 }), warned = []; const warn = w.context.ui.notifications.warn; w.context.ui.notifications.warn = m => { warned.push(String(m)); return warn?.call(w.context.ui.notifications, m); };
    const D = w.context.foundry.applications.api.DialogV2; D.prompt = D.wait = D.confirm = async () => null; await add(a, T[0]); res.none = sheet(a, T[0])[0]; const ce = ceOf(a).value; answer("smooth"); res.used = !!(await use(act(a, T[0], "Smooth"))); await calm(15); res.paid = ce - ceOf(a).value; res.then = sheet(a, T[0])[0]; res.warned = warned.some(m => /still to be chosen/.test(m)); return res;`);
  assert.deepEqual(out, { none: ["Trait: Rough off", "Trait: Smooth off", "Trait: Elemental off"], used: false, paid: 0, then: ["Trait: Smooth"], warned: true });
});

test("The numbers: Rough +1 and +2, Smooth +1 AC and 5 ft, Elemental its element and the proficiency bonus", { skip }, () => {
  const out = run(`${HELP} const res = {}; for (const trait of ["none", "rough", "smooth", "elemental"]) { const [a, e] = kit(null, [], { level: 10 }), before = [a.system.attributes.ac.value, a.system.attributes.movement.walk]; if (trait !== "none") { answer(trait); await add(a, T[0]); } a.prepare();
      await a.createEmbeddedDocuments("Item", [structuredClone(["class-features", "feats", "techniques"].flatMap(p => docs(p)).find(x => x.name === "Cursed Strike"))]); const [blade] = await a.createEmbeddedDocuments("Item", [{ name: "Blade", type: "weapon", system: { equipped: true, type: { value: "martialM" }, properties: [], damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "action" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]); await calm(20);
      const s = [...blade.system.activities.values()].find(x => /Cursed Strike/.test(x.name)), rolls = {}; const x = w.Hooks.on("dnd5e.preRollAttackV2", c => queueMicrotask(() => { rolls.hit = c.rolls[0].parts.join(" + "); })), y = w.Hooks.on("dnd5e.preRollDamageV2", c => queueMicrotask(() => { rolls.hurt = c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? null]); }));
      w.foundryExtra.target(e); await blade.system.activities.get("swingswingswing1").rollAttack({}, { configure: false }, {}); await calm(5); await s.rollDamage({}, { configure: false }, {}); await calm(5); w.Hooks.off("dnd5e.preRollAttackV2", x); w.Hooks.off("dnd5e.preRollDamageV2", y);
      res[trait] = [rolls.hit, rolls.hurt, a.system.attributes.ac.value - before[0], a.system.attributes.movement.walk - before[1]]; } return res;`);
  // Attack of the weapon, damage of its Cursed Strike, Armor Class and speed.
  assert.deepEqual(out, { none: ["7", [["1d6", "necrotic"]], 0, 0], rough: ["7 + 1", [["1d6 + 2", "necrotic"]], 0, 0], smooth: ["7", [["1d6", "necrotic"]], 1, 5], elemental: ["7", [["1d6 + @prof", "cold"]], 0, 0] });
});

test("Pure: which trait, which activities", () => {
  const d = feat(NAMES[0]), on = (...list) => { const x = feat(NAMES[0]); for (const e of x.effects) if (e.transfer) e.disabled = !list.includes(e.flags.jjk5e.ceTrait); return x; };
  assert.equal(chosenTrait(d), null);
  assert.equal(chosenTrait(on("smooth")), "smooth");
  assert.equal(chosenTrait(on("smooth", "rough")), null, "with two on, nobody has chosen");
  assert.equal(traitFits(on("rough"), "4QRGT4GbewQF1Xwt"), false);
  assert.equal(traitFits(on("smooth"), "4QRGT4GbewQF1Xwt"), true);
  assert.equal(traitFits(d, "ChooseCETrait001"), true);
  const rough = onlyTrait(feat(NAMES[0]), "rough");
  assert.deepEqual([rough.effects.map((e) => [e.name, e.disabled]), Object.keys(rough.system.activities)], [[["Trait: Rough", false]], ["ChooseCETrait001"]]);
});
