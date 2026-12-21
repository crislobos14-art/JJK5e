// Automation coverage matrix (3.22): per compendium and per innate technique, how many features are automated,
// partial, assisted or manual, and how many have mechanics but no classification yet (pending verification).
// Usage: node tools/coverage-matrix.mjs [--write] [--check]
//   --write  saves docs/matriz-automatizacion.md
//   --check  fails when the saved matrix differs from the compendium data
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(root, "docs/matriz-automatizacion.md");
const flags = new Set(process.argv.slice(2));
const load = (name) => JSON.parse(fs.readFileSync(path.join(root, `data/jjk5e-${name}.json`), "utf8")).documents;
const PACKS = [["techniques", "Técnicas innatas"], ["feats", "Dotes"], ["class-features", "Rasgos de clase"],
  ["equipment", "Equipo"], ["races", "Orígenes"], ["backgrounds", "Trasfondos"]];
const STATES = ["automated", "partial", "assisted", "manual"];

/** automated | partial | assisted | manual | pending (mechanics, no class) | text (no activity, no effect). */
export function status(doc) {
  const s = doc.flags?.jjk5e?.automation;
  if (STATES.includes(s)) return s;
  const types = Object.values(doc.system?.activities ?? {}).map((a) => a.type), effects = (doc.effects ?? []).length;
  // A plain weapon attack or a healing draught is resolved by dnd5e itself.
  if (!effects && types.length && ((doc.type === "weapon" && types.every((t) => t === "attack")) ||
      (doc.type === "consumable" && types.every((t) => t === "heal")))) return "native";
  return types.length || effects ? "pending" : "text";
}
const kind = (d) => /^Domain Expansion/i.test(d.name) ? "domain" : /^Maximum/i.test(d.name) ? "maximum" : d.flags?.jjk5e?.reversal ? "reversal" : "";
const pct = (n, t) => (t ? Math.round((100 * n) / t) : 0) + " %";
const cell = (s) => String(s).replace(/\|/g, "\\|");

const lines = ["# Matriz de automatización", "",
  "Generada con `node tools/coverage-matrix.mjs --write` a partir de los compendios. La CI comprueba que esté al día.", "",
  "Estados:", "",
  "- **Automatizado**: el módulo hace todo lo que pide el manual.",
  "- **Parcial**: el módulo hace una parte; la nota del rasgo dice qué queda a mano.",
  "- **Asistido**: el módulo prepara la tirada o el efecto y el jugador lo confirma.",
  "- **Manual**: se resuelve en la mesa; el rasgo lo explica.",
  "- **Nativo**: un arma o un consumible corriente que resuelve dnd5e sin ayuda del módulo.",
  "- **Pendiente**: tiene actividades o efectos, pero nadie lo ha clasificado todavía. No se da por automatizado.",
  "- **Texto**: no tiene mecánica propia (descripción, regla o resumen de la técnica).", "",
  "Que un rasgo figure como automatizado significa que sus datos y sus pruebas en Node lo cubren. La prueba en un mundo de Foundry con Midi-QOL y DAE sigue pendiente salvo que su auditoría diga lo contrario.", "",
  "## Por compendio", "",
  "| Compendio | Total | Automatizado | Nativo | Parcial | Asistido | Manual | Pendiente | Texto | Cobertura con mecánica |",
  "|---|---|---|---|---|---|---|---|---|---|"];
for (const [name, label] of PACKS) {
  const docs = load(name);
  const c = Object.fromEntries(["automated", "native", "partial", "assisted", "manual", "pending", "text"].map((k) => [k, 0]));
  for (const d of docs) c[status(d)]++;
  const mech = docs.length - c.text;
  lines.push(`| ${label} | ${docs.length} | ${c.automated} | ${c.native} | ${c.partial} | ${c.assisted} | ${c.manual} | ${c.pending} | ${c.text} | ${pct(c.automated + c.native, mech)} automatizado, ${pct(c.automated + c.native + c.partial + c.assisted, mech)} con ayuda |`);
}

lines.push("", "## Por técnica innata", "",
  "Rasgos de la técnica (sin contar el resumen «Innate Technique»), con sus inversiones, técnicas Maximum y expansiones de dominio.", "",
  "| Técnica | Rasgos | Acciones | Automatizado | Parcial | Asistido / manual | Pendiente | Inversiones | Maximum | Dominio |",
  "|---|---|---|---|---|---|---|---|---|---|");
const techs = load("techniques");
const byTech = new Map();
for (const d of techs) {
  const t = d.flags?.jjk5e?.technique;
  if (!t || status(d) === "text") continue;
  if (!byTech.has(t)) byTech.set(t, []);
  byTech.get(t).push(d);
}
const detail = [];
for (const t of [...byTech.keys()].sort((a, b) => a.localeCompare(b))) {
  const list = byTech.get(t);
  const n = (s) => list.filter((d) => status(d) === s).length;
  const k = (x) => list.filter((d) => kind(d) === x).length;
  const acts = list.reduce((s, d) => s + Object.keys(d.system?.activities ?? {}).length, 0);
  lines.push(`| ${cell(t)} | ${list.length} | ${acts} | ${n("automated")} | ${n("partial")} | ${n("assisted") + n("manual")} | ${n("pending")} | ${k("reversal")} | ${k("maximum")} | ${k("domain")} |`);
  const open = list.filter((d) => status(d) !== "automated").sort((a, b) => a.name.localeCompare(b.name));
  if (open.length) detail.push(`- **${t}**: ${open.map((d) => `${d.name} (${({ partial: "parcial", assisted: "asistido", manual: "manual", pending: "pendiente" })[status(d)]})`).join(", ")}.`);
}
lines.push("", "## Qué queda a mano en cada técnica", "",
  "Rasgos no automatizados del todo. Su nota de automatización, en la ficha y en la tabla de la técnica, explica qué hacer.", "", ...detail, "");

const report = lines.join("\n");
if (flags.has("--write")) fs.writeFileSync(OUT, report);
let failed = false;
if (flags.has("--check") && (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8").replace(/\r\n/g, "\n") !== report)) {
  console.error("ERROR docs/matriz-automatizacion.md differs: run node tools/coverage-matrix.mjs --write");
  failed = true;
}
console.log(JSON.stringify({ techniques: byTech.size, rows: lines.length, written: flags.has("--write") }));
if (failed) process.exitCode = 1;
