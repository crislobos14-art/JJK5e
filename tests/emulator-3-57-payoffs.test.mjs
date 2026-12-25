// 3.57, last audit: the traits whose button only spent energy. What each one does now, with Midi-QOL and without it.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { doubledDice, blowAgainst, wornTool, toolGrade } from "../scripts/jjk5e-payoffs.mjs";
import { limitSpent, limitAdd } from "../scripts/jjk5e-limit-rules.mjs";

const TR = `const ce = x => ceOf(x).value, midiOn = !!w.context.game.modules.get("midi-qol").active;
  const feat = (n) => structuredClone(["feats", "class-features", "equipment"].flatMap(p => docs(p)).find(d => d.name === n));
  const text = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()).join(" | ");
  const RC = ["Reverse Cursed Technique", "Cursed Technique Reversal"];
  const duel = async (technique, extra = [], o = {}) => { const [a, e] = kit(technique, extra.map(x => feat(x) ?? x), { level: 12, ...o }); await a.setFlag("jjk5e", "breakthroughs", 1); await calm(); const foe = await arm(e); await w.startCombat(a, e); await calm(); return [a, e, foe]; };
  const id = (a, item, i) => a.items.find(x => x.name === item).system.activities.get(i);
  const strike = async (at, target, d20, dmg = 8) => { w.foundryExtra.target(target); dice(d20, dmg); await use(at); await calm(8);
    if (midiOn) return; dice(d20); await at.rollAttack({}, { configure: false }, {}); await calm(8); const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); await target.applyDamage([{ value: dmg, type: "slashing" }], { originatingMessage: c }); await calm(10); };
  const tool = (name, grade) => ({ name, type: "weapon", effects: [{ _id: "tooleffecttoole1", name: name + " boon", transfer: true, changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "+2" }] }], flags: { jjk5e: { grade } }, system: { equipped: true, attuned: true, magicalBonus: 2, properties: ["mgc"], type: { value: "martialM" }, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } },
    activities: { toolattacktoola1: { _id: "toolattacktoola1", type: "attack", name: "Hit", activation: { type: "action" }, attack: { ability: "str", type: { value: "melee", classification: "weapon" } } }, toolpowertoolpo1: { _id: "toolpowertoolpo1", type: "utility", name: "Power", activation: { type: "special" } } } } });
  const give = async (to, from, effectId) => { const data = from.effects.get(effectId).toObject(); delete data._id; const [made] = await to.createEmbeddedDocuments("ActiveEffect", [{ ...data, transfer: false, origin: from.uuid }]); await calm(10); return made; };
  const state = (i) => [i.system.magicalBonus ?? 0, i.system.attuned, [...i.system.properties].includes("mgc"), !!i.flags.jjk5e.sealedTool, [...i.effects][0].disabled];`;
const go = (body, midi = true) => run(`${TR}\n${body}`, midi);
/** The same scene with Midi-QOL and without it has to end the same way. */
const both = (body) => { const a = go(body, true), b = go(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

test("Pure rules: doubled dice, blows that nothing resists, worn tools and a limit that grows with the level", () => {
  assert.deepEqual(["2d6", "d8", "(@mod)d6", "((1 + floor(@x / 6)) + @scaling - 1)d12 + 3", "2d6 + 1d4 + @abilities.str.mod", "3"].map(doubledDice),
    ["4d6", "2d8", "(2 * (@mod))d6", "(2 * ((1 + floor(@x / 6)) + @scaling - 1))d12 + 3", "4d6 + 2d4 + @abilities.str.mod", "3"]);
  assert.deepEqual([{}, { resists: true }, { vulnerable: true }, { immune: true }].map((x) => blowAgainst(x)), ["double", "ignore", null, null]);
  assert.equal(blowAgainst({ immune: true }, 2), "soften");
  assert.deepEqual([1, 4, 5].map((n) => wornTool(2, n)), [{ bonus: 1, gone: false }, { bonus: -2, gone: false }, { bonus: -3, gone: true }]);
  assert.deepEqual([["weapon", "Special Grade"], ["equipment", "4th Grade"], ["loot", "1st Grade"], ["weapon", null]].map(([type, grade]) => toolGrade({ type, flags: { jjk5e: { grade } } })), [5, 1, 0, 0]);
  const now = { turn: "t1", round: "r1" }, once = limitAdd("QZslfH06BotZdDRL", "i", {}, now);
  assert.equal(limitSpent("QZslfH06BotZdDRL", "i", once, now, [], 10).length, 1);
  assert.equal(limitSpent("QZslfH06BotZdDRL", "i", once, now, [], 11).length, 0);
});

test("Unblockable Blows: past a resistance, double without one, once; Crippling Strikes makes an immunity a resistance", { skip }, () => {
  const out = both(`const [a, e] = await duel("Triple Core", ["Maximum: Crippling Strikes"]), b = await arm(a), hits = [];
    const one = async (traits, ready) => { await e.update({ "system.traits.dr.value": traits.dr ?? [], "system.traits.di.value": traits.di ?? [] }); if (ready > 0) await use(id(a, "First Core", "ttjyPQhLJHFeGaog")); if (ready > 1) await use(id(a, "Maximum: Crippling Strikes", "RJdhrmHu0fxhnrOW")); const h = hp(e); await strike(b, e, 18); hits.push(h - hp(e)); };
    await one({}, 0); const plain = hits[0]; await one({}, 1); await one({}, 0); await one({ dr: ["slashing"] }, 1); await one({ di: ["slashing"] }, 1); await one({ di: ["slashing"] }, 2);
    return { ratio: hits.map(n => n === Math.floor(plain / 2) ? "half" : n / plain), left: names(a), paid: 500 - ce(a) };`);
  assert.deepEqual(out, { ratio: [1, 2, 1, 1, 0, "half"], left: [], paid: 5 });
});

test("Chanting: the recited technique attacks with advantage and doubles its dice, once; losing the concentration loses its cost", { skip }, () => {
  const out = both(`const [a, e] = await duel("Shrine", ["Chanting"]), item = a.items.find(i => i.name === "Dismantle"), at = [...item.system.activities.values()].find(x => x.type === "attack"), chant = async () => { await use(id(a, "Chanting", "pzx16Gg2f6lpE7M4"), { jjkChant: { what: item.id + "." + at.id, option: "range" } }); await calm(10); };
    let rolls = []; w.Hooks.on("dnd5e.rollAttackV2", (r, d) => { if (d.subject?.id === at.id) rolls.push([r].flat()[0].formula.slice(0, 4)); }); const parts = []; w.Hooks.on("dnd5e.rollDamageV2", (r, d) => { if (d.subject?.id === at.id) parts.push(/2 \\* /.test([r].flat()[0].formula) || /^2d12/.test([r].flat()[0].formula)); });
    await chant(); const before = [names(a).sort(), 500 - ce(a)], refused = !(await use(at, { jjk5eMaximum: { itemId: item.id, activityId: at.id, benefit: "damage" } })); await w.game.combat.update({ round: 2, turn: 0 }); await calm();
    w.foundryExtra.target(e); dice(18, 15, 3, 3, 3); await use(at); await calm(12);
    if (!midiOn) { dice(18, 15); await at.rollAttack({}, { configure: false }, {}); await at.rollDamage({}, { configure: false }, {}); }
    const after = [names(a), a.flags.jjk5e.chanting?.released], spent = 500 - ce(a);
    await w.game.combat.update({ round: 3, turn: 0 }); await calm(); await chant(); await [...a.effects].find(x => x.statuses?.has?.("concentrating")).delete(); await calm(12);
    return { before, refused, rolls: rolls.slice(0, 1), dice: parts.slice(0, 1), after, spent, lost: 500 - ce(a) - spent, flag: a.flags.jjk5e.chanting ?? null, end: names(a) };`);
  assert.deepEqual(out, { before: [["Chanting", "Concentrating: Chanting"], 0], refused: true, rolls: ["2d20"], dice: [true], after: [[], true], spent: 1, lost: 1, flag: null, end: [] });
});

test("Sealed tools lose their bonus, effects and powers, and get them back; only Riches to Rags breaks the attunement", { skip }, () => {
  const out = both(`const [a, e] = await duel("Regalia", RC), [sword] = await e.createEmbeddedDocuments("Item", [tool("Old Sword", "2nd Grade")]); await a.setFlag("jjk5e", "toolPick", { target: e.uuid, item: sword.id });
    const one = await give(e, a.items.find(i => i.name === "Riches to Rags"), "S6tAfh4pCEBA75Vb"), sealed = state(sword), power = !!(await use(sword.system.activities.get("toolpowertoolpo1"))); await sword.update({ "system.attuned": true }); const kept = sword.system.attuned; await one.delete(); await calm(10); const back = state(sword);
    const [b] = await a.createEmbeddedDocuments("Item", docs("techniques").filter(d => ["Extinguishment", "Improved Extinguishment"].includes(d.name)).map(d => structuredClone(d))); await sword.update({ "system.attuned": true });
    const two = await give(e, a.items.find(i => i.name === "Extinguishment"), "l1Uf8HW2pTv90mtq"), shut = state(sword); await two.delete(); await calm(10); return { sealed, power, kept, back, shut, end: state(sword) };`);
  assert.deepEqual(out, { sealed: [0, false, false, true, true], power: false, kept: false, back: [2, false, true, false, false], shut: [0, true, false, true, true], end: [2, true, true, false, false] });
});

test("Riches to Rags: the grade of the tool makes the save harder", { skip }, () => {
  const out = go(`const [a, e] = await duel("Regalia", RC); const [t1, t2] = await e.createEmbeddedDocuments("Item", [tool("Old Sword", "2nd Grade"), { ...tool("Great Sword", "Special Grade"), effects: [] }]), seen = []; w.Hooks.on("dnd5e.postUseActivity", (x) => { if (x.id === "WM0j8F1YA0qCZcLT") seen.push(Number(x.save.dc.formula)); });
    w.foundryExtra.target(e); for (const [i, x] of [t2, t1].entries()) { await w.game.combat.update({ round: 2 + i, turn: 0 }); await calm(); dice(20); await use(id(a, "Riches to Rags", "WM0j8F1YA0qCZcLT"), { jjkTool: x.uuid }); await calm(10); } return seen[1] - seen[0];`);
  assert.equal(out, 4);
});

test("Dustify wears a tool down to its end, and stops at the grade it can affect; Weapon Breaker breaks the weapon that attacks", { skip }, () => {
  const out = both(`const [a, e] = await duel("Earth Manipulation", RC); const [t1, t2] = await e.createEmbeddedDocuments("Item", [tool("Old Sword", "2nd Grade"), { ...tool("Great Sword", "Special Grade"), effects: [] }]); w.foundryExtra.target(e); const seen = [];
    for (let i = 0; i < 5; i++) { await w.game.combat.update({ round: 2 + i, turn: 0 }); await calm(); await use(id(a, "Dustify", "Jkp96IkWbBmwVRmQ"), { jjkDust: t1.uuid }); await calm(10); seen.push([t1.flags.jjk5e.toolWorn, t1.system.quantity ?? 1]); }
    await w.game.combat.update({ round: 9, turn: 0 }); await calm(); await use(id(a, "Dustify", "Jkp96IkWbBmwVRmQ"), { jjkDust: t2.uuid }); await calm(10); return { seen, safe: t2.flags.jjk5e.toolWorn ?? 0, hits: !!(await use(t1.system.activities.get("toolattacktoola1"))) };`);
  assert.deepEqual(out, { seen: [[1, 1], [2, 1], [3, 1], [4, 1], [5, 0]], safe: 0, hits: false });
  const broken = go(`const [a, e, foe] = await duel("Ratio", ["Weapon Breaker"]); await arm(a); await strike(foe, a, 18, 5); const m = [...w.game.messages].filter(m => m.flags?.jjk5e?.moment?.options?.mO03FVBZbC4mtnDz).at(-1), box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); dice(1, 1, 1); box.querySelector('[data-jjk5e-react="mO03FVBZbC4mtnDz"]').click(); await calm(30); return [foe.item.system.quantity, foe.item.system.equipped];`);
  assert.deepEqual(broken, [0, false]);
});

test("Receipts: the object becomes one, Recreation burns it, and Quick Spender says how to pay", { skip }, () => {
  const out = both(`const [a, e] = await duel("Contractual Recreation", RC, { level: 18 }), papers = () => [...a.items].filter(i => i.flags.jjk5e?.receipt).map(i => i.name), turn = () => { const s = a.flags.jjk5e.turnState ?? {}; return [!!s.action, !!s.bonus]; };
    await use(id(a, "Contractual Transformation", "XmQ2fuxQMF1I5MeG"), { jjkReceipt: "Old key" }); await calm(10); const made = papers(), first = turn(); await w.game.combat.update({ round: 2, turn: 0 }); await calm();
    const c = ce(a), tiny = id(a, "Recreation", "WZmvtOueFwcHN2PQ"); await use(tiny, { jjkPace: "bonus" }); await calm(20); const burnt = papers(), second = turn(); await use(tiny, { jjkPace: "free" }); await calm(10); const third = turn(); return { made, first, burnt, second, third, paid: c - ce(a) };`);
  assert.deepEqual(out, { made: ["Receipt: Old key (Tiny)"], first: [false, true], burnt: [], second: [false, true], third: [false, true], paid: 4 });
});

test("Parthenogenesis: cheaper for what was devoured, and one new body after dying", { skip }, () => {
  const out = both(`const [a] = await duel("Disaster Vermin"), c = ce(a); await use(id(a, "Parthenogenesis", "53YDe0Ck0x7iSj6P"), { jjkDevoured: 3 }); await calm(8); const paid = c - ce(a), egg = names(a), early = !!(await use(id(a, "Parthenogenesis", "JjkEggBirth00001")));
    await a.update({ "system.attributes.hp.value": 0 }); await calm(); await a.update({ "system.attributes.death.failure": 3 }); await calm(12); const card = /egg/.test(text()); await use(id(a, "Parthenogenesis", "JjkEggBirth00001")); await calm(12);
    return { paid, egg, early, card, half: hp(a) === Math.floor(a.system.attributes.hp.max / 2), fails: a.system.attributes.death.failure, end: names(a), kept: ce(a) === c - paid };`);
  assert.deepEqual(out, { paid: 5, egg: ["Insect egg (AC 17, 24 HP)"], early: false, card: true, half: true, fails: 0, end: [], kept: true });
});

test("Sky Shape Improvement gives back what the area did to everybody", { skip }, () => {
  const out = both(`const [a, e] = await duel("Sky Manipulation"), f = addTarget(w, { name: "Friend", hp: 60, ac: 10 }); w.foundryExtra.placeToken(f, { x: 1000, y: 1100 });
    const [it] = await e.createEmbeddedDocuments("Item", [{ name: "Cone", type: "feat", flags: { jjk5e: { technique: "Shrine" } }, system: { activities: { blastblastblast1: { _id: "blastblastblast1", type: "save", name: "Cone", activation: { type: "action" }, save: { ability: ["dex"], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [{ number: 2, denomination: 6, types: ["fire"] }] }, target: { template: { type: "cone", size: "30", units: "ft" } } } } } }]);
    const h = [hp(a), hp(f)]; w.foundryExtra.target(a, f); dice(3, 3, 20, 2); await use(it.system.activities.get("blastblastblast1")); await calm(12);
    if (!midiOn) { const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); dice(20); await a.rollSavingThrow({ ability: "dex", target: 15 }, { configure: false }, { data: { system: { origin: c?.id } } }); await calm(10); await f.applyDamage([{ value: 6, type: "fire" }], { originatingMessage: c }); await a.applyDamage([{ value: 3, type: "fire" }], { originatingMessage: c }); await calm(10); }
    const hurt = [h[0] - hp(a), h[1] - hp(f)], m = [...w.game.messages].filter(m => m.flags?.jjk5e?.moment?.options?.["5EJNgzTlXThWRMQJ"]).at(-1), box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); box.querySelector('[data-jjk5e-react="5EJNgzTlXThWRMQJ"]').click(); await calm(30);
    return { hurt, end: [h[0] - hp(a), h[1] - hp(f)] };`);
  assert.deepEqual(out, { hurt: [3, 6], end: [0, 0] });
});

test("Joint Bankruptcy inside the domain, Entropy on Cosmic Genesis, Regression back to the start of the turn", { skip }, () => {
  const bank = both(`const [a, e] = await duel("Pachinko Fever", RC, { level: 18 }); const shut = !!(await use(id(a, "Joint Bankruptcy", "mnfOOOfbnyGxFTl6"))), dom = a.items.find(i => i.flags.jjk5e?.domainActivity); await use(dom.system.activities.get(dom.flags.jjk5e.domainActivity)); await calm(20);
    const pool = (x) => x.items.find(i => i.flags.jjk5e?.cePool); await e.createEmbeddedDocuments("Item", [{ name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "99", spent: 0 } } }]); await pool(a).update({ "system.uses.spent": 50 }); await calm(); const c = ce(a);
    await use(id(a, "Joint Bankruptcy", "mnfOOOfbnyGxFTl6"), { jjkBankrupt: { [tokenOf(a).id]: 1, [tokenOf(e).id]: 2 } }); await calm(12); await pool(e).update({ "system.uses.spent": 10 }); return { shut, won: ce(a) - c, lost: ce(e), fx: names(e) };`);
  assert.deepEqual(bank, { shut: false, won: 10, lost: 0, fx: ["No cursed energy recovery"] });
  const world = both(`const [a] = await duel("Vairocana", RC), of = () => [...a.effects].find(x => x.flags.jjk5e?.cosmicGenesisDuration), ent = (what, words) => use(id(a, "Entropy (Reversal)", "yEvqd8kYWry0gKIl"), { jjkEntropy: { what, text: words } });
    await use(id(a, "Cosmic Genesis (Reversal)", "V9CwF0Urv5nbWupG")); await calm(8); const was = of().toObject().duration.value; await ent("round"); await calm(8); await later(9000); await ent("rule", "No sound"); await calm(8); await later(9000); await ent("range"); await calm(8); return { more: of().toObject().duration.value - was, noted: of().flags.jjk5e.entropy };`);
  assert.deepEqual(world, { more: 1, noted: { range: 1, rules: ["No sound"] } });
  const back = both(`const [a, e] = await duel("Retrograde"), g = w.game.combat, turn = async (round, t) => { await g.update({ round, turn: t }); w.Hooks.callAll("updateCombat", g, { round, turn: t }, {}, "x"); await calm(8); }, at = () => [tokenOf(a).x, tokenOf(a).y];
    await turn(1, 1); await move(a, 1500, 1000); await turn(2, 0); await move(a, 1300, 1200); await use(id(a, "Regression", "3dGdrp5GCuYHtWE4")); await calm(8); const one = at(); await use(id(a, "Regression", "bpcHdus5VNsCbQCF")); await calm(8); return [one, at()];`);
  assert.deepEqual(back, [[1500, 1000], [1000, 1000]]);
});

test("Small ones: swapped scores, changed damage, the drink, the coated blade, the long medicine and another minute", { skip }, () => {
  const out = both(`const [a, e] = await duel("Cursed Transmutation", ["Additional Formulae", "Drink of Pugilism", "Cursed Soaked Kukri"]); await a.update({ "system.abilities.str.value": 18, "system.abilities.con.value": 12 }); const score = () => ["str", "dex", "con"].map(k => a.system.abilities[k].value), was = score();
    await use(id(a, "Additional Formulae", "80J8JI5DclCqX99g"), { jjkSwap: "str.con" }); await calm(8); const now = score(); await use(id(a, "Additional Formulae", "obJj6z1U5ZX9b5vc"), { jjkType: "cold" }); await calm(8); const typed = (await id(a, "Additional Formulae", "0QQdgQ8sgzHC1Ilm").rollDamage({}, { configure: false }, {})).map(r => r.options.type); await calm(5); const again = (await id(a, "Additional Formulae", "0QQdgQ8sgzHC1Ilm").rollDamage({}, { configure: false }, {})).map(r => r.options.type);
    await w.game.combat.update({ round: 2, turn: 0 }); await calm(); await use(id(a, "Drink of Pugilism", "ZP5vWvnFsmNRbp2l")); await calm(8); const [fist] = await a.createEmbeddedDocuments("Item", [{ name: "Unarmed Strike", type: "weapon", system: { equipped: true, type: { value: "natural" }, damage: { base: { number: 1, denomination: 4, types: ["bludgeoning"] } }, activities: { unarmedunarmedu1: { _id: "unarmedunarmedu1", type: "attack", activation: { type: "action" }, attack: { ability: "str", type: { value: "melee", classification: "unarmed" } } } } } }]);
    const punch = (await fist.system.activities.get("unarmedunarmedu1").rollDamage({}, { configure: false }, {})).map(r => r.options.type); await w.game.combat.update({ round: 3, turn: 0 }); await calm(); await use(id(a, "Cursed Soaked Kukri", "As7lZm9lkMf5mjZy")); await calm(8); const coat = names(a).filter(n => /Poisoned blade/.test(n)).length; await strike(id(a, "Cursed Soaked Kukri", "EeiuG34lzkVFTNaG"), e, 18, 5); await calm(10);
    return { was, now, typed, again, punch, coat, gone: names(a).filter(n => /Poisoned blade/.test(n)).length, card: [...w.game.messages].filter(m => /coated blade/.test(m.content ?? "")).length };`);
  assert.deepEqual(out, { was: [18, 16, 12], now: [12, 16, 18], typed: ["cold"], again: ["fire"], punch: ["bludgeoning", "necrotic"], coat: 1, gone: 0, card: 1 });
  const other = go(`const [a] = await duel("Pain Killer", ["Long Lasting Medicine"]); w.foundryExtra.target(a); await use(id(a, "Pain Killer", "2YF1OrneWFTeGyE4")); await calm(8); const fx = [...a.effects].find(x => x.name === "Pain Killer"), one = [fx.toObject().duration.value, fx.flags.jjk5e.stabilizes];
    const [b] = await duel("Inverse"); await use(id(b, "Inversion", "i2BRWdWmFvbiSpO7")); await calm(8); await use(id(b, "Inversion", "UWhXh7EE14xJwXs0")); await calm(8); return [one, [...b.effects].find(x => x.name === "Inverse").toObject().duration.value];`);
  assert.deepEqual(other, [[86400, true], 120]);
});
