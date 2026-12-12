// Behaviour tests for the optional rules that only had a code review (2.23.3), against the V.6 "15.2 — Optional Rules".
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
const CLASS5 = { name: "Warrior", type: "class", system: { identifier: "warrior", levels: 5 } };
const envs = [];
test.afterEach(() => { for (const env of envs.splice(0)) assert.deepEqual(env.errors.map((e) => e.stack ?? String(e)), []); });
const plain = (v) => JSON.parse(JSON.stringify(v ?? null));

async function setup(rules = {}, items = [POOL], system = {}) {
  const env = createEnv({ settings: { optionalRules: rules } });
  envs.push(env);
  await env.boot();
  const actor = env.addActor({ name: "Yuta", type: "character", items, system: { abilities: { str: { value: 14, mod: 2 }, wis: { value: 16 }, cha: { value: 10 },
    con: { value: 14, mod: 2 }, int: { value: 12 }, dex: { value: 12 } }, attributes: { prof: 3, hp: { value: 30, max: 30 }, death: { failure: 0 }, exhaustion: 0 }, ...system } });
  return { env, actor, J: env.jjk };
}
const fx = (actor, kind) => actor.effects.find((e) => e.flags?.jjk5e?.kind === kind);

/** A token placeable for flanking: centre in pixels, one disposition. */
const tok = (actor, x, y, disposition = 1) => ({ actor, center: { x, y }, x, y, document: { disposition, uuid: `Tok.${actor.id}` } });

test("Flanking: an ally on the opposite side gives advantage (or +2); same side or an incapacitated ally does not", async () => {
  for (const mode of ["adv", "plus2"]) {
    const { env, actor, J } = await setup({ flanking: mode });
    const ally = env.addActor({ name: "Maki" }), foe = env.addActor({ name: "Curse", type: "npc" });
    const me = tok(actor, 0, 0), target = tok(foe, 100, 0, -1), opposite = tok(ally, 200, 0), sameSide = tok(ally, 0, 50);
    actor.getActiveTokens = () => [me];
    env.context.MidiQOL = { computeDistance: (a, b) => Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) / 20 };
    env.game.user.targets = new Set([target]);
    env.context.canvas = { tokens: { placeables: [me, target, opposite] } };
    const config = { parts: [], rolls: [{ parts: [] }] };
    J.optionalAttack(config, actor, 0);
    if (mode === "adv") assert.equal(config.advantage, true);
    else assert.ok(JSON.stringify(config).includes("2"), "+2 to the attack");
    env.context.canvas = { tokens: { placeables: [me, target, sameSide] } };
    const c2 = { parts: [], rolls: [{ parts: [] }] };
    J.optionalAttack(c2, actor, 0);
    assert.notEqual(c2.advantage, true);
    await ally.update({ "system.attributes.hp.value": 0 });
    env.context.canvas = { tokens: { placeables: [me, target, opposite] } };
    assert.equal(J.isFlanking(actor), false, "an incapacitated ally does not flank");
  }
  const { actor, J } = await setup({});
  const c = { parts: [], rolls: [{ parts: [] }] };
  J.optionalAttack(c, actor, 0);
  assert.notEqual(c.advantage, true, "off by default");
});

test("Clash: uses = proficiency, a melee damage roll is the reduction, long rest restores the uses", async () => {
  const { env, actor, J } = await setup({ weaponClash: true }, [POOL, { name: "Katana", type: "weapon", system: { type: { value: "martialM" },
    damage: { base: { number: 1, denomination: 8 } }, range: { value: 5 } } }]);
  for (let i = 0; i < 3; i++) { env.dice.push(6); await J.weaponClash(actor); }
  // 1d8 (6) + Strength modifier (+2).
  assert.equal(fx(actor, "weaponClash").flags.jjk5e.clashTotal, 8, "the 1d8 melee weapon damage roll + Strength");
  assert.equal(actor.getFlag("jjk5e", "clashUsed"), 3);
  await J.weaponClash(actor);
  assert.equal(actor.getFlag("jjk5e", "clashUsed"), 3, "no fourth use at proficiency +3");
  env.Hooks.callAll("dnd5e.restCompleted", actor, { longRest: true }); await env.settle();
  assert.equal(actor.getFlag("jjk5e", "clashUsed"), undefined);
});

test("Execution Evasion: the limb's removal damage (2 × Con × level) cannot be reduced, the limb is lost, execution is undone", async () => {
  const { env, actor, J } = await setup({ executionEvasion: true }, [POOL, CLASS5]);
  await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Executed", statuses: ["dead"] }]);
  env.prompts.push("larm");
  await J.executionEvasion(actor);
  assert.equal(actor.system.attributes.hp.value, 30 - 2 * 2 * 5);
  assert.equal(actor.getFlag("jjk5e", "limbs")?.larm, "lost");
  assert.equal(actor.effects.some((e) => e.name === "Executed"), false);
});

test("Soul Checks: Soul Awareness level replaces modifiers; without a level the check has disadvantage", async () => {
  const { env, actor, J } = await setup({ soulChecks: true });
  // (the mock Roll does not apply "kl" or flat bonuses, so the formula is what is checked)
  assert.equal((await J.soulCheck(actor)).formula, "2d20kl + 0", "no level: disadvantage, no ability modifier");
  await actor.setFlag("jjk5e", "soulAwareness", 3);
  assert.equal((await J.soulCheck(actor)).formula, "1d20 + 3", "the level replaces modifiers and proficiency");
});

test("Increased Hit Points: every class hit point advancement becomes the maximum", async () => {
  const { env, actor, J } = await setup({ increasedHP: true }, [POOL, CLASS5]);
  const cls = actor.items.find((i) => i.type === "class");
  let stored = null;
  cls.advancement = { byType: { HitPoints: [{ value: { 1: "max", 2: "avg", 3: 4 }, update: async ({ value }) => { stored = value; } }] } };
  await J.afterAdvancementSteps({ steps: [] }, actor);
  assert.deepEqual(plain(stored), { 1: "max", 2: "max", 3: "max" });
  void env;
});

test("Increased Affinity: a Cursed Spirit reaching level 10 gets the feat once", async () => {
  const { env, actor, J } = await setup({ increasedAffinity: true }, [POOL, { name: "Warrior", type: "class", system: { identifier: "warrior", levels: 10 } },
    { name: "Cursed Spirit (Vengeful)", type: "race" }], { details: { level: 10 } });
  env.game.packs.set("jjk5e.jjk5e-feats", { getIndex: async () => [{ _id: "IA", name: "Increased Affinity" }],
    getDocument: async () => ({ toObject: () => ({ name: "Increased Affinity", type: "feat" }) }) });
  await J.afterAdvancementSteps({ steps: [] }, actor);
  await J.afterAdvancementSteps({ steps: [] }, actor);
  assert.equal(actor.items.filter((i) => i.name === "Increased Affinity").length, 1);
});

test("Tough Trials: +10×CR HP, +2×CR damage, +½CR DC, +2 to two abilities; removing it restores the maximum", async () => {
  const { env, J } = await setup({ toughTrials: true });
  const shiki = env.addActor({ name: "Nue", type: "npc", system: { details: { cr: 4 }, attributes: { hp: { value: 20, max: 20 } },
    abilities: { str: { value: 12 }, dex: { value: 16 }, con: { value: 14 } } } });
  env.game.user.targets = new Set([{ actor: shiki }]);
  env.prompts.push({ hp: true, dmg: true, dc: true, abilities: ["dex", "con"] });
  await J.toughTrial(null);
  const e = fx(shiki, "toughTrial");
  const ch = Object.fromEntries(e.changes.map((c) => [c.key, c.value]));
  assert.equal(ch["system.attributes.hp.max"], "40");
  assert.equal(ch["system.bonuses.mwak.damage"], "8");
  assert.equal(ch["system.bonuses.spell.dc"], "2");
  assert.equal(e.changes.filter((c) => /abilities/.test(c.key)).length, 2);
  assert.equal(shiki.system.attributes.hp.value, 60);
  await J.toughTrial(null);
  assert.equal(fx(shiki, "toughTrial"), undefined);
  assert.equal(shiki.system.attributes.hp.value, 20, "back to the maximum once tamed");
});

test("Fight for your Life: only while dying, +1 exhaustion and advantage on the death save, at most 5", async () => {
  const { actor, J } = await setup({ fightForLife: true });
  assert.notEqual(await J.fightForLife(actor), true);
  assert.equal(actor.system.attributes.exhaustion, 0, "not dying: nothing");
  await actor.update({ "system.attributes.hp.value": 0 });
  const saves = [];
  actor.rollDeathSave = async (o) => { saves.push(o); return {}; };
  for (let i = 0; i < 6; i++) await J.fightForLife(actor);
  assert.equal(actor.system.attributes.exhaustion, 5);
  assert.equal(saves.length, 5);
  assert.ok(saves.every((o) => o.advantage === true));
});

test("Totality Alternative: fallen shikigami come back on a long rest only with the rule on", async () => {
  for (const on of [true, false]) {
    const { env, actor } = await setup({ totalityAlt: on });
    await actor.setFlag("jjk5e", "fallenShikigami", ["Divine Dog"]);
    env.Hooks.callAll("dnd5e.restCompleted", actor, { longRest: true }); await env.settle();
    assert.equal(!!actor.getFlag("jjk5e", "fallenShikigami")?.length, !on);
  }
});

test("Mythical Beast Accuracy: one stage per turn instead of one per five rounds", async () => {
  const { env, actor, J } = await setup({ mythicalAccuracy: true }, [POOL, { name: "Mythical Beast Amber Release", type: "feat",
    effects: [1, 2, 3].map((n) => ({ name: `Stage ${n}`, transfer: false, flags: { jjk5e: { amberStage: n } } })) }]);
  await J.setAmberStage(actor, 1, 0, 1);
  await J.advanceAmber({ combatant: { actor }, round: 2 });
  assert.equal(J.amberStageOf(J.amberCurrent(actor)), 2);
  void env;
});

test("Techniqueless: the V.6 table (+2/+2/+3/+3/+3 ASI; 1/1/1/1/2 feats at 1/3/6/11/18); a cancelled step is not marked done", async () => {
  const { env, actor, J } = await setup({ techniqueless: true }, [POOL, { name: "Warrior", type: "class", system: { identifier: "warrior", levels: 3 } },
    { name: "Techniqueless", type: "feat", flags: { jjk5e: { techniqueless: true } } }]);
  assert.deepEqual(plain(J.TECHNIQUELESS), [[1, 2, 1], [3, 2, 1], [6, 3, 1], [11, 3, 1], [18, 3, 2]]);
  env.prompts.push(null);
  await J.techniquelessLevelUp(actor);
  assert.equal(actor.getFlag("jjk5e", "techniquelessDone"), undefined);
});

test("Finding a Cursed Spirit: DC 20 Perception/Investigation, then the d100 grade table", async () => {
  const { env, actor, J } = await setup({ findCurse: true }, [POOL], { skills: { prc: { total: 3 }, inv: { total: 5 } } });
  env.dice.push(14);
  assert.equal(await J.findCursedSpirit(actor), null, "14 + 5 is below DC 20: nothing");
  const grade = async (d100) => { env.dice.push(15, d100); env.prompts.push(false); return J.findCursedSpirit(actor); };
  assert.equal(await grade(50), "4");
  assert.equal(await grade(51), "3");
  assert.equal(await grade(90), "2");
  assert.equal(await grade(99), "2");
  assert.equal(await grade(100), "1");
});

test("Cursed Upon Death: RCT features lost (2 PP each feat), physical +2 / mental −4, madness 1, RCT breakthrough becomes Cursed Physiology", async () => {
  const { env, actor, J } = await setup({ cursedUponDeath: true }, [POOL, { name: "Reverse Cursed Technique", type: "feat", system: { type: { value: "feat" } } },
    { name: "Human", type: "race" }]);
  await J.addBreakthrough(actor, 1, "RCT", { kind: "rct", eventId: `rct:${actor.id}` });
  env.prompts.push(true, null);
  await J.cursedUponDeath(actor);
  assert.equal(actor.items.some((i) => /Reverse Cursed/.test(i.name)), false);
  assert.equal(actor.getFlag("jjk5e", "profaneBonus"), 2);
  assert.equal(actor.system.abilities.str.value, 16);
  assert.equal(actor.system.abilities.int.value, 8);
  assert.equal(actor.getFlag("jjk5e", "madness"), 1);
  const ledger = J.readLedger(actor.flags.jjk5e);
  assert.deepEqual(plain(ledger.events.map((e) => e.kind)), ["physiology"]);
  assert.equal(J.ledgerTotal(ledger), 1, "same total");
  assert.equal(actor.getFlag("jjk5e", "cursedPhysiology"), true);
});

test("Yearly Progression: GM only, at most four times; a cancelled choice is not counted", async () => {
  const { env, actor, J } = await setup({ yearlyProgression: true });
  env.prompts.push(null);
  await J.yearlyProgression(actor);
  assert.equal(actor.getFlag("jjk5e", "yearly"), undefined);
  env.prompts.push("asi", { str: 2, dex: 0, con: 0, int: 0, wis: 0, cha: 0 });
  await J.yearlyProgression(actor);
  assert.equal(actor.getFlag("jjk5e", "yearly"), 1);
  assert.equal(actor.system.abilities.str.value, 16);
  await actor.setFlag("jjk5e", "yearly", 4);
  await J.yearlyProgression(actor);
  assert.equal(actor.getFlag("jjk5e", "yearly"), 4);
});

test("Ways to Make Money: minimum wage capped at $500; Reverse Technique Prodigy earns $10,000 a week", async () => {
  const { env, actor, J } = await setup({ moneyRules: true }, [POOL, { name: "Reverse Technique Prodigy", type: "feat" }]);
  actor.getFlag("jjk5e", "technique");
  env.prompts.push("wage", { hours: 40, pay: 900 });
  await J.workWeek(actor);
  assert.equal(actor.getFlag("jjk5e", "money"), 500);
  env.prompts.push("special");
  await J.workWeek(actor);
  assert.equal(actor.getFlag("jjk5e", "money"), 10500);
});

test("Additional Actions: Charge +10 ft and +1 per extra attack; Distract stacks the concentration DC up to +3", async () => {
  const { env, actor, J } = await setup({ additionalActions: true }, [POOL, { name: "Extra Attack", type: "feat" }]);
  await J.onOptionalAction({ actor, item: { flags: { jjk5e: { optAction: "charge" } } } });
  const charge = Object.fromEntries(fx(actor, "charge").changes.map((c) => [c.key, c.value]));
  assert.equal(charge["system.attributes.movement.walk"], "10");
  assert.equal(charge["system.bonuses.mwak.attack"], "1");
  const foe = env.addActor({ name: "Curse", type: "npc" });
  const checks = [];
  foe.challengeConcentration = async (o) => { checks.push(o); };
  foe.statuses = new Set(["concentrating"]);
  env.game.user.targets = new Set([{ actor: foe }]);
  for (let i = 0; i < 4; i++) await J.onOptionalAction({ actor, item: { flags: { jjk5e: { optAction: "distract" } } } });
  assert.equal(checks.length, 4);
  const d = fx(foe, "distracted");
  assert.equal(d.flags.jjk5e.stacks, 3);
  assert.equal(d.changes[0].key, "system.attributes.concentration.bonuses.save");
  assert.equal(d.changes[0].value, "-3");
});
