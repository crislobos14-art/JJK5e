// 3.44: rules of innate techniques the table resolved by hand, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { saveEdges } from "../scripts/jjk5e-save-edges.mjs";
import { mixedProperties, moreDice, passesTwenty, straightRun } from "../scripts/jjk5e-advanced.mjs";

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

const SCENE = `const scene = (a, e) => { w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); if (e) { w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.target(e); } w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); };
  /** Formulas of every damage roll made while fn runs. */
  const formulas = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollDamageV2", c => { out.push(c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? [...(r.options?.types ?? [])][0]])); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return out; };`;


const HELP = `const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); }, hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
  const at = async (x, px, py) => { await tokenOf(x).update({ x: px, y: py }); await calm(2); };
  const cards = key => [...w.game.messages].filter(m => m.flags?.jjk5e?.[key]);
  /** Draws a chat card and presses one of its buttons. */
  const press = async (message, selector) => { const box = w.context.document.createElement("div"); box.innerHTML = message.content; w.Hooks.callAll("renderChatMessageHTML", message, box); const b = box.querySelector(selector); b.click(); await calm(10); return b; };
  const expand = async a => { const item = a.items.find(i => i.flags?.jjk5e?.domainActivity); await use(item.system.activities.get(item.flags.jjk5e.domainActivity)); await calm(); return item; };
  const reaction = async (x, value, type = "slashing", item = "") => { const list = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? "")), had = list().length; await x.applyDamage([{ value, type }]); await calm(); const card = list().at(-1); if (list().length === had) return null; const before = hp(x); await press(card, "[data-jjk5e-dmgreact]" + (item ? '[data-item="' + x.items.find(i => i.name === item).id + '"]' : "")); return hp(x) - before; };\n`;

test("Pure rules: initiative 20, straight lines, dice and mixed weapons", () => {
  assert.deepEqual([[25, 20, 5], [25, 22, 5], [18, 3], [30, 25]].map((t) => t.map((_, i) => passesTwenty(t, i))), [[false, true, false], [false, false, true], [true, false], [false, false]]);
  const a = straightRun(null, { x: 0, y: 0 }, { x: 200, y: 0 }, 0.05, "k"), b = straightRun(a, { x: 200, y: 0 }, { x: 300, y: 0 }, 0.05, "k");
  assert.deepEqual([a.feet, b.feet], [10, 15]);
  assert.equal(straightRun(b, { x: 300, y: 0 }, { x: 300, y: 100 }, 0.05, "k").feet, 5);
  assert.equal(straightRun(b, { x: 300, y: 0 }, { x: 400, y: 0 }, 0.05, "other").feet, 5);
  assert.deepEqual(["1d6 + @mod", "d8", "3"].map((p) => moreDice(p, 2)), ["3d6 + @mod", "3d8", "3"]);
  assert.deepEqual(mixedProperties(["lgt", "fin"], ["hvy", "two"]), ["fin", "hvy", "two"]);
  assert.deepEqual(mixedProperties(["lgt"], ["hvy", "two"], "light"), ["lgt", "two"]);
});

test("Every declared pulse, domain turn and reaction points at something that exists", async () => {
  const { readFileSync } = await import("node:fs");
  let pulses = 0;
  for (const pack of ["techniques", "feats"]) for (const doc of JSON.parse(readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents) {
    const f = doc.flags?.jjk5e ?? {}, acts = doc.system.activities ?? {};
    for (const [id, rule] of Object.entries(f.domainPulse ?? {})) { pulses++; assert.ok(acts[id], doc.name); assert.ok(["all", "foes", "choice", "self"].includes(rule.who), doc.name); }
    if (f.domain) for (const [id, a] of Object.entries(acts)) if (/initiative\s*20/i.test(a.name)) assert.ok(f.domainPulse?.[id], `${doc.name}: ${a.name}`);
    if (f.domainTurn?.effect) assert.ok(doc.effects.some((e) => e._id === f.domainTurn.effect), doc.name);
    if (f.domainTurn?.activity) assert.ok(acts[f.domainTurn.activity], doc.name);
    if (f.damageReaction) assert.ok(acts[f.damageReaction.activity], doc.name);
  }
  assert.ok(pulses >= 55, String(pulses));
});

test("Initiative 20: one card per round for an open domain; its button aims at everyone inside but the caster", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + `const [a, e] = kit("Disaster Flames", [], { level: 20 }), t = other(); await expand(a); const c = await w.startCombat(a, e, t); await calm();
    const first = cards("pulse").length; for (const x of c.combatants ?? []) x.initiative = 10; for (let i = 0; i < 3; i++) await c.next(); await calm();
    const list = cards("pulse"), was = [hp(a), hp(e), hp(t)]; const b = await press(list.at(-1), "[data-jjk5e-pulse]");
    return { n: list.length - first, hurt: [hp(a) < was[0], hp(e) < was[1], hp(t) < was[2]], disabled: b.disabled, done: a.flags.jjk5e.pulseDone?.ids.length, again: (await press(list.at(-1), "[data-jjk5e-pulse]")).disabled };`, true, player);
    assert.deepEqual(out, { n: 1, hurt: [false, true, true], disabled: true, done: 1, again: true }, player ? "player" : "GM");
  }
});

test("Chimera Shadow Garden: a hostile creature that ends its turn inside rolls Acrobatics and sinks", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Ten Shadows", [], { level: 20 }); await expand(a); const c = await w.startCombat(e, a); const sunk = () => names(e).some(n => /^Sinking/.test(n));
    w.dice.push(20); await c.next(); await calm(); const safe = sunk(); await c.next(); await calm(); w.dice.push(1); await c.next(); await calm(); return { safe, sunk: sunk() };`);
  assert.deepEqual(out, { safe: false, sunk: true });
});

test("Depletion Zone: at the start of the caster's turn a failed save costs what was spent", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Solo Forbidden Zone", undefined, { level: 11 }), foe = addCharacter(w, { ce: 40, level: 5 }); w.foundryExtra.placeToken(foe, { x: 1000, y: 900, disposition: -1 });
    const c = await w.startCombat(a, foe); await use(act(a, "Depletion Zone", "Depletion"), { scaling: 3 }); await calm(); const start = ceOf(foe).value; w.dice.push(1); await c.next(); w.dice.push(1); await c.next(); await calm();
    const failed = start - ceOf(foe).value; w.dice.length = 0; w.dice.push(20, 20, 20); await c.next(); await c.next(); await calm(); return { failed, saved: start - failed - ceOf(foe).value };`);
  assert.deepEqual(out, { failed: 4, saved: 0 });
});

test("Acceleration: the momentum strike rolls 1d6 for every 10 ft of a straight line, once", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Projection Sorcery", [], { level: 5 }); await at(a, 400, 1000); await w.startCombat(a, e); const strike = act(a, "Acceleration", "Momentum"); let parts = []; w.Hooks.on("dnd5e.preRollDamageV2", c => { parts.push(c.rolls[0].parts.join("+")); });
    const blocked = !(await use(strike)); await at(a, 700, 1000); await at(a, 1000, 1000); parts = []; await strike.rollDamage({}, { configure: false }, {}); const again = !(await use(strike)); return { blocked, dice: parts[0], again };`);
  assert.deepEqual(out, { blocked: true, dice: "3d6", again: true });
});

test("Reactions to damage: Regalia's pool, Chainsaw Dismantle, Gravity System", { skip }, () => {
  const out = run(HELP + `const res = {}; const [a] = kit("Regalia", [], { level: 6, hp: 200 }); const pool = a.items.find(i => i.name === "Divine Protection"); res.off = await reaction(a, 12);
    await use(act(a, "Regalia", "Manifest")); await calm(); const ce = ceOf(a).value; res.pool = await reaction(a, 12); res.paid = ce - ceOf(a).value; res.spent = pool.system.uses.spent; res.rest = await reaction(a, 50); res.broken = !names(a).includes("Regalia");
    const [b] = kit("Shrine", ["Chainsaw Dismantle"], { level: 11, hp: 200 }); const ce2 = ceOf(b).value; w.dice.push(6, 6, 6, 6, 6, 6); res.saw = await reaction(b, 60); res.sawCE = ce2 - ceOf(b).value; res.prof = b.system.attributes.prof;
    const [g] = kit("Antigravity System", undefined, { level: 11, hp: 200 }); res.psychic = await reaction(g, 20, "psychic"); res.fire = await reaction(g, 20, "fire"); return res;`);
  assert.equal(out.off, null); assert.deepEqual([out.pool, out.paid, out.spent, out.rest, out.broken], [12, 1, 12, 18, true]);
  assert.equal(out.sawCE, out.prof); assert.ok(out.saw >= 24, String(out.saw));
  assert.equal(out.psychic, null); assert.equal(out.fire, 20);
});

test("Cursed spirits: one is sacrificed for its CR in d20, another stands in the way", { skip }, () => {
  const out = run(HELP + `const [a] = kit("Cursed Spirit Manipulation", ["Defensive Summoning"], { level: 11, hp: 300 });
    const spirit = (name, cr, points) => w.addActor({ name, type: "npc", system: { details: { cr, type: { value: "custom", custom: "Cursed Spirit" } }, attributes: { hp: { value: points, max: points } } }, flags: { jjk5e: { cursedSpirit: { caster: a.uuid } } } });
    spirit("Big", 3, 40); const n = () => [...w.game.actors].filter(x => x.flags?.jjk5e?.cursedSpirit).length; const ce = ceOf(a).value; w.dice.push(10, 5, 5); const back = await reaction(a, 30, "fire", "Curse Infused Spirits"); await calm(); return { back, paid: ce - ceOf(a).value, left: n() };`);
  assert.deepEqual(out, { back: 20, paid: 3, left: 0 });
});

test("Womb Profusion: another's cursed spirit that fails its save at the start of its turn is absorbed", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Cursed Spirit Manipulation", [], { level: 20 }); await e.update({ "system.details.type.value": "custom", "system.details.type.custom": "Cursed Spirit", "system.details.cr": 9 }); await expand(a);
    const c = await w.startCombat(a, e); w.dice.push(1); await c.next(); await calm(10); return { gone: !tokenOf(e), kept: [...w.game.actors].filter(x => x.flags?.jjk5e?.cursedSpirit?.caster === a.uuid).length };`);
  assert.deepEqual(out, { gone: true, kept: 1 });
});

test("Tool Versatility, Precognition and Insectoid Armor change their rolls", { skip }, () => {
  const out = run(HELP + `const res = {}; let seen; w.Hooks.on("dnd5e.preRollAttackV2", c => { queueMicrotask(() => { seen = c.rolls[0]; }); }); let dmg; w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { dmg = c.rolls[0]; }); });
    const [a] = kit("Deadly Sentencing", ["Tool Versatility"], { level: 11 }); await act(a, "Judge’s Gavel", "Gavel: Maul").rollAttack({}, { configure: false }, {}); await calm(2); res.gavel = seen.parts.at(-1);
    const [g, e] = kit("G Warstaff", [], { level: 11 }); const staff = g.items.find(i => i.name === "Warstaff"), base = staff.toObject().effects.find(x => x.flags?.jjk5e?.versusOrigin === "grantsAdvantage");
    res.has = !!base; if (base) { const { _id, ...data } = base; await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, disabled: false, transfer: false, origin: staff.uuid }]); } w.foundryExtra.target(e);
    const strike = [...staff.system.activities.values()].find(x => x.type === "attack"); await strike.rollAttack({}, { configure: false }, {}); await calm(2); res.crit = seen.options.criticalSuccess; res.mod = Math.max(g.system.abilities.wis.mod, g.system.abilities.cha.mod);
    const [c] = kit("Construction", [], { level: 11 }); await c.createEmbeddedDocuments("Item", [{ name: "Unarmed Strike", type: "weapon", system: { equipped: true, damage: { base: { number: 1, denomination: 6, types: ["bludgeoning"] } }, activities: { fistfistfistfis1: { _id: "fistfistfistfis1", type: "attack", name: "Punch", attack: { type: { value: "melee", classification: "unarmed" } }, damage: { includeBase: true, parts: [] } } } } }]);
    await use(act(c, "Insectoid Armor", "Bonus")); await calm(); await act(c, "Unarmed Strike", "Punch").rollDamage({}, { configure: false }, {}); await calm(2); res.fist = [dmg.parts.join(" + "), dmg.options.critical?.bonusDice]; return res;`);
  assert.equal(out.gavel, "3"); assert.equal(out.has, true); assert.equal(out.crit, 20 - Math.floor(out.mod / 2)); assert.match(out.fist[0], /^1d6.*2d6/); assert.equal(out.fist[1], 1);
});

test("Construct adds the chosen weapon; in Threefold Affliction it cannot miss, hits harder and leaves with the domain", { skip }, () => {
  const out = run(HELP + `const make = (id, name, denomination, properties) => ({ _id: id, name, uuid: "Compendium.dnd5e.equipment24.Item." + id, toObject: () => ({ _id: id, name, type: "weapon", system: { type: { value: "martialM" }, properties, range: { reach: 5 }, damage: { base: { number: 1, denomination, types: ["slashing"] } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "special" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }) });
    const list = Object.fromEntries([make("sword", "Longsword", 8, ["ver"]), make("knife", "Dagger", 4, ["lgt", "thr"])].map(x => [x.uuid, x])); w.context.CONFIG.DND5E.weaponIds = { longsword: "Compendium.dnd5e.equipment24.Item.sword", dagger: "Compendium.dnd5e.equipment24.Item.knife" };
    const [f, fs] = [w.context.fromUuid, w.context.fromUuidSync]; w.context.fromUuid = async (u, ...r) => list[u] ?? f(u, ...r); w.context.fromUuidSync = (u, ...r) => list[u] ?? fs(u, ...r);
    const [a, e] = kit("Construction", [], { level: 20 }); let mix = "dagger"; w.foundryExtra.autoDialogs({ pick: form => { const b = form.querySelector('[name="base"]'), m = form.querySelector('[name="mix"]'); if (b) { b.value = "longsword"; m.value = mix; } } });
    const ce = ceOf(a).value; await use(act(a, "Construct", "Construct")); await calm(10); const made = a.items.find(i => i.flags?.jjk5e?.constructed); const paid = ce - ceOf(a).value;
    await expand(a); mix = ""; const before = ceOf(a).value; await use(act(a, "Construct", "Construct")); await calm(10); const special = a.items.find(i => i.flags?.jjk5e?.constructed?.domain), free = before - ceOf(a).value; let parts; w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { parts = c.rolls[0].parts[0]; }); });
    e.system.attributes.ac.value = 60; w.foundryExtra.target(e); const was = hp(e); w.dice.push(5); await use([...special.system.activities.values()][0]); await calm(10); const hit = hp(e) < was;
    await w.module?.api?.closeDomain?.(a); const open = a.flags.jjk5e.domainState; await a.update({ "flags.jjk5e.domainState.open": false }); await calm(10);
    return { name: made?.name, properties: [...(made?.system.properties ?? [])].sort(), paid, free, hit, parts, left: a.items.filter(i => i.flags?.jjk5e?.constructed).length };`);
  assert.deepEqual(out, { name: "Longsword + Dagger", properties: ["lgt", "thr", "ver"], paid: 4, free: 0, hit: true, parts: "3d8", left: 1 });
});

test("Bloodbath: the chosen creature pays the hit points of blood techniques, only while the domain is open", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Blood Manipulation", [], { level: 20 }), t = other(), slice = act(a, "Blood Techniques", "Slicing"); const lost = async () => { w.foundryExtra.target(t); const was = [hp(a), hp(e)]; w.dice.push(1); await use(slice); await calm(8); return [was[0] - hp(a), was[1] - hp(e)]; };
    const own = await lost(); await expand(a); w.foundryExtra.target(e); await use(act(a, "Domain Expansion: Bloodbath", "Choose")); await calm(); const theirs = await lost(); return { own, other: theirs };`);
  assert.deepEqual(out, { own: [1, 0], other: [0, 1] });
});

test("Projection: a turn that ends away from the chosen spot leaves the speed at 0", { skip }, () => {
  const out = run(HELP + `const [a, e] = kit("Projection Sorcery", [], { level: 5 }); let x = 2; w.foundryExtra.autoDialogs({ pick: form => { const f = form.querySelector('[name="x"]'); if (f) f.value = String(x); } }); await use(act(a, "Projection", "Activate")); await calm();
    const c = await w.startCombat(a, e), missed = () => names(a).includes("Frame missed"); await c.next(); await calm(); const plan = a.flags.jjk5e.frame?.x; await c.next(); await calm(); await at(a, 1200, 1000); await c.next(); await calm(); const good = missed(); await c.next(); await calm(); await c.next(); await calm(); return { plan, good, bad: missed() };`);
  assert.deepEqual(out, { plan: 1200, good: false, bad: true });
});

test("Perfect Gravity and Sky Destruction compare the Strength score; Zero Virtual Mass needs more than 10 decreases", { skip }, () => {
  const edges = (score, level, harder, size = "med") => saveEdges({ saver: { uuid: "S", items: [], effects: [], system: { abilities: { str: { value: score } }, traits: { size } } }, source: { uuid: "C", type: "character", items: [], effects: [], system: { details: { level } } },
    item: { name: "X", flags: { jjk5e: { technique: "T", saveHarder: { a: harder } } } }, activityId: "a", dc: 18 }, () => ({})).disadvantage.length;
  const perfect = { score: "str", level: 18 }, sky = { score: "str", below: true, small: true };
  assert.deepEqual([edges(18, 18, perfect), edges(19, 18, perfect), edges(10, 17, perfect), edges(18, 6, sky), edges(17, 6, sky), edges(30, 6, sky, "sm")], [1, 0, 0, 0, 1, 1]);
  const out = run(HELP + `const [a] = kit("Star Rage", undefined, { level: 11, hp: 200 }); const zero = act(a, "Virtual Mass Decrease", "Zero"), down = act(a, "Virtual Mass Decrease", "Virtual Mass Decrease (X"); const early = !(await use(zero));
    await use(down, { scaling: 10 }); await calm(); await use(zero); await calm(); const max = a.system.attributes.hp.max; /* the sheet never shows more than the halved maximum */ const was = Math.min(hp(a), a.system.attributes.hp.effectiveMax); await a.applyDamage([{ value: 30, type: "fire" }]); await calm(); const fire = was - hp(a);
    const [g, e] = kit("Antigravity System", undefined, { level: 20 }); w.dice.push(1); await use(act(g, "Gravity System", "Action")); await calm(8); return { early, on: names(a).includes("Zero Virtual Mass"), half: changes(a, "Zero Virtual Mass")["system.attributes.hp.tempmax"], max, fire, dex: Object.keys(changes(e, "Crushed (Gravity System)")).some(k => /fail\.ability\.save\.dex/.test(k)) };`);
  assert.deepEqual([out.early, out.on, out.half, out.fire, out.dex], [true, true, String(-Math.floor(out.max / 2)), 0, true]);
});
