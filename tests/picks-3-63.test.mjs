// 3.63: what says «choose N of these» asks for them, and the sheet keeps only what was chosen.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { chosenOptions, onlyOptions, pickCount } from "../scripts/jjk5e-picks.mjs";

const json = (path) => JSON.parse(fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const ALL = ["feats", "techniques", "class-features", "equipment"].flatMap((f) => json(`data/jjk5e-${f}.json`).documents), PICKS = ALL.filter((d) => d.flags?.jjk5e?.picks), one = (name) => structuredClone(PICKS.find((d) => d.name === name));
const HELP = `const all = ["feats", "techniques", "class-features", "equipment"].flatMap(f => docs(f)), feat = (n, id) => { const d = structuredClone(all.find(x => id ? x._id === id : x.name === n)); d._stats = { compendiumSource: null }; return d; }, seen = [];
  const answer = (...ids) => w.foundryExtra.autoDialogs({ pick: f => { const b = [...f.querySelectorAll('[name="option"]')]; if (!b.length) return; seen.push(b.map(x => x.value)); for (const x of b) x.checked = ids.includes(x.value); } });
  const add = async (a, n, id) => { const [i] = await a.createEmbeddedDocuments("Item", [feat(n, id)]); await calm(14); return a.items.get(i.id); };
  const sheet = i => ({ acts: [...i.system.activities.values()].map(x => x.id).filter(x => x !== i.flags.jjk5e.picks.activity), fx: [...i.effects].filter(e => e.transfer).map(e => e.name + (e.disabled ? " off" : "")) });`;

test("Every option names things that exist, has a name in both languages, and nothing on the sheet is left without its option", () => {
  assert.equal(PICKS.length, 19);
  const words = ["en", "es"].map((l) => json(`lang/${l}.json`).JJK5E.Pick.Option);
  // Shared by all: what the feature gives whatever was chosen.
  const common = { Evasion: ["tveiIcPZGRvhCZdS"] };
  for (const d of PICKS) {
    const { picks } = d.flags.jjk5e, acts = Object.keys(d.system.activities), own = d.effects ?? [], fx = own.map((e) => e._id);
    assert.ok(acts.includes(picks.activity), d.name);
    for (const o of picks.options) {
      for (const w of words) assert.ok(w[o.id], `${d.name}: ${o.id}`);
      for (const id of [...(o.acts ?? []), ...Object.keys(o.damage ?? {})]) assert.ok(acts.includes(id), `${d.name}: ${id}`);
      for (const id of o.fx ?? []) assert.ok(fx.includes(id), `${d.name}: ${id}`);
      for (const key of o.flags ?? []) assert.ok(d.flags.jjk5e[key], `${d.name}: ${key}`);
    }
    const mine = new Set([picks.activity, ...picks.options.flatMap((o) => [...(o.acts ?? []), ...(o.fx ?? []), ...Object.keys(o.damage ?? {})]), ...(common[d.name] ?? [])]);
    assert.deepEqual([...acts, ...own.filter((e) => e.transfer).map((e) => e._id)].filter((id) => !mine.has(id)), [], d.name);
  }
});

test("How many: the levels of the manual", () => {
  const at = (name, ...levels) => levels.map((l) => pickCount(one(name).flags.jjk5e.picks, l));
  assert.deepEqual(at("Rot Techniques", 1, 5, 6, 10, 11, 20), [4, 4, 6, 6, 8, 8]);
  assert.deepEqual(at("Upgraded Form", 5, 6, 11, 18), [0, 1, 2, 3]);
  assert.deepEqual(at("Resistant", 7, 14, 20), [1, 2, 3]);
  assert.deepEqual(at("Evasion", 7, 14, 15), [0, 0, 1]);
  assert.deepEqual(at("Additional Formulae", 1, 20), [2, 2]);
  assert.equal(one("Rot Techniques").flags.jjk5e.activityLevel, undefined, "V.6 gives no level to each technique of Rot");
});

test("Pure: what goes with an option, and what stays", () => {
  const rot = onlyOptions(one("Rot Techniques"), ["rot-spit", "rot-soak"]);
  assert.deepEqual(Object.keys(rot.system.activities).sort(), ["79Ig7qRY4aiwWyWO", "BloodSoakStrike1", "Pick8ob4DIhgqqlu", "qxxP5amKeMAIfMMb"].sort());
  assert.deepEqual(rot.effects.map((e) => e.name), ["Blood Spit: blinded", "Blood Soak"]);
  assert.equal(rot.flags.jjk5e.damageReaction, undefined, "Blood Shield is not offered to who does not know it");
  const ridge = onlyOptions(structuredClone(PICKS.find((d) => d._id === "lLGj4BOM4kCmXD8H")), ["shadows-ridge"]);
  assert.deepEqual([Object.keys(ridge.system.activities).length, ridge.effects.map((e) => e.name), ridge.flags.jjk5e.learnSpells], [3, ["Prone (Shadow User)", "Shadow Ridge: disadvantage on this attack"], undefined]);
  const claws = onlyOptions(one("Curse Weapon (1 PP)"), ["weapon-fangs"]);
  assert.deepEqual(claws.system.activities.Dnk8EPIjpGsaSLZA.damage.parts[0].types, ["piercing"]);
  assert.equal(onlyOptions(one("Pyrokinesis"), ["pyro-spells"]).flags.jjk5e.rerollLow, undefined);
  const old = one("Resistant"); assert.equal(chosenOptions(old), null);
  old.effects[2].disabled = false; assert.deepEqual(chosenOptions(old), ["save-con"]);
  for (const e of old.effects) e.disabled = false;
  assert.equal(chosenOptions(old), null, "with all of them on, nobody has chosen");
});

test("Each option of each feature leaves only what is its own on the sheet", { skip }, () => {
  // As the GM: the sheets of the scene do not meet the prerequisites, and a player could not take them.
  {
    const out = run(`${HELP} const bad = []; let n = 0; for (const d of all.filter(x => x.flags?.jjk5e?.picks)) { const p = d.flags.jjk5e.picks; for (const o of p.options) { const [a] = kit(null, [], { level: 20 }); if (p.within) { answer(...["core-unblockable", "core-blast", "core-defensive", "core-divebomb"]); await add(a, "Triple Threat"); const c = await add(a, "First Core"); await api.picks.settle(c, [o.id]); }
        answer(o.id); const i = await add(a, d.name, d._id), s = sheet(i), free = (d.effects ?? []).filter(e => e.transfer && !p.options.some(x => x.fx?.includes(e._id))).map(e => e.name), want = { acts: [...(o.acts ?? []), ...Object.keys(o.damage ?? {})].sort(), fx: [...free, ...(o.fx ?? []).map(id => d.effects.find(e => e._id === id).name)].sort() }; n++;
        s.acts.sort(); s.fx.sort(); if (JSON.stringify(s) !== JSON.stringify(want)) bad.push([d.name, o.id, s, want]); } } return [n, bad];`);
    assert.deepEqual(out, [75, []]);
  }
});

test("Three cores with Triple Threat; the upgrade is only among them; another copy offers the rest", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 1 }); answer("core-blast"); const core = await add(a, "First Core"); res.one = sheet(core).acts; answer("core-blast", "core-divebomb", "core-defensive"); await add(a, "Triple Threat"); res.three = sheet(a.items.get(core.id)).acts.length;
    await a.update({ "system.details.level": 6 }); seen.length = 0; answer("core-divebomb"); const up = await add(a, "Upgraded Form"); res.offered = seen[0]; res.up = sheet(up).acts; res.reaction = !!up.flags.jjk5e.damageReaction;
    answer("move-climb"); await add(a, "Alternate Movement (3 PP)"); a.prepare(); res.climb = a.system.attributes.movement.climb; seen.length = 0; answer("move-swim"); await add(a, "Alternate Movement (3 PP)"); res.second = seen[0]; return res;`);
  assert.deepEqual(out, { one: ["2lr4Xtp24Jv8ajRW"], three: 4, offered: ["core-blast", "core-defensive", "core-divebomb"], up: ["w2tmNpEIdLgXtUyG"], reaction: false, climb: 30, second: ["move-burrow", "move-swim"] });
});

test("A level that gives one more asks again; a sheet from before keeps what was on; a creature of the GM is not asked", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 7 }); answer("save-con"); const r = await add(a, "Resistant"); res.seven = sheet(r).fx; const [c] = await a.createEmbeddedDocuments("Item", [{ name: "Juggernaut", type: "class", system: { levels: 7 } }]); await calm(4);
    seen.length = 0; answer("save-con", "save-wis"); w.Hooks.on("updateItem", () => { a.prepare(); a.prepare(); }); const level = async n => { await a.items.get(c.id).update({ "system.levels": n }); await new Promise(r => setTimeout(r, 300)); await calm(15); }; await level(14); res.asked = seen.length; res.fourteen = sheet(a.items.get(r.id)).fx; await level(15); res.again = seen.length;
    const [b] = kit(null, [], { level: 7 }), d = feat("Resistant"); delete d.flags.jjk5e.picks; d.flags.jjk5e.rev = "old"; delete d.system.activities.Pick195ZSorMhdRc; d.effects[4].disabled = false; d._stats = { compendiumSource: "Compendium.jjk5e.jjk5e-class-features.Item." + d._id }; const [o] = await b.createEmbeddedDocuments("Item", [d], { jjk5eSync: true }); seen.length = 0; await api.updateAutomation(b, { prompt: false }); await calm(12); res.kept = [sheet(b.items.get(o.id)).fx, seen.length];
    const npc = addTarget(w, { name: "Core", hp: 50 }); const i = await add(npc, "First Core"); res.npc = [sheet(i).acts.length, seen.length]; return res;`);
  assert.deepEqual(out, { seven: ["Resistant: Endurance (CON)"], asked: 1, fourteen: ["Resistant: Endurance (CON)", "Resistant: Intuition (WIS)"], again: 1, kept: [["Resistant: Intuition (WIS)"], 0], npc: [5, 0] });
});

test("Closing the window takes nothing away, and a player cannot take more than the text gives", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 1 }), D = w.context.foundry.applications.api.DialogV2; D.prompt = D.wait = D.confirm = async () => null; const i = await add(a, "First Core"); res.none = sheet(i).acts.length; answer("core-blast", "core-divebomb"); await use(act(a, "First Core", "Choose your options")); await calm(12); res.over = sheet(a.items.get(i.id)).acts; return res;`, true, true);
  assert.equal(out.none, 5);
  assert.deepEqual(out.over, ["QpQH07Xh1euY8cqp", "DivebombStraight"], "one option, with its two actions");
});

test("Blood Techniques: the sheet keeps the three that were known, also when the first use asked for them", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a] = kit(null, [], { level: 3 }); answer("blood-binding", "blood-edge", "blood-rain"); const i = await add(a, "Blood Techniques"); res.acts = sheet(i).acts.sort(); res.flag = a.flags.jjk5e.bloodKnownV6;
    const [b] = kit(null, [], { level: 3 }), [o] = await b.createEmbeddedDocuments("Item", [feat("Blood Techniques")], { jjk5eSync: true }); await calm(6); seen.length = 0; await b.setFlag("jjk5e", "bloodKnownV6", ["PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq", "r1ByqvEfwSQ6F5Cy"]); await calm(15); res.old = [sheet(b.items.get(o.id)).acts.sort(), seen.length]; return res;`);
  assert.deepEqual(out, { acts: ["F4wHJtXWhPY2U4aV", "RBa0n2oiJOFQG2xH", "fGNq4PZAPtSUfT4N", "pyzvctFBrnf7glUx"], flag: ["pyzvctFBrnf7glUx", "F4wHJtXWhPY2U4aV", "fGNq4PZAPtSUfT4N"], old: [["PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq", "r1ByqvEfwSQ6F5Cy"], 0] });
});

test("Dark Claw: Absorbing and Barbed only for who chose them, and the upgraded one replaces the first", { skip }, () => {
  const out = run(`${HELP} const res = {}, [a, e] = kit(null, [], { level: 6 }), D = w.context.foundry.applications.api.DialogV2; D.prompt = D.wait = async () => null; const m = await add(a, "Claws Modifications"), u = await add(a, "Ultimate Claws"); w.foundryExtra.target(e);
    const tryAll = async () => { const out = []; for (const i of [m, u]) for (const x of a.items.get(i.id).system.activities.values()) if (/Absorbing|Barbed/.test(x.name)) { const ce = ceOf(a).value; out.push(!!(await use(x)) && ceOf(a).value < ce); await calm(6); } return out; };
    await a.setFlag("jjk5e", "darkClaws", { list: ["brutal", "pure"] }); res.none = await tryAll(); await a.setFlag("jjk5e", "darkClaws", { list: ["absorbing+", "barbed"] }); res.some = await tryAll(); return res;`);
  assert.deepEqual(out, { none: [false, false, false, false], some: [false, true, true, false] });
});
