// 2.24: the domain barrier marker is no longer experimental — its HP always mirrors the domain barrier.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

async function world() {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Caster" });
  const proxy = env.addActor({ type: "npc", name: "Barrier", flags: { jjk5e: { barrierMarker: { actorUuid: actor.uuid, openingId: "one" } } },
    system: { attributes: { hp: { value: 40, max: 40 } } } });
  await env.jjk.setDomain(actor, { open: true, openingId: "one", hp: 40, max: 40, balanced: true });
  return { env, actor, proxy, j: env.jjk };
}
const hp = (a) => a.system.attributes.hp.value;

test("damage applied to the marker goes to the domain barrier, which then writes the marker", async () => {
  const { env, actor, proxy, j } = await world();
  await proxy.update({ "system.attributes.hp.value": 30 }); await env.settle();
  assert.equal(j.getDomain(actor).hp, 30);
  assert.equal(hp(proxy), 30);
  assert.deepEqual(env.errors, []);
});

test("healing the marker is refused; module writes pass", async () => {
  const { env, actor, proxy, j } = await world();
  await j.damageBarrier(actor, 10); await env.settle();
  assert.equal(hp(proxy), 30);
  await proxy.update({ "system.attributes.hp.value": 40 }); await env.settle();
  assert.equal(hp(proxy), 30);
  assert.equal(j.getDomain(actor).hp, 30);
});

test("a marker from an older opening does not damage the current barrier", async () => {
  const { env, actor, proxy, j } = await world();
  await j.setDomain(actor, { open: true, openingId: "two", hp: 40, max: 40, balanced: true });
  await proxy.update({ "system.attributes.hp.value": 10 }); await env.settle();
  assert.equal(j.getDomain(actor).hp, 40);
});

test("the marker button is no longer labelled experimental", () => {
  for (const lang of ["en", "es"]) {
    const d = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url)));
    assert.doesNotMatch(d.JJK5E.Domain.MarkerCreate, /experimental/i);
  }
});
