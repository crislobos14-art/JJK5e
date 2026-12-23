// 3.35: feats with a clear rule: the weapon in hand, a quarry, stolen cursed energy, passives that turn themselves on, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await w.settle(); return r; };
    /** A character with a whole innate technique, an adjacent enemy, a scene and answered dialogs. */
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, items: [...extra, ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 9000 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const other = (name = "Third") => { const x = addTarget(w, { name, hp: 9000 }); w.foundryExtra.placeToken(x, { x: 1000, y: 1100, disposition: -1 }); return x; };
    const changes = (a, name) => Object.fromEntries([...a.effects].filter(e => e.name === name).flatMap(e => [...(e.system?.changes?.length ? e.system.changes : e.changes ?? [])]).map(c => [c.key, String(c.value)]));
    const names = a => [...a.effects].map(e => e.name);
    const seconds = d => Number(d?.value) * ({ seconds: 1, rounds: 6, minutes: 60 }[d?.units] ?? 0) || Number(d?.seconds) || Number(d?.rounds) * 6;
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}

const SCENE = `const scene = (a, e) => { w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); if (e) { w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.target(e); } w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); };
  /** Formulas of every damage roll made while fn runs. */
  const formulas = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollDamageV2", c => { out.push(c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? [...(r.options?.types ?? [])][0]])); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return out; };`;


const NEED = `const ce = who => ceOf(who).value, hp = who => who.system.attributes.hp.value, D = w.context.foundry.applications.api.DialogV2, answers = (...list) => { D.wait = async () => list.length > 1 ? list.shift() : list[0]; };
  const weapon = async (who, name, base, ability = "str", type = "martialM", extra = {}) => { const [i] = await who.createEmbeddedDocuments("Item", [{ name, type: "weapon", system: { equipped: true, type: { value: type }, properties: new Set(), damage: { base }, ...extra, activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { bonus: "90", ability, type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]); return i; };
  const swing = i => [...i.system.activities.values()][0], attacks = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollAttackV2", c => { out.push([c.rolls[0].data?.mod, c.rolls[0].options?.criticalSuccess ?? null]); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollAttackV2", id); return out; };`;

test("Great Weapon Master and Charger attack with the weapon in hand", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", ["Great Weapon Master", "Charger"], { level: 5, abilities: { str: 16, dex: 10 } }); await weapon(a, "Greataxe", { number: 1, denomination: 12, types: ["slashing"] }, "str", "martialM", { magicalBonus: 1 });
    const gwm = act(a, "Great Weapon Master", "Attack after"), charge = act(a, "Charger", "Melee"); const damage = await formulas(() => use(gwm)); answers("yes"); const straight = await formulas(() => use(charge)); answers("no"); const still = await formulas(() => use(charge));
    const club = await weapon(a, "Club", { number: 1, denomination: 4, types: ["bludgeoning"] }); answers(club.id); const picked = await formulas(() => use(gwm)); return { damage, straight, still, picked };`);
  const first = (rows) => rows[0][0]; // the helper keeps listening, so only the first roll belongs to each use
  assert.deepEqual([out.damage, out.straight, out.still, out.picked].map(first), [["1d12 + 4", "slashing"], ["1d12 + 9", "slashing"], ["1d12 + 4", "slashing"], ["1d4 + 3", "bludgeoning"]]);
});

test("Bloodlust helps only against the marked creature", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", [docs("class-features").find(d => d.name === "Bloodlust")], { level: 9 }), third = other(), axe = swing(await weapon(a, "Axe", { number: 1, denomination: 8, types: ["slashing"] }));
    w.foundryExtra.target(e); await use(act(a, "Bloodlust", "Mark")); let dice; const crit = await attacks(async () => { dice = await formulas(() => use(axe)); }); w.foundryExtra.target(third); let other2; const plain = await attacks(async () => { other2 = await formulas(() => use(axe)); });
    await w.game.time.advance(61); w.foundryExtra.target(e); const later = await formulas(() => use(axe)); return { crit, dice, plain, other2, later };`);
  assert.equal(out.crit[0][1], 19); assert.notEqual(out.plain[0][1], 19); assert.match(out.dice[0][0][0], /1d8 \+ 1d8/); assert.doesNotMatch(out.other2[0][0][0], /1d8 \+ 1d8/); assert.doesNotMatch(out.later[0][0][0], /1d8 \+ 1d8/);
});

test("Scorpion Tactics adds its modifier to the first hair damage of the turn; Healer counts hit dice once per rest", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Hair Manipulation", ["Scorpion Tactics", "Healer"], { level: 6, abilities: { wis: 18, cha: 10 } }), sting = act(a, "Scorpion Hair", "Scorpion stinger"), c = await w.startCombat(a, e); a.flags.jjk5e.extraAttacks = 1;
    const one = await formulas(() => use(sting)); await c.next(); await c.next(); const next = await formulas(() => use(sting)); await c.end(); const n = one[0][0][0].split("max(").length;
    const friend = addCharacter(w, { items: [], level: 7 }); w.foundryExtra.placeToken(friend, { x: 1000, y: 1100 }); w.foundryExtra.target(friend); const kitUse = act(a, "Healer", "Action"); let heals = 0; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === kitUse.id) heals++; });
    await use(kitUse); await use(kitUse); const twice = heals; await friend.shortRest({ dialog: false, chat: false }); await w.settle(); await use(kitUse); return { n, again: next[0][0][0].split("max(").length, twice, rested: heals };`);
  assert.equal(out.n, 3); assert.equal(out.again, 3); assert.equal(out.twice, 1); assert.equal(out.rested, 2);
});

test("Sapping Roots steals cursed energy with melee damage; a creature without it gives nothing", { skip }, () => {
  const out = run(SCENE + NEED + `const [a] = kit("Fa Jin", ["Sapping Roots"], { level: 11 }), [foe] = kit("Eight Heads", [], { level: 11 }), dummy = other(); w.foundryExtra.placeToken(foe, { x: 1100, y: 1000, disposition: -1 }); const axe = swing(await weapon(a, "Axe", { number: 1, denomination: 8, types: ["slashing"] }));
    await use(act(a, "Sapping Roots", "Action")); const s = [ce(a), ce(foe)]; w.foundryExtra.target(foe); await use(axe); s.push(ce(a), ce(foe)); w.foundryExtra.target(dummy); await use(axe); s.push(ce(a)); await w.game.time.advance(61); await w.settle(); w.foundryExtra.target(foe); await use(axe); s.push(ce(a), ce(foe)); return s;`);
  assert.deepEqual(out, [495, 500, 496, 499, 496, 496, 499]);
});

test("Combat IQ, Flying Nimbus and Dueling turn themselves on and off", { skip }, () => {
  const out = run(SCENE + NEED + `const on = (who, item) => [...who.items.find(i => i.name === item).effects].filter(e => (e.flags.jjk5e?.whileEffect || e.flags.jjk5e?.requiresDuel) && !e.disabled).length;
    const [a] = kit("Laplace’s Demon", ["Combat IQ"], { level: 11 }), s = [on(a, "Combat IQ")]; const [fx] = await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Overclocked", img: "x", duration: { rounds: 10 } }]); await w.settle(); s.push(on(a, "Combat IQ")); await a.deleteEmbeddedDocuments("ActiveEffect", [fx.id]); await w.settle(); s.push(on(a, "Combat IQ"));
    const [b] = kit("Fa Jin", [docs("class-features").find(d => d.name === "Dueling")], { level: 5 }), duel = [on(b, "Dueling")]; await weapon(b, "Sword", { number: 1, denomination: 8, types: ["slashing"] }); await w.settle(); duel.push(on(b, "Dueling")); const off = await weapon(b, "Dagger", { number: 1, denomination: 4, types: ["piercing"] }); await w.settle(); duel.push(on(b, "Dueling")); await off.update({ "system.equipped": false }); await w.settle(); duel.push(on(b, "Dueling")); return { s, duel };`);
  assert.deepEqual(out.s, [0, 1, 0]); assert.deepEqual(out.duel, [0, 1, 0, 1]);
});

test("Judgeman punishes each attack and takes the penalties away with it", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Deadly Sentencing", ["Judgeman Release"], { level: 11 }), axe = swing(await weapon(e, "Axe", { number: 1, denomination: 8, types: ["slashing"] })), count = () => names(e).filter(n => /assault/.test(n)).length;
    await use(act(a, "Judgeman Release", "Bonus")); w.foundryExtra.target(a); await use(axe); await use(axe); const two = count(); await a.deleteEmbeddedDocuments("ActiveEffect", a.effects.filter(x => x.name === "Judgeman").map(x => x.id)); await w.settle(); return { two, gone: count() };`);
  assert.deepEqual(out, { two: 2, gone: 0 });
});

test("Lasting Laughs and Shrine of The Gods lengthen their effect and need it", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async (technique, feat, effect) => { const [a] = kit(technique, [feat], { level: 11 }), x = [...a.items.find(i => i.name === feat).system.activities.values()][0], s = [ce(a)]; await use(x); s.push(ce(a)); await a.createEmbeddedDocuments("ActiveEffect", [{ name: effect, img: "x", duration: { value: 60, units: "seconds" } }]); await use(x); s.push(ce(a)); return [s, seconds(a.effects.find(y => y.name === effect).duration)]; };
    return [await go("Comedian", "Lasting Laughs", "Comedy (active)"), await go("Solo Forbidden Zone", "Maximum: Shrine of The Gods", "Ritual Zone")];`);
  assert.deepEqual(out[0], [[500, 500, 498], 600]); assert.deepEqual(out[1][0], [500, 500, 497]); assert.ok(out[1][1] >= 12 && out[1][1] % 6 === 0, String(out[1][1]));
});

test("Improved Cursed Energy Output raises what a feature accepts", { skip }, () => {
  const out = run(SCENE + NEED + `const api = w.game.modules.get("jjk5e").api, go = extra => { const [a] = kit("Limitless", extra, { level: 11 }), red = act(a, "Offensive Infinity", "Repel"); return api.techniqueLimit(a, red); }; return [go([]), go(["Improved Cursed Energy Output"])];`);
  assert.equal(out[1] - out[0], 3);
});
