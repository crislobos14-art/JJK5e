// 3.53: rolls that change after they were made and attacks that a moment opens, in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hpAfterLoss } from "../scripts/jjk5e-rewind.mjs";
import { attackResult, savedLoss, failedLoss, scaledLoss } from "../scripts/jjk5e-corrections.mjs";
import { crossing, distanceToPath } from "../scripts/jjk5e-openings.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true, player = false) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const w = await createWorld({ profile: "v14", midi: ${midi}${player ? ', user: "player", gmClient: true' : ""} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); };
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await calm(); return r; };
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, hp: 200, items: [...extra, ...docs("techniques").filter(d => technique && d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 900, ac: 13 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const names = a => [...a.effects].map(e => e.name), hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
    const move = async (x, px, py, options = {}) => { await tokenOf(x).update({ x: px, y: py }, options); await calm(); };
    const blade = (name = "Blade", type = "martialM", denomination = 8) => ({ name, type: "weapon", system: { equipped: true, type: { value: type }, properties: [], damage: { base: { number: 1, denomination, types: ["slashing"] } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "action" }, attack: { ability: "", bonus: "", flat: false, type: { value: /R$/.test(type) ? "ranged" : "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] }, target: { affects: { type: "creature", count: "1" } } } } } });
    const arm = async (x, ...a) => { const [i] = await x.createEmbeddedDocuments("Item", [blade(...a)]); return i.system.activities.get("swingswingswing1"); };
    /** Draws a chat card and presses one of its buttons. */
    const press = async (selector, back = 1) => { const m = [...w.game.messages].filter(x => (x.content ?? "").includes(selector)).at(-back); if (!m) return false; const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); const b = box.querySelector("[" + selector + "]"); if (b.disabled) return "off"; b.click(); await calm(12); return true; };
    const dice = (...n) => { w.dice.length = 0; w.dice.push(...n); };
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}
export { run };

test("A new result: hits, criticals, saves and shares of damage", () => {
  assert.deepEqual(attackResult(15, 10, 15), { hit: true, crit: false });
  assert.deepEqual(attackResult(30, 1, 15), { hit: false, crit: false });
  assert.deepEqual(attackResult(5, 19, 25, 19), { hit: true, crit: true });
  assert.deepEqual(attackResult(12, null, 15), { hit: false, crit: false });
  assert.deepEqual([savedLoss(9, "half"), savedLoss(9, "none"), savedLoss(9, "full")], [4, 0, 9]);
  assert.deepEqual([failedLoss(4, 9), failedLoss(4, undefined), failedLoss(4, 30)], [9, 8, 8]);
  assert.deepEqual([scaledLoss(5, 10, 20), scaledLoss(7, 0, 3), scaledLoss(10, 10, 4)], [10, 7, 4]);
  assert.deepEqual(hpAfterLoss({ value: 20, temp: 5, tempmax: 0 }, 8), { value: 17, temp: 0, tempmax: 0 });
});

test("The edge of a circle: in, out, through, and a teleport that goes through nothing", () => {
  const c = { x: 0, y: 0 };
  assert.equal(crossing(c, 10, { x: -20, y: 0 }, { x: 0, y: 5 }), "enter");
  assert.equal(crossing(c, 10, { x: 0, y: 5 }, { x: 30, y: 0 }), "leave");
  assert.equal(crossing(c, 10, { x: -20, y: 0 }, { x: 20, y: 0 }), "enter");
  assert.equal(crossing(c, 10, { x: -20, y: 0 }, { x: 20, y: 0 }, true), null);
  assert.equal(crossing(c, 10, { x: 1, y: 0 }, { x: 5, y: 0 }), null);
  assert.equal(crossing(c, 10, { x: -20, y: 30 }, { x: 20, y: 30 }), null);
  assert.equal(distanceToPath({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 }), 3);
});

test("What a repeated roll changes: circuits, steps of the turn, class dice, bombs and corpses", async () => {
  const C = await import("../scripts/jjk5e-circuits.mjs"), Q = await import("../scripts/jjk5e-quicken.mjs"), K = await import("../scripts/jjk5e-crafts.mjs"), T = await import("../scripts/jjk5e-technique-rules.mjs"), F = await import("../scripts/jjk5e-table-rules.mjs");
  assert.deepEqual([1, 3, 6, 11].map((n) => C.circuitCap(n)), [1, 2, 3, 4]);
  assert.equal(C.circuitCap(11, true), 8);
  // «Spending 2 CE on Cursed Strike counts as 4 CE», 6 at 6th level; never above the limit of the feature.
  assert.equal(C.countedSteps({ base: 1, step: 1, steps: 1, spent: 2, per: 2 }), 3);
  assert.equal(C.countedSteps({ base: 1, step: 1, steps: 1, spent: 2, per: 3 }), 5);
  assert.equal(C.countedSteps({ base: 1, step: 1, steps: 1, spent: 2, per: 5, max: 4 }), 4);
  assert.equal(C.countedSteps({ base: 3, step: 0, steps: 0, spent: 3, per: 2 }), 0);
  assert.deepEqual(["full", "action", "bonus", "reaction"].map((k) => Q.lowered(k, ["full", "action", "bonus"])), ["action", "bonus", "reaction", null]);
  assert.equal(Q.lowered("reaction", ["reaction"]), "special");
  assert.equal(Q.withClassDie("1d4 + 2", { faces: 10 }), "1d10 + 2");
  assert.equal(Q.withClassDie("1d12", { faces: 10 }), "1d12");
  assert.equal(Q.withClassDie("2d6", { faces: 12 }), "2d6");
  assert.deepEqual([K.fuse(true), K.fuse(false), K.trackingFeet(4)], [2, 1, 700]);
  assert.deepEqual([T.corpseDays(5, 6), T.corpseDays(5, 11), T.corpseDays(5, 18)], [5, 10, 15]);
  assert.equal(T.baseForm({ system: { activities: { a: { consumption: { scaling: { allowed: true, max: "@prof" } } } } } }).system.activities.a.consumption.scaling.max, "1");
  const push = (bodies) => F.forcedPath({ from: { x: 1, y: 0 }, origin: { x: 0, y: 0 }, squares: 4, bodies, occupied: (c) => c.x === 3 });
  assert.deepEqual([push(true).moved, push(true).hit, push(false).moved, push(false).hit], [1, true, 4, false]);
});

const STRIKE = `const midi = !!w.game.modules.get("midi-qol")?.active;
  /** An attack that hits and whose damage is applied, with Midi or from its card. */
  const strike = async (sw, target, d20, ...dmg) => { w.foundryExtra.target(target); if (midi) { dice(d20, ...dmg); await use(sw); return; } await use(sw); dice(d20); await sw.rollAttack({}, { configure: false }, {}); await calm(); const card = [...w.game.messages].reverse().find(m => m.flags?.jjk5e?.use); if (!dmg.length) return; dice(...dmg); const r = await sw.rollDamage({}, { configure: false }, { data: { "flags.dnd5e.originatingMessage": card.id } }); await target.applyDamage(r.map(x => ({ value: x.total, type: x.options.type })), { originatingMessage: card }); await calm(); };
  const blast = async x => { const [i] = await x.createEmbeddedDocuments("Item", [{ name: "Blast", type: "feat", system: { activities: { blastblastblast1: { _id: "blastblastblast1", type: "save", name: "Blast", activation: { type: "action" }, save: { ability: ["dex"], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [{ number: 2, denomination: 6, types: ["fire"] }] }, effects: [{ _id: "burnburnburnburn", onSave: false }], target: { affects: { type: "creature", count: "1" } } } } }, effects: [{ _id: "burnburnburnburn", name: "Burning", transfer: false }] }]); return i.system.activities.get("blastblastblast1"); };
  const cast = async (x, to, ...rolls) => { w.foundryExtra.target(to); if (midi) { dice(...rolls); return use(x); } await use(x); const card = [...w.game.messages].reverse().find(m => m.flags?.jjk5e?.use); dice(rolls[2]); await to.rollSavingThrow({ ability: "dex", target: 15 }, { configure: false }, { data: { "flags.dnd5e.originatingMessage": card.id } }); await calm(); dice(rolls[0], rolls[1]); await x.rollDamage({}, { configure: false }, {}); await to.applyDamage([{ value: rolls[0] + rolls[1], type: "fire" }], { originatingMessage: card }); await to.createEmbeddedDocuments("ActiveEffect", [{ name: "Burning", origin: x.item.uuid }]); await calm(); };\n`;
const MODES = [["Midi", true, false], ["no Midi", false, false], ["player", true, true]];

for (const [label, midi, player] of MODES) test(`A repeated attack, save or damage gives back what the first one did (${label})`, { skip }, () => {
  const out = run(STRIKE + `const res = {};
    { const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(e); await strike(sw, a, 15, 8); const h1 = hp(a); dice(2); await use(act(a, "Reversion", "Reversion (1 CE)")); res.attack = [h1, hp(a)]; }
    { const [a, e] = kit("Retrograde", undefined, { level: 6 }), bl = await blast(e); await cast(bl, a, 6, 5, 2); const one = [hp(a), names(a)]; dice(19); await use(act(a, "Reversion", "Reversion (1 CE)")); const two = [hp(a), names(a)]; dice(1); await use(act(a, "Enhanced Reversion", "Reversion without")); res.save = [one, two, [hp(a), names(a)]]; }
    { const [a, e] = kit("Prayer Song", undefined, { level: 6 }), sw = await arm(e); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Prayer" }]); await strike(sw, a, 15, 8); const h1 = hp(a); dice(2); await use(act(a, "Caesura", "Caesura")); res.damage = [h1, hp(a)]; }
    { const [a, e] = kit("Ratio", undefined, { level: 6 }), sw = await arm(a), h0 = hp(e), r = act(a, "Ratio", "Ratio roll"); await strike(sw, e, 15, 5); const h1 = hp(e); await use(r); w.Hooks.callAll("dnd5e.rollFormulaV2", [{ total: 3, dice: [{ faces: 10, results: [{ result: 3, active: true }] }] }], { subject: r }); await calm(); const h2 = hp(e); dice(6, 6); const pressed = await press("data-jjk5e-redamage"); res.ratio = [h0 - h1, h0 - h2, pressed, h0 - hp(e)]; }
    return res;`, midi, player);
  assert.deepEqual(out.attack, [142, 150]);
  assert.deepEqual(out.save, [[139, ["Burning"]], [145, []], [139, ["Burning"]]]);
  assert.deepEqual(out.damage, [142, 148]);
  // A critical on two more dice; without Midi the table applies the card.
  assert.deepEqual(out.ratio, [8, 0, true, midi ? 15 : 0]);
});

test("Undoing the use that repeated a roll puts the first result back, and the attack can still be undone", { skip }, () => {
  const out = run(STRIKE + `const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(e), R = w.game.modules.get("jjk5e").api.rewind; await strike(sw, a, 15, 8);
    dice(2); await use(act(a, "Reversion", "Reversion (1 CE)")); const at = [hp(a)]; const undo = async who => { const c = [...w.game.messages].reverse().find(m => m.flags?.jjk5e?.use?.actor === who.uuid && !m.flags.jjk5e.undone); await R.apply(c.id, R.lines(c.id).filter(l => l.sure).map(l => l.key)); await calm(); at.push(hp(a)); };
    await undo(a); await undo(e); return at;`);
  assert.deepEqual(out, [150, 142, 150]);
});

for (const [label, midi, player] of MODES) test(`Sky Shape turns the attack it answers into a miss, holds the limb and sends the shot back (${label})`, { skip }, () => {
  const out = run(STRIKE + `const res = {}, [a, e] = kit("Sky Manipulation", undefined, { level: 1 }), sw = await arm(e), bow = await arm(e, "Bow", "martialR"), ac = a.system.attributes.ac.value, shape = () => use(act(a, "Sky Shape", "Sky Shape (1 CE)"));
    await strike(sw, a, ac - sw.attackBonus + 1, 8); const h1 = hp(a); w.foundryExtra.target(e); await shape(); res.melee = [h1, hp(a), names(e)];
    for (const x of [...a.effects]) await x.delete(); await strike(bow, a, ac - bow.attackBonus + 1, 8); await shape(); const h = hp(e); dice(18, 6); res.ranged = [hp(a), await press("data-jjk5e-opening"), h - hp(e)];
    for (const x of [...a.effects]) await x.delete(); await strike(sw, a, 19, 8); const h2 = hp(a); await shape(); res.high = [h2, hp(a)];
    const f = addTarget(w, { name: "Friend", hp: 50 }); w.foundryExtra.placeToken(f, { x: 1000, y: 900 }); w.foundryExtra.target(f); const ally = act(a, "Sky Shape", "Sky Shape while"); const no = !!await use(ally); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Dodge" }]); res.ally = [no, !!await use(ally)]; return res;`, midi, player);
  assert.deepEqual(out.melee, [142, 150, ["Limb stuck in the sky"]]);
  assert.deepEqual(out.ranged, [150, true, midi ? 6 : 0]);
  assert.deepEqual(out.high, [142, 142]);
  assert.deepEqual(out.ally, [false, true]);
});

for (const [label, midi, player] of MODES) test(`Crossing a Simple Domain, Falling Blossom Emotion and the 60 ft of Perfect Shadow Style (${label})`, { skip }, () => {
  const out = run(STRIKE + `const res = {}, offers = () => [...w.game.messages].filter(m => m.flags?.jjk5e?.opening).length;
    { const [a, e] = kit("New Shadow Style", ["Instantaneous Attack", "Batto Sword Draw", "Simple Domain"], { level: 18 }), sw = await arm(a); await use(act(a, "New Shadow Style: Simple Domain", "Simple Domain")); const h = hp(e);
      await move(e, 1600, 1000, { jjk5eForcedMove: true }); res.pushed = offers(); await move(e, 1100, 1000, { jjk5eForcedMove: true });
      await move(e, 1600, 1000); dice(18, 5); res.leaves = [offers(), await press("data-jjk5e-opening"), h - hp(e), await press("data-jjk5e-opening")];
      await move(e, 1100, 1000); res.enters = [offers(), await press("data-jjk5e-opening")];
      await move(a, 1000, 1100); res.moves = names(a); await move(e, 1600, 1100, { jjk5eForcedMove: true }); const h2 = hp(e); dice(18, 5, 18, 5); await use(act(a, "Perfect Shadow Style", "Extend")); res.far = [names(a), h2 - hp(e), a.items.find(i => i.name === "Perfect Shadow Style").system.uses.spent]; }
    { const [a, e] = kit(null, ["Falling Blossom Emotion"], { level: 11 }), sw = await arm(a), es = await arm(e); await use(act(a, "Falling Blossom Emotion", "Action (4 CE)")); const h = hp(e); await strike(es, a, 3); dice(18, 12, 7, 7); const pressed = await press("data-jjk5e-opening"); res.blossom = [pressed, h - hp(e), names(a)]; }
    return res;`, midi, player);
  assert.equal(out.pushed, 0);
  assert.deepEqual(out.leaves, [1, true, midi ? 8 : 0, "off"]);
  assert.deepEqual(out.enters, [2, true]);
  assert.deepEqual(out.moves, ["Simple Domain (15 ft)"]);
  assert.deepEqual(out.far, [["Simple Domain (60 ft)"], midi ? 16 : 0, 1]);
  assert.deepEqual(out.blossom, [true, midi ? 17 : 0, []]);
});

test("Living Straw Doll shares the save, and a Miracle makes a technique certain", { skip }, () => {
  const out = run(STRIKE + `const res = {};
    { const [a, e] = kit("Straw Doll Technique", undefined, { level: 11 }), x = addTarget(w, { name: "Boom", hp: 50 }); w.foundryExtra.placeToken(x, { x: 1000, y: 1100, disposition: -1 }); const bl = await blast(x); w.foundryExtra.target(e); await use(act(a, "Cursed Doll Transformation", "Living")); const h = hp(e); await cast(bl, a, 6, 6, 2); res.doll = [names(a), names(e), h - hp(e)]; await e.update({ "system.attributes.hp.value": 0 }); await calm(); res.over = [names(a), a.flags.jjk5e.strawDollLink ?? null]; }
    { const [a, e] = kit("Disaster Flames", ["Domain Expansion: Luck of the Draw"], { level: 11 }), luck = a.items.find(i => i.name.endsWith("Luck of the Draw")); await a.createEmbeddedDocuments("ActiveEffect", [{ ...luck.effects.contents[0].toObject(), transfer: false }]); w.foundryExtra.target(e); const wave = act(a, "Flames of Disaster", "Wave"); w.dice.push(20, 20, 20); await use(wave); const one = e.flags.jjk5e?.lastRolls ?? null, mark = [...a.effects].map(x => [!!x.flags.jjk5e.sureFor, x.flags.jjk5e.nextD20 ?? null]); let total; w.Hooks.on("dnd5e.rollSavingThrow", r => { total = r[0].total; }); dice(20); await use(wave); res.miracle = [mark, total < 0]; }
    return res;`);
  assert.deepEqual(out.doll, [["Living Straw Doll", "Burning"], ["Burning"], 3]);
  assert.deepEqual(out.over, [["Burning"], null]);
  assert.deepEqual(out.miracle, [[[true, null]], true]);
});

test("Circuits: each CE counts more, layers, a tool, the limit and the overheating of Overclock", { skip }, () => {
  const out = run(`const res = {}, [a, e] = kit("Cursed Circuitry", ["Layered Grid", "Maximum: Overclock", "Cursed Strike"], { level: 6 }), sw = await arm(a), hit = act(a, "Cursed Strike", "Cursed Strike");
    const roll = async (x, n) => { let seen; const id = w.Hooks.on("dnd5e.postDamageRollConfiguration", r => { seen = r.map(y => y.parts.join("+")); }); await x.item.clone({ "flags.dnd5e.scaling": n }, { keepId: true }).system.activities.get(x.id).rollDamage({}, { configure: false }, {}); await calm(); w.Hooks.off?.("dnd5e.postDamageRollConfiguration", id); return seen; };
    res.plain = await roll(hit, 1); res.none = !!await use(act(a, "Maximum: Overclock", "Overclock")); await use(act(a, "Circuit", "Circuit on yourself")); res.one = await roll(hit, 1); await use(act(a, "Circuit", "Circuit on yourself")); res.again = names(a);
    await use(act(a, "Layered Grid", "One more"), { scaling: 1 }); res.layers = names(a); res.over = !!await use(act(a, "Layered Grid", "One more")); await use(act(a, "Circuit", "Circuit on an item")); res.tool = [names(a), await roll(sw, 0)];
    await use(act(a, "Maximum: Overclock", "Overclock")); res.five = await roll(hit, 1); await [...a.effects].find(x => x.name === "Overclock").delete(); await calm(); await use(act(a, "Circuit", "Circuit on yourself")); res.hot = names(a); return res;`);
  assert.deepEqual([out.plain, out.none, out.one, out.again], [["2d6"], false, ["4d6"], ["Circuit"]]);
  assert.deepEqual([out.layers, out.over], [["Circuit", "Layered circuits: +2"], false]);
  assert.deepEqual(out.tool, [["Circuit", "Layered circuits: +2", "Circuit: Blade"], ["1d8+@mod", "2d4"]]);
  assert.deepEqual([out.five, out.hot], [["7d6"], ["Overheated"]]);
});

for (const midi of [true, false]) test(`Techniques cost one step less while that step is free, and One In A Billion is free at its maximum (${midi ? "Midi" : "no Midi"})`, { skip }, () => {
  const out = run(`const res = {}; { const [a, e] = kit("Disaster Flames", ["Perfect Form (Dormant)"], { level: 6 }); await w.startCombat(a, e); const x = act(a, "Erupting Volcanoes", "Create"), got = []; const id = w.Hooks.on("dnd5e.postUseActivity", y => { got.push(y.activation.type); }); await use(x); await use(x); w.Hooks.off?.("dnd5e.postUseActivity", id); res.steps = [got, x.activation.type]; await w.game.combat.end(); }
    { const [a] = kit("Disaster Flames", ["Swift Techniques"], { level: 20 }), x = act(a, "Erupting Volcanoes", "Create"), got = [], id = w.Hooks.on("dnd5e.postUseActivity", y => { got.push(y.activation.type); }); await use(act(a, "Swift Techniques", "Your next")); await use(x); await use(x); const twice = !!await use(act(a, "Swift Techniques", "Your next")); w.Hooks.off?.("dnd5e.postUseActivity", id); res.swift = [got, twice, names(a)]; }
    { const [a] = kit("Disaster Flames", ["One In A Billion", "Cursed Strike"], { level: 15 }), ce = ceOf(a).value, x = act(a, "Cursed Strike", "Cursed Strike"); await use(act(a, "One In A Billion", "Your next")); await use(x); const card = [...w.game.messages].reverse().find(m => m.flags?.jjk5e?.use), free = ce - ceOf(a).value; await use(x); res.billion = [free, card.system?.scaling ?? card.flags?.dnd5e?.scaling, ce - ceOf(a).value, a.flags.jjk5e.billion ?? null]; }
    return res;`, midi);
  assert.deepEqual(out.steps, [["bonus", "action"], "action"]);
  assert.deepEqual(out.swift, [["special", "special", "bonus"], false, []]);
  assert.deepEqual(out.billion, [0, 4, 1, null]);
});

test("Perfect Form makes its bearer larger, Cursed Inventory gives a container, and the class die replaces a smaller one", { skip }, () => {
  const out = run(`const res = {}, feat = name => structuredClone(docs("feats").find(d => d.name === name)); const [a, e] = kit(null, [], { level: 11 }); a.system.traits ??= {}; await a.update({ "system.traits.size": "med" });
    const [one] = await a.createEmbeddedDocuments("Item", [feat("Perfect Form (Dormant)")]), [two] = await a.createEmbeddedDocuments("Item", [feat("Perfect Form (Awakened)")]); await calm(); res.size = [a.system.traits.size, tokenOf(a).width]; await one.delete(); await calm(); res.size.push(a.system.traits.size); await two.delete(); await calm(); res.size.push(a.system.traits.size);
    await a.createEmbeddedDocuments("Item", [feat("Cursed Inventory (3 PP)")]); await calm(); res.body = a.items.filter(i => i.type === "container").map(i => [i.name, i.system.capacity.weight.value]);
    await a.createEmbeddedDocuments("Item", [docs("class-features").find(d => d._id === "nuVtDe1gNDtRyhKt")]); const club = await arm(a, "Club", "simpleM", 4), axe = await arm(a, "Axe", "martialM", 12), bow = await arm(a, "Bow", "martialR", 6); const roll = async x => { let seen; a.system.scale = { ...(a.system.scale ?? {}), warrior: { die: { number: null, faces: 10 } } }; const id = w.Hooks.on("dnd5e.postDamageRollConfiguration", r => { seen = r[0].parts.join("+"); }); await x.rollDamage({}, { configure: false }, {}); w.Hooks.off?.("dnd5e.postDamageRollConfiguration", id); return seen; };
    res.dice = [await roll(club), await roll(axe), await roll(bow)]; w.foundryExtra.target(e); dice(18, 2); await use(act(a, "Combat Prowess", "Bonus action: grapple")); res.grip = names(e); return res;`);
  assert.deepEqual(out.size, ["lg", 2, "lg", "med"]);
  assert.deepEqual(out.body, [["Inside the body", 120]]);
  assert.deepEqual(out.dice, ["1d10+@mod", "1d12+@mod", "1d6+@mod"]);
  assert.deepEqual(out.grip, ["Grappled (Combat Prowess)"]);
});

test("Bites the Dust goes off at the end of the next turn, and nobody far away notices", { skip }, () => {
  const out = run(`const [a, e] = kit("Explosive Flesh", ["Maximum: Bites the Dust"], { level: 11 }), far = addTarget(w, { name: "Far", hp: 100 }); w.foundryExtra.placeToken(far, { x: 2500, y: 1000, disposition: -1 }); const c = await w.startCombat(a, e), ce = ceOf(a).value; w.foundryExtra.target(e); await use(act(a, "Maximum: Bites the Dust", "Action")); const armed = [names(a), ce - ceOf(a).value], h = hp(e), seen = []; for (let i = 0; i < 3; i++) { await c.next(); await calm(8); seen.push(h - hp(e) > 0); } return [armed, seen, names(e), hp(far), names(a)];`);
  assert.deepEqual(out, [[["Armed body part"], 1], [false, false, true], ["Prone (Maximum: Bites the Dust)"], 100, ["Prone (Maximum: Bites the Dust)"]]);
});

for (const player of [false, true]) test(`Tactics, pushes, marks, tools, the cube and what is eaten (${player ? "player" : "GM"})`, { skip }, () => {
  const out = run(`const res = {};
    { const [a] = kit("Cursed Corpse Creation", ["Cursed Tactician"], { level: 6 }), c = addTarget(w, { name: "Corpse", hp: 30 }); w.foundryExtra.placeToken(c, { x: 900, y: 1000 }); w.foundryExtra.target(c); const ce = ceOf(a).value; await use(act(a, "Cursed Tactician", "More")); res.tactic = [names(c), ce - ceOf(a).value]; }
    { const [a, e] = kit("Love Rendezvous", ["Repelling Forces"], { level: 6 }), b = addCharacter(w, { name: "Strong", ce: 300 }); await e.update({}); await move(a, 3000, 3000); w.foundryExtra.placeToken(b, { x: 1300, y: 2000 }); await move(e, 1200, 2000); w.foundryExtra.target(e, b); await use(act(a, "Repelling Forces", "Bonus Action"), { scaling: 1 }); res.repel = [tokenOf(e).x, tokenOf(b).x]; }
    { const [a, e] = kit("Fa Jin", ["Maximum: Destructive Release"], { level: 11 }); await move(e, 1100, 3000); await move(a, 1000, 3000); await use(act(a, "Maximum: Destructive Release", "Bonus Action")); await a.items.find(i => i.name === "Store and Release").update({ "system.uses.spent": 0 }); w.foundryExtra.target(e); dice(2, 2, 2, 1); await use(act(a, "Fist of Explosive Power", "Blunt")); res.release = [tokenOf(e).x, names(a)]; }
    { const [a, e] = kit("Illusive Mirage", ["Cursed Tracking"], { level: 6 }); res.track = [!!await use(act(a, "Cursed Tracking", "Where"))]; w.foundryExtra.target(e); await use(act(a, "Cursed Tracking", "Mark")); await use(act(a, "Cursed Tracking", "Where")); res.track.push(names(a), names(e), [...w.game.messages].some(m => /Enemy is 5 ft away, to the east/.test(m.content))); await move(e, 90000, 1000); res.track.push(!!await use(act(a, "Cursed Tracking", "Keep"))); }
    { const [a, e] = kit("Tool Manipulation", ["Tools of the Craft", "Maximum: Tsukumogami"], { level: 11 }), sw = await arm(a); a.system.tools = { thief: { value: 1, ability: "dex" } }; await use(act(a, "Tools of the Craft", "Imbue"), { scaling: 1 }); await use(act(a, "Maximum: Tsukumogami", "Action")); w.foundryExtra.target(e); const h = hp(e); dice(18, 5); await use(act(a, "Maximum: Tsukumogami", "Your")); const cfg = { subject: a, tool: "thief", ability: "dex", rolls: [{ parts: ["@mod"] }] }; w.Hooks.callAll("dnd5e.preRollToolV2", cfg, {}, {}); res.tools = [names(a), h - hp(e), cfg.rolls[0].parts.length]; }
    { const [a] = kit("Black Box", ["Instant Manifestation"], { level: 6 }); await a.applyDamage([{ value: 20, type: "slashing" }]); await calm(); const h = hp(a), pressed = await press("data-jjk5e-dmgreact"); res.cube = [h, pressed, hp(a), Object.values(w.foundryExtra.scene.flags?.jjk5e?.barriers?.entries ?? {}).map(x => [x.kind, x.max - x.hp])]; }
    { const [a] = kit("Voracity", ["Cannibalism"], { level: 6 }), b = addCharacter(w, { name: "Dead", ce: 10, items: docs("techniques").filter(d => d.flags?.jjk5e?.technique === "Disaster Flames") }); w.foundryExtra.placeToken(b, { x: 900, y: 900 }); await b.update({ "system.attributes.hp.value": 0 }); await calm(); w.foundryExtra.target(b); const D = w.context.foundry.applications.api.DialogV2, old = D.prompt; let html = ""; D.prompt = async o => { html = o.content; return html.match(/value="(item:[^"]+)"/)?.[1]; }; await use(act(a, "Hunger of the Accursed", "Devour")); D.prompt = old; res.eaten = [/Domain Expansion/.test(html), a.items.filter(i => i.flags.jjk5e?.devouredCopy).map(i => i.name)]; }
    return res;`, true, player);
  assert.deepEqual(out.tactic, [["Cooperative Tactics"], 1]);
  assert.deepEqual(out.repel, [800, 1300]);
  assert.deepEqual(out.release, [1300, []]);
  assert.deepEqual(out.track, [false, ["Cursed Tracking: Enemy"], [], true, false]);
  assert.deepEqual(out.tools, [["Imbued tools: thief +2", "Tsukumogami: Blade"], 8, 2]);
  assert.deepEqual(out.cube, [130, true, 150, [["darkCube", 20]]]);
  assert.deepEqual(out.eaten, [false, ["Flames of Disaster"]]);
});

test("A head for each Sacrifice, a puppet with twice the traits, and allies transmuted inside the Mandala", { skip }, () => {
  const out = run(`for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } }); const tokens = re => [...w.foundryExtra.scene.tokens].filter(k => re.test(k.name)).length, res = {};
    { const [a, e] = kit("Eight Heads", ["Incarnation"], { level: 11 }); e.system.details = { ...(e.system.details ?? {}), type: { value: "humanoid" } }; const s = a.items.find(i => i.name === "Maximum: Sacrifice"), { _id, ...data } = s.effects.contents[0].toObject(); await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, origin: s.uuid }]); await e.update({ "system.attributes.hp.value": 0 }); await calm(); const ce = ceOf(a).value; await press("data-jjk5e-opening"); await calm(10); res.head = [tokens(/Head/), ce - ceOf(a).value, a.flags.jjk5e.orochiHeads, !!await use(act(a, "Incarnation", "Incarnate"))]; await use(act(a, "Incarnation", "Bonus Action")); await calm(8); res.head.push(tokens(/Head/)); }
    { const [a] = kit("Puppet Manipulation", ["Maximum: Ultimate Puppet"], { level: 11 }), mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); w.foundryExtra.autoDialogs({ pick: form => { const s = form.querySelector('[name="str"]'); if (s) s.value = String(mod); for (const b of form.querySelectorAll('[name="trait"]')) b.checked = /^(Enhanced Defense|Faster Movement|Stronger Strikes|Heightened Senses)/.test(b.value); } }); const ce = ceOf(a).value; await use(act(a, "Maximum: Ultimate Puppet", "Summon")); await calm(10); res.puppet = [tokens(/Puppet/), ce - ceOf(a).value, a.flags.jjk5e.puppetLast?.UltimatePuppet01?.traits.length]; w.foundryExtra.autoDialogs(); }
    { const [a] = kit("Cursed Transmutation", [], { level: 18 }), f = addTarget(w, { name: "Friend", hp: 50 }); w.foundryExtra.placeToken(f, { x: 1000, y: 900 }); w.foundryExtra.target(f); const item = a.items.find(i => i.flags?.jjk5e?.domainActivity), go = (id, u) => use(item.system.activities.get(id), u); const early = !!await go("MandalaHarden001"); await go(item.flags.jjk5e.domainActivity); w.foundryExtra.target(f); await go("MandalaHarden001"); await go("MandalaShell0001", { scaling: 1 }); res.mandala = [early, names(f), f.system.attributes.hp.temp]; }
    return res;`);
  assert.deepEqual(out.head, [1, 0, 1, false, 0]);
  assert.deepEqual(out.puppet, [1, 20, 4]);
  assert.deepEqual(out.mandala, [false, ["Harden"], 10]);
});

test("The penalties of an Ultimate Elemental trait last until a long rest; cover and the dog of the figurine", { skip }, () => {
  const out = run(`const res = {}; { const [a, e] = kit(null, ["Cursed Energy Trait", "Cursed Energy Trait Mastery", "Ultimate Cursed Energy Trait"], { level: 20 }); for (const x of a.items.find(i => i.name.startsWith("Ultimate")).effects) await x.update({ disabled: x.flags.jjk5e?.ceUltimate !== "elemental" }); const m = a.items.find(i => i.name.endsWith("Mastery")), { _id, ...data } = [...m.effects].find(x => x.name.startsWith("Cold")).toObject(); await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, origin: m.uuid }]); await calm(); res.trait = [[...e.effects][0].flags.jjk5e.untilLongRest]; w.Hooks.callAll("dnd5e.restCompleted", e, { longRest: false }); await calm(); res.trait.push(names(e).length); w.Hooks.callAll("dnd5e.restCompleted", e, { longRest: true }); await calm(); res.trait.push(names(e).length); }
    { const [a] = kit("Dragon Vein", ["Ground Control"], { level: 11 }), f = addTarget(w, { name: "Friend", hp: 50 }); w.foundryExtra.placeToken(f, { x: 1000, y: 900 }); w.foundryExtra.target(f); await use(act(a, "Ground Control", "Action (3 CE): earthen")); res.cover = names(f); }
    { const [a] = kit(null, [], { level: 5 }), [i] = await a.createEmbeddedDocuments("Item", [docs("equipment").find(d => d.name === "Repurposed Cursed Corpse (3rd Grade)")]), dog = addTarget(w, { name: "Mastiff", hp: 5 }); w.foundryExtra.placeToken(dog, { x: 500, y: 500 }); w.Hooks.callAll("jjk5e.summoned", a, { itemId: i.id, activityId: "Sj9fhPfa9M8qqUJC", tokenUuid: tokenOf(dog).uuid }); await calm(); res.dog = [dog.system.abilities.int.value, dog.system.attributes.senses.ranges.blindsight, dog.system.traits.languages.value]; }
    return res;`);
  assert.deepEqual(out.trait, [true, 1, 0]);
  assert.deepEqual(out.cover, ["Three-quarters cover (Ground Control)"]);
  assert.deepEqual(out.dog, [8, 60, ["common"]]);
});

test("Demigod's Figure: half the levels of exhaustion while the penalties are worked out, all of them afterwards", async () => {
  const env = createEnv(); await env.boot();
  const actor = (level, halved = true) => ({ system: { conditions: { exhaustion: level } }, items: halved ? [{ flags: { jjk5e: { halfExhaustion: true } } }] : [] });
  const seen = (a) => { const inside = env.jjk.halfExhausted(a, () => env.jjk.halfExhausted(a, () => a.system.conditions.exhaustion)); return [inside, a.system.conditions.exhaustion]; };
  assert.deepEqual([1, 2, 3, 6].map((n) => seen(actor(n))), [[0, 1], [1, 2], [1, 3], [3, 6]]);
  assert.deepEqual(seen(actor(3, false)), [3, 3]);
  const broken = actor(4);
  assert.throws(() => env.jjk.halfExhausted(broken, () => { throw new Error("system"); }), /system/);
  assert.equal(broken.system.conditions.exhaustion, 4);
});
