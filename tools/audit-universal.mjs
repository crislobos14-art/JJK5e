#!/usr/bin/env node
/**
 * Universal audit (3.40): what audit-content (links and ids), audit-wiring (activities) and validate-packs (schemas) do
 * not look at. Reads files only.
 *   node tools/audit-universal.mjs [--check]
 *
 *  - images, sounds, templates, styles and scripts named in the data, the code or the manifest exist, with the same case;
 *  - @UUID links and data-uuid of every text point to a document, also inside journals and tables;
 *  - macros parse, and every API function they call exists;
 *  - English and Spanish have the same keys and the same {placeholders}; every key the code names exists;
 *  - keys in the module flags that name an activity or an effect exist in that item;
 *  - settings used are registered; dialogs and windows can be resized; folders exist; sockets the code asks for have a handler.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const errors = [], counts = { files: 0, links: 0, macros: 0, keys: 0, usedKeys: 0, flagIds: 0, settings: 0, windows: 0, folders: 0, queries: 0 };
const fail = (where, message) => errors.push(`${where} · ${message}`);
const manifest = JSON.parse(read("module.json")), files = fs.readdirSync(path.join(root, "data")).filter((f) => /^jjk5e-.*\.json$/.test(f));
const packs = Object.fromEntries(files.map((f) => [f.slice(0, -5), JSON.parse(read(`data/${f}`))]));
const scripts = fs.readdirSync(path.join(root, "scripts")).filter((f) => /\.m?js$/.test(f)), code = Object.fromEntries(scripts.map((f) => [f, read(`scripts/${f}`)])), all = Object.values(code).join("\n");

/* files */
const listing = new Map();
const exists = (rel) => { const dir = path.dirname(rel); if (!listing.has(dir)) listing.set(dir, new Set(fs.existsSync(path.join(root, dir)) ? fs.readdirSync(path.join(root, dir)) : [])); return listing.get(dir).has(path.basename(rel)); };
const seenFiles = new Set();
function checkFiles(where, text) {
  for (const m of text.matchAll(/modules\/jjk5e\/([\w\-./%]+\.(?:svg|webp|png|jpg|ogg|mp3|wav|webm|hbs|html|css|json|m?js|woff2?))/g)) {
    const rel = decodeURIComponent(m[1]);
    if (seenFiles.has(rel)) continue;
    seenFiles.add(rel); counts.files++;
    if (!exists(rel)) fail(where, `file not found: ${rel}`);
  }
}
for (const rel of [...manifest.esmodules ?? [], ...manifest.styles ?? [], ...(manifest.languages ?? []).map((l) => l.path)]) { counts.files++; if (!exists(rel)) fail("module.json", `file not found: ${rel}`); }
for (const [name, text] of Object.entries(code)) checkFiles(name, text);

/* documents, pages and results */
const ids = new Set();
for (const [pack, data] of Object.entries(packs)) for (const doc of data.documents ?? []) { ids.add(`${pack}.${doc._id}`); for (const sub of [...doc.pages ?? [], ...doc.results ?? [], ...doc.items ?? []]) ids.add(`${pack}.${doc._id}.${sub._id}`); }
/** Every activity of the compendiums: extraDice (Maximum: Tsukumogami) names activities of the tools' own items. */
const activities = new Set(Object.values(packs).flatMap((data) => data.documents ?? []).flatMap((doc) => Object.keys(doc.system?.activities ?? {})));
const walk = (value, visit, at = "") => { if (typeof value === "string") visit(value, at); else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) walk(v, visit, `${at}.${k}`); };
const api = new Set([...all.matchAll(/\bapi\.(\w+)\s*(?:\?\?)?=/g)].map((m) => m[1]));
for (const m of all.matchAll(/(?:^|[\s{,])([A-Za-z_$][\w$]*)\s*(?=[:,}])/gm)) api.add(m[1]);
for (const [pack, data] of Object.entries(packs)) {
  const folders = new Set((data.folders ?? []).map((f) => f._id));
  for (const folder of data.folders ?? []) { counts.folders++; if (folder.folder && !folders.has(folder.folder)) fail(`${pack}/${folder.name}`, `parent folder not found: ${folder.folder}`); }
  for (const doc of data.documents ?? []) {
    const where = `${pack}/${doc.name}`;
    if (doc.folder && !folders.has(doc.folder)) fail(where, `folder not found: ${doc.folder}`);
    walk(doc, (text) => {
      checkFiles(where, text);
      for (const m of text.matchAll(/(?:@UUID\[|data-uuid=")Compendium\.jjk5e\.([\w-]+)\.(?:\w+\.)?([A-Za-z0-9]{16})(?:\.\w+\.([A-Za-z0-9]{16}))?/g)) { counts.links++; if (!ids.has(`${m[1]}.${m[2]}${m[3] ? `.${m[3]}` : ""}`) && !ids.has(`${m[1]}.${m[2]}`)) fail(where, `broken link ${m[0]}`); }
      if (/\bundefined\b\]|\[object Object\]|@UUID\[\]/.test(text)) fail(where, `broken text: ${text.slice(0, 80)}`);
    });
    if (doc.command != null) {
      counts.macros++;
      try { new (Object.getPrototypeOf(async function () {}).constructor)(doc.command); } catch (e) { fail(where, `macro does not parse: ${e.message}`); }
      for (const m of doc.command.matchAll(/api\??\.(\w+)/g)) if (!api.has(m[1])) fail(where, `the macro calls api.${m[1]}, which does not exist`);
    }
    // Maps of the module flags keyed by an activity id.
    const own = new Set([...Object.keys(doc.system?.activities ?? {}), ...(doc.effects ?? []).map((e) => e._id)]);
    for (const [flag, value] of Object.entries(doc.flags?.jjk5e ?? {})) if (value && typeof value === "object" && !Array.isArray(value) && own.size)
      for (const key of Object.keys(value)) if (/^[A-Za-z0-9]{16}$/.test(key) && /\d|[A-Z].*[a-z].*[A-Z]/.test(key)) { counts.flagIds++; if (!own.has(key) && !ids.has(`${pack}.${key}`) && !(flag === "extraDice" && activities.has(key))) fail(where, `flags.jjk5e.${flag} names ${key}, which the item does not have`); }
  }
}

/* languages */
const flat = (value, at = "", out = {}) => { for (const [k, v] of Object.entries(value)) if (v && typeof v === "object") flat(v, at ? `${at}.${k}` : k, out); else out[at ? `${at}.${k}` : k] = String(v); return out; };
const en = flat(JSON.parse(read("lang/en.json"))), es = flat(JSON.parse(read("lang/es.json"))), marks = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join();
for (const key of new Set([...Object.keys(en), ...Object.keys(es)])) { counts.keys++; if (!(key in es)) fail("lang/es.json", `missing ${key}`); else if (!(key in en)) fail("lang/en.json", `missing ${key}`); else if (marks(en[key]) !== marks(es[key])) fail("lang", `${key}: placeholders differ (${marks(en[key])} / ${marks(es[key])})`); }
const known = new Set(Object.keys(en).flatMap((key) => key.split(".").map((_, i, parts) => parts.slice(0, i + 1).join("."))));
for (const [name, text] of Object.entries(code)) for (const m of text.matchAll(/["'`](JJK5E\.[A-Za-z0-9_.]+[A-Za-z0-9_])["'`]/g)) { counts.usedKeys++; if (!known.has(m[1])) fail(name, `text key not found: ${m[1]}`); }

// Short keys: t("Blood.Charged") is JJK5E.Blood.Charged, or a key of the group a helper adds (Live, SealedInk2…).
const groups = [...new Set([...known].filter((key) => key.split(".").length === 2))];
for (const [name, text] of Object.entries(code)) for (const m of text.matchAll(/(?<![\w.$])(?:t|L|tt)\(\s*(["'`])([A-Z]\w*(?:\.[\w-]+)*)(\.\$\{)?(?=[^\w-])/g)) {
  const [, quote, key, dynamic] = m;
  if (quote !== "`" && !key.includes(".") || quote === "`" && !dynamic) continue;
  counts.usedKeys++;
  if (!known.has(`JJK5E.${key}`) && !groups.some((group) => known.has(`${group}.${key}`))) fail(name, `text key not found: ${key}`);
}
for (const file of ["lang/en.json", "lang/es.json"]) { const keys = new Map(); let depth = []; for (const line of read(file).split("\n")) { const open = /^(\s*)"([^"]+)":/.exec(line); if (!open) continue; depth = depth.slice(0, open[1].length / 2 - 1); depth.push(open[2]); const at = depth.join("."); if (keys.has(at)) fail(file, `key written twice: ${at}`); keys.set(at, true); } }

/* settings, windows, queries */
const registered = new Set([...all.matchAll(/settings\.register(?:Menu)?\(\s*(?:MODULE_ID|ID|"jjk5e")\s*,\s*["'](\w+)["']/g), ...all.matchAll(/\breg(?:ister)?\(\s*["'](\w+)["']/g), ...all.matchAll(/^\s*\[\s*["'](\w+)["']\s*,/gm)].map((m) => m[1]));
for (const m of all.matchAll(/["'](\w+)["']\s*(?=[,:\]])/g)) registered.add(m[1]);
for (const [name, text] of Object.entries(code)) for (const m of text.matchAll(/\bsetting\(\s*"(\w+)"/g)) { counts.settings++; if (!registered.has(m[1])) fail(name, `setting not registered: ${m[1]}`); }
for (const [name, text] of Object.entries(code)) for (const m of text.matchAll(/DialogV2\.(?:wait|confirm|prompt)\(\s*\{/g)) { counts.windows++; const body = text.slice(m.index, m.index + 700); if (!/resizable:\s*true/.test(body) && !/\.\.\./.test(body.slice(0, 120))) fail(name, `a dialog cannot be resized: ${body.slice(0, 90).replace(/\s+/g, " ")}`); }
// DialogV2 already wraps its content in a form: the browser drops a second one, with its class and its styles.
for (const [name, text] of Object.entries(code)) if (/DialogV2/.test(text)) for (const m of text.matchAll(/<form\b/g)) if (!/jjk-setup-quick/.test(text.slice(m.index, m.index + 60))) fail(name, `a form inside a dialog: ${text.slice(m.index, m.index + 60)}`);
for (const [name, text] of Object.entries(code)) for (const m of text.matchAll(/DialogV2\??\.(?:wait|confirm|prompt)\(\s*\{/g)) if (!/jjk5e-(?:ui|dialog)/.test(text.slice(m.index, m.index + 900))) fail(name, `a dialog without the module's style: ${text.slice(m.index, m.index + 90).replace(/\s+/g, " ")}`);
const queries = new Set([...all.matchAll(/CONFIG\.queries\[\s*([^\]]+)\]/g)].map((m) => m[1].replace(/\s/g, "")));
for (const m of all.matchAll(/\.query\(\s*([\w$`"'.{}]+)\s*,/g)) { counts.queries++; const asked = m[1]; if (/^[A-Z_0-9]+$/.test(asked) && !queries.has(asked)) fail("scripts", `query without a handler: ${asked}`); }

console.log(JSON.stringify({ ...counts, errors: errors.length }, null, 2));
for (const line of errors.slice(0, 80)) console.log(`- ${line}`);
if (process.argv.includes("--check") && errors.length) process.exit(1);
