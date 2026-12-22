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
  // The Transfigured Creature base has no cursed energy (V.6: it loses supernatural abilities).
  // A Love Hand (3.25) is a construct made of its user's technique: it spends nothing on its own.
  // The V.6 summons of 3.26 have no cursed energy in their stat blocks, except Yamata no Orochi: 48.
  const summons = docs.filter((x) => x.flags?.jjk5e?.summonActor);
  assert.deepEqual(summons.filter((d) => d.items.some((i) => i.flags?.jjk5e?.cePool)).map((d) => d.name), ["Yamata no Orochi Incarnate"]);
  assert.equal(summons.find((d) => d.name === "Yamata no Orochi Incarnate").items.find((i) => i.flags.jjk5e.cePool).system.uses.max, "48");
  for (const d of docs.filter((x) => !x.flags?.jjk5e?.transfiguredBase && !x.flags?.jjk5e?.loveHand && !x.flags?.jjk5e?.summonActor)) {
    const p = d.items.filter((i) => i.flags?.jjk5e?.cePool);
    assert.equal(p.length, 1, d.name);
    assert.ok(Number(p[0].system.uses.max) >= 4 || /@prof/.test(p[0].system.uses.max), d.name);
  }
});

test("2.29.21: an unlinked token gives the pool to its base actor, never a second one to the token", async () => {
  const { env, J } = await setup();
  const base = env.addActor({ type: "npc", name: "Base", system: { details: { cr: 1 } }, flags: { jjk5e: { shikigami: true } } });
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /ensureNpcCE\(token\.baseActor \?\? token\.actor\)/);
  assert.match(src, /!tk\.actorLink && tk\.actor && !tk\.baseActor/);
  Object.defineProperty(base, "pack", { value: "jjk5e.jjk5e-shikigami", configurable: true });
  assert.equal(await J.ensureNpcCE(base), null, "a compendium actor is left alone");
});
