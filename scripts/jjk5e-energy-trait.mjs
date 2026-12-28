/**
 * JJK5e — Cursed Energy Trait (3.62.1): «choose one» of Rough, Smooth and Elemental. The feat asks when it is gained, and the
 * sheet keeps only the one that was chosen: its effect and, for Smooth, its reaction. Its Mastery and the Ultimate boon follow it.
 * jjk5e.js calls connectEnergyTrait once.
 *
 * On those three feats, flags.jjk5e:
 *   traitActs   { [activityId]: trait }   an activity that only one of the traits has
 *   traitPick   activityId                opens the choice again (only the first feat)
 * On their effects: ceTrait | ceMastery | ceUltimate: "rough" | "smooth" | "elemental".
 * What was chosen: chosen { trait }; on the actor, traitElement (the element of Elemental).
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

const TRAIT_KEYS = ["ceTrait", "ceMastery", "ceUltimate"];
/** The trait an effect belongs to, or null. Pure. */
export const traitOf = (effect) => TRAIT_KEYS.map((key) => effect?.flags?.jjk5e?.[key]).find(Boolean) ?? null;
/** The trait of a feat (a document or its data): the one that was chosen, or the only one that is on. Null while nobody has chosen. Pure. */
export function chosenTrait(item) {
  const on = [...(item?.effects ?? [])].filter((e) => traitOf(e) && !e.disabled).map(traitOf), kept = item?.flags?.jjk5e?.chosen?.trait;
  return kept ?? (new Set(on).size === 1 ? on[0] : null);
}
/** Whether an activity is one that its owner has: those of another trait are not. Pure. */
export function traitFits(item, activityId) {
  const needs = item?.flags?.jjk5e?.traitActs?.[activityId];
  return !needs || needs === chosenTrait(item);
}
/** The data of one of the three feats with a single trait: the others leave with what only they have. Changes `data`. */
export function onlyTrait(data, trait) {
  const rule = data.flags?.jjk5e?.traitActs ?? {}, acts = data.system?.activities ?? {}, uses = (list) => new Set(list.flatMap((a) => (a.effects ?? []).map((e) => e._id)));
  const gone = Object.keys(acts).filter((id) => rule[id] && rule[id] !== trait), lost = uses(gone.map((id) => acts[id]));
  for (const id of gone) delete acts[id];
  const kept = uses(Object.values(acts));
  data.effects = (data.effects ?? []).filter((e) => (traitOf(e) ? traitOf(e) === trait : !lost.has(e._id) || kept.has(e._id))).map((e) => (traitOf(e) ? { ...e, disabled: false } : e));
  return data;
}

export function connectEnergyTrait(d) {
  const { MODULE_ID: ID, t, onHook, reportError, isActiveGM, damageTypes, shippedItem, updateItemAutomation, engineActors } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => async (...args) => { try { return await fn(...args); } catch (err) { reportError(label, err); } };
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value;
  const isFamily = (item) => !!item && (!!flags(item).traitPick || !!flags(item).traitActs), family = (actor) => [...(actor?.items ?? [])].filter(isFamily);
  const feat = (actor) => family(actor).find((i) => flags(i).traitPick) ?? null;
  const BUSY = new Set(), OPEN = new Set();

  /** Leaves on a feat only what the trait gives. The rest is read again from the compendium when another one is chosen. */
  async function keepOnly(item, trait) {
    BUSY.add(item.uuid);
    try {
      await item.update({ [`flags.${ID}.chosen`]: { trait } });
      const fresh = await shippedItem(item);
      if (fresh) await updateItemAutomation(item, { ...fresh, name: item.name, img: item.img }, { inPlaceOnly: true });
      else await item.updateEmbeddedDocuments("ActiveEffect", [...item.effects].filter(traitOf).map((e) => ({ _id: e.id, disabled: traitOf(e) !== trait })));
    } finally { BUSY.delete(item.uuid); }
  }
  async function settle(actor, { trait, element }) {
    if (trait === "elemental" && element) await actor.setFlag(ID, "traitElement", element);
    for (const item of family(actor)) await keepOnly(item, trait);
  }
  async function choose(actor, first = null) {
    const item = feat(actor);
    if (!item?.isOwner || OPEN.has(actor.uuid)) return null;
    OPEN.add(actor.uuid);
    try {
      const now = first ?? chosenTrait(item) ?? "rough", types = Object.entries(damageTypes()).filter(([key]) => !["radiant", "necrotic"].includes(key));
      const picked = await askInk({ title: item.name, width: 460, action: t("Follow.TakeTrait"), icon: "fas fa-check", cancel: t("Common.Cancel"),
        content: inkGroup(t("Follow.Trait"), ["rough", "smooth", "elemental"].map((x) => inkCard({ type: "radio", name: "trait", value: x, label: t(`Follow.${x}`), note: t(`Follow.Note.${x}`), checked: x === now })).join(""), { wide: true })
          + inkGroup(t("Follow.Element"), types.map(([key, label], i) => inkCard({ type: "radio", name: "element", value: key, label, checked: flags(actor).traitElement ? flags(actor).traitElement === key : !i })).join(""), { key: "element", when: "trait=elemental" }),
        check: (form) => { const group = form.querySelector('[data-group="element"]'); if (group) group.hidden = checked(form, "trait") !== "elemental"; return { text: t("Follow.TraitHint") }; },
        read: (form) => ({ trait: checked(form, "trait"), element: checked(form, "element") }) });
      if (!picked?.trait) { if (!chosenTrait(item)) ui.notifications.warn(t("Follow.TraitWaits", { names: actor.name })); return null; }
      await settle(actor, picked);
      return picked;
    } finally { OPEN.delete(actor.uuid); }
  }

  onHook("dnd5e.postUseActivity", quiet("energy trait", (activity) => { const actor = actorOf(activity); if (activity?.id && actor?.isOwner && flags(activity.item).traitPick === activity.id) return choose(actor); }), { label: "energy trait" });
  // Something that only one trait gives, while nobody has chosen: it asks first.
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), item = activity?.item;
    if (!activity?.id || !isFamily(item) || traitFits(item, activity.id)) return;
    // A Mastery or a boon given without the first feat has nowhere to choose: the table decides.
    if (!feat(actor) && !chosenTrait(item)) return;
    ui.notifications.warn(t("Follow.TraitWaits", { names: actor?.name ?? item.name }));
    if (feat(actor) && !chosenTrait(feat(actor))) choose(actor).catch((err) => reportError("energy trait", err));
    return false;
  }, { priority: 93, label: "energy trait" });
  Hooks.on("createItem", quiet("energy trait", (item, options, userId) => {
    const actor = item?.actor;
    if (userId !== game.user?.id || !actor || !isFamily(item) || options?.jjk5eSync || flags(item).chosen) return;
    const trait = family(actor).filter((i) => i.id !== item.id).map(chosenTrait).find(Boolean) ?? chosenTrait(item);
    return trait ? keepOnly(item, trait) : flags(item).traitPick ? choose(actor) : null;
  }));
  // Turning one on by hand on the sheet is choosing it.
  Hooks.on("updateActiveEffect", quiet("energy trait", (effect, changes, _options, userId) => {
    const item = effect?.parent, actor = item?.actor, trait = traitOf(effect);
    if (userId !== game.user?.id || changes?.disabled !== false || !trait || !actor || !isFamily(item) || BUSY.has(item.uuid)) return;
    if (trait === "elemental" && !flags(actor).traitElement && feat(actor)) return choose(actor, trait);
    return settle(actor, { trait });
  }));
  /** Characters that had the feat from before and never chose: the player is asked, and the GM is told. */
  async function waiting() {
    const lacks = (actor) => { const item = feat(actor); return !!item && !chosenTrait(item); };
    const mine = game.user?.character;
    if (mine && lacks(mine)) return choose(mine);
    if (!isActiveGM()) return null;
    const names = engineActors().filter(lacks).map((a) => a.name);
    if (names.length) ui.notifications.info(t("Follow.TraitWaits", { names: names.join(", ") }));
    return names;
  }
  // After the update of the compendium items, which starts four seconds after loading.
  Hooks.once("ready", () => setTimeout(quiet("energy trait", waiting), 9000));
  return { choose, settle, waiting };
}
