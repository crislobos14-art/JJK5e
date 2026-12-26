/**
 * JJK5e — the same feature used again renews its effect instead of adding a second one (3.58). jjk5e.js calls connectRenewals once.
 *
 * dnd5e does it by itself: applied again, an effect starts over. Midi-QOL hands the effects to DAE, which adds another copy unless the effect
 * says how it stacks, so two uses of «+4 AC for 1 minute» gave +8. Here the copy that was there goes when the new one arrives.
 * Only effects that an activity of the item applies, and only those that add up: a number that is added or multiplied, a speed
 * that is cut, or what happens each turn (two copies would roll the damage and the save twice).
 */

/** What the manual says that adds up, or that is counted apart each time. The key is the name of the effect. */
export const ADDS_UP = new Set([
  "Laplace Threshold −2",                       // «a cumulative -2 penalty»
  "Acid: AC −1 (Elemental Mastery)",            // «These effects stack up to your proficiency bonus»
  "Cold: speed −10 ft (Elemental Mastery)",
  "Acceleration +10 ft",                        // «for every consecutive turn»
  "+2 attack each", "+1 damage die each",       // «for each charge spent»
  "Jin burst",                                  // each charge
  "Negative Jin ×3", "Negative Jin ×3 (absorbed)", // charges that the creature keeps
  "Twisted arm", "Twisted leg"                  // each limb
]);
/** Flags of the effects that keep their own account: a bond of Fate for each partner, what the hit points lost add up to… */
const OWN_ACCOUNT = ["fate", "fateTangle", "crushed", "crushTotal", "frostbiteOf", "tempExhaustion", "madnessInducement", "madnessPerStep", "borrowed", "darkBinding", "embodied"];
const changesOf = (effect) => [...(effect?.system?.changes ?? effect?.changes ?? [])];
const ADDS = new Set(["add", "subtract", "multiply", 1, 2]);

/** Whether two copies of that effect would count twice (pure on data). */
export function countsTwice(effect, own = effect?.flags?.jjk5e ?? {}) {
  if (!effect?.name || ADDS_UP.has(effect.name) || effect.flags?.dae?.stackable || OWN_ACCOUNT.some((key) => own[key] !== undefined)) return false;
  return changesOf(effect).some((c) => /^flags\.midi-qol\.OverTime|\.movement\.all$/.test(c.key)
    || !/\.traits\.(ci|di|dr|dv|dm\.bypasses|languages)/.test(c.key) && !/(advantage|disadvantage|grants|\.fail\.)/.test(c.key) && ADDS.has(c.type ?? c.mode));
}

export function connectRenewals({ MODULE_ID: ID, onHook, reportError, originItem }) {
  /** The effect of the item that an activity applies, or null: what the module itself puts on a creature keeps its own rules. */
  const applied = (item, name) => {
    const own = [...(item?.effects ?? [])].find((e) => !e.transfer && e.name === name);
    return own && [...(item.system?.activities?.values?.() ?? Object.values(item.system?.activities ?? {}))].some((a) => (a.effects ?? []).some((x) => (x._id ?? x.effect?.id) === own.id)) ? own : null;
  };
  onHook("createActiveEffect", async (effect, options, userId) => {
    const actor = effect?.parent;
    if (userId !== game.user?.id || actor?.documentName !== "Actor" || effect.transfer || options?.jjkRewind || options?.isUndo) return;
    const item = originItem(effect);
    if (!item?.flags?.[ID] || !countsTwice(effect) || !applied(item, effect.name)) return;
    const before = [...actor.effects].filter((e) => e.id !== effect.id && !e.transfer && e.name === effect.name && originItem(e)?.actor === item.actor && originItem(e)?.flags?.[ID]);
    if (!before.length) return;
    try { await actor.deleteEmbeddedDocuments("ActiveEffect", before.map((e) => e.id), { existing: "effect-stacking", jjkRenewed: item.uuid }); }
    catch (err) { reportError("renew effect", err); }
  }, { priority: 40, label: "renew effect" });
}
