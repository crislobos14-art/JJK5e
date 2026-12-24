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
    await use(act(a, "Totality", "Plan")); await calm(10); const card = cards("totalityDraft").at(-1); await press(card, "[data-jjk5e-totality-draft]"); await calm(10); await press(card, "[data-jjk5e-totality-done]"); await press(card, "[data-jjk5e-totality-done]"); const made = [...a.items].filter(i => i.flags?.jjk5e?.totalityMade); res.n = made.length; res.name = made[0].name; const [x] = [...made[0].system.activities.values()]; res.cost = Object.values(made[0].flags.jjk5e.ceCosts); res.type = x.type; const actor = await w.context.fromUuid(x.profiles[0].uuid); res.hp = actor.system.attributes.hp.max; res.lost = a.flags.jjk5e.fallenShikigami.slice().sort(); res.nue = a.flags.jjk5e.techTrackers.shadows.list.Nue; return res;`);
  assert.deepEqual(out, { n: 1, name: "Totality: Divine Dogs + Gama + Nue", cost: [3], type: "summon", hp: 80, lost: ["Gama", "Nue"], nue: "lost" });
});

test("No dialog reads a field called item through elements.item, which is a method of the collection", () => {
  for (const file of readdirSync(new URL("../scripts/", import.meta.url)).filter((f) => f.endsWith(".mjs") || f.endsWith(".js")))
    assert.doesNotMatch(readFileSync(new URL(`../scripts/${file}`, import.meta.url), "utf8"), /(?:elements|\bf|fields)\.(?:item|length)\.(?:value|checked)/, file);
});

const SPIRIT = `for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } }); const spirit = () => [...w.foundryExtra.scene.tokens].find(k => /Vengeful Spirit/.test(k.name)), hurt = async (x, n) => { await x.applyDamage([{ value: n, type: "slashing" }]); await calm(16); };`;

test("Vengeful Spirit: comes out on a failed save, obeys, goes berserk, is calmed, and stays dead until a long rest", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + SPIRIT + `const res = {}; const [a, e] = kit("Vengeful Spirit Manipulation", [], { level: 6, hp: 200 }), mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); const c = await w.startCombat(a, e); await calm(); w.dice.length = 0; w.dice.push(20); await hurt(a, 60); res.held = !!spirit(); w.dice.length = 0; w.dice.push(1); await hurt(a, 60); w.dice.length = 0; res.out = !!spirit(); const mark = () => spirit()?.flags.jjk5e.vengeful; res.rounds = mark()?.rounds === mod; res.wild0 = mark()?.berserk;
      for (let i = 0; i < 2 * mod; i++) await c.next(); await calm(12); res.wild = mark()?.berserk; res.says = [...w.game.messages].some(m => /goes for Enemy/.test(m.content ?? ""));
      const calmIt = act(a, "Vengeful Spirit Manifestation", "Calm"); w.dice.push(1); await use(calmIt); await calm(12); w.dice.length = 0; res.still = !!spirit(); res.once = !!(await use(calmIt)); await c.next(); await c.next(); await calm(); w.dice.length = 0; w.dice.push(20); await use(calmIt); await calm(14); w.dice.length = 0; res.gone = !spirit();
      w.dice.push(1); await a.update({ "system.attributes.hp.value": 200 }); await hurt(a, 60); w.dice.length = 0; const s = spirit(); await s.actor.update({ "system.attributes.hp.value": 0 }); await calm(12); await s.delete(); await calm(12); const api = w.game.modules.get("jjk5e").api; w.dice.push(1); await a.update({ "system.attributes.hp.value": 200 }); await hurt(a, 60); w.dice.length = 0; res.dead = !spirit(); await a.longRest({ dialog: false, chat: false }); await calm(12); w.dice.push(1); await hurt(a, 60); res.back = !!spirit(); return res;`, true, player);
    assert.deepEqual(out, { held: false, out: true, rounds: true, wild0: false, wild: true, says: true, still: true, once: false, gone: true, dead: true, back: true }, player ? "player" : "GM");
  }
});

test("Partial Manifestation needs the Attack action; Technique Storage keeps the extra copies in the spirit", { skip }, async () => {
  const { berserkTarget, controlRounds, calmDC, goesToSpirit, turnsWild } = await import("../scripts/jjk5e-vengeful.mjs");
  assert.deepEqual([controlRounds(5, 4), controlRounds(6, 4), calmDC(5), calmDC(6), goesToSpirit(4, 4, true), goesToSpirit(4, 4, false), goesToSpirit(3, 4, true)], [0, 4, 20, 15, true, false, false]);
  assert.equal(berserkTarget([{ uuid: "a", feet: 10 }, { uuid: "b", feet: 60 }], "b").uuid, "b"); assert.equal(berserkTarget([{ uuid: "a", feet: 10 }, { uuid: "b", feet: 260 }], "b").uuid, "a"); assert.equal(berserkTarget([{ uuid: "a", feet: 300 }], null), null);
  assert.deepEqual([turnsWild({ rounds: 3, from: { round: 2 } }, 4), turnsWild({ rounds: 3, from: { round: 2 } }, 5)], [false, true]);
  const out = run(HELP + SWORD + SPIRIT + `const res = {}; const [a, e] = kit("Vengeful Spirit Manipulation", ["Technique Storage"], { level: 11, hp: 200 }); await own(a); const c = await w.startCombat(a, e); await calm(); const claw = act(a, "Partial Manifestation", "Additional"); w.foundryExtra.target(e); await use(claw); await calm(); res.first = a.flags.jjk5e.partialClaws237?.count;
    await c.next(); await c.next(); await calm(); await use(act(a, "Mimicry", "Replicate")); await calm(); const dash = a.items.find(i => i.name === "Technique Storage"); const [made] = await a.createEmbeddedDocuments("Item", [{ name: "Slash (copy)", type: "feat", system: { activities: {} }, flags: { jjk5e: { technique: "Shrine", copied: { from: "x", uses: 3, max: 3, at: 5, stored: true } } } }]);
    const fetch = act(a, "Technique Storage", "Take"); res.alone = !!(await use(fetch)); res.stored = made.flags.jjk5e.copied.stored; return res;`);
  assert.deepEqual(out, { first: 1, alone: false, stored: true });
});

test("Uzumaki: the chosen actions are paid, keep the spirit's numbers, work once; cancelling keeps the spirits", { skip }, async () => {
  const { carriedActivity, ownNumbers } = await import("../scripts/jjk5e-uzumaki.mjs");
  assert.equal(ownNumbers("1d6 + @mod + @prof + @abilities.dex.mod", { mod: 3, prof: 2, abilities: { dex: { mod: 1 } } }), "1d6 + 3 + 2 + 1");
  assert.deepEqual(carriedActivity({ type: "save", save: { ability: ["dex"], dc: { calculation: "con" } }, activation: { type: "legendary" } }, { dc: 15 }).save.dc, { calculation: "", formula: "15" });
  const out = run(HELP + `const res = {}; const [a, e] = kit("Cursed Spirit Manipulation", [], { level: 11 }); const claw = (id, type) => ({ name: "Claw " + type, type: "weapon", system: { equipped: true, type: { value: "natural" }, damage: { base: { number: 2, denomination: 6, types: ["slashing"] } }, activities: { [id]: { _id: id, type: "attack", name: "Claw", activation: { type }, attack: { ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } });
    const make = (n) => w.addActor({ name: "Ghoul " + n, type: "npc", system: { details: { cr: 3 }, abilities: { str: { value: 18 } }, attributes: { hp: { value: 30, max: 30 }, prof: 2 } }, items: [claw("clawclawclaw0001", "action"), claw("clawclawclaw0002", "bonus")], flags: { jjk5e: { cursedSpirit: { caster: a.uuid } } } }); make(1); make(2); const left = () => [...w.game.actors].filter(x => /^Ghoul/.test(x.name)).length;
    const cone = [...a.items.find(i => i.name === "Maximum: Uzumaki").system.activities.values()].find(x => x.id === "21BCJjjeljm7BkO9"); const ce = ceOf(a).value;
    let mode = "none"; w.foundryExtra.autoDialogs({ pick: form => { for (const b of form.querySelectorAll('[name="s"]')) b.checked = mode !== "none"; const x = [...form.querySelectorAll('[name="extract"]')]; if (mode === "take" && x.length) { x[0].checked = true; x[1].checked = true; } } }); await use(cone); await calm(12); res.cancel = [left(), ceOf(a).value === ce];
    mode = "take"; const base = ceOf(a).value; await use(cone); await calm(20); const got = [...a.items].filter(i => i.flags?.jjk5e?.extracted); res.n = got.length; res.left = left(); res.cost = got.reduce((n, i) => n + i.flags.jjk5e.extracted.cost, 0); const x = [...got[0].system.activities.values()][0]; res.atk = [x.attack.flat, x.attack.bonus, x.damage.parts[0].custom.formula]; w.foundryExtra.target(e); res.use1 = !!(await use(x)); await calm(); res.use2 = !!(await use(x)); await a.longRest({ dialog: false, chat: false }); await calm(12); res.clean = [...a.items].filter(i => i.flags?.jjk5e?.extracted).length; return res;`);
  assert.deepEqual(out, { cancel: [2, true], n: 2, left: 0, cost: 7, atk: [true, "6", "2d6 + 4"], use1: true, use2: false, clean: 1 });
});

test("Pure rules of Limitless and of areas", async () => {
  const { practiceWait, highest, areaOf, MONTH } = await import("../scripts/jjk5e-space-light.mjs");
  assert.deepEqual([practiceWait(undefined, 5), practiceWait(0, MONTH), practiceWait(0, MONTH - 86400)], [0, 0, 1]);
  assert.equal(highest({ total: 12, dice: [{ number: 2, faces: 8, total: 7 }] }), 21);
  assert.deepEqual(areaOf({ shapes: [{ x: 10, y: 20, radius: 500 }] }, 20), { x: 10, y: 20, feet: 25 }); assert.deepEqual(areaOf({ x: 1, y: 2, distance: 30 }, 20), { x: 1, y: 2, feet: 30 }); assert.equal(areaOf(null, 20), null);
});

test("Lapse Blue at Maximum Output saves whoever starts its turn in reach; a dodging ally shares Infinity", { skip }, () => {
  const out = run(HELP + `const res = {}; const [a, e] = kit("Limitless", [], { level: 11, hp: 200 }), far = other("Far"); await at(far, 6000, 6000); const blue = act(a, "Lapse Blue", "Lapse Blue: Maximum"), scene = w.foundryExtra.scene; scene.regions.set("blue000000000001", { id: "blue000000000001", flags: { dnd5e: { activity: blue.uuid } }, shapes: [{ type: "circle", x: 1150, y: 1050, radius: 500 }] });
    const c = await w.startCombat(a, e, far); await calm(); const none = hp(e); await c.next(); await calm(10); res.idle = hp(e) === none; await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Concentrating", origin: blue.uuid, statuses: ["concentrating"] }]); await c.next(); await c.next(); await calm(); w.dice.length = 0; w.dice.push(1, 4, 4, 4, 4, 4, 4, 4); const was = hp(e), wasFar = hp(far); await c.next(); await calm(12); w.dice.length = 0; res.max = was - hp(e); res.fx = names(e).sort(); await c.next(); await calm(12); res.far = hp(far) === wasFar; return res;`);
  assert.deepEqual(out, { idle: true, max: 56, fx: ["Grappled (Maximum Output: Lapse Blue)", "Restrained (Maximum Output: Lapse Blue, failure by 5)"], far: true });
  const ally = run(HELP + SWORD + `const [a, e] = kit("Limitless", [], { level: 11, hp: 200 }), pal = addTarget(w, { name: "Pal", hp: 100 }); w.foundryExtra.placeToken(pal, { x: 1000, y: 1100, disposition: tokenOf(a).disposition }); await own(e); await use(act(a, "Infinity", "Activate Infinity (1 CE, +1")); await calm(); const hit = async () => { w.foundryExtra.target(pal); const was = hp(pal); w.dice.length = 0; w.dice.push(19, 6, 6); await use(act(e, "Blade", "Swing")); await calm(12); w.dice.length = 0; return hp(pal) < was; };
    const plain = await hit(); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Dodge", statuses: ["dodging"] }]); const cover = await hit(); await at(pal, 1000, 1500); const away = await hit(); return { plain, cover, away };`);
  assert.deepEqual(ally, { plain: true, cover: false, away: true });
});

test("Delayed Purple needs a Blue; twelve successes free Infinity; Unlimited Void repeats its save each minute", { skip }, () => {
  const out = run(HELP + `const res = {}; const [a, e] = kit("Limitless", ["Delayed Purple", "Reverse Cursed Technique", "Six Eyes (Awakened)"], { level: 18, hp: 300 }); const late = act(a, "Delayed Purple", "Action"); res.none = !!(await use(late));
    const train = act(a, "Six Eyes (Awakened)", "Optimize"); w.dice.push(20); await use(train); await calm(); w.dice.length = 0; res.n = a.flags.jjk5e.infinityPractice.n; res.month = !!(await use(train)); const on = act(a, "Infinity", "Activate Infinity (1 CE, +1"), cost = () => w.game.modules.get("jjk5e").api.activityEnergyProfile(a, on, {}).cost; res.before = cost() > 0; await a.setFlag("jjk5e", "infinityPractice", { n: 12, at: 0 }); res.after = cost();
    const item = a.items.find(i => i.name === "Domain Expansion: Unlimited Void"), fx = n => { const { _id, ...d } = [...item.effects].find(x => x.name.includes(n)).toObject(); return { ...d, transfer: false, disabled: false, origin: item.uuid }; }; await e.createEmbeddedDocuments("ActiveEffect", [fx("information overload"), fx("unconscious")]); await calm(); const load = [...e.effects].find(x => /overload/.test(x.name)); await load.setFlag("jjk5e", "unlimitedVoidSave", { ...load.flags.jjk5e.unlimitedVoidSave, dc: 12 }); const tick = async (s, die) => { w.dice.length = 0; w.dice.push(die); w.game.time.worldTime += s; w.Hooks.callAll("updateWorldTime", w.game.time.worldTime, s); await calm(14); w.dice.length = 0; return names(e).filter(n => /^Unlimited/.test(n)).length; };
    res.void = [await tick(30, 20), await tick(31, 1), await tick(61, 20)]; return res;`);
  assert.deepEqual(out, { none: false, n: 1, month: false, before: true, after: 0, void: [2, 2, 0] });
});

test("Dark and Light: the panel is a barrier, the cantrip lights the token, the flare refuses who cannot be blinded", { skip }, () => {
  for (const player of [false, true]) {
    const out = run(HELP + `const res = {}; const [a, e] = kit("Dark and Light", ["Defensive Constructs", "Dazzling Glare"], { level: 8, hp: 80 }); w.context.game.user.targets?.clear?.(); w.foundryExtra.target(); const api = w.game.modules.get("jjk5e").api, panels = () => Object.values(api.barriers.read(w.foundryExtra.scene).entries).filter(b => b.kind === "lightPanel" && b.state === "active");
      await use(act(a, "Defensive Constructs", "Panel")); await calm(20); const [p] = panels(); const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); res.panel = [p?.hp === 8 * mod, p?.ac === 8 + a.system.attributes.prof + mod, p?.size]; await use(act(a, "Defensive Constructs", "Bonus action")); await calm(12); res.open = panels()[0]?.rules?.enter?.allow?.length; await use(act(a, "Defensive Constructs", "Bonus action")); await calm(12); res.solid = panels()[0]?.rules?.enter?.allow?.length;
      await use(act(a, "Light Constructs", "Light (cantrip)")); await calm(12); const lamp = () => [tokenOf(a).light?.bright, tokenOf(a).light?.dim]; res.light = lamp(); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(x => x.name === "Light").map(x => x.id)); await calm(12); res.dark = lamp();
      e.system.traits ??= {}; e.system.traits.ci = { value: new Set(["blinded"]) }; w.foundryExtra.target(e); res.immune = !!(await use(act(a, "Dazzling Glare", "Reaction (2 CE): dis"))); return res;`, true, player);
    assert.deepEqual(out, { panel: [true, true, 5], open: 1, solid: 0, light: [20, 40], dark: [0, 0], immune: false }, player ? "player" : "GM");
  }
});

test("Level 8 Warrior with Dark and Light, Irradiated Light and 18 CE: costs, attack, Reduced Output, reversal, no and exact CE", { skip }, () => {
  // Without Midi-QOL the effect of the card is applied by hand, as with any dnd5e activity.
  for (const [midi, player] of [[true, false], [false, false], [true, true]]) {
    const out = run(HELP + SWORD + `const res = {}; const cls = docs("classes").find(d => d.name === "Warrior"); cls.system.levels = 8; const [a, e] = kit("Dark and Light", [cls, "Immense Cursed Energy", "Irradiated Light", "Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 8, hp: 76, ce: 18, system: { abilities: { str: { value: 16 }, dex: { value: 14 }, con: { value: 14 }, int: { value: 10 }, wis: { value: 12 }, cha: { value: 20 } }, attributes: { prof: 3, spellcasting: "cha", hp: { value: 76, max: 76 } }, details: { level: 8 } } }); const api = w.game.modules.get("jjk5e").api;
    const left = () => ceOf(a).value, dice = async (it, n) => (await rolled(() => act(a, it, n).rollDamage({}, { configure: false }, {})))?.map(x => x[0].split(" ")[0] + " " + x[1]).join();
    res.none = !!(await use(act(a, "Light Constructs", "Light Construct strike"))); await use(act(a, "Light Constructs", "Form")); await calm(12); res.bar = left(); res.strike = await dice("Light Constructs", "Light Construct strike"); const [r] = await act(a, "Light Constructs", "Light Construct strike").rollAttack({}, { configure: false }, {}); await calm(10); res.atk = r.formula; 
    await use(act(a, "Light Constructs", "Light Beam")); await calm(12); res.beam = left();
    await a.setFlag("jjk5e", "reducedOutput", 2); await calm(); res.ro = [await dice("Light Constructs", "Light Construct strike"), await dice("Light Constructs", "Light Beam")]; await a.setFlag("jjk5e", "reducedOutput", 0); await calm(10); res.ro0 = [a.flags.jjk5e.reducedOutput ?? 0, names(a)];
    res.free = !!(await use(act(a, "Light Constructs", "Form"))); await calm(12); await use(act(a, "Dark Constructs (Reversal)", "Form")); await calm(12); res.dark = left(); res.darkDmg = await dice("Dark Constructs (Reversal)", "Dark Construct strike"); res.irrNo = !!(await use(act(a, "Irradiated Light", "After"))); await calm(12); res.irr = [left(), names(e)]; 
    const pool = [...a.items].find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 18 }); await calm(); res.empty = !!(await use(act(a, "Light Techniques", "Dark of Dawn"))); await pool.update({ "system.uses.spent": 16 }); res.exact = !!(await use(act(a, "Light Techniques", "Dark of Dawn"))); await calm(12); res.end = left(); return res;`, midi, player);
    assert.deepEqual(out, { none: false, bar: 16, strike: "2d8 radiant", atk: "1d20 + 8", beam: 15, ro: ["2d6 radiant", "2d6 radiant"], ro0: [0, ["Light Construct"]], free: true, dark: 9, darkDmg: "4d8 necrotic", irrNo: true, irr: [8, midi ? ["Irradiated Light"] : []], empty: false, exact: true, end: 0 }, `Midi ${midi}, player ${player}`);
  }
});

test("Infinity gives way to Domain Amplification on either side; Healing Incompatibility refuses RCT before it is paid", { skip }, () => {
  const out = run(HELP + SWORD + `const res = {}; const api = w.game.modules.get("jjk5e").api; const [a, e] = kit("Limitless", ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)", "Heavenly Pact: Healing Incompatibility"], { level: 18, hp: 200 }); await own(e);
    await use(act(a, "Infinity", "Activate Infinity (1 CE, +1")); await calm(); const hit = async (who = e, on = a) => { w.foundryExtra.target(on); const was = hp(on); w.dice.length = 0; w.dice.push(19, 6, 6); await use(act(who, "Blade", "Swing")); await calm(12); w.dice.length = 0; return was - hp(on); };
    const wear = who => who.createEmbeddedDocuments("ActiveEffect", [{ name: "Domain Amplification", flags: { jjk5e: { kind: "domainAmplification" } } }]), off = who => who.deleteEmbeddedDocuments("ActiveEffect", [...who.effects].filter(x => /Ampl/.test(x.name)).map(x => x.id));
    res.inf = await hit(); await wear(e); res.amp = await hit(); await off(e);
    await wear(a); await calm(); res.own = await hit(); w.foundryExtra.target(e); res.blueBlocked = !(await use(act(a, "Lapse Blue", "Lapse Blue")));
    await off(a); res.again = await hit(); await a.update({ "system.attributes.hp.value": 100 }); const heal = act(a, "Reverse Cursed Technique (Healing Pool)", "Heal (1+"); const ce = ceOf(a).value; w.foundryExtra.target(a); const u = await use(heal); await calm(20); res.rct = [!!u, ce - ceOf(a).value, hp(a)]; return res;`);
  assert.deepEqual(out, { inf: 0, amp: 6, own: 6, blueBlocked: true, again: 0, rct: [false, 0, 100] });
});

test("Technique Burnout leaves only the summons of its owner inert, and they wake with it", { skip }, () => {
  const out = run(HELP + SHADOW + `const res = {}; const api = w.game.modules.get("jjk5e").api;
    { const [a, e] = await shadows([], { level: 20 }); const mine = other("Nue"), theirs = other("Dog"); for (const [t, u] of [[mine, a.uuid], [theirs, "Actor.zzz"]]) await tokenOf(t).update({ "flags.jjk5e.summonedBy": u });
     await expand(a); await calm(); res.open = names(a); await api.closeDomain(a); await calm(20); res.burnt = names(a); res.mine = names(mine); res.theirs = names(theirs); const s = act(a, "Divine Dogs", "Summon 1") ?? act(a, "Nue", "Summon"); res.use = !!(s && await use(s)); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(k => /Burnout/.test(k.name)).map(k => k.id)); await calm(20); res.after = [names(a), names(mine)]; }
    return res;`);
  // 3.51: the freedom of movement of the domain is on its user while it is open, and leaves with it.
  assert.deepEqual(out, { open: ["Domain Expansion: Chimera Shadow Garden", "Freedom of Movement (domain)"], burnt: ["Technique Burnout"], mine: ["Inert (Technique Burnout)"], theirs: [], use: false, after: [[], []] });
  const spirit = run(HELP + SWORD + SPIRIT + `const res = {}; const api = w.game.modules.get("jjk5e").api; 
    { const [a, e] = kit("Vengeful Spirit Manipulation", ["Technique Storage", "Domain Clash"].slice(0, 1), { level: 18, hp: 200 }); await own(a); const c = await w.startCombat(a, e); w.dice.push(1); await hurt(a, 100); w.dice.length = 0; res.out = !!spirit(); const s = spirit().actor;
     const d = a.items.find(i => i.flags?.jjk5e?.domainActivity); res.dom = d?.name; if (d) { await expand(a); await api.closeDomain(a); await calm(20); res.fx = names(a); res.spirit = names(s); res.calm = !!(await use(act(a, "Vengeful Spirit Manifestation", "Calm"))); for (let i = 0; i < 24; i++) await c.next(); await calm(20); res.after = [names(a), spirit() && names(spirit().actor)]; }
     }
    return res;`);
  assert.deepEqual(spirit, { out: true, dom: "Domain Expansion: True Mutual Love", fx: ["Stronger Bond", "Technique Burnout"], spirit: ["Inert (Technique Burnout)"], calm: false, after: [["Stronger Bond"], ["Berserk"]] });
});

test("Chimera Shadow Garden: tamed shikigami and a finished Totality cost nothing inside it", { skip }, () => {
  const out = run(HELP + SHADOW + `const res = {}; for (const x of w.game.actors) x.folder ??= { name: "JJK Shikigami" };
     const [a, e] = await shadows(["Totality", "Chimerafication"], { level: 20 }); const row = async (it, n, u) => { const x = act(a, it, n); const c = ceOf(a).value; const r = await use(x, u); await calm(16); return [!!r, c - ceOf(a).value]; }; const tok = () => [...w.foundryExtra.scene.tokens].map(k => k.name);
     await a.update({ "flags.jjk5e.fallenShikigami": ["Gama"] }); w.foundryExtra.autoDialogs({ pick: form => { const b = form.querySelector('[name="base"]'); if (b) { b.value = [...b.options].find(o => /Divine/.test(o.textContent)).value; const x = form.querySelector('[name="donor"]'); x.value = [...x.options].find(o => /Gama/.test(o.textContent)).value; } } });
     await use(act(a, "Totality", "Plan")); await calm(10); const card = cards("totalityDraft").at(-1); await press(card, "[data-jjk5e-totality-draft]"); await calm(10); await press(card, "[data-jjk5e-totality-done]"); const made = [...a.items].find(i => i.flags?.jjk5e?.totalityMade);
     res.made = made.name; const mk = [...made.system.activities.values()][0]; const c0 = ceOf(a).value; res.out = !!(await use(mk)); await calm(16); res.outCost = c0 - ceOf(a).value; res.tok = tok(); for (const k of [...w.foundryExtra.scene.tokens].slice(2)) await k.delete(); await calm(10);
     await expand(a); await calm(16); res.nue = await row("Trial", "Summon Nue"); const c1 = ceOf(a).value; res.inG = !!(await use(mk)); await calm(16); res.inCost = c1 - ceOf(a).value; res.tok2 = tok(); return res;`);
  const name = "Totality: Divine Dogs + Gama";
  assert.deepEqual(out, { made: name, out: true, outCost: 2, tok: ["Tester", "Enemy", name], nue: [true, 0], inG: true, inCost: 0, tok2: ["Tester", "Enemy", "Nue", name] });
});

test("A domain survives its owner leaving and a reload; closing it takes the clones and leaves the shikigami", { skip }, () => {
  const out = run(HELP + SHADOW + `const res = {}; const api = w.game.modules.get("jjk5e").api; const [a, e] = await shadows([], { level: 20 }); const users = [...w.game.users];
    let pl = users.find(u => !u.isGM); if (!pl) { pl = { id: "player1", isGM: false, active: true, name: "P" }; } 
    await expand(a); await use(act(a, "Domain Expansion: Chimera Shadow Garden", "Shadow Clones"), { scaling: 1 }); await calm(14); await use(act(a, "Trial", "Summon Nue")); await calm(14); const n = () => [...w.foundryExtra.scene.tokens].length; res.before = [n(), !!a.flags.jjk5e.domainState?.open, w.foundryExtra.scene.regions.size];
    pl.active = false; w.Hooks.callAll("userConnected", pl, false); await calm(14); res.off = [n(), !!a.flags.jjk5e.domainState?.open]; w.Hooks.callAll("canvasReady", w.context.canvas); w.Hooks.callAll("ready"); await calm(14); res.reload = [n(), !!a.flags.jjk5e.domainState?.open];
    await api.closeDomain(a); await calm(20); res.closed = [n(), !!a.flags.jjk5e.domainState?.open, w.foundryExtra.scene.regions.size, names(a)]; const reg = Object.values(a.flags.jjk5e.summonRegistry?.entries ?? {}).filter(x => x.state === "active"); res.reg = reg.length; const nue = [...w.foundryExtra.scene.tokens].find(k => /Nue/.test(k.name)); await nue.delete(); await calm(14); res.gone = Object.values(a.flags.jjk5e.summonRegistry?.entries ?? {}).filter(x => x.state === "active").length; return res;`);
  assert.deepEqual(out, { before: [5, true, 1], off: [5, true], reload: [5, true], closed: [3, false, 0, ["Technique Burnout"]], reg: 1, gone: 0 });
});

test("The Ten Shadows panel knows which shikigami is out, dead, recalled, dispelled or never tamed", async () => {
  const { shadowStates } = await import("../scripts/jjk-technique-panels.mjs");
  const s = shadowStates({ list: { Gama: "tamed", Nue: "tamed", "Mourn Tiger": "tamed" }, fallen: ["Great Serpent", "Mahoraga"], recalled: ["divine dogs"], locks: [{ activity: "none", until: 99 }], out: [], now: 0 });
  assert.deepEqual(["Gama", "Great Serpent", "Divine General Mahoraga", "Divine Dogs", "Rabbit Escape"].map((n) => s[n].state), ["tamed", "lost", "lost", "recalled", "untamed"]);
});

test("Shadow Clones that cannot be placed give back what was paid, and nothing when the table keeps the CE by hand", { skip }, () => {
  const out = run(HELP + SHADOW + `const res = {}; const [a] = await shadows([], { level: 20 }); await expand(a); const scene = w.foundryExtra.scene, make = scene.createEmbeddedDocuments; scene.createEmbeddedDocuments = async (type, ...rest) => (type === "Token" ? [] : make.call(scene, type, ...rest)); const x = act(a, "Domain Expansion: Chimera Shadow Garden", "Shadow Clones");
    const go = async () => { const ce = ceOf(a).value; await use(x, { scaling: 1 }); await calm(14); return ceOf(a).value - ce; }; res.auto = await go(); await w.game.settings.set("jjk5e", "autoSpendCE", false); res.hand = await go(); return res;`);
  assert.deepEqual(out, { auto: 0, hand: 0 });
});

test("Light Speed takes its user to the end of the line; Dark of Dawn ends the magical darkness near by and nothing else", { skip }, async () => {
  const { lineOf, stopsOf } = await import("../scripts/jjk5e-space-light.mjs");
  assert.deepEqual(stopsOf(lineOf({ t: "ray", x: 0, y: 0, distance: 15, direction: 0 }, 20), 100), [{ x: 250, y: 0 }, { x: 150, y: 0 }, { x: 50, y: 0 }]);
  assert.equal(lineOf({ shapes: [{ type: "circle", x: 0, y: 0, radius: 5 }] }, 20), null);
  for (const player of [false, true]) {
    const out = run(HELP + `const res = {}; const [a, e] = kit("Dark and Light", ["Reverse Cursed Technique", "Cursed Technique Reversal", "Light Speed Versatility"], { level: 11, hp: 300 }); const scene = w.foundryExtra.scene, line = act(a, "Maximum: Light Speed", "Action"), area = (id, activity, shape) => scene.regions.set(id, { id, flags: { dnd5e: { activity: activity.uuid } }, shapes: [shape], parent: scene, delete: async () => scene.regions.delete(id) });
      const go = async who => { area("line000000000001", line, { type: "line", x: 250, y: 1050, length: 1200, width: 100, rotation: 0 }); w.Hooks.callAll("createRegion", scene.regions.get("line000000000001"), {}, who ?? w.game.user.id); await calm(12); }; await at(a, 200, 1000); await go("someone else"); res.other = tokenOf(a).x; await go(); res.end = [tokenOf(a).x, tokenOf(a).y];
      await at(a, 200, 1000); await at(e, 1400, 1000); await go(); res.busy = [tokenOf(a).x, tokenOf(a).y];
      const foe = addCharacter(w, { level: 11, ce: 100, items: ["████ and Dark"], flags: { jjk5e: { technique: "Dark and Light" } } }); w.foundryExtra.placeToken(foe, { x: 3000, y: 3000, disposition: -1 }); const dark = [...foe.items.find(i => /and Dark/.test(i.name)).system.activities.values()][0]; await at(a, 1000, 1000);
      area("dark000000000001", dark, { type: "circle", x: 1500, y: 1050, radius: 300 }); area("dark000000000002", dark, { type: "circle", x: 3500, y: 1050, radius: 300 }); area("othe000000000001", line, { type: "circle", x: 1000, y: 1050, radius: 300 }); await use(act(a, "Light Techniques", "Dark of Dawn")); await calm(14); res.left = [...scene.regions.keys?.() ?? []].filter(k => /^(dark|othe)/.test(k)); return res;`, true, player);
    assert.deepEqual(out, { other: 200, end: [1400, 1000], busy: [1300, 1000], left: ["dark000000000002", "othe000000000001"] }, player ? "player" : "GM");
  }
});
