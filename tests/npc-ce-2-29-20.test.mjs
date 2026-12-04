// 2.29.20: every sorcerer and shikigami NPC gets its cursed energy bar.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup() {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  return { env, J: env.jjk };
}
const pools = (a) => a.items.filter((i) => i.flags?.jjk5e?.cePool);

test("who uses cursed energy: technique, shikigami, sorcerer; not a plain monster or a cursed spirit", async () => {
  const { env, J } = await setup();
  const tech = env.addActor({ type: "npc", name: "Sorcerer", system: { details: { cr: 4 } },
    items: [{ name: "Blood Manipulation", type: "spell", flags: { jjk5e: { technique: "Blood Manipulation" } } }] });
  const shiki = env.addActor({ type: "npc", name: "Nue", system: { details: { cr: 1 } }, flags: { jjk5e: { shikigami: true } } });
  const wolf = env.addActor({ type: "npc", name: "Wolf", system: { details: { cr: 0.25 } } });
  const curse = env.addActor({ type: "npc", name: "Grade 3 curse", system: { details: { cr: 1 } }, flags: { jjk5e: { curse: { grade: "3" } } } });
  const pc = env.addActor({ type: "character", name: "PC" });
  assert.deepEqual([tech, shiki, wolf, curse, pc].map(J.npcUsesCE), [true, true, false, false, false]);
});

test("the GM gives the missing pool once, with 3 × CR + 4", async () => {
  const { env, J } = await setup();
  const npc = env.addActor({ type: "npc", name: "Sorcerer", system: { details: { cr: 4 } }, flags: { jjk5e: { generatedSorcerer: true } } });
  await J.ensureNpcCE(npc);
  await J.ensureNpcCE(npc);
  assert.equal(pools(npc).length, 1);
  assert.equal(pools(npc)[0].system.uses.max, "16");
  assert.equal(npc.getFlag("jjk5e", "ceAbility"), "wis");
  const wolf = env.addActor({ type: "npc", name: "Wolf", system: { details: { cr: 1 } } });
  assert.equal(await J.ensureNpcCE(wolf), null);
  assert.deepEqual(env.errors, []);
});

test("a player never creates the pool; the world pass counts what it gave", async () => {
  const { env, J } = await setup();
  const npc = env.addActor({ type: "npc", name: "Sorcerer", system: { details: { cr: 2 } }, flags: { jjk5e: { shikigami: true } } });
  env.game.user.isGM = false;
  assert.equal(await J.ensureNpcCE(npc), null);
  env.game.user.isGM = true;
  assert.ok(await J.ensureAllNpcCE() >= 1);
  assert.equal(pools(npc).length, 1);
});

test("every shikigami of the compendium has its own cursed energy pool", () => {
  const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-shikigami.json", import.meta.url), "utf8")).documents;
  for (const d of docs) {
    const p = d.items.filter((i) => i.flags?.jjk5e?.cePool);
    assert.equal(p.length, 1, d.name);
    assert.ok(Number(p[0].system.uses.max) >= 4 || /@prof/.test(p[0].system.uses.max), d.name);
  }
});
