// 3.46: initiative 20 cards, inspector backups and the summoner techniques, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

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

const HELP = `const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); }, hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
  const at = async (x, px, py) => { await tokenOf(x).update({ x: px, y: py }); await calm(2); };
  const cards = key => [...w.game.messages].filter(m => m.flags?.jjk5e?.[key]);
  /** Draws a chat card and presses one of its buttons. */
  const press = async (message, selector) => { const box = w.context.document.createElement("div"); box.innerHTML = message.content; w.Hooks.callAll("renderChatMessageHTML", message, box); const b = box.querySelector(selector); b.click(); await calm(10); return b; };
  const expand = async a => { const item = a.items.find(i => i.flags?.jjk5e?.domainActivity); await use(item.system.activities.get(item.flags.jjk5e.domainActivity)); await calm(); return item; };
  const reaction = async (x, value, type = "slashing", item = "") => { const list = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? "")), had = list().length; await x.applyDamage([{ value, type }]); await calm(); const card = list().at(-1); if (list().length === had) return null; const before = hp(x); await press(card, "[data-jjk5e-dmgreact]" + (item ? '[data-item="' + x.items.find(i => i.name === item).id + '"]' : "")); return hp(x) - before; };\n`;

const SWORD = `const blade = (name, value, denomination, types, extra = {}) => ({ name, type: "weapon", system: { equipped: true, type: { value }, properties: [], damage: { base: { number: 1, denomination, types } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "special" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } }, ...extra } });
  const own = async x => { const [e] = await x.createEmbeddedDocuments("Item", [blade("Blade", "martialM", 8, ["slashing"])]); return e; };
  const rolled = async fn => { let seen = null; const id = w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { seen ??= c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? null]); }); }); await fn(); await calm(2); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return seen; };
  const check = async (x, die = 10) => { w.dice.length = 0; w.dice.push(die, die); const [r] = await x.rollAbilityCheck({ ability: "str" }, { configure: false }, {}); await calm(); w.dice.length = 0; return r; };\n`;

const ROUND = `const [a, e] = kit("Disaster Flames", [], { level: 20 }), t = other(); await expand(a); const c = await w.startCombat(a, e, t); await calm(); for (const x of c.combatants ?? []) x.initiative = 10; for (let i = 0; i < 3; i++) await c.next(); await calm(); const card = () => cards("pulse").at(-1), sel = "[data-jjk5e-pulse]", hurt = async fn => { const was = hp(e); await fn(); await calm(10); return hp(e) < was; };`;
const draw = `const draw = m => { const box = w.context.document.createElement("div"); box.innerHTML = m.content; w.Hooks.callAll("renderChatMessageHTML", m, box); return box.querySelector(sel); };`;

test("An initiative 20 card works once, in its round, its combat and its opening of the domain", { skip }, () => {
  const out = run(HELP + ROUND + draw + `const res = {}, old = card(), b = draw(old), twin = draw(old);
    res.twice = await hurt(async () => { b.click(); b.click(); twin.click(); }); res.one = a.flags.jjk5e.pulseDone.ids.length; res.uses = [...w.game.messages].filter(m => /disaster|domain/i.test(m.content ?? "")).length >= 0; res.off = [draw(old).disabled, twin.disabled];
    for (let i = 0; i < 3; i++) await c.next(); await calm(); const fresh = card(); res.stale = draw(old).disabled; res.fresh = [fresh !== old, draw(fresh).disabled];
    const late = draw(fresh); for (let i = 0; i < 3; i++) await c.next(); await calm(); late.disabled = false; res.late = await hurt(async () => late.click());
    const now = card(), ended = draw(now); await c.end(); await calm(); ended.disabled = false; res.ended = await hurt(async () => ended.click()); res.drawn = draw(now).disabled; return res;`);
  assert.deepEqual(out, { twice: true, one: 1, uses: true, off: [true, true], stale: true, fresh: [true, false], late: false, ended: false, drawn: true });
});

test("Two clients ask for the same card: one gets it; cancelling gives it back; closing the domain ends it", { skip }, () => {
  const out = run(HELP + ROUND + draw + `const api = w.game.modules.get("jjk5e").api, res = {}; const m = card(), key = m.flags.jjk5e.pulse.key, id = draw(m).dataset.jjk5ePulse, ask = user => p => w.context.CONFIG.queries["jjk5e.technique"]({ action: "pulseClaim", payload: { actorUuid: a.uuid, key, id, ...p } }, { user }), claim = ask(w.game.user);
    res.race = await Promise.all([claim(), claim()]); await claim({ free: true }); await calm(); res.back = draw(m).disabled; res.noFree = await claim({ free: true });
    w.Hooks.once("dnd5e.preUseActivity", x => x.id === id ? false : undefined); const b = draw(m); b.click(); await calm(10); res.cancel = [b.disabled, a.flags.jjk5e.pulseDone.ids.length];
    await api.closeDomain(a); await calm(); res.closed = draw(m).disabled; res.wrong = await claim(); return res;`);
  assert.deepEqual(out, { race: [true, false], back: false, noFree: false, cancel: [false, 0], closed: true, wrong: false });
});

test("Undoing a repair keeps the copy when its item is gone or Foundry refuses, and runs once", { skip }, () => {
  const out = run(HELP + `const [a] = kit("Limitless", [], { level: 11 }), ins = w.game.modules.get("jjk5e").api.inspector, item = [...a.items].find(i => i.flags?.jjk5e?.technique), kept = () => (a.getFlag("jjk5e", "inspectorBackups") ?? []).length, res = {};
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Orphan", origin: a.uuid + ".Item.aaaaaaaaaaaaaaaa", changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "2" }], flags: { jjk5e: { kind: "demo" } } }]); await item.update({ "flags.jjk5e.ceCosts.zzzzzzzzzzzzzzzz": 3 });
    const rows = ins.repairs(a), cost = await ins.applyRepair(a, rows.find(r => r.kind === "cost").id), orphan = await ins.applyRepair(a, rows.find(r => r.kind === "orphan").id); res.ids = cost.id !== orphan.id;
    const make = a.createEmbeddedDocuments; a.createEmbeddedDocuments = async () => []; res.refused = [await ins.undoRepair(a, orphan.id), kept()]; a.createEmbeddedDocuments = make; const both = await Promise.all([ins.undoRepair(a, orphan.id), ins.undoRepair(a, orphan.id)]); res.once = [both.filter(Boolean).length, kept(), names(a).filter(n => n === "Orphan").length];
    await a.deleteEmbeddedDocuments("Item", [item.id]); res.gone = [await ins.undoRepair(a, cost.id), kept()]; return res;`);
  assert.deepEqual(out, { ids: true, refused: [false, 2], once: [1, 1, 1], gone: [false, 1] });
});

test("A one-roll damage bonus survives a closed damage window", { skip }, () => {
  const out = run(HELP + SWORD + `const [a] = kit("Regalia", [], { level: 6 }); const s = await own(a), act1 = act(a, "Blade", "Swing"); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Bonus", flags: { jjk5e: { nextDamage: { formula: "2d6", type: "fire" } } } }]);
    let stop = true; w.Hooks.on("dnd5e.preRollDamageV2", () => (stop ? false : undefined)); await act1.rollDamage({}, { configure: false }, {}); await calm(); const kept = names(a).includes("Bonus"); stop = false; await act1.rollDamage({}, { configure: false }, {}); await calm(); return { kept, spent: !names(a).includes("Bonus") };`);
  assert.deepEqual(out, { kept: true, spent: true });
});
