/**
 * JJK5e — weapons made of cursed energy as items (3.64). jjk5e.js calls connectConjured once.
 *
 * «You mold killing intent into a bar of light in a free hand. This weapon lasts for 1 minute»: while the effect of the bar is on, its owner has
 * the weapon in the inventory, equipped; when the effect goes, so does the weapon. The feature says how, in flags.jjk5e.conjures:
 *   effect   id of its effect that is the weapon
 *   strike   id of the attack that becomes the weapon's own
 *   also     ids of other activities that are made with it (Light Beam)
 *   weapon   { name, system }   type, dice, range and properties
 * The weapon carries flags.jjk5e.conjured = id of the feature. Its attacks keep the ids they have on the feature, so costs, animations and
 * follow-ups are the same from both places.
 */
const ID = "jjk5e";
const flags = (doc) => doc?.flags?.[ID] ?? {};
/** Flags of the feature that speak of one activity: the weapon takes the rows of the ones it has. */
const BY_ACTIVITY = ["ceCosts", "activityFeature", "activityMinLevel", "hitStep"];

/** The best of the abilities a finesse weapon may use, and the cursed energy one («you can use your CE modifier»). Pure. */
export const bestAbility = (abilities = {}, ce = "wis") => [ce, "dex", "str"].reduce((best, key) => ((Number(abilities[key]?.mod) || 0) > (Number(abilities[best]?.mod) || 0) ? key : best), ce);

/** Item data of the weapon that a feature conjures. Pure on the plain data of the feature. */
export function weaponData(feature, { ability = "", ownerId = feature?._id } = {}) {
  const own = feature?.flags?.[ID] ?? {}, rule = own.conjures, copy = (x) => JSON.parse(JSON.stringify(x)), acts = feature.system.activities ?? {};
  const strike = copy(acts[rule.strike]), others = (rule.also ?? []).filter((id) => acts[id]).map((id) => copy(acts[id])), kept = [strike, ...others];
  Object.assign(strike, { name: "", range: { override: false }, damage: { ...strike.damage, includeBase: true, parts: [] }, attack: { ...strike.attack, ability } });
  const wanted = new Set(kept.flatMap((a) => (a.effects ?? []).map((e) => e._id))), ids = kept.map((a) => a._id);
  const rows = Object.fromEntries(BY_ACTIVITY.filter((key) => own[key]).map((key) => [key, Object.fromEntries(Object.entries(own[key]).filter(([id]) => ids.includes(id)))]).filter(([, row]) => Object.keys(row).length));
  return { name: rule.weapon.name, type: "weapon", img: feature.img,
    system: { description: { value: feature.system.description?.value ?? "" }, quantity: 1, weight: { value: 0, units: "lb" }, equipped: true, identified: true, proficient: 1, ...copy(rule.weapon.system), activities: Object.fromEntries(kept.map((a) => [a._id, a])) },
    effects: (feature.effects ?? []).filter((e) => wanted.has(e._id)).map(copy),
    flags: { [ID]: { conjured: ownerId, technique: own.technique, ...(own.reversal ? { reversal: true } : {}), ...rows, ...(own.attackAdvantage ? { attackAdvantage: own.attackAdvantage.filter((id) => ids.includes(id)) } : {}) } } };
}

export function connectConjured({ t, esc, chat, onHook, reportError, isActiveGM, liveWard, originItem, ceAbility, engineActors }) {
  const conjurers = (actor) => [...(actor?.items ?? [])].filter((i) => flags(i).conjures);
  const sourceOf = (item) => [...(item.effects ?? [])].find((e) => (e.id ?? e._id) === flags(item).conjures.effect);
  const isBar = (effect, item) => !!effect && !effect.transfer && effect.name === sourceOf(item)?.name && [undefined, null, item.id].includes(originItem(effect)?.id);
  const featureOf = (effect) => (effect?.parent?.documentName === "Actor" ? conjurers(effect.parent).find((i) => isBar(effect, i)) : null);
  const barsOf = (actor, item) => [...(actor.effects ?? [])].filter((e) => liveWard(e) && isBar(e, item)), barOf = (actor, item) => barsOf(actor, item)[0];
  /** One client does it: the GM, or whoever made the change when there is none. */
  const mine = (userId) => (game.users?.activeGM ? isActiveGM() : userId === game.user?.id);

  const lines = new Map();
  /** The inventory of the actor as its effects say. One at a time for each actor, so two changes never make two weapons. */
  function sync(actor) {
    const next = (lines.get(actor.uuid) ?? Promise.resolve()).then(async () => {
      if (!actor.isOwner) return;
      const held = [...actor.items].filter((i) => flags(i).conjured), features = conjurers(actor), gone = [], make = [];
      for (const weapon of held) { const item = features.find((i) => i.id === flags(weapon).conjured); if (!item || !barOf(actor, item) || held.find((w) => flags(w).conjured === item.id) !== weapon) gone.push(weapon.id); }
      for (const item of features) if (barOf(actor, item) && !held.some((w) => flags(w).conjured === item.id)) make.push(weaponData(item.toObject(), { ownerId: item.id, ability: bestAbility(actor.system.abilities, ceAbility(actor)) }));
      if (gone.length) await actor.deleteEmbeddedDocuments("Item", gone, { jjkConjured: true });
      if (make.length) await actor.createEmbeddedDocuments("Item", make, { jjkConjured: true, jjk5eSkipPrereq: true });
    }).catch((err) => reportError("conjured weapon", err));
    lines.set(actor.uuid, next);
    return next;
  }

  /** Why the weapon went, when its time was up: ten rounds, or a world clock that moved on its own. */
  function ended(effect) {
    const spent = effect.duration?.expired === true || Number(effect.duration?.remaining) <= 0;
    if (!spent) return null;
    const seconds = Math.max(0, (Number(game.time?.worldTime) || 0) - (Number(effect.start?.time ?? effect.duration?.startTime) || 0)), start = effect.start ?? {};
    const same = game.combat?.started && (start.combat?.id ?? start.combat) === game.combat.id, rounds = same ? game.combat.round - (Number(start.round) || 0) : null;
    return rounds !== null && seconds < 6 * (rounds + 1) ? t("Conjured.Rounds", { name: esc(effect.name), rounds }) : t("Conjured.Clock", { name: esc(effect.name), seconds });
  }

  for (const hook of ["createActiveEffect", "updateActiveEffect"]) onHook(hook, (effect, ...rest) => (mine(rest.at(-1)) && featureOf(effect) ? sync(effect.parent) : undefined));
  onHook("deleteActiveEffect", async (effect, _options, userId) => {
    const feature = mine(userId) && featureOf(effect), why = feature && ended(effect);
    if (!feature) return;
    await sync(effect.parent);
    if (why && !barOf(effect.parent, feature)) await chat(effect.parent, `<p>${why}</p>`);
  });
  // Throwing it away from the inventory ends the technique.
  onHook("deleteItem", async (item, options, userId) => {
    const actor = item?.actor, feature = flags(item).conjured && actor?.items?.get?.(flags(item).conjured);
    if (!feature || options?.jjkConjured || options?.jjkRewind || userId !== game.user?.id) return;
    // Formed again before its minute ended, there may be two effects for the one bar.
    const ids = barsOf(actor, feature).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });
  // What was left by a session that closed in the middle of a fight, and a bar that was already on when the module was updated.
  Hooks.once("ready", () => setTimeout(() => { if (isActiveGM()) for (const actor of engineActors()) if ([...actor.items].some((i) => flags(i).conjured || flags(i).conjures)) sync(actor); }, 4000));
  return { sync };
}
