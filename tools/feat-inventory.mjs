// docs/inventario-dotes.md: the 397 feats, one by one, with what the module knows of each one. Everything comes from the data.
// node tools/feat-inventory.mjs --write | --check
import fs from "node:fs";
import { USE_LIMITS } from "../scripts/jjk5e-limit-rules.mjs";

const root = new URL("../", import.meta.url), file = new URL("docs/inventario-dotes.md", root);
const docs = JSON.parse(fs.readFileSync(new URL("data/jjk5e-feats.json", root), "utf8")).documents;
const cell = (text) => String(text ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
const uniq = (list) => [...new Set(list.filter(Boolean))];
const KIND = { jjkTechnique: "Técnica", jjkTrait: "Fisiología maldita", jjkPhysical: "Combate", jjkSkill: "General", jjkCursedEnergy: "EM", jjkBoon: "Don de grado especial", jjkCursedTechnique: "Técnica maldita menor o mayor", jjkBarrier: "Dominio y barreras", jjkPact: "Pacto celestial", jjkRCT: "RCT" };
const STATE = { automated: "Automática", partial: "Parcial", assisted: "Asistida", manual: "Manual" };
const WHEN = { action: "acción", bonus: "adicional", reaction: "reacción", reactiondamage: "reacción", special: "libre o parte de otra", minute: "minutos", hour: "horas", "1turnaround": "turno completo" };
const PERIOD = { lr: "descanso largo", sr: "descanso corto", day: "día", turn: "turno", turnStart: "turno", round: "asalto" };
const has = (doc, re) => re.test(cell(doc.system.description?.value));

/** What kind of feat it is: its group in the manual, and what it touches. */
function kinds(doc) {
  const f = doc.flags.jjk5e, acts = Object.values(doc.system.activities ?? {}), types = uniq(acts.map((a) => a.activation?.type));
  const changes = (doc.effects ?? []).filter((e) => e.transfer).flatMap((e) => e.changes ?? []);
  return uniq([KIND[doc.system.type?.subtype], types.some((x) => /^reaction/.test(x)) && "reacción", acts.length && "activación", !acts.length && (changes.length || Object.keys(doc.system.advancement ?? {}).length) && "pasiva",
    (acts.some((a) => a.type === "summon") || f.summons || has(doc, /\bshikigami\b|\bsummon/i)) && "invocación", (f.goes || f.hitStep || has(doc, /teleport|movement speed|walking speed|fly speed/i)) && "movimiento",
    has(doc, /cursed tool|regalia/i) && "herramientas malditas", has(doc, /reverse cursed|positive energy/i) && "RCT", has(doc, /domain expansion|your domain|simple domain/i) && "dominio", (f.ceMaxBonus || f.ceEfficiency || doc.system.uses?.max) && "recursos"]);
}
function needs(pre = {}, f = {}) {
  const any = (rows) => (rows ?? []).map((g) => g.join(" o "));
  return [pre.level && `nivel ${pre.level}`, pre.ceScore && `${pre.ceScore}+ de EM`, ...Object.entries(pre.abilities ?? {}).map(([k, n]) => `${n}+ ${k.toUpperCase()}`), pre.skill && `competencia: ${pre.skill}`, ...any(pre.features), ...any(pre.techniques), ...any(pre.prefixes), ...any(pre.options),
    pre.breakthroughs && `${pre.breakthroughs} breakthrough`, pre.refinement && `${pre.refinement} de refinamiento`, pre.classes?.join(" o "), f.profaneCost && `${f.profaneCost} PP`, f.heavenlyPact && "un solo pacto"].filter(Boolean).join("; ");
}
function cost(f) {
  const base = Object.entries(f.ceCosts ?? {}), text = uniq(base.map(([id, n]) => `${n}${f.ceSteps?.[id] ? "+" : ""}`)).join(" / ");
  return text ? `${text} EM` : "";
}
function often(doc) {
  const acts = Object.values(doc.system.activities ?? {}), uses = [doc.system.uses, ...acts.map((a) => a.uses)].filter((u) => u?.max).map((u) => `${u.max} por ${uniq((u.recovery ?? []).map((r) => PERIOD[r.period] ?? r.period)).join(" o ") || "total"}`);
  const limits = acts.map((a) => USE_LIMITS[a._id]).filter(Boolean).map((r) => `${r.n > 1 ? `${r.n} veces` : "una vez"} por ${PERIOD[r.per]}${r.target ? " y criatura" : ""}`);
  return uniq([...uses, ...limits]).join("; ");
}
const lasts = (doc) => uniq(Object.values(doc.system.activities ?? {}).map((a) => (a.duration?.concentration ? "concentración" : null)).concat((doc.effects ?? []).filter((e) => !e.transfer).map((e) => (e.duration?.rounds >= 600 ? `${e.duration.rounds / 600} h` : e.duration?.rounds >= 10 ? `${e.duration.rounds / 10} min` : e.duration?.rounds ? `${e.duration.rounds} as.` : null)))).join(", ");
const again = (r) => (!r ? "" : r.max ? `sí, hasta ${r.max}` : r.every ? `una cada ${r.every} niveles` : r.step ? `sí, +${r.step} PP cada vez` : "sí");

const count = {}, body = [];
for (const doc of [...docs].sort((a, b) => (KIND[a.system.type?.subtype] ?? "").localeCompare(KIND[b.system.type?.subtype] ?? "") || (a.flags.jjk5e.forTechniques?.[0] ?? "").localeCompare(b.flags.jjk5e.forTechniques?.[0] ?? "") || a.name.localeCompare(b.name))) {
  const f = doc.flags.jjk5e, acts = Object.values(doc.system.activities ?? {});
  count[f.automation] = (count[f.automation] ?? 0) + 1;
  body.push(`| ${[cell(doc.name), (f.forTechniques ?? []).join(", "), kinds(doc).join(", "), has(doc, /Creeps and Curses/) ? "Creeps and Curses" : "V.6", needs(f.prereq, f), cost(f), uniq(acts.map((a) => WHEN[a.activation?.type] ?? a.activation?.type)).join(", "), lasts(doc), often(doc), again(f.repeat), STATE[f.automation]].map(cell).join(" | ")} |`);
}
const text = `${["# Inventario de dotes", "", `Las ${docs.length} dotes del compendio, una por una. Se genera con \`node tools/feat-inventory.mjs --write\` a partir de los datos: no se escribe a mano.`, "",
  `Automáticas: ${count.automated ?? 0}. Parciales: ${count.partial ?? 0}. Asistidas: ${count.assisted ?? 0}. Manuales: ${count.manual ?? 0}. El motivo de cada una que no es automática está en [pendientes-mesa.md](pendientes-mesa.md).`, "",
  "Una casilla vacía quiere decir que el manual no pide nada de eso, o que solo lo dice el texto de la dote. «+» en el coste quiere decir que se puede gastar más. PP son Puntos Profanos.", "",
  "| Dote | Técnica | Tipo | Fuente | Requisitos | Coste | Activación | Duración | Frecuencia | Se repite | Estado |", "|---|---|---|---|---|---|---|---|---|---|---|", ...body].join("\n")}\n`;
if (process.argv.includes("--write")) { fs.writeFileSync(file, text); console.log(JSON.stringify(count)); }
else if (!fs.existsSync(file) || fs.readFileSync(file, "utf8") !== text) { console.error("docs/inventario-dotes.md differs: run node tools/feat-inventory.mjs --write"); process.exitCode = 1; }
