// 3.61: uses that still ended at the table, from start to finish, and the emulator with roll tables, macros and a calendar.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { CORPSES, corpseWork } from "../scripts/jjk5e-handiwork.mjs";
import { magicRank } from "../scripts/jjk5e-payoffs.mjs";
import { infinityBypass } from "../scripts/jjk5e-infinity.mjs";
import { healingProhibited } from "../scripts/jjk5e-rct-lookup.mjs";

const HELP = `const RCT = ["Reverse Cursed Technique", "Cursed Technique Reversal"], one = (pack, name) => structuredClone(docs(pack).find(d => d.name === name)), scene = w.foundryExtra.scene, warned = [];
  for (const k of ["warn", "info"]) { const old = w.context.ui.notifications[k]; w.context.ui.notifications[k] = (m, ...x) => { warned.push(String(m)); return old?.call(w.context.ui.notifications, m, ...x); }; }
  const say = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim());
  const tick = (values) => w.foundryExtra.autoDialogs({ pick: (form) => { for (const b of form.querySelectorAll("input[type=radio], input[type=checkbox]")) b.checked = values.includes(b.value); for (const s of form.querySelectorAll("select")) s.value = [...s.options].find(o => values.includes(o.text))?.value ?? s.value; } });`;
/** The same result as the GM and as a player, with and without Midi-QOL. */
const everyone = (body) => { const all = [[true, false], [false, false], [true, true]].map(([midi, player]) => run(`${HELP}\n${body}`, midi, player)); for (const x of all.slice(1)) assert.deepEqual(x, all[0]); return all[0]; };

test("Pure rules", () => {
  assert.deepEqual(corpseWork("lg", { core: true, body: true, level: 6 }), { cost: 325000, minutes: 4320, rest: true, holds: 75, daily: 5 });
  assert.equal(corpseWork("lg", { core: true, body: true, level: 6, third: "cost" }).cost, 108334);
  assert.equal(corpseWork("lg", { body: true, level: 6, third: "time" }).minutes, 1440);
  assert.equal(corpseWork("lg", { core: true, level: 5 }), null);
  assert.equal(corpseWork("tiny", {}), null);
  assert.deepEqual(CORPSES.map((x) => x.level), [1, 1, 3, 6, 11, 18]);
  assert.deepEqual([{ type: "weapon", flags: { jjk5e: { grade: "2nd Grade" } } }, { type: "loot", system: { rarity: "legendary" } }, { type: "weapon", system: {} }, { type: "feat", system: { rarity: "rare" } }].map(magicRank), [3, 5, 0, 0]);
  assert.equal(infinityBypass({ level: 18, nullified: true }), "weapon");
  const dead = { effects: [{ flags: { jjk5e: { noRevival: true } } }], items: [] };
  assert.deepEqual([healingProhibited(dead), healingProhibited(dead, { natural: true })], [true, false]);
});

test("Requiem of Retrograde: the first movement or action of the chosen creature is wasted, and only that one", { skip }, () => {
  const out = everyone(`const [a, e] = kit("Retrograde", RCT, { level: 18 }); await e.update({ "ownership.default": 3 }); const blade = await arm(e); await w.startCombat(e, a); await calm(6);
    const mark = async () => { const item = a.items.find(i => i.name.includes("Requiem")), data = [...item.effects].find(x => x.flags.jjk5e.reversesFirst).toObject(); delete data._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, origin: item.uuid }]); await calm(4); };
    await mark(); const at = []; await move(e, 1600, 1000); await calm(8); at.push(tokenOf(e).x); await move(e, 1500, 1000); await calm(6); at.push(tokenOf(e).x);
    await mark(); w.foundryExtra.target(a); const first = await use(blade); await calm(6); return [at, !!first, names(e)];`);
  assert.deepEqual(out, [[1100, 1500], false, []]);
});

test("White Bird: a dove quiets a fright, and it resumes", { skip }, () => {
  assert.deepEqual(everyone(`const [a, e] = kit("Black Bird Manipulation", RCT, { level: 5 }); w.foundryExtra.target(e); const dove = () => use(act(a, "White Bird Manipulation", "Dove: suppress")), state = () => [...e.effects].map(x => !!x.disabled), res = []; const none = await dove(); res.push(!!none);
    await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Fear", statuses: ["frightened"] }, { name: "Floor", statuses: ["prone"] }]); await dove(); await calm(8); res.push(state()); await dove(); await calm(8); res.push(state()); return res;`), [false, [true, false], [false, false]]);
});

test("Heavenly Pact: 30 ft more for the chosen technique, for each limitation", { skip }, () => {
  assert.deepEqual(everyone(`const [a, e] = kit("Shrine", [one("feats", "Heavenly Pact: Limited Physical Potential")], { level: 5 }), pact = a.items.find(i => /Limited Physical/.test(i.name)), pick = () => use(act(a, pact.name, "Choose the techniques")); await pick(); const before = pact.flags.jjk5e.farPicks ?? null;
    await pact.setFlag("jjk5e", "chosen", { con: true, frail: true, lost: {}, limbs: 0 }); tick(["Dismantle"]); await pick(); await calm(8); const seen = []; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.item.name === "Dismantle") seen.push(x.range.value); });
    w.foundryExtra.target(e); const cut = [...a.items.find(i => i.name === "Dismantle").system.activities.values()].find(x => x.range?.units === "ft"); await use(cut); await calm(8); return [before, seen, cut.range.value];`), [null, ["180"], "120"]);
});

test("Worshipper of Kalyan: only its owner knows that a curse has died", { skip }, () => {
  assert.deepEqual(everyone(`const [a, e] = kit("Shrine", [one("races", "Worshipper of Kalyan")], { level: 5 }), curse = addTarget(w, { name: "Curse", hp: 30 }); w.foundryExtra.placeToken(curse, { x: 3000, y: 1000, disposition: -1 }); await curse.setFlag("jjk5e", "curse", true); const n = w.game.messages.size;
    for (const x of [curse, e]) { await x.update({ "system.attributes.hp.value": 0 }); await calm(6); } return [...w.game.messages].slice(n).filter(m => /third eye/.test(m.content)).map(m => m.whisper.length > 0);`), [true]);
});

test("Deconstruction: the check against the grade, the tool destroyed and its energy back", { skip }, () => {
  assert.deepEqual(everyone(`const [a, e] = kit("Construction", RCT, { level: 11 }); await a.items.find(i => /Cursed Energy/.test(i.name)).update({ "system.uses.spent": 100 }); const [tool] = await e.createEmbeddedDocuments("Item", [one("equipment", "Hand Sword")]), res = [];
    for (const d20 of [1, 20]) { w.foundryExtra.target(e); dice(d20); await use(act(a, "Deconstruction", "Deconstruct")); await calm(12); res.push([ceOf(a).value, tool.system.quantity]); } return res;`), [[390, 1], [395, 0]]);
});

test("Cursed corpses: the workshop, a third for Expert Maker and the money of the world", { skip }, () => {
  const out = everyone(`await w.game.settings.set("jjk5e", "optionalRules", { moneyRules: true }); const [a] = kit("Cursed Corpse Creation", [one("feats", "Expert Maker")], { level: 6 }); await a.setFlag("jjk5e", "money", 200000); const res = [];
    for (const list of [["lg", "core", "body", "cost", "on"], ["lg", "core", "on", "time"]]) { tick(list); await use(act(a, "Cursed Corpse Creation", "Workshop")); await calm(10); res.push(a.flags.jjk5e.money); } return [res, warned.some(m => /short/.test(m))];`);
  assert.deepEqual(out, [[91666, 91666], true]);
});

test("Cursed Lover: the bound spirit, its AC and the rests after its death", { skip }, () => {
  const out = run(`${HELP} const [a] = kit("Shrine", [one("feats", "Cursed Lover (Dormant)"), one("feats", "Cursed Lover (Stirring)")], { level: 6 }), call = () => use(act(a, "Cursed Lover (Dormant)", "Action")), item = a.items.find(i => i.name === "Cursed Lover (Dormant)"), left = () => item.flags.jjk5e.loveLost ?? 0; await call(); const none = ceOf(a).value;
    const spirit = one("shikigami", "Vengeful Spirit"); w.addActor({ ...spirit, name: "Mei", folder: { name: "JJK Summons" } }); await call(); await calm(30); const token = [...scene.tokens].find(t => t.actor?.name === "Mei"), paid = ceOf(a).value; await call(); const again = ceOf(a).value, fx = names(token.actor);
    dice(3); await token.actor.update({ "system.attributes.hp.value": 0 }); await calm(10); const lost = left(); await call(); w.Hooks.callAll("dnd5e.restCompleted", a, { type: "long" }, {}); await calm(6); return [none, paid, again, fx, lost, ceOf(a).value, left()];`);
  assert.deepEqual(out, [500, 497, 497, ["Mutual Union (+3 AC)"], 3, 497, 2]);
});

test("Inverted Spear of Heaven goes through Infinity, and no technique answers it", { skip }, () => {
  const out = run(`${HELP} const [a, e] = kit("Limitless", RCT, { level: 11 }), [spear] = await e.createEmbeddedDocuments("Item", [one("equipment", "Inverted Spear of Heaven")]), blade = await arm(e), res = []; await use(act(a, "Infinity", "Activate Infinity (1")); await calm(8);
    for (const at of [blade, [...spear.system.activities.values()][0]]) { const n = w.game.messages.size, before = hp(a); w.foundryExtra.target(a); dice(19, 6, 6); await use(at); await calm(10); res.push([hp(a) < before, [...w.game.messages].slice(n).some(m => m.flags?.jjk5e?.moment)]); } return res;`);
  assert.deepEqual(out, [[false, true], [true, false]]);
});

test("Shears of Three Fates: who dies of them is not healed by a technique", { skip }, () => {
  const out = run(`${HELP} const [a, e] = kit("Fate", [one("feats", "Maximum: Shears of Three Fates")], { level: 12 }), item = a.items.find(i => /Shears/.test(i.name)), data = [...item.effects].find(x => x.flags.jjk5e.shears).toObject(); delete data._id; data.flags.jjk5e.shearsCount = { success: 0, failure: 2 };
    await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, origin: item.uuid }]); await w.startCombat(a, e); dice(2); await w.game.combat.next(); await calm(10); return [hp(e), [...e.effects].some(x => x.flags.jjk5e?.noRevival)];`);
  assert.deepEqual(out, [0, true]);
});

test("Blazing Courage, the example of Creeps and Curses: Ignition, its mantle and Burning Rend", { skip }, () => {
  const name = "Blazing Courage (Major Innate Technique)", out = everyone(`const [a, e] = kit(null, [one("feats", "${name}")], { level: 5 }); await arm(a); await a.items.find(i => i.name === "Blade").update({ "system.equipped": true }); const go = (what, o) => use(act(a, "${name}", what), o), early = !!await go("Mantle of"); await go("Ignition", { scaling: 1 }); w.foundryExtra.target(e); const rend = !!await go("Burning Rend"); await go("Mantle of"); await calm(8);
    await e.update({ "system.attributes.hp.value": 900 }); await move(e, 1500, 1000); dice(1, 5, 5); await move(e, 1200, 1000); await calm(12); return [early, rend, names(a), a.flags.jjk5e.ignition, a.system.bonuses.mwak.damage, 900 - hp(e), ceOf(a).value];`);
  assert.deepEqual(out, [false, true, ["Ignition", "Mantle of Courage"], 2, "+ (2)d8[fire]", 10, 494]);
});

const DRIVER = `const { windowDriver } = await import(${JSON.stringify(new URL("../tools/emulator/windows.mjs", import.meta.url).href)}), { installCalendaria } = await import(${JSON.stringify(new URL("../tools/emulator/extras.mjs", import.meta.url).href)}); const { apps, pressAll, patience } = windowDriver(w, { calm });`;

test("Roll tables: every total has one row, every row its document, and they draw", { skip }, () => {
  const out = run(`${HELP} const pack = w.game.packs.get("jjk5e.jjk5e-tables"), bad = []; let rows = 0, tables = 0;
    for (const { _id, name } of docs("tables")) { const table = await pack.getDocument(_id), [, n, faces] = /^(\\d*)d(\\d+)$/.exec(table.formula) ?? []; tables++; if (!faces) { bad.push(name + ": " + table.formula); continue; }
      for (let i = Number(n || 1); i <= Number(n || 1) * Number(faces); i++) if (table.getResultsForRoll(i).length !== 1) bad.push(name + ": " + i);
      for (const row of [...table.results].filter(r => r.documentUuid)) { rows++; const doc = await w.context.fromUuid(row.documentUuid); if (doc?.name.replace("Innate Technique: ", "") !== row.name) bad.push(name + ": " + row.name); }
      if (!(await table.draw()).results.length) bad.push(name + ": empty"); }
    const [a] = kit("Shrine", [], { level: 5 }); dice(3); await api.rollLimb(a); return { bad, rows, tables, limb: say(1)[0].length > 0 };`);
  assert.deepEqual(out.bad, []);
  assert.ok(out.tables === 20 && out.rows > 280 && out.limb, JSON.stringify(out));
});

test("Macros: the 19 of the module run, the hotbar is filled, and the whole import ends", { skip }, () => {
  const out = run(`${HELP} ${DRIVER} const [a, e] = kit("Ten Shadows", RCT, { level: 17 }), pack = w.game.packs.get("jjk5e.jjk5e-macros"), bad = []; w.game.user.character = a; w.context.canvas.tokens.controlled = [tokenOf(a).object];
    for (const { _id, name } of docs("macros")) { patience(); let timer; const late = new Promise(r => { timer = setTimeout(() => r("late"), 60000); }); try { if (await Promise.race([(await pack.getDocument(_id)).execute({ actor: a }), late]) === "late") bad.push(name + ": never ends"); } catch (err) { bad.push(name + ": " + err); } clearTimeout(timer); await calm(6); }
    const world = [...w.game.packs.values()].filter(p => p.collection.startsWith("world.")), slots = Object.keys(w.game.user.hotbar).length, mine = [...w.game.macros].find(m => m.flags?.jjk5e?.hotbar), n = warned.length; await mine.execute();
    return { bad, world: world.length, empty: world.filter(p => !p.size).length, tables: w.game.tables.size, slots, opens: warned.length === n };`);
  assert.deepEqual(out, { bad: [], world: 11, empty: 0, tables: 20, slots: out.slots, opens: true });
  assert.ok(out.slots > 0 && out.slots <= 10);
});

test("Tokyo calendar: made once, with its two private notes, and never twice", { skip }, () => {
  const out = run(`${HELP} ${DRIVER} const cal = installCalendaria(w); kit("Shrine", [], { level: 5 }); await api.setup.openHealth(); await calm(6); const health = apps.get("JJKHealth"), first = await (patience(), pressAll(health, { skip: ["monitor", "upgrades", "setup", "maintain", "fix", "recheck"] })), state = () => [cal.api.getActiveCalendar().id, cal.notes.size, cal.shelf.size, [...cal.notes.values()].every(n => n.data.visibility === "secret")];
    const res = [first.bad, state(), cal.api.getCalendar("custom-jjk-tokyo").months.values.m3.name]; await pressAll(health, { skip: ["monitor", "upgrades", "setup", "maintain", "fix", "recheck"] }); cal.ready(); await calm(10); return [...res, state()];`);
  const good = ["custom-jjk-tokyo", 2, 2, true];
  assert.deepEqual(out, [{}, good, "4月", good]);
});
