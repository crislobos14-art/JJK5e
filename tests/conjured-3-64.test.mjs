// 3.64: a bar of light or darkness is a weapon of the inventory while it lasts, and it lasts its ten rounds.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { bestAbility, weaponData } from "../scripts/jjk5e-conjured.mjs";
import { roundsStillLeft } from "../scripts/jjk5e-output-engine.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url))).documents, named = (n) => docs.find((d) => d.name === n);
const HELP = `const bars = (a) => [...a.items].filter(i => i.flags?.jjk5e?.conjured), lap = async (n = 1) => { for (let i = 0; i < 2 * n; i++) { await c.next(); await calm(6); } };
  const RCT = ["Hyperspeed", "Reverse Cursed Technique", "Cursed Technique Reversal"], LIGHT = ["Light Constructs", "Form"], DARK = ["Dark Constructs (Reversal)", "Form"]; let c;`;

test("The weapon that each feature conjures is the one of the manual, with the ids of its own attacks", () => {
  for (const [name, dice, type, acts] of [["Light Constructs", 2, "radiant", ["LWbfaI1BvAmLEHo5", "LightBeamAct0001"]], ["Dark Constructs (Reversal)", 4, "necrotic", ["2gksxrFeEWdqmcnT"]]]) {
    const w = weaponData(named(name), { ability: "cha", ownerId: "x" }), strike = w.system.activities[acts[0]];
    assert.deepEqual([w.type, w.system.type.value, w.system.equipped, w.system.proficient, w.system.damage.base.number, w.system.damage.base.denomination, w.system.damage.base.types], ["weapon", "simpleM", true, 1, dice, 8, [type]]);
    assert.deepEqual([w.system.properties, w.system.range], [["fin", "lgt", "thr", "ret"], { value: 20, long: 60, units: "ft" }]);
    assert.deepEqual([Object.keys(w.system.activities), strike.damage, strike.attack.ability, w.flags.jjk5e.conjured], [acts, { includeBase: true, parts: [] }, "cha", "x"]);
    assert.deepEqual(w.effects.map((e) => e._id), (strike.effects ?? []).map((e) => e._id));
    assert.deepEqual(named(name).system.activities[Object.keys(named(name).system.activities)[0]].duration, { value: "1", units: "minute", concentration: false, override: true });
  }
  assert.equal(bestAbility({ wis: { mod: 1 }, dex: { mod: 4 }, str: { mod: 2 } }, "wis"), "dex"); assert.equal(bestAbility({ cha: { mod: 4 }, dex: { mod: 4 } }, "cha"), "cha");
});

test("Rounds of a combat are not spent by a clock that runs on its own", () => {
  const combat = { id: "c", started: true, round: 4 }, fx = (over = {}) => ({ duration: { value: 10, units: "rounds" }, start: { combat: "c", round: 1 }, ...over });
  assert.equal(roundsStillLeft(fx(), combat), 7); assert.equal(roundsStillLeft(fx(), { ...combat, round: 11 }), 0);
  assert.equal(roundsStillLeft(fx({ start: { combat: null, round: null } }), combat), 0); assert.equal(roundsStillLeft(fx({ duration: { value: 60, units: "seconds" } }), combat), 0); assert.equal(roundsStillLeft(fx(), null), 0);
});

test("The bar is an equipped weapon for ten rounds: it strikes, throws its beam, and leaves with a word on why", { skip }, () => {
  for (const [midi, player] of [[true, false], [true, true], [false, false]]) {
    const out = run(`${HELP} const [a, e] = kit("Dark and Light", RCT, { level: 6 }), res = {}; c = await w.startCombat(a, e); await use(act(a, ...LIGHT)); await calm(12); const bar = bars(a)[0]; res.bar = [bars(a).length, bar.name, bar.system.equipped];
      const s = bar.system.activities.get("LWbfaI1BvAmLEHo5"), [q] = await s.rollDamage({}, { configure: false }, {}); res.dice = [q.formula, q.options.type]; const h = hp(e); await use(s); res.hurt = hp(e) < h; await lap(); const ce = ceOf(a).value; await use(bar.system.activities.get("LightBeamAct0001")); res.beam = ce - ceOf(a).value;
      res.life = []; for (let i = c.round; i < 11; i++) { res.life.push(bars(a).length); await lap(); } res.over = [c.round, bars(a).length, names(a)]; res.said = [...w.game.messages].filter(m => /Light Construct fades: 1 minute/.test(m.content ?? "")).length; return res;`, midi, player);
    assert.deepEqual(out, { bar: [1, "Light Construct", true], dice: ["2d8 + @mod", "radiant"], hurt: midi, beam: 1, life: Array(9).fill(1), over: [11, 0, []], said: 1 }, `${midi} ${player}`);
  }
});

test("Forming it again keeps one weapon, deleting it ends the technique, and undoing the use takes it back", { skip }, () => {
  const out = run(`${HELP} const [a, e] = kit("Dark and Light", RCT, { level: 6 }), res = {}, list = () => bars(a).map(i => i.name); c = await w.startCombat(a, e); const h = hp(e); res.unformed = !!(await use(act(a, "Dark Constructs (Reversal)", "Dark Construct strike"))) || hp(e) < h;
    await use(act(a, ...LIGHT)); await calm(12); await lap(); await use(act(a, ...LIGHT)); await calm(12); res.again = list(); await later(60000); await lap(); await use(act(a, ...DARK)); await calm(12); res.both = list();
    const dark = bars(a).find(i => i.name === "Dark Construct"); await lap(); await use([...dark.system.activities.values()][0]); await calm(6); res.slow = names(e); await bars(a).find(i => i.name === "Light Construct").delete(); await calm(12); res.gone = [list(), names(a).includes("Light Construct")];
    await later(60000); await lap(); await use(act(a, ...LIGHT)); await calm(12); await undo(cards(a).at(-1)); await calm(12); res.undone = list(); return res;`);
  assert.deepEqual(out, { unformed: false, again: ["Light Construct"], both: ["Light Construct", "Dark Construct"], slow: ["Slowed (Dark Construct)"], gone: [["Dark Construct"], false], undone: ["Dark Construct"] });
});

test("A calendar whose clock runs during the fight takes no rounds; without it, time moved by hand does", { skip }, () => {
  const out = run(`${HELP} let on = true; const get = w.game.settings.get.bind(w.game.settings), find = w.game.modules.get.bind(w.game.modules); w.game.settings.get = (n, k) => (n === "calendaria" ? k === "clockRunDuringCombat" && on : get(n, k)); w.game.modules.get = id => (id === "calendaria" ? { active: true } : find(id));
    const [a, e] = kit("Dark and Light", RCT, { level: 6 }), res = {}; c = await w.startCombat(a, e); await use(act(a, ...LIGHT)); await calm(12); const tick = async () => { await w.game.time.advance(60); await calm(12); return bars(a).length; };
    res.talk = [await tick()]; await lap(3); res.talk.push(await tick()); await lap(6); res.last = [c.round, bars(a).length]; await lap(); res.over = [c.round, bars(a).length]; on = false; await use(act(a, ...LIGHT)); await calm(12); await tick(); await lap(); res.hand = bars(a).length; return res;`);
  assert.deepEqual(out, { talk: [1, 1], last: [10, 1], over: [11, 0], hand: 0 });
});
