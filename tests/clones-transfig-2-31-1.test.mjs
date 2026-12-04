// 2.31.1: lighter clone tokens, Transfiguration reported from a player's client, and the storage activity.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("a combat clone has no vision, no light and no detection modes; a Body Clone keeps its senses", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const made = [];
  const scene = { id: "s", grid: { size: 100 }, tokens: [],
    createEmbeddedDocuments: async (_t, list) => { made.push(...list); return list.map((d, i) => ({ ...d, id: `c${made.length}${i}`, uuid: `Scene.s.Token.c${i}`, setFlag: async () => {} })); },
    deleteEmbeddedDocuments: async () => [] };
  const actor = env.addActor({ type: "character", name: "Mai", system: { attributes: { hp: { value: 30, max: 30 }, ac: { value: 14 } } } });
  actor.getTokenDocument = async (data) => ({ toObject: () => ({ _id: "x", ...data }) });
  const source = { id: "src", x: 500, y: 500, width: 1, height: 1, disposition: 1, baseActor: actor };
  const ok = await env.jjk.createCombatClone(actor, 1, { scene, source, body: false, energy: { cost: 0 } });
  assert.equal(ok, true);
  assert.equal(made[0].sight.enabled, false);
  assert.equal(JSON.stringify(made[0].detectionModes), "[]");
  assert.equal(made[0].light.dim, 0);
});

test("a kill seen on a player's client asks the GM through the technique query", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = false;
  const asked = [];
  env.game.users.activeGM = { query: async (name, data) => { asked.push([name, data]); return true; } };
  await env.jjk.requestTransfiguration({ targetUuid: "Actor.t", casterUuid: "Actor.c", eventId: "e" });
  assert.equal(asked.length, 1);
  assert.equal(asked[0][1].action, "transfigureTarget");
  assert.equal(asked[0][1].payload.actorUuid, "Actor.c");
  assert.equal(asked[0][1].payload.targetUuid, "Actor.t");
});

test("Transfiguration has a storage activity for the Transfigured Creatures", () => {
  const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
  const tr = techs.find((d) => d._id === "D6lKzdMZxIzyGlg6");
  assert.equal(tr.system.activities.TransfigStore001.type, "utility");
});

test("2.31.2: a standing creature's leftover 0-HP statuses are found for removal", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Grunt", system: { attributes: { hp: { value: 5, max: 10 } } } });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Unconscious", statuses: ["unconscious"], flags: { jjk5e: { autoDowned: true } } },
    { name: "Blessed", statuses: [], flags: {} }]);
  assert.equal(env.jjk.staleDownedEffects(a).map((e) => e.name).join(), "Unconscious");
  a.system.attributes.hp.value = 0;
  assert.equal(env.jjk.staleDownedEffects(a).length, 0, "still down: kept");
});
