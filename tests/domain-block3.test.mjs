import assert from "node:assert/strict";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "40", spent: 0 } } };
const DOM = (id) => ({ name: "Domain Expansion", type: "feat", flags: { jjk5e: { domainActivity: id, technique: "T", ceCosts: { [id]: 20 } } },
  system: { activities: { [id]: { id, type: "utility", activation: { type: "special", condition: "Full turn: Action + Bonus Action + Movement" } } } } });

test("activation follows refinement: full turn, action at 200, bonus action at 1000", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const a = env.addActor({ name: "Sorcerer", items: [POOL, DOM("d")] });
  assert.equal(J.domainActivationFor(199).type, "special");
  assert.equal(J.domainActivationFor(200).type, "action");
  assert.equal(J.domainActivationFor(1000).type, "bonus");
  await a.setFlag("jjk5e", "refinement", 250); await env.settle(); // the refinement change syncs it
  const item = a.items.find((i) => i.flags.jjk5e.domainActivity);
  const act = item.system.activities.get?.("d") ?? item.system.activities.d;
  assert.equal(act.activation.type, "action");
  assert.equal(await J.syncDomainActivation(a), 0, "idempotent");
});

test("0.2 second expansion: only creatures with a higher Dexterity than the caster's CE score may react", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const caster = env.addActor({ name: "Caster", system: { abilities: { wis: { value: 18, mod: 4 } } }, flags: { jjk5e: { ceAbility: "wis" } } });
  await J.setDomain(caster, { open: true, quick: true, refinement: 400 });
  const slow = env.addActor({ name: "Slow", system: { abilities: { dex: { value: 18 } } }, items: [POOL, DOM("s")] });
  const fast = env.addActor({ name: "Fast", system: { abilities: { dex: { value: 19 } } }, items: [POOL, DOM("f")] });
  assert.equal(J.clashBlocker(slow, caster), "tooFast");
  assert.notEqual(J.clashBlocker(fast, caster), "tooFast");
});

test("expansion blast validates opening geometry, adds collision dice, and expires wall pins on shrink", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const scene = { id: "S", grid: { size: 100, distance: 5 }, dimensions: { sceneRect: { x: 0, y: 0, width: 10000, height: 10000 } }, tokens: [] };
  env.game.scenes.set("S", scene);
  const caster = env.addActor({ name: "Caster", system: { abilities: { wis: { value: 18, mod: 4 } } }, flags: { jjk5e: { ceAbility: "wis" } } });
  await J.setDomain(caster, { open: true, openingId: "o", sceneId: "S", x: 5000, y: 5000, radius: 30 });
  const v = env.addActor({ name: "Victim" });
  const hits = []; v.applyDamage = async (d) => hits.push(d);
  const doc = { uuid: "Scene.S.Token.v", parent: scene, actor: v, x: 5050, y: 4950, width: 1,
    object: { checkCollision: () => false }, async update(c) { Object.assign(this, c); } };
  const pinned = env.addActor({ name: "Pinned" });
  pinned.applyDamage = async (d) => hits.push(d);
  const wall = { ...doc, uuid: "Scene.S.Token.w", actor: pinned, object: { checkCollision: () => true } };
  const outside = { ...doc, uuid: "Scene.S.Token.f", x: 9000, actor: env.addActor({ name: "Far" }) };
  outside.actor.applyDamage = async () => assert.fail("outside radius");
  scene.tokens.push(doc, wall, outside);
  env.context.fromUuid = async (u) => scene.tokens.find(token => token.uuid === u) ?? null;
  const entries = [{ uuid: doc.uuid, objects: 1, wall: false }, { uuid: wall.uuid, objects: 0, wall: true },
    { uuid: doc.uuid, objects: 1, wall: false }, { uuid: outside.uuid, objects: 0, wall: false }];
  assert.equal(await J.outsideBlast(caster, { openingId: "old", entries }), false);
  assert.equal(await J.outsideBlast(caster, { openingId: "o", entries }), true);
  assert.equal(hits.length, 2);
  assert.equal(hits[0][0].type, "bludgeoning");
  assert.ok(hits[0][0].value > hits[1][0].value, "objects add damage only to the creature that hits them");
  const d = Math.hypot(doc.x + 50 - 5000, doc.y + 50 - 5000);
  assert.ok(d >= 600 + 50, `pushed outside the 30 ft (600 px) barrier: ${d}`);
  assert.equal(await J.outsideBlast(caster, { openingId: "o", entries }), false, "once");
  assert.equal(hits.length, 2);
  assert.equal(wall.x, 5050, "does not push through a wall");
  assert.ok(pinned.effects.some(effect => effect.flags.jjk5e.kind === "domainWallPin"));
  await J.setDomain(caster, { ...J.getDomain(caster), radius: 20 });
  assert.equal(pinned.effects.size, 0);
  await J.setDomain(caster, { ...J.getDomain(caster), openingId: "other", blastDone: false, noBarrier: true });
  assert.equal(await J.outsideBlast(caster, { openingId: "other", entries }), false, "barrierless");
});
