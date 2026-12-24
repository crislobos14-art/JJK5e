// 3.25.1: whole technique kits played in order (tools/emulator/kits.mjs) found features that worked alone and failed together.
// Skipped when jsdom is not installed, as in the Release job; "Validate JJK V6" installs it and the release waits for it.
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


for (const midi of [true, false]) test(`New Shadow Style: its Simple Domain is the real barrier, 15 ft and free (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`
    const [a] = kit("New Shadow Style"), before = ceOf(a).value;
    const early = await use(act(a, "Evening Moon Sword Drawing", "Interception"));
    await use(act(a, "New Shadow Style: Simple Domain", ""));
    const barrier = [...a.effects].find(e => e.flags?.jjk5e?.kind === "simpleDomainBarrier");
    const spent = before - ceOf(a).value;
    const after = await use(act(a, "Evening Moon Sword Drawing", "Interception"));
    return { early: !!early, barrier: barrier?.name, spent, after: !!after };`, midi);
  assert.deepEqual(out, { early: false, barrier: "Simple Domain (15 ft)", spent: 0, after: true });
});

test("Comedian: Deadpan needs Straight Man, which now reaches its caster and ends with the concentration", { skip }, () => {
  const out = run(`
    const [a] = kit("Comedian");
    const alone = await use(act(a, "Deadpan", "Deadpan"));
    await use(act(a, "Straight Man", "Action"));
    const on = names(a).includes("Straight Man"), deadpan = await use(act(a, "Deadpan", "Deadpan"));
    await a.endConcentration();
    await new Promise(r => setTimeout(r, 400)); await w.settle();
    return { alone: !!alone, on, deadpan: !!deadpan, left: names(a).includes("Straight Man") };`);
  assert.deepEqual(out, { alone: false, on: true, deadpan: true, left: false });
});

test("Shadow Killer: Pass Without Trace includes the caster", { skip }, () => {
  const out = run(`const [a] = kit("Shadow Killer"); await use(act(a, "Void Steps", "Pass Without")); return names(a);`);
  assert.ok(out.includes("Pass Without Trace"), out.join(", "));
});

test("Blazing Courage: another CE amount replaces Ignition and Freezing Resolve instead of adding up", { skip }, () => {
  const out = run(`
    const [a] = kit("Blazing Courage");
    for (const n of [1, 3, 2]) await use(act(a, "Ignition", "Ignition — " + n));
    const fire = names(a).filter(n => n.startsWith("Ignition"));
    await a.createEmbeddedDocuments("Item", [{ name: "Blade", type: "weapon", system: { equipped: true, type: { value: "martialM" }, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, activities: {} } }]); // since 3.49 it needs the weapon that it freezes
    for (const n of [2, 6]) { await use(act(a, "Freezing Resolve", "Freezing Resolve — " + n)); await w.settle(); await w.settle(); }
    return { fire, ice: names(a).filter(n => n.startsWith("Freezing Resolve")).length };`);
  assert.equal(out.fire.length, 1, out.fire.join(", "));
  assert.match(out.fire[0], /2/);
  assert.equal(out.ice, 1);
});

test("Schrift X: what Intangibility blocks names Intangibility, not a broken vow", { skip }, () => {
  const out = run(`
    const [a] = kit("Schrift X");
    await use(act(a, "Intangibility", "Bonus"));
    const n = w.notes.length, r = await use(act(a, "Schrift Y", "Bonus"));
    return { used: !!r, notes: w.notes.slice(n).map(x => x[1]).join(" ") };`);
  assert.equal(out.used, false);
  assert.match(out.notes, /Intangible/);
});

for (const midi of [true, false]) test(`A domain opens in combat after a bonus action on an earlier turn, and expires cleanly (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`
    const [a, e] = kit("Shrine"), combat = await w.startCombat(a, e);
    await use(act(a, "Slicing and Severing", "")); await combat.next(); await combat.next();
    await use(act(a, "Domain Expansion: Malevolent Shrine", "Expand Domain"));
    const open = names(a).some(n => n.startsWith("Domain Expansion"));
    await combat.end(); await w.game.time.advance(600); await w.settle();
    return { open, left: names(a).some(n => n.startsWith("Domain Expansion")) };`, midi);
  assert.deepEqual(out, { open: true, left: false });
});

test("kits.mjs: a whole technique in combat has no errors", { skip }, () => {
  const text = execFileSync(process.execPath, ["tools/emulator/kits.mjs", "--technique", "Shrine", "--levels", "3,18", "--buttons"], { cwd: fileURLToPath(root), encoding: "utf8" });
  assert.match(text, /0 error\(s\) · 0 unresolved value\(s\) · 0 CE out of range/);
});
