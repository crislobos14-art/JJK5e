// 3.50: cursed tools and items, and what a technique does after its first roll. As the GM and as the player who owns the character.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { jarVerdict, restingPlaces, waitText, imbuedArmorUpdate } from "../scripts/jjk5e-gear.mjs";
import { collisionDamage, objectStats, useReceipt } from "../scripts/jjk5e-encore.mjs";
import { cleanBarrier, throughHole } from "../scripts/jjk5e-barrier-engine.mjs";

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

test("Pure rules of 3.50: the jar, the rest of a figurine, the collisions, the objects and the receipts", () => {
  assert.deepEqual([[0.5, 0], [1, 0], [2, 4], [3, 0], [0.5, 5]].map(([cr, held]) => jarVerdict(cr, held)), ["auto", "save", "full", "immune", "full"]);
  assert.deepEqual([restingPlaces([10, 20, 30], 20), waitText(604800), waitText(3601), waitText(30)], [[30], { unit: "days", n: 7 }, { unit: "hours", n: 2 }, { unit: "minutes", n: 1 }]);
  assert.deepEqual([collisionDamage(4, []), collisionDamage(4, ["tiny"]), collisionDamage(4, ["med", "lg"])], [0, 8, 36]);
  assert.deepEqual(objectStats("excavation", { mod: 4, dc: 16, ce: 2, dense: true }), { ac: 16, hp: 40, cubes: 2 });
  assert.deepEqual(objectStats("transmute", { ce: 4, material: "metal", prof: 4, level: 11, amplified: true }), { ac: 18, hp: 150, cubes: 2 });
  assert.deepEqual([useReceipt([], "Sword", 3), useReceipt([{ name: "Sword", left: 1 }], "Sword", 3)], [{ left: 2, list: [{ name: "Sword", left: 2 }] }, { left: 0, list: [] }]);
  const wall = cleanBarrier({ id: "abcdefghijklmnop", kind: "curtain", radius: 100, holes: [{ x: 0, y: 0 }, { x: "no" }] }, "abcdefghijklmnop");
  assert.deepEqual([wall.holes.length, throughHole(wall, { x: 10, y: 0 }, { x: 900, y: 0 }, 20), throughHole(wall, { x: 400, y: 0 }, { x: 900, y: 0 }, 20)], [1, true, false]);
  const plate = imbuedArmorUpdate({ name: "Plate", system: { properties: [], activities: { a: 1 } }, flags: {} }, { name: "Gradient Armor", system: { attunement: "required", activities: { b: 2 } }, flags: { jjk5e: { ceCosts: { b: 2 }, armorImbue: {} } } });
  assert.deepEqual([plate.name, plate["system.activities"], plate["flags.jjk5e"].ceCosts, "armorImbue" in plate["flags.jjk5e"]], ["Plate · Gradient Armor", { a: 1, b: 2 }, { b: 2 }, false]);
});

test("A cursed armor is one of your armors; the rope wears out and the bone remembers its last cut", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f }); set(() => {});
const radio = (name, value) => f => { for (const b of f.querySelectorAll('[name="' + name + '"]')) b.checked = b.value === value; };
const put = (a, x, y, o = {}) => w.foundryExtra.placeToken(a, { x, y, ...o }), gear = n => structuredClone(JSON.parse(fs.readFileSync("data/jjk5e-equipment.json")).documents.find(d => d.name === n));
const give = async (a, ...n) => { const out = await a.createEmbeddedDocuments("Item", n.map(gear)); await calm(12); return out; };
const hit = async (e, item, value, type = "slashing") => { const x = [...item.system.activities.values()].find(z => z.type === "attack"); await e.applyDamage([{ value, type }], { midi: { itemUuid: item.uuid, activityUuid: x.uuid } }); await calm(12); };
const a = addCharacter(w, { name: "Tool", level: 11, ce: 50, hp: 100 }); put(a, 1000, 1000); const e = addTarget(w, { name: "Foe", hp: 200 }); put(e, 1100, 1000, { disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.target(e);
const [plate, hide] = await a.createEmbeddedDocuments("Item", [["Plate", "heavy"], ["Hide", "medium"]].map(([name, value]) => ({ name, type: "equipment", system: { equipped: name === "Plate", type: { value }, armor: { value: 14 } } }))); const ac0 = a.system.attributes.ac.value;
set(radio("armor", plate.id)); await give(a, "Cursewrought Armor"); res.armor = [plate.name, a.system.attributes.ac.value - ac0, a.items.some(i => i.name === "Cursewrought Armor"), !!a.flags["midi-qol"]?.grants?.noCritical?.all];
set(radio("armor", hide.id)); await give(a, "Gradient Armor of Curse Resistance"); res.hide = [hide.name, !!hide.system.activities.get("yIHWSLAyYIeEiqhe"), hide.flags.jjk5e.damageReaction.formula]; set(() => {});
const [rope, bone] = await give(a, "Black Rope", "Dragon Bone"), blow = [...bone.system.activities.values()].find(x => x.type === "attack");
await hit(e, rope, 3); res.rope = [rope.system.uses.spent]; await use(act(a, "Black Rope", "Charge")); await calm(6); await hit(e, rope, 3); res.rope.push(rope.system.uses.spent, names(e)); for (let i = 0; i < 4; i++) await hit(e, rope, 1); res.burnt = !a.items.some(i => i.name === "Black Rope");
res.none = !!(await use(act(a, "Dragon Bone", "A third"))); w.dice.push(6); await blow.rollDamage({}, { configure: false }, {}); await calm(4); w.dice.length = 0; res.last = bone.flags.jjk5e.lastSlash;
set(radio("to", "damage")); await bone.setFlag("jjk5e", "lastSlash", 13); await use(act(a, "Dragon Bone", "A third")); await calm(6); res.third = await rolled(() => blow.rollDamage({}, { configure: false }, {})); await calm(4); res.spent = await rolled(() => blow.rollDamage({}, { configure: false }, {}));
return res;`, true, player);
    assert.deepEqual(out, {"armor": ["Plate · Cursewrought Armor", 1, false, true], "hide": ["Hide · Gradient Armor of Curse Resistance", true, "4d4"], "rope": [0, 1, ["Touched by the Black Rope: cursed energy off"]], "burnt": true, "none": false, "last": 9, "third": [["1d6 + @mod + 4", "slashing"]], "spent": [["1d6 + @mod", "slashing"]]}, `player: ${player}`);
  }
});

test("Seki, the knuckles, the sword that exorcises, the jar, the chain, the tanto, the zipper and the talisman", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f }); set(() => {});
const radio = (name, value) => f => { for (const b of f.querySelectorAll('[name="' + name + '"]')) b.checked = b.value === value; };
const put = (a, x, y, o = {}) => w.foundryExtra.placeToken(a, { x, y, ...o }), gear = n => structuredClone(JSON.parse(fs.readFileSync("data/jjk5e-equipment.json")).documents.find(d => d.name === n));
const give = async (a, ...n) => { const out = await a.createEmbeddedDocuments("Item", n.map(gear)); await calm(12); return out; };
const hit = async (e, item, value, type = "slashing", crit = false) => { const x = [...item.system.activities.values()].find(z => z.type === "attack"); await e.applyDamage([{ value, type }], { midi: { itemUuid: item.uuid, activityUuid: x.uuid, isCritical: crit } }); await calm(12); };
const a = addCharacter(w, { name: "Tool", level: 11, ce: 50, hp: 100 }); put(a, 1000, 1000); const e = addTarget(w, { name: "Spirit", hp: 200 }); put(e, 1100, 1000, { disposition: -1 }); const foe = addCharacter(w, { name: "Foe", level: 5, ce: 20, hp: 50 }); put(foe, 1000, 1100, { disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.target(e);
const [seki, ext, fly, jar, rope] = await give(a, "Seki", "Sword of Extermination", "Dragonfly Knuckles", "Poison Jar", "Cursed Rope"); const ce = ceOf(foe).value;
w.dice.push(3); await hit(foe, seki, 5, "slashing", true); w.dice.length = 0; res.seki = [seki.system.uses.spent, ce - ceOf(foe).value]; await hit(foe, seki, 5); res.seki2 = seki.system.uses.spent;
await hit(foe, fly, 2, "bludgeoning", true); res.fly = names(foe); const punch = [...fly.system.activities.values()].find(x => x.type === "attack"); res.dmg = await rolled(() => punch.rollDamage({}, { configure: false }, {})); 
await hit(foe, ext, 5); res.notSpirit = hp(foe); await e.update({ "system.details.type": { value: "undead", custom: "Cursed Spirit", subtype: "vengeful spirit" }, "system.details.cr": 0.5 }); 
w.foundryExtra.target(foe); res.jarNo = !!(await use(act(a, "Poison Jar", "Seal"))); w.foundryExtra.target(e); await use(act(a, "Poison Jar", "Seal")); await calm(10); res.jar = [tokenOf(e).hidden, jar.flags.jjk5e.sealed?.length]; await use(act(a, "Poison Jar", "Break")); await calm(10); res.open = [tokenOf(e).hidden, jar.flags.jjk5e.sealed ?? null];
await e.update({ "system.details.cr": 5 }); await use(act(a, "Poison Jar", "Seal")); await calm(8); res.strong = tokenOf(e).hidden;
w.dice.push(5); await hit(e, ext, 5); w.dice.length = 0; res.exo = [hp(e), [...e.statuses].includes("dead")];
const pin = [...rope.effects][0].toObject(); delete pin._id; await foe.createEmbeddedDocuments("ActiveEffect", [{ ...pin, transfer: false, origin: rope.uuid }]); const r0 = names(foe).length; await use(act(a, "Cursed Rope", "Release")); await calm(8); res.rope = r0 - names(foe).length;
const [chain, tanto, zip] = await give(a, "Chain of 1000 Miles", "Cursed Tanto", "Cursed Zipper"); await use(act(a, "Chain of 1000 Miles", "Extend")); await calm(8); res.chain = [chain.system.range.reach]; await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => /Chain/.test(x.name)).map(x => x.id)); await calm(8); res.chain.push(chain.system.range.reach);
const ac = a.system.attributes.ac.value; w.dice.push(4); await use(act(a, "Cursed Tanto", "Reaction")); await calm(6); w.dice.length = 0; res.parry = a.system.attributes.ac.value - ac;
await a.setFlag("jjk5e", "limbs", { rarm: "lost" }); set(radio("limb", "rarm")); await use(act(a, "Cursed Zipper", "Hold")); await calm(10); res.zip = [a.flags.jjk5e.limbs.rarm]; await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => /Zipper/.test(x.name)).map(x => x.id)); await calm(10); res.zip.push(a.flags.jjk5e.limbs.rarm); set(() => {});
const [talis, knife] = await give(a, "Lesser Warding Talisman", "Basic Cursed Tool Knife"); w.foundryExtra.target(); await use(act(a, "Lesser Warding Talisman", "")); await calm(14); res.wall = Object.values(w.foundryExtra.scene.flags?.jjk5e?.barriers?.entries ?? {}).map(b => [b.kind, b.hp, b.ac, b.size, b.state]); res.knife = !!(await use(act(a, "Basic Cursed Tool Knife", ""))); res.left = a.items.some(i => i.name === "Lesser Warding Talisman");
for (const k of ["confirm", "wait", "prompt"]) { const D = w.context.foundry.applications.api.DialogV2, old = D[k]; D[k] = o => /CursedUponDeath|Cursed Upon Death/i.test(o.window?.title ?? "") ? Promise.resolve(false) : old.call(D, o); } await a.update({ "system.attributes.hp.value": 30 }); await use(act(a, "Cursed Tanto", "Honorable"), { jjkSure: true }); await calm(12); res.died = [hp(a), [...a.statuses].includes("dead"), names(a).filter(n => /Honorable/.test(n)).length]; await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => /Honorable/.test(x.name)).map(x => x.id)); await calm(20); res.back = [hp(a), [...a.statuses].includes("dead"), a.system.attributes.hp.max];
return res;`, true, player);
    assert.deepEqual(out, {"seki": [3, 3], "seki2": 3, "fly": ["Dragonfly Knuckles: disadvantage against you"], "dmg": [["1d4 + @mod", "bludgeoning"], ["1d6", "necrotic"]], "notSpirit": 133, "jarNo": false, "jar": [true, 1], "open": [false, null], "strong": false, "exo": [0, true], "rope": 1, "chain": [70, 10], "parry": 4, "zip": ["ok", "lost"], "wall": [["talisman", 30, 15, 5, "active"]], "knife": false, "left": true, "died": [0, true, 1], "back": [75, false, 150]}, `player: ${player}`);
  }
});

test("The knife cuts a hole in a curtain, and the figurines rest", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f }); set(() => {}); const put = (a, x, y, o = {}) => w.foundryExtra.placeToken(a, { x, y, ...o }), gear = n => structuredClone(JSON.parse(fs.readFileSync("data/jjk5e-equipment.json")).documents.find(d => d.name === n));
const give = async (a, ...n) => { const out = await a.createEmbeddedDocuments("Item", n.map(gear)); await calm(12); return out; };
const a = addCharacter(w, { name: "Tool", level: 11, ce: 50, hp: 100, items: ["Basic Curtain"] }); put(a, 1000, 1000); w.foundryExtra.openCanvas(); const S = () => Object.values(w.foundryExtra.scene.flags?.jjk5e?.barriers?.entries ?? {});
const [knife, corpse, staff, bullets] = await give(a, "Basic Cursed Tool Knife", "Repurposed Cursed Corpse (2nd Grade)", "Staff of the Python", "Whistling Bullets"); await use(act(a, "Basic Curtain", "")); await calm(12); const edge = S()[0]; res.r = edge.radius; res.far = !!(await use(act(a, "Basic Cursed Tool Knife", ""))); const px = edge.radius / 5 * 100; await tokenOf(a).update({ x: edge.x + px - 150, y: edge.y - 50 }); await calm(4); res.near = !!(await use(act(a, "Basic Cursed Tool Knife", ""))); await calm(8); res.holes = S()[0].holes?.length; res.uses = knife.system.uses.spent;
res.lion = [!!(await use(act(a, "Repurposed Cursed Corpse (2nd Grade)", "Golden Lion"), { create: { summons: false } }))]; await calm(8); res.lion.push(!!(await use(act(a, "Repurposed Cursed Corpse (2nd Grade)", "Both"), { create: { summons: false } })), !!(await use(act(a, "Repurposed Cursed Corpse (2nd Grade)", "Golden Lion"), { create: { summons: false } }))); await calm(8); res.lion.push(!!(await use(act(a, "Repurposed Cursed Corpse (2nd Grade)", "Golden Lion"), { create: { summons: false } }))); res.notes = w.notes?.slice(-3); res.rest = corpse.flags.jjk5e.resting;
await use(act(a, "Whistling Bullets", "Load")); await calm(4); res.bul = names(a); res.staff = !!(await use(act(a, "Staff of the Python", "Back")));
return res;`, true, player);
    assert.deepEqual(out, {"r": 2165, "far": false, "near": true, "holes": 1, "uses": 1, "lion": [true, false, true, false], "notes": [["info", "The hole is open."], ["warn", "Repurposed Cursed Corpse (2nd Grade) still rests. Days left: 7."], ["warn", "Repurposed Cursed Corpse (2nd Grade) still rests. Days left: 7."]], "rest": {"lions": [604800, 604800]}, "bul": ["Whistling Bullets loaded"], "staff": false}, `player: ${player}`);
  }
});

test("Vibes, the extra turn, the collisions of the sky and the living bomb", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f }); set(() => {}); const put = (a, x, y, o = {}) => w.foundryExtra.placeToken(a, { x, y, ...o });
const radio = (name, value) => f => { for (const b of f.querySelectorAll('[name="' + name + '"]')) b.checked = b.value === value; }; const msg = () => [...w.game.messages].filter(m => !/CE</.test(m.content ?? "")).at(-1)?.content;
{ const [a, e] = kit("Rockstar", ["Emotional Melodies"], { level: 11 }); set(radio("vibe", "sad")); await use(act(a, "Emotional Melodies", "Start")); await calm(10); res.vibe = names(a); const sb = a.items.find(i => i.name === "Sound Amplification"), x = [...sb.system.activities.values()].find(z => z.type === "attack"); w.dice.push(2); await e.applyDamage([{ value: 5, type: "thunder" }], { midi: { itemUuid: sb.uuid, activityUuid: x.uuid } }); await calm(12); w.dice.length = 0; res.sad = names(e); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(z => [...z.statuses].includes("concentrating")).map(z => z.id)); await calm(12); res.over = [names(a), names(e)]; }
{ const [a, e] = kit("Golden Hour", ["Quick Pose"], { level: 11 }); set(() => {}); await use(act(a, "Quick Pose", "Reaction")); await calm(8); res.turn = names(a); await use(act(a, "Quick Pose", "End")); await calm(8); res.leth = names(a); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(z => z.id)); const ce = ceOf(a).value; await use(act(a, "Quick Pose", "Golden Week")); await calm(10); res.week = [ce - ceOf(a).value, names(a)]; }
{ const [a, e] = kit("Sky Manipulation", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); const x = other("Big"), y = other("Small"); await tokenOf(y).update({ x: 1200 }); await x.update({ "system.traits.size": "lg" }); await y.update({ "system.traits.size": "tiny" }); w.foundryExtra.target(e, x, y); const h = [e, x, y].map(hp); w.dice.push(1, 1, 1); await use(act(a, "Sky Destruction", "Action")); await calm(14); w.dice.length = 0; res.sky = [e, x, y].map((z, i) => h[i] - hp(z)); res.mod = a.system.abilities.wis.mod; }
{ const [a, e] = kit("Explosive Flesh", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); const x = other("Near"); await tokenOf(x).update({ x: 1200, y: 1000 }); const h = [hp(e), hp(x)]; set(f => { for (const b of f.querySelectorAll('[name="near"]')) b.checked = b.value === tokenOf(x).id; for (const b of f.querySelectorAll('[name="limb"]')) b.checked = b.value === "larm"; }); w.foundryExtra.target(e); w.dice.push(...Array(60).fill(1)); await use(act(a, "Living Bomb", "Living Bomb: arm")); await calm(30); w.dice.length = 0; res.bomb = [h[0] - hp(e), h[1] - hp(x), e.flags.jjk5e?.limbs]; }
return res;`, true, player);
    assert.deepEqual(out, {"vibe": ["Concentrating: Emotional Melodies", "Sad Vibes"], "sad": ["Prone (Emotional Melodies)"], "over": [[], []], "turn": ["Quick Pose: your extra turn"], "leth": ["Quick Pose: lethargy"], "week": [4, ["Golden Week", "Golden Week"]], "sky": [35, 30, 45], "mod": 5, "bomb": [10, 10, {"larm": "lost"}]}, `player: ${player}`);
  }
});

test("The shapes of the Regalia, the numbers of what a technique makes, projectiles, receipts and limbs", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + WORLD + `const res = {}; const set = f => w.foundryExtra.autoDialogs({ pick: f }); set(() => {}); const put = (a, x, y, o = {}) => w.foundryExtra.placeToken(a, { x, y, ...o });
const radio = (name, value) => f => { for (const b of f.querySelectorAll('[name="' + name + '"]')) b.checked = b.value === value; }; const said = re => [...w.game.messages].map(m => (re.exec(m.content ?? "") ?? [])[0]).filter(Boolean).at(-1) ?? null;
{ const [a, e] = kit("Regalia", ["Regalia Versatility"], { level: 11 }), shape = name => f => { const pick = f.querySelector('select[name="form"]'); if (!pick) return; for (const o of pick.querySelectorAll("option")) if (o.textContent.trim() === name) { pick.value = o.value; o.selected = true; } else o.selected = false; }, held = () => { const i = [...a.items].find(x => x.flags?.jjk5e?.conjured); return [names(a), i.name, i.type, Number(i.system.armor?.magicalBonus ?? i.system.magicalBonus)]; }; res.early = !!(await use(act(a, "Regalia Versatility", "Change"))); set(shape("Longsword")); await use(act(a, "Regalia", "Manifest")); await calm(12); for (const [key, name] of [["shield", "Shield"], ["ranged", "Longbow"], ["melee", "Longsword"]]) { set(shape(name)); await use(act(a, "Regalia Versatility", "Change")); await calm(12); res[key] = held(); } }
{ const a = addCharacter(w, { name: "Mage", level: 11, ce: 60, hp: 80, items: ["Excavation", "Basic Transmutation", "Wall of Stone"] }); put(a, 1000, 2000); w.foundryExtra.openCanvas(); w.foundryExtra.target(); await use(act(a, "Excavation", ""), { scaling: 1 }); await calm(6); res.cube = said(/AC [0-9]+, [0-9]+ hit points for each cube. Cubes: [0-9]+/); await a.createEmbeddedDocuments("Item", ["Density Manipulation", "Amplified Transmute"].map(n => structuredClone(docs("feats").find(d => d.name === n)))); await use(act(a, "Excavation", "")); await calm(6); res.dense = said(/AC [0-9]+, [0-9]+ hit points for each cube. Cubes: [0-9]+/); await use(act(a, "Wall of Stone", "Wall")); await calm(6); res.wall = said(/AC [0-9]+, [0-9]+ hit points[.]/); set(radio("material", "metal")); await use(act(a, "Basic Transmutation", ""), { scaling: 3 }); await calm(6); res.metal = said(/AC [0-9]+, [0-9]+ hit points in all. Cubes: [0-9]+/); }
{ const a = addCharacter(w, { name: "Archer", level: 11, ce: 60, hp: 80, items: ["Cursed Projectiles"] }); put(a, 1000, 3000); const e = addTarget(w, { name: "Foe", hp: 300 }); put(e, 1100, 3000, { disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.target(e); const it = a.items.find(i => i.name === "Cursed Projectiles"); await use(act(a, "Cursed Projectiles", "Action")); await calm(4); res.shots = [it.system.uses.value, it.system.uses.max]; const x = act(a, "Cursed Projectiles", "Bonus"); await e.applyDamage([{ value: 4, type: "piercing" }], { midi: { itemUuid: it.uuid, activityUuid: x.uuid } }); await calm(8); res.shots.push(it.system.uses.value); await it.update({ "system.uses.spent": Number(it.system.uses.max) }); res.empty = !!(await use(x)); }
{ const [a, e] = kit("Contractual Recreation", ["Master of Receipts"], { level: 11 }); set(f => { const i = f.querySelector('[name="fresh"]'); if (i) i.value = "Katana"; for (const b of f.querySelectorAll('[name="creation"]')) b.checked = b.value === "Katana"; }); const go = async () => { await use(act(a, "Contractual Control", "Telekinetic")); await calm(10); }; await go(); res.receipt = [a.flags.jjk5e.receipts]; for (let i = 0; i < 3; i++) await go(); res.receipt.push(a.flags.jjk5e.receipts); }
{ const [a, e] = kit("Cursed Spirit Manipulation", ["Additional Limbs (3 PP)", "Tavern Brawler"], { level: 11 }); set(f => { const i = f.querySelector('[name="legs"]'), j = f.querySelector('[name="arms"]'); if (i) { i.value = "1"; j.value = "0"; } }); await use(act(a, "Additional Limbs (3 PP)", "Choose")); await calm(6); res.limbs = names(a); }
return res;`, true, player);
    assert.deepEqual(out, {"early": false, "shield": [["Regalia"], "Regalia: Shield", "equipment", 3], "ranged": [["Regalia"], "Regalia: Longbow", "weapon", 3], "melee": [["Regalia"], "Regalia: Longsword", "weapon", 3], "cube": "AC 17, 25 hit points for each cube. Cubes: 2", "dense": "AC 17, 50 hit points for each cube. Cubes: 1", "wall": "AC 17, 60 hit points.", "metal": "AC 18, 150 hit points in all. Cubes: 2", "shots": [5, 5, 4], "empty": false, "receipt": [[{"name": "Katana", "left": 3}], []], "limbs": ["Additional limbs (arms: 0, legs: 1)"]}, `player: ${player}`);
  }
});
