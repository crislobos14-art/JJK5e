// 3.57: the reaction engine. What can answer each moment, when it is offered, what it changes, and that nothing is offered twice.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { MOMENTS } from "../scripts/jjk5e-moments-data.mjs";
import { shortName, tilted, rowLimits } from "../scripts/jjk5e-reactions.mjs";

const docsOf = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents;
const PACKS = ["techniques", "feats", "class-features", "equipment", "races"];
const TR = `const ce = x => ceOf(x).value, scene = w.foundryExtra.scene, midiOn = !!w.context.game.modules.get("midi-qol").active;
  const feat = (n, t) => structuredClone(["feats", "class-features", "races", "equipment"].flatMap(p => docs(p)).find(d => d.name === n && (!t || d.flags.jjk5e.forTechniques?.[0] === t)));
  const text = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()).join(" | ");
  const moms = (a) => [...w.game.messages].filter(m => m.flags?.jjk5e?.moment && (!a || m.flags.jjk5e.moment.actor === a.uuid));
  const opts = (a) => moms(a).flatMap(m => Object.entries(m.flags.jjk5e.moment.options).map(([id, ev]) => ev.kind + ":" + id));
  const draw = (m) => { const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); return box; };
  const damageRows = (a) => { const m = moms(a).filter(m => /dmgreact|healreact/.test(m.content)).at(-1); return m ? [...draw(m).querySelectorAll("[data-jjk5e-dmgreact],[data-jjk5e-healreact]")] : []; };
  const react = async (id, a) => { const m = moms(a).filter(m => m.flags.jjk5e.moment.options[id]).at(-1); if (!m) return "none"; const b = draw(m).querySelector('[data-jjk5e-react="' + id + '"]'); if (b.disabled) return "off"; b.click(); await calm(25); return "used"; };
  const strike = async (at, target, d20, dmg = 5) => { w.foundryExtra.target(target); dice(d20, dmg); await use(at); await calm(8);
    if (midiOn) return; dice(d20); const r = [await at.rollAttack({}, { configure: false }, {})].flat()[0]; await calm(8);
    if (r.total >= target.system.attributes.ac.value) { const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); await target.applyDamage([{ value: dmg, type: "slashing" }], { originatingMessage: c }); await calm(10); } };
  const duel = async (technique, extra = [], o = {}) => { const [a, e] = kit(technique, extra.map(x => typeof x === "string" ? feat(x) ?? x : x), { level: 12, ...o }); await a.setFlag("jjk5e", "breakthroughs", 1); await calm(); const blade = await arm(e); await w.startCombat(a, e); await calm(); return [a, e, blade]; };
  const RC = ["Reverse Cursed Technique", "Cursed Technique Reversal"];
  const spell = async (e) => { const [it] = await e.createEmbeddedDocuments("Item", [{ name: "Blast", type: "feat", flags: { jjk5e: { technique: "Shrine", ceCosts: { blastblastblast1: 4 } } }, system: { activities: { blastblastblast1: { _id: "blastblastblast1", type: "save", name: "Blast", activation: { type: "action" }, save: { ability: ["dex"], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [{ number: 2, denomination: 6, types: ["fire"] }] }, target: { affects: { type: "creature", count: "1" } } } } } }]);
    await e.createEmbeddedDocuments("Item", [{ name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "99", spent: 0 } } }]); return it.system.activities.get("blastblastblast1"); };
  const cast = async (at, target, d20) => { w.foundryExtra.target(target); dice(...(midiOn ? [3, 3, d20] : [d20])); await use(at); await calm(10); if (midiOn) return; const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); dice(d20); await target.rollSavingThrow({ ability: "dex", target: 15 }, { configure: false }, { data: { system: { origin: c?.id } } }); await calm(12); };`;
const go = (body, midi = true, player = false) => run(`${TR}\n${body}`, midi, player);
/** The same scene with Midi-QOL and without it has to end the same way. */
const both = (body) => { const a = go(body, true), b = go(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

test("Pure rules: advantage and disadvantage on a die that is already on the table, and the name of a row", () => {
  const roll = (dice, natural, o = {}) => ({ dice, natural, ...o });
  assert.equal(tilted(roll([15], 15), -1, 4), 4);
  assert.equal(tilted(roll([15], 15), -1, 19), 15);
  assert.equal(tilted(roll([4, 17], 17, { advantage: true }), -1, 1), 4, "one cancels the other: the first die is the only one");
  assert.equal(tilted(roll([4, 17], 4, { disadvantage: true }), -1, 1), 4, "two disadvantages are one");
  assert.equal(tilted(roll([9], 9, { advantage: true, disadvantage: true }), -1, 1), 9, "they were already cancelled");
  assert.equal(tilted(roll([4], 4), 1, 12), 12);
  assert.deepEqual(["Reaction (2 CE): disadvantage on the attack", "Reaction (4 CE): Simple Domain", "Sky Shape (1 CE): +4 AC", "Reaction: +5 AC vs an attack"].map((x) => shortName(x, "Simple Domain")), ["disadvantage on the attack", "", "Sky Shape: +4 AC", "+5 AC vs an attack"]);
  assert.deepEqual(rowLimits({ on: ["aimed"], melee: true, feet: 10, sees: true }), ["melee", "sees", ["feet", { n: 10 }]]);
});

test("Every reaction of the module has its moment, or the reason why nobody is asked", () => {
  const known = new Set(["xn3NjuJcSAg2sDW9", "t3YJUoKTfGDcA66x", "sZQ9cxbXdyslRPl6", "JjkClashReact01b"]), all = PACKS.flatMap(docsOf), ids = new Set(), missing = [];
  for (const doc of all) for (const a of Object.values(doc.system.activities ?? {})) {
    ids.add(a._id);
    if (/^reaction/.test(a.activation?.type ?? "") && !MOMENTS[a._id] && doc.flags?.jjk5e?.damageReaction?.activity !== a._id && !known.has(a._id)) missing.push(`${doc.name}: ${a.name} (${a._id})`);
  }
  assert.deepEqual(missing, []);
  assert.deepEqual(Object.keys(MOMENTS).filter((id) => !ids.has(id)), [], "a row for an activity that does not exist");
  const effects = all.flatMap((d) => (d.effects ?? []).map((e) => e.name));
  for (const [id, rule] of Object.entries(MOMENTS)) for (const name of rule.during ?? []) assert.ok(effects.some((e) => e.startsWith(name)), `${id}: no effect is called ${name}`);
  const words = JSON.parse(fs.readFileSync(new URL("../lang/en.json", import.meta.url))).JJK5E.Moment, KINDS = ["aimed", "hit", "missed", "saving", "saved", "hurt", "down", "energy", "domain", "turn", "near", "teleport", "focus"];
  for (const [id, rule] of Object.entries(MOMENTS)) {
    assert.ok(!!rule.free !== !!rule.on, id);
    assert.ok((rule.on ?? []).every((k) => KINDS.includes(k)), id);
    for (const k of Object.keys(rule.then?.fails ?? rule.then ?? {})) assert.ok(words.Does[k], `${id}: ${k}`);
  }
});

test("What the manual lets you do without your reaction does not use it", () => {
  const act = (name, id) => PACKS.flatMap(docsOf).find((d) => d.system.activities?.[id] && d.name === name).system.activities[id].activation.type;
  for (const [name, id] of [["Comedy", "tpClhmu9pI4LbleE"], ["Deadly Miracle", "rhzI0aAS06f5UGNo"], ["Reactive Eye Movement", "5rA6Nn0tE6dkoFCV"], ["Deadpan", "Y4YJ3hjkkDPDMKRq"], ["Y-Axis Block", "kFSP0E0XaviUEKfl"], ["Core Reversal", "VYmTtxWPdiN9XqyP"], ["Maximum: Kirin’s Flames", "F5sEdjcffnNMW06B"], ["Domain Expansion: Medical Clinic", "A5Xa3C8jrRwuQgM6"]]) assert.equal(act(name, id), "special", name);
});

test("An attack: one card for the target with its defences, and the answer changes that attack", { skip }, () => {
  const out = both(`const [a, e, blade] = await duel("Sky Manipulation", ["Uncanny Endurance"]), full = hp(a), res = {};
    await strike(blade, a, 15, 9); res.lost = full - hp(a); res.cards = moms(a).length; res.offered = opts(a); res.rows = damageRows(a).length;
    res.used = await react("65BKEHCfUk8GGVuH", a); res.back = full - hp(a); res.ce = ce(a); res.late = damageRows(a).map(b => b.disabled); res.twice = await react("65BKEHCfUk8GGVuH", a);
    const answer = cards(a).at(-1), attack = cards(e).at(-1); res.chain = [answer.flags.jjk5e.answers?.root === attack.id, answer.flags.jjk5e.answers?.source === e.uuid]; await undo(answer); res.undone = [full - hp(a), ce(a)];
    return res;`);
  assert.deepEqual(out, { lost: 9, cards: 2, offered: ["aimed:65BKEHCfUk8GGVuH"], rows: 1, used: "used", back: 0, ce: 499, late: [true], twice: "off", chain: [true, true], undone: [9, 500] });
});

test("Disadvantage on an attack that is already rolled: a second die, and the effect does not wait for the next one", { skip }, () => {
  const out = both(`const res = {}; for (const [name, id, technique] of [["Protection", "Q3VAywokb6Bw2Ggu", null], ["Dazzling Glare", "DazzlingGlareDmg", "Dark and Light"], ["Cadence", "u8QnBvsioiOIFzqU", "Prayer Song"]]) {
      const [a, e, blade] = await duel(technique, [name]), b = name === "Protection" ? addCharacter(w, { name: "Ally", ce: 10, hp: 100 }) : a; if (b !== a) { w.foundryExtra.placeToken(b, { x: 1000, y: 1100 }); await calm(); }
      const full = hp(b); await strike(blade, b, 15, 9); const lost = full - hp(b); dice(2); res[name] = [lost, await react(id, a), full - hp(b), [...names(a), ...names(e)].filter(n => n.includes(name))]; await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); }
    return res;`);
  assert.deepEqual(out, { Protection: [9, "used", 0, []], "Dazzling Glare": [9, "used", 0, []], Cadence: [9, "used", 0, []] });
});

test("The defence of an ally: Interception reduces that hit, and its undo puts the damage back", { skip }, () => {
  const out = both(`const [a, e, blade] = await duel(null, ["Interception"]); const b = addCharacter(w, { name: "Ally", ce: 10, hp: 100 }); w.foundryExtra.placeToken(b, { x: 1000, y: 1100 }); await calm();
    const res = {}, full = hp(b); await strike(blade, b, 15, 9); res.unarmed = opts(a); await arm(a); await strike(blade, b, 15, 9); res.armed = opts(a); const h = hp(b); dice(4); res.used = await react("hhy10MoTQncE9Nuj", a); res.back = hp(b) - h;
    await undo(cards(a).at(-1)); res.undone = hp(b) - h; return res;`);
  assert.deepEqual(out, { unarmed: [], armed: ["hurt:hhy10MoTQncE9Nuj"], used: "used", back: 8, undone: 0 });
});

test("Reductions of the hit that calls them: Swift Dodge, Improved Cursed Energy Output, Leg Aegis, Blocking Blows and Gag dodge", { skip }, () => {
  const out = both(`const res = {}; const one = async (name, technique, extra, before) => { const [a, e, blade] = await duel(technique, extra); await before?.(a); const full = hp(a); await strike(blade, a, 15, 17); const rows = damageRows(a), b = rows.find(b => b.closest("li").querySelector("b").textContent === name); const spentBefore = a.getFlag("jjk5e", "reactionCycle252") ?? null;
      b?.click(); await calm(25); res[name] = [!!b, full - hp(a), a.system.attributes.hp.temp, (a.getFlag("jjk5e", "reactionCycle252") ?? null) !== null]; await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); };
    await one("Swift Dodge", null, ["Swift Dodge"]); await one("Improved Cursed Energy Output", null, ["Improved Cursed Energy Output"]);
    await one("Leg Aegis", "Missile Fist", RC); await one("Blocking Blows", "Triple Core", RC); await one("Gag dodge", "Comedian", [], async (a) => { await use(act(a, "Comedy", "")); });
    return res;`);
  assert.deepEqual(out["Swift Dodge"], [true, 0, 0, true]);
  assert.deepEqual(out["Improved Cursed Energy Output"], [true, 2, 0, true], "3 × 5");
  assert.deepEqual(out["Leg Aegis"], [true, 0, 83, true], "10 CE: 100 hit points of leg, of which 17 are gone");
  assert.deepEqual(out["Blocking Blows"], [true, 8, 0, false], "it does not use the reaction");
  assert.deepEqual(out["Gag dodge"], [true, 0, 0, false]);
});

test("Deadly Miracle answers only the hit that takes you down", { skip }, () => {
  const out = both(`const [a, e, blade] = await duel("Miracle", [], { level: 6 }); await a.items.find(i => i.name === "Little Miracles").update({ "system.uses.spent": 0 }); const names2 = () => damageRows(a).map(b => b.closest("li").querySelector("b").textContent);
    await strike(blade, a, 15, 9); const light = names2(); await a.update({ "system.attributes.hp.value": 10 }); await strike(blade, a, 15, 17); const down = [hp(a), names2()]; damageRows(a).at(names2().indexOf("Deadly Miracle")).click(); await calm(25); return [light, down, hp(a), a.items.find(i => i.name === "Little Miracles").system.uses.spent];`);
  assert.deepEqual(out, [["Blind Luck"], [0, ["Blind Luck", "Deadly Miracle"]], 10, 2]);
});

test("Saves: a bonus before or after the roll, Cursed Shield, and what has to be chosen before is not offered late", { skip }, () => {
  const out = both(`const res = {};
    { const [a, e] = await duel(null, ["Curse Enhanced Body"]), f = await spell(e); await cast(f, a, 11); res.ceb = [opts(a).includes("saving:P9Zs4Ivxat1VaafR"), await react("P9Zs4Ivxat1VaafR", a), names(a).length, /succeeds on the save/.test(text(3))]; await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); }
    { const [a, e] = await duel("Cursed Cannon", RC), f = await spell(e); await a.items.find(i => i.flags?.jjk5e?.cePool).update({ "system.uses.spent": 50 }); await cast(f, a, 4); const c = ce(a); dice(20); res.shield = [await react("qWHnHecd13R6ExwJ", a), ce(a) - c, /succeeds on the save/.test(text(3))]; await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); }
    { const [a, e] = await duel("Laplace’s Demon", []), f = await spell(e); await cast(f, a, 4); res.before = [opts(a).includes("saving:hSZWONcn4CVabFLO"), await react("hSZWONcn4CVabFLO", a)]; }
    return res;`);
  assert.deepEqual(out, { ceb: [true, "used", 0, true], shield: ["used", 4, true], before: [true, "off"] });
});

test("A save that a reaction asks for decides the attack: Shadow Ridge", { skip }, () => {
  const out = both(`const [a, e, blade] = await duel("Ten Shadows", [feat("Shadow User", "Ten Shadows")]), full = hp(a); await strike(blade, a, 15, 7); dice(...(midiOn ? [1, 3] : [3])); const r = await react("ob4aL0vEOTKn1k5C", a);
    if (!midiOn) { const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); dice(1, 3); await e.rollSavingThrow({ ability: "dex", target: 17 }, { configure: false }, { data: { system: { origin: c?.id } } }); await calm(15); }
    return [r, full - hp(a), names(e).filter(n => /disadvantage/.test(n))];`);
  assert.deepEqual(out, ["used", 0, []]);
});

test("Reactions that serve for Armor Class or for a save: Gradient and Celestial Raiment, only while they last", { skip }, () => {
  const out = go(`const res = {}, clean = async () => { await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); };
    { const [a, e, blade] = await duel("Esoteric Art", ["Gradient"]); const f = await spell(e), full = hp(a); await strike(blade, a, 15, 9); res.off = opts(a).length; await a.update({ "system.attributes.hp.value": full }); await use(act(a, "Gradient", "Action")); await strike(blade, a, 13, 9); const lost = full - hp(a); res.attack = [lost, await react("slXxfPKTSGzE5tG0", a), full - hp(a), names(a)]; await clean(); }
    { const [a, e] = await duel("Regalia", ["Celestial Raiment"]); await use([...a.items.find(i => i.name === "Regalia").system.activities.values()][0]); await use(act(a, "Celestial Raiment", "Bonus")); const f = await spell(e); await cast(f, a, 9); res.save = [opts(a), await react("N8hXRJgDV418EzcX", a), /succeeds on the save/.test(text(3)), names(a).sort()]; await a.effects.find(x => x.name === "Regalia").delete(); await calm(); res.gone = names(a); }
    return res;`);
  assert.deepEqual(out, { off: 0, attack: [9, "used", 0, ["Gradient (active)"]], save: [["saving:N8hXRJgDV418EzcX"], "used", true, ["Celestial Raiment", "Regalia"]], gone: [] });
});

test("Other moments: cursed energy, a creature that falls, a turn, movement and a domain", { skip }, () => {
  const out = go(`const res = {}, clean = async () => { await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); };
    { const [a, e] = await duel("Limitless", ["Sorcerer Killer"]); await arm(a); const f = await spell(e); w.foundryExtra.target(a); await use(f); await calm(10); const h = hp(e), o = opts(a).includes("energy:zUD30hjVLHPg5s75"); dice(15, 4); res.killer = [o, await react("zUD30hjVLHPg5s75", a), hp(e) < h]; await clean(); }
    { const [a, e] = await duel("Voracity"), m = await arm(a); await e.update({ "system.details.type.value": "cursedspirit", "system.details.type.subtype": "cursed spirit", "system.attributes.hp.value": 5 }); await strike(m, e, 18, 30); res.devour = opts(a); await clean(); }
    { const [a, e] = await duel("Fate"); w.foundryExtra.target(e); await use([...a.items.find(i => i.name === "Fate Manipulation").system.activities.values()][0]); await w.game.combat.next(); await calm(12); res.fate = opts(a); await clean(); }
    { const [a, e] = await duel(null, ["Tactical Retreat"]); await move(e, 1200, 1000); const away = opts(a).length; await move(e, 1100, 1000); res.near = [away, opts(a)]; await move(e, 1100, 1100); res.stays = opts(a).length; await clean(); }
    { const [a, e] = await duel(null, ["Hollow Wicker Basket", "Simple Domain"]); const foe = addCharacter(w, { name: "Foe", ce: 300, hp: 200, level: 15, items: docs("techniques").filter(d => d.flags.jjk5e.technique === "Shrine"), flags: { jjk5e: { technique: "Shrine" } } }); w.foundryExtra.placeToken(foe, { x: 1300, y: 1000, disposition: -1 }); await w.game.combat.end(); await w.startCombat(foe, a); await calm();
      const it = foe.items.find(i => /^Domain Expansion/.test(i.name)); await use(it.system.activities.get(it.flags.jjk5e.domainActivity)); await calm(40); res.domain = opts(a).sort(); }
    return res;`);
  assert.deepEqual(out, { killer: [true, "used", true], devour: ["down:nCXaUY7ZzL3xGLo4"], fate: ["turn:LBVlO7eNrfULztpx"], near: [0, ["near:8xTVg1O2sqf620HO"]], stays: 1, domain: ["domain:XOSfycPUVPyc96rl", "domain:tHOSbbzwvdYegJ6X"] });
});

test("Rolls that somebody can repeat or change: Reversion, Caesura, Miraculous Outcome and the Cursed Fog", { skip }, () => {
  const out = go(`const res = {}, clean = async () => { await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); };
    { const [a, e, blade] = await duel("Retrograde"), m = await arm(a), full = hp(a); await strike(m, e, 2); res.own = opts(a).sort(); await strike(blade, a, 15, 9); dice(2); res.reversion = [await react("pZKg6UrTUuDaEMX6", a), full - hp(a)]; await clean(); }
    { const [a, e, blade] = await duel("Prayer Song"); await strike(blade, a, 16, 9); const still = opts(a).length; await use([...a.items.find(i => i.name === "Prayer").system.activities.values()][0]); await strike(blade, a, 16, 9); res.caesura = [still, opts(a)]; await clean(); }
    { const [a, e] = await duel("Miracle"); await a.items.find(i => i.name === "Little Miracles").update({ "system.uses.spent": 0 }); const m = await arm(a); await strike(m, e, 4); res.miracle = opts(a); await strike(m, e, 18); res.success = opts(a).length; await clean(); }
    { const [a, e, blade] = await duel("Starlight Symphony"), full = hp(a), fog = a.items.find(i => i.name === "Cursed Fog"); await strike(blade, a, 15, 9); res.clear = opts(a); await a.update({ "system.attributes.hp.value": full }); w.foundryExtra.target(e); await use([...fog.system.activities.values()][0]); await calm(20); await strike(blade, a, 15, 9); dice(2); res.fog = [opts(a), await react("o85XZjwW0XVmbNRR", a), full - hp(a)]; }
    return res;`);
  assert.deepEqual(out, { own: ["missed:lzbo6ZrJFbpS0kof", "missed:pZKg6UrTUuDaEMX6"], reversion: ["used", 0], caesura: [0, ["hit:GyzMO0Gq5npdBKci"]], miracle: ["missed:4aEwGySubtb2WGSz"], success: 1, clear: [], fog: [["hit:o85XZjwW0XVmbNRR"], "used", 0] });
});

test("Nobody is offered what cannot be done: spent reaction, no energy, too far, blinded, or the wrong attack", { skip }, () => {
  const out = both(`const res = {}, clean = async () => { await w.game.combat.end(); for (const t of [...scene.tokens]) await t.delete(); };
    { const [a, e, blade] = await duel("Sky Manipulation", []); await strike(blade, a, 15, 5); await react("65BKEHCfUk8GGVuH", a); const n = moms(a).length; await strike(blade, a, 15, 5); res.spent = moms(a).length - n; await clean(); }
    { const [a, e, blade] = await duel("Sky Manipulation", [], { ce: 0 }); await strike(blade, a, 15, 5); res.poor = opts(a); await clean(); }
    { const [a, e, blade] = await duel("Dark and Light", ["Dazzling Glare"]); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Blinded", statuses: ["blinded"] }]); await calm(); await strike(blade, a, 15, 5); res.blind = opts(a); await clean(); }
    { const [a, e] = await duel(null, ["Defensive Surge"]); const bow = await arm(e, "Bow", "martialR"); await strike(bow, a, 15, 5); res.ranged = opts(a); await clean(); }
    { const [a, e, blade] = await duel(null, ["Protection"]); const b = addCharacter(w, { name: "Ally", ce: 10, hp: 100 }); w.foundryExtra.placeToken(b, { x: 1000, y: 1600 }); await calm(); await strike(blade, b, 15, 5); res.far = opts(a); }
    return res;`);
  assert.deepEqual(out, { spent: 0, poor: [], blind: [], ranged: [], far: [] });
});

test("There is no timer: an offer waits until the next turn of its owner, and is gone with the use that called it", { skip }, () => {
  const out = both(`const res = {}, off = (a, id) => { const m = moms(a).filter(m => m.flags.jjk5e.moment.options[id]).at(-1); return draw(m).querySelector('[data-jjk5e-react="' + id + '"]').disabled; }, ID = "65BKEHCfUk8GGVuH";
    const [a, e, blade] = await duel("Sky Manipulation", []); await w.game.combat.next(); await strike(blade, a, 15, 5); res.now = off(a, ID); await later(600000); res.hour = off(a, ID); await w.game.combat.next(); await calm(); res.turn = off(a, ID);
    await w.game.combat.next(); await strike(blade, a, 15, 5); res.again = off(a, ID); await undo(cards(e).at(-1)); res.undone = off(a, ID); return res;`);
  assert.deepEqual(out, { now: false, hour: false, turn: true, again: false, undone: true });
});

test("Midi-QOL is not asked for what the module offers, and keeps what is not of the module", { skip }, () => {
  const out = go(`const [a] = await duel("Voracity", ["Defensive Duelist", "Uncanny Endurance"]); const all = [...a.items].flatMap(i => [...(i.system.activities?.values?.() ?? [])]).filter(x => /^reaction/.test(x.activation?.type)); const own = { id: "shieldshieldshie", uuid: "x", activation: { type: "reaction" }, item: { name: "Shield", flags: {} } };
    const list = [...all, own], refs = list.map(x => x.uuid); w.Hooks.callAll("midi-qol.ReactionFilter", list, {}, "reaction", refs); const kept = list.map(x => x.item.name); await w.game.settings.set("jjk5e", "reactionOffers", false); const second = [...all, own]; w.Hooks.callAll("midi-qol.ReactionFilter", second, {}, "reaction", second.map(x => x.uuid)); return [kept, second.some(x => x.item.name === "Defensive Duelist"), second.some(x => x.item.name === "Uncanny Endurance")];`);
  assert.deepEqual(out, [["Shield"], true, false]);
});

test("The table can listen to every moment, without numbers of the sheet", { skip }, () => {
  const out = go(`const seen = []; w.Hooks.on("jjk5e.moment", (m) => seen.push(m)); const [a, e, blade] = await duel("Sky Manipulation", ["Simple Domain"]); await strike(blade, a, 20, 5); await a.applyDamage([{ value: 3, type: "healing" }]); await calm(); await move(e, 1200, 1000, { teleport: true }); await w.game.combat.next(); await calm();
    const kinds = [...new Set(seen.map(m => m.kind))], keys = [...new Set(seen.flatMap(m => Object.keys(m)))].sort(); return [["aimed", "hit", "hurt", "teleport"].filter(k => !kinds.includes(k)), seen.find(m => m.kind === "hit")?.critical, keys];`);
  assert.deepEqual(out, [[], true, ["activity", "critical", "kind", "root", "source", "subject"]]);
});

test("Several users: the card of a player goes to that player and the GM, and one click counts", { skip }, () => {
  const out = go(`const [a, e, blade] = await duel("Sky Manipulation", []); await strike(blade, a, 15, 5); const m = moms(a).at(-1), box = draw(m), other = draw(m), full = hp(a); if (!m) return "no card";
    const pick = (b) => b.querySelector("[data-jjk5e-react]"); pick(box).click(); pick(other).click(); await calm(30); return [m.whisper.length > 0, 500 - ce(a), hp(a) - full, cards(a).length];`, true, true);
  assert.deepEqual(out, [true, 1, 5, 1]);
});

test("The window gathers what is left, and ignoring takes it away without spending anything", { skip }, () => {
  const out = go(`const [a, e, blade] = await duel("Sky Manipulation", []); await strike(blade, a, 15, 5); const left = api.reactions.pending().length; const box = draw(moms(a).at(-1)); box.querySelector("[data-jjk5e-ignore]").click(); await calm(12); const b = draw(moms(a).at(-1)).querySelector("[data-jjk5e-react]"); return [left, api.reactions.pending().length, b.disabled, ce(a)];`);
  assert.deepEqual(out, [1, 0, true, 500]);
});

test("With the offers off, only the reductions of a hit are asked, as before", { skip }, () => {
  const out = both(`await w.game.settings.set("jjk5e", "reactionOffers", false); const [a, e, blade] = await duel("Sky Manipulation", ["Uncanny Endurance"]); await strike(blade, a, 15, 5); return [opts(a), damageRows(a).length];`);
  assert.deepEqual(out, [[], 1]);
});
