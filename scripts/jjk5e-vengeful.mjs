/**
 * JJK5e — Vengeful Spirit Manipulation (3.46): the spirit that comes out by itself, how long it obeys, whom it goes for, how it
 * is calmed, its death, the Claw that takes DNA and the copies kept inside it. jjk5e.js calls connectVengeful once.
 *
 * On the token of a spirit that came out by itself, flags.jjk5e.vengeful = { rounds, from: { combat, round } | null, berserk }.
 * On an actor: vengefulRest (when its last long rest ended), vengefulCalm (round of the last attempt), vengefulHurt (who hit it last).
 * On a copied item, flags.jjk5e.copied.stored: it waits inside the spirit until an action takes it out.
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
/** Rounds under control when the spirit comes out by itself: none before level 6, then the CE modifier. Pure. */
export const controlRounds = (level, mod) => (level >= 6 ? Math.max(0, Number(mod) || 0) : 0);
export const calmDC = (level) => (level >= 6 ? 15 : 20);
/** Whether the rounds of control are over at this round of the combat it came out in. Pure. */
export const turnsWild = (state, round) => !!state && !state.berserk && (!state.from || round >= state.from.round + state.rounds);
/** Whom a berserk spirit attacks: whoever hurt its host last, then the closest creature to the host. `rows`: [{ uuid, feet }]. Pure. */
export function berserkTarget(rows, last, reach = 200) {
  const near = rows.filter((x) => x.feet <= reach).sort((a, b) => a.feet - b.feet);
  return near.find((x) => last && x.uuid === last) ?? near[0] ?? null;
}
/** Which copies stay in the hand: with Technique Storage, whatever goes over the plain limit waits inside the spirit. Pure. */
export const goesToSpirit = (carried, cap, hasStorage) => !!hasStorage && carried >= cap;

export function connectVengeful(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, midiActive, summons, activeEntries, present, manifested, characterLevel, ceMod, actorToken, feetBetween, gmSummon, fxData, isBarrier } = d;
  const FORCED = "oCCxKr1vIWc7C6QN", WILLING = "6a1PKvsLrgOQ3ntG", CALM = "T9ncbeSRuf9g99Ja", FETCH = "TechStoreFetch01", KINDS = new Set([FORCED, WILLING]);
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {};
  const mine = (e) => KINDS.has(e?.activityId);
  const entryOf = (actor) => activeEntries(summons.readRegistry(actor)).find((e) => mine(e) && present(e)) ?? null;
  const tokenOf = (entry) => { try { return entry?.tokenUuid ? fromUuidSync(entry.tokenUuid) : null; } catch { return null; } };
  const owners = (actor) => game.users.filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  /** «If killed, it respawns after finishing a long rest.» */
  const dead = (actor) => Object.values(summons.readRegistry(actor).entries).some((e) => mine(e) && e.state === "destroyed" && Number(e.ended) > (Number(actor.getFlag?.(ID, "vengefulRest")) || 0));

  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (KINDS.has(activity?.id) && actor && dead(actor)) { ui.notifications.warn(t("Vengeful.Dead")); return false; }
  }, { priority: -97, label: "vengeful spirit" });
  onHook("dnd5e.restCompleted", async (actor, result) => { if ((result?.longRest || result?.type === "long") && actor?.isOwner && dead(actor)) await actor.setFlag(ID, "vengefulRest", Date.now()); });

  /* ---- it comes out by itself ---- */
  GM_EXTRA.vengefulRise = async ({ actorUuid, userId = null }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = [...(actor?.items ?? [])].find((i) => i.system?.activities?.get?.(FORCED)), activity = item?.system.activities.get(FORCED), profile = activity?.profiles?.[0], body = actorToken(actor), token = body?.document ?? body;
    if (!profile || !token?.parent || characterLevel(actor) < 3 || manifested(actor) || dead(actor)) return false;
    return gmSummon({ actorUuid: actor.uuid, name: profile.name, count: 1, userId: userId ?? game.user.id, sceneId: token.parent.id, sourceUuid: profile.uuid, itemUuid: item.uuid, activityId: FORCED });
  };
  TECH_ACTIONS.add("vengefulRise");
  /** After the failed save. The caller says why when it could not be placed. */
  const rise = async (actor) => (game.users?.activeGM ? await viaTech("vengefulRise", { actorUuid: actor.uuid }) === true : false);
  Hooks.on("jjk5e.summoned", (actor, entry) => {
    if (entry?.activityId !== FORCED || !isActiveGM()) return;
    const token = tokenOf(entry), level = characterLevel(actor), rounds = controlRounds(level, ceMod(actor)), fight = game.combat?.started ? { combat: game.combat.id, round: Number(game.combat.round) } : null;
    if (token) return token.setFlag(ID, "vengeful", { rounds, from: fight, berserk: false }).then(() => (rounds ? null : wild(actor, token))).catch((err) => reportError("vengeful spirit", err));
  });
  async function wild(actor, token) {
    if (flags(token).vengeful?.berserk) return;
    await token.setFlag(ID, "vengeful", { ...flags(token).vengeful, berserk: true });
    await token.actor?.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Vengeful.Berserk"), img: token.actor.img, transfer: false, disabled: false, origin: actor.uuid, flags: { [ID]: { vengefulBerserk: true } } })]);
    await chat(actor, `<p>${t("Vengeful.Wild", { name: esc(token.name) })}</p>`, { whisper: owners(actor) });
  }

  /* ---- who hurt its host last ---- */
  Hooks.on("dnd5e.applyDamage", (actor, amount, options) => {
    if (!(Number(amount) > 0) || !actor?.isOwner || ![...(actor.items ?? [])].some((i) => i.system?.activities?.get?.(FORCED))) return;
    const card = options?.originatingMessage ?? options?.origin, activity = card?.getAssociatedActivity?.(), who = actorOf(activity) ?? card?.getAssociatedActor?.();
    if (who?.uuid && who.uuid !== actor.uuid && actor.getFlag(ID, "vengefulHurt") !== who.uuid) actor.setFlag(ID, "vengefulHurt", who.uuid).catch((err) => reportError("vengeful spirit", err));
  });
  /* ---- the start of its host's turn: control runs out, and a berserk spirit gets its target ---- */
  onHook("updateCombat", async (combat, changes) => {
    const actor = combat?.combatant?.actor;
    if (!isActiveGM() || !combat?.started || !actor || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const entry = entryOf(actor), token = tokenOf(entry), state = flags(token).vengeful;
    if (!state) return;
    if (state.from && state.from.combat !== combat.id) await token.setFlag(ID, "vengeful", { ...state, from: { combat: combat.id, round: Number(combat.round) } });
    else if (turnsWild(state, Number(combat.round))) await wild(actor, token);
    if (!flags(token).vengeful?.berserk) return;
    const host = actorToken(actor), rows = [...(token.parent?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.id !== token.id && tk.actor.uuid !== actor.uuid && !tk.hidden && !isBarrier(tk) && Number(tk.actor.system?.attributes?.hp?.value) > 0)
      .map((tk) => ({ uuid: tk.actor.uuid, name: tk.name, feet: feetBetween(host, tk) }));
    const target = berserkTarget(rows, actor.getFlag(ID, "vengefulHurt"));
    if (target) return chat(actor, `<p>${t("Vengeful.Attacks", { name: esc(token.name), target: esc(target.name) })}</p>`);
    await summons.dismiss(actor, entry.id);
    await chat(actor, `<p>${t("Vengeful.Nobody", { name: esc(token.name) })}</p>`);
  });

  /* ---- «Once per round, as a free action you can make a DC 20 Persuasion check» ---- */
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : null);
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== CALM || !actor) return;
    const why = !entryOf(actor) ? "Vengeful.NotOut" : stamp() && actor.getFlag(ID, "vengefulCalm") === stamp() ? "Vengeful.Tried" : null;
    if (why) { ui.notifications.warn(t(why)); return false; }
  }, { priority: -97, label: "calm the spirit" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== CALM || !actor?.isOwner) return;
    if (stamp()) await actor.setFlag(ID, "vengefulCalm", stamp());
    const dc = calmDC(characterLevel(actor)), rolls = await actor.rollSkill({ skill: "per", target: dc }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total), entry = entryOf(actor);
    if (!Number.isFinite(total) || !entry) return;
    if (total >= dc) await summons.dismiss(actor, entry.id);
    await chat(actor, `<p>${t(total >= dc ? "Vengeful.Calmed" : "Vengeful.NotCalmed", { name: esc(entry.name), dc })}</p>`);
  });

  /* ---- the Claw that takes DNA: with Midi-QOL its result is known ---- */
  /** true or false when the spirit's own Claw was rolled against the target; null when the table has to say it. */
  async function claw(actor, target) {
    const token = tokenOf(entryOf(actor)), item = [...(token?.actor?.items ?? [])].find((i) => i.name === "Claw"), activity = [...(item?.system?.activities?.values?.() ?? [])].find((a) => a.type === "attack");
    if (!midiActive() || !activity || !token.actor.isOwner) return null;
    let hit = null;
    const id = Hooks.on("midi-qol.RollComplete", (workflow) => { if (workflow?.activity?.id === activity.id && workflow.actor?.uuid === token.actor.uuid) hit = [...(workflow.hitTargets ?? [])].some((tk) => (tk.actor ?? tk.document?.actor)?.uuid === target.uuid); });
    try { if (!await activity.use({}, { configure: false }, {})) return null; }
    finally { Hooks.off("midi-qol.RollComplete", id); }
    return hit;
  }

  /* ---- Technique Storage ---- */
  const copies = (actor) => [...(actor?.items ?? [])].filter((i) => flags(i).copied);
  const close = (actor) => { const token = tokenOf(entryOf(actor)); return !!token && feetBetween(actorToken(actor), token) <= 5; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== FETCH || !actor) return;
    const why = !copies(actor).some((i) => flags(i).copied.stored) ? "Vengeful.NothingStored" : !close(actor) ? "Vengeful.TooFar" : null;
    if (why) { ui.notifications.warn(t(why)); return false; }
  }, { priority: -97, label: "technique storage" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== FETCH || !actor?.isOwner) return;
    const rows = copies(actor), inside = rows.filter((i) => flags(i).copied.stored), carried = rows.filter((i) => !flags(i).copied.stored), full = carried.length >= Math.max(0, ceMod(actor));
    const list = (name, label, items) => `<label class="jjk-pick"><span>${label}</span><select name="${name}">${items.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</select></label>`;
    const out = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 440 }, rejectClose: false,
      content: list("take", t("Vengeful.Take"), inside) + (full ? list("leave", t("Vengeful.Leave"), carried) : ""), ok: { label: t("Common.OK"), callback: (_e, button) => ({ take: button.form.elements.take.value, leave: button.form.elements.leave?.value ?? null }) } });
    if (!out || !inside.some((i) => i.id === out.take) || (full && !carried.some((i) => i.id === out.leave))) return;
    await actor.updateEmbeddedDocuments("Item", [{ _id: out.take, [`flags.${ID}.copied.stored`]: false }, ...(full ? [{ _id: out.leave, [`flags.${ID}.copied.stored`]: true }] : [])]);
    await chat(actor, `<p>${t("Vengeful.Taken", { name: esc(actor.items.get(out.take).name) })}</p>`);
  });

  return { rise, claw, dead, state: (actor) => { const entry = entryOf(actor); return entry ? { entry, ...(flags(tokenOf(entry)).vengeful ?? {}) } : null; } };
}
