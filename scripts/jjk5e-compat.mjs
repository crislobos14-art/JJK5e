/**
 * 2.28: compatibility rules for D&D5e Animations / Automated Animations, Splatter, Calendaria, Dice So Nice and
 * Vision 5e. Pure decisions only (no Foundry globals); jjk5e.js wires them to hooks.
 */

/* ------------------------------------------------------------------ Automated Animations / D&D5e Animations */
/**
 * JJK items animate with the module's own cursed-energy effects. D&D5e Animations fills Automated Animations'
 * global list with partial-name matches ("Curse", "Lash", "Lance"…) that catch hundreds of JJK names, so a JJK item
 * only uses Automated Animations when the item or activity has its own customized animation there.
 */
export function aaShouldDefer({ item, activity, enabled = true, activeEffect = false, originItem = null } = {}) {
  if (!enabled || !item) return false;
  if (aaCustomized(item.flags?.autoanimations) || aaCustomized(activity?.flags?.autoanimations)) return false;
  if (activeEffect) {
    // Active effects: JJK's own effects, effects carried by a JJK item, or applied by one (origin).
    const parent = item.parent?.documentName === "Item" ? item.parent : null;
    return !!item.flags?.jjk5e || isJJKAnimated(parent) || isJJKAnimated(originItem);
  }
  return isJJKAnimated(item, activity);
}
/** Automated Animations uses an item's own animation only when it is customized, enabled and in its current schema (5). */
export const AA_SCHEMA_VERSION = 5;
export function aaCustomized(flags) {
  return !!flags && flags.isCustomized === true && flags.isEnabled !== false && !flags.killAnim
    && Number(flags.version) >= AA_SCHEMA_VERSION;
}
/** Module items (compendium revision or technique), and the Cursed Strike activity added to any weapon. */
export function isJJKAnimated(item, activity) {
  const f = item?.flags?.jjk5e;
  if (!f) return false;
  if (activity?.id && (f.rawCEActivities ?? []).includes(activity.id)) return true;
  return !!(f.rev || f.technique || f.rawCE || f.cePool || f.domain);
}

/* ------------------------------------------------------------------ Splatter */
export const SPLATTER_COLORS = { none: "#00000000", curse: "#3b0f63d8", shikigami: "#0d0d10d8" };
/**
 * Blood colour for a new token: invisible for barrier markers, violet for cursed spirits, ink for shikigami and
 * summons. Null keeps Splatter's own colour (a colour already set on the token always wins).
 */
export function splatterColor({ tokenFlags = {}, actorFlags = {}, creatureType = "", itemNames = [] } = {}) {
  if (tokenFlags.splatter?.bloodColor) return null;
  if (actorFlags.jjk5e?.barrierMarker || tokenFlags.jjk5e?.barrierMarker || tokenFlags.jjk5e?.prop) return SPLATTER_COLORS.none;
  if (actorFlags.jjk5e?.curse || itemNames.includes("Spiritual Nature") || itemNames.includes("Naturaleza espiritual")) return SPLATTER_COLORS.curse;
  if (tokenFlags.jjk5e?.summonedBy || tokenFlags.jjk5e?.summon || actorFlags.jjk5e?.personalFor || actorFlags.jjk5e?.shikigami) return SPLATTER_COLORS.shikigami;
  return null;
}

/* ------------------------------------------------------------------ Calendaria */
/**
 * Rest options per actor of a group rest. The first rest keeps the default (Calendaria advances the clock when it is
 * set to; plain dnd5e does not); every other one says advanceTime: false, which both dnd5e and Calendaria respect.
 */
export function groupRestOptions(index, kind) {
  return { dialog: false, chat: true, ...(index > 0 ? { advanceTime: false } : {}), ...(kind === "long" ? { newDay: true } : {}) };
}
/**
 * Calendar notes the JJK data needs: the end of each active vow with a time duration and the end of the mutual-vow
 * exhaustion. [{ key, name, at (world seconds) }]
 */
export function jjkCalendarEvents({ vows = [], exhaustion = null } = {}) {
  const out = [];
  for (const v of vows) {
    const d = v?.duration;
    if (!v?.id || !v.active || v.broken || !(Number(d?.seconds) > 0) || !Number.isFinite(Number(d?.since))) continue;
    // A vow only the GM sees ("gm" visibility) gets a GM-only note; Calendaria's "visible" notes are open to every player.
    out.push({ key: `vow:${v.id}`, kind: "vow", name: v.name || v.title || "Binding Vow", at: Number(d.since) + Number(d.seconds),
      visibility: v.visibility === "gm" ? "secret" : "visible" });
  }
  if (exhaustion && Number.isFinite(Number(exhaustion.expiry))) out.push({ key: "mutualVowExhaustion", kind: "exhaustion", at: Number(exhaustion.expiry), visibility: "visible" });
  return out;
}
/** What to create and delete to go from the notes we made (key → note id) to the events we want. */
export function calendarDiff(existing = {}, wanted = []) {
  const want = new Map(wanted.map((e) => [e.key, e]));
  const changed = (old, event) => !old || !event || old.at !== event.at ||
    (old.visibility ?? "visible") !== (event.visibility ?? "visible");
  const create = wanted.filter((e) => changed(existing[e.key], e));
  const remove = Object.entries(existing).filter(([k, v]) => changed(v, want.get(k))).map(([k, v]) => ({ key: k, id: v.id }));
  return { create, remove };
}

/** Midi may expose TokenDocuments on one side and rendered Tokens on the other. */
export function midiVisualTargets(workflow) {
  const hits = [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])];
  const targets = [...(workflow?.targets?.documents ?? workflow?.targets ?? [])];
  const uuid = t => (t?.document ?? t)?.uuid;
  const hitIds = new Set(hits.map(uuid).filter(Boolean));
  return { hits, targets, isHit: t => hits.includes(t) || hitIds.has(uuid(t)) };
}

/* ------------------------------------------------------------------ 3.4: contrato de API con los módulos requeridos */
/**
 * Lo que JJK llama de cada módulo, comprobado contra el código de las versiones del manifiesto (3.4.0). En una partida
 * el diagnóstico del DJ revisa que siga ahí. Si un módulo cambia su API al actualizarse, se ve qué integración falla
 * en lugar de un error silencioso. Solo lee; no llama nada.
 */
const readApi = (root, path) => {
  try {
    return path.split(".").reduce((value, key) => value?.[key], root);
  } catch { return undefined; }
};
const has = (root, path) => readApi(root, path) != null;
const fn = (root, path) => typeof readApi(root, path) === "function";
export const MODULE_API_CONTRACT = Object.freeze([
  { id: "midi-qol", checks: ["MidiQOL.setActionUsed", "MidiQOL.setBonusActionUsed", "MidiQOL.setReactionUsed",
    "MidiQOL.hasUsedAction", "MidiQOL.hasUsedReaction", "MidiQOL.Workflow.workflowFor", "MidiQOL.removeReactionUsed",
    "MidiQOL.createEffects", "MidiQOL.applyTokenDamage"], data: ["MidiQOL.configSettings"] },
  { id: "sequencer", checks: ["Sequencer.EffectManager.getEffects", "Sequencer.EffectManager.endEffects", "Sequencer.Database.entryExists"] },
  { id: "tokenmagic", checks: ["TokenMagic.hasFilterId", "TokenMagic.addUpdateFilters", "TokenMagic.deleteFilters"] },
  { id: "fxmaster", checks: ["FXMASTER.api.effects.play", "FXMASTER.api.effects.stop"] },
  { id: "calendaria", checks: ["CALENDARIA.api.getActiveCalendar", "CALENDARIA.api.getCalendar", "CALENDARIA.api.setActiveCalendar",
    "CALENDARIA.api.getCurrentDateTime", "CALENDARIA.api.setDateTime", "CALENDARIA.api.timestampToDate", "CALENDARIA.api.getAllNotes",
    "CALENDARIA.api.getNote", "CALENDARIA.api.createNote", "CALENDARIA.api.updateNote", "CALENDARIA.api.deleteNote"] },
  { id: "bg3-hud-core", data: ["ui.BG3HUD_APP"] }
]);
/**
 * Comprueba el contrato en `root` (globalThis en Foundry). `active(id)` dice si el módulo está activo; los inactivos
 * no se comprueban. Devuelve [{ id, ok, missing: [rutas] }] (pure, tested).
 */
export function moduleApiProbe(root, active) {
  return MODULE_API_CONTRACT.filter(entry => active(entry.id)).map(entry => {
    const missing = [...(entry.checks ?? []).filter(path => !fn(root, path) &&
      !(path === "FXMASTER.api.effects.stop" && fn(root, "FXMASTER.api.effects.filters.stop"))), ...(entry.data ?? []).filter(path => !has(root, path))];
    return { id: entry.id, ok: !missing.length, missing };
  });
}
