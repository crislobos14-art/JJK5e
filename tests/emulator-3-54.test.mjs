// 3.54: undoing in any order, once, and in parts; buttons that work once; what is left when something ends out of order.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hpRedo, hpReplay } from "../scripts/jjk5e-rewind.mjs";
import { cardKey } from "../scripts/jjk5e-cards.mjs";
import { heldByConcentration, lostSource } from "../scripts/jjk5e-leftovers.mjs";
import { run, skip } from "./harness/scene.mjs";

const hp = (value, temp = 0, tempmax = 0) => ({ value, temp, tempmax });
const TOOLS = `const blow = async (x, n, c, type = "slashing") => { await x.applyDamage([{ value: n, type }], c ? { originatingMessage: c } : {}); await calm(); };
  const strike = async (sw, target, natural, dmg) => { w.foundryExtra.target(target); dice(natural, dmg); await use(sw); };\n`;

test("Undoing one change makes the later ones happen again", () => {
  const e = (id, at, before, after, more = {}) => ({ id, at, max: 100, before, after, ...more });
  // 20 of damage, healed to the maximum, 40 of damage: without the first hit the healing had nothing to heal.
  const log = [e("a", 1, hp(100), hp(80), { amount: 20 }), e("b", 2, hp(80), hp(100), { amount: -30 }), e("c", 3, hp(100), hp(60), { amount: 40 })];
  assert.deepEqual(hpReplay(log, hp(60), new Set(["a"])).hp, hp(60));
  assert.deepEqual(hpReplay(log, hp(60), new Set(["b"])).hp, hp(40));
  // What nobody logged since stays on top.
  assert.deepEqual(hpReplay(log, hp(55), new Set(["b"])).hp, hp(35));
  // The damage that 0 hit points hid counts when the first hit goes away.
  const low = [e("a", 1, hp(15), hp(0), { amount: 20 }), e("b", 2, hp(0), hp(0), { amount: 10 })];
  assert.deepEqual(hpReplay(low, hp(0), new Set(["a"])).hp, hp(5));
  // Temporary hit points do not add up.
  const temp = [e("a", 1, hp(50, 5), hp(50, 0), { amount: 5 }), e("b", 2, hp(50, 0), hp(50, 10))];
  assert.deepEqual(hpReplay(temp, hp(50, 10), new Set(["a"])).hp, hp(50, 10));
  // After a long rest nothing from before matters.
  const rest = [e("a", 1, hp(40), hp(60), { amount: -20 }), e("b", 2, hp(60), hp(100), { set: true })];
  assert.deepEqual(hpReplay(rest, hp(100), new Set(["a"])).hp, hp(100));
  assert.deepEqual(hpRedo(hp(30), { amount: 12, max: 100, before: hp(9), after: hp(0) }), hp(18));
});

test("Names of claims, effects of a concentration and effects without their source", () => {
  assert.equal(cardKey("redamage.1 x"), "redamage_1_x");
  const item = { effects: new Map([["e1", { name: "Hidden" }], ["e2", { name: "Shield" }]]) }, activity = { item, effects: [{ _id: "e1" }] };
  const on = [{ id: "a", name: "Hidden", origin: "Actor.x.Item.y" }, { id: "b", name: "Shield", origin: "Actor.x.Item.y" }, { id: "c", name: "Hidden", origin: "Actor.x.Item.z" }, { id: "d", name: "Hidden", origin: "Actor.x.Item.y.ActiveEffect.e1" }];
  assert.deepEqual(heldByConcentration(on, "Actor.x.Item.y", activity).map((e) => e.id), ["a", "d"]);
  const find = (uuid) => (uuid === "Actor.here" ? {} : null);
  assert.deepEqual([{ origin: "Actor.here.Item.gone" }, { origin: "Actor.gone.Item.x" }, { origin: "Compendium.jjk5e.x" }, {}].map((e) => lostSource(e, find)), [false, true, false, false]);
});

for (const [label, midi] of [["Midi", true], ["no Midi", false]]) test(`A use undone late, twice, after its own button and after a rest (${label})`, { skip }, () => {
  const out = run(TOOLS + `const res = {}; const [a, e] = kit("Shrine", undefined, { level: 9 }), tech = act(a, "Dismantle", ""), pool = a.items.find(i => i.flags?.jjk5e?.cePool);
  const cast = async () => { await later(30000); await use(tech); await e.update({ "system.attributes.hp.value": 100, "system.attributes.hp.max": 100 }); return cards(a).at(-1); };
  { const sw = await arm(a); await strike(sw, e, 1, 1); const c = cards(a).at(-1); await later(25000); await e.update({ "system.attributes.hp.max": 100, "system.attributes.hp.value": 15 }); await blow(e, 20, c); await later(25000); await blow(e, 10); res.low = [hp(e)]; await undo(c, sure(c).filter(k => k.startsWith("hp"))); res.low.push(hp(e)); }
  await pool.update({ "system.uses.spent": 100 });
  { const c = await cast(), k = sure(c).filter(x => x.startsWith("ce")), was = ceOf(a).value; const both = await Promise.all([api.rewind.apply(c.id, k), api.rewind.apply(c.id, k)]); await calm(); res.twice = [ceOf(a).value - was, both.sort()]; }
  { const c = await cast(), was = ceOf(a).value; await later(60000); await api.undoLastCE(a); await calm(); const one = ceOf(a).value - was; res.button = [one, sure(c).filter(x => x.startsWith("ce")).length]; }
  { const c = await cast(); await later(40000); await a.longRest({ dialog: false, chat: false }); await calm(20); res.rest = [ceOf(a).value, sure(c).filter(x => x.startsWith("ce") || x.startsWith("receipt")).length]; }
  return res;`, midi);
  assert.deepEqual(out, { low: [0, 5], twice: [1, [false, true]], button: [1, 0], rest: [500, 0] });
});

test("What cannot be taken back stays in the record, and the rest does not come back twice", { skip }, () => {
  const out = run(TOOLS + `const res = {}; const [a, e] = kit("Shrine", undefined, { level: 9 }), sw = await arm(a); await use(sw); await calm(); const c = cards(a).at(-1);
  const [fx] = await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Curse", origin: sw.item.uuid }]); await calm(); const h0 = hp(e); await blow(e, 7, c);
  const live = e.effects.get(fx.id), real = live.delete; live.delete = async () => { throw new Error("no permission"); };
  const first = await undo(c); const h1 = hp(e); res.first = [first, h1 >= h0, api.rewind.lines(c.id).map(l => l.key.split(":")[0]), !!w.game.messages.get(c.id).flags.jjk5e.undone, [...w.game.messages].at(-1).content.includes("data-jjk5e-rewind")];
  live.delete = real; w.errors.length = 0; res.second = [await undo(c), hp(e) === h1, names(e), !!w.game.messages.get(c.id).flags.jjk5e.undone, api.rewind.lines(c.id)]; return res;`, true, false, { expect: /no permission/ });
  assert.deepEqual(out, { first: [false, true, ["fx"], false, true], second: [true, true, [], true, null] });
});

test("A repeated attack with other damage in between, and undoing it together with its answer", { skip }, () => {
  const out = run(TOOLS + `const res = {};
  { const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(e); await strike(sw, a, 15, 8); const c = cards(e).at(-1), at = [hp(a)]; await later(4000); await blow(a, 15); dice(2); await use(act(a, "Reversion", "Reversion (1 CE)")); at.push(hp(a)); const r = cards(a).at(-1); await blow(a, 10); at.push(hp(a)); await undo(r); at.push(hp(a)); await undo(c); at.push(hp(a)); res.chain = at; }
  { const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(e); await a.update({ "system.attributes.hp.value": 12 }); await strike(sw, a, 15, 8); const at = [hp(a)]; await later(4000); await blow(a, 30); dice(2); await use(act(a, "Reversion", "Reversion (1 CE)")); at.push(hp(a)); res.low = at; }
  { const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(e), ce = ceOf(a).value; await strike(sw, a, 15, 8); const c = cards(e).at(-1); dice(2); await use(act(a, "Reversion", "Reversion (1 CE)")); const reply = api.rewind.lines(c.id).filter(l => l.key.startsWith("reply")); await undo(c, [...sure(c), ...reply.map(l => l.key)]); res.both = [hp(a), ceOf(a).value - ce, reply.map(l => l.sure), cards(a).map(m => !!m.flags.jjk5e.undone)]; }
  return res;`);
  assert.deepEqual(out, { chain: [142, 135, 125, 117, 125], low: [4, 0], both: [150, 0, [false], [true]] });
});

test("A button of the chat works once: two clicks at the same moment, after a redraw and after its attack was undone", { skip }, () => {
  const out = run(TOOLS + `const res = {}; const draw = (m, sel) => { const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); return box.querySelector("[" + sel + "]"); };
  const card = (sel) => [...w.game.messages].filter(m => (m.content ?? "").includes(sel)).at(-1);
  { const [a, e] = kit(null, ["Uncanny Endurance", "Defensive Duelist"], { level: 9 }), sw = await arm(e); await a.update({ "system.attributes.hp.value": 90 }); await strike(sw, a, 15, 8); const h = hp(a), m = card("data-jjk5e-dmgreact"), one = draw(m, "data-jjk5e-dmgreact"), two = draw(m, "data-jjk5e-dmgreact"); dice(3, 3, 3, 3); one.click(); two.click(); await calm(16); res.react = [h, hp(a) - h > 0, hp(a) <= 90, draw(m, "data-jjk5e-dmgreact").disabled]; }
  { const [a, e] = kit(null, ["Uncanny Endurance", "Defensive Duelist"], { level: 9 }), sw = await arm(e); await strike(sw, a, 15, 8); const c = cards(e).at(-1), m = card("data-jjk5e-dmgreact"); await undo(c); await a.update({ "system.attributes.hp.value": 90 }); draw(m, "data-jjk5e-dmgreact").click(); await calm(16); res.stale = hp(a); }
  { const [a, e] = kit("Retrograde", undefined, { level: 6 }), sw = await arm(a); await strike(sw, e, 3, 8); const h = hp(e); dice(19); await use(act(a, "Reversion", "Reversion (1 CE)")); const m = card("data-jjk5e-redamage"); const one = draw(m, "data-jjk5e-redamage"), two = draw(m, "data-jjk5e-redamage"); dice(5, 5); one.click(); two.click(); await calm(16); const lost = h - hp(e), third = draw(m, "data-jjk5e-redamage"); res.again = [lost > 0 && lost < 12, third.disabled]; }
  return res;`);
  assert.deepEqual(out, { react: [82, true, true, true], stale: 90, again: [true, true] });
});

test("Leftovers: the domain of a deleted caster, effects of an ended concentration, and what the inspector lists", { skip }, () => {
  for (const midi of [true, false]) {
    const out = run(`const res = {}, wait = () => new Promise(r => setTimeout(r, 350)), regs = () => [...w.foundryExtra.scene.regions.values()].map(r => r.name);
    { const [a] = kit("Shrine", undefined, { level: 12 }); await use(act(a, "Domain Expansion: Malevolent Shrine", "Expand")); res.open = regs(); w.game.actors.delete(a.id); w.Hooks.callAll("deleteActor", a, {}, w.game.user.id); await calm(20); res.gone = regs(); }
    { const [a, e] = kit(null, ["Cloak of Invisibility"], { level: 12 }); await use(act(a, "Cloak of Invisibility", "Action")); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Mine", origin: a.uuid }]); res.on = names(a).length; await a.endConcentration(); await wait(); await calm(); res.off = names(a); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Old mark", origin: "Actor.zzzzzzzzzzzzzzzz.Item.zzzzzzzzzzzzzzzz", flags: { jjk5e: { kind: "x" } } }]); }
    await w.foundryExtra.scene.createEmbeddedDocuments("Region", [{ name: "Old zone", shapes: [], flags: { jjk5e: { domain: "Actor.zzzzzzzzzzzzzzzz", openingId: "o" } } }]);
    const rows = () => api.leftovers.scan().map(x => [x.kind, x.name, x.safe]); res.scan = rows(); res.fixed = [await api.leftovers.repair(), await api.leftovers.repair(), rows()]; return res;`, midi);
    assert.deepEqual(out, { open: ["Domain: Tester"], gone: [], on: 4, off: ["Mine"], scan: [["zone", "Old zone", true], ["effect", "Old mark", false]], fixed: [1, 0, [["effect", "Old mark", false]]] });
  }
});
