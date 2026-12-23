#!/usr/bin/env node
/**
 * Collects what the module really shows while it is used (3.41): every dialog, by the line of code that opens it, and
 * every kind of chat card. The emulator uses each activity of the compendium; the result is drawn and checked in Chrome
 * by tools/ui-qa/surfaces.cjs.
 *
 *   node tools/emulator/surfaces.mjs [--lang es|en] [--out tools/ui-qa/out/surfaces.json]
 *
 * Reports the dialogs no use reached, texts with raw values and buttons without a label.
 */
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (typeof vm.SourceTextModule !== "function") {
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const { createWorld, addCharacter, addTarget, ROOT } = await import("./world.mjs");
const argv = process.argv.slice(2), opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const lang = opt("lang", "es"), out = opt("out", path.join(ROOT, "tools/ui-qa/out/surfaces.json"));
const docs = (pack) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/jjk5e-${pack}.json`), "utf8")).documents;
const TECH = docs("techniques"), FEATS = docs("feats"), CREATURES = docs("shikigami");
const REST = [...docs("class-features"), ...docs("equipment"), ...docs("backgrounds").filter((d) => d.type !== "background"), ...docs("races").filter((d) => d.type !== "race")];
const techniques = [...new Set(TECH.map((d) => d.flags?.jjk5e?.technique).filter(Boolean))].sort();
const dialogs = new Map(), cards = new Map(), notices = new Map(), errors = [];
process.on("unhandledRejection", (e) => errors.push(String(e?.stack ?? e).slice(0, 300)));
const siteOf = () => { for (const line of new Error().stack.split("\n").slice(2)) { const m = /scripts\/([\w.-]+):(\d+)/.exec(line); if (m) return `${m[1]}:${m[2]}`; } return "?"; };
const html = (content) => (content == null ? "" : typeof content === "string" ? content : content.outerHTML ?? String(content));

async function world() {
  const w = await createWorld({ profile: "v14", midi: true, lang });
  for (const d of CREATURES) w.addActor(structuredClone(d));
  const find = w.context.fromUuid, stand = [...w.game.actors].at(-1); w.context.fromUuid = async (uuid, ...rest) => (await find(uuid, ...rest)) ?? (/^Compendium\.dnd5e\.monsters\./.test(uuid ?? "") ? stand : null);
  w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
  const D = w.context.foundry.applications.api.DialogV2;
  for (const kind of ["wait", "prompt", "confirm"]) {
    const answer = D[kind];
    D[kind] = async (options = {}) => {
      const site = siteOf(), content = html(options.content), old = dialogs.get(site), n = (old?.n ?? 0) + 1;
      const buttons = kind === "confirm" ? [{ label: options.yes?.label ?? (lang === "es" ? "Sí" : "Yes"), icon: options.yes?.icon }, { label: options.no?.label ?? "No", icon: options.no?.icon }]
        : (options.buttons ?? [options.ok ?? {}]).map((b) => ({ label: b.label ?? (kind === "prompt" ? "Confirm" : ""), icon: b.icon ?? "", action: b.action ?? "" }));
      // The longest content of each dialog is the one that breaks first.
      if (!old || content.length > old.content.length) dialogs.set(site, { site, kind, n, title: options.window?.title ?? "", classes: options.classes ?? [], width: options.position?.width ?? null, resizable: options.window?.resizable === true, content, buttons });
      else old.n = n;
      return answer(options);
    };
  }
  return w;
}
const shape = (text) => text.replace(/<[^>]+>/g, (tag) => tag.replace(/\s(?:data-[\w-]+|id|title|aria-label|src|href|style|value)="[^"]*"/g, "")).replace(/>[^<]+</g, "><").replace(/\d+/g, "n");
function keepCards(w, where) {
  for (const message of w.chat.splice(0)) {
    const content = String(message.content ?? "");
    if (!content.trim()) continue;
    const key = shape(content), old = cards.get(key);
    if (!old || content.length > old.content.length) cards.set(key, { where, content, flags: message.flags ?? {}, alias: message.speaker?.alias ?? "Tester" });
  }
  for (const note of w.notes.splice(0)) notices.set(String(note[1]).replace(/\d+/g, "n"), where);
}
async function useAll(w, actor, foe, items, label) {
  const combat = await w.startCombat(actor, foe);
  for (const item of items) for (const activity of [...item.system.activities?.values?.() ?? []]) {
    actor.system.attributes.hp.value = 100; foe.system.attributes.hp.value = 90000;
    const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool); pool.system.uses.spent = 0;
    w.foundryExtra.target(foe);
    try { await activity.use({}, { configure: false }, {}); await w.settle(); } catch (e) { errors.push(`${label} · ${item.name}: ${String(e?.stack ?? e).slice(0, 300)}`); }
    await combat.next(); await combat.next(); await w.settle();
    keepCards(w, `${label} · ${item.name} → ${activity.name}`);
  }
  await combat.end(); await actor.longRest({ dialog: false, chat: false }); await w.settle(); keepCards(w, `${label} · long rest`);
  for (const e of w.errors.splice(0)) errors.push(`${label}: ${String(e?.stack ?? e).slice(0, 300)}`);
  w.dispose?.();
}
async function hero(w, list, technique) {
  const actor = addCharacter(w, { name: "Yuta Okkotsu", level: 20, ce: 500, items: list, flags: { jjk5e: { ...(technique ? { technique } : {}), refinement: 200 } } }), foe = addTarget(w, { name: "Enemy", hp: 90000 });
  w.foundryExtra.placeToken(actor, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(foe, { x: 1100, y: 1000, disposition: -1 });
  await w.settle();
  return [actor, foe];
}
const base = ["Reverse Cursed Technique", "Cursed Technique Reversal"];
for (const technique of techniques) {
  const w = await world(), own = [...TECH.filter((d) => d.flags?.jjk5e?.technique === technique), ...FEATS.filter((d) => d.flags?.jjk5e?.forTechniques?.includes(technique))], [actor, foe] = await hero(w, [...base, ...own], technique);
  await useAll(w, actor, foe, [...actor.items].filter((i) => i.flags?.jjk5e && !i.flags.jjk5e.cePool), technique);
}
const loose = [...FEATS.filter((d) => !d.flags?.jjk5e?.forTechniques?.length), ...REST].filter((d) => Object.keys(d.system?.activities ?? {}).length);
for (let i = 0; i < loose.length; i += 25) { const w = await world(), names = new Set(loose.slice(i, i + 25).map((d) => d._id)), [actor, foe] = await hero(w, [...base, ...loose.slice(i, i + 25)], "Limitless"); await useAll(w, actor, foe, [...actor.items].filter((item) => names.has(item._id) || loose.slice(i, i + 25).some((d) => d.name === item.name)), `loose ${i}`); }

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ lang, dialogs: [...dialogs.values()], cards: [...cards.values()], notices: [...notices] }, null, 1));
const raw = /\bundefined\b|\bNaN\b|\[object|JJK5E\.[A-Z]\w+\.|\{\w+\}/, text = (value) => value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const problems = [...[...dialogs.values()].flatMap((d) => [raw.test(`${d.title} ${text(d.content)} ${d.buttons.map((b) => b.label).join(" ")}`) && `raw text in the dialog ${d.site}: ${(`${d.title} ${text(d.content)}`).match(new RegExp(`.{0,40}(?:${raw.source}).{0,30}`))?.[0]}`, d.buttons.some((b) => !b.label) && `button without a label: ${d.site}`]),
  ...[...cards.values()].map((c) => raw.test(text(c.content)) && `raw text in a card: ${c.where}: ${text(c.content).match(new RegExp(`.{0,40}(?:${raw.source}).{0,30}`))?.[0]}`), ...[...notices].map(([n, where]) => raw.test(n) && `raw text in a notice: ${where}: ${n}`)].filter(Boolean);
console.log(JSON.stringify({ dialogs: dialogs.size, cards: cards.size, notices: notices.size, problems: problems.length, errors: errors.length }));
for (const line of [...new Set([...problems, ...errors])].slice(0, 60)) console.log(`- ${line}`);
process.exit(problems.length || errors.length ? 1 : 0);
