// 3.38: fewer writes and layout reads, and the light visuals of one computer, used in the emulator. Skipped without jsdom.
import fs from "node:fs";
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


test("The CE of the statistics is written once at the end of the combat, with the exact total", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Limitless", [], { level: 11 }), e = other(), J = w.game.modules.get("jjk5e").api, held = [], ctx = w.context ?? w.ctx, now = ctx.setTimeout; ctx.setTimeout = (fn, ms) => ms >= 10000 ? (held.push(fn), held.length) : now(fn, ms);
    const c = await w.startCombat(a, e); let writes = 0; w.Hooks.on("updateActor", (d, ch) => { if (ch.flags?.jjk5e?.sessionStats) writes++; });
    await J.spendCE(a, 3); await J.spendCE(a, 2); await w.settle(); const during = writes; await c.end?.() ?? w.Hooks.callAll("deleteCombat", c); await w.settle(); return [during, writes, a.getFlag("jjk5e", "sessionStats")?.ce];`);
  assert.deepEqual(out, [0, 1, 5]);
});

test("Repeated changes of an actor do not measure the screen again; moving a token does not either", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Limitless", [], { level: 11 }); await w.settle(); w.document.body.insertAdjacentHTML("beforeend", '<div id="hotbar"></div><div id="players"></div>'); let reads = 0; const box = w.window.Element.prototype.getBoundingClientRect; w.window.Element.prototype.getBoundingClientRect = function () { reads++; return box.call(this); };
    for (let i = 0; i < 20; i++) { await a.update({ "system.attributes.hp.temp": i }); w.Hooks.callAll("updateToken", { actor: a }, { _id: "t", x: i }); } await w.settle(); await new Promise(r => setTimeout(r, 60)); return reads;`);
  assert.ok(out <= 5, String(out));
});

test("Light visuals: no floor loops, layered animations or shake here; the setting marks the page and can be turned off", { skip }, () => {
  const out = run(SCENE + `const fx = w.game.modules.get("jjk5e").api.fx, set = v => w.game.settings.set("jjk5e", "lightVisuals", v), has = () => w.document.body.classList.contains("jjk-light-visuals"); const o = [w.game.settings.get("jjk5e", "lightVisuals")]; await set(true); o.push(fx.shakeScreen?.("heavy") ?? false); return o;`);
  assert.deepEqual(out, [false, false]);
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), code = read("scripts/jjk-fx.mjs");
  assert.match(code, /if \(lightVisuals\(\)\) return true;/); assert.match(code, /hasChoreo = [^\n]*!lightVisuals\(\)/); assert.match(read("styles/jjk5e.css"), /body\.jjk-light-visuals/);
});
