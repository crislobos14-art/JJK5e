/** Pure roll helpers for advantage sources, flanking, called shots and incapacitation (moved out of jjk5e.js). */

/** [key, default, choices?]. Every rule is off until the GM enables it in "Optional rules". */
export const OPT_RULES = [
  ["totalityAlt", false], ["lessBlood", "1", ["1", "0.5", "0.25"]], ["bloodConversion", false], ["mythicalAccuracy", false],
  ["advantageStacking", false], ["crunchyCrits", false], ["criticalSaves", false], ["callingShots", false],
  ["fightForLife", false], ["takeTheHit", false], ["weaponClash", false], ["flanking", "off", ["off", "adv", "plus2"]],
  ["techniqueless", false], ["repetitiveAbilities", false], ["featImprovement", false], ["pureBarrier", false],
  ["executionEvasion", false], ["soulChecks", false], ["outputBurnout", false], ["increasedAffinity", false],
  ["sixEyesDependency", false], ["increasedHP", false], ["toughTrials", false], ["additionalActions", false],
  ["classUnderstanding", false], ["moneyRules", false], ["yearlyProgression", false], ["findCurse", false],
  ["cursedUponDeath", false], ["objectSoul", false]
];

export function naturalD20(roll) {
  const r = Array.isArray(roll) ? roll[0] : roll;
  const die = r?.d20 ?? r?.dice?.find?.((d) => d.faces === 20);
  const n = Number(die?.total);
  return Number.isFinite(n) ? n : null;
}

/** Midi-QOL's own Flanking rule: when it is on, the JJK one stays out of the way (no double bonus). */
export function midiFlanking() {
  try {
    const cs = globalThis.MidiQOL?.configSettings?.() ?? game.settings.get("midi-qol", "ConfigSettings");
    const v = cs?.optionalRules?.checkFlanking ?? cs?.checkFlanking;
    return !!v && v !== "off";
  } catch { return false; }
}

export function meleeWeapon(actor) {
  const weapons = [...(actor?.items ?? [])].filter((i) => i.type === "weapon");
  const melee = (i) => /M$/.test(i.system?.type?.value ?? "") || [...(i.system?.activities ?? [])].some?.((a) => a?.attack?.type?.value === "melee");
  return weapons.find((i) => i.system?.equipped && melee(i)) ?? weapons.find(melee) ?? null;
}

export function incapacitated(actor) {
  const st = actor?.statuses ?? new Set();
  return ["incapacitated", "unconscious", "paralyzed", "stunned", "petrified", "dead"].some((s) => st.has?.(s))
    || (Number(actor?.system?.attributes?.hp?.value) || 0) <= 0;
}

/** Advantage sources Midi reported for this attack (attribution strings start with "ADV"). */
export function midiAdvantageSources(config) {
  const M = globalThis.MidiQOL;
  let wf = null;
  try { wf = config?.workflow ?? M?.Workflow?.workflowFor?.(config?.subject) ?? null; } catch { wf = null; }
  const attr = wf?.attackAdvAttribution ?? wf?.advantageAttribution;
  if (!attr) return null;
  return [...(attr instanceof Map ? attr.keys() : attr)].filter((s) => /^ADV/i.test(String(s))).length;
}

/** Largest hit die face + CON modifier (Calling Shots threshold). */
export function calledShotThreshold(actor) {
  let face = 0;
  for (const i of actor?.items ?? []) {
    if (i.type !== "class") continue;
    face = Math.max(face, Number(String(i.system?.hd?.denomination ?? i.system?.hitDice ?? "").replace(/\D/g, "")) || 0);
  }
  if (!face) face = Number(String(actor?.system?.attributes?.hp?.formula ?? "").match(/d(\d+)/)?.[1]) || 8;
  return face + (Number(actor?.system?.abilities?.con?.mod) || 0);
}
