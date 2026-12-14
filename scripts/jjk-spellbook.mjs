/** Read-only metadata for native D&D5e 6.1 spell activities. Never infer a cost or a component from prose. */
import { spellRange, transmutationOptions } from "./jjk5e-creativity.mjs";
import { combatRows } from "./sealed-ink-combat.mjs";

import { techniqueComponents } from "./jjk5e-rules.mjs";

const fields = ["vocal", "somatic", "material", "concentration", "ritual"];
export function spellDetails(item, activity, profiles = null) {
  const flags = item.flags?.jjk5e ?? {};
  const { properties, duration, material, consumed, exempt } = techniqueComponents(item, activity);
  const parts = fields.filter(key => properties.has(key));
  if (exempt && matchesParts(parts, "unspecified")) parts.push("none");
  const level = Math.max(...[flags.level, flags.reversalLevel, flags.activityLevel?.[activity.id ?? activity._id], flags.activityMinLevel?.[activity.id ?? activity._id]]
    .map(n => Number(n) || 0));
  const area = (activity.target?.override===false ? item.system.target??activity.target : activity.target??item.system.target)?.template;
  const range = spellRange(item,activity);
  const save = activity.save;
  return {
    level, parts, type: activity.type, reversal: Boolean(flags.reversal),
    material, consumed, duration: duration?.units, durationValue: duration?.value,
    rangeUnit: range?.units, longRange: range?.long,
    area: area?.type && area.size ? [area.type, area.size, area.units].filter(Boolean).join(" ") : "",
    saves: typeof save?.ability === "string" ? [save.ability].filter(Boolean) : Array.from(save?.ability ?? []),
    dc: Number(save?.dc?.value) || null,
    profiles: activity.type === "summon" ? Array.from(profiles ?? activity.availableProfiles ?? activity.profiles ?? [],
      p => ({ name: p.name || "", count: String(p.count || "1") })) : []
  };
}

export function techniqueShortcuts(actor, engine, selected, creativity = engine?.creativityState?.(actor)) {
  if (!actor?.isOwner) return [];
  const spells = Array.from(selected ?? actor.items ?? []).filter(isTechniqueSpell);
  const ids = new Set(spells.map(item => item.id));
  const known = creativity?.active.filter(key => ["subtle","distant","quickened","extended","transmuted","twinned","careful","heightened"].includes(key)) ?? [];
  const rows = combatRows(actor, engine, ids, (item, act, meta) => {
    const details = spellDetails(item, act, act.type === "summon" ? engine?.eligibleSummons?.(actor, act) : null);
    if (known.length && meta.direct) {
      // All elemental pairs cost the same. Preview only once and revalidate the actual choice on use.
      const choices = known.includes("transmuted") ? transmutationOptions(act) : [];
      details.creative = known.map(key => key === "transmuted" ? choices[0]?.key : key)
        .map(key => key && engine.creativityPlanFor(actor, act, key, creativity))
        .filter(Boolean).map(plan => {
          const elemental = plan.key === "transmuted";
          const preview = engine.combatInteractionActivity(actor, act, elemental ? choices[0].key : plan.key, creativity);
          const total = preview?.cost ?? 0;
          return { ...plan, ...(elemental ? { choices } : {}), total, allowed:!!preview?.allowed,
            affordable: creativity.balance == null || creativity.balance >= total };
        });
    }
    return details;
  });
  for (const item of spells) {
    // Passive spells have no activities. A hidden activity must never be treated as a passive.
    const acts = item.system?.activities;
    if (!item.system || item.isHidden || (acts && (acts.size ?? acts.contents?.length ?? Object.keys(acts).length))) continue;
    rows.push({ itemId:item.id, name:item.name, itemName:item.name, kind:"passive", direct:false,
      ...spellDetails(item, {}) });
  }
  return rows.sort((a,b) => a.level - b.level);
}

export function isTechniqueSpell(item) {
  const flags = item.flags?.jjk5e;
  return item.type === "spell" && flags?.technique && !item.isHidden;
}

export function groupFor(row) {
  if (row.summon) return "summon";
  if (row.domain) return "domains";
  if (row.reversal) return "reversalSpells";
  if (row.kind === "passive") return "passives";
  if (row.kind === "reaction") return "reaction";
  return row.direct ? "slots" : "special";
}

export const searchKey = value => String(value ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
export function matchesParts(parts, filter) {
  if (filter === "unspecified") return !parts.some(p => p !== "concentration" && p !== "ritual");
  return !filter || parts.includes(filter);
}
