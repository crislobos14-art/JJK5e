import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import { spellDetails, groupFor, matchesParts, techniqueShortcuts, searchKey } from "../scripts/jjk-spellbook.mjs";
import { useCombatActivity } from "../scripts/sealed-ink-combat.mjs";

const docs = JSON.parse(readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url))).documents;
const spell = name => structuredClone(docs.find(i => i.type === "spell" && i.name === name));
const parts = item => Object.values(item.system.activities).map(a => spellDetails(item, { ...a, id: a._id }).parts);
const pool = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "30", spent: 0 } } };
async function setup(...names) {
  const env = createEnv();
  await env.boot();
  const actor = env.addActor({ type:"character", items: [...names.map(spell), structuredClone(pool)],
    system: { details: { level: 11 } } });
  for (const item of actor.items) for (const [id, act] of Object.entries(item.system.activities ?? {})) {
    Object.assign(act, { id, item, actor, use() {} });
  }
  return { env, actor, api: env.game.modules.get("jjk5e").api };
}

test("V.6 maps only the supported components, including per-activity exceptions", () => {
  assert.ok(parts(spell("Power of Words")).every(x => x.join() === "vocal"));
  assert.deepEqual(parts(spell("Divine Flame Open")), [["vocal"]]);
  assert.deepEqual(parts(spell("Boogie")), [["somatic"], ["somatic"], ["somatic"]]);
  assert.deepEqual(parts(spell("Forbidden Zone")), [["vocal","somatic"], []]);
  assert.deepEqual(parts(spell("Cursed Corpse Creation")), [["material"], ["material"]]);
  assert.deepEqual(parts(spell("Resonance")), [[], ["material"], ["material"], ["material"], ["material"]]);
  assert.ok(parts(spell("Transfiguration")).every(x => !x.length));
  for (const item of docs) for (const id of Object.keys(item.flags.jjk5e.activityComponents ?? {})) {
    assert.ok(item.system.activities[id], item.name);
  }
});

test("Native sets, concentration, materials and accent-insensitive search retain their meanings", () => {
  const item = spell("Cursed Corpse Creation");
  const act = { id:"x", type:"save", save:{ ability: new Set(["con"]), dc:{value:15} } };
  item.system.properties = new Set(["material","somatic","concentration"]);
  const info = spellDetails(item, act);
  assert.deepEqual(info.parts, ["somatic","material","concentration"]);
  assert.deepEqual(info.saves, ["con"]);
  assert.equal(info.dc, 15);
  assert.equal(info.material, "Cursed core");
  assert.equal(info.consumed, false);
  assert.equal(matchesParts(info.parts,"unspecified"), false);
  assert.equal(matchesParts(["concentration"],"unspecified"), true);
  assert.equal(matchesParts(info.parts,"vocal"), false);
  assert.equal(searchKey("  TÉCNICA  "), "tecnica");
});

test("Updating automation retains vow components and personalized material supplies", async () => {
  const env = createEnv();
  await env.boot();
  const old = spell("Boogie");
  old.system.properties = ["vocal", "material"];
  old.system.materials = { value:"Focus", supply:3, consumed:false, cost:0 };
  const doc = env.addActor({ items:[old] }).items.get(old._id);
  const updated = env.jjk.freshData(doc, spell("Boogie")).data;
  assert.deepEqual([...updated.system.properties].sort(), ["material","somatic","vocal"]);
  assert.equal(updated.system.materials.supply,3);
  assert.equal(updated.system.materials.value,"Focus");
});

test("The spellbook shows conditional manifestations without granting an extra action", async () => {
  const { actor, api } = await setup("Boogie","Vengeful Spirit Manifestation","Divine Dogs");
  const rows = techniqueShortcuts(actor, api);
  const summons = rows.filter(r => groupFor(r) === "summon");
  assert.equal(summons.length,4);
  assert.deepEqual(summons.filter(r => r.itemName === "Divine Dogs").map(r => r.profiles[0].count).sort(), ["1","2"]);
  const forced = summons.find(r => r.id === "oCCxKr1vIWc7C6QN");
  assert.equal(forced.direct,false);
  assert.equal(await useCombatActivity(actor,api,forced), false);
  assert.equal(summons.find(r => r.id === "6a1PKvsLrgOQ3ntG").level,11);
  const reaction = rows.find(r => groupFor(r) === "reaction");
  assert.equal(reaction.cost,3);
  assert.equal(await useCombatActivity(actor,api,reaction),false);
});

test("Trial narrows the temporary native dialog, preserves the original and respects the GM override", async () => {
  const { env, actor, api } = await setup("Trial");
  env.game.user.isGM = false;
  const item = actor.items.get(spell("Trial")._id);
  const rules = item.flags.jjk5e.tenShadowsTrial;
  const act = item.system.activities[rules.ritual];
  // The world has the creatures that its GM imported.
  for (const { uuid, name } of act.profiles) if (!env.game.actors.get(uuid.split(".").at(-1))) env.addActor({ _id: uuid.split(".").at(-1), name, type: "npc" });
  const list = { Gama: "tamed", Nue: "out" };
  await actor.setFlag("jjk5e", "techTrackers", { shadows: { list } });
  const clone = { ...act, item: { id:item.id, actor, flags:item.flags, name:item.name, system:item.system },
    profiles:structuredClone(act.profiles) };
  const usage = { summons:{ profile:act.profiles[0]._id } };
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",clone,usage),true);
  assert.equal(clone.profiles.length,7);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",act,
    { create:{summons:true}, summons:{profile:act.profiles[0]._id} }),false);
  assert.equal(usage.summons.profile,clone.profiles[0]._id);
  assert.equal(act.profiles.length,9);
  assert.equal(api.eligibleSummons(actor,{...act,availableProfiles:[act.profiles[0]]}).length,0);
  assert.equal(techniqueShortcuts(actor,api).find(r=>r.id===rules.ritual).profiles.length,7);
  const all = Object.fromEntries(Object.values(rules.profiles).map(n => [n,"tamed"]));
  await actor.setFlag("jjk5e","techTrackers",{ shadows:{ list:all } });
  assert.equal(env.Hooks.call("dnd5e.preUseActivity",act,{}),false);
  assert.equal(env.Hooks.call("dnd5e.preActivityConsumption",act,{}),false);
  assert.equal(techniqueShortcuts(actor,api).find(r=>r.id===rules.ritual).allowed,false);
  env.game.user.isGM = true;
  assert.equal(api.eligibleSummons(actor,act).length,9);
});

test("A shortcut rechecks the live activity, invokes native use once and leaves ordinary spells alone", async () => {
  const { actor, api } = await setup("Divine Dogs");
  const [row] = techniqueShortcuts(actor,api);
  const activity = actor.items.get(row.itemId).system.activities[row.id];
  let calls = 0;
  activity.use = async (usage, dialog) => { calls++; assert.equal(dialog.configure,true); return "ok"; };
  assert.deepEqual(await Promise.all([useCombatActivity(actor,api,row),useCombatActivity(actor,api,row)]), ["ok",false]);
  activity.isHidden = true;
  assert.equal(await useCombatActivity(actor,api,row),false);
  assert.equal(calls,1);
  assert.deepEqual(techniqueShortcuts({ isOwner:true,items:[{ type:"spell",id:"ordinary" }] },api),[]);
});

test("Every innate spell and each native variant appears once, including reversals and passives", async t => {
  const { env, api } = await setup();
  const spells = docs.filter(d => d.type === "spell");
  let activities = 0, passives = 0, summons = 0;
  for (const source of spells) {
    const actor = env.addActor({ type:"character", items:[structuredClone(source),structuredClone(pool)],
      system:{ details:{level:20}, abilities:{wis:{value:16}} } });
    const item = actor.items.get(source._id);
    const entries = Object.entries(item.system.activities);
    for (const [id, act] of entries) Object.assign(act, { id, actor, item, use() {} });
    const rows = techniqueShortcuts(actor, api);
    if (!entries.length) {
      assert.equal(rows.length,1,source.name);
      assert.equal(groupFor(rows[0]),"passives");
      assert.equal(rows[0].direct,false);
      passives++;
    } else {
      assert.deepEqual(rows.map(r => r.id).sort(),entries.map(([id]) => id).sort(),source.name);
      activities += entries.length;
    }
    for (const row of rows) {
      if (row.summon) { summons++; assert.ok(row.profiles.length,source.name); }
      if (row.domain || row.kind === "reaction") assert.equal(row.direct,false);
      const duration = source.system.activities[row.id]?.duration;
      const expected = duration?.override ? !!duration.concentration : source.system.properties.includes("concentration");
      assert.equal(row.parts.includes("concentration"), expected, source.name + " " + row.name);
    }
  }
  assert.deepEqual(env.errors,[]);
  t.diagnostic(JSON.stringify({spells:spells.length,activities,passives,summons}));
});

test("all 77 domains require a hand sign only on expansion, independently of follow-up saves", () => {
  const domains = docs.filter(x => x.flags.jjk5e.domainActivity);
  assert.equal(domains.length, 77);
  for (const item of domains) {
    const opening = item.flags.jjk5e.domainActivity;
    const act = item.system.activities[opening];
    assert.equal(act.target.template.size, "175", item.name);
    assert.equal(act.target.template.type, "radius");
    for (const a of Object.values(item.system.activities)) {
      assert.equal(spellDetails(item, a).parts.includes("somatic"), a._id === opening, item.name);
    }
  }
});

test("explicit exemptions, conditional materials and concentration belong to the correct activation", () => {
  const harmony = spell("Harmony");
  const [locate, tongues, animals] = Object.values(harmony.system.activities).map(a => spellDetails(harmony, a));
  assert.deepEqual(locate.parts, ["concentration", "none"]);
  assert.equal(matchesParts(locate.parts, "unspecified"), false);
  assert.deepEqual(tongues.parts, ["vocal", "material"]);
  assert.equal(tongues.rangeUnit, "touch");
  assert.deepEqual(animals.parts, ["vocal", "somatic"]);
  assert.equal(animals.durationValue, "10");
  assert.equal(animals.duration, "minute");
  const seance = spell("Seance");
  assert.deepEqual(Object.values(seance.system.activities).map(a => spellDetails(seance,a).consumed), [true,false]);
  assert.deepEqual(parts(spell("Sound Amplification")), [["material"],[]]);
  for (const name of ["Gravity Field","Madness Inducement","Maximum: Epic Solo"])
    assert.ok(parts(spell(name)).every(values => !values.includes("concentration")), name);
  for (const name of ["Ritual Dance","Bless","Intangibility","Stone Arms","Maximum: Paralyzing Gaze","Lapse Blue"])
    assert.equal(parts(spell(name)).filter(values => values.includes("concentration")).length, 1, name);
  // 3.51: the fog can also be invisible from the start; both ways need concentration.
  assert.equal(parts(spell("Living Fog")).filter(values => values.includes("concentration")).length, 2);
  for (const name of ["Ritual of Resurrection","Creature Manipulation","Smooth Jazz","Cursed Silence"])
    assert.equal(Object.values(docs.find(i => i.name === name).system.activities)[0].duration.concentration, true, name);
});

test("preUse scales Locate Creature and applies variant requirements on the native copy alone", async () => {
  const { actor, env } = await setup("Harmony","Seance");
  function launch(name, id, usage = {}) {
    const owned = actor.items.find(x => x.name === name);
    const changes = {};
    const item = { id: owned.id, type: owned.type, flags: owned.flags, actor, name, system:owned.system,
      updateSource: data => Object.assign(changes, data) };
    const act = { ...owned.system.activities[id], id, item, actor };
    assert.equal(env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {}), true);
    return changes;
  }
  for (const [level, feet] of [[1,1000],[5,1000],[6,5280],[11,26400],[18,158400]]) {
    actor.system.details.level = level;
    const changes = launch("Harmony","NJRqobgMxqK7LgVu");
    assert.equal(changes["system.activities.NJRqobgMxqK7LgVu.range.value"],String(feet));
  }
  // Since 3.47 Seance opens a window first; the component belongs to the use that follows it.
  assert.equal(launch("Seance","yn7JrUsDc5H8JdGr",{ jjkSeance: { physical: true } })["system.materials.consumed"],true);
  assert.deepEqual([...launch("Harmony","VPsbZw4pGUGe4iHI")["system.properties"]],["vocal","material"]);
  assert.equal(actor.items.find(i => i.name === "Harmony").system.activities.NJRqobgMxqK7LgVu.range.value,"1000");
  assert.deepEqual(env.errors, []);
});

test("required and optional module diagnostics handle a Foundry collection and absent or outdated modules", async () => {
  globalThis.Hooks ??= { once() {}, on() {} };
  const { moduleInventory } = await import("../scripts/jjk-setup.mjs");
  const { relationships } = JSON.parse(readFileSync(new URL("../module.json", import.meta.url)));
  const modules = new Map([["midi-qol",{ active:true,version:"13.1" }],["dae",{ active:false,version:"14.6.11" }]]);
  const rows = moduleInventory(new Set(relationships.requires), modules);
  assert.equal(rows.length, relationships.requires.length);
  const optional = moduleInventory(new Set(relationships.recommends),modules);
  assert.equal(optional.length,relationships.recommends.length);
  assert.ok(optional.every(o=>!rows.some(r=>r.id===o.id)));
  assert.ok(rows.find(r => r.id === "midi-qol").below);
  assert.equal(rows.find(r => r.id === "dae").status,"Inactive");
  assert.equal(rows.find(r => r.id === "sequencer").status,"Missing");
  assert.equal(modules.size,2);
});
