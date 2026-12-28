// 3.60.3: what the table reported after its first session, used from start to finish instead of read in the code. Foundry 14 has no
// CONST.ACTIVE_EFFECT_MODES: the wings of Alteration failed when their owner took off, and never gave their AC.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const both = (body) => { const a = run(body, true), b = run(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };

test("Wings of Alteration: +2 AC from 15 ft of height, once, and gone on landing or without wings", { skip }, () => {
  const out = both(`const [a] = kit("Idle Transfiguration", [], { level: 12 }), errors = []; { const o = w.context.ui.notifications.error; w.context.ui.notifications.error = (m, ...x) => { errors.push(String(m)); return o?.call(w.context.ui.notifications, m, ...x); }; }
    const mine = () => [...a.effects].filter(e => e.flags?.jjk5e?.wingsAloft).flatMap(e => (e.system?.changes ?? e.changes ?? []).map(c => [c.key, String(c.type ?? c.mode), c.value].join(" ")));
    const fly = async (elevation) => { await tokenOf(a).update({ elevation: up(elevation) }); await calm(8); return mine(); };
    await fly(15); const without = mine(); await fly(0);
    await use([...a.items.find(i => i.name === "Alteration").system.activities].find(x => /Wings/.test(x.name))); await calm(12);
    const ground = mine(), low = await fly(10), high = await fly(15), higher = await fly(40), down = await fly(0); await fly(20); await [...a.effects].find(e => e.name === "Wings").delete(); await calm(12);
    return { without, ground, low, high, higher, down, ended: mine(), errors };`);
  const ac = ["system.attributes.ac.bonus add +2"];
  assert.deepEqual(out, { without: [], ground: [], low: [], high: ac, higher: ac, down: [], ended: [], errors: [] });
});

test("The module only asks Foundry 14 for constants that it has", () => {
  // https://foundryvtt.com/api/v14/modules/CONST.html
  const has = new Set(["TOKEN_DISPOSITIONS", "DRAWING_FILL_TYPES", "GRID_SNAPPING_MODES", "REGION_VISIBILITY", "GRID_TYPES", "DOCUMENT_OWNERSHIP_LEVELS", "CHAT_MESSAGE_STYLES", "ACTIVE_EFFECT_CHANGE_TYPES"]);
  const dir = new URL("../scripts/", import.meta.url), unknown = [];
  for (const file of readdirSync(dir).filter((name) => /\.m?js$/.test(name))) {
    for (const [, name] of readFileSync(new URL(file, dir), "utf8").matchAll(/\bCONST\??\.([A-Z_]+)/g)) if (!has.has(name)) unknown.push(`${file}: ${name}`);
  }
  assert.deepEqual(unknown, []);
});

test("An unlinked token with its own copy of a weapon also stops rolling Cursed Strike by itself", async () => {
  const STRIKE = "jjkCursedStrike1", env = createEnv({ modules: { "midi-qol": { active: true, version: "14.7.5" } } });
  const weapon = { name: "Katana", type: "weapon", system: { type: { value: "martialM" }, activities: { atk0000000000001: { _id: "atk0000000000001", type: "attack", attack: { type: { value: "melee" } } },
    [STRIKE]: { _id: STRIKE, type: "damage", name: "old", damage: { parts: [{ number: 1, denomination: 6, types: ["necrotic"] }] } } } } };
  if (!env.game.modules.get("midi-qol")?.active) env.game.modules.set("midi-qol", { id: "midi-qol", active: true, version: "14.7.5" });
  const token = (delta) => { const actor = env.addActor({ name: "Curse user", items: [{ name: "Cursed Strike", type: "feat" }, structuredClone(weapon)] }); env.game.actors.delete(actor.id); return { actor, actorLink: false, _source: { delta } }; };
  const own = token({ items: [weapon] }), inherited = token({ items: [] });
  env.game.scenes.set("scene00000000001", { id: "scene00000000001", tokens: [own, inherited] });
  await env.boot(); await new Promise((done) => setTimeout(done, 500)); await env.settle?.();
  const strike = ({ actor }) => { const a = [...actor.items].find((i) => i.name === "Katana").system.activities; return a.get?.(STRIKE) ?? a[STRIKE]; };
  assert.deepEqual([strike(own).midiProperties?.otherActivityCompatible, strike(own).otherActivityId], [false, "none"]);
  assert.equal(strike(inherited).name, "old", "what it inherits is the world actor's to update");
});
