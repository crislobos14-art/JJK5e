/**
 * JJK5e — extra effects of a save failed by 5 or more (2.30).
 * Moved out of jjk5e.js in 3.30; jjk5e.js calls connectSaveMargins once, in the same place, with its helpers. Behaviour is the same.
 */
import { originCardId, MODULE_ID, characterLevel } from "./jjk5e-base.mjs";
import { marginOutcomes } from "./jjk5e-technique-passives.mjs";
import { highest } from "./jjk5e-space-light.mjs";

export function connectSaveMargins(d) {
  const {
    t, docClass, esc, isActiveGM, reportError, chat, fxData, GM_EXTRA, TECH_ACTIONS, viaTech
  } = d;

  /* ---- "If it fails the save by 5 or more" (2.30.0) ----
   * Items map a save activity to the extra effects a big failure earns: flags.jjk5e.failBy = { [activityId]: [{ by, effects }] }.
   * Native dnd5e: the active GM reads each save message (type "save", system.activity, the roll's target DC).
   * Midi-QOL: the workflow's client reads the failed saves at postCheckSaves and asks the GM to apply them. */
  /** Without Midi-QOL: who takes the maximum of the next damage of that activity. */
  const FULL = new Map(), midi = () => !!game.modules.get("midi-qol")?.active;
  Hooks.on("dnd5e.preCalculateDamage", (actor, damages, options) => {
    try {
      const activity = options?.originatingMessage?.getAssociatedActivity?.(), key = `${activity?.uuid}|${actor?.uuid}`, rolls = [...(options?.originatingMessage?.rolls ?? [])];
      if (!activity || midi() || !Array.isArray(damages) || !(Date.now() - (FULL.get(key) ?? 0) < 600000)) return;
      FULL.delete(key);
      damages.forEach((x, i) => { if (rolls[i] && x.value === Number(rolls[i].total)) x.value = highest(rolls[i]); });
    } catch (err) { reportError("fail by 5", err); }
  });
  const MARGIN_DONE = new Set();   // "<use>|<target>": a re-rolled or re-posted save never applies its extra effects twice
  async function applyMarginOutcome({ activityUuid, targetUuid, total, dc: rolledDC = null, useKey = null, extra = 0 }) {
    if (!game.user.isGM) return false;
    const activity = await fromUuid(activityUuid).catch(() => null);
    const item = activity?.item;
    const tiers = item?.flags?.[MODULE_ID]?.failBy?.[activity?.id];
    const dc = rolledDC !== null && Number.isFinite(Number(rolledDC)) ? Number(rolledDC) : Number(activity?.save?.dc?.value);
    if (!tiers || !Number.isFinite(dc)) return false;
    // A tier can need a level: Lapse Blue restrains from the 11th.
    const open = tiers.filter((tier) => !(Number(tier?.level) > characterLevel(item.actor)));
    // A tier can ask for the maximum damage: `extra` is what the dice left to reach it.
    const top = open.some((tier) => tier.maxDamage && dc - Number(total) >= Number(tier.by)) ? Math.min(500, Math.max(0, Math.floor(Number(extra) || 0))) : 0;
    if (!midi() && open.some((tier) => tier.maxDamage && dc - Number(total) >= Number(tier.by))) FULL.set(`${activity.uuid}|${(await fromUuid(targetUuid).catch(() => null))?.uuid ?? targetUuid}`, Date.now());
    const ids = marginOutcomes(open.filter((tier) => tier.effects?.length), total, dc);
    if (!ids.length && !top) return false;
    let target = await fromUuid(targetUuid).catch(() => null);
    target = target?.actor ?? target;
    if (target?.documentName !== "Actor") return false;
    if (useKey) {
      const key = `${useKey}|${target.uuid}`;
      if (MARGIN_DONE.has(key)) return false;
      MARGIN_DONE.add(key);
      if (MARGIN_DONE.size > 500) MARGIN_DONE.delete(MARGIN_DONE.values().next().value);
    }
    const data = ids.map((id) => item.effects.get(id)).filter(Boolean).map((e) => {
      const d = e.toObject();
      delete d._id;
      Object.assign(d, { transfer: false, disabled: false, origin: item.uuid });
      return fxData(d);
    });
    if (top) {
      await target.applyDamage([{ value: top, type: [...(activity.damage?.parts?.[0]?.types ?? [])][0] ?? "force" }]);
      await chat(target, `<p><strong>${esc(item.name)}</strong>: ${t("Space.MaxDamage", { n: top })}</p>`);
    }
    if (!data.length) return !!top;
    await target.createEmbeddedDocuments("ActiveEffect", data);
    await chat(target, `<p><strong>${esc(item.name)}</strong>: ${t("FailBy.Applied", { n: dc - Number(total), effects: esc(data.map((d) => d.name).join(", ")) })}</p>`);
    return true;
  }
  GM_EXTRA.marginOutcome = async ({ actorUuid, activityUuid, targetUuid, total, useKey, extra = 0 }) => {
    const activity = await fromUuid(activityUuid).catch(() => null);
    if (!activity?.item?.actor || activity.item.actor.uuid !== actorUuid) return false;   // only the caster's own activity
    // The DC comes from the activity itself here, never from the request.
    return applyMarginOutcome({ activityUuid, targetUuid, total, extra, useKey: useKey ? String(useKey) : null });
  };
  TECH_ACTIONS.add("marginOutcome");
  Hooks.on("createChatMessage", (message) => {
    // With Midi-QOL the workflow hook below owns it (Midi may also post save cards: never count a save twice).
    if (!isActiveGM() || message?.type !== "save" || game.modules.get("midi-qol")?.active) return;
    const activityUuid = message.system?.activity?.uuid;
    const roll = message.rolls?.[0];
    if (!activityUuid || !roll || !Number.isFinite(Number(roll.options?.target))) return;
    const actor = docClass("ChatMessage").getSpeakerActor?.(message.speaker);
    if (!actor) return;
    // The roll's own target is the DC the save was made against (the card's DC, Maximum Output and all).
    const from = originCardId(message), useKey = from ? `msg:${from}` : null;
    applyMarginOutcome({ activityUuid, targetUuid: actor.uuid, total: roll.total, dc: Number(roll.options.target), useKey })
      .catch((err) => reportError("fail by 5", err));
  });
  Hooks.on("midi-qol.postCheckSaves", (workflow) => {
    try {
      const activity = workflow?.activity;
      if (!activity?.item?.flags?.[MODULE_ID]?.failBy?.[activity.id] || !activity.item.actor?.isOwner) return;
      // Midi keeps Token placeables in some versions and TokenDocuments in others: compare by document.
      const docOf = (tk) => tk?.document ?? tk;
      const failed = new Set([...(workflow.failedSaves?.documents ?? workflow.failedSaves ?? [])].map((tk) => docOf(tk)?.uuid).filter(Boolean));
      const rolls = workflow.damageRolls?.length ? [...workflow.damageRolls] : workflow.damageRoll ? [workflow.damageRoll] : [];
      const extra = rolls.reduce((n, roll) => n + highest(roll) - (Number(roll.total) || 0), 0);
      for (const row of workflow.saveDisplayData ?? []) {
        const token = docOf(row?.target ?? row?.token);
        // A row with no total yet is an empty text, and Number("") would be 0.
        const text = String(row?.rollTotal ?? row?.total ?? "").trim(), total = text ? Number(text) : NaN;
        if (!token?.uuid || !Number.isFinite(total) || !failed.has(token.uuid)) continue;
        const targetUuid = token.actor?.uuid;
        if (targetUuid) viaTech("marginOutcome", { actorUuid: activity.item.actor.uuid, activityUuid: activity.uuid, targetUuid, total, extra,
          useKey: `midi:${workflow.id ?? workflow.uuid ?? ""}:${workflow.itemCardUuid ?? ""}` });
      }
    } catch (err) { reportError("fail by 5", err); }
  });
}
