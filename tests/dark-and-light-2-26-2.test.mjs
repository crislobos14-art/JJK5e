// 2.26.2: CyC "Dark and Light" checked against Creeps and Curses 5e Expansion V.3.1.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createEnv } from "./harness/foundry-mock.mjs";

const load = (dir, name) => {
  for (const f of fs.readdirSync(`src/packs/${dir}`)) {
    if (!f.endsWith(".json") || f.startsWith("_folder")) continue;
    const d = JSON.parse(fs.readFileSync(path.join("src/packs", dir, f)));
    if (d.name === name) return d;
  }
  throw new Error(name);
};
const acts = (d) => Object.values(d.system.activities);

test("Light Beam: the attack itself has advantage; no effect gives the target advantage", () => {
  const h = load("jjk5e-techniques", "Hyperspeed");
  assert.deepEqual(h.flags.jjk5e.attackAdvantage, ["IF6ShpMab1LGYOdF"]);
  assert.ok(!h.effects.some((e) => e.changes.some((c) => /advantage/.test(c.key))));
  assert.ok(h.effects.some((e) => e.transfer && e.changes.some((c) => c.value === "radiant")), "radiant resistance stays");
});

test("Constructs: thrown 20/60; Dark Construct halves speed on a hit, without stacking", () => {
  for (const n of ["Light Constructs", "Dark Constructs (Reversal)"]) {
    const atk = acts(load("jjk5e-techniques", n)).find((a) => a.type === "attack");
    assert.deepEqual([atk.range.value, atk.range.long], ["20", "60"], n);
  }
  const dark = load("jjk5e-techniques", "Dark Constructs (Reversal)");
  const slow = dark.effects.find((e) => e._id === "DarkSlowEffect01");
  assert.deepEqual(slow.changes[0], { key: "system.attributes.movement.all", mode: 1, value: "0.5", priority: 20 });
  assert.equal(slow.flags.dae.stackable, "noneName");
  assert.equal(acts(dark).find((a) => a.type === "attack").effects[0]._id, "DarkSlowEffect01");
});

test("Dark of Dawn blinds until the end of the target's turn; Darkness needs concentration", () => {
  const lt = load("jjk5e-techniques", "Light Techniques");
  assert.deepEqual(lt.effects.find((e) => e._id === "NSo2T0ad2zKYwIpB").flags.dae.specialDuration, ["turnEnd"]);
  const dk = load("jjk5e-techniques", "████ and Dark");
  assert.equal(acts(dk)[0].duration.concentration, true);
});

test("Irradiated Light: no new save to apply; damage at start, save at end, CE-mod rounds", () => {
  const il = load("jjk5e-feats", "Irradiated Light");
  const [a] = acts(il);
  assert.equal(a.type, "utility");
  assert.equal(a.save, undefined);
  assert.equal(a.activation.type, "special");
  const e = il.effects[0];
  assert.ok(e.statuses.includes("poisoned"));
  assert.match(e.changes[0].value, /turn=start, damageRoll=JJKORIGINCEMOD, damageType=radiant/);
  assert.match(e.changes[1].value, /turn=end, saveAbility=con/);
  assert.equal(e.flags.jjk5e.durationCEModRounds, true);
});

test("Dazzling Glare deals damage only from 6th level (2d8, 4d8 at 11th)", () => {
  const dg = load("jjk5e-feats", "Dazzling Glare");
  assert.equal(dg.flags.jjk5e.activityMinLevel.DazzlingGlareDmg, 6);
  assert.deepEqual(dg.flags.jjk5e.dmgScale.DazzlingGlareDmg, [[1, "2d8"], [11, "4d8"]]);
  assert.equal(dg.system.activities.SKpJVsos3ZgxNpZu.type, "utility");
});

test("Light Speed Versatility, Defensive Constructs and the Dark Vortex absorb", () => {
  const lsv = load("jjk5e-feats", "Light Speed Versatility");
  const half = lsv.system.activities.OA3Xx0b7iRQsgfhr;
  assert.equal(half.damage.parts[0].number, 9);
  assert.equal(lsv.system.activities.LsvSelfDamage001.damage.parts[0].custom.formula, "10");
  const dc = load("jjk5e-feats", "Defensive Constructs");
  assert.deepEqual(dc.flags.jjk5e.selfBuffs.LightShieldAct01.changes[0], { key: "system.attributes.ac.bonus", type: "add", value: 2 });
  const dv = load("jjk5e-techniques", "Dark Vortex (Reversal)");
  assert.equal(dv.system.activities.DarkVortexAbsorb.activation.type, "reaction");
  assert.match(dv.system.activities.DarkVortexAbsorb.roll.formula, /d10$/);
  for (const d of [lsv, dc, dv]) for (const id of Object.keys(d.system.activities)) assert.match(id, /^[A-Za-z0-9]{16}$/);
});

test("runtime: flagged attacks roll with advantage; the level gate blocks low levels", async () => {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ name: "Light", system: { details: { level: 3 } } });
  const item = { flags: { jjk5e: { attackAdvantage: ["beam"], activityMinLevel: { dmg: 6 } } }, actor };
  const config = { subject: { id: "beam", item, actor } };
  env.jjk.onPreRollAttack(config);
  assert.equal(config.advantage, true);
  const other = { subject: { id: "other", item, actor } };
  env.jjk.onPreRollAttack(other);
  assert.notEqual(other.advantage, true);
  assert.equal(env.Hooks.call("dnd5e.preUseActivity", { id: "dmg", item, actor, type: "damage" }, {}), false);
  assert.match(env.notes.at(-1)[1], /ActivityLevel/);
});

test("every embedded effect in the source packs has its LevelDB _key (the pack build needs it)", () => {
  for (const dir of fs.readdirSync("src/packs")) {
    for (const f of fs.readdirSync(`src/packs/${dir}`)) {
      if (!f.endsWith(".json")) continue;
      const d = JSON.parse(fs.readFileSync(path.join("src/packs", dir, f)));
      for (const e of d.effects ?? []) assert.equal(e._key, `!items.effects!${d._id}.${e._id}`, `${dir}/${f} ${e._id}`);
    }
  }
});
