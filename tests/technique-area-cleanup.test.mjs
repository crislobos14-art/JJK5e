// The area a JJK technique leaves on the scene is removed a few seconds after the use (setting techniqueAreaCleanup).
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

async function setup(seconds = 0.02) {
  const env = createEnv({ settings: { techniqueAreaCleanup: seconds } });
  await env.boot();
  const actor = env.addActor({ name: "Gojo", items: [{ name: "Lapse Blue", type: "spell", flags: { jjk5e: { technique: "Limitless" } } },
    { name: "Fireball", type: "spell", flags: {} }] });
  const jjk = actor.items.find((i) => i.name === "Lapse Blue"), plain = actor.items.find((i) => i.name === "Fireball");
  const scene = { id: "s", regions: new Map() };
  const deleted = [];
  const region = (id, item, extra = {}) => {
    const r = { id, uuid: `Scene.s.Region.${id}`, parent: scene, behaviors: new Map(),
      flags: { dnd5e: { activity: `${item.uuid}.Activity.abc` }, ...extra.flags }, async delete() { scene.regions.delete(id); deleted.push(id); } };
    if (extra.behaviors) r.behaviors.set("b", {});
    scene.regions.set(id, r);
    env.Hooks.callAll("createRegion", r, {}, env.game.user.id);
    return r;
  };
  const wait = () => new Promise((r) => setTimeout(r, 80));
  return { env, jjk, plain, region, deleted, wait, scene };
}

test("a technique area is removed after the delay; other areas stay", async () => {
  const { jjk, plain, region, deleted, wait } = await setup();
  region("r1", jjk);
  region("r2", plain);
  await wait();
  assert.deepEqual(deleted, ["r1"]);
});

test("concentration areas, areas with behaviours and the module's own regions stay", async () => {
  const { jjk, region, deleted, wait } = await setup();
  region("conc", jjk).flags.dnd5e.dependentOn = "Actor.x.ActiveEffect.c";
  region("zone", jjk, { behaviors: true });
  region("domain", jjk, { flags: { jjk5e: { domain: "Actor.x" } } });
  await wait();
  assert.deepEqual(deleted, []);
});

test("0 keeps every area", async () => {
  const { jjk, region, deleted, wait } = await setup(0);
  region("r1", jjk);
  await wait();
  assert.deepEqual(deleted, []);
});
