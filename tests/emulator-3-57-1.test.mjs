// 3.57.1: what a hit comes from when Midi-QOL calculates it (only its card is named, and another client applies a copy), and Chanting.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const HELP = `const api = w.game.modules.get("jjk5e").api, ce = x => ceOf(x).value;
  /** The options of processDamageRoll (Midi-QOL, utils.ts) for a card. */
  const midi = (card, target, by) => ({ invertHealing: true, multiplier: 1, ignore: Object.fromEntries(["immunity", "resistance", "vulnerability", "modification", "absorption"].map(k => [k, new Set()])), midi: { isHit: true, isCritical: false, sourceActorUuid: by.uuid, itemCardUuid: card.uuid, targetUuid: tokenOf(target).uuid } });
  const lastCard = () => [...w.game.messages].filter(m => m.flags?.jjk5e?.use || m.type === "usage").at(-1);`;
const go = (body, midi = true, player = false) => run(`${HELP}\n${body}`, midi, player);

test("Midi-QOL: the calculation finds the activity of the card, and nothing more travels in the options", { skip }, () => {
  const out = go(`const [a, e] = kit("Shrine", []); const x = [...a.items].flatMap(i => [...(i.system.activities ?? [])].map(z => z?.[1] ?? z)).find(z => z.type === "attack" || z.type === "save"); w.foundryExtra.target(e); await use(x); await calm();
    const card = lastCard(), o = midi(card, e, a); let seen = null; w.Hooks.on("dnd5e.calculateDamage", (_t, _d, opts) => { if (opts === o) seen = opts.originatingMessage?.getAssociatedActivity?.()?.id; });
    e.calculateDamage([{ value: 10, type: "slashing", properties: new Set() }], o);
    const none = { midi: { sourceActorUuid: a.uuid } }; e.calculateDamage([{ value: 10, type: "slashing", properties: new Set() }], none);
    return { found: seen === x.id, travels: "originatingMessage" in JSON.parse(JSON.stringify(o)), listed: Object.keys(o).includes("originatingMessage"), none: "originatingMessage" in none };`);
  assert.deepEqual(out, { found: true, travels: false, listed: false, none: false });
});

test("Killer Pain is added once to a hit, also when Midi-QOL calculates each kind of damage on its own", { skip }, () => {
  const out = go(`const [a, e] = kit("Pain Killer", []); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Killer Pain", flags: { jjk5e: { killerPain: true } } }]); await calm();
    const sum = (...parts) => e.calculateDamage(parts.map(([value, midiCategory]) => ({ value, type: "fire", properties: new Set(), ...(midiCategory ? { midiCategory } : {}) })), {}).reduce((n, d) => n + d.value, 0);
    return [sum([10]), sum([10, "defaultDamage"], [4, "bonusDamage"]), sum([10, "defaultDamage"]) + sum([4, "bonusDamage"]) + sum([3, "otherDamage"])];`);
  assert.deepEqual(out, [15, 19, 22]);
});

test("Take the Hit is used up by the client that applies the damage, which only has a copy of the options", { skip }, () => {
  const out = go(`const [a, e] = kit("Shrine", []); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Take the Hit", flags: { jjk5e: { kind: "takeHit" } } }]); await calm();
    const o = { midi: { sourceActorUuid: a.uuid } }, n = e.calculateDamage([{ value: 10, type: "fire", properties: new Set() }], o).amount, copy = JSON.parse(JSON.stringify(o));
    e.calculateDamage([], {}); const mine = copy.jjkOptional?.length;
    const text = () => [...w.game.messages].length, was = text(); w.Hooks.callAll("dnd5e.applyDamage", e, n, copy); await calm();
    return { n, mine, left: [...e.effects].filter(x => x.flags.jjk5e?.kind === "takeHit").length, told: text() - was, again: copy.jjkOptional.length };`);
  assert.deepEqual(out, { n: 20, mine: 1, left: 0, told: 1, again: 0 });
});

test("Inverse: what the hit was before it is kept for Maximum: Antithesis when another client applies it", { skip }, () => {
  const out = go(`const [a, e] = kit("Inverse", ["Maximum: Antithesis"], { level: 11, hp: 500 }); const inv = [...a.items.find(i => i.name === "Inversion").system.activities.values()][0]; await use(inv); await calm(8);
    const o = { midi: { sourceActorUuid: e.uuid } }, n = a.calculateDamage([{ value: 10, type: "fire", properties: new Set() }], o).amount; w.Hooks.callAll("dnd5e.applyDamage", a, n, JSON.parse(JSON.stringify(o))); await calm();
    const kept = a.flags.jjk5e.lastInverted; return { more: n > 10, original: kept?.original, taken: kept?.taken === n };`);
  assert.deepEqual(out, { more: true, original: 10, taken: true });
});

for (const midi of [true, false]) test(`Chanting helps one use only, and a technique with its own concentration wastes nothing (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const chant = docs("feats").concat(docs("class-features")).find(d => d.flags?.jjk5e?.chant)?.name; const [a, e] = kit("Shrine", [chant], { level: 12 }); e.system.traits.dr.value.add ? e.system.traits.dr.value.add("slashing") : e.system.traits.dr.value.push("slashing");
    const [it] = await a.createEmbeddedDocuments("Item", [{ name: "Cut", type: "feat", flags: { jjk5e: { technique: "Shrine", ceCosts: { cutcutcutcutcut1: 4, holdholdholdhol1: 3 } } }, system: { activities: {
      cutcutcutcutcut1: { _id: "cutcutcutcutcut1", type: "attack", name: "Cut", activation: { type: "action" }, attack: { ability: "", type: { value: "ranged", classification: "spell" } }, damage: { parts: [{ number: 1, denomination: 6, bonus: "", types: ["slashing"], custom: { enabled: false, formula: "" }, scaling: {} }] }, target: { affects: { type: "creature", count: "1" } } },
      holdholdholdhol1: { _id: "holdholdholdhol1", type: "utility", name: "Hold", activation: { type: "action" }, duration: { value: "1", units: "minute", concentration: true } } } } }]);
    const cut = () => a.items.get(it.id).system.activities.get("cutcutcutcutcut1"), hold = () => a.items.get(it.id).system.activities.get("holdholdholdhol1"), say = [...a.items.find(i => i.name === chant).system.activities.values()][0];
    const recite = async id => { await say.use({ jjkChant: { what: it.id + "." + id, option: "duration" } }, { configure: false }, {}); await calm(10); };
    const hit = async (...d20) => { const was = hp(e); w.foundryExtra.target(e); dice(...d20, 4, 4, 4); await use(cut()); await calm(8); if (!${midi}) { const card = lastCard(); await e.applyDamage([{ value: 8, type: "slashing", properties: new Set() }], { originatingMessage: card }); await calm(); } w.dice.length = 0; return was - hp(e); };
    const plain = await hit(15); await recite("cutcutcutcutcut1"); const first = await hit(15, 15), second = await hit(15);
    await recite("holdholdholdhol1"); const was = ce(a); await use(hold()); await calm(15); const spent = was - ce(a);
    await recite("holdholdholdhol1"); const before = ce(a); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => x.statuses?.has?.("concentrating")).map(x => x.id)); await calm(15);
    return { plain, first, second, spent, wasted: before - ce(a) };`, midi);
  assert.deepEqual(out, midi ? { plain: 2, first: 8, second: 2, spent: 3, wasted: 3 } : { plain: 4, first: 8, second: 4, spent: 3, wasted: 3 });
});

test("Linked Suffering splits a hit of Midi-QOL, whole or by kind of damage", { skip }, () => {
  const out = go(`const [a, e] = kit("Fate", []); const t = addTarget(w, { name: "Third", hp: 900 }); w.foundryExtra.placeToken(t, { x: 1000, y: 1100, disposition: -1 });
    const mk = async (x, y) => x.createEmbeddedDocuments("ActiveEffect", [{ name: "Linked Suffering", flags: { jjk5e: { fate: "suffering", fateLink: { id: "one", others: [y.uuid], feet: 30 } } } }]); await mk(e, t); await mk(t, e); await calm();
    const o = { midi: { itemCardUuid: "ChatMessage.none", sourceActorUuid: a.uuid } }, part = (value, midiCategory) => [{ value, type: "fire", properties: new Set(), midiCategory }];
    const one = e.calculateDamage(part(20, "defaultDamage"), o).amount, more = e.calculateDamage(part(6, "bonusDamage"), { midi: { ...o.midi } }).amount; const was = [hp(e), hp(t)];
    const copy = JSON.parse(JSON.stringify(o)); w.Hooks.callAll("dnd5e.applyDamage", e, one + more, copy); await calm(12); return { one, more, other: was[1] - hp(t) };`);
  assert.deepEqual(out, { one: 10, more: 3, other: 13 });
});
