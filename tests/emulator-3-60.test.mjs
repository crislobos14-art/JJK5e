// 3.60: what the manual says and the table still did by hand — the order of the stars and the anti-domain (scripts/jjk5e-stars.mjs), the companion and
// the swarms (scripts/jjk5e-companions.mjs), and the last uses (scripts/jjk5e-lastcalls.mjs), with the limb of Weapon Breaker and the Jackpots of Joint Bankruptcy.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { STAR_ORDER, crashDice, starAfter, starMove, feetApart } from "../scripts/jjk5e-stars.mjs";
import { companionShape, shapedScores } from "../scripts/jjk5e-companions.mjs";
import { formCost, formChanges } from "../scripts/jjk5e-lastcalls.mjs";

const docsOf = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents;
const HELP = `const ce = x => ceOf(x).value, scene = w.foundryExtra.scene, PL = api.places, midiOn = !!w.context.game.modules.get("midi-qol").active, warned = [];
  { const o = w.context.ui.notifications.warn; w.context.ui.notifications.warn = (m, ...x) => { warned.push(String(m)); return o?.call(w.context.ui.notifications, m, ...x); }; }
  const feat = n => structuredClone(["feats", "class-features", "equipment"].flatMap(p => docs(p)).find(d => d.name === n));
  const text = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim()).join(" | ");
  const draw = m => { const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); return box; };
  const props = kind => [...scene.tokens].filter(t => t.flags?.jjk5e?.prop && (!kind || t.flags.jjk5e.prop.kind === kind)), life = t => t?.actor.system.attributes.hp.value;
  const region = async (activity, shape) => { const [r] = await scene.createEmbeddedDocuments("Region", [{ name: "zone", flags: { dnd5e: { activity: activity.uuid, origin: activity.uuid } }, shapes: [shape] }]); await calm(); return r; };
  const cells = (x, y, size = 100) => ({ type: "rectangle", x, y, width: size, height: size, rotation: 0 }), circle = (x, y, radius) => ({ type: "circle", x, y, radius });
  /** Where the next choices on the map go; null cancels. */
  let where = []; const go2 = (...points) => { where = points; }; PL.hands.pick = (tk, o) => { const p = where.shift(); if (!p) return null; const at = PL.landing(tk, { x: p[0], y: p[1] }), why = PL.problem(tk, at, o); if (why) warned.push(why); return why ? null : at; };
  const offers = () => [...w.game.messages].filter(m => m.flags?.jjk5e?.opening), press2 = async (back = 1) => { const m = offers().at(-back), b = m && draw(m).querySelector("[data-jjk5e-opening]"); if (!b || b.disabled) return b ? "off" : "none"; b.click(); await calm(20); return b.textContent.trim(); };
  const moms = a => [...w.game.messages].filter(m => m.flags?.jjk5e?.moment?.actor === a.uuid), opts = a => moms(a).flatMap(m => Object.keys(m.flags.jjk5e.moment.options));
  const react = async (id, a) => { const m = moms(a).filter(m => m.flags.jjk5e.moment.options[id]).at(-1), b = m && draw(m).querySelector('[data-jjk5e-react="' + id + '"]'); if (!b) return "none"; if (b.disabled) return "off"; b.click(); await calm(25); return "used"; };
  /** An attack, with its roll and its damage. Without Midi-QOL the GM applies the card. */
  const strike = async (at, target, d20, dmg) => { w.foundryExtra.target(target); dice(d20, dmg); await use(at); await calm(12); if (!midiOn) { dice(d20); const r = [await at.rollAttack({}, { configure: false }, {})].flat()[0]; await calm(10); if (r.total >= target.system.attributes.ac.value) await hurt(at, target, dmg); } dice(); };
  const hurt = async (at, target, n) => { const by = at.item.actor; await target.applyDamage([{ value: n, type: "slashing" }], { originatingMessage: { getAssociatedActivity: () => at, getAssociatedItem: () => at.item, getAssociatedActor: () => by, speaker: { actor: by.id } } }); await calm(10); };
  const give = async (who, item, name = null) => { if (names(who).length) return; const o = [...item.effects].find(e => !name || e.name === name).toObject(); delete o._id; o.origin = item.uuid; await who.createEmbeddedDocuments("ActiveEffect", [o]); await calm(8); };
  const clock = async s => { w.game.time.worldTime = (w.game.time.worldTime || 0) + s; w.Hooks.callAll("updateWorldTime", w.game.time.worldTime, s, {}, "x"); await calm(20); };
  const fill = values => w.foundryExtra.autoDialogs({ pick: form => { for (const [name, value] of Object.entries(values)) for (const b of form.querySelectorAll('[name="' + name + '"]')) if (["checkbox", "radio"].includes(b.type)) b.checked = [value].flat().includes(b.value) || [value].flat().includes(b.closest("label")?.querySelector("b")?.textContent); else b.value = value; } });`;
const MORE = `const RC = ["Reverse Cursed Technique", "Cursed Technique Reversal"], put = async (name, x, y, o = {}) => { const e = addTarget(w, { name, hp: 300, ...o }); w.foundryExtra.placeToken(e, { x, y, disposition: -1 }); await calm(3); return e; };
  const grant = async (who, from, name) => { if (names(who).includes(name)) return; const o = [...from.effects].find(e => e.name === name).toObject(); delete o._id; o.origin = from.uuid; await who.createEmbeddedDocuments("ActiveEffect", [o]); await calm(8); };
  const at = x => [tokenOf(x).x, tokenOf(x).y], star = async (a, e, name) => { w.foundryExtra.target(e); await use(act(a, "Love Rendezvous", "Mark ★" + name)); await calm(8); await grant(e, a.items.find(i => i.name === "Love Rendezvous"), "★" + name); };
  const pack = (p, n) => structuredClone(docs(p).find(d => d.name === n)), item = (a, n) => a.items.find(i => i.name === n);`;
const go = (body, midi = true, player = false) => run(`${HELP}\n${MORE}\n${body}`, midi, player);
const both = (body, player) => { const a = go(body, true, player), b = go(body, false, player); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

/* ---- the numbers of the manual ---- */
test("The order of the stars, the dice of a crash and the distance between tokens", () => {
  assert.deepEqual(STAR_ORDER, ["Imai", "Acrux", "Mimosa", "Ginan", "Gacrux"]);
  assert.deepEqual([[5, "tiny"], [30, "med"], [12, "lg"], [10, "grg"], [4, "med"]].map(([feet, size]) => crashDice(feet, size)), ["1d4", "6d8", "2d10", "4d12", null]);
  assert.deepEqual([[10, "med"], [45, "sm"], [20, "grg"], [5, "med"]].map(([feet, size]) => crashDice(feet, size, true)), ["2d8", "8d6", "8d12", null]);
  assert.deepEqual([starAfter(0), starAfter(4), starAfter(0, true), starAfter(4, true)], [1, null, null, 3]);
  const row = (id, index, was, is) => ({ id, index, was, is });
  assert.deepEqual(starMove({ own: 0, rows: [row("a", 1, 40, 50), row("b", 3, 40, 30)] }), { touched: [], broke: "b" }, "towards another star, away from the next one");
  assert.deepEqual(starMove({ own: 0, rows: [row("a", 1, 40, 30), row("b", 3, 40, 30)] }), { touched: [], broke: null }, "towards the next one");
  assert.deepEqual(starMove({ own: 0, rows: [row("a", 1, 40, 5), row("b", 3, 40, 30)] }), { touched: ["a"], broke: null });
  assert.deepEqual(starMove({ own: 0, rows: [row("b", 3, 40, 30)] }), { touched: [], broke: null }, "without the next star there is no way to follow");
  assert.deepEqual(starMove({ own: 0, at: 1, rows: [row("a", 1, 40, 30), row("c", 2, 40, 45)] }), { touched: [], broke: null }, "back to a star that was already touched");
  assert.deepEqual(starMove({ own: 2, repels: true, rows: [row("a", 1, 40, 45), row("b", 4, 40, 30)] }), { touched: [], broke: "b" }, "backwards");
  assert.deepEqual(starMove({ own: 4, rows: [row("a", 0, 40, 30)] }), { touched: [], broke: null }, "the last star has nothing after it");
  assert.deepEqual([feetApart({ x: 0, y: 0 }, { x: 100, y: 0 }), feetApart({ x: 0, y: 0 }, { x: 300, y: 100 }), feetApart({ x: 0, y: 0, width: 2 }, { x: 200, y: 0 }), feetApart({ x: 0, y: 0 }, { x: 0, y: 0 })], [5, 15, 5, 0]);
});

test("The form of a companion, its scores up to 20, and what a devoured creature costs and gives", () => {
  const one = { flags: { jjk5e: { companionForm: { size: "med" }, formChoice: { way: "size" } } } }, two = (way, points) => ({ flags: { jjk5e: { companionForm: { size: "lg", points: 4 }, formChoice: { way, points } } } });
  assert.deepEqual([companionShape([one]), companionShape([one, two("size", { str: 4 })]), companionShape([one, two("weapon", { dex: 1, con: 3 })]), companionShape([{ flags: { jjk5e: { companionForm: { size: "med" } } } }])],
    [{ size: "med", points: {} }, { size: "lg", points: { str: 4 } }, { size: "med", points: { dex: 1, con: 3 } }, { size: null, points: {} }]);
  assert.deepEqual(shapedScores({ str: { value: 18 }, dex: { value: 12 }, con: { value: 22 } }, { str: 4, dex: 2, con: 1 }), { str: 20, dex: 14, con: 22 });
  assert.deepEqual([0, 0.25, 0.5, 4, 11].map(formCost), [1, 1, 1, 8, 22]);
  const rows = Object.fromEntries(formChanges({ abilities: { str: { value: 20, proficient: 1 }, cha: { value: 5 } }, attributes: { movement: { walk: 40 }, senses: { darkvision: 60 } }, traits: { size: "lg", dr: { value: ["cold"] } } }, 11).map(([key, mode, value]) => [key, [mode, value]]));
  assert.deepEqual([rows["system.abilities.str.value"], rows["system.abilities.cha.value"], rows["system.attributes.ac.flat"], rows["system.attributes.movement.walk"], rows["system.attributes.movement.fly"], rows["system.traits.size"], rows["system.traits.dr.value"]], [[5, "20"], undefined, [5, "11"], [5, "40"], [5, "0"], [5, "lg"], [2, "cold"]], "the mental scores stay");
});

test("The data of 3.60 names activities and effects that exist, with their Spanish name", async () => {
  const { activityNameEs } = await import("../scripts/jjk-technique-names-es.mjs"), rows = ["techniques", "feats", "class-features", "races"].flatMap(docsOf), all = new Set(rows.flatMap((d) => [...Object.keys(d.system.activities ?? {}), ...(d.effects ?? []).map((e) => e._id)]));
  const keys = [["Love Rendezvous", "stars"], ["Hate Separation", "starsBack"], ["Star Guardian", "antiDomain"], ["Hellscape", "movesArea"], ["Vermin Techniques", "bugTravel"], ["Additional Limbs (3 PP)", "legsDash"], ["Coordinated Blow", "coordinated"], ["Maximum: Body of the Devourer", "wearsDevoured"], ["Shikigami Improvement", "companionForm"], ["Advanced Shikigami", "companionForm"], ["Ideal", "gives"], ["Trained Cursed Energy", "gives"], ["Innate Cursed Technique", "learnSpells"], ["Martial Adept", "maneuvers"], ["Refined Domain", "picks"]];
  const ids = (x) => (typeof x === "string" ? (/^[A-Za-z0-9]{16}$/.test(x) ? [x] : []) : x && typeof x === "object" ? [...(Array.isArray(x) ? [] : Object.keys(x).flatMap(ids)), ...Object.values(x).flatMap(ids)] : []);
  for (const [name, key] of keys) { const rule = rows.find((d) => d.name === name)?.flags.jjk5e[key]; assert.ok(rule && ids(rule).length, name); for (const id of ids(rule)) assert.ok(all.has(id), `${name}: ${id}`); }
  for (const id of ["HateRepelAttack1", "HellscapeMoveLav", "LimbsDashWithLeg", "CompanionForm007", "CompanionForm013", "IdealChooseWay01", "RaceCursedEnergy", "RaceCantripPick1", "RefinedPickOne01"]) { const a = rows.flatMap((d) => Object.values(d.system.activities ?? {})).find((x) => x._id === id); assert.ok(a && activityNameEs(a.name) !== a.name, `${id}: ${a?.name}`); }
});

/* ---- Love Rendezvous and Hate Separation ---- */
test("Love Rendezvous: whoever goes to the wrong star is restrained, and the ones with the same star crash into the one with the most energy", { skip }, () => {
  const out = both(`const [a, b] = kit("Love Rendezvous", [], { level: 5 }); await move(a, 1000, 3000); await move(b, 1000, 1000); const b2 = await put("Twin", 1000, 2000), c = await put("Far", 1700, 1000), d = await put("Next", 200, 1000);
    await star(a, b, "Imai"); await star(a, b2, "Imai"); await star(a, c, "Ginan"); await star(a, d, "Acrux"); await move(b, 1200, 1000); await calm(12); const h = [hp(b), hp(b2)], cards = offers().length; dice(...Array(12).fill(3)); const label = await press2(); await calm(12);
    const res = { cards, label, lost: [h[0] - hp(b), h[1] - hp(b2)], places: [at(b), at(b2)], held: names(b).includes("Restrained (out of star order)") }; await move(b, 300, 1000); await calm(12); res.said = text(); res.after = b.effects.find(e => e.name === "★Imai").flags.jjk5e.starAt.at; res.more = offers().length; return res;`);
  assert.deepEqual(out, { cards: 1, label: "Attract them", lost: [27, 13], places: [[1200, 1000], [1100, 1100]], held: true, said: "Enemy touches ★Acrux.", after: 1, more: 1 });
});
test("Love Rendezvous: a push, the last star or a missing next star asks for nothing, a creature keeps one star, and the marks have a limit", { skip }, () => {
  const out = go(`const [a, b] = kit("Love Rendezvous", [], { level: 5 }); await move(a, 1000, 3000); await move(b, 1000, 1000); const c = await put("Far", 1700, 1000), d = await put("Next", 200, 1000); await star(a, b, "Imai"); await star(a, c, "Ginan"); await move(b, 1100, 1000); const res = [offers().length]; await star(a, d, "Acrux"); await move(b, 1300, 1000, { jjk5eForcedMove: true }); res.push(offers().length);
    await star(a, b, "Gacrux"); res.push(names(b)); await move(b, 1400, 1000); res.push(offers().length); let n = 0; for (let i = 0; i < 8; i++) { const e = await put("T" + i, 3000 + 200 * i, 3000); w.foundryExtra.target(e); await use(act(a, "Love Rendezvous", "Mark ★Mimosa")); await calm(6); n += names(e).length; } res.push(n, warned.at(-1)); return res;`);
  assert.deepEqual(out, [0, 0, ["★Gacrux"], 0, 5, "★Mimosa is already on 5 creatures, as many as you can."]);
});
test("Hate Separation: the order runs backwards, the movement does not get closer, and the touched star disappears", { skip }, () => {
  const out = both(`const [a, b] = kit("Love Rendezvous", undefined, { level: 5 }); await move(a, 1000, 3000); await move(b, 1000, 1000); const b2 = await put("Twin", 1000, 2000), c = await put("Far", 1700, 1000), d = await put("Next", 200, 1000), e0 = ce(a); await use(act(a, "Hate Separation", "Invert")); await calm(6); const paid = e0 - ce(a);
    await star(a, b, "Mimosa"); await star(a, b2, "Mimosa"); await star(a, c, "Gacrux"); await star(a, d, "Acrux"); await move(b, 1300, 1000); await calm(12); const h = [hp(b), hp(b2)]; dice(...Array(20).fill(4)); const label = await press2(); await calm(12);
    const res = { paid, on: names(a), label, lost: [h[0] - hp(b), h[1] - hp(b2)], places: [at(b), at(b2)], free: !names(b).some(n => /Restrained/.test(n)) }; await move(b, 300, 1000); await calm(12); res.left = [names(d), names(b)]; return res;`);
  assert.deepEqual(out, { paid: 2, on: ["Hate Separation"], label: "Repel them", lost: [32, 16], places: [[1000, 1000], [1000, 1100]], free: true, left: [[], ["★Mimosa"]] });
});
test("Hate Separation: an attack with cursed energy out of order goes to the marked creature with the least energy", { skip }, () => {
  const out = both(`const [a, b] = kit("Love Rendezvous", undefined, { level: 5 }); await move(a, 1000, 1100); await move(b, 1000, 1000); const c = await put("Far", 1700, 1000, { ac: 5 }); await use(act(a, "Hate Separation", "Invert")); await star(a, a, "Imai"); await star(a, b, "Gacrux"); await star(a, c, "Mimosa"); await w.startCombat(b, a); await calm(5);
    const res = []; for (const technique of ["Ratio", null]) { const s = await arm(b); await s.item.update({ "flags.jjk5e.technique": technique }); const before = moms(a).length; await strike(b.items.get(s.item.id).system.activities.get(s.id), a, 19, 5); await calm(8); res.push(moms(a).slice(before).flatMap(m => Object.keys(m.flags.jjk5e.moment.options)).includes("HateRepelAttack1")); if (!technique) continue; res.push(await react("HateRepelAttack1", a)); await calm(12); res.push([...w.game.messages].some(m => /Far takes the attack: .* it hits/.test(m.content ?? ""))); }
    return res;`);
  assert.deepEqual(out, [true, "used", true, false]);
});

/* ---- Star Guardian ---- */
test("Star Guardian: inside the reversed area no hit is guaranteed, a star cuts whoever hits it, and it ends with the area", { skip }, () => {
  const out = both(`const [a, e] = kit("Star Dictator", undefined, { level: 12 }), far = await put("Far", 3000, 3000), ward = x => api.domainWard(tokenOf(x)); await use(act(a, "Star Guardian", "Anti")); await calm(8); const none = [warned.length, ward(e)]; const area = await region(act(a, "Pseudo-Domain Constitution", ""), circle(1150, 1050, 300)); await use(act(a, "Star Guardian", "Anti")); await calm(12);
    const res = { none, wards: [ward(e), ward(far)], on: names(a) }; const s = await put("Minor Star Shikigami", 3000, 1000); await tokenOf(s).update({ "flags.jjk5e.summon": { summonerUuid: a.uuid } }); res.star = [ward(s)]; await s.createEmbeddedDocuments("ActiveEffect", [{ name: "Orbiting: attacks against it have disadvantage" }]); res.star.push(ward(s));
    const blow = await arm(e), h = hp(e); dice(7, 7, 7); await hurt(blow, s, 5); await calm(10); res.cut = h - hp(e); await area.delete(); await calm(8); res.end = [ward(e), names(a)]; return res;`);
  assert.deepEqual(out, { none: [0, null], wards: ["Star Guardian", null], on: ["Star Guardian anti-domain"], star: [null, "Star Guardian"], cut: 7, end: [null, []] });
});

/* ---- Weapon Breaker ---- */
test("Weapon Breaker: an unarmed strike rolls the limb and critical damage; it breaks only at its threshold, and nobody loses hit points", { skip }, () => {
  const limb = (con) => both(`const [a, e] = kit("Ratio", ["Weapon Breaker"], { level: 6 }); await arm(a); await e.update({ "system.abilities.con.value": ${con} }); await w.startCombat(e, a); const blow = await arm(e, "Fists"); await blow.item.update({ "flags.jjk5e.basicStrike": true }); const h = hp(e), formulas = []; w.Hooks.on("dnd5e.rollDamageV2", (r, d) => formulas.push([d.subject.item.name, /2d8/.test(r[0]?.formula)])); 
    await strike(e.items.get(blow.item.id).system.activities.get(blow.id), a, 15, 1); await calm(8); formulas.length = 0; dice(1, 4, 4, 4, 4, 4, 4, 4); if (!opts(a).includes("mO03FVBZbC4mtnDz")) return "no card"; await react("mO03FVBZbC4mtnDz", a); await calm(15); if (!midiOn) await grant(e, item(a, "Weapon Breaker"), "Weapon broken"); await calm(15);
    return { limbs: Object.values(e.flags.jjk5e?.limbs ?? {}), crit: formulas.some(([n, c]) => n === "Blade" && c), fists: item(e, "Fists").system.quantity ?? 1, lost: h - hp(e), effects: names(e).includes("Weapon broken") };`);
  const weak = limb(10), strong = limb(30);
  assert.deepEqual([weak.limbs, weak.crit, weak.fists, weak.lost, weak.effects], [["broken"], true, 1, 0, false]);
  assert.deepEqual([strong.limbs, strong.fists, strong.lost], [[], 1, 0]);
});

/* ---- Joint Bankruptcy ---- */
test("Joint Bankruptcy: everybody inside the domain plays, a Jackpot gives 10 CE and the rest cannot regain it", { skip }, () => {
  const out = both(`const [a, e] = kit("Pachinko Fever", undefined, { level: 12 }), b = addCharacter(w, { name: "Guest", ce: 40, hp: 50, items: [] }); w.foundryExtra.placeToken(b, { x: 1200, y: 1000 }); const g = a.items.find(i => i.flags?.jjk5e?.domainActivity); await g.system.activities.get(g.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); await calm(15); await a.items.find(i => i.flags.jjk5e.cePool)?.update?.({});
    const seen = {}; w.foundryExtra.autoDialogs({ pick: form => { seen.rows = form.querySelectorAll("tbody tr").length; for (const x of form.querySelectorAll('input[type="radio"]')) x.checked = x.name === tokenOf(b).id ? x.value === "3" : x.value === "0"; } });
    dice(1, 1, 1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3); const c = ce(b); await use(act(a, "Joint Bankruptcy", "Every")); await calm(12); seen.lost = [c, ce(b), names(b).some(n => /recovery/i.test(n))]; seen.text = [...w.game.messages].map(m => String(m.content ?? "")).filter(x => /Guest loses all its cursed energy/.test(x) && /3d12, 4 rolls, the last one 1-2-3/.test(x)).length; return seen;`);
  assert.deepEqual(out, { rows: 3, lost: [40, 0, true], text: 1 });
});

/* ---- movement ---- */
test("Hellscape moves its lava 10 ft and spends the action; without lava it says so", { skip }, () => {
  const out = both(`const [a] = kit("Disaster Flames", ["Hellscape"], { level: 12 }); await use(act(a, "Hellscape", "Move")); await calm(8); const res = [warned.length > 0], r = await region(act(a, "Hellscape", "Action (10"), circle(3000, 3000, 2000)); await use(act(a, "Hellscape", "Move")); await calm(8); const s = r.toObject().shapes[0]; res.push(Math.max(Math.abs(s.x - 3000), Math.abs(s.y - 3000)), s.radius); return res;`);
  assert.deepEqual(out, [true, 200, 2000]);
});
test("Additional Limbs: a Dash adds 5 ft for each leg", { skip }, () => {
  const out = both(`const [a] = kit(null, ["Additional Limbs (3 PP)"], { level: 5 }), dash = act(a, "Additional Limbs (3 PP)", "Dash"), walk = () => a.system.attributes.movement.walk; await use(dash); const res = [warned.length, walk()]; await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Limbs", flags: { jjk5e: { limbCount: { arms: 1, legs: 3 } } } }]); await use(dash); await use(dash); return [...res, walk(), names(a).length];`);
  assert.deepEqual(out, [1, 30, 45, 2]);
});
test("Vermin Techniques: the hand pulls into the swarm, and the link takes its user beside the other swarm", { skip }, () => {
  const out = both(`const swarm = async (x, y, size, width, name) => { const s = await put(name, x, y, { hp: 20 }); await s.update({ "system.traits.size": size }); await tokenOf(s).update({ width, height: width, "flags.jjk5e.summon": { summonerUuid: a.uuid } }); return s; };
    const [a, e] = kit("Disaster Vermin", ["Vermin Techniques"], { level: 12 }), one = await swarm(1000, 1200, "med", 1, "Insect Swarm"); await move(e, 1100, 1200); w.foundryExtra.target(e); dice(20, 1); await use(act(a, "Vermin Techniques", "Grasping")); await calm(12); const res = { held: names(e), label: await press2(), pulled: at(e) };
    const link = act(a, "Vermin Techniques", "Transport"), c = ce(a); await use(link); await swarm(1100, 1000, "lg", 2, "Vermin Swarm"); await use(link); res.refused = [warned.slice(-2), c - ce(a)]; await swarm(4000, 4000, "lg", 2, "Vermin Swarm"); await use(link); await calm(8); res.paid = c - ce(a); go2([6000, 6000]); await press2(); res.far = at(a); go2([4250, 4050]); await press2(); await calm(8); res.out = at(a); return res;`);
  assert.deepEqual(out, { held: ["Grappled (Vermin Techniques)"], label: "Pull it in", pulled: [1000, 1200], refused: [["You need a Large swarm within 10 ft.", "You need a second Large swarm."], 0], paid: 6, far: [1000, 1000], out: [4200, 4000] });
});

/* ---- the companion ---- */
test("Shikigami Improvement and Advanced Shikigami: size, scores and Coordinated Blow; changing the choice changes the companion on the map", { skip }, () => {
  const out = both(`for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } });
    const [a, e] = kit(null, ["Coordinated Blow", "Shikigami Companion", "Shikigami Improvement", "Advanced Shikigami"], { level: 13 }), res = {}, choose = (way, points) => w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll('[name="way"]')) b.checked = b.value === way; for (const s of form.querySelectorAll('input[type="number"]')) s.value = points[s.name] ?? 0; } });
    await use(act(a, "Coordinated Blow", "")); res.none = warned.length; choose("size", { str: 2, con: 2 }); await use(act(a, "Advanced Shikigami", "Choose")); await calm(6); await use(act(a, "Shikigami Companion", "Summon your companion (free")); await calm(15); const tk = [...scene.tokens].filter(t => /Companion/.test(t.name)).at(-1), look = () => [tk.width, tk.actor.system.traits.size, tk.actor.system.abilities.str.value, tk.actor.system.abilities.dex.value, tk.actor.system.abilities.con.value]; res.first = look();
    await use(act(a, "Advanced Shikigami", "Weapon form")); res.weapon = warned.length - res.none; w.foundryExtra.target(e); await use(act(a, "Coordinated Blow", "")); await calm(8); res.card = [offers().at(-1).flags.jjk5e.opening.actor === tk.actor.uuid, await press2()];
    choose("weapon", { dex: 4 }); await use(act(a, "Advanced Shikigami", "Choose")); await calm(12); res.second = look(); choose("size", {}); await use(act(a, "Shikigami Improvement", "Choose")); await calm(12); res.third = look(); return res;`);
  assert.deepEqual(out, { none: 1, first: [2, "lg", 18, 12, 17], weapon: 1, card: [true, "Strike"], second: [1, "sm", 16, 16, 15], third: [1, "med", 16, 16, 15] });
});

/* ---- the devoured body ---- */
const BEAR = `const [a, e] = kit("Voracity", [], { level: 11 }), bear = await put("Bear", 1300, 1000, { hp: 60 }); await bear.update({ "system.details.cr": 4, "system.traits.size": "lg", "system.abilities.str.value": 20, "system.attributes.ac.value": 11, "system.attributes.movement.climb": 30, "system.traits.dr.value": ["cold"] }); await bear.createEmbeddedDocuments("Item", [{ name: "Claws", type: "weapon", system: { activities: {} } }, { name: "Keen Smell", type: "feat", system: {} }]);
  const at11 = act(a, "Maximum: Body of the Devourer", "Transform"), c = ce(a), cha = a.system.abilities.cha.value, look = () => [a.system.abilities.str.value, a.system.attributes.hp.temp, a.system.traits.size, tokenOf(a).width, a.items.filter(i => i.flags?.jjk5e?.formOf).length], was = look(), hands = on => w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll('[name="hands"]')) b.checked = on; } }); hands(false);`;
test("Maximum: Body of the Devourer: twice its CR, its body and its hit points as temporary ones, and everything back at the end", { skip }, () => {
  const out = both(`${BEAR} w.foundryExtra.target(e); await use(at11); const none = [warned.length, ce(a) === c]; await bear.update({ "system.attributes.hp.value": 0 }); w.foundryExtra.target(bear); await use(at11); await calm(15); const res = { none, paid: c - ce(a), as: look(), mind: a.system.abilities.cha.value === cha, ac: a.system.attributes.ac.flat, minutes: a.effects.find(x => /^Body/.test(x.name)).duration.value / 10 };
    const now = ce(a); await use(act(a, "Regurgitation", "")); const hunger = [...item(a, "Hunger of the Accursed").system.activities.values()][0]; w.foundryExtra.target(bear); await use(hunger); res.waits = [ce(a) === now, warned.slice(-2)]; await a.applyDamage([{ value: 59, type: "fire" }]); await calm(6); res.last = look()[1]; await a.applyDamage([{ value: 5, type: "fire" }]); await calm(12); res.back = JSON.stringify(look()) === JSON.stringify(was); res.names = names(a); return res;`);
  assert.deepEqual(out, { none: [1, true], paid: 8, as: [20, 60, "lg", 2, 2], mind: true, ac: 11, minutes: 16, waits: [true, ["Body of the Devourer: Bear: not while you have this body.", "Body of the Devourer: Bear: this body cannot form hand signs or chant."]], last: 1, back: true, names: [] });
});
test("Maximum: Body of the Devourer: a creature of CR 1/4 costs 1 CE, and the undo of its card brings the body back", { skip }, () => {
  const out = go(`${BEAR} await bear.update({ "system.details.cr": 0.25, "system.attributes.hp.value": 0 }); w.foundryExtra.target(bear); await use(at11); await calm(15); const paid = c - ce(a), card = cards(a).at(-1); await undo(card); await calm(12); return [paid, ce(a) === c, JSON.stringify(look()) === JSON.stringify(was), names(a)];`);
  assert.deepEqual(out, [1, true, true, []]);
});

/* ---- the last uses ---- */
test("Perfect Ritual: 3 rounds instead of 10, and Seance is offered when it is over", { skip }, () => {
  const rounds = (feats) => both(`const [a, e] = kit("Seance", ${JSON.stringify(feats)}, { level: 7 }); await w.startCombat(a, e); await use(act(a, "Ritual of Resurrection", "")); await calm(6); await grant(a, item(a, "Ritual of Resurrection"), "Resurrection ritual"); const res = []; for (let i = 0; i < 24 && !offers().length; i++) { await w.game.combat.next(); await calm(6); } return [w.game.combat.round, offers().length, offers().at(-1)?.flags.jjk5e.opening.activity?.includes(item(a, "Seance").id) ?? false];`);
  assert.deepEqual([rounds(["Perfect Ritual"]), rounds([])], [[4, 1, true], [11, 1, true]]);
});
test("Honed Instincts: entering the focus first takes the surprise off, and only in the first turn", { skip }, () => {
  const out = both(`const res = []; for (const late of [false, true]) { const [a, e] = kit(null, ["Honed Instincts", "Focus"], { level: 7 }); await a.toggleStatusEffect("surprised", { active: true }); const n = offers().length; await w.startCombat(e, a); await calm(6); await w.game.combat.next(); await calm(8); if (late) { await w.game.combat.next(); await w.game.combat.next(); await use(act(a, "Focus", "")); } else await press2(); await calm(10); res.push([offers().length - n, a.statuses.has("surprised")]); await w.game.combat.end(); } return res;`);
  assert.deepEqual(out, [[1, false], [1, true]]);
});
test("Martial Adept keeps the two maneuvers, says the DC and spends the die", { skip }, () => {
  const out = both(`const [a] = kit(null, ["Martial Adept"], { level: 4 }); await a.update({ "system.abilities.dex.value": 18 }); w.foundryExtra.autoDialogs({ pick: form => { form.querySelector('[name="m1"]').value = "First"; form.querySelector('[name="m2"]').value = "Second"; for (const b of form.querySelectorAll('[name="one"]')) b.checked = b.value === "2"; } }); await use(act(a, "Martial Adept", "")); await calm(8); return [item(a, "Martial Adept").flags.jjk5e.knownManeuvers, item(a, "Martial Adept").system.uses.spent, [...w.game.messages].some(m => /<strong>Second<.strong>: DC 14/.test(m.content ?? ""))];`);
  assert.deepEqual(out, [["First", "Second"], 1, true]);
});
test("Refined Domain turns on the chosen benefit alone, Mantle of Courage its resistances, and Flash Regress the DC", { skip }, () => {
  const out = both(`const res = {}; { const [a] = kit(null, ["Refined Domain"], { level: 18 }); for (const n of [3, 0]) { w.foundryExtra.autoDialogs({ pick: form => { [...form.querySelectorAll('[name="option"]')].forEach((x, i) => { x.checked = i === n; }); } }); await use(act(a, "Refined Domain", "Choose your")); await calm(12); (res.refined ??= []).push(item(a, "Refined Domain").effects.map(x => [x.name.split(": ")[1], x.disabled])); } }
    { const n = "Blazing Courage (Major Innate Technique)", [a] = kit(null, [n], { level: 18 }); await use(act(a, n, "Ignition")); await use(act(a, n, "Mantle of Courage")); await calm(6); res.mantle = [...a.system.traits.dr.value].sort(); }
    { const [a] = kit("Retrograde", ["Flash Regress"], { level: 7 }), save = act(a, "Regression", "Blocking"), seen = []; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === save.id) seen.push(Number(x.save.dc.formula) || x.save.dc.value); }); await use(save); await use(act(a, "Flash Regress", ""), { scaling: 2 }); await calm(6); await grant(a, item(a, "Flash Regress"), "Flash Regress"); await use(save); res.flash = seen[1] - seen[0]; } return res;`);
  assert.deepEqual(out, { refined: [[["Lightning Speed Release", false]], [["Severe Danification", false]]], mantle: ["cold", "fire"], flash: 3 });
});
test("Bestial Seance: the costume holds 3 times the level, psychic damage aside", { skip }, () => {
  const out = both(`const [a] = kit("Seance", ["Bestial Seance"], { level: 5 }); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Seance: Wolf", flags: { jjk5e: { seance: { by: a.uuid }, costume: 15 } } }]); await a.applyDamage([{ value: 9, type: "fire" }, { value: 20, type: "psychic" }]); await calm(6); const left = a.effects.find(x => x.name === "Seance: Wolf").flags.jjk5e.costume; await a.applyDamage([{ value: 6, type: "cold" }]); await calm(8); return [left, names(a)];`);
  assert.deepEqual(out, [6, []]);
});
test("Ideal adds its subclass once, and Trained Cursed Energy its feat", { skip }, () => {
  const out = both(`const cls = pack("classes", "Heavenly Restriction"); cls.system.levels = 5; const res = {}; { const [a] = kit(null, ["Ideal", cls], { level: 5 }); await use(act(a, "Ideal", "Choose")); await calm(10); res.sub = a.items.filter(i => i.type === "subclass").map(i => i.name); await use(act(a, "Ideal", "Choose")); await calm(6); res.again = a.items.filter(i => i.type === "subclass").length; }
    { const trait = pack("races", "Trained Cursed Energy"), [a] = kit(null, [trait], { level: 5 }), n = a.items.size; await use(act(a, "Trained Cursed Energy", "Choose")); await calm(10); const made = [...a.items].slice(n); res.feat = [made.length, made[0]?.system.type.subtype]; await use(act(a, "Trained Cursed Energy", "Choose")); await calm(6); res.once = a.items.size - n; } return res;`);
  assert.deepEqual(out, { sub: ["Prideful"], again: 1, feat: [1, "jjkCursedEnergy"], once: 1 });
});
test("Innate Cursed Technique: a cantrip of the compendium with the chosen ability, replaced when it is chosen again", { skip }, () => {
  const out = both(`const spell = { name: "Mote", type: "spell", system: { level: 0, activities: {} } }, [a] = kit(null, [pack("races", "Innate Cursed Technique")], { level: 5 }), asked = [], doc = { type: "spell", name: "Mote", system: { level: 0 }, toObject: () => structuredClone(spell) }, real = w.context.fromUuid; w.context.fromUuid = async u => (u === "x.mote" ? doc : real(u));
    (w.context.dnd5e.applications ??= {}).CompendiumBrowser = { select: async o => { asked.push(o.filters.locked.additional.level); return new Set(["x.mote"]); } }; w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll('[name="ability"]')) b.checked = b.value === "cha"; } });
    for (let i = 0; i < 2; i++) { await use(act(a, "Innate Cursed Technique", "Choose")); await calm(8); } const got = a.items.filter(i => i.type === "spell"); return [asked[0], got.length, got[0]?.system.ability, got[0]?.flags.jjk5e.ceCosts ?? null];`);
  assert.deepEqual(out, [{ min: 0, max: 0 }, 1, "cha", null]);
});

test("A player's button reaches the GM: the crash, the pull, the anti-domain and the devoured body", { skip }, () => {
  const out = go(`const res = {}; { const [a, b] = kit("Love Rendezvous", [], { level: 5 }); await move(b, 1000, 1000); const c = await put("Far", 1700, 1000), d = await put("Next", 200, 1000); await star(a, b, "Imai"); await star(a, c, "Ginan"); await star(a, d, "Acrux"); await move(b, 1200, 1000); await calm(12); res.star = [await press2(), names(b).some(n => /Restrained/.test(n))]; }
    { const [a, e] = kit("Star Dictator", undefined, { level: 12 }); await region(act(a, "Pseudo-Domain Constitution", ""), circle(1150, 1050, 300)); await use(act(a, "Star Guardian", "Anti")); await calm(12); res.guard = api.domainWard(tokenOf(e)); } return res;`, true, true);
  assert.deepEqual(out, { star: ["Attract them", true], guard: "Star Guardian" });
});
