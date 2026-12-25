#!/usr/bin/env node
/**
 * Every feat, taken and taken away: node tools/emulator/feats.mjs [--no-midi] [--level 12] [--use] [--feat "Immense Cursed Energy"] [--json file]
 *
 *  - what the sheet has before, with the feat, after preparing it again, and after removing the feat;
 *  - reports errors, numbers that grow each time the sheet is prepared, and anything that stays behind;
 *  - twice: what a second copy adds on top of the first, for the feats that the manual lets you take only once.
 *
 *  - with --use, each of its actions is used before removing it: no effect of the feat may stay on the actor.
 *
 * The requirements are not met here on purpose: the GM can add any feat. Exit code 1 when something failed.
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
const uses = argv.includes("--use"), midi = !argv.includes("--no-midi"), level = Number(opt("level", 12)), only = opt("feat", null);
const docs = (pack) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/jjk5e-${pack}.json`), "utf8")).documents;
const feats = docs("feats").filter((d) => !only || d.name === only), techniques = docs("techniques");

// The third resource and `ceNow` mirror the CE pool: the module writes them the first time that a sheet changes.
const CREATURES = uses ? ["shikigami"].flatMap(docs).filter((d) => d.type === "npc") : [];
const SKIP = /^(_|effects$|items$|flags$|prototypeToken$|token$|statuses$|tertiary$)/;
/** The numbers and words of a sheet, flat. Functions, documents and cycles stay out. */
function flat(value, prefix = "", out = {}, depth = 0) {
  if (value === null || value === undefined || typeof value === "function" || depth > 7) return out;
  if (value instanceof Set || (value?.[Symbol.iterator] && typeof value !== "string" && !Array.isArray(value))) { out[prefix] = [...value].map((x) => (typeof x === "object" ? "·" : String(x))).sort().join(","); return out; }
  if (Array.isArray(value)) { out[prefix] = value.map((x) => (typeof x === "object" ? "·" : String(x))).join(","); return out; }
  if (typeof value !== "object") { out[prefix] = value; return out; }
  for (const [key, x] of Object.entries(value)) if (!SKIP.test(key)) flat(x, prefix ? `${prefix}.${key}` : key, out, depth + 1);
  return out;
}
const sheet = (actor) => { const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool); return { ...flat(actor.system), "ce.max": Number(pool?.system.uses?.max), items: [...actor.items].map((i) => i.name).sort().join("|"), effects: [...actor.effects].map((e) => e.name).sort().join("|"), flags: JSON.stringify(Object.keys(actor.flags?.jjk5e ?? {}).filter((k) => k !== "ceNow").sort()) }; };
const diff = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => String(a[k] ?? "") !== String(b[k] ?? "")).map((k) => [k, [a[k] ?? null, b[k] ?? null]]));
/** A feat that opens dnd5e's advancement window would wait for a person: pick one that does not. */
const simple = new Set(docs("feats").filter((d) => !Object.keys(d.system.advancement ?? {}).length && !d.flags?.jjk5e?.gives && !d.flags?.jjk5e?.choices).map((d) => d._id));
const plain = (form) => { const list = form.querySelector('select[name="pick"]'), row = list && [...list.options].find((o) => simple.has(o.value.split(".").at(-1))); if (row) list.value = row.value; };
const rows = [], bad = { errors: [], grows: [], left: [], twice: [] };

for (const feat of feats) {
  const f = feat.flags?.jjk5e ?? {}, technique = f.forTechniques?.[0] ?? "Limitless", w = await createWorld({ profile: "v14", midi });
  try {
    const actor = addCharacter(w, { level, items: techniques.filter((d) => d.flags?.jjk5e?.technique === technique && !d.flags.jjk5e.reversal && (Number(d.flags.jjk5e.level) || 0) <= level).map((d) => structuredClone(d)), flags: { jjk5e: { technique } } });
    w.foundryExtra.placeToken(actor, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(addTarget(w, { hp: 50 }), { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs({ pick: plain });
    if (uses) for (const d of CREATURES.filter((x) => JSON.stringify(feat).includes(x._id))) w.addActor(structuredClone(d));
    const rest = async (n = 8) => { for (let i = 0; i < n; i++) await w.settle(); }, prepare = async () => { actor.prepare?.(); await rest(3); };
    await prepare();
    const before = sheet(actor), [first] = await actor.createEmbeddedDocuments("Item", [structuredClone(feat)]);
    await rest(); await prepare();
    const taken = sheet(actor); await prepare(); await prepare();
    const again = sheet(actor), grows = diff(taken, again);
    const [second] = await actor.createEmbeddedDocuments("Item", [structuredClone({ ...feat, _id: undefined })]); await rest(); await prepare();
    const twice = diff({ ...taken, items: "" }, { ...sheet(actor), items: "" });
    const orphans = () => [...actor.effects].filter((e) => !e.transfer && (String(e.origin ?? "").includes(first.id) || String(e.origin ?? "").includes(second.id))).map((e) => e.name);
    if (uses) for (const activity of [...actor.items.get(first.id).system.activities.values()]) { try { await activity.use({}, { configure: false }, {}); } catch (err) { bad.errors.push([feat.name, `${activity.name}: ${String(err?.stack ?? err).slice(0, 300)}`]); } await rest(4); }
    await actor.deleteEmbeddedDocuments("Item", [second.id]); await rest(); await actor.deleteEmbeddedDocuments("Item", [first.id]); await rest(); await prepare();
    const left = uses ? (orphans().length ? { effects: orphans() } : {}) : diff(before, sheet(actor)), gives = diff({ ...before, items: "" }, { ...taken, items: "" });
    rows.push({ name: feat.name, technique: f.forTechniques?.join(", ") ?? "", automation: f.automation, gives, twice, left });
    if (Object.keys(grows).length) bad.grows.push([feat.name, grows]);
    if (Object.keys(left).length) bad.left.push([feat.name, left]);
    // The manual says which ones can be taken again; the rest should not add up.
    const numbers = Object.fromEntries(Object.entries(twice).filter(([, [a, b]]) => typeof b === "number" && a !== b));
    if (!uses && Object.keys(numbers).length && !/multiple times|more than once|be repeated|stackable|several times/i.test(feat.system.description?.value ?? "")) bad.twice.push([feat.name, numbers]);
    for (const e of w.errors) bad.errors.push([feat.name, String(e?.stack ?? e).slice(0, 300)]);
  } catch (err) { bad.errors.push([feat.name, String(err?.stack ?? err).slice(0, 400)]); }
  w.dispose?.();
}
console.log(`${rows.length} feat(s) · level ${level} · Midi ${midi ? "on" : "off"}`);
console.log(`${bad.errors.length} error(s) · ${bad.grows.length} that grow · ${bad.left.length} that leave something · ${bad.twice.length} that add up when taken twice`);
for (const [title, list] of [["Errors", bad.errors], ["Grow each time the sheet is prepared", bad.grows], ["Left behind after removing it", bad.left], ["Add up when taken twice", bad.twice]]) if (list.length) { console.log(`\n${title}`); for (const [name, what] of list) console.log(`- ${name}: ${typeof what === "string" ? what : (title.startsWith("Add") ? Object.keys(what).slice(0, 4).join(", ") : JSON.stringify(what).slice(0, 400))}`); }
if (opt("json", null)) fs.writeFileSync(opt("json"), JSON.stringify(rows, null, 1));
process.exit(bad.errors.length || bad.grows.length || bad.left.length ? 1 : 0);
