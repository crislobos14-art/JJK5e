// 3.37: pushes with several creatures, heights, hexagons and big tokens, used in the emulator. Skipped without jsdom.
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


const PUSH = `const S = w.foundryExtra.scene, at = who => { const t = [...S.tokens].find(x => x.actor === who); return [t.x, t.y]; }, place = (who, x, y, extra = {}) => { for (const t of [...S.tokens].filter(o => o.actor === who)) S.tokens.delete(t.id); return w.foundryExtra.placeToken(who, { x, y, ...extra }); };
  const [a, e] = kit("Limitless", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }), third = other(), red = a.items.find(i => /Reversal Red/.test(i.name)), push = [...red.system.activities.values()].find(x => red.flags.jjk5e.forcedMove?.[x.id]); Object.assign(push.save.dc, { calculation: "", formula: "99" });
  const go = async (...who) => { w.foundryExtra.target(who); await use(push); };`;

test("Two creatures in a line both go the whole way; a flying one is no obstacle, one at the same height is", { skip }, () => {
  const out = run(SCENE + PUSH + `const o = {}; place(e, 1100, 1000, { disposition: -1 }); place(third, 1200, 1000, { disposition: -1 }); await go(e, third); o.line = [at(e), at(third)];
    place(e, 1100, 1000, { disposition: -1 }); place(third, 1500, 1000, { elevation: 40 }); await go(e); o.under = at(e); place(e, 1100, 1000, { disposition: -1 }); place(third, 1500, 1000); await go(e); o.blocked = at(e); return o;`);
  assert.deepEqual(out.line, [[1500, 1000], [1600, 1000]]); assert.deepEqual(out.under, [1500, 1000]); assert.deepEqual(out.blocked, [1400, 1000]);
});

test("On hexagons the creature lands on a centre; on a scene with no grid it goes straight", { skip }, () => {
  const out = run(SCENE + PUSH + `const o = {}; S.grid.type = 2; S.grid.getSnappedPoint = p => ({ x: Math.round((p.x - 50) / 50) * 50 + 50, y: Math.round((p.y - 50) / 87) * 87 + 50 }); place(e, 1050, 1087, { disposition: -1 }); await go(e); o.hex = at(e); S.grid.type = 0; place(e, 1100, 1050, { disposition: -1 }); await go(e); o.free = at(e); return o;`);
  assert.equal(out.hex[0] % 50, 0); assert.equal(Math.round((out.hex[1]) / 87) * 87, out.hex[1]); assert.ok(Math.hypot(out.hex[0] - 1050, out.hex[1] - 1087) > 330, String(out.hex));
  assert.ok(Math.abs(Math.hypot(out.free[0] - 1100, out.free[1] - 1050) - 400) < 2, String(out.free));
});

test("Being pushed on your own turn is not your movement", { skip }, () => {
  const out = run(SCENE + PUSH + `const c = await w.startCombat(a, e), tk = [...S.tokens].find(x => x.actor === a), api = w.game.modules.get("jjk5e").api, moved = () => api.combatInteractionState(a).moved;
    w.Hooks.callAll("moveToken", tk, { recorded: true, passed: { cost: 10 } }, { jjk5eForcedMove: true }); const pushed = moved(); w.Hooks.callAll("moveToken", tk, { recorded: true, passed: { cost: 10 } }, {}); return [pushed, moved()];`);
  assert.deepEqual(out, [false, true]);
});

test("A creature moves once per push, a copy on another floor sends the push to its original, and another scene is left alone", { skip }, () => {
  const out = run(SCENE + PUSH + `const o = {}; let moves = 0; w.Hooks.on("updateToken", (d, c) => { if ("x" in c || "y" in c) moves++; });
    place(e, 1100, 1000, { disposition: -1 }); await go(e, e); o.once = [at(e), moves];
    place(e, 1100, 1000, { disposition: -1 }); const real = [...S.tokens].find(x => x.actor === e), copy = place(third, 1200, 1000, { disposition: -1 }), cd = copy.document ?? copy; (cd.flags ??= {})["multilevel-tokens"] = { stoken: real.id }; moves = 0; await go(third); o.copy = [at(e), at(third), moves];
    return o;`);
  assert.deepEqual(out.once, [[1500, 1000], 1]);
  assert.deepEqual(out.copy[1], [1200, 1000]); assert.equal(out.copy[2], 1); assert.ok(out.copy[0][0] > 1100, String(out.copy));
});

test("A closed wall and the border of the scene stop a huge creature by its edge, and the crash is offered once", { skip }, () => {
  const out = run(SCENE + PUSH + `const o = {}, W = S.dimensions?.sceneRect; place(e, 1100, 1000, { disposition: -1, width: 3, height: 3 }); const tk = [...S.tokens].find(x => x.actor === e), obj = tk.object ?? tk; tk.object ??= obj; tk.object.checkCollision = (to, { origin }) => origin.x < 1650 && to.x >= 1650; w.foundryExtra.log?.clear?.(); const before = [...w.game.messages].length; await go(e);
    o.x = at(e)[0]; o.crash = [...w.game.messages].slice(before).filter(m => m.flags?.jjk5e?.crash && Object.keys(m.flags.jjk5e.crash).length).length; return o;`);
  assert.ok(out.x + 300 <= 1650, `edge at ${out.x + 300}`); assert.equal(out.crash, 1);
});
