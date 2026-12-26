/**
 * JJK5e — offering a domain as a reaction to another one. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkClashOffer at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID, ceAbility } from "./jjk5e-base.mjs";
import { getDomain, domainActor, requestDomainAuthority } from "./jjk5e-domain-field.mjs";

let detectClash, docClass, domainOpen, esc, findPool, inBurnout, isActiveGM, nowMs, poolValue, reactionSpent, reportError, requireActor, t, totalActivityCECost, ui;
export function linkClashOffer(d) { ({ detectClash, docClass, domainOpen, esc, findPool, inBurnout, isActiveGM, nowMs, poolValue, reactionSpent, reportError, requireActor, t, totalActivityCECost, ui } = d); }

/** The Domain Expansion item and activity of an actor (full domains first, then Incomplete Domain). */
export function domainActivityOf(actor) {
  const items = [...(actor?.items ?? [])].filter((i) => i.flags?.jjk5e?.domainActivity);
  items.sort((a, b) => Number(!!a.flags.jjk5e.incompleteDomain) - Number(!!b.flags.jjk5e.incompleteDomain));
  for (const item of items) {
    const id = item.flags.jjk5e.domainActivity;
    const activity = item.system?.activities?.get?.(id) ?? item.system?.activities?.[id];
    if (activity) return { item, activity };
  }
  return null;
}

/** Why this actor cannot answer `opener`'s domain right now (null = it can). */
function clashBlocker(actor, opener) {
  if (!actor || actor === opener || domainOpen(actor)) return "open";
  const dom = domainActivityOf(actor);
  if (!dom) return "noDomain";
  if (inBurnout(actor)) return "burnout";
  const theirs = getDomain(opener);
  const mineLethal = actor.getFlag(MODULE_ID, "domainLethal") !== false;
  if (theirs && theirs.lethal === false && mineLethal) return "nonLethal";
  // 0.2 Second Expansion: only a creature whose Dexterity score beats the caster's CE score can react.
  if (theirs?.quick && !((Number(actor.system?.abilities?.dex?.value) || 0) > (Number(opener.system?.abilities?.[ceAbility(opener)]?.value) || 0))) return "tooFast";
  if (reactionSpent(actor)) return "reaction";
  const cost = totalActivityCECost(actor, dom.activity);
  const pool = findPool(actor);
  if (cost && (!pool || poolValue(pool) < cost)) return "ce";
  return null;
}

/** Creatures on the opener's scene that may answer with their own domain. */
function clashCandidates(opener) {
  const state = getDomain(opener);
  const scene = state?.sceneId ? game.scenes?.get(state.sceneId) : null;
  if (!state?.open || !scene) return [];
  const seen = new Set();
  const out = [];
  for (const tk of scene?.tokens ?? []) {
    const a = tk.actor;
    const level = typeof tk.level === "string" ? tk.level : tk.level?.id;
    if (state.levelId && level !== state.levelId) continue;
    if (!a || a.flags?.jjk5e?.barrierMarker || tk.flags?.jjk5e?.prop || seen.has(a.uuid)) continue;
    seen.add(a.uuid);
    if (!clashBlocker(a, opener)) out.push(a);
  }
  return out;
}

/** Users who decide for this actor: its active player owners, else the GM. */
export function deciders(actor) {
  const players = game.users.filter((u) => u.active && !u.isGM && actor.testUserPermission?.(u, "OWNER"));
  const gm = game.users.activeGM ?? game.users.find((u) => u.isGM && u.active);
  return players.length ? players.map((u) => u.id) : gm ? [gm.id] : [];
}

// One persisted response window per expansion; expires on turn advance or after 120 seconds.
export function reactionWindow(opener) {
  const win = foundry.utils.deepClone(opener?.getFlag?.(MODULE_ID, "domainReactionWindow") ?? null);
  const state = getDomain(opener);
  if (!win || win.status !== "open" || !state?.open || win.openingId !== state.openingId || !Number.isFinite(win.expires) ||
      !Array.isArray(win.offers) || nowMs() >= win.expires) return null;
  if (win.combatId) {
    const combat = game.combats?.get?.(win.combatId) ?? (game.combat?.id === win.combatId ? game.combat : null);
    if (!combat || combat.round !== win.round || combat.turn !== win.turn) return null;
  }
  return win;
}
function reactionOffer(opener, actor) {
  return reactionWindow(opener)?.offers.find((o) => o.actorUuid === actor.uuid && o.status === "pending") ?? null;
}
export async function processClashDecision(operation, actor, data, user) {
  const opener = await domainActor(data.openerUuid);
  const win = reactionWindow(opener);
  if (!win || win.openingId !== data.openingId) return false;
  const offer = win.offers.find((o) => o.actorUuid === actor.uuid);
  if (!offer) return false;
  const state = getDomain(opener);
  const scene = game.scenes.get(state.sceneId);
  if (!scene || ![...(scene.tokens ?? [])].some((tk) => {
    const level = typeof tk.level === "string" ? tk.level : tk.level?.id;
    return tk.actor?.uuid === actor.uuid && (!state.levelId || level === state.levelId);
  })) return false;
  if (operation === "claim" || operation === "decline") {
    if (offer.status !== "pending" || clashBlocker(actor, opener)) return false;
    const claim = actor.getFlag(MODULE_ID, "domainReactionClaim");
    if (claim && nowMs() < claim.expires) return false;
    offer.status = operation === "claim" ? "claimed" : "declined";
    offer.userId = user.id;
    if (operation === "claim") {
      offer.claimId = foundry.utils.randomID();
      await actor.setFlag(MODULE_ID, "domainReactionClaim", { id: offer.claimId, expires: win.expires, openingId: win.openingId, openerUuid: opener.uuid });
    }
    await opener.setFlag(MODULE_ID, "domainReactionWindow", win);
    if (operation === "decline") await settleReactionWindow(opener);
    return operation === "claim" ? { claimId: offer.claimId } : true;
  }
  if (operation !== "finish" || offer.status !== "claimed" || offer.claimId !== data.claimId || offer.userId !== user.id) return false;
  // The opening effect, not the caller's asserted result, confirms a successful reaction.
  // Keep a successful-looking workflow claimed until the effect hook arrives or the window expires.
  if (data.cancelled === true && !domainOpen(actor)) {
    offer.status = "finished";
    await opener.setFlag(MODULE_ID, "domainReactionWindow", win);
    if (actor.getFlag(MODULE_ID, "domainReactionClaim")?.id === offer.claimId) await actor.unsetFlag(MODULE_ID, "domainReactionClaim");
    await settleReactionWindow(opener);
  }
  return true;
}
export async function settleReactionWindow(opener) {
  if (!isActiveGM() || !getDomain(opener)?.open) return false;
  const raw = foundry.utils.deepClone(opener.getFlag(MODULE_ID, "domainReactionWindow"));
  if (!raw) { await detectClash(opener); return true; }
  if (raw.openingId !== getDomain(opener)?.openingId || !Array.isArray(raw.offers)) {
    await opener.unsetFlag(MODULE_ID, "domainReactionWindow");
    await detectClash(opener);
    return true;
  }
  if (raw.status === "resolved") return true;
  if (reactionWindow(opener) && raw.offers.some((o) => ["pending", "claimed"].includes(o.status))) return false;
  raw.status = "resolved";
  for (const offer of raw.offers) {
    if (["pending", "claimed"].includes(offer.status)) offer.status = "expired";
    const actor = await domainActor(offer.actorUuid);
    if (actor?.getFlag(MODULE_ID, "domainReactionClaim")?.id === offer.claimId && offer.claimId) {
      await actor.unsetFlag(MODULE_ID, "domainReactionClaim");
    }
  }
  await opener.setFlag(MODULE_ID, "domainReactionWindow", raw);
  await detectClash(opener);
  return true;
}
export async function offerDomainClash(opener) {
  if (!isActiveGM()) return;
  const state = getDomain(opener);
  if (!state?.open || !state.openingId || !state.sceneId ||
      opener.getFlag(MODULE_ID, "domainReactionWindow")?.openingId === state.openingId) return;
  const candidates = clashCandidates(opener);
  const combat = game.combat;
  const sceneId = combat?.scene?.id ?? (typeof combat?.scene === "string" ? combat.scene : combat?.sceneId);
  const sameCombat = combat?.id && (!sceneId || sceneId === state.sceneId);
  const win = { status: "open", openingId: state.openingId, expires: nowMs() + 120000,
    combatId: sameCombat ? combat.id : null, round: sameCombat ? combat.round : null, turn: sameCombat ? combat.turn : null,
    offers: candidates.map((a) => ({ actorUuid: a.uuid, status: "pending" })) };
  await opener.setFlag(MODULE_ID, "domainReactionWindow", win);
  for (const actor of candidates) {
    const users = deciders(actor);
    const payload = { type: "jjkClashOffer", users, actorUuid: actor.uuid, openerUuid: opener.uuid,
      openingId: state.openingId, opener: opener.name };
    if (users.includes(game.user.id)) promptDomainClash(payload);
    if (users.some((id) => id !== game.user.id)) game.socket.emit(`module.${MODULE_ID}`, payload);
    await docClass("ChatMessage").create({ whisper: [...new Set([...users, ...game.users.filter((u) => u.isGM).map((u) => u.id)])],
      speaker: { alias: "JJK 5e" },
      content: `<div class="jjk5e-card"><h3><i class="fas fa-yin-yang"></i> ${t("Clash.OfferTitle")}</h3>
        <p>${t("Clash.Offer", { name: esc(actor.name), opener: esc(opener.name) })}</p>
        <button type="button" data-jjk5e-clash="${esc(actor.uuid)}" data-jjk5e-opener="${esc(opener.uuid)}" data-jjk5e-opening="${esc(state.openingId)}"><i class="fas fa-circle-half-stroke"></i> ${t("Clash.Expand")}</button></div>` });
  }
}

const CLASH_PROMPTS = new Set();
export async function promptDomainClash({ actorUuid, opener, openerUuid, openingId }) {
  if (CLASH_PROMPTS.has(actorUuid) || !openerUuid || !openingId) return;
  CLASH_PROMPTS.add(actorUuid);
  try {
    const actor = await fromUuid(actorUuid).catch(() => null);
    const rival = actor && rivalDomainFor(actor, openerUuid, openingId);
    if (!actor?.isOwner || !rival || !reactionOffer(rival, actor)) return;
    const go = await foundry.applications.api.DialogV2.confirm({ window: { resizable: true, title: t("Clash.OfferTitle"), icon: "fas fa-yin-yang" },
      classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      content: `<p>${t("Clash.Offer", { name: esc(actor.name), opener: esc(opener ?? "?") })}</p><p class="hint">${t("Clash.Hint")}</p>`,
      yes: { label: t("Clash.Expand"), icon: "fas fa-circle-half-stroke" }, no: { label: t("Clash.Decline") } });
    if (go) await reactDomainClash(actor, openerUuid, openingId);
    else await requestDomainAuthority("decline", { actorUuid, openerUuid, openingId });
  } finally { CLASH_PROMPTS.delete(actorUuid); }
}

/** Use the actor's Domain Expansion activity now (its CE, burnout and clash rules apply as usual). */
const CLASH_REACTIONS_PENDING = new Set();
export async function reactDomainClash(actor, openerUuid = null, openingId = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner || CLASH_REACTIONS_PENDING.has(actor.uuid)) return;
  CLASH_REACTIONS_PENDING.add(actor.uuid);
  try {
    const dom = domainActivityOf(actor);
    if (!dom) return ui.notifications.warn(t("Clash.NoDomain"));
    if (domainOpen(actor)) return ui.notifications.warn(t("Notify.DomainActive"));
    const opener = rivalDomainFor(actor, openerUuid, openingId, true);
    if (!opener || clashBlocker(actor, opener)) return ui.notifications.warn(t("Clash.Expired"));
    const data = { actorUuid: actor.uuid, openerUuid: opener.uuid, openingId: getDomain(opener).openingId };
    const claim = await requestDomainAuthority("claim", data);
    if (!claim?.claimId) return ui.notifications.warn(t("Clash.Expired"));
    let cancelled = false;
    try {
      const res = await dom.activity.use({ event: null }, { configure: false }, {});
      cancelled = !res;
    } catch (err) { cancelled = true; throw err; }
    finally { await requestDomainAuthority("finish", { ...data, claimId: claim.claimId, cancelled }); }
  } catch (err) { reportError("domain clash", err); }
  finally { CLASH_REACTIONS_PENDING.delete(actor.uuid); }
}

/** An open domain of someone else on this actor's scene (for the panel's reaction button). */
export function rivalDomainFor(actor, openerUuid = null, openingId = null, pendingOnly = false) {
  const sceneId = actor?.token?.parent?.id ?? globalThis.canvas?.scene?.id;
  const scene = game.scenes?.get?.(sceneId);
  if (!scene) return null;
  const candidates = [...(game.actors?.contents ?? []), ...[...(scene.tokens ?? [])].map((tk) => tk.actor)];
  for (const a of candidates) {
    if (!a?.uuid || a.uuid === actor.uuid || (openerUuid && a.uuid !== openerUuid)) continue;
    const st = getDomain(a);
    if (st?.open && st.sceneId === sceneId && (!openingId || st.openingId === openingId)
        && !clashBlocker(actor, a) && (!pendingOnly || reactionOffer(a, actor))) return a;
  }
  return null;
}
