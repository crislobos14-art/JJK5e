// 3.30: the pure rules behind uses per turn, extra reactions, tool sizes, Durable, Piercer and Shears of Three Fates.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { USE_LIMITS, THROW_CHOICE, EXTRA_REACTIONS, limitSpent, limitAdd, limitKeys, extraReactionRule, toolGuard, throwType, durableHitDie, piercerDie, fateSave, compassStep } from "../scripts/jjk5e-limit-rules.mjs";

const docs = ["techniques", "feats", "class-features", "equipment"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url))).documents);
const byActivity = new Map(docs.flatMap((d) => Object.keys(d.system.activities ?? {}).map((id) => [id, d])));

test("every limited activity exists and its text has a limit per turn or round", () => {
  for (const id of Object.keys(USE_LIMITS).filter((x) => x !== "piercer")) {
    const d = byActivity.get(id);
    assert.ok(d, id);
    assert.match(d.system.description.value.replace(/<[^>]+>/g, " "), /once|twice|per (turn|round)|as part of your (?:turn|action)|as a free action on your turn/i, d.name);
  }
  for (const id of [...THROW_CHOICE.activities, ...EXTRA_REACTIONS.flatMap((r) => r.activities ?? [])]) assert.ok(byActivity.has(id), id);
});
test("limits count per turn, per round, per group and per creature, and drop old entries", () => {
  const now = { turn: "c:1:0", round: "c:r1" }, jin = "ZeEZxJQIvCJbhNXh", kick = "nRz5TtM7pnHLQl3u", weave = "Qf6ypgza9y6wPskF", draw = "LibkVXhrWQuBNhX9", dragon = "wqNmo3B5pwpFvfao";
  assert.deepEqual(limitSpent(jin, "i", {}, null), []);
  assert.equal(limitAdd("unknown", "i", {}, now), null);
  let used = limitAdd(jin, "i", {}, now);
  assert.equal(limitSpent(jin, "i", used, now).length, 1);
  assert.equal(limitSpent(jin, "other", used, now).length, 0);
  assert.equal(limitSpent(jin, "i", used, { turn: "c:1:1", round: "c:r1" }).length, 0);
  used = limitAdd(kick, "m", used, now);
  assert.equal(limitSpent(weave, "m", used, { turn: "c:1:1", round: "c:r1" }).length, 1);
  assert.deepEqual(Object.keys(limitAdd(jin, "i", used, { turn: "c:2:0", round: "c:r2" })), limitKeys(jin, "i"));
  used = limitAdd(draw, "e", {}, now, ["A.1"]);
  assert.deepEqual(limitSpent(draw, "e", used, now, ["A.1", "A.2"]), ["A.1"]);
  used = limitAdd(dragon, "d", {}, now); assert.equal(limitSpent(dragon, "d", used, now).length, 0);
  assert.equal(limitSpent(dragon, "d", limitAdd(dragon, "d", used, now), now).length, 1);
});
test("extra reactions belong to their feature", () => {
  const has = (name) => name === "Boogie Down", flags = { technique: "Boogie Woogie", tokenSwap: { swap: true } };
  assert.equal(extraReactionRule("swap", flags, has).n, 2);
  assert.equal(extraReactionRule("other", flags, has), null);
  assert.equal(extraReactionRule("akoyaBelu1j40XNt", {}, (n) => n === "Tool Mastery").n, 1);
});
test("tool guard follows the size table, Tool Mastery and the tool's own bonuses", () => {
  assert.deepEqual(["tiny", "sm", "med", "lg", "huge"].map((s) => toolGuard(s)), [{ ac: 1, formula: "1d4" }, { ac: 2, formula: "2d4" }, { ac: 3, formula: "2d6" }, { ac: 4, formula: "2d8" }, { ac: 5, formula: "2d10" }]);
  assert.deepEqual(toolGuard("sm", { mastery: true, ac: 2, damage: 3 }), { ac: 5, formula: "3d4 + 3" });
});
test("throws, Hit Dice, Piercer, death saves and directions", () => {
  assert.deepEqual([[true, true], [true, false], [false, true], [false, false]].map(([action, bonus]) => throwType({ action, bonus })), ["ask", "action", "bonus", null]);
  assert.equal(durableHitDie("1d8 + 3", 3), "max(6, 1d8 + 3)"); assert.equal(durableHitDie("1d8", -1), "max(2, 1d8)");
  assert.equal(piercerDie([{ faces: 6, value: 3 }, { faces: 8, value: 1 }]), 1); assert.equal(piercerDie([{ faces: 6, value: 4 }]), null);
  assert.deepEqual(fateSave(null, 10), { success: 1, failure: 0, fails: 0, end: null });
  assert.deepEqual(fateSave({ success: 1, failure: 1 }, 1), { success: 1, failure: 3, fails: 2, end: "death" });
  assert.equal(fateSave({ success: 2, failure: 2 }, 11).end, "free");
  assert.deepEqual(compassStep("nw", 30, 20), { x: -600, y: -600 }); assert.deepEqual(compassStep("e", 10, 20), { x: 200, y: 0 });
});
test("Piercer replaces the lowest die once per turn and keeps the roll's total in step", async () => {
  const { connectLimits } = await import("../scripts/jjk5e-limit-wiring.mjs"), saved = {}, asked = [];
  const actor = { uuid: "Actor.a", isOwner: true, flags: {}, getFlag(_s, k) { return this.flags[k]; }, async setFlag(_s, k, v) { this.flags[k] = v; } };
  const globals = { Hooks: { on() {}, once() {} }, game: { combat: { started: true, id: "c", round: 1, turn: 0 }, user: { targets: [] } },
    foundry: { applications: { api: { DialogV2: { wait: async (o) => { asked.push(o.content); return "yes"; } } } } }, Roll: class { async evaluate() { return { total: 7 }; } } };
  for (const [k, v] of Object.entries(globals)) { saved[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); }
  try {
    const limits = connectLimits({ MODULE_ID: "jjk5e", t: (key, data) => `${key} ${data?.die} ${data?.n}`, setting: () => true, onHook() {}, midiActive: () => false, GM_EXTRA: {}, TECH_ACTIONS: new Set(),
      hasFeatureNamed: (_a, name) => name === "Piercer", reactionCycle: () => 1, liveWard: () => true, reportError(_l, err) { throw err; } });
    const roll = (type, value) => { const die = { faces: 8, results: [{ result: value, active: true }] }; return { options: { type }, dice: [die], _total: value + 3, _evaluateTotal: () => 3 + die.results.filter((r) => r.active).reduce((n, r) => n + r.result, 0) }; };
    const config = { subject: { type: "attack", actor } }, first = roll("piercing", 1), second = roll("piercing", 1);
    assert.equal(await limits.piercer([roll("slashing", 1)], config), false);
    assert.equal(await limits.piercer([roll("piercing", 6)], config), false);
    assert.equal(await limits.piercer([first], config), true);
    assert.equal(first._total, 10); assert.deepEqual(first.dice[0].results.map((r) => r.active), [false, true]);
    assert.equal(await limits.piercer([second], config), false, "only once per turn"); assert.equal(second._total, 4);
    globalThis.game.combat.turn = 1; assert.equal(await limits.piercer([second], config), true);
    assert.equal(asked.length, 2); assert.match(asked[0], /d8 1/);
  } finally { for (const [k, d] of Object.entries(saved)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; }
});
