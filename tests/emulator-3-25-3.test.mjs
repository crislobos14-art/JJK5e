// 3.25.3: RCT and every feat compared with the manual and used in the emulator; one test per rule that was wrong.
// Skipped when jsdom is not installed, as in the Release job; "Validate JJK V6" installs it and the release waits for it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await w.settle(); return r; };
    /** A character with a whole innate technique, an adjacent enemy, a scene and answered dialogs. */
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, items: [...extra, ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 9000 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const other = (name = "Third") => { const x = addTarget(w, { name, hp: 9000 }); w.foundryExtra.placeToken(x, { x: 1000, y: 1100, disposition: -1 }); return x; };
    const changes = (a, name) => Object.fromEntries([...a.effects].filter(e => e.name === name).flatMap(e => [...(e.system?.changes?.length ? e.system.changes : e.changes ?? [])]).map(c => [c.key, String(c.value)]));
    const names = a => [...a.effects].map(e => e.name);
    const seconds = d => Number(d?.value) * ({ seconds: 1, rounds: 6, minutes: 60 }[d?.units] ?? 0) || Number(d?.seconds) || Number(d?.rounds) * 6;
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}



const SUPPORT = `const support = level => { const c = docs("classes").find(d => /Support/.test(d.name)); c.system.levels = level; return c; };
  const scene = (items, o = {}) => {
    const a = addCharacter(w, { ce: 500, items, ...o }), e = addTarget(w, { name: "Enemy", hp: 900 });
    w.foundryExtra.placeToken(a, { x: 1000, y: 1000, disposition: 1 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
    w.foundryExtra.openCanvas(); w.foundryExtra.target(e); a.system.attributes.hp.value = 10; e.system.attributes.hp.value = 100; return [a, e]; };
  const settle = async () => { await w.settle(); await new Promise(r => setTimeout(r, 30)); await w.settle(); };`;

for (const [level, items, per, times] of [
  [5, ["Reverse Cursed Technique"], 20, 1],
  [10, ["Reverse Cursed Technique", "Reverse Technique Understanding"], 30, 5],
  [17, ["Reverse Cursed Technique", "Reverse Technique Understanding", "Mastered Reverse Technique"], 35, 10],
  [20, ["Reverse Cursed Technique", "Reverse Technique Understanding", "Mastered Reverse Technique", "Reverse Cursed Master"], 70, 20]
]) for (const midi of [true, false]) test(`RCT at Support Specialist ${level} heals its user, not the selected enemy (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`${SUPPORT}
    const [a, e] = scene([support(${level}), ...${JSON.stringify(items)}], { level: ${level} });
    w.foundryExtra.autoDialogs();
    await w.game.modules.get("jjk5e").api.applyScaling(a); await w.settle();
    const pool = a.items.find(i => i.name.includes("Healing Pool")); a.system.attributes.hp.max = 600;
    const max = Number(pool.system.uses.max), rows = [];
    for (const [id, scaling] of [["BGwzqb2aPck3yZ7U", 0], ["BGwzqb2aPck3yZ7U", 1], ["xn3NjuJcSAg2sDW9", 0]]) {
      a.system.attributes.hp.value = 10; const ce = ceOf(a).value, spent = pool.system.uses.spent;
      await use(pool.system.activities.get(id), { scaling });
      rows.push([ce - ceOf(a).value, a.system.attributes.hp.value - 10, pool.system.uses.spent - spent]);
    }
    return { max, rows, enemy: e.system.attributes.hp.value };`, midi);
  assert.equal(out.max, 5 * level * 5 * times);
  assert.deepEqual(out.rows, [[1, per, per], [2, 2 * per, 2 * per], [1, per, per]]);
  assert.equal(out.enemy, 100);
});

test("RCT's radiant damage costs 1 CE for every 10 hit points it takes from the pool", { skip }, () => {
  const out = run(`${SUPPORT}
    const [a] = scene([support(17), "Reverse Cursed Technique", "Reverse Technique Understanding", "Mastered Reverse Technique"], { level: 17 });
    await w.game.modules.get("jjk5e").api.applyScaling(a); await w.settle();
    const pool = a.items.find(i => i.name.includes("Healing Pool")), rows = [];
    for (const item of ["Reverse Technique Understanding", "Mastered Reverse Technique"]) { const ce = ceOf(a).value, spent = pool.system.uses.spent;
      await use(act(a, item, "RCT radiant"), { scaling: 2 }); rows.push([ce - ceOf(a).value, pool.system.uses.spent - spent]); }
    return rows;`);
  assert.deepEqual(out, [[3, 30], [3, 30]]);
});

test("Personal reactions and buffs stay on their user with an enemy selected", { skip }, () => {
  const uses = [["Defensive Duelist", "Reaction"], ["Improved Cursed Energy Output", "Reaction"], ["Swift Dodge", "Reaction"], ["Sharp Eyes", "Advantage"],
    ["Major Precognition", "Reaction"], ["Tunnel Fighter", "Bonus"], ["Great Luck", "Force"], ["Scavenger", "Special"]];
  const out = run(`${SUPPORT}
    const [a, e] = scene(${JSON.stringify(uses.map(([n]) => n))});
    for (const [item, name] of ${JSON.stringify(uses)}) await use(act(a, item, name));
    return { mine: names(a).length, enemy: names(e), temp: e.system.attributes.hp.temp || 0, own: a.system.attributes.hp.temp };`);
  assert.deepEqual(out, { mine: 7, enemy: [], temp: 0, own: 20 });
});

test("Options to choose apply only the chosen effects, paid once", { skip }, () => {
  const out = run(`${SUPPORT}
    const [a, e] = scene(["Blessing of the Hydra", "Cursed Energy Trait Mastery", "Malevolent Cursed Energy", "Cursed Seal Expert", "Fate Manipulation", "Power of Words"]);
    let want = [];
    w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll('input[name="effect"]')) b.checked = want.some(x => b.parentElement.textContent.includes(x)); } });
    const rows = {};
    for (const [item, name, pick] of [["Blessing of the Hydra", "After", ["resistance to fire"]], ["Cursed Energy Trait Mastery", "Elemental", ["Thunder"]],
      ["Malevolent Cursed Energy", "Release", ["CE modifier"]], ["Cursed Seal Expert", "Crippling", ["speed halved"]],
      ["Fate Manipulation", "Bind", ["Bonds", "Mirrored", "Magnetic"]], ["Power of Words", "Get Twisted", ["leg"]]]) {
      for (const x of [a, e]) for (const f of [...x.effects]) await f.delete();
      want = pick; const ce = ceOf(a).value; await act(a, item, name).use({}, { configure: false }, {}); await settle();
      rows[item] = [ce - ceOf(a).value, names(a).filter(n => !/Concentrating/.test(n)), names(e)];
      if (item === "Malevolent Cursed Energy") rows.penalty = [...new Set(Object.entries(changes(e, names(e)[0])).filter(([k]) => /attack|abilities/.test(k)).map(([, v]) => v))];
      if (item === "Cursed Energy Trait Mastery") rows.rounds = seconds(e.effects.contents?.[0]?.duration ?? [...e.effects][0]?.duration) / 6;
    }
    return rows;`);
  assert.deepEqual(out["Blessing of the Hydra"], [0, ["Hydra: resistance to fire"], []]);
  assert.deepEqual(out["Cursed Energy Trait Mastery"], [0, [], ["Prone and deafened (Thunder, Elemental Mastery)"]]);
  assert.equal(out.rounds, 5);
  assert.deepEqual(out["Malevolent Cursed Energy"], [0, [], ["Frightened: −CE modifier to checks, saves and attacks (Malevolent Cursed Energy)"]]);
  assert.deepEqual(out.penalty, ["-5"]);
  assert.deepEqual(out["Cursed Seal Expert"], [3, [], ["Crippling Mark: speed halved"]]);
  assert.equal(out["Fate Manipulation"][0], 6);
  assert.deepEqual(out["Fate Manipulation"][2].map(n => n.split(":")[0]), ["Fate — Bonds", "Fate — Mirrored", "Fate — Magnetic"]);
  assert.deepEqual(out["Power of Words"][2].filter(n => /Twisted/.test(n)), ["Twisted leg"]);
});

test("Closing the choice spends nothing and applies nothing", { skip }, () => {
  const out = run(`${SUPPORT}
    const [a, e] = scene(["Fate Manipulation"]); w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll("input")) b.checked = false; } });
    const ce = ceOf(a).value; await act(a, "Fate Manipulation", "Bind").use({}, { configure: false }, {}); await settle(); return [ce - ceOf(a).value, names(e).length];`);
  assert.deepEqual(out, [0, 0]);
});

test("Fighting Words: disadvantage only against creatures other than its user", { skip }, () => {
  const out = run(`${SUPPORT}
    const [a, e] = scene(["Fighting Words"]); await use(act(a, "Fighting Words", "Fighting Words"));
    const third = addCharacter(w, { name: "Ally", items: [] }); w.foundryExtra.placeToken(third, { x: 1100, y: 1100 });
    const foe = { actor: e, item: { flags: {} }, attack: { type: { value: "melee" } } };
    const roll = target => { w.foundryExtra.target(target); const config = { subject: foe, rolls: [{ parts: [], options: {} }] }; w.Hooks.call("dnd5e.preRollAttackV2", config, {}, {}); return !!config.disadvantage; };
    return [roll(a), roll(third)];`);
  assert.deepEqual(out, [false, true]);
});

test("Survivor follows the hit points: resistance only at half or lower", { skip }, () => {
  const out = run(`${SUPPORT}
    const [a] = scene(["Survivor"]); const on = () => ![...a.items.find(i => i.name === "Survivor").effects][0].disabled, rows = [];
    for (const hp of [150, 75, 76]) { await a.update({ "system.attributes.hp.value": hp }); await w.settle(); rows.push(on()); }
    return rows;`);
  assert.deepEqual(out, [false, true, false]);
});

test("Feat data: areas, dice, timing and attack classes of the manual", () => {
  const feats = JSON.parse(readFileSync(new URL("data/jjk5e-feats.json", root))).documents;
  const get = n => feats.find(d => d.name === n), first = (n, s) => Object.values(get(n).system.activities).find(a => a.name.startsWith(s));
  for (const [n, s] of [["Charger", "Melee"], ["Great Weapon Master", "Attack"], ["Sentinel", "Reaction"], ["First Strike", "Attack"], ["Opportunistic Blow", "Reaction"]])
    assert.deepEqual(first(n, s).attack.type, { value: "melee", classification: "weapon" }, n);
  for (const [n, s] of [["Maximum: Soul Punch", "Before"], ["Wu Gong", "Melee"], ["Poisonous Weapon (2 PP)", "Natural"], ["Croquembouche", "Granite"]])
    assert.equal(first(n, s).activation.type, "special", n);
  // Since 3.49 Granita Lusso itself asks for the extra creatures of Parfait Singulier: no action of its own to spend.
  assert.deepEqual([Object.keys(get("Parfait Singulier").system.activities).length, get("Parfait Singulier").flags.jjk5e.offers.item], [0, "Maximum: Granita Lusso"]);
  // Since 3.47 the module adds the flanking damage by itself; what remains on the sheet is the bonus action.
  assert.equal(first("Unstoppable Legion", "Create clones").activation.type, "bonus");
  assert.equal(first("Maximum: Dragon Pulse", "Full-turn").activation.type, "action");
  assert.deepEqual([first("Maximum: Love Train", "Action").target.template.size, first("Maximum: Love Train", "Action").target.template.width], ["200", "20"]);
  assert.match(first("Immortal Jellyfish", "Special").healing.scaling.formula, /11/);
  assert.match(first("Inspiring Leader", "Special").healing.bonus, /cha\.mod/);
  assert.equal(first("Imbued Weapon", "Bonus").damage.parts[0].scaling.number, 1);
  assert.equal(get("Curse Weapon: Claw (2 PP)").flags.jjk5e.ceCosts[first("Curse Weapon: Claw (2 PP)", "Claw hit: CON")._id], undefined);
  for (const n of ["All Seeing", "Athlete", "Maximum: Shatter", "Arms of the Giant"]) assert.ok(!get(n).effects.some(e => e.statuses?.length), n);
  assert.ok(!(first("Soul Alteration", "Reaction (11th)").effects ?? []).length);
});

test("A custom damage formula never carries a separate bonus: dnd5e would not roll it", () => {
  for (const pack of ["feats", "techniques", "class-features", "equipment", "shikigami"]) {
    const docs = JSON.parse(readFileSync(new URL(`data/jjk5e-${pack}.json`, root))).documents;
    for (const d of docs.flatMap(x => [x, ...(x.items ?? [])])) for (const a of Object.values(d.system?.activities ?? {}))
      for (const p of [...(a.damage?.parts ?? []), ...(a.healing ? [a.healing] : [])]) if (p.custom?.enabled) assert.ok(!p.bonus, `${d.name}: ${a.name}`);
  }
});
