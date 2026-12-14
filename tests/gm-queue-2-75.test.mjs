// Reserve actions (deploy/store/release of transfigured souls and spirits) wait for a GM instead of failing.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup({ queue = true } = {}) {
  const env = createEnv({ settings: { queueWithoutGM: queue, autoSpendCE: true } });
  await env.boot();
  const caster = env.addActor({ name: "Mahito", items: [{ name: "CE", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { spent: 0, max: 20 } } }] });
  const gm = env.game.user, player = { id: "player", isGM: false, active: true, name: "P", targets: new Set(), can: () => false };
  env.game.users.set?.(player.id, player);
  env.game.users.get = (id) => (id === gm.id ? gm : id === player.id ? player : undefined);
  caster.testUserPermission = (user, level) => (user?.id === player.id || user?.isGM) && level === "OWNER";
  const calls = [];
  env.jjk.GM_EXTRA.storeTransfigured = async (payload) => { calls.push(["storeTransfigured", payload]); return true; };
  env.jjk.GM_EXTRA.deploySpirit = async (payload) => { calls.push(["deploySpirit", payload]); return false; };
  const asPlayer = () => { env.game.user = player; env.game.users.activeGM = null; };
  const asGM = () => { env.game.user = gm; env.game.users.activeGM = gm; };
  return { ...env, caster, calls, asPlayer, asGM, j: env.jjk };
}

test("without a GM a deferrable reserve action waits on the actor, and the GM runs it on connecting", async () => {
  const { caster, calls, asPlayer, asGM, j } = await setup();
  asPlayer();
  const res = await j.viaTech("storeTransfigured", { actorUuid: caster.uuid, id: "copy1" }, { deferrable: true, label: "Copy" });
  assert.equal(res.queued, true);
  assert.equal(j.gmQueueOf(caster).length, 1);
  assert.equal(calls.length, 0);
  asGM();
  assert.equal(await j.processGMQueue(), 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][1].userId, "player");
  assert.equal(j.gmQueueOf(caster).length, 0);
});

test("a queued action that fails refunds the CE it cost", async () => {
  const { caster, asPlayer, asGM, j } = await setup();
  await j.spendCE(caster, 6, "Summon");
  asPlayer();
  await j.viaTech("deploySpirit", { actorUuid: caster.uuid, id: "s1", sceneId: "x" }, { deferrable: true, refund: 6, label: "Spirit" });
  asGM();
  assert.equal(await j.processGMQueue(), 0);
  assert.equal(j.poolValue(j.findPool(caster)), 20);
});

test("in-the-moment actions and the setting turned off still need a GM", async () => {
  const off = await setup({ queue: false });
  off.asPlayer();
  assert.notEqual((await off.j.viaTech("storeTransfigured", { actorUuid: off.caster.uuid, id: "c" }, { deferrable: true }))?.queued, true);
  assert.equal(off.j.gmQueueOf(off.caster).length, 0);
  const on = await setup();
  on.asPlayer();
  assert.notEqual((await on.j.viaTech("tokenSwap", { actorUuid: on.caster.uuid }, { deferrable: true }))?.queued, true);
  assert.notEqual((await on.j.viaTech("storeTransfigured", { actorUuid: on.caster.uuid, id: "c" }))?.queued, true, "not opted in");
  assert.equal(on.j.gmQueueOf(on.caster).length, 0);
});

test("a request from a user who no longer owns the actor is dropped", async () => {
  const { caster, calls, asPlayer, asGM, j } = await setup();
  asPlayer();
  await j.viaTech("storeTransfigured", { actorUuid: caster.uuid, id: "c" }, { deferrable: true });
  caster.testUserPermission = () => false;
  asGM();
  assert.equal(await j.processGMQueue(), 0);
  assert.equal(calls.length, 0);
  assert.equal(j.gmQueueOf(caster).length, 0);
});
