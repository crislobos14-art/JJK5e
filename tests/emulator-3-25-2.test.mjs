// 3.25.2: each innate technique compared with the V.6 and CT Reversals text; one test per rule that was wrong.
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



test("Explosive Flesh: every body part can explode on the user or on the target, at its own price", { skip }, () => {
  const out = run(`
    const [a] = kit("Explosive Flesh"), rows = [];
    // Since 3.50 a window asks who else the explosion of Living Bomb reaches: here, nobody. Its splash has no price of its own.
    w.foundryExtra.autoDialogs({ pick: f => { for (const b of f.querySelectorAll('[name="near"]')) b.checked = false; } });
    for (const item of ["Guerilla Tactics", "Living Bomb"]) for (const x of [...a.items.find(i => i.name === item).system.activities.values()].filter(x => !/^Explosion of/.test(x.name))) {
      a.system.attributes.hp.value = 150;
      const ce = ceOf(a).value; await use(x);
      rows.push([item, ce - ceOf(a).value, x.damage.parts[0].denomination, a.system.attributes.hp.value < 150]);
    }
    return rows.sort((p, q) => p[0].localeCompare(q[0]) || p[1] - q[1]);`);
  assert.deepEqual(out, [["Guerilla Tactics", 1, 6, true], ["Guerilla Tactics", 2, 8, true], ["Guerilla Tactics", 4, 10, true], ["Guerilla Tactics", 6, 12, true],
    ["Living Bomb", 2, 6, false], ["Living Bomb", 4, 8, false], ["Living Bomb", 8, 10, false], ["Living Bomb", 12, 12, false]]);
});

for (const midi of [true, false]) test(`Foresight only matters between G Warstaff's user and the marked creature (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`
    const [a, e] = kit("G Warstaff");
    for (let n = 0; n < 3; n++) await use(act(a, "Warstaff", "Ink"));
    await use(act(a, "Warstaff", "Foresight 3 s")); await use(act(a, "Warstaff", "Foresight 1 s"));
    for (const n of ["Foresight (3 s)", "Foresight (1 s)"]) if (!names(e).includes(n)) { const src = [...a.items.find(i => i.name === "Warstaff").effects].find(x => x.name === n);
      await e.createEmbeddedDocuments("ActiveEffect", [{ ...(src.toObject?.() ?? src), origin: a.items.find(i => i.name === "Warstaff").uuid }]); }
    const ally = addCharacter(w, { name: "Ally", items: ["Warstaff"] }); w.foundryExtra.placeToken(ally, { x: 1100, y: 1100 });
    const roll = (who, target) => { w.foundryExtra.target(target); const config = { subject: act(who, "Warstaff", "Warstaff strike"), rolls: [{ parts: [], options: {} }] };
      w.Hooks.call("dnd5e.preRollAttackV2", config, {}, {}); return [!!config.advantage, !!config.disadvantage]; };
    const foe = { actor: e, item: { flags: {} }, attack: { type: { value: "melee" } } };
    const enemy = target => { w.foundryExtra.target(target); const config = { subject: foe, rolls: [{ parts: [], options: {} }] }; w.Hooks.call("dnd5e.preRollAttackV2", config, {}, {}); return !!config.disadvantage; };
    return { user: roll(a, e), ally: roll(ally, e), enemyVsUser: enemy(a), enemyVsAlly: enemy(ally) };`, midi);
  assert.deepEqual(out, { user: [true, false], ally: [false, false], enemyVsUser: true, enemyVsAlly: false });
});

test("Effects last and weigh what the manual says", { skip }, () => {
  const out = run(`
    const r = {};
    { const [a] = kit("Illusive Mirage"); await use(act(a, "Self Distortion", "Blurring")); r.blur = [...a.effects].filter(e => e.name === "Blurring").map(e => seconds(e.duration)); r.mod = 6 * Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); }
    { const [a] = kit("Ratio"); await use(act(a, "Inverse Ratio", "Bonus")); r.ratio = [...a.effects].filter(e => e.name === "Inverse Ratio").map(e => seconds(e.duration)); }
    { const [a] = kit("Cursed Transmutation"); w.foundryExtra.target(a); await use(act(a, "Cursed Immutation", "")); r.immutable = [names(a).includes("Immutable"), changes(a, "Immutable")]; }
    { const [a] = kit("Star Rage"); await use(act(a, "Virtual Mass Decrease", "Virtual Mass Decrease (X"), { scaling: 7 }); r.mass = changes(a, "Mass Decrease"); }
    return r;`);
  assert.deepEqual(out.blur, [out.mod]);
  assert.deepEqual(out.ratio, [out.mod]);
  assert.deepEqual(out.immutable, [true, {}]);
  assert.equal(out.mass["system.attributes.ac.bonus"], "4");
  assert.equal(out.mass["system.abilities.str.bonuses.save"], "-2");
  assert.equal(out.mass["flags.midi-qol.superSaver.dex"], "1");
  assert.match(out.mass["system.attributes.movement.walk"], /10 \* 8/);
});

test("Creature Manipulation: the save repeats when the creature takes damage, not every turn", { skip }, () => {
  const out = run(`
    const [a, e] = kit("Tool Manipulation"), item = a.items.find(i => i.name === "Creature Manipulation"), src = [...item.effects][0];
    const charm = () => e.createEmbeddedDocuments("ActiveEffect", [{ ...(src.toObject?.() ?? src), origin: item.uuid }]);
    const has = () => names(e).some(n => n.startsWith("Charmed"));
    await charm(); const overTime = Object.keys(changes(e, "Charmed (Creature Manipulation)")).length;
    let total = 1; e.rollSavingThrow = async ({ ability }) => ability === "wis" ? [{ total }] : null;
    await e.applyDamage([{ value: 5, type: "fire" }]); await w.settle(); const failed = has();
    total = 40; await e.applyDamage([{ value: 5, type: "fire" }]); await w.settle();
    return { overTime, failed, saved: has() };`);
  assert.deepEqual(out, { overTime: 0, failed: true, saved: false });
});

test("Compendium: the remaining corrections of the manual audit", () => {
  const docs = JSON.parse(readFileSync(new URL("data/jjk5e-techniques.json", root), "utf8")).documents;
  const item = n => docs.find(d => d.name === n), fx = (n, e) => item(n).effects.find(x => x.name === e), keys = (n, e) => fx(n, e).changes.map(c => c.key);
  const acts = n => Object.values(item(n).system.activities);
  assert.ok(acts("Fist of Absorbing Power").every(a => a.effects.length === 1));
  assert.ok(keys("Fist of Absorbing Power", "Negative Jin ×3 (absorbed)").includes("system.bonuses.rwak.damage"));
  assert.ok(keys("Domain Expansion: Chamber of Fractured Reflections", "Immobilized (domain)").includes("system.bonuses.mwak.attack"));
  assert.ok(fx("Domain Expansion: Wara Ningyo", "Resonance seal"));
  assert.match(fx("Domain Expansion: Hallowed Zone", "Hallowed Zone").changes.find(c => /techniqueBonus$/.test(c.key)).value, /5 \*/);
  assert.match(fx("Fine Line", "Frightened (Fine Line)").changes[0].value, /saveAbility=dex/);
  for (const [n, e] of [["Maximum: Sacrifice", "Sacrifice barrier"], ["Storm Creation", "Storm (caught)"], ["Comedic Foil", "Comedic Foil"]])
    assert.match(fx(n, e).changes.find(c => c.key.endsWith("OverTime")).value, /saveRemove=false/, n);
  // 3.44: the zone rolls at the start of its owner's turn, as CT Reversals says, and no longer with an OverTime.
  assert.equal(fx("Depletion Zone", "Depletion Zone").flags.jjk5e.depletion, true);
  assert.ok(keys("Maximum: Divine Storm Sovereign", "Divine Storm (caught)").includes("flags.midi-qol.grants.disadvantage.attack.rwak"));
  assert.equal(acts("Evening Moon Sword Drawing").find(a => a.name.startsWith("Interception")).activation.type, "special");
  assert.equal(item("Karmic Entanglement").flags.jjk5e.ceCosts.KarmicEntangle01, undefined);
  for (const [n, a] of [["Light Constructs", "Light Construct strike"], ["Dark Constructs (Reversal)", "Dark Construct strike"], ["Warstaff", "Warstaff strike"]])
    assert.equal(acts(n).find(x => x.name.startsWith(a)).attack.type.classification, "weapon", n);
});
