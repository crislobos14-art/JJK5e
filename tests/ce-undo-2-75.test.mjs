// The last CE change can be undone from the history panel, also after a reload (record saved on the pool).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup() {
  const env = createEnv({ settings: { autoSpendCE: true } });
  await env.boot();
  const actor = env.addActor({ items: [{ name: "CE", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { spent: 0, max: 10 } } }] });
  return { ...env, actor, j: env.jjk, pool: env.jjk.findPool(actor) };
}

test("a spend saves its undo record on the pool and the panel offers it", async () => {
  const { actor, j, pool } = await setup();
  assert.equal(await j.spendCE(actor, 3, "Blast"), true);
  assert.equal(j.poolValue(pool), 7);
  const saved = pool.getFlag("jjk5e", "ceUndo");
  assert.equal(saved.before, 10);
  assert.equal(saved.after, 7);
  assert.equal(saved.label, "Blast");
  assert.deepEqual({ ...j.ceUndoAvailable(actor) }, { id: saved.id, label: "Blast", amount: 3 });
});

test("after a reload (no record in memory) the saved record still undoes the change", async () => {
  const { actor, j, pool } = await setup();
  await j.spendCE(actor, 4, "Cleave");
  j.CE_UNDO.clear();
  const offer = j.ceUndoAvailable(actor);
  assert.ok(offer, "offered from the pool flag");
  assert.equal(await j.undoLastCE(actor, offer.id), true);
  assert.equal(j.poolValue(pool), 10);
});

test("no offer once the balance moved on, or for a quiet change", async () => {
  const { actor, j, pool } = await setup();
  await j.spendCE(actor, 2, "First");
  await pool.update({ "system.uses.spent": 5 });
  assert.equal(j.ceUndoAvailable(actor), null);
  assert.equal(await j.undoLastCE(actor), false);
});
