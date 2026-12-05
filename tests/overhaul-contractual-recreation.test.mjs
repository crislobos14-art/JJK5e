// Cursed Technique Overhaul — Contractual Recreation (V.6 "Black Friday") and Construction ("Threefold Affliction").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Black Friday: Recreation costs no CE while the domain is open, other techniques still pay", async () => {
  const env = createEnv();
  await env.boot();
  const bf = byId("h9YVxaMHywr3BtDi");
  const rec = byId("Z9Ni91hHu2mMVtHZ");
  const a = env.addActor({ type: "character", name: "Shopper", items: [
    { name: bf.name, type: "feat", flags: bf.flags },
    { name: rec.name, type: "feat", flags: rec.flags },
    { name: "Other", type: "feat", flags: { jjk5e: { technique: "Limitless", ceCosts: { X: 5 } } } }] });
  const item = (n) => [...a.items].find((i) => i.name === n);
  const actId = Object.keys(rec.flags.jjk5e.ceCosts).find((k) => rec.flags.jjk5e.ceCosts[k] === 8);
  const recAct = { id: actId, actor: a, item: item("Recreation") };
  const other = { id: "X", actor: a, item: item("Other") };
  assert.equal(env.jjk.activityCost(recAct, a), 8);
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Domain", flags: { jjk5e: { kind: "domain" } } }]);
  assert.equal(env.jjk.activityCost(recAct, a), 0);
  assert.equal(env.jjk.activityCost(other, a), 5);
  assert.equal(env.jjk.activityCost(recAct, a, { outsideDomain: true }), 8, "outside the domain it costs as usual");
});

test("Threefold Affliction lists its free creation features", () => {
  assert.deepEqual(byId("Z4nVb185TCkskJ4R").flags.jjk5e.freeInDomain, ["Construct", "Cursed Creation", "Liquid Metal"]);
});

test("A free-in-domain feature also waives its scaling steps", async () => {
  const env = createEnv();
  await env.boot();
  const tf = byId("Z4nVb185TCkskJ4R");
  const a = env.addActor({ type: "character", name: "Builder", items: [
    { name: tf.name, type: "feat", flags: tf.flags },
    { name: "Construct", type: "feat", flags: { jjk5e: { technique: "Construction", ceCosts: { C: 2 }, ceSteps: { C: 1 } } } }] });
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Domain", flags: { jjk5e: { kind: "domain" } } }]);
  const item = [...a.items].find((i) => i.name === "Construct");
  const profile = env.jjk.activityEnergyProfile(a, { id: "C", actor: a, item, consumption: { scaling: { allowed: true } } }, { scaling: 3 });
  assert.equal(profile.cost, 0);
});
