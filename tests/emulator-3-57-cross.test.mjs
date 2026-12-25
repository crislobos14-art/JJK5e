// 3.57: features that meet in the same turn, and the undo of what the last audit added.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const TR = `const ce = x => ceOf(x)?.value ?? null, feat = (n) => structuredClone(["feats", "class-features", "equipment"].flatMap(p => docs(p)).find(d => d.name === n)), RC = ["Reverse Cursed Technique", "Cursed Technique Reversal"];
  const id = (a, item, i) => a.items.find(x => x.name === item).system.activities.get(i);
  const duel = async (technique, extra = [], o = {}) => { const [a, e] = kit(technique, extra.map(x => feat(x) ?? x), { level: 12, ...o }); await a.setFlag("jjk5e", "breakthroughs", 1); await calm(); await w.startCombat(a, e); await calm(); return [a, e]; };
  const tool = (name, grade) => ({ name, type: "weapon", flags: { jjk5e: { grade } }, system: { equipped: true, attuned: true, magicalBonus: 2, quantity: 1, properties: ["mgc"], type: { value: "martialM" }, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } } } });
  const look = (x) => [[...x.items].filter(i => /Sword|Receipt/.test(i.name)).map(i => [i.name, i.system.quantity ?? 1, i.system.magicalBonus ?? 0, i.flags.jjk5e?.toolWorn || 0, !!i.flags.jjk5e?.sealedTool, i.system.equipped ?? null, i.system.attuned ?? null]), names(x).filter(n => !/Conc/.test(n)), ce(x), hp(x)];
  /** What a use changed goes back whole: the sheets before it and after its undo are the same. */
  const there = async (a, e, fn) => { await calm(8); const before = JSON.stringify([look(a), look(e)]); await fn(); await calm(14); const during = JSON.stringify([look(a), look(e)]); await undo(cards(a).at(-1)); await calm(14); return [during !== before, JSON.stringify([look(a), look(e)]) === before]; };`;
const go = (body, midi = true) => run(`${TR}\n${body}`, midi);
const both = (body) => { const a = go(body, true), b = go(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

test("Undo gives back a worn tool, a sealed one with its attunement, receipts, the egg and the scores that changed places", { skip }, () => {
  const out = both(`const all = {}; { const [a, e] = await duel("Earth Manipulation", RC), [t] = await e.createEmbeddedDocuments("Item", [tool("Old Sword", "2nd Grade")]); await t.setFlag("jjk5e", "toolWorn", 4); w.foundryExtra.target(e); all.dust = await there(a, e, () => use(id(a, "Dustify", "Jkp96IkWbBmwVRmQ"), { jjkDust: t.uuid })); }
    { const [a, e] = await duel("Contractual Recreation", RC); all.write = await there(a, e, () => use(id(a, "Contractual Transformation", "4aCeVrqIFxKzqBSf"), { jjkReceipt: "Old car" })); await a.createEmbeddedDocuments("Item", [{ name: "Receipt: Key", type: "loot", system: { quantity: 1 }, flags: { jjk5e: { receipt: { size: "tiny", name: "Key" } } } }]); await w.game.combat.update({ round: 2, turn: 0 }); await calm();
      all.burn = await there(a, e, () => use(id(a, "Recreation", "WZmvtOueFwcHN2PQ"), { jjkPace: "action", jjkBurn: [...a.items].find(i => i.flags.jjk5e?.receipt).id })); }
    { const [a, e] = await duel("Disaster Vermin"); all.egg = await there(a, e, () => use(id(a, "Parthenogenesis", "53YDe0Ck0x7iSj6P"), { jjkDevoured: 2 })); }
    { const [a, e] = await duel("Cursed Transmutation", ["Additional Formulae"]); all.swap = await there(a, e, () => use(id(a, "Additional Formulae", "80J8JI5DclCqX99g"), { jjkSwap: "str.con" })); } return all;`);
  assert.deepEqual(out, { dust: [true, true], write: [true, true], burn: [true, true], egg: [true, true], swap: [true, true] });
  const sealed = go(`const [a, e] = await duel("Regalia", RC), [t] = await e.createEmbeddedDocuments("Item", [tool("Old Sword", "Special Grade")]); w.foundryExtra.target(e); return there(a, e, async () => { dice(1, 1, 1); await use(id(a, "Riches to Rags", "WM0j8F1YA0qCZcLT"), { jjkTool: t.uuid }); });`);
  assert.deepEqual(sealed, [true, true]);
});

test("Infinity does not stop the techniques of whoever has you inside an open domain", { skip }, () => {
  const out = go(`const seen = []; const one = async (domain) => { const [foe] = await duel("Shrine", [], { level: 18 }), [a] = kit("Limitless", [], { level: 11 }); await move(a, 1000, 1100); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Infinity", img: "x", duration: {} }]);
      if (domain) { const d = foe.items.find(i => i.flags.jjk5e?.domainActivity); await use(d.system.activities.get(d.flags.jjk5e.domainActivity)); await calm(20); seen.push(!!foe.flags.jjk5e.domainState?.open); }
      const at = [...foe.items.find(i => i.name === "Dismantle").system.activities.values()].find(x => x.type === "attack"); w.foundryExtra.target(a); const h = hp(a), R = w.context.Roll, evaluate = R.prototype.evaluate; R.prototype.evaluate = async function (...x) { const r = await evaluate.apply(this, x); if (/^1d6$/.test(this.formula)) Object.defineProperty(this, "total", { value: 6, configurable: true }); return r; };
      dice(20, 4, 4, 4, 4); try { await use(at); await calm(12); } finally { R.prototype.evaluate = evaluate; } return h - hp(a) > 0; }; return [await one(false), await one(true), seen];`);
  assert.deepEqual(out, [false, true, [true]]);
});
