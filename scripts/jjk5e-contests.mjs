/**
 * JJK5e — grapples, shoves and the fake clap (3.48): both creatures roll, and what the winner gets is applied.
 * jjk5e.js calls connectContests once.
 *
 * On an item, flags.jjk5e.contest = { [activityId]: {
 *   mine, theirs     lists of what each side may roll: a skill, or "ce" for a Cursed Energy (Arcana) check; the best counts
 *   effect           id of the effect the loser gets
 *   shove            the user chooses between holding, knocking prone and pushing 5 ft
 *   only             which of the three are offered
 *   reach            feet from the user, or from the creature of `from`; nothing is measured without it
 *   from             name of the summoned creature that does it: +1 and +5 ft for each size over Medium
 *   advantage        the user rolls twice
 *   loses            «If they roll higher, your technique deactivates»: the item says what the user loses (losesControl)
 *   known            only against a creature that the user's swaps have already moved
 *   fools            nobody is held: the other has to beat the user to notice the deceit
 * } }
 * On an effect: clawHold { by, item, activity }: that activity's damage at the start of each turn of whoever is held.
 * On an effect: wastedAttack true: the next attack is lost.
 */
import { turnStep } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup, inkVersus } from "./jjk5e-ink-forms.mjs";
export const SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
/** Whether somebody of that size can hold or shove the other: one size larger at most. Pure. */
export const canHold = (mine, theirs) => SIZES.indexOf(theirs) - SIZES.indexOf(mine) <= 1;
/** What a summoned creature adds: one and 5 ft for each size over Medium. Pure. */
export const sizeBonus = (size) => Math.max(0, SIZES.indexOf(size) - SIZES.indexOf("med"));

export function connectContests(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, ceMod, liveWard, hasFeatureNamed, actorToken, feetBetween, baseName, summonTokens } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const ruleOf = (activity) => (activity?.id ? flags(activity.item).contest?.[activity.id] : null) ?? null, sizeOf = (actor) => (SIZES.includes(actor?.system?.traits?.size) ? actor.system.traits.size : "med");
  const WAYS = ["hold", "prone", "push"], waysOf = (rule) => WAYS.filter((key) => !rule.only || rule.only.includes(key));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return null; };
  const bonusOf = (actor, key) => {
    const skills = actor.system?.skills ?? {}, total = (id) => Number(skills[id]?.total) || 0;
    if (key !== "ce") return total(key);
    // A Cursed Energy check on Arcana: the CE modifier in the place of the ability of the skill.
    return ceMod(actor) + total("arc") - (Number(actor.system?.abilities?.[skills.arc?.ability ?? "int"]?.mod) || 0);
  };
  /** Who does it: the user, or the closest creature it has summoned with that name. */
  const doer = (actor, rule, target) => {
    if (!rule.from) return docOf(actorToken(actor));
    return summonTokens(actor).filter((tk) => baseName(tk.actor ?? tk).startsWith(rule.from) && Number(tk.actor?.system?.attributes?.hp?.value) > 0).sort((a, b) => feetBetween(a, target) - feetBetween(b, target))[0] ?? null;
  };
  /** Null when it can be tried; otherwise the reason. */
  const problem = (actor, rule, target) => {
    const body = doer(actor, rule, target);
    if (!body) return ["Contest.NoBody", { name: rule.from ?? actor.name }];
    if (rule.reach && feetBetween(body, target) > rule.reach + (rule.from ? 5 * sizeBonus(sizeOf(body.actor)) : 0)) return ["Contest.Far", { name: target.name }];
    if (rule.known && !flags(target.actor).swappedBy?.[actor.id]) return ["Contest.Unknown", { name: target.name }];
    if (rule.effect && !rule.known && !canHold(sizeOf(body.actor), sizeOf(target.actor))) return ["Contest.Big", { name: target.name }];
    return null;
  };

  /* ---- the target and the choice, before anything is paid ---- */
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = ruleOf(activity);
    if (!rule || usage?.jjkContest || !actor?.isOwner) return;
    const list = [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor && tk.actor.uuid !== actor.uuid);
    if (list.length !== 1) return refuse("Contest.One") ?? false;
    const wrong = problem(actor, rule, list[0]);
    if (wrong) return refuse(...wrong) ?? false;
    if (!rule.shove) return;
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    // Only what the user rolls is told: the bonus of the other is for the GM.
    const mine = Math.max(...rule.mine.map((key) => bonusOf(actor, key))) + (rule.from ? sizeBonus(sizeOf(doer(actor, rule, list[0]).actor)) : 0), feet = rule.love && hasFeatureNamed(actor, "Lover’s Embrace") ? 10 : 5;
    askInk({ title: activity.item.name, width: 440, action: t("Contest.Try"), icon: "fas fa-dice-d20", cancel: t("Common.Cancel"), content: inkGroup(t("Contest.Choose", { name: list[0].name }), waysOf(rule).map((key, i) => inkCard({ type: "radio", name: "contest", value: key, label: t(`Contest.${key}`), note: t(`Contest.Note.${key}`, { n: feet }), checked: !i })).join(""), { wide: true }),
      check: () => ({ text: t(rule.advantage ? "Contest.RollsTwice" : "Contest.Rolls", { n: `${mine < 0 ? "−" : "+"}${Math.abs(mine)}` }) }), read: (form) => [...form.querySelectorAll('input[name="contest"]')].find((x) => x.checked)?.value ?? null })
      .then((choice) => (waysOf(rule).includes(choice) ? original?.use({ ...usage, workflow: undefined, jjkContest: choice }, { configure: false }, {}) : null)).catch((err) => reportError("contest", err));
    return false;
  }, { priority: -91, label: "contest" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), rule = ruleOf(activity), target = rule && actor?.isOwner ? docOf([...(game.user?.targets ?? [])].find((tk) => docOf(tk)?.actor && docOf(tk).actor.uuid !== actor.uuid)) : null;
    if (target) await viaTech("contest", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: target.uuid, choice: usage?.jjkContest ?? "hold" });
  });

  GM_EXTRA.contest = async ({ actorUuid, activityUuid, tokenUuid, choice }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), rule = ruleOf(activity), token = await fromUuid(tokenUuid).catch(() => null), target = token?.actor;
    if (!rule || actor?.uuid !== actorUuid || !target || problem(actor, rule, token)) return false;
    const act = rule.shove ? (waysOf(rule).includes(choice) ? choice : waysOf(rule)[0]) : "hold", body = doer(actor, rule, token), best = (who, keys) => Math.max(...keys.map((key) => bonusOf(who, key))), limbs = (who) => d.limbsOf?.(who) ?? { arms: 0, legs: 0 };
    // Additional Limbs: +2 for each arm to grapple, +2 for each leg against being knocked down or moved.
    const grip = act === "hold" && !rule.from && !rule.fools ? 2 * limbs(actor).arms : 0, stand = act === "hold" ? 0 : 2 * limbs(target).legs;
    const mine = await new Roll(`${rule.advantage || (act === "hold" && !rule.from && !rule.known && !rule.fools && d.gripsTwice?.(actor)) ? "2d20kh" : "1d20"} + ${best(actor, rule.mine) + (rule.from ? sizeBonus(sizeOf(body.actor)) : 0) + grip}`).evaluate(), theirs = await new Roll(`${act === "hold" && !rule.known && !rule.fools && d.gripsTwice?.(target) ? "2d20kh" : "1d20"} + ${best(target, rule.theirs) + stand}`).evaluate();
    // A tie leaves things as they were.
    const won = rule.fools ? mine.total >= theirs.total : mine.total > theirs.total;
    const result = rule.fools ? t(won ? "Contest.Fools" : "Contest.SeenThrough", { name: token.name }) : won ? t(rule.known ? "Contest.Fooled" : `Contest.Won.${act}`, { name: token.name }) : t("Contest.Lost", { name: token.name });
    await chat(actor, `<div class="jjk5e-card"><p><strong>${esc(activity.item.name)}</strong></p>${inkVersus({ mine: mine.total, theirs: theirs.total, me: actorToken(actor)?.name ?? actor.name, other: token.name, won, text: result })}</div>`, { rolls: [mine, theirs] });
    if (rule.loses && theirs.total > mine.total) await d.beaten?.(actor, activity.item);
    if (rule.fools) return won;
    if (!won || !rule.effect && rule.loses) return false;
    if (act === "prone") await target.toggleStatusEffect?.("prone", { active: true });
    else if (act === "push") await GM_EXTRA.forcedMove({ actorUuid, activityUuid, results: [{ uuid: token.uuid, failed: true }], steps: rule.love && hasFeatureNamed(actor, "Lover’s Embrace") ? 2 : 1 });
    else {
      // Lover's Embrace has its own hold, with its damage; Handy also restrains.
      const embrace = rule.love ? [...actor.items].find((i) => baseName(i) === "Lover’s Embrace") : null, item = embrace?.effects?.size ?? embrace?.effects?.length ? embrace : activity.item, source = item === activity.item ? item.effects.get(rule.effect) : [...item.effects].find((e) => e.statuses?.has?.("grappled") || [...(e.statuses ?? [])].includes("grappled"));
      if (!source) return false;
      const { _id, ...data } = source.toObject(), handy = rule.love && hasFeatureNamed(actor, "Handy");
      const extra = { ...(flags(source).clawHold ? { clawHold: { ...flags(source).clawHold, by: actor.uuid } } : {}), contestBy: actor.uuid };
      if ([...target.effects].some((e) => liveWard(e) && e.name === source.name && flags(e).contestBy === actor.uuid)) return true;
      await target.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, statuses: [...(data.statuses ?? []), ...(handy ? ["restrained"] : [])], transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), ...extra } } })]);
      if (rule.pulls) await d.pulled?.(actor, activity.item, docOf(body), token);
    }
    return true;
  };
  TECH_ACTIONS.add("contest");

  /* ---- «you can cause the creature to take your claw damage at the start of their turn» ---- */
  const DONE = new Set();
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const held = combat.combatant?.actor;
    for (const effect of [...(held?.effects ?? [])].filter((e) => flags(e).clawHold && liveWard(e))) {
      const key = `${effect.id}:${combat.id}:${combat.round}`, rule = flags(effect).clawHold, by = await fromUuid(rule.by).catch(() => null), a = docOf(actorToken(by)), b = docOf(combat.combatant.token ?? actorToken(held));
      if (DONE.has(key)) continue;
      DONE.add(key);
      // It ends when whoever holds cannot act or is no longer beside it.
      if (!by || by.statuses?.has?.("incapacitated") || !(Number(by.system?.attributes?.hp?.value) > 0) || !a || !b || feetBetween(a, b) > 5) { await held.deleteEmbeddedDocuments("ActiveEffect", [effect.id]); continue; }
      const claw = [...by.items].find((i) => flags(i).technique === rule.technique && baseName(i) === rule.item)?.system?.activities?.get?.(rule.activity), rolls = await claw?.rollDamage?.({}, { configure: false }, { create: false });
      if (!rolls?.length) continue;
      await held.applyDamage(rolls.map((r) => ({ value: r.total, type: r.options?.type ?? "slashing" })));
      await chat(by, `<p><strong>${esc(effect.name)}</strong>: ${esc(held.name)}, ${rolls.reduce((n, r) => n + (Number(r.total) || 0), 0)}.</p>`, { rolls });
    }
  });

  /* ---- the fake clap: the next attack goes the wrong way ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), effect = activity?.type === "attack" && actor?.isOwner ? [...actor.effects].find((e) => flags(e).wastedAttack && liveWard(e)) : null;
    if (!effect) return;
    actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]).then(() => chat(actor, `<p>${t("Contest.Wasted", { name: esc(actor.name), item: esc(activity.item.name) })}</p>`)).catch((err) => reportError("fake clap", err));
    return false;
  }, { priority: -99, label: "fake clap" });

  /** A swap of Boogie Woogie: these creatures now know the technique. */
  const swapped = async (actor, tokens) => { for (const tk of tokens) if (tk?.actor && tk.actor.uuid !== actor.uuid && !flags(tk.actor).swappedBy?.[actor.id]) await tk.actor.setFlag(ID, `swappedBy.${actor.id}`, true); };
  return { swapped, bonusOf };
}
