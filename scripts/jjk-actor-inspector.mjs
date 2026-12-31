/**
 * JJK5e — Actor Inspector (3.40). GM-only: one actor, where every number comes from and what is broken in it.
 *
 * Reading is pure (tested in Node). Repairs are one by one: the GM sees what changes, confirms it, and the module keeps a
 * copy in the actor to put it back. Nothing without a JJK5e mark is ever offered for repair.
 */
import { effectOriginUuid } from "./jjk5e-base.mjs";
import { moduleApiProbe } from "./jjk5e-compat.mjs";
import { explain } from "./jjk-technique-guide.mjs";

const ID = "jjk5e", BACKUPS = 10;
const tr = (es, en) => ((globalThis.game?.i18n?.lang ?? "en").startsWith("es") ? es : en);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const list = (v) => (v == null ? [] : Array.isArray(v) ? v : typeof v.values === "function" ? [...v.values()] : Object.values(v));
const flagsOf = (doc) => doc?.flags?.[ID] ?? {};
const idOf = (doc) => doc?.id ?? doc?._id;
const changesOf = (effect) => list(effect?.changes?.length ? effect.changes : effect?.system?.changes);
const active = (effect) => !effect.disabled && !effect.isSuppressed && effect.duration?.expired !== true;
const allEffects = (actor) => [...list(actor?.effects).map((effect) => ({ effect, item: null })), ...list(actor?.items).flatMap((item) => list(item.effects).filter((effect) => effect.transfer).map((effect) => ({ effect, item })))];

/** Every change of an active effect, grouped by what it changes: [{ key, rows: [{ value, mode, from, own }] }] (pure, tested). */
export function modifierOrigins(actor) {
  const out = new Map();
  for (const { effect, item } of allEffects(actor)) if (active(effect)) for (const change of changesOf(effect)) {
    if (!change?.key) continue;
    if (!out.has(change.key)) out.set(change.key, []);
    out.get(change.key).push({ value: String(change.value ?? ""), mode: change.type ?? change.mode ?? "", from: item && item.name !== effect.name ? `${item.name} · ${effect.name}` : effect.name, own: !!(flagsOf(effect).kind || effect.flags?.[ID] || item?.flags?.[ID]) });
  }
  return [...out].map(([key, rows]) => ({ key, rows })).sort((a, b) => a.key.localeCompare(b.key));
}

/** Is this effect the module's own? Only those can be repaired. */
const ours = (actor, effect) => {
  if (effect.flags?.[ID] || effect.flags?.dnd5e?.autoDowned) return true;
  const itemId = /\.Item\.([A-Za-z0-9]{16})/.exec(effectOriginUuid(effect) ?? "")?.[1], item = itemId && list(actor.items).find((entry) => idOf(entry) === itemId);
  return !!item?.flags?.[ID];
};
/**
 * What can be repaired on its own: [{ id, kind, name, detail, change }]. `change` is a plain description of the write:
 * { type: "effect", id } deletes one effect; { type: "cost", itemId, key } drops one cost that points to nothing (pure, tested).
 */
export function repairs(actor) {
  const out = [], seen = new Set(), items = new Set(list(actor?.items).map(idOf)), hp = Number(actor?.system?.attributes?.hp?.value);
  for (const effect of list(actor?.effects)) {
    const add = (kind, detail) => out.push({ id: `effect.${idOf(effect)}`, kind, name: effect.name, detail, change: { type: "effect", id: idOf(effect) } });
    if (!ours(actor, effect)) continue;
    const origin = /^Actor\.([A-Za-z0-9]{16})\.Item\.([A-Za-z0-9]{16})/.exec(effectOriginUuid(effect) ?? "");
    const same = JSON.stringify([effect.name, effect.origin ?? "", changesOf(effect).map((c) => [c.key, c.type ?? c.mode, String(c.value)]), flagsOf(effect).kind ?? ""]);
    if (origin && origin[1] === idOf(actor) && !items.has(origin[2])) add("orphan", tr("Viene de un rasgo que ya no está en la ficha.", "It comes from a feature that is no longer on the sheet."));
    else if ((flagsOf(effect).autoDowned || effect.flags?.dnd5e?.autoDowned) && hp > 0) add("downed", tr(`Sigue puesto con ${hp} PG.`, `Still on with ${hp} HP.`));
    else if (effect.duration?.expired === true) add("expired", tr("Su duración ya terminó.", "Its duration is over."));
    // Effects that stack on purpose carry a counter or a different value; an exact copy adds nothing but a second bonus.
    else if (active(effect) && changesOf(effect).length && seen.has(same)) add("duplicate", tr("Es una copia exacta de otro efecto activo.", "An exact copy of another active effect."));
    seen.add(same);
  }
  for (const item of list(actor?.items)) {
    const own = new Set(list(item.system?.activities).map(idOf));
    for (const key of Object.keys(flagsOf(item).ceCosts ?? {})) if (own.size && !own.has(key))
      out.push({ id: `cost.${idOf(item)}.${key}`, kind: "cost", name: item.name, detail: tr(`Un coste de EM apunta a una acción que ya no existe (${key}).`, `A CE cost points to an activity that no longer exists (${key}).`), change: { type: "cost", itemId: idOf(item), key } });
  }
  return out;
}
/** What blocks each JJK action right now, grouped: [{ reason, names }] (pure, tested). */
export function blockedActions(actor, api) {
  const out = new Map();
  for (const item of list(actor?.items)) if (item.flags?.[ID]) for (const activity of list(item.system?.activities)) {
    let meta = null;
    try { meta = api?.combatInteractionActivity?.(actor, activity); } catch { continue; }
    if (meta && meta.allowed === false) out.set(meta.reason, [...(out.get(meta.reason) ?? []), activity.name && activity.name !== item.name ? `${item.name} · ${activity.name}` : item.name]);
  }
  return [...out].map(([reason, names]) => ({ reason, names })).sort((a, b) => b.names.length - a.names.length);
}
/** Everything the window shows about one actor. */
export function inspectActor(actor, { api = null, g = globalThis.game } = {}) {
  const attrs = actor.system?.attributes ?? {}, state = api?.combatInteractionState?.(actor), jjk = actor.getRollData?.()?.jjk ?? {}, on = (id) => !!g?.modules?.get?.(id)?.active;
  const version = (id) => (on(id) ? g.modules.get(id).version ?? "?" : null);
  const uuid = actor.uuid, scenes = list(g?.scenes), tokens = scenes.flatMap((scene) => list(scene.tokens).filter((token) => flagsOf(token).summonedBy === uuid).map((token) => `${token.name} (${scene.name ?? idOf(scene)})`));
  const domain = flagsOf(actor).domainState, pool = api?.findPool?.(actor);
  return {
    actor: actor.name, uuid,
    resources: [[tr("PG", "HP"), `${attrs.hp?.value ?? "—"} / ${attrs.hp?.effectiveMax ?? attrs.hp?.max ?? "—"}${Number(attrs.hp?.temp) ? ` + ${attrs.hp.temp}` : ""}`], [tr("EM", "CE"), state?.ce ? `${state.ce.value} / ${state.ce.max}` : "—"],
      ["Reduced Output", api?.outputStatus?.(actor) || String(Number(flagsOf(actor).reducedOutput) || 0)], ["Burnout", api?.techniqueBurnout?.(actor) ? tr("Sí", "Yes") : tr("No", "No")]],
    stats: [[tr("CA", "AC"), attrs.ac?.value], [tr("Competencia", "Proficiency"), attrs.prof], [tr("Característica de EM", "CE ability"), jjk.ability], [tr("Modificador de EM", "CE modifier"), jjk.cemod], [tr("CD de EM", "CE DC"), jjk.cedc], [tr("Ataque de EM", "CE attack"), jjk.ceattack], [tr("Curación por EM", "Healing per CE"), jjk.rctper]].filter(([, value]) => value != null && value !== ""),
    modifiers: modifierOrigins(actor), blocked: blockedActions(actor, api), repairs: repairs(actor),
    pending: pool && api?.cePending?.(pool) ? list(flagsOf(pool).ceLedger).filter((row) => row && !["spent", "refunded", "done"].includes(row.state)).map((row) => `${row.cost ?? "?"} · ${row.state ?? "?"}`) : [],
    summons: tokens, domain: domain?.open ? `${domain.name ?? tr("Abierto", "Open")} · ${domain.radius ?? "?"} ft` : "",
    versions: [["Foundry", g?.version], [g?.system?.id ?? "dnd5e", g?.system?.version], ["JJK5e", g?.modules?.get?.(ID)?.version], ["Midi-QOL", version("midi-qol")], ["DAE", version("dae")], ["Sequencer", version("sequencer")]].filter(([, value]) => value),
    missingApis: moduleApiProbe(globalThis, on).filter((row) => !row.ok).map((row) => `${row.id}: ${row.missing.join(", ")}`),
    errors: list(api?.maintenance?.errors?.()).slice(0, 10).map((row) => `${row.action} ×${row.count} · ${row.message}`),
    backups: list(flagsOf(actor).inspectorBackups)
  };
}

/* ------------------------------------------------------------------ repairs */
const plain = (doc) => (typeof doc?.toObject === "function" ? doc.toObject() : JSON.parse(JSON.stringify(doc)));
/** Runs one repair, checked again at that moment, after storing what it removes. Returns the backup, or null when it no longer applies. */
export async function applyRepair(actor, id) {
  if (!globalThis.game?.user?.isGM) return null;
  const row = repairs(actor).find((entry) => entry.id === id);
  if (!row) return null;
  const { change } = row, item = change.itemId && actor.items.get(change.itemId), effect = change.type === "effect" && actor.effects.get(change.id);
  if (change.type === "effect" ? !effect : !item) return null;
  const backup = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, at: Date.now(), name: row.name, kind: row.kind, ...(effect ? { type: "effect", data: plain(effect) } : { type: "cost", itemId: change.itemId, key: change.key, value: item.flags[ID].ceCosts[change.key] }) };
  // The copy is written first: if that fails nothing is removed.
  await actor.setFlag(ID, "inspectorBackups", [backup, ...list(flagsOf(actor).inspectorBackups)].slice(0, BACKUPS));
  if (effect) await effect.delete();
  else if (typeof item.unsetFlag === "function") await item.unsetFlag(ID, `ceCosts.${change.key}`);
  return backup;
}
const undoing = new Set();
/**
 * Puts back what one repair removed. The copy is dropped only after reading back that it is there.
 * Returns true, or false with a notice that says why; the copy then stays.
 */
export async function undoRepair(actor, backupId) {
  const stay = (es, en) => { globalThis.ui?.notifications?.warn?.(`${tr(es, en)} ${tr("La copia sigue guardada.", "The copy is still stored.")}`); return false; };
  if (!globalThis.game?.user?.isGM) return false;
  const find = () => list(flagsOf(actor).inspectorBackups).find((row) => row.id === backupId), backup = find(), lock = `${actor?.uuid}|${backupId}`;
  if (!backup || undoing.has(lock)) return false;
  undoing.add(lock);
  try {
    if (backup.type === "effect") {
      const there = () => !!actor.effects.get(idOf(backup.data));
      if (!there()) await actor.createEmbeddedDocuments("ActiveEffect", [backup.data], { keepId: true });
      if (!there()) return stay(`Foundry no ha creado «${backup.name}».`, `Foundry did not create "${backup.name}".`);
    } else {
      const item = actor.items.get(backup.itemId);
      if (!item) return stay(`El objeto de «${backup.name}» ya no está en la ficha.`, `The item of "${backup.name}" is no longer on the sheet.`);
      await item.setFlag(ID, `ceCosts.${backup.key}`, backup.value);
      if (actor.items.get(backup.itemId)?.flags?.[ID]?.ceCosts?.[backup.key] !== backup.value) return stay(`No se ha podido escribir «${backup.name}».`, `"${backup.name}" could not be written.`);
    }
    await actor.setFlag(ID, "inspectorBackups", list(flagsOf(actor).inspectorBackups).filter((row) => row.id !== backupId));
    return true;
  } finally { undoing.delete(lock); }
}

/* ------------------------------------------------------------------ window */
const KIND = { orphan: ["Efecto huérfano", "Orphan effect"], duplicate: ["Efecto repetido", "Duplicate effect"], expired: ["Efecto caducado", "Expired effect"], downed: ["Estado de caído", "Downed state"], cost: ["Coste roto", "Broken cost"] };
const kindOf = (kind) => tr(...(KIND[kind] ?? [kind, kind]));
const fold = (key, title, body, open = false) => `<details data-key="${key}"${open ? " open" : ""}><summary>${esc(title)}</summary>${body}</details>`;
const pairs = (rows) => `<dl>${rows.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>`;
const lines = (rows, none) => (rows.length ? `<ul>${rows.map((row) => `<li>${esc(row)}</li>`).join("")}</ul>` : `<p>${esc(none)}</p>`);
export function actorReportHTML(report) {
  const none = tr("Nada", "None");
  return `<section class="jjk-actor-insp">
    ${fold("repairs", tr(`Reparaciones posibles (${report.repairs.length})`, `Possible repairs (${report.repairs.length})`), report.repairs.length ? `<ul class="jjk-insp-repairs">${report.repairs.map((row) => `<li><div><strong>${esc(kindOf(row.kind))}: ${esc(row.name)}</strong><small>${esc(row.detail)}</small></div><button type="button" data-action="repair" data-id="${esc(row.id)}">${esc(tr("Revisar", "Review"))}</button></li>`).join("")}</ul>` : `<p>${esc(tr("No hay nada que reparar.", "Nothing to repair."))}</p>`, true)}
    ${fold("resources", tr("Recursos y estadísticas", "Resources and statistics"), pairs([...report.resources, ...report.stats]), true)}
    ${fold("blocked", tr(`Acciones bloqueadas (${report.blocked.reduce((n, row) => n + row.names.length, 0)})`, `Blocked actions (${report.blocked.reduce((n, row) => n + row.names.length, 0)})`), report.blocked.length ? pairs(report.blocked.map((row) => [explain({ allowed: false, reason: row.reason }, null), row.names.join(", ")])) : `<p>${esc(none)}</p>`)}
    ${fold("modifiers", tr(`De dónde sale cada modificador (${report.modifiers.length})`, `Where each modifier comes from (${report.modifiers.length})`), report.modifiers.length ? pairs(report.modifiers.map((row) => [row.key, row.rows.map((r) => `${r.value} (${r.from})`).join("; ")])) : `<p>${esc(none)}</p>`)}
    ${fold("state", tr("Transacciones, invocaciones y dominio", "Transactions, summons and domain"), pairs([[tr("EM pendiente", "Pending CE"), report.pending.join("; ") || none], [tr("Invocaciones", "Summons"), report.summons.join(", ") || none], [tr("Dominio", "Domain"), report.domain || none]]))}
    ${fold("versions", tr("Versiones y dependencias", "Versions and dependencies"), pairs([...report.versions, [tr("Funciones que faltan en otros módulos", "Functions missing in other modules"), report.missingApis.join("; ") || none]]))}
    ${fold("errors", tr(`Errores de esta sesión (${report.errors.length})`, `Errors of this session (${report.errors.length})`), lines(report.errors, none))}
    ${fold("backups", tr(`Reparaciones que puedes deshacer (${report.backups.length})`, `Repairs you can undo (${report.backups.length})`), report.backups.length ? `<ul class="jjk-insp-repairs">${report.backups.map((row) => `<li><div><strong>${esc(kindOf(row.kind))}: ${esc(row.name)}</strong><small>${esc(new Date(row.at).toLocaleString(globalThis.game?.i18n?.lang))}</small></div><button type="button" data-action="undo" data-id="${esc(row.id)}">${esc(tr("Deshacer", "Undo"))}</button></li>`).join("")}</ul>` : `<p>${esc(none)}</p>`)}
  </section>`;
}
/** Plain words for the confirmation: what goes away and what stays. */
export function repairPreview(actor, row) {
  const effect = row.change.type === "effect" ? list(actor.effects).find((entry) => idOf(entry) === row.change.id) : null, changes = changesOf(effect);
  return `<p><strong>${esc(kindOf(row.kind))}: ${esc(row.name)}</strong></p><p>${esc(row.detail)}</p><p>${esc(effect ? tr("Se borrará este efecto. Deja de aplicar:", "This effect will be deleted. It stops applying:") : tr("Se quitará esa entrada de coste. El rasgo y sus demás acciones no cambian.", "That cost entry will be removed. The feature and its other actions do not change."))}</p>
    ${effect ? lines(changes.map((c) => `${c.key} ${c.value}`), tr("Ningún modificador.", "No modifiers.")) : ""}<p>${esc(tr("Se guarda una copia en el actor. Puedes deshacerlo desde esta ventana.", "A copy is kept in the actor. You can undo it from this window."))}</p>`;
}

let shown = null;
export function openActorInspector(actor = null) {
  if (!game.user?.isGM) return ui.notifications?.warn(tr("El Inspector es solo para el DJ.", "The Inspector is GM-only."));
  const target = actor ?? canvas?.tokens?.controlled?.[0]?.actor ?? list(game.actors).find((entry) => entry.type === "character");
  if (!target) return ui.notifications?.warn(tr("No hay ningún actor que inspeccionar.", "There is no actor to inspect."));
  if (shown?.rendered) { shown.actor = target; shown.bringToFront?.(); return shown.render({ force: true }); }
  const api = () => game.modules.get(ID)?.api, { ApplicationV2, DialogV2 } = foundry.applications.api;
  const ask = (title, content) => DialogV2.confirm({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { title, resizable: true }, content, rejectClose: false });
  class ActorInspector extends ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-actor-inspector", classes: ["jjk5e-ui", "jjk5e-dialog", "jjk5e-inspector"], window: { resizable: true, title: tr("Inspector del actor", "Actor Inspector") }, position: { width: 620, height: 640 },
      actions: {
        repair: async function (_event, button) {
          if (this.busy) return;
          const row = repairs(this.actor).find((entry) => entry.id === button.dataset.id);
          this.busy = true;
          try { if (row && await ask(tr("Reparar", "Repair"), repairPreview(this.actor, row)) && !(await applyRepair(this.actor, row.id))) ui.notifications.warn(tr("Ya no hace falta: el actor cambió.", "No longer needed: the actor changed.")); }
          catch (err) { console.error(`${ID} | actor inspector`, err); ui.notifications.error(tr("No se pudo reparar. El actor no se modificó.", "The repair failed. The actor was not changed.")); }
          finally { this.busy = false; this.render(); }
        },
        undo: async function (_event, button) {
          if (this.busy) return;
          this.busy = true;
          try { if (await undoRepair(this.actor, button.dataset.id)) ui.notifications.info(tr("Reparación deshecha.", "Repair undone.")); }
          catch (err) { console.error(`${ID} | actor inspector`, err); ui.notifications.error(tr("No se pudo deshacer. La copia sigue guardada.", "Could not undo. The copy is still stored.")); }
          finally { this.busy = false; this.render(); }
        },
        refresh: function () { this.render(); },
        export: function () { foundry.utils.saveDataToFile(JSON.stringify(inspectActor(this.actor, { api: api() }), null, 2), "application/json", `jjk5e-actor-${this.actor.id}.json`); }
      } };
    async _renderHTML() {
      if (!game.user?.isGM) return "";
      const actors = list(game.actors).filter((entry) => ["character", "npc"].includes(entry.type)), here = actors.includes(this.actor) ? actors : [this.actor, ...actors];
      return `<div class="jjk-insp-bar"><select name="actor" aria-label="${esc(tr("Actor", "Actor"))}">${here.map((entry) => `<option value="${esc(entry.uuid)}"${entry === this.actor ? " selected" : ""}>${esc(entry.name)}</option>`).join("")}</select>
        <button type="button" data-action="refresh">${esc(tr("Actualizar", "Refresh"))}</button><button type="button" data-action="export">${esc(tr("Exportar", "Export"))}</button></div>${actorReportHTML(inspectActor(this.actor, { api: api() }))}`;
    }
    _replaceHTML(html, content) {
      const open = new Map([...content.querySelectorAll("details[data-key]")].map((box) => [box.dataset.key, box.open]));
      content.innerHTML = html;
      for (const box of content.querySelectorAll("details[data-key]")) if (open.has(box.dataset.key)) box.open = open.get(box.dataset.key);
      content.querySelector("select[name=actor]")?.addEventListener("change", async (event) => { const next = await fromUuid(event.target.value); if (next) { this.actor = next; this.render(); } });
    }
    _onClose(options) { if (shown === this) shown = null; return super._onClose?.(options); }
  }
  shown = new ActorInspector();
  shown.actor = target;
  return shown.render({ force: true });
}
