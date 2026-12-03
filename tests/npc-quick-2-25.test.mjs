// 2.25: NPC sheets get cursed energy and quick tools (breakthroughs, RCT, multiattack).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup() {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const npc = env.addActor({ type: "npc", name: "Sorcerer", system: { details: { cr: 4 } },
    items: [{ name: "Claw", type: "weapon", system: { activities: { a1: { _id: "a1", type: "attack" } } } },
      { name: "Lore", type: "feat", system: { activities: {} } }] });
  return { env, npc, J: env.jjk };
}

test("Give CE creates the NPC pool with the CR default and a CE ability; only once", async () => {
  const { env, npc, J } = await setup();
  env.prompts.push(16);
  const pool = await J.addNpcCE(npc);
  assert.equal(pool.system.uses.max, "16");
  assert.equal(pool.flags.jjk5e.cePool, true);
  assert.equal(npc.getFlag("jjk5e", "ceAbility"), "wis");
  assert.equal(J.npcCEDefault(npc), 16, "3 × CR 4 + 4");
  assert.equal(await J.addNpcCE(npc, 10), null, "already has a pool");
  assert.equal(npc.items.filter((i) => i.flags?.jjk5e?.cePool).length, 1);
  assert.deepEqual(env.errors, []);
});

test("Multiattack: one feat, updated in place; only attack items are offered", async () => {
  const { npc, J } = await setup();
  assert.deepEqual(J.multiattackChoices(npc).map((i) => i.name), ["Claw"]);
  const claw = npc.items.find((i) => i.name === "Claw");
  const m = await J.setNpcMultiattack(npc, { count: "3", itemId: claw.id });
  assert.deepEqual(m.flags.jjk5e.multiattack, { count: 3, itemId: claw.id });
  assert.match(m.system.description.value, /3.*Claw/);
  await J.setNpcMultiattack(npc, { count: "99", itemId: "" });
  const all = npc.items.filter((i) => i.flags?.jjk5e?.multiattack);
  assert.equal(all.length, 1);
  assert.equal(all[0].flags.jjk5e.multiattack.count, 8, "capped at 8");
  assert.equal(all[0].flags.jjk5e.multiattack.itemId, null);
});

test("Breakthroughs from the quick row go through the ledger", async () => {
  const { npc, J } = await setup();
  await J.addBreakthrough(npc, 1, "quick");
  await J.addBreakthrough(npc, 1, "quick");
  await J.addBreakthrough(npc, -1, "quick");
  assert.equal(J.ledgerTotal(J.readLedger(npc.flags.jjk5e)), 1);
});

test("the quick row renders under the NPC meter and wires its buttons", async () => {
  const { env, npc, J } = await setup();
  let row = null, listener = null;
  env.context.document.createElement = () => ({ set innerHTML(v) { this.html = v; }, get innerHTML() { return this.html; },
    addEventListener(type, fn) { listener = fn; }, className: "" });
  const anchor = { after(el) { row = el; } };
  env.context.HTMLElement ??= class {};
  const root = Object.assign(Object.create(env.context.HTMLElement.prototype),
    { querySelector: (sel) => (sel === ".jjk-npc-quick" ? null : sel.includes("hit-points") ? anchor : null) });
  J.addNpcQuick({ actor: npc, element: root }, root);
  assert.ok(row, "row placed");
  assert.match(row.html, /data-jjk-npc="ce"/);
  assert.match(row.html, /data-jjk-npc="bt\+"/);
  assert.match(row.html, /data-jjk-npc="multi"/);
  env.prompts.push(12);
  listener({ target: { closest: () => ({ dataset: { jjkNpc: "ce" } }) }, preventDefault() {}, stopPropagation() {} });
  await env.settle();
  assert.equal(npc.items.find((i) => i.flags?.jjk5e?.cePool)?.system.uses.max, "12");
  assert.deepEqual(env.errors, []);
});
