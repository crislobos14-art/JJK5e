// 3.42: counters that ran apart from what the actions spend, and actions gained during a turn, used in the emulator. Skipped without jsdom.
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

const TR = `const TR = w.api.trackers, tracker = (a, id) => { const d = TR.trackersFor(a).find(x => x.id === id); return d ? TR.readState(a, d).value : null; };
  const sword = (n = 1) => ({ name: "Short Sword", type: "weapon", system: { equipped: true, damage: { base: { number: 1, denomination: 6, types: ["piercing"] } }, type: { value: "martialM", baseItem: "shortsword" }, activities: { strikestrike0001: { _id: "strikestrike0001", type: "attack", name: "Attack", activation: { type: "action", value: 1 }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } });
  const gate = (a, activity) => w.api.combatInteractionActivity(a, activity).allowed, state = a => w.api.combatInteractionState(a);`;

test("The Fever: no points, no options; a drop to 1 HP in the Jackpot gives one, and the option spends it", { skip }, () => {
  const out = run(SCENE + TR + `const [a, e] = kit("Pachinko Fever", [], { level: 20 }); await w.startCombat(a, e);
    const before = !!(await use(act(a, "The Fever", "Fever: +10"))), zero = tracker(a, "fever");
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Jackpot", flags: { jjk5e: { jackpot: true } } }]); await a.update({ "system.attributes.hp.value": 0 }); await w.settle();
    const hp = a.system.attributes.hp.value, won = tracker(a, "fever"), after = !!(await use(act(a, "The Fever", "Fever: +10"))); return { before, zero, hp, won, after, left: tracker(a, "fever"), again: !!(await use(act(a, "The Fever", "Fever: +10"))) };`);
  assert.deepEqual(out, { before: false, zero: 0, hp: 1, won: 1, after: true, left: 0, again: false });
});

test("Eight Heads: reviving lowers the lives and the revivals the panel shows", { skip }, () => {
  const out = run(SCENE + TR + `const [a] = kit("Eight Heads", [], { level: 6 }); const before = [tracker(a, "lives"), tracker(a, "revivals")];
    await use(act(a, "Eight Lives", "Spend a life")); const used = [tracker(a, "lives"), tracker(a, "revivals")];
    await a.longRest({ dialog: false, chat: false }); await w.settle(); return { before, used, rested: [tracker(a, "lives"), tracker(a, "revivals")] };`);
  assert.deepEqual(out, { before: [8, 8], used: [7, 7], rested: [7, 8] });
});

test("Teleportation: a mark raises the count of the panel", { skip }, () => {
  const out = run(SCENE + TR + `const [a] = kit("Teleportation", [], { level: 5 }); const before = tracker(a, "marks"); await use(act(a, "Teleport", "Mark")); return [before, tracker(a, "marks")];`);
  assert.deepEqual(out, [0, 1]);
});

test("Fighter's Drive and a fever point give one more action this turn, and only this turn", { skip }, () => {
  const out = run(SCENE + TR + `const [a, e] = kit("Pachinko Fever", ["Fighter's Drive"], { level: 20 }), c = await w.startCombat(a, e), act1 = act(a, "Fighter's Drive", "Take");
    await a.setFlag("jjk5e", "techTrackers", { fever: { value: 1 } });
    await a.createEmbeddedDocuments("Item", [sword()]); const hit = act(a, "Short Sword", "Attack"); await use(hit); const spent = state(a).action;
    await use(act1); const granted = state(a).action; await use(hit); const second = state(a).action; await use(act(a, "The Fever", "Fever: an additional")); const fever = state(a).action;
    await c.next(); await c.next(); await use(hit); return { spent, granted, second, fever, nextTurn: state(a).action };`, false);
  assert.deepEqual(out, { spent: true, granted: false, second: true, fever: false, nextTurn: true });
});

test("Flowing Red Scale gives one limited action a turn: a weapon attack takes it, a technique does not", { skip }, () => {
  const out = run(SCENE + TR + `const [a, e] = kit("Blood Manipulation", [], { level: 5 }), c = await w.startCombat(a, e); await a.createEmbeddedDocuments("Item", [sword()]);
    await use(act(a, "Flowing Red Scale", "Bonus Action")); const ready = state(a).haste, hit = act(a, "Short Sword", "Attack");
    await use(hit); const afterFirst = [state(a).haste, !!state(a).action]; await use(hit); return { ready, afterFirst, afterSecond: state(a).action };`, false);
  assert.deepEqual(out, { ready: true, afterFirst: [false, false], afterSecond: true });
});

test("Flowing Red Scale: Stack gives a whole action and a reaction; Energizing Gaze gives a bonus action", { skip }, () => {
  const out = run(SCENE + TR + `const [a, e] = kit("Blood Manipulation", ["Flowing Red Scale: Stack"], { level: 11 }), c = await w.startCombat(a, e); await a.createEmbeddedDocuments("Item", [sword()]);
    const hit = act(a, "Short Sword", "Attack"); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Flowing Red Scale: Stack" }, { name: "Energized" }]);
    await use(hit); const one = state(a).action; await use(hit); const two = state(a).action; const bonus = act(a, "Flowing Red Scale", "Bonus Action"); await use(bonus); return { one, two, bonus: state(a).bonus };`, false);
  assert.deepEqual(out, { one: false, two: true, bonus: false });
});

test("The Abyss fusion proposes two different shikigami, so accepting it as it comes works", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Ten Shadows", [], { level: 18 }); let html = ""; const D = w.context.foundry.applications.api.DialogV2, prompt = D.prompt; for (const d of docs("shikigami")) w.addActor(d); D.prompt = function (o) { if (/name="donor"/.test(o.content)) html = o.content; return prompt.call(this, o); };
    await w.startCombat(a, e); await use(act(a, "Well\u2019s Unknown Abyss", "Prepare")); const box = w.document.createElement("form"); box.innerHTML = html; return [box.querySelector("[name=base]").value !== box.querySelector("[name=donor]").value, w.notes.some(n => /different living/.test(n[1]))];`);
  assert.deepEqual(out, [true, false]);
});
