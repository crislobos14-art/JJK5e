// 3.49: attacks through the shadow, reversals that ask one more thing, creatures in the air and feats that add a step, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { lockInDC } from "../scripts/jjk5e-grit.mjs";
import { classCurtainStats, classBarrierStats, cleanBarrier, resolveBarrierDamage } from "../scripts/jjk5e-barrier-engine.mjs";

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

test("Pure rules of shadows, heights, armor and inversion", async () => {
  const S = await import("../scripts/jjk5e-shade.mjs"), G = await import("../scripts/jjk5e-gravity.mjs"), V = await import("../scripts/jjk5e-reversals.mjs"), F = await import("../scripts/jjk5e-followups.mjs"), I = await import("../scripts/jjk5e-inversion.mjs");
  assert.deepEqual([S.shadowHit({ total: 5, natural: 1, ac: 15, unaware: true }), S.shadowHit({ total: 14, natural: 9, ac: 15, dex: true }), S.shadowHit({ total: 14, natural: 9, ac: 15, dex: false }), S.shadowHit({ total: 30, natural: 1, ac: 15 }), S.shadowHit({ total: 10, natural: 20, ac: 25, dex: true })],
    [{ hit: true, critical: false, sure: true }, { hit: false, critical: false, sure: false }, { hit: true, critical: false, sure: true }, { hit: false, critical: false, sure: false }, { hit: true, critical: true, sure: false }]);
  assert.deepEqual([S.noticed(9, 10), S.noticed(10, 10), S.noticed(11, 10)], [true, false, false], "only a lower roll gives the user away");
  assert.deepEqual([1, 3, 10, 11, 20].map((n) => G.rowAt([[1, 30], [3, 50], [11, 100], [18, 200]], n)), [30, 50, 50, 100, 200]);
  assert.deepEqual([V.armorSplit(0, 3), V.armorSplit(5, 0)], [{ hp: 0, ac: 0, minutes: 1, reduce: 3 }, { hp: 50, ac: 2, minutes: 2, reduce: 0 }]);
  // A 10 ft cube centred at 1000,1000 with squares of 100 pixels: 5 ft beyond its side still counts, 10 ft does not.
  const near = (x) => V.besideCube({ x: 1000, y: 1000 }, 200, { x, y: 1000 }, 100, 5, 20);
  assert.deepEqual([near(1050), near(1150), near(1250)], [{ inside: true, near: true }, { inside: false, near: true }, { inside: false, near: false }]);
  assert.deepEqual([F.asGenius(9, 5), F.awakenResult(25, 99), F.awakenResult(24, 100), F.awakenResult(14, 0)], [10, { wakes: true, burns: false, technique: true }, { wakes: false, burns: false, technique: false }, { wakes: false, burns: true, technique: false }]);
  const n = { limit: 80, threshold: 20 };
  assert.deepEqual([null, "after", "instead"].map((how) => [10, 20, 41, 90].map((dmg) => I.inverted(dmg, n, how))), [[70, 60, 21, 70], [140, 120, 10, 35], [20, 60, 20, 45]]);
});

test("Shadow Strike hits the unaware, a low roll gives it away and the aware save", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const [a, e] = kit("Shadow Killer", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); const sword = await own(a); picks = { outcome: ["roll"] }; answer();
const res = {}; const go = async (item, name, dice) => { const h = hp(e); w.dice.length = 0; w.dice.push(...dice); await use(act(a, item, name)); await calm(14); w.dice.length = 0; return h - hp(e); };
res.first = await go("Shadow Strike", "Shadow Strike", [15, 5, 5]); res.aware1 = names(e);
res.low = await go("Shadow Strike", "Shadow Strike", [2, 5]); res.aware2 = names(e);
res.saved = await go("Shadow Strike", "Shadow Strike", [2, 20, 5]);
res.failed = await go("Shadow Strike", "Shadow Strike", [2, 2, 5]);
res.bind = await go("Dark Binding", "Pin", [18]); res.pinned = names(e); res.eq = a.items.get(sword.id).system.equipped;
return res;`, true, player);
    assert.deepEqual(out, {first: 28,aware1: [],low: 28,aware2: ["Knows the Shadow Strike of Tester"],saved: 0,failed: 28,bind: 0,pinned: ["Knows the Shadow Strike of Tester","Dark Binding (shadow pinned)"],eq: false}, `player: ${player}`);
  }
});

test("Dark Binding keeps the weapon, Merciful Shadow heals and Shadow Release breaks what binds", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const [a, e] = kit("Shadow Killer", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); await own(a); picks = { outcome: ["roll"] }; answer(); const res = {};
// zero hour, mortality, merciful, release
w.dice.push(12, 5); let h = hp(e); await use(act(a, "Shadows of Mortality", "Free")); await calm(14); w.dice.length = 0; res.mortal = h - hp(e);
h = hp(e); w.dice.push(12, 5); await use(act(a, "Merciful Shadow", "Merciful")); await calm(14); w.dice.length = 0; res.heal = hp(e) - h;
w.dice.push(18); await use(act(a, "Dark Binding", "Pin")); await calm(14); w.dice.length = 0; res.pinned = names(e); res.away = !!(await use([...a.items].find(i => i.name === "Blade").system.activities.get("swingswingswing1")));
const card = [...w.game.messages].findLast(m => /data-jjk5e-unpin/.test(m.content ?? "")); await press(card, "[data-jjk5e-unpin]"); res.unpinned = names(e); res.back = !!(await use([...a.items].find(i => i.name === "Blade").system.activities.get("swingswingswing1")));
const none = await use(act(a, "Shadow Release", "Bonus")); res.none = !!none; const f = addCharacter(w, { name: "Friend", hp: 50, items: [] }); w.foundryExtra.placeToken(f, { x: 1000, y: 1100 }); await f.createEmbeddedDocuments("ActiveEffect", [{ name: "Net", statuses: ["restrained"], origin: a.items.find(i => i.name === "Shadow Strike").uuid }]); w.foundryExtra.target(f); await calm(); const ce = ceOf(a);
w.dice.push(2); await use(act(a, "Shadow Release", "Bonus")); await calm(14); w.dice.length = 0; res.kept = names(f); w.dice.push(20); await use(act(a, "Shadow Release", "Bonus")); await calm(14); w.dice.length = 0; res.free = names(f); res.paid = [ce, ceOf(a)];
return res;`, true, player);
    assert.deepEqual(out, {mortal: 28,heal: 23,pinned: ["Dark Binding (shadow pinned)"],away: false,unpinned: [],back: true,none: false,kept: ["Net"],free: [],paid: [{value: 494,max: 500},{value: 490,max: 500}]}, `player: ${player}`);
  }
});

test("Antigravity lifts and drops, and Levitation comes down without damage", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; { const [a, e] = kit("Antigravity System", ["Levitation System"], { level: 11 }); const el = () => tokenOf(e).elevation; w.dice.push(1,1,1); await use(act(a, "Antigravity", "Antigravity")); await calm(16); w.dice.length = 0; res.up = [names(e), el()]; const h = hp(e); w.dice.push(...Array(10).fill(3)); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id)); await calm(12); w.dice.length = 0; res.down = [el(), h - hp(e)];
w.dice.push(1,1); await use(act(a, "Levitation System", "Action")); await calm(16); w.dice.length = 0; res.lev = [names(e), el()]; const h2 = hp(e); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id)); await calm(12); res.levDown = [el(), h2 - hp(e)]; }
return res;`, true, player);
    assert.deepEqual(out, {up: [["Lifted (Antigravity)"],100],down: [0,30],lev: [["Levitating"],20],levDown: [0,0]}, `player: ${player}`);
  }
});

test("Freezing Resolve sharpens one weapon, Lifeblood asks for a save and Face of Wisdom is shared", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {};
{ const [a, e] = kit("Blazing Courage", undefined, { level: 11 }); const two = async n => (await a.createEmbeddedDocuments("Item", [blade(n, "martialM", 8, ["slashing"])]))[0]; const x = await two("Ice"), y = await two("Plain"); picks = { weapon: [y.id] }; answer(); await use(act(a, "Freezing Resolve", "Freezing Resolve — 4")); await calm(12); res.ice = names(a); const dmg = i => rolled(() => [...i.system.activities.values()][0].rollDamage({}, { configure: false }, {})); res.x = await dmg(x); res.y = await dmg(y); }
{ const [a, e] = kit("Rot", undefined, { level: 11, hp: 100 }); await use(act(a, "Lifeblood", "Your next Rot technique also")); await calm(8); res.rf = names(a); w.foundryExtra.target(e); await e.update({ "system.attributes.hp.value": 5000 }); w.dice.push(...Array(30).fill(4)); const h = hp(e); await use(act(a, "Rot Techniques", "Blood Spit")); await calm(24); await new Promise(r => setTimeout(r, 1700)); await calm(4); w.dice.length = 0; res.rot = [h - hp(e), names(a)]; await use(act(a, "Lifeblood", "Your next Rot technique also")); await calm(8); w.dice.push(4, 4, 4, 20, ...Array(30).fill(8)); const h2 = hp(e); await use(act(a, "Rot Techniques", "Blood Spit")); await calm(24); w.dice.length = 0; res.healed = [h2 - hp(e), /recovers/.test([...w.game.messages].at(-1).content)]; await e.applyDamage([{ value: 1, type: "fire" }]); await calm(6);  }
{ const [a, e] = kit("Faceless God", undefined, { level: 11 }); const f = addCharacter(w, { name: "Friend", hp: 50, items: [] }); w.foundryExtra.placeToken(f, { x: 1000, y: 1100 }); await tokenOf(f).update({ disposition: 1 }); await tokenOf(a).update({ disposition: 1 }); picks = {}; answer(); await use(act(a, "Face of Wisdom", "Activate")); await calm(16); res.face = [names(a), names(f), names(e)]; }
return res;`, true, player);
    assert.deepEqual(out, {ice: ["Freezing Resolve (4 CE) · Plain"],x: [["1d8 + @mod","slashing"]],y: [["1d8 + @mod","slashing"],["(4 * (1 + min(1, floor(@details.level / 6))))d(6 + 2 * (floor(min(@details.level, 6) / 6) + floor(min(@details.level, 11) / 11)))","cold"]],rf: ["Lifeblood: extra healing"],rot: [8,[]],healed: [-56,true],face: [["Face of Wisdom"],["Face of Wisdom"],[]]}, `player: ${player}`);
  }
});

test("Midnight Armor splits its reinforcements and breaks, and Glass Box cuts who is near", { skip }, () => {
  for (const player of [false]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f });
{ const [a, e] = kit("Black Box", undefined, { level: 11, hp: 100 }); set(f => { for (const [k, v] of [["persistence", 4], ["toughness", 2]]) { const x = f.querySelector('[name="' + k + '"]'); if (x) x.value = String(v); } }); const ce = ceOf(a).value; await use(act(a, "Maximum: Midnight Armor", "Action")); await calm(16); const x = [...a.effects][0]; const all = act(a, "Maximum: Midnight Armor", "Action"); res.arm = [ce - ceOf(a).value, a.system.attributes.hp.temp, names(a), x?.flags.jjk5e.shell, x?.duration, changes(a, "Midnight Armor")["system.attributes.ac.formula"], changes(a, "Midnight Armor")["system.traits.dm.amount.fire"]]; if (!a.system.attributes.hp.temp) { await a.update({ "system.attributes.hp.temp": 9 }); } await a.update({ "system.attributes.hp.temp": 0 }); await calm(8); res.broke = names(a);
set(f => { const x = f.querySelector('input[type="number"]'); if (x) x.value = "2"; }); w.foundryExtra.target(e); w.dice.push(1, 1); await use(act(a, "Glass Box", "Action")); await calm(20); w.dice.length = 0; const S = w.foundryExtra.scene, reg = S.flags.jjk5e.barriers ?? S.getFlag("jjk5e", "barriers"); const b = Object.values(reg.entries).at(-1); res.box = [b.kind, b.hp, b.ac, b.weakenings, b.size]; const api = w.game.modules.get("jjk5e").api; w.foundryExtra.target(); await api.barriers.request("damage", { sceneId: S.id, barrierId: b.id, amount: 500, type: "force", actorUuid: a.uuid }); await calm(20); res.extra = a.flags.jjk5e.glassShards.extra; const card = [...w.game.messages].findLast(m => /data-jjk5e-shatter/.test(m.content ?? "")); res.card = !!card; res.enemy = names(e); if (card) { const h = hp(e); w.dice.push(...Array(40).fill(4)); await press(card, "[data-jjk5e-shatter]"); await calm(30); w.dice.length = 0; res.cut = h - hp(e); res.after = names(e); } }
return res;`, true, player);
    assert.deepEqual(out, {arm: [12,80,["Midnight Armor"],{toughness: 2},{rounds: 20,startTime: 0,seconds: 120},"17 + 5 + 2","-2"],broke: [],box: ["glassBox",6,10,2,20],extra: 10,card: true,enemy: ["Trapped in Glass Box","Inside the glass: disadvantage on this save"],cut: 46,after: ["Trapped in Glass Box"]}, `player: ${player}`);
  }
});

// Until 3.58 the second Rain of Light left another copy of the same condition; now it renews the one that is there.
test("Light Ridge loses the attack, Judgeman lowers the DC and the reverse pact pays its strike", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {};
{ const [a, e] = kit("Ten Shadows", undefined, { level: 11 }); const f = [...e.items].find(i => i.type === "weapon") ?? (await e.createEmbeddedDocuments("Item", [blade("Fang", "natural", 6, ["piercing"])]))[0]; w.dice.push(1, 1); await use(act(a, "Light Manipulation", "Light Ridge")); await calm(16); w.dice.length = 0; res.ridge = names(e); w.foundryExtra.target(a); const fang = [...f.system.activities.values()].find(x => x.type === "attack"); res.lost = !!(await use(fang)); res.left = names(e); }
{ const j = addCharacter(w, { name: "Judge", ce: 50, level: 11, items: ["Judgeman Release"] }); w.foundryExtra.placeToken(j, { x: 1000, y: 1200 }); await use(act(j, "Judgeman Release", "Bonus")); await calm(8); const [c] = kit("Dark and Light", undefined, { level: 11 }); const s = [...c.items].flatMap(i => [...(i.system.activities?.values?.() ?? [])]).find(x => x.type === "save" && x.activation?.type === "action"); w.foundryExtra.target(j); const seen = []; w.Hooks.on("dnd5e.preActivityConsumption", x => { if (x.save?.dc) seen.push([x.name, x.save.dc.value]); }); await use(s); await calm(16); await use(s); await calm(16); res.judge = [names(j), names(c), seen]; }
{ const p = addCharacter(w, { name: "Pact", ce: 50, level: 11, items: ["Heavenly Pact: Reverse Cursed Energy Generation"] }); await calm(20); const st = act(p, "Heavenly Pact: Reverse Cursed Energy Generation", "Reverse"); const ce = ceOf(p).value; const e = addTarget(w, { name: "X" }); w.foundryExtra.target(e); const f = await rolled(() => use(st, { scaling: 2 })); res.pact = [ce - ceOf(p).value, f, p.items.map(i => i.name).filter(n => /Reverse|Reversal/.test(n))]; }
return res;`, true, player);
    assert.deepEqual(out, {ridge: ["Blinded (Light Ridge)","Attack lost (Light Ridge)"],lost: false,left: ["Blinded (Light Ridge)"],judge: [["Judgeman","Restrained (Light Techniques)"],["Judgeman: assault (−1 save DC)","Judgeman: assault (−1 save DC)"],[["Rain of Light (3 CE): 10-ft radius",17],["Rain of Light (3 CE): 10-ft radius",16]]],pact: [3,[["6d6","radiant"]],["Heavenly Pact: Reverse Cursed Energy Generation"]]}, `player: ${player}`);
  }
});

test("Parfait Singulier, 1000 Needles, the lotus, the trait, 2000 IQ and Curse Enhanced Body", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f });
{ const [a, e] = kit("Cursed Cannon", ["Parfait Singulier"], { level: 11 }); const x = other(); w.foundryExtra.target(e, x); set(f => { for (const b of f.querySelectorAll('[name="victim"]')) b.checked = b.value === tokenOf(e).uuid; }); const ce = ceOf(a).value, h = [hp(e), hp(x)]; w.dice.push(1, 1, ...Array(40).fill(1)); await use(act(a, "Maximum: Granita Lusso", "Action")); await calm(30); w.dice.length = 0; res.parfait = [ce - ceOf(a).value, h[0] - hp(e), h[1] - hp(x), names(e), names(x)]; }
{ const [a, e] = kit("Straw Doll Technique", ["1000 Needles"], { level: 11 }); set(f => { const n = f.querySelector('[name="nails"]'); if (n) n.value = "3"; }); w.foundryExtra.target(e); await use(act(a, "Hair Pin", "Drive")); await calm(12); const ce = ceOf(a).value; w.dice.push(1, 1); const hit = act(a, "Hair Pin", "Hair Pin: detonate (bonus"); await use(hit); await calm(24); w.dice.length = 0; res.needles = [ce - ceOf(a).value, names(e)]; }
{ const a = addCharacter(w, { name: "Lotus", ce: 50, level: 11, hp: 100, items: ["Cursed Lotus"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 900 }); await tokenOf(a).update({ disposition: 1 }); await use(act(a, "Cursed Lotus", "Bonus")); await calm(8); res.lotus = [names(a), ceOf(a).value]; const es = [...w.foundryExtra.scene.tokens].filter(t => t.disposition === -1 && t.name === "Enemy").at(-1); await es.update({ x: 1100, y: 900 }); const h = hp(es.actor); await a.applyDamage([{ value: 5, type: "fire" }]); await calm(40); res.open = [names(a), h - hp(es.actor), hp(a), ceOf(a).value]; }
{ const a = addCharacter(w, { name: "Trait", ce: 50, level: 11, hp: 100, items: ["Cursed Energy Trait", "2000 IQ", "Curse Enhanced Body", "Shield Master"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 800 }); set(f => { for (const b of f.querySelectorAll('[name="trait"]')) b.checked = b.value === "elemental"; for (const b of f.querySelectorAll('[name="element"]')) b.checked = b.value === "cold"; }); await use(act(a, "Cursed Energy Trait", "Choose")); await calm(12); const it = a.items.find(i => i.name === "Cursed Energy Trait"); res.trait = [[...it.effects].map(x => [x.name, x.disabled]), a.flags.jjk5e.traitElement];
 const e = addTarget(w, { name: "Mage" }); w.foundryExtra.placeToken(e, { x: 1100, y: 800, disposition: -1 }); w.foundryExtra.target(e); w.dice.push(18); await use(act(a, "2000 IQ", "Bonus")); await calm(10); w.dice.length = 0; res.iq = [...w.game.messages].at(-1).content; await use(act(a, "Curse Enhanced Body", "Save"), { scaling: 2 }); await calm(10); const ef = [...a.effects].find(x => /next save/.test(x.name)); res.ceb = ef?.flags.jjk5e; const sv = async ab => { let p = null; const id = w.Hooks.on("dnd5e.preRollSavingThrowV2", c => queueMicrotask(() => { p = c.rolls[0].parts.join(" + "); })); await a.rollSavingThrow({ ability: ab }, { configure: false }, {}); await calm(6); return p; }; res.wis = await sv("wis"); res.con = await sv("con"); res.after = names(a); }
return res;`, true, player);
    assert.deepEqual(out, {parfait: [7,34,14,["Prone and stunned (Parfait Singulier)"],[]],needles: [3,["Restrained (1000 Needles)"]],lotus: [["Blue lotus"],48],open: [[],8,145,48],trait: [[["Trait: Rough",true],["Trait: Smooth",true],["Trait: Elemental",false],["Smooth: +CE modifier AC",false]],"cold"],iq: "<p><strong>2000 IQ</strong>: 24 — understands the technique of Mage.</p>",ceb: {technique: null,steps: 3,nextD20: {formula: "3",kinds: ["save"],physical: true}},wis: "5",con: "3 + 3",after: []}, `player: ${player}`);
  }
});

test("Shield Master, the claw that grabs, Antithesis and what the GM settles about Inverse", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f });
{ const a = addCharacter(w, { name: "Shield", ce: 50, level: 11, hp: 100, items: ["Shield Master"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); const e = addTarget(w, { name: "Mage", hp: 900 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.target(e); let offered = null; set(f => { const q = [...f.querySelectorAll('[name="contest"]')]; if (q.length) offered = q.map(b => b.value); for (const b of q) b.checked = b.value === "prone"; }); w.dice.push(20, 1); await use(act(a, "Shield Master", "Shield shove")); await calm(12); w.dice.length = 0; res.shove = [offered, names(e), [...(e.statuses ?? [])]];
await a.createEmbeddedDocuments("Item", [{ name: "Shield", type: "equipment", system: { equipped: true, type: { value: "shield" }, armor: { value: 2 } } }]); const [c] = kit("Cursed Cannon", undefined, { level: 11 }); let p = null; w.Hooks.on("dnd5e.preRollSavingThrowV2", z => queueMicrotask(() => { if (z.subject === a) p = z.rolls[0].parts.join(" + "); })); w.foundryExtra.target(a); await use(act(c, "Maximum: Granita Lusso", "Action")); await calm(20); res.one = p; w.foundryExtra.target(a, e); p = null; await c.deleteEmbeddedDocuments("ActiveEffect", [...c.effects].map(x => x.id)); await use(act(c, "Maximum: Granita Lusso", "Action")); await calm(20); res.two = p; }
{ const [a, e] = kit("Vengeful Spirit Manipulation", ["Partial Manifestation Versatility"], { level: 11 }); await tokenOf(e).update({ x: 1300 }); set(f => { for (const b of f.querySelectorAll('[name="contest"]')) b.checked = b.value === "hold"; }); w.foundryExtra.target(e); w.dice.push(20, 1); await use(act(a, "Partial Manifestation Versatility", "After")); await calm(12); w.dice.length = 0; res.grab = names(e); }
{ const [a, e] = kit("Inverse", ["Maximum: Antithesis", "Inverted Field"], { level: 11, hp: 500 }); set(() => {}); const inv = [...a.items.find(i => i.name === "Inversion")?.system.activities.values() ?? []][0]; await use(inv); await calm(8); res.inv = names(a); const J = w.game.modules.get("jjk5e").api; const hurt = async (x, v, from) => { await x.update({ "system.attributes.hp.value": x.system.attributes.hp.max }); const h = hp(x); await x.applyDamage([{ value: v, type: "fire" }], from ? { midi: { itemUuid: from.uuid } } : {}); await calm(6); return h - hp(x); }; res.n = [a.system.attributes.prof]; res.low = await hurt(a, 10); w.foundryExtra.target(e); let h = hp(e); await use(act(a, "Maximum: Antithesis", "Transfer")); await calm(12); res.pain = h - hp(e); await e.createEmbeddedDocuments("Item", [blade("Fang", "natural", 6, ["piercing"])]); res.high = await hurt(a, 40, [...e.items].at(-1)); h = hp(e); await use(act(a, "Maximum: Antithesis", "Reaction")); await calm(12); res.refl = h - hp(e);
await w.game.settings.set("jjk5e", "rulingOpposites", "after"); res.after = [await hurt(a, 10), await hurt(a, 40)]; await w.game.settings.set("jjk5e", "rulingOpposites", "instead"); res.instead = [await hurt(a, 10), await hurt(a, 40)]; await use(act(a, "Inverted Field", "Bonus")); await calm(8); res.f0 = await hurt(e, 10); await w.game.settings.set("jjk5e", "rulingField", "caster"); res.f1 = await hurt(e, 10); await tokenOf(e).update({ x: 2500 }); res.f2 = await hurt(e, 10); }
return res;`, true, player);
    assert.deepEqual(out, {shove: [["prone","push"],["Prone"],["prone"]],one: "3 + 2[Shield]",two: "3",grab: ["Grappled (Partial Manifestation)"],inv: ["Inverse"],n: [4],low: 70,pain: 10,high: 20,refl: 10,after: [140,10],instead: [20,20],f0: 10,f1: 70,f2: 10}, `player: ${player}`);
  }
});

test("Lock In, Focus, Coup de Grace, Sorcerer Hunter and the swarm worn as a cloak", { skip }, () => {
  assert.deepEqual([0, 1, 3].map(lockInDC), [10, 15, 25]);
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; answer(); await w.game.settings.set("jjk5e", "optionalRules", { additionalActions: true });
{ const a = addCharacter(w, { name: "Jugg", level: 11, hp: 60, items: ["Focus", "Lock In", "Coup de Grace", "Sorcerer Hunter"], system: { abilities: { str: { value: 18 }, dex: { value: 18 }, con: { value: 14 } } } }); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); const b = await own(a), sw = [...b.system.activities.values()][0]; const e = addTarget(w, { name: "Foe", hp: 100 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.target(e);
await use(act(a, "Focus", "Bonus Action")); await calm(8); const foc = () => a.items.find(i => i.name === "Focus").effects.filter(x => !x.disabled).map(x => x.name); res.fx = foc(); sw.attack.ability = "str"; res.str = await rolled(() => sw.rollDamage({}, { configure: false }, {})); sw.attack.ability = "dex"; res.dex = await rolled(() => sw.rollDamage({}, { configure: false }, {})); sw.attack.ability = "str";
w.dice.push(20); await a.applyDamage([{ value: a.system.attributes.hp.value, type: "fire" }]); await calm(20); w.dice.length = 0; res.hold = [hp(a), a.items.find(i => i.name === "Lock In").system.uses.spent];
res.again = foc(); if (!foc().length) { await a.items.find(i => i.name === "Focus").update({ "system.uses.spent": 0 }); await use(act(a, "Focus", "Bonus Action")); await calm(8); } w.dice.push(2); await a.applyDamage([{ value: 5, type: "fire" }]); await calm(20); w.dice.length = 0; res.fall = [hp(a), a.items.find(i => i.name === "Lock In").system.uses.spent, /against DC 15/.test([...w.game.messages].at(-1)?.content ?? "")]; await a.update({ "system.attributes.hp.value": 50 }); await calm(4);
await e.toggleStatusEffect("concentrating", { active: true }); let dis = null; w.Hooks.on("dnd5e.preRollConcentrationV2", c => queueMicrotask(() => { dis = !!c.disadvantage; })); await e.applyDamage([{ value: 5, type: "fire" }]); await e.rollConcentration({}, { configure: false }, {}); res.con0 = dis; await e.applyDamage([{ value: 5, type: "slashing" }], { midi: { itemUuid: b.uuid } }); await e.rollConcentration({}, { configure: false }, {}); res.con1 = dis;
await calm(1700); res.ended = foc(); res.awake = !!(await use(act(a, "Coup de Grace", "Coup"))); await e.toggleStatusEffect("unconscious", { active: true }); w.foundryExtra.target(e); await use(act(a, "Coup de Grace", "Coup")); await calm(6); res.flag = !!a.flags.jjk5e.coup; w.dice.push(2); await e.applyDamage([{ value: 15, type: "slashing" }], { midi: { itemUuid: b.uuid } }); await calm(12); w.dice.length = 0; res.dead = [hp(e), [...(e.statuses ?? [])].includes("dead"), !!a.flags.jjk5e.coup]; }
{ const [a, e] = kit("Disaster Vermin", ["Vermin Techniques"], { level: 11, hp: 50 }); await use(act(a, "Vermin of Disaster", "")); await calm(20); const sw = tokens(/Swarm/)[0]; res.sw = !!sw; if (sw) { res.apart = !!(await use(act(a, "Vermin Techniques", "Insect Cloak"))); await sw.update({ x: tokenOf(a).x, y: tokenOf(a).y }); await calm(4); const s0 = sw.actor.system.attributes.hp.value; await use(act(a, "Vermin Techniques", "Insect Cloak")); await calm(12); res.cloak = [a.system.attributes.hp.temp === s0, names(a).includes("Insect Cloak")]; await a.applyDamage([{ value: 2, type: "fire" }]); await calm(8); res.lost = s0 - sw.actor.system.attributes.hp.value; await tokenOf(a).update({ x: 2000 }); await calm(8); res.off = [a.system.attributes.hp.temp, names(a).includes("Insect Cloak")]; } }
return res;`, true, player);
    assert.deepEqual(out, { fx: ["Focused"], str: [["1d8 + @mod + @prof", "slashing"]], dex: [["1d8 + @mod", "slashing"]], hold: [1, 1], again: ["Focused"], fall: [0, 2, true], con0: false, con1: true, ended: [], awake: false,
      flag: true, dead: [0, true, false], sw: true, apart: false, cloak: [true, true], lost: 2, off: [0, false] }, `player: ${player}`);
  }
});

test("What keeps you standing at 0 hit points, the last blow, God of War and the barriers of the Support Specialist", { skip }, () => {
  assert.deepEqual([1, 6, 7, 13].map((level) => classCurtainStats({ ceMod: 4, level, ceDC: 16, extra: 2 }).hp), [4, 24, 100, 200]);
  assert.deepEqual([1, 3, 9].map((ce) => { const s = classBarrierStats({ ceMod: 4, level: 8, ceDC: 16, ce }); return [s.radius, s.hp, s.minutes]; }), [[10, 10, 4], [20, 30, 4], [25, 40, 4]]);
  // From 15th level it resists what comes from outside, and only that.
  const wall = cleanBarrier({ id: "abcdefghijklmnop", kind: "classBarrier", hp: 40, max: 40, ac: 16, radius: 10, resistOutside: true }, "abcdefghijklmnop");
  assert.deepEqual([true, false].map((outside) => resolveBarrierDamage(wall, { amount: 20, type: "fire", eventId: "e", outside }).applied), [10, 20]);
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; answer(); const S = () => Object.values(w.foundryExtra.scene.flags?.jjk5e?.barriers?.entries ?? {}).map(b => [b.kind, b.radius, b.hp, b.ac, b.expiresAt, !!b.resistOutside]);
const cls = lv => ({ name: "Support Specialist", type: "class", system: { identifier: "support-specialist", levels: lv } });
{ const a = addCharacter(w, { name: "Sup", level: 9, ce: 100, hp: 60, items: ["Curtain", "Barrier Technique"] }); await a.createEmbeddedDocuments("Item", [cls(9)]); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.openCanvas(); const ce = ceOf(a).value;
await use(act(a, "Barrier Technique", ""), { scaling: 3 }); await calm(12); await use(act(a, "Curtain", ""), { scaling: 2 }); await calm(12); res.nine = [S(), ce - ceOf(a).value]; }
{ const a = addCharacter(w, { name: "Max", level: 20, ce: 100, hp: 60, items: ["Curtain", "Barrier Technique", "Permanent Techniques"] }); await a.createEmbeddedDocuments("Item", [cls(20)]); w.foundryExtra.placeToken(a, { x: 3000, y: 1000 }); w.foundryExtra.openCanvas();
await use(act(a, "Barrier Technique", "")); await calm(12); await use(act(a, "Curtain", "")); await calm(12); res.twenty = S().slice(-2); }
const down = async x => { await x.applyDamage([{ value: x.system.attributes.hp.value, type: "fire" }]); await calm(14); return hp(x); };
{ const a = addCharacter(w, { name: "God", level: 20, hp: 60, items: ["God of War", "You Lost to a Monkey"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 2000 }); w.foundryExtra.openCanvas(); res.god = [await down(a)]; await calm(1700); await a.update({ "system.attributes.hp.value": 60 }); res.god.push(await down(a)); await a.update({ "system.attributes.hp.value": 60 }); await calm(4);
const e = addTarget(w, { name: "Foe", hp: 30 }); w.foundryExtra.placeToken(e, { x: 1100, y: 2000, disposition: -1 }); const club = await own(e), sword = await own(a);
await a.applyDamage([{ value: 10, type: "slashing" }, { value: 11, type: "fire" }], { midi: { itemUuid: club.uuid } }); await calm(4); res.mundane = 60 - hp(a); await club.update({ "system.properties": ["mgc"] }); await a.applyDamage([{ value: 11, type: "fire" }], { midi: { itemUuid: club.uuid } }); await calm(4); res.magic = 60 - hp(a) - res.mundane;
await e.applyDamage([{ value: 10, type: "fire" }], { midi: { itemUuid: sword.uuid } }); await calm(8); res.not = a.system.attributes.hp.temp; await e.applyDamage([{ value: 40, type: "fire" }], { midi: { itemUuid: sword.uuid } }); await calm(8); res.spoils = a.system.attributes.hp.temp; }
{ const a = addCharacter(w, { name: "Curse", level: 5, hp: 40, items: ["Grudge", "Cling to Life"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 3000 }); w.foundryExtra.openCanvas(); res.two = [await down(a)]; await calm(1700); await a.update({ "system.attributes.hp.value": 40 }); res.two.push(await down(a)); await calm(1700); await a.update({ "system.attributes.hp.value": 40 }); res.two.push(await down(a), a.items.map(i => i.system.uses?.spent)); }
{ const a = addCharacter(w, { name: "Storm", level: 11, hp: 40, ce: 60, items: ["Squall", "Storm Creation"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 4000 }); w.foundryExtra.openCanvas(); res.calm = await down(a); await calm(1700); await a.update({ "system.attributes.hp.value": 40 }); await use(act(a, "Storm Creation", "")); await calm(8); res.storm = await down(a); }
return res;`, true, player);
    assert.deepEqual(out, { nine: [[["classBarrier", 25, 80, 17, 300, false], ["curtain", 2165, 125, 17, 720, false]], 11], twenty: [["classBarrier", 10, 20, 19, null, true], ["curtain", 2165, 250, 19, null, false]],
      god: [1, 0], mundane: 5, magic: 11, not: 0, spoils: 20, two: [1, 1, 0, [1, 1, 0]], calm: 0, storm: 1 }, `player: ${player}`);
  }
});

test("A window hides the group that only matters with another choice, and has no line when it has nothing to say", { skip }, async () => {
  const I = await import("../scripts/jjk5e-ink-forms.mjs"), { JSDOM } = createRequire(import.meta.url)("jsdom");
  const { document } = new JSDOM(`<form>${I.inkGroup("Trait", ["rough", "elemental"].map((value, i) => I.inkCard({ type: "radio", name: "trait", value, label: value, checked: !i })).join(""))}${I.inkGroup("Element", "", { when: "trait=elemental" })}</form>`).window;
  const form = document.querySelector("form"), group = form.querySelector("[data-when]");
  I.refreshInk(form); assert.equal(group.hidden, true);
  form.querySelector('[value="elemental"]').checked = true; I.refreshInk(form); assert.equal(group.hidden, false);
  const was = globalThis.foundry, shown = [];
  globalThis.foundry = { applications: { api: { DialogV2: { wait: async (o) => { shown.push(/jjk-ink-line/.test(o.content)); return null; } } } } };
  try { await I.askInk({ title: "T", action: "Go", cancel: "No", content: "", read: () => 1 }); await I.askInk({ title: "T", action: "Go", cancel: "No", content: "", check: () => ({ text: "a" }), read: () => 1 }); } finally { globalThis.foundry = was; }
  assert.deepEqual(shown, [false, true]);
});
