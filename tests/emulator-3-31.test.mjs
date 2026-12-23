// 3.31: Reduced Output by source and effects that run out during combat, used in the emulator. Skipped without jsdom.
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


const LEVELS = `const levels = who => Object.fromEntries(Object.values(who.flags.jjk5e?.outputSources ?? {}).map(r => [r.kind, r.levels])), total = who => Number(who.flags.jjk5e?.reducedOutput) || 0;`;

test("Sealing Cube over Maximum Output: three minutes take only the overuse, and the cube's end takes its six", { skip }, () => {
  const out = run(SCENE + LEVELS + `const [a, e] = kit("Black Box", ["Sealing Cube"], { level: 11 }), cube = a.items.find(i => i.name === "Perfect Cube"), fx = docs("techniques").find(d => d.name === "Perfect Cube").effects[0], api = w.game.modules.get("jjk5e").api;
    await api.setReducedOutput(e, 2); await w.game.time.advance(1); w.foundryExtra.autoDialogs();
    const [made] = await e.createEmbeddedDocuments("ActiveEffect", [{ ...fx, origin: cube.uuid, duration: { value: 1, units: "hours" } }]); await w.settle(); const both = [total(e), levels(e)];
    await w.game.time.advance(180); await w.settle(); const later = [total(e), levels(e)];
    await e.deleteEmbeddedDocuments("ActiveEffect", [made.id]); await w.settle(); return { both, later, end: [total(e), levels(e)], left: names(e).filter(n => /Reduced/.test(n)) };`);
  assert.deepEqual(out.both, [8, { manual: 2, cube: 6 }]); assert.deepEqual(out.later, [6, { cube: 6 }]); assert.deepEqual(out.end, [0, {}]); assert.deepEqual(out.left, []);
});

test("The owner of the cube may leave the output unsealed", { skip }, () => {
  const out = run(SCENE + LEVELS + `const [a, e] = kit("Black Box", ["Sealing Cube"], { level: 11 }), cube = a.items.find(i => i.name === "Perfect Cube"), fx = docs("techniques").find(d => d.name === "Perfect Cube").effects[0];
    w.context.foundry.applications.api.DialogV2.confirm = async () => false; w.context.foundry.applications.api.DialogV2.wait = async () => false;
    await e.createEmbeddedDocuments("ActiveEffect", [{ ...fx, origin: cube.uuid }]); await w.settle(); return total(e);`);
  assert.equal(out, 0);
});

test("Soul Punch: one level per damaging strike and target, up to the modifier, gone after a rest", { skip }, () => {
  const out = run(SCENE + LEVELS + `const [a, e] = kit("Divergent Fist", ["Maximum: Soul Punch"], { level: 17, hp: 400 }), third = other(); const mod = a.system.abilities[a.flags.jjk5e.ceAbility ?? "wis"]?.mod;
    const [item] = await a.createEmbeddedDocuments("Item", [{ name: "Unarmed Strike", type: "weapon", system: { equipped: true, type: { value: "natural" }, damage: { base: { number: 1, denomination: 8, types: ["bludgeoning"] } }, activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { bonus: "50", ability: "str", type: { value: "melee", classification: "unarmed" } }, damage: { includeBase: false, parts: [{ number: 1, denomination: 8, bonus: "", types: ["bludgeoning"], custom: { enabled: false }, scaling: { number: 1 } }] } } } } }]);
    const fist = [...item.system.activities.values()][0], hitWith = async who => { w.foundryExtra.target(who); await use(fist); };
    await use(act(a, "Maximum: Soul Punch", "Before")); w.foundryExtra.target(e); await hitWith(e); const one = total(e); await hitWith(e); const two = total(e); await hitWith(third);
    for (let i = 0; i < 9; i++) await hitWith(e); const many = total(e), kinds = levels(e); await w.game.time.advance(600); await w.settle(); const minutes = total(e);
    await e.shortRest({ dialog: false, chat: false }); await w.settle(); return { one, two, other: total(third), many, kinds, minutes, rest: total(e) };`);
  assert.equal(out.one, 1); assert.equal(out.two, 2); assert.equal(out.other, 1); assert.ok(out.many >= 3 && out.many < 11, String(out.many)); assert.deepEqual(Object.keys(out.kinds), ["punch"]);
  assert.equal(out.minutes, out.many, "minutes do not recover it"); assert.equal(out.rest, 0);
});

test("A domain that runs out during combat closes, leaves its burnout, and that burnout ends too", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Eight Heads", undefined, { level: 18 }), item = a.items.find(i => i.flags.jjk5e?.domainActivity), dom = [...item.system.activities.values()].find(x => x.id === item.flags.jjk5e.domainActivity);
    const c = await w.startCombat(a, e), st = () => ({ fx: names(a), open: !!a.flags.jjk5e.domainState?.open, regions: w.foundryExtra.scene.regions.size, exh: a.system.attributes.exhaustion ?? 0 });
    await use(dom); const open = st(); for (let i = 0; i < 22; i++) await c.next(); await w.settle(); const burnt = st(); for (let i = 0; i < 24; i++) await c.next(); await w.settle(); return { open, burnt, after: st() };`);
  assert.equal(out.open.open, true); assert.equal(out.open.regions, 1);
  assert.deepEqual([out.burnt.fx, out.burnt.open, out.burnt.regions, out.burnt.exh], [["Technique Burnout"], false, 0, 2]);
  assert.deepEqual([out.after.fx, out.after.exh], [[], 0]);
});

test("A rest outlasts the burnout and the short effects; days skipped with an open domain leave no burnout", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Eight Heads", undefined, { level: 18 }), item = a.items.find(i => i.flags.jjk5e?.domainActivity), dom = [...item.system.activities.values()].find(x => x.id === item.flags.jjk5e.domainActivity);
    await use(dom); await a.longRest({ dialog: false, chat: false }); await w.settle(); const rested = [names(a), a.system.attributes.exhaustion ?? 0, !!a.flags.jjk5e.domainState?.open];
    await use(dom); const again = names(a); await w.game.time.advance(4 * 86400); await w.settle(); return { rested, again, days: [names(a), a.system.attributes.exhaustion ?? 0] };`);
  assert.deepEqual(out.rested, [[], 0, false]); assert.equal(out.again.length, 1); assert.deepEqual(out.days, [[], 0]);
});

test("Black Flash with several sources, and the levels read back from the saved flags", { skip }, () => {
  const out = run(SCENE + LEVELS + `const [a, e] = kit("Black Box", ["Sealing Cube"], { level: 11 }), cube = a.items.find(i => i.name === "Perfect Cube"), fx = docs("techniques").find(d => d.name === "Perfect Cube").effects[0], api = w.game.modules.get("jjk5e").api;
    await api.setReducedOutput(e, 2); await e.createEmbeddedDocuments("ActiveEffect", [{ ...fx, origin: cube.uuid, duration: { value: 1, units: "hours" } }]); await w.settle();
    await api.flashReducedOutput(e); await w.settle(); const flash = levels(e);
    // After a reload only the flags remain: the engine must read the sources from them, and an old total alone too.
    const saved = JSON.parse(JSON.stringify(e.flags.jjk5e)), old = other("Old world"); await old.update({ "flags.jjk5e.reducedOutput": saved.reducedOutput }); await w.settle();
    await w.game.time.advance(60); await w.settle(); await w.game.time.advance(60); await w.settle();
    return { flash, sources: Object.keys(saved.outputSources).length, later: levels(e), old: total(old) };`);
  assert.deepEqual(out.flash, { manual: 1, cube: 6 }); assert.equal(out.sources, 2); assert.deepEqual(out.later, { cube: 6 }); assert.ok(out.old < 7 && out.old >= 5, String(out.old));
});
