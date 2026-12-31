// One scene of the emulator for the tests: each scenario runs in its own process, because the emulator links ES modules through node:vm.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
export const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
/** `expect`: a pattern for the errors that a scenario makes on purpose and the module catches. */
/** `metres`: the same squares on a map of 1.5 m each. `up(15)` is a height of 15 feet in the units of the map. */
export function run(body, midi = true, player = false, { expect = null, metres = false } = {}) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const w = await createWorld({ profile: "v14", midi: ${midi}${player ? ', user: "player", gmClient: true' : ""} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); };
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await calm(); return r; };
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, hp: 200, items: [...extra, ...docs("techniques").filter(d => technique && d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 900, ac: 13 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const names = a => [...a.effects].map(e => e.name), hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
    const move = async (x, px, py, options = {}) => { await tokenOf(x).update({ x: px, y: py }, options); await calm(); };
    const blade = (name = "Blade", type = "martialM", denomination = 8) => ({ name, type: "weapon", system: { equipped: true, type: { value: type }, properties: [], damage: { base: { number: 1, denomination, types: ["slashing"] } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "action" }, attack: { ability: "", bonus: "", flat: false, type: { value: /R$/.test(type) ? "ranged" : "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] }, target: { affects: { type: "creature", count: "1" } } } } } });
    const arm = async (x, ...a) => { const [i] = await x.createEmbeddedDocuments("Item", [blade(...a)]); return i.system.activities.get("swingswingswing1"); };
    /** Draws a chat card and presses one of its buttons. */
    const press = async (selector, back = 1) => { const m = [...w.game.messages].filter(x => (x.content ?? "").includes(selector)).at(-back); if (!m) return false; const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); const b = box.querySelector("[" + selector + "]"); if (b.disabled) return "off"; b.click(); await calm(12); return true; };
    /** Moves the clock of the module and of the test forward. */
    (await import("node:vm")).runInContext("globalThis.__sh=0;{const n=Date.now;Date.now=()=>n()+globalThis.__sh;}", w.context);
    const later = async (ms) => { w.context.__sh += ms; await calm(2); };
    const M = w.game.modules.get("jjk5e"), api = M.api;
    /** The usage cards of an actor, and the changes of one that the undo ticks by itself. */
    const cards = (a) => [...w.game.messages.values()].filter(m => m.flags?.jjk5e?.use?.actor === a.uuid), sure = (c) => (api.rewind.lines(c.id) ?? []).filter(l => l.sure).map(l => l.key);
    const undo = async (c, keys = sure(c)) => { const r = await (w.asGM ?? (f => f()))(() => api.rewind.apply(c.id, keys)); await calm(); return r; };
    const up = (feet) => (w.foundryExtra.scene.grid.units === "m" ? Math.round(feet * 300) / 1000 : feet);
    const dice = (...n) => { w.dice.length = 0; w.dice.push(...n); };
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)), caught: w.log.filter(l => l.level === "error").map(l => l.text) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8", env: { ...process.env, ...(metres ? { JJK_GRID: "m" } : {}) } });
  const { out, errors, caught } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  // What the module catches and writes to the console counts too.
  assert.deepEqual(caught.filter((x) => !expect?.test(x)).map((x) => x.split("\n").slice(0, 4).join("\n")), []);
  return out;
}
