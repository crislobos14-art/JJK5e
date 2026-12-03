// 2.26: character creation and table tools.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import * as C from "../scripts/jjk5e-character-tools.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
async function setup(extra = {}) {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Yuji", system: { details: { level: 3 }, abilities: { str: { value: 15 }, wis: { value: 14 } }, attributes: { hp: { value: 20, max: 20 } } },
    items: [POOL, { name: "Warrior", type: "class", system: { levels: 3 } }], ...extra });
  return { env, actor, J: env.jjk };
}
const value = (J, actor) => J.poolValue(J.findPool(actor));

/* ---- pure ---- */
test("archetypes: standard array, legal CE abilities, existing classes", () => {
  for (const a of C.ARCHETYPES) {
    assert.deepEqual(Object.values(a.abilities).sort((x, y) => y - x), [15, 14, 13, 12, 10, 8], a.id);
    assert.ok([null, "wis", "cha"].includes(a.ceAbility), a.id);
  }
  assert.equal(C.archetypeAbilityUpdate(C.archetype("warrior"))["system.abilities.str.value"], 15);
  assert.equal(C.archetype("nope"), null);
  assert.equal(C.levelsToAdd(3, 10), 7);
  assert.equal(C.levelsToAdd(5, 3), 0);
  assert.equal(C.levelsToAdd(1, 99), 19);
});

test("technique preview groups by level with CE costs", () => {
  const rows = C.techniquePreview([
    { name: "Blast", type: "spell", flags: { jjk5e: { technique: "Cannon", level: 1, ceCosts: { a: 2, b: 4 } } } },
    { name: "Split", type: "feat", flags: { jjk5e: { technique: "Cannon", level: 3 } } },
    { name: "Other", type: "spell", flags: { jjk5e: { technique: "Else", level: 1 } } },
    { name: "Rev", type: "spell", flags: { jjk5e: { technique: "Cannon", reversal: true, reversalLevel: 6, ceCosts: { a: 3 } } } }
  ], "Cannon");
  assert.deepEqual(rows, [{ level: 1, items: [{ name: "Blast", type: "spell", ce: "2–4" }] },
    { level: 3, items: [{ name: "Split", type: "feat", ce: "" }] }, { level: 6, items: [{ name: "Rev", type: "spell", ce: "3" }] }]);
});

test("review finds missing pieces, duplicates and features above level", () => {
  const ids = (s) => C.reviewCharacter(s).map((p) => p.id);
  assert.deepEqual(ids({ type: "character", classes: [] , abilities: {} }), ["noClass", "defaultAbilities"]);
  const base = { type: "character", level: 3, classes: [{ name: "Warrior", levels: 3 }], technique: "Cannon", ceAbility: "wis", hasPool: true,
    poolMax: 5, abilities: { str: 15 }, hpMax: 20, items: [] };
  assert.deepEqual(ids(base), []);
  assert.deepEqual(ids({ ...base, technique: null, ceAbility: null, hasPool: false }), ["noTechnique", "noCEAbility", "noPool"]);
  assert.deepEqual(ids({ ...base, heavenly: true, technique: null, hasPool: false }), []);
  assert.deepEqual(ids({ ...base, items: [{ name: "Blast", type: "spell" }, { name: "Blast", type: "spell" },
    { name: "Late", type: "feat", technique: "Cannon", level: 6 }, { name: "Foreign", type: "feat", technique: "Else", level: 1 }] }),
    ["duplicate", "techniqueAhead", "otherTechnique"]);
  assert.deepEqual(ids({ ...base, expectedCE: 7 }), ["ceMismatch"]);
});

test("sorcerer extras, multiattack result, reference search, undo validity", () => {
  assert.deepEqual(C.sorcererExtras("special", 18), { attacks: 4, breakthroughs: 4, rct: true, techniqueLevel: 18 });
  assert.deepEqual(C.sorcererExtras(4, 1), { attacks: 1, breakthroughs: 0, rct: false, techniqueLevel: 1 });
  const r = C.multiattackResult([{ total: 15, natural: 10, damage: 7 }, { total: 9, natural: 20, damage: 12 }, { total: 30, natural: 1, damage: 5 }], 14);
  assert.deepEqual([r.hits, r.damage], [2, 19]);
  const pages = [{ name: "Black Flashes", text: "A black flash happens…" }, { name: "Domain Basics", text: "black walls" }, { name: "Vows", text: "nothing" }];
  assert.deepEqual(C.searchReference(pages, "black").map((p) => p.name), ["Black Flashes", "Domain Basics"]);
  assert.deepEqual(C.searchReference(pages, "DOMÁIN").map((p) => p.name), ["Domain Basics"], "accents and case ignored");
  assert.match(C.referenceExcerpt("<p>x ".repeat(100) + "black flash</p>", "black"), /^….*black flash$/);
  assert.equal(C.canUndo({ before: 10, after: 7 }, 7), true);
  assert.equal(C.canUndo({ before: 10, after: 7 }, 6), false);
  assert.equal(C.canUndo(null, 7), false);
});

/* ---- runtime ---- */
test("undo CE restores the value once; a later change blocks it", async () => {
  const { env, actor, J } = await setup();
  await J.spendCE(actor, 5, "Blast");
  assert.equal(value(J, actor), 15);
  assert.ok(await J.undoLastCE(actor));
  assert.equal(value(J, actor), 20);
  await J.spendCE(actor, 2, "A");
  await J.spendCE(actor, -1, "B");
  await J.findPool(actor).update({ "system.uses.spent": 10 });
  assert.equal(await J.undoLastCE(actor), false, "value changed outside");
  assert.deepEqual(env.errors, []);
});

test("undo breakthrough reverses the last event (GM) and not twice", async () => {
  const { env, actor, J } = await setup();
  env.game.user.isGM = true;
  await J.addBreakthrough(actor, 2, "test");
  await J.undoLastBreakthrough(actor);
  assert.equal(J.ledgerTotal(J.readLedger(actor.flags.jjk5e)), 0);
});

test("level target hands the whole delta to dnd5e; review returns problems", async () => {
  const { env, actor, J } = await setup();
  const calls = [];
  env.context.dnd5e = { applications: { advancement: { AdvancementManager: { forLevelChange(a, id, d) { calls.push(d); return { steps: [1], render: async () => "r" }; } } } } };
  assert.equal(await J.levelToTarget(actor, 10), "r");
  assert.deepEqual(calls, [7]);
  const problems = J.reviewCharacter(J.reviewSnapshot(actor));
  assert.ok(problems.some((p) => p.id === "noTechnique"));
});

test("archetype on a classless character sets abilities and CE ability", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "New" });
  await env.jjk.applyArchetype(actor, "shikigami");
  assert.equal(actor.system.abilities.cha.value, 15);
  assert.equal(actor.getFlag("jjk5e", "ceAbility"), "cha");
  assert.equal(actor.getFlag("jjk5e", "pointBuyDone"), true);
});

test("group rest runs dnd5e's rest for each player character (GM)", async () => {
  const { env, actor, J } = await setup();
  env.game.user.isGM = true;
  const rests = [];
  actor.hasPlayerOwner = true;
  actor.longRest = async (o) => { rests.push(o); return {}; };
  env.prompts.push("long");
  assert.equal(await J.groupRest(), 1);
  assert.equal(rests[0].dialog, false);
});

test("multiattack rolls every attack against the target's AC and posts one summary", async () => {
  const { env, J } = await setup();
  const npc = env.addActor({ type: "npc", name: "Grunt" });
  const rolls = [{ total: 16, dice: [{ results: [{ result: 12 }] }] }, { total: 8, dice: [{ results: [{ result: 4 }] }] }, { total: 25, dice: [{ results: [{ result: 20 }] }] }];
  let i = 0;
  const act = { type: "attack", rollAttack: async () => [rolls[i++]], rollDamage: async (c) => [{ total: c.isCritical ? 14 : 6 }] };
  const [claw] = await npc.createEmbeddedDocuments("Item", [{ name: "Claw", type: "weapon" }]);
  claw.system.activities = { a: act };
  const feature = { name: "Multiattack", flags: { jjk5e: { multiattack: { count: 3, itemId: claw.id } } } };
  env.game.user.targets = new Set([{ name: "Foe", actor: { system: { attributes: { ac: { value: 15 } } } } }]);
  const res = await J.rollMultiattack(npc, feature);
  assert.equal(res.hits, 2);
  assert.equal(res.damage, 20);
  assert.match(String(env.chat.at(-1).content ?? ""), /"hits":2,"n":3,"damage":20/);
});

test("2.26.1: a CE card undoes only its own change while it is the latest", async () => {
  const { actor, J } = await setup();
  await J.spendCE(actor, 2, "First");
  const first = J.CE_UNDO.get(actor.uuid).id;
  await J.spendCE(actor, 3, "Second");
  assert.equal(await J.undoLastCE(actor, first), false, "old card");
  assert.equal(value(J, actor), 15);
  assert.ok(await J.undoLastCE(actor, J.CE_UNDO.get(actor.uuid).id));
  assert.equal(value(J, actor), 18);
});

test("2.26.1: undoing breakthroughs twice does not reverse the same event twice", async () => {
  const { env, actor, J } = await setup();
  env.game.user.isGM = true;
  await J.addBreakthrough(actor, 1, "a");
  await J.addBreakthrough(actor, 2, "b");
  await J.undoLastBreakthrough(actor);
  await J.undoLastBreakthrough(actor);
  assert.equal(J.ledgerTotal(J.readLedger(actor.flags.jjk5e)), 0);
  assert.equal(await J.undoLastBreakthrough(actor), false, "nothing left");
});

test("2.26.1: review ignores repeated non-technique features and uses the technique level", async () => {
  const { actor, J } = await setup();
  await actor.createEmbeddedDocuments("Item", [{ name: "Ability Score Improvement", type: "feat" }, { name: "Ability Score Improvement", type: "feat" }]);
  const ids = J.reviewCharacter(J.reviewSnapshot(actor)).map((p) => p.id);
  assert.ok(!ids.includes("duplicate"));
});

test("2.26.1: the chat undo button is removed when it is stale or not mine", async () => {
  const { env, actor, J } = await setup();
  await J.spendCE(actor, 1, "A");
  const rec = J.CE_UNDO.get(actor.uuid);
  const mk = (id) => { const b = { dataset: { jjk5eCeUndo: actor.uuid, undoId: id }, removed: false, remove() { this.removed = true; }, addEventListener() {} }; return b; };
  const fresh = mk(rec.id), stale = mk("old");
  env.Hooks.call("renderChatMessageHTML", {}, { querySelectorAll: (sel) => (sel === "[data-jjk5e-ce-undo]" ? [fresh, stale] : []) });
  assert.equal(fresh.removed, false);
  assert.equal(stale.removed, true);
});
