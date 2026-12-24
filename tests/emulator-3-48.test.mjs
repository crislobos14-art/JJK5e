// 3.48: contests, holds, elemental riders and feats that sharpen another feature, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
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
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi}${player ? ', user: "player", gmClient: true' : ""} });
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

const HELP = `const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); }, hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
  const at = async (x, px, py) => { await tokenOf(x).update({ x: px, y: py }); await calm(2); };
  const cards = key => [...w.game.messages].filter(m => m.flags?.jjk5e?.[key]);
  /** Draws a chat card and presses one of its buttons. */
  const press = async (message, selector) => { const box = w.context.document.createElement("div"); box.innerHTML = message.content; w.Hooks.callAll("renderChatMessageHTML", message, box); const b = box.querySelector(selector); b.click(); await calm(10); return b; };
  const expand = async a => { const item = a.items.find(i => i.flags?.jjk5e?.domainActivity); await use(item.system.activities.get(item.flags.jjk5e.domainActivity)); await calm(); return item; };
  const reaction = async (x, value, type = "slashing", item = "") => { const list = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? "")), had = list().length; await x.applyDamage([{ value, type }]); await calm(); const card = list().at(-1); if (list().length === had) return null; const before = hp(x); await press(card, "[data-jjk5e-dmgreact]" + (item ? '[data-item="' + x.items.find(i => i.name === item).id + '"]' : "")); return hp(x) - before; };\n`;

const SWORD = `const blade = (name, value, denomination, types, extra = {}) => ({ name, type: "weapon", system: { equipped: true, type: { value }, properties: [], damage: { base: { number: 1, denomination, types } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "special" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } }, ...extra } });
  const own = async x => { const [e] = await x.createEmbeddedDocuments("Item", [blade("Blade", "martialM", 8, ["slashing"])]); return e; };
  const rolled = async fn => { let seen = null; const id = w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { seen ??= c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? null]); }); }); await fn(); await calm(2); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return seen; };
  const check = async (x, die = 10) => { w.dice.length = 0; w.dice.push(die, die); const [r] = await x.rollAbilityCheck({ ability: "str" }, { configure: false }, {}); await calm(); w.dice.length = 0; return r; };\n`;

/** Shikigami of the compendium in the folder where a player may summon them. `picks` answers the windows by field name. */
const WORLD = `for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } }); const tokens = re => [...w.foundryExtra.scene.tokens].filter(k => re.test(k.name));
  let picks = {}; const answer = () => w.foundryExtra.autoDialogs({ pick: form => { for (const [name, value] of Object.entries(picks)) { if (Array.isArray(value)) for (const b of form.querySelectorAll('[name="' + name + '"]')) b.checked = value.some(v => String(b.value).startsWith(v)); else { const x = form.querySelector('[name="' + name + '"]'); if (x) x.value = value; } } } });`;

test("Pure rules of holds, paths and the centipede", async () => {
  const C = await import("../scripts/jjk5e-contests.mjs"), M = { ...(await import("../scripts/jjk5e-mastery.mjs")), ...(await import("../scripts/jjk5e-advanced.mjs")) }, P = await import("../scripts/jjk5e-centipede.mjs");
  assert.deepEqual([C.canHold("med", "lg"), C.canHold("med", "huge"), C.canHold("lg", "tiny"), C.sizeBonus("sm"), C.sizeBonus("huge")], [true, false, true, 0, 2]);
  assert.deepEqual([M.moreDice("2d4 + @mod", 2), M.moreDice("d6", 1), M.moreDice("5", 1)], ["4d4 + @mod", "2d6", "5"]);
  const at = [{ id: "behind", x: 40, y: 1, half: 2.5 }, { id: "front", x: 10, y: 0, half: 2.5 }, { id: "aside", x: 20, y: 10, half: 2.5 }, { id: "back", x: -10, y: 0, half: 2.5 }, { id: "far", x: 90, y: 0, half: 2.5 }];
  assert.deepEqual([M.inPath({ x: 20, y: 0 }, at, 60, 3), M.inPath({ x: 20, y: 0 }, at, 60, 1), M.inPath({ x: 0, y: 0 }, at, 60, 3)], [["front", "behind"], ["front"], []]);
  assert.deepEqual([P.centipedeMax(6), P.shared(12, 5), P.shared(3, 9), P.shared(4, 0)], [28, 5, 3, 0]);
});

test("A grapple is a contest; the claw hurts whoever it holds until it gets away", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Dark Claw", ["Close Combat Specialist"], { level: 6, hp: 60 }); await e.update({ "system.traits.size": "med" }); const grab = act(a, "Close Combat Specialist", "Bonus"); const c = await w.startCombat(a, e); await calm(); w.foundryExtra.target(e);
    await e.update({ "system.traits.size": "huge" }); res.big = !!(await use(grab)); await e.update({ "system.traits.size": "lg" }); w.dice.length = 0; w.dice.push(5, 15); res.lost = !!(await use(grab)); await calm(10); res.after = names(e); w.dice.length = 0; w.dice.push(18, 2); await use(grab); await calm(10); w.dice.length = 0; res.held = names(e); const was = hp(e); await c.next(); await calm(12); res.tick = was - hp(e) > 0; await c.next(); await at(e, 1400, 1000); const far = hp(e); await c.next(); await calm(12); res.freed = [names(e), far - hp(e)]; return res;`, true, player);
    assert.deepEqual(out, {big: false, lost: true, after: [], held: ["Grappled (Dark Claw)"], tick: true, freed: [[], 0]}, `player: ${player}`);
  }
});

test("Takedown, Tavern Brawler and the Love Hands hold, knock down or push", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Heart Catch", ["Black Belt", "Tavern Brawler", "Lover’s Embrace"], { level: 3, hp: 60 }); w.foundryExtra.target(e); const down = act(a, "Black Belt", "Takedown"); let kind = "prone"; w.context.foundry.applications.api.DialogV2.wait = async () => kind; const roll = async (activity, x, y) => { w.dice.length = 0; w.dice.push(...x, y); await use(activity); await calm(14); w.dice.length = 0; };
    await roll(down, [18], 2); res.prone = [...e.statuses]; await e.toggleStatusEffect("prone", { active: false }); kind = "push"; await roll(down, [18], 2); res.push = tokenOf(e).x; kind = null; const n = w.chat.length; await use(down); await calm(8); res.none = w.chat.length - n;
    await at(e, 1100, 1000); await roll(act(a, "Tavern Brawler", "Bonus"), [18], 2); res.held = names(e); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id));
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Love Hands" }]); const hand = act(a, "Hands of Love", "Grapple/shove"); await at(e, 1500, 1000); kind = "hold"; await roll(hand, [2, 18], 9); res.hand = [names(e), [...e.statuses].sort()]; await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id)); kind = "push"; await roll(hand, [18, 3], 2); res.push10 = tokenOf(e).x; return res;`, true, player);
    assert.deepEqual(out, {prone: ["prone"], push: 1200, none: 0, held: ["Grappled (Tavern Brawler)"], hand: [["Grappled (Lover’s Embrace)"], ["grappled", "restrained"]], push10: 1700}, `player: ${player}`);
  }
});

test("A swapped creature can be fooled and grows wary; the Best Friend swaps for free", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Boogie Woogie", ["Beguiling Tactics", "Maximum: Best Friend"], { level: 11, hp: 100 }); const clap = act(a, "Beguiling Tactics", "Fake"), save = act(a, "Beguiling Tactics", "Swapped"), swing = await own(e); w.foundryExtra.target(e); const sw = [...swing.system.activities.values()][0];
    res.unknown = !!(await use(clap)); await use(act(a, "Boogie", "Action (1 CE)")); await calm(14); res.known = !!e.flags.jjk5e?.swappedBy?.[a.id]; res.x = [tokenOf(a).x, tokenOf(e).x]; w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(18, 2); await use(clap); await calm(12); w.dice.length = 0; res.mis = names(e).filter(n => /Mis/.test(n)); w.foundryExtra.target(a); res.lost = !!(await use(sw)); await calm(6); res.gone = names(e).filter(n => /Mis/.test(n)).length; res.next = !!(await use(sw)); await calm(6);
    w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(20); await use(save); await calm(12); w.dice.length = 0; res.wary = names(e).filter(n => /Wary/.test(n)); let adv = null; w.Hooks.on("dnd5e.preRollSavingThrowV2", c => { queueMicrotask(() => { adv ??= !!c.advantage; }); }); w.dice.push(1, 1); await use(save); await calm(12); res.adv = adv; res.left = names(e).filter(n => /Wary/.test(n)).length;
    const pal = addCharacter(w, { name: "Pal", level: 11, hp: 50 }); w.foundryExtra.placeToken(pal, { x: 1000, y: 1300, disposition: 1 }); w.foundryExtra.target(pal); await use(act(a, "Maximum: Best Friend", "Choose")); await calm(12); res.pal = names(pal); const ce = ceOf(a).value; w.foundryExtra.target(pal); await use(act(a, "Boogie", "Action (1 CE)")); await calm(14); res.free = ce - ceOf(a).value; res.flag = a.flags.jjk5e.applauseAdvantage?.crit ?? null; res.at = [tokenOf(a), tokenOf(e), tokenOf(pal)].map(k => [k.x, k.y]); return res;`, true, player);
    assert.deepEqual(out, {unknown: false, known: true, x: [1100, 1000], mis: ["Misdirected: its next attack is lost"], lost: false, gone: 0, next: true, wary: ["Wary of Beguiling Tactics (advantage on the next save)"], adv: true, left: 0, pal: ["Best Friend of Tester"], free: 0, flag: 3, at: [[1000, 1300], [1000, 1000], [1100, 1000]]}, `player: ${player}`);
  }
});

test("Elemental riders, their cap, and the day of immunity of Malevolent Cursed Energy", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Shrine", ["Cursed Energy Trait Mastery", "Malevolent Cursed Energy", "Cursed Imbuement"], { level: 11, hp: 100 }); const M = a.items.find(i => i.name === "Cursed Energy Trait Mastery"); const rider = async n => { const d = M.effects.find(x => x.name.startsWith(n)).toObject(); delete d._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...d, origin: M.uuid }]); await calm(8); };
    await w.startCombat(a, e); await calm(); const cut = act(a, "Dismantle", "Dismantle"), claims = async activity => { const was = hp(e); const card = { getAssociatedActivity: () => activity, getAssociatedActor: () => a }; await e.applyDamage([{ value: 10, type: "slashing" }], { originatingMessage: card }); await calm(); return was - hp(e); };
    res.base = await claims(cut); await rider("Fire"); await rider("Fire"); res.fire = await claims(cut); await e.update({ "system.traits.dr.value": ["slashing"] }); res.half = await claims(cut); await rider("Slashing"); res.whole = await claims(cut); for (let i = 0; i < 6; i++) await rider("Fire"); res.stack = names(e).filter(n => /^Fire/.test(n)).length; res.prof = a.system.attributes.prof;
    const x = tokenOf(e).x; await rider("Force"); await calm(12); res.push = tokenOf(e).x - x; res.gone = names(e).some(n => /^Force/.test(n)); await rider("Lightning"); res.mid = !!e.flags["midi-qol"]?.actions?.reaction;
    const evil = act(a, "Malevolent Cursed Energy", "Release"); w.foundryExtra.target(e); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(q => q.id)); const go = async die => { w.dice.length = 0; w.dice.push(die, die, die); await use(evil); await calm(14); w.dice.length = 0; const f = names(e).filter(n => /Fright/.test(n)).length; await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(q => q.id)); return f; }; res.evil = [await go(1), await go(20), await go(1)]; w.game.time.worldTime += 86401; res.day = await go(1); return res;`, true, player);
    assert.deepEqual(out, {base: 10, fire: 14, half: 9, whole: 14, stack: 4, prof: 4, push: 200, gone: false, mid: true, evil: [1, 0, 0], day: 1}, `player: ${player}`);
  }
});

test("GG True Warstaff sharpens the strike and a critical marks two seconds", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("G Warstaff", ["GG True Warstaff"], { level: 11, hp: 100 }); await w.startCombat(a, e); await calm(); const item = [...a.items].find(i => i.system.activities?.get?.("ZZWjjnXYDzLGYzpe")), hit = item.system.activities.get("ZZWjjnXYDzLGYzpe"), ink = item.system.activities.get("WIupivSvFPYC2xlv"); w.foundryExtra.target(e); const panels = () => [...e.effects].filter(x => x.flags.jjk5e?.mangaPanel).length;
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "G Warstaff" }, { name: "Warstaff" }]); res.plain = await rolled(() => hit.rollDamage({}, { configure: false }, {})); await use(act(a, "GG True Warstaff", "Bonus")); await calm(8); res.gg = await rolled(() => hit.rollDamage({}, { configure: false }, {})); let crit = null; w.Hooks.on("dnd5e.preRollAttackV2", c => queueMicrotask(() => { crit = c.rolls[0].options.criticalSuccess; }));
    w.dice.length = 0; w.dice.push(5); await hit.rollAttack({}, { configure: false }, {}); await calm(); res.crit = crit; w.dice.length = 0; await use(ink); await calm(10); res.one = panels(); w.dice.push(20); await hit.rollAttack({}, { configure: false }, {}); await calm(); w.dice.length = 0; await use(ink); await calm(12); res.two = panels(); await use(ink); await calm(12); res.three = panels(); return res;`, true, player);
    assert.deepEqual(out, {plain: [["1d4 + max(@abilities.wis.mod, @abilities.cha.mod)", "piercing"]], gg: [["2d4 + max(@abilities.wis.mod, @abilities.cha.mod)", "piercing"]], crit: 19, one: 1, two: 3, three: 4}, `player: ${player}`);
  }
});

test("Wing King Improvement and the natural 1 of Cursed Imbuement", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Rot", ["Wing King Improvement", "Cursed Imbuement"], { level: 11, hp: 100, system: { abilities: { str: { value: 10 }, dex: { value: 10 }, con: { value: 14 }, wis: { value: 20 }, int: { value: 10 }, cha: { value: 10 } } } }); await w.startCombat(a, e); await calm(); const bonus = act(a, "Wing King Improvement", "Bonus"), spit = act(a, "Rot Techniques", "Blood Spit"); w.foundryExtra.target(e); res.early = !!(await use(bonus)); await use(act(a, "Maximum: Wing King", "Bonus")); await calm(10); res.ev = changes(a, "Wing King")["flags.midi-qol.superSaver.dex"];
    const kinds = []; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === spit.id) kinds.push(x.activation.type); }); await a.update({ "flags.jjk5e.x": 1 }); await use(bonus); await calm(); res.flag = !!a.flags.jjk5e.rotBonus; w.foundryExtra.target(e); await use(spit); await calm(12); await use(spit); await calm(12); res.kinds = kinds;
    const b = await own(a), swing = [...b.system.activities.values()][0]; swing.attack.ability = "wis"; res.ab = swing.ability; w.dice.length = 0; w.dice.push(1, 2); await swing.rollAttack({}, { configure: false }, {}); await calm(10); w.dice.length = 0; res.broken = [b.flags.jjk5e?.shattered ?? false, b.system.equipped]; res.use = !!(await use(swing)); await b.update({ "system.equipped": true }); await calm(6); res.fixed = b.flags.jjk5e?.shattered ?? false;
    picks = { weapon: [b.id] }; answer(); await use(act(a, "Cursed Imbuement", "Imbue")); await calm(12); res.imb = names(a).filter(n => /Imbuement/.test(n)); res.dmg = await rolled(() => swing.rollDamage({}, { configure: false }, {})); return res;`, true, player);
    assert.deepEqual(out, {early: false, ev: "1", flag: true, kinds: ["special", "action"], ab: "wis", broken: [true, false], use: false, fixed: false, imb: ["Cursed Imbuement: Blade"], dmg: [["1d8 + @mod", "necrotic"]]}, `player: ${player}`);
  }
});

test("Reinforced Vermin and Grasping Hand", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Disaster Vermin", ["Reinforced Vermin", "Vermin Techniques"], { level: 11, hp: 100 }); await a.setFlag("jjk5e", "x", 1); await use(act(a, "Vermin of Disaster", "Create")); await calm(20); const k = tokens(/Swarm/)[0]; res.sw = !!k; const boost = act(a, "Reinforced Vermin", "Bonus"); w.foundryExtra.target(e); res.bad = !!(await use(boost)); w.foundryExtra.target(k.actor); const ce = ceOf(a).value; await use(boost); await calm(12); res.on = [ce - ceOf(a).value, k.actor.system.traits.size, k.width]; w.foundryExtra.target(k.actor); res.twice = !!(await use(boost));
    const bites = [...k.actor.items].filter(i => /^Bites/.test(i.name)); res.dice = []; for (const b of bites) { const act1 = [...b.system.activities.values()][0]; w.foundryExtra.target(e); res.dice.push((await rolled(() => act1.rollDamage({}, { configure: false }, {})))[0][0]); }
    const hand = act(a, "Vermin Techniques", "Grasping"); await k.update({ x: 1000, y: 1100 }); await at(e, 1300, 1100); w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(18, 2); await use(hand); await calm(12); w.dice.length = 0; res.near = names(e); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(q => q.id)); await at(e, 1500, 1100); w.foundryExtra.target(e); res.far = !!(await use(hand)); return res;`, true, player);
    assert.deepEqual(out, {sw: true, bad: false, on: [2, "lg", 2], twice: false, dice: ["4d4 + @mod", "2d4 + @mod"], near: ["Grappled (Vermin Techniques)"], far: false}, `player: ${player}`);
  }
});

test("Piercing Burst goes through whoever is in the path and is hit by the same roll", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Schrift X", ["Piercing Burst"], { level: 6, hp: 100 }); const back = other("Behind"), side = other("Aside"), high = other("Armored"); await at(back, 1300, 1000); await at(side, 1200, 1300); await at(high, 1500, 1000); await high.update({ "system.attributes.ac.value": 30 }); high.system.attributes.ac.value = 30; const bow = (await a.createEmbeddedDocuments("Item", [{ name: "Bow", type: "weapon", system: { equipped: true, type: { value: "simpleR" }, range: { value: 80, long: 320, units: "ft" }, damage: { base: { number: 1, denomination: 6, types: ["piercing"] } }, activities: { shotshotshotshot: { _id: "shotshotshotshot", type: "attack", name: "Shot", attack: { type: { value: "ranged", classification: "weapon" } }, range: { value: "80", units: "ft" }, activation: { type: "action" }, damage: { includeBase: true, parts: [] } } } } }]))[0]; const shot = [...bow.system.activities.values()][0];
    const go = async () => { const was = [back, side, high].map(hp); w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(15); await shot.rollAttack({}, { configure: false }, {}); await calm(); w.dice.length = 0; await shot.rollDamage({}, { configure: false }, {}); await calm(10); return [back, side, high].map((x, i) => was[i] - hp(x) > 0); };
    res.none = await go(); await use(act(a, "Piercing Schrift", "Phase")); await calm(8); res.burst = await go(); return res;`, true, player);
    assert.deepEqual(out, {none: [false, false, false], burst: [true, false, false]}, `player: ${player}`);
  }
});

test("Ley Line Extension rests far away; stopped time leaves lethargy; the last nail seals", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Dragon Vein", ["Ley Line Extension"], { level: 6, hp: 100 }); const pal = addCharacter(w, { name: "Pal", level: 6, hp: 50 }); w.foundryExtra.placeToken(pal, { x: 1000, y: 1100, disposition: 1 }); await use(act(a, "Ley Line Command", "Ley Line (3 CE, 1 minute)")); await calm(10); const L = a.items.find(i => i.name === "Ley Line Extension"); const d = L.effects.contents?.[0] ?? [...L.effects][0], o = d.toObject(); delete o._id; await pal.createEmbeddedDocuments("ActiveEffect", [{ ...o, origin: L.uuid }]); const f = () => [...pal.effects].map(x => x.disabled); await at(pal, 1000, 1200); await calm(8); res.near = f(); await at(pal, 1000, 2500); await calm(8); res.far = f(); await at(pal, 1000, 1100); await calm(8); res.back = f(); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => /^Ley Line/.test(x.name)).map(x => x.id)); await calm(10); res.end = f(); }
    { const [a] = kit("Golden Hour", ["Quick Pose", "Prime Time"], { level: 11, hp: 100 }); await use(act(a, "Quick Pose", "Reaction")); await calm(10); res.q = names(a); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(12); res.after = names(a); res.act = !!(await use(act(a, "Golden Week", "Action"))); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(8); res.ok = !!(await use(act(a, "Golden Week", "Action"))); await calm(6); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await use(act(a, "Quick Pose", "Golden Hour as")); await calm(8); res.hour = names(a); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await use(act(a, "Prime Time", "Extra")); await calm(8); const on = names(a); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(10); res.prime = [on, names(a)]; }
    { const [a, e] = kit("Straw Doll Technique", ["Maximum: Last Nail in the Coffin"], { level: 11, hp: 100 }); w.foundryExtra.target(e); const was = hp(e), ce = ceOf(a).value; await use(act(a, "Maximum: Last Nail in the Coffin", "Improved")); await calm(16); res.nail = [ce - ceOf(a).value, was - hp(e) > 0, names(e)]; const cut = kit("Shrine", [], { level: 11, hp: 100 })[0], seal = [...e.effects].find(x => /seal/.test(x.name)).toObject(); delete seal._id; await cut.createEmbeddedDocuments("ActiveEffect", [seal]); const paid = ceOf(cut).value, slash = act(cut, "Cleave", ""); w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(1, 1); await use(slash); await calm(14); w.dice.length = 0; res.seal = [paid - ceOf(cut).value > 0, w.chat.map(m => String(m.content ?? "")).some(x => /CD|DC/.test(x) && /Cleave/.test(x))]; } return res;`, true, player);
    assert.deepEqual(out, {near: [false], far: [true], back: [false], end: [], q: ["Quick Pose: your extra turn"], after: ["Quick Pose: lethargy"], act: false, ok: true, hour: ["Time Stop"], prime: [["Prime Time"], ["Prime Time: lethargy"]], nail: [8, true, ["Prone (Improved Resonance)", "Resonance seal"]], seal: [true, true]}, `player: ${player}`);
  }
});

test("The centipede keeps its hit points between forms and shares the damage", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Centipede Shroud", [], { level: 6, hp: 60 }); const last = () => [...w.game.messages].filter(m => /data-jjk5e-centipede/.test(m.content ?? "")).at(-1), on = act(a, "Cursed Centipede", "Centipede Shroud (3"); await use(on); await calm(10); const pool = () => [...a.effects].find(x => x.flags?.jjk5e?.centipedeShroud)?.flags.jjk5e.pool?.value ?? null; res.full = pool();
    await a.applyDamage([{ value: 12, type: "slashing" }]); await calm(8); res.hit = [hp(a), pool()]; await press(last(), "[data-jjk5e-centipede]"); await calm(8); res.moved = [hp(a), pool()]; { const card = last(), again = await press(card, "[data-jjk5e-centipede]"); res.once = [hp(a), pool(), again.disabled, !!card.flags.jjk5e.centipedeDone]; } await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(8); res.kept = a.flags.jjk5e.centipedeHP;
    await use(act(a, "Cursed Centipede", "Send the centipede out as a token (3")); await calm(20); const k = tokens(/Centipede/)[0]; res.tok = k && [k.actor.system.attributes.hp.value, k.actor.system.attributes.hp.max]; await k.actor.applyDamage([{ value: 5, type: "slashing" }]); await calm(8); await press(last(), "[data-jjk5e-centipede]"); await calm(8); res.you = [hp(a), k.actor.system.attributes.hp.value]; await k.delete(); await calm(10); await use(on); await calm(10); res.again = pool();
    await a.applyDamage([{ value: 40, type: "slashing" }]); await calm(8); await press(last(), "[data-jjk5e-centipede]"); await calm(10); res.dead = [hp(a), pool(), a.flags.jjk5e.centipedeHP ?? null]; await a.update({ "system.attributes.hp.value": 10 }); await use(on); await calm(10); await a.applyDamage([{ value: 15, type: "slashing" }]); await calm(10); res.over = [hp(a), pool()]; return res;`, true, player);
    assert.deepEqual(out, {full: 28, hit: [138, 28], moved: [150, 16], once: [150, 16, true, true], kept: 16, tok: [16, 28], you: [145, 16], again: 16, dead: [121, null, null], over: [0, 23]}, `player: ${player}`);
  }
});

test("Best Friend: both add your proficiency bonus while they flank, and only then", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Boogie Woogie", ["Maximum: Best Friend"], { level: 11, hp: 100 }); const pal = addCharacter(w, { name: "Pal", level: 1, hp: 50 }); w.foundryExtra.placeToken(pal, { x: 1200, y: 1000, disposition: 1 }); const mine = [...(await own(a)).system.activities.values()][0], his = [...(await own(pal)).system.activities.values()][0];
    const c = await w.startCombat(a, e, pal), hit = x => rolled(() => x.rollDamage({}, { configure: false }, {})); w.foundryExtra.target(pal); await use(act(a, "Maximum: Best Friend", "Choose")); await calm(12); w.foundryExtra.target(e); res.prof = [a, pal].map(x => x.system.attributes.prof); res.both = [(await hit(mine))[0][0], (await hit(his))[0][0]]; await at(pal, 1000, 1100); res.not = (await hit(mine))[0][0]; await c.delete?.(); await calm(10); w.Hooks.callAll("deleteCombat", c, {}, w.game.user.id); await calm(8); res.end = names(pal); return res;`);
  assert.deepEqual(out, { prof: [4, 2], both: ["1d8 + @mod + 4", "1d8 + @mod + 4"], not: "1d8 + @mod", end: [] });
});

test("Passing the repeated save of Malevolent Cursed Energy also gives immunity; Lightning stops reactions without Midi-QOL", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Shrine", ["Cursed Energy Trait Mastery", "Malevolent Cursed Energy"], { level: 11, hp: 100 }); const E = a.items.find(i => i.name === "Malevolent Cursed Energy"), give = async (item, n) => { const d = item.effects.find(x => x.name.startsWith(n)).toObject(); delete d._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...d, origin: item.uuid }]); await calm(8); };
    await give(E, "Frightened: dis"); const dc = [...E.system.activities.values()][0].save.dc.value; w.dice.length = 0; w.dice.push(20); await e.rollSavingThrow({ ability: "wis", target: dc }, { configure: false }, {}); await calm(8); res.immune = Object.keys(e.flags.jjk5e?.immuneTo ?? {}).length; await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id)); await give(E, "Frightened: dis"); res.after = names(e);
    const [b, f] = kit("Clone", ["Meant to be Expendable"], { level: 11, hp: 100 }); await w.startCombat(b, f); await calm(); const cards2 = async () => { const n = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? "")).length, had = n(); await b.applyDamage([{ value: 5, type: "slashing" }]); await calm(6); return n() - had; };
    res.free = await cards2(); await b.createEmbeddedDocuments("ActiveEffect", [{ name: "Lightning", flags: { jjk5e: { rider: {}, noReaction: true } } }]); res.stopped = await cards2(); return res;`, false);
  assert.deepEqual(out, { immune: 1, after: [], free: 1, stopped: 0 });
});

test("Pure rules of the leash and of the best Ignition", async () => {
  const F = await import("../scripts/jjk5e-finishers.mjs");
  assert.deepEqual([F.leash({ x: 0, y: 0 }, { x: 30, y: 40 }, 25), F.leash({ x: 0, y: 0 }, { x: 3, y: 4 }, 5)], [{ x: 15, y: 20 }, null]);
  assert.deepEqual([4, 9, 0].map((n) => F.bestIgnition([1, 2, 4, 6].map((x) => ({ name: `Ignition (${x} CE)` })), n)?.name ?? null), ["Ignition (4 CE)", "Ignition (6 CE)", null]);
});

test("The Love Hands stay in reach and follow; Fire of the Heart lights the best Ignition", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a] = kit("Heart Catch", ["Handy"].slice(1), { level: 2, hp: 60 }); await a.deleteEmbeddedDocuments("Item", [...a.items].filter(i => i.name === "Handy").map(i => i.id)); await use(act(a, "Hands of Love", "Create")); await calm(24); const hands = () => [...w.foundryExtra.scene.tokens].filter(k => k.actor?.flags?.jjk5e?.loveHand); res.n = hands().length; const h = hands()[0]; const far = k => Math.max(Math.abs(k.x - tokenOf(a).x), Math.abs(k.y - tokenOf(a).y)) / 20; const drag = x => w.Hooks.call("preUpdateToken", h, { x }, {}, w.game.user.id); res.stuck = [drag(3000), drag(1300), drag(1400)]; await h.update({ x: 1300, y: 1000 }); res.ok = h.x; await at(a, 1000, 2500); await calm(12); res.follow = hands().every(k => far(k) <= 15); res.apart = new Set(hands().map(k => k.x + "|" + k.y)).size; }
    { const [a] = kit("Blazing Courage", [], { level: 18, hp: 150 }); await use(act(a, "Ignition", "Ignition — 2")); await calm(8); const f = () => [...a.effects].filter(x => /^Ignition/.test(x.name)).map(x => [x.name, x.disabled]); res.lit = f(); res.prof = a.system.attributes.prof; await expand(a); await calm(20); res.open = f(); await w.game.modules.get("jjk5e").api.closeDomain(a); await calm(24); res.closed = f(); } return res;`, true, player);
    assert.deepEqual(out, {n: 2, stuck: [false, true, false], ok: 1300, follow: true, apart: 2, lit: [["Ignition (2 CE)", false]], prof: 6, open: [["Ignition (6 CE)", false]], closed: []}, `player: ${player}`);
  }
});

test("Cleave ignores what the failed save adapted to and takes a limb with 10 CE; Dismantle as a bonus action", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Shrine", [], { level: 11, hp: 100, ce: 500 }); const cut = act(a, "Cleave", "Cleave (1"), D = a.items.find(i => i.name === "Cleave"); const claims = async (types, key) => { await e.update({ "system.traits.dr.value": key === "dr" ? ["slashing"] : [], "system.traits.di.value": key === "di" ? ["slashing"] : [] }); const was = hp(e); await e.applyDamage([{ value: 20, type: "slashing" }], { originatingMessage: { getAssociatedActivity: () => cut, getAssociatedActor: () => a } }); await calm(); return was - hp(e); };
    res.before = [await claims(0, "dr"), await claims(0, "di")]; const o = [...D.effects][0].toObject(); delete o._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...o, origin: D.uuid }]); res.after = [await claims(0, "dr"), await claims(0, "di")]; await claims(0, "");
    let asked = 0; w.foundryExtra.autoDialogs({ pick: f => { const s = f.querySelector('[name="limb"][value="rarm"]'); if (s) { asked++; s.checked = true; } } }); w.foundryExtra.target(e); await e.update({ "system.details.cr": 1, "system.details.level": 1 }); await use(cut, { scaling: 4 }); await calm(16); const low = asked; w.dice.length = 0; w.dice.push(20, ...Array(14).fill(10)); w.foundryExtra.target(e); await use(cut, { scaling: 9 }); await calm(24); w.dice.length = 0; res.asked = [low, asked]; res.limb = e.flags.jjk5e?.limbs ?? null;
    const kinds = []; w.Hooks.on("dnd5e.postUseActivity", x => kinds.push(x.name)); await use(act(a, "Slicing and Severing", "Dismantle as a bonus")); await calm(14); res.kinds = kinds; return res;`, true, player);
    assert.deepEqual(out, {before: [10, 0], after: [20, 10], asked: [0, 1], limb: {rarm: "lost"}, kinds: ["Dismantle as a bonus action", "Dismantle (1+ CE, replaces an attack)"]}, `player: ${player}`);
  }
});

test("Nauseating Gravity, Conflagration with a weapon in hand and the energy that does not come back", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Antigravity System", [], { level: 11, hp: 100 }); w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(1, 1); await use(act(a, "Gravity Field", "Disorienting")); await calm(14); w.dice.length = 0; res.stun = names(e); }
    { const [a, e] = kit("Blazing Courage", [], { level: 11, hp: 100 }); const burn = act(a, "Maximum: Conflagration", "Action"); res.bare = !!(await use(burn)); await own(a); w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(1, 1); await use(burn); await calm(16); w.dice.length = 0; res.burn = names(e).sort(); }
    { const [a] = kit("Technique Extermination", [], { level: 11, hp: 100 }); const pool = [...a.items].find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 40 }); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "x", flags: { jjk5e: { noRegain: true } } }]); await pool.update({ "system.uses.spent": 10 }); res.held = pool.system.uses.spent; await pool.update({ "system.uses.spent": 45 }); res.pay = pool.system.uses.spent; await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await pool.update({ "system.uses.spent": 10 }); res.back = pool.system.uses.spent; } return res;`, true, player);
    assert.deepEqual(out, {stun: ["Stunned (Nauseating Gravity)", "Disoriented by gravity"], bare: false, burn: ["Prone (Maximum: Conflagration)", "Severe burns"], held: 40, pay: 45, back: 10}, `player: ${player}`);
  }
});

test("Windows of choices: escaped markup, the count that stops, the sum of a stepper and the answer of the window", { skip }, async () => {
  const I = await import("../scripts/jjk5e-ink-forms.mjs"), { JSDOM } = createRequire(import.meta.url)("jsdom");
  const bad = '"><img src=x>', page = (html) => { const { document } = new JSDOM(`<form>${html}</form>`).window; return document.querySelector("form"); };
  for (const html of [I.inkCard({ name: "a", value: bad, label: bad, note: bad, figure: bad }), I.inkGroup(bad, ""), I.inkPick("a", bad, [[bad, bad]]), I.inkStepper({ name: "a", label: bad, less: bad, more: bad }), I.inkTable(bad, [[0, bad]], [{ key: "k", label: bad, note: bad }]), I.inkVersus({ mine: 1, theirs: 2, me: bad, other: bad, text: bad })]) assert.equal(page(html).querySelector("img"), null, html);
  const form = page(I.inkGroup("Traits", ["a", "b", "c"].map((value) => I.inkCard({ name: "t", value, label: value, checked: value !== "c" })).join(""), { max: 2 }) + I.inkStepper({ name: "str", label: "Str", value: 2, max: 3, base: 15, less: "-", more: "+" }));
  I.refreshInk(form);
  assert.deepEqual([form.querySelector(".jjk-ink-count").textContent, [...form.querySelectorAll('[name="t"]')].map((x) => x.disabled), form.querySelector("[data-base]").textContent], ["2/2", [false, false, true], "17"]);
  form.querySelector('[value="a"]').checked = false; I.refreshInk(form);
  assert.equal(form.querySelector('[value="c"]').disabled, false);
  assert.deepEqual([...page(I.inkPick("v", "Who", [["x", "X"], ["", "Other"]])).elements.v.options].map((o) => o.selected), [true, false], "without a choice the first row is the one shown");
  // The window itself: blocked, solved with the stepper, answered, and cancelled.
  const seen = [], was = globalThis.foundry;
  const open = (act) => { globalThis.foundry = { applications: { api: { DialogV2: { wait: async (o) => { const { document } = new JSDOM(`<div id="w"><form>${o.content}${o.buttons.map((b) => `<button type="button" data-action="${b.action}"></button>`).join("")}</form></div>`).window, root = document.querySelector("#w"); o.render({}, { element: root }); return act(root, o); } } } } };
    return I.askInk({ title: "T", action: "Go", cancel: "No", content: I.inkStepper({ name: "n", label: "N", max: 1, less: "-", more: "+" }), check: (f) => (f.elements.n.value === "1" ? { text: "ready" } : { blocked: true, text: "one more" }), read: (f) => f.elements.n.value }); };
  try {
    const out = await open((root, o) => { const main = root.querySelector('[data-action="apply"]'), line = root.querySelector(".jjk-ink-line"), plus = root.querySelector('[data-step="1"]'); seen.push(main.disabled, line.textContent, main.getAttribute("aria-describedby") === line.id); plus.click(); plus.click(); seen.push(main.disabled, line.textContent); return o.buttons.find((b) => b.default).callback(null, { form: root.querySelector("form") }); });
    assert.deepEqual([seen, out, await open(() => "cancel"), await open(() => null)], [[true, "one more", true, false, "ready"], "1", null, null]);
  } finally { globalThis.foundry = was; }
});
