import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const pack = name => JSON.parse(readFileSync(new URL("../data/jjk5e-" + name + ".json", import.meta.url), "utf8")).documents;
const techniques = pack("techniques"), feats = pack("feats"), features = pack("class-features");

async function setup(docs, transactionalCE = false) {
  const env = createEnv({ settings: { transactionalCE, autoSpendCE: true, ceChat: false, selfHealAuto: true } });
  await env.boot();
  const actor = env.addActor({ type: "character", system: { abilities: { cha: { value: 20 } },
    details: { level: 10 }, attributes: { hp: { max: 90, value: 30 } } },
    items: [{ name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "50", spent: 0 } } }, ...docs] });
  const activity = id => {
    const item = actor.items.find(i => i.system.activities?.[id]);
    return { ...item.system.activities[id], id, item, actor };
  };
  return { env, actor, api: env.jjk, activity, ce: env.jjk.findPool(actor) };
}

test("all technique and feat activity references resolve within their own item", () => {
  const ids = new Map();
  for (const doc of [...techniques, ...feats]) {
    const flags = doc.flags.jjk5e, activities = doc.system.activities ?? {};
    for (const key of ["ceCosts", "ceSteps", "activityLevel", "activityMinLevel", "dmgScale", "activityFeature", "trackerUse"]) {
      for (const id of Object.keys(flags[key] ?? {})) assert.ok(activities[id], doc.name + " / " + key + " / " + id);
    }
    if (flags.domainActivity) assert.ok(activities[flags.domainActivity], doc.name);
    for (const id of Object.keys(activities)) {
      assert.ok(!ids.has(id), doc.name + " duplicates " + ids.get(id) + " / " + id);
      ids.set(id, doc.name);
    }
  }
});

for (const doc of techniques.filter(d => d.flags.jjk5e.freeDomainUses)) {
  test(doc.name + " consumes a free expansion only once on transaction commit", async () => {
    const source = structuredClone(doc);
    source.system.uses.max = Number(source.system.uses.max) || 1;
    const { api, actor, ce } = await setup([source], true);
    const item = actor.items.get(doc._id);
    const request = (operation, id) => api.ceAuthorityRequest(operation, {
      actorUuid: actor.uuid, itemId: item.id, activityId: doc.flags.jjk5e.domainActivity, scaling: 0, id
    });
    assert.equal((await request("reserve", "cancelled")).cost, 0);
    assert.ok(await request("cancel", "cancelled"));
    assert.equal(item.system.uses.spent, 0);
    for (let i = 0; i < Number(source.system.uses.max); i++) {
      const id = "free" + i;
      assert.equal((await request("reserve", id)).cost, 0);
      assert.ok(await request("start", id));
      assert.ok(await request("commit", id));
      assert.ok(await request("commit", id));
      assert.equal(item.system.uses.spent, i + 1);
    }
    assert.equal(ce.system.uses.spent, 0);
    assert.equal((await request("reserve", "paid")).cost, 20);
  });
}

test("a replayed feat card cannot debit RCT Output and CE twice", async () => {
  const { env, actor, api, ce, activity } = await setup([
    feats.find(d => d.name === "Reverse Cursed Technique Output"),
    features.find(d => d.name === "Reverse Cursed Technique (Healing Pool)")
  ]);
  const act = activity("MXBNujw1pfWIe1iH");
  for (let i = 0; i < 2; i++) {
    await env.Hooks.run("dnd5e.postUseActivity", act, { scaling: 1 }, { message: { uuid: "ChatMessage.rctOut" } });
    await env.settle();
  }
  assert.equal(api.rctPoolOf(actor).system.uses.spent, 20);
  assert.equal(ce.system.uses.spent, 2);
});

test("Disaster Flames refuses overflow and cannot add volcanoes from a replayed card", async () => {
  const { env, actor, api, activity } = await setup([techniques.find(d => d.name === "Erupting Volcanoes")]);
  const create = activity("3Z7NwylVtsjnbOEp");
  for (let i = 0; i < 2; i++) {
    await env.Hooks.run("dnd5e.postUseActivity", create, { scaling: 1 }, { message: { uuid: "ChatMessage.fire" } });
    await env.settle();
  }
  assert.equal(actor.getFlag("jjk5e", "volcanoes"), 2);
  assert.equal(api.validActivityCE(actor, create, { scaling: 3 }), false);
  assert.equal(api.validActivityCE(actor, create, { scaling: 2 }), true);
});

test("Midi target containers with only documents do not break attack completion", async () => {
  const { env, actor } = await setup([]);
  await env.Hooks.run("midi-qol.AttackRollComplete", { actor, targets: { documents: new Set([{ actor }]) }, hitTargets: new Set() });
  assert.deepEqual(env.errors.map(e => e.message), []);
});

test("every catalog activity can be priced and every feat evaluated with the player's picker", async () => {
  const { api, actor } = await setup([]);
  const problems = [];
  for (const doc of [...techniques, ...feats]) {
    try {
      if (feats.includes(doc)) {
        assert.ok(Array.isArray(api.missingPrereqs(actor, doc)));
        assert.equal(typeof api.featFitsTechnique(actor, doc), "boolean");
      }
      for (const data of Object.values(doc.system.activities ?? {})) {
        const act = { ...data, id: data._id, actor, item: doc };
        for (const scaling of data.consumption?.scaling?.allowed ? [0, 1] : [0]) {
          const profile = api.activityEnergyProfile(actor, act, { scaling });
          assert.ok(Number.isFinite(profile.cost) && profile.cost >= 0, data.name);
        }
      }
    } catch (error) { problems.push([doc.name, error.message]); }
  }
  assert.deepEqual(problems, []);
});

test("expired or suppressed transferred effects do not leave attack groups active", async () => {
  const { api } = await setup([]);
  const effect = { disabled: false, flags: { jjk5e: { group: "reckless" } } };
  const actor = { items: [{ effects: [effect] }] };
  assert.ok(api.activeGroups(actor).includes("reckless"));
  effect.isSuppressed = true;
  assert.equal(api.activeGroups(actor).length, 0);
  effect.isSuppressed = false;
  effect.duration = { expired: true };
  assert.equal(api.activeGroups(actor).length, 0);
});

test("RCT Output with an empty healing pool is rejected before GM reservation", async () => {
  const { actor, api, activity } = await setup([
    feats.find(d => d.name === "Reverse Cursed Technique Output"),
    features.find(d => d.name === "Reverse Cursed Technique (Healing Pool)")
  ], true);
  const pool = api.rctPoolOf(actor);
  pool.system.uses.max = 40;
  pool.system.uses.spent = 40;
  const act = activity("MXBNujw1pfWIe1iH");
  assert.equal(await api.ceAuthorityRequest("reserve", { actorUuid: actor.uuid, itemId: act.item.id,
    activityId: act.id, scaling: 0, id: "noHealingLeft" }), false);
});

test("a GM can review a domain without consuming a free use until the review is confirmed", async () => {
  const source = techniques.find(d => d.name === "Domain Expansion: Idle Death Gamble");
  for (const refund of [true, false]) {
    const { api, actor } = await setup([source], true);
    const item = actor.items.get(source._id);
    const call = operation => api.ceAuthorityRequest(operation, {
      actorUuid: actor.uuid, itemId: item.id, activityId: source.flags.jjk5e.domainActivity, scaling: 0, id: "review", refund
    });
    assert.ok(await call("reserve"));
    assert.ok(await call("start"));
    assert.ok(await call("review"));
    assert.equal(item.system.uses.spent, 0);
    assert.ok(await call("settle"));
    assert.equal(item.system.uses.spent, refund ? 0 : 1);
  }
});
