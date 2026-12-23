// 3.40: the inspector of one actor and its repairs, used in the emulator. Skipped without jsdom.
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


const SETUP = `const [a] = kit("Limitless", [], { level: 11 }), ins = w.game.modules.get("jjk5e").api.inspector, item = [...a.items].find(i => i.flags?.jjk5e?.technique), add = async (d) => (await a.createEmbeddedDocuments("ActiveEffect", [{ name: "x", changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "2" }], flags: { jjk5e: { kind: "demo" } }, ...d }]))[0], ids = () => ins.repairs(a).map(r => r.kind).sort();`;

test("The inspector offers only broken things of the module, one by one", { skip }, () => {
  const out = run(SCENE + SETUP + `const clean = ids(); await add({ name: "Good", origin: item.uuid }); const good = ids();
    await add({ name: "Orphan", origin: a.uuid + ".Item.aaaaaaaaaaaaaaaa" }); await add({ name: "Twin", origin: item.uuid }); await add({ name: "Twin", origin: item.uuid });
    await add({ name: "Homebrew", origin: a.uuid + ".Item.bbbbbbbbbbbbbbbb", flags: {} }); await item.update({ "flags.jjk5e.ceCosts.zzzzzzzzzzzzzzzz": 3 }); return { clean, good, all: ids(), names: ins.repairs(a).map(r => r.name) };`);
  assert.deepEqual(out.clean, []); assert.deepEqual(out.good, []); assert.deepEqual(out.all, ["cost", "duplicate", "orphan"]); assert.ok(!out.names.includes("Homebrew"));
});

test("A repair keeps a copy and undo puts it back; asking twice does nothing the second time; a player cannot", { skip }, () => {
  const out = run(SCENE + SETUP + `await add({ name: "Orphan", origin: a.uuid + ".Item.aaaaaaaaaaaaaaaa" }); await item.update({ "flags.jjk5e.ceCosts.zzzzzzzzzzzzzzzz": 3 }); const rows = ins.repairs(a), orphan = rows.find(r => r.kind === "orphan"), cost = rows.find(r => r.kind === "cost");
    w.game.user.isGM = false; const player = await ins.applyRepair(a, orphan.id); w.game.user.isGM = true;
    const first = await ins.applyRepair(a, orphan.id), again = await ins.applyRepair(a, orphan.id); await ins.applyRepair(a, cost.id); const gone = [names(a).includes("Orphan"), "zzzzzzzzzzzzzzzz" in item.flags.jjk5e.ceCosts], stored = a.getFlag("jjk5e", "inspectorBackups").length;
    for (const b of [...a.getFlag("jjk5e", "inspectorBackups")]) await ins.undoRepair(a, b.id); return { player, first: !!first, again, gone, stored, back: [names(a).includes("Orphan"), item.flags.jjk5e.ceCosts.zzzzzzzzzzzzzzzz], left: a.getFlag("jjk5e", "inspectorBackups").length };`);
  assert.deepEqual(out, { player: null, first: true, again: null, gone: [false, false], stored: 2, back: [true, 3], left: 0 });
});

test("The report of one actor names the source of a modifier, the blocked actions and the versions, and writes nothing", { skip }, () => {
  const out = run(SCENE + SETUP + `await add({ name: "Guard", origin: item.uuid }); let writes = 0; for (const h of ["updateActor", "updateItem", "updateActiveEffect", "createActiveEffect", "createChatMessage"]) w.Hooks.on(h, () => writes++); const r = ins.inspectActor(a, { api: w.game.modules.get("jjk5e").api });
    return { writes, from: r.modifiers.find(m => m.key === "system.attributes.ac.bonus")?.rows.map(x => x.from), ce: r.resources.find(x => /EM|CE/.test(x[0]))?.[1], versions: r.versions.map(v => v[0]), blocked: Array.isArray(r.blocked) };`);
  assert.equal(out.writes, 0); assert.deepEqual(out.from, ["Guard"]); assert.match(out.ce, /^\d+ \/ \d+$/); assert.ok(out.versions.includes("JJK5e")); assert.ok(out.blocked);
});
