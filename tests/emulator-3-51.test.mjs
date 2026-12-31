// 3.51: what a domain does while it is open, and the small print of the techniques, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { stepDice, wholeSteps, standingFor } from "../scripts/jjk5e-standing.mjs";
import { endsBy, spentAfterTemp, sameDice, quicker } from "../scripts/jjk5e-details.mjs";
import { extraReactionsOf, EXTRA_REACTIONS } from "../scripts/jjk5e-limit-rules.mjs";
import { saveEdges } from "../scripts/jjk5e-save-edges.mjs";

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

/** Closes a domain, and an ally with a technique but without a domain of its own. */
const MORE = `const close = async x => { await w.game.modules.get("jjk5e").api.closeDomain(x); await calm(20); }, dom = x => x.items.find(i => i.flags?.jjk5e?.domainActivity), pulse = async (x, name) => { await use([...dom(x).system.activities.values()].find(y => y.name.startsWith(name))); await calm(20); };
  const ally = (technique = "Disaster Storms") => { const b = addCharacter(w, { ce: 50, name: "Ally", items: docs("techniques").filter(d => d.flags?.jjk5e?.technique === technique && !/^Domain/.test(d.name)), flags: { jjk5e: { technique } } }); w.foundryExtra.placeToken(b, { x: 1000, y: 900 }); return b; };
  const dice = (...n) => { w.dice.length = 0; w.dice.push(...n); };\n`;
const go = (body, midi = true, player = false) => run(HELP + SWORD + MORE + body, midi, player);

test("Pure rules of standing domains and small print", () => {
  assert.deepEqual([stepDice("2d10", 3), wholeSteps(3, 14, 5), wholeSteps(0, 4, 5)], ["6d10", { n: 3, left: 2 }, { n: 0, left: 4 }]);
  const rules = { self: ["a"], others: ["b"], foes: ["c"], allies: ["d"] };
  assert.deepEqual([standingFor(rules, { self: true }), standingFor(rules, { ally: true }), standingFor(rules)], [["a"], ["b", "d"], ["b", "c"]]);
  assert.deepEqual([endsBy(new Set(["stunned"]), ["incapacitated"]), endsBy(new Set(["prone"]), ["poisoned", "incapacitated"])], [true, false], "whoever is stunned is incapacitated");
  // 11 of temporary energy: spending 4 of it costs nothing; spending 15 leaves 4 of your own spent.
  assert.deepEqual([spentAfterTemp(4, { n: 11, spent: 0 }), spentAfterTemp(15, { n: 11, spent: 0 }), spentAfterTemp(2, { n: 5, spent: 6 })], [0, 4, 2]);
  assert.deepEqual([sameDice(["2d10 + 3"], 2), sameDice(["5"], 2), sameDice(["1d8"], 0)], ["2d10", null, null]);
  assert.deepEqual([quicker("action", true), ...["special", "action", "bonus", "reaction"].map((type) => quicker(type))], ["action", "special", "bonus", "reaction", "reaction"]);
  const rule = EXTRA_REACTIONS.find((r) => r.feature === "Quick Inversion"), at = (level, prof) => extraReactionsOf(rule, { system: { attributes: { prof }, details: { level } } });
  assert.deepEqual([at(11, 4), at(17, 6), at(18, 6), extraReactionsOf(EXTRA_REACTIONS[0], {})], [2, 3, 6, 2]);
  const thin = { name: "Thin Ice Breaker", flags: { jjk5e: { technique: "Sky Manipulation", saveHarder: { x: { flying: true } } } } }, saver = { uuid: "s", system: {}, items: [], effects: [] };
  assert.deepEqual([true, false].map((flying) => saveEdges({ saver, source: { uuid: "c", system: {}, effects: [], items: [] }, item: thin, activityId: "x", flying }, () => ({})).disadvantage.length), [1, 0]);
});

test("A domain keeps its effects on whoever is inside, and takes them away", { skip }, () => {
  for (const player of [false, true]) {
    const out = go(`const [a, e] = kit("Starlight Symphony"); await expand(a); const r = [names(e)]; await at(e, 9000, 9000); await calm(20); r.push(names(e)); await at(e, 1100, 1000); await calm(20); r.push(names(e)); await close(a); r.push(names(e)); return r;`, true, player);
    assert.deepEqual(out, [["Blinded (Heaven and Earth)"], [], ["Blinded (Heaven and Earth)"], []]);
  }
  const mine = (technique) => go(`const [a, e] = kit("${technique}"); await expand(a); const open = names(a).length; await close(a); return [open, names(a).filter(n => n !== "Technique Burnout")];`);
  for (const technique of ["Ratio", "Prayer Song", "Cursed Circuitry", "Dark and Light", "Auspicious Beast Summon", "Ten Shadows"]) assert.deepEqual(mine(technique), [2, []], technique);
});

test("Allies in the Hallowed Zone: bonus damage and temporary cursed energy, spent first", { skip }, () => {
  for (const player of [false, true]) {
    const out = go(`const [a, e] = kit("Solo Forbidden Zone"); const b = ally(); await expand(a); await calm(20); const r = [names(b), ceOf(b).max]; w.foundryExtra.target(e); r.push(await rolled(() => act(b, "Lightning", "Action").rollDamage({}, { configure: false }, {})));
await b.items.find(i => i.flags?.jjk5e?.cePool).update({ "system.uses.spent": 2 }); await calm(); await close(a); return [...r, names(b), ceOf(b)];`, true, player);
    assert.deepEqual(out, [["Hallowed Zone"], 61, [["8d6 + 55", "lightning"]], [], { value: 50, max: 50 }]);
  }
  const ritual = go(`const [a, e] = kit("Solo Forbidden Zone"); const b = ally(); w.foundryExtra.target(b); await use(act(a, "Ritual Dance", "Ritual Zone"), { scaling: 4 }); await calm(20); return [changes(b, "Ritual Zone")["flags.jjk5e.fx.techniqueBonus"], ceOf(b)];`);
  assert.deepEqual(ritual, ["5 * 5", { value: 55, max: 55 }]);
});

test("Domains that punish moving, acting, flying or their own end", { skip }, () => {
  for (const [midi, player] of [[true, false], [true, true], [false, false]]) {
    const womb = go(`const [a, e] = kit("Projection Sorcery"); await expand(a); const h = hp(e); await at(e, 1200, 1000); await calm(20); const one = h - hp(e); await at(e, 1300, 1000); await calm(20); return [one > 7, h - hp(e) === one];`, midi, player);
    assert.deepEqual(womb, [true, true], "once per turn for moving");
    const strand = go(`const [a, e] = kit("Hair Manipulation"); await expand(a); const h = hp(e); await at(e, 1300, 1000); await calm(20); return h - hp(e);`, midi, player);
    assert.ok(strand >= 4 && strand <= 40, `two steps of 2d10: ${strand}`);
    const sky = go(`const [a, e] = kit("Dragon Vein"); await expand(a); const h = hp(e); await tokenOf(e).update({ elevation: 20 }); await calm(20); return [h - hp(e) >= 5, tokenOf(e).elevation];`, midi, player);
    assert.deepEqual(sky, [true, 0]);
    assert.equal(go(`const [a, e] = kit("Sky Manipulation"); await expand(a); const h = hp(e); await close(a); return h - hp(e);`, midi, player), 120);
  }
});

test("Senses, jokes, ground and marks of a domain at initiative 20", { skip }, () => {
  for (const player of [false, true]) {
    const senses = go(`const [a, e] = kit("Inverse"); await expand(a); dice(4); await pulse(a, "Initiative 20"); const r = [names(e)]; const c = await w.startCombat(e, a); dice(20); await c.next(); await calm(20); return [...r, names(e)];`, true, player);
    assert.deepEqual(senses, [["No sight"], []]);
    assert.ok(go(`const [a, e] = kit("Comedian"); await expand(a); const h = hp(e); dice(20, 1); await pulse(a, "Tell"); return h - hp(e);`, true, player) >= 8);
    const ground = go(`const [a, e] = kit("Cursed Transmutation"); await expand(a); await pulse(a, "Initiative 20: domain-wide Spikey"); let h = hp(e); await at(e, 1300, 1000); await calm(20); const r = [h - hp(e) >= 4]; await pulse(a, "Initiative 20: domain-wide Shifting"); r.push(names(e)); h = hp(e); await at(e, 1500, 1000); await calm(20); return [...r, h - hp(e)];`, true, player);
    assert.deepEqual(ground, [true, ["Shifting ground"], 0]);
    const stars = go(`const [a, e] = kit("Love Rendezvous"); await expand(a); await pulse(a, "Initiative 20: mark"); const n = names(e).length; await close(a); return [n, names(e)];`, true, player);
    assert.deepEqual(stars, [1, []]);
    const light = go(`const [a, e] = kit("Disaster Verdure"); await expand(a); const was = ceOf(a); await pulse(a, "Initiative 20"); const more = ceOf(a).max - was.max; const charmed = names(e); await close(a); return [more > 0 && more <= 4, charmed, ceOf(a).max === was.max, names(e)];`, true, player);
    assert.deepEqual(light, [true, ["Charmed (Flower Field)"], true, []]);
  }
});

test("Decay hurts at the start of its caster's turn, and Scarlet Rot poisons whoever fails", { skip }, () => {
  for (const player of [false, true]) {
    const out = go(`const [a, e] = kit("Rot"); dice(1); await use(act(a, "Rot Techniques", "Blood Spit")); await calm(20); const r = [names(e).includes("Poisoned (Scarlet Rot)")]; await use(act(a, "Decay", "Decay")); await calm(); const c = await w.startCombat(e, a), h = hp(e); await c.next(); await calm(20); const lost = h - hp(e);
return [...r, lost >= 4, changes(e, "Soul Damage (-" + lost + ")")["system.attributes.hp.tempmax"] === String(-lost), [...e.statuses].includes("poisoned")];`, true, player);
    assert.deepEqual(out, [true, true, true, true]);
  }
  assert.deepEqual(go(`const [a, e] = kit("Rot"); await expand(a); await pulse(a, "Choose whose"); const m = hp(a), h = hp(e); dice(20); await use(act(a, "Rot Techniques", "Corrosive")); await calm(20); return [m - hp(a), h - hp(e) > 5, names(e).includes("Decay")];`), [0, true, true]);
});

test("Critical Mark is primed by the first hit and spent by the second", { skip }, () => {
  for (const player of [false, true]) {
    const out = go(`const [a, e] = kit("Schrift X"); const s = await own(a), swing = [...s.system.activities.values()][0], state = () => [...e.effects].find(x => x.name === "Critical Mark")?.flags.jjk5e.critMark ?? null; let crit = null; w.Hooks.on("dnd5e.rollDamageV2", rs => { crit = !!rs[0].options?.isCritical; });
await use(act(a, "Cursed Mark", "Critical")); await calm(); const r = [state()]; dice(15); await use(swing); await calm(20); r.push(crit, state()); dice(15, 15); await use(swing); await calm(20); return [...r, crit, state()];`, true, player);
    assert.deepEqual(out, [true, false, "primed", true, null]);
  }
});

test("Auras, ice that goes with its owner, and checks to break free", { skip }, () => {
  for (const player of [false, true]) {
    const mantle = go(`const [a, e] = kit("Blazing Courage"); await own(a); await use(act(a, "Ignition", "Ignition — 3 CE")); await calm(); await use(act(a, "Mantle of Courage", "Mantle on")); await calm(); await at(e, 1900, 1000); let h = hp(e); dice(1); await at(e, 1200, 1000); await calm(20); const r = [h - hp(e) >= 3]; h = hp(e); const c = await w.startCombat(a, e); await c.next(); await calm(20); return [...r, h - hp(e) >= 1];`, true, player);
    assert.deepEqual(mantle, [true, true]);
    const resolve = go(`const [a, e] = kit("Blazing Courage"); await own(a); await use(act(a, "Freezing Resolve", "Freezing Resolve — 4 CE")); await calm(); await use(act(a, "Mantle of Resolve", "Mantle of ice")); await calm(); await at(e, 1900, 1000); const h = hp(e); dice(1); await at(e, 1200, 1000); await calm(20); return [h - hp(e) >= 8, names(e)];`, true, player);
    assert.deepEqual(resolve, [true, ["Frozen in place"]]);
    const ice = go(`const [a, e] = kit("Ice Formation"); dice(1); await use(act(a, "Ice Creation", "Ice cone")); await calm(20); const r = [changes(e, "Restrained (Ice Creation)")]; await a.toggleStatusEffect("poisoned", { active: true }); await calm(20); return [r[0]["system.attributes.exhaustion"], /saveDC=19/.test(r[0]["flags.midi-qol.OverTime"]), names(e)];`, true, player);
    assert.deepEqual(ice, ["1", true, []]);
    const solo = go(`const [a, e] = kit("Rockstar"); await use(act(a, "Maximum: Epic Solo", "Epic Solo")); await calm(); const save = [...a.items.find(i => i.name === "Sound Amplification").system.activities.values()].find(x => x.type === "save"); dice(1); await use(save); await calm(20); const r = [names(e).includes("Out of tune")]; const c = await w.startCombat(e, a), h = hp(e); await c.next(); await calm(20); return [...r, h - hp(e)];`, true, player);
    assert.deepEqual(solo, [true, 11]);
  }
  assert.deepEqual(go(`const [a, e] = kit("Earth Manipulation"); dice(1); await use(act(a, "Stone Arms", "Action (5")); await calm(); const c = await w.startCombat(a, e); await c.next(); await calm(20); const [card] = cards("breakFree"); const r = [names(e)]; dice(20); await press(card, "[data-jjk5e-break-free]"); return [...r, names(e)];`), [["Restrained (Stone Arms)"], []]);
  assert.deepEqual(go(`const [a, e] = kit("Esoteric Art"); dice(1); await use(act(a, "Sfumato", "Action")); await calm(); const c = await w.startCombat(a, e); for (let i = 0; i < 9; i++) { await c.next(); await calm(8); } const r = [names(e)]; for (let i = 0; i < 4; i++) { await c.next(); await calm(8); } return [...r, names(e), changes(e, "Sfumato")["system.attributes.movement.walk"]];`), [["Sfumato"], ["Sfumato", "Restrained (Sfumato)"], "-30"]);
});

test("Eyes that strain, a comedian that loses confidence and stolen abilities pushed further", { skip }, () => {
  for (const player of [false, true]) {
    const eyes = go(`const [a, e] = kit("Paralyzing Gaze", [], { level: 4 }), left = () => a.flags.jjk5e.techTrackers?.eyes?.value; dice(20); await use(act(a, "Immobilizing Eyes", "Action")); await calm(20); const r = [left()]; dice(1); await use(act(a, "Maximum: Paralyzing Gaze", "Action")); await calm(20); r.push(names(e).length); const c = await w.startCombat(e, a); dice(20); await c.next(); await calm(20); return [...r, names(e).length, r[0] - left()];`, true, player);
    assert.deepEqual(eyes.slice(1), [1, 0, 9], "10 for five points over the DC, and 1 back at the start of the turn");
    const comedy = go(`const [a, e] = kit("Comedian"), state = () => [...a.effects].filter(x => !/^Conc|Expertise|^Comedy$/.test(x.name)).map(x => [x.name, !!x.disabled]); await use(act(a, "Comedy", "Action")); await calm(); dice(1, 20); await use(act(a, "Comedy", "Somebody")); await calm(20); const r = [state()]; await use(act(a, "Comedy", "Gag dodge")); await calm(); r.push(state().length); const c = await w.startCombat(a, e); dice(20); await c.next(); await calm(20); return [...r, state(), a.system.skills.prf.value];`, true, player);
    assert.deepEqual(comedy, [[["Comedy (active)", true], ["Lost confidence", false]], 2, [["Comedy (active)", false]], 2]);
    const stolen = go(`const [a, e] = kit("Voracity"), source = docs("techniques").find(d => d.name === "Lightning"); await a.createEmbeddedDocuments("Item", [{ ...structuredClone(source), flags: { jjk5e: { ...source.flags.jjk5e, devouredCopy: true } } }]); const bolt = () => [...a.items.find(i => i.name === "Lightning").system.activities.values()].find(x => x.name.startsWith("Action")); let type = null; w.Hooks.on("dnd5e.postUseActivity", x => { type = x.activation.type; });
let c = ceOf(a).value; await use(act(a, "Digestion", "Efficiency")); await use(bolt()); await calm(20); const r = [c - ceOf(a).value, names(a)]; c = ceOf(a).value; await use(act(a, "Digestion", "Instinct")); await use(bolt()); await calm(20); return [...r, c - ceOf(a).value, type, names(a)];`, true, player);
    assert.deepEqual(stolen, [1, [], 4, "bonus", []]);
  }
});

test("Dice, distances and choices that follow the manual", { skip }, () => {
  const fury = go(`const [a, e] = kit("Missile Fist"); await use(act(a, "Unrelenting Fury", "Bonus")); await calm(); const d = await rolled(() => use(act(a, "Unrelenting Fury", "Action"), { scaling: 2 })); return [d[0][0], names(a)];`);
  assert.deepEqual(fury, ["(2 * @jjk.attacks)d8 + 2 * (2d8) + 2d8", []]);
  assert.deepEqual(go(`const [a, e] = kit("Fa Jin"); const s = await own(a); await use(act(a, "Store and Release", "Spend charges: +1"), { scaling: 2 }); await calm(); return rolled(() => [...s.system.activities.values()][0].rollDamage({}, { configure: false }, {}));`), [["1d8 + @mod", "slashing"], ["3d8", "slashing"]]);
  const pen = go(`const [a, e] = kit("G Warstaff"); const hits = []; w.Hooks.on("dnd5e.rollDamageV2", rs => hits.push(!!rs[0].options?.isCritical)); const strike = async () => { dice(12); await use(act(a, "Warstaff", "Warstaff strike")); await calm(); }; await use(act(a, "Warstaff", "Summon")); await calm(12); await strike(); for (let i = 0; i < 3; i++) { await use(act(a, "Warstaff", "Ink")); await calm(3); } await strike(); await strike(); return hits;`);
  assert.deepEqual(pen, [false, true, false], "only against somebody seen 3 seconds ahead, once per turn");
  assert.equal(go(`const [a, e] = kit("Comedian"); await use(act(a, "Comedy", "Action")); await use(act(a, "Commit to the Bit", "Blasting")); await calm(20); return tokenOf(e).x;`), 5100, "200 ft at 18th level");
  assert.deepEqual(go(`const [a, e] = kit("Disaster Tides"); await use(act(a, "Water Defensive Ring", "Water ring (6")); await calm(); const r = [names(a), a.system.attributes.hp.temp]; await a.applyDamage([{ value: 200, type: "fire" }]); await calm(20); return [...r, names(a)];`), [["Water Defensive Ring"], 75, []]);
  const balls = go(`const [a, e] = kit("Disaster Verdure"); const h = hp(e), left = () => a.flags.jjk5e.techTrackers?.woodBalls?.value ?? 0; dice(20); await use(act(a, "Root Bundle", "Send")); await calm(); const r = [h - hp(e)]; await use(act(a, "Root Bundle", "Create")); await calm(); r.push(left()); dice(15); await use(act(a, "Root Bundle", "Send")); await calm(); return [...r, h - hp(e) > 1, left()];`);
  assert.deepEqual(balls, [0, 2, true, 1]);
  assert.deepEqual(go(`const [a, e] = kit("Golden Hour"); await use(act(a, "Golden Week", "Action")); await calm(); await use(act(a, "Golden Hour", "Stop time")); await calm(); return names(a).includes("Time Stop");`), false);
  assert.deepEqual(go(`const [a, e] = kit("Centipede Shroud"); const s = await own(a); await expand(a); dice(1); await pulse(a, "Initiative 20"); return rolled(() => [...s.system.activities.values()][0].rollDamage({}, { configure: false }, {}));`), [["1d8 + @mod", "slashing"], ["2d10", "slashing"]]);
  assert.deepEqual(go(`const [a, e] = kit("Sky Manipulation"); const foe = ally(); await tokenOf(foe).update({ x: 1300, disposition: -1 }); w.foundryExtra.target(a); dice(1); await use(act(foe, "Lightning", "Action")); await calm(); w.foundryExtra.target(foe); dice(18); return rolled(() => use(act(a, "Sky Shape", "Redirect")));`), [["3d6", "lightning"]]);
  assert.deepEqual(go(`const [a, e] = kit("Black Bird Manipulation"); const b = ally(); w.foundryExtra.target(b); await use(act(a, "White Bird Manipulation", "Dove ward")); await calm(); await b.applyDamage([{ value: 999, type: "fire" }]); await calm(20); return b.system.attributes.death.success;`), 3);
  assert.deepEqual(go(`const [a, e] = kit("Inverse"); const c = await w.startCombat(a, e); for (let i = 0; i < 7; i++) { await use(act(a, "Quick Inversion", "Activate")); await calm(3); } return a.flags.jjk5e.extraReactions.used;`), { QuickInversion: 6 });
});

test("Attacks that cannot miss, techniques that reach everyone and shikigami that count", { skip }, () => {
  const parts = `let parts = null; w.Hooks.on("dnd5e.preRollAttackV2", c => { queueMicrotask(() => { parts = c.rolls[0].parts.join("+"); }); }); const attack = async activity => { await activity.rollAttack({}, { configure: false }, {}); await calm(); return /99/.test(parts); };`;
  assert.deepEqual(go(`${parts} const [a, e] = kit("Schrift X"); const swing = [...(await own(a)).system.activities.values()][0]; const r = [await attack(swing)]; await expand(a); w.foundryExtra.target(e); r.push(await attack(swing)); await at(e, 9000, 9000); return [...r, await attack(swing)];`, false), [false, true, false]);
  assert.deepEqual(go(`${parts} const [a, e] = kit("Solo Forbidden Zone"); const b = ally(); await expand(a); await calm(); w.foundryExtra.target(e); return [await attack(act(b, "Lightning", "Action")), await attack([...(await own(b)).system.activities.values()][0])];`, false), [true, false], "the techniques of allies, not their swords");
  assert.deepEqual(go(`${parts} const [a, e] = kit("Centipede Shroud"); const b = ally(), swing = [...(await own(b)).system.activities.values()][0]; await expand(a); await calm(); w.foundryExtra.target(e); const r = [await attack(swing)]; await tokenOf(b).setFlag("jjk5e", "summon", { summonerUuid: a.uuid }); return [...r, await attack(swing)];`, false), [false, true]);
  for (const player of [false, true]) {
    const hit = go(`const [a, e] = kit("Schrift X"); const swing = [...(await own(a)).system.activities.values()][0]; e.system.attributes.ac.value = 40; const h = hp(e); dice(3); await use(swing); await calm(); const r = [h - hp(e)]; await expand(a); dice(3); await use(swing); await calm(); return [...r, h - hp(e) > 0];`, true, player);
    assert.deepEqual(hit, [0, true]);
    assert.deepEqual(go(`const [a, e] = kit("Disaster Storms"); const o = other(); await at(o, 1500, 1500); await expand(a); w.foundryExtra.target(e); await use(act(a, "Storms of Disaster", "Cutting")); await calm(20); return [hp(o) < 9000, hp(e) < 9000];`, true, player), [true, true]);
  }
  assert.deepEqual(go(`const [a, e] = kit("Star Dictator"); for (const y of [900, 800]) { const b = addTarget(w, { name: "Major Star Shikigami", hp: 40 }); w.foundryExtra.placeToken(b, { x: 1000, y, disposition: 1 }); await tokenOf(b).setFlag("jjk5e", "summon", { summonerUuid: a.uuid }); } await expand(a); w.foundryExtra.target(e); return rolled(() => [...dom(a).system.activities.values()].find(x => /Initiative 20/.test(x.name)).rollDamage({}, { configure: false }, {}));`), [["2d12", "slashing"]]);
});

test("Starting a combat, stepping back and a new initiative neither end nor start a turn", { skip }, () => {
  for (const player of [false, true]) {
    const rot = go(`const [a, e] = kit("Rot"), o = other(); dice(1); await use(act(a, "Rot Techniques", "Blood Spit")); await use(act(a, "Decay", "Decay")); await calm(); let h = hp(e); const c = await w.startCombat(e, a, o); await calm(20); const r = [h - hp(e)]; await c.next(); await calm(20); r.push(h - hp(e) > 0); h = hp(e); await c.back(); await calm(20); r.push(h - hp(e)); await c.reorder(); await calm(20); return [...r, h - hp(e)];`, true, player);
    assert.deepEqual(rot, [0, true, 0, 0]);
    // The last of the order: its turn does not end because the combat begins.
    assert.deepEqual(go(`const [a, e] = kit("Paralyzing Gaze", [], { level: 4 }); dice(1); await use(act(a, "Maximum: Paralyzing Gaze", "Action")); await calm(20); dice(20); await w.startCombat(a, e); await calm(20); return names(e).length;`, true, player), 1);
    assert.deepEqual(go(`const [a, e] = kit("Paralyzing Gaze", [], { level: 4 }), left = () => a.flags.jjk5e.techTrackers?.eyes?.value; dice(20); await use(act(a, "Immobilizing Eyes", "Action")); await calm(20); const was = left(), c = await w.startCombat(e, a), r = []; await c.next(); await calm(); r.push(left() - was); await c.back(); await calm(); r.push(left() - was); await c.reorder(); await calm(); return [...r, left() - was];`, true, player), [1, 1, 1]);
    assert.deepEqual(go(`const [a, e] = kit("Ice Formation"); await expand(a); const h = hp(e), c = await w.startCombat(a, e), r = []; await calm(20); r.push(h - hp(e)); await c.next(); await calm(20); await c.back(); await calm(20); r.push(h - hp(e)); await c.next(); await c.next(); await calm(20); return [...r, h - hp(e) >= 10];`, true, player), [0, 0, true], "White Abyss hurts at the end of a turn that was played");
    assert.deepEqual(go(`const F = "Maximum: Omniscient Reader’s Viewpoint", [a, e] = kit("G Warstaff", [F], { level: 20 }), ink = [...a.items].find(i => i.flags?.jjk5e?.technique === "G Warstaff"); const c = await w.startCombat(a, e); await calm(); await e.createEmbeddedDocuments("ActiveEffect", [1,2,3,4,5,6].map(() => ({ name: "Manga panel", origin: ink.uuid, flags: { jjk5e: { mangaPanel: true, technique: "G Warstaff" } } }))); await c.next(); w.dice.push(9); await c.next(); await calm(10); const r = [a.flags.jjk5e.storedDie?.die]; w.dice.length = 0; w.dice.push(17); await c.next(); await calm(); await c.back(); await calm(10); r.push(a.flags.jjk5e.storedDie?.die); await c.reorder(); await calm(10); r.push(a.flags.jjk5e.storedDie?.die); return r;`, true, player), [9, 9, 9], "the stored die is only rolled again when a turn starts");
  }
});
