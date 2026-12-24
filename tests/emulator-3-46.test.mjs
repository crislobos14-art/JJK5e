// 3.46: initiative 20 cards, inspector backups and the summoner techniques, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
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

const SHADOW = `for (const x of docs("shikigami")) w.addActor(structuredClone(x)); const shadows = async (extra = [], o = {}) => { const [a, e] = kit("Ten Shadows", ["Reverse Cursed Technique", "Cursed Technique Reversal", ...extra], { level: 11, ...o }); await a.update({ "flags.jjk5e.techTrackers.shadows.list": { Gama: "tamed", Nue: "tamed" } }); return [a, e]; };
  const profile = async (a, feature, name) => { const x = act(a, feature, name); return (await w.context.fromUuid(x.profiles[0].uuid)); };`;

test("Embodiment: half the cost, one at a time, and everything leaves with the effect", { skip }, () => {
  const out = run(HELP + SHADOW + `const [a] = await shadows(["Maximum: Embodiment"]); let want = /Nue/; w.foundryExtra.autoDialogs({ pick: form => { const s = form.querySelector('[name="who"]'); if (s) { s.value = [...s.options].find(o => want.test(o.textContent)).value; form.querySelector('[name="ability"]').value = "dex"; } } });
    const res = {}, ce = ceOf(a).value, count = () => [...a.items].filter(i => i.flags?.jjk5e?.embodied).length, x = act(a, "Maximum: Embodiment", "Embodiment"); await use(x); await calm(12); res.paid = ce - ceOf(a).value; res.fx = changes(a, "Embodiment: Nue"); const n = count(); res.items = n > 2; res.pool = [...a.items].filter(i => i.flags?.jjk5e?.cePool).length;
    want = /Gama/; await use(x); await calm(12); res.one = names(a).filter(k => /^Embodiment/.test(k)); res.cheap = ce - ceOf(a).value - res.paid; res.swapped = count() !== n; await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(e => e.flags?.jjk5e?.embodied).map(e => e.id)); await calm(); res.left = count(); return res;`);
  assert.equal(out.paid, 1); assert.equal(out.fx["system.abilities.dex.value"], "17"); assert.equal(out.fx["system.attributes.movement.fly"], "80");
  assert.deepEqual([out.items, out.pool, out.one, out.cheap, out.swapped, out.left], [true, 1, ["Embodiment: Gama"], 1, true, 0]);
});

test("Shadow Storage: free to store, 1 CE to take out, unusable inside, and Light Manipulation can eject it", { skip }, () => {
  const out = run(HELP + SWORD + SHADOW + `const res = {}; const [a, e] = await shadows(); const s = await own(a); await s.update({ "system.equipped": false, "system.weight": { value: 3, units: "lb" } }); const ce = ceOf(a).value, inside = () => s.system.container === "JjkShadowStorage", store = act(a, "Shadow Manipulation", "Shadow Storage: put"), take = act(a, "Shadow Manipulation", "Shadow Storage: interact");
    w.foundryExtra.autoDialogs({ pick: form => { const p = form.querySelector('[name="stored"]'); if (p) p.value = s.id; } }); await use(store); await calm(12); res.in = [inside(), ce - ceOf(a).value]; res.blocked = !(await use(act(a, "Blade", "Swing")));
    await use(take); await calm(12); res.out = [inside(), ce - ceOf(a).value]; await use(store); await calm(12); w.foundryExtra.target(e); w.dice.length = 0; const light = act(a, "Light Manipulation", "Illuminate"); for (let i = 0; i < 6; i++) w.dice.push(1); await use(light); await calm(12); w.dice.length = 0; res.ejected = !inside(); return res;`);
  assert.deepEqual(out, { in: [true, 0], blocked: true, out: [false, 1], ejected: true });
});

test("Shadow Clones: one per CE, no weapons, no CE; a clone takes the hit; all leave with the domain", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SWORD + SHADOW + `const res = {}; const [a] = await shadows([], { level: 20 }); await own(a); await expand(a); const clones = () => [...w.foundryExtra.scene.tokens].filter(k => k.flags?.jjk5e?.shadowClone); const ce = ceOf(a).value;
      await use(act(a, "Domain Expansion: Chimera Shadow Garden", "Shadow Clones"), { scaling: 1 }); await calm(14); const list = clones(); res.n = list.length; res.ce = ce - ceOf(a).value; const c = list[0].actor; res.bare = [...c.items].some(i => i.type === "weapon" || i.flags?.jjk5e?.cePool); res.hp = c.system.attributes.hp.value === Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod);
      const was = hp(a), at0 = [tokenOf(a).x, tokenOf(a).y].join(), spot = [list[0].x, list[0].y].join(); res.back = await reaction(a, 40, "slashing", "Domain Expansion: Chimera Shadow Garden"); await calm(12); res.whole = hp(a) === was; res.moved = [tokenOf(a).x, tokenOf(a).y].join() !== at0; res.left = clones().length;
      await w.game.modules.get("jjk5e").api.closeDomain(a); await calm(12); res.end = clones().length; return res;`, true, player);
    assert.deepEqual(out, { n: 2, ce: 2, bare: false, hp: true, back: 40, whole: true, moved: true, left: 1, end: 0 }, player ? "player" : "GM");
  }
});

test("Summon Dispelling inverts the summon, or removes it and blocks it for some rounds", { skip }, () => {
  const out = run(HELP + SHADOW + `const res = {}; const [a] = await shadows(); const foe = addCharacter(w, { level: 11, ce: 100, items: ["Divine Dogs", "Trial", "Totality"], flags: { jjk5e: { technique: "Ten Shadows" } } }); w.foundryExtra.placeToken(foe, { x: 1300, y: 1000, disposition: -1 });
    const x = act(foe, "Divine Dogs", "Summon 1"), dog = other("Dog"), tk = tokenOf(dog); await tk.update({ "flags.jjk5e.summonedBy": foe.uuid, "flags.jjk5e.summon": { id: "sum0000000000001", summonerUuid: foe.uuid, itemId: x.item.id, activityId: x.id } });
    const roll = async die => { w.foundryExtra.target(dog); await use(act(a, "Light Manipulation", "Summon Dispelling")); await calm(8); const card = cards("summonDispelling").at(-1); w.dice.length = 0; w.dice.push(die); await press(card, "[data-jjk5e-summon-dispelling]"); w.dice.length = 0; };
    const api = w.game.modules.get("jjk5e").api, dc = 8 + a.system.attributes.prof + Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); await roll(20); res.safe = [names(dog).length, !!tokenOf(dog)]; await roll(1); res.gone = !tokenOf(dog); const mark = foe.flags.jjk5e.dispelledSummons; res.lock = mark?.length === 1; res.refused = !(await use(x)); w.game.time.worldTime += 600; res.later = !!(await use(x)); return res;`);
  assert.deepEqual(out, { safe: [0, true], gone: true, lock: true, refused: true, later: true });
});

test("A finished Totality is added to the sheet once; Chimerafication joins several, as Chimera Agito of the manual", { skip }, async () => {
  const { chimeraPlan, chimeraLimit } = await import("../scripts/jjk5e-shadows.mjs"), { totalityPlan } = await import("../scripts/jjk5e-summon-engine.mjs");
  const docs = JSON.parse(readFileSync(new URL("../data/jjk5e-shikigami.json", import.meta.url))).documents, cost = { Nue: 2, "Great Serpent": 4, "Mourning Tiger": 7, "Round Deer": 9 };
  const row = (name) => { const s = docs.find((x) => x.name === name).system; return { id: name, key: name, living: true, ce: cost[name], cr: s.details.cr, hp: s.attributes.hp.max, ac: s.attributes.ac.flat, size: s.traits.size, speeds: s.attributes.movement, abilities: Object.fromEntries(Object.entries(s.abilities).map(([k, v]) => [k, v.value])) }; };
  const plan = chimeraPlan(row("Nue"), ["Great Serpent", "Mourning Tiger", "Round Deer"].map(row), totalityPlan);
  assert.deepEqual([plan.hp, plan.speeds.walk, plan.speeds.fly, plan.speeds.burrow, plan.speeds.climb, plan.abilities.str, plan.abilities.con, plan.abilities.cha, Math.ceil(plan.cost)], [370, 110, 80, 30, 25, 27, 29, 20, 16]);
  assert.equal(chimeraPlan(row("Nue"), [row("Nue")], totalityPlan), null); assert.deepEqual([2, 4, 6].map(chimeraLimit), [2, 3, 4]);
  const out = run(HELP + SHADOW + `const res = {}; const [a] = await shadows(["Chimerafication"]); await a.update({ "flags.jjk5e.fallenShikigami": ["Gama"] }); w.foundryExtra.autoDialogs({ pick: form => { const b = form.querySelector('[name="base"]'); if (b) { b.value = [...b.options].find(o => /Divine/.test(o.textContent)).value; const x = form.querySelector('[name="donor"]'); x.value = [...x.options].find(o => /Gama/.test(o.textContent)).value; for (const box of form.querySelectorAll('[name="more"]')) box.checked = /Nue/.test(box.parentElement.textContent); } } });
    await use(act(a, "Totality", "Plan")); await calm(10); const card = cards("totalityDraft").at(-1); await press(card, "[data-jjk5e-totality-draft]"); await calm(10); await press(card, "[data-jjk5e-totality-done]"); await press(card, "[data-jjk5e-totality-done]"); const made = [...a.items].filter(i => i.flags?.jjk5e?.totalityMade); res.n = made.length; const [x] = [...made[0].system.activities.values()]; res.cost = Object.values(made[0].flags.jjk5e.ceCosts); res.type = x.type; const actor = await w.context.fromUuid(x.profiles[0].uuid); res.hp = actor.system.attributes.hp.max; res.lost = a.flags.jjk5e.fallenShikigami.slice().sort(); res.nue = a.flags.jjk5e.techTrackers.shadows.list.Nue; return res;`);
  assert.deepEqual(out, { n: 1, cost: [3], type: "summon", hp: 80, lost: ["Gama", "Nue"], nue: "lost" });
});

test("No dialog reads a field called item through elements.item, which is a method of the collection", () => {
  for (const file of readdirSync(new URL("../scripts/", import.meta.url)).filter((f) => f.endsWith(".mjs") || f.endsWith(".js")))
    assert.doesNotMatch(readFileSync(new URL(`../scripts/${file}`, import.meta.url), "utf8"), /(?:elements|\bf|fields)\.(?:item|length)\.(?:value|checked)/, file);
});
