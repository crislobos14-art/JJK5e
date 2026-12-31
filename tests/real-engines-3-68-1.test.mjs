// 3.68.1: what dnd5e 6, Midi-QOL and DAE really write on an effect, an enchantment and a chat card. The emulator used to be kinder than they are.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { cameFrom, cardTarget, effectOriginUuid, originCardId, usageSteps } from "../scripts/jjk5e-base.mjs";

const MODES = [[true, false], [true, true], [false, false]];

test("Where an effect came from: its item, its activity, or the concentration that holds it", () => {
  const item = "Actor.a.Item.i", activity = `${item}.Activity.x`, actor = { documentName: "Actor" }, before = globalThis.fromUuidSync;
  const held = { origin: item, parent: actor }, loop = { origin: "Actor.a.ActiveEffect.loop", parent: actor };
  globalThis.fromUuidSync = (uuid) => ({ "Actor.a.ActiveEffect.c": held, "Actor.a.ActiveEffect.loop": loop })[uuid] ?? null;
  try {
    assert.equal(effectOriginUuid({ origin: item }), item);
    assert.equal(effectOriginUuid({ origin: activity }), activity);
    assert.equal(effectOriginUuid({ origin: "Actor.a.ActiveEffect.c", system: { origin: { activity, item: null } } }), activity, "dnd5e 6 and DAE write both");
    assert.equal(effectOriginUuid({ origin: "Actor.a.ActiveEffect.c" }), item, "a status only has the uuid of the effect it comes with");
    assert.equal(effectOriginUuid({ origin: "Actor.a.ActiveEffect.gone" }), "Actor.a.ActiveEffect.gone", "the concentration is already over");
    assert.equal(effectOriginUuid(loop), "Actor.a.ActiveEffect.loop", "an effect that names itself does not loop");
    assert.equal(effectOriginUuid({ system: { origin: { item } } }), item);
    assert.deepEqual([null, {}].map(effectOriginUuid), [null, null]);
    for (const origin of [item, activity, "Actor.a.ActiveEffect.c"]) assert.equal(cameFrom({ origin }, item), true, origin);
    assert.deepEqual([cameFrom({ origin: `${item}2` }, item), cameFrom({ origin: item }, undefined), cameFrom({}, item)], [false, false, false]);
  } finally { globalThis.fromUuidSync = before; }
});

test("The cards of dnd5e 6: origin, steps of cursed energy and targets", () => {
  const usage = { id: "u", system: { scaling: 3 } };
  assert.deepEqual([{ system: { origin: "u" } }, { system: { origin: usage } }, { flags: { dnd5e: { originatingMessage: "u" } } }, {}, null].map(originCardId), ["u", "u", "u", null, null]);
  assert.equal(usageSteps(usage), 3);
  assert.equal(usageSteps({ system: { origin: usage }, getOriginatingMessage: () => usage }), 3, "a damage card has no steps of its own");
  assert.equal(usageSteps({ flags: { dnd5e: { scaling: 2 } }, getOriginatingMessage: () => null }), 2);
  assert.equal(usageSteps({ system: {}, getOriginatingMessage: () => ({ system: {} }) }), null);
  assert.deepEqual([{ actor: "Actor.a", token: "Scene.s.Token.t" }, { uuid: "Actor.b" }, "Actor.c", null].map(cardTarget), ["Actor.a", "Actor.b", "Actor.c", null]);
});

test("A technique held by concentration keeps the numbers of its caster", { skip }, () => {
  const out = run(`const res = {}, value = (e, name) => [...e.effects].filter((x) => x.name === name).flatMap((x) => (x.system?.changes ?? x.changes).map((c) => String(c.value)));
    for (const [key, name, technique, effect] of [["blue", "Lapse Blue", "Limitless", "Grappled (Maximum Output: Lapse Blue)"], ["gaze", "Maximum: Paralyzing Gaze", null, "Paralyzed (Maximum: Paralyzing Gaze)"]]) {
      const [a, e] = kit(technique, [name], { level: 11 }); dice(1, 1, 1, 1, 1, 1);
      await use([...a.items.find((i) => i.name === name).system.activities.values()].find((x) => x.duration?.concentration)); await calm(12); later(600000);
      const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod), held = [...e.effects].find((x) => x.name === effect);
      res[key] = { values: value(e, effect), dc: 8 + a.system.attributes.prof + mod, mod, from: /\\.ActiveEffect\\.[^.]+$/.test(held?.origin ?? "") };
    } return res;`, true, false);
  assert.ok(out.blue.from && out.gaze.from, "Midi-QOL and DAE give the concentration as origin");
  assert.ok(out.blue.dc > 10 && out.gaze.mod > 1);
  assert.match(out.blue.values.join(), new RegExp(`saveDC=${out.blue.dc}\\b`), "to escape Lapse Blue: Maximum Output, the DC of its caster and not 10");
  assert.deepEqual(out.gaze.values, [`-${out.gaze.mod}`], "Paralyzing Gaze lowers the AC by the modifier and not by 1");
});

test("Enhanced, imbued and semi-cursed weapons: the enchantment counts for dnd5e 6", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`const [a] = kit(null, ["Cursed Enhancement"], { level: 11 }), [sword] = await a.createEmbeddedDocuments("Item", [{ name: "Longsword", type: "weapon", system: { type: { value: "martialM" }, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, equipped: true } }]);
      const kind = (i) => [...i.effects].filter((e) => e.type === "enchantment").map((e) => [e.transfer, e.origin?.startsWith(i.uuid) ?? false]);
      w.foundryExtra.autoDialogs({}); for (const x of a.items.find((i) => i.name === "Cursed Enhancement").system.activities.values()) { await use(x); await calm(12); if (kind(sword).length) break; }
      return { kind: kind(sword), bonus: Number(sword.system.magicalBonus) || 0 };`, midi, player);
    assert.deepEqual(out.kind, [[true, false]], `${midi} ${player}`);
    assert.ok(out.bonus >= 1, `${midi} ${player}: ${out.bonus}`);
  }
});

test("Enchantments made before 3.68.1 are repaired once, and nobody else's is touched", { skip }, () => {
  const out = run(`const [a] = kit(null, [], { level: 11 }), made = (flags) => ({ name: "E", type: "enchantment", transfer: false, disabled: false, origin: a.uuid, flags });
    const [sword] = await a.createEmbeddedDocuments("Item", [{ name: "Longsword", type: "weapon", system: { type: { value: "martialM" } }, effects: [made({ jjk5e: { enhancedWeapon: true } }), made({ jjk5e: { imbuedTool: true } }), made({ other: { theirs: true } })] }]);
    const seen = () => [...sword.effects].map((e) => e.transfer); const { reviveEnchantments } = await import(${JSON.stringify(new URL("../scripts/jjk5e-semi-tools.mjs", import.meta.url).href)});
    const before = seen(), n = await reviveEnchantments([a]); await calm(); return { before, n, after: seen(), again: await reviveEnchantments([a]) };`, true, false);
  assert.deepEqual(out, { before: [false, false, false], n: 2, after: [true, true, false], again: 0 });
});

test("Without Midi-QOL, failing by 5 counts in every use and once in each", { skip }, () => {
  const out = run(`const [a, e] = kit(docs("techniques").find((i) => i.name === "Dehydration").flags.jjk5e.technique, undefined, { level: 17 }), save = [...a.items.find((i) => i.name === "Dehydration").system.activities.values()].find((x) => x.type === "save"), res = [];
    const tired = () => Number(e.system.attributes.exhaustion) || 0;
    for (let n = 0; n < 2; n++) { const { message } = await use(save); const roll = { total: 2, options: { target: 18 } }, card = () => ({ type: "save", speaker: { actor: e.id }, rolls: [roll], system: { activity: { uuid: save.uuid }, origin: message.id } });
      const Chat = w.context.ChatMessage; await Chat.create(card()); await calm(); const once = tired(); await Chat.create(card()); await calm(); res.push([[...w.game.messages].at(-1).system.origin?.id === message.id, once, tired()]); await later(600000); }
    return res;`, false, false);
  assert.deepEqual(out, [[true, 1, 1], [true, 2, 2]]);
});
