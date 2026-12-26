// 3.58: effects that renew instead of adding up, reactions that are not offered twice, domains that open and close at the same time, and the
// six characters of tests/harness/heroes.mjs played with what a real sheet has at each level.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { PARTY } from "./harness/heroes.mjs";
import { countsTwice, ADDS_UP } from "../scripts/jjk5e-renew.mjs";

const docsOf = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents;
const HELP = `const ce = x => ceOf(x).value, scene = w.foundryExtra.scene, midiOn = !!w.context.game.modules.get("midi-qol").active;
  const feat = n => structuredClone(["feats", "class-features", "equipment"].flatMap(p => docs(p)).find(d => d.name === n));
  const text = m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim();
  const draw = m => { const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); return box; };
  const moms = a => [...w.game.messages].filter(m => m.flags?.jjk5e?.moment?.actor === a.uuid), opts = a => moms(a).flatMap(m => Object.keys(m.flags.jjk5e.moment.options));
  const react = async (id, a) => { const m = moms(a).filter(m => m.flags.jjk5e.moment.options[id]).at(-1), b = m && draw(m).querySelector('[data-jjk5e-react="' + id + '"]'); if (!b) return "none"; if (b.disabled) return "off"; b.click(); await calm(25); return "used"; };
  const sorcerer = (tech, x, y, disposition = 1, extra = []) => { const a = addCharacter(w, { name: tech, ce: 100, level: 18, items: ["Reverse Cursed Technique", ...extra, ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === tech)], flags: { jjk5e: { technique: tech, refinement: 100 } } }); w.foundryExtra.placeToken(a, { x, y, disposition }); return a; };
  const gate = a => { const i = a.items.find(i => i.flags?.jjk5e?.domainActivity); return i.system.activities.get(i.flags.jjk5e.domainActivity); };
  const expand = async a => { w.foundryExtra.target(); await gate(a).use({}, { configure: false }, {}); await calm(15); };
  const state = a => { const s = a.flags.jjk5e.domainState; return !s?.open ? "closed" : s.clash && s.clash.resolved === false ? "clash" : "open"; }, zones = () => [...scene.regions].filter(r => r.flags?.jjk5e?.domain).length;`;
const go = (body, midi = true, player = false) => run(`${HELP}\n${body}`, midi, player);
const both = (body, player) => { const a = go(body, true, player), b = go(body, false, player); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

/* ---- effects ---- */
test("The same feature used again renews its effect: +4 AC twice is +4, and the undo of the second gives the first one back", { skip }, () => {
  const out = both(`const [a] = kit("Cursed Transmutation", [], { ce: 60 }), at = act(a, "Chemical Formulae", "Harden"), n = () => [a.effects.filter(x => x.name === "Harden").length, Number(a.system.attributes.ac.bonus) || 0];
    await use(at); await calm(10); await later(4000); await use(at); await calm(10); const twice = n(); await undo(cards(a).at(-1)); await calm(10); return { twice, undone: n(), ce: ce(a) };`);
  assert.deepEqual(out, { twice: [1, 4], undone: [1, 4], ce: 58 });
});

test("Two activities that give the same effect, and two rounds of the same condition, leave one copy", { skip }, () => {
  const out = go(`const count = (x, n) => x.effects.filter(f => f.name === n).length; const [a, e] = kit("Paralyzing Gaze"); await use(act(a, "Immobilizing Eyes", "Action (2 CE)")); await later(3000); await use(act(a, "Peripheral Vision", "Gaze at several")); await calm(10); const gaze = count(e, "Immobilized (gaze)");
    const [b, f] = kit("Dark and Light"); for (let i = 0; i < 2; i++) { await use(act(b, "Light Techniques", "Rain of Light (3 CE): 10-ft")); await later(3000); } return { gaze, held: count(f, "Restrained (Light Techniques)") };`);
  assert.deepEqual(out, { gaze: 1, held: 1 });
});

test("What the manual says that adds up still does", { skip }, () => {
  const out = both(`const count = (x, n) => x.effects.filter(f => f.name === n).length; const [a, e] = kit("Projection Sorcery"); for (let i = 0; i < 3; i++) { await use(act(a, "Acceleration", "Consecutive")); await later(3000); }
    const [b, f] = kit("Fa Jin"); for (let i = 0; i < 2; i++) { await use(act(b, "Store and Release", "Spend charges: +1 damage")); await later(3000); } return { speed: count(a, "Acceleration +10 ft"), dice: count(b, "+1 damage die each") };`);
  assert.deepEqual(out, { speed: 3, dice: 2 });
});

test("The list of what adds up names effects that exist, and only a number, a speed or each turn counts twice", () => {
  const names = new Set(["techniques", "feats", "class-features"].flatMap(docsOf).flatMap((d) => (d.effects ?? []).map((e) => e.name)));
  assert.deepEqual([...ADDS_UP].filter((n) => !names.has(n)), []);
  const fx = (key, value, mode = 2, flags = {}) => ({ name: "X", system: { changes: [{ key, value, mode }] }, flags });
  assert.equal(countsTwice(fx("system.attributes.ac.bonus", "+4")), true);
  assert.equal(countsTwice(fx("system.attributes.movement.all", "0.5", 0)), true);
  assert.equal(countsTwice(fx("flags.midi-qol.OverTime", "turn=start, damageRoll=1d6", 0)), true);
  for (const [key, value, mode] of [["flags.midi-qol.advantage.attack.all", "1", 0], ["system.traits.dr.value", "fire", 2], ["system.attributes.ac.formula", "15", 5]]) assert.equal(countsTwice(fx(key, value, mode)), false, key);
  assert.equal(countsTwice(fx("system.attributes.ac.bonus", "+2", 2, { jjk5e: { fate: "bonds" } })), false);
  assert.equal(countsTwice(fx("system.attributes.ac.bonus", "-1", 2, { dae: { stackable: "multi" } })), false);
});

/* ---- reactions ---- */
test("Cursed Shot Ammunition: the attack that missed is made again against somebody within 15 ft, with the same piece", { skip }, () => {
  for (const midi of [true, false]) {
    const out = go(`const [a, e] = kit("Shrine", [feat("Cursed Shot Ammunition")], { level: 6 }), near = addTarget(w, { name: "Near", hp: 100, ac: 12 }), far = addTarget(w, { name: "Far", hp: 100, ac: 12 }); w.foundryExtra.placeToken(near, { x: 1300, y: 1000, disposition: -1 }); w.foundryExtra.placeToken(far, { x: 5000, y: 1000, disposition: -1 });
      const ammo = a.items.find(i => i.name === "Cursed Shot Ammunition"); await ammo.update({ "system.quantity": 3 }); const [bow] = await a.createEmbeddedDocuments("Item", [blade("Bow", "simpleR", 6)]); const at = bow.system.activities.get("swingswingswing1");
      let offered = null; w.foundryExtra.autoDialogs({ pick: form => { const s = form.querySelector("select[name=who]"); if (s) offered = [...s.options].map(o => o.textContent); } });
      await w.startCombat(a, e); await calm(); const shoot = async (loaded) => { await bow.setFlag("dnd5e", "last", { swingswingswing1: { ammunition: loaded ? ammo.id : "" } }); w.foundryExtra.target(e); dice(2, 4); await use(at); await calm(8); if (!midiOn) { dice(2); await at.rollAttack({}, { configure: false }, {}); await calm(12); } };
      await shoot(false); const plain = opts(a).includes("JJKrCKMg9LPOlguH"); await shoot(true); const quiver = ammo.system.quantity; dice(19, 4); const answer = await react("JJKrCKMg9LPOlguH", a); await calm(15);
      return { plain, quiver, answer, offered, left: ammo.system.quantity, hits: [hp(e), hp(near) < 100, hp(far)] };`, midi);
    assert.deepEqual(out, { plain: false, quiver: 2, answer: "used", offered: ["Enemy", "Near"], left: 2, hits: [900, midi, 100] }, midi ? "Midi-QOL" : "dnd5e alone: the attack waits for its button");
  }
});

test("What an opening gave belongs to that attack: a miss does not leave advantage for the next one", { skip }, () => {
  const out = go(`const [a, e] = kit("Shrine"), at = await arm(a), seen = []; w.Hooks.on("dnd5e.preRollAttackV2", c => { seen.push(!!c.advantage); }); await w.startCombat(a, e);
    const m = await w.context.ChatMessage.create({ content: '<section class="jjk-moment is-opening"><button data-jjk5e-opening>x</button></section>', flags: { jjk5e: { opening: { actor: a.uuid, activity: null, against: tokenOf(e).uuid, swing: { n: 1, melee: true, advantage: true }, blossom: null } } } });
    dice(2, 2, 4); draw(m).querySelector("[data-jjk5e-opening]").click(); await calm(25); dice(2, 4); await use(at); await calm(8); return seen;`);
  assert.deepEqual(out, [true, false]);
});

test("A Simple Domain that stands is not offered again when another domain opens", { skip }, () => {
  const out = both(`w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); const a = sorcerer("Shrine", 1000, 1000), b = sorcerer("Limitless", 1300, 1000, -1, ["Simple Domain"]), c = await w.startCombat(b, a); await calm(); const own = b.items.find(i => i.name === "Simple Domain"); w.foundryExtra.target(); await use([...own.system.activities.values()][0]); await calm(10);
    const up = names(b); await c.next(); await c.next(); await c.next(); await calm(8); await expand(a); return { up, offered: moms(b).filter(m => Object.values(m.flags.jjk5e.moment.options).some(x => x.kind === "domain")).length };`);
  assert.deepEqual(out, { up: ["Simple Domain (10 ft)"], offered: 0 });
});

/* ---- domains ---- */
test("Domains: a double click opens one, two that open at once clash, and closing one of three frees only itself", { skip }, () => {
  const out = both(`w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); const res = {}, a = sorcerer("Limitless", 1000, 1000); await Promise.all([1, 2].map(() => gate(a).use({}, { configure: false }, {}))); await calm(20); res.once = [ce(a), state(a), zones()]; await api.closeDomain(a); await calm(20); res.closed = [state(a), zones()];
    const [b, c] = [sorcerer("Limitless", 4000, 1000), sorcerer("Shrine", 4200, 1000, -1)]; await Promise.all([b, c].map(x => gate(x).use({}, { configure: false }, {}))); await calm(30); res.two = [state(b), state(c), zones()];
    const d = sorcerer("Disaster Flames", 4100, 1200, -1); await expand(d); res.three = [b, c, d].map(state); await api.closeDomain(c); await calm(30); res.less = [b, c, d].map(state); await api.closeDomain(d); await calm(30); res.last = [[b, c, d].map(state), zones()]; return res;`);
  assert.deepEqual(out, { once: [80, "open", 1], closed: ["closed", 0], two: ["clash", "clash", 2], three: ["clash", "clash", "clash"], less: ["clash", "closed", "clash"], last: [["open", "closed", "closed"], 1] });
});

test("Initiative 20: an old card is off, two clicks deal its damage once and a closed domain deals none", { skip }, () => {
  const out = go(`w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); const a = sorcerer("Shrine", 1000, 1000), e = addTarget(w, { name: "Foe", hp: 900, ac: 13 }); w.foundryExtra.placeToken(e, { x: 1300, y: 1000, disposition: -1 }); await expand(a); const c = await w.startCombat(a, e); await calm(20);
    const last = () => [...w.game.messages].filter(m => /data-jjk5e-pulse/.test(m.content ?? "")).at(-1), click = async (m, n = 0) => { const b = draw(m).querySelectorAll("[data-jjk5e-pulse]")[n]; if (b.disabled) return "off"; b.click(); await calm(20); return hp(e); };
    const old = last(); await c.next(); await calm(15); await c.next(); await calm(25); const now = last(), res = { old: await click(old) }; await Promise.all([click(now), click(now)]); const hurt = 900 - hp(e); res.hurt = hurt > 0; res.again = await click(now); await api.closeDomain(a); await calm(20); await click(now, 1); res.closed = 900 - hp(e) === hurt; return res;`);
  assert.deepEqual(out, { old: "off", hurt: true, again: "off", closed: true });
});

/* ---- the six characters ---- */
const PLAYED = { A: [8], B: [6, 11], C: [4, 5, 9, 10, 16, 17, 20], D: [6, 11, 18], E: [6, 11, 18], F: [6, 11, 18] };
for (const [letter, levels] of Object.entries(PLAYED)) for (const [midi, player] of [[true, false], [true, true], [false, false]]) test(`Character ${letter} at ${levels.join(", ")}: every action of its sheet (${midi ? "Midi-QOL" : "dnd5e alone"}, ${player ? "player" : "GM"})`, { skip }, () => {
  const out = run(`${PARTY} for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } }); const all = []; for (const level of ${JSON.stringify(levels)}) all.push(await play(${JSON.stringify(letter)}, { level, reversals: true })); return all;`, midi, player);
  out.forEach((o, i) => { assert.deepEqual(o.over, [], `energy out of its limits at ${levels[i]}`); assert.ok(o.used > o.refused / 2 && o.used >= 5, `${o.used} used and ${o.refused} refused at ${levels[i]}`); assert.equal(o.zones, 0); });
});

test("Character B: one claw a turn, two from 6 and three from 11, all for the same 1 CE", { skip }, () => {
  const out = both(`${PARTY} const res = []; for (const level of [5, 6, 10, 11]) { const [a, e] = hero("B", { level }); const c = await w.startCombat(a, e); await calm(); const claw = on(a, "Partial Manifestation", "Additional"), start = left(a); let n = 0; for (let i = 0; i < 4; i++) { w.foundryExtra.target(e); if (await claw.use({}, { configure: false }, {})) n++; await calm(6); } res.push([n, start - left(a)]); await c.end(); for (const tk of [...w.foundryExtra.scene.tokens]) await tk.delete?.(); } return res;`);
  assert.deepEqual(out, [[1, 1], [2, 1], [2, 1], [3, 1]]);
});

test("Character C from 4 to 20 and back: pool, points per CE, uses of a turn, and whoever it touches from 10", { skip }, () => {
  const LEVELS = [4, 5, 9, 10, 16, 17, 20, 17, 10, 4];
  const body = `${PARTY} const [a, e] = hero("C", { level: 4 }), ally = addCharacter(w, { name: "Ally", level: 5, ce: 0 }), rows = []; w.foundryExtra.placeToken(ally, { x: 1000, y: 1100 }); const c = await w.startCombat(a, e, ally), mine = async () => { do { await c.next(); await calm(6); } while (c.combatant?.actor !== a); };
    const cls = a.items.find(i => i.type === "class"), granted = lv => Object.values(cls.system.advancement).filter(x => x.type === "ItemGrant" && (x.level ?? 1) === lv).flatMap(x => x.configuration.items).map(i => structuredClone(byId.get(i.uuid.split(".").at(-1)))).filter(d => !d.flags?.jjk5e?.cePool && !a.items.find(i => i.name === d.name));
    for (const lv of ${JSON.stringify(LEVELS)}) { const was = cls.system.levels; for (let l = was + 1; l <= lv; l++) { const add = granted(l); if (add.length) await a.createEmbeddedDocuments("Item", add); }
      for (const [l, n] of [[17, "Mastered Reverse Technique"], [10, "Reverse Technique Understanding"], [5, "Reverse Cursed Technique"]]) { const x = lv < l && a.items.find(i => i.name === n); if (x) await a.deleteEmbeddedDocuments("Item", [x.id]); }
      await cls.update({ "system.levels": lv }); await a.update({ "system.details.level": lv, "system.attributes.hp.max": 600, "system.attributes.hp.value": 10 }); await calm(20); await mine();
      const pool = a.items.find(i => i.name.endsWith("(Healing Pool)")); if (!pool) { rows.push([lv, 0]); continue; } await pool.update({ "system.uses.spent": 0 }); const heal = [...pool.system.activities.values()].find(x => x.name.startsWith("Heal (1+")), gains = [];
      for (let i = 0; i < 4; i++) { const h = hp(a); w.foundryExtra.target(); await use(heal); await calm(6); gains.push(hp(a) - h); } await mine(); await ally.update({ "system.attributes.hp.max": 200, "system.attributes.hp.value": 10 }); w.foundryExtra.target(ally); await use(heal); await calm(8);
      rows.push([lv, Number(pool.system.uses.max), gains.filter(Boolean), hp(ally) - 10]); await a.items.find(i => i.flags?.jjk5e?.cePool).update({ "system.uses.spent": 0 }); } return rows;`;
  const five = [20], ten = [30, 30], master = [35, 35, 35];
  const rows = [[4, 0], [5, 125, five, 0], [9, 225, five, 0], [10, 1250, ten, 30], [16, 2000, ten, 30], [17, 4250, master, 35], [20, 5000, master, 35], [17, 4250, master, 35], [10, 1250, ten, 30], [4, 0]];
  assert.deepEqual(run(body, true), rows);
  assert.deepEqual(run(body, true, true), rows, "as the player");
  // Without Midi-QOL what another creature gets is applied from the card.
  assert.deepEqual(run(body, false), rows.map((r) => (r.length > 2 ? [...r.slice(0, 3), 0] : r)));
});

/* ---- the tests that run inside Foundry ---- */
test("The self-test of 3.58 runs on real documents of the emulator, with and without Midi-QOL, and leaves no creature behind", { skip }, () => {
  // `Actor.implementation` is of Foundry: the emulator only has its own way of adding creatures.
  const out = both(`const make = async (d) => { const x = w.addActor({ system: { abilities: { str: { value: 16 }, dex: { value: 14 }, con: { value: 14 }, int: { value: 10 }, wis: { value: 18 }, cha: { value: 10 } }, attributes: { prof: 3, spellcasting: "wis", hp: { value: 50, max: 50 }, exhaustion: 0 }, details: { level: 8 } }, items: [], ...d }); x.delete ??= async () => { w.game.actors.delete(x.id); return x; }; return x; };
    w.context.Actor.implementation = { create: make }; const start = [...w.game.actors].length, rows = await api.selfTest(); await calm(20); const mine = rows.filter(r => /combat engine/.test(r.title));
    return { ran: mine.length, wrong: mine.filter(r => !r.ok).map(r => r.title + ": " + r.error), unknown: rows.filter(r => /is not a function|reading 'UPGRADE'/.test(r.error ?? "")).map(r => r.title), left: [...w.game.actors].length - start };`);
  assert.deepEqual(out, { ran: 4, wrong: [], unknown: [], left: 0 });
});

test("The report of the self-test says what the world let it see, and reads only", async () => {
  globalThis.Hooks ??= { on() {}, once() {} };
  const { tableFacts } = await import("../scripts/jjk5e-selftest.mjs");
  const world = { users: [{ active: true, isGM: true }, { active: true, isGM: false }, { active: false, isGM: false }], combats: [{ started: true }, { started: false }], scenes: [1, 2] };
  Object.freeze(world);
  assert.equal(tableFacts(world, { grid: { type: 0, distance: 1.5, units: "m" }, tokens: [{ actorLink: true }, { actorLink: false }], levels: [1, 2] }), "GMs 1 · players 1 · combats 1 · scenes 2 · gridless 1.5 m · levels 2 · tokens 1 linked, 1 unlinked");
  assert.match(tableFacts(world, null), /no scene/);
});

test("Old characters: Update automations twice gives the same sheet, keeps what was spent and what the table made, and adds nothing", { skip }, () => {
  const out = run(`${PARTY} const packOf = new Map(Object.entries(ALL).flatMap(([p, l]) => l.map(d => [d._id, "Compendium.jjk5e.jjk5e-" + p + ".Item." + d._id]))), rows = {};
    for (const letter of Object.keys(HERO)) { const data = sheet(letter, { level: 11, reversals: true, flags: { limbs: { rarm: "lost" }, breakthroughs: 2, partialForms: { any: 1 } } }); const wanted = data.items.filter(d => !["class", "background"].includes(d.type) && d._id);
      for (const d of wanted) { d._stats = { compendiumSource: packOf.get(d._id) }; d.flags.jjk5e.rev = "old"; if (d.system.uses?.max) d.system.uses.spent = 1; } data.items.push({ name: "Table item", type: "feat", system: { description: { value: "Mine" } }, flags: { mine: { yes: true } }, effects: [{ name: "Mine", changes: [] }] });
      const a = addCharacter(w, data); await calm(10); const shape = () => JSON.stringify([a.items.map(i => [i.id, i.name, i.system.uses?.spent ?? null, i.flags.jjk5e?.rev ?? null, [...(i.system.activities?.keys?.() ?? [])], i.effects.map(e => e.name)]), a.flags.jjk5e, a.effects.map(e => e.name)]);
      const spent = () => a.items.map(i => i.system.uses?.spent ?? 0).join(), before = [a.items.size ?? [...a.items].length, spent()], first = await api.updateAutomation(a, { prompt: false }); await calm(12); const one = shape(), second = await api.updateAutomation(a, { prompt: false }); await calm(12);
      const mine = a.items.find(i => i.name === "Table item"); rows[letter] = [first === wanted.length, second, one === shape(), before[0] === (a.items.size ?? [...a.items].length), before[1] === spent(), mine?.flags.mine.yes && mine.effects.map(e => e.name).join(), a.flags.jjk5e.limbs.rarm, a.flags.jjk5e.breakthroughs, first, wanted.length]; }
    return rows;`);
  for (const [letter, row] of Object.entries(out)) assert.deepEqual(row.slice(0, 8), [true, 0, true, true, true, "Mine", "lost", 2], `${letter}: ${JSON.stringify(row)}`);
});

/* ---- what the independent review of 3.58 found ---- */
test("Two uses that share an effect: undone in either order, the effect stays until both are", { skip }, () => {
  const out = go(`const [a] = kit("Cursed Transmutation", [], { ce: 60 }), at = act(a, "Chemical Formulae", "Harden"), n = () => a.effects.filter(x => x.name === "Harden").length, res = {};
    for (const order of ["newest", "oldest"]) { await use(at); await calm(10); await later(4000); await use(at); await calm(10); let c = cards(a).slice(-2); if (order === "newest") c = c.reverse(); const seen = [n()]; for (const x of c) { await undo(x); await calm(10); seen.push(n()); } res[order] = seen; await later(30000); } return { ...res, ce: ce(a) };`);
  assert.deepEqual(out, { newest: [1, 1, 0], oldest: [1, 1, 0], ce: 60 });
});

test("Renewing an effect is not its end: no lethargy, no broken circuit, no unsealed tool, nobody thrown out of a shadow", { skip }, () => {
  const out = go(`const res = {}; const twice = async (at, first = []) => { dice(...first); await use(at); await calm(15); await later(4000); dice(...first); await use(at); await calm(20); };
    { const [a] = kit("", ["Prime Time"]); await twice([...a.items.find(i => i.name === "Prime Time").system.activities.values()].find(x => x.name.startsWith("Extra"))); res.prime = names(a); }
    { const [a] = kit("Cursed Circuitry", ["Maximum: Overclock"]); w.foundryExtra.target(a); await use(act(a, "Circuit", "Circuit on yourself")); await calm(10); await twice(act(a, "Maximum: Overclock", "Overclock")); res.circuit = names(a); }
    { const [a, e] = kit("Technique Extermination", undefined, { level: 18 }); const [tool] = await e.createEmbeddedDocuments("Item", [structuredClone(docs("equipment").find(d => d.type === "weapon" && d.flags?.jjk5e?.grade))]); await twice(act(a, "Extinguishment", "Action (2 CE)"), [1, 1, 1, 1, 1, 1]); res.sealed = [names(e), !!tool.flags.jjk5e.sealedTool]; }
    { const [a, e] = kit("Ten Shadows"); await twice(act(a, "Shadow Manipulation", "Trap in your shadow (2 CE): Acro"), [1, 1, 1, 1]); res.trap = [names(e), tokenOf(e).x, tokenOf(e).y]; } return res;`);
  assert.deepEqual(out, { prime: ["Prime Time"], circuit: ["Circuit", "Overclock"], sealed: [["Extinguished"], true], trap: [["Trapped in a shadow"], 1100, 1000] });
});

const RCT = '["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)"]';
test("A use of RCT belongs to no other card: undoing the technique before it leaves the healing, the limb and the pool", { skip }, () => {
  const out = both(`const res = []; for (const wait of [0, 5000]) { const [a] = kit("Shrine", ${RCT}, { level: 6, hp: 300 }), pool = a.items.find(i => /Healing Pool/.test(i.name)); await a.update({ "system.attributes.hp.value": 60 }); await pool.update({ "system.uses.spent": 50 }); await api.setLimb(a, "rarm", "lost", { cause: "physical" });
    await use(act(a, "Dismantle", "")); await calm(4); await later(wait); await api.rct.treat(a, { hp: 1, limbs: ["rarm"] }); await calm(6); const c = cards(a)[0]; await undo(c, api.rewind.lines(c.id).filter(l => !l.key.includes("hp")).map(l => l.key)); await calm(10); res.push([hp(a), pool.system.uses.spent, a.flags.jjk5e.limbs.rarm]); } return res;`);
  assert.deepEqual(out, [[70, 80, "ok"], [70, 80, "ok"]]);
});

test("RCT in a fight that is not on screen still takes the bonus action, once, and its undo gives it back", { skip }, () => {
  for (const player of [false, true]) assert.deepEqual(go(`const [a, e] = kit("Shrine", ${RCT}, { level: 6, hp: 300 }); await a.update({ "system.attributes.hp.value": 60 }); const c1 = await w.startCombat(a, e), [x, y] = ["X", "Y"].map(name => addTarget(w, { name, hp: 50 })), c2 = await w.startCombat(x, y); await calm(8); w.context.game.combats = [c1, c2]; const s = [api.rct.how(a)];
    for (let i = 0; i < 3; i++) { s.push(await api.rct.treat(a, { hp: 1 })); await calm(8); } s.push(ce(a), hp(a), api.rct.how(a)); await api.undoLastCE(a); await calm(10); s.push(hp(a), api.rct.how(a)); return s;`, true, player), ["bonus", 10, false, false, 499, 70, null, 60, "bonus"], `player: ${player}`);
});

test("A hit opens the reaction of RCT, never another bonus action from the sheet; an undone reaction can be used again", { skip }, () => {
  const out = both(`const [a, e] = kit("Shrine", ${RCT}, { level: 6, hp: 300 }); await a.update({ "system.attributes.hp.value": 100 }); const c = await w.startCombat(e, a); await calm(); const [bonus, reaction] = [...a.items.find(i => /Healing Pool/.test(i.name)).system.activities.values()], s = [], hit = async () => { await a.applyDamage([{ value: 20, type: "fire" }]); await calm(6); }; w.foundryExtra.target();
    await hit(); s.push(!!(await use(bonus)), await api.rct.treat(a, { hp: 1 })); await calm(6); s.push(api.rct.how(a)); await api.undoLastCE(a); await calm(10); s.push(api.rct.how(a), !!(await use(reaction)), api.rct.how(a));
    await c.next(); await calm(8); s.push(!!(await use(bonus))); await hit(); s.push(!!(await use(bonus))); return s;`);
  assert.deepEqual(out, [false, 10, null, "reaction", true, null, true, false]);
});

test("When the healing of a use of RCT is refused, the limb keeps its effect as well as its state", { skip }, () => {
  const out = both(`const [a] = kit("Shrine", ${RCT}, { level: 10 }); await api.setLimb(a, "rarm", "lost", { cause: "physical" }); await a.update({ "system.attributes.hp.value": 50 }); await calm(); w.Hooks.on("dnd5e.preApplyDamage", () => false);
    const r = await api.rct.treat(a, { hp: 1, limbs: ["rarm"] }); await calm(10); return [r, a.flags.jjk5e.limbs.rarm, names(a), ce(a), hp(a)];`);
  assert.deepEqual(out, [false, "lost", ["Right Arm: Lost"], 500, 50]);
});

test("The last piece of Cursed Shot Ammunition waits for its reaction, and goes with the turn or with the second attack", { skip }, () => {
  const out = go(`const res = []; for (const answers of [true, false]) { const [a, e] = kit("Shrine", [feat("Cursed Shot Ammunition")], { level: 6 }); const ammo = a.items.find(i => i.name === "Cursed Shot Ammunition"); await ammo.update({ "system.quantity": 1 }); const [bow] = await a.createEmbeddedDocuments("Item", [blade("Bow", "simpleR", 6)]); await bow.setFlag("dnd5e", "last", { swingswingswing1: { ammunition: ammo.id } });
    const c = await w.startCombat(a, e); await calm(); w.foundryExtra.target(e); dice(2, 4); await use(bow.system.activities.get("swingswingswing1")); await calm(8); const kept = a.items.get(ammo.id)?.system.quantity; dice(19, 4); const said = answers ? await react("JJKrCKMg9LPOlguH", a) : null; await calm(15); if (!answers) { await c.next(); await calm(10); } res.push([kept, said, !!a.items.get(ammo.id), hp(e) < 900]); await c.end(); } return res;`);
  assert.deepEqual(out, [[0, "used", false, true], [0, null, false, false]]);
});

test("A sealed tool stays sealed for a use whose activity has no id", { skip }, () => {
  assert.deepEqual(go(`const [a] = kit("Shrine"); const [it] = await a.createEmbeddedDocuments("Item", [{ name: "Tool", type: "feat", flags: { jjk5e: { sealedTool: { effect: "x" } } } }]); return [w.Hooks.call("dnd5e.preUseActivity", { item: it, actor: a, type: "utility", name: "Improvised" }, {}, {}, {})];`), [false]);
});
