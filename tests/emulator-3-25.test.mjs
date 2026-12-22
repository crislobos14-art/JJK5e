// 3.25.0: end-to-end uses through tools/emulator, which now works on clones as dnd5e 6 and Midi-QOL do.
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
    const seconds = d => Number(d?.value) * ({ seconds: 1, rounds: 6, minutes: 60 }[d?.units] ?? 0) || Number(d?.seconds) || Number(d?.rounds) * 6;
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}

for (const midi of [true, false]) test(`A modified cast charges its price and leaves the sheet as it was (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`
    const a = addCharacter(w, { items: [strategist(), "Technique Creativity", "Antigravity"], flags: { jjk5e: { creativity: ["quickened"], technique: "Antigravity System" } } });
    w.foundryExtra.placeToken(a); w.foundryExtra.target(addTarget(w, {}));
    const cast = act(a, "Antigravity", "Antigravity"), before = ceOf(a).value;
    const r = await use(cast, { jjk5eModification: "quickened" });
    return { used: !!r, spent: before - ceOf(a).value, sheet: cast.activation.type,
      bonus: r?.workflow ? !!r.workflow.itemUsesBonusAction : null };`, midi);
  assert.deepEqual(out, { used: true, spent: 5, sheet: "action", bonus: midi ? true : null });
});

for (const midi of [true, false]) test(`Extended doubles the buff the module creates by itself (Midi ${midi ? "on" : "off"})`, { skip }, () => {
  const out = run(`
    const a = addCharacter(w, { items: [strategist(), "Technique Creativity", "Flowing Red Scale"], flags: { jjk5e: { creativity: ["extended"], technique: "Blood Manipulation" } } });
    w.foundryExtra.placeToken(a);
    await use(act(a, "Flowing Red Scale", "Bonus Action"), { jjk5eModification: "extended" });
    return [...a.effects].filter(e => e.name.startsWith("Flowing Red Scale")).map(e => seconds(e.duration));`, midi);
  assert.ok(out.length >= 1);
  assert.ok(out.every(s => s === 120), JSON.stringify(out));
});

test("Idle Transfiguration: the damage lowers the maximum HP and a creature dropped to 0 joins the reserve", { skip }, () => {
  const body = hp => `
    w.game.settings.set("jjk5e", "transfigOffer", false);
    const a = addCharacter(w, { level: 11, items: ["Transfiguration"], flags: { jjk5e: { technique: "Idle Transfiguration" } } });
    w.foundryExtra.placeToken(a); const v = addTarget(w, { name: "V", hp: ${hp} }); w.foundryExtra.target(v);
    await use(act(a, "Transfiguration", "Transfigure (1 CE)"));
    return { lost: ${hp} - v.system.attributes.hp.value, soul: [...v.effects].some(e => e.name.startsWith("Soul Damage")),
      copy: [...w.game.actors].some(x => x.name === "Transfigured: V") };`;
  const hurt = run(body(60));
  assert.ok(hurt.lost > 0 && hurt.soul && !hurt.copy, JSON.stringify(hurt));
  assert.deepEqual(run(body(2)), { lost: 2, soul: true, copy: true });
});

test("Long Arms lengthens Transfigure: V.6 asks for a creature within your reach", { skip }, () => {
  const out = run(`
    const a = addCharacter(w, { level: 11, items: ["Transfiguration", "Alteration"], flags: { jjk5e: { technique: "Idle Transfiguration" } } });
    w.foundryExtra.placeToken(a); w.foundryExtra.target(addTarget(w, {}));
    const cast = act(a, "Transfiguration", "Transfigure (1 CE)"), seen = [];
    w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === cast.id) seen.push(Number(x.range.value)); });
    await use(cast);
    await use(act(a, "Alteration", "Self-Alteration: Long Arms"));
    await use(cast);
    return [...seen, Number(cast.range.value)];`);
  assert.deepEqual(out, [5, 15, 5]);
});

test("Distant also reaches past the module's own distance checks", { skip }, () => {
  const out = run(`
    const a = addCharacter(w, { items: [strategist(), "Technique Creativity", "Cursed Spirit Absorption"], flags: { jjk5e: { creativity: ["distant"], technique: "Cursed Spirit Manipulation" } } });
    w.foundryExtra.placeToken(a, { x: 0, y: 0 });
    const spirit = addTarget(w, { name: "Curse", hp: 20 });
    spirit.system.attributes.hp.value = 0; spirit.system.details = { ...spirit.system.details, cr: 2, type: { value: "undead", subtype: "Cursed Spirit" } };
    w.foundryExtra.placeToken(spirit, { x: 100 * 36, y: 0 }); // 180 ft
    w.foundryExtra.target(spirit);
    const cast = act(a, "Cursed Spirit Absorption", "Absorb a cursed spirit (1 CE, action)");
    w.context.canvas = { ...(w.context.canvas ?? {}), scene: w.foundryExtra.scene,
      grid: { measurePath: ([p, q]) => ({ distance: Math.hypot(p.x - q.x, p.y - q.y) / 100 * 5 }) } };
    return [!!(await use(cast)), !!(await use(cast, { jjk5eModification: "distant" }))];`, false);
  assert.deepEqual(out, [false, true]);
});
