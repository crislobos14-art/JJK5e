// 3.55: places chosen on the map, areas that stay, Ten Shadows, Limitless, Dark and Light and the shared small engines.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const TR = `const ce = x => ceOf(x).value, scene = w.foundryExtra.scene, PL = api.places;
  const text = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim());
  const feat = (n, t) => docs("feats").find(d => d.name === n && (!t || d.flags.jjk5e.forTechniques?.[0] === t));
  const region = async (activity, shape) => { const [r] = await scene.createEmbeddedDocuments("Region", [{ name: "zone", flags: { dnd5e: { activity: activity.uuid, origin: activity.uuid } }, shapes: [shape] }]); await calm(); return r; };
  const bring = (name) => { for (const p of w.game.packs.values()) for (const x of p._load?.().values() ?? []) if (x.name === name && x.type === "npc") return w.addActor(structuredClone(x)); };
  const to = (x, y) => { PL.hands.pick = (tk, o) => { const at = PL.landing(tk, { x, y }), why = PL.problem(tk, at, o); return why ? null : at; }; };`;
const go = (body, midi = true, player = false) => run(`${TR}\n${body}`, midi, player);

test("Pure rules: areas, ways, scores of a summon, roster, breath, death saves, grades and learned spells", async () => {
  const { insideArea } = await import("../scripts/jjk5e-places.mjs"), { filledSquares, wayBetween } = await import("../scripts/jjk5e-zones.mjs");
  const { raisedScores } = await import("../scripts/jjk5e-oddities.mjs"), realm = await import("../scripts/jjk5e-shadow-realm.mjs"), { isFirstGrade, spellForEnergy } = await import("../scripts/jjk5e-arcana.mjs");
  const circle = { shapes: [{ type: "circle", x: 0, y: 0, radius: 100 }, { type: "circle", x: 50, y: 0, radius: 10, hole: true }] };
  assert.deepEqual([[0, 0], [99, 0], [101, 0], [50, 0]].map(([x, y]) => insideArea(circle, { x, y })), [true, true, false, false]);
  assert.equal(insideArea({ t: "circle", x: 0, y: 0, distance: 10 }, { x: 150, y: 0 }, 20), true);
  assert.equal(insideArea({ shapes: [{ type: "line", x: 0, y: 0, length: 500, width: 100, rotation: 90 }] }, { x: 30, y: 400 }), true);
  assert.equal(insideArea({ shapes: [{ type: "line", x: 0, y: 0, length: 500, width: 100, rotation: 90 }] }, { x: 400, y: 30 }), false);
  assert.equal(insideArea({ shapes: [{ type: "rectangle", x: 0, y: 0, width: 100, height: 100 }] }, { x: 101, y: 50 }), false);
  assert.equal(filledSquares({ x: 0, y: 0, width: 2, height: 2 }, 100).length, 4);
  assert.deepEqual(wayBetween({ x: 0, y: 0 }, { x: 300, y: 0 }, 100).map((p) => p.x), [100, 200, 300]);
  assert.deepEqual(raisedScores({ str: 18, dex: 21, con: 10 }, { str: 4, dex: 2, con: 3 }, 20), { str: 20, dex: 21, con: 13 });
  assert.deepEqual(raisedScores({ str: 18 }, { str: 6 }, null), { str: 24 });
  const roster = realm.correctedRoster({ list: { Nue: "tamed" }, fallen: ["Mourning Tiger", "Divine Dog: White"], recalled: ["nue"] }, { "Mourn Tiger": "tamed", Nue: "lost" });
  assert.deepEqual(roster, { list: { Nue: "lost", "Mourn Tiger": "tamed" }, fallen: ["Divine Dog: White", "Nue"], recalled: [] });
  assert.deepEqual([-1, 0, 3].map(realm.breathMinutes), [1, 1, 3]);
  assert.deepEqual([realm.holdsDeathSaves([]), realm.holdsDeathSaves([0, 5]), realm.holdsDeathSaves([0, 0])], [false, true, false]);
  assert.deepEqual([{ flags: { jjk5e: { grade: "1st Grade" } } }, { flags: { jjk5e: { grade: "Special Grade" } } }, { flags: { jjk5e: { grade: "2nd Grade" } }, system: { rarity: "legendary" } }, { system: { rarity: "veryRare" } }, { system: {} }].map(isFirstGrade), [true, true, false, true, false]);
  const spell = spellForEnergy({ _id: "x", name: "A", type: "spell", system: { level: 3, method: "spell", activities: { a: { consumption: { spellSlot: true, scaling: { allowed: true } } } } } }, { cost: "level", technique: "Ten Shadows", from: "i" });
  assert.deepEqual([spell._id, spell.system.method, spell.system.activities.a.consumption.spellSlot, spell.flags.jjk5e.ceCosts], [undefined, "technique", false, { a: 3 }]);
});

for (const midi of [true, false]) test(`Teleportation goes where you click and costs the distance (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const [a, e] = kit("Limitless", [], { level: 6 }), one = act(a, "Teleportation", "Teleport one"), res = {};
    w.foundryExtra.target(a); to(1450, 1050); let c = ce(a); await use(one); await calm(12); res.one = [tokenOf(a).x, tokenOf(a).y, c - ce(a)];
    PL.hands.pick = () => null; c = ce(a); await use(one); await calm(8); res.cancel = [tokenOf(a).x, c - ce(a)];
    await move(e, 1500, 1000); w.foundryExtra.target(a, e); to(1450, 1550); c = ce(a); await use(act(a, "Teleportation", "Teleport two")); await calm(12); res.two = [tokenOf(a).y, tokenOf(e).y, c - ce(a)];
    w.foundryExtra.target(a); to(1550, 1550); c = ce(a); await use(one); await calm(12); res.taken = [tokenOf(a).x, c - ce(a)];
    await use(act(a, "Teleportation", "Prepare")); res.vow = a.getFlag("jjk5e", "circles") ?? null;
    await a.setFlag("jjk5e", "circles", [{ scene: scene.id, x: 3050, y: 3050, name: "Circle 1", n: 1 }]); c = ce(a); await use(act(a, "Teleportation", "Teleport to a")); await calm(12); res.circle = [tokenOf(a).x, tokenOf(a).y, c - ce(a)];
    return res;`, midi);
  assert.deepEqual(out.one, [1400, 1000, 2]);
  assert.deepEqual(out.cancel, [1400, 0], "Escape spends nothing");
  assert.deepEqual(out.two, [1500, 1500, 6], "25 ft for two: 3 steps of 2 CE");
  assert.deepEqual(out.taken, [1400, 0], "another creature is there");
  assert.equal(out.vow, null, "a circle needs a binding vow");
  assert.deepEqual(out.circle, [3000, 3000, 5]);
});

test("The picker on the canvas: a taken square asks again, a free one goes, the right button and Escape cancel", { skip }, () => {
  const out = go(`const [a, e] = kit("Limitless", [], { level: 6 }), page = w.context.document, view = page.defaultView, board = page.createElement("canvas"), one = act(a, "Teleportation", "Teleport one"), res = {}; board.id = "board"; page.body.append(board); w.context.canvas.canvasCoordinatesFromClient = (p) => p;
    const click = (x, button = 0) => board.dispatchEvent(new view.MouseEvent("pointerdown", { clientX: x, clientY: 1050, button, bubbles: true, cancelable: true })), start = async () => { const p = use(one); await calm(8); return p === null ? p : { p }; };
    w.foundryExtra.target(a); let c = ce(a), run1 = await start(); res.waits = c - ce(a); click(1150); await calm(4); res.taken = [tokenOf(a).x, c - ce(a)]; click(1350); await run1.p; await calm(10); res.goes = [tokenOf(a).x, c - ce(a)];
    c = ce(a); run1 = await start(); click(1650, 2); await run1.p; await calm(8); run1 = await start(); page.dispatchEvent(new view.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await run1.p; await calm(8); res.cancel = [tokenOf(a).x, c - ce(a)]; return res;`);
  assert.deepEqual(out, { waits: 0, taken: [1000, 0], goes: [1300, 2], cancel: [1300, 0] });
});

test("Offensive Infinity: the grip ends beyond 10 ft and Maximum Output offers to keep crushing", { skip }, () => {
  const out = go(`const [a, e] = kit("Limitless", [], { level: 12 }), item = a.items.find(i => i.name === "Offensive Infinity"), res = {}, held = () => names(e).includes("Restrained (Offensive Infinity)");
    await use(act(a, "Offensive Infinity", "Crush"), { jjkWall: true }); await calm(10); res.held = held(); const c = await w.startCombat(a, e); await c.next(); await c.next(); await calm(10); res.plain = text(4).some(x => /keep it going/.test(x));
    await use(act(a, "Offensive Infinity", "Crush"), { jjkWall: true, scaling: 4, jjk5eMaximum: { benefit: "damage", itemId: item.id, activityId: "hmDEOeOosWC6PZ1p" } }); await calm(10); await c.next(); await c.next(); await calm(10); res.maximum = text(4).some(x => /keep it going/.test(x));
    await use(act(a, "Offensive Infinity", "Crush"), { jjkWall: true }); await calm(10); const before = held(); await move(e, 2000, 1000); res.far = [before, held()]; return res;`);
  assert.deepEqual(out, { held: true, plain: false, maximum: true, far: [true, false] });
});

test("Delayed Purple needs a Blue within reach of the Red", { skip }, () => {
  const out = go(`const [a, e] = kit("Limitless", ["Delayed Purple", "Maximum: Hollow Purple", "Reversal Red"], { level: 12 }), purple = [...a.items.find(i => i.name === "Delayed Purple").system.activities.values()][0], blue = act(a, "Lapse Blue", "Lapse Blue (1+"), res = [];
    for (const x of [null, 2050, 1450]) { for (const r of [...scene.regions.values()]) await r.delete(); if (x) await region(blue, { type: "circle", x, y: 1050, radius: 100 }); const c = ce(a); await use(purple); await calm(8); res.push(c - ce(a) > 0); } return res;`);
  assert.deepEqual(out, [false, false, true], "none, 50 ft away, 20 ft away");
});

test("Dark Vortex: absorbing it all takes the effects away, and only a weapon under Grade 1 breaks", { skip }, () => {
  const out = [null, "1st Grade"].map((grade) => go(`const grade = ${JSON.stringify(grade)}; const [a, e] = kit("Dark and Light", undefined, { level: 11 }), c = await w.startCombat(a, e); await use(act(a, "Dark Vortex (Reversal)", "Action")); await calm(10);
      const swing = await arm(e); if (grade) await swing.item.setFlag("jjk5e", "grade", grade); w.foundryExtra.target(a); await c.next(); const h = hp(a), n = w.game.messages.size ?? 0; dice(20, 8); await use(swing); await calm(12); const lost = h - hp(a);
      await press("data-jjk5e-dmgreact"); await calm(12); const recent = [...w.game.messages].slice(n).map(m => m.content ?? "").join(" "), broke = recent.includes("data-jjk5e-break") ? await press("data-jjk5e-break") : false;
      await c.next(); await calm(10); return [lost > 0, h - hp(a), /reduced to 0/.test(recent), broke, swing.item.name.includes("destroyed"), text(3).some(x => /Dark Vortex.*keep it going/.test(x))];`));
  assert.deepEqual(out, [[true, 0, true, true, true, true], [true, 0, true, false, false, true]]);
});

test("Light Speed counts what the line goes through, and the user ends at its far side", { skip }, () => {
  const out = go(`const [a, e] = kit("Dark and Light", [], { level: 12 }), light = act(a, "Maximum: Light Speed", "Action"); for (const x of [1500, 2000]) { const b = addTarget(w, { name: "B" + x, hp: 300 }); w.foundryExtra.placeToken(b, { x, y: 1000, disposition: -1 }); }
    let asked = null; w.foundryExtra.autoDialogs({ pick: (f) => { const n = f.querySelector('input[name="n"]'); if (n) asked = n.value; } }); await region(light, { type: "line", x: 1050, y: 1050, length: 2400, width: 100, rotation: 0 }); await use(light); await calm(12); return [asked, tokenOf(a).x];`);
  assert.deepEqual(out, ["3", 3400]);
});

test("Dark and Light sheet: Warrior 8 with Immense Cursed Energy, Genius, Charisma 20 and 18 CE", { skip }, () => {
  const out = go(`const a = addCharacter(w, { level: 8, ce: 18, hp: 70, items: ["Immense Cursed Energy", "Genius", ...docs("class-features").filter(d => /^Extra Attack/.test(d.name)).slice(0, 1), ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === "Dark and Light" && !(d.flags.jjk5e.level > 8) && !d.flags.jjk5e.reversal), ...docs("feats").filter(d => d.name === "Irradiated Light")], flags: { jjk5e: { technique: "Dark and Light", ceAbility: "cha" } } });
    await a.update({ "system.abilities.cha.value": 20 }); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); const e = addTarget(w, { name: "Enemy", hp: 900, ac: 5 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
    const rows = []; for (const item of [...a.items]) for (const x of [...(item.system.activities?.values?.() ?? [])]) { if (item.flags.jjk5e?.technique !== "Dark and Light" || !item.flags.jjk5e.ceCosts?.[x.id]) continue; const pool = a.items.find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 0 }); const c = ce(a); await use(x); await calm(6); rows.push([c, c - ce(a)]); }
    return [rows.length > 3, rows.every(([c, n]) => c === 18 && n >= 0 && n <= 18), rows.some(([, n]) => n > 0)];`);
  assert.deepEqual(out, [true, true, true]);
});

test("Areas that stay: enter, start of the turn, each square walked, height, duration", { skip }, () => {
  const out = go(`const res = {};
    { const [a, e] = kit("Disaster Flames", ["Hellscape"], { level: 12 }), lava = act(a, "Hellscape", "Action"); await move(e, 5000, 1000); await use(lava); await region(lava, { type: "circle", x: 1050, y: 1050, radius: 2000 }); const h = hp(e);
      dice(1); await move(e, 1500, 1000); const enter = h - hp(e); await move(e, 1700, 1000); const inside = h - hp(e) - enter; const c = await w.startCombat(a, e); dice(1); await c.next(); await calm(12); const start = h - hp(e) - enter;
      await tokenOf(e).update({ elevation: up(50) }); await c.next(); await c.next(); await calm(12); const flying = h - hp(e) - enter - start; w.game.time.worldTime += 700; w.Hooks.callAll("updateWorldTime", w.game.time.worldTime, 700); await calm(8);
      res.lava = [enter > 0, inside, start > 0, flying, hp(a), scene.regions.size]; }
    { const [a, e] = kit("Idle Transfiguration", ["Transfiguration Adept"], { level: 12 }), spikes = act(a, "Transfiguration Adept", "People Spikes: cover"); await move(e, 6000, 1000); const r = await region(spikes, { type: "rectangle", x: 6200, y: 1000, width: 300, height: 100, rotation: 0 }), h = hp(e); dice(1, 1, 1, 1, 1, 1); await move(e, 7000, 1000); await calm(10); res.spikes = h - hp(e); dice(); await r.delete(); }
    { const [a, e] = kit("Shadow Killer", ["Maximum: Heavenly Star of Darkness"], { level: 12 }), sun = act(a, "Maximum: Heavenly Star of Darkness", "Heavenly"); await move(e, 6000, 3000); await use(sun); await region(sun, { type: "circle", x: 7050, y: 3050, radius: 600 }); const h = hp(e); await move(e, 7000, 3000); const low = h - hp(e); await move(e, 6000, 3000); await tokenOf(e).update({ elevation: up(300) }); await move(e, 7000, 3000); await calm(8); const high = h - hp(e);
      await a.update({ "system.attributes.hp.value": 0 }); await calm(10); res.sun = [low, high > 0, names(a).includes("Dark sun"), scene.regions.size]; }
    return res;`);
  assert.deepEqual(out.lava, [true, 0, true, 0, 150, 0]);
  assert.equal(out.spikes, 6, "2d8 for each of its 3 squares");
  assert.deepEqual(out.sun, [0, true, false, 0], "only at its height, and it ends with its user");
});

for (const midi of [true, false]) test(`Ten Shadows: a trapped creature comes out prone beside you, and Shadow Skulker leaves by a shadow (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const [a, e] = kit("Ten Shadows", [feat("Shadow User", "Ten Shadows")], { level: 12 }), res = {}, item = a.items.find(i => i.name === "Shadow Manipulation"), user = a.items.find(i => i.name === "Shadow User"), of = n => [...user.system.activities.values()].find(x => x.name.startsWith(n));
    await e.update({ "system.details.weight": "180 lb" }); const { _id, ...data } = item.effects.get("ox7U9rokaQeYgWdN").toObject(); await e.createEmbeddedDocuments("ActiveEffect", [{ ...data, transfer: false, origin: item.uuid }]); await calm(10);
    const load = () => a.items.filter(i => i.flags.jjk5e?.trapped).map(i => i.system.weight.value); res.inside = load(); await move(e, 4000, 1000); await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].filter(x => x.name === "Trapped in a shadow").map(x => x.id)); await calm(12);
    res.free = [Math.max(Math.abs(tokenOf(e).x - 1000), Math.abs(tokenOf(e).y - 1000)), e.statuses?.has?.("prone") ?? names(e).includes("Prone"), load()];
    await use(of("Shadow Skulker: come")); res.outside = tokenOf(a).x; await use(of("Shadow Skulker (2")); if (!names(a).length) { const { _id: _x, ...fx } = [...user.effects].find(x => x.name === "Shadow Skulker: full cover").toObject(); await a.createEmbeddedDocuments("ActiveEffect", [{ ...fx, transfer: false, origin: user.uuid }]); }
    to(1450, 1050); await use(of("Shadow Skulker: come")); await calm(8); const far = tokenOf(a).x; to(1150, 1250); await use(of("Shadow Skulker: come")); await calm(8); res.skulk = [far, tokenOf(a).x, tokenOf(a).y, names(a).includes("Shadow Skulker: full cover")]; return res;`, midi);
  assert.deepEqual(out.inside, [180]);
  assert.deepEqual(out.free, [100, true, []]);
  assert.equal(out.outside, 1000, "nothing to come out of");
  assert.deepEqual(out.skulk, [1000, 1100, 1200, false], "20 ft is too far; 10 ft is not");
});

test("Ten Shadows: the trap reads the domain, and the trial holds death saves and names the nearest creature", { skip }, () => {
  const out = go(`const [a, e] = kit("Ten Shadows", [], { level: 12 }), b = addTarget(w, { name: "Friend", hp: 30 }), n = addTarget(w, { name: "Nue", hp: 73 }), res = {}; w.foundryExtra.placeToken(b, { x: 1200, y: 1000 }); w.foundryExtra.placeToken(n, { x: 1300, y: 1000, disposition: -1 });
    Object.assign(tokenOf(n).flags, { jjk5e: { tenShadowsRitual: true, summon: { summonerUuid: a.uuid } } }); const c = await w.startCombat(a, n); await c.next(); await calm(10); res.berserk = text(3).find(x => /berserk/.test(x)); res.aim = [...w.game.user.targets].map(x => x.name);
    await a.update({ "system.attributes.hp.value": 0 }); const roll = async () => !!(await a.rollDeathSave({}, { configure: false }, {})); res.saves = [await roll()]; for (const x of [b, e]) await x.update({ "system.attributes.hp.value": 0 }); res.saves.push(await roll()); return res;`);
  assert.match(out.berserk, /Nue is berserk: it attacks the nearest creature, Friend, 5 ft/);
  assert.deepEqual(out.aim, ["Friend"]);
  assert.deepEqual(out.saves, [false, true]);
});

test("Well's Unknown Abyss with Chimerafication: two alterations, placed and registered with one button; the GM corrects the roster", { skip }, () => {
  const out = go(`const [a, e] = kit("Ten Shadows", ["Chimerafication"], { level: 12 }), res = {}; await a.update({ "flags.jjk5e.techTrackers.shadows.list": { Gama: "tamed", Nue: "tamed", "Great Serpent": "tamed" } });
    w.foundryExtra.autoDialogs({ pick: (form) => { const set = (name, re) => { const x = form.querySelector('select[name="' + name + '"]'), o = x && [...x.options].find(o => re.test(o.textContent)); if (o) x.value = o.value; }; set("base", /Nue/); set("donor", /Gama/); set("second", /Great Serpent/); const n = form.querySelector('input[name="count"]'); if (n) n.value = "2"; const s = form.querySelector('input[name="shrink"]'); if (s) s.checked = false; } });
    const c = ce(a); await use(act(a, "Well’s Unknown Abyss", "Prepare")); await calm(20); res.cost = c - ce(a); res.placed = await press("data-jjk5e-abyss-place"); await calm(20); res.again = await press("data-jjk5e-abyss-place");
    const made = [...scene.tokens].filter(t => t.flags.jjk5e?.abyssAltered); res.made = made.map(t => [t.actor.system.attributes.hp.max, ["Standing Leap", "Constrict", "Swoop"].every(n => t.actor.items.some(i => i.name === n))]); res.apart = new Set(made.map(t => t.x + ":" + t.y)).size;
    w.foundryExtra.autoDialogs({ pick: (form) => { const row = [...form.querySelectorAll('input[name="s2"]')]; if (row.length) for (const b of row) b.checked = b.value === "2"; } }); await api.tenShadows.manage(a); await calm(); res.lost = [a.getFlag("jjk5e", "fallenShikigami"), a.getFlag("jjk5e", "techTrackers").shadows.list.Nue];
    await api.tenShadows.correct(a, { roster: { Nue: "tamed" } }); res.back = [a.getFlag("jjk5e", "fallenShikigami"), a.getFlag("jjk5e", "techTrackers").shadows.list.Nue]; return res;`);
  assert.equal(out.cost, 2, "half of Nue, twice");
  assert.deepEqual([out.placed, out.again], [true, "off"]);
  assert.deepEqual(out.made, [[36, true], [36, true]], "half of 42 and the 15 of the Great Serpent");
  assert.equal(out.apart, 2);
  assert.deepEqual(out.lost, [["Nue"], "lost"]);
  assert.deepEqual(out.back, [[], "tamed"]);
});

test("Shared engines: points of a summon, creatures on the ground, dice by size, Double Time, quenched flames, megaphone, Conga Line", { skip }, () => {
  const out = go(`const res = {};
    { const [a, e] = kit("Centipede Shroud", [], { level: 12 }); w.foundryExtra.autoDialogs({ pick: (f) => { for (const [k, v] of [["str", 8], ["con", 2]]) { const x = f.querySelector('input[name="' + k + '"]'); if (x) x.value = v; } } }); await use(act(a, "Earthquake", "Share")); const base = bring("Cursed Centipede"), was = base.system.abilities;
      await use([...a.items.find(i => i.name === "Cursed Centipede").system.activities.values()].find(x => x.type === "summon")); await calm(20); const t = [...scene.tokens].find(t => t.name === "Cursed Centipede").actor.system.abilities; res.points = [t.str.value - was.str.value === Math.min(8, Math.max(0, 22 - was.str.value)), t.con.value - was.con.value, t.dex.value - was.dex.value];
      await tokenOf(e).update({ elevation: up(20) }); const h = hp(e); dice(1); await use(act(a, "Earthquake", "Action")); await calm(10); const air = [h - hp(e), names(e).length]; await tokenOf(e).update({ elevation: 0 }); dice(1); await use(act(a, "Earthquake", "Action")); await calm(10); res.quake = [...air, h - hp(e) > 0, names(e)]; }
    { const [a, e] = kit("Contractual Recreation", [], { level: 12 }), rolled = []; w.Hooks.on("dnd5e.rollDamageV2", (r) => rolled.push([r].flat()[0]?.formula)); for (const size of ["sm", "grg"]) { w.foundryExtra.autoDialogs({ pick: (f) => { for (const x of f.querySelectorAll('input[name="size"]')) x.checked = x.value === size; } }); dice(1); await use(act(a, "Contractual Control", "Vehicle")); await calm(12); } res.size = rolled.slice(); }
    { const [a, e] = kit("Disaster Flames", undefined, { level: 12 }), fire = act(a, "Flames of Disaster", "Wave of flames") ?? [...a.items].flatMap(i => [...(i.system.activities?.values?.() ?? [])]).find(x => x.name.startsWith("Wave of flames")); await use(act(a, "Heat Extinguishment", "Extinguish flames (action")); const h = hp(e), on = names(e); dice(1); await use(fire); await calm(10); const first = h - hp(e); dice(1); await use(fire); await calm(10); res.quench = [on, first, h - hp(e) > 0]; }
    { const [a, e] = kit("Cursed Speech", [feat("Megaphone")], { level: 12 }), seen = []; w.Hooks.on("dnd5e.postUseActivity", (x) => { if (x.item.name === "Power of Words") seen.push([x.target?.template?.type, x.target?.template?.size]); }); const word = [...a.items.find(i => i.name === "Power of Words").system.activities.values()][0]; await use(word); await use(act(a, "Megaphone", "Action")); await use(word); res.words = seen; }
    { const [a, e] = kit("Clone", [feat("Maximum: Conga Line")], { level: 12 }); await arm(a); w.foundryExtra.placeToken(a, { x: 1300, y: 1300 }); [...scene.tokens].at(-1).flags.jjk5e = { cloneOrigin: a.uuid }; let n = 0; PL.hands.pick = (tk) => PL.landing(tk, { x: 1650 + 200 * n++, y: 1650 }); await use(act(a, "Maximum: Conga Line", "Special")); await calm(12); res.conga = [n, text(5).filter(x => /takes the Attack action/.test(x)).length]; }
    { const [a, e] = kit("Prayer Song", [feat("Maximum: Double Time")], { level: 12 }); await use(act(a, "Prayer", "Start")); await a.update({ "flags.jjk5e.techTrackers.beat": { value: 1, active: true } }); await use(act(a, "Maximum: Double Time", "Action")); const c = await w.startCombat(e, a); await c.next(); await calm(10); const beat = a.getFlag("jjk5e", "techTrackers").beat.value; await a.update({ "flags.jjk5e.techTrackers.beat": { value: 0, active: false } }); await calm(10); res.tempo = [beat, names(a).includes("Double Time")]; }
    return res;`);
  assert.deepEqual(out.points, [true, 2, 0]);
  assert.deepEqual(out.quake, [0, 0, true, ["Prone (Earthquake)"]]);
  assert.deepEqual(out.size, ["2d6", "10d6"]);
  assert.deepEqual(out.tempo, [3, false], "two beats for one turn, and it ends with the song");
  assert.deepEqual(out.quench, [["Flames extinguished"], 0, true], "only the next technique");
  assert.deepEqual(out.words[1], ["cone", "60"]);
  assert.notDeepEqual(out.words[0], ["cone", "60"]);
  assert.deepEqual(out.conga, [2, 2]);
});

test("Minds in other bodies: Soul Swap and Possession change scores and owners, and give them back", { skip }, () => {
  const out = go(`const res = {};
    { const [a, e] = kit("Teleportation", [feat("Maximum: Soul Swap")], { level: 12 }), f = addTarget(w, { name: "Bea", hp: 50 }); w.foundryExtra.placeToken(f, { x: 1000, y: 1100 }); e.ownership = { default: 0, userA: 3 }; f.ownership = { default: 0, userB: 3 }; await e.update({ "system.abilities.int.value": 8 }); await f.update({ "system.abilities.int.value": 18 });
      w.foundryExtra.target(e); await use(act(a, "Maximum: Soul Swap", "Soul Swap")); res.one = names(e); w.foundryExtra.target(e, f); await use(act(a, "Maximum: Soul Swap", "Soul Swap")); await calm(12); res.swap = [e.system.abilities.int.value, f.system.abilities.int.value, e.ownership.userB, f.ownership.userA];
      await e.deleteEmbeddedDocuments("ActiveEffect", [...e.effects].map(x => x.id)); await calm(12); res.back = [e.system.abilities.int.value, names(f), e.ownership.userA, e.ownership.userB ?? 0]; }
    { const [a, e] = kit("Seance", undefined, { level: 12 }); a.ownership = { default: 0, userA: 3 }; e.ownership = { default: 0 }; const c = await w.startCombat(a, e); w.foundryExtra.target(e); await use(act(a, "Possession", "Possess")); await calm(15); res.taken = [names(e), names(a), e.ownership.userA];
      await c.next(); await c.next(); await calm(10); const offered = text(3).some(x => /Possession.*keep it going/.test(x)), n = ce(a); await use(act(a, "Possession", "Keep control")); res.kept = [offered, n - ce(a)]; await c.next(); await calm(10); res.kept.push(names(e).length); await c.next(); await c.next(); await calm(10); res.lost = [names(e), names(a), e.ownership.userA]; }
    return res;`);
  assert.deepEqual(out.one, [], "it needs two creatures");
  assert.deepEqual(out.swap, [18, 8, 3, 3]);
  assert.deepEqual(out.back, [8, [], 3, 0]);
  assert.deepEqual(out.taken, [["Possessed by Tester"], ["Unconscious (Possession)"], 3]);
  assert.deepEqual(out.kept, [true, 1, 1]);
  assert.deepEqual(out.lost, [[], [], 0], "a turn without paying");
});

test("Spells of a feature: chosen in the browser, paid with their level, replaced and removed with it; a puppet casts its own", { skip }, () => {
  const out = go(`const spell = (name, level) => ({ name, type: "spell", _id: (name + "spellspellspell").slice(0, 16), system: { level, method: "spell", prepared: 0, activities: { dnd5eactivity000: { _id: "dnd5eactivity000", type: "damage", activation: { type: "action" }, consumption: { spellSlot: true, scaling: { allowed: true } }, damage: { parts: [{ number: 2, denomination: 6, types: ["fire"] }] }, range: { units: "self" }, target: { affects: { type: "creature", count: "1" } } } } } });
    const shelf = { "S.a": spell("Alpha", 2), "S.b": spell("Beta", 4), "S.0": spell("Zero", 0), "S.1": spell("One", 1), "S.3": spell("Three", 3) }, real = w.context.fromUuid, res = {}; w.context.fromUuid = async (u, o) => (shelf[u] ? { ...shelf[u], uuid: u, documentName: "Item", toObject: () => structuredClone(shelf[u]) } : real(u, o));
    (w.context.dnd5e ??= {}).applications = { ...(w.context.dnd5e.applications ?? {}), CompendiumBrowser: { select: async (o) => { const l = o.filters.locked.additional.level; return new Set(Object.entries(shelf).filter(([, x]) => x.system.level >= l.min && x.system.level <= l.max).slice(0, o.selection.max).map(([u]) => u)); } } };
    { const [a] = kit("Disaster Flames", [feat("Pyrokinesis")], { level: 12 }), mine = () => a.items.filter(i => i.flags.jjk5e?.learnedFrom); await use(act(a, "Pyrokinesis", "Two")); res.learned = mine().map(i => [i.name, i.system.method, i.flags.jjk5e.technique]); const c = ce(a); await use([...a.items.find(i => i.name === "Beta").system.activities.values()][0]); await calm(8); res.cost = c - ce(a); await use(act(a, "Pyrokinesis", "Two")); res.twice = mine().length; await a.deleteEmbeddedDocuments("Item", [a.items.find(i => i.name === "Pyrokinesis").id]); await calm(8); res.gone = mine().length; }
    { const [a] = kit("Puppet Manipulation", [], { level: 12 }), summon = [...a.items.find(i => i.name === "Advanced Puppet").system.activities.values()].find(x => x.type === "summon"); for (const p of summon.profiles) bring(p.name); w.foundryExtra.autoDialogs({ pick: (f) => { for (const x of f.querySelectorAll('input[name="trait"]')) x.checked = /Major Magic/.test(x.value); } }); await use(summon); await calm(30); res.puppet = [...[...scene.tokens].at(-1).actor.items].filter(i => i.type === "spell").map(i => [i.system.level, i.system.uses?.max ?? null, i.flags.jjk5e.castAt ?? null]); }
    return res;`);
  assert.deepEqual(out.learned, [["Alpha", "technique", "Disaster Flames"], ["Beta", "technique", "Disaster Flames"]]);
  assert.deepEqual([out.cost, out.twice, out.gone], [4, 2, 0]);
  assert.deepEqual(out.puppet.map(([level, uses, at]) => [level, Number(uses), at]), [[0, 0, null], [1, 1, 3], [2, 1, 3], [3, 1, null]], "one of each level, once per long rest, cast at 3rd level");
});

test("Vengeful Spirit: 1 CE gives one claw up to 5th level, two from the 6th and three from the 11th, beside Extra Attack", { skip }, () => {
  const out = [1, 5, 6, 10, 11].map((level) => go(`const level = ${level}, [a, e] = kit("Vengeful Spirit Manipulation", level >= 5 ? docs("class-features").filter(d => /^Extra Attack/.test(d.name)).slice(0, 1) : [], { level }), swing = await arm(a), claw = act(a, "Partial Manifestation", "Additional claw"), c = await w.startCombat(a, e), n = ce(a);
    let hits = 0; await use(swing); for (let i = 0; i < 5; i++) if (await use(claw)) hits++; const again = level >= 5 && !!(await use(swing)); return [hits, n - ce(a), again];`));
  assert.deepEqual(out, [[1, 1, false], [1, 1, true], [2, 1, true], [2, 1, true], [3, 1, true]]);
});

test("Faceless God: the aura, Paranoia and the first melee hit are offered at their moment", { skip }, () => {
  const out = go(`const [a, e] = kit("Faceless God", [], { level: 11 }), b = addTarget(w, { name: "Immune", hp: 50 }), swing = await arm(a), res = {}; w.foundryExtra.placeToken(b, { x: 1200, y: 1200, disposition: 1 }); w.foundryExtra.target(b); await use(act(a, "Madness Inducement", "Activate madness")); res.immune = (a.getFlag("jjk5e", "madnessImmune") ?? []).length;
    const c = await w.startCombat(e, b, a); w.foundryExtra.target(e); await c.next(); await calm(10); res.aura = text(6).filter(x => /ends its turn within 60 ft/.test(x)).length; await c.next(); await calm(10); res.safe = text(3).filter(x => /Immune ends its turn/.test(x)).length;
    const n = w.game.messages.size; dice(15, 4); await use(swing); await calm(10); dice(15, 4); await use(swing); await calm(10); res.hit = [...w.game.messages].slice(n).filter(m => /was hit in melee/.test(m.content ?? "")).length;
    w.foundryExtra.target(e); await use(act(a, "Madness Inducement", "Add 25%")); await calm(15); const seen = [], post = w.context.Roll.prototype.toMessage; w.context.Roll.prototype.toMessage = function (...args) { seen.push(this.formula); return post?.apply(this, args); }; await c.next(); await calm(12); res.paranoia = seen.includes("1d10"); return res;`);
  assert.deepEqual(out, { immune: 1, aura: 1, safe: 0, hit: 1, paranoia: true });
});

test("Graverobber wears a corpse, leaves it whole, and Skill Theft keeps features of past bodies", { skip }, () => {
  const out = go(`const [a, e] = kit("Body Manipulation", [], { level: 6 }), res = {}, take = act(a, "Graverobber", "Transfer"); await a.update({ "system.abilities.str.value": 8, "system.abilities.wis.value": 16 }); await e.update({ "system.abilities.str.value": 20, "system.abilities.wis.value": 6 });
    await e.createEmbeddedDocuments("Item", [structuredClone(docs("techniques").find(d => d.name === "Infinity")), { name: "Night eyes", type: "feat", system: { type: { value: "race" } } }, { name: "Trivia", type: "feat", system: {} }]);
    res.alive = !!(await use(take)); await e.update({ "system.attributes.hp.value": 0 }); await use(take); await calm(15); const has = n => a.items.some(i => i.name === n && i.flags.jjk5e?.fromBody); res.worn = [a.system.abilities.str.value, a.system.abilities.wis.value, has("Infinity"), has("Night eyes"), has("Trivia")];
    await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => x.flags.jjk5e?.bodyOf).map(x => x.id)); await calm(12); res.left = [a.system.abilities.str.value, a.items.some(i => i.flags.jjk5e?.fromBody)];
    await use(act(a, "Skill Theft", "Choose")); await calm(10); res.kept = a.items.filter(i => i.flags.jjk5e?.stolenSkill).map(i => i.name); return res;`);
  assert.deepEqual(out.alive, false);
  assert.deepEqual(out.worn, [20, 16, true, true, false]);
  assert.deepEqual(out.left, [8, false]);
  assert.deepEqual(out.kept, ["Infinity"]);
});
