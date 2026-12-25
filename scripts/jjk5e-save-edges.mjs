/**
 * JJK5e — advantage and disadvantage on a saving throw that depend on what causes it (3.26).
 *
 * dnd5e and Midi-QOL flags change every save of an ability. The manual also has saves "against being charmed", "against
 * your techniques" or "against cursed techniques within 15 ft". Items and effects declare them and nothing is applied when
 * the cause of the save is unknown.
 *
 * On an item of the creature that saves, flags.jjk5e.saveEdges = [{ mode, statuses?, technique?, spells?, within? }]:
 *   statuses   the save avoids or ends one of these conditions
 *   technique  the save is against a cursed technique (`spells`: or a spell)
 *   within     and its user is within this many feet
 *   destinedOne  and the creature that saves is within 30 ft of its Destined One
 * On an effect, flags.jjk5e.saveVersus:
 *   "origin"   its bearer has disadvantage on saves against the creature that applied it
 *   "bearer"   the creature that applied it has advantage on saves against its bearer
 *   "others"   its bearer has disadvantage on every save except those of the feature that applied it
 *   "techniques"  with `within`: creatures that near have disadvantage on saves against its bearer's techniques
 * On the item that asks for the save, flags.jjk5e.saveHarder = { [activityId]: "Feature" | "spirit" | true }: disadvantage
 * when its user has that feature, for cursed spirits, or always; { score, level?, below?, small? } compares an ability score with the DC; and flags.jjk5e.saveByLevel = { [activityId]: { below } }: a creature of its user's level
 * or CR, or higher, has advantage; `below` levels under it, or lower, disadvantage.
 */

const levelOf = (actor) => {
  const d = actor?.system?.details ?? {};
  const value = actor?.type === "character" ? d.level : d.cr ?? d.level;
  return value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value);
};
/** Worn or carried in a way that counts: an item that must be equipped or attuned does nothing in the backpack. */
function itemWorks(item) {
  const s = item?.system ?? {};
  if (["weapon", "equipment"].includes(item?.type) && s.equipped === false) return false;
  return !(s.attunement === "required" && !s.attuned);
}

/**
 * @param {object} cause
 * @param {object} cause.saver       the actor that saves
 * @param {object|null} cause.source the actor whose feature asks for the save
 * @param {object|null} cause.item   the item that asks for it
 * @param {string|null} cause.activityId
 * @param {Set<string>} cause.statuses  conditions this save avoids or ends
 * @param {number} [cause.feet]      distance between both, when it is known
 * @param {(effect: object) => {actor: object|null, item: object|null}} originOf
 * @param {(effect: object) => boolean} live
 * @returns {{advantage: string[], disadvantage: string[]}} the names of what applies
 */
export function saveEdges({ saver, source = null, item = null, activityId = null, statuses = new Set(), feet = NaN, spirit = false, destinedOne = false, flying = false, dc = NaN, chanted = false }, originOf, live = () => true) {
  const out = { advantage: [], disadvantage: [] };
  if (!saver) return out;
  const add = (mode, name) => { if (!out[mode].includes(name)) out[mode].push(name); };
  const technique = !!item?.flags?.jjk5e?.technique, spell = item?.type === "spell";
  // The features of the creature, and the effects on it (Dove ward).
  for (const own of [...[...(saver.items ?? [])].filter(itemWorks), ...[...(saver.effects ?? [])].filter((e) => !e.transfer && !e.disabled && live(e))]) {
    const edges = own.flags?.jjk5e?.saveEdges;
    if (!Array.isArray(edges)) continue;
    for (const edge of edges) {
      if (!["advantage", "disadvantage"].includes(edge?.mode)) continue;
      if (edge.statuses && !edge.statuses.some((s) => statuses.has(s))) continue;
      if (edge.technique && !(technique || (edge.spells && spell))) continue;
      if (edge.within && !(feet >= 0 && feet <= edge.within)) continue;
      if (edge.destinedOne && !destinedOne) continue;
      if (!edge.statuses && !edge.technique) continue;
      add(edge.mode, own.name);
    }
  }
  for (const effect of saver.effects ?? []) {
    const kind = effect.flags?.jjk5e?.saveVersus;
    if (!["origin", "others"].includes(kind) || effect.transfer || effect.disabled || !live(effect)) continue;
    const from = originOf(effect);
    if (kind === "origin" && source && from.actor?.uuid === source.uuid) add("disadvantage", effect.name);
    if (kind === "others" && from.item && item && from.item.uuid !== item.uuid) add("disadvantage", effect.name);
  }
  if (source && source.uuid !== saver.uuid) for (const effect of source.effects ?? []) {
    if (effect.flags?.jjk5e?.saveVersus !== "bearer" || effect.transfer || effect.disabled || !live(effect)) continue;
    if (originOf(effect).actor?.uuid === saver.uuid) add("advantage", effect.name);
  }
  if (source && source.uuid !== saver.uuid && technique) for (const effect of source.effects ?? []) {
    const f = effect.flags?.jjk5e;
    if (f?.saveVersus === "techniques" && !effect.transfer && !effect.disabled && live(effect) && (!f.within || (feet >= 0 && feet <= f.within))) add("disadvantage", effect.name);
  }
  const harder = activityId ? item?.flags?.jjk5e?.saveHarder?.[activityId] : null;
  if (harder === true || (harder === "spirit" && spirit)) add("disadvantage", item.name);
  // Thin Ice Breaker: «While you are flying, all creatures make their save at disadvantage».
  else if (harder?.flying) { if (flying) add("disadvantage", item.name); }
  else if (harder && typeof harder === "object") {
    // Perfect Gravity, Sky Destruction: an ability score no higher than the DC (`below`: lower than it), or a small body.
    const score = Number(saver.system?.abilities?.[harder.score]?.value), small = harder.small && ["tiny", "sm"].includes(saver.system?.traits?.size);
    if ((levelOf(source) ?? 0) >= (harder.level ?? 0) && (small || (Number.isFinite(score) && (harder.below ? score < dc : score <= dc)))) add("disadvantage", item.name);
  }
  else if (harder && harder !== "spirit" && [...(source?.items ?? [])].some((i) => i.name === harder || String(i.name).startsWith(`${harder} (`))) add("disadvantage", harder);
  if (chanted) add("disadvantage", "Chanting");
  const byLevel = activityId ? item?.flags?.jjk5e?.saveByLevel?.[activityId] : null;
  const mine = levelOf(source), theirs = levelOf(saver);
  if (byLevel && mine !== null && theirs !== null) {
    if (theirs >= mine) add("advantage", item.name);
    else if (theirs <= mine - Number(byLevel.below)) add("disadvantage", item.name);
  }
  return out;
}

/** Conditions an activity's failed save gives, read from the effects it applies. */
export function activityStatuses(activity) {
  const out = new Set();
  const applied = [...(activity?.effects ?? [])].map((row) => row?._id ?? row?.id).filter(Boolean);
  for (const effect of activity?.item?.effects ?? []) {
    if (!applied.includes(effect.id ?? effect._id)) continue;
    for (const status of effect.statuses ?? []) out.add(status);
    const own = effect.flags?.jjk5e?.condition;
    if (own) out.add(own);
  }
  return out;
}
