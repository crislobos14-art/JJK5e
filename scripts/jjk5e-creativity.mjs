/** V.6 Strategist, Technique Creativity. Stable keys are independent of the import language. */
export const CREATIVITY_OPTIONS = Object.freeze([
  "careful", "distant", "empowered", "extended", "heightened",
  "quickened", "seeking", "subtle", "transmuted", "twinned"
]);

export function creativityState(actor) {
  if (actor?.type !== "character") return null;
  let feature = false, extra = false, level = 0;
  for (const item of actor.items ?? []) {
    if (item.type === "class" && item.system?.identifier === "strategist") {
      level = Math.max(level, Number(item.system.levels) || 0);
    }
    if (item.type !== "feat") continue;
    const name = item.flags?.jjk5e?.originalName ?? item.name;
    if (name === "Technique Creativity") feature = true;
    if (name === "Enhanced Creativity") extra = true;
  }
  if (!feature || level < 2) return null;
  const limit = 2 + Number(level >= 10) + Number(level >= 17) + (extra ? 2 : 0);
  const saved = actor.getFlag?.("jjk5e", "creativity") ?? [];
  const known = Array.isArray(saved) ? [...new Set(saved.filter(key => CREATIVITY_OPTIONS.includes(key)))] : [];
  // A level loss can leave too many choices. Keep the data and require a new selection.
  return { limit, known, active: known.length > limit ? [] : known };
}

/** Resolve from the owned activity, even when the caller holds an already modified usage clone. */
export function creativePlan(actor, activity, key, state, rangeFor) {
  if (!state?.active.includes(key)) return null;
  const item = actor.items?.get?.(activity.item?.id);
  const flags = item?.flags?.jjk5e;
  if (item?.type !== "spell" || !flags?.technique || flags.domainActivity) return null;
  const id = activity.id;
  const source = item.system.activities?.get?.(id) ?? item.system.activities?.[id];
  if (!source || source.isHidden || source.canUse === false || !["action","bonus"].includes(source.activation?.type)) return null;
  if (key === "subtle") {
    const properties = new Set(item.system.properties ?? []);
    const variant = flags.activityComponents?.[id]?.properties ?? [];
    if (!["somatic","vocal"].some(p => properties.has(p) || variant.includes(p))) return null;
    return { key, cost:1 };
  }
  if (key === "quickened") {
    if (source.activation.type !== "action" || Number(source.activation.value ?? 1) !== 1) return null;
    return { key, cost:2 };
  }
  if (key === "extended") {
    const duration = source.duration?.override ? source.duration : item.system.duration ?? source.duration;
    const minutes = { minute:1, hour:60, round:0.1 }[duration?.units];
    const value = Number(duration?.value);
    if (!minutes || !Number.isInteger(value) || value * minutes < 1 || value * minutes >= 1440) return null;
    return { key, cost:1, value:Math.min(value*2, 1440/minutes), units:duration.units, original:value };
  }
  if (key !== "distant") return null;
  const range = source.range;
  const value = Number(rangeFor(actor, source));
  // Transfiguration stores the native 5-foot proxy for its touch save. Its other activities are not casts.
  if (range?.units === "touch" || (item.system.range?.units === "touch" && range?.units === "ft" && value === 5)) {
    return { key, cost:1, value:30, units:"ft" };
  }
  if (!Number.isFinite(value) || !((range?.units === "ft" && value >= 5) || (range?.units === "mi" && value > 0))) return null;
  const long = Number(range.long);
  return { key, cost:1, value:value * 2, units:range.units, ...(long > 0 ? { long:long * 2 } : {}) };
}

/** Apply only to the temporary item supplied by dnd5e.use. Never write to the character's spell. */
export function prepareCreativeCast(actor, activity, plan) {
  const item = activity.item;
  const original = actor.items?.get?.(item.id);
  if (!plan || !original || item === original || !item.updateSource) return false;
  const id = activity.id;
  const changes = {};
  if (plan.key === "subtle") {
    const keep = p => p !== "somatic" && p !== "vocal";
    changes["system.properties"] = Array.from(item.system.properties ?? []).filter(keep);
    const variant = item.flags?.jjk5e?.activityComponents?.[id];
    if (variant?.properties) changes["flags.jjk5e.activityComponents." + id + ".properties"] = variant.properties.filter(keep);
  } else {
    if (!activity.updateSource) return false;
    const patch = plan.key === "quickened" ?
      { "activation.override": true, "activation.type":"bonus", "activation.value":1 } :
      plan.key === "extended" ?
        { "duration.override": true, "duration.value":String(plan.value), "duration.units":plan.units,
          "duration.concentration":!!activity.duration?.concentration } :
        { "range.override": true, "range.units": plan.units, "range.value": String(plan.value) };
    if (plan.key === "extended") {
      const multiplier = { minute:60, hour:3600, round:6 }[plan.units];
      const linked = new Set(Array.from(activity.effects ?? [], e => e._id ?? e.id));
      for (const effect of item.effects ?? []) {
        if (!linked.has(effect.id ?? effect._id) || !effect.updateSource) continue;
        const changes = {};
        const modern = { seconds:1, rounds:6, minutes:60, hours:3600 }[effect.duration?.units];
        if (modern && Number(effect.duration.value) * modern === plan.original * multiplier)
          changes["duration.value"] = plan.value * multiplier / modern;
        if (!modern) for (const [field, seconds] of [["seconds",1],["rounds",6]]) {
          if (Number(effect.duration?.[field]) * seconds === plan.original * multiplier)
            changes["duration." + field] = plan.value * multiplier / seconds;
        }
        if (Object.keys(changes).length) effect.updateSource(changes);
      }
    }
    if (plan.long) patch["range.long"] = String(plan.long);
    activity.updateSource(patch);
    for (const [k,v] of Object.entries(patch)) changes["system.activities." + id + "." + k] = v;
  }
  item.updateSource(changes);
  return true;
}
