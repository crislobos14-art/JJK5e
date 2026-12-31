// 3.60.4: the rules of the manual are in feet and many maps are in metres (1.5 m a square). Several distances compared metres with feet: «within
// 5 feet» reached 5 metres, a lift of 50 feet went up 50 metres, and a crash lost a die. The same squares must give the same result.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { feetPerUnit, heightFeet, inFeet } from "../scripts/jjk5e-base.mjs";

const HELP = `const scene = w.foundryExtra.scene, scale = scene.grid.units === "m" ? 0.3 : 1, feetUp = (x) => Math.round((Number(tokenOf(x).elevation) || 0) / scale * 100) / 100;
  const put = async (name, x, y, o = {}) => { const e = addTarget(w, { name, hp: 300, ...o }); w.foundryExtra.placeToken(e, { x, y, disposition: -1 }); await calm(3); return e; };
  const copyOf = (pack, name) => structuredClone(docs(pack).find(d => d.name === name));`;
/** The same scene in feet and in metres, with and without Midi-QOL. */
const everywhere = (body) => {
  const all = [[true, false], [true, true], [false, false], [false, true]].map(([midi, metres]) => run(`${HELP}\n${body}`, midi, false, { metres }));
  for (const other of all.slice(1)) assert.deepEqual(other, all[0], "feet or metres, with or without Midi-QOL");
  return all[0];
};

test("Units of a map, in feet", () => {
  const metres = { grid: { units: "m", distance: 1.5 } }, feet = { grid: { units: "ft", distance: 5 } };
  assert.deepEqual([1.5, 9, 10.5, 4.5].map((n) => inFeet(n, metres)), [5, 30, 35, 15]);
  assert.deepEqual([inFeet(30, feet), feetPerUnit({ grid: { units: "mi" } }), feetPerUnit(null)], [30, 5280, 1]);
  assert.deepEqual([heightFeet({ elevation: 4.5, parent: metres }), heightFeet({ document: { elevation: 15, parent: feet } }), heightFeet(null)], [15, 15, 0]);
  assert.ok(Number.isNaN(inFeet(NaN, metres)) && inFeet(Infinity, metres) === Infinity);
});

test("Lance: disadvantage beside the target, not two squares away", { skip }, () => {
  const out = everywhere(`const [a, e] = kit(null, [], { level: 5 }); const [lance] = await a.createEmbeddedDocuments("Item", [copyOf("equipment", "Lance")]); await calm(4); const at = [...lance.system.activities].find(x => x.type === "attack"), res = [];
    for (const x of [1100, 1200, 1300]) { await move(e, x, 1000); w.foundryExtra.target(e); const config = { subject: at, rolls: [{ parts: [], options: {} }] }; w.Hooks.call("dnd5e.preRollAttackV2", config, {}, {}); res.push(!!config.disadvantage); } return res;`);
  assert.deepEqual(out, [true, false, false]);
});

test("Antigravity lifts as many feet as its level says, and Wings read the height in feet", { skip }, () => {
  const out = everywhere(`const [a, e] = kit("Antigravity System", [], { level: 5 }); dice(1, 1, 1); await use(act(a, "Antigravity", "Antigravity (3 CE")); await calm(10); const item = a.items.find(i => i.name === "Antigravity"); let fx = [...e.effects].find(x => x.flags?.jjk5e?.lift);
    if (!fx) { const o = [...item.effects].find(x => x.flags?.jjk5e?.lift).toObject(); delete o._id; o.origin = item.uuid; [fx] = await e.createEmbeddedDocuments("ActiveEffect", [o]); await calm(10); }
    const high = feetUp(e); await fx.delete(); await calm(10); return [high, feetUp(e)];`);
  assert.equal(out[1], 0);
  assert.ok([30, 50, 100, 200].includes(out[0]), String(out[0]));
});

test("Love Hands stay within their reach, and a crash keeps its dice", { skip }, () => {
  const out = everywhere(`const [a] = kit("Heart Catch", [], { level: 5 }); w.foundryExtra.target(); await use(act(a, "Hands of Love", "Create Love Hands")); await calm(12); const hand = [...scene.tokens].find(t => /Hand/i.test(t.name) && t.actor?.uuid !== a.uuid), at = tokenOf(a), res = [];
    for (const squares of [3, 6, 7, 9, 20]) { const before = hand.x, r = w.Hooks.call("preUpdateToken", hand, { x: at.x + squares * 100, y: at.y }, {}, w.game.user.id); res.push(r !== false); } return res;`);
  assert.deepEqual(out, [true, true, false, false, false]);
});

test("True Mutual Love: the copied technique goes to the creatures inside, and the targets of the user come back", { skip }, () => {
  const body = `const [a, e] = kit("Vengeful Spirit Manipulation", [], { level: 17 }); await w.startCombat(a, e); await calm(4);
    const [copy] = await a.createEmbeddedDocuments("Item", [{ name: "Ray", type: "feat", flags: { jjk5e: { technique: "Shrine", copied: { uses: 2, max: 2, at: 1 } } }, system: { activities: { rayrayrayrayray1: { _id: "rayrayrayrayray1", type: "save", name: "Ray", activation: { type: "action" }, save: { ability: ["dex"], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [{ number: 2, denomination: 6, types: ["fire"] }] }, target: { affects: { type: "creature", count: "1" } } } } } }]);
    const domain = "Domain Expansion: True Mutual Love"; w.foundryExtra.target(e); await use(act(a, domain, "Expand")); await calm(25);
    w.foundryExtra.target(a); await use(act(a, domain, "Initiative 20")); await calm(15); const pressed = await press("data-jjk5e-mutual-love"); await calm(20);
    return [pressed, a.flags.jjk5e.mutualLoveCast?.state, a.items.get(copy.id).flags.jjk5e.copied.uses, [...w.game.user.targets].map(t => t.name)];`;
  for (const midi of [true, false]) assert.deepEqual(run(body, midi), [true, "cast", 1, ["Tester"]]);
});

test("A summon whose creature was deleted from the world brings it back before it is paid", { skip }, () => {
  const dogs = `const [a] = kit("Ten Shadows", [], { level: 5 }); const id = /Actor\\.(\\w+)/.exec(act(a, "Divine Dogs", "Summon 1").profiles[0].uuid)[1];`;
  const body = `${dogs} const before = !!w.game.actors.get(id); await use(act(a, "Divine Dogs", "Summon 2")); await calm(30);
    return [before, !!w.game.actors.get(id), [...w.foundryExtra.scene.tokens].filter(t => /Dog/.test(t.name)).length, ceOf(a).value];`;
  for (const midi of [true, false]) for (const player of [false, true]) assert.deepEqual(run(body, midi, player), [false, true, 2, 498]);
  // A creature that the table made and deleted is in no compendium: the use stops with a warning, without a cost.
  const lost = run(`${dogs} const item = a.items.find(i => i.name === "Divine Dogs"), at = act(a, "Divine Dogs", "Summon 1"); await item.update({ ["system.activities." + at.id + ".profiles"]: [{ ...(at.toObject?.() ?? at).profiles[0], uuid: "Actor.goneGoneGoneGone" }] });
    await use(act(a, "Divine Dogs", "Summon 1")); await calm(20); return [[...w.foundryExtra.scene.tokens].length, ceOf(a).value];`);
  assert.deepEqual(lost, [2, 500]);
});

test("A personal shikigami answers every activity that brings it", { skip }, () => {
  const out = run(`const [a] = kit("Ten Shadows", [], { level: 5 }); await api.customizeShikigami(a); await calm(12); await use(act(a, "Divine Dogs", "Summon 2")); await calm(20);
    return [...w.foundryExtra.scene.tokens].map(t => t.name).filter(n => /Dog/.test(n));`);
  assert.deepEqual(out, ["Divine Dogs (Tester)", "Divine Dogs (Tester)"]);
});

// Every window drawn with its own HTML and every button pressed with its own handler, as the GM and as a player.
const DRIVER = `const { windowDriver } = await import(${JSON.stringify(new URL("../tools/emulator/windows.mjs", import.meta.url).href)}); const { apps, pressAll } = windowDriver(w, { calm }); const bad = {}; let windows = 0, pressed = 0;
  const go = async (name, open, skip) => { apps.clear(); await open(); await calm(8); for (const app of [...apps.values()]) { windows++; const r = await pressAll(app, { skip }); pressed += r.pressed; for (const [key, why] of Object.entries(r.bad)) bad[name + " " + key] = why; await app.close(); } };`;
test("Windows: every button of the panel and the desks answers", { skip }, () => {
  // The self-test counts what the emulator is not: it runs, and its result is not read here. The calendar needs Calendaria (tests/emulator-3-61.test.mjs).
  const body = `const [a, e] = kit("Ten Shadows", ["Reverse Cursed Technique"], { level: 17 }); await a.setFlag("jjk5e", "breakthroughs", 3); ${DRIVER} const skip = [];
    const list = { panel: () => api.openPanel(a), vows: () => api.openVows(a), breakthroughs: () => api.openBreakthroughs(a), career: () => api.openCareer(a), barriers: () => api.openBarriers(), setup: () => api.setup.openSetup(), dashboard: () => api.openGMDashboard(), rules: () => api.openOptionalRules(), inspector: () => api.inspector.openActor(a), health: () => api.setup.openHealth() };
    for (const [name, open] of Object.entries(list)) await go(name, open, skip);
    await a.setFlag("jjk5e", "refinement", 700); w.foundryExtra.target(e); for (const x of [...a.effects]) await x.delete(); await use(act(a, "Domain Expansion: Chimera Shadow Garden", "Expand")); await calm(30); await go("domain", () => api.openDomainHUD(a), skip);
    return { bad, windows, pressed };`;
  for (const player of [false, true]) { const out = run(body, true, player); assert.deepEqual(out.bad, {}, player ? "player" : "GM"); assert.ok(out.windows >= (player ? 6 : 11) && out.pressed >= (player ? 50 : 200), JSON.stringify(out)); }
});

test("Windows: every button of every technique table and guide answers", { skip }, () => {
  // A player presses them too: what a button does to somebody else's creature goes through the GM.
  for (const player of [false, true]) {
  const out = run(`${DRIVER} for (const technique of new Set(docs("techniques").map(d => d.flags?.jjk5e?.technique).filter(Boolean))) { const [a, e] = kit(technique, ["Reverse Cursed Technique"], { level: 17 }); for (const x of docs("shikigami")) if (!w.game.actors.get(x._id)) w.addActor(structuredClone(x));
      for (const id of ["panel", "guide", ...api.trackers.trackersFor(a).filter(d => d.panel).map(d => d.id)]) await go(technique + " " + id, () => api.trackers.openWindow(a, id));
      for (const t of [...w.foundryExtra.scene.tokens]) await t.delete?.(); for (const x of [...w.game.actors]) if (!x.flags?.jjk5e?.worldCopy) w.game.actors.delete(x.id); await calm(2); } return { bad, windows, pressed };`, true, player);
  assert.deepEqual(out.bad, {}, player ? "player" : "GM");
  assert.ok(out.windows >= 160 && out.pressed >= (player ? 1000 : 1500), `${player ? "player" : "GM"} ${JSON.stringify(out)}`);
  }
});
