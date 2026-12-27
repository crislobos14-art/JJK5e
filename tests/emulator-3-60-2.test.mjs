// 3.60.2: a world that comes from an old version (the table was on 3.14.0). The module itself puts Cursed Strike on melee weapons, and its updater
// took that for something the table had added: those weapons kept the old automation without a word.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const both = (body) => { const a = run(body, true), b = run(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };
const OLD = `const old = (name) => { const d = structuredClone([...docs("class-features"), ...docs("equipment")].find(x => x.name === name && x.type === "weapon")); d.flags.jjk5e.rev = "old"; d.system.damage = { ...d.system.damage, base: { ...d.system.damage?.base, number: 9 } };
    const pack = docs("equipment").some(x => x._id === d._id) ? "jjk5e-equipment" : "jjk5e-class-features"; d._stats = { compendiumSource: "Compendium.jjk5e." + pack + ".Item." + d._id }; return d; };
  const STRIKE = "jjkCursedStrike1", state = (i) => [i.flags.jjk5e.rev !== "old", i.system.damage.base.number !== 9, !!i.toObject().system.activities[STRIKE], i.flags.jjk5e.ceCosts?.[STRIKE], i.flags.jjk5e.ceSteps?.[STRIKE], (i.flags.jjk5e.rawCEActivities ?? []).includes(STRIKE)];`;

test("A weapon with the module's own Cursed Strike is updated, and keeps Cursed Strike and its cost", { skip }, () => {
  const out = both(`${OLD} const a = addCharacter(w, { ce: 100, level: 8, items: ["Cursed Strike", old("Unarmed Strike (Scout)")] }), it = () => a.items.find(i => i.name === "Unarmed Strike (Scout)"); w.Hooks.callAll("createItem", it(), {}, w.game.user.id);
    await new Promise(r => setTimeout(r, 400)); await calm(10); const before = state(it()), n = await api.updateAutomation(a, { prompt: false }), after = state(it()); await new Promise(r => setTimeout(r, 400)); await calm(10); return [before, n, after, state(it()), await api.updateAutomation(a, { prompt: false })];`);
  assert.deepEqual(out, [[false, false, true, 1, 1, true], 1, [true, true, true, 1, 1, true], [true, true, true, 1, 1, true], 0]);
});

test("What the table added to a weapon still waits for an answer", { skip }, () => {
  const out = both(`${OLD} const d = old("Unarmed Strike (Scout)"); d.system.activities.TableAddedThis1 = { _id: "TableAddedThis1", type: "utility", name: "Ours" }; const a = addCharacter(w, { ce: 100, level: 8, items: ["Cursed Strike", d] }); await calm(40);
    return [await api.updateAutomation(a, { prompt: false }), !!a.items.find(i => i.name === "Unarmed Strike (Scout)").toObject().system.activities.TableAddedThis1];`);
  assert.deepEqual(out, [0, true]);
});
