// Every reaction of the module and the moment that calls it (3.57): what the engine reads, in one table.
// Usage: node tools/reaction-inventory.mjs [--write] [--check]     → docs/inventario-reacciones.md
import fs from "node:fs";
import path from "node:path";
import { MOMENTS } from "../scripts/jjk5e-moments-data.mjs";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), ".."), OUT = path.join(root, "docs/inventario-reacciones.md"), args = new Set(process.argv.slice(2));
const docs = ["techniques", "feats", "class-features", "equipment", "races"].flatMap((p) => JSON.parse(fs.readFileSync(path.join(root, `data/jjk5e-${p}.json`), "utf8")).documents);
const words = JSON.parse(fs.readFileSync(path.join(root, "lang/es.json"), "utf8")).JJK5E.Moment;
const ON = { aimed: "un ataque se declara", hit: "un ataque impacta", missed: "un ataque falla", saving: "se pide una salvación", saved: "se hace una salvación", hurt: "se pierde vida", down: "alguien cae a 0 PG", energy: "alguien usa energía maldita", domain: "se abre un dominio", turn: "empieza un turno", near: "alguien se pone al lado", teleport: "alguien se teletransporta", focus: "falla su concentración" };
const WHO = { own: "contra su dueño o en un ataque suyo", self: "contra su dueño", other: "contra otra criatura", any: "contra su dueño u otra criatura", roll: "en su propia tirada", ally: "en su tirada o la de un aliado", roller: "en la tirada de un enemigo", killer: "por su propio golpe", puppet: "contra su marioneta", spirit: "en la salvación de su espíritu vengativo" };
const FREE = { open: "El manual no nombra ningún momento: se usa cuando su dueño quiera.", fall: "El mapa no dice cuándo cae una criatura.", place: "Depende de un punto del mapa que el módulo no sigue.", pick: "La opción elegida tiene su propio rasgo, que sí se ofrece.", adapted: "La mesa sabe a qué efectos se ha adaptado.", check: "Es una prueba de característica: se elige antes de tirar.", chain: "Viene después de una prueba que pide otro rasgo.", offered: "Otra parte del módulo la ofrece al fallar la salvación de muerte." };
const DAMAGE = new Set(["xn3NjuJcSAg2sDW9", "t3YJUoKTfGDcA66x", "sZQ9cxbXdyslRPl6", "JjkClashReact01b"]);
const cell = (s) => String(s ?? "").replace(/\|/g, "\\|"), limits = (r) => [r.melee && "cuerpo a cuerpo", r.ranged && "a distancia", r.weapon && "con arma", r.technique && "con energía maldita", r.sure && "golpe asegurado", r.types && r.types.join(" o "), r.feet && `${r.feet} pies`, r.sees && "tiene que verla", r.dodging && "mientras esquiva", r.domain && "con su dominio abierto", r.during && `durante ${r.during[0].replace(/ \($/, "")}`, r.lethal && "solo si deja a 0 PG", r.before && "antes de tirar", r.ammo && "con esa munición", r.ward && "si no la tiene ya activa"].filter(Boolean).join(", ");
const does = (then = {}) => Object.entries(then.fails ?? then).map(([k, v]) => { const w = words.Does[k]; const s = typeof w === "string" ? w.replace("{n}", ["string", "number"].includes(typeof v) ? v : "un dado") : w?.[["half", "all"].includes(v) ? v : "roll"] ?? k; return then.fails ? `Si falla la salvación: ${s}` : s; }).join(" ");
/** The Armor Class that its effect gives, in words. */
const armor = (doc, a) => { const value = (a.effects ?? []).map((x) => (doc.effects ?? []).find((e) => e._id === x._id)).filter(Boolean).flatMap((e) => e.changes ?? e.system?.changes ?? []).find((c) => c.key === "system.attributes.ac.bonus")?.value; return value ? `Suma ${String(value).replace(/^\+\s*/, "").replace(/max\(@abilities\.wis\.mod, ?@abilities\.cha\.mod\)/, "mod. de EM").replace("@prof", "competencia").replace("*", "×")} a la CA contra ese ataque.` : ""; };
const rows = [], free = [];
for (const doc of docs) for (const a of Object.values(doc.system.activities ?? {})) {
  const rule = MOMENTS[a._id], cut = doc.flags?.jjk5e?.damageReaction, reaction = /^reaction/.test(a.activation?.type ?? "");
  if (!rule && !reaction && cut?.activity !== a._id) continue;
  const name = [doc.name, doc.flags?.jjk5e?.technique ?? doc.flags?.jjk5e?.forTechniques?.[0]].filter(Boolean).map(cell).join(" · ");
  if (cut?.activity === a._id) rows.push([name, cell(a.name), cut.free ? "no" : "sí", "se pierde vida, contra su dueño", limits(cut) || "—", words.Does.less[cut.soak ? "soak" : ["half", "all"].includes(cut.formula) ? cut.formula : "roll"]]);
  else if (DAMAGE.has(a._id)) rows.push([name, cell(a.name), "sí", "se pierde vida, contra su dueño", "—", a.type === "heal" ? "Cura." : "Tira el daño de un arma contra ese golpe."]);
  else if (rule?.on) rows.push([name, cell(a.name), rule.costs === "nothing" || !reaction ? "no" : "sí", `${rule.on.map((k) => ON[k]).join(", ")}; ${WHO[rule.who ?? "self"]}`, limits(rule) || "—", does(rule.then) || armor(doc, a) || "Lo que dice la actividad."]);
  else free.push([name, cell(a.name), FREE[rule?.free] ?? "Sin fila."]);
}
const sort = (list) => list.sort((a, b) => a[0].localeCompare(b[0], "es") || a[1].localeCompare(b[1], "es")), table = (head, list) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...sort(list).map((r) => `| ${r.join(" | ")} |`)].join("\n");
const text = `# Inventario de reacciones

Generado por \`node tools/reaction-inventory.mjs --write\` a partir de \`scripts/jjk5e-moments-data.mjs\` y del compendio. No editar a mano.

${rows.length} se ofrecen en su momento y ${free.length} se usan solo desde la ficha.

## Se ofrecen

${table(["Rasgo", "Actividad", "Gasta la reacción", "Momento", "Condiciones", "Qué hace"], rows)}

## Solo desde la ficha

${table(["Rasgo", "Actividad", "Motivo"], free)}
`;
if (args.has("--write")) fs.writeFileSync(OUT, text);
if (args.has("--check") && (!fs.existsSync(OUT) || fs.readFileSync(OUT, "utf8") !== text)) { console.error("docs/inventario-reacciones.md is out of date: node tools/reaction-inventory.mjs --write"); process.exit(1); }
if (free.some((r) => r[2] === "Sin fila.")) { console.error("Reactions without a row:", free.filter((r) => r[2] === "Sin fila.").map((r) => r.join(" / ")).join("; ")); process.exit(1); }
console.log(`ok reactions: ${rows.length} offered, ${free.length} from the sheet`);
