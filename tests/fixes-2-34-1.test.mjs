// 2.34.1: Deadly Sentencing free domain, downed statuses on player tokens, Sync technique button.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const POOL = { name: "Cursed Energy (Sorcerer)", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "30", spent: 0 } } };

test("Deadly Sentencing: free once per long rest, then 20 CE (V.6)", async () => {
  const env = createEnv({ settings: { domainPreview: false } }); await env.boot(); const J = env.jjk;
  const src = structuredClone(docs.find((d) => d._id === "EdkOzraQgWFnQMJT"));
  assert.equal(src.flags.jjk5e.freeDomainUses, true);
  assert.match(src.system.uses.max, /@jjk\.cemod/);
  src.system.uses = { max: 1, spent: 0 };
  const actor = env.addActor({ name: "Higuruma", system: { details: { level: 5 } }, items: [POOL, src] });
  const item = actor.items.find((i) => i.flags?.jjk5e?.domainActivity);
  const id = item.flags.jjk5e.domainActivity;
  const act = { ...(item.system.activities.get?.(id) ?? item.system.activities[id]), id, item, actor };
  assert.equal(J.activityEnergyProfile(actor, act).cost, 0, "free use left");
  assert.equal(await J.payActivityCE(actor, act, {}), true);
  assert.equal(J.poolValue(J.findPool(actor)), 30);
  assert.equal(item.system.uses.spent, 1);
  item.system.uses.value = 0;
  assert.equal(J.activityEnergyProfile(actor, act).cost, 20, "after the free use");
});

function downedEnv() {
  const env = createEnv(); return env.boot().then(() => {
    const AE = env.ActiveEffect;
    AE.fromStatusEffect = async (id) => { const e = new AE({ _id: `dnd5e${id}`, name: id, statuses: [id] }); e.updateSource = (d) => Object.assign(e, d); e.toObject = () => ({ _id: e._id ?? e.id, name: e.name, statuses: [...e.statuses], flags: e.flags }); return e; };
    // dnd5e: creating Unconscious also creates the Prone rider.
    AE.create = async (data, { parent }) => {
      const list = [data];
      if (data.statuses.includes("unconscious")) list.push({ _id: "dnd5eprone", name: "prone", statuses: ["prone"], flags: {} });
      return parent.createEmbeddedDocuments("ActiveEffect", list, { keepId: true });
    };
    return env;
  });
}
const statusesOf = (a) => [...a.effects].flatMap((e) => [...(e.statuses ?? [])]).sort();

test("a character already at 0 HP does not fall unconscious on an unrelated HP edit", async () => {
  const env = await downedEnv(); const J = env.jjk;
  const pc = env.addActor({ type: "character", name: "New PC", system: { attributes: { hp: { value: 0, max: 20 } } } });
  await J.applyDowned(pc, { prev: 0 });
  assert.deepEqual(statusesOf(pc), []);
});

test("falling to 0 adds Unconscious + Prone; healing removes both", async () => {
  const env = await downedEnv(); const J = env.jjk;
  const pc = env.addActor({ type: "character", name: "PC", system: { attributes: { hp: { value: 0, max: 20 } } } });
  Object.defineProperty(pc, "statuses", { get: () => new Set(statusesOf(pc)) });
  await J.applyDowned(pc, { prev: 7 });
  assert.deepEqual(statusesOf(pc), ["prone", "unconscious"]);
  assert.equal([...pc.effects].find((e) => e.statuses.includes("prone")).flags.jjk5e.autoDownedRider, true);
  pc.system.attributes.hp.value = 5;
  await J.applyDowned(pc, { prev: 0 });
  assert.deepEqual(statusesOf(pc), []);
});

test("Sync technique says what happened even when nothing changes", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const none = env.addActor({ type: "character", name: "Blank" });
  assert.equal(await J.syncTechniqueNow(none), 0);
  assert.match(env.notes.at(-1)?.message ?? String(env.notes.at(-1)), /Technique\.SyncNone|no innate technique|no tiene técnica/);
  const ws = fs.readFileSync(new URL("../scripts/sealed-ink-workspace.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(ws, /"syncCharacterTechniques"\]/);
});
