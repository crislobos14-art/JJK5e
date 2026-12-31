/**
 * JJK5e — Technique Inspector (3.22). GM-only diagnostics for the whole world.
 *
 * It reads; it never repairs. Every finding says what is wrong and where to fix it with the tools the module already
 * has (Review the actor, Update automation, Clean up technique effects). The report can be exported as JSON.
 *
 * inspectWorld() is pure: it takes plain actor/item/effect data and the compendium index, so it runs in Node tests.
 */
import { effectOriginUuid } from "./jjk5e-base.mjs";
import { openActorInspector, inspectActor, repairs, applyRepair, undoRepair, modifierOrigins } from "./jjk-actor-inspector.mjs";

const ID = "jjk5e";
const SEVERITY = { error: 0, warn: 1, info: 2 };
const tr = (es, en) => (globalThis.game?.i18n?.lang ?? "en").startsWith("es") ? es : en;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : typeof v.values === "function" ? [...v.values()] : Object.values(v));
const activityIds = (item) => new Set(list(item.system?.activities).map((a) => a?.id ?? a?._id).filter(Boolean));

/** "Compendium.jjk5e.jjk5e-feats.Item.<id>" (or the older sourceId) → { pack, id }; null for other sources. */
export function compendiumSource(item) {
  const src = item._stats?.compendiumSource ?? item.flags?.core?.sourceId ?? "";
  const m = /^Compendium\.jjk5e\.([\w-]+)\.(?:Item\.)?([A-Za-z0-9]{16})$/.exec(src);
  return m ? { pack: m[1], id: m[2], uuid: src } : null;
}

/**
 * Findings for every character and NPC with JJK5e items.
 * @param {object} world { actors: [{ id, uuid, name, type, flags, items: [...], effects: [...] }] }
 * @param {Map<string, Map<string, {rev?:string,name?:string}>>} index pack name → (id → entry)
 */
export function inspectWorld(world, index = new Map()) {
  const out = [];
  const add = (severity, kind, actor, item, detail, fix) => out.push({ severity, kind, actor: actor?.name ?? "—", actorUuid: actor?.uuid ?? null,
    item: item?.name ?? "", itemId: item?.id ?? item?._id ?? null, detail, fix });
  for (const actor of list(world.actors)) {
    const items = list(actor.items);
    const jjk = items.filter((i) => i.flags?.[ID]);
    const marked = list(actor.effects).some((e) => e.flags?.[ID]?.autoDowned || e.flags?.dnd5e?.autoDowned);
    if (!jjk.length && !actor.flags?.[ID]?.technique && !marked) continue;
    const ids = new Set(items.map((i) => i.id ?? i._id));
    const technique = actor.flags?.[ID]?.technique ?? null;
    const techItems = jjk.filter((i) => i.flags[ID].technique);
    if (technique && !techItems.some((i) => i.flags[ID].technique === technique))
      add("warn", "technique-missing", actor, null, tr(`La técnica innata es «${technique}», pero la ficha no tiene ninguno de sus rasgos.`, `The innate technique is "${technique}" but the sheet has none of its features.`),
        tr("Importa la técnica desde la Revisión del actor.", "Import the technique from Review the actor."));
    const other = [...new Set(techItems.map((i) => i.flags[ID].technique).filter((t) => technique && t !== technique))];
    for (const t of other) add("info", "technique-other", actor, null, tr(`Hay rasgos de otra técnica: ${t}.`, `There are features of another technique: ${t}.`),
      tr("Si ya no la usa, quítalos a mano. El módulo no los borra.", "If it no longer uses it, remove them by hand. The module does not delete them."));
    const seen = new Map();
    for (const item of jjk) {
      const f = item.flags[ID];
      const acts = activityIds(item);
      for (const [key, value] of Object.entries(f.ceCosts ?? {})) {
        if (!acts.has(key)) add("error", "broken-cost", actor, item, tr(`El coste de EM apunta a una acción que ya no existe (${key}).`, `A CE cost points to an activity that no longer exists (${key}).`),
          tr("Actualiza la automatización del actor.", "Update the actor's automation."));
        else if (!Number.isFinite(Number(value)) || Number(value) < 0) add("error", "bad-cost", actor, item, tr(`Coste de EM no válido: ${value}.`, `Invalid CE cost: ${value}.`),
          tr("Actualiza la automatización del actor.", "Update the actor's automation."));
      }
      const src = compendiumSource(item);
      if (src) {
        const entry = index.get(src.pack)?.get(src.id);
        if (index.size && !entry) add("warn", "broken-source", actor, item, tr("Su origen en el compendio ya no existe.", "Its compendium source no longer exists."),
          tr("Busca el rasgo actual en el compendio y sustitúyelo a mano.", "Find the current feature in the compendium and replace it by hand."));
        else if (entry?.rev && f.rev && entry.rev !== f.rev) add("info", "outdated", actor, item, tr("Hay una versión más nueva en el compendio.", "A newer version is in the compendium."),
          tr("Revisión del actor → Revisar actualizaciones.", "Review the actor → Review updates."));
        const key = src.uuid;
        if (seen.has(key)) add("warn", "duplicate", actor, item, tr(`Está repetido (${seen.get(key)} copias).`, `It is duplicated (${seen.get(key)} copies).`),
          tr("Borra la copia sobrante a mano si no es intencionada.", "Delete the extra copy by hand if it is not intended."));
        seen.set(key, (seen.get(key) ?? 1) + 1);
      }
    }
    const hp = Number(actor.system?.attributes?.hp?.value);
    for (const effect of list(actor.effects)) {
      const downed = (effect.flags?.[ID]?.autoDowned || effect.flags?.dnd5e?.autoDowned) && [...(effect.statuses ?? [])].some((st) => st === "dead" || st === "unconscious");
      if (downed && hp > 0) add("warn", "stale-downed", actor, null, tr(`Tiene «${effect.name}» del módulo pero ${hp} PG.`, `It has the module's "${effect.name}" but ${hp} HP.`),
        tr("Entra en su escena (el módulo lo quita solo) o borra el estado a mano.", "Open its scene (the module clears it) or remove the status by hand."));
      const m = /^Actor\.([A-Za-z0-9]{16})\.Item\.([A-Za-z0-9]{16})/.exec(effectOriginUuid(effect) ?? "");
      if (m && m[1] === actor.id && !ids.has(m[2]) && !effect.disabled)
        add("warn", "orphan-effect", actor, null, tr(`El efecto «${effect.name}» viene de un rasgo que ya no está en la ficha.`, `The effect "${effect.name}" comes from a feature that is no longer on the sheet.`),
          tr("Herramientas → Limpiar efectos de técnica, o bórralo a mano.", "Tools → Clean up technique effects, or delete it by hand."));
    }
  }
  return out.sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity] || a.actor.localeCompare(b.actor) || a.item.localeCompare(b.item));
}

/** Compendium index for inspectWorld(): pack name → (id → { name, rev }). */
export async function packIndex(game) {
  const index = new Map();
  for (const pack of game.packs ?? []) {
    if (pack.metadata?.packageName !== ID || pack.documentName !== "Item") continue;
    const entries = await pack.getIndex({ fields: [`flags.${ID}.rev`] });
    index.set(pack.metadata.name, new Map([...entries].map((e) => [e._id, { name: e.name, rev: e.flags?.[ID]?.rev }])));
  }
  return index;
}

export function reportHTML(findings) {
  const label = { error: tr("Error", "Error"), warn: tr("Aviso", "Warning"), info: tr("Info", "Info") };
  const counts = Object.fromEntries(Object.keys(SEVERITY).map((s) => [s, findings.filter((f) => f.severity === s).length]));
  const summary = `<p class="jjk-insp-summary">${esc(tr(`${counts.error} errores · ${counts.warn} avisos · ${counts.info} informativos`, `${counts.error} errors · ${counts.warn} warnings · ${counts.info} info`))}</p>`;
  if (!findings.length) return summary + `<p>${esc(tr("Sin problemas en los actores del mundo.", "No problems in the world's actors."))}</p>`;
  return summary + `<p class="hint">${esc(tr("El Inspector solo lee. Cada fila dice dónde arreglarlo.", "The Inspector only reads. Each row says where to fix it."))}</p>
    <table class="jjk-insp"><thead><tr><th>${esc(tr("Tipo", "Type"))}</th><th>${esc(tr("Actor", "Actor"))}</th><th>${esc(tr("Rasgo", "Feature"))}</th><th>${esc(tr("Problema", "Problem"))}</th><th>${esc(tr("Cómo arreglarlo", "How to fix it"))}</th></tr></thead>
    <tbody>${findings.map((f) => `<tr class="is-${f.severity}"><td>${esc(label[f.severity])}</td><td>${esc(f.actor)}</td><td>${esc(f.item)}</td><td>${esc(f.detail)}</td><td>${esc(f.fix)}</td></tr>`).join("")}</tbody></table>`;
}

/** What a use left in the scenes and has no owner any more (jjk5e-leftovers.mjs). */
export function leftoversHTML(rows) {
  if (!rows.length) return "";
  return `<h4>${esc(tr("Restos en las escenas", "Leftovers in the scenes"))}</h4><table class="jjk-insp"><thead><tr><th>${esc(tr("Qué", "What"))}</th><th>${esc(tr("Dónde", "Where"))}</th><th>${esc(tr("Problema", "Problem"))}</th><th>${esc(tr("Reparación", "Repair"))}</th></tr></thead>
    <tbody>${rows.map((x) => `<tr class="is-warn"><td>${esc(x.name)}</td><td>${esc(x.where)}</td><td>${esc(x.detail)}</td><td>${esc(x.safe ? tr("Con el botón de abajo", "With the button below") : tr("A mano", "By hand"))}</td></tr>`).join("")}</tbody></table>`;
}

export async function openInspector() {
  if (!game.user?.isGM) return ui.notifications?.warn(tr("El Inspector es solo para el DJ.", "The Inspector is GM-only."));
  const leftovers = game.modules.get(ID)?.api?.leftovers, scan = leftovers?.scan?.() ?? [], safe = scan.filter((x) => x.safe).length;
  const findings = inspectWorld({ actors: game.actors ?? [] }, await packIndex(game));
  const report = { module: ID, version: game.modules.get(ID)?.version, foundry: game.version, system: `${game.system?.id} ${game.system?.version}`,
    date: new Date().toISOString(), findings, leftovers: scan };
  const result = await foundry.applications.api.DialogV2.wait({
    classes: ["jjk5e-ui", "jjk5e-dialog", "jjk5e-inspector"], window: { title: tr("Inspector de técnicas", "Technique Inspector"), resizable: true },
    position: { width: 820 }, content: reportHTML(findings) + leftoversHTML(scan), rejectClose: false,
    buttons: [...(safe ? [{ action: "repair", label: tr(`Reparar lo seguro (${safe})`, `Repair what is safe (${safe})`), icon: "fa-solid fa-screwdriver-wrench" }] : []), { action: "actor", label: tr("Inspeccionar un actor", "Inspect one actor"), icon: "fa-solid fa-user-gear" }, { action: "export", label: tr("Exportar informe", "Export report"), icon: "fa-solid fa-file-export" },
      { action: "close", label: tr("Cerrar", "Close"), icon: "fa-solid fa-xmark", default: true }]
  });
  if (result === "export") foundry.utils.saveDataToFile(JSON.stringify(report, null, 2), "application/json", `jjk5e-inspector-${report.date.slice(0, 10)}.json`);
  if (result === "repair") {
    const list = scan.filter((x) => x.safe).map((x) => `<li>${esc(x.name)} · ${esc(x.where)}: ${esc(x.detail)}</li>`).join("");
    const sure = await foundry.applications.api.DialogV2.confirm({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { title: tr("Reparar restos", "Repair leftovers"), resizable: true }, rejectClose: false,
      content: `<p>${esc(tr("No se borra ningún token, actor ni efecto.", "No token, actor or effect is deleted."))}</p><ul>${list}</ul>` });
    if (sure) { const n = await leftovers.repair(); ui.notifications?.info(tr(`Reparado: ${n}`, `Repaired: ${n}`)); }
  }
  if (result === "actor") await openActorInspector();
  return report;
}

Hooks.once("ready", () => {
  const mod = game.modules.get(ID);
  if (mod?.api) mod.api.inspector = { open: openInspector, inspectWorld, packIndex, openActor: openActorInspector, inspectActor, repairs, applyRepair, undoRepair, modifierOrigins };
});
