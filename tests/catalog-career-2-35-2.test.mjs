import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { midiFlagState, d20Plan } from "../scripts/jjk-midi-native.mjs";
import { summonRows } from "../scripts/sealed-ink-workspace.mjs";

const read = pack => JSON.parse(fs.readFileSync(new URL("../data/jjk5e-" + pack + ".json", import.meta.url))).documents;
const equipment = read("equipment"), techniques = read("techniques");
const pool = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
async function setup(items = [], flags = {}, enabled = true) {
  const env = createEnv({ settings: { optionalRules: { moneyRules: enabled } } });
  await env.boot();
  env.context.CONFIG.JournalEntry = { documentClass: { create: async data => {
    env.journal = data;
    return { uuid: "JournalEntry.test" };
  } } };
  const actor = env.addActor({ type: "character", name: "Test", flags: { jjk5e: flags },
    items: structuredClone([...items, pool]), system: { details: { level: 11 }, abilities: { wis: { value: 16 } }, attributes: { prof: 4 } } });
  return { env, actor, J: env.jjk };
}

test("V.6 work: wage limits, hours, one payment per dialog and a visible ledger", async () => {
  const { env, actor, J } = await setup([], { money: 25 });
  env.prompts.push("wage", { job: "A & B", hours: 10, pay: 20 });
  await Promise.all([J.workWeek(actor), J.workWeek(actor)]);
  assert.equal(J.money(actor), 105);
  env.prompts.push("wage", { hours: 42, pay: 480 }, "wage", null, "special");
  for (let i = 0; i < 3; i++) await J.workWeek(actor);
  assert.equal(J.money(actor), 105);
  const C = J.makeCareerClass(), app = new C({});
  app.actor = actor;
  app.tab = "work";
  const html = await app._renderHTML();
  assert.match(html, /A &amp; B · 10 h/);
  assert.match(html, /\$105/);
  assert.equal(J.workHistory(actor).length, 1);
});

test("Special employment uses the CE modifier, and the optional switch applies to direct calls", async () => {
  const { env, actor, J } = await setup([], { technique: "Limitless" });
  env.dice.push(1, 2, 4);
  env.prompts.push("special");
  await J.workWeek(actor);
  assert.equal(J.money(actor), 700);
  await env.game.settings.set("jjk5e", "optionalRules", { moneyRules: false });
  env.prompts.push("special");
  await J.workWeek(actor);
  assert.equal(J.money(actor), 700);
});

const maker = { type: "feat", name: "Tool Maker" };
const stack = quantity => ({ type: "equipment", name: "Test", system: { price: { value: 5, denomination: "gp" }, quantity } });
test("Sale: convert monetary units, debit one item and recheck stale confirmations", async () => {
  const { env, actor, J } = await setup([maker, stack(3)]);
  const item = actor.items.find(x => x.type === "equipment");
  const quote = J.saleQuote(item, "3");
  assert.equal(quote.value, 5000);
  assert.equal(J.saleQuote(stack(0), "3"), null);
  assert.equal(J.saleQuote(stack(1), "special"), null);
  assert.equal(J.saleQuote({ type: "equipment", system: {} }, "4"), null);
  env.prompts.push("tool", { item: item.id, grade: "3" }, false);
  await J.workWeek(actor);
  assert.equal(item.system.quantity, 3);
  env.prompts.push("tool", { item: item.id, grade: "3" }, true);
  await J.workWeek(actor);
  await J.sellOne(actor, item, "3", quote);
  assert.equal(J.money(actor), 5000);
  assert.equal(item.system.quantity, 2);
});

test("A refused balance update restores the sale, including the last unit", async () => {
  for (const n of [1, 2]) {
    const { actor, J } = await setup([maker, stack(n)]);
    const item = actor.items.find(x => x.type === "equipment");
    actor.update = async () => { throw Error("cancelled"); };
    await assert.rejects(J.sellOne(actor, item, "4", J.saleQuote(item, "4")), /cancelled/);
    assert.equal(actor.items.get(item.id)?.system.quantity, n);
    assert.equal(J.money(actor), 0);
  }
});

test("Career: duplicate names, own teacher, repeated semigrade and trial IDs cannot skip steps", async () => {
  const { env, actor, J } = await setup([], { career: { grade: "3" } });
  const teacher = env.addActor({ name: "Sensei" });
  await actor.setFlag("jjk5e", "school", { teacher: teacher.uuid });
  env.prompts.push("  sensei ", "Ana", " ANA ", "Ken");
  for (let i = 0; i < 3; i++) await J.addRecommendation(actor);
  assert.equal(J.getCareer(actor).recs.length, 1);
  assert.equal(await J.setSemi(actor), false);
  await J.addRecommendation(actor);
  await J.setSemi(actor);
  const c = J.getCareer(actor);
  assert.equal(c.semi, true);
  c.trials = ["1", "1", "2"].map(mission => ({ mission, result: "pass" }));
  await J.saveCareer(actor, c);
  await J.setSemi(actor);
  assert.equal(J.getCareer(actor).trials.length, 3);
  assert.equal(J.promotionStatus(actor).ready, false);
});

test("Mission: no secret in the actor, no duplicate, one trial and one payout in a single update", async () => {
  const { env, actor, J } = await setup([], { career: { grade: "3", semi: true } });
  const escort = env.addActor({ name: "Mentor", flags: { jjk5e: { career: { grade: "1" } } } });
  const mission = await J.generateMission({ grade: "2", trial: true, actors: [actor, escort, actor] });
  assert.equal(J.getCareer(actor).missions.length, 1);
  assert.ok(mission.twist);
  assert.ok(env.journal.pages[0].text.content.includes("Mission.GMOnly"));
  assert.equal(J.getCareer(actor).missions[0].twist, undefined);
  assert.equal(J.getCareer(escort).missions[0].trial, false);
  assert.ok(mission.reward >= 10000 && mission.reward <= 25000);
  const updates = [];
  const original = actor.update.bind(actor);
  actor.update = async data => { updates.push(data); return original(data); };
  await Promise.all([J.resolveMission(actor, mission.id, "pass"), J.resolveMission(actor, mission.id, "pass")]);
  assert.equal(updates.filter(x => x["flags.jjk5e.money"] && x["flags.jjk5e.career"]).length, 1);
  assert.equal(J.money(actor), mission.reward);
  assert.equal(J.getCareer(actor).trials[0].mentor, "Mentor");
  assert.equal(J.workHistory(actor).length, 1);
  assert.equal(await J.resolveMission(actor, mission.id, "fail"), false);
});

test("A trial without an escort can be cancelled. Failed missions never pay.", async () => {
  const { env, actor, J } = await setup([], { career: { grade: "3", semi: true } });
  const mission = await J.generateMission({ grade: "3", actors: [actor], trial: true });
  env.prompts.push(null);
  assert.equal(await J.resolveMission(actor, mission.id, "pass"), false);
  assert.equal(J.getCareer(actor).missions[0].status, "active");
  assert.equal(await J.resolveMission(actor, mission.id, "fail"), true);
  assert.equal(J.money(actor), 0);
  assert.equal(J.getCareer(actor).trials[0].result, "fail");
});

test("Each Shikigami Feed has a single healing activity, matching the source and spending one charge", () => {
  const foods = equipment.filter(i => i.name.startsWith("Shikigami Feed"));
  assert.equal(foods.length, 4);
  for (const food of foods) {
    const acts = Object.values(food.system.activities);
    assert.equal(acts.length, 1);
    const [a] = acts;
    assert.equal(a.type, "heal");
    const h = a.healing;
    assert.ok(food.system.description.value.includes(h.number + "d" + h.denomination + "+" + h.bonus));
    assert.equal(a.consumption.targets[0].type, "itemUses");
    assert.equal(a.consumption.targets[0].value, "1");
  }
  const talisman = equipment.find(i => i.name === "Lesser Warding Talisman");
  assert.equal(talisman.system.uses.autoDestroy, true);
  assert.equal(Object.values(talisman.system.activities)[0].target.template.size, "5");
});

test("Grade 2 food survives a cancelled roll. Grade 1 lasts one minute.", async () => {
  const { env, actor, J } = await setup();
  await J.applyFeedBenefit(actor, { name: "Food" }, "once");
  const flags = midiFlagState(actor.effects);
  assert.ok(d20Plan("skill", {}, flags).advantage);
  assert.ok(d20Plan("attack", {}, flags).advantage);
  assert.equal(d20Plan("save", {}, flags).advantage, false);
  env.Hooks.call("dnd5e.rollSkillV2", [], { subject: actor });
  assert.ok(J.kindEffect(actor, "feedNext"));
  env.Hooks.call("dnd5e.rollSkillV2", [{}], { subject: actor });
  await env.settle();
  assert.ok(!J.kindEffect(actor, "feedNext"));
  await J.applyFeedBenefit(actor, { name: "Food" }, "minute");
  assert.equal(J.kindEffect(actor, "feedMinute").duration.seconds, 60);
});

test("Curse Detector charges CE only on refill and updates the owned item", async () => {
  const { env, actor, J } = await setup([equipment.find(i => i.name === "Curse Detector")]);
  const item = actor.items.find(i => i.name === "Curse Detector");
  const id = item.flags.jjk5e.detectorRefill;
  const act = { ...item.system.activities[id], id, item, actor };
  assert.equal(J.canRefillDetector(act), false);
  await item.update({ "system.uses.spent": 4 });
  assert.equal(J.canRefillDetector(act), true);
  const usage = { scaling: 0 };
  assert.notEqual(env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}), false);
  assert.notEqual(env.Hooks.call("dnd5e.preActivityConsumption", act, usage, {}), false);
  env.Hooks.call("dnd5e.postUseActivity", act, usage, {});
  await env.settle();
  assert.equal(item.system.uses.spent, 0);
  assert.equal(J.poolValue(J.findPool(actor)), 19);
});

test("Flowing Red Scale and Golden Week grant only their own advantage flags and do not stack on refresh", async () => {
  for (const name of ["Flowing Red Scale", "Golden Week"]) {
    const { actor, J } = await setup([techniques.find(i => i.name === name)]);
    const item = actor.items.find(i => i.name === name);
    const [id] = Object.keys(item.flags.jjk5e.selfBuffs);
    for (let i = 0; i < 2; i++) await J.applySpellSelfBuff(actor, item, { id });
    assert.equal(actor.effects.filter(e => e.flags.jjk5e.spellBuffActivity === id).length, 1);
    const flags = midiFlagState(actor.effects);
    assert.ok(d20Plan("save", { ability: "dex" }, flags).advantage);
    assert.equal(d20Plan("check", { ability: "str" }, flags).advantage, name === "Flowing Red Scale");
    assert.equal(d20Plan("save", { ability: "str" }, flags).advantage, false);
  }
});

test("Ten Shadows limits do not disable unrelated summons or expose hidden actions", () => {
  globalThis.game = { i18n: { lang: "es" } };
  const entry = { id: "other", name: "Other", flags: { jjk5e: { technique: "Other" } }, system: { activities: {
    a: { type: "summon" }, b: { type: "summon", isHidden: true } } } };
  const rows = summonRows({ items: [entry] }, { out: 2, limit: 2 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].available, true);
});

test("All technique activities produce a panel state and finite non-negative CE at three scaling choices", async t => {
  const { env, J } = await setup();
  let checked = 0;
  for (const doc of techniques) {
    const actor = env.addActor({ type: "character", name: "Test", system: { details: { level: 20 }, abilities: { wis: { value: 16 } } },
      items: [structuredClone(doc), structuredClone(pool)] });
    const item = actor.items.get(doc._id);
    for (const [id, data] of Object.entries(item.system.activities ?? {})) {
      const act = { ...data, id, actor, item };
      const meta = J.combatInteractionActivity(actor, act);
      assert.equal(typeof meta.allowed, "boolean", doc.name + " " + id);
      for (const scaling of [0, 1, 3]) {
        const { cost } = J.activityEnergyProfile(actor, act, { scaling });
        assert.ok(Number.isFinite(cost) && cost >= 0, doc.name + " " + id);
      }
      checked++;
    }
  }
  assert.ok(checked > 0);
  t.diagnostic(techniques.length + " documents, " + checked + " activities");
  assert.deepEqual(env.errors, []);
});
