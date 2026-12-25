// 3.47: puppets, clones, cursed corpses, claws and rules of damage, used in the emulator. Skipped without jsdom.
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

test("Pure rules of puppets, flanks, dice, mutations and claws", async () => {
  const M = await import("../scripts/jjk5e-minions.mjs"), D = await import("../scripts/jjk5e-damage-rules.mjs");
  const known = [{ name: "A (Minor)", tier: "minor" }, { name: "B (Minor)", tier: "minor" }, { name: "C (Minor)", tier: "minor" }], ask = (points, traits) => M.puppetReady({ points, traits }, { cemod: 3, allowed: { minor: 2 }, known });
  assert.deepEqual([ask({ str: 3 }, ["A (Minor)"]), ask({ str: 2 }, []), ask({ str: 4, dex: -1 }, []), ask({ str: 1, dex: 1, con: 1 }, ["A (Minor)", "B (Minor)", "C (Minor)"]), ask({ str: 3 }, ["Z"])], [null, "points", "points", "traits", "traits"]);
  assert.deepEqual([M.puppetHP({ level: 6, die: 4, con: 15 }), M.puppetHP({ level: 1, die: 10, con: 14 })], [30, 8]);
  const t = { x: 5, y: 5 };
  assert.deepEqual([[{ x: 4, y: 5 }, { x: 6, y: 5 }], [{ x: 4, y: 4 }, { x: 6, y: 6 }], [{ x: 4, y: 5 }, { x: 5, y: 6 }], [{ x: 4, y: 5 }, { x: 6, y: 6 }]].map(([a, b]) => M.flanks(a, b, t)), [true, true, false, false]);
  assert.deepEqual([[1, 10], [1, 12], [2, 6]].map(([number, denomination]) => Object.values(M.nextDie({ number, denomination }))), [[1, 12], [2, 8], [2, 8]]);
  assert.deepEqual(M.mutationChanges(3, { picks: { save: "wis" } }), [["system.abilities.wis.proficient", 5, "1"]]); assert.equal(Object.keys(M.MUTATIONS).length, 12);
  assert.deepEqual([[3, false], [11, true], [6, true], [2, true]].map(([level, up]) => Object.values(D.clawRoom(level, up))), [[2, 0], [4, 2], [3, 1], [0, 0]]);
  assert.equal(D.clawsFit({ brutal: 2, pure: 2 }, { options: 3, upgraded: 1 }), false); assert.equal(D.clawsFit({ brutal: 1, wrong: 1 }, { options: 3, upgraded: 1 }), false);
  const count = (x) => ({ "@n": 3, "6 + 2": 8 }[x]);
  assert.deepEqual([D.luckyDice("(@n)d4 + 2", count), D.luckyDice("1d(6 + 2)", count), D.luckyDice("2d6 + 1d20", count, true), D.luckyDice("@mod + 5", count)], ["(2d4kh + 2d4kh + 2d4kh) + 2", "(2d8kh)", "12 + 1d20", "@mod + 5"]);
  const scale = [[1, "3d6"], [3, "5d8"], [11, "10d12"]]; assert.deepEqual([1, 5, 12].map((n) => D.halfFall(scale, n)), ["1d6", "2d8", "5d12"]);
});

test("Puppets: points and traits before the CE, their sheet, and Puppet Armor on and off", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Puppet Manipulation", ["Puppet Armor"], { level: 6, hp: 60 }); answer(); picks = { str: "2", dex: "2", con: "1", trait: ["Enhanced Defense", "Faster"] };
    const ce = ceOf(a).value; await use(act(a, "Ultimate Mechamaru", "Imbue")); await calm(20); const [k] = tokens(/Puppet/); res.ce = ce - ceOf(a).value; res.tok = tokens(/Puppet/).length; const p = k?.actor; res.sc = p && ["str", "dex", "con"].map(x => p.system.abilities[x].value); res.hp = p && [p.system.attributes.hp.value, p.system.attributes.hp.max]; res.items = p && [...p.items].map(i => i.name); res.on = p && [...p.items].flatMap(i => [...i.effects].map(x => [i.name, x.disabled]));
    picks = { ...picks, str: "5" }; res.bad = !!(await use(act(a, "Ultimate Mechamaru", "Imbue"))); await calm(12); res.tok2 = tokens(/Puppet/).length;
    await k.update({ x: 1000, y: 1100 }); w.foundryExtra.target(k.actor); const was = hp(a); await use(act(a, "Puppet Armor", "Action")); await calm(16); res.worn = [a.system.attributes.hp.temp, a.system.abilities.str.value, k.hidden, names(a), [...a.effects].flatMap(x => x.system?.changes?.length ? x.system.changes : x.changes).find(c => c.key === "system.attributes.ac.bonus")?.value]; await a.update({ "system.attributes.hp.temp": 5 }); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(16); res.off = [a.system.attributes.hp.temp, k.hidden, k.actor.system.attributes.hp.value]; return res;`, true, player);
    assert.deepEqual(out, { ce: 1, tok: 1, sc: [17, 15, 15], hp: [30, 30], items: ["Puppet", "Enhanced Defense (Minor)", "Faster Movement (Minor)", "Unarmed Strike"], on: [["Enhanced Defense (Minor)", false], ["Faster Movement (Minor)", false]], bad: false, tok2: 1,
      worn: [30, 17, true, ["Puppet Armor: Wooden Puppet"], "+2"], off: [0, false, 5] }, player ? "player" : "GM");
  }
});

test("Clones: one takes the hit, two more as a bonus action, a flank adds proficiency, a swap needs a clone", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Clone", ["Meant to be Expendable", "Unstoppable Legion"], { level: 11, hp: 100 }); await own(a); const cl = () => [...w.foundryExtra.scene.tokens].filter(k => k.flags?.jjk5e?.cloneOrigin); const ce = ceOf(a).value; const swap = act(a, "Four is a Party", "Swap"); res.none = !!(await use(swap)); 
     res.back = await reaction(a, 30, "slashing", "Meant to be Expendable"); await calm(20); res.exp = [ce - ceOf(a).value, cl().length, hp(a), cl()[0]?.actor.system.attributes.hp.value, [cl()[0]?.x, cl()[0]?.y], [tokenOf(a).x, tokenOf(a).y]];
     const ce2 = ceOf(a).value; await use(act(a, "Unstoppable Legion", "Create clones"), { scaling: 1 }); await calm(20); res.legion = [cl().length, ce2 - ceOf(a).value]; for (const k of cl().slice(1)) await k.delete(); await calm(); const [k] = cl();
     await at(a, 1000, 1000); await at(e, 1100, 1000); await k.update({ x: 1200, y: 1000 }); w.foundryExtra.target(e); const parts = async () => (await rolled(() => act(a, "Blade", "Swing").rollDamage({}, { configure: false }, {})))[0][0]; res.flank = await parts(); await k.update({ x: 1100, y: 1100 }); res.side = await parts();
     await a.setFlag("jjk5e", "cloneDeaths", [{ t: 0, at: Date.now() - 7000 }]); w.game.time.worldTime = 7; w.foundryExtra.target(k.actor); const ce3 = ceOf(a).value; res.swap = !!(await use(swap)); await calm(10); res.swapped = [ce3 - ceOf(a).value, tokenOf(a).x, tokenOf(a).y]; } return res;`, true, player);
    assert.deepEqual(out, { none: false, back: 30, exp: [4, 1, 150, 8, [1000, 1000], [900, 1000]], legion: [3, 8], flank: "1d8 + @mod + 4", side: "1d8 + @mod", swap: true, swapped: [1, 1100, 1100] }, player ? "player" : "GM");
  }
});

test("Cursed corpses: the favourite once, a repeated mutation is rolled again, Self Generation gives CE by the hour", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Cursed Corpse Creation", ["Mutate Specialist"], { level: 11 }); answer(); const corpse = addCharacter(w, { name: "Corpse", ce: 20, level: 1 }); await corpse.createEmbeddedDocuments("Item", [blade("Fists", "natural", 12, ["bludgeoning"])]); w.foundryExtra.placeToken(corpse, { x: 1000, y: 1100 }); const prized = act(a, "Maximum: Prized Creation", "Choose"); w.foundryExtra.target(e); res.no = !!(await use(prized));
     w.foundryExtra.target(corpse); picks = { a: "str", b: "con", mutation: ["1"], ability: "dex", move: "swim" }; for (const n of ["bad"]) { await use(prized); await calm(12); res.bad = names(corpse).length; } picks.mutation = ["4", "7", "9"]; const hp0 = corpse.system.attributes.hp.max; await use(prized); await calm(20); res.fx = names(corpse); res.str = corpse.system.abilities.str.value; res.dex = corpse.system.abilities.dex.value; res.die = corpse.items.find(i => i.name === "Fists").system.damage.base; res.pool = ceOf(corpse).max; res.again = !!(await use(prized)); await calm();
     const table = act(a, "Mutate Specialist", "Mutation table"); const roll = async n => { w.dice.length = 0; w.dice.push(n); w.Hooks.callAll("dnd5e.rollFormulaV2", [{ total: n }], { subject: table }); await calm(16); w.dice.length = 0; }; await roll(4); res.rep = names(corpse).length; await roll(12); res.gen = names(corpse).at(-1); corpse.items.find(i => i.flags?.jjk5e?.cePool).system.uses.spent = 5; const c0 = ceOf(corpse).value; w.game.time.worldTime += 7300; await w.Hooks.run("updateWorldTime", w.game.time.worldTime); await calm(); res.hour = ceOf(corpse).value - c0; } return res;`);
  assert.deepEqual(out, { no: false, bad: 0, fx: ["Maximum: Prized Creation", "Mutation: Hardened Frame", "Mutation: Energy Capacity", "Mutation: Improved Ability"], str: 20, dex: 20, die: { number: 2, denomination: 8, types: ["bludgeoning"] }, pool: 50, again: false, rep: 4, gen: "Mutation: Self Generation", hour: 2 });
});

test("Dark Claw: the options change the claws and leave other weapons alone", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Dark Claw", ["Cutting Edge"], { level: 11, hp: 100 }); await own(a); answer(); await use(act(a, "Claw", "Form")); await calm(); const pickIt = act(a, "Claws Modifications", "Choose"), strike = act(a, "Claw", "Claw strike"), blade1 = act(a, "Blade", "Swing"); const dm = async x => rolled(() => x.rollDamage({}, { configure: false }, {}));
     res.plain = await dm(strike); picks = { brutal: "2", elemental: "2", pure: "2", absorbing: "0", barbed: "0", element: "cold" }; await use(pickIt); await calm(); res.toomany = a.flags.jjk5e.darkClaws ?? null; picks = { ...picks, pure: "1" }; await use(pickIt); await calm(); res.saved = a.flags.jjk5e.darkClaws; res.claw = await dm(strike); res.blade = await dm(blade1);
     const crit = async x => { let c; const id = w.Hooks.on("dnd5e.preRollAttackV2", k => { queueMicrotask(() => { c = [k.rolls[0].options?.criticalSuccess ?? null, (k.rolls[0].parts ?? []).join("+")]; }); }); await x.rollAttack({}, { configure: false }, {}); await calm(3); w.Hooks.off?.("dnd5e.preRollAttackV2", id); return c; }; res.crit = [await crit(strike), await crit(blade1)];
     e.system.traits ??= {}; e.system.traits.dr = { value: new Set(["cold"]) }; e.system.traits.di = { value: new Set() }; const take = act => { const card = { getAssociatedActivity: () => act, flags: {} }; return e.calculateDamage([{ value: 20, type: "cold" }], { originatingMessage: card }).reduce((n, d) => n + d.value, 0); }; res.take = [take(strike), take(blade1)]; } return res;`);
  assert.deepEqual(out, { plain: [["1d6r<=2 + max(@abilities.wis.mod, @abilities.cha.mod)", "slashing"]], toomany: null, saved: { list: ["brutal+", "elemental+", "pure"], element: "cold" }, claw: [["1d6r<=2 + max(@abilities.wis.mod, @abilities.cha.mod) + 1d12r<=2 + 3 + 4", "cold"]],
    blade: [["1d8 + @mod", "slashing"]], crit: [[18, "9+3"], [20, "7"]], take: [20, 10] });
});

test("Miracle: dice twice, one at its maximum, and a total of 20 is a critical once", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; 
    { const [a, e] = kit("Miracle", ["Innate Luck"], { level: 11, hp: 100 }); await own(a);  const blind = act(a, "Blind Luck", "Blind Luck (Miracle)"); res.lucky = await rolled(() => blind.rollDamage({}, { configure: false }, {})); const form = { subject: act(a, "Miraculous Outcome", "Add"), rolls: [{ parts: ["1d(6 + 4)"] }] }; w.Hooks.callAll("dnd5e.preRollFormulaV2", form); res.form = form.rolls[0].parts; await use(act(a, "Innate Luck", "The next")); await calm(); res.fx = names(a); const f2 = { subject: form.subject, rolls: [{ parts: ["1d10"] }] }; w.Hooks.callAll("dnd5e.preRollFormulaV2", f2); await calm(); res.max = [f2.rolls[0].parts, names(a)];
     w.foundryExtra.target(e); const sw = act(a, "Blade", "Swing"); w.dice.length = 0; w.dice.push(8); await sw.rollAttack({}, { configure: false }, {}); await calm(6); res.last = a.flags.jjk5e.lastRolls?.attack?.total; w.Hooks.callAll("dnd5e.rollFormulaV2", [{ total: 9 }], { subject: form.subject }); await calm(10); res.said = [...w.game.messages].map(m => m.content ?? "").filter(c => /natural 20|=/.test(c)).slice(-3).map(c => c.replace(/<[^>]+>/g, "")); let crit = null; w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { crit = !!c.isCritical; }); }); await sw.rollDamage({}, { configure: false }, {}); const one = crit; await sw.rollDamage({}, { configure: false }, {}); res.crit = [one, crit]; }
    return res;`);
  assert.deepEqual(out, { lucky: [["(2d4kh + 2d4kh + 2d4kh + 2d4kh + 2d4kh) + @prof", "temphp"]], form: ["(2d10kh)"], fx: ["Innate Luck: maximum"], max: [["10"], []], last: 15, said: ["1d20 + 715", "attack roll: 15 + 9 = 24. It counts as a natural 20.", "Miraculous Outcome: It hits Enemy.Nothing of the first result had been applied."], crit: [true, false] });
});

test("Dense shield, Shatter, Panacea and the free Schrift: what each one needs and what it leaves", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; 
    { const [a, e] = kit("Antigravity System", ["Dense Antigravity Shield"], { level: 11, hp: 100 }); const dense = act(a, "Dense Antigravity Shield", "Extra"); res.no = !!(await use(dense)); await use(act(a, "Antigravity Shield", "Reaction")); await calm(); w.dice.length = 0; w.dice.push(5, 5, 5, 5, 5); await use(dense); await calm(10); w.dice.length = 0; const ch = changes(a, "Antigravity Shield"); res.dense = [ch["system.traits.dm.amount.psychic"], ch["system.traits.dm.amount.fire"], ch["flags.midi-qol.grants.disadvantage.attack.all"], names(a)]; }
    { const [a, e] = kit("Ice Formation", ["Maximum: Shatter"], { level: 11 }); const sh = act(a, "Maximum: Shatter", "Shatter"); w.foundryExtra.target(e); res.ice0 = !!(await use(sh)); const ice = a.items.find(i => i.name === "Ice Creation"), fx = [...ice.effects].find(x => /estrained/.test(x.name) || [...(x.statuses ?? [])].includes("restrained")); const { _id, ...d } = fx.toObject(); await e.createEmbeddedDocuments("ActiveEffect", [{ ...d, origin: ice.uuid, transfer: false, disabled: false }]); await calm(); res.held = names(e).length; const n = [...w.game.messages].length; res.ice = !!(await use(sh)); await calm(12); res.free = [names(e), [...w.game.messages].length > n]; }
    { const [a, e] = kit("Pain Killer", ["Maximum: Panacea"], { level: 11 }); const p = act(a, "Maximum: Panacea", "Panacea"); w.foundryExtra.target(e); res.up = !!(await use(p)); await e.update({ "system.attributes.hp.value": 0 }); await calm(); await use(p); await calm(14); res.pan = [hp(e), e.system.attributes.hp.temp, names(e)]; }
    { const [a, e] = kit("Schrift X", ["Maximum: Sancrosanct"], { level: 11 }); const ph = act(a, "Piercing Schrift", "Phase"), cost = async () => { const c = ceOf(a).value; await use(ph); await calm(); return c - ceOf(a).value; }; res.s0 = await cost(); await use(act(a, "Maximum: Sancrosanct", "Intang")); await calm(); const c = await w.startCombat(a, e); res.s = [await cost(), await cost()]; await c.next(); await c.next(); res.s2 = await cost(); await c.end(); }
    return res;`);
  assert.deepEqual(out, { no: false, dense: ["-25", "-25", "1", ["Antigravity Shield"]], ice0: false, held: 1, ice: true, free: [[], true], up: false, pan: [10, 16, ["Pain Killer"]], s0: 1, s: [0, 1], s2: 0 });
});

test("Resistances that a feature ignores and damage that a success avoids", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const card = (act, scaling) => ({ getAssociatedActivity: () => act, flags: scaling === undefined ? {} : { dnd5e: { scaling } } }), sum = l => l.reduce((n, d) => n + d.value, 0);
    { const [a, e] = kit("Love Rendezvous", [], { level: 11 }); const hit = act(a, "Love Rendezvous", "Star collision"); res.col = await rolled(() => hit.rollDamage({}, { configure: false }, {})); a.system.details.level = 18; e.system.traits ??= {}; e.system.traits.dr = { value: new Set(["force"]) }; res.f18 = sum(e.calculateDamage([{ value: 20, type: "force" }], { originatingMessage: card(hit) })); a.system.details.level = 11; res.f11 = sum(e.calculateDamage([{ value: 20, type: "force" }], { originatingMessage: card(hit) })); }
    { const [a, e] = kit("Teleportation", ["Offensive Shunt"], { level: 11 }); e.system.traits ??= {}; e.system.traits.dr = { value: new Set(["force"]) }; const s = act(a, "Offensive Shunt", "Action"), big = act(a, "Offensive Shunt", "Into"); res.shunt = sum(e.calculateDamage([{ value: 20, type: "force" }], { originatingMessage: card(s) })); res.big = await rolled(() => big.rollDamage({}, { configure: false }, {})); const was = hp(e); await use(big); await calm(10); res.bigHit = [was > hp(e), names(e)]; }
    { const [a, e] = kit("Earth Manipulation", ["Rock Burst"], { level: 11 }); const t = other("T2"); w.foundryExtra.target(e, t); const x = act(a, "Rock Burst", "Reaction"); const go = async (scaling, dice) => { const h = [hp(e), hp(t)]; w.dice.length = 0; w.dice.push(...dice); await use(x, { scaling }); await calm(12); w.dice.length = 0; return [h[0] - hp(e), h[1] - hp(t)]; }; res.rock0 = await go(0, [10, 20, 1]); res.rock1 = await go(1, [10, 10, 20, 1]); }
    { const [a, e] = kit("Missile Fist", [], { level: 5 }); const t = other("T3"); w.foundryExtra.target(e); const m = act(a, "Maximum: Brutal Bombardment", "Brutal"), sp = act(a, "Maximum: Brutal Bombardment", "Splash"); const was = hp(e); w.dice.length = 0; w.dice.push(...Array(13).fill(4), 20); /* 9d8 and 4d10, and the save */ await use(m, { scaling: 0 }); await calm(12); w.dice.length = 0; res.wave = was - hp(e); res.splash = await rolled(() => sp.rollDamage({}, { configure: false }, {})); }
    return res;`);
  // 3.51: one die for every 5 ft, as the manual says, instead of two for every 10.
  assert.deepEqual(out, { col: [["1d6", "force"]], f18: 20, f11: 10, shunt: 20, big: [["2 * (@prof)d6", "force"]], bigHit: [true, ["Restrained (Offensive Shunt)"]], rock0: [0, 10], rock1: [10, 20], wave: 18, splash: [["(3 + 3 * (1 + floor(min(@details.level, 5) / 5)))d8", "necrotic"]] });
});

test("A destroyed summon takes its time, excludes its twin and leaves with its summoner", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; 
    { const [a, e] = kit("Moon Dregs", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); answer(); const lunar = act(a, "Lunar Jellyfish", "Summon Moon Dregs (5"), solar = act(a, "Solar Jellyfish", "Summon"), size = act(a, "Lunar Jellyfish", "Resize"); res.no = !!(await use(size)); await calm(); await use(lunar); await calm(16); const [k] = tokens(/Moon Dregs/); res.solar = !!(await use(solar)); picks = { size: "lg" }; await use(size); await calm(14); res.size = [k.width, k.actor.system.traits.size]; await k.actor.update({ "system.attributes.hp.value": 0 }); await calm(12); await k.delete(); await calm(12); const ce = ceOf(a).value; res.wait = !!(await use(lunar)); res.paid = ce - ceOf(a).value; w.game.time.worldTime += 61; res.later = !!(await use(lunar)); await calm(14); }
    { const [a, e] = kit("Eight Heads", [], { level: 11 }); const f = act(a, "Fangs of Orochi", "Summon"); await use(f, { scaling: 7 }); await calm(20); const all = () => tokens(/Fang/); res.fangs = all().length; for (const k of all().slice(0, 2)) { await k.actor.update({ "system.attributes.hp.value": 0 }); await calm(8); await k.delete(); await calm(8); } res.left = all().length; res.again = !!(await use(f, { scaling: 0 })); await calm(10); await a.update({ "system.attributes.hp.value": 0 }); await calm(20); res.down = all().length; }
    return res;`, true, player);
    assert.deepEqual(out, { no: false, solar: false, size: [2, "lg"], wait: false, paid: 0, later: true, fangs: 8, left: 6, again: false, down: 0 }, player ? "player" : "GM");
  }
});

test("Bird Strike rolls its limb, the armour dashes, Gourmand feeds", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; 
    { const [a, e] = kit("Black Bird Manipulation", ["Maximum: Kamikaze"], { level: 11 }); await a.update({ "flags.jjk5e.techTrackers.crows": { value: 4 } }); const says = () => w.chat.filter(m => /limb/i.test(m.flavor ?? "")).length; const go = async (it, n) => { const x = act(a, it, n), b = says(); w.dice.length = 0; w.dice.push(...Array(10).fill(5), 1, 2, 3); w.foundryExtra.target(e); const r = await use(x); await calm(12); w.dice.length = 0; return [!!r, says() - b]; }; res.bird = await go("Bird Strike", "Action"); res.kami = await go("Maximum: Kamikaze", "Bird Strike with another"); res.crows = a.flags.jjk5e.techTrackers.crows; }
    { const [a, e] = kit("Construction", [], { level: 11 }); const dash = act(a, "Insectoid Armor", "Free Dash"); res.no = !!(await use(dash)); await use(act(a, "Insectoid Armor", "Bonus")); await calm(); await use(dash); await calm(); res.dash = [names(a), changes(a, "Insectoid Dash")]; }
    { const [a, e] = kit("Voracity", ["Gourmand"], { level: 11, hp: 100 }); await a.setFlag("jjk5e", "devourMemory", [{ memory: "m1", group: "sense", name: "Old sense", from: "Ogre", source: "x", changes: [], data: null, hp: 60 }]); w.foundryExtra.autoDialogs({ pick: f => { const r = f.querySelector('[name="ability"]'); if (r) r.checked = true; } }); await use(act(a, "Regurgitation", "Regurg")); await calm(16); res.temp = a.system.attributes.hp.temp; }
    return res;`);
  assert.deepEqual(out, { bird: [true, 1], kami: [true, 2], crows: { value: 2 }, no: false, dash: [["Insectoid Armor", "Insectoid Dash"], { "system.attributes.movement.all": "2" }], temp: 30 });
});

test("Seance: whom, what and the price first; each turn 1 CE and a save; everything leaves at the end", { skip }, async () => {
  const S = await import("../scripts/jjk5e-seance.mjs");
  assert.deepEqual([S.seanceLimit(5, 3, false), S.seanceLimit(5, 3, true), S.soulRoom(true), S.soulRoom(false), S.soulDC({ prof: 4, cha: 3, perfect: 5 }), S.bodyTemp({ level: 5, prof: 3 }), S.bodyTemp({ level: 5, prof: 3, blessed: true }), S.bodyTemp({ level: 5, prof: 3, overload: true, hp: 88 })], [6, 8, 2, 1, 10, 3, 8, 88]);
  for (const player of [false, true]) {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Seance", ["Cling to Life", "Perfect Ritual"], { level: 11, hp: 100, ce: 9 }); answer(); await a.createEmbeddedDocuments("Item", [{ name: "Own trick", type: "feat", system: { activities: { owntrick00000001: { _id: "owntrick00000001", type: "utility", name: "Trick", activation: { type: "special" } } } }, flags: { jjk5e: { technique: "Shrine" } } }]);
    const dead = addCharacter(w, { name: "Old Master", level: 12, items: ["Dismantle", "Cleave", "Domain Expansion: Malevolent Shrine"].filter(n => docs("techniques").some(d => d.name === n)), system: { abilities: { str: { value: 19 }, dex: { value: 9 }, con: { value: 15 }, cha: { value: 16 }, wis: { value: 10 }, int: { value: 10 } }, attributes: { prof: 4, hp: { value: 0, max: 88 } }, details: { level: 12 } } }); await dead.createEmbeddedDocuments("Item", [{ name: "Keen Eye", type: "feat", system: {} }]); w.foundryExtra.placeToken(dead, { x: 1000, y: 1100 });
    const start = act(a, "Seance", "Seance (full"), trick = act(a, "Own trick", "Trick"); const id = tokenOf(dead).id; picks = { dead: id, physical: ["on"], soul: [], vessel: "" };
    w.foundryExtra.autoDialogs({ pick: f => { const q = n => f.querySelector('[name="' + n + '"]'); if (q("dead")) { q("dead").value = id; q("soul").checked = true; q("physical").checked = true; } const list = [...f.querySelectorAll('[name="feature"]')]; res.offer ??= list.length || undefined; list.slice(0, 2).forEach(b => { b.checked = true; }); } });
    const ce = ceOf(a).value; await use(start); await calm(20); res.ce = ce - ceOf(a).value; res.fx = names(a); res.str = a.system.abilities.str.value; res.temp = a.system.attributes.hp.temp; res.items = [...a.items].filter(i => i.flags?.jjk5e?.seanced).map(i => i.name); res.own = !!(await use(trick)); res.dc = a.effects.find ? [...a.effects].find(x => x.flags?.jjk5e?.seance).flags.jjk5e.seance.dc : null;
    const n0 = ceOf(a).value; w.dice.length = 0; w.dice.push(20, 20, 20); const c = await w.startCombat(a, e); await calm(); w.dice.length = 0; w.dice.push(20); await c.next(); w.dice.length = 0; w.dice.push(1); await c.next(); await calm(12); res.turn = [n0 - ceOf(a).value, names(a)]; const pool = [...a.items].find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": Number(pool.system.uses.max) }); const was = hp(a); await c.next(); await c.next(); await calm(12); res.cling = [was - hp(a), a.system.attributes.hp.tempmax, names(a).length]; await a.items.find(i => i.name === "Cling to Life").delete(); await c.next(); await c.next(); await calm(14); res.end = [names(a), [...a.items].filter(i => i.flags?.jjk5e?.seanced).length]; await a.longRest({ dialog: false, chat: false }); await calm(); res.rest = [a.system.attributes.hp.tempmax, a.flags.jjk5e.clingLoss]; return res;`, true, player);
  assert.deepEqual(out, { offer: 3, ce: 4, fx: ["Seance: Old Master"], str: 19, temp: 15, items: ["Dismantle", "Cleave", "Keen Eye"], own: true, dc: 10, turn: [2 /* its first turn, when the combat starts, and the next one */, ["Seance: Old Master", "Possessed by Old Master"]], cling: [5, -5, 2], end: [[], 0], rest: [0, 0] }, `player: ${player}`);
  }
  const plain = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Seance", [], { level: 2, hp: 30 }); await a.deleteEmbeddedDocuments("Item", [...a.items].filter(i => /Blessing|Black|Ritual/.test(i.name)).map(i => i.id)); await a.createEmbeddedDocuments("Item", [{ name: "Own trick", type: "feat", system: { activities: { owntrick00000001: { _id: "owntrick00000001", type: "utility", name: "Trick", activation: { type: "special" } } } }, flags: { jjk5e: { technique: "Shrine" } } }]); await e.update({ "system.attributes.hp.value": 0, "system.details.cr": 9 });
    const start = act(a, "Seance", "Seance (full"), trick = act(a, "Own trick", "Trick"), ce = ceOf(a).value; let list = [], both = false; w.foundryExtra.autoDialogs({ pick: f => { const q = n => f.querySelector('[name="' + n + '"]'); if (q("dead")) { list = [...q("dead").options].map(o => o.textContent); q("physical").checked = both; } } });
    await use(start); await calm(16); res.strong = [list.length, names(a).length, ceOf(a).value === ce]; both = true; await e.update({ "system.details.cr": 3 }); await use(start); await calm(16); res.on = [list.length, names(a), ce - ceOf(a).value]; res.own = !!(await use(trick)); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); await calm(); res.after = !!(await use(trick)); return res;`);
  assert.deepEqual(plain, { strong: [1, 0, true], on: [2, ["Seance: Enemy"], 2], own: false, after: true });
  // Someone who is not on the scene: the window asks for the DC of the soul.
  const away = run(HELP + SWORD + WORLD + `const [a] = kit("Seance", [], { level: 2, hp: 30 }), start = act(a, "Seance", "Seance (full"), ce = ceOf(a).value; w.foundryExtra.autoDialogs({ pick: f => { const q = n => f.querySelector('[name="' + n + '"]'); if (q("dead")) { q("dead").value = ""; q("physical").checked = false; q("soul").checked = true; } if (q("dc")) q("dc").value = "15"; } });
    await use(start); await calm(16); const e = [...a.effects].find(x => x.flags?.jjk5e?.seance); return [e?.flags.jjk5e.seance.dc, e?.flags.jjk5e.seance.soul, ce - ceOf(a).value];`);
  assert.deepEqual(away, [15, true, 2]);
});

test("Pure rules of what follows a save or a d20", async () => {
  const O = await import("../scripts/jjk5e-outcomes.mjs");
  assert.deepEqual([O.neuroTier(17, 17), O.neuroTier(13, 17), O.neuroTier(12, 17)], ["success", "fail", "badly"]);
  assert.deepEqual([O.blackenedNext(0, 0), O.blackenedNext(undefined, 4), O.blackenedNext(3, 3), O.blackenedNext(3, 1)], [1, 1, null, 2]);
  assert.deepEqual([O.swappedTotal({ total: 25, natural: 18 }, 3), O.swappedTotal({ total: 9, natural: null }, 3)], [10, null]);
  assert.deepEqual(["@scale.warrior.die + @mod", "1 + @mod", "1d4", "@mod"].map((x) => O.fistFormula(x, "3d8")), ["3d8 + @mod", "3d8 + @mod", "3d8", "3d8 + @mod"]);
});

test("Blackened Blood and Crippling Neurotoxin follow the save, as GM and as player, and without Midi-QOL", { skip }, () => {
  for (const player of [false, true]) {
    const black = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Rot", ["Blackened Blood"], { level: 11, hp: 100 }); await e.update({ "system.attributes.exhaustion": 0 }); const spit = act(a, "Rot Techniques", "Blood Spit"), wave = act(a, "Rot Techniques", "Crimson Rain");
    const save = async (activity, die) => { w.dice.length = 0; w.dice.push(...Array(12).fill(die)); await use(activity); await calm(12); w.dice.length = 0; return [e.system.attributes.exhaustion, e.flags.jjk5e?.blackened?.[a.id] ?? 0]; };
    res.dc = spit.save.dc.value; res.near = await save(spit, res.dc - 3); res.bad = await save(spit, 1); res.dex = await save(wave, 1); res.two = await save(spit, 1); res.three = await save(spit, 1); res.cap = await save(spit, 1); await e.update({ "system.attributes.exhaustion": 1 }); res.again = await save(spit, 1); return res;`, true, player);
    assert.deepEqual(black, { dc: 17, near: [0, 0], bad: [1, 1], dex: [1, 1], two: [2, 2], three: [3, 3], cap: [3, 3], again: [2, 2] }, `player: ${player}`);
    const neuro = run(HELP + SWORD + WORLD + `const res = {}; for (const [k, die] of [["ok", 19], ["fail", 13], ["bad", 1], ["plain", 1]]) { const [a, e] = kit("Moon Dregs", ["Maximum: Crippling Neurotoxin"], { level: 11, hp: 100 }); await w.startCombat(a, e); await calm(); const ready = act(a, "Maximum: Crippling Neurotoxin", "Enhance"), nox = act(a, "Noxious Poison", "Noxious"); const ce = ceOf(a).value; w.foundryExtra.target(e); if (k !== "plain") await use(ready); await calm(8); const paid = ce - ceOf(a).value, had = names(a).filter(n => /Neurotoxin/.test(n)).length; w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(...Array(8).fill(die)); await use(nox); await calm(14); w.dice.length = 0; res[k] = [paid, had, names(e), names(a).filter(n => /Neurotoxin/.test(n)).length, nox.save.dc.value]; await w.game.combat?.delete?.(); }
    return res;`, true, player);
    assert.deepEqual(neuro, { ok: [8, 1, ["Neurotoxin: poisoned 1 minute (3 exhaustion)"], 0, 17], fail: [8, 1, ["Stunned (Crippling Neurotoxin)", "Neurotoxin: poisoned 8 hours (3 exhaustion)"], 0, 17],
      bad: [8, 1, ["Paralyzed (Crippling Neurotoxin)", "Neurotoxin: poisoned 24 hours (3 exhaustion)"], 0, 17], plain: [0, 0, ["Poisoned (Noxious Poison)"], 0, 17] }, `player: ${player}`);
  }
  const native = run(HELP + SWORD + WORLD + `const [a, e] = kit("Rot", ["Blackened Blood"], { level: 11, hp: 100 }), spit = act(a, "Rot Techniques", "Blood Spit"), res = [];
    for (const [origin, total] of [["A", 2], ["A", 2], ["B", 15], ["C", 1]]) { w.Hooks.callAll("createChatMessage", { id: "m" + origin, type: "save", speaker: { actor: e.id, token: tokenOf(e).id }, system: { activity: { uuid: spit.uuid }, origin }, rolls: [{ total, options: { target: 17 } }] }, {}, w.game.user.id); await calm(8); res.push(e.system.attributes.exhaustion); } return res;`, false);
  assert.deepEqual(native, [1, 1, 1, 2]);
});

test("Armored Missile Fist: AC only with bare hands, and the unarmed strikes are Missile Fists", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const [a, e] = kit("Missile Fist", ["Armored Missile Fist"], { level: 11, hp: 100, system: { abilities: { str: { value: 12 }, dex: { value: 14 }, con: { value: 14 }, wis: { value: 20 }, int: { value: 10 }, cha: { value: 10 } }, details: { level: 11 } } });
    await a.createEmbeddedDocuments("Item", [{ ...docs("class-features").find(d => d.name === "Unarmed Strike (Warrior)") }]); const fist = () => [...a.items.find(i => /^Unarmed Strike/.test(i.name)).system.activities.values()][0]; res.ability = fist().ability;
    const ac = () => a.system.attributes.ac.value; const before = ac(); res.first = await rolled(() => fist().rollDamage({}, { configure: false }, {}));
    await use(act(a, "Armored Missile Fist", "Bonus")); await calm(8); res.ac = ac() - before; res.val = changes(a, "Armored Missile Fist"); res.rd = a.getRollData().jjk.bare;
    let atk = null; const id = w.Hooks.on("dnd5e.preRollAttackV2", c => queueMicrotask(() => { atk ??= c.rolls[0].parts; })); await fist().rollAttack({}, { configure: false }, {}); await calm(2); res.atk = atk; res.dmg = await rolled(() => fist().rollDamage({}, { configure: false }, {}));
    const b = await own(a); await calm(); res.held = [a.getRollData().jjk.bare, ac() - before]; await b.update({ "system.equipped": false }); await a.update({ "flags.x.y": 1 }); await calm(); res.free = [a.getRollData().jjk.bare, ac() - before]; return res;`);
  assert.deepEqual(out, { ability: "str", first: [["@scale.warrior.die + @mod", "bludgeoning"]], ac: 2, val: { "system.attributes.ac.bonus": "+ 2 * @jjk.bare" }, rd: 1, atk: ["5", "4"], dmg: [["3d8 + @mod + 4", "necrotic"]], held: [0, 0], free: [1, 2] });
});

test("Omniscient Reader's Viewpoint keeps a d20 per turn and puts it in the last roll; Greater Foresight gives the enemy a third die", { skip }, () => {
  const out = run(HELP + SWORD + WORLD + `const res = {}; const F = "Maximum: Omniscient Reader’s Viewpoint"; const [a, e] = kit("G Warstaff", [F, "Greater Foresight"], { level: 20, hp: 100, system: { attributes: { prof: 6, hp: { value: 100, max: 100 } }, details: { level: 20 } } }); const ink = [...a.items].find(i => i.flags?.jjk5e?.technique === "G Warstaff");
    const panel = () => ({ name: "Manga panel", origin: ink.uuid, flags: { jjk5e: { mangaPanel: true, technique: "G Warstaff" } } }); const sword = await own(e), swing = () => [...e.items.find(i => i.name === "Blade").system.activities.values()][0];
    const c = await w.startCombat(a, e); await calm(); const swap = act(a, F, "Reaction"), store = act(a, F, "Start"); res.none = !!(await use(store)); await e.createEmbeddedDocuments("ActiveEffect", [panel(), panel(), panel(), panel(), panel()]); await c.next(); await c.next(); await calm(8); res.five = a.flags.jjk5e.storedDie ?? null;
    await e.createEmbeddedDocuments("ActiveEffect", [panel()]); await c.next(); w.dice.length = 0; w.dice.push(3); await c.next(); await calm(10); w.dice.length = 0; res.kept = a.flags.jjk5e.storedDie?.die; res.noRoll = !!(await use(swap));
    await c.next(); w.foundryExtra.target(a); w.dice.push(18); await swing().rollAttack({}, { configure: false }, {}); await calm(8); w.dice.length = 0; const last = e.flags.jjk5e.lastRolls?.attack; res.nat = last?.natural; const first = last.total; const seen = w.chat.length; await use(swap); await calm(10); res.left = a.flags.jjk5e.storedDie ?? null; res.text = w.chat.slice(seen).map(m => String(m.content ?? m).replace(/<[^>]+>/g, "")).filter(x => /the d20 becomes/.test(x)); res.want = [first, last.total];
    res.unused = await (async () => { w.dice.push(9); await c.next(); await calm(8); const one = a.flags.jjk5e.storedDie?.die; await c.next(); w.dice.length = 0; w.dice.push(11); await c.next(); await calm(8); return [one, a.flags.jjk5e.storedDie?.die]; })();
    const roll = () => ({ d20: { modifiers: ["dis"] }, resetFormula() { this.done = true; } }), fire = () => { const r = roll(); w.Hooks.callAll("dnd5e.postAttackRollConfiguration", [r], { subject: swing() }, {}, {}); return [r.d20.modifiers[0], !!r.done]; };
    w.foundryExtra.target(a); res.before = fire(); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Foresight", origin: ink.uuid, flags: { jjk5e: { versusOrigin: "disadvantage", technique: "G Warstaff" } } }]); res.three = fire(); return res;`);
  assert.deepEqual(out, { none: true, five: null, kept: 3, noRoll: false, nat: 18, left: null, text: ["Enemy, attack roll: the d20 becomes 3. Total 21, now 6."], want: [21, 6], unused: [9, 11], before: ["dis", false], three: ["dis2", true] });
});
