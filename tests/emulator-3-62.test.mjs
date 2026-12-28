// 3.62: the stat blocks that the manuals print as pictures, the bestiary of Creeps and Curses, the three "Modulo" tools,
// a picture of your own for the domain and the reach of the two barriers.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { run, skip } from "./harness/scene.mjs";
import { isomerSheet } from "../scripts/jjk5e-transfigured.mjs";
import { automationNote } from "../scripts/jjk5e-technique-notes.mjs";

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url)), json = (path) => JSON.parse(fs.readFileSync(at(path), "utf8"));
const pack = (name) => json(`data/jjk5e-${name}.json`).documents, one = (name, from) => pack(from).find((d) => d.name === name);
const BEASTS = pack("bestiary"), PRINTED = ["Ryu", "Ember Insects", "Polymorphic Soul Isomer", "Yamata no Orochi"];
const mod = (creature, key) => Math.floor((creature.system.abilities[key].value - 10) / 2);
/** dnd5e: the proficiency bonus of an NPC comes from its Challenge Rating. */
const prof = (creature) => Math.floor((Math.max(1, creature.system.details.cr) + 7) / 4);
const WORLD = `for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } });
  const tokens = re => [...w.foundryExtra.scene.tokens].filter(k => re.test(k.name)), summon = async (a, item, name) => { const ce = ceOf(a).value, r = await use(act(a, item, name)); await calm(12); return [!!r, ce - ceOf(a).value]; };
  const sheet = t => t && [t.actor.system.attributes.hp.max, t.actor.system.attributes.ac.value];
  const beast = async (name, x = 1100, y = 1100) => { const d = structuredClone(docs("bestiary").find(b => b.name === name)); delete d._id; const n = await w.context.Actor.create(d); w.foundryExtra.placeToken(n, { x, y, disposition: -1 }); await calm(3); return n; };`;

test("The 22 curses of Creeps and Curses are in a compendium of their own, for the GM", () => {
  const manifest = json("module.json"), declared = manifest.packs.find((p) => p.name === "jjk5e-bestiary");
  assert.deepEqual([declared.type, declared.ownership.PLAYER], ["Actor", "NONE"]);
  assert.ok(JSON.stringify(manifest.packFolders).includes("jjk5e-bestiary"));
  assert.equal(BEASTS.length, 22);
  for (const d of BEASTS) {
    assert.ok(d.flags.jjk5e.curse?.grade || d.system.details.type.value !== "aberration" && ["Mannequin", "Kaoru Zenin"].includes(d.name), d.name);
    assert.match(d.system.source.book, /Creeps and Curses/, d.name);
    for (const src of [d.img, d.prototypeToken.texture.src]) assert.ok(fs.existsSync(at(src.replace("modules/jjk5e/", ""))), src);
  }
  assert.match(execFileSync("python3", ["tools/bestiary.py", "--check"], { cwd: at(""), encoding: "utf8" }), /bestiary checked/);
});

test("What the sheet adds up is the attack bonus that the manual prints", () => {
  let n = 0;
  for (const d of BEASTS) for (const i of d.items) {
    const printed = i.flags.jjk5e?.printedHit;
    if (printed === undefined) continue;
    const { ability, flat, bonus } = Object.values(i.system.activities).find((a) => a.type === "attack").attack;
    assert.equal(flat ? Number(bonus) : prof(d) + mod(d, ability) + (Number(bonus) || 0), printed, `${d.name}: ${i.name}`);
    n++;
  }
  assert.ok(n >= 24, String(n));
});

test("Every activity of the new creatures and tools has a Spanish name, and every note a translation", async () => {
  const names = { ...(await import("../scripts/jjk-technique-names-es.mjs")).ACTIVITY_ES, ...(await import("../scripts/jjk-activity-names-es.mjs")).OTHER_ACTIVITY_ES };
  for (const d of [...BEASTS, ...PRINTED.map((x) => one(x, "shikigami")), ...["Honoyagi", "Rumelian Blade", "Ring of Lost Love"].map((x) => one(x, "equipment"))])
    for (const i of d.items ?? [d]) for (const a of Object.values(i.system.activities ?? {})) if (a.name) assert.ok(names[a.name], `${d.name}: ${a.name}`);
  for (const [name, from] of [["Auspicious Beast #4: Ryu", "techniques"], ["Ember Insects", "techniques"], ["Domain Expansion: Ama ga Fuchi", "techniques"], ["Soul Multiplicity", "techniques"], ["Honoyagi", "equipment"], ["Rumelian Blade", "equipment"], ["Ring of Lost Love", "equipment"]]) {
    const note = one(name, from).flags.jjk5e.automationNotes;
    assert.notEqual(automationNote(note, "es"), note, name);
  }
});

test("Each 2 more souls: +2 to three abilities, one more die, 20 fewer hit points", () => {
  const printed = one("Polymorphic Soul Isomer", "shikigami"), read = (n) => { const s = isomerSheet(printed, n, 5); return [s.system.abilities.str.value, s.system.abilities.dex.value, s.system.abilities.con.value, s.system.attributes.hp.max, s.effects.at(-1).changes[0].value]; };
  const [str, dex, con] = ["str", "dex", "con"].map((k) => printed.system.abilities[k].value);
  assert.deepEqual([2, 3, 4, 7].map(read), [[str, dex, con, 100, "5"], [str, dex, con, 100, "5"], [str + 2, dex + 2, con + 2, 80, "5"], [str + 4, dex + 4, con + 4, 60, "5"]]);
  assert.equal(read(40)[3], 1);
  assert.match(JSON.stringify(printed.items.find((i) => i.name === "Slam").system), /@flags\.jjk5e\.souls/);
});

test("Every action of every curse can be used, and spends the energy it says", { skip }, () => {
  for (const midi of [true, false]) {
    const out = run(`${WORLD} const res = {}; for (const { name } of docs("bestiary")) { const [a] = kit(null, [], { level: 10 }), n = await beast(name), bad = []; for (const i of [...n.items]) for (const x of [...i.system.activities.values()]) {
        if (/^Expand/.test(x.name) || i.flags.jjk5e?.domainActivity) continue; const pool = ceOf(n)?.value ?? 0; await a.update({ "system.attributes.hp.value": 200 }); w.foundryExtra.target(a); dice(15, 3, 3, 3, 3); const r = await use(x), cost = i.flags.jjk5e?.ceCosts?.[x.id] ?? 0, paid = pool - (ceOf(n)?.value ?? 0); if (!r || paid !== cost) bad.push([x.name, !!r, paid, cost]); }
      res[name] = bad; for (const t of [...w.foundryExtra.scene.tokens]) await t.delete(); } return res;`, midi);
    assert.deepEqual(Object.entries(out).filter(([, bad]) => bad.length), []);
    assert.equal(Object.keys(out).length, 22);
  }
});

test("Finger Bearer opens its incomplete domain, and Smallpox Deity shuts somebody in the coffin", { skip }, () => {
  assert.deepEqual(run(`${WORLD} const res = {}; for (const name of ["Finger Bearer", "Smallpox Deity"]) { const [a] = kit(null, [], { level: 10 }), n = await beast(name), acts = [...n.items].flatMap(i => [...i.system.activities.values()]), ce = ceOf(n).value;
      await use(acts.find(x => /^Expand/.test(x.name))); await calm(20); const st = n.flags.jjk5e.domainState, coffin = acts.find(x => /^Initiative 20/.test(x.name)); if (coffin) { w.foundryExtra.target(a); dice(10); await use(coffin); await calm(8); }
      res[name] = [st.open, !!st.incomplete, st.radius, ce - ceOf(n).value, names(a)]; await api.closeDomain(n); await calm(12); res[name].push(!!n.flags.jjk5e.domainState?.open, names(n)); for (const t of [...w.foundryExtra.scene.tokens]) await t.delete(); } return res;`), {
    "Finger Bearer": [true, true, 100, 10, [], false, ["Technique Burnout"]],
    "Smallpox Deity": [true, false, 175, 20, ["In the coffin (New World Cemetery)"], false, ["Technique Burnout"]] });
});

test("Ryu and the Ember Insects come out with the sheet of the manual and the proficiency of their summoner", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(`${WORLD} const res = {}; { const [a] = kit("Auspicious Beast Summon", [], { level: 20 }), n = "Auspicious Beast #4: Ryu"; res.ryu = [await summon(a, n, "Summon Ryu"), sheet(tokens(/Ryu/)[0]), await summon(a, n, "Summon Ryu"), tokens(/Ryu/).length]; }
      { const [a] = kit("Disaster Flames", [], { level: 20 }); res.ember = [await summon(a, "Ember Insects", "Summon"), sheet(tokens(/Ember/)[0])]; } return res;`, true, player);
    assert.deepEqual(out, { ryu: [[true, 10], [150, 18], [false, 0], 1], ember: [[true, 4], [32, 17]] });
  }
});

test("Ama ga Fuchi: the Orochi comes with the domain, bites for 4d6 + 12 and 6d6, and leaves with it", { skip }, () => {
  const bite = Object.values(one("Domain Expansion: Ama ga Fuchi", "techniques").system.activities).find((a) => /bites/.test(a.name));
  assert.deepEqual(bite.damage.parts.map((p) => [p.number, p.denomination, String(p.bonus), ...p.types]), [[4, 6, "12", "piercing"], [6, 6, "", "poison"]]);
  assert.deepEqual(run(`${WORLD} const [a] = kit("Eight Heads", [], { level: 20 }), n = "Domain Expansion: Ama ga Fuchi", early = await summon(a, n, "Initiative 20: Yamata"); await use(act(a, n, "Expand")); await calm(20);
    const made = await summon(a, n, "Initiative 20: Yamata"), here = tokens(/Yamata/).map(sheet); await api.closeDomain(a); await calm(20); return [early, made, here, tokens(/Yamata/).length];`), [[false, 0], [true, 0], [[465, 20]], 0]);
});

test("Rumelian Blade catches a melee weapon whose roll is not higher than yours", { skip }, () => {
  const scenes = [[true, false], [false, false], [true, true]].map(([midi, player]) => run(`const id = "rHlTLJMtTFdO5LcM", res = {}, [a, e] = kit(null, [], { level: 10 }); await a.createEmbeddedDocuments("Item", [structuredClone(docs("equipment").find(d => d.name === "Rumelian Blade"))]); await [...a.items].find(i => i.name === "Rumelian Blade").update({ "system.equipped": true });
    const swing = await arm(e), last = () => [...w.game.messages].filter(m => m.flags?.jjk5e?.moment?.options?.[id]).at(-1); await w.startCombat(e, a); await calm(6);
    const hit = async () => { w.foundryExtra.target(a); dice(15, 6); await use(swing); await calm(8); if (${midi}) return; dice(15); await swing.rollAttack({}, { configure: false }, {}); await calm(8); const c = [...w.game.messages].filter(m => m.flags?.jjk5e?.use).at(-1); await a.applyDamage([{ value: 6, type: "slashing" }], { originatingMessage: c }); await calm(10); };
    for (const mine of [2, 10, 19]) { const full = hp(a); await hit(); const lost = full - hp(a), box = w.context.document.createElement("div"), m = last(); if (!m) { res[mine] = "none"; continue; } box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box);
      dice(mine); box.querySelector('[data-jjk5e-react="' + id + '"]').click(); await calm(25); if (!${midi}) { dice(mine); w.foundryExtra.target(e); await a.items.find(i => i.name === "Rumelian Blade").system.activities.get(id).rollAttack({}, { configure: false }, {}); await calm(25); }
      res[mine] = [lost, full - hp(a)]; await a.update({ "system.attributes.hp.value": full }); const c = w.game.combat; await c.next(); await c.next(); await calm(8); } return res;`, midi, player));
  // The attack rolls 15 + 3 and the blade 2 + 8, 10 + 8 (a tie catches it) and 19 + 8.
  for (const x of scenes) assert.deepEqual(x, { 2: [6, 6], 10: [6, 0], 19: [6, 0] });
});

test("Polymorphic Soul Isomer: the printed sheet with the souls that were spent and the proficiency of its maker", { skip }, () => {
  assert.deepEqual(run(`const [a, e] = kit("Idle Transfiguration", [], { level: 20 }); for (let i = 1; i <= 5; i++) w.addActor({ name: "H" + i, type: "npc", system: { details: { cr: 1 }, attributes: { hp: { value: 10, max: 10 } } }, flags: { jjk5e: { transfigured: { caster: a.uuid } } } });
    w.foundryExtra.autoDialogs({ pick: (form) => { for (const b of [...form.querySelectorAll("input[type=checkbox]")].slice(0, 4)) b.checked = true; for (const s of form.querySelectorAll("input[type=number]")) s.value = 4; } });
    await use(act(a, "Soul Multiplicity", "Polymorphic")); await calm(20); const t = [...w.game.actors].find(x => x.flags.jjk5e?.isomer), slam = act(t, "Slam", "Slam"), full = hp(e); w.foundryExtra.target(e); dice(15, 2, 2); await use(slam); await calm(10);
    return [t.name, t.system.abilities.str.value, t.system.attributes.hp.max, t.system.attributes.prof, full - hp(e), [...w.game.actors].filter(x => /^H\\d/.test(x.name)).length];`), ["Polymorphic Soul Isomer (4 souls)", 20, 80, 6, 13, 1]);
});

test("A picture of your own is the floor of your domain: a tile instead of the pattern, and it leaves with the domain", { skip }, () => {
  for (const player of [false, true]) assert.deepEqual(run(`const [a] = kit("Shrine", [], { level: 20 }), n = [...a.items].find(i => i.flags.jjk5e?.domainActivity), sc = w.foundryExtra.scene, res = [], look = () => res.push([[...sc.tiles.values()].map(t => [t.texture.src, t.texture.fit, t.alpha, t.locked, t.width > 0]), [...sc.drawings.values()].length]);
    await a.setFlag("jjk5e", "domainPicture", { src: "worlds/x/my.webp", alpha: 0.7 }); await a.setFlag("jjk5e", "domainBackdrop", "own"); await use(n.system.activities.get(n.flags.jjk5e.domainActivity)); await calm(20); look();
    await a.setFlag("jjk5e", "domainBackdrop", "sea"); await calm(8); look(); await a.setFlag("jjk5e", "domainBackdrop", "own"); await calm(8); look(); await api.closeDomain(a); await calm(15); look(); return res;`, true, player),
  [[[["worlds/x/my.webp", "cover", 0.7, true, true]], 0], [[], 1], [[["worlds/x/my.webp", "cover", 0.7, true, true]], 0], [[], 0]]);
});

const SEQUENCER = `const drawn = new Map(), plays = []; const effect = () => { const e = {}; return new Proxy(e, { get: (o, k) => (k === "then" ? undefined : (...x) => { o["$" + String(k)] = x; if (k === "name") drawn.set(x[0], o); return new Proxy(o, this_); }) }); }; const this_ = { get: (o, k) => (k === "then" ? undefined : (...x) => { o["$" + String(k)] = x; if (k === "name") drawn.set(x[0], o); return new Proxy(o, this_); }) };
  w.context.Sequence = class { effect() { return new Proxy({}, this_); } async play() { plays.push(1); } }; w.context.Sequencer = { EffectManager: { getEffects: async ({ name } = {}) => [...drawn.keys()].filter(k => !name || k === name).map(k => ({ data: { name: k, sceneId: w.foundryExtra.scene.id } })), endEffects: async ({ name }) => { drawn.delete(name); } } };
  w.game.modules.set("sequencer", { id: "sequencer", active: true }); const rings = () => [...drawn].filter(([k]) => k.startsWith("jjk5e-ward-ring-")).map(([, o]) => [o.$size[0], o.$tint[0]]);`;
test("Simple Domain and Hollow Wicker Basket show their reach under the token while they stand", { skip }, () => {
  assert.deepEqual(run(`${SEQUENCER} const feat = n => structuredClone(["feats", "techniques", "class-features"].flatMap(p => docs(p)).find(d => d.name === n)), res = [];
    for (const name of ["Simple Domain", "Hollow Wicker Basket"]) { const [a] = kit(null, [feat(name)], { level: 10 }), item = a.items.find(i => i.name === name); await use([...item.system.activities.values()][0]); await calm(15); res.push(rings()); for (const x of [...a.effects]) await x.delete(); await calm(8); res.push(rings()); for (const t of [...w.foundryExtra.scene.tokens]) await t.delete(); } return res;`),
  [[[400, "#7fd6ff"]], [], [[600, "#d4af37"]], []]);
});

test("Pure rules of the picture and the ring", async () => {
  globalThis.Hooks ??= { once() {}, on() {} };
  globalThis.game ??= { i18n: { lang: "en" }, settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => null }, user: { id: "u", isGM: false } };
  const { pictureTile, ownPicture, wardRing } = await import("../scripts/jjk-fx.mjs");
  const zone = { id: "R1", shapes: [{ type: "circle", x: 1000, y: 800, radius: 700 }], flags: { jjk5e: { domain: "Actor.a", openingId: "o" } } }, tile = pictureTile(zone, { src: "a.webp", alpha: 0.5 });
  assert.deepEqual([tile.x, tile.y, tile.anchorX, tile.anchorY, tile.width, tile.height, tile.alpha, tile.flags.jjk5e.domainBackdrop], [300, 100, 0, 0, 1400, 1400, 0.5, "R1"]);
  assert.equal(pictureTile(zone, null), null);
  const who = (flags) => ({ getFlag: (_, k) => flags[k] });
  assert.deepEqual(ownPicture(who({ domainBackdrop: "own", domainPicture: { src: "a.webp", alpha: 9 } })), { src: "a.webp", alpha: 1 });
  assert.equal(ownPicture(who({ domainBackdrop: "sea", domainPicture: { src: "a.webp" } })), null);
  assert.equal(ownPicture(who({ domainBackdrop: "own" })), null);
  const ward = (more) => ({ id: "e", flags: { jjk5e: { kind: "simpleDomainBarrier", radius: 10, hp: 5, ...more } } }), map = (units, distance) => ({ parent: { grid: { size: 100, distance, units } } });
  assert.equal(wardRing(ward(), map("ft", 5)).size, 400);
  assert.ok(Math.abs(wardRing(ward(), map("m", 1.5)).size - 400) < 1, "the same ring on a map in metres");
  assert.equal(wardRing(ward({ hp: 0 }), map("ft", 5)), null);
  assert.equal(wardRing(ward({ kind: "zone" }), map("ft", 5)), null);
});
