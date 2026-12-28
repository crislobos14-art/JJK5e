// 3.59: what the last partial features left to the table — things on the map with armor class and hit points (scripts/jjk5e-props.mjs), and the uses
// that only left a mark: an escape with a companion, a mount, a sundered item, a second body, a prison (scripts/jjk5e-rescues.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { PROP_STATS, humanWeaponBonus, mended, towards, areaCentre } from "../scripts/jjk5e-props.mjs";
import { sundered, bestSpeed } from "../scripts/jjk5e-rescues.mjs";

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
const go = (body, midi = true, player = false) => run(`${HELP}\n${body}`, midi, player);
const both = (body, player) => { const a = go(body, true, player), b = go(body, false, player); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

/* ---- the numbers of the manual ---- */
test("Armor class and hit points of each thing, the bonus of a Human Weapon, and what an item keeps after a blow", () => {
  const x = { mod: 4, prof: 5, dc: 17, pool: 60, cr: 5 };
  assert.deepEqual(["regalia", "aether", "wall", "structure", "rope", "projectile"].map((kind) => PROP_STATS[kind](x)), [{ ac: 21, hp: 60 }, { ac: 1, hp: 100 }, { ac: 17, hp: 25 }, { ac: 17, hp: 25 }, { ac: 20, hp: 20 }, { ac: 17, hp: 1 }]);
  assert.deepEqual([0, 4.9, 5, 12, 20, 40].map(humanWeaponBonus), [0, 0, 1, 2, 4, 4]);
  assert.deepEqual([mended(13, 20, 0, 299, 300), mended(13, 20, 0, 900, 300), mended(13, 20, 0, 99999, 300), mended(0, 20, 0, 99999, 300)], [13, 16, 20, 0]);
  assert.deepEqual([sundered({ damage: 9, hardness: 3, hp: 10, max: 10 }), sundered({ damage: 2, hardness: 3, hp: 10, max: 10 }), sundered({ damage: 20, hp: 10, max: 10 }), sundered({ damage: 20, hp: 10, max: 10, spare: true })],
    [{ lost: 6, left: 4, gone: false, broken: true }, { lost: 0, left: 10, gone: false, broken: false }, { lost: 20, left: 0, gone: true, broken: false }, { lost: 20, left: 1, gone: false, broken: true }]);
  assert.deepEqual(towards({ x: 0, y: 0 }, { x: 300, y: 400 }, 250), { x: 150, y: 200, arrived: false });
  assert.deepEqual([areaCentre({ shapes: [{ type: "rectangle", x: 100, y: 100, width: 100, height: 100, rotation: 0 }] }), areaCentre({ t: "circle", x: 5, y: 6, distance: 10 })], [{ x: 150, y: 150 }, { x: 5, y: 6 }]);
  assert.equal(bestSpeed({ system: { attributes: { movement: { walk: 30, fly: 60 } } } }), 60);
});

test("The data names activities, effects and roll activities that exist, and every new activity has its Spanish name", async () => {
  const { activityNameEs } = await import("../scripts/jjk-technique-names-es.mjs"), ids = (d) => new Set(Object.keys(d.system.activities ?? {}));
  const rows = ["techniques", "feats", "class-features", "equipment"].flatMap(docsOf), of = (name) => rows.find((d) => d.name === name), all = new Set(rows.flatMap((d) => [...ids(d)]));
  for (const [name, key] of [["Soul Bound Treasure", "hover"], ["Transmute Aether", "aether"], ["Supernova", "orbs"], ["Transfiguration Adept", "humans"], ["Impasto Canvas", "painting"], ["Cursed Rope", "rope"], ["Cursed Projectiles", "floats"], ["Diptych", "circles"], ["Swift Escape", "escapes"], ["Maximum: Backup", "backup"]]) {
    const d = of(name), rule = d.flags.jjk5e[key];
    assert.ok(rule, name);
    for (const value of Object.values(rule).flat()) if (typeof value === "string" && /^[A-Za-z0-9]{16}$/.test(value)) assert.ok(all.has(value), `${name}: ${value}`);
  }
  for (const id of ["SupernovaCondens", "AetherMoveCube01", "AetherSplitMake1", "AetherCubeJump01", "WallOfFleshMake1", "WallOfFleshMove1", "HumanWeaponMake1", "RemoteImprint001", "CursedShotFirst1", "MountedTakesHit1", "DiptychPainting1", "PrisonResistBody"]) {
    const activity = rows.flatMap((d) => Object.values(d.system.activities ?? {})).find((a) => a._id === id);
    assert.ok(activity && activityNameEs(activity.name) !== activity.name, `${id}: ${activity?.name}`);
  }
});

/* ---- Liquid Metal ---- */
test("Liquid Metal: the chosen weapon reaches 10 ft farther and its die goes up one step for each CE, for a minute", { skip }, () => {
  const out = go(`const res = []; for (const n of [1, 2, 3, 4]) { const [a, e] = kit("Construction", [], { level: 8 }), at = await arm(a); await use(act(a, "Liquid Metal", "Liquid"), { scaling: n - 1 }); const c = ce(a), seen = []; w.Hooks.on("dnd5e.preRollDamageV2", x => { seen.push(x.rolls[0].parts[0]); });
    let far = null; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.item.id === at.item.id) far = Number(x.range?.value); }); dice(15); await use(at); if (!seen.length) { dice(4); await at.rollDamage({}, { configure: false }, {}); } dice(); res.push([500 - c, far, seen[0]]); } return res;`);
  assert.deepEqual(out, [[1, 15, "1d10"], [2, 25, "1d12"], [3, 35, "2d6"], [4, 45, "2d8"]]);
});

/* ---- Soul Bound Treasure ---- */
test("Soul Bound Treasure: the Regalia hovers with its own armor class and its pool, moves to strike, and comes back with what is left", { skip }, () => {
  const out = go(`const [a, e] = kit("Regalia", [], { level: 12 }); await arm(a); await move(e, 2000, 1000); w.foundryExtra.target(e); go2([1000, 900]); await use(act(a, "Soul Bound Treasure", "Hover")); await calm(10);
    const t = props("regalia")[0], pool = a.items.find(i => i.name === "Divine Protection"), res = { at: [t.x, t.y, life(t)], ac: t.actor.system.attributes.ac.value ?? t.actor.system.attributes.ac.flat, fx: names(a) };
    go2([1900, 1000]); const h = hp(e); dice(15, 4); await use(act(a, "Soul Bound Treasure", "Attack")); await calm(20); res.struck = [t.x, h - hp(e)]; dice();
    go2([1000, 900]); warned.length = 0; await use(act(a, "Soul Bound Treasure", "Attack")); await calm(20); res.far = [t.x, h - hp(e) > 0];
    await t.actor.applyDamage([{ value: 10, type: "slashing" }]); await calm(8); res.hurt = [life(t), pool.system.uses.spent]; await a.effects.find(x => x.name === "Regalia hovering").delete(); await calm(10); res.back = [props().length, pool.system.uses.spent, text()]; return res;`);
  assert.deepEqual({ at: out.at, fx: out.fx, struck: out.struck, hurt: out.hurt, back: out.back }, { at: [1000, 900, 60], fx: ["Regalia hovering"], struck: [1900, 9], hurt: [50, 10], back: [0, 10, "Soul Regalia comes back."] });
  // 3.62: the emulator reads the flat Armor Class of a creature; before, this was the 15 of its default sheet.
  assert.equal(out.ac, 12 + 5 + 4, "12 + CE modifier + proficiency of this sheet");
});

test("The Regalia breaks at 0, falls when its minute ends too far away, and nothing hurts it inside the domain of its owner", { skip }, () => {
  const out = both(`const res = {}; { const [a] = kit("Regalia", [], { level: 12 }); go2([1000, 900]); await use(act(a, "Soul Bound Treasure", "Hover")); await calm(10); await props()[0].actor.applyDamage([{ value: 500, type: "slashing" }]); await calm(12); res.broken = [props().length, names(a), a.items.find(i => i.name === "Divine Protection").system.uses.spent]; warned.length = 0; const c = ce(a); go2([1000, 900]); res.again = [!!await use(act(a, "Soul Bound Treasure", "Hover")), c - ce(a), warned.length]; }
    { const [a] = kit("Regalia", [], { level: 12 }); go2([1000, 900]); await use(act(a, "Soul Bound Treasure", "Hover")); await calm(10); const t = props("regalia").at(-1); await t.update({ x: 7000, y: 1000 }); await a.effects.find(x => x.name === "Regalia hovering").delete(); await calm(10); res.fallen = [t.x, t.flags.jjk5e.prop.fallen]; for (const p of props()) await p.delete(); }
    { const [a, e] = kit("Regalia", [], { level: 18 }), gate = a.items.find(i => i.flags?.jjk5e?.domainActivity); await gate.system.activities.get(gate.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); await calm(15); go2([1000, 900]); await use(act(a, gate.name, "Soul Bound")); await calm(12); const t = props("regalia")[0]; await t.actor.applyDamage([{ value: 500, type: "slashing" }]); await calm(8); res.domain = [life(t) === t.actor.system.attributes.hp.max, names(a).includes("Regalia hovering")]; await api.closeDomain(a); await calm(10); } return res;`);
  assert.deepEqual(out, { broken: [0, [], 60], again: [false, 0, 1], fallen: [5000, true], domain: [true, true] });
});

/* ---- Supernova ---- */
test("Supernova: orbs are paid when they are made, wait on the map, and explode with a card when a foe comes close", { skip }, () => {
  const out = both(`const [a, e] = kit("Blood Manipulation", ["Supernova"], { level: 12 }), at = act(a, "Supernova", "Action (5 CE, 5 HP per orb): condense"), h = hp(a), c = ce(a), used = use(at, { scaling: 1 }); await region(at, circle(2000, 1000, 200)); await region(at, circle(2050, 1000, 200)); await used; await calm(10);
    const res = { paid: [h - hp(a), c - ce(a)], areas: [...scene.regions].length, cards: offers().length }; await w.startCombat(e, a); await calm(); const friend = addTarget(w, { name: "Friend", hp: 50 }); w.foundryExtra.placeToken(friend, { x: 5000, y: 1000 }); await move(friend, 1900, 1100); res.friend = offers().length;
    await move(friend, 5000, 1000); await move(e, 1900, 1000); res.near = offers().length; const x = [hp(a), ce(a)]; res.pressed = await press2(); res.after = [x[0] - hp(a), x[1] - ce(a), [...scene.regions].length]; return res;`);
  assert.deepEqual(out, { paid: [10, 10], areas: 2, cards: 1, friend: 1, near: 2, pressed: "Explode (reaction)", after: [0, 0, 0] });
  const hit = go(`const [a, e] = kit("Blood Manipulation", ["Supernova"], { level: 12 }), at = act(a, "Supernova", "Action (5 CE, 5 HP per orb): condense"), used = use(at); await region(at, circle(2000, 1000, 200)); await used; await calm(10); await move(e, 1900, 1000); const h = hp(e); dice(1, 1, 1, 1, 1, 1, 1, 1, 1); await press2(); return [h - hp(e), names(e)];`);
  assert.deepEqual(hit, [8, ["Prone (Supernova)"]]);
  const now = go(`const [a, e] = kit("Blood Manipulation", ["Supernova"], { level: 12 }), at = act(a, "Supernova", "Action (5 CE, 5 HP per orb): condense"), used = use(at); await region(at, circle(1150, 1050, 200)); await used; await w.startCombat(a, e); const h = hp(e), c = ce(a); dice(1, 1, 1, 1, 1, 1, 1, 1, 1, 1); const pressed = await press2(); return [pressed, h - hp(e) > 0, c - ce(a), [...scene.regions].length];`);
  assert.deepEqual(now, ["Explode now", true, 0, 0]);
});

test("Supernova: left alone for a minute an orb explodes by itself, on everybody near it, its owner too", { skip }, () => {
  const out = both(`const [a, e] = kit("Blood Manipulation", ["Supernova"], { level: 12 }), at = act(a, "Supernova", "Action (5 CE, 5 HP per orb): condense"); await region(at, circle(1150, 1050, 200)); const h = [hp(a), hp(e)]; dice(2, ...Array(8).fill(2), 19, ...Array(8).fill(2)); await clock(59); const early = [...scene.regions].length; await clock(2); return [early, h[0] - hp(a), h[1] - hp(e), names(a), names(e), [...scene.regions].length];`);
  assert.deepEqual(out, [1, 16, 8, ["Prone (Supernova)"], [], 0]);
});

/* ---- Transmute Aether ---- */
test("Transmute Aether: a cube with 100 hit points that hurts whoever goes in or hits it, once per turn, and moves onto its foes", { skip }, () => {
  const out = both(`const [a, e] = kit("Construction", ["Transmute Aether"], { level: 12 }), blow = await arm(e); await move(e, 1500, 1000); const area = await region(act(a, "Transmute Aether", "Transmute"), cells(1200, 1000)), t = props("aether")[0], res = { cube: [t.x, t.y, life(t), props().length] };
    const h = hp(e), ones = () => dice(...Array(90).fill(1)); ones(); await move(e, 1200, 1000); res.entered = h - hp(e); await move(e, 1300, 1000); await hurt(blow, t.actor, 5); res.sameTurn = [h - hp(e), life(t)]; await clock(6); ones(); await hurt(blow, t.actor, 5); res.nextTurn = [h - hp(e), life(t)];
    await move(a, 1200, 1000); res.owner = hp(a); await move(a, 1000, 1000); ones(); go2([1300, 1000]); await use(act(a, "Transmute Aether", "Action: move")); await calm(12); res.moved = [h - hp(e), t.x, area.shapes[0].x]; dice();
    await t.actor.applyDamage([{ value: 200, type: "fire" }]); await calm(10); res.gone = [props().length, [...scene.regions].length]; return res;`);
  assert.deepEqual(out, { cube: [1200, 1000, 100, 1], entered: 20, sameTurn: [20, 95], nextTurn: [40, 90], owner: 150, moved: [60, 1300, 1300], gone: [0, 0] });
});

test("Transmute Aether: split in two halves of 10d4, a jump from one to the other, and all of it goes after a minute", { skip }, () => {
  const out = both(`const [a, e] = kit("Construction", ["Transmute Aether"], { level: 12 }); await move(e, 3000, 3000); warned.length = 0; const none = !!await use(act(a, "Transmute Aether", "Action: split")); await region(act(a, "Transmute Aether", "Transmute"), cells(1200, 1000)); go2([1200, 1500]); await use(act(a, "Transmute Aether", "Action: split")); await calm(12);
    const res = { none: [none, warned.length], halves: props("aether").map(t => [t.x, t.y, life(t), t.flags.jjk5e.prop.small]) }; res.third = !!await use(act(a, "Transmute Aether", "Action: split")); await move(a, 1100, 1000); go2([1300, 1500]); await use(act(a, "Transmute Aether", "Jump")); await calm(8); res.jump = [tokenOf(a).x, tokenOf(a).y];
    const h = hp(e); dice(...Array(40).fill(1)); await move(e, 1200, 1000); res.half = h - hp(e); dice(); await clock(61); res.end = [props().length, [...scene.regions].length]; return res;`);
  assert.deepEqual(out, { none: [false, 1], halves: [[1200, 1000, 100, true], [1200, 1500, 100, true]], third: false, jump: [1300, 1500], half: 10, end: [0, 0] });
});

/* ---- Transfiguration Adept ---- */
const HUMANS = `const human = (a, name, cr) => w.addActor({ name, type: "npc", system: { details: { cr }, attributes: { hp: { value: 10, max: 10 } } }, flags: { jjk5e: { transfigured: { caster: a.uuid } } } }), left = () => [...w.game.actors].map(x => x.name).filter(n => /^H\\d/.test(n)).join();
  const SWORD = { name: "Longsword", toObject: () => ({ _id: "a", name: "Longsword", type: "weapon", system: { damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, type: { value: "martialM" }, properties: [] } }) }, real = [w.context.fromUuid, w.context.fromUuidSync];
  w.context.CONFIG.DND5E.weaponIds = { longsword: "Compendium.x.y.Item.zz" }; w.context.fromUuid = async (u, o) => (u === "Compendium.x.y.Item.zz" ? SWORD : real[0](u, o)); w.context.fromUuidSync = (u, o) => (u === "Compendium.x.y.Item.zz" ? SWORD : real[1](u, o));`;
test("Transfiguration Adept: a wall of the chosen humans with 5 × their CR in hit points, one at a time, and a weapon with its bonus", { skip }, () => {
  for (const player of [false, true]) assert.deepEqual(both(`${HUMANS} const [a, e] = kit("Idle Transfiguration", ["Transfiguration Adept"], { level: 12 }); await move(e, 3000, 3000); human(a, "H1", 2); human(a, "H2", 3); human(a, "H3", 12); const one = n => act(a, "Transfiguration Adept", n), res = {};
    fill({ human: ["H1", "H2"], way: "wide" }); go2([1100, 1100]); await use(one("Wall of Flesh: raise")); await calm(15); const t = props("wall")[0]; res.wall = [t.width, t.height, life(t), left()]; go2([1200, 1200]); await use(one("Wall of Flesh: move")); await calm(8); res.moved = [t.x, t.y]; go2([3000, 1200]); await use(one("Wall of Flesh: move")); await calm(8); res.tooFar = t.x;
    fill({ human: "H3" }); await use(one("Human Weapon")); await calm(12); res.weapon = a.items.filter(i => i.flags.jjk5e?.humanWeapon).map(i => [i.name, i.system.magicalBonus]); res.left = left();
    fill({ n: 1, cr: 4, way: "tall" }); go2([900, 1000]); await use(one("Wall of Flesh: raise")); await calm(15); res.byHand = props("wall").map(x => [x.width, x.height, life(x)]); return res;`, player), { wall: [2, 1, 25, "H3"], moved: [1100, 1200], tooFar: 1100, weapon: [["Human Weapon: Longsword +2", 2]], left: "", byHand: [[1, 1, 20]] }, `player: ${player}`);
});

test("Remote Transfiguration: an imprinted soul is within reach at any distance, and only that one", { skip }, () => {
  const out = go(`const [a, e] = kit("Idle Transfiguration", ["Transfiguration Adept"], { level: 12 }), adept = a.items.find(i => i.name === "Transfiguration Adept"), far = []; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === "PDD97g8ETyVvBxYc") far.push(x.range?.units); }); w.foundryExtra.target(e);
    await use(act(a, "Transfiguration", "Transfigure")); await use(act(a, "Transfiguration Adept", "Remote")); await give(e, adept, "Latent energy (Remote Transfiguration)"); await calm(6); w.foundryExtra.target(e); await later(4000); await use(act(a, "Transfiguration", "Transfigure")); const marked = [...e.effects].filter(x => x.flags.jjk5e?.imprinted === a.uuid).length; const o = [...adept.effects].find(x => x.name.startsWith("Latent")).toObject(); delete o._id; o.origin = adept.uuid; await e.createEmbeddedDocuments("ActiveEffect", [o]); await calm(6); return [far, marked, [...e.effects].filter(x => x.flags.jjk5e?.imprinted).length];`);
  assert.deepEqual(out, [["ft", "any"], 1, 1]);
});

/* ---- Impasto Canvas ---- */
test("Impasto Canvas: the Exit Painting is placed once and moves up to 80 ft, lets out who was inside, and a structure is made of sections", { skip }, () => {
  const out = both(`const [a, e] = kit("Esoteric Art", [], { level: 12 }), paint = n => act(a, "Impasto Canvas", n), at = () => props("exit").map(t => [t.x, t.y]), res = {}; go2([1300, 1300]); await use(paint("Exit Shift")); await calm(8); res.first = at(); go2([1500, 1300]); await use(paint("Exit Shift")); await calm(8); res.moved = at(); go2([9000, 1300]); await use(paint("Exit Shift")); await calm(8); res.tooFar = at();
    await e.createEmbeddedDocuments("ActiveEffect", [(o => (delete o._id, { ...o, origin: a.items.find(i => i.name === "Cursed Painting").uuid }))([...a.items.find(i => i.name === "Cursed Painting").effects][0].toObject())]); await move(a, 1500, 1300); res.still = names(e); await move(a, 1000, 1000); await move(e, 1500, 1300); res.out = names(e);
    fill({ n: 3 }); go2([1000, 1500], [1100, 1500], [2200, 1500]); await use(paint("Structure")); await calm(12); res.sections = props("structure").map(t => [t.x, life(t)]); const g = paint("Difficult"); await region(g, circle(1000, 1000, 300)); await region(g, circle(2000, 1000, 300)); res.ground = [...scene.regions].map(r => r.shapes[0].x); return res;`);
  assert.deepEqual(out, { first: [[1300, 1300]], moved: [[1500, 1300]], tooFar: [[1500, 1300]], still: ["Inside a painting"], out: [], sections: [[1000, 20], [1100, 20]], ground: [2000] });
});

/* ---- Cursed Rope ---- */
test("Cursed Rope: on the map while it holds somebody, it keeps its wounds, mends 1 every 5 minutes, and at 0 it lets go", { skip }, () => {
  const out = both(`const [a, e] = kit("Shrine", ["Cursed Rope"], { level: 8 }), rope = a.items.find(i => i.name === "Cursed Rope"); dice(1); await use(act(a, "Cursed Rope", "Entangle")); dice(); await calm(8); await give(e, rope); const res = { held: [names(e), life(props("rope")[0])] }; await props("rope")[0].actor.applyDamage([{ value: 7, type: "slashing" }]); await calm(6); await use(act(a, "Cursed Rope", "Release")); await calm(8); res.free = [names(e), props().length];
    await clock(900); await give(e, rope); res.mended = life(props("rope")[0]); await props("rope")[0].actor.applyDamage([{ value: 77, type: "slashing" }]); await calm(8); res.cut = [names(e), rope.system.quantity, props().length]; res.gone = !!await use(act(a, "Cursed Rope", "Entangle")); return res;`);
  assert.deepEqual(out, { held: [["Restrained by the Cursed Rope"], 20], free: [[], 0], mended: 16, cut: [[], 0, 0], gone: false });
});

/* ---- Cursed Projectiles ---- */
test("Cursed Projectiles: a miss stays in the air and can be shot down, the bonus action is for those, and they fall when their rounds end", { skip }, () => {
  const out = both(`const [a, e] = kit("Shrine", ["Cursed Projectiles"], { level: 12 }), bag = a.items.find(i => i.name === "Cursed Projectiles"), one = n => act(a, "Cursed Projectiles", n), up = () => [bag.system.uses.value, props("projectile").length], res = {}; await a.createEmbeddedDocuments("Item", [blade("Longbow", "martialR", 8)]); await use(one("Action")); await calm(6); res.imbued = up();
    warned.length = 0; w.foundryExtra.target(e); res.none = [!!await use(one("Bonus")), warned.length]; const h = hp(e); await strike(one("Shoot"), e, 18, 4); res.hit = up(); await strike(one("Shoot"), e, 2, 4); await strike(one("Shoot"), e, 2, 4); res.missed = up(); const cards = offers().length; await strike(one("Bonus"), e, 18, 4); res.bonus = [...up(), offers().length - cards, h - hp(e) > 0];
    await props("projectile")[0].actor.applyDamage([{ value: 1, type: "fire" }]); await calm(8); res.down = up(); await strike(one("Shoot"), e, 2, 4); await clock(6 * 5 + 1); res.fell = up(); return res;`);
  assert.deepEqual(out, { imbued: [5, 0], none: [false, 1], hit: [4, 0], missed: [4, 2], bonus: [3, 1, 1, true], down: [2, 0], fell: [1, 0] });
});

/* ---- Swift Escape ---- */
test("Swift Escape: after the reaction its user goes as far as the companion walks, and the companion appears beside them", { skip }, () => {
  const body = (feet) => `const [a, e] = kit("Ten Shadows", [feat("Swift Escape")], { level: 17 }), dog = w.addActor({ name: "Dog", type: "npc", system: { attributes: { hp: { value: 30, max: 30 }, movement: { walk: ${feet} } } } }); w.foundryExtra.placeToken(dog, { x: 1000, y: 1200 }); tokenOf(dog).flags.jjk5e = { summon: { id: "x", summonerUuid: a.uuid } };
    go2([1700, 1000]); await w.startCombat(e, a); await a.applyDamage([{ value: 20, type: "slashing" }]); await calm(10); const m = [...w.game.messages].filter(x => /data-jjk5e-dmgreact/.test(x.content ?? "")).at(-1), h = hp(a); draw(m).querySelector("[data-jjk5e-dmgreact]").click(); await calm(25); return [hp(a) - h, tokenOf(a).x, tokenOf(dog).x, tokenOf(dog).y];`;
  assert.deepEqual(both(body(40)), [10, 1700, 1800, 1000]);
  assert.deepEqual(both(body(30)), [10, 1000, 1000, 1200], "farther than the companion walks");
});

/* ---- Mounted Combatant ---- */
test("Mounted Combatant: the rider takes the attack against the mount with their own armor class, and the mount dodges areas", { skip }, () => {
  const out = both(`const [a, e] = kit("Shrine", ["Mounted Combatant"], { level: 8 }), horse = w.addActor({ name: "Horse", type: "npc", system: { attributes: { hp: { value: 80, max: 80 }, ac: { calc: "flat", flat: 11, value: 11 } }, traits: { size: "lg" } } }), feat0 = a.items.find(i => i.name === "Mounted Combatant"), blow = await arm(e); w.foundryExtra.placeToken(horse, { x: 1000, y: 1100 }); w.foundryExtra.target(horse);
    await use(act(a, "Mounted Combatant", "Mount up (Large")); await calm(8); await give(a, feat0, "Mounted (Large)"); const res = { up: [names(a), names(horse), JSON.stringify([...horse.effects].map(x => x.toObject())).includes("superSaver.dex")] }; await w.startCombat(e, a); await strike(blow, horse, 15, 5); res.hurt = 80 - hp(horse); res.offered = opts(a).includes("MountedTakesHit1"); const h = hp(a); res.took = await react("MountedTakesHit1", a); res.after = [80 - hp(horse), /takes the attack: \\d+ against armor class/.test(text(6)), [...w.game.messages].some(m => /data-jjk5e-redamage/.test(m.content ?? ""))];
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Stunned", statuses: ["stunned"] }]); await calm(6); res.stunned = [...horse.effects].map(x => x.disabled); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => x.name === "Stunned").map(x => x.id)); await calm(6); res.awake = [...horse.effects].map(x => x.disabled); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => x.flags?.jjk5e?.mountedSize).map(x => x.id)); await calm(6); res.down = names(horse); return res;`);
  assert.deepEqual(out, { up: [["Mounted (Large)"], ["Mount of Tester"], true], hurt: 5, offered: true, took: "used", after: [0, true, true], stunned: [true], awake: [false], down: [] });
});

/* ---- Sunder ---- */
const SUNDER = `await w.game.settings.set("jjk5e", "optionalRules", { additionalActions: true }); const [a, e] = kit("Shrine", ["Sunder"], { level: 12 }), mine = await arm(a), theirs = await arm(e, "Foe sword"), tool = theirs.item, sunder = async (d20, dmg) => { w.foundryExtra.target(e); dice(d20, dmg); await use(act(a, "Sunder", "Sunder")); await calm(20); if (!midiOn) { dice(d20); await mine.rollAttack({}, { configure: false }, {}); await calm(6); if (d20 > 5) await hurt(mine, e, dmg + 3); } dice(); };`;
test("Sunder: the blow is for the item, the GM says how hard it is, at half it is broken (−3), and the target may answer", { skip }, () => {
  for (const midi of [true, false]) {
    const out = go(`${SUNDER} await w.startCombat(a, e); fill({ hardness: 3, hp: 10, max: 10, end: "destroy" }); const h = hp(e); await sunder(15, 6); const res = { creature: h - hp(e), item: tool.flags.jjk5e.objectHP, worn: tool.flags.jjk5e.toolWorn, pending: !!a.flags.jjk5e.sunder }; res.answer = await press2(); await calm(6); res.roll = /To hit \\+3|\\+ 7 - 3|- 3/.test(text(4) + JSON.stringify([...w.game.messages].slice(-4).map(m => m.rolls?.map(r => r.formula)))); return res;`, midi);
    assert.deepEqual({ creature: out.creature, item: out.item, worn: out.worn, pending: out.pending, answer: out.answer, roll: out.roll }, { creature: 0, item: { value: 4, max: 10, hardness: 3 }, worn: 3, pending: false, answer: "Opportunity attack", roll: true }, `midi: ${midi}`);
  }
});

test("Sunder: under 0 it is destroyed or stays with 1, as its user chose, and a miss leaves the next attack as it was", { skip }, () => {
  const out = go(`const res = {}; { ${SUNDER} fill({ hardness: 0, hp: 5, max: 5, end: "destroy" }); await sunder(15, 6); res.gone = [tool.system.quantity, !!tool.flags.jjk5e.toolGone]; } { ${SUNDER} fill({ hardness: 0, hp: 5, max: 5, end: "spare" }); await sunder(15, 6); res.spared = [tool.flags.jjk5e.objectHP.value, tool.flags.jjk5e.toolWorn]; }
    { ${SUNDER} fill({}); await sunder(2, 6); const h = hp(e); await strike(mine, e, 15, 6); res.next = [h - hp(e) > 0, tool.flags.jjk5e?.objectHP ?? null]; } return res;`);
  assert.deepEqual(out, { gone: [0, true], spared: [1, 3], next: [true, null] });
});

/* ---- Maximum: Backup ---- */
test("Maximum: Backup: the prepared body waits, and at death a card wakes its owner up in it, whole and without their gear", { skip }, () => {
  for (const player of [false, true]) assert.deepEqual(both(`const [a] = kit("Body Manipulation", ["Maximum: Backup"], { level: 18 }), gear = (await arm(a)).item, body = addTarget(w, { name: "Body", hp: 10 }); w.foundryExtra.placeToken(body, { x: 2000, y: 2000 }); await body.update({ "system.attributes.hp.value": 0 }); w.foundryExtra.target(body); await use(act(a, "Maximum: Backup", "Action")); await calm(8); const res = { ready: names(a), cards: offers().length };
    await a.update({ "system.attributes.hp.value": 0 }); await calm(10); res.dying = offers().length; await a.update({ "system.attributes.death.failure": 3 }); await calm(10); res.pressed = await press2(); res.awake = [hp(a) === a.system.attributes.hp.max, names(a).includes("Backup body ready"), tokenOf(a).x, tokenOf(a).y, !!tokenOf(body), a.system.attributes.death.failure, gear.system.equipped]; res.twice = await press2(); return res;`, player), { ready: ["Backup body ready"], cards: 0, dying: 0, pressed: "Wake up in it", awake: [true, false, 2000, 2000, false, 0, false], twice: "off" }, `player: ${player}`);
});

/* ---- Diptych, Air Brush, Living Prison ---- */
test("Diptych: each physical painting is a way out for 4 CE, as many as the manual allows", { skip }, () => {
  const out = both(`const [a] = kit("Esoteric Art", ["Diptych"], { level: 12 }), mark = act(a, "Diptych", "Mark"); w.foundryExtra.target(a); await use(mark); await calm(6); await move(a, 3000, 3000); await use(mark); await calm(6); const c = ce(a), res = { names: a.flags.jjk5e.circles.map(x => x.name), says: /Physical paintings: 2 of 14/.test(text()) }; await use(act(a, "Diptych", "Action (4 CE)")); await calm(12); res.out = [tokenOf(a).x, tokenOf(a).y, c - ce(a)]; return res;`);
  assert.deepEqual(out, { names: ["Painting 1", "Painting 2"], says: true, out: [1000, 1000, 4] });
});

test("Air Brush: the attack that it makes miss stays written on the sheet, and one that it does not stop does not", { skip }, () => {
  const out = both(`const res = []; for (const d20 of [8, 19]) { const [a, e] = kit("Esoteric Art", ["Air Brush"], { level: 12 }), blow = await arm(e); await w.startCombat(e, a); await calm(); await strike(blow, a, d20 === 8 ? Math.max(3, a.system.attributes.ac.value - 2) : 19, 5); await react("jXUdq5w2P1V5iiIg", a); await calm(10); res.push(names(a).filter(n => n.startsWith("Stored"))); } return res;`);
  assert.deepEqual(out, [["Stored in the painting: Blade (Enemy)"], []]);
});

test("Living Prison: the DC of a cursed object goes down, the save against possession goes up, and Dash doubles the speed until the turn ends", { skip }, () => {
  const out = both(`const [a] = kit("Shrine", ["Living Prison (Dormant)", "Living Prison (Stirring)", "Living Prison (Awakened)"], { level: 14 }), n = a.system.attributes.prof + a.system.abilities.con.mod, res = { n }; fill({ dc: 20 }); dice(8); await use(act(a, "Living Prison (Dormant)", "Prison")); await calm(8); res.consume = text(); dice(1); await use(act(a, "Living Prison (Stirring)", "Ultimate")); await calm(8); res.resist = text(); await use(act(a, "Living Prison (Stirring)", "Bonus")); await calm(8); res.dash = [names(a), JSON.stringify(a.items.find(i => i.name === "Living Prison (Stirring)").effects.map(x => x.toObject())).includes("movement.all")]; return res;`);
  assert.match(out.consume, new RegExp(`against DC ${20 - out.n}: `));
  assert.match(out.resist, /against DC 20: /);
  assert.deepEqual(out.dash, [["Dash (Living Prison)"], true]);
});

/* ---- a thing is not a creature ---- */
test("A thing takes no conditions, no reaction protects it, a domain does not strike it, and undoing the use takes it away", { skip }, () => {
  const out = both(`const [a, e] = kit("Regalia", [], { level: 18 }), res = {}; go2([1000, 900]); await use(act(a, "Soul Bound Treasure", "Hover")); await calm(12); const t = props("regalia")[0]; await t.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Poisoned", statuses: ["poisoned"] }]); await calm(4); res.fx = [...t.actor.effects].length; const gate = a.items.find(i => i.flags?.jjk5e?.domainActivity); await later(8000); await gate.system.activities.get(gate.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); await calm(15); res.struck = life(t) === t.actor.system.attributes.hp.max; await api.closeDomain(a); await calm(10);
    const first = cards(a)[0]; await undo(first, api.rewind.lines(first.id).map(l => l.key)); await calm(12); res.undone = [props().length, names(a).includes("Regalia hovering"), [...w.game.actors].filter(x => x.flags?.jjk5e?.propBase === "regalia").length]; return res;`);
  assert.deepEqual(out, { fx: 0, struck: true, undone: [0, false, 1] });
});

/* ---- what the audit of 3.59 looked for ---- */
test("Without a token, without a place chosen or with its token deleted by the GM, nothing breaks and what was paid is on the map", { skip }, () => {
  const out = both(`const res = {}, a = addCharacter(w, { ce: 500, hp: 200, level: 12, items: [...["Supernova", "Transmute Aether", "Transfiguration Adept", "Diptych", "Maximum: Backup", "Swift Escape", "Mounted Combatant", "Cursed Projectiles"].map(feat), ...docs("techniques").filter(d => ["Soul Bound Treasure", "Impasto Canvas"].includes(d.name))] }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(); let tried = 0;
    for (const i of a.items) for (const x of [...i.system.activities.values()].filter(x => x.type !== "summon")) { await use(x); tried++; } res.tried = tried > 25; res.left = props().length;
    { const [b] = kit("Regalia", [], { level: 12 }); go2(); await use(act(b, "Soul Bound Treasure", "Hover")); await calm(8); res.beside = props().length; await props()[0].delete(); await b.effects.find(x => x.name === "Regalia hovering").delete(); await calm(8); res.gone = [props().length, names(b)]; }
    { const [b] = kit("Construction", ["Transmute Aether"], { level: 12 }); await region(act(b, "Transmute Aether", "Transmute"), cells(1200, 1000)); const x = [props("aether").length, [...scene.regions].length]; await props("aether")[0].delete(); await calm(8); res.cube = [...x, props("aether").length, [...scene.regions].length]; } res.pools = [...w.game.actors].filter(x => x.flags?.jjk5e?.propBase).map(x => [...x.items].length); return res;`);
  assert.deepEqual(out, { tried: true, left: 0, beside: 1, gone: [0, []], cube: [1, 1, 0, 0], pools: [0, 0] });
});

test("An old sheet gets the new actions with «Update automations», once, and keeps its uses", { skip }, () => {
  const out = both(`const fresh = ["Cursed Projectiles", "Mounted Combatant", "Supernova", "Transmute Aether", "Diptych", "Transfiguration Adept", "Living Prison (Stirring)"], added = ["CursedShotFirst1", "MountedTakesHit1", "SupernovaCondens", "AetherMoveCube01", "AetherSplitMake1", "AetherCubeJump01", "WallOfFleshMake1", "WallOfFleshMove1", "HumanWeaponMake1", "RemoteImprint001", "DiptychPainting1", "PrisonResistBody"];
    const a = addCharacter(w, { ce: 100, hp: 200, level: 14, items: fresh.map(n => { const d = feat(n); for (const id of added) delete d.system.activities[id]; d.flags.jjk5e.rev = "old"; d._stats = { compendiumSource: "Compendium.jjk5e.jjk5e-feats.Item." + d._id }; if (d.system.uses?.max) d.system.uses.spent = 1; return d; }) }), has = () => [...a.items].flatMap(i => [...(i.system.activities?.keys?.() ?? [])]).filter(id => added.includes(id)).length;
    const res = [has(), await api.updateAutomation(a, { prompt: false })]; await calm(12); res.push(has(), a.items.find(i => i.name === "Cursed Projectiles").system.uses.spent, await api.updateAutomation(a, { prompt: false })); return res;`);
  assert.deepEqual(out, [0, 7, 12, 1, 0]);
});
