// 3.66: «until the end of your next turn» ends when the manual says, and not one or two rounds later.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { turnDuration, untilOf, otherEvents, secondsLeft, stillRuns, TURN_ENDS } from "../scripts/jjk5e-turns.mjs";

const packs = ["techniques", "feats", "class-features", "equipment", "races", "shikigami", "bestiary"].map((name) => [name, JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url))).documents]);
const effects = packs.flatMap(([pack, docs]) => docs.flatMap((doc) => [doc, ...(doc.items ?? [])].flatMap((item) => (item.effects ?? []).filter((e) => !e.transfer).map((e) => ({ pack, item, e, name: `${item.name} > ${e.name}` })))));
const find = (item, start) => effects.find((x) => x.item.name === item && x.e.name.startsWith(start)).e;

test("The end of a turn is an event with no rounds before it", () => {
  assert.deepEqual(turnDuration("turn"), { value: 0, units: "rounds", expiry: "turnEnd" });
  assert.deepEqual(turnDuration("bearerEnd"), { value: null, units: "seconds", expiry: "targetEnd" });
  assert.deepEqual(turnDuration("casterStart"), { value: null, units: "seconds", expiry: "sourceStart" });
  assert.equal(turnDuration("bearerTurn", "bearer").expiry, "turnEnd"); assert.equal(turnDuration("bearerTurn", "caster").expiry, "targetEnd");
  assert.equal(turnDuration("casterTurn", "both").expiry, "turnEnd"); assert.equal(turnDuration("casterTurn", null).expiry, "sourceEnd");
  assert.deepEqual(turnDuration("bearerEnd", null, false), { value: 1, units: "rounds", expiry: "targetEnd" }, "without a combat a turn is 6 seconds");
  assert.equal(turnDuration("whenever"), null);
});

test("A sheet copied before 3.66 is read by its special duration, and a long effect keeps its rounds", () => {
  const old = (specialDuration, duration) => untilOf({ flags: { dae: { specialDuration } }, duration });
  assert.equal(old(["1Attack", "turnStartSource"], { rounds: 1 }), "casterStart"); assert.equal(old(["turnEnd"], { value: 2, units: "rounds" }), "bearerEnd");
  assert.equal(old(["turnEnd"], { rounds: 10 }), null); assert.equal(old(["1Attack"], { rounds: 1 }), null);
  assert.equal(untilOf({ duration: { value: 1, units: "rounds", expiry: "targetEnd" } }), "bearerEnd", "DAE already turned it into an event"); assert.equal(untilOf({ duration: { value: 1, units: "minutes", expiry: "targetEnd" } }), null);
  assert.deepEqual(otherEvents(["1Attack", "turnEnd", "isSave"]), ["1Attack", "isSave"]);
});

test("What is left is counted in the unit of the effect, and an effect that waits for its event still runs", () => {
  assert.equal(secondsLeft({ remaining: 7, units: "rounds" }), 42); assert.equal(secondsLeft({ remaining: 30, units: "seconds" }), 30); assert.equal(secondsLeft({ remaining: 2, units: "minutes" }), 120);
  assert.equal(secondsLeft({ remaining: 7, units: "rounds", secondsRemaining: 40 }), 40); assert.equal(secondsLeft({}), null); assert.equal(secondsLeft({ remaining: 12 }), 12);
  assert.ok(stillRuns({ remaining: 0, expiry: "turnEnd" })); assert.ok(!stillRuns({ remaining: 0 })); assert.ok(!stillRuns({ remaining: 5, expired: true })); assert.ok(stillRuns(undefined));
});

test("Every effect that ends with a turn says with which one", () => {
  const TURN = ["turnStart", "turnEnd", "turnStartSource", "turnEndSource"];
  for (const { e, name } of effects) {
    const special = (e.flags?.dae?.specialDuration ?? []).filter((s) => TURN.includes(s)), until = e.flags?.jjk5e?.until;
    if (special.length || until) { assert.ok(TURN_ENDS.includes(until), name); assert.equal(special.length, 1, `${name}: Foundry 13 needs it`); assert.ok(!(e.duration?.rounds > 2), name); }
  }
  assert.ok(effects.filter(({ e }) => e.flags?.jjk5e?.until).length >= 155);
  for (const [item, name, until] of [["Resonance", "Minor", "bearerEnd"], ["Poisoner", "Poisoned", "casterEnd"], ["Golden Hour", "Time Stop", "turn"], ["Light Manipulation", "Blinded (Light Manipulation)", "casterTurn"], ["Beguiling Tactics", "Stunned", "bearerEnd"], ["Wu Gong", "Stunned", "bearerStart"],
    ["Peripheral Vision", "Immobilized", "casterStart"], ["Rot Techniques", "Blood Spit", "bearerTurn"], ["Chanting", "Chanting", "bearerEnd"]]) assert.equal(find(item, name).flags.jjk5e.until, until, item);
});

test("What the manual gives no end to has none", () => {
  for (const [item, name] of [["Ice Creation", "Restrained"], ["Claws Modifications", "Bleeding"], ["Forests of Disaster", "Restrained"], ["1000 Needles", "Restrained"], ["Domain Expansion: White Abyss", "Restrained"], ["Power of Words", "Twisted arm"], ["Power of Words", "Die"], ["Water Defensive Ring", "Water"], ["Ground Control", "Prone"], ["Seance", "Possessed"]])
    assert.deepEqual(find(item, name).duration, {}, `${item} > ${name}`);
  assert.equal(find("Self Distortion", "Distorting Disguise").flags.jjk5e.durationCEModHours, true, "hours equal to the CE modifier");
});

const MODES = [[true, false], [true, true], [false, false]];
test("In combat each end comes at its turn: 40 cases with who acts first and on whose turn it begins", { skip }, () => {
  const LAST = { turn: ["1e", "2a", "1a", "1e"], bearerTurn: ["2a", "2a", "1a", "1e"], casterTurn: ["1e", "2e", "2e", "1e"], bearerStart: ["1e", "2e", "2e", "2a"], bearerEnd: ["2a", "3a", "2a", "2e"], casterStart: ["2a", "2a", "1a", "2a"], casterEnd: ["2e", "2e", "2e", "2e"], old: ["2a", "3a", "2a", "2e"], one: ["2a", "2e", "2e", "2a"], minute: ["11a", "11e", "11e", "11a"] };
  for (const [midi, player] of MODES) {
    const out = run(`const [a, e] = kit("Shrine", [], { level: 10 }), res = {};
      const until = async (order, from, d, on) => { const c = await w.startCombat(...order), at = () => c.round + (c.combatant.actor === a ? "a" : "e"), there = () => on.effects.find(y => y.name === "T"); while (c.combatant.actor !== from) await c.next();
        await on.createEmbeddedDocuments("ActiveEffect", [{ name: "T", origin: a.uuid, duration: { rounds: d.rounds }, flags: { jjk5e: d.until ? { until: d.until } : {}, dae: { specialDuration: d.special ? [d.special] : [] } } }]); let n = 0; while (there() && !there().duration.expired && n++ < 30) { await c.next(); await calm(3); } const end = at(); if (there()) await there().delete(); await c.end(); return end; };
      for (const [k, d] of Object.entries({ turn: ["turnEnd", 1], bearerTurn: ["turnEnd", 1], casterTurn: ["turnEndSource", 1], bearerStart: ["turnStart", 1], bearerEnd: ["turnEnd", 2], casterStart: ["turnStartSource", 1], casterEnd: ["turnEndSource", 2], old: ["turnEnd", 2], one: [null, 1], minute: [null, 10] })) { const x = { special: d[0], rounds: d[1], until: /old|one|minute/.test(k) ? null : k }; res[k] = [await until([a, e], a, x, e), await until([a, e], e, x, e), await until([e, a], e, x, e), await until([a, e], a, x, a)]; } return res;`, midi, player);
    assert.deepEqual(out, LAST, `${midi} ${player}`);
  }
});

test("Overload stuns until the end of its next turn, and Slow Dance until your next turn begins", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`const res = {}; for (const [item, name, fx] of [["Slow Dance", "Action (2", "Stunned (Slow Dance)"]]) { const [a, e] = kit(null, docs("techniques").filter(d => d.name === item), { level: 11 }), c = await w.startCombat(a, e), act1 = act(a, item, name); const src = a.items.find(i => i.name === item).effects.find(x => x.name === fx).toObject(); delete src._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...src, transfer: false, origin: act1.item.uuid }]); await calm(); const on = () => names(e).includes(fx); res.start = on(); await c.next(); await calm(); res.its = on(); await c.next(); await calm(); res.mine = on(); await c.end(); }
      { const [a, e] = kit(null, docs("techniques").filter(d => d.name === "Overload"), { level: 11 }), c = await w.startCombat(a, e), fx = "Stunned (Overload)", src = a.items.find(i => i.name === "Overload").effects.find(x => x.name === fx).toObject(); delete src._id; await e.createEmbeddedDocuments("ActiveEffect", [{ ...src, transfer: false, origin: a.items.find(i => i.name === "Overload").uuid }]); await calm(); const on = () => names(e).includes(fx); await c.next(); await calm(); res.acts = on(); await c.next(); await calm(); res.after = on(); } return res;`, midi, player);
    assert.deepEqual(out, { start: true, its: true, mine: false, acts: true, after: false }, `${midi} ${player}`);
  }
});

test("The Zone keeps the rounds it had left, and one minute is ten rounds", { skip }, () => {
  const out = run(`const [a, e] = kit("Shrine", [], { level: 10 }), get = w.game.settings.get.bind(w.game.settings); w.game.settings.get = (n, k) => (k === "zoneRefresh" ? false : get(n, k)); const c = await w.startCombat(a, e), zone = () => a.effects.find(x => x.flags.jjk5e?.kind === "zone"), left = () => { const d = zone()?.duration; return d ? d.remaining : null; };
    await api.addBreakthrough(a, 1, "Black Flash", { kind: "blackFlash" }); await calm(20); const res = { first: left() }; for (let i = 0; i < 6; i++) { await c.next(); await calm(3); } res.later = left(); await api.addBreakthrough(a, 1, "Black Flash", { kind: "blackFlash" }); await calm(20); res.again = left(); return res;`);
  assert.deepEqual(out, { first: 10, later: 7, again: 7 });
});
