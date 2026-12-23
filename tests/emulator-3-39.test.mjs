// 3.39: the preview of a use, active effects, history and rest summary, used in the emulator. Skipped without jsdom.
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


const LIVE = `const live = await (async () => { const api = w.game.modules.get("jjk5e").api; return api.live; })();`;

test("The preview explains the cost, the CE left, the range and the block, and writes nothing", { skip }, () => {
  const out = run(SCENE + LIVE + `const [a] = kit("Limitless", ["Cursed Technique Reversal", "Reverse Cursed Technique"], { level: 11 }), J = w.game.modules.get("jjk5e").api, red = a.items.find(i => /Reversal Red/.test(i.name)), act = [...red.system.activities.values()].find(x => red.flags.jjk5e.ceSteps?.[x.id]) ?? [...red.system.activities.values()][0];
    let writes = 0; for (const h of ["updateActor", "updateItem", "createActiveEffect", "updateActiveEffect", "createChatMessage", "deleteActiveEffect"]) w.Hooks.on(h, () => writes++);
    const before = J.combatInteractionState(a).ce.value; const plain = live.usePreview(a, act, J), more = live.usePreview(a, act, J, { scaling: 1 }); const get = (v, k) => v.rows.find(r => r.key === k)?.value ?? null;
    return { writes, same: J.combatInteractionState(a).ce.value === before, base: get(plain, "base"), final: get(plain, "final"), left: get(plain, "left"), scaling: get(more, "scaling"), more: get(more, "final"), cost: J.combatInteractionActivity(a, act).cost, cost1: J.combatInteractionActivity(a, act, null, undefined, 1).cost, before };`);
  assert.equal(out.writes, 0); assert.equal(out.same, true); assert.ok(out.base); assert.equal(Number.parseFloat(out.final), out.cost); assert.equal(Number.parseFloat(out.more), out.cost1);
  assert.equal(out.left, `${out.before} → ${out.before - out.cost}`);
});

test("Only an effect the actor gave itself can be ended: not a condition, a passive trait, Burnout or somebody else's effect", { skip }, () => {
  const out = run(SCENE + LIVE + `const [a, e] = kit("Limitless", [], { level: 11 }), item = [...a.items].find(i => i.type === "spell"); const fx = (o) => ({ id: "x", name: "x", origin: item.uuid, statuses: new Set(), flags: { jjk5e: {} }, ...o });
    return [fx({}), fx({ transfer: true }), fx({ statuses: new Set(["stunned"]) }), fx({ flags: { jjk5e: { kind: "burnout" } } }), fx({ flags: { jjk5e: { kind: "domain" } } }), fx({ origin: e.uuid + ".Item.abc" }), fx({ origin: null })].map(x => live.canEnd(a, x));`);
  assert.deepEqual(out, [true, false, false, false, false, false, false]);
});

test("A rest leaves its summary, and the history lists the uses of the actor in the chat", { skip }, () => {
  const out = run(SCENE + LIVE + `const [a] = kit("Limitless", [], { level: 11 }), J = w.game.modules.get("jjk5e").api; await J.spendCE(a, 5); await a.update({ "system.attributes.hp.value": 10 });
    w.Hooks.callAll("dnd5e.preLongRest", a, {}); await a.update({ "system.attributes.hp.value": 50 }); w.Hooks.callAll("dnd5e.restCompleted", a, { longRest: true }, {}); await w.settle(); await new Promise(r => setTimeout(r, 30));
    const item = [...a.items].find(i => i.type === "spell"), id = [...item.system.activities.keys()][0], uuid = a.uuid + ".Item." + item.id + ".Activity." + id;
    const rows = live.actionHistory(a, [{ id: "1", type: "usage", timestamp: 1, system: { activity: { uuid }, scaling: 2 } }, { id: "2", type: "usage", timestamp: 2, system: { activity: { uuid: "Actor.other.Item.x.Activity.y" } } }, { id: "3", type: "save", timestamp: 3 }]);
    return { rest: a.getFlag("jjk5e", "lastRest"), rows: rows.map(r => [r.id, r.item === item.name, r.scaling]) };`);
  assert.equal(out.rest.long, true); assert.deepEqual(out.rest.changes.find((c) => c.key === "hp"), { key: "hp", from: 10, to: 50 });
  assert.deepEqual(out.rows, [["1", true, 2]]);
});
