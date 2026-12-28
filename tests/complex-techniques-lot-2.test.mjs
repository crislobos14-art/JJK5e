import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseOverTime } from "../scripts/jjk5e-technique-passives.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const { documents } = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8"));
const technique = name => documents.find(item => item.name === name);
const activities = item => Object.values(item.system.activities);

test("Light Ridge expires at the end of the actual reaction turn and never adds a future attack failure", async () => {
  const env = createEnv();
  await env.boot();
  const light = technique("Light Manipulation");
  const ridge = light.system.activities["9RB9GWZCe7RgRGt9"];
  const source = light.effects.find(effect => effect._id === ridge.effects[0]._id);
  // Since 3.49 a second effect loses the attack that was announced; the blindness is still the first one.
  assert.equal(ridge.effects.length, 2);
  assert.equal(light.effects.find(effect => effect._id === ridge.effects[1]._id).flags.jjk5e.wastedAttack, true);
  assert.equal(ridge.activation.type, "reaction");
  assert.equal(ridge.range.value, "10");
  assert.equal(light.flags.jjk5e.ceCosts[ridge._id], 2);
  assert.equal(ridge.save.dc.formula, "@jjk.cedc");
  assert.equal(ridge.effects[0].onSave, false);
  assert.deepEqual(source.statuses, ["blinded"]);
  assert.deepEqual(source.changes, []);
  assert.match(ridge.description.chatFlavor, /triggering attack/);
  const attacker = env.addActor();
  const combat = { id: "fight", started: true, round: 2, turn: 1, combatants: [{ actor: attacker }] };
  env.game.combat = combat;
  const draft = { ...structuredClone(source), parent: attacker,
    updateSource(updates) { this.flags.jjk5e.lightRidgeTurn = updates["flags.jjk5e.lightRidgeTurn"]; } };
  env.jjk.resolveOverTimeDC(draft, draft);
  assert.deepEqual({ ...draft.flags.jjk5e.lightRidgeTurn }, { combatId: "fight", round: 2, turn: 1 });
  const [effect] = await attacker.createEmbeddedDocuments("ActiveEffect", [{ ...source, flags: draft.flags }]);
  await env.Hooks.run("updateCombat", { ...combat, turn: 0 }, { turn: 0 });
  await env.Hooks.run("updateCombat", combat, { turn: 1 });
  assert.ok(attacker.effects.has(effect.id));
  await env.Hooks.run("updateCombat", { ...combat, turn: 2 }, { turn: 2 });
  assert.equal(attacker.effects.has(effect.id), false);
  const normal = light.system.activities.owERaLJRp4nQCRC0;
  assert.equal(normal.range.units, "spec");
  assert.match(normal.activation.condition, /shadow you can see/);
});

test("Lasting Field pays once, and its dimensions and follow-up effects keep the cast's scaling", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Antigravity"), boosted = technique("Boosted System");
  const actor = env.addActor({ items: [structuredClone(source)], flags: { jjk5e: { ceAbility: "wis" } },
    system: { abilities: { wis: { value: 16 }, cha: { value: 20 } }, details: { level: 11 } } });
  const item = actor.items.find(value => value.name === source.name);
  const id = source.flags.jjk5e.antigravityField;
  const field = { ...source.system.activities[id], id, item, actor };
  const extra = { scaling: 3 };
  assert.equal(env.jjk.activityEnergyProfile(actor, field, extra).blocked, "invalid");
  await actor.createEmbeddedDocuments("Item", [structuredClone(boosted)]);
  assert.equal(env.jjk.activityEnergyProfile(actor, field, extra).cost, 6);
  assert.equal(env.jjk.activityEnergyProfile(actor, field, extra).blocked, null);
  assert.equal(env.jjk.activityEnergyProfile(actor, field, { scaling: 4 }).blocked, "invalid");
  const value = async (formula, level, scaling) => (await new env.context.Roll(formula, { scaling, details: { level } }).evaluate()).total;
  for (const [level, height] of [[1, 30], [3, 50], [11, 100], [18, 200]]) {
    assert.equal(await value(field.target.template.height, level, 1), height);
  }
  assert.equal(await value(field.target.template.size, 11, 4), 40);
  assert.equal(await value(field.duration.value, 11, 4), 4);
  assert.equal(Object.hasOwn(boosted.flags.jjk5e.ceCosts ?? {}, "Yqj6r63O9Ffq54ux"), false);
  await env.Hooks.run("dnd5e.preActivityConsumption", field, extra);
  const followup = source.system.activities.kdSpkE5ZRvDzJZI9;
  await env.Hooks.run("dnd5e.preActivityConsumption", { ...followup, id: followup._id, item, actor }, {});
  let updates;
  const affected = env.addActor();
  const effect = { ...structuredClone(source.effects.find(entry => entry._id === followup.effects[0]._id)),
    parent: affected, origin: item.uuid, updateSource(data) { updates = data; } };
  env.jjk.resolveOverTimeDC(effect, effect);
  assert.equal(updates["duration.rounds"] ?? updates["duration.value"], 4);
  assert.deepEqual([...updates["flags.dae.specialDuration"]], []);
  const zero = technique("Domain Expansion: Zero Gravity");
  assert.ok(zero.effects.every(entry => !entry.changes.some(change => change.key.includes("fail.ability.save"))));
  const lightFall = technique("Gravity Field").system.activities.OuJ0Q9ywU3SspZxe;
  assert.equal(lightFall.target.affects.count, "1 + @prof");
});

test("Sweeping Gravity skips only lower Dexterity scores for this cast and restores Midi target sets", async () => {
  const env = createEnv({ settings: { transactionalCE: false } });
  await env.boot();
  const caster = env.addActor({
    flags: { jjk5e: { ceAbility: "wis" } },
    system: { attributes: { prof: 3 }, abilities: { wis: { value: 16 } } },
    items: [structuredClone(technique("Antigravity")), structuredClone(technique("Boosted System"))]
  });
  const item = caster.items.find(owned => owned.name === "Antigravity");
  const id = item.flags.jjk5e.antigravityField;
  const activity = { ...item.system.activities[id], id, item, actor: caster };
  const token = dex => ({ actor: env.addActor({ system: { abilities: { dex: { value: dex } } } }) });
  const low = token(13), equal = token(14), high = token(15);
  const card = { data: { system: {} } };
  await env.Hooks.run("dnd5e.preCreateUsageMessage", activity, card);
  assert.equal(card.data.flags.jjk5e.sweepingGravity.dc, 14);
  env.game.messages = new Map([["field", card.data]]);
  const rollMessage = { data: { system: { origin: "ChatMessage.field" } } };
  caster.system.abilities.wis.mod = -1;
  const workflow = { activity, item, actor: caster, itemCardId: "field", hitTargets: new Set([low, equal]),
    hitTargetsEC: new Set([low, high]), saves: new Set([equal]), failedSaves: new Set([high]) };
  await env.Hooks.run("midi-qol.preCheckSaves", workflow);
  assert.deepEqual([...workflow.hitTargets], [equal]);
  assert.deepEqual([...workflow.hitTargetsEC], [high]);
  await env.Hooks.run("midi-qol.postCheckSaves", workflow);
  assert.deepEqual(workflow.hitTargets, new Set([low, equal]));
  assert.deepEqual(workflow.hitTargetsEC, new Set([low, high]));
  assert.deepEqual(workflow.saves, new Set([equal]));
  assert.deepEqual(workflow.failedSaves, new Set([high, low]));
  await env.Hooks.run("midi-qol.preCheckSaves", workflow);
  await env.Hooks.run("midi-qol.preAbort", workflow);
  assert.equal(workflow.hitTargets.has(low), true);
  assert.equal(workflow.hitTargetsEC.has(low), true);

  const save = (ability, subject, message) => env.Hooks.call("dnd5e.preRollSavingThrowV2", { ability, subject }, {}, message);
  assert.equal(save("dex", low.actor, rollMessage), false);
  assert.equal(save("dex", equal.actor, rollMessage), true);
  assert.equal(save("con", low.actor, rollMessage), true);
  assert.equal(save("dex", low.actor, {}), true);
  const other = { data: { system: {} } };
  await env.Hooks.run("dnd5e.preCreateUsageMessage", { ...activity, id: "other" }, other);
  assert.equal(other.data.flags.jjk5e.sweepingGravity, undefined);
  assert.deepEqual(env.errors, []);
});

test("Light Fall gates the reaction's recipients and ends protection only on applied falling damage", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const source = structuredClone(technique("Gravity Field"));
  source.flags.jjk5e.gmGranted = true;
  const caster = env.addActor({ system: { attributes: { prof: 2 } }, items: [source,
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } }] });
  const item = caster.items.find(owned => owned.name === source.name), id = item.flags.jjk5e.lightFallActivity;
  const activity = { ...item.system.activities[id], id, item, actor: caster };
  const scene = { id: "fall", grid: { size: 100, distance: 5, units: "ft" } };
  const token = (actor, id, x) => ({ actor, center: { x, y: 0 },
    document: { actor, uuid: `Scene.fall.Token.${id}`, parent: scene, width: 1, height: 1 } });
  const origin = token(caster, "caster", 0), near = token(env.addActor(), "near", 100),
    edge = token(env.addActor(), "edge", 2400), far = token(env.addActor(), "far", 2420), extra = token(env.addActor(), "extra", 200);
  caster.getActiveTokens = () => [origin];
  env.context.canvas = { scene, grid: { measurePath: ([a, b]) => ({ distance: Math.abs(b.x - a.x) / 20 }) } };
  const gate = (...targets) => {
    env.game.user.targets = new Set(targets);
    return env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {});
  };
  assert.equal(activity.activation.type, "reaction");
  assert.equal(gate(near), false);
  assert.equal(gate(origin, near, edge, extra), false);
  assert.equal(gate(origin, far), false);
  assert.equal(gate(origin, near, edge), true);
  await env.Hooks.run("dnd5e.postUseActivity", activity, {}, {});
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 1);

  const actor = near.actor;
  const template = source.effects.find(effect => effect.flags?.jjk5e?.lightFall);
  assert.deepEqual(template.duration, {});
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [structuredClone(template)]);
  let updates;
  effect.updateSource = changes => { updates = changes; };
  env.context.CONFIG.DND5E.damageTypes = { bludgeoning: {} };
  env.jjk.resolveOverTimeDC(effect, effect);
  assert.equal(updates?.changes, undefined);
  env.context.CONFIG.DND5E.damageTypes.falling = {};
  env.jjk.resolveOverTimeDC(effect, effect);
  assert.ok(updates.changes.some(change => change.key === "system.traits.di.value" && change.value === "falling"));
  assert.equal(updates.changes.some(change => change.value === "bludgeoning"), false);
  const options = {};
  await env.Hooks.run("dnd5e.preCalculateDamage", actor, [{ type: "bludgeoning", value: 10 }], options);
  await env.Hooks.run("dnd5e.applyDamage", actor, 10, options);
  assert.equal(actor.effects.has(effect.id), true);
  await env.Hooks.run("dnd5e.preCalculateDamage", actor, [{ type: "falling", value: 10 }], options);
  assert.equal(actor.effects.has(effect.id), true);
  await env.Hooks.run("dnd5e.applyDamage", actor, 0, options);
  assert.equal(actor.effects.has(effect.id), false);
  assert.deepEqual(env.errors, []);
});

test("Reiki movement lasts through the next turn, while the Reiki ward and Kirin rooting end at its start", async () => {
  const env = createEnv();
  await env.boot();
  const reiki = technique("Auspicious Beast #2: Reiki"), kirin = technique("Auspicious Beast #3: Kirin");
  const actor = env.addActor({ items: [structuredClone(kirin)] });
  const opponent = env.addActor();
  const combat = { id: "auspicious", started: true, round: 3, turn: 1, turns: [{ actor }, { actor: opponent }],
    combatants: [{ actor }, { actor: opponent }] };
  env.game.combat = combat;
  const draftEffect = async (source, expiry) => {
    const draft = { ...structuredClone(source), parent: actor, updateSource(updates) {
      this.flags.jjk5e.auspiciousTurnExpiry = updates["flags.jjk5e.auspiciousTurnExpiry"];
    } };
    assert.equal(draft.flags.jjk5e.auspiciousTurnExpiry, expiry);
    assert.equal(draft.flags.dae, undefined);
    env.jjk.resolveOverTimeDC(draft, draft);
    const { parent: _parent, updateSource: _updateSource, ...data } = draft;
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
    return effect;
  };
  const ward = await draftEffect(reiki.effects.find(effect => effect.flags.jjk5e.auspiciousTurnExpiry === "start"), "start");
  combat.round = 4;
  combat.turn = 0;
  await env.Hooks.run("updateCombat", combat, { round: 4, turn: 0 });
  assert.equal(actor.effects.has(ward.id), false);
  const speed = await draftEffect(reiki.effects.find(effect => effect.flags.jjk5e.auspiciousTurnExpiry === "end"), "end");
  const rooted = await draftEffect(kirin.effects[0], "start");
  const item = actor.items.find(owned => owned.name === kirin.name);
  const kirinUse = { ...activities(item)[0], item, actor, id: activities(item)[0]._id };
  assert.equal(reiki.flags.jjk5e.ceCosts.TOiqVr1p4VytfTdo, 1);
  assert.equal(reiki.flags.jjk5e.ceCosts.b2gex8XcWCXeP4G3, 2);
  assert.ok(speed.changes.some(change => change.key.endsWith("burrow") && change.value === "2"));
  assert.ok(ward.changes.some(change => change.key === "system.attributes.ac.bonus" && change.value === "+5"));
  assert.equal(env.jjk.activityEnergyProfile(actor, kirinUse, { scaling: 3 }).cost, 4);
  assert.equal(kirinUse.healing.bonus, "5");
  assert.equal(kirinUse.healing.scaling.formula, "5");
  assert.deepEqual(kirinUse.healing.types, ["temphp"]);
  combat.turn = 1;
  await env.Hooks.run("updateCombat", combat, { turn: 1 });
  assert.equal(actor.effects.has(rooted.id), true);
  assert.equal(actor.effects.has(speed.id), true);
  combat.round = 5;
  combat.turn = 0;
  await env.Hooks.run("updateCombat", combat, { round: 5, turn: 0 });
  assert.equal(actor.effects.has(rooted.id), false);
  assert.equal(actor.effects.has(speed.id), true);
  combat.turn = 1;
  await env.Hooks.run("updateCombat", combat, { turn: 1 });
  assert.equal(actor.effects.has(speed.id), false);
  assert.deepEqual(env.errors, []);
});

test("Kaichi and the realm's Kirin refresh use the chosen CE ability", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ flags: { jjk5e: { ceAbility: "wis" } },
    system: { abilities: { wis: { value: 14 }, cha: { value: 20 } }, attributes: { prof: 3 } } });
  const kaichi = technique("Auspicious Beast #1: Kaichi"), horn = activities(kaichi).find(activity => activity.type === "attack");
  const realm = technique("Domain Expansion: Auspicious Beasts’ Realm"), pulse = activities(realm).find(activity => activity.type === "heal");
  const formula = async (text) => (await new env.context.Roll(text, actor.getRollData()).evaluate()).total;
  assert.equal(horn.attack.flat, true);
  assert.equal(horn.attack.type.value, "melee");
  assert.equal(horn.range.value, "30");
  assert.equal(await formula(horn.attack.bonus), 5);
  assert.deepEqual(kaichi.flags.jjk5e.dmgScale[horn._id].at(-1), [18, "3d6"]);
  assert.equal(Object.hasOwn(realm.flags.jjk5e.ceCosts, pulse._id), false);
  assert.equal(await formula(pulse.healing.custom.formula), 10);
  assert.deepEqual(pulse.effects, []);
  actor.system.abilities.wis.mod = -1;
  assert.equal(await formula(pulse.healing.custom.formula), 0);
});

test("Reiki recasting replaces its movement effect while leaving other speed effects intact", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor();
  const template = technique("Auspicious Beast #2: Reiki").effects.find(effect => effect.flags.jjk5e.auspiciousTurnExpiry === "end");
  const [old, unrelated, latest] = await actor.createEmbeddedDocuments("ActiveEffect", [
    { ...structuredClone(template), _id: "oldReiki", origin: "Actor.caster.Item.reiki" },
    { name: "Other speed effect", origin: "Actor.caster.Item.other" },
    { ...structuredClone(template), _id: "newReiki", origin: "Actor.caster.Item.reiki" }
  ]);
  await env.Hooks.run("createActiveEffect", latest, {}, env.game.user.id);
  assert.equal(actor.effects.has(old.id), false);
  assert.equal(actor.effects.has(latest.id), true);
  assert.equal(actor.effects.has(unrelated.id), true);
});

test("Ryu separates its landing and command, and Banishment offers both paid activation types", () => {
  const ryu = technique("Auspicious Beast #4: Ryu");
  const [landing, command, summon] = ["save", "bonus", "summon"].map(key =>
    activities(ryu).find(activity => activity.type === key || activity.activation.type === key));
  // 3.62: V.6 prints the stat block of Ryu as a picture: the summon pays, and the landing is free.
  assert.equal(ryu.flags.jjk5e.ceCosts[summon._id], 10);
  assert.equal(ryu.flags.jjk5e.ceCosts[landing._id], undefined);
  assert.equal(landing.range.value, "30");
  assert.deepEqual(landing.save.ability, ["str"]);
  assert.equal(landing.save.dc.formula, "@jjk.cedc");
  assert.equal(landing.damage.onSave, "none");
  const [damage] = landing.damage.parts;
  assert.deepEqual([damage.number, damage.denomination, ...damage.types], [8, 10, "piercing"]);
  assert.equal(landing.midiProperties?.triggeredActivityId, undefined);
  assert.deepEqual(command.effects, []);
  assert.deepEqual([summon.duration.value, summon.duration.units], ["10", "minute"]);

  const reversal = technique("Inauspicious Beast Banishment");
  assert.equal(reversal.system.source.book, "CT Reversals");
  assert.deepEqual(activities(reversal).map(activity => activity.activation.type).sort(), ["action", "reaction"]);
  for (const activity of activities(reversal)) {
    assert.equal(reversal.flags.jjk5e.ceCosts[activity._id], 5);
    assert.equal(activity.range.value, "60");
    assert.equal(activity.target.template, undefined);
    assert.equal(activity.save.dc.formula, "@jjk.cedc");
    assert.equal(activity.effects[0].onSave, false);
  }
});

test("Omen of Death grants advantage only against the selected frightened target in native and Midi attacks", async () => {
  const source = technique("Omen of Death");
  const [omen] = activities(source);
  assert.equal(omen.range.value, "30");
  assert.equal(omen.save.dc.formula, "@jjk.cedc");
  assert.equal(omen.target.template, undefined);
  assert.ok(source.effects.every(effect => effect.changes.every(change => !change.key.includes("advantage.attack"))));
  for (const midi of [false, true]) {
    const env = createEnv({ settings: { transactionalCE: false } });
    env.game.modules.get("midi-qol").active = midi;
    await env.boot();
    const defender = env.addActor(), other = env.addActor();
    defender.statuses = new Set(["frightened"]);
    const actor = env.addActor({ items: [structuredClone(source)] });
    const attack = async (attacker, ...tokens) => {
      const targets = new Set(tokens.map(target => ({ actor: target })));
      if (midi) {
        const workflow = { actor: attacker, activity: { type: "attack" }, targets };
        await env.Hooks.run("midi-qol.preAttackRoll", workflow);
        workflow.advantage = undefined; // Midi resets its advantage tracker here (checkAttackAdvantage)
        await env.Hooks.run("midi-qol.preAttackRollConfig", workflow);
        return workflow.advantage === true;
      }
      env.game.user.targets = targets;
      const config = { subject: { actor: attacker } };
      env.jjk.onPreRollAttack(config, {});
      return config.advantage === true;
    };
    assert.equal(await attack(actor, defender), true);
    assert.equal(await attack(actor, other), false);
    assert.equal(await attack(actor, defender, other), false);
    assert.equal(await attack(other, defender), false);
    assert.deepEqual(env.errors, []);
  }
});

test("White Bird charges two CE per crow, caps both abilities, and grants no blanket save advantage", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("White Bird Manipulation");
  const actor = env.addActor({ items: [structuredClone(source)], flags: { jjk5e: { ceAbility: "wis" } },
    system: { abilities: { wis: { value: 16 }, cha: { value: 20 } } } });
  const item = actor.items.find(owned => owned.name === source.name);
  const activity = id => ({ ...item.system.activities[id], id, item, actor });
  const conversion = activity("xX0DRqjTwBBubzWs"), heal = activity("R0kHEutSLm5A1lhi"), ward = activity("5gTuY25jFc5kAy7E");
  const quote = (subject, scaling) => env.jjk.activityEnergyProfile(actor, subject, { scaling });
  assert.equal(quote(conversion, 2).cost, 6);
  assert.equal(quote(conversion, 3).blocked, "invalid");
  assert.equal(quote(heal, 5).cost, 6);
  assert.equal(quote(heal, 6).blocked, "invalid");
  assert.deepEqual([heal.healing.number, heal.healing.denomination, heal.healing.scaling.number], [1, 8, 1]);
  assert.equal(heal.range.units, "spec");
  assert.equal(ward.target.template, undefined);
  assert.deepEqual(source.effects.find(effect => effect._id === ward.effects[0]._id).changes, []);
  for (const name of ["Bird Strike", "Domain Expansion: Black Mahakala"]) {
    const save = activities(technique(name)).find(entry => entry.type === "save");
    assert.equal(save.save.dc.formula, "@jjk.cedc");
    assert.equal(save.damage.onSave, "half");
    assert.equal(save.effects[0].onSave, false);
  }
});

test("Black Box rejects excess reinforcements before payment and uses the chosen CE ability", async () => {
  const env = createEnv();
  await env.boot();
  const sources = ["Dark Cube", "Maximum: Midnight Armor"].map(name => structuredClone(technique(name)));
  const actor = env.addActor({ items: sources, flags: { jjk5e: { ceAbility: "wis" } },
    system: { details: { level: 10 }, attributes: { prof: 4, spell: { dc: 18 } }, abilities: { wis: { value: 14 }, cha: { value: 20 } } } });
  const ownedActivity = (name, type) => {
    const item = actor.items.find(entry => entry.name === name);
    const activity = activities(item).find(entry => entry.type === type);
    return { ...activity, item, actor, id: activity._id };
  };
  const dark = ownedActivity("Dark Cube", "save"), armor = ownedActivity("Maximum: Midnight Armor", "heal"),
    strike = ownedActivity("Maximum: Midnight Armor", "attack");
  const quote = (activity, scaling) => env.jjk.activityEnergyProfile(actor, activity, { scaling });
  assert.equal(quote(dark, 1).blocked, "invalid");
  await actor.createEmbeddedDocuments("Item", [{ name: "Black Box Reinforcement", type: "feat" }]);
  assert.equal(quote(dark, 2).cost, 4);
  assert.equal(quote(dark, 3).blocked, "invalid");
  actor.system.details.level = 11;
  assert.equal(quote(dark, 4).cost, 6);
  assert.equal(quote(dark, 5).blocked, "invalid");
  assert.equal(quote(armor, 4).cost, 10);
  assert.equal(quote(armor, 5).blocked, "invalid");
  assert.equal(strike.attack.flat, true);
  const roll = async expression => (await new env.context.Roll(expression, { ...actor.getRollData(), prof: actor.system.attributes.prof }).evaluate()).total;
  assert.equal(await roll(dark.consumption.scaling.max) - 1, 4);
  assert.equal(await roll(armor.consumption.scaling.max) - 1, 4);
  assert.equal(await roll(dark.save.dc.formula), 14);
  assert.equal(await roll(armor.healing.custom.formula), 16);
  assert.equal(await roll(strike.attack.bonus), 6);
  assert.equal(await roll(strike.damage.parts[0].bonus), 2);
  const glass = technique("Glass Box");
  const saves = activities(glass).filter(activity => activity.type === "save");
  assert.ok(saves.every(activity => activity.save.dc.formula === "@jjk.cedc"));
  const shatter = saves.find(activity => activity.activation.type === "special");
  assert.equal(shatter.damage.parts[0].custom.formula, "(@jjk.cemod + @prof)d8");
});

test("Perfect Cube uses a single seven-CE action with the Dark Cube saving throw", async () => {
  const env = createEnv();
  await env.boot();
  const source = structuredClone(technique("Perfect Cube"));
  const actor = env.addActor({ items: [source], flags: { jjk5e: { ceAbility: "wis" } },
    system: { details: { level: 6 }, abilities: { wis: { value: 12 } } } });
  const item = actor.items.find(owned => owned.name === source.name);
  const id = item.flags.jjk5e.perfectCubeCast;
  const cast = { ...item.system.activities[id], actor, item, id };
  assert.equal(cast.activation.type, "action");
  assert.equal(cast.save.dc.formula, "@jjk.cedc");
  assert.equal(cast.effects[0].onSave, false);
  assert.equal(env.jjk.activityEnergyProfile(actor, cast).cost, 7);
  assert.equal(env.jjk.activityEnergyProfile(actor, cast, { scaling: 1 }).blocked, "invalid");
  await actor.createEmbeddedDocuments("Item", [{ name: "Black Box Reinforcement", type: "feat" }]);
  const max = await new env.context.Roll(cast.consumption.scaling.max, actor.getRollData()).evaluate();
  assert.equal(max.total - 1, 1);
  assert.equal(env.jjk.activityEnergyProfile(actor, cast, { scaling: 1 }).cost, 8);
});

test("Conflagration burns use the caster's proficiency and expire on the target's long rest", async () => {
  const env = createEnv();
  await env.boot();
  const source = structuredClone(technique("Maximum: Conflagration"));
  const caster = env.addActor({ items: [source], system: { attributes: { prof: 5 } } });
  const target = env.addActor({ system: { attributes: { prof: 2 } } });
  const item = caster.items.find(owned => owned.name === source.name);
  const cone = activities(item).find(entry => entry.type === "save");
  assert.equal(cone.save.dc.formula, "@jjk.cedc");
  assert.equal(cone.damage.onSave, "half");
  const template = source.effects.find(effect => effect.flags?.jjk5e?.conflagrationBurns);
  const [burn, other] = await target.createEmbeddedDocuments("ActiveEffect", [{ ...template, origin: item.uuid }, { name: "Other burns" }]);
  let updates;
  burn.updateSource = changes => { updates = changes; };
  env.jjk.resolveOverTimeDC(burn, burn);
  assert.equal(updates.changes[0].value, "+5");
  assert.equal(updates.changes[0].key, "system.traits.dm.amount.fire");
  await env.Hooks.run("dnd5e.restCompleted", target, { longRest: false });
  assert.equal(target.effects.has(burn.id), true);
  await env.Hooks.run("dnd5e.restCompleted", target, { longRest: true });
  assert.equal(target.effects.has(burn.id), false);
  assert.equal(target.effects.has(other.id), true);
});

test("Blazing Courage checks the Ignition proficiency cap and requires active Ignition for Mantle", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ system: { attributes: { prof: 3 } },
    items: [structuredClone(technique("Ignition")), structuredClone(technique("Mantle of Courage"))] });
  const [ignition, mantle] = ["Ignition", "Mantle of Courage"].map(name => actor.items.find(owned => owned.name === name));
  const quote = (item, id) => env.jjk.activityEnergyProfile(actor, { ...item.system.activities[id], item, actor, id });
  const atCap = Object.keys(ignition.flags.jjk5e.ceCosts).find(id => ignition.flags.jjk5e.ceCosts[id] === 3);
  const aboveCap = Object.keys(ignition.flags.jjk5e.ceCosts).find(id => ignition.flags.jjk5e.ceCosts[id] === 4);
  assert.equal(quote(ignition, atCap).blocked, null);
  assert.equal(quote(ignition, aboveCap).blocked, "invalid");
  assert.equal(quote(mantle, "tOmjfZVwLHC54lbH").blocked, "invalid");
  await actor.setFlag("jjk5e", "ignition", 3);
  assert.equal(quote(mantle, "tOmjfZVwLHC54lbH").cost, 3);
  assert.equal(quote(mantle, "tOmjfZVwLHC54lbH").blocked, null);
});

test("Freezing Resolve uses the chosen CE cap and Mantle preserves the activation's cold dice", async () => {
  const env = createEnv();
  await env.boot();
  const mantleSource = structuredClone(technique("Mantle of Resolve"));
  mantleSource.flags.jjk5e.gmGranted = true;
  const actor = env.addActor({ flags: { jjk5e: { ceAbility: "wis" } },
    system: { details: { level: 6 }, abilities: { wis: { value: 14 }, cha: { value: 20 } } },
    items: [structuredClone(technique("Freezing Resolve")), mantleSource,
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } }] });
  const [weapon, mantle] = ["Freezing Resolve", "Mantle of Resolve"].map(name => actor.items.find(item => item.name === name));
  const activity = (item, id) => ({ ...item.system.activities[id], actor, item, id });
  const quote = ce => env.jjk.activityEnergyProfile(actor, activity(weapon,
    Object.keys(weapon.flags.jjk5e.ceCosts).find(id => weapon.flags.jjk5e.ceCosts[id] === ce)));
  assert.equal(quote(4).blocked, null);
  assert.equal(quote(6).blocked, "invalid");
  actor.system.abilities.wis.mod = 0;
  assert.equal(quote(2).blocked, null);
  assert.equal(quote(4).blocked, "invalid");
  const { activate, pulse } = mantle.flags.jjk5e.mantleOfResolve;
  const aura = activity(mantle, activate), cold = activity(mantle, pulse);
  assert.equal(aura.activation.type, "action");
  assert.equal(mantle.flags.jjk5e.ceCosts[activate], 6);
  const gate = subject => env.Hooks.call("dnd5e.preActivityConsumption", subject, {}, {});
  assert.equal(gate(aura), false);
  await actor.setFlag("jjk5e", "freezing", 4);
  assert.equal(gate(aura), true);
  assert.equal(gate(cold), false);
  const source = technique("Mantle of Resolve").effects.find(effect => effect.flags.jjk5e.mantleOfResolveDice);
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [structuredClone(source)]);
  let updates;
  effect.updateSource = data => { updates = data; };
  env.jjk.resolveOverTimeDC(effect, effect);
  await effect.update(updates);
  assert.equal(actor.getRollData().jjk.resolveDice, 8);
  await actor.unsetFlag("jjk5e", "freezing");
  assert.equal(actor.getRollData().jjk.resolveDice, 8);
  assert.equal(gate(cold), true);
  assert.equal(cold.target.affects.type, "creature");
  assert.equal(cold.save.dc.formula, "@jjk.cedc");
  assert.equal(cold.damage.onSave, "half");
  assert.equal(cold.effects[0].onSave, false);
  await effect.delete();
  assert.equal(actor.getRollData().jjk.resolveDice, 0);
  assert.equal(env.jjk.onPreRollDamage({ subject: cold }, {}), false);
});

test("Fire of the Heart shares one fire roll, without saves, for eligible creatures in the current opening", async () => {
  const env = createEnv();
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const source = structuredClone(technique("Domain Expansion: Fire of the Heart"));
  const caster = env.addActor({ items: [source], system: { details: { level: 18 }, attributes: { prof: 6 } } });
  const item = caster.items.find(owned => owned.name === source.name);
  const id = item.flags.jjk5e.fireHeartPulse;
  const pulse = Object.assign(item.system.activities[id], { id, item, actor: caster });
  const scene = { id: "heart", grid: { size: 100, distance: 5 }, tokens: [] };
  env.game.scenes.set(scene.id, scene);
  const make = (name, x, disposition) => {
    const actor = env.addActor(), damage = [];
    actor.applyDamage = async parts => damage.push(...parts);
    actor.rollSavingThrow = async () => assert.fail("the domain pulse does not request a save");
    const token = { actor, parent: scene, uuid: `Scene.heart.Token.${name}`, x, y: 0, disposition, damage };
    scene.tokens.push(token);
    return token;
  };
  const enemy = make("enemy", 100, -1), ally = make("ally", 200, 1), warded = make("warded", 200, -1), outside = make("outside", 4000, -1);
  env.game.combat = { id: "heart-combat", started: true, round: 1, turn: 0 };
  await env.jjk.setKindEffect(caster, "domain", { name: item.name, flags: { jjk5e: { domainOpen: true } } });
  await env.jjk.setDomain(caster, { open: true, openingId: "heart-1", domainItemUuid: item.uuid, sceneId: scene.id, x: 50, y: 50, radius: 30 });
  await env.jjk.setKindEffect(warded.actor, "fallingBlossomDefense", { name: "Defense" });
  const gate = (...targets) => {
    env.game.user.targets = new Set(targets);
    return env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {});
  };
  assert.equal(pulse.type, "utility");
  assert.equal(pulse.target.affects.type, "creature");
  assert.equal(gate(enemy, outside), false);
  assert.equal(gate(enemy, warded), false);
  assert.equal(gate(enemy, ally), true);
  const chatClass = env.context.CONFIG.ChatMessage.documentClass;
  const create = chatClass.create;
  chatClass.create = async () => { throw new Error("temporary chat failure"); };
  await assert.rejects(env.jjk.postFireHeartPulse(caster, pulse), /temporary chat failure/);
  chatClass.create = create;
  assert.equal(gate(enemy, ally), true);
  await env.Hooks.run("dnd5e.postUseActivity", pulse, {}, {});
  assert.equal(gate(enemy, ally), false);
  const request = env.chat.find(record => record.flags?.jjk5e?.fireHeartRequest).flags.jjk5e.fireHeartRequest;
  const card = (id, data = request) => {
    const flags = new Map([["fireHeartRequest", data]]);
    return { id, getFlag: (_scope, key) => flags.get(key), setFlag: async (_scope, key, value) => flags.set(key, value) };
  };
  env.dice.push(1, 2, 3, 4, 5, 12);
  assert.deepEqual(await Promise.all([env.jjk.applyFireHeartCard(card("heartCard")), env.jjk.applyFireHeartCard(card("duplicate"))]), [true, false]);
  assert.equal(enemy.damage[0]?.type, "fire");
  assert.equal(enemy.damage[0]?.value, 27);
  assert.equal(ally.damage[0]?.value, 27);
  assert.equal(enemy.damage.length, 1);
  assert.equal(warded.damage.length, 0);
  assert.equal(outside.damage.length, 0);
  env.game.combat.round = 2;
  assert.equal(await env.jjk.applyFireHeartCard(card("stale")), false);
  assert.equal(gate(ally), true);
  await env.Hooks.run("dnd5e.postUseActivity", pulse, {}, {});
  const next = env.chat.filter(record => record.flags?.jjk5e?.fireHeartRequest).at(-1).flags.jjk5e.fireHeartRequest;
  ally.x = 4000;
  assert.equal(await env.jjk.applyFireHeartCard(card("moved", next)), false);
  env.game.combat.round = 3;
  ally.x = 200;
  assert.equal(gate(enemy, ally), true);
  await env.Hooks.run("dnd5e.postUseActivity", pulse, {}, {});
  const delayed = env.chat.filter(record => record.flags?.jjk5e?.fireHeartRequest).at(-1).flags.jjk5e.fireHeartRequest;
  enemy.actor.applyDamage = async parts => {
    enemy.damage.push(...parts);
    env.game.combat.round++;
  };
  assert.equal(await env.jjk.applyFireHeartCard(card("advanced-round", delayed)), true);
  assert.equal(enemy.damage.length, 2);
  assert.equal(ally.damage.length, 1);
  assert.deepEqual(env.errors, []);
});

test("Fire of the Heart imbues only equipped melee weapons and honors domain wards in native and Midi attacks", async () => {
  for (const midi of [false, true]) {
    const env = createEnv({ settings: { domainSureHit: true, transactionalCE: false } });
    env.game.modules.get("midi-qol").active = midi;
    await env.boot();
    const domain = structuredClone(technique("Domain Expansion: Fire of the Heart"));
    const caster = env.addActor({ items: [domain, { name: "Sword", type: "weapon", system: { equipped: true } }] });
    const [item, sword] = [domain.name, "Sword"].map(name => caster.items.find(owned => owned.name === name));
    const scene = { id: "weapons", grid: { size: 100, distance: 5 }, tokens: [] };
    const token = (id, actor, x) => {
      const doc = { actor, parent: scene, uuid: `Scene.weapons.Token.${id}`, x, y: 0 };
      scene.tokens.push(doc);
      return doc;
    };
    env.game.scenes.set(scene.id, scene);
    const origin = token("caster", caster, 0), target = token("target", env.addActor(), 100);
    await env.jjk.setKindEffect(caster, "domain", { name: item.name, flags: { jjk5e: { domainOpen: true } } });
    await env.settle();
    await env.jjk.setDomain(caster, { open: true, openingId: "weapons-1", domainItemUuid: item.uuid, tokenUuid: origin.uuid,
      sceneId: scene.id, x: 50, y: 50, radius: 30 });
    assert.equal(env.jjk.ownDomainSource(caster, domain.name), origin);
    const hits = async kind => {
      const subject = { type: "attack", actor: caster, item: sword, attack: { type: { value: kind } } };
      if (midi) {
        const hit = { workflow: { actor: caster, item: sword, activity: subject }, target, isHit: false };
        await env.Hooks.run("midi-qol.premades.checkHitTarget", hit);
        return hit.isHit;
      }
      const config = { subject, rolls: [{ parts: [], options: {} }] };
      env.game.user.targets = new Set([target]);
      env.jjk.applySureHit(caster, config);
      return config.rolls[0].options.criticalFailure === -1;
    };
    assert.equal(await hits("melee"), true, midi ? "Midi attack" : "native attack");
    assert.equal(await hits("ranged"), false);
    await env.jjk.setDomain(caster, { ...env.jjk.getDomain(caster), incomplete: true });
    assert.equal(await hits("melee"), false);
    await env.jjk.setDomain(caster, { ...env.jjk.getDomain(caster), incomplete: false });
    sword.system.equipped = false;
    assert.equal(await hits("melee"), false);
    sword.system.equipped = true;
    await env.jjk.setKindEffect(target.actor, "fallingBlossomDefense", { name: "Defense" });
    assert.equal(await hits("melee"), false);
    assert.deepEqual(env.errors, []);
  }
});

test("The Abyss activity approves its quote before passing an exact fractional spend to native consumption", async () => {
  const env = createEnv();
  await env.boot();
  const dogItem = technique("Divine Dogs"), trial = technique("Trial"), well = technique("Well’s Unknown Abyss");
  const dogActivity = dogItem.system.activities.mcfefVYZhnhS45Sw;
  const gamaActivity = trial.system.activities.CgMIB2UA7oyD1B7b;
  const makeProfile = (source, name) => env.addActor({ _id: source.profiles[0].uuid.split(".").at(-1),
    name, type: "npc", system: { details: { cr: 1 }, attributes: { hp: { max: 20, value: 20 } }, traits: { size: "med" } } });
  const dog = makeProfile(dogActivity, "Personal Divine Dogs");
  const gama = makeProfile(gamaActivity, "Gama");
  gama.system.details.cr = 4;
  await gama.createEmbeddedDocuments("Item", [{ name: "Standing Leap", type: "feat", system: { description: { value: "Custom leap" } } }]);
  const caster = env.addActor({ system: { attributes: { prof: 3 }, details: { level: 11 } },
    items: [structuredClone(dogItem), structuredClone(trial), structuredClone(well),
      { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }] });
  const [dogs, rituals, item] = [dogItem, trial, well].map(source => caster.items.find(record => record.name === source.name));
  const id = well.flags.jjk5e.abyssFusion;
  let finish;
  const native = new Promise(resolve => { finish = resolve; });
  const activity = { ...well.system.activities[id], id, uuid: `${item.uuid}.Activity.${id}`, item, actor: caster };
  item.system.activities.get = key => key === id ? activity : null;
  let nativeUses = 0;
  activity.use = async (usage, dialog, message) => {
    nativeUses += 1;
    const checks = [env.Hooks.call("dnd5e.preUseActivity", activity, usage, dialog, message),
      env.Hooks.call("dnd5e.preActivityConsumption", activity, { ...usage, scaling: 0 }),
      env.Hooks.call("dnd5e.preActivityConsumption", activity, usage)];
    await env.Hooks.run("dnd5e.postUseActivity", activity, usage, {});
    finish({ usage, checks });
    return true;
  };
  env.prompts.push({ base: `${dogs.id}:${dogActivity._id}:${dogActivity.profiles[0]._id}`,
    donor: `${rituals.id}:${gamaActivity._id}:${gamaActivity.profiles[0]._id}`, count: 1, shrink: false }, true);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}, {}), false, "the first call only opens the plan");
  const { usage, checks } = await native;
  assert.deepEqual(checks, [true, false, true]);
  assert.equal(usage.scaling, 1);
  assert.equal(env.jjk.poolValue(env.jjk.findPool(caster)), 19.5);
  const card = env.chat.find(entry => /AbyssSummary.*Personal Divine Dogs/.test(entry.content));
  assert.ok(card);
  assert.equal(dog.system.attributes.hp.max, 20);
  assert.equal(gama.system.attributes.hp.max, 20);

  card.uuid = "ChatMessage.abyss";
  card.setFlag = async (_scope, key, val) => { card.flags.jjk5e[key] = val; };
  assert.deepEqual(await Promise.all([env.jjk.createAbyssDraft(card), env.jjk.createAbyssDraft(card)]), [true, false]);
  const draft = await env.context.fromUuid(card.flags.jjk5e.abyssRegistration.draft);
  assert.equal(draft.system.attributes.hp.max, 10);
  assert.equal(draft.system.attributes.hp.value, 10);
  assert.equal(draft.system.traits.size, "med");
  assert.equal(draft.prototypeToken.actorLink, false);
  assert.equal(draft.items.find(owned => owned.name === "Standing Leap").system.description.value, "Custom leap");
  assert.equal(dog.items.some(owned => owned.name === "Standing Leap"), false);
  assert.equal(dog.system.attributes.hp.max, 20);
  const altered = env.addActor({ name: "Altered Dog", type: "npc" });
  Object.defineProperty(altered, "isToken", { value: true });
  const token = { uuid: "Scene.s.Token.altered", id: "altered", name: altered.name, parent: { id: "s" }, actor: altered, flags: {},
    async update(updates) { Object.assign(this.flags, updates.flags); }, async delete() {} };
  altered.token = token;
  const lookup = env.context.fromUuid;
  env.context.fromUuid = async uuid => uuid === token.uuid ? token : lookup(uuid);
  env.context.canvas = { tokens: { controlled: [{ document: token }] } };
  assert.equal(await env.jjk.registerAbyssTokens(card), false, "cannot register an unrelated token for a prepared draft");
  token.actorId = draft.id;
  let click;
  const button = { addEventListener(_type, callback) { click = callback; } };
  await env.Hooks.run("renderChatMessageHTML", card, { querySelector: selector => selector === "[data-jjk5e-abyss-register]" ? button : null });
  const secondCard = { uuid: "ChatMessage.another-abyss", flags: { jjk5e: { abyssRegistration: { ...card.flags.jjk5e.abyssRegistration, draft: null } } } };
  const [, otherRegistered] = await Promise.all([click({ preventDefault() {} }), env.jjk.registerAbyssTokens(secondCard)]);
  assert.equal(otherRegistered, false, "a second paid card cannot read and reserve the same slots during registration");
  assert.equal(card.flags.jjk5e.abyssRegistration.done, true);
  const engine = env.game.modules.get("jjk5e").api.summons;
  const entry = engine.readRegistry(caster).entries[token.flags.jjk5e.summon.id];
  assert.equal(entry.state, "active");
  assert.equal(entry.abyss.use, card.uuid);
  assert.deepEqual([...entry.abyss.sources], ["Divine Dogs", "Gama"]);
  env.prompts.push({ base: `${dogs.id}:${dogActivity._id}:${dogActivity.profiles[0]._id}`,
    donor: `${rituals.id}:${gamaActivity._id}:${gamaActivity.profiles[0]._id}`, count: 2, shrink: false });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}, {}), false);
  await env.settle();
  assert.equal(nativeUses, 1, "one registered copy leaves only one slot for a CR 4 donor");
  assert.match(env.notes.at(-1)[1], /AbyssInvalid/);
  assert.equal(token.flags.jjk5e.abyssAltered, card.uuid);
  env.game.user.isGM = false;
  const normal = { ...dogActivity, id: dogActivity._id, item: dogs, actor: caster };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", normal, {}), false);
  assert.match(env.notes.at(-1)[1], /AbyssActive/);
  env.game.user.isGM = true;
  await engine.end(caster, entry.id);
  env.game.user.isGM = false;
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", normal, {}), true);
});

test("True Mutual Love waives CE only inside its own opening and records one pulse for eligible hostiles", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const source = technique("Domain Expansion: True Mutual Love");
  const caster = env.addActor({ items: [structuredClone(source),
    { name: "Copied technique", flags: { jjk5e: { technique: "Limitless", ceCosts: { attack: 4 }, copied: { uses: 2 } } } },
    { name: "Innate technique", flags: { jjk5e: { technique: "Vengeful Spirit Manipulation", ceCosts: { innate: 2 } } } },
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "24", spent: 0 } } }] });
  const [domain, copiedItem, innateItem] = [source.name, "Copied technique", "Innate technique"].map(name => caster.items.find(item => item.name === name));
  const id = source.flags.jjk5e.trueMutualLovePulse;
  const pulse = { ...domain.system.activities[id], id, item: domain, actor: caster };
  domain.system.activities[id] = pulse;
  const attack = { id: "attack", item: copiedItem, actor: caster, type: "utility" };
  const innate = { id: "innate", item: innateItem, actor: caster, type: "utility" };
  const scene = { id: "mutual-love", grid: { size: 100, distance: 5 }, tokens: [] };
  env.game.scenes.set(scene.id, scene);
  const addToken = (actor, name, disposition, x) => {
    const token = { uuid: `Scene.${scene.id}.Token.${name}`, parent: scene, actor, name, disposition, x, y: 0 };
    scene.tokens.push(token);
    return token;
  };
  const casterToken = addToken(caster, "Caster", 1, 0);
  const hostile = addToken(env.addActor(), "Hostile", -1, 100);
  addToken(env.addActor(), "Ally", 1, 100);
  addToken(env.addActor(), "Distant", -1, 1200);
  const protectedHostile = addToken(env.addActor(), "Protected", -1, 110);
  await env.jjk.setKindEffect(protectedHostile.actor, "fallingBlossomDefense", { name: "Falling Blossom" });
  assert.equal(env.jjk.activityEnergyProfile(caster, attack).cost, 4);
  await env.jjk.setKindEffect(caster, "domain", { name: source.name, flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  const state = { open: true, openingId: "love-1", domainItemUuid: domain.uuid, sceneId: scene.id, tokenUuid: casterToken.uuid, x: 50, y: 50, radius: 30 };
  await env.jjk.setDomain(caster, state);
  assert.equal(env.jjk.activityEnergyProfile(caster, attack).cost, 0);
  assert.equal(env.jjk.activityEnergyProfile(caster, innate).cost, 0);
  assert.equal(env.jjk.activityEnergyProfile(caster, { id: source.flags.jjk5e.domainActivity, item: domain }).cost, 20);
  await env.Hooks.run("dnd5e.postUseActivity", attack, {}, {});
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 0);
  assert.equal(copiedItem.flags.jjk5e.copied.uses, 1);
  assert.equal(env.jjk.trueMutualLovePulse(caster, pulse), null);
  env.game.combat = { id: "combat", started: true, round: 1 };
  assert.deepEqual([...env.jjk.trueMutualLovePulse(caster, pulse).targets], [hostile]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), true);
  await Promise.all([env.jjk.postTrueMutualLovePulse(caster, pulse), env.jjk.postTrueMutualLovePulse(caster, pulse)]);
  assert.equal(env.chat.filter(entry => /TrueMutualLove.Resolve/.test(entry.content)).length, 1);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), false);
  await env.jjk.setDomain(caster, { ...state, openingId: "love-2" });
  assert.ok(env.jjk.trueMutualLovePulse(caster, pulse));
  casterToken.x = 1200;
  assert.equal(env.jjk.activityEnergyProfile(caster, attack).cost, 4);
  assert.equal(env.jjk.trueMutualLovePulse(caster, pulse), null);
  await env.jjk.setDomain(caster, { ...state, domainItemUuid: innateItem.uuid });
  assert.equal(env.jjk.activityEnergyProfile(caster, attack).cost, 4);
  assert.deepEqual(env.errors, []);
});

test("Zero Gravity applies only its own failed saves and releases the selected lift before other effects expire", async () => {
  const env = createEnv();
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const source = structuredClone(technique("Domain Expansion: Zero Gravity"));
  const caster = env.addActor({ items: [source, { name: "Gravity Field" }, { name: "Boosted System" }] });
  const item = caster.items.find(owned => owned.name === source.name);
  const [pulse, release] = ["pulse", "release"].map(mode => {
    const [id] = Object.entries(item.flags.jjk5e.zeroGravityActivities).find(([, key]) => key === mode);
    return Object.assign(item.system.activities[id], { id, item, actor: caster });
  });
  const scene = { id: "zero-gravity", grid: { size: 100, distance: 5 }, tokens: [] };
  const make = (id, x) => {
    const token = { id, uuid: `Scene.${scene.id}.Token.${id}`, name: id, parent: scene, actor: env.addActor(), x, y: 0 };
    scene.tokens.push(token);
    return token;
  };
  const first = make("First", 100), second = make("Second", 200), outsider = make("Outsider", 4000);
  const warded = make("Warded", 100);
  env.game.scenes.set(scene.id, scene);
  const fight = { id: "gravity-combat", sceneId: scene.id, started: true, round: 1, turn: 0,
    turns: [first, second].map(token => ({ tokenId: token.id, actor: token.actor })) };
  env.game.combat = fight;
  await env.jjk.setKindEffect(caster, "domain", { name: item.name, flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  await env.jjk.setDomain(caster, { open: true, openingId: "gravity-opening", domainItemUuid: item.uuid,
    sceneId: scene.id, x: 50, y: 50, radius: 30 });
  await env.jjk.setKindEffect(warded.actor, "fallingBlossomDefense", { name: "Defense" });
  first.actor.concentration = { effects: new Set(["original"]) };
  first.actor.endConcentration = async () => first.actor.concentration.effects.clear();
  first.actor.rollSavingThrow = async () => { throw new Error("the domain pulse must not ask for a saving throw"); };
  const [unrelated] = await first.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Other effect", statuses: ["restrained"] }]);
  env.game.user.targets = new Set([first, outsider]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), false);
  env.game.user.targets = new Set([first, warded]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), false);
  env.game.user.targets = new Set([first, second]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), true);
  await env.Hooks.run("dnd5e.postUseActivity", pulse, {}, {});
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", pulse, {}, {}), false);
  const makeCard = (request, id) => {
    const flags = new Map([["zeroGravityRequest", request]]);
    return { uuid: `ChatMessage.${id}`, getFlag: (_scope, key) => flags.get(key), setFlag: async (_scope, key, value) => flags.set(key, value) };
  };
  const req = env.chat.find(entry => entry.flags?.jjk5e?.zeroGravityRequest?.mode === "pulse").flags.jjk5e.zeroGravityRequest;
  const card = makeCard(req, "pulse");
  assert.deepEqual(await Promise.all([env.jjk.applyZeroGravityCard(card), env.jjk.applyZeroGravityCard(makeCard(req, "repeat"))]), [true, false]);
  assert.equal(first.actor.concentration.effects.size, 0);
  assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", first.actor), false);
  const attack = { subject: { actor: first.actor } };
  env.jjk.onPreRollAttack(attack, {});
  assert.equal(attack.disadvantage, true);
  const save = { ability: "con", subject: first.actor };
  assert.equal(env.Hooks.call("dnd5e.preRollSavingThrowV2", save, {}, {}), true);
  assert.equal(save.disadvantage, undefined);
  assert.ok(first.actor.effects.some(effect => effect.statuses.includes("stunned")));
  assert.ok(env.jjk.zeroGravityDisoriented(second.actor));

  env.game.user.targets = new Set([first]);
  await env.Hooks.run("dnd5e.postUseActivity", release, {}, {});
  const releaseRequest = env.chat.find(entry => entry.flags?.jjk5e?.zeroGravityRequest?.mode === "release").flags.jjk5e.zeroGravityRequest;
  assert.equal(await env.jjk.applyZeroGravityCard(makeCard(releaseRequest, "release")), true);
  assert.equal(env.jjk.zeroGravityDisoriented(first.actor), false);
  assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", first.actor), true);
  assert.ok(first.actor.effects.some(effect => effect.statuses.includes("stunned")));
  assert.ok(first.actor.effects.has(unrelated.id));
  fight.turn = 2;
  await env.jjk.expireTurnBoundConditions(fight);
  assert.equal(second.actor.effects.some(effect => effect.statuses.includes("stunned")), false);
  assert.ok(env.jjk.zeroGravityDisoriented(second.actor));
  await env.jjk.domainClosed(caster);
  assert.equal(env.jjk.zeroGravityDisoriented(second.actor), false);
  assert.ok(first.actor.effects.some(effect => effect.statuses.includes("stunned")));
  await env.jjk.expireTurnBoundConditions(fight, true);
  assert.equal(first.actor.effects.some(effect => effect.statuses.includes("stunned")), false);
  assert.ok(first.actor.effects.has(unrelated.id));
  assert.deepEqual(env.errors, []);
});

test("Antigravity Shield can protect another creature while dodging and uses the caster's damage reduction", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const source = structuredClone(technique("Antigravity Shield"));
  source.flags.jjk5e.gmGranted = true;
  const caster = env.addActor({ system: { details: { level: 9 }, abilities: { cha: { value: 18 } } }, items: [source,
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "10", spent: 0 } } }] });
  const actor = env.addActor({ system: { details: { level: 1 } } });
  const attacker = env.addActor();
  const item = caster.items.find(owned => owned.name === source.name);
  const id = item.flags.jjk5e.antigravityShieldAlly;
  const activity = { ...item.system.activities[id], id, item, actor: caster };
  assert.equal(activity.activation.type, "reaction");
  assert.equal(env.jjk.activityEnergyProfile(caster, activity).cost, 2);
  const scene = { id: "shield-test", grid: { size: 100, distance: 5, units: "ft" }, tokens: [] };
  const make = (tokenActor, id, x) => {
    const doc = { id, actor: tokenActor, parent: scene, width: 1, height: 1 };
    const token = { id, actor: tokenActor, document: doc, center: { x, y: 0 } };
    doc.object = token;
    scene.tokens.push(doc);
    return token;
  };
  const origin = make(caster, "Caster", 0), recipient = make(actor, "Recipient", 100), distant = make(attacker, "Far", 200);
  caster.getActiveTokens = () => [origin];
  env.game.scenes.set(scene.id, scene);
  env.context.canvas = { scene, grid: { measurePath: ([a, b]) => ({ distance: Math.abs(b.x - a.x) / 20 }) } };
  env.game.combat = { id: "shield-combat", sceneId: scene.id, started: true, round: 1, turn: 0,
    combatant: { id: "attacker", actor: attacker }, turns: [{ actor: attacker }, { actor: caster }] };
  env.game.user.isGM = false;
  env.game.user.targets = new Set([recipient]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {}), false);
  await caster.createEmbeddedDocuments("ActiveEffect", [{ name: "Dodge", statuses: ["dodging"] }]);
  env.game.user.targets = new Set([distant]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {}), false);
  env.game.user.targets = new Set([origin]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {}), false);
  env.game.user.targets = new Set([recipient]);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, {}, {}), true);
  await env.Hooks.run("dnd5e.postUseActivity", activity, {}, {});
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 2);

  const template = source.effects.find(effect => effect.flags?.jjk5e?.antigravityShield);
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [{ ...structuredClone(template), origin: item.uuid }]);
  let update;
  effect.updateSource = changes => { update = changes; };
  env.jjk.resolveOverTimeDC(effect, effect);
  await effect.update(update);
  assert.equal(effect.changes.find(change => change.key === "system.traits.dm.amount.fire").value, "-(4 + 9)");
  assert.equal(effect.changes.some(change => change.key === "system.traits.dm.amount.psychic"), false);
  const attack = { subject: { actor: attacker } };
  env.jjk.onPreRollAttack(attack, {});
  assert.equal(attack.disadvantage, true);
  env.game.user.targets = new Set([distant]);
  const anotherAttack = { subject: { actor: attacker } };
  env.jjk.onPreRollAttack(anotherAttack, {});
  assert.equal(anotherAttack.disadvantage, undefined);
  env.game.user.isGM = true;
  await env.jjk.expireTurnBoundConditions(env.game.combat);
  assert.ok(actor.effects.has(effect.id));
  env.game.combat.turn = 1;
  await env.jjk.expireTurnBoundConditions(env.game.combat);
  assert.equal(actor.effects.has(effect.id), false);
  assert.deepEqual(env.errors, []);
});

test("True Mutual Love casts one eligible copy against the current domain hostiles and keeps its last-use card usable", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const source = structuredClone(technique("Domain Expansion: True Mutual Love"));
  const caster = env.addActor({ items: [source,
    { name: "Copied flash", type: "spell", flags: { jjk5e: { technique: "Limitless", ceCosts: { flash: 4 }, copied: { uses: 1, max: 1 }, gmGranted: true } } },
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "24", spent: 0 } } }] });
  const [domain, item] = [source.name, "Copied flash"].map(name => caster.items.find(owned => owned.name === name));
  const flash = { id: "flash", name: "Flash", item, actor: caster, type: "damage", activation: { type: "action" },
    target: { affects: { type: "creature", count: "1" } }, use() {} };
  const utility = { ...flash, id: "utility", type: "utility" };
  item.system.activities = { contents: [utility, flash] };
  const pulseId = source.flags.jjk5e.trueMutualLovePulse;
  const pulse = Object.assign(domain.system.activities[pulseId], { id: pulseId, item: domain, actor: caster });
  const scene = { id: "mutual-action", grid: { size: 100, distance: 5 }, tokens: [] };
  const addToken = (actor, id, disposition, x, hidden = false) => {
    const token = { id, uuid: `Scene.${scene.id}.Token.${id}`, parent: scene, actor, name: id, disposition, x, y: 0, hidden };
    token.object = { id, document: token, actor };
    scene.tokens.push(token);
    return token;
  };
  const casterToken = addToken(caster, "Caster", 1, 0);
  const hostile = addToken(env.addActor(), "Hostile", -1, 100);
  const hidden = addToken(env.addActor(), "Hidden", -1, 100, true);
  const ally = addToken(env.addActor(), "Ally", 1, 100);
  addToken(env.addActor(), "Far", -1, 2000);
  env.game.scenes.set(scene.id, scene);
  env.game.user.targets = new Set([ally.object]);
  env.context.canvas = { scene, tokens: {} };
  env.context.canvas.tokens.setTargets = ids => { env.game.user.targets = new Set(scene.tokens.filter(doc => ids.includes(doc.id)).map(doc => doc.object)); };
  env.game.combat = { id: "combat", started: true, round: 1, turn: 0, combatant: { id: "caster-turn", actor: caster } };
  await env.jjk.setKindEffect(caster, "domain", { name: domain.name, flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  const state = { open: true, openingId: "love", domainItemUuid: domain.uuid, sceneId: scene.id, tokenUuid: casterToken.uuid, x: 50, y: 50, radius: 30 };
  await env.jjk.setDomain(caster, state);
  assert.equal(await env.jjk.postTrueMutualLovePulse(caster, pulse), true);
  const request = env.chat.find(entry => entry.flags?.jjk5e?.mutualLoveRequest).flags.jjk5e.mutualLoveRequest;
  const flags = new Map([["mutualLoveRequest", request]]);
  const card = { getFlag: (_scope, key) => flags.get(key), setFlag: async (_scope, key, value) => flags.set(key, value),
    unsetFlag: async (_scope, key) => flags.delete(key) };
  let cancel = true;
  let launches = 0;
  const nativeSnapshots = [];
  item.clone = async (_data, context) => {
    assert.equal(context.parent, caster);
    assert.equal(context.keepId, true);
    const copy = { id: item.id, actor: caster, name: item.name, type: item.type, flags: item.flags,
      toObject: () => ({ _id: item.id, name: item.name, system: { activities: { flash: { ...changes } } } }) };
    let changes;
    const activity = { ...flash, item: copy, activation: { ...flash.activation }, updateSource(data) {
      changes = data;
      this.activation.type = data["activation.type"];
    }, async use(usage, dialog, message) {
      assert.equal(this.activation.type, "special");
      assert.equal(changes["target.affects.count"], "2");
      assert.equal(changes["range.units"], "spec");
      assert.equal(usage.consume.action, false);
      assert.equal(dialog.configure, false);
      assert.equal(message.rollMode, "gm");
      assert.deepEqual([...usage.midiOptions.targetsToUse], [hostile.object, hidden.object]);
      assert.deepEqual([...env.game.user.targets], env.game.modules.get("midi-qol").active ? [ally.object] : [hostile.object, hidden.object]);
      assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, usage, dialog, message), true);
      assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, usage, message), true);
      if (cancel) return undefined;
      launches++;
      const result = { message: { update: async update => { assert.ok(caster.items.has(item.id)); nativeSnapshots.push(update); } } };
      await env.Hooks.run("dnd5e.postActivityConsumption", activity, usage, message);
      await env.Hooks.run("dnd5e.postUseActivity", activity, usage, result);
      await env.Hooks.run("dnd5e.postUseActivity", activity, usage, result);
      return result;
    } };
    copy.system = { activities: new Map([[flash.id, activity]]) };
    return copy;
  };
  assert.equal(env.jjk.mutualLoveChoices(caster).length, 1);
  env.jjk.actionTurn(caster).action = true;
  env.game.combat.round = 2;
  assert.equal(await env.jjk.castMutualLove(card), false);
  env.game.combat.round = 1;
  env.prompts.push(0, 0);
  assert.equal(await env.jjk.castMutualLove(card), false);
  assert.equal(flags.has("mutualLoveStatus"), false);
  assert.equal(item.flags.jjk5e.copied.uses, 1);
  assert.deepEqual([...env.game.user.targets], [ally.object]);
  cancel = false;
  env.game.modules.get("midi-qol").active = true;
  assert.deepEqual(await Promise.all([env.jjk.castMutualLove(card), env.jjk.castMutualLove(card)]), [true, false]);
  assert.equal(launches, 1);
  assert.equal(flags.get("mutualLoveStatus"), "cast");
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 0);
  assert.equal(!!env.jjk.actionTurn(caster).action, true);
  assert.equal(caster.items.has(item.id), false);
  assert.equal(env.jjk.mimicryBaseUseAllowed(flash, {}), false);
  assert.equal(nativeSnapshots.length, 1);
  assert.equal(nativeSnapshots[0]["flags.dnd5e.item.data"]._id, item.id);
  assert.equal(flash.activation.type, "action");
  assert.deepEqual([...env.game.user.targets], [ally.object]);
  assert.deepEqual(env.errors, []);
});

test("Chimera Shadow Garden makes regular shikigami free inside the opening and keeps other costs", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const sources = ["Domain Expansion: Chimera Shadow Garden", "Divine Dogs", "Well’s Unknown Abyss"].map(name => technique(name));
  const caster = env.addActor({ items: sources.map(source => structuredClone(source)) });
  const [garden, dogs, well] = sources.map(source => caster.items.find(item => item.name === source.name));
  const summon = { ...dogs.system.activities.mcfefVYZhnhS45Sw, id: "mcfefVYZhnhS45Sw", item: dogs, actor: caster };
  const abyss = { id: well.flags.jjk5e.abyssFusion, item: well, actor: caster, type: "utility" };
  const clones = { id: "sRX9BbTTQJ3Dyvq3", item: garden, actor: caster, type: "utility" };
  const scene = { id: "garden-cost", grid: { size: 100, distance: 5 }, tokens: [] };
  const token = { uuid: "Scene.garden-cost.Token.caster", parent: scene, actor: caster, x: 0, y: 0 };
  scene.tokens.push(token);
  env.game.scenes.set(scene.id, scene);
  assert.equal(env.jjk.activityEnergyProfile(caster, summon).cost, 1);
  await env.jjk.setKindEffect(caster, "domain", { name: garden.name, flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  await env.jjk.setDomain(caster, { open: true, openingId: "garden", domainItemUuid: garden.uuid, sceneId: scene.id,
    tokenUuid: token.uuid, x: 50, y: 50, radius: 30 });
  assert.equal(env.jjk.activityEnergyProfile(caster, summon).cost, 0);
  assert.equal(env.jjk.activityEnergyProfile(caster, abyss, { scaling: 4 }).cost, 2);
  assert.equal(env.jjk.activityEnergyProfile(caster, clones).cost, 1);
  token.x = 2000;
  assert.equal(env.jjk.activityEnergyProfile(caster, summon).cost, 1);
});

test("Chimera places paid unlinked copies from the customized native profile inside its opening", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const garden = structuredClone(technique("Domain Expansion: Chimera Shadow Garden"));
  const dogs = structuredClone(technique("Divine Dogs"));
  const caster = env.addActor({ items: [garden, dogs,
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }],
  system: { details: { level: 18 }, abilities: { wis: { value: 14 } } } });
  const [domain, item] = [garden, dogs].map(source => caster.items.find(owned => owned.name === source.name));
  const base = item.system.activities.mcfefVYZhnhS45Sw;
  const profile = base.profiles[0];
  const source = env.addActor({ name: "Personal Divine Dog", type: "npc", system: { attributes: { hp: { max: 42 } } },
    prototypeToken: { width: 1, height: 1 } });
  profile.uuid = source.uuid;
  profile.name = source.name;
  env.Actor.fetchExisting = async uuid => uuid === source.uuid ? source : null;
  let outside = true;
  Object.assign(base, { id: base._id, item, actor: caster,
    async getPlacement(_token, chosen) { return Array.from({ length: Number(chosen.count) }, (_, index) => ({ x: outside ? 4000 : 100 + index * 100, y: 0 })); },
    async getChanges(template) { return { actorUpdates: { hp: template.system.attributes.hp.max }, tokenUpdates: { actorLink: true } }; },
    async getTokenData({ actor, placement, actorUpdates, tokenUpdates }) { return { actorId: actor.id, ...placement, ...tokenUpdates, delta: actorUpdates }; }
  });
  const placed = [];
  let cancelCreation = true;
  const scene = { id: "garden-copy", grid: { size: 100, distance: 5 }, tokens: [],
    async createEmbeddedDocuments(type, data) { assert.equal(type, "Token"); if (cancelCreation) return []; placed.push(...data); return data; } };
  const token = { uuid: "Scene.garden-copy.Token.caster", parent: scene, actor: caster, x: 0, y: 0, disposition: 1 };
  scene.tokens.push(token);
  env.game.scenes.set(scene.id, scene);
  env.context.canvas = { scene };
  env.game.combat = { id: "garden-combat", started: true, round: 1, turn: 0, combatant: { id: "caster-turn", actor: caster } };
  await env.jjk.setKindEffect(caster, "domain", { name: domain.name, flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  await env.jjk.setDomain(caster, { open: true, openingId: "garden", domainItemUuid: domain.uuid, sceneId: scene.id,
    tokenUuid: token.uuid, x: 50, y: 50, radius: 30 });
  const price = env.jjk.activityEnergyProfile(caster, base, {}, { outsideDomain: true }).cost;
  assert.equal(price, 1);
  const id = garden.flags.jjk5e.gardenCopies;
  const launcher = domain.system.activities[id];
  Object.assign(launcher, { id, item: domain, actor: caster });
  profile.name = "Mahoraga (custom)";
  assert.equal(env.jjk.gardenCopyProfiles(caster).some(entry => entry.prof === profile), false);
  profile.name = source.name;
  env.prompts.push({ index: env.jjk.gardenCopyProfiles(caster).findIndex(entry => entry.prof === profile), count: 2 });
  assert.equal(await env.jjk.promptGardenCopies(caster, launcher), true);
  const request = env.chat.find(entry => entry.flags?.jjk5e?.gardenCopyRequest).flags.jjk5e.gardenCopyRequest;
  assert.equal(request.cost, price * 2);
  assert.equal(request.source, source.uuid);
  const flags = new Map([["gardenCopyRequest", request]]);
  const card = { uuid: "ChatMessage.garden-copies", getFlag: (_scope, key) => flags.get(key),
    setFlag: async (_scope, key, value) => flags.set(key, value), unsetFlag: async (_scope, key) => flags.delete(key) };
  const pool = env.jjk.findPool(caster);
  assert.equal(await env.jjk.placeGardenCopies(card), false);
  assert.equal(pool.system.uses.spent, 0);
  outside = false;
  assert.equal(env.jjk.gardenCopyRequest(caster, { ...request, count: 3, cost: 3 }), null);
  assert.equal(await env.jjk.placeGardenCopies(card), false);
  assert.equal(pool.system.uses.spent, 0);
  assert.equal(flags.has("gardenCopyStatus"), false);
  cancelCreation = false;
  assert.deepEqual(await Promise.all([env.jjk.placeGardenCopies(card), env.jjk.placeGardenCopies(card)]), [true, false]);
  assert.equal(placed.length, 2);
  assert.equal(pool.system.uses.spent, 2);
  assert.equal(flags.get("gardenCopyStatus"), "placed");
  assert.equal(env.jjk.gardenCopyWindow(caster).available, 0);
  for (const copy of placed) {
    assert.equal(copy.actorId, source.id);
    assert.equal(copy.actorLink, false);
    assert.equal(copy.delta.hp, 42);
    assert.equal(copy.flags.jjk5e.gardenCopy, "garden");
    assert.equal(copy.flags.jjk5e.summon.activityId, base.id);
  }
  const engine = env.game.modules.get("jjk5e").api.summons;
  const registered = { ...placed[0], parent: scene, uuid: "Scene.garden-copy.Token.first-copy", id: "first-copy", actor: source };
  assert.equal(await engine.register(registered, env.game.user.id), true);
  assert.equal(engine.readRegistry(caster).entries[placed[0].flags.jjk5e.summon.id].gardenCopy, "garden");
  assert.equal(profile.count, "1");
  assert.equal(await env.jjk.placeGardenCopies(card), false);
  assert.deepEqual(env.errors, []);
});

test("A Totality plan uses a recorded fallen profile and leaves CE, the profiles and losses intact", async () => {
  const env = createEnv();
  await env.boot();
  const templates = [technique("Divine Dogs"), technique("Trial"), technique("Totality")];
  const [dogAct, gamaAct] = [templates[0].system.activities.mcfefVYZhnhS45Sw, templates[1].system.activities.CgMIB2UA7oyD1B7b];
  const makeProfile = (activity, name, hp, cr) => env.addActor({ _id: activity.profiles[0].uuid.split(".").at(-1),
    name, type: "npc", system: { details: { cr }, traits: { size: "med" },
      attributes: { hp: { max: hp, value: hp }, ac: { flat: 13 }, movement: { walk: 30 } },
      abilities: { str: { value: 15 }, dex: { value: 12 }, con: { value: 14 }, wis: { value: 10 }, cha: { value: 8 } } } });
  const dog = makeProfile(dogAct, "Divine Dogs", 25, 2);
  const gama = makeProfile(gamaAct, "Gama", 21, 1);
  const caster = env.addActor({ flags: { jjk5e: { fallenShikigami: ["Gama"] } },
    items: [...templates.map(source => structuredClone(source)), { name: "Cursed Energy", type: "feat",
      flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }] });
  const [dogs, trial, item] = templates.map(source => caster.items.find(record => record.name === source.name));
  const id = templates[2].flags.jjk5e.totalityPlan;
  const activity = { ...templates[2].system.activities[id], id, item, actor: caster };
  env.prompts.push({ base: `${dogs.id}:${dogAct._id}:${dogAct.profiles[0]._id}`,
    donor: `${trial.id}:${gamaAct._id}:${gamaAct.profiles[0]._id}` });
  await env.Hooks.run("dnd5e.postUseActivity", activity, {}, {});
  const card = env.chat.find(entry => /TotalityStats/.test(entry.content));
  assert.match(card.content, /Divine Dogs \+ Gama/);
  assert.match(card.content, /"cost":1\.5/);
  assert.match(card.content, /"hp":46/);
  assert.equal(env.jjk.poolValue(env.jjk.findPool(caster)), 20);
  assert.deepEqual(caster.getFlag("jjk5e", "fallenShikigami"), ["Gama"]);
  assert.equal(dog.system.attributes.hp.max, 25);
  assert.equal(gama.system.attributes.hp.max, 21);
  card.uuid = "ChatMessage.totality";
  card.setFlag = async (_scope, key, value) => { card.flags.jjk5e[key] = value; };
  let click;
  const button = { addEventListener(_name, callback) { click = callback; } };
  await env.Hooks.run("renderChatMessageHTML", card, { querySelector: selector => selector === "[data-jjk5e-totality-draft]" ? button : null });
  await click({ preventDefault() {} });
  const draft = env.game.actors.find(record => record.flags.jjk5e?.totalityDraft?.use === card.uuid);
  assert.ok(draft);
  assert.equal(draft.flags.jjk5e.personalFor, caster.uuid);
  assert.equal(draft.flags.jjk5e.totalityDraft.cost, 1.5);
  assert.equal(draft.system.attributes.hp.max, 46);
  assert.equal(draft.system.attributes.movement.walk, 60);
  assert.equal(draft.system.details.cr, 3);
  assert.equal(card.flags.jjk5e.totalityDraft.actor, draft.uuid);
  await click({ preventDefault() {} });
  assert.equal(env.game.actors.filter(record => record.flags.jjk5e?.totalityDraft?.use === card.uuid).length, 1);
});

test("Offensive Infinity and Reversal Red obey the chosen CE cap and use the correct damage at base and scaled cost", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ system: { abilities: { wis: { value: 16 }, cha: { value: 20 } } },
    flags: { jjk5e: { ceAbility: "wis" } } });
  const offensive = technique("Offensive Infinity");
  const red = technique("Reversal Red");
  const plans = [[offensive, "080Ss5xCYIYFDac7", 2, 2, 3], [offensive, "hmDEOeOosWC6PZ1p", 3, 3, 3],
    [red, "douy3a4rcRjk6FVc", 4, 2, 6]];
  for (const [item, id, dice, extra, cap] of plans) {
    const activity = { ...item.system.activities[id], id, item };
    const parts = activity.damage.parts;
    assert.deepEqual(parts.map(part => [part.number, part.denomination, part.scaling.mode, part.scaling.number]),
      [[dice, 8, "whole", extra]]);
    assert.equal(activity.damage.onSave, "half");
    assert.deepEqual(activity.save.dc, { calculation: "", formula: "@jjk.cedc" });
    assert.equal(activity.consumption.scaling.max, "max(1, @jjk.cemod)");
    const profile = scaling => env.jjk.activityEnergyProfile(actor, activity, { scaling });
    assert.equal(profile(0).cost, cap === 6 ? 2 : 1);
    assert.equal(profile(2).cost, cap);
    assert.equal(profile(2).blocked, null);
    assert.equal(profile(3).blocked, "invalid");
  }
});

test("Ten Shadows has a free hostile ritual, a tamed paid path, and a GM override", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Trial");
  const actor = env.addActor({ items: [structuredClone(source),
    { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "30", spent: 0 } } }] });
  const item = actor.items.find(value => value.name === source.name);
  const rules = source.flags.jjk5e.tenShadowsTrial;
  const first = "CgMIB2UA7oyD1B7b";
  const ritual = { ...source.system.activities[rules.ritual], id: rules.ritual, actor, item };
  const paid = { ...source.system.activities[first], id: first, actor, item };
  const profile = ritual.profiles.find(entry => rules.profiles[entry._id] === "Gama");
  assert.equal(ritual.profiles.length, 9);
  // The world has the creatures that its GM imported.
  for (const { uuid, name } of ritual.profiles) if (!env.game.actors.get(uuid.split(".").at(-1))) env.addActor({ _id: uuid.split(".").at(-1), name, type: "npc" });
  for (const name of Object.values(rules.paid)) assert.ok(Object.values(rules.profiles).includes(name));
  assert.equal(ritual.range.value, "30");
  assert.equal(env.jjk.activityEnergyProfile(actor, ritual).cost, 0);
  assert.equal(env.jjk.activityEnergyProfile(actor, paid).cost, 1);
  env.game.user.isGM = false;
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", paid, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", paid, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preSummon", ritual, profile), true);
  const opts = { tokenUpdates: { disposition: 1, actorLink: true } };
  assert.equal(env.Hooks.call("dnd5e.preSummonToken", ritual, profile, opts), true);
  assert.equal(opts.tokenUpdates.disposition, -1);
  assert.equal(opts.tokenUpdates.actorLink, false);
  assert.equal(opts.tokenUpdates.flags.jjk5e.tenShadowsRitual, true);
  await actor.setFlag("jjk5e", "techTrackers", { shadows: { list: { Gama: "tamed" } } });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", paid, {}), true);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", paid, {}), true);
  assert.equal(env.Hooks.call("dnd5e.preSummon", ritual, profile), false);
  env.game.user.isGM = true;
  assert.equal(env.Hooks.call("dnd5e.preSummon", ritual, profile), true);
});

test("Ten Shadows counts two Divine Dogs and the rabbit swarm as groups across different items", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ system: { details: { level: 3 } } });
  const dogs = technique("Divine Dogs"), trial = technique("Trial");
  const activity = (item, id) => ({ ...item.system.activities[id], id, item, actor });
  const oneDog = activity(dogs, "mcfefVYZhnhS45Sw");
  const twoDogs = activity(dogs, "ajQ0RdpMMz5EBr4j");
  const gama = activity(trial, "CgMIB2UA7oyD1B7b");
  const rabbit = activity(trial, "y1WkAUYBMEjnrzyj");
  await actor.setFlag("jjk5e", "techTrackers", { shadows: { list: { Gama: "tamed", "Rabbit Escape": "tamed" } } });
  const entry = (id, activityId, state = "active") => ({ id, state, activityId, technique: "Ten Shadows" });
  const live = {
    dog1: entry("dog1", oneDog.id),
    rabbit1: entry("rabbit1", rabbit.id),
    opposed: entry("opposed", trial.flags.jjk5e.tenShadowsTrial.ritual),
    gone: entry("gone", gama.id, "dismissed")
  };
  await actor.setFlag("jjk5e", "summonRegistry", { entries: live });
  env.game.user.isGM = false;
  assert.equal(env.Hooks.call("dnd5e.preSummon", oneDog, oneDog.profiles[0]), true, "the second dog does not take a third slot");
  assert.equal(env.Hooks.call("dnd5e.preSummon", twoDogs, twoDogs.profiles[0]), false, "only two dogs total");
  assert.equal(env.Hooks.call("dnd5e.preSummon", gama, gama.profiles[0]), false);
  assert.equal(env.Hooks.call("dnd5e.preSummon", rabbit, rabbit.profiles[0]), false, "one rabbit swarm");
  live.rabbit1.state = "dismissed";
  await actor.setFlag("jjk5e", "summonRegistry", { entries: live });
  assert.equal(env.Hooks.call("dnd5e.preSummon", gama, gama.profiles[0]), true, "ritual opponents and dismissed summons do not count");
});

test("Limitless distinguishes the reaction from the 2 CE upkeep and scales the pull radius and damage", async () => {
  const infinity = technique("Infinity");
  const reaction = activities(infinity).find(activity => activity.activation.type === "reaction");
  const upkeep = activities(infinity).find(activity => activity.name.startsWith("Sustain"));
  assert.deepEqual([infinity.flags.jjk5e.ceCosts[reaction._id], infinity.flags.jjk5e.ceCosts[upkeep._id]], [1, 2]);
  assert.equal(infinity.flags.jjk5e.activityLevel[reaction._id], 11);
  assert.equal(infinity.flags.jjk5e.activityLevel[upkeep._id], 11);
  assert.equal(reaction.effects[0]._id, infinity.system.activities["57UvuIahfVf5dojK"].effects[0]._id);

  const env = createEnv();
  await env.boot();
  const cast = activities(technique("Lapse Blue")).find(activity => activity.type === "save");
  for (const ce of [1, 3, 5]) {
    const radius = await new env.context.Roll(cast.target.template.size, { scaling: ce }).evaluate();
    assert.equal(radius.total, 5 * ce);
  }
  assert.deepEqual(cast.damage.parts[1].scaling, { mode: "whole", number: 1 });
  assert.equal(cast.consumption.scaling.max, "max(1, @jjk.cemod)");
  assert.equal(activities(technique("Offensive Infinity"))[0].target.affects.type, "creature");
  const voidItem = technique("Domain Expansion: Unlimited Void");
  assert.deepEqual(activities(voidItem).find(activity => activity.type === "save").target.affects, { type: "creature", choice: true });
  assert.equal(voidItem.effects[0].duration.rounds, undefined);
});

test("Ten Shadows uses Acrobatics and Athletics checks and a distinct level-11 reversal", async () => {
  const trap = technique("Shadow Manipulation").system.activities.mHQIg1Nb1IHki6pW;
  const garden = technique("Domain Expansion: Chimera Shadow Garden");
  const sink = garden.system.activities.GQu9YEvPfIvJ2hPT;
  for (const check of [trap, sink]) {
    assert.equal(check.type, "check");
    assert.equal(check.save, undefined);
    assert.deepEqual(check.check.associated, ["acr"]);
    assert.equal(check.check.dc.formula, "@jjk.cedc");
  }
  const sinking = garden.effects.find(effect => effect._id === sink.effects[0]._id);
  const escape = parseOverTime(sinking.changes[0].value.replace("JJKORIGINDC", "17"));
  assert.deepEqual([escape.turn, escape.rollType, escape.ability, escape.dc], ["start", "skill", "ath", 17]);

  const light = technique("Light Manipulation");
  const flash = activities(light).find(activity => activity.name.startsWith("Shadow flash"));
  assert.equal(light.flags.jjk5e.ceCosts[flash._id], 6);
  assert.equal(light.flags.jjk5e.activityMinLevel[flash._id], 11);
  assert.equal(flash.activation.type, "bonus");
  assert.equal(flash.target.template.size, "20");
  assert.deepEqual(flash.save.ability, ["con"]);
  const effect = light.effects.find(effect => effect._id === flash.effects[0]._id);
  assert.deepEqual(effect.statuses, ["blinded"]);
  assert.equal(effect.duration.rounds, 10);
  assert.match(effect.changes[0].value, /turn=start, saveAbility=con/);

  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ type: "character", system: { details: { level: 10 } } });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { ...flash, id: flash._id, item: light, actor }, {}), false);
  assert.match(env.notes.at(-1)[1], /ActivityLevel/);
});

test("Shadow Manipulation skips Acrobatics in the user's domain and attaches an end-of-turn escape save", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Shadow Manipulation");
  const caster = env.addActor({ items: [structuredClone(source),
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const victim = env.addActor();
  victim.system.abilities.str.save = 2;
  victim.system.abilities.dex.save = { value: 5 };
  const item = caster.items.find(value => value.name === source.name);
  const id = source.flags.jjk5e.shadowTrapDomain;
  const trap = { ...source.system.activities[id], id, item, actor: caster };
  assert.equal(trap.activation.type, "bonus");
  assert.equal(env.jjk.activityEnergyProfile(caster, trap).cost, 2);
  const scene = { id: "S", grid: { size: 100, distance: 5 }, tokens: [] };
  env.game.scenes.set(scene.id, scene);
  const target = { actor: victim, parent: scene, x: 100, y: 100, width: 1, height: 1 };
  scene.tokens.push(target);
  env.game.user.targets = new Set([target]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", trap, {}), false);
  await env.jjk.setKindEffect(caster, "domain", { name: "Domain", flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  await env.jjk.setDomain(caster, { open: true, openingId: "active", sceneId: scene.id, x: 0, y: 0, radius: 30 });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", trap, {}), true, JSON.stringify(env.notes.at(-1)));
  target.x = 1000;
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", trap, {}), false);
  const effect = { ...structuredClone(source.effects.find(entry => entry._id === trap.effects[0]._id)),
    origin: item.uuid, parent: victim, updateSource(updates) { Object.assign(this, updates); } };
  env.jjk.resolveOverTimeDC(effect, effect);
  const escape = parseOverTime(effect.changes[0].value);
  assert.deepEqual([escape.turn, escape.rollType, escape.ability, escape.saveRemove], ["end", "save", "dex", true]);
});

test("Madness Enhancement uses the confirmed hit's scaling and locks after use on the same turn", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Madness Enhancement");
  const caster = env.addActor({ items: [structuredClone(source), structuredClone(technique("Obsession and Insanity"))] });
  caster.system.details.level = 11;
  caster.system.attributes.prof = 4;
  const victim = env.addActor();
  const item = caster.items.find(value => value.name === source.name);
  const id = source.flags.jjk5e.facelessActivities.enhancement;
  const hit = { ...source.system.activities[id], id, item, actor: caster };
  assert.equal(hit.useConditionText, undefined);
  env.game.user.targets = new Set([{ actor: victim }]);
  env.game.combat = { id: "fight", started: true, round: 1, turn: 0 };
  assert.equal(env.jjk.facelessActivityAllowed(caster, hit), false);
  await caster.createEmbeddedDocuments("ActiveEffect", [{ flags: { jjk5e: { madnessInducement: true } } }]);
  assert.equal(env.jjk.facelessActivityAllowed(caster, hit), true);
  assert.equal(env.jjk.activityEnergyProfile(caster, hit, { scaling: 3 }).cost, 3);
  await env.jjk.recordFacelessActivity(caster, hit);
  assert.equal(env.jjk.facelessActivityAllowed(caster, hit), false);
  env.game.combat.turn++;
  assert.equal(env.jjk.facelessActivityAllowed(caster, hit), true);
  const marker = structuredClone(source.effects.find(effect => effect._id === hit.effects[0]._id));
  marker.origin = item.uuid;
  marker.flags.dnd5e = { scaling: 3 };
  await victim.createEmbeddedDocuments("ActiveEffect", [marker]);
  await env.settle();
  assert.equal(env.jjk.corruptionTotalOf(victim), 20);
});

test("Rumination snapshots the selected creature's dice and gives disadvantage only to its linked save above 50%", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Maximum: Rumination");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const victim = env.addActor();
  const other = env.addActor();
  const item = caster.items.find(value => value.name === source.name);
  const id = source.flags.jjk5e.facelessActivities.rumination;
  const activity = { ...source.system.activities[id], id, item, actor: caster };
  assert.equal(env.jjk.activityEnergyProfile(caster, activity).cost, 6);
  env.game.user.targets = new Set([{ actor: victim }]);
  const card = { data: {} };
  assert.equal(env.jjk.prepareRumination(caster, card), false);
  await victim.setFlag("jjk5e", "mentalCorruption", { total: 50, rooted: true });
  assert.equal(env.jjk.prepareRumination(caster, card), true);
  assert.equal(card.data.flags.jjk5e.rumination.disadvantage, false);
  await victim.setFlag("jjk5e", "mentalCorruption", { total: 65, rooted: true });
  const update = {};
  const temporary = { ...activity, item: { id: item.id }, toObject: () => structuredClone(source.system.activities[id]),
    updateSource: changes => Object.assign(update, changes) };
  assert.equal(env.jjk.prepareRumination(caster, card, temporary), true);
  assert.equal(update["damage.parts"][0].custom.formula, "6d10");
  assert.equal(item.system.activities[id].damage.parts[0].number, 1);
  env.game.messages = new Map([["rumination", { flags: card.data.flags }]]);
  const rollMessage = { data: { system: { origin: "rumination" } } };
  await victim.setFlag("jjk5e", "mentalCorruption", { total: 25, rooted: true });
  env.game.user.targets = new Set([{ actor: other }]);
  const damage = { subject: activity, rolls: [{ parts: ["1d10", "2"] }] };
  env.jjk.ruminationDamage(damage, rollMessage);
  assert.deepEqual([...damage.rolls[0].parts], ["6d10", "2"]);
  const chosenSave = { subject: victim }, unrelatedSave = { subject: other };
  env.Hooks.call("dnd5e.preRollSavingThrowV2", chosenSave, {}, rollMessage);
  env.Hooks.call("dnd5e.preRollSavingThrowV2", unrelatedSave, {}, rollMessage);
  assert.equal(chosenSave.disadvantage, true);
  assert.equal(unrelatedSave.disadvantage, undefined);
});

test("Theia Mania requires selected creatures inside its domain and records one pulse per round", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Theia Mania");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const item = caster.items.find(value => value.name === source.name);
  const id = source.flags.jjk5e.facelessActivities.theia;
  item.system.activities[id].id = id;
  const pulse = { ...item.system.activities[id], item, actor: caster };
  const scene = { id: "theia", grid: { size: 100, distance: 5 }, tokens: [] };
  env.game.scenes.set(scene.id, scene);
  const target = { actor: env.addActor(), parent: scene, x: 0, y: 0, width: 1, height: 1, disposition: 1 };
  scene.tokens.push(target);
  env.game.user.targets = new Set([target]);
  env.game.combat = { id: "fight", started: true, round: 1, turn: 0 };
  assert.equal(env.jjk.facelessActivityAllowed(caster, pulse), false);
  await env.jjk.setKindEffect(caster, "domain", { name: "Theia Mania", flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  await env.jjk.setDomain(caster, { open: true, openingId: "theia-1", domainItemUuid: item.uuid, sceneId: scene.id, x: 0, y: 0, radius: 30 });
  assert.equal(env.jjk.domainOpen(caster), true);
  assert.equal(env.jjk.canUseDomainActivity(caster, pulse), true);
  target.x = 1000;
  assert.equal(env.jjk.facelessActivityAllowed(caster, pulse), false);
  target.x = 0;
  assert.equal(env.jjk.facelessActivityAllowed(caster, pulse), true);
  await env.jjk.recordFacelessActivity(caster, pulse);
  assert.equal(env.jjk.facelessActivityAllowed(caster, pulse), false);
  env.game.combat.round++;
  assert.equal(env.jjk.facelessActivityAllowed(caster, pulse), true);
});

test("Dark Binding pins a selected shadow until the shared effect is removed and preserves GM movement", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const source = structuredClone(technique("Dark Binding"));
  source.flags.jjk5e.gmGranted = true;
  const pin = source.system.activities.Zcv5CmDFLDrHq7ee;
  assert.equal(source.flags.jjk5e.ceCosts[pin._id], 3);
  assert.equal(pin.range.units, "spec");
  assert.equal(pin.target.affects.type, "creature");
  assert.equal(pin.useConditionText, undefined);
  assert.equal(pin.effects.length, 0);
  const binding = source.effects.find(effect => effect.flags?.jjk5e?.darkBinding);
  assert.deepEqual(binding.statuses, ["grappled", "restrained"]);
  const caster = env.addActor({ items: [source, { name: "Fist", type: "weapon" }, { name: "Sword", type: "weapon" },
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const [item, fist, sword] = [source.name, "Fist", "Sword"].map(name => caster.items.find(owned => owned.name === name));
  fist.system.activities = { unarmed: { type: "attack", item: fist, attack: { type: { classification: "unarmed" } } } };
  sword.system.activities = { sword: { type: "attack", item: sword, name: "Slash" } };
  const victim = env.addActor();
  const token = { actor: victim, x: 100, y: 100, elevation: 0 };
  env.game.user.targets = new Set([token]);
  const activity = { ...pin, id: pin._id, uuid: `${item.uuid}.Activity.${pin._id}`, item, actor: caster, use: async usage => {
    assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, usage, {}, {}), true);
    assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, usage, {}), true);
    await env.Hooks.run("dnd5e.postUseActivity", activity, usage, {});
    return true;
  } };
  env.prompts.push({ index: "1", outcome: "hit" }, { index: "0", outcome: "miss" }, { index: "0", outcome: "hit" });
  assert.equal(await env.jjk.promptShadowAttack(caster, activity), false);
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 0);
  assert.equal(await env.jjk.promptShadowAttack(caster, activity), true);
  assert.equal(env.chat.at(-1).flags.jjk5e.shadowResult, undefined);
  assert.equal(await env.jjk.promptShadowAttack(caster, activity), true);
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 6);
  assert.deepEqual(env.errors, []);
  const result = env.chat.find(entry => entry.flags?.jjk5e?.shadowResult)?.flags.jjk5e.shadowResult;
  assert.ok(result);
  assert.equal(result.weapon, sword.uuid);
  const flags = new Map([["shadowResult", result]]);
  const card = { id: "binding-result", getFlag: (_scope, key) => flags.get(key), setFlag: async (_scope, key, value) => flags.set(key, value) };
  assert.equal(await env.jjk.applyShadowResult(card, 0), true);
  assert.equal(await env.jjk.applyShadowResult(card, 0), false);
  const pinEffect = victim.effects.find(effect => effect.flags?.jjk5e?.darkBinding);
  assert.equal(pinEffect.flags.jjk5e.shadowPinWeapon, sword.uuid);
  assert.equal(victim.system.attributes.hp.value, 50);
  const [other] = await victim.createEmbeddedDocuments("ActiveEffect", [{ statuses: ["restrained"] }]);
  assert.equal(env.Hooks.call("preUpdateToken", token, { x: 200 }, {}), true);
  env.game.user.isGM = false;
  assert.equal(env.Hooks.call("preUpdateToken", token, { x: 200 }, {}), false);
  assert.equal(env.Hooks.call("preUpdateToken", token, { elevation: 5 }, {}), false);
  assert.equal(env.Hooks.call("preUpdateToken", token, { x: 100, rotation: 90 }, {}), true);
  await pinEffect.delete();
  assert.equal(env.Hooks.call("preUpdateToken", token, { y: 200 }, {}), true);
  assert.ok(victim.effects.has(other.id));
  assert.deepEqual(env.errors, []);
});

test("Void Steps preserves other invisibility and ends on attacks or using another technique", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Void Steps");
  const actor = env.addActor({ items: [structuredClone(source)] });
  const item = actor.items.find(owned => owned.name === source.name);
  const id = source.flags.jjk5e.voidStepsHide;
  const hide = { ...source.system.activities[id], id, item, actor };
  const invisible = source.effects.find(effect => effect._id === hide.effects[0]._id);
  assert.equal(invisible.flags.dae?.specialDuration, undefined);
  const addInvisibility = async () => (await actor.createEmbeddedDocuments("ActiveEffect", [invisible]))[0];
  const voidSteps = await addInvisibility();
  const [other] = await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Other invisibility", statuses: ["invisible"] }]);

  await env.Hooks.run("dnd5e.postUseActivity", hide, {}, {});
  assert.ok(actor.effects.has(voidSteps.id));
  await env.Hooks.run("dnd5e.postUseActivity", { id: "spell", type: "utility", actor, item: { type: "spell", actor } }, {}, {});
  assert.ok(actor.effects.has(voidSteps.id));
  await env.Hooks.run("dnd5e.rollAttackV2", [], { subject: { actor } });
  assert.ok(actor.effects.has(voidSteps.id));
  await env.Hooks.run("dnd5e.rollAttackV2", [{ total: 12 }], { subject: { actor } });
  await env.settle();
  assert.ok(!actor.effects.has(voidSteps.id));
  assert.ok(actor.effects.has(other.id));

  const midiAttack = await addInvisibility();
  await env.Hooks.run("midi-qol.AttackRollComplete", { actor, attackRoll: { total: 17 } });
  assert.ok(!actor.effects.has(midiAttack.id));

  const afterAttack = await addInvisibility();
  const followup = { id: "technique", type: "utility", actor, item: { type: "feat", actor, flags: { jjk5e: { technique: "Fate" } } } };
  await env.Hooks.run("dnd5e.postUseActivity", followup, {}, {});
  assert.ok(!actor.effects.has(afterAttack.id));

  const brightLight = await addInvisibility();
  const end = activities(source).find(activity => activity.name === "End Void Steps invisibility");
  await env.Hooks.run("dnd5e.postUseActivity", { ...end, id: end._id, item, actor }, {}, {});
  assert.ok(!actor.effects.has(brightLight.id));
  assert.ok(actor.effects.has(other.id));
});

test("Void Steps casts Pass Without Trace for 2 CE with one-hour concentration and chosen creatures", () => {
  const source = technique("Void Steps");
  const trail = source.system.activities.fGhCrm4JNr846uYP;
  assert.equal(source.flags.jjk5e.ceCosts[trail._id], 2);
  assert.deepEqual(trail.duration, { value: "1", units: "hour", concentration: true, override: true });
  assert.equal(trail.target.template.size, "30");
  assert.deepEqual(trail.target.affects, { type: "creature", choice: true });
  const effect = source.effects.find(entry => entry._id === trail.effects[0]._id);
  assert.equal(effect.duration.seconds, 3600);
  assert.equal(effect.changes[0].key, "system.skills.ste.bonuses.check");
  assert.equal(effect.changes[0].value, "+10");
  const vision = source.effects.find(entry => entry.transfer);
  assert.deepEqual(vision.changes.map(({ key, value, mode }) => [key, value, mode]), [["system.attributes.senses.ranges.darkvision", "200", 4]]);
});

test("Shadow Strike can cast Minor Illusion as an action within 5 feet without spending CE", () => {
  const source = technique("Shadow Strike");
  const illusion = activities(source).find(activity => activity.name === "Minor Illusion through your shadow");
  assert.equal(illusion.activation.type, "action");
  assert.deepEqual(illusion.range, { value: "5", units: "ft", override: true });
  assert.deepEqual(illusion.duration, { value: "1", units: "minute", override: true });
  assert.equal(source.flags.jjk5e.ceCosts[illusion._id], undefined);
  assert.equal(illusion.consumption.spellSlot, false);
});

test("Merciful Shadow rolls the exact chosen attack without applying damage or rolling on a miss", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const source = structuredClone(technique("Merciful Shadow"));
  source.flags.jjk5e.gmGranted = true;
  const caster = env.addActor({ items: [source, { name: "Weapon", type: "weapon" },
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "10", spent: 0 } }, flags: { jjk5e: { cePool: true } } }],
    system: { details: { level: 6 }, abilities: { wis: { value: 16 } } } });
  const item = caster.items.find(owned => owned.name === source.name);
  const weapon = caster.items.find(owned => owned.type === "weapon");
  weapon.system.isVersatile = true;
  const calls = [];
  env.context.CONFIG.Dice = { DamageRoll: { build: async (...args) => {
    calls.push(args);
    return [{ total: 9 }, { total: 3 }];
  } } };
  const attack = { type: "attack", item: weapon, name: "Attack", getDamageConfig: config => ({ ...config }) };
  weapon.system.activities = { original: attack };
  const target = { id: "target", uuid: "Scene.s.Token.target", actor: env.addActor() };
  env.game.user.targets = new Set([target]);
  const id = "4GIP7jlbxOCUYosw";
  const activity = { ...item.system.activities[id], id, uuid: `${item.uuid}.Activity.${id}`, item, actor: caster,
    use: async usage => {
      const plan = env.jjk.shadowAttackPlan(caster, activity, usage);
      assert.ok(plan);
      assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, usage, {}, {}), true);
      assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, usage, {}), true);
      await env.Hooks.run("dnd5e.postUseActivity", activity, usage, {});
      assert.deepEqual(env.errors, []);
      return true;
    }
  };
  assert.equal(env.jjk.activityEnergyProfile(caster, activity).cost, 2);
  env.prompts.push({ index: "0", outcome: "critical", twoHanded: true });
  assert.equal(await env.jjk.promptShadowAttack(caster, activity), true);
  assert.equal(calls[0][0].isCritical, true);
  assert.equal(calls[0][0].attackMode, "twoHanded");
  assert.equal(calls[0][0].subject, attack);
  assert.equal(calls[0][2].create, false);
  assert.ok(env.chat.some(entry => /"total":18,"base":12,"bonus":6/.test(entry.content)));
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 2);
  env.prompts.push({ index: "0", outcome: "miss" });
  await env.jjk.promptShadowAttack(caster, activity);
  assert.equal(calls.length, 1);
  assert.ok(env.chat.some(entry => /ShadowKiller.Miss/.test(entry.content)));
  env.prompts.push(null);
  assert.equal(await env.jjk.promptShadowAttack(caster, activity), false);
  assert.equal(env.jjk.shadowAttackPlan(caster, activity, {}), null);
  assert.equal(env.jjk.findPool(caster).system.uses.spent, 4);
});

test("Shadows of Mortality marks only the selected damage roll and preserves unrelated Black Flash", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Shadows of Mortality");
  const caster = env.addActor({ items: [structuredClone(source)], system: { details: { level: 11 }, abilities: { wis: { value: 16 } } } });
  const item = caster.items.find(owned => owned.name === source.name);
  const victim = env.addActor();
  const target = { id: "target", actor: victim };
  env.game.combat = { started: true, round: 1, turn: 0, turns: [{ tokenId: "caster" }, { tokenId: target.id }] };
  assert.equal(env.jjk.mortalityCritical(target), true);
  env.game.combat.turn = 1;
  assert.equal(env.jjk.mortalityCritical(target), false);
  victim.statuses = new Set(["surprised"]);
  env.game.combat.round = 2;
  assert.equal(env.jjk.mortalityCritical(target), true);
  const calls = [];
  env.context.CONFIG.Dice = { DamageRoll: { build: async (...args) => {
    calls.push(args);
    return [{ total: 16 }];
  } } };
  const attack = { item: { name: "Original attack" }, getDamageConfig: config => ({ ...config }) };
  const activity = { id: "11e01xD5dgvWWq2W", item, actor: caster };
  await caster.setFlag("jjk5e", "pendingBlackFlash", { activityUuid: "attack" });
  const config = { subject: { actor: caster, uuid: "attack" }, isCritical: true, rolls: [{ parts: ["1d8"] }] };
  await env.jjk.resolveShadowAttack(caster, activity, { attack, targets: [target], hit: true, critical: true });
  env.jjk.onPreRollDamage(config, calls[0][2]);
  assert.equal(config.rolls[0].options.jjkShadowSuppressBlackFlash, true);
  assert.equal(config.rolls[0].options.critical, undefined);
  assert.deepEqual(caster.getFlag("jjk5e", "pendingBlackFlash"), { activityUuid: "attack" });
  assert.match(env.chat.at(-1).content, /"total":28,"base":16,"bonus":12/);
});

test("Zero Hour uses one full weapon roll for all three selected creatures", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Zero Hour");
  const caster = env.addActor({ items: [structuredClone(source), { name: "Spear", type: "weapon" }],
    system: { abilities: { wis: { value: 16 } } } });
  const item = caster.items.find(owned => owned.name === source.name);
  const weapon = caster.items.find(owned => owned.type === "weapon");
  let rolled = 0;
  env.context.CONFIG.Dice = { DamageRoll: { build: async () => {
    rolled++;
    return [{ total: 7 }];
  } } };
  const attack = { type: "attack", item: weapon, name: "Strike", getDamageConfig: config => ({ ...config }) };
  weapon.system.activities = { original: attack };
  env.game.user.targets = new Set(["A", "B", "C"].map(name => ({ name, actor: env.addActor({ name }) })));
  const id = source.flags.jjk5e.zeroHourPulse;
  const pulse = { ...item.system.activities[id], id, uuid: `${item.uuid}.Activity.${id}`, item, actor: caster,
    use: async usage => {
      const plan = env.jjk.shadowAttackPlan(caster, pulse, usage);
      assert.ok(plan);
      return env.jjk.resolveShadowAttack(caster, pulse, plan);
    }
  };
  env.prompts.push({ index: "0" });
  assert.equal(await env.jjk.promptShadowAttack(caster, pulse), true);
  assert.equal(rolled, 1);
  assert.match(env.chat.at(-1).content, /A, B, C/);
  assert.match(env.chat.at(-1).content, /PulseResult.*"total":19,"base":7,"bonus":12/);
});

test("the active GM applies each registered Shadow Killer result once and only to its original target", async () => {
  const env = createEnv();
  await env.boot();
  const first = env.addActor({ name: "First" }), second = env.addActor({ name: "Second" });
  const applications = [];
  first.applyDamage = async amounts => applications.push({ actor: first.uuid, amounts: structuredClone(amounts) });
  second.applyDamage = async amounts => applications.push({ actor: second.uuid, amounts: structuredClone(amounts) });
  const result = { total: 18, type: "healing",
    targets: [{ uuid: first.uuid, actor: first.uuid }, { uuid: second.uuid, actor: second.uuid }] };
  const flags = new Map([["shadowResult", result]]);
  const card = { id: "shadow-result", getFlag: (_scope, key) => flags.get(key), setFlag: async (_scope, key, value) => flags.set(key, value) };
  env.game.user.isGM = false;
  assert.equal(await env.jjk.applyShadowResult(card, 0), false);
  env.game.user.isGM = true;
  assert.deepEqual(await Promise.all([env.jjk.applyShadowResult(card, 0), env.jjk.applyShadowResult(card, 0)]), [true, false]);
  assert.equal(await env.jjk.applyShadowResult(card, 0), false);
  assert.equal(await env.jjk.applyShadowResult(card, 1), true);
  assert.deepEqual(applications, [first, second].map(actor => ({ actor: actor.uuid, amounts: [{ value: 18, type: "healing" }] })));
  assert.equal(flags.get("shadowResultApplied.0"), "applied");
  assert.equal(flags.get("shadowResultApplied.1"), "applied");

  const invalid = { ...result, type: "necrotic", targets: [{ uuid: first.uuid, actor: second.uuid }] };
  flags.clear();
  flags.set("shadowResult", invalid);
  assert.equal(await env.jjk.applyShadowResult(card, 0), false);
  assert.equal(applications.length, 2);

  flags.set("shadowResult", result);
  first.applyDamage = async () => { throw new Error("Unknown HP update outcome"); };
  await assert.rejects(env.jjk.applyShadowResult(card, 0), /Unknown HP update outcome/);
  assert.equal(flags.get("shadowResultApplied.0"), "pending");
  assert.equal(await env.jjk.applyShadowResult(card, 0), false);
});

test("Zero Hour checks the opening, eligible creatures, and once-per-round use", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Zero Hour");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const item = caster.items.find(owned => owned.name === source.name);
  const id = source.flags.jjk5e.zeroHourPulse;
  const activity = item.system.activities[id];
  activity.id = id;
  const pulse = { ...activity, item, actor: caster };
  const scene = { id: "zero-hour", grid: { size: 100, distance: 5 }, tokens: [] };
  env.game.scenes.set(scene.id, scene);
  const targets = [0, 1, 2, 3].map(n => ({
    actor: env.addActor(), parent: scene, x: n * 100, y: 0, width: 1, height: 1
  }));
  scene.tokens.push(...targets);
  env.game.user.targets = new Set(targets.slice(0, 3));
  env.game.combat = { id: "fight", started: true, round: 1 };

  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), false);
  assert.equal(env.jjk.onPreRollDamage({ subject: pulse }, {}), false);
  const ward = await env.jjk.setKindEffect(caster, "domain", { name: "Zero Hour", flags: { jjk5e: { domainOpen: true } } });
  await env.settle();
  const opening = { open: true, openingId: "zero-1", domainItemUuid: item.uuid, sceneId: scene.id, x: 0, y: 0, radius: 30 };
  await env.jjk.setDomain(caster, opening);
  const activation = {};
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse, activation), true);
  env.game.messages = new Map([["zero-card", { flags: activation.data.flags }]]);
  const damage = { data: { system: { origin: "zero-card" } } };
  env.game.user.targets.add(targets[3]);
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), false);
  env.game.user.targets.delete(targets[3]);
  targets[0].x = 1000;
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), false);
  targets[0].x = 0;
  const defense = await env.jjk.setKindEffect(targets[0].actor, "fallingBlossomDefense", { name: "Falling Blossom" });
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), false);
  await defense.delete();
  await env.Hooks.run("dnd5e.postUseActivity", pulse, {}, {});
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), false);
  env.game.combat.round++;
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), true);
  await env.jjk.recordDomainPulse(caster, "zeroHourPulse");
  await env.jjk.setDomain(caster, { ...opening, openingId: "zero-2" });
  assert.equal(env.jjk.zeroHourUseAllowed(caster, pulse), true);
  assert.equal(env.jjk.onPreRollDamage({ subject: pulse }, damage), false);
  await ward.delete();
  assert.equal(env.jjk.onPreRollDamage({ subject: pulse }, {}), false);
});

test("Face of Wisdom protects its caster and blocks their own Madness Inducement in both directions", async () => {
  const env = createEnv();
  await env.boot();
  const face = technique("Face of Wisdom"), madness = technique("Madness Inducement");
  const caster = env.addActor({ items: [structuredClone(face), structuredClone(madness)] });
  const [faceItem, madnessItem] = [face, madness].map(source => caster.items.find(item => item.name === source.name));
  const faceId = face.flags.jjk5e.facelessActivities.wisdom, madnessId = madness.flags.jjk5e.facelessActivities.madness;
  const activate = { ...face.system.activities[faceId], id: faceId, item: faceItem, actor: caster };
  const induce = { ...madness.system.activities[madnessId], id: madnessId, item: madnessItem, actor: caster };
  const auraId = madness.flags.jjk5e.facelessActivities.aura;
  const aura = { ...madness.system.activities[auraId], id: auraId, item: madnessItem, actor: caster };
  env.game.time = { worldTime: 100 };
  assert.equal(env.jjk.activityEnergyProfile(caster, activate).cost, 6);
  assert.equal(activate.target.affects.type, "self");
  assert.equal(env.jjk.facelessActivityAllowed(caster, aura), false);
  const [timer] = await caster.createEmbeddedDocuments("ActiveEffect", [madness.effects.find(effect => effect.flags.jjk5e.madnessInducement)]);
  assert.equal(env.jjk.facelessActivityAllowed(caster, aura), true);
  assert.equal(env.jjk.facelessActivityAllowed(caster, activate), false);
  await env.jjk.recordFacelessActivity(caster, activate);
  assert.equal(env.jjk.activeFaceOfWisdom(caster), undefined);
  await timer.delete();

  assert.equal(env.jjk.facelessActivityAllowed(caster, activate), true);
  await env.jjk.recordFacelessActivity(caster, activate);
  const protection = env.jjk.activeFaceOfWisdom(caster);
  assert.equal(protection.flags.jjk5e.faceOfWisdomUntil, 220);
  assert.equal(protection.duration.seconds, 120);
  assert.ok(protection.changes.some(change => change.key === "system.traits.dr.value" && change.value === "psychic"));
  assert.equal(env.jjk.jjkConsumptionGate(induce, {}), false);
  const blockedTimer = new env.ActiveEffect({ flags: { jjk5e: { madnessInducement: true } } }, caster);
  assert.equal(env.Hooks.call("preCreateActiveEffect", blockedTimer, {}), false);
  const oldAuraCard = new env.ActiveEffect({ flags: { jjk5e: { madnessCap: true, mentalCorruption: 5 } },
    origin: madnessItem.uuid }, env.addActor());
  assert.equal(env.Hooks.call("preCreateActiveEffect", oldAuraCard, {}), false);
  for (const ability of ["int", "wis", "cha", "dex"]) {
    const config = { subject: caster, ability };
    env.Hooks.call("dnd5e.preRollSavingThrowV2", config, {}, {});
    assert.equal(!!config.advantage, ability !== "dex");
  }
  env.game.time.worldTime = 220;
  assert.equal(env.jjk.facelessActivityAllowed(caster, induce), true);
  await env.jjk.recordFacelessActivity(caster, { ...activate, duration: { units: "round", value: "10" } });
  assert.equal(env.jjk.activeFaceOfWisdom(caster).flags.jjk5e.faceOfWisdomUntil, 280);
});

test("shared Face of Wisdom depends on the caster effect and lasts only for its remaining time", async () => {
  const env = createEnv();
  await env.boot();
  env.game.time = { worldTime: 10 };
  const source = technique("Face of Wisdom");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const target = env.addActor();
  const item = caster.items.find(owned => owned.name === source.name);
  const { wisdom, shareWisdom } = source.flags.jjk5e.facelessActivities;
  const activate = { ...source.system.activities[wisdom], id: wisdom, item, actor: caster };
  const share = { ...source.system.activities[shareWisdom], id: shareWisdom, item, actor: caster };
  const template = source.effects.find(effect => effect._id === share.effects[0]._id);
  const recipient = new env.ActiveEffect({ ...structuredClone(template), origin: item.uuid }, target);
  const updates = {};
  recipient.updateSource = changes => Object.assign(updates, changes);
  assert.equal(env.jjk.prepareFaceOfWisdomEffect(recipient), false);
  await env.jjk.recordFacelessActivity(caster, activate);
  const active = env.jjk.activeFaceOfWisdom(caster);
  env.game.time.worldTime = 40;
  env.game.user.targets = new Set([{ actor: caster }]);
  assert.equal(env.jjk.facelessActivityAllowed(caster, share), false);
  env.game.user.targets = new Set([{ actor: target }]);
  assert.equal(env.jjk.facelessActivityAllowed(caster, share), true);
  env.jjk.prepareFaceOfWisdomEffect(recipient);
  assert.equal(updates.duration.seconds, 90);
  assert.equal(updates["flags.dnd5e.dependentOn"], active.uuid);
  const [shared] = await target.createEmbeddedDocuments("ActiveEffect", [structuredClone(template)]);
  assert.equal(env.jjk.activeFaceOfWisdom(target), undefined);
  const targetSave = { subject: target, ability: "wis" };
  env.Hooks.call("dnd5e.preRollSavingThrowV2", targetSave, {}, {});
  assert.equal(targetSave.advantage, true);
  active.getDependents = () => [shared];
  await active.update({ disabled: true });
  assert.ok(!target.effects.has(shared.id));
  await active.delete();
  assert.equal(env.jjk.prepareFaceOfWisdomEffect(recipient), false);
});

test("Theia Mania's initiative pulse increases corruption and remembers its source DC", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Theia Mania");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const item = caster.items.find(owned => owned.name === source.name);
  const pulse = source.system.activities[source.flags.jjk5e.facelessActivities.theia];
  const marker = source.effects.find(effect => effect._id === pulse.effects[0]._id);
  const victim = env.addActor({ flags: { jjk5e: { mentalCorruption: { total: 20, rooted: false } } } });
  await victim.createEmbeddedDocuments("ActiveEffect", [{ ...structuredClone(marker), origin: item.uuid }]);
  await env.settle();
  assert.equal(env.jjk.corruptionTotalOf(victim), 25);
  assert.equal(victim.getFlag("jjk5e", "mentalCorruption").recoveryDC, env.jjk.jjkRollData(caster).cedc);
  assert.ok(!victim.effects.some(effect => effect.flags?.jjk5e?.mentalCorruption === 5));
});

test("Theia Mania lowers native rolls only for a token inside its active domain", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Theia Mania");
  const caster = env.addActor({ items: [structuredClone(source)] });
  const item = caster.items.find(owned => owned.name === source.name);
  const scene = { id: "scene", grid: { size: 100, distance: 5 }, tokens: [] };
  scene.tokens.get = id => scene.tokens.find(token => token.id === id);
  env.game.scenes.set(scene.id, scene);
  const affected = env.addActor({ flags: { jjk5e: { mentalCorruption: { total: 39, rooted: true } } } });
  const makeToken = (id, x) => ({ id, actor: affected, parent: scene, x, y: 0, width: 1, height: 1 });
  const inside = makeToken("inside", 25), outside = makeToken("outside", 900);
  scene.tokens.push(inside, outside);
  affected.getActiveTokens = () => [inside, outside];
  const open = { open: true, openingId: "theia-1", domainItemUuid: item.uuid, sceneId: scene.id, x: 0, y: 0, radius: 20 };
  const roll = (type, subject = affected) => ({ subject, hookNames: [type], rolls: [{ parts: ["4"] }, { parts: ["2"] }] });
  const speaker = token => ({ data: { speaker: { scene: scene.id, token } } });
  const check = roll("skill");
  const ward = await env.jjk.setKindEffect(caster, "domain", { name: "Theia Mania", flags: { jjk5e: { domainOpen: true } } });
  await env.jjk.setDomain(caster, open);
  env.Hooks.call("dnd5e.preRollV2", check, {}, speaker("inside"));
  env.Hooks.call("dnd5e.preRollV2", check, {}, speaker("inside"));
  assert.deepEqual(check.rolls.map(roll => roll.parts), [["4", "-3"], ["2", "-3"]]);
  const damage = roll("damage", { item: { actor: affected } });
  env.Hooks.call("dnd5e.preRollV2", damage, {}, speaker("inside"));
  assert.deepEqual(damage.rolls.map(roll => roll.parts), [["4", "-3"], ["2"]]);
  const save = roll("savingThrow");
  env.Hooks.call("dnd5e.preRollV2", save, {}, speaker("outside"));
  env.Hooks.call("dnd5e.preRollV2", save, {}, {});
  assert.deepEqual(save.rolls.map(roll => roll.parts), [["4"], ["2"]]);
  await ward.delete();
  env.Hooks.call("dnd5e.preRollV2", save, {}, speaker("inside"));
  assert.deepEqual(save.rolls.map(roll => roll.parts), [["4"], ["2"]]);
});

test("Madness Removal unlocks but does not reduce corruption on a successful long-rest save", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ flags: { jjk5e: { mentalCorruption: { total: 30, rooted: true, recoveryDC: 17 } } } });
  const requests = [];
  let total = 16;
  actor.rollSavingThrow = async config => { requests.push(config); return total == null ? [] : [{ total }]; };
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: true });
  await env.jjk.adjustCorruption(actor, -5);
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: false });
  assert.deepEqual(requests, []);
  const failedRest = { longRest: true };
  await env.Hooks.run("dnd5e.restCompleted", actor, failedRest);
  assert.equal(env.jjk.corruptionStateOf(actor).rooted, true);
  total = 17;
  await env.Hooks.run("dnd5e.restCompleted", actor, failedRest);
  assert.equal(requests.length, 1);
  total = null;
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: true });
  assert.equal(env.jjk.corruptionStateOf(actor).rooted, true);
  total = 17;
  await env.Hooks.run("dnd5e.restCompleted", actor, { longRest: true });
  assert.deepEqual(requests.map(config => [config.ability, config.target]), [["wis", 17], ["wis", 17], ["wis", 17]]);
  assert.equal(env.jjk.corruptionStateOf(actor).rooted, false);
  assert.equal(env.jjk.corruptionTotalOf(actor), 25);
  assert.equal(await env.jjk.adjustCorruption(actor, -5), 20);
  assert.equal(await env.jjk.adjustCorruption(actor, -20), 0);
});

test("the GM supplies the source DC when an older corruption ledger has none", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ flags: { jjk5e: { mentalCorruption: { up: 30, down: 5 } } } });
  const saves = [];
  actor.rollSavingThrow = async config => { saves.push(config); return [{ total: 22 }]; };
  env.game.user.isGM = false;
  assert.equal(await env.jjk.cleanseCorruptionOnLongRest(actor, { longRest: true }), false);
  assert.equal(saves.length, 0);
  env.game.user.isGM = true;
  env.prompts.push(18);
  assert.equal(await env.jjk.cleanseCorruptionOnLongRest(actor, { longRest: true }), true);
  assert.equal(saves[0].target, 18);
  assert.equal(env.jjk.corruptionStateOf(actor).rooted, false);
});

test("50% corruption ends native concentration and blocks concentration activities before use", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ flags: { jjk5e: { mentalCorruption: { total: 49, rooted: true } } } });
  actor.concentration = { effects: new Set(["current-concentration"]) };
  let ended = 0;
  actor.endConcentration = async () => { ended++; actor.concentration.effects.clear(); };
  const activity = { id: "spell", actor, item: {}, duration: { concentration: true } };
  assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", actor), true);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}), true);
  assert.equal(await env.jjk.adjustCorruption(actor, 1), 50);
  assert.equal(ended, 1);
  assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", actor), false);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}), false);
  assert.equal(env.Hooks.call("midi-qol.preItemRollV2", { workflow: { activity } }), false);
  const effect = { parent: actor, statuses: new Set(["concentrating"]) };
  assert.equal(env.Hooks.call("preCreateActiveEffect", effect, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { ...activity, duration: { concentration: false } }, {}), true);
  await env.jjk.adjustCorruption(actor, -5);
  assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", actor), true);
  assert.equal(ended, 1);
  assert.deepEqual(env.errors, []);
});

test("saved corruption at 50% also ends lingering concentration on load", async () => {
  const env = createEnv();
  const actor = env.addActor({ flags: { jjk5e: { mentalCorruption: { up: 55, down: 5 } } } });
  actor.concentration = { effects: new Set(["old-concentration"]) };
  actor.endConcentration = async () => actor.concentration.effects.clear();
  await env.boot();
  assert.equal(actor.concentration.effects.size, 0);
  assert.deepEqual(env.errors, []);
});

test("Obsession and Insanity rolls a direction on a failed Wisdom save once per affected turn", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Obsession and Insanity");
  assert.match(source.system.activities.NGTqV07N53HHPuSf.name, /affected creature's JJK panel/);
  const actor = env.addActor({ flags: { jjk5e: { mentalCorruption: { total: 90, rooted: true, recoveryDC: 17 } } } });
  const other = env.addActor();
  const saves = [];
  let result = null;
  actor.rollSavingThrow = async config => { saves.push(config); return result == null ? [] : [{ total: result }]; };
  env.game.combat = { id: "fight", started: true, round: 1, turn: 0, combatant: { actor: other } };
  assert.equal(await env.jjk.rollCorruptionDirection(actor), false);
  assert.equal(saves.length, 0);
  env.game.combat.combatant = { actor };
  assert.equal(await env.jjk.rollCorruptionDirection(actor), false);
  result = 16;
  env.dice.push(6);
  assert.equal(await env.jjk.rollCorruptionDirection(actor), true);
  assert.deepEqual(saves.map(({ ability, target }) => [ability, target]), [["wis", 17], ["wis", 17]]);
  const direction = env.chat.find(entry => entry.roll?.formula === "1d8");
  assert.equal(direction.roll.total, 6);
  assert.match(direction.flavor, /Corruption.Direction.SW/);
  assert.equal(await env.jjk.rollCorruptionDirection(actor), false);
  env.game.combat.round++;
  result = 17;
  assert.equal(await env.jjk.rollCorruptionDirection(actor), true);
  assert.equal(env.chat.filter(entry => entry.roll?.formula === "1d8").length, 1);
  env.game.combat.round--;
  assert.equal(await env.jjk.rollCorruptionDirection(actor), false);
});

test("Lightning Body adds the chosen CE ability to initiative, even when it is the lower modifier", async () => {
  const effect = technique("Lightning Body").effects.find(effect => effect.transfer);
  const bonus = effect.changes.find(change => change.key === "system.attributes.init.bonus");
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ system: { abilities: { wis: { value: 14 }, cha: { value: 20 } } },
    flags: { jjk5e: { ceAbility: "wis" } } });
  const roll = await new env.context.Roll(`0 ${bonus.value}`, { jjk: env.jjk.jjkRollData(actor) }).evaluate();
  assert.equal(roll.total, 2);
});

test("Limitless charges per range step for one or two travelers and preserves the prepared-circle price", async () => {
  const env = createEnv({ settings: { optionalRules: { sixEyesDependency: true } } });
  await env.boot();
  const item = technique("Teleportation");
  const actor = env.addActor();
  const single = item.system.activities.JwvU7XUNyvApOkhe;
  const pair = activities(item).find(activity => activity.target.affects.count === "2");
  const circle = item.system.activities.At7bjdMzlox5qjrP;
  const price = (activity, scaling = 0) => env.jjk.activityEnergyProfile(actor, { ...activity, id: activity._id, item }, { scaling }).cost;
  assert.deepEqual([single.target.affects.type, single.target.affects.count, pair.activation.type], ["creature", "1", "action"]);
  for (const activity of [single, pair]) assert.deepEqual(activity.consumption.scaling, { allowed: true, max: "" });
  assert.deepEqual([price(single, 6), price(pair, 6), price(circle)], [14, 28, 10]);
  await actor.createEmbeddedDocuments("Item", [{ name: "Six Eyes (Dormant)", type: "feat" }]);
  assert.deepEqual([price(single), price(pair), price(single, 6), price(pair, 6), price(circle)], [1, 2, 7, 14, 5]);
});

test("Maximum Output: Lapse Blue starts at 5 CE and permits moving only while concentrating", async () => {
  const env = createEnv({ settings: { optionalRules: { sixEyesDependency: true } } });
  await env.boot();
  const source = technique("Lapse Blue");
  const actor = env.addActor({ items: [structuredClone(source)], system: { abilities: { wis: { value: 24 } } } });
  const item = actor.items.find(value => value.name === source.name);
  const config = source.flags.jjk5e.lapseBlue;
  const resolve = id => ({ ...source.system.activities[id], id, item, actor });
  const normal = resolve(config.cast), maximum = resolve(config.maximum), move = resolve(config.move);
  assert.equal(normal.duration.units, "round");
  assert.deepEqual(maximum.duration, { units: "minute", value: "1", concentration: true, override: true });
  assert.deepEqual(maximum.damage.parts.map(part => part.number), [2, 5]);
  assert.equal(maximum.damage.parts[1].scaling.number, 1);
  assert.equal(maximum.consumption.scaling.max, "max(1, @jjk.cemod - 4)");
  const width = await new env.context.Roll(maximum.target.template.size, { scaling: 3 }).evaluate();
  assert.equal(width.total, 35);
  const profile = (activity, scaling) => env.jjk.activityEnergyProfile(actor, activity, { scaling });
  assert.equal(profile(maximum, 2).cost, 14, "Six Eyes dependency also doubles the scaling CE");
  assert.equal(profile(maximum, 3).blocked, "invalid");
  assert.equal(profile(normal, 6).cost, 14);
  await actor.update({ "system.abilities.wis.value": 18 });
  assert.equal(profile(maximum, 0).blocked, "invalid", "the five-CE minimum also requires a sufficient modifier");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", move, {}), false);
  await actor.createEmbeddedDocuments("ActiveEffect", [{ statuses: ["concentrating"], origin: "Item.other" }]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", move, {}), false);
  const [concentration] = await actor.createEmbeddedDocuments("ActiveEffect", [{
    statuses: ["concentrating"], origin: `${item.uuid}.Activity.${config.maximum}`
  }]);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", move, {}), true);
  await concentration.update({ disabled: true });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", move, {}), false);
});

test("Shadow Clones spends CE on a bonus action and caps the count at the chosen CE modifier", async () => {
  const env = createEnv();
  await env.boot();
  const item = technique("Domain Expansion: Chimera Shadow Garden");
  const actor = env.addActor({ system: { abilities: { wis: { value: 16 }, cha: { value: 20 } } },
    flags: { jjk5e: { ceAbility: "wis" } } });
  const clones = item.system.activities.sRX9BbTTQJ3Dyvq3;
  const activity = { ...clones, id: clones._id, item, actor };
  const profile = scaling => env.jjk.activityEnergyProfile(actor, activity, { scaling });
  for (const scaling of [0, 1, 2]) {
    assert.deepEqual([profile(scaling).cost, profile(scaling).blocked], [1 + scaling, null]);
    const count = await new env.context.Roll(clones.roll.formula, { scaling: 1 + scaling }).evaluate();
    assert.equal(count.total, 1 + scaling);
  }
  assert.equal(profile(3).blocked, "invalid");
  assert.equal(activity.activation.type, "bonus");
  assert.equal(activity.consumption.scaling.max, "max(1, @jjk.cemod)");
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}), false, "requires the user's domain");
  await actor.update({ "system.abilities.wis.value": 10 });
  assert.equal(profile(0).blocked, "invalid", "no clones at a CE modifier of zero");
});

test("Loud Blast has an action for the lightning attack and a separate thunder save without another action", async () => {
  const env = createEnv();
  await env.boot();
  const item = technique("Mythical Beast Amber Release");
  const attack = item.system.activities.nnPZ4RpD5UlygSib;
  const blast = item.system.activities.v32k7Qixy55vE2b9;
  const actor = env.addActor({ items: [structuredClone(item)] });
  const child = { ...blast, id: blast._id, item, actor };
  assert.equal(attack.activation.type, "action");
  assert.match(attack.description.chatFlavor, /hit or miss/);
  assert.deepEqual([blast.activation.type, blast.activation.value], ["special", null]);
  assert.deepEqual(blast.save.ability, ["con"]);
  assert.equal(blast.save.dc.formula, "@jjk.cedc");
  assert.equal(blast.target.template.size, "15");
  assert.equal(blast.damage.onSave, "half");
  assert.deepEqual([blast.damage.parts[0].number, blast.damage.parts[0].denomination, ...blast.damage.parts[0].types], [6, 6, "thunder"]);
  const effect = item.effects.find(effect => effect._id === blast.effects[0]._id);
  assert.equal(blast.effects[0].onSave, false);
  assert.deepEqual(effect.statuses, ["deafened"]);
  assert.deepEqual(effect.flags.dae.specialDuration, ["turnStartSource"]);
  await env.jjk.setAmberStage(actor, 1);
  assert.equal(env.jjk.amberUseAllowed(actor, child), false);
  await env.jjk.setAmberStage(actor, 2);
  assert.equal(env.jjk.amberUseAllowed(actor, child), true);
  assert.equal(env.jjk.activityEnergyProfile(actor, child).cost, 0);
});

test("Amber checks stage before payment and scales the beam only up to four extra CE", async () => {
  const env = createEnv();
  await env.boot();
  const amber = technique("Mythical Beast Amber Release");
  const actor = env.addActor({ items: [structuredClone(amber)] });
  const item = actor.items.find(i => i.name === amber.name);
  const activity = id => ({ ...amber.system.activities[id], id, item, actor });
  const release = activity("KCuyWY0C4k6wvr81");
  const beam = activity("mF6qqggdpt7QB4d9");
  const blast = activity("nnPZ4RpD5UlygSib");
  const deactivate = activity("u4ueAdiBFfCqe6X5");
  const manualAdvance = activity("yDAYfXhIIUeV17oo");
  assert.deepEqual(item.system.uses.recovery, []);
  assert.equal(release.consumption.targets[0].type, "itemUses");
  assert.equal(env.jjk.amberUseAllowed(actor, release), true);
  assert.equal(env.jjk.amberUseAllowed(actor, manualAdvance), true);
  env.game.user.isGM = false;
  assert.equal(env.jjk.amberUseAllowed(actor, manualAdvance), false);
  env.game.user.isGM = true;
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", beam, {}), false);
  await env.jjk.setAmberStage(actor, 2);
  assert.equal(env.jjk.amberUseAllowed(actor, release), false);
  assert.equal(env.jjk.amberUseAllowed(actor, blast), true);
  assert.equal(env.jjk.amberUseAllowed(actor, deactivate), false);
  await env.jjk.setAmberStage(actor, 5);
  assert.equal(env.jjk.amberUseAllowed(actor, beam), true);
  assert.equal(env.jjk.amberUseAllowed(actor, deactivate), true);
  assert.equal(env.jjk.activityEnergyProfile(actor, beam, { scaling: 4 }).cost, 10);
  assert.equal(env.jjk.activityEnergyProfile(actor, beam, { scaling: 5 }).blocked, "invalid");
  assert.deepEqual(beam.damage.parts[0].scaling, { mode: "whole", number: 1 });
  assert.equal(beam.save.dc.formula, "@jjk.cedc + max(0, @scaling - 1)");
  actor.rollSavingThrow = async () => [{ total: 30 }];
  await env.jjk.amberActivity(deactivate, {});
  await item.update({ "system.uses.spent": 1 });
  assert.equal(env.jjk.amberUseAllowed(actor, release), false);
  assert.equal(env.jjk.amberUseAllowed(actor, beam), false);
  assert.equal(env.jjk.freshData(item, amber).data.system.uses.spent, 1);
});

test("Amber saves while transformed and applies lasting exhaustion for success and failure", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Mythical Beast Amber Release");
  const actor = env.addActor({ items: [structuredClone(source)], system: { attributes: { exhaustion: 1 } } });
  const item = actor.items.find(value => value.name === source.name);
  const stage2 = { ...source.system.activities.O7Lv9UqDYo0UTJHp, id: "O7Lv9UqDYo0UTJHp", item, actor };
  await env.jjk.setAmberStage(actor, 2);
  const saves = [];
  let total;
  actor.rollSavingThrow = async data => {
    saves.push([data.ability, data.target, env.jjk.amberStageOf(env.jjk.amberCurrent(actor))]);
    return total == null ? [] : [{ total }];
  };
  assert.equal(await env.jjk.amberActivity(stage2, {}), false);
  assert.equal(actor.system.attributes.exhaustion, 1);
  assert.ok(env.jjk.amberCurrent(actor));
  total = 15;
  assert.equal(await env.jjk.amberActivity(stage2, {}), true);
  assert.equal(actor.system.attributes.exhaustion, 2);
  assert.equal(env.jjk.amberCurrent(actor), null);
  await env.jjk.setAmberStage(actor, 5);
  const stage5 = { ...source.system.activities.u4ueAdiBFfCqe6X5, id: "u4ueAdiBFfCqe6X5", item, actor };
  total = 29;
  assert.equal(await env.jjk.amberActivity(stage5, {}), true);
  assert.equal(actor.system.attributes.exhaustion, 6);
  assert.equal(stage5.type, "utility");
  assert.deepEqual(stage5.effects, []);
  assert.deepEqual(saves, [["con", 15, 2], ["con", 15, 2], ["con", 30, 5]]);
});

test("Cursed Claw modifies unarmed strikes and Fist weapons only while Amber is active", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ items: [structuredClone(technique("Mythical Beast Amber Release"))] });
  const damage = (classification, properties = [], range = "melee", parts = ["2d6", "4"]) => {
    const item = { name: "Attack item", type: "weapon", system: { properties } };
    return { subject: { type: "attack", attack: { type: { classification, value: range } }, item, actor },
      rolls: [{ parts, options: { type: "bludgeoning" } }] };
  };
  const ordinary = damage("unarmed");
  env.Hooks.call("dnd5e.preRollDamageV2", ordinary, {}, {});
  assert.equal(ordinary.rolls.length, 1);
  await env.jjk.setAmberStage(actor, 1);
  for (const config of [damage("unarmed"), damage("weapon", ["fist"])]) {
    env.Hooks.call("dnd5e.preRollDamageV2", config, {}, {});
    env.Hooks.call("dnd5e.preRollDamageV2", config, {}, {});
    assert.deepEqual(config.rolls[0].parts, ["2d6", "4", "1d6"]);
    assert.deepEqual([...config.rolls[0].options.types], ["thunder", "lightning", "fire", "force", "cold"]);
    assert.equal(config.rolls[1].options.type, "lightning");
    assert.deepEqual([...config.rolls[1].parts], ["1d10"]);
    assert.equal(config.rolls.length, 2);
  }
  for (const config of [damage("weapon"), damage("unarmed", [], "ranged")]) {
    env.Hooks.call("dnd5e.preRollDamageV2", config, {}, {});
    assert.deepEqual(config.rolls[0].parts, ["2d6", "4"]);
    assert.equal(config.rolls.length, 1);
  }
  const flat = damage("unarmed", [], "melee", ["1", "4"]);
  env.Hooks.call("dnd5e.preRollDamageV2", flat, {}, {});
  assert.deepEqual(flat.rolls[0].parts, ["1", "4"], "a flat damage formula has no die to double");
  assert.deepEqual([...flat.rolls[1].parts], ["1d10"]);
});

test("Mythical Beast Suppression uses ordinary-equivalent rounds and relies on native concentration", async () => {
  const env = createEnv();
  await env.boot();
  const release = technique("Mythical Beast Amber Release");
  const source = technique("Mythical Beast Suppression");
  const actor = env.addActor({ items: [structuredClone(release), structuredClone(source)], system: { attributes: { exhaustion: 0 } } });
  const item = actor.items.find(value => value.name === source.name);
  const activity = { ...source.system.activities["4X6RNuHFao1ebYqd"], id: "4X6RNuHFao1ebYqd", item, actor };
  env.game.combat = { started: true, id: "combat", round: 1, combatant: { actor } };
  const concentration = async expected => {
    const data = { name: "Concentrating", statuses: ["concentrating"] };
    assert.equal(env.Hooks.call("dnd5e.preBeginConcentrating", actor, item, data, activity), true);
    assert.equal(data.flags.jjk5e.amberSuppression.left, expected);
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
    return effect;
  };
  await env.jjk.setAmberStage(actor, 2, 2);
  const saves = [];
  actor.rollSavingThrow = async data => { saves.push(data); return [{ total: 30 }]; };
  const effect = await concentration(7);
  assert.equal(env.jjk.amberUseAllowed(actor, activity), false, "a reversal is already underway");
  const tick = async round => {
    env.game.combat.round = round;
    await env.jjk.advanceAmber(env.game.combat);
  };
  await tick(1);
  await tick(2);
  await tick(2);
  assert.equal(effect.flags.jjk5e.amberSuppression.left, 6, "one tick per caster turn");
  for (let round = 3; round <= 7; round++) await tick(round);
  assert.equal(env.jjk.amberStageOf(env.jjk.amberCurrent(actor)), 2, "the stage does not advance during the reversal");
  await tick(8);
  assert.equal(env.jjk.amberCurrent(actor), null);
  assert.equal(actor.effects.has(effect.id), false);
  assert.equal(actor.system.attributes.exhaustion, 0);
  assert.equal(saves.length, 0, "successful reversal is not a deactivation save");
  await env.jjk.setAmberStage(actor, 5);
  const early = await concentration(20);
  await early.update({ disabled: true });
  await env.settle();
  assert.equal(env.jjk.amberCurrent(actor), null);
  assert.equal(actor.system.attributes.exhaustion, 5);
  assert.deepEqual(saves.map(save => [save.ability, save.target]), [["con", 30]]);
  await early.delete();
  await env.settle();
  assert.equal(saves.length, 1, "expiry after disabling does not trigger a second save");
});

test("Unlimited Void separates one minute of unconsciousness from Intelligence saves to end the impairment", async () => {
  const env = createEnv();
  await env.boot();
  const source = technique("Domain Expansion: Unlimited Void");
  const caster = env.addActor({ items: [structuredClone(source)], system: { attributes: { prof: 5 },
    abilities: { wis: { value: 18 }, cha: { value: 10 } } } });
  const item = caster.items.find(value => value.name === source.name);
  const target = env.addActor({ name: "Target" });
  const ability = source.system.activities.YFTe31UdxKjUNspy;
  const impairment = source.effects.find(effect => effect.flags.jjk5e.unlimitedVoidSave);
  const sleep = source.effects.find(effect => effect.statuses.includes("unconscious"));
  assert.deepEqual(ability.effects.map(effect => effect.onSave), [false, false]);
  assert.equal(ability.save.dc.formula, "@jjk.cedc");
  assert.deepEqual(impairment.duration, {});
  assert.deepEqual(sleep.duration, { seconds: 60, rounds: 10 });
  assert.equal(impairment.statuses.length, 0);

  env.game.time = { worldTime: 100 };
  const draft = { ...structuredClone(impairment), origin: item.uuid, parent: target,
    updateSource(updates) { this.flags.jjk5e.unlimitedVoidSave = updates["flags.jjk5e.unlimitedVoidSave"]; } };
  env.jjk.resolveOverTimeDC(draft, draft);
  assert.deepEqual({ ...draft.flags.jjk5e.unlimitedVoidSave }, { dc: 17, next: 160 });
  const [effect] = await target.createEmbeddedDocuments("ActiveEffect", [{ ...impairment, flags: draft.flags, origin: item.uuid }]);
  await env.settle();
  assert.ok(env.chat.some(message => message.content?.includes(effect.uuid)));
  let click;
  const button = { dataset: { jjk5eOvertime: effect.uuid, turn: "minute", key: "" },
    addEventListener(_name, callback) { click = callback; } };
  await env.Hooks.run("renderChatMessageHTML", {}, { querySelectorAll: selector => selector === "[data-jjk5e-overtime]" ? [button] : [] });
  const rolls = [];
  let total;
  target.rollSavingThrow = async data => { rolls.push(data); return total == null ? [] : [{ total }]; };
  const press = () => click({ preventDefault() {} });
  await press();
  assert.equal(rolls.length, 0);
  env.game.time.worldTime = 160;
  await press();
  assert.equal(effect.getFlag("jjk5e", "unlimitedVoidSave").next, 160, "cancelling leaves the minute available");
  total = 16;
  await press();
  assert.equal(button.disabled, false, "a failure keeps the repeatable card usable");
  assert.equal(effect.getFlag("jjk5e", "unlimitedVoidSave").next, 220);
  env.game.time.worldTime = 219;
  await press();
  assert.equal(rolls.length, 2);
  env.game.time.worldTime = 220;
  total = 17;
  await press();
  assert.equal(target.effects.has(effect.id), false);
  assert.deepEqual(rolls.map(roll => [roll.ability, roll.target]), [["int", 17], ["int", 17], ["int", 17]]);
});

test("Summon Dispelling charges half the summon rating and asks its summoner to make the save", async () => {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const source = structuredClone(technique("Light Manipulation"));
  source.flags.jjk5e.gmGranted = true;
  const caster = env.addActor({ system: { attributes: { prof: 5 }, abilities: { wis: { value: 18 } } }, items: [source,
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "12", spent: 0 } }, flags: { jjk5e: { cePool: true } } }] });
  const summoner = env.addActor({ name: "Summoner", system: { abilities: { wis: { value: 20 }, cha: { value: 14 } } },
    flags: { jjk5e: { ceAbility: "cha" } } });
  const summoned = env.addActor({ type: "npc", system: { details: { cr: 5 } } });
  const item = caster.items.find(value => value.name === source.name);
  const activity = { ...source.system.activities.Yvnov7vqStqVLRed, id: "Yvnov7vqStqVLRed", actor: caster, item };
  const token = { uuid: "Scene.scene.Token.summon", name: "Summoned creature", actor: summoned,
    flags: { jjk5e: { summon: { summonerUuid: summoner.uuid } } } };
  const lookup = env.context.fromUuidSync;
  env.context.fromUuidSync = uuid => uuid === token.uuid ? token : lookup(uuid);
  env.context.fromUuid = async uuid => env.context.fromUuidSync(uuid);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, {}, {}), false, "select a summon first");
  env.game.user.targets = new Set([{ document: token }]);
  const cfg = { scaling: 9 };
  const dialog = { configure: true };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, cfg, dialog), true);
  assert.equal(dialog.configure, false);
  assert.equal(cfg.scaling, 2, "CR 5 rounds down to 2 CE");
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, { ...cfg, scaling: 1 }), false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption", activity, cfg), true);
  await env.Hooks.run("dnd5e.postUseActivity", activity, cfg, {});
  assert.equal(env.jjk.poolValue(env.jjk.findPool(caster)), 10);
  const card = env.chat.find(message => message.flags?.jjk5e?.summonDispelling);
  assert.ok(card, "a save request was published");
  card.uuid = "ChatMessage.dispelling";
  env.game.messages = env.chat;
  let click;
  const button = { addEventListener(_name, callback) { click = callback; } };
  const request = card.flags.jjk5e.summonDispelling;
  assert.equal(request.summonerUuid, summoner.uuid);
  assert.equal(request.targetUuid, token.uuid);
  const saves = [];
  summoner.rollSavingThrow = async config => { saves.push(config); return [{ total: 12 }]; };
  await env.Hooks.run("renderChatMessageHTML", card, { querySelector: selector => selector === "[data-jjk5e-summon-dispelling]" ? button : null });
  await click({ preventDefault() {} });
  await click({ preventDefault() {} });
  assert.deepEqual(saves.map(save => [save.ability, save.target]), [["cha", 17]]);
  assert.match(env.chat.at(-1).content, /SummonDispelling.Dismiss/);
  summoned.system.details.cr = 0.5;
  const free = {};
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", activity, free, {}), true);
  assert.equal(env.jjk.activityEnergyProfile(caster, activity, free).cost, 0);
  assert.deepEqual(activity.effects, [], "initial use cannot apply an effect to the wrong creature");
  const effect = source.effects.find(entry => entry._id === "MBG1RGiFimhYF2gC");
  assert.deepEqual(effect.statuses, ["incapacitated"]);
  assert.equal(effect.changes.length, 5);
  assert.ok(effect.changes.every(change => change.mode === 5 && change.value === "0"));
});
