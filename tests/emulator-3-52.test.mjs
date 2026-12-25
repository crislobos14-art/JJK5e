// 3.52: undo a whole use, in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { takenBack, lossChange, hpChange, hpUndone, hpSum, useOfItem, useNearby, useChained } from "../scripts/jjk5e-rewind.mjs";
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

const UNDO = `{ const { runInContext } = await import("node:vm"); runInContext("globalThis.__later = 0; { const now = Date.now; Date.now = () => now() + globalThis.__later; }", w.context); }
  /** Seconds go by: two uses in the same second are one that starts the other. */
  const later = (s = 5) => { w.context.__later += s * 1000; };
  const api = w.game.modules.get("jjk5e").api, uses = () => [...w.game.messages.values()].filter(m => m.flags?.jjk5e?.use), last = () => uses().at(-1)?.id, sure = id => (api.rewind.lines(id) ?? []).filter(l => l.sure).map(l => l.key), back = async (id = last()) => { await api.rewind.apply(id, sure(id)); await calm(20); };\n`;
const undo = (body, player = false, midi = true) => go(UNDO + body, midi, player);

test("Hit points go back by what the use changed, inside their limits", () => {
  assert.deepEqual(hpChange({ value: 30, temp: 5, tempmax: null }, { value: 12, temp: 0, tempmax: 0 }), { value: -18, temp: -5, tempmax: 0 });
  assert.equal(hpChange({ value: 3 }, { value: 3, temp: 0 }), null);
  assert.deepEqual(hpUndone({ value: 17, temp: 0, tempmax: 0 }, { value: -18, temp: -5, tempmax: 0 }, 50), { value: 35, temp: 5, tempmax: 0 });
  assert.equal(hpUndone({ value: 45 }, { value: -18 }, 50).value, 50, "never over the maximum");
  assert.equal(hpUndone({ value: 4 }, { value: 10 }, 50).value, 0, "never under 0");
  assert.deepEqual(hpSum({ value: -4 }, { value: -6, temp: 2 }), { value: -10, temp: 2, tempmax: 0 });
  const use = (item, at) => ({ actor: "x", cards: [{ item }], at }), list = [use("b", 1000), use("a", 500), use("b", 100)];
  assert.equal(useOfItem(list, "b").at, 1000); assert.equal(useOfItem(list, null), null);
  assert.equal(useNearby(list, 9000).at, 1000); assert.equal(useNearby(list, 60000), null);
  assert.equal(useChained(list, "x", 1500).at, 1000); assert.equal(useChained(list, "x", 2500), null); assert.equal(useChained(list, "y", 1500), null);
});

test("Undoing a use gives back the energy, the hit points, the effect and the action; a later use keeps its own", { skip }, () => {
  for (const player of [false, true]) {
    const body = `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), blast = act(a, "Fist of Explosive Power", "Blunt"), jin = act(a, "Negative Jin", "Negative Jin"), h = hp(e), was = ceOf(a).value, c = await w.startCombat(a, e); dice(1); await use(blast); await calm(20); const id = last(), r = [[h - hp(e) > 0, was - ceOf(a).value, a.flags.jjk5e.turnState?.action, names(e).length]];
      later(); await use(jin); await calm(10); await e.applyDamage([{ value: 100, type: "force" }]); await calm(10); await back(id); r.push([h - hp(e), was - ceOf(a).value, !!a.flags.jjk5e.turnState?.action, names(e), w.game.messages.get(id).flags.jjk5e.undone, api.rewind.lines(id)]); return r;`;
    assert.deepEqual(undo(body, player), [[true, 3, true, 1], [100, 2, false, ["Negative Jin ×3"], true, null]]);
  }
});

test("A domain that is undone closes without Technique Burnout; a shikigami leaves; hit points paid as a cost come back", { skip }, () => {
  assert.deepEqual(undo(`const [a] = kit("Ice Formation"), was = ceOf(a).value; await expand(a); await calm(20); const id = uses()[0].id, open = names(a).length; await back(id); return [open, names(a), was - ceOf(a).value, Number(a.system.attributes.exhaustion) || 0];`), [1, [], 0, 0]);
  assert.deepEqual(undo(`for (const x of docs("shikigami")) w.addActor(structuredClone(x)); const [a] = kit("Ten Shadows", undefined, { level: 11 }); await a.update({ "flags.jjk5e.techTrackers.shadows.list": { Gama: "tamed", Nue: "tamed" } });
    const nue = [...a.items].flatMap(i => [...i.system.activities.values()]).find(x => x.type === "summon" && /Nue/.test(x.name + x.item.name)), was = ceOf(a).value, there = () => [...w.foundryExtra.scene.tokens.values()].filter(k => /Nue/.test(k.name)).length; await use(nue); await calm(20); const r = [there(), was - ceOf(a).value > 0]; await back(); return [...r, there(), was - ceOf(a).value];`), [1, true, 0, 0]);
  assert.deepEqual(undo(`const [a, e] = kit("Rot"), h = hp(a); dice(1); await use(act(a, "Rot Techniques", "Blood Spit")); await calm(20); const r = [h - hp(a)]; await back(); return [...r, h - hp(a)];`), [2, 0]);
});

test("What nobody names is listed apart and stays; without Midi-QOL the damage card names the use", { skip }, () => {
  assert.deepEqual(undo(`const [a, e] = kit("Fa Jin", undefined, { level: 11 }), h = hp(e); await use(act(a, "Negative Jin", "Negative Jin")); await calm(10); await e.applyDamage([{ value: 7, type: "force" }]); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Something else" }]); await calm(10);
    const id = last(), before = api.rewind.lines(id).filter(l => !l.sure).map(l => l.label); await back(id); return [before, h - hp(e), names(e)];`), [["Enemy", "Something else ends"], 7, ["Something else"]]);
  assert.deepEqual(undo(`const [a, e] = kit("Fa Jin", undefined, { level: 11 }), h = hp(e); await use(act(a, "Fist of Explosive Power", "Blunt")); await calm(10); const id = last(), card = await w.context.ChatMessage.create({ flags: { dnd5e: { originatingMessage: id } } }); await e.applyDamage([{ value: 9, type: "force" }], { originatingMessage: card }); await calm(10); const hurt = h - hp(e); await back(id); return [hurt, h - hp(e)];`, false, false), [9, 0]);
});

test("An attack that a technique starts by itself goes back with it", { skip }, () => {
  assert.deepEqual(undo(`const [a, e] = kit("Shrine", undefined, { level: 11 }), was = ceOf(a).value, h = hp(e); dice(18, 5, 5, 5, 5); await use(act(a, "Slicing and Severing", "Dismantle as a bonus action")); await calm(20); const n = uses().length, r = [n > 1, h - hp(e) > 0, was - ceOf(a).value > 0]; await back(uses()[0].id); return [...r, h - hp(e), was - ceOf(a).value, uses().every(m => m.flags.jjk5e.undone)];`), [true, true, true, 0, 0, true]);
});

test("The concentration of a second use belongs to it, not to the first one", { skip }, () => {
  // dnd5e begins concentration before the card is in the chat.
  assert.deepEqual(undo(`const [a] = kit("Vairocana", undefined, { level: 11 }), find = act(a, "Harmony", "Locate Creature"), rows = id => api.rewind.lines(id).filter(l => /Concentrating/.test(l.label)).length; await use(find); await calm(20); const one = last(); later(8); await use(find); await calm(20); const two = last(), r = [one !== two, rows(one), rows(two)]; await back(one); r.push(names(a).filter(n => /Concentrating/.test(n)).length); await back(two); return [...r, names(a).filter(n => /Concentrating/.test(n)).length];`), [true, 0, 1, 1, 0]);
});

test("Maximum hit points that a use took come back with the current ones", { skip }, () => {
  assert.deepEqual(undo(`const [a, e] = kit("Cursed Speech"), crush = act(a, "Power of Words", "Get Crushed"); await use(crush); await calm(20); const id = last(), hit = [hp(e) < 9000, api.rewind.lines(id).every(l => l.sure)]; await back(id); return [...hit, hp(e), names(e)];`), [true, true, 9000, []]);
});

test("Undoing one of two Get Crushed gives back only what that one took", { skip }, () => {
  assert.equal(lossChange({ crushTotal: 5 }, { crushTotal: 5 }), null);
  assert.deepEqual(lossChange(null, { soulDamage: 7, soulLastingDamage: 7 }), { crushTotal: 0, soulDamage: 7, soulLastingDamage: 7 });
  for (const first of [true, false]) {
    const out = undo(`const [a, e] = kit("Cursed Speech"), crush = act(a, "Power of Words", "Get Crushed"), total = () => Number([...e.effects].find(x => x.flags.jjk5e?.crushTotal)?.flags.jjk5e.crushTotal) || 0;
      await use(crush); await calm(20); const one = last(), t1 = total(); later(30); await use(crush); await calm(20); const two = last(), t2 = total(), ticked = [one, two].map(id => api.rewind.lines(id).filter(l => /maximum HP/.test(l.label)).map(l => l.sure)); await back(${first ? "one" : "two"}); const kept = ${first ? "t2 - t1" : "t1"}; const r = [t2 > t1, ticked, total() === kept, hp(e) === 9000 - kept]; await back(${first ? "two" : "one"}); return [...r, total(), hp(e), names(e).filter(n => /Imploded/.test(n))];`);
    assert.deepEqual(out, [true, [[true], [true]], true, true, 0, 9000, []]);
  }
});

const COURT = `const [a, e] = kit("Deadly Sentencing"), court = a.items.find(i => i.flags?.jjk5e?.domainActivity), acts = [...court.system.activities.values()], trial = acts.find(x => /^Trial/.test(x.name)), getDomain = () => a.flags.jjk5e.domainState, open = () => !!getDomain()?.open && names(a).some(n => /Deadly/.test(n)), tired = () => names(a).filter(n => /Burnout/.test(n)).length + (Number(a.system.attributes.exhaustion) || 0);
  const evidence = n => { w.dice.length = 0; w.dice.push(n, n, n, n, n, n); };\n`;
test("Undoing the trial opens its domain again; closing it later still brings Technique Burnout", { skip }, () => {
  const out = undo(COURT + `await expand(a); await calm(20); const was = { ...getDomain() }, opening = last(); later(30); let id = null, tries = 0;
    while (open() && tries++ < 12) { await use(trial); await calm(20); id = last(); if (open()) later(30); }
    const r = [open(), sure(id).some(k => k.startsWith("shut:"))]; await back(id); const now = getDomain();
    r.push(open(), now?.openingId === was.openingId, now?.hp === was.hp, tired(), names(e), [...w.foundryExtra.scene.regions ?? []].filter(x => x.flags?.jjk5e?.domain === a.uuid).length <= 1);
    later(60); await close(a); r.push(open(), tired() > 0); return r;`);
  assert.deepEqual(out, [false, true, true, true, true, 0, [], true, false, true]);
});

test("A death sentence that is undone no longer spares the judge Technique Burnout", { skip }, () => {
  const out = undo(COURT + `await expand(a); await calm(20); later(30); let tries = 0; while (!a.flags.jjk5e.burnoutSpared && open() && tries++ < 20) { evidence(20); await use(trial); await calm(20); later(30); }
    const id = last(), r = [open(), !!a.flags.jjk5e.burnoutSpared, sure(id).some(k => k.startsWith("spared:"))]; await back(id); r.push(!!a.flags.jjk5e.burnoutSpared); w.dice.length = 0; await close(a); return [...r, tired() > 0];`);
  assert.deepEqual(out, [true, true, true, false, true]);
});

test("Soul damage of two hits adds up; undoing one hit leaves the other", { skip }, () => {
  const out = undo(`const [a, e] = kit("Idle Transfiguration", undefined, { level: 11 }), hit = [...a.items].filter(i => i.flags.jjk5e?.soulDamage).flatMap(i => [...i.system.activities.values()].filter(x => ["attack", "save", "damage"].includes(x.type) && (i.flags.jjk5e.soulDamage === true || i.flags.jjk5e.soulDamage.includes(x.id))))[0];
    const soul = () => Number([...e.effects].find(x => x.flags.jjk5e?.soulDamage)?.flags.jjk5e.soulDamage) || 0, one = async () => { dice(19, 5, 5, 5, 5, 5, 5, 5, 5); await use(hit); await calm(20); return [last(), soul()]; };
    const [x, s1] = await one(); later(30); const [y, s2] = await one(); await back(x); const r = [s1 > 0, s2 > s1, soul() === s2 - s1, hp(e) === 9000 - (s2 - s1)]; await back(y); return [...r, soul(), hp(e)];`);
  assert.deepEqual(out, [true, true, true, true, 0, 9000]);
});

test("The opening of a domain that came back can still be undone", { skip }, () => {
  const out = undo(COURT + `const energy = ceOf(a).value; await expand(a); await calm(20); const opening = uses()[0].id; later(30); let id = null, tries = 0;
    while (open() && tries++ < 12) { await use(trial); await calm(20); id = last(); if (open()) later(30); }
    await back(id); const r = [open()]; await back(opening); return [...r, open(), tired(), energy - ceOf(a).value];`);
  assert.deepEqual(out, [true, false, 0, 0]);
});

const CLASH = `const mk = (tech, x, disp, ref) => { const p = addCharacter(w, { name: tech, level: 18, ce: 500, items: ["Reverse Cursed Technique", ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === tech)], flags: { jjk5e: { technique: tech, refinement: ref } } }); w.foundryExtra.placeToken(p, { x, y: 1000, disposition: disp, name: tech }); return p; };
  const ready = () => { w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); const D = w.context.foundry.applications.api.DialogV2; for (const k of ["wait", "prompt", "confirm"]) { const o = D[k]; D[k] = async c => /reaction/i.test(c.window?.title ?? "") ? false : o(c); } };
  const turnOf = async (c, who) => { for (let i = 0; i < 8 && w.game.combat.combatant.actor !== who; i++) await c.next(); }, state = x => x.flags.jjk5e.domainState, both = x => [!!state(x)?.open, state(x)?.clash?.role ?? null, state(x)?.clash?.rounds ?? null], opened = x => x.items.find(i => i.flags.jjk5e?.domainActivity).system.activities.get(x.items.find(i => i.flags.jjk5e?.domainActivity).flags.jjk5e.domainActivity);
  const shutOf = id => (api.rewind.lines(id) ?? []).filter(l => l.key.startsWith("shut:")).map(l => l.key), won = x => [x.flags.jjk5e.refinement, (x.flags.jjk5e.domainSuperiority ?? []).length, (x.flags.jjk5e.refinementLog ?? []).length, x.flags.jjk5e.sessionStats?.clashes ?? 0];\n`;
test("A domain that comes back goes on with its clash, and whoever stayed gives back what winning gave", { skip }, () => {
  const out = undo(CLASH + `const a = mk("Eight Heads", 1000, 1, 300), b = mk("Shrine", 1300, -1, 300); ready(); const c = await w.startCombat(a, b); for (const x of [a, b]) { await turnOf(c, x); await use(opened(x)); await calm(20); later(30); }
    const was = [both(a), both(b)], before = won(b); await turnOf(c, a); w.foundryExtra.target(b); const any = [...a.items].filter(i => i.flags.jjk5e?.technique && !i.flags.jjk5e.domainActivity).flatMap(i => [...i.system.activities.values()]).filter(x => x.activation?.type === "action" && x.type !== "summon"); let used = false; for (const x of any) if (used = !!(await use(x))) break; await calm(20); const id = last(); await close(a); const after = won(b), r = [used, after[0] - before[0], after[1]];
    await api.rewind.apply(id, shutOf(id)); await calm(20); return [...r, JSON.stringify([both(a), both(b)]) === JSON.stringify(was), was[0][1], JSON.stringify(won(b)) === JSON.stringify(before), won(b), before];`);
  assert.deepEqual(out.slice(0, 6), [true, 100, 1, true, "equal", true], JSON.stringify(out));
});

test("An opening that is undone leaves nothing of the domain on the scene, and no rival has beaten it", { skip }, () => {
  const out = undo(CLASH + `const a = mk("Eight Heads", 1000, 1, 300), b = mk("Shrine", 1300, -1, 300), zones = () => [...w.foundryExtra.scene.regions.values()].filter(x => x.flags?.jjk5e?.domain === b.uuid).length; ready(); const c = await w.startCombat(a, b); for (const x of [a, b]) { await turnOf(c, x); await use(opened(x)); await calm(20); later(30); }
    const was = won(a), r = [both(b).slice(0, 2), zones()]; await back(last()); return [...r, !!state(b)?.open, zones(), names(b), Number(b.system.attributes.exhaustion) || 0, JSON.stringify(won(a)) === JSON.stringify(was), !!state(a)?.open, (state(a)?.clash?.with ?? []).length];`);
  assert.deepEqual(out, [[true, "equal"], 1, false, 0, [], 0, true, true, 0]);
});

test("Undoing the opening of a stronger domain gives the beaten one back", { skip }, () => {
  const out = undo(CLASH + `const s = mk("Eight Heads", 1000, 1, 400), l = mk("Shrine", 1300, -1, 300); ready(); const k = await w.startCombat(s, l); await turnOf(k, l); await use(opened(l)); await calm(20); later(30); await turnOf(k, s); await use(opened(s)); await calm(20); const id = last(), r = [both(s).slice(0, 2), both(l)[0], names(l).includes("Technique Burnout"), shutOf(id).length];
    await api.rewind.apply(id, api.rewind.lines(id).filter(x => x.sure || x.key.startsWith("shut:")).map(x => x.key)); await calm(20); return [...r, both(s)[0], both(l), names(l).includes("Technique Burnout"), Number(l.system.attributes.exhaustion) || 0, won(s).slice(0, 3)];`);
  assert.deepEqual(out, [[true, "winner"], false, true, 1, false, [true, null, null], false, 0, [400, 0, 0]]);
});

test("Temporary energy that a domain lent goes back, also when its domain closed and opens again", { skip }, () => {
  const LENT = `const [a, e] = kit("Disaster Verdure"), field = await expand(a); await calm(20); later(30); const was = { ...ceOf(a) }; await pulse(a, "Initiative 20"); const id = last(), got = { ...ceOf(a) }, lent = () => Object.values(a.flags.jjk5e.ceTemp ?? {}).map(x => x.n);`;
  assert.deepEqual(undo(LENT + `const r = [got.max > was.max, api.rewind.lines(id).filter(l => /temporary cursed energy/.test(l.label)).map(l => l.sure)]; await back(id); return [...r, ceOf(a).max === was.max, ceOf(a).value === was.value, lent()];`), [true, [true], true, true, []]);
  // Another use, and the domain closes at that moment: the GM ticks it.
  assert.deepEqual(undo(LENT + `const n = lent(); later(30); await use(act(a, "Forests of Disaster", "")); await calm(20); const use2 = last(), held = { ...ceOf(a) }; await close(a); const shutKey = api.rewind.lines(use2).find(l => l.key.startsWith("shut:")), r = [n.length, lent().length, shutKey?.sure, names(a).some(x => /Burnout/.test(x)), ceOf(a).max === was.max];
    await api.rewind.apply(use2, [shutKey.key]); await calm(20); return [...r, JSON.stringify(lent()) === JSON.stringify(n), ceOf(a).value === held.value, ceOf(a).max === held.max, names(a).filter(x => /Burnout/.test(x)), Number(a.system.attributes.exhaustion) || 0, !!a.flags.jjk5e.domainState?.open];`), [1, 0, false, true, true, true, true, true, [], 0, true]);
});

test("What is taken back of a counter: nothing twice, and nothing that came later", () => {
  assert.deepEqual(takenBack({ a: { value: 2 } }, { a: { value: 5 }, b: { value: 1 } }, { a: { value: 5 }, b: { value: 1 } }), { a: { value: 2 } });
  assert.deepEqual(takenBack({ a: 2 }, { a: 5 }, { a: 7, c: 1 }), { a: 4, c: 1 }, "two more were added later");
  assert.deepEqual(takenBack({ a: 2 }, { a: 5 }, { a: 2 }), { a: 2 }, "it went back already");
  assert.equal(takenBack(undefined, true, true), undefined); assert.equal(takenBack("fire", "ice", "acid"), "acid"); assert.deepEqual(takenBack(["str"], ["dex"], ["dex"]), ["str"]);
  assert.equal(takenBack(undefined, { value: 1 }, { value: 1 }), undefined); assert.equal(takenBack(0, 4, 1), 0, "never under 0");
  assert.equal(takenBack(undefined, 23, 22, 24), 23, "a counter that starts full"); assert.equal(takenBack(undefined, 23, 22), 22, "nobody knows where it started");
});

test("Inspiration, counters, permanent energy and exhaustion go back; an extra turn that never was leaves no lethargy", { skip }, () => {
  const other = (pack, name) => `docs("${pack}").find(d => d.name === "${name}")`;
  assert.deepEqual(undo(`const [a] = kit("Shrine", [${other("backgrounds", "Professional")}]); await a.update({ "system.attributes.inspiration": true }); await use(act(a, "Professional", "Use")); await calm(20); const r = [a.system.attributes.inspiration, names(a).length]; await back(); return [...r, a.system.attributes.inspiration, names(a)];`), [false, 1, true, []]);
  assert.deepEqual(undo(`const [a] = kit("Straw Doll Technique"), nails = () => a.flags.jjk5e.techTrackers?.nails?.value ?? null; await use(act(a, "Nail Projectile", "Nail Projectile")); await calm(20); const id = last(), one = nails(); later(30); await use(act(a, "Nail Projectile", "Nail Projectile")); await calm(20); const two = nails(); await back(id); return [one - two, nails() - two];`), [1, 1]);
  assert.deepEqual(undo(`const [a] = kit("Shrine", [${other("equipment", "Eternal Peach")}]), was = ceOf(a).max; await use(act(a, "Eternal Peach", "Eat the peach: 9")); await calm(20); const r = [ceOf(a).max - was]; await back(); return [...r, ceOf(a).max - was];`), [5, 0]);
  for (const name of ["Quick Pose", "Prime Time"]) assert.deepEqual(undo(`const [a] = kit("Shrine", [${other("feats", name)}]); await use([...a.items.find(i => i.name === "${name}").system.activities.values()][0]); await calm(20); const r = [names(a).length]; await back(); return [...r, names(a)];`), [1, []], name);
  assert.deepEqual(undo(`const [a] = kit("Cursed Spirit Manipulation"); await use(act(a, "Cursed Spirit Absorption", "Failed to eat it")); await calm(20); const r = [Number(a.system.attributes.exhaustion)]; await back(); return [...r, Number(a.system.attributes.exhaustion) || 0];`), [2, 0]);
});

test("What was undone in a turn can be used again in that turn, and an item that rested is ready", { skip }, () => {
  const twice = (technique, item, name, extra = "[]") => undo(`const [a, e] = kit("${technique}", ${extra}, { level: 18 }); await w.startCombat(a, e); const it = act(a, "${item}", "${name}"), go2 = async () => { w.foundryExtra.target(e); return !!(await use(it)); }; const r = [await go2()]; await calm(20); const id = last(); r.push(await go2()); await calm(10); await back(id); r.push(await go2()); return r;`);
  assert.deepEqual(twice("Prayer Song", "Marcado", "Marcado"), [true, false, true]); assert.deepEqual(twice("Blood Manipulation", "Blood Techniques", "Blood Burst"), [true, false, true]);
  assert.deepEqual(twice("Shrine", "Repurposed Cursed Corpse (3rd Grade)", "Onyx Dog", `[docs("equipment").find(d => d.name === "Repurposed Cursed Corpse (3rd Grade)")]`), [true, false, true]);
});

test("Honorable Death that is undone never happened", { skip }, () => {
  assert.deepEqual(undo(`const [a] = kit("Shrine", [docs("equipment").find(d => d.name === "Cursed Tanto")]), asked = []; for (const k of ["confirm", "wait", "prompt"]) { const D = w.context.foundry.applications.api.DialogV2, old = D[k]; D[k] = o => { asked.push(o.window?.title); return old.call(D, o); }; }
    await a.update({ "system.attributes.hp.value": 30 }); await use(act(a, "Cursed Tanto", "Honorable"), { jjkSure: true }); await calm(20); const r = [hp(a), names(a)]; await back(); return [...r, hp(a), names(a), asked];`), [0, ["Honorable Death", "Dead"], 30, [], []]);
});

test("The window ticks what names the use; a player asks the GM", { skip }, () => {
  assert.deepEqual(undo(`const [a, e] = kit("Fa Jin", undefined, { level: 11 }), was = ceOf(a).value; dice(1); await use(act(a, "Fist of Explosive Power", "Blunt")); await calm(20); const id = last(); await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Loose" }]); await calm(); await api.rewind.ask(id); await calm(20); return [was - ceOf(a).value, hp(e)];`), [0, 9000]);
  const asked = undo(`const [a, e] = kit("Fa Jin", undefined, { level: 11 }); await use(act(a, "Negative Jin", "Negative Jin")); await calm(10); const id = last(), sent = await api.rewind.ask(id); await calm(10); const card = [...w.game.messages.values()].at(-1); return [sent, /data-jjk5e-rewind/.test(card.content), card.whisper?.length > 0, !!w.game.messages.get(id).flags.jjk5e.undone];`, true);
  assert.deepEqual(asked, [true, true, true, false]);
});
