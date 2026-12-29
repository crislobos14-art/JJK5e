/**
 * JJK5e — Soul Awareness (V.6, Intricacies of Sorcery) as features of the sheet (3.65). jjk5e.js calls connectSoul once.
 *
 * Each level gives one ability. They are items of the feats compendium with flags.jjk5e.soulLevel { from, until? }: setting the level gives the
 * ones it has and takes away the others («Replaces Soul Harming»).
 *   soulBlow    { cost, any?, all? }   on an effect: the next melee hit of its bearer (any attack with `any`) costs that much CE and ignores
 *                                      resistances; with `all`, also immunities, what reduces damage and temporary hit points. A miss costs nothing.
 *   soulTouch   true                   on an effect: the next melee attack of its bearer reaches the soul
 *   soulStudy   activityId             on an item: the Arcana check of Soul Knowledge
 *   damageReaction.soul                only against Soul Damage; what it gives back is also taken from the maximum that was lost
 */
const STUDY_WAIT = 30 * 86400;

/** The names that a level has, from [{ name, from, until }]. Pure. */
export const soulNames = (rows, level) => rows.filter((r) => level >= r.from && !(r.until && level > r.until)).map((r) => r.name);
/** DC of Soul Knowledge: 25, and 2 less for each level above 5. Pure. */
export const studyDC = (level) => 25 - 2 * Math.max(0, level - 5);
/** The hit points after a blow that ignores the temporary ones. Pure. */
export function pastTemp(before, after) {
  const eaten = Math.max(0, (Number(before.temp) || 0) - (Number(after.temp) || 0));
  return { temp: (Number(after.temp) || 0) + eaten, value: Math.max(0, (Number(after.value) || 0) - eaten) };
}
/** What each level gives. The compendium has the rest. */
export const SOUL_ROWS = [["Minor Soul Perception", 1], ["Lesser Soul Guard", 2], ["Medium Soul Perception", 3], ["Soul Harming", 4, 8], ["Soul Knowledge", 5], ["Major Soul Perception", 6],
  ["Soul Anchoring", 7], ["Greater Soul Guard", 8], ["Greater Soul Harming", 9], ["Soul Removal", 10]].map(([name, from, until]) => ({ name, from, ...(until ? { until } : {}) }));

export function connectSoul(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, baseName, hasFeatureNamed, sourceActivity, midiActive, spendCE, energyOf, usesLeft, grantByName, engineActors, soulCheck } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, levelOf = (actor) => Number(flags(actor).soulAwareness) || 0;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const isMelee = (activity) => activity?.type === "attack" && (activity.attack?.type?.value ?? "melee") === "melee";
  const own = (actor) => [...(actor?.items ?? [])].filter((i) => flags(i).soulLevel);
  const live = (actor, key) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && flags(e)[key]);

  /* ---- the features of each level ---- */
  const queue = new WeakMap();
  /** One change at a time for each actor: two quick clicks on the level would give a feature twice. The last level wins. */
  function sync(actor) {
    const next = (queue.get(actor) ?? Promise.resolve()).then(() => give(actor));
    queue.set(actor, next.catch(() => undefined));
    return next;
  }
  async function give(actor) {
    const level = levelOf(actor);
    if (!actor?.isOwner) return;
    const names = soulNames(SOUL_ROWS, level), extra = own(actor).filter((i) => !names.includes(baseName(i)));
    if (extra.length) await actor.deleteEmbeddedDocuments("Item", extra.map((i) => i.id));
    for (const name of names) if (!own(actor).some((i) => baseName(i) === name)) await grantByName(actor, "jjk5e-feats", name);
    if ((flags(actor).soulGiven ?? 0) !== level) await actor.setFlag(ID, "soulGiven", level);
  }
  // Whoever had levels before the features existed gets them once: what its owner takes away later stays away.
  Hooks.once("ready", () => setTimeout(async () => {
    if (!isActiveGM()) return;
    for (const actor of engineActors()) if (levelOf(actor) && (flags(actor).soulGiven ?? 0) !== levelOf(actor)) await sync(actor).catch((err) => reportError("soul awareness", err));
  }, 6000));

  /* ---- Soul Harming: ready before the attack, paid when it hits ---- */
  const blowOf = (user, activity) => (activity?.type === "attack" ? live(user, "soulBlow").find((e) => (flags(e).soulBlow.any || isMelee(activity)) && (energyOf(user) ?? 0) >= flags(e).soulBlow.cost) : null) ?? null;
  const itemOf = (user, effect) => own(user).find((i) => [...(i.effects ?? [])].some((e) => e.name === effect.name));
  onHook("dnd5e.preUseActivity", (activity) => {
    const item = activity?.item, actor = actorOf(activity), soul = flags(item).soulLevel && [...(activity.effects ?? [])].map((x) => x.effect ?? item.effects?.get?.(x._id)).find((e) => flags(e).soulBlow), cost = soul && flags(soul).soulBlow.cost;
    if (soul && !(usesLeft(item) > 0)) { ui.notifications.warn(t("Soul.NoUses", { name: item.name })); return false; }
    if (soul && (energyOf(actor) ?? 0) < cost) { ui.notifications.warn(t("Notify.NotEnoughCE", { value: energyOf(actor) ?? 0, cost })); return false; }
    if (flags(item).damageReaction?.soul && flags(item).damageReaction.activity === activity.id) { ui.notifications.info(t("Soul.GuardWaits", { name: item.name })); return false; }
    const until = flags(item).soulStudy === activity?.id ? Number(flags(actor).soulStudyUntil) || 0 : 0, now = Number(game.time?.worldTime) || 0;
    if (until > now && !game.user?.isGM) { ui.notifications.warn(t("Soul.StudyWait", { days: Math.ceil((until - now) / 86400) })); return false; }
    return undefined;
  }, { priority: 91, label: "soul awareness" });
  Hooks.on("dnd5e.preCalculateDamage", quiet("soul harming", (actor, damages, options) => {
    if (!Array.isArray(damages) || !options || options.ignore === true) return;
    const activity = sourceActivity(options), user = actorOf(activity), blow = user && blowOf(user, activity);
    if (!blow) return;
    options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {};
    options.ignore.resistance = true;
    if (!flags(blow).soulBlow.all) return;
    Object.assign(options.ignore, { immunity: true, threshold: true });
    options.jjk5ePierces = true;
    // Only the modifiers that take damage away: one that adds stays.
    const amounts = Object.entries(actor.system?.traits?.dm?.amount ?? {}).filter(([, formula]) => /^\s*-/.test(String(formula))).map(([type]) => type);
    if (amounts.length && options.ignore.modification !== true) options.ignore.modification = new Set([...(options.ignore.modification instanceof Set ? options.ignore.modification : []), ...amounts]);
  }));
  Hooks.on("dnd5e.preApplyDamage", quiet("soul harming", (actor, amount, updates, options) => {
    const activity = Number(amount) > 0 && options && !options.midiUndo ? sourceActivity(options) : null, user = actorOf(activity), blow = user && blowOf(user, activity), hp = actor.system?.attributes?.hp;
    if (!blow || !flags(blow).soulBlow.all || !hp) return;
    const read = (key) => updates[`system.attributes.hp.${key}`] ?? foundry.utils.getProperty(updates, `system.attributes.hp.${key}`) ?? hp[key], next = pastTemp(hp, { temp: read("temp"), value: read("value") });
    for (const key of ["temp", "value"]) if (`system.attributes.hp.${key}` in updates) updates[`system.attributes.hp.${key}`] = next[key]; else foundry.utils.setProperty(updates, `system.attributes.hp.${key}`, next[key]);
  }));

  /** Whether that attack counts as one that reaches the soul «for effects that require it». */
  const reaches = (user, activity) => activity?.type === "attack" && (hasFeatureNamed(user, "Major Soul Perception") || (isMelee(activity) && live(user, "soulTouch").length > 0) || !!blowOf(user, activity));
  GM_EXTRA.soulReached = async ({ actorUuid, targetUuid }) => {
    const [actor, target] = await Promise.all([actorUuid, targetUuid].map((uuid) => fromUuid(uuid).catch(() => null)));
    return target && own(actor).length ? d.cutThreads(target.actor ?? target) : false;
  };
  TECH_ACTIONS.add("soulReached");
  /** After an attack: the hit pays for its blow, and whoever it reached loses the threads of Fate. */
  async function struck(activity, targets) {
    const user = actorOf(activity);
    if (!user?.isOwner || activity.type !== "attack") return;
    const blow = blowOf(user, activity), soul = targets.length && reaches(user, activity);
    if (soul) for (const target of targets) if ([...(target?.effects ?? [])].some((e) => typeof flags(e).fate === "string")) await viaTech("soulReached", { actorUuid: user.uuid, targetUuid: target.uuid });
    if (blow && targets.length) {
      const item = itemOf(user, blow);
      await blow.delete();
      if (await spendCE(user, flags(blow).soulBlow.cost, item?.name ?? blow.name)) { if (item) await item.update({ "system.uses.spent": (Number(item.system.uses?.spent) || 0) + 1 }); }
    }
    if (isMelee(activity)) for (const e of live(user, "soulTouch")) await e.delete();
  }
  const HIT = new WeakSet();
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (midiActive() || !(Number(amount) >= 0) || !options || options.midiUndo) return;
    const activity = sourceActivity(options), card = options.originatingMessage;
    // One card, several creatures: the blow is paid once.
    if (activity && !(card && HIT.has(card))) { if (card) HIT.add(card); await struck(activity, [target]); }
  });
  onHook("midi-qol.RollComplete", (workflow) => {
    if (workflow?.aborted || workflow?.activity?.type !== "attack") return undefined;
    return struck(workflow.activity, [...(workflow.hitTargets?.documents ?? workflow.hitTargets ?? [])].map((tk) => (tk?.document ?? tk)?.actor).filter(Boolean));
  });

  /* ---- Soul Knowledge ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const item = activity?.item, actor = actorOf(activity);
    if (!activity?.id || flags(item).soulStudy !== activity.id || !actor?.isOwner) return;
    const dc = studyDC(levelOf(actor)), roll = await soulCheck(actor, dc);
    if (roll === null || roll === undefined) return;
    const known = roll >= dc;
    await actor.setFlag(ID, "soulStudyUntil", known ? 0 : (Number(game.time?.worldTime) || 0) + STUDY_WAIT);
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t(known ? "Soul.StudyDone" : "Soul.StudyFailed", { name: esc(actor.name), total: roll, dc })}</p>`);
  });

  return { sync, reaches };
}
