/** Deadly Sentencing trial rules: tiers, verdicts and confiscation (pure; moved out of jjk5e.js). */

export const TRIAL_TIERS = [
  { key: "innocent", max: 1, auto: "fail", punish: [] },
  { key: "guilty", max: 9, punish: ["confiscation"] },
  { key: "very", max: 14, advantage: true, punish: ["confiscation"] },
  { key: "severe", max: 19, punish: ["death"] },
  { key: "unforgivable", max: Infinity, auto: "win", punish: ["death", "confiscation"] }
];

/** Pure: the verdict. The judge must beat the defendant (a tie keeps the defendant innocent). */
export function trialVerdict(tier, judge, defendant) {
  if (tier.auto === "fail") return { convicted: false, punish: [] };
  if (tier.auto === "win") return { convicted: true, punish: tier.punish };
  const convicted = Number(judge) > Number(defendant);
  return { convicted, punish: convicted ? tier.punish : [] };
}

/** What Confiscation takes (V.6): magic items first, else the innate technique, else the creature's CE. */
export function trialMagicItems(actor) {
  return [...(actor?.items ?? [])].filter(i => {
    const properties = i.system?.properties;
    return properties?.has?.("mgc") || (Array.isArray(properties) && properties.includes("mgc")) ||
      (["weapon", "equipment", "consumable", "tool", "loot", "container", undefined].includes(i.type)
        && i.system?.rarity && !["", "mundane"].includes(String(i.system.rarity)));
  });
}
export function confiscationPlan(actor) {
  const magic = trialMagicItems(actor);
  if (magic.length) return { mode: "items", items: magic.map((i) => i.name) };
  if (actor?.items?.some?.((i) => i.flags?.jjk5e?.technique)) return { mode: "technique", items: [] };
  return { mode: "ce", items: [] };
}

export const trialKind = (activity) => {
  const f = activity?.item?.flags?.jjk5e ?? {};
  if (activity?.id && activity.id === f.trialActivity) return "trial";
  if (activity?.id && activity.id === f.evidenceActivity) return "evidence";
  return /^Trial/i.test(String(activity?.name ?? "")) ? "trial" : /^Evidence/i.test(String(activity?.name ?? "")) ? "evidence" : null;
};
