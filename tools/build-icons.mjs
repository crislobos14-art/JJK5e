#!/usr/bin/env node
/**
 * Draws the module's icons in its Sealed Ink style: an ink disc, a bone drawing and the colour of the identity family
 * (scripts/jjk-identity.mjs). Creature tokens have their own script (tools/build-tokens.mjs).
 *
 * icons/ICONS.tsv says what each icon is: file, family and motif (a drawing of tools/icon-art.mjs). To change an icon,
 * change its line and run this script. A file that ends in -domain gets the closed ring of a domain. A motif followed by
 * #1 to #4 or #s also shows its grade: that many dots, or a star for a special grade.
 *
 * Usage: node tools/build-icons.mjs [--check] [--generic]
 *   --check    report what is missing or differs, and any letter placeholder (exit 1 if any)
 *   --generic  also give an icon (icons/items/<name>.svg) to every pack document that still uses a generic Foundry icon
 *              (icons/svg/*.svg) and is listed in tools/item-icons.json (name -> [family, motif])
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MOTIFS, STEEL, at, frame, rank } from "./icon-art.mjs";
import { CREATURES } from "./build-tokens.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2), LIST = path.join(ROOT, "icons", "ICONS.tsv");
globalThis.Hooks ??= { once() {}, on() {} };
const { FAMILIES } = await import(path.join(ROOT, "scripts/jjk-identity.mjs"));

/** Techniques known by one creature share its drawing. */
const ART = { ...MOTIFS, insects: () => CREATURES["insect-swarm"][1], centipede: () => CREATURES["cursed-centipede"][1], yamata: () => CREATURES["yamata-no-orochi"][1] };
/** The family's colour, kept strong enough to read on ink and apart from the bone of the drawing. */
function accentOf(family) {
  const [h, s, l] = FAMILIES[family] ?? FAMILIES.ce;
  // Pure greens look neon next to the bone: they stay at the tone of the tokens.
  return s < 5 ? STEEL : `hsl(${h},${Math.max(48, Math.min(h > 80 && h < 160 ? 50 : 72, s))}%,${Math.max(48, Math.min(62, l))}%)`;
}
export function render(rel, family, motif) {
  const [drawing, grade] = motif.split("#");
  if (!ART[drawing]) throw new Error(`${rel}: no motif «${drawing}» in tools/icon-art.mjs`);
  const accent = accentOf(family), art = grade ? at(ART[drawing](accent), 128, 108, 0.86) + rank(grade) : ART[drawing](accent), name = path.basename(rel, ".svg");
  return frame(accent, art, name.replace(/-/g, " "), { size: 128, domain: name.endsWith("-domain"), source: "tools/build-icons.mjs", kind: "icon" });
}
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const rows = new Map(fs.readFileSync(LIST, "utf8").split("\n").slice(1).filter(Boolean).map((l) => { const [rel, family, motif] = l.split("\t"); return [rel, [family, motif]]; }));

if (args.includes("--check")) {
  const bad = [...rows].filter(([rel, [family, motif]]) => { const f = path.join(ROOT, rel); return !fs.existsSync(f) || fs.readFileSync(f, "utf8") !== render(rel, family, motif); }).map(([rel]) => `${rel}: missing or out of date`);
  for (const f of walk(path.join(ROOT, "icons"))) if (f.endsWith(".svg") && /<text[\s>]/.test(fs.readFileSync(f, "utf8"))) bad.push(`${path.relative(ROOT, f)}: letter placeholder`);
  for (const b of bad) console.log(b);
  console.log(`${rows.size} icons checked, ${bad.length} problem(s)`);
  process.exit(bad.length ? 1 : 0);
}
if (args.includes("--generic")) {
  const MAP = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "item-icons.json"), "utf8")), missing = new Set();
  const slug = (name) => name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  for (const file of walk(path.join(ROOT, "src", "packs")).filter((f) => f.endsWith(".json") && !path.basename(f).startsWith("_folder_"))) {
    const doc = JSON.parse(fs.readFileSync(file, "utf8"));
    let changed = false;
    const visit = (d) => {
      if (/^icons\/svg\/[\w-]+\.svg$/.test(String(d?.img ?? "")) && d.name) {
        if (!MAP[d.name]) missing.add(d.name);
        else {
          const rel = `icons/items/${slug(d.name)}.svg`;
          rows.set(rel, MAP[d.name]);
          d.img = `modules/jjk5e/${rel}`; changed = true;
        }
      }
      for (const child of d?.items ?? []) visit(child);
    };
    visit(doc);
    if (changed) fs.writeFileSync(file, `${JSON.stringify(doc, null, 1)}\n`);
  }
  if (missing.size) console.log(`No entry in tools/item-icons.json for: ${[...missing].join(", ")}`);
}
for (const [rel, [family, motif]] of rows) {
  fs.mkdirSync(path.dirname(path.join(ROOT, rel)), { recursive: true });
  fs.writeFileSync(path.join(ROOT, rel), render(rel, family, motif));
}
fs.writeFileSync(LIST, `icon\tfamily\tmotif\n${[...rows].map(([rel, r]) => [rel, ...r].join("\t")).sort().join("\n")}\n`);
console.log(`${rows.size} icons drawn from icons/ICONS.tsv`);
