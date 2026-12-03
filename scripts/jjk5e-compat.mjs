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
export function aaShouldDefer({ item, activity, enabled = true } = {}) {
  if (!enabled || !item) return false;
  const aa = item.flags?.autoanimations, aaAct = activity?.flags?.autoanimations;
  if ((aa?.isEnabled && aa?.isCustomized) || (aaAct?.isEnabled && aaAct?.isCustomized)) return false;
  return isJJKAnimated(item, activity);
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
  if (actorFlags.jjk5e?.barrierMarker || tokenFlags.jjk5e?.barrierMarker) return SPLATTER_COLORS.none;
  if (actorFlags.jjk5e?.curse || itemNames.includes("Spiritual Nature") || itemNames.includes("Naturaleza espiritual")) return SPLATTER_COLORS.curse;
  if (tokenFlags.jjk5e?.summonedBy || actorFlags.jjk5e?.personalFor || actorFlags.jjk5e?.shikigami) return SPLATTER_COLORS.shikigami;
  return null;
}

/* ------------------------------------------------------------------ Calendaria */
/** Rest options per actor of a group rest: only the first one advances the world clock. */
export function groupRestOptions(index, kind) {
  return { dialog: false, chat: true, advanceTime: index === 0, ...(kind === "long" ? { newDay: true } : {}) };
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
    out.push({ key: `vow:${v.id}`, kind: "vow", name: v.name || v.title || "Binding Vow", at: Number(d.since) + Number(d.seconds) });
  }
  if (exhaustion && Number.isFinite(Number(exhaustion.expiry))) out.push({ key: "mutualVowExhaustion", kind: "exhaustion", at: Number(exhaustion.expiry) });
  return out;
}
/** What to create and delete to go from the notes we made (key → note id) to the events we want. */
export function calendarDiff(existing = {}, wanted = []) {
  const want = new Map(wanted.map((e) => [e.key, e]));
  const create = wanted.filter((e) => !existing[e.key] || existing[e.key].at !== e.at);
  const remove = Object.entries(existing).filter(([k, v]) => !want.has(k) || want.get(k).at !== v.at).map(([k, v]) => ({ key: k, id: v.id }));
  return { create, remove };
}
