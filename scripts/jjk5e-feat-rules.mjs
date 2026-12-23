/**
 * JJK5e — feats, equipment and traits with a clear rule that the table used to resolve by hand (3.27).
 *
 * Pure functions: plain data in, plain data out. scripts/jjk5e.js connects them to dnd5e and Midi-QOL.
 */

const FEAT_SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
const WHOLE = (n) => Math.floor(Number(n) || 0);

/** Elemental Adept: a 1 on a damage die counts as a 2. Dice that already have a modifier keep it. */
export function elementalMinimum(part) {
  return String(part ?? "").replace(/d(\d+)(?![\d]|[a-z<>=])/gi, "d$1min2");
}

/** Condensed Decay: each step raises the acid dice one tier (d8, d10, d12). Larger or other dice stay. */
export function decayDice(part, steps) {
  const tiers = [8, 10, 12];
  return String(part ?? "").replace(/d(\d+)(?!\d)/gi, (whole, faces) => {
    const at = tiers.indexOf(Number(faces));
    return at < 0 ? whole : `d${tiers[Math.min(2, at + Math.max(0, WHOLE(steps)))]}`;
  });
}

/** Technique Release: the Ignition dice once more, or as many d12 as CE spent with Maximum: Conflagration. */
export function ignitionReleaseDice(ce, level, conflagration = false) {
  const n = WHOLE(ce);
  if (n < 1) return null;
  const die = conflagration || level >= 18 ? 12 : level >= 11 ? 10 : level >= 6 ? 8 : 6;
  return `${n}d${die}`;
}

/** Reduced Harm: hit points lost by blowing up a body part, never below 1. */
export function reducedHarmLoss(loss, { con = 0, level = 1 } = {}) {
  const cut = level >= 6 ? 2 * WHOLE(con) + WHOLE(level) : WHOLE(con);
  return Math.max(1, WHOLE(loss) - Math.max(1, cut));
}

/** Extreme Inverse: with Inverse active, level less damage over the threshold and level more under it. */
export function extremeInverseDamage(original, inverted, threshold, level) {
  if (!(original > 0) || !(threshold > 0) || original === threshold) return inverted;
  return original > threshold ? Math.max(0, inverted - WHOLE(level)) : inverted + WHOLE(level);
}

/** Bulk Buyer: each receipt of one purchase costs 1 CE less per receipt in it (minimum 1). */
export function bulkReceiptCost(base, receipts) {
  return receipts >= 2 && base > 1 ? Math.max(1, base - WHOLE(receipts)) : base;
}

/** Mounted Combatant: advantage in melee against unmounted creatures smaller than the mount. */
export function mountedAdvantage(mountSize, targets) {
  const mount = FEAT_SIZES.indexOf(mountSize);
  return mount > 0 && targets.length > 0 && targets.every(({ size, riding }) => {
    const at = FEAT_SIZES.indexOf(size);
    return at >= 0 && at < mount && !riding;
  });
}

/** Greater Cursesight: +2 to detect cursed energy, +1 more at levels 5, 8, 12 and 16. */
export function greaterCursesightBonus(level) {
  return 2 + [5, 8, 12, 16].filter((l) => level >= l).length;
}

/**
 * Medium Armor Master on one armor: Dexterity counts up to 3 and Stealth has no disadvantage. The armor remembers what it
 * had, so losing the feat puts it back. Returns the update, or null when nothing changes.
 */
export function mediumArmorChange(item, has) {
  if (item?.type !== "equipment" || item.system?.type?.value !== "medium") return null;
  const saved = item.flags?.jjk5e?.mediumArmorMaster ?? null, properties = [...(item.system.properties ?? [])];
  if (has && !saved) {
    const dex = item.system.armor?.dex ?? null;
    if (dex !== null && dex !== 2) return null;
    return { "system.armor.dex": 3, "system.properties": properties.filter((p) => p !== "stealthDisadvantage"),
      "flags.jjk5e.mediumArmorMaster": { dex, stealth: properties.includes("stealthDisadvantage") } };
  }
  if (has || !saved) return null;
  return { "system.armor.dex": saved.dex ?? null, "system.properties": saved.stealth ? [...new Set([...properties, "stealthDisadvantage"])] : properties,
    "flags.jjk5e.mediumArmorMaster": null };
}

/** Weapons a cursed weapon item can turn into its special version. */
export function imbuableWeapon(item, rule) {
  if (item?.type !== "weapon" || item.system?.type?.value === "natural" || item.flags?.jjk5e?.basicStrike || item.flags?.jjk5e?.weaponImbued) return false;
  const properties = [...(item.system.properties ?? [])];
  if (rule?.thrown && !properties.includes("thr")) return false;
  return !(rule?.melee && !/M$|^improv$/.test(String(item.system.type?.value ?? "")));
}

/** The weapon's new data: magical, with the rule's bonus (a higher one stays), its extra damage and its critical rule. */
export function imbuedWeaponUpdate(item, rule, label) {
  const update = { name: `${item.name} · ${label}`, "system.properties": [...new Set([...(item.system.properties ?? []), "mgc", ...(rule.properties ?? [])])],
    "flags.jjk5e.weaponImbued": { name: label, ...(rule.critVersus ? { critVersus: rule.critVersus } : {}) } };
  if (rule.bonus) update["system.magicalBonus"] = Math.max(WHOLE(item.system.magicalBonus), WHOLE(rule.bonus));
  if (rule.damage) for (const [id, activity] of Object.entries(item.system.activities ?? {})) {
    if (activity.type !== "attack") continue;
    update[`system.activities.${id}.damage.parts`] = [...(activity.damage?.parts ?? []), { number: rule.damage[0], denomination: rule.damage[1], bonus: "",
      types: [rule.damage[2]], custom: { enabled: false, formula: "" }, scaling: { mode: "", number: null, formula: "" } }];
  }
  return update;
}

/* ---- 3.33 to 3.35 ---- */
/** Attacks made "with your weapon" by a feat: what the weapon adds. `weapon` = { mod, magic, base, types }. */
export function strikeParts(weapon, own = []) {
  const bonus = WHOLE(weapon.mod) + WHOLE(weapon.magic);
  return [weapon.base || "1", ...(bonus ? [String(bonus)] : []), ...own.filter((part) => part && part !== "0")];
}
/** Light Speed: one save for each thing passed through. Returns how many failed and the damage they add up to. */
export function tearing(totals, dc, damage) {
  const failed = totals.filter((total) => total < dc).length;
  return { failed, damage: failed * damage };
}
/** Is a passive effect with `whileEffect: [names]` off? Only the names of effects that work now count. */
export const waitsForEffect = (names, active) => !(Array.isArray(names) ? names : [names]).some((name) => active.has(name));
/** One melee weapon in one hand and nothing else in the other (Dueling). */
export function duels(weapons) {
  const has = (w, p) => w.properties?.has?.(p) ?? (Array.isArray(w.properties) && w.properties.includes(p));
  return weapons.length === 1 && weapons[0].melee && !has(weapons[0], "two");
}
