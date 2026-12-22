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

const CREATIVE_ELEMENTS = ["acid", "cold", "fire", "lightning", "poison", "thunder"];

function creativeDamageTypes(part) {
  const types = part?.types;
  return Array.isArray(types) || types?.has ? Array.from(types) : [];
}

export function transmutationOptions(activity) {
  const sources = new Set(Array.from(activity?.damage?.parts ?? [], creativeDamageTypes).flat());
  return CREATIVE_ELEMENTS.filter(from => sources.has(from)).flatMap(from =>
    CREATIVE_ELEMENTS.filter(to => to !== from).map(to => ({ from, to, key:"transmuted:" + from + ":" + to })));
}

function transmutedTypes(types, from, to) {
  return [...new Set(types.map(type => type === from ? to : type))];
}

// Chat rolls may reconstruct the owned activity after the usage clone has gone away.
// Only change corresponding native damage parts, never additional rolls from other features.
export function applyTransmutedDamage(config, cast) {
  const activity = config?.subject;
  const actor = activity?.actor ?? activity?.item?.actor;
  if (cast?.key !== "transmuted" || !actor?.uuid || actor.uuid !== cast.actorUuid ||
      !activity.id || activity.id !== cast.activityId || activity.item?.id !== cast.itemId) return;
  const { from, to } = cast;
  if (!CREATIVE_ELEMENTS.includes(from) || !CREATIVE_ELEMENTS.includes(to) || from === to) return;
  for (const [index, part] of Array.from(activity.damage?.parts ?? []).entries()) {
    if (!creativeDamageTypes(part).includes(from)) continue;
    const roll = config.rolls?.[index];
    const options = roll?.options;
    if (!options) continue;
    const types = creativeDamageTypes(options);
    if (options.type !== from && !types.includes(from)) continue;
    const next = { ...options };
    if (options.type === from) next.type = to;
    if (types.includes(from)) {
      const updated = transmutedTypes(types, from, to);
      next.types = Array.isArray(options.types) ? updated : new Set(updated);
    }
    roll.options = next;
    const data = roll.data;
    if (data?.roll?.damage?.type === from) {
      roll.data = { ...data, roll:{ ...data.roll, damage:{ ...data.roll.damage, type:to } } };
    }
  }
}

// A dnd5e activity may inherit the spell's range. A temporary override always wins.
export function spellRange(item,activity) {
  const local=activity?.range;
  if (local?.override || (local?.override==null && local?.units)) return local;
  return item?.system?.range??local;
}

/**
 * V.6 speaks of casting a technique, whatever its casting time or item type. Reversals and many features are feats.
 * Reactions and on-hit casts count when they cost CE; free riders and upkeep are not casts.
 */
function castsTechnique(item, source) {
  const flags = item?.flags?.jjk5e;
  if (!["spell","feat"].includes(item?.type) || !flags?.technique || flags.domainActivity) return false;
  const type = String(source.activation?.type ?? "");
  if (type === "action" || type === "bonus") return true;
  return (type === "special" || type.startsWith("reaction")) && Number(flags.ceCosts?.[source.id ?? source._id]) > 0;
}

/** Resolve from the owned activity, even when the caller holds an already modified usage clone. */
export function creativePlan(actor, activity, key, state, rangeFor) {
  if (typeof key !== "string" || !state?.active.includes(key.split(":")[0])) return null;
  const item = actor.items?.get?.(activity.item?.id);
  const flags = item?.flags?.jjk5e;
  if (!item) return null;
  const id = activity.id;
  const source = item.system.activities?.get?.(id) ?? item.system.activities?.[id];
  if (!source || source.isHidden || source.canUse === false || !castsTechnique(item,source)) return null;
  if (key === "careful" || key === "heightened") {
    if (source.type !== "save") return null;
    return { key, cost:key === "careful" ? 1 : 3 };
  }
  if (key === "twinned") {
    const target = source.target?.override ? source.target : item.system.target ?? source.target;
    const range = spellRange(item,source);
    if (!["attack","save","damage","heal"].includes(source.type) || !range?.units || range.units === "self" ||
        target?.template?.type || target?.affects?.type !== "creature" || Number(target.affects.count) !== 1) return null;
    return {key,cost:1};
  }
  if (key.startsWith("transmuted:")) {
    const choice = transmutationOptions(source).find(option => option.key === key);
    if (!choice) return null;
    return { key:"transmuted", from:choice.from, to:choice.to, cost:1,
      actorUuid:actor.uuid, itemId:item.id, activityId:id };
  }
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
  const range = spellRange(item,source);
  const value = Number(rangeFor(actor,source) ?? range?.value);
  // Transfiguration stores the native 5-foot proxy for its touch save. Its other activities are not casts.
  if (range?.units === "touch" || (item.system.range?.units === "touch" && ((range?.units === "ft" && value === 5) || (range?.units==="m" && value===1.5)))) {
    return range?.units==="m" ? {key,cost:1,value:9,units:"m"} : { key, cost:1, value:30, units:"ft" };
  }
  // Five feet and the equivalent D&D metric grid square. A modifier never changes the scene units.
  const minimum={ft:5,mi:5/5280,m:1.5,km:0.0015}[range?.units];
  if (!Number.isFinite(value) || !Number.isFinite(minimum) || value<minimum) return null;
  const long = Number(range.long);
  return { key, cost:1, value:value * 2, units:range.units, ...(Number.isFinite(long) && long > 0 ? { long:long * 2 } : {}) };
}

/** Changes that double an effect lasting exactly as long as the cast. Shorter riders and already doubled effects stay. */
export function extendedDuration(duration, plan) {
  const multiplier = { minute:60, hour:3600, round:6 }[plan?.units];
  const changes = {};
  if (plan?.key !== "extended" || !multiplier) return changes;
  const modern = { seconds:1, rounds:6, minutes:60, hours:3600 }[duration?.units];
  if (modern) {
    if (Number(duration.value) * modern === plan.original * multiplier) changes["duration.value"] = plan.value * multiplier / modern;
  } else for (const [field, seconds] of [["seconds",1],["rounds",6]]) {
    if (Number(duration?.[field]) * seconds === plan.original * multiplier) changes["duration." + field] = plan.value * multiplier / seconds;
  }
  return changes;
}

/** Apply only to the temporary item supplied by dnd5e.use. Never write to the character's spell. */
export function prepareCreativeCast(actor, activity, plan) {
  const item = activity.item;
  const original = actor.items?.get?.(item.id);
  if (!plan || !original || item === original || !item.updateSource) return false;
  const id = activity.id;
  const changes = {};
  if (["careful","heightened"].includes(plan.key)) return true;
  if (plan.key === "subtle") {
    const keep = p => p !== "somatic" && p !== "vocal";
    changes["system.properties"] = Array.from(item.system.properties ?? []).filter(keep);
    const variant = item.flags?.jjk5e?.activityComponents?.[id];
    if (variant?.properties) changes["flags.jjk5e.activityComponents." + id + ".properties"] = variant.properties.filter(keep);
  } else {
    if (!activity.updateSource) return false;
    let patch;
    if (plan.key === "twinned") {
      patch = { "target.override":true, "target.affects.type":"creature", "target.affects.count":"2" };
    } else if (plan.key === "transmuted") {
      let matched = false;
      const parts = Array.from(activity.damage?.parts ?? [], part => {
        const types = creativeDamageTypes(part);
        if (types.includes(plan.from)) matched = true;
        return { ...(part.toObject?.() ?? part), types:transmutedTypes(types, plan.from, plan.to) };
      });
      if (!matched) return false;
      patch = { "damage.parts":parts };
    } else patch = plan.key === "quickened" ?
      { "activation.override": true, "activation.type":"bonus", "activation.value":1 } :
      plan.key === "extended" ?
        { "duration.override": true, "duration.value":String(plan.value), "duration.units":plan.units,
          "duration.concentration":!!activity.duration?.concentration } :
        { "range.override": true, "range.units": plan.units, "range.value": String(plan.value) };
    if (plan.key === "extended") {
      const linked = new Set(Array.from(activity.effects ?? [], e => e._id ?? e.id));
      for (const effect of item.effects ?? []) {
        if (!linked.has(effect.id ?? effect._id) || !effect.updateSource) continue;
        const changes = extendedDuration(effect.duration, plan);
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

// Normalize only the mechanical fields on raw pack documents. Both import paths share the same activity IDs.
export function tableActivities(doc) {
  if (!["jCYKfu1uDbtYvTfi","VAvGtxSod2JL2DbT","V6zTNgTn332yUeWB"].includes(doc?._id)) return doc;
  const flags=doc.flags.jjk5e;
  if (flags.rev?.endsWith("-table1")) return doc;
  const actions=doc.system.activities??={};
  if (doc._id==="VAvGtxSod2JL2DbT") {
    const template=actions.V261YUqIxwMbjWdt;
    if (!template) return doc;
    const names=["Heightened Smell","Heightened Hearing","Heightened Sight","Darkvision","Hardened Skin","Gills"];
    flags.allyAlterations={};
    for (const [i,key] of ["smell","hearing","sight","darkvision","skin","gills"].entries()) {
      const id=i?"jjkAllyChange"+String(i).padStart(3,"0"):template._id;
      actions[id]={...template,_id:id,name:"Ally Alteration · "+names[i]+" (rest)",sort:10000*(15+i),
        activation:{...template.activation,condition:"Willing ally during a short or long rest"}};
      flags.allyAlterations[id]=key;
    }
  } else if (doc._id==="jCYKfu1uDbtYvTfi") {
    const old={distant:"mPdXgB8wiil1u8EZ",heightened:"PmI3AYJd9zTu2Bhd",quickened:"J74PIcGi69RvOKmH",seeking:"x73JBR4iOeoOrmmH"};
    const template=actions[old.distant];
    flags.ceCosts={};
    flags.creativeActions={};
    for (const [i,key] of CREATIVITY_OPTIONS.entries()) {
      const id=old[key]??"jjkCreativeOp"+String(i).padStart(3,"0");
      const cost={twinned:"variable",heightened:3,quickened:2,seeking:2}[key]??1;
      const condition=key==="empowered"?"When rolling damage":key==="seeking"?"After a missed attack":"When casting a technique";
      actions[id]={...template,_id:id,name:key[0].toUpperCase()+key.slice(1)+" Technique ("+cost+" CE)",
        activation:{type:"special",condition},sort:i*10000};
      flags.creativeActions[id]=key;
    }
  } else {
    flags.signatureChoice="jjkSignaturePick";
    actions[flags.signatureChoice]={_id:flags.signatureChoice,type:"utility",name:"Choose Signature Move",
      activation:{type:"special"},consumption:{targets:[],scaling:{allowed:false}},range:{units:"self"},target:{},duration:{units:"inst"}};
  }
  flags.rev=flags.rev+"-table1";
  return doc;
}
