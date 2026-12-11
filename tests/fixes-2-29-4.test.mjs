// 2.29.4: Transfiguration seen by the GM, Body Clone flags, Undaunted heals, ASI grid, clash without leftovers.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

test("the GM transfigures an NPC dropped to 0 right after an Idle Transfiguration necrotic card, whoever rolled", async () => {
  const env = createEnv({ settings: { transfigOffer: false } });
  await env.boot();
  env.game.user.isGM = true;
  const J = env.jjk;
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 5 }, abilities: { wis: { value: 16 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration" } } }] });
  const victim = env.addActor({ type: "npc", name: "Grunt", system: { details: { type: { value: "humanoid" } }, attributes: { hp: { value: 0, max: 12 } } } });
  const item = caster.items.find((i) => i.name === "Transfiguration");
  const activity = { item, actor: caster, damage: { parts: [{ types: ["necrotic"] }] } };
  J.noteTransfigCard({ id: "card1", rolls: [], flags: { dnd5e: { targets: [{ uuid: victim.uuid }] } }, getAssociatedActivity: () => activity });
  J.transfigHpDrop(victim, { system: { attributes: { hp: { value: 0 } } } }, { jjk5eHpBefore: { value: 7, max: 12, temp: 0 } });
  await env.settle();
  assert.equal([...env.game.actors].filter((a) => a.flags?.jjk5e?.transfigured?.caster === caster.uuid).length, 1);
  // A foreign kill (no matching card for that target) is ignored.
  const other = env.addActor({ type: "npc", name: "Bystander", system: { attributes: { hp: { value: 0, max: 9 } } } });
  J.noteTransfigCard({ id: "card2", rolls: [], flags: { dnd5e: { targets: [{ uuid: victim.uuid }] } }, getAssociatedActivity: () => activity });
  J.transfigHpDrop(other, { system: { attributes: { hp: { value: 0 } } } }, { jjk5eHpBefore: 4 });
  await env.settle();
  assert.equal(other.getFlag("jjk5e", "transfiguredInto"), undefined);
  // A card of another technique is not recorded.
  J.TRANSFIG_HITS.clear();
  J.noteTransfigCard({ id: "card3", rolls: [], flags: {}, getAssociatedActivity: () => ({ item: { flags: { jjk5e: { technique: "Shrine" } } }, actor: caster }) });
  assert.equal(J.TRANSFIG_HITS.size, 0);
  assert.deepEqual(env.errors, []);
});

const pack = (dir, prefix) => JSON.parse(fs.readFileSync(`src/packs/${dir}/${fs.readdirSync(`src/packs/${dir}`).find((f) => f.startsWith(prefix))}`, "utf8"));

test("Body Clone is automated and Undaunted heals 1d10 + Warrior level (two uses from 10th)", () => {
  const bc = pack("jjk5e-techniques", "body-clone_");
  assert.equal(bc.flags.jjk5e.cloneSpawn.mnV7x8492brd81Dd, true);
  assert.equal(bc.flags.jjk5e.bodyClone.mnV7x8492brd81Dd, true);
  const u = pack("jjk5e-class-features", "undaunted_");
  const a = u.system.activities.zmzaoQMGpSW04nwf;
  assert.equal(a.type, "heal");
  assert.equal(a.target.affects.type, "self");
  assert.deepEqual([a.healing.number, a.healing.denomination, a.healing.bonus], [1, 10, "@classes.warrior.levels"]);
  assert.match(u.system.uses.max, /@classes\.warrior\.levels/);
});

test("ASI cells share one fixed grid", () => {
  const css = fs.readFileSync("styles/sealed-ink.css", "utf8");
  // 2.31.2: one row (name | − | value | +) with dnd5e's named grid areas cleared, so the name stays beside its controls.
  assert.match(css, /li\[data-score\]\[data-score\] \{\s*display:grid; grid-template-areas:none;[^}]*grid-template-columns:minmax\(0,1fr\) 28px 3\.2em 28px/);
});

test("2.29.6: manual transfiguration of a targeted NPC at 0 HP and the automation update once per version", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const J = env.jjk;
  const caster = env.addActor({ type: "character", name: "Mahito", system: { details: { level: 3 }, abilities: { wis: { value: 14 } } },
    items: [{ name: "Transfiguration", type: "spell", flags: { jjk5e: { technique: "Idle Transfiguration" } } }] });
  const down = env.addActor({ type: "npc", name: "Down", system: { attributes: { hp: { value: 0, max: 8 } } } });
  await down.setFlag("jjk5e", "idleKill", { caster: caster.uuid, eventId: "msg:down" });   // 2.34.2: a real Idle kill
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: caster.uuid, targetUuid: down.uuid })).ok, true);
  const stranger = env.addActor({ type: "character", name: "Nobody" });
  const other = env.addActor({ type: "npc", name: "Other", system: { attributes: { hp: { value: 0, max: 8 } } } });
  assert.equal((await J.GM_EXTRA.transfigureTarget({ actorUuid: stranger.uuid, targetUuid: other.uuid })).ok, false, "needs Idle Transfiguration");
  // HP drop with no "before" value: counts only when the card names the creature.
  J.TRANSFIG_HITS.clear();
  J.TRANSFIG_HITS.set("c", { casterUuid: caster.uuid, at: Date.now(), targets: new Set() });
  J.transfigHpDrop(other, { system: { attributes: { hp: { value: 0 } } } }, {});
  await env.settle();
  assert.equal(other.getFlag("jjk5e", "transfiguredInto"), undefined);
  assert.deepEqual(env.errors, []);
});
