import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import { insectStorageCapacity, insectWeightLb } from "../scripts/jjk5e-insect-storage.mjs";

const feature = { type: "feat", name: "Insect Storage", flags: { jjk5e: { technique: "Centipede Shroud" } } };
const physical = (name, value, units = "lb", extra = {}) => ({
  type: "loot", name, system: { weight: { value, units }, quantity: 1, ...extra }
});
const shroud = { name: "Centipede Shroud", flags: { jjk5e: { technique: "Centipede Shroud" } } };

async function fixture(items = []) {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({
    flags: { jjk5e: { ceAbility: "cha" } },
    system: { abilities: { cha: { value: 16 }, wis: { value: 20 } }, attributes: { prof: 3 } },
    items: [feature, ...items]
  });
  const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [shroud]);
  return { env, actor, effect, engine: env.jjk.INSECT_STORAGE };
}

test("the manual's capacity uses CE score, proficiency and pounds", async () => {
  assert.equal(insectStorageCapacity(16, 3), 96);
  assert.equal(insectStorageCapacity(undefined, 3), 0);
  assert.equal(insectWeightLb(physical("Metric", 0.45359237, "kg")), 1);
  assert.equal(insectWeightLb(physical("Stack", 2, "lb", { quantity: 3 })), 6);
  assert.equal(insectWeightLb(physical("Unknown units", 1, "stone")), Infinity);
  const { actor, engine } = await fixture();
  assert.equal(engine.summary(actor).capacity, 96);
});

test("Insect Storage holds the original item across dismissal and resummoning", async () => {
  const { actor, engine, effect } = await fixture([physical("Shield", 6, "lb", { uses: { spent: 2 } })]);
  const item = actor.items.find(entry => entry.name === "Shield");
  assert.equal(await engine.move(actor, "deposit", item.id), "ok");
  const container = actor.items.get(item.system.container);
  assert.equal(container.type, "container");
  assert.ok(container.system.properties.includes("weightlessContents"));
  assert.equal(engine.summary(actor).weight, 6);
  assert.equal(item.system.uses.spent, 2);
  await effect.delete();
  assert.equal(await engine.move(actor, "withdraw", item.id), "unavailable");
  assert.equal(item.system.container, container.id);
  await actor.createEmbeddedDocuments("ActiveEffect", [shroud]);
  assert.equal(await engine.move(actor, "withdraw", item.id), "ok");
  assert.equal(item.system.container, null);
  assert.equal(actor.items.get(item.id), item);
  assert.equal(item.system.uses.spent, 2);
});

test("overweight, equipped and stacked objects cannot be deposited", async () => {
  const { actor, engine } = await fixture([
    physical("At limit", 96), physical("Too much", 1), physical("Stack", 2, "lb", { quantity: 2 }),
    physical("Equipped", 2, "lb", { equipped: true })
  ]);
  const id = name => actor.items.find(item => item.name === name).id;
  assert.equal(await engine.move(actor, "deposit", id("Stack")), "item");
  assert.equal(await engine.move(actor, "deposit", id("Equipped")), "item");
  assert.equal(await engine.move(actor, "deposit", id("At limit")), "ok");
  assert.equal(await engine.move(actor, "deposit", id("Too much")), "capacity");
  assert.equal(engine.summary(actor).weight, 96);
});

test("one simultaneous request commits and normal inventory moves cannot bypass the stash", async () => {
  const { env, actor, engine } = await fixture([physical("First", 55), physical("Second", 55)]);
  const first = actor.items.find(item => item.name === "First");
  const second = actor.items.find(item => item.name === "Second");
  assert.deepEqual(await Promise.all([engine.move(actor, "deposit", first.id), engine.move(actor, "deposit", second.id)]), ["ok", "busy"]);
  const container = actor.items.get(first.system.container);
  assert.equal(env.Hooks.call("preUpdateItem", second, { "system.container": container.id }, {}), false);
  assert.equal(env.Hooks.call("preUpdateItem", first, { "system.container": null }, {}), false);
  assert.equal(env.Hooks.call("preUpdateItem", first, { system: { quantity: 2 } }, {}), false);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { item: first }), false);
  assert.equal(env.Hooks.call("preDeleteItem", container), false);
});

test("only confirmed character death empties the stash, once", async () => {
  const { env, actor, engine } = await fixture([physical("Letter", 0)]);
  const item = actor.items.find(entry => entry.name === "Letter");
  assert.equal(await engine.move(actor, "deposit", item.id), "ok");
  await actor.update({ "system.attributes.hp.value": 0 });
  assert.equal(engine.summary(actor).items.length, 1);
  await actor.update({ "system.attributes.death.failure": 3 });
  await env.settle();
  assert.equal(item.system.container, null);
  await actor.update({ "system.attributes.hp.temp": 1 });
  assert.equal(env.chat.filter(message => message.content?.includes("contents spill out")).length, 1);
});

test("GM queries use the authenticated player's ownership and check the summon again", async () => {
  const { actor, engine, effect } = await fixture([physical("Parcel", 1)]);
  const item = actor.items.find(entry => entry.name === "Parcel");
  actor.testUserPermission = (user, permission) => user.id === "owner" && permission === "OWNER";
  const request = { actorUuid: actor.uuid, operation: "deposit", id: item.id, userId: "owner" };
  assert.equal(await engine.handleQuery(request, { user: { active: true, id: "other" } }), "permission");
  assert.equal(await engine.handleQuery(request, { user: { active: true, id: "owner" } }), "ok");
  await effect.update({ disabled: true });
  assert.equal(await engine.handleQuery({ ...request, operation: "withdraw" }, { user: { active: true, id: "owner" } }), "unavailable");
});

test("the sheet flow asks for the shield or polearm size check before depositing", async () => {
  const { env, actor, engine } = await fixture([physical("Parcel", 1)]);
  const item = actor.items.find(entry => entry.name === "Parcel");
  const dialogs = env.context.foundry.applications.api.DialogV2;
  dialogs.prompt = async ({ content }) => {
    assert.match(content, /0\.00 \/ 96 lb/);
    assert.match(content, /one object interaction/);
    return `deposit:${item.id}`;
  };
  dialogs.confirm = async ({ content }) => {
    assert.match(content, /shield or polearm/);
    return false;
  };
  assert.equal(await env.game.modules.get("jjk5e").api.openInsectStorage(actor), false);
  assert.equal(engine.summary(actor).items.length, 0);
});
