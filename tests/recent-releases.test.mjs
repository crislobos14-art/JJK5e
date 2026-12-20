import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import { createNotifier } from "../scripts/jjk5e-notify.mjs";

test("3.1 · un aviso temporal no reescribe el aviso permanente anterior", () => {
  const shown = [], updates = [];
  const sink = { warn: msg => shown.push(msg), update: id => updates.push(id) };
  const notify = createNotifier(() => sink);
  notify.warn("A", { permanent: true });
  notify.warn("A");
  notify.warn("A");
  assert.deepEqual(shown, ["A","A"]);
  assert.deepEqual(updates, [2]);
});

const feat = (name, flags = {}) => ({ name, type: "feat", flags: { jjk5e: flags } });
for (const name of ["Reverse Technique Understanding", "Mastered Reverse Technique"]) {
  test("3.7 · energía positiva y restricciones de " + name, async () => {
    const env = createEnv();
    await env.boot();
    const check = extra => {
      const actor = env.addActor({ type: "character", system: { abilities: { cha: { value: 20 } } },
        items: [feat(name, { rctOutput: "out", ceCosts: { out: 1, other: 1 }, ceSteps: { out: 1 } }), ...extra] });
      const item = actor.items.find(i => i.name === name);
      return (id, scaling) => env.jjk.activityEnergyProfile(actor, { id, actor, item }, { scaling });
    };
    const pact = check([feat("Heavenly Pact: Reverse Cursed Energy Generation")]);
    assert.equal(pact("out", 1).blocked, null);
    assert.equal(pact("out", 1).cost, 1);
    assert.equal(pact("other", 0).blocked, "restriction");
    assert.equal(check([])("out", 1).cost, 2);
    assert.equal(check([{ type: "race", name: "Cursed Spirit (Humanoid)" }])("out", 0).blocked, "restriction");
  });
}

test("3.6 · Grappler exige que el atacante mantenga cada agarre", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ items: [feat("Grappler")] });
  const target = (origin, disabled = false) => ({ actor: { statuses: new Set(["grappled"]),
    effects: [{ statuses: new Set(["grappled"]), origin, disabled }] } });
  const advantage = async (...targets) => {
    const workflow = { actor, targets: new Set(targets), advantage: false };
    await env.Hooks.run("midi-qol.preAttackRollConfig", workflow);
    return workflow.advantage;
  };
  const own = target(actor.uuid + ".Item.strike");
  assert.equal(await advantage(own), true);
  assert.equal(await advantage(own, target(actor.uuid + "2.Item.other")), false);
  assert.equal(await advantage(target(undefined)), false);
  assert.equal(await advantage(target(actor.uuid, true)), false);
});

test("3.6 · Great Weapon Fighting exige arma a dos manos o versátil y ataque cuerpo a cuerpo", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ items: [feat("Great Weapon Fighting")] });
  async function damage(properties, attackMode, value = "melee") {
    const item = { type: "weapon", parent: actor, system: { properties: new Set(properties) } };
    const config = { subject: { item, attack: { type: { value } } }, attackMode, rolls: [{ parts: ["1d8"] }] };
    await env.Hooks.run("dnd5e.preRollDamageV2", config);
    return config.rolls[0].parts[0];
  }
  assert.equal(await damage([], "twoHanded"), "1d8");
  assert.equal(await damage(["ver"], "twoHanded"), "1d8r<=2");
  assert.equal(await damage(["ver"], "oneHanded"), "1d8");
  assert.equal(await damage(["two"], "twoHanded", "ranged"), "1d8");
  assert.equal(await damage(["two"], ""), "1d8r<=2");
});

test("3.6 · Tunnel Fighter conserva la reacción previa y solo libera oportunidades confirmadas", async () => {
  const env = createEnv();
  let used = false, refunds = 0;
  env.context.MidiQOL = { hasUsedReaction: () => used, removeReactionUsed: () => { refunds++; } };
  await env.boot();
  const actor = env.addActor({ flags: { jjk5e: { tunnelStance: true } } });
  env.game.combat = { id: "c", started: true, round: 1, turn: 0, combatant: { actor: env.addActor({}) } };
  async function attack(before, answer, type = "melee") {
    const workflow = { actor, activity: { attack: { type: { value: type } }, activation: { type: "action" } }, attackRoll: {} };
    used = before;
    await env.Hooks.run("midi-qol.preItemRollV2", { workflow });
    used = true;
    env.prompts.splice(0, env.prompts.length, answer);
    await env.Hooks.run("midi-qol.RollComplete", workflow);
    await env.settle();
  }
  await attack(true, true);
  await attack(false, false);
  await attack(false, true, "ranged");
  assert.equal(refunds, 0);
  await attack(false, true);
  assert.equal(refunds, 1);
});
