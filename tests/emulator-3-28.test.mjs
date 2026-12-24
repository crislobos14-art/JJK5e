// 3.28: techniques that the table used to resolve by editing a sheet, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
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

const SCENE = `const scene = (a, e) => { w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); if (e) { w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.target(e); } w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); };
  /** Formulas of every damage roll made while fn runs. */
  const formulas = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollDamageV2", c => { out.push(c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? [...(r.options?.types ?? [])][0]])); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return out; };`;


/** Fills each dialog of the module as a person would; its own button then reads the form. */
const ANSWER = `const answer = pick => w.foundryExtra.autoDialogs({ pick });
  const choose = (form, key) => { const all = [...form.querySelectorAll("input[name=ability]")]; for (const i of all) i.checked = !!key && i.value.startsWith(key); return all.map(i => i.value); };`;

test("Guided Control enchants the chosen weapon only; Combat Tool Improvement adds +1 per CE", { skip }, () => {
  const out = run(SCENE + ANSWER + `const [a] = kit("Tool Manipulation", [], { level: 6 });
    const weapon = n => ({ name: n, type: "weapon", system: { type: { value: "simpleM" }, damage: { base: { number: 1, denomination: 6, bonus: "", types: ["slashing"] } }, properties: [],
      activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } });
    const [one, two] = await a.createEmbeddedDocuments("Item", [weapon("Axe"), weapon("Club")]);
    answer(f => { const el = f.querySelector("select[name=weapon]"); if (el) el.value = one.id; });
    const atk = i => [...a.items.get(i.id).system.activities][0], before = [atk(one).attackBonus, atk(two).attackBonus], ce = ceOf(a).value;
    await use(act(a, "Guided Control", "Imbue"), { scaling: 2 });
    const rolls = await formulas(() => atk(one).rollDamage({}, { configure: false }, {}));
    const other = await formulas(() => atk(two).rollDamage({}, { configure: false }, {}));
    const e = [...a.items.get(one.id).effects].find(x => x.flags.jjk5e?.imbuedTool);
    const gained = [atk(one).attackBonus - before[0], atk(two).attackBonus - before[1]], source = a.items.get(one.id).toObject().system.damage.base.denomination;
    await w.game.time.advance(3 * 3600 + 1); a.prepare();
    return { gained, rolls, other, hours: seconds(e.duration) / 3600, source, spent: ce - ceOf(a).value, later: atk(one).attackBonus - before[0], global: a.system.bonuses?.mwak?.attack ?? "" };`, false);
  assert.deepEqual(out.gained, [5, 0]);
  assert.match(out.rolls[0][0][0], /^1d10 \+ \+?3/);
  assert.match(out.other[0][0][0], /^1d6/);
  assert.equal(out.hours, 3); assert.equal(out.spent, 3);
  assert.equal(out.source, 6, "the weapon's own data stays as it was");
  assert.equal(out.later, 0); assert.equal(out.global, "");
});

test("Technique Ignition: dice one tier up, and the aftermath only after the whole minute", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Technique Extermination", ["Reverse Cursed Technique", "Cursed Technique Reversal", ...docs("techniques").filter(d => d.name === "Cleave")], { level: 6 });
    w.foundryExtra.target(a);
    await use(act(a, "Technique Ignition", "Bonus Action (4 CE): Ignited"));
    const e = [...a.effects].find(x => x.name === "Ignited"); if (!e) return { names: names(a) };
    const hit = [...a.items.find(i => i.name === "Cleave").system.activities].find(x => x.damage?.parts?.length);
    const rolls = await formulas(() => hit.rollDamage({}, { configure: false }, {})), plain = hit.getDamageConfig().rolls[0].parts[0];
    const max = ceOf(a).max;
    await e.delete(); await w.settle(); const early = [names(a).includes("Extinguished"), a.flags.jjk5e.ceMaxLoss ?? 0];
    await use(act(a, "Technique Ignition", "Bonus Action (4 CE): Ignited"));
    await w.game.time.advance(61); await w.settle();
    const after = [names(a).includes("Extinguished"), a.flags.jjk5e.ceMaxLoss ?? 0], pool = a.items.find(i => i.flags?.jjk5e?.cePool)?.system.uses._formula;
    return { rolls, plain, early, after, pool };`);
  const die = Number(/d(\d+)/.exec(out.plain)[1]);
  assert.equal(Number(/d(\d+)/.exec(out.rolls[0][0][0])[1]), die + 2);
  assert.deepEqual(out.early, [false, 0]);
  assert.equal(out.after[0], true); assert.ok(out.after[1] >= 1);
});

test("Strong Destiny lengthens the next Fates only", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Fate", [], { level: 6 }), lasts = () => [...e.effects].filter(x => x.flags.jjk5e?.fate).map(x => seconds(x.duration));
    const clear = async () => { for (const x of [...e.effects]) await x.delete(); await w.settle(); }, bind = act(a, "Fate Manipulation", "Bind");
    const ce = ceOf(a).value; await use(act(a, "Strong Destiny", "Strengthen"), { scaling: 2 }); const spent = ce - ceOf(a).value;
    await use(bind); const long = lasts(); await clear(); await use(bind); const plain = lasts();
    a.system.details.level = 11; a.prepare(); await clear(); await use(bind); return { spent, long, plain, eleven: lasts() };`);
  assert.equal(out.spent, 3);
  assert.ok(out.long.length && out.long.every(s => s === 240), JSON.stringify(out));
  assert.ok(out.plain.length && out.plain.every(s => s === 60));
  assert.ok(out.eleven.length && out.eleven.every(s => s === 3600));
});

test("Seance: the soul save uses the DC of the dead", { skip }, () => {
  const out = run(SCENE + ANSWER + `const [a, e] = kit("Seance", [], { level: 5 }); e.system.abilities.cha.value = 18; e.prepare();
    let shown = null; answer(f => { const i = f.querySelector("input[name=dc]"), soul = f.querySelector("input[name=soul]"); if (soul) soul.checked = true; if (i) shown = i.value; });
    await use(act(a, "Seance", "Seance"));
    let dc = null; const id = w.Hooks.on("dnd5e.postUseActivity", x => { if (x.type === "save") dc = x.save.dc.value; });
    await use(act(a, "Seance", "Soul Information")); w.Hooks.off?.("dnd5e.postUseActivity", id);
    return { shown, dc, prof: e.system.attributes.prof, flag: a.flags.jjk5e.seanceDC };`, false);
  assert.equal(Number(out.shown), 12 + out.prof);
  assert.equal(out.flag, 12 + out.prof);
  assert.equal(out.dc, 12 + out.prof);
});

test("Leg Aegis and Pain Killer: their temporary hit points end with them; Pain Killer stops damage over time", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Missile Fist", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 6 });
    w.foundryExtra.target(a); await use(act(a, "Leg Aegis", "Leg Aegis"), { scaling: 1 }); a.system.attributes.hp.temp = 20;
    const leg = [...a.effects].find(x => x.flags.jjk5e?.endsTempHP); if (!leg) return { names: names(a) };
    await leg.delete(); await w.settle(); const legLeft = a.system.attributes.hp.temp;
    const [b, e] = kit("Pain Killer", [], { level: 6 });
    await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Bleed", changes: [{ key: "flags.midi-qol.OverTime", mode: 0, value: "turn=start, damageRoll=1d6, damageType=slashing" }] },
      { name: "Held", changes: [{ key: "flags.midi-qol.OverTime", mode: 0, value: "turn=end, saveAbility=str, saveDC=12" }] }]);
    w.foundryExtra.target(e); await use(act(b, "Pain Killer", "Pain Killer"));
    return { legLeft, enemy: names(e) };`);
  assert.equal(out.legLeft, 0, JSON.stringify(out));
  assert.ok(out.enemy.includes("Held") && !out.enemy.includes("Bleed"), JSON.stringify(out));
});

test("Almighty Swarm: two adjacent swarms become one", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Disaster Vermin", [], { level: 6 }), source = docs("shikigami").find(d => d.name === "Insect Swarm"), made = [];
    for (const x of [1100, 1200, 3000]) { const s = w.foundryExtra ? addTarget(w, { name: "Insect Swarm", hp: 20 }) : null; await s.createEmbeddedDocuments("Item", source.items.filter(i => i.type === "weapon"));
      s.system.traits.size = "med"; const tk = w.foundryExtra.placeToken(s, { x, y: 1000 }); const doc = tk.document ?? tk; doc.flags = { ...doc.flags, jjk5e: { summon: { id: "s" + x, summonerUuid: a.uuid, activityId: "gPedh4LMUYgWqxzh" } } }; made.push([s, doc]); }
    w.foundryExtra.openCanvas(); await use(act(a, "Almighty Swarm", "Merge"));
    const die = s => [...s.items].find(i => i.name === "Bites")?.system.damage.base.number;
    return { hp: made.map(([s]) => s.system.attributes.hp.value), size: made[0][0].system.traits.size, dice: made.map(([s]) => die(s)), hidden: made.map(([, d]) => !!d.hidden) };`, false);
  assert.deepEqual(out.hp, [40, 20, 20]);
  assert.equal(out.size, "lg");
  assert.deepEqual(out.dice, [4, 2, 2]);
  assert.deepEqual(out.hidden, [false, true, false]);
});

test("Voracity: steal from the corpse, keep the limits, and bring it back with Regurgitation", { skip }, () => {
  const out = run(SCENE + ANSWER + `const [a, e] = kit("Voracity", [], { level: 3 }); const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod);
    e.system.attributes.movement = { walk: 30, fly: 60, units: "ft" }; e.system.traits.dr = { value: ["fire"] }; e.system.abilities.str.value = 22;
    await e.createEmbeddedDocuments("Item", [{ name: "Spike", type: "weapon", system: { activities: {} } }, { name: "Legendary Resistance", type: "feat", system: { activities: {} } }]);
    let keys = [], want = null; answer(f => { if (f.querySelector("input[name=ability]")) keys = choose(f, want); });
    const devour = async (k, name = "Devour a corpse") => { want = k; const ce = ceOf(a).value; await use(act(a, "Hunger of the Accursed", name)); return ce - ceOf(a).value; };
    const alive = await devour("movement:"); e.system.attributes.hp.value = 0;
    const cancel = await devour("nothing"); const seen = [...keys];
    const paid = await devour("resistance:"); const resist = [...a.system.traits.dr.value];
    const second = mod > 1 ? await devour("item:", "Steal another") : null; const copied = a.items.some(i => i.name === "Spike");
    const held = () => [...a.effects].filter(x => x.flags.jjk5e?.devoured); const life = seconds(held()[0].duration);
    for (let i = 0; i < 9; i++) await devour("statistic:"); const top = held().length;
    await w.game.time.advance(3601); await w.settle();
    const gone = [held().length, a.items.some(i => i.name === "Spike"), [...a.system.traits.dr.value].length];
    want = null; let past = 0; answer(f => { past = f.querySelectorAll("input[name=ability]").length - 1; });
    await use(act(a, "Regurgitation", "Regurgitate"));
    return { mod, alive, cancel, seen, paid, resist, second, copied, life, top, gone, past, back: held().length };`, false);
  assert.equal(out.alive, 0); assert.equal(out.cancel, 0);
  assert.ok(!out.seen.some(k => /legend/i.test(k)));
  // Digestion, part of the kit, lowers the cost from 3 to 2.
  assert.equal(out.paid, 2); assert.deepEqual(out.resist, ["fire"]);
  if (out.mod > 1) { assert.equal(out.second, 2); assert.equal(out.copied, true); }
  assert.equal(out.life, 3600); assert.equal(out.top, Math.max(1, out.mod));
  assert.deepEqual(out.gone, [0, false, 0]);
  assert.ok(out.past >= 1); assert.equal(out.back, 1);
});
