// 2.27: Cursed Strike as an activity on every melee weapon and unarmed strike.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";
import * as C from "../scripts/jjk5e-character-tools.mjs";

const POOL = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } };
const melee = (name) => ({ name, type: "weapon", system: { type: { value: "simpleM" }, activities: { atk0000000000001: { _id: "atk0000000000001", type: "attack", attack: { type: { value: "melee" } } } } } });
const bow = { name: "Shortbow", type: "weapon", system: { type: { value: "simpleR" }, activities: { atk0000000000002: { _id: "atk0000000000002", type: "attack", attack: { type: { value: "ranged" } } } } } };

test("tiers: Mastered > Advanced > Skilled > Cursed Strike", () => {
  assert.equal(C.cursedStrikeTier(["Cursed Strike"]).denomination, 6);
  assert.equal(C.cursedStrikeTier(["Cursed Strike", "Skilled Cursed Energy Manipulation"]).denomination, 8);
  assert.equal(C.cursedStrikeTier(["Advanced Cursed Energy Manipulation"]).denomination, 12);
  assert.deepEqual(C.cursedStrikeTier(["Mastered Cursed Energy Manipulation", "Cursed Strike"]), { source: "Mastered Cursed Energy Manipulation", number: 2, denomination: 8 });
  assert.equal(C.cursedStrikeTier(["Other"]), null);
  assert.equal(C.isMeleeWeaponData(melee("Katana")), true);
  assert.equal(C.isMeleeWeaponData(bow), false);
  assert.equal(C.CURSED_STRIKE_ACTIVITY.length, 16);
});

test("sync adds the activity to melee weapons only, upgrades the die and removes it with the feature", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Maki", items: [POOL, { name: "Cursed Strike", type: "feat" }, melee("Unarmed Strike (Warrior)"), melee("Katana"), bow] });
  const J = env.jjk;
  assert.equal(await J.syncCursedStrikes(actor), 2);
  const katana = actor.items.find((i) => i.name === "Katana");
  const act = katana.system.activities[C.CURSED_STRIKE_ACTIVITY];
  assert.equal(act.damage.parts[0].denomination, 6);
  assert.equal(act.consumption.scaling.max, "@prof");
  assert.equal(katana.flags.jjk5e.ceCosts[C.CURSED_STRIKE_ACTIVITY], 1);
  assert.deepEqual(katana.flags.jjk5e.rawCEActivities, [C.CURSED_STRIKE_ACTIVITY]);
  assert.equal(actor.items.find((i) => i.name === "Shortbow").system.activities[C.CURSED_STRIKE_ACTIVITY], undefined);
  assert.equal(await J.syncCursedStrikes(actor), 0, "nothing to change");
  await actor.createEmbeddedDocuments("Item", [{ name: "Advanced Cursed Energy Manipulation", type: "feat" }]);
  await J.syncCursedStrikes(actor);
  assert.equal(katana.system.activities[C.CURSED_STRIKE_ACTIVITY].damage.parts[0].denomination, 12);
  for (const n of ["Advanced Cursed Energy Manipulation", "Cursed Strike"]) await actor.deleteEmbeddedDocuments("Item", [actor.items.find((i) => i.name === n).id]);
  await J.syncCursedStrikes(actor);
  assert.equal(katana.system.activities[C.CURSED_STRIKE_ACTIVITY], undefined);
  assert.equal(katana.flags.jjk5e.ceCosts?.[C.CURSED_STRIKE_ACTIVITY], undefined);
  assert.deepEqual(env.errors, []);
});

test("using it on a weapon charges 1 CE per die (scaling), like the feature", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Maki", items: [POOL, { name: "Cursed Strike", type: "feat" }, melee("Katana")] });
  const J = env.jjk;
  await J.syncCursedStrikes(actor);
  const item = actor.items.find((i) => i.name === "Katana");
  const activity = { id: C.CURSED_STRIKE_ACTIVITY, item, actor, type: "damage" };
  assert.ok(await J.payActivityCE(actor, activity, { scaling: 2 }));
  assert.equal(J.poolValue(J.findPool(actor)), 17, "1 + 2 extra CE");
  assert.equal(J.isRawCE(item, C.CURSED_STRIKE_ACTIVITY), true);
  assert.equal(J.isRawCE(item, "atk0000000000001"), false, "the weapon's own attack is not raw CE");
});
