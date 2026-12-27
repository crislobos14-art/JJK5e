// 3.60.1: the table's modules in their newest versions. Multilevel Tokens 14.1.7 draws copies of a token that share its actor, Calendaria 1.5.0
// makes a second calendar when the id is taken, and Midi-QOL 14.7.4 and newer need Foundry 14.371.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { bodies, copyFlags, isCopy } from "../scripts/jjk5e-base.mjs";
import { installTokyo } from "../scripts/jjk-table.mjs";

const HELP = `const scene = w.foundryExtra.scene, midiOn = !!w.context.game.modules.get("midi-qol").active, warned = [];
  { const o = w.context.ui.notifications.warn; w.context.ui.notifications.warn = (m, ...x) => { warned.push(String(m)); return o?.call(w.context.ui.notifications, m, ...x); }; }
  /** What Multilevel Tokens 14.1.7 makes: the whole token with its flags and its actor, and the id of the original. */
  const copy = async (actor, x, y, first = false) => { const real = tokenOf(actor), made = w.foundryExtra.placeToken(actor, { x, y, disposition: real.disposition, flags: { ...structuredClone(real.flags), "multilevel-tokens": { stoken: real.id, sregion: "a", tregion: "b" } } }), doc = made.document ?? made;
    w.Hooks.call("preCreateToken", doc, doc, { mlt_bypass: true }, "x"); if (first) { const all = [...scene.tokens]; scene.tokens.clear(); for (const tk of [doc, ...all.filter(t => t !== doc)]) scene.tokens.set(tk.id, tk); } await calm(6); return doc; };
  const put = async (name, x, y, o = {}) => { const e = addTarget(w, { name, hp: 300, ...o }); w.foundryExtra.placeToken(e, { x, y, disposition: -1 }); await calm(3); return e; };
  const grant = async (who, from, name) => { if (names(who).includes(name)) return; const o = [...from.effects].find(e => e.name === name).toObject(); delete o._id; o.origin = from.uuid; await who.createEmbeddedDocuments("ActiveEffect", [o]); await calm(8); };
  const star = async (a, e, name) => { w.foundryExtra.target(e); await use(act(a, "Love Rendezvous", "Mark ★" + name)); await calm(8); await grant(e, a.items.find(i => i.name === "Love Rendezvous"), "★" + name); };
  const cards = () => [...w.game.messages].filter(m => m.flags?.jjk5e?.opening).length;
  const sorcerer = (tech, x, y) => { const a = addCharacter(w, { name: tech, ce: 100, level: 18, items: ["Reverse Cursed Technique", ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === tech)], flags: { jjk5e: { technique: tech, refinement: 100 } } }); w.foundryExtra.placeToken(a, { x, y, disposition: 1 }); return a; };
  const gate = a => { const i = a.items.find(i => i.flags?.jjk5e?.domainActivity); return i.system.activities.get(i.flags.jjk5e.domainActivity); };`;
const go = (body, midi = true) => run(`${HELP}\n${body}`, midi);
const both = (body) => { const a = go(body, true), b = go(body, false); assert.deepEqual(b, a, "with and without Midi-QOL"); return a; };
const MLT = { "multilevel-tokens": { stoken: "real" } };

/* ---- copies of Multilevel Tokens ---- */
test("The original stands for its creature; a copy only when there is nothing else, and it does not carry whose summon it is", () => {
  const real = { document: { id: "real", flags: {} } }, copy = { document: { id: "copy", flags: MLT } };
  assert.deepEqual([isCopy(real), isCopy(copy), isCopy(copy.document), isCopy(null)], [false, true, true, false]);
  assert.deepEqual(bodies({ getActiveTokens: () => [copy, real] }), [real]);
  assert.deepEqual(bodies({ getActiveTokens: () => [copy] }), [copy], "its original stands in another scene");
  assert.deepEqual([bodies(null), bodies({})], [[], []]);
  assert.deepEqual(copyFlags({ flags: { ...MLT, jjk5e: { summon: { id: "x" }, bodyClone: {}, prop: { kind: "wall" } } } }), { prop: { kind: "wall" } });
  assert.equal(copyFlags({ flags: { ...MLT, jjk5e: { prop: {} } } }), null);
  assert.equal(copyFlags({ flags: { jjk5e: { summon: {} } } }), null, "an original keeps everything");
});

test("A caster with a copy on another floor still opens a domain, from where the original stands", { skip }, () => {
  const out = both(`w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); const a = sorcerer("Limitless", 1000, 1000); await copy(a, 5000, 5000, true); w.foundryExtra.target(); await gate(a).use({}, { configure: false }, {}); await calm(20);
    const s = a.flags.jjk5e.domainState; return [!!s?.open, s?.x, s?.y, warned.length];`);
  assert.deepEqual(out, [true, 1050, 1050, 0]);
});

test("Only the original triggers what watches a movement, and a copy next to the caster is not a creature within reach", { skip }, () => {
  const out = both(`const [a, b] = kit("Love Rendezvous", [], { level: 5 }); await move(a, 1000, 3000); await move(b, 1000, 1000); const c = await put("Far", 1700, 1000), d = await put("Next", 200, 1000); await star(a, b, "Imai"); await star(a, c, "Ginan"); await star(a, d, "Acrux");
    const k = await copy(b, 1000, 1000); await k.update({ x: 1200, y: 1000 }); await calm(12); const ghost = cards(); await move(b, 1200, 1000); await calm(12); return [ghost, cards()];`);
  assert.deepEqual(out, [0, 1]);
});

test("The copy of a summon is not another summon, and removing it leaves the original alone", { skip }, () => {
  const out = both(`for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } }); const [a] = kit(null, ["Shikigami Companion"], { level: 13 }); await use(act(a, "Shikigami Companion", "Summon your companion (free")); await calm(15);
    const s = [...scene.tokens].filter(t => t.flags?.jjk5e?.summon).at(-1), before = JSON.stringify(a.flags.jjk5e), k = await copy(s.actor, 5000, 5000), was = [!!k.flags.jjk5e?.summon, !!k.flags.jjk5e?.summonedBy, !!s.flags.jjk5e.summon]; await k.delete(); await calm(12); return [...was, JSON.stringify(a.flags.jjk5e) === before, !!scene.tokens.get(s.id)];`);
  assert.deepEqual(out, [false, false, true, true, true]);
});

/* ---- the health panel ---- */
test("The health panel names the Foundry each Midi-QOL needs, and the creatures that would be targeted twice", async () => {
  const before = globalThis.Hooks;
  globalThis.Hooks = { once() {}, on() {} };
  const { compatibilityIssues } = await import("../scripts/jjk-setup.mjs");
  globalThis.Hooks = before;
  const modules = (midi) => ({ "midi-qol": { active: true, version: midi }, dae: { active: true, version: "14.6.14" }, "multilevel-tokens": { active: true, version: "14.1.7" } });
  const issue = (id, midi, foundry, copies) => compatibilityIssues({ modules: modules(midi), foundry, dnd5e: "6.1.2", settings: {}, copies }).find((i) => i.id === id);
  assert.equal(issue("midi-foundry", "14.7.5", "14.371"), undefined);
  assert.equal(issue("midi-foundry", "14.7.5", "14.370").data.needs, "14.371");
  assert.equal(issue("midi-foundry", "14.7.3", "14.370"), undefined);
  assert.equal(issue("midi-foundry", "14.7.3", "14.368").data.needs, "14.369");
  assert.deepEqual(issue("copy-targets", "14.7.5", "14.371", { sync: true, names: ["Nue", "Toad"] }), { id: "copy-targets", severity: "warn", data: { list: "Nue, Toad" } });
  for (const copies of [undefined, { sync: false, names: ["Nue"] }, { sync: true, names: [] }]) assert.equal(issue("copy-targets", "14.7.5", "14.371", copies), undefined);
  for (const lang of ["en", "es"]) {
    const texts = JSON.parse(readFileSync(new URL(`../lang/${lang}.json`, import.meta.url)));
    const at = (key) => key.split(".").reduce((o, k) => o?.[k], texts.JJK5E ?? texts);
    assert.match(at("Health.Issue.copy-targets.Detail"), /\{list\}/); assert.match(at("Health.Issue.midi-foundry.Detail"), /\{needs\}/);
  }
});

/* ---- Calendaria ---- */
test("Calendaria 1.5 answers a taken id with a second calendar: it is removed and nothing else is touched", async () => {
  const gone = [], saved = [], rows = (n) => Array.from({ length: n }, (_, i) => ({ ordinal: i + 1, name: "x" })), base = { id: "gregorian", months: { values: rows(12) }, days: { values: rows(7) } };
  const api = { getCalendar: async (id) => (id === "gregorian" ? structuredClone(base) : null), setActiveCalendar: async () => { throw new Error("not reached"); }, setDateTime: async () => true, getCurrentDateTime: async () => ({}) };
  const CalendarManager = { createCustomCalendar: async (id) => ({ metadata: { id: `${id}-2` } }), deleteCustomCalendar: async (id) => { gone.push(id); return true; } };
  assert.equal(await installTokyo({ api, managers: { CalendarManager } }, {}, (v) => saved.push(v)), false);
  assert.deepEqual([gone, saved], [["custom-jjk-tokyo-2"], []]);
});
