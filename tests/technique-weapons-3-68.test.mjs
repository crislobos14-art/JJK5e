// 3.68: the weapons that techniques make are weapons of the inventory, and conventional weapons become semi-cursed tools (V.6, «Semi Cursed Tools»).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { bonusAt, raisedDice, weaponData } from "../scripts/jjk5e-conjured.mjs";
import { SEMI_GRADES, conventional, semiEffective, semiGrade, semiNeeds } from "../scripts/jjk5e-semi-tools.mjs";

const pack = (name) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url))).documents;
const techniques = pack("techniques"), feats = pack("feats"), named = (n) => [...techniques, ...feats].find((d) => d.name === n);
const MODES = [[true, false], [true, true], [false, false]];
const HELP = `const res = {}, made = (x) => [...x.items].find((i) => i.flags?.jjk5e?.conjured), dieOf = (i) => { const b = i?.system.damage?.base; return b?.denomination ? b.number + "d" + b.denomination : null; };
  const seen = (i) => i && [i.name, i.type, dieOf(i) ?? "AC " + i.system.armor?.value + "+" + i.system.armor?.magicalBonus, String(i.system.magicalBonus ?? ""), i.system.equipped];
  const strike = (x) => [...made(x).system.activities.values()].find((y) => y.type === "attack");
  // Chooses a shape by its name, in the cards or in the list.
  let offered = 0; const choose = (name) => w.foundryExtra.autoDialogs({ pick: (f) => { const list = f.querySelector('select[name="form"]'), all = list ? [...list.querySelectorAll("option")] : [...f.querySelectorAll('input[name="form"]')]; if (!all.length) return; offered = all.length; const it = all.find((o) => (list ? o.textContent : o.closest("label").textContent).trim().startsWith(name)); if (list) { list.value = it.value; for (const o of all) o.selected = o === it; } else for (const o of all) o.checked = o === it; } });
  const fill = (o) => w.foundryExtra.autoDialogs({ pick: (f) => { for (const [k, v] of Object.entries(o)) { const i = f.querySelector('[name="' + k + '"]'); if (i) i.value = String(v); } } });`;

test("Every weapon of a technique takes its numbers from the manual", () => {
  assert.deepEqual([1, 5, 6, 10, 11, 17, 18, 20].map((n) => bonusAt([[1, 1], [6, 2], [11, 3], [18, 4]], n)), [1, 1, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual([0, 1, 2, 3].map((n) => { const d = raisedDice({ number: 1, denomination: 8 }, n); return `${d.number}d${d.denomination}`; }), ["1d8", "1d10", "1d12", "2d8"]);
  const gavel = named("Judge’s Gavel"), forms = gavel.flags.jjk5e.conjures.forms;
  assert.deepEqual(forms.map((f) => { const { base } = f.system.damage; return [f.name, `${base.number}d${base.denomination}`, f.system.properties.join()]; }), [["Light hammer", "1d4", "lgt,thr"], ["Maul", "2d6", "hvy,two"], ["Pole hammer", "1d10", forms[2].system.properties.join()]]);
  assert.ok(forms[2].system.properties.includes("rch"));
  for (const form of forms) { const x = weaponData(gavel, { form }); assert.deepEqual([Object.keys(x.system.activities), x.flags.jjk5e.technique, x.flags.jjk5e.conjuredAs], [[form.strike], "Deadly Sentencing", "Judge’s Gavel"]); }
  const regalia = weaponData(named("Regalia"), { level: 11, form: { id: "k", name: "Longbow", data: { type: "weapon", system: { type: { value: "martialR" }, properties: ["amm", "hvy", "two"], damage: { base: { number: 1, denomination: 8, types: ["piercing"] } }, range: { value: 150, long: 600, units: "ft" }, activities: { a: { _id: "a", type: "attack", consumption: { targets: [{ type: "attribute" }] } }, b: { _id: "b", type: "utility" } } } } } });
  assert.deepEqual([regalia.name, regalia.system.magicalBonus, regalia.system.properties, Object.keys(regalia.system.activities), regalia.system.activities.a.consumption.targets], ["Regalia: Longbow", "3", ["hvy", "two", "mgc"], ["a"], []], "it creates its own ammunition");
  assert.equal(regalia.flags.jjk5e.technique, undefined, "hitting with a weapon of the list is not using a technique");
  // Whoever conjures one does it on the user: its effect would go to the target otherwise.
  for (const doc of [...techniques, ...feats].filter((d) => d.flags?.jjk5e?.conjures)) for (const a of Object.values(doc.system.activities)) if ((a.effects ?? []).some((e) => e._id === doc.flags.jjk5e.conjures.effect)) assert.equal(a.target?.affects?.type, "self", `${doc.name}: ${a.name}`);
});

test("Claws, staff, clock hand and ice are equipped weapons while they last", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} for (const [key, tech, item, form, extra] of [["claw", "Dark Claw", "Claw", "Form claw", []], ["staff", "G Warstaff", "Warstaff", "Summon", []], ["clock", null, "Maximum: Clock Hand", "Bonus Action", ["Maximum: Clock Hand"]]]) {
        const [a, e] = kit(tech, extra, { level: 11 }), ce = ceOf(a).value; await use(act(a, item, form)); await calm(12); const h = hp(e); dice(15); await use(strike(a)); await calm(); res[key] = [...seen(made(a)), ce - ceOf(a).value, hp(e) < h]; await made(a).delete(); await calm(8); res[key].push(names(a).length); }
      const [a, e] = kit(null, ["Iceshape"], { level: 11 }); choose("Greatsword"); await use(act(a, "Iceshape", "Ice weapon")); await calm(12); res.ice = seen(made(a)); res.offered = offered; return res;`, midi, player);
    assert.deepEqual(out, { claw: ["Claw", "weapon", "1d6", "", true, 1, midi, 0], staff: ["G Warstaff", "weapon", "1d4", "", true, 2, midi, 0], clock: ["Clock Hand", "weapon", "1d10", "", true, 5, midi, 0], ice: ["Ice weapon: Greatsword", "weapon", "2d6", "", true], offered: out.offered }, `${midi} ${player}`);
    assert.ok(out.offered > 30, "simple and martial weapons of V.6");
  }
});

test("The gavel is one weapon that changes its form and keeps what enhances it", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const [a, e] = kit("Deadly Sentencing", ["Gavel Improvements"], { level: 11 }), change = act(a, "Judge’s Gavel", "Change the form"); await use(change); res.early = [!!made(a), /in your hands/.test(String(w.notes.at(-1)))];
      choose("Pole hammer"); await use(act(a, "Judge’s Gavel", "Action (1 CE)")); await calm(12); res.pole = seen(made(a)); res.offered = offered; const id = made(a).id;
      await made(a).createEmbeddedDocuments("ActiveEffect", [{ name: "Cursed Enhancement +1", type: "enchantment", changes: [], flags: { jjk5e: { enhancedWeapon: true } } }]);
      choose("Maul"); await use(change); await calm(12); res.maul = seen(made(a)); res.kept = [made(a).id === id, [...made(a).effects].map((x) => x.name)]; res.foe = names(e);
      const [b] = kit("Deadly Sentencing", ["Tool Versatility"], { level: 11 }); choose("Greataxe"); await use(act(b, "Judge’s Gavel", "Action (1 CE)")); await calm(12); res.any = [seen(made(b)), offered > 10]; return res;`, midi, player);
    assert.deepEqual(out, { early: [false, true], pole: ["Judge’s Gavel: Pole hammer", "weapon", "1d10", "", true], offered: 3, maul: ["Judge’s Gavel: Maul", "weapon", "2d6", "", true], kept: [true, ["Cursed Enhancement +1"]], foe: [], any: [["Judge’s Gavel: Greataxe", "weapon", "1d12", "", true], true] }, `${midi} ${player}`);
  }
});

test("The bonus of the Regalia is on the Regalia alone, as blade, bow or shield; Blood Edge grows with the energy paid", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const [a, e] = kit("Regalia", ["Regalia Versatility"], { level: 11 }); await arm(a, "Old sword"); choose("Longsword"); await use(act(a, "Regalia", "Manifest")); await calm(12); res.blade = seen(made(a));
      res.elsewhere = [...a.effects].flatMap((x) => [...(x.system?.changes ?? x.changes ?? [])]).filter((c) => /mwak|rwak/.test(c.key)).length; res.shapes = [];
      for (const shape of ["Longbow", "Shield", "Longsword"]) { choose(shape); await use(act(a, "Regalia Versatility", "Change")); await calm(12); res.shapes.push(seen(made(a)).slice(0, 4)); }
      const [b] = kit("Blood Manipulation", ["Convergence"], { level: 11 }), edge = act(b, "Blood Techniques", "Blood Edge"); res.edge = []; choose("Longsword");
      for (const scaling of [0, 3]) { await use(edge, { scaling }); await calm(12); res.edge.push(dieOf(made(b))); await made(b).delete(); await calm(8); }
      await b.setFlag("jjk5e", "convergence", { n: 1, charges: 1, at: 1 }); await use(edge, { scaling: 2 }); await calm(12); res.edge.push(dieOf(made(b))); res.charge = b.getFlag("jjk5e", "convergence") ?? null; return res;`, midi, player);
    assert.deepEqual(out, { blade: ["Regalia: Longsword", "weapon", "1d8", "3", true], elsewhere: 0, shapes: [["Regalia: Longbow", "weapon", "1d8", "3"], ["Regalia: Shield", "equipment", "AC 2+3", ""], ["Regalia: Longsword", "weapon", "1d8", "3"]], edge: ["1d8", "1d12", "1d12"], charge: null }, `${midi} ${player}`);
  }
});

test("Semi-cursed tools follow the table of the manual", () => {
  assert.deepEqual(SEMI_GRADES.map((r) => [r.grade, r.ce, r.days, r.bonus]), [[4, 50, 50, 0], [3, 100, 100, 1], [2, 200, 150, 2], [1, 300, 300, 3]]);
  assert.deepEqual([0, 49, 50, 99, 100, 199, 200, 300].map((ce) => semiGrade({ ce })), [0, 0, 4, 4, 3, 3, 2, 1]);
  assert.deepEqual([49, 50, 100, 150, 300].map((days) => semiGrade({ days })), [0, 4, 3, 2, 1]);
  assert.deepEqual([semiNeeds({ ce: 25, days: 51 }, true), semiGrade({ ce: 25 }, true), semiGrade({ days: 75 }, true)], [{ ce: 13, days: 26 }, 4, 2], "Tool Makers: half, rounded up");
  const week = 604800;
  assert.deepEqual([[4, 1], [4, 1.01], [3, 2], [3, 2.01], [1, 4], [1, 4.01], [0, 9]].map(([g, weeks]) => semiEffective(g, 0, weeks * week)), [4, 0, 3, 4, 1, 2, 0], "a week, and one more for each grade above 4th");
  const katana = { type: "weapon", system: { type: { value: "martialM" }, properties: ["fin"] }, flags: {} };
  assert.equal(conventional(katana), true);
  for (const other of [{ ...katana, flags: { jjk5e: { conjured: "x" } } }, { ...katana, flags: { jjk5e: { grade: "4th Grade" } } }, { ...katana, system: { ...katana.system, properties: ["mgc"] } }, { ...katana, system: { ...katana.system, magicalBonus: "1" } }, { ...katana, system: { type: { value: "natural" } } }, { type: "equipment", system: {} }]) assert.equal(conventional(other), false);
});

test("A weapon counts the energy and the days, goes up a grade, weakens without energy and gives it all back when the use is undone", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const [a, e] = kit(null, ["Cursed Strike", "Cursed Imbuement", "Cursed Enhancement"], { level: 11 }); await arm(a, "Katana"); await calm(12); const it = () => [...a.items].find((i) => i.name === "Katana"), count = () => { const s = it().flags.jjk5e?.semi; return [s?.ce ?? 0, s?.days ?? 0, s?.grade ?? 0, [...it().effects].filter((x) => x.flags?.jjk5e?.semiTool).map((x) => x.name).join()]; }, swing = () => use(it().system.activities.get("swingswingswing1"));
      dice(...Array(20).fill(12)); await swing(); await use([...it().system.activities.values()].find((x) => x.name.startsWith("Cursed Strike")), { scaling: 1 }); await calm(); res.strike = count();
      const pay = ceOf(a).value; fill({ pour: 47 }); await api.openSemiTools(a); await calm(10); res.pour = [...count(), pay - ceOf(a).value];
      await later(600000); await use(act(a, "Cursed Imbuement", "Imbue")); await calm(10); res.fourth = count(); await undo(cards(a).at(-1)); await calm(10); res.undone = count();
      fill({ pour: 51 }); await api.openSemiTools(a); await calm(10); res.third = [...count(), it().system.magicalBonus, [...it().system.properties].includes("mgc")];
      await w.game.time.advance(604800 * 2 + 3600); await calm(10); res.hungry = count(); await use(act(a, "Cursed Imbuement", "Imbue")); await calm(10); res.fed = count();
      await use(act(a, "Cursed Enhancement", "Enhance")); await calm(10); await swing(); if (!w.game.modules.get("midi-qol")?.active) await it().system.activities.get("swingswingswing1").rollAttack({}, { configure: false }, {}); res.peace = count()[1]; await w.startCombat(a, e); for (let i = 0; i < 2; i++) { await swing(); if (!w.game.modules.get("midi-qol")?.active) await it().system.activities.get("swingswingswing1").rollAttack({}, { configure: false }, {}); } await calm(); res.day = count()[1];
      res.said = w.chat.filter((m) => /Katana is now a Semi Grade/.test((m.content ?? "").replace(/<[^>]+>/g, ""))).length; return res;`, midi, player);
    assert.deepEqual(out, { strike: [2, 0, 0, ""], pour: [49, 0, 0, "", 47], fourth: [50, 0, 4, "Semi Grade 4"], undone: [49, 0, 0, ""], third: [100, 0, 3, "Semi Grade 3", 1, true], hungry: [100, 0, 3, "Semi Grade 4"], fed: [101, 0, 3, "Semi Grade 3"], peace: 0, day: 1, said: 2 }, `${midi} ${player}`);
  }
});
