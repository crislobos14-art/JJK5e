/**
 * JJK5e — a roll that changes after it was made (3.53): Reversion, Caesura, Ratio, Miraculous Outcome, the kept die of Omniscient Reader’s
 * Viewpoint and the reactions that add Armor Class against the attack that called them. What the first result had already done goes back, and
 * what the new one asks for is applied or offered. jjk5e.js calls connectCorrections once; the undo of a use (jjk5e-rewind.mjs) knows what
 * each roll did.
 *
 * On an item, flags.jjk5e.turnsMiss = { [activityId]: { melee: effectId, ranged: activityId } }   its bonus to Armor Class counts against the
 * attack that is being answered; what a melee weapon attack that misses because of it suffers, and what a ranged one lets its user do.
 */
/** What an attack does against an Armor Class: { hit, crit }. Pure. */
export function attackResult(total, natural, ac, threshold = 20) {
  const n = natural === null || natural === undefined ? null : Number(natural), crit = n !== null && n >= (Number(threshold) || 20);
  return { hit: crit || n === 20 || (n !== 1 && total >= ac), crit };
}
/** Damage left to whoever now saves: `onSave` is what the activity leaves (half, none or full). Pure. */
export const savedLoss = (dealt, onSave) => (onSave === "full" ? dealt : onSave === "none" ? 0 : Math.floor(dealt / 2));
/** Damage of whoever had halved it and now fails; the damage roll settles the rounding. Pure. */
export const failedLoss = (dealt, rolled) => (Number.isFinite(rolled) && Math.floor(rolled / 2) === dealt ? rolled : dealt * 2);
/** The same share of a damage roll that was repeated: resistances and saves stay counted. Pure. */
export const scaledLoss = (dealt, before, now) => (before > 0 ? Math.max(0, Math.floor((dealt * now) / before)) : dealt);

export function connectCorrections(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, rewind, midiActive, sceneActors, deciders, offer, cards } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const gms = () => [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id);
  const nameOf = (uuid) => get(uuid)?.name ?? "?";
  const back = (name, out) => [out.hp > 0 && t("Settle.Back", { name: esc(name), n: out.hp }), out.effects.length && t("Settle.Without", { name: esc(name), effects: esc(out.effects.join(", ")) })].filter(Boolean);

  /** The damage that a use rolled last, by type, or null. */
  const damageOf = (record, activity) => { const roll = flags(get(record?.actor)).lastRolls?.damage; return roll && roll.activity === activity?.id && roll.each ? roll : null; };
  async function fails(target, record, activity) {
    const rolled = damageOf(record, activity), card = record ? game.messages?.get?.(rewind.cards(record).at(-1)?.id) : null, out = [];
    if (rolled) { const had = Number(target.system?.attributes?.hp?.value) || 0; await target.applyDamage(rolled.each.map((x) => ({ value: x.value, type: x.type || "none" })), card ? { originatingMessage: card } : {}); out.push(t("Settle.Takes", { name: esc(target.name), n: had - (Number(target.system.attributes.hp.value) || 0) })); }
    const held = new Set([...(target.effects ?? [])].map((e) => e.name)), rows = (activity.effects ?? []).filter((x) => !x.onSave).map((x) => activity.item.effects?.get?.(x._id)).filter((e) => e && !held.has(e.name));
    if (rows.length) {
      await target.createEmbeddedDocuments("ActiveEffect", rows.map((e) => { const { _id, ...data } = e.toObject(); return fxData({ ...data, transfer: false, disabled: false, origin: activity.item.uuid }); }));
      out.push(t("Settle.With", { name: esc(target.name), effects: esc(rows.map((e) => e.name).join(", ")) }));
    }
    return out;
  }
  /**
   * GM: a roll of `rollerUuid` has a new result. `raised` = { target, bonus }: the roll stays and that target has more Armor Class.
   * `critical`: the attack hits as a critical. Returns { missed: [uuid], kind } for whoever asked, or false.
   */
  GM_EXTRA.settleRoll = async ({ actorUuid, itemUuid, rollerUuid, type, at, total, natural = null, raised = null, critical = false }) => {
    const item = await fromUuid(itemUuid).catch(() => null), roller = get(rollerUuid), roll = flags(roller).lastRolls?.[type];
    if (!isActiveGM() || item?.actor?.uuid !== actorUuid || !roll || roll.at !== at || !Number.isFinite(total)) return false;
    const record = rewind.useOfRoll(roll, rollerUuid), since = rewind.rolledAt(rollerUuid, type, roll.at) - 300, lines = [], did = [], missed = [], next = { ...roll, total, natural };
    let again = null;
    const undo = async (uuid, how = {}) => { const out = record ? await rewind.settle(record, uuid, since, { by: itemUuid, ...how }) : { hp: 0, effects: [] }; did.push(...back(nameOf(uuid), out)); return out; };
    if (type === "attack" && critical) {
      const hurt = record ? rewind.hurtBy(record, since) : [];
      for (const uuid of hurt) await undo(uuid);
      next.crit = true;
      if (hurt.length) again = { crit: true, targets: hurt };
    } else if (type === "attack") {
      next.targets = (roll.targets ?? []).map((x) => ({ ...x }));
      for (const x of next.targets) {
        if (!Number.isFinite(x.ac) || (raised && x.actor !== raised.target)) continue;
        const was = attackResult(roll.total, roll.crit ? 20 : roll.natural, x.ac, roll.threshold);
        if (raised) x.ac += Number(raised.bonus) || 0;
        const now = attackResult(total, natural, x.ac, roll.threshold);
        lines.push(t(`Board.Outcome.attack.${now.hit ? "yes" : "no"}`, { name: esc(x.name) }));
        if (was.hit === now.hit && was.crit === now.crit) continue;
        const out = was.hit ? await undo(x.actor) : { hp: 0 };
        if (was.hit && !now.hit) missed.push(x.actor);
        // A hit that stays a hit and changes in nothing else is rolled again only if its damage was there.
        if (now.hit && (!was.hit || out.hp > 0)) again = { crit: now.crit, targets: [...(again?.targets ?? []), x.actor] };
      }
      next.crit = attackResult(total, natural, Infinity, roll.threshold).crit;
    } else if (type === "save" && Number.isFinite(roll.dc)) {
      const was = roll.total >= roll.dc, now = total >= roll.dc, card = record && rewind.cards(record).find((c) => get(c.item)?.system?.activities?.get?.(c.activity)?.type === "save"), activity = card && get(card.item).system.activities.get(card.activity);
      lines.push(t(`Board.Outcome.save.${now ? "yes" : "no"}`, { name: esc(roller.name) }));
      if (activity && was !== now) {
        const dealt = rewind.dealtTo(record, rollerUuid, since), onSave = activity.damage?.onSave || "half", stays = new Set((activity.effects ?? []).filter((x) => x.onSave).map((x) => activity.item.effects?.get?.(x._id)?.name));
        if (now) await undo(rollerUuid, { loss: savedLoss(dealt, onSave), keep: (name) => stays.has(name) });
        else if (dealt > 0) {
          const loss = onSave === "full" ? dealt : failedLoss(dealt, damageOf(record, activity)?.total);
          if (loss > dealt) { await rewind.settle(record, rollerUuid, since, { loss, keep: () => true, by: itemUuid }); did.push(t("Settle.Takes", { name: esc(roller.name), n: loss - dealt })); }
          did.push(...await fails(roller, null, activity));
        } else did.push(...await fails(roller, record, activity));
      }
    } else if (type === "damage" && record) {
      for (const uuid of rewind.hurtBy(record, since)) {
        const dealt = rewind.dealtTo(record, uuid, since), loss = scaledLoss(dealt, roll.total, total);
        if (loss === dealt) continue;
        await rewind.settle(record, uuid, since, { loss, keep: () => true, by: itemUuid });
        did.push(t("Settle.Damage", { name: esc(nameOf(uuid)), old: dealt, n: loss }));
      }
      if (roll.each?.length) next.each = roll.each.length === 1 ? [{ ...roll.each[0], value: total }] : roll.each.map((x) => ({ ...x, value: scaledLoss(x.value, roll.total, total) }));
    }
    // The next feature that repeats it starts from this result.
    await roller.update({ [`flags.${ID}.lastRolls.${type}`]: next }, { jjkRewind: true });
    if ((!raised || missed.length) && gms().length) await chat(item.actor, `<p><strong>${esc(item.name)}</strong>: ${[...lines, ...did].join(" ") || t("Board.UseNew")}</p>${did.length || again ? "" : `<p class="hint">${t("Settle.Nothing")}</p>`}`, { whisper: gms() });
    if (again) await askDamage(roller, roll, record, again);
    return { missed, kind: roll.kind ?? null, weapon: !!roll.weapon, activity: roll.uuid ?? null };
  };
  TECH_ACTIONS.add("settleRoll");
  /** Mounted Combatant and Hate Separation: «you can force an attack targeted at your mount to target you instead». The same roll, against the armor of the rider. */
  GM_EXTRA.redirectRoll = async ({ actorUuid, itemUuid, ev }) => {
    const item = get(itemUuid), attacker = get(ev?.source), roll = flags(attacker).lastRolls?.attack, now = !!ev?.roll && roll?.at === ev.roll.at;
    // Hate Separation: «the attacker instead targets the creature with the lowest cursed energy, rolling against their AC».
    const repels = !!flags(item).starsBack, owner = get(actorUuid), rider = repels ? d.stars()?.lowest(owner, attacker) ?? null : owner;
    if (!isActiveGM() || item?.actor?.uuid !== actorUuid || !(flags(item).mounts || repels) || !attacker) return false;
    if (!rider) { await chat(owner, `<p>${t("Star.NobodyElse")}</p>`); return false; }
    if (!now) {
      // It has not been rolled: whoever controls that creature aims at the rider.
      await chat(rider, `<p>${t(ev?.roll ? "Moment.Late" : "Settle.Redirect", { name: esc(ev?.roll ? item.name : rider.name), who: esc(attacker.name) })}</p>`);
      return !ev?.roll;
    }
    const natural = roll.crit ? 20 : roll.natural, record = rewind.useOfRoll(roll, attacker.uuid);
    await GM_EXTRA.settleRoll({ actorUuid, itemUuid, rollerUuid: attacker.uuid, type: "attack", at: roll.at, total: roll.total, natural: null, raised: { target: ev.subject, bonus: 999 } });
    const ac = Number(rider.system?.attributes?.ac?.value) || 10, hit = attackResult(roll.total, natural, ac, roll.threshold), kept = flags(attacker).lastRolls.attack;
    await attacker.update({ [`flags.${ID}.lastRolls.attack`]: { ...kept, natural: roll.natural, targets: [...(kept.targets ?? []), { actor: rider.uuid, name: rider.name, ac }] } }, { jjkRewind: true });
    await chat(rider, `<p>${t(hit.hit ? "Settle.RiderHit" : "Settle.RiderMissed", { name: esc(rider.name), n: roll.total, ac })}</p>`);
    if (hit.hit) await askDamage(attacker, roll, record, { crit: hit.crit, targets: [rider.uuid] });
    return true;
  };
  TECH_ACTIONS.add("redirectRoll");
  /** Whoever changed the roll says it: { roll } is what that creature kept. */
  const settleRoll = (item, roll, result) => viaTech("settleRoll", { actorUuid: item.actor.uuid, itemUuid: item.uuid, rollerUuid: roll.actor, type: roll.type, at: roll.at, ...result });

  /* ---- the damage of an attack that now hits, or hits as a critical ---- */
  async function askDamage(roller, roll, record, { crit, targets }) {
    const activity = get(roll.uuid);
    if (!activity?.rollDamage) return;
    await chat(roller, `<p>${t(crit ? "Settle.RollCritical" : "Settle.RollDamage", { name: esc(activity.item?.name ?? ""), targets: esc(targets.map(nameOf).join(", ")) })}</p><button type="button" data-jjk5e-redamage="${esc(roll.uuid)}" data-crit="${crit ? 1 : ""}" data-card="${esc(record ? rewind.cards(record).at(-1)?.id ?? "" : "")}" data-targets="${esc(targets.join(" "))}"><i class="fas fa-burst" inert></i> ${t("Settle.Roll")}</button>`,
      { whisper: [...new Set([...gms(), ...deciders(roller)])] });
  }
  async function rollAgain({ jjk5eRedamage: uuid, crit, card, targets }) {
    const activity = await fromUuid(uuid).catch(() => null), actor = actorOf(activity);
    if (!actor?.isOwner) return false;
    const rolls = [await activity.rollDamage({ isCritical: !!crit }, { configure: false }, { data: card ? { "flags.dnd5e.originatingMessage": card } : {} })].flat().filter(Boolean);
    // Midi-QOL applies what it rolls; without it the damage card of dnd5e does, by hand.
    if (rolls.length && midiActive()) await viaTech("hurtAgain", { actorUuid: actor.uuid, activityUuid: uuid, card, targets: String(targets ?? "").split(" ").filter(Boolean), damages: rolls.map((r) => ({ value: Number(r.total) || 0, type: r.options?.type ?? "none" })) });
    return rolls.length > 0;
  }
  GM_EXTRA.hurtAgain = async ({ actorUuid, activityUuid, card, targets = [], damages = [] }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), message = game.messages?.get?.(card), roll = flags(get(actorUuid)).lastRolls?.attack;
    // Only whom that attack aimed at, once for each click of the card that this module made.
    if (actorOf(activity)?.uuid !== actorUuid || roll?.uuid !== activityUuid) return false;
    for (const uuid of targets) if ((roll.targets ?? []).some((x) => x.actor === uuid)) await get(uuid)?.applyDamage?.(damages.map((x) => ({ value: Math.max(0, Math.floor(Number(x.value) || 0)), type: String(x.type || "none") })), message ? { originatingMessage: message } : {});
    return true;
  };
  TECH_ACTIONS.add("hurtAgain");
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-redamage]") ?? []) if (cards.done(message, "redamage")) b.disabled = true; else b.addEventListener("click", (event) => {
      event.preventDefault();
      if (b.disabled) return;
      b.disabled = true;
      const actor = actorOf(get(b.dataset.jjk5eRedamage));
      if (cards.undone(b.dataset.card)) { ui.notifications.warn(t("Card.Undone")); return; }
      cards.once(message, "redamage", actor, () => rollAgain({ ...b.dataset })).then((done) => { if (!done) b.disabled = false; }).catch((err) => { b.disabled = false; reportError("repeated damage", err); });
    });
  });

  /* ---- Armor Class against the attack that is being answered ---- */
  /** The last attack against a creature, of whoever made it. */
  const lastAgainst = (uuid) => [...sceneActors()].map((a) => ({ ...flags(a).lastRolls?.attack, actor: a.uuid })).filter((r) => r.type === "attack" && Date.now() - r.at < 90000 && (r.targets ?? []).some((x) => x.actor === uuid && Number.isFinite(x.ac))).sort((a, b) => b.at - a.at)[0] ?? null;
  /** The attack that a card of jjk5e-reactions.mjs offered to answer; without its roll, there is nothing to correct yet. */
  const answered = (actor, id) => { const ev = d.eventFor?.(actor, id), roll = ev?.roll && flags(get(ev.roll.actor)).lastRolls?.attack; return roll && roll.at === ev.roll.at ? { ...roll, actor: ev.roll.actor } : null; };
  const armorOf = (activity, actor) => {
    const rows = (activity.effects ?? []).map((x) => activity.item.effects?.get?.(x._id)).filter(Boolean).flatMap((e) => [...(e.system?.changes ?? []), ...(e.changes ?? [])]).filter((c) => c.key === "system.attributes.ac.bonus");
    const value = rows[0]?.value;
    if (value === undefined) return 0;
    const n = Number(new Roll(String(value).replace(/^\s*\+\s*/, ""), actor.getRollData?.() ?? {}).evaluateSync({ strict: false }).total);
    return Number.isFinite(n) ? n : 0;
  };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).turnsMiss?.[activity.id];
    if (!rule || !actor?.isOwner) return;
    const guarded = activity.target?.affects?.type === "self" ? actor : [...(game.user?.targets ?? [])][0]?.actor, bonus = armorOf(activity, actor), roll = guarded && bonus > 0 ? answered(actor, activity.id) ?? lastAgainst(guarded.uuid) : null;
    if (!roll) return;
    const out = await settleRoll(activity.item, roll, { total: roll.total, natural: roll.crit ? 20 : roll.natural, raised: { target: guarded.uuid, bonus } });
    await d.forgets?.(activity, guarded);
    if (!out?.missed?.includes?.(guarded.uuid)) return;
    // Air Brush: «storing the attack in your subspace on a miss». The manual says nothing else of it: the sheet remembers which one it is.
    if (rule.stores) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Settle.Stored", { name: get(roll.uuid)?.item?.name ?? activity.item.name, who: nameOf(roll.actor) }), img: activity.item.img, origin: activity.item.uuid, transfer: false, flags: { [ID]: { storedAttack: { from: roll.actor, activity: roll.uuid ?? null, total: roll.total }, technique: "Esoteric Art" } } })]);
    if (rule.ranged && out.kind === "ranged") await offer(actor, activity.item.system.activities.get(rule.ranged), { against: roll.actor, text: t("Settle.MissedRanged", { name: esc(nameOf(roll.actor)) }) });
    if (rule.melee && out.kind === "melee" && out.weapon) await viaTech("giveEffect", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, effectId: rule.melee, targetUuid: roll.actor });
  });
  GM_EXTRA.giveEffect = async ({ actorUuid, itemUuid, effectId, targetUuid }) => {
    const item = await fromUuid(itemUuid).catch(() => null), effect = item?.effects?.get?.(effectId), target = get(targetUuid);
    if (item?.actor?.uuid !== actorUuid || !effect || !target || !Object.values(flags(item).turnsMiss ?? {}).some((x) => x.melee === effectId)) return false;
    const { _id, ...data } = effect.toObject();
    await target.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
    await chat(item.actor, `<p><strong>${esc(item.name)}</strong>: ${t("Settle.With", { name: esc(target.name), effects: esc(effect.name) })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("giveEffect");
  return { settleRoll, lastAgainst, armorOf };
}
