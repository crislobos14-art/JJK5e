// Technique tables check (2.93). Renders every technique at levels 1/3/6/11/18/20 (plus special states) in the JJK
// panel and in its pop-up windows, then checks that:
//   - every use button points to an existing activity and act() uses exactly that activity;
//   - no markup shows undefined, NaN or an unreduced roll formula (floor(, min(, )d(, …);
//   - every technique activity name and automation note has a Spanish text (jjk-technique-names-es.mjs, jjk5e-technique-notes.mjs).
// Options:
//   --lang en|es           language of the render (default es)
//   --out DIR              write panels.json and windows.json for tools/ui-qa/technique-sizes.cjs
//   --snapshot FILE        write the buttons of every render (tracker, op, arg, disabled)
//   --compare FILE         fail when the buttons differ from a snapshot taken on another version
// Usage: node tools/ui-qa/technique-tables.mjs [--out tools/ui-qa/out] [--compare old.json]
import fs from "node:fs";
import path from "node:path";

const choices = new Map();
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const arg = (name, fallback = null) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const lang = arg("--lang", "es");
globalThis.Hooks = { once() {}, on() {} };
globalThis.game = { i18n: { lang }, user: { id: "p1" }, users: [], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => ({ api: {} }) } };
globalThis.foundry = { utils: { hasProperty: () => false } };
const tt = await import(path.join(root, "scripts/jjk-technique-trackers.mjs"));
const { ACTIVITY_ES } = await import(path.join(root, "scripts/jjk-technique-names-es.mjs"));
const { NOTES_ES, noteKey } = await import(path.join(root, "scripts/jjk5e-technique-notes.mjs"));
await tt.act(null, { tracker: "view", op: "fold", arg: "guide" });

const data = JSON.parse(fs.readFileSync(path.join(root, "data/jjk5e-techniques.json"), "utf8")).documents;
const techs = [...new Set(data.map((i) => i.flags?.jjk5e?.technique).filter(Boolean))].sort();
const problems = [], panels = [], windows = [], snapshot = {};
let clicks = 0;

for (const i of data) if (i.flags?.jjk5e?.technique)
  for (const a of Object.values(i.system?.activities ?? {})) if (a.name && !Object.hasOwn(ACTIVITY_ES, a.name)) problems.push(`no Spanish name: "${a.name}" (${i.name})`);
for (const i of data) { const n = i.flags?.jjk5e?.technique && i.flags.jjk5e.automationNotes; if (n && !Object.hasOwn(NOTES_ES, noteKey(n))) problems.push(`no Spanish automation note: ${i.name}`); }

const states = (tech) => {
  const base = [{}];
  if (tech === "Mythical Beast Amber") base.push({ effects: [{ flags: { jjk5e: { amberStage: 5, amberRounds: 4 } } }] });
  if (tech === "Pachinko Fever") base.push({ flags: { techTrackers: { expectation: { value: 190 } }, pachinkoEvent: { key: "lastTrain", die: 6, rounds: 10, time: 0 } }, effects: [{ flags: { jjk5e: { jackpot: true } } }] });
  if (tech === "Blood Manipulation") base.push({ flags: { convergence: { n: 2 }, bloodKnownV6: ["LQwCsS5mLRIqnXs9"] }, effects: [{ name: "Flowing Red Scale" }] });
  if (tech === "Deadly Sentencing") base.push({ effects: [{ name: "Enlarged Gavel" }] });
  return base;
};
const RAW = /floor\(|ceil\(|round\(|\bmin\(|\bmax\(|\)d\(|\bundefined\b|\bNaN\b|\[object/;
const visible = (html) => html.replace(/ (?:data-[a-z-]+|aria-label|title)="[^"]*"/g, "").replace(/<[^>]+>/g, " ");
const buttons = (html) => [...html.matchAll(/<button\b([^>]*)>/g)].map((m) => {
  const a = m[1], g = (k) => a.match(new RegExp(`${k}="([^"]*)"`))?.[1] ?? "";
  return [g("data-tracker"), g("data-op"), g("data-arg"), /\sdisabled(\s|$)/.test(a) ? "off" : "on"].join("|");
}).filter((b) => !b.startsWith("view|")).sort();

async function check(actor, items, used, html, where) {
  const ids = new Set(items.flatMap((i) => [...i.system.activities.keys()]));
  for (const m of html.matchAll(/data-tracker="([^"]+)" data-op="use" data-arg="([^"]+)"/g)) {
    if (!ids.has(m[2])) { problems.push(`${where}: button → missing activity ${m[2]}`); continue; }
    const ok = await tt.act(actor, { tracker: m[1], op: "use", arg: m[2] });
    clicks++;
    if (!ok || used.at(-1) !== m[2]) problems.push(`${where}: ${m[1]}/${m[2]} did not use its activity`);
  }
  const shown = visible(html).match(new RegExp(`.{0,30}(?:${RAW.source}).{0,30}`));
  if (shown) problems.push(`${where}: raw value shown "${shown[0].trim()}"`);
  const unnamed = [...html.matchAll(/<button\b[^>]*>(\s*<i[^>]*><\/i>\s*)<\/button>/g)].filter((m) => !/aria-label=/.test(m[0]));
  if (unnamed.length) problems.push(`${where}: ${unnamed.length} icon buttons without a name`);
}

for (const tech of techs) for (const level of [1, 3, 6, 11, 18, 20]) for (const extra of states(tech)) {
  const used = [];
  const items = data.filter((i) => i.flags?.jjk5e?.technique === tech && (Number(i.flags.jjk5e.level) || 1) <= level)
    .map((i) => ({ ...i, system: { ...i.system, uses: i.system.uses && { ...i.system.uses, max: Number(i.system.uses.max) || (String(i.system.uses.max ?? "") ? 1 : 0) },
      activities: new Map(Object.entries(i.system.activities ?? {}).map(([k, a]) => [k, { ...a, id: k, use: async () => { used.push(k); } }])) } }));
  const flags = { technique: tech, techTrackers: {}, ...(extra.flags ?? {}) };
  const actor = { id: `a${panels.length}`, name: `${tech} ${level}`, isOwner: true, effects: extra.effects ?? [], items, getFlag: (_n, k) => flags[k],
    update: async () => {}, testUserPermission: () => true,
    system: { details: { level }, attributes: { prof: Math.floor((level + 7) / 4), hp: { max: 10 * level } },
      abilities: Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((k) => [k, { mod: 3 }])) } };
  const key = `${tech} L${level}${extra.flags || extra.effects ? " (state)" : ""}`;
  if (level === 11 && !choices.has(tech) && ["Pachinko Fever", "Blood Manipulation"].includes(tech)) {
    const item = items.find(i => /Idle Death Gamble|^Blood Techniques$/i.test(i.name));
    if (item) choices.set(tech, { html: tt.choiceTable({ ...item, actor }), ids: [...item.system.activities.keys()] });
  }
  let html;
  try { html = tt.panelSection(actor); } catch (e) { problems.push(`${key}: panel threw ${e.message}`); continue; }
  if (!html) continue;
  await check(actor, items, used, html, key);
  panels.push({ key, html });
  snapshot[key] = buttons(html);
  for (const wid of ["panel", "guide", ...tt.trackersFor(actor).filter((d) => d.panel).map((d) => d.id)]) {
    let body;
    try { body = tt.trackerWindowBody(actor, wid); } catch (e) { problems.push(`${key} [${wid}]: window threw ${e.message}`); continue; }
    if (!body || /jjk-tt-empty/.test(body)) continue;
    await check(actor, items, used, body, `${key} [${wid}]`);
    windows.push({ key: `${key} [${wid}]`, html: body });
    snapshot[`${key} [${wid}]`] = buttons(body);
  }
}

const out = arg("--out");
if (out) {
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "choices.json"), JSON.stringify({ render: tt.renderTechniqueChoice.toString(), cases: [...choices.values()] }));
  fs.writeFileSync(path.join(out, "panels.json"), JSON.stringify(panels));
  fs.writeFileSync(path.join(out, "windows.json"), JSON.stringify(windows));
}
if (arg("--snapshot")) fs.writeFileSync(arg("--snapshot"), JSON.stringify(snapshot));
if (arg("--compare")) {
  const old = JSON.parse(fs.readFileSync(arg("--compare"), "utf8"));
  for (const [k, list] of Object.entries(old)) {
    if (!snapshot[k]) continue;
    const a = new Set(list), b = new Set(snapshot[k]);
    const lost = [...a].filter((x) => !b.has(x)), added = [...b].filter((x) => !a.has(x));
    if (lost.length || added.length) problems.push(`${k}: buttons changed (lost ${lost.join(", ") || "none"}; new ${added.join(", ") || "none"})`);
  }
}
console.log(JSON.stringify({ techniques: techs.length, panels: panels.length, windows: windows.length, clicks, problems: problems.slice(0, 40), total: problems.length }, null, 1));
process.exitCode = problems.length ? 1 : 0;
