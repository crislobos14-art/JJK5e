// 3.69: the area of Gravity System, what objects take, the critical range of Vengeful Love, and the areas that dnd5e 6 places around a token.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { centredShape, movedShape } from "../scripts/jjk5e-base.mjs";
import { insideArea } from "../scripts/jjk5e-places.mjs";
import { areaOf } from "../scripts/jjk5e-space-light.mjs";
import { spareDamage, spareDice, wayThrough } from "../scripts/jjk5e-field-rules.mjs";
import { turnCameBack } from "../scripts/jjk5e-zones.mjs";

/** What dnd5e 6 places for an area of 10 feet around the token at 1000, 1000. */
const AURA = { type: "emanation", radius: 200, base: { type: "token", x: 1000, y: 1000, width: 1, height: 1, shape: 4 } };
const HELP = `const gm = (f) => (w.asGM ?? ((x) => x()))(f), scene = w.foundryExtra.scene, said = (n, test) => [...w.game.messages.values()].slice(n).map((m) => m.content).filter((x) => test.test(x ?? ""));
  const field = async (activity) => { const [area] = await gm(() => scene.createEmbeddedDocuments("Region", [{ shapes: [${JSON.stringify(AURA)}], flags: { dnd5e: { activity: activity.uuid } } }])); await calm(); return area; };
  const gravity = (a) => a.items.find((i) => i.name === "Gravity System").system.activities.get("Was3HiWmu550Xw12");
  /** An attack or a save, with its damage applied: by Midi-QOL, or from the card. */
  const strike = async (activity, target, ...d) => { w.foundryExtra.target(target); const was = hp(target); dice(...d); await use(activity);
    if (!MIDI) { if (activity.type === "attack") await activity.rollAttack({}, { configure: false }, {}); await activity.rollDamage({}, { configure: false }, {}); await calm(4); const card = [...w.game.messages.values()].filter((m) => m.type === "damage").at(-1);
      await gm(() => target.applyDamage(card.rolls.map((r) => ({ value: r.total, type: r.options.type })), { originatingMessage: card })); } await calm(8); return was - hp(target); };
  `;
const play = (body, midi, player) => run(HELP.replaceAll("MIDI", String(midi)) + body, midi, player);
const TABLES = [[true, false], [true, true], [false, false], [false, true]];

test("An area around a token is where the token is, and its radius starts at the edge of the token", () => {
  const at = centredShape(AURA, 100);
  assert.deepEqual([at.x, at.y, at.spanX, at.spanY], [1050, 1050, 100, 100]);
  const point = (x, y) => insideArea({ shapes: [AURA] }, { x, y }, 20, 100);
  assert.deepEqual([point(1050, 1050), point(1250, 1050), point(1301, 1050), point(1250, 1250), point(1350, 1050)], [true, true, false, false, false]);
  assert.deepEqual(areaOf({ shapes: [AURA] }, 20), { x: 1050, y: 1050, feet: 10 });
  assert.deepEqual(movedShape(AURA, { x: 100, y: -100 }).base, { ...AURA.base, x: 1100, y: 900 });
  assert.deepEqual(movedShape({ type: "circle", x: 1, y: 2, radius: 3 }, { x: 10, y: 20 }), { type: "circle", x: 11, y: 22, radius: 3 });
  // A large token: two squares wide.
  assert.equal(insideArea({ shapes: [{ ...AURA, base: { ...AURA.base, width: 2, height: 2 } }] }, { x: 1350, y: 1100 }, 20, 100), true);
});

test("The pieces of the rule: the way of a projectile, the dice, what they take, and the turn that ends it", () => {
  const area = { shapes: [AURA] };
  assert.equal(wayThrough(area, { x: 450, y: 1050 }, { x: 1950, y: 1050 }, 25, 20, 100), true);
  assert.equal(wayThrough(area, { x: 450, y: 450 }, { x: 1950, y: 450 }, 25, 20, 100), false);
  assert.deepEqual(["gm", "dice", "die"].map((how) => spareDice("15d10", how)), [null, "15d10", "1d10"]);
  const damages = [{ value: 20, type: "fire" }, { value: 9, type: "thunder" }, { value: 10, type: "cold" }];
  assert.equal(spareDamage(damages, 25, ["thunder", "psychic"]), 25);
  assert.deepEqual(damages.map((x) => x.value), [0, 9, 5]);
  assert.deepEqual([[1, 1], [1, 2], [2, 0], [2, 1]].map(([round, turn]) => turnCameBack({ round: 1, turn: 1 }, { round, turn }, 1)), [false, false, false, true]);
  // Used before its own turn: the next one is in the same round.
  assert.equal(turnCameBack({ round: 1, turn: 0 }, { round: 1, turn: 2 }, 2), true);
});

test("Gravity System: a ranged attack under twice the DC falls, and the area leaves at the start of the next turn", { skip }, () => {
  for (const [midi, player] of TABLES) {
    const out = play(`const [a, e] = kit("Antigravity System", undefined, { level: 11 }), archer = addCharacter(w, { ce: 10, level: 5, hp: 100 }); w.foundryExtra.placeToken(archer, { x: 400, y: 1000, disposition: 1 });
      const c = await w.startCombat(a, e, archer); await field(gravity(a)); const bow = await arm(archer, "Bow", "martialR"), sword = await arm(archer, "Sword"), res = { dc: a.system.attributes.prof + 8 + Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod) };
      let n = w.game.messages.size; const shoot = async (act, ...d) => { n = w.game.messages.size; w.foundryExtra.target(e); const was = hp(e); dice(...d); await use(act); if (!${midi}) { await act.rollAttack({}, { configure: false }, {}); await calm(); } return [was - hp(e) > 0, said(n, /falls to the ground/).length]; };
      res.inside = await shoot(bow, 15, 4); res.melee = await shoot(sword, 15, 4);
      await move(e, 1900, 1000); res.across = await shoot(bow, 15, 4); await move(e, 400, 400); res.away = await shoot(bow, 15, 4); await move(e, 1100, 1000);
      res.areas = []; for (let i = 0; i < 3; i++) { await c.next(); await calm(6); res.areas.push(scene.regions.size); } return res;`, midi, player);
    const name = `Midi ${midi}, player ${player}`;
    assert.deepEqual(out.inside, [false, 1], name);
    assert.deepEqual(out.across, [false, 1], name);
    assert.deepEqual([out.melee[1], out.away[1]], [0, 0], name);
    if (midi) assert.deepEqual([out.melee[0], out.away[0]], [true, true], name);
    assert.deepEqual(out.areas, [1, 1, 0], name);
  }
});

test("Gravity System: whoever leaves the area is free of its effects", { skip }, () => {
  const out = play(`const [a, e] = kit("Antigravity System", undefined, { level: 11 }); await w.startCombat(a, e); dice(1); await use(gravity(a)); await calm(10); await field(gravity(a)); const res = { on: names(e).sort() };
    await move(e, 1000, 1100); res.still = names(e).sort(); await move(e, 1900, 1000); await calm(8); res.out = names(e); return res;`, true, true);
  assert.deepEqual(out.on, ["Crushed (Gravity System)", "Heavy Gravity"]);
  assert.deepEqual(out.still, out.on);
  assert.deepEqual(out.out, []);
});

test("Gravity System: the damage of a Dexterity save is lower inside once the GM says how much, and thunder is not", { skip }, () => {
  for (const [midi, player] of TABLES) {
    const out = play(`const res = {}; for (const how of ["gm", "die", "dice"]) {
        const [a, e] = kit("Antigravity System", undefined, { level: 11 }), foe = addCharacter(w, { ce: 10, level: 5, hp: 100 }); w.foundryExtra.placeToken(foe, { x: 1900, y: 1000, disposition: -1 });
        await gm(() => w.game.settings.set("jjk5e", "rulingGravity", how)); const area = await field(gravity(a));
        const part = (number, type) => ({ number, denomination: 10, bonus: "", types: [type], custom: { enabled: false, formula: "" } });
        const [ball] = await foe.createEmbeddedDocuments("Item", [{ name: "Ball", type: "spell", system: { activities: Object.fromEntries(["dex", "str"].map((x) => ["ballballball" + x + "1", { _id: "ballballball" + x + "1", type: "save", save: { ability: [x], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [part(8, "fire"), part(1, "thunder")] }, target: { affects: { type: "creature" } } }])) } }]);
        const rolls = [...Array(8).fill(10), 7, ...(${midi} ? [1] : []), ...Array(30).fill(3)], go = (x) => strike(ball.system.activities.get("ballballball" + x + "1"), e, ...rolls);
        res[how] = [await go("dex"), await go("str")]; await move(e, 1900, 1100); res[how].push(await go("dex")); await gm(() => area.delete()); } return res;`, midi, player);
    // 80 of fire and 7 of thunder. One die takes 3, the fifteen take 45.
    assert.deepEqual(out, { gm: [87, 87, 87], die: [84, 87, 87], dice: [42, 87, 87] }, `Midi ${midi}, player ${player}`);
  }
});

const THING = `const thing = async (owner) => { const base = await gm(() => w.addActor({ name: "Wall", type: "npc", system: { attributes: { hp: { value: 500, max: 500 }, ac: { flat: 5, calc: "flat" } }, details: { type: { value: "custom", custom: "Object" } } } }));
    w.foundryExtra.placeToken(base, { x: 1000, y: 900, disposition: 0, actorLink: false }); const token = [...scene.tokens].at(-1); await gm(() => token.update({ "flags.jjk5e.prop": { kind: "wall", owner: owner.uuid } })); return token.actor; };`;

test("Stone Cutting Style: double with strikes and the most with techniques, only on a thing of the map", { skip }, () => {
  for (const [midi, player] of TABLES) {
    const out = play(`${THING} const [a, e] = kit("Limitless", ["Stone Cutting Style"], { level: 5 }), wall = await thing(a), sword = await arm(a, "Sword"), bow = await arm(a, "Bow", "martialR"), blue = [...a.items.find((i) => i.name === "Lapse Blue").system.activities.values()].find((x) => x.type === "save");
      const res = { sword: await strike(sword, wall, 15, 4), fist: await strike(act(a, "Stone Cutting Style", "Unarmed"), wall, 15, 4), bow: await strike(bow, wall, 15, 4), creature: await strike(sword, e, 15, 4), blue: await strike(blue, wall, 1, 1, 1, 1, 1) };
      w.game.user.targets?.clear?.(); const n = w.game.messages.size; dice(4); await sword.rollDamage({}, { configure: false }, {}); await calm(); res.said = said(n, /take double/).length; return res;`, midi, player);
    assert.deepEqual(out, { sword: 14, fist: 14, bow: 7, creature: 7, blue: 24, said: 1 }, `Midi ${midi}, player ${player}`);
  }
});

test("Gravity System deals double to a thing of the map", { skip }, () => {
  for (const midi of [true, false]) {
    const out = play(`${THING} const [a, e] = kit("Antigravity System", undefined, { level: 5 }), wall = await thing(a), d = ${midi} ? [...Array(10).fill(2), 1] : Array(10).fill(2); return [await strike(gravity(a), wall, ...d), await strike(gravity(a), e, ...d)];`, midi, true);
    assert.deepEqual(out, [40, 20], `Midi ${midi}`);
  }
});

test("Cursewrought Weapon: a critical hit on an object of the map, also with a weapon made before", { skip }, () => {
  for (const [midi, player] of TABLES) {
    const out = play(`${THING} const [a, e] = kit(null, [], { level: 5 }), wall = await thing(a), axe = await arm(a, "Axe"); await axe.item.update({ "flags.jjk5e.weaponImbued": { name: "Cursewrought", critVersus: ["construct"] } });
      return [await strike(axe, wall, 15, 4, 3), await strike(axe, e, 15, 4, 3)];`, midi, player);
    assert.deepEqual(out, [10, 7], `Midi ${midi}, player ${player}`);
  }
});

test("Vengeful Love: Grudge keeps the spirit and sharpens it against who did it; whoever kills it has its lover against them", { skip }, () => {
  for (const [midi, player] of TABLES) for (const linked of [true, false]) {
    const out = play(`const [a, e] = kit(null, ["Cursed Lover (Dormant)", "Cursed Lover (Stirring)"], { level: 6 }), grudge = structuredClone(docs("races").find((d) => d.name === "Grudge"));
      const sheet = await gm(() => w.addActor({ name: "Vengeful Spirit", type: "npc", system: { details: { cr: 3, type: { value: "custom", custom: "Vengeful Spirit" } }, attributes: { hp: { value: 40, max: 40 }, ac: { flat: 10, calc: "flat" } } }, items: [grudge] }));
      w.foundryExtra.placeToken(sheet, { x: 1000, y: 1200, disposition: 1, actorLink: ${linked} }); const token = [...scene.tokens].at(-1), spirit = token.actor, first = a.items.find((i) => /Dormant/.test(i.name));
      await gm(() => token.update({ "flags.jjk5e.boundTo": a.uuid })); await first.setFlag("jjk5e", "bound", sheet.id);
      const sword = await gm(() => arm(e, "Sword")), claw = await gm(() => arm(spirit, "Claw")), own = await arm(a, "Own"), res = {};
      const fell = async () => { await gm(() => spirit.update({ "system.attributes.hp.value": 1 })); await gm(() => strike(sword, spirit, 19, 8)); await new Promise((done) => setTimeout(done, 1700)); await calm(10); };
      let seen; w.Hooks.on("dnd5e.preRollAttackV2", (c) => { queueMicrotask(() => { seen = c.rolls[0].options?.criticalSuccess ?? 20; }); }); const range = async (act, target) => { w.foundryExtra.target(target); await act.rollAttack({}, { configure: false }, {}); return seen; };
      await fell(); res.stands = hp(spirit); res.lost = first.flags.jjk5e.loveLost ?? null; res.spirit = [await gm(() => range(claw, e)), await gm(() => range(claw, a))]; res.before = await range(own, e);
      await fell(); res.dead = hp(spirit); res.waits = first.flags.jjk5e.loveLost > 0; res.mine = [await range(own, e), await range(own, spirit)]; res.falls = said(0, /falls. You cannot/).length; return res;`, midi, player);
    assert.deepEqual(out, { stands: 1, lost: null, spirit: [19, 20], before: 20, dead: 0, waits: true, mine: [18, 20], falls: 1 }, `Midi ${midi}, player ${player}, linked ${linked}`);
  }
});

test("Lapse Blue that stays hurts whoever starts its turn in the area that dnd5e places", { skip }, () => {
  const out = play(`const [a, e] = kit("Limitless", [], { level: 11 }), blue = a.items.find((i) => i.name === "Lapse Blue"), rule = blue.flags.jjk5e.blueStays, activity = blue.system.activities.get(rule.activity), c = await w.startCombat(a, e);
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Concentrating: Lapse Blue", statuses: ["concentrating"], origin: blue.uuid, flags: { dnd5e: { item: { id: blue.id, uuid: blue.uuid } } } }]); await field(activity); const was = hp(e); dice(1, 5, 5, 5, 5); await c.next(); await calm(10); return was - hp(e);`, true, false);
  assert.ok(out > 0, String(out));
});

test("An area around a token: Hellscape burns whoever goes in, the sphere of a Blue moves, and Delayed Purple is made on it", { skip }, () => {
  const out = play(`const res = {}, put = async (activity, shape) => { const [area] = await scene.createEmbeddedDocuments("Region", [{ shapes: [shape], flags: { dnd5e: { activity: activity.uuid } } }]); await calm(); return area; }, use1 = (a, name, id) => a.items.find((i) => i.name === name).system.activities.get(id);
    const [a] = kit("Limitless", ["Delayed Purple"], { level: 20 }), sphere = use1(a, "Lapse Blue", "5B8fy04xt5snjVur"); await use(sphere); await calm(10); const blue = await field(sphere); w.context.foundry.applications.api.DialogV2.wait = async () => ({ dir: "e", feet: 10 });
    await use(use1(a, "Lapse Blue", "7ViH07o10Fb0QsyT")); await calm(10); const at = (area) => { const { x, y } = area.toObject().shapes[0].base; return [x, y]; }; res.blue = at(blue);
    res.purple = at(await put(use1(a, "Delayed Purple", "DelayedAsAction1"), { ...${JSON.stringify(AURA)}, radius: 400, base: { ...${JSON.stringify(AURA)}.base, x: 200, y: 200 } }));
    const [h, foe] = kit(null, [structuredClone(docs("feats").concat(docs("techniques")).find((d) => d.name === "Hellscape"))], { level: 20 }); await w.startCombat(h, foe); await move(foe, 1900, 1000); await field(use1(h, "Hellscape", "IEN7JyEj9hDNJAgs"));
    const was = hp(foe); dice(1, ...Array(20).fill(3)); await move(foe, 1100, 1000); await calm(10); res.hellscape = was - hp(foe) > 0; return res;`, true, false);
  assert.deepEqual(out, { hellscape: true, blue: [1200, 1000], purple: [1200, 1000] });
});
