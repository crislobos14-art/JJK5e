// 2.23.1 runtime: pending items closed after 2.23.0.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "40", spent: 0 } } };
const CURTAIN = { name: "Basic Curtain", type: "feat", flags: { jjk5e: { ceCosts: { cur: 5 } } } };
const RCT = { name: "Reverse Cursed Technique (Healing Pool)", type: "feat", system: { uses: { max: "50", spent: 0 } } };
const envs = [];
test.afterEach(() => { for (const env of envs.splice(0)) assert.deepEqual(env.errors.map((e) => e.stack ?? String(e)), []); });

async function setup(items = [POOL, RCT, CURTAIN], settings = {}) {
  const env = createEnv({ settings });
  envs.push(env);
  await env.boot();
  const actor = env.addActor({ name: "Yuji", system: { abilities: { wis: { value: 18 }, cha: { value: 10 } }, attributes: { prof: 3, spell: { dc: 15 } } }, items });
  return { env, actor, J: env.jjk };
}
const fx = (actor, kind) => actor.effects.find((e) => e.flags?.jjk5e?.kind === kind);
const melee = (actor) => ({ activity: { actor, uuid: `${actor.uuid}.Activity.atk`, attack: { type: { value: "melee" } } } });
const plain = (v) => JSON.parse(JSON.stringify(v ?? null));
const curtainOf = (actor) => actor.items.find((i) => i.name === "Basic Curtain");
const total = (actor) => Number(actor.getFlag("jjk5e", "breakthroughs")) || 0;

/** A scene with tokens and Regions; updates understand the ForcedReplacement mock. */
function addScene(env) {
  const set = (o, path, v) => { const k = path.split("."); let c = o; while (k.length > 1) { const x = k.shift(); c = c[x] ??= {}; } c[k[0]] = v; };
  const scene = { id: "Scene1", uuid: "Scene.Scene1", name: "Shibuya", documentName: "Scene", grid: { size: 100, distance: 5 }, flags: {}, tokens: [], regions: [],
    dimensions: { sceneRect: { x: 0, y: 0, width: 4000, height: 4000 }, width: 4000, height: 4000 },
    async update(changes) { for (const [k, v] of Object.entries(changes)) { if (k.includes(".-=")) continue; set(this, k, v?.__forced ? v.value : v); }
      await env.Hooks.callAll?.("updateScene", this, changes); return this; },
    async createEmbeddedDocuments(type, list) { const out = list.map((d, i) => ({ ...d, id: `R${this.regions.length + i}`, documentName: "Region",
      delete: async () => { this.regions = this.regions.filter((r) => r.id !== out[i].id); } })); this.regions.push(...out); return out; },
    getEmbeddedDocument(type, id) { return type === "Region" ? this.regions.find((r) => r.id === id) ?? null : null; } };
  env.game.scenes.set(scene.id, scene);
  return scene;
}
function addToken(scene, actor, { x = 1000, y = 1000, elevation = 0, flags = {} } = {}) {
  const tk = { id: `T${scene.tokens.length}`, get uuid() { return `${scene.uuid}.Token.${this.id}`; }, documentName: "Token", parent: scene, actor,
    x, y, width: 1, height: 1, elevation, disposition: 1, flags };
  scene.tokens.push(tk);
  actor.getActiveTokens = () => [tk];
  return tk;
}


test("Curtain access: allies preset lets same-disposition creatures cross; sealed by default", async () => {
  const { env, actor, J } = await setup();
  const scene = addScene(env);
  const tk = addToken(scene, actor);
  const mk = (id, access) => J.handleBarrierQuery({ op: "create", requestId: id, kind: "curtain", sceneId: scene.id, actorUuid: actor.uuid,
    tokenUuid: tk.uuid, itemUuid: curtainOf(actor).uuid, access }, { user: env.game.user });
  const a = await mk("a", "allies"), s = await mk("s");
  const ally = { actorUuid: "Actor.Ally", disposition: 1 }, foe = { actorUuid: "Actor.Foe", disposition: -1 };
  const reg = J.sceneBarriers(scene).entries;
  assert.equal(J.accessDecision(reg[a.id], ally, "enter").allowed, true);
  assert.equal(J.accessDecision(reg[a.id], foe, "enter").allowed, false);
  assert.equal(J.accessDecision(reg[s.id], ally, "enter").allowed, false);
});

test("GM enforcement: a player move through a sealed barrier is put back; GM moves and allowed moves stay", async () => {
  const { env, actor, J } = await setup();
  const scene = addScene(env);
  const curse = env.addActor({ name: "Curse", type: "npc" });
  const tk = addToken(scene, curse, { x: 100, y: 1000 });
  await J.handleBarrierQuery({ op: "gmCreate", requestId: "m", sceneId: scene.id, kind: "custom", x: 1050, y: 1050, radius: 20, hp: 10, ac: 10, ownerUuid: actor.uuid }, { user: env.game.user });
  J.rememberTokens(scene);
  const updates = [];
  tk.update = async (data, options) => { updates.push({ data, options }); Object.assign(tk, data); };
  env.game.users.set?.("p1", { id: "p1", isGM: false, name: "P" });
  if (!env.game.users.get?.("p1")) env.game.users.get = (id) => (id === "p1" ? { id: "p1", isGM: false, name: "P" } : env.game.user);
  tk.x = 2000;
  assert.equal(await J.enforceBarrierMove(tk, { x: 2000 }, {}, "p1"), true);
  assert.equal(tk.x, 100, "put back");
  assert.equal(updates[0].options.jjk5eBarrierRevert, true);
  tk.x = 300;
  assert.equal(await J.enforceBarrierMove(tk, { x: 300 }, {}, "p1"), false, "a move that crosses nothing stays");
});

test("Simple Domain against a native area technique: the barrier takes the largest share once; overflow reaches each creature", async () => {
  const { env, actor, J } = await setup();
  const scene = addScene(env);
  const a = env.addActor({ name: "A" }), b = env.addActor({ name: "B" });
  const caster = addToken(scene, actor);
  addToken(scene, a, { x: 1000 }); addToken(scene, b, { x: 1100 });
  const c = J.tokenCenter(caster);
  await actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Simple Domain", flags: { jjk5e: { kind: "simpleDomainBarrier", hp: 8,
    originTokenUuid: caster.uuid, x: c.x, y: c.y, levelId: null, elevation: 0 } } }]);
  const effect = actor.effects.find((e) => e.flags.jjk5e?.kind === "simpleDomainBarrier");
  const applied = [];
  for (const x of [a, b]) x.applyDamage = async (v, o) => { applied.push({ who: x.name, v, done: o.jjk5eSimpleDone }); };
  const origin = { id: "MSG", getAssociatedActivity: () => ({ item: { flags: { jjk5e: { technique: "Shrine" } } }, target: { template: { type: "circle" } } }) };
  origin.author = { id: env.game.user.id }; origin.rolls = [{ total: 12 }];
  env.game.messages = new Map([["MSG", origin]]);
  assert.equal(J.simpleDomainIntercept(a, 6, { originatingMessage: origin }), false);
  assert.equal(J.simpleDomainIntercept(b, 12, { originatingMessage: origin }), false);
  await env.settle(); await env.settle();
  assert.equal(effect.flags.jjk5e.hp, 0, "8 HP absorbed in total, once (not 6 + 12)");
  assert.deepEqual(plain(applied), [{ who: "B", v: 4, done: true }]);
  // The same target asked again (a second client, a retry) gets the first answer: nothing more is absorbed.
  const again = await J.handleSimpleQuery({ effectUuid: effect.uuid, messageId: "MSG", targetUuid: scene.tokens[2].uuid, amount: 12 }, { user: env.game.user });
  assert.deepEqual(plain(again), { took: 2, overflow: 4 });
  // A card that is not an area technique, or an amount far above the card, is refused.
  assert.equal(await J.handleSimpleQuery({ effectUuid: effect.uuid, messageId: "MSG", targetUuid: scene.tokens[1].uuid, amount: 999 }, { user: env.game.user }), null);
  // A single-target technique is not intercepted.
  const single = { id: "M2", getAssociatedActivity: () => ({ item: { flags: { jjk5e: { technique: "Shrine" } } }, target: { template: {} } }) };
  assert.equal(J.simpleDomainIntercept(a, 5, { originatingMessage: single }), true);
});

test("CE: a player spending their own CE needs no GM prompt; a gain still does", async () => {
  const { env, actor, J } = await setup(undefined, { transactionalCE: true });
  const player = { id: "p", active: true, isGM: false, name: "P" };
  actor.testUserPermission = () => true;
  const pool = actor.items.find((i) => i.name === "Cursed Energy");
  const ask = (amount) => J.handleCEAuthority({ operation: "adjust", payload: { actorUuid: actor.uuid, amount, label: "t" } }, { user: player });
  env.prompts.push(false);
  assert.ok(await ask(3), "debit without prompt");
  assert.equal(pool.system.uses.spent, 3);
  env.prompts.push(false);
  assert.equal(await ask(-3), false, "refused gain");
  assert.equal(pool.system.uses.spent, 3);
});

test("Future and Past: long rest leaves 2 foretelling rolls; a short rest buys one more for 1 CE, one at a time", async () => {
  const { env, actor, J } = await setup([POOL, { name: "Future and Past", type: "spell", system: { uses: { max: "3", spent: 0 } } }]);
  const fp = actor.items.find((i) => i.name === "Future and Past");
  env.dice.push(7, 15);
  await J.futureAndPastRest(actor, { longRest: true });
  assert.equal(fp.system.uses.spent, 1);
  assert.deepEqual(plain(fp.flags.jjk5e.foretelling.rolls.map((r) => r.v)), [7, 15]);
  env.prompts.push(true); env.dice.push(11);
  await J.futureAndPastRest(actor, { longRest: false });
  assert.equal(fp.system.uses.spent, 0);
  assert.equal(actor.items.find((i) => i.name === "Cursed Energy").system.uses.spent, 1);
  await J.futureAndPastRest(actor, { longRest: false });
  assert.equal(fp.flags.jjk5e.foretelling.rolls.length, 3, "only one short-rest roll at a time");
});

test("Glass Weakening: the GM charges 2 CE per weakening (capped) and applies size, HP, AC and minutes", async () => {
  const { env, actor, J } = await setup([POOL, { name: "Glass Box", type: "spell" }, { name: "Glass Weakening", type: "feat" }]);
  const scene = addScene(env);
  const tk = addToken(scene, actor);
  const box = actor.items.find((i) => i.name === "Glass Box");
  const out = await J.handleBarrierQuery({ op: "create", requestId: "g", kind: "glassBox", sceneId: scene.id, actorUuid: actor.uuid, tokenUuid: tk.uuid,
    itemUuid: box.uuid, weakenings: 99 }, { user: env.game.user });
  const b = J.sceneBarriers(scene).entries[out.id];
  // CE mod +4 → at most 4 weakenings (8 CE).
  assert.equal(actor.items.find((i) => i.name === "Cursed Energy").system.uses.spent, 8);
  assert.equal(b.size, 30); assert.equal(b.max, 2); assert.equal(b.ac, 6);
  assert.equal(b.expiresAt - b.started.worldTime, 3 * 60);
});
