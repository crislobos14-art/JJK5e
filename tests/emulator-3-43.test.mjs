// 3.43: Fate — the threads between creatures, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createEnv } from "./harness/foundry-mock.mjs";
import { saveEdges } from "../scripts/jjk5e-save-edges.mjs";
import { bindProblem, keepDamages, mirrored, splitSuffering } from "../scripts/jjk5e-fate.mjs";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true, player = false) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi}${player ? ', user: "player", gmClient: true' : ""} });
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


/** `pair(["Bonds", …], answers)` binds the two enemies with those Fates; `at(token owner, x)` moves someone. */
const FATE = `const setup = (o = {}) => { const [a, e] = kit("Fate", o.extra ?? [], { level: o.level ?? 11, ...o }), t = other("Partner"); w.foundryExtra.target(e, t); return [a, e, t]; };
  const picks = (...rows) => w.foundryExtra.autoDialogs({ pick: form => { const boxes = [...form.querySelectorAll('input[name="effect"]')];
      if (boxes.length) { const label = b => b.closest("label")?.textContent ?? b.parentElement.textContent; for (const b of boxes) b.checked = rows.some(r => label(b).includes(r)); }
      for (const [k, v] of Object.entries(picks.answers ?? {})) { const s = form.querySelector('[name="' + k + '"]'); if (s) s.value = v; } } });
  const bind = async (a, fates, answers = {}) => { picks.answers = answers; picks(...fates); await use(act(a, "Fate Manipulation", "Bind")); await w.settle(); await w.settle(); };
  const tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
  const at = async (x, px, py) => { await tokenOf(x).update({ x: px, ...(py === undefined ? {} : { y: py }) }); await w.settle(); await w.settle(); };
  const fate = (x, kind) => [...x.effects].find(f => f.flags.jjk5e?.fate === kind);
  const hp = x => x.system.attributes.hp.value;
  const calm = async () => { for (let i = 0; i < 4; i++) await w.settle(); };\n`;

test("Fate rules: who can be bound, how damage is split and what a 20 or a 1 gives", () => {
  assert.equal(bindProblem({ count: 3, limit: 2 }), "TooMany");
  assert.equal(bindProblem({ count: 2, limit: 2, hollow: [1] }), "Hollow");
  assert.equal(bindProblem({ count: 2, limit: 2, far: [1] }), "Far");
  assert.equal(bindProblem({ count: 2, limit: 2 }), "");
  assert.deepEqual(splitSuffering(11, 1), { keep: 5, shares: [6] });
  assert.deepEqual(splitSuffering(20, 3), { keep: 10, shares: [4, 3, 3] });
  assert.deepEqual(splitSuffering(7, 0), { keep: 7, shares: [] });
  const rows = [{ type: "fire", value: 9 }, { type: "cold", value: 6 }, { type: "healing", value: 4 }];
  keepDamages(rows, 7, new Set(["healing"]));
  assert.deepEqual(rows.map((r) => r.value), [4, 3, 4]);
  assert.deepEqual([20, 1, 12].map(mirrored), [1, 20, null]);
});

for (const midi of [true, false]) {
  const mode = midi ? "with Midi" : "without Midi";
  test(`Bonds holds only while both are within 30 ft (${mode})`, { skip }, () => {
    const out = run(FATE + `const [a, e, t] = setup(), ac = () => [e, t].map(x => { const f = fate(x, "bonds"); return !!f && !f.disabled; });
      if (${!midi}) { await bind(a, ["Bonds"]); for (const x of [e, t]) if (!fate(x, "bonds")) await x.createEmbeddedDocuments("ActiveEffect", [{ ...[...a.items.find(i => i.name === "Fate Manipulation").effects].find(f => f.name.includes("Bonds")).toObject(), origin: a.items.find(i => i.name === "Fate Manipulation").uuid }]); await calm(); }
      else await bind(a, ["Bonds"]);
      const near = ac(); await at(t, 2000); const far = ac(); await at(t, 1200); const back = ac();
      return { near, far, back, others: [e, t].map(x => fate(x, "bonds").flags.jjk5e.fateLink.others[0] === (x === e ? t : e).uuid) };`, midi);
    assert.deepEqual(out, { near: [true, true], far: [false, false], back: [true, true], others: [true, true] });
  });
}

test("Promised Time and Destined Death work between the two bound, in the chosen way", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup({ level: 17 }); await bind(a, ["Promised Time", "Destined Death"], { promised: "advantage", destined: "disadvantage" });
    const claw = { name: "Claw", type: "weapon", system: { equipped: true, type: { value: "natural" }, damage: { base: { number: 1, denomination: 6, types: ["slashing"] } }, activities: { clawclawclaw0001: { _id: "clawclawclaw0001", type: "attack", name: "Claw", attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } };
    await e.createEmbeddedDocuments("Item", [claw]);
    const attack = async target => { w.foundryExtra.target(target); const [r] = await act(e, "Claw", "Claw").rollAttack({}, { configure: false }, {}); return /2d20kh/.test(r.formula); };
    const onPartner = await attack(t), onOther = await attack(a); await at(t, 2200); const apart = await attack(t);
    return { onPartner, onOther, apart, mode: fate(e, "destined").flags.jjk5e.fateLink.mode };`);
  assert.deepEqual(out, { onPartner: true, onOther: false, apart: false, mode: "disadvantage" });
});

test("Mirrored: a natural 20 on one's own turn makes the other's next d20 a 1, once", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(); await bind(a, ["Mirrored"]); const c = await w.startCombat(e, t, a);
    const roll = async (x, die) => { w.dice.push(die); const [r] = await x.rollAbilityCheck({ ability: "str" }, { configure: false }, {}); await calm(); return r.d20.results[0].result; };
    await roll(t, 20); const offTurn = fate(e, "mirrored").flags.jjk5e.mirror ?? null;
    await roll(e, 20); const waiting = fate(t, "mirrored").flags.jjk5e.mirror; const forced = await roll(t, 14), after = await roll(t, 14);
    await roll(e, 1); const opposite = await roll(t, 3);
    return { offTurn, waiting, forced, after, opposite, back: fate(e, "mirrored").flags.jjk5e.mirror ?? null };`);
  assert.deepEqual(out, { offTurn: null, waiting: 1, forced: 1, after: 14, opposite: 20, back: null });
});

test("Magnetic: 10 ft closer at the start of the turn; within 5 ft both are tangled", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(); await at(t, 1600, 1000); await bind(a, ["Magnetic"]); const c = await w.startCombat(a, e, t);
    const x = () => tokenOf(e).x, tangled = () => [e, t].map(k => names(k).some(n => n.startsWith("Tangled")));
    await c.next(); await calm(); const first = [x(), tangled()]; await c.next(); await calm(); const second = [tokenOf(t).x, tangled()];
    return { first, second };`);
  assert.deepEqual(out.first, [1300, [false, false]]);
  assert.deepEqual(out.second, [1400, [true, true]]);
});

test("Linked Suffering: half for the one hurt and half for the other, only while near; healing stays whole", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(); await bind(a, ["Linked Suffering"]);
    const hurt = async (x, value, type = "fire") => { const was = [hp(e), hp(t)]; await x.applyDamage([{ value, type }]); await calm(); return [was[0] - hp(e), was[1] - hp(t)]; };
    const first = await hurt(e, 21), second = await hurt(t, 10), heal = await hurt(e, 4, "healing"); await at(t, 2200); const apart = await hurt(e, 10);
    return { first, second, heal, apart };`);
  assert.deepEqual(out, { first: [10, 11], second: [5, 5], heal: [-4, 0], apart: [10, 0] });
});

test("Shared Strengths copies the chosen trait to whoever lacks it; nobody having it stops the use before paying", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(); e.system.traits.dr.value.add ? e.system.traits.dr.value.add("fire") : e.system.traits.dr.value.push("fire");
    const ce = ceOf(a).value; await bind(a, ["Shared Strengths"], { trait: "dr", type: "cold" }); const refused = [ceOf(a).value - ce, !!fate(t, "shared")];
    await bind(a, ["Shared Strengths"], { trait: "dr", type: "fire" }); return { refused, paid: ce - ceOf(a).value, own: changes(e, fate(e, "shared").name), copy: Object.values(changes(t, fate(t, "shared").name)) };`);
  assert.deepEqual(out, { refused: [0, false], paid: 2, own: {}, copy: ["fire"] });
});

test("Damage to the soul cuts the threads at both ends", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(); await bind(a, ["Bonds", "Mirrored"]); const had = [e, t].map(x => [...x.effects].filter(f => f.flags.jjk5e?.fateLink).length);
    await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Soul damage", flags: { jjk5e: { soulDamage: 5 } } }]); await calm();
    return { had, left: [e, t].map(x => [...x.effects].filter(f => f.flags.jjk5e?.fateLink).length) };`);
  assert.deepEqual(out, { had: [2, 2], left: [0, 0] });
});

test("Three targets need Web of Fate; a far creature or one free of Fate is refused without paying", { skip }, () => {
  const out = run(FATE + `const go = async extra => { const [a, e, t] = setup({ extra }), z = other("Fourth"); await at(z, 900, 1000); w.foundryExtra.target(e, t, z); const ce = ceOf(a).value; await bind(a, ["Bonds"]); return [a, e, t, z, ce - ceOf(a).value, [e, t, z].filter(x => fate(x, "bonds")).length]; };
    const plain = await go([]), web = await go(["Web of Fate"]); const [a, e, t] = web; for (const x of [e, t, web[3]]) await x.deleteEmbeddedDocuments("ActiveEffect", [...x.effects].map(f => f.id));
    w.foundryExtra.target(e, t); await at(t, 3000); const ce = ceOf(a).value; await bind(a, ["Bonds"]); const far = ce - ceOf(a).value; await at(t, 1200);
    await t.createEmbeddedDocuments("ActiveEffect", [{ name: "Freedom", flags: { jjk5e: { freedom: true } } }]); await bind(a, ["Bonds"]); return { plain: plain.slice(4), web: web.slice(4), far, free: ce - ceOf(a).value };`);
  assert.deepEqual(out, { plain: [0, 0], web: [2, 3], far: 0, free: 0 });
});

test("Fate Control: three points each turn, never more; one takes 5 from the next roll; Strong Destiny doubles", { skip }, () => {
  const out = run(FATE + SCENE + `const [a, e, t] = setup(); await bind(a, ["Bonds"]); const c = await w.startCombat(a, e), points = () => a.flags.jjk5e.techTrackers?.fate?.value ?? null;
    w.foundryExtra.target(e); const destiny = act(a, "Strong Destiny", "Unlucky"), dice = () => formulas(() => destiny.rollDamage({}, { configure: false }, {}));
    const before = (await dice())[0][0][0]; await use(act(a, "Karmic Entanglement", "Fate Control")); const during = (await dice())[0][0][0];
    const turn = async () => { await c.next(); await c.next(); await calm(); }; await turn(); const first = points(); await turn(); const second = points();
    await use(act(a, "Karmic Entanglement", "Spend")); await calm(); const spent = points(), marked = [...e.effects].filter(f => f.flags.jjk5e?.fatePenalty).length;
    const roll = async () => { w.dice.push(10); const [r] = await e.rollSavingThrow({ ability: "wis" }, { configure: false }, {}); await calm(); return r.total; }; const low = await roll(), normal = await roll();
    return { before, during, first, second, spent, marked, gap: normal - low };`);
  assert.match(out.before, /^\(@prof\)d8/); assert.match(out.during, /2 \* \(?@prof\)?\)d8/);
  assert.deepEqual([out.first, out.second, out.spent, out.marked, out.gap], [3, 3, 2, 1, 5]);
});

test("Unlucky phenomena needs a creature under your Fate", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup(), ce = () => ceOf(a).value, start = ce(); w.foundryExtra.target(e); await use(act(a, "Strong Destiny", "Unlucky")); const refused = start - ce();
    w.foundryExtra.target(e, t); await bind(a, ["Bonds"]); const bound = ce(); w.foundryExtra.target(e); await use(act(a, "Strong Destiny", "Unlucky")); return { refused, paid: bound - ce() };`);
  assert.deepEqual(out, { refused: 0, paid: 2 });
});

test("Road of Karma: attacks hit the Destined Foe for sure and nobody else; a new foe replaces it", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup({ level: 20, extra: [] }), dom = "Domain Expansion: Road of Karma"; await use(act(a, dom, "Expand")); await calm(); const open = !!a.flags.jjk5e.domainState?.open;
    const foe = x => [...x.effects].some(f => f.flags.jjk5e?.destinedFoe); w.foundryExtra.target(e); await use(act(a, dom, "Initiative 20")); await calm(); const one = [foe(e), foe(t)];
    w.foundryExtra.target(t); await use(act(a, dom, "Initiative 20")); await calm(); const two = [foe(e), foe(t)];
    await a.createEmbeddedDocuments("Item", [{ name: "Blade", type: "weapon", system: { equipped: true, proficient: 1, type: { value: "simpleM" }, damage: { base: { number: 1, denomination: 6, types: ["slashing"] } }, activities: { bladebladeblade1: { _id: "bladebladeblade1", type: "attack", name: "Blade", activation: { type: "special" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]);
    const swing = async x => { x.system.attributes.ac.value = 60; w.foundryExtra.target(x); const was = hp(x); w.dice.push(5); await use(act(a, "Blade", "Blade")); await calm(); return was > hp(x); };
    return { open, one, two, foeHit: await swing(t), otherHit: await swing(e) };`);
  assert.deepEqual(out, { open: true, one: [true, false], two: [false, true], foeHit: true, otherHit: false });
});

test("Freedom: no cursed energy, no disadvantage and no fate points against it", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup({ extra: ["Reverse Cursed Technique", "Cursed Technique Reversal"]}); 
    const freedom = a.items.find(i => i.name === "Freedom"); await use(act(a, "Freedom", "Action")); await calm(); const on = [...a.effects].some(f => f.flags.jjk5e?.freedom);
    const ce = ceOf(a).value; w.foundryExtra.target(e, t); await bind(a, ["Bonds"]); const blocked = ceOf(a).value === ce && !fate(e, "bonds");
    const [r] = await a.rollAbilityCheck({ ability: "str", disadvantage: true }, { configure: false }, {}); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "x", flags: { jjk5e: { fatePenalty: 5 } } }]);
    return { on, blocked, formula: /2d20/.test(r.formula), penalty: [...a.effects].some(f => f.flags.jjk5e?.fatePenalty) };`);
  assert.deepEqual(out, { on: true, blocked: true, formula: false, penalty: false });
});

test("Destined One: chosen once, +prof to one save per round", { skip }, () => {
  const out = run(FATE + `const [a, e, t] = setup({ extra: ["Destined One"] }); w.foundryExtra.target(e); await use(act(a, "Destined One", "Choose")); const chosen = a.flags.jjk5e.destinedOne === e.uuid;
    await w.startCombat(a, e); await use(act(a, "Destined One", "Once per round: +prof to your next save")); await calm();
    const roll = async () => { w.dice.push(10); const [r] = await a.rollSavingThrow({ ability: "wis" }, { configure: false }, {}); await calm(); return r.total; }; const high = await roll(), normal = await roll();
    return { chosen, gain: high - normal, prof: a.system.attributes.prof };`);
  assert.equal(out.chosen, true); assert.equal(out.gain, out.prof);
});

test("Destined One: advantage against charmed or frightened only near it; Freedom wards off sure hits", async () => {
  const saver = { uuid: "A", effects: [], items: [{ name: "Destined One", type: "feat", flags: { jjk5e: { saveEdges: [{ mode: "advantage", statuses: ["charmed", "frightened"], destinedOne: true }] } } }] };
  const edges = (status, destinedOne) => saveEdges({ saver, statuses: new Set([status]), destinedOne }, () => ({})).advantage;
  assert.deepEqual(edges("charmed", true), ["Destined One"]);
  assert.deepEqual([edges("charmed", false), edges("prone", true)], [[], []]);
  const env = createEnv(); await env.boot();
  const a = env.addActor({ type: "character", name: "Free" });
  assert.ok(!env.jjk.domainWard({ actor: a }));
  await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Freedom", flags: { jjk5e: { freedom: true } } }]);
  assert.equal(env.jjk.domainWard({ actor: a }), "Freedom");
});

test("A player binds itself to an enemy: what happens to the other end is done by the GM's client", { skip }, () => {
  const out = run(FATE + `const [a, e] = setup(); w.foundryExtra.target(a, e); await bind(a, ["Mirrored", "Linked Suffering", "Magnetic"]); await w.startCombat(a, e);
    const linked = [a, e].map(x => [...x.effects].filter(f => f.flags.jjk5e?.fateLink).length); w.dice.push(1); await a.rollAbilityCheck({ ability: "str" }, { configure: false }, {}); await calm();
    const next = fate(e, "mirrored").flags.jjk5e.mirror, was = [hp(a), hp(e)]; await a.applyDamage([{ value: 8, type: "fire" }]); await calm(); return { linked, next, lost: [was[0] - hp(a), was[1] - hp(e)] };`, true, true);
  assert.deepEqual(out, { linked: [3, 3], next: 20, lost: [4, 4] });
});
