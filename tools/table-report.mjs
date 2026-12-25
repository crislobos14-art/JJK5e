// docs/pendientes-mesa.md: every feature that leaves something to the table, with the reason its own note gives.
// node tools/table-report.mjs --write | --check
import fs from "node:fs";
import { automationNote } from "../scripts/jjk5e-technique-notes.mjs";

const root = new URL("../", import.meta.url), file = new URL("docs/pendientes-mesa.md", root);
const docs = (pack) => JSON.parse(fs.readFileSync(new URL(`data/jjk5e-${pack}.json`, root), "utf8")).documents;
const STATES = { partial: "Parcial", assisted: "Asistida", manual: "Manual" };
const PACKS = [["techniques", "Técnicas innatas"], ["feats", "Dotes"], ["class-features", "Rasgos de clase"], ["equipment", "Equipo"]];
const cell = (text) => String(text ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
const lines = ["# Lo que queda para la mesa", "", "Lista generada con `node tools/table-report.mjs --write`. Cada razón es la nota que el rasgo muestra en la ficha.", "",
  "- **Automática**: el módulo resuelve todas las operaciones deterministas. No sale en esta lista.", "- **Asistida**: el módulo hace las tiradas y las cuentas. La mesa toma una decisión.",
  "- **Parcial**: queda alguna operación mecánica por hacer a mano.", "- **Manual**: es interpretación o tiempo entre misiones.", ""];
const total = [];
for (const [pack, title] of PACKS) {
  const all = docs(pack).filter((d) => d.flags?.jjk5e?.automation), open = all.filter((d) => STATES[d.flags.jjk5e.automation]);
  total.push(`| ${title} | ${all.length - open.length} | ${["partial", "assisted", "manual"].map((s) => open.filter((d) => d.flags.jjk5e.automation === s).length).join(" | ")} |`);
  lines.push(`## ${title}`, "", "| Rasgo | Técnica | Estado | Qué queda y por qué |", "|---|---|---|---|");
  for (const d of open.sort((a, b) => (a.flags.jjk5e.technique ?? a.flags.jjk5e.forTechniques?.[0] ?? "").localeCompare(b.flags.jjk5e.technique ?? b.flags.jjk5e.forTechniques?.[0] ?? "") || a.name.localeCompare(b.name))) {
    const f = d.flags.jjk5e, note = automationNote(f.automationNotes ?? "", "es");
    lines.push(`| ${cell(d.name)} | ${cell(f.technique ?? f.forTechniques?.join(", ") ?? "")} | ${STATES[f.automation]} | ${cell(note)} |`);
  }
  lines.push("");
}
lines.splice(8, 0, "", "| | Automáticas | Parciales | Asistidas | Manuales |", "|---|---|---|---|---|", ...total, "");
const text = lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
if (process.argv.includes("--write")) { fs.writeFileSync(file, text); console.log(total.join("\n")); }
else if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) { console.error("docs/pendientes-mesa.md differs: run node tools/table-report.mjs --write"); process.exitCode = 1; }
