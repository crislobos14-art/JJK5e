/**
 * JJK5e — the domain window and what single domains do when they are used. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkDomainDesk at the end of its own file and hands over what these functions share with the rest.
 */
import { secondsLeft } from "./jjk5e-turns.mjs";
import { cameFrom, setTargets, isCopy, isProp, MODULE_ID, DOMAIN_PROFILE_TYPES, DOMAIN_PROFILE_SAVES, DOMAIN_PROFILE_CONDITIONS, baseName, characterLevel, liveWard, findItemByName, ceMod, clamp } from "./jjk5e-base.mjs";
import { validateDomainProfile } from "./jjk5e-areas.mjs";
import { ignitionDie, PACHINKO_GAIN } from "./jjk5e-technique-passives.mjs";
import { chaosEffect, chaosImmediateDamage, chaosDuration, amplifiedChaosDuration, MANDALA_CHAOS_ACTIVITY, chaosActivity } from "./jjk5e-chaos.mjs";
import { reducedDamageDice } from "./jjk5e-rules.mjs";
import { simpleDomainAsk, simpleDomainAfter } from "./jjk5e-barrier-engine.mjs";
import { requestDomainAuthority, getDomain, setDomain, insideDomain, wardSources279, domainWard, sureHitBlocked, barrierMarkerMeta, canDirectDomain, simpleDomainAt, absorbSimpleDomain, canResolveOutsideBlast, refinementOf, damageBarrier, createBarrierMarker, promptBarrierAttack, promptOutsideBlast, findWeakSpot } from "./jjk5e-domain-field.mjs";
import { copiedItems } from "./jjk5e-spirits.mjs";
import { activityLabel } from "./jjk5e-rulings.mjs";
import { corruptionTotalOf } from "./jjk5e-corruption.mjs";
import { domainActivityOf } from "./jjk5e-clash-offer.mjs";

let ICONS, activityCost, actorOutput, actorToken, attackReplacement, chat, closeDomainOf, confirmDialog, docClass, domainOpen, esc, findPool, fxData, hasKind, inBurnout, isActiveGM, isFullTurn, kindEffect, midiActive, outputRounds, poolMax, poolValue, privateTo, promptNumber, queueCE, queueDomainWork, renderSoon, requireActor, safeDelete, setKindEffect, setting, spendCE, t, ui;
export function linkDomainDesk(d) { ({ ICONS, activityCost, actorOutput, actorToken, attackReplacement, chat, closeDomainOf, confirmDialog, docClass, domainOpen, esc, findPool, fxData, hasKind, inBurnout, isActiveGM, isFullTurn, kindEffect, midiActive, outputRounds, poolMax, poolValue, privateTo, promptNumber, queueCE, queueDomainWork, renderSoon, requireActor, safeDelete, setKindEffect, setting, spendCE, t, ui } = d); }

const DOMAIN_MODE_PENDING = new Set();
export async function setBarrierMode(actor, mode) {
  if (!actor?.isOwner || !["flip", "balanced", "normal"].includes(mode)) return false;
  if (!isActiveGM()) return requestDomainAuthority("mode", { actorUuid: actor.uuid, openingId: getDomain(actor)?.openingId, mode });
  const key = actor.uuid;
  if (DOMAIN_MODE_PENDING.has(key)) return false;
  DOMAIN_MODE_PENDING.add(key);
  try {
    let state = getDomain(actor);
    if (!state?.open || state.noBarrier || state.refinement < 100) return false;
    if (mode === "balanced" && state.balanced) return true;
    if (mode === "balanced" && !(await spendCE(actor, 5, t("Domain.Balanced")))) return false;
    const latest = getDomain(actor);
    if (!latest?.open || latest.noBarrier || latest.openingId !== state.openingId) return false;
    state = latest;
    state.flipped = mode === "flip";
    state.balanced = mode === "balanced";
    await setDomain(actor, state);
    return true;
  } finally { DOMAIN_MODE_PENDING.delete(key); }
}

/** V.6 Incomplete Domain: the environmental effect forces a save (CON if none) and does half on a failure, nothing on a success. */
function incompleteProfile(profile) {
  return { ...profile, save: profile.save === "none" ? "con" : profile.save, onSave: "none", rounds: Math.max(1, Math.ceil(profile.rounds / 2)), halved: true };
}
async function editDomainProfile(actor, mode = "form") {
  if (!game.user.isGM || !actor || getDomain(actor)?.open) return false;
  const profile = validateDomainProfile(actor.getFlag(MODULE_ID, "customDomainProfile")) ??
    { version: 1, name: "Custom Domain", damage: "1d6", damageType: "force", save: "none", dc: 15, onSave: "half", condition: "none", rounds: 1, environment: "", improvement: "" };
  const label = (x) => {
    if (x === "none") return t("Domain.ProfileNone");
    const cfg = CONFIG.DND5E ?? {};
    const raw = cfg.damageTypes?.[x]?.label ?? cfg.abilities?.[x]?.label ?? cfg.conditionTypes?.[x]?.label
      ?? (["half", "full"].includes(x) ? t(`Domain.ProfileOnSaveOpt.${x}`) : x);
    return esc(game.i18n.localize(String(raw)));
  };
  const options = (arr, value) => arr.map((x) => `<option value="${x}" ${x === value ? "selected" : ""}>${label(x)}</option>`).join("");
  if (mode === "export") {
    await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.ProfileExport") }, rejectClose: false,
      content: `<textarea readonly rows="12" style="width:100%">${esc(JSON.stringify(profile,null,2))}</textarea>`,
      ok: { callback: () => true } });
    return true;
  }
  if (mode === "clear") {
    if (!(await confirmDialog(t("Domain.ProfileClear"), `<p>${t("Domain.ProfileClearAsk", { name: esc(profile.name) })}</p>`))) return false;
    await actor.unsetFlag(MODULE_ID,"customDomainProfile");
    return true;
  }
  const content = mode === "import" ? `<textarea name="json" rows="12" style="width:100%">${esc(JSON.stringify(profile,null,2))}</textarea>` :
    `<p>${t("Domain.ProfileHint")}</p><label>${t("Domain.ProfileName")} <input name="name" maxlength="80" value="${esc(profile.name)}"></label>
    <label>${t("Domain.DamageFormula")} <input name="damage" value="${esc(profile.damage)}"></label>
    <label>${t("Domain.ProfileDamageType")} <select name="damageType">${options(DOMAIN_PROFILE_TYPES,profile.damageType)}</select></label>
    <label>${t("Domain.ProfileSave")} <select name="save">${options(DOMAIN_PROFILE_SAVES,profile.save)}</select></label>
    <label>${t("Domain.ProfileDC")} <input name="dc" type="number" min="1" max="40" value="${profile.dc}"></label>
    <label>${t("Domain.ProfileOnSave")} <select name="onSave">${options(["half","none","full"],profile.onSave)}</select></label>
    <label>${t("Domain.ProfileCondition")} <select name="condition">${options(DOMAIN_PROFILE_CONDITIONS,profile.condition)}</select></label>
    <label>${t("Domain.ProfileRounds")} <input name="rounds" type="number" min="1" max="10" value="${profile.rounds}"></label>
    <label>${t("Domain.ProfileEnvironment")} <textarea name="environment" rows="3" maxlength="500" placeholder="${esc(t("Domain.ProfileEnvironmentHint"))}">${esc(profile.environment ?? "")}</textarea></label>
    <label>${t("Domain.ProfileImprovement")} <textarea name="improvement" rows="3" maxlength="500" placeholder="${esc(t("Domain.ProfileImprovementHint"))}">${esc(profile.improvement ?? "")}</textarea></label>
    <p class="hint">${t("Domain.ProfileIncompleteHint")}</p>`;
  const result = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.ProfileEdit") }, rejectClose: false, content,
    ok: { callback: (e,b) => {
      const f = b.form.elements;
      if (mode === "import") { try { return JSON.parse(f.json.value); } catch { return {}; } }
      return { name: f.name.value, damage: f.damage.value, damageType: f.damageType.value, save: f.save.value,
        dc: f.dc.valueAsNumber, onSave: f.onSave.value, condition: f.condition.value, rounds: f.rounds.valueAsNumber,
        environment: f.environment?.value ?? "", improvement: f.improvement?.value ?? "" };
    } } });
  if (!result) return false;
  const normalized = validateDomainProfile(result);
  if (!normalized) { ui.notifications.warn(t("Domain.ProfileInvalid")); return false; }
  await actor.setFlag(MODULE_ID, "customDomainProfile", normalized);
  return true;
}
export function domainProfileTargets(actor, targets) {
  const state = getDomain(actor);
  if (!state?.open || state.lethal === false || (!state.incomplete && sureHitBlocked(actor))) return [];
  const list=[...targets];
  const sources=list.length>1?wardSources279(game.scenes?.get?.(state.sceneId)):null;
  return [...new Map(list.filter((tk) => insideDomain(state,tk) && !domainWard(tk,sources) &&
    (tk?.actor ?? tk?.document?.actor)?.uuid && !barrierMarkerMeta(tk) && !isProp(tk)).map((tk) => [(tk?.actor ?? tk?.document?.actor).uuid, tk])).values()];
}

function domainPulseStamp(actor) {
  const combat = game.combat;
  return combat?.started ? `${getDomain(actor)?.openingId}:${combat.id}:${combat.round}` : null;
}

function pulseKeyV6(actor,flag) {
  return domainPulseStamp(actor) ?? (flag==="theiaPulse" && Number.isFinite(game.time?.worldTime)
    ? getDomain(actor)?.openingId+":time:"+Math.floor(game.time.worldTime/6) : null);
}
export function domainPulseAllowed(actor, activity, flag, maxTargets = Infinity) {
  if (!canUseDomainActivity(actor, activity)) return false;
  const stamp = pulseKeyV6(actor,flag);
  if (stamp && actor.getFlag(MODULE_ID, flag) === stamp) return false;
  const targets = [...(game.user?.targets ?? [])];
  return targets.length > 0 && targets.length <= maxTargets && domainProfileTargets(actor, targets).length === targets.length;
}

export async function recordDomainPulse(actor, flag) {
  const stamp = pulseKeyV6(actor,flag);
  if (stamp) await actor.setFlag(MODULE_ID, flag, stamp);
}

export function ownDomainSource(actor, name) {
  const state = getDomain(actor);
  if (!state?.open || !state.domainItemUuid || !domainOpen(actor)) return null;
  const item = actor.items?.find(owned => owned.uuid === state.domainItemUuid);
  if (!item?.flags?.[MODULE_ID]?.domainActivity || baseName(item) !== name) return null;
  const scene = game.scenes?.get(state.sceneId);
  const token = state.tokenUuid ? scene?.tokens?.find(doc => doc.uuid === state.tokenUuid) :
    actor.token ?? actorToken(actor)?.document;
  return token?.actor?.uuid === actor.uuid && insideDomain(state, token) ? token : null;
}

const MUTUAL_LOVE_CASTS = new Map();

function mutualLoveTargets(actor, token) {
  const enemy = Number(token.disposition) === -1 ? 1 : -1;
  return domainProfileTargets(actor, [...token.parent.tokens].filter(doc => doc.actor?.uuid !== actor.uuid && !isCopy(doc) &&
    Number(doc.disposition) === enemy && (game.user.isGM || !doc.hidden) && (doc.actor?.system?.attributes?.hp?.value ?? 1) > 0));
}

export function trueMutualLovePulse(actor, activity) {
  const token = ownDomainSource(actor, "Domain Expansion: True Mutual Love");
  const stamp = token && domainPulseStamp(actor);
  if (!stamp || !canUseDomainActivity(actor, activity) || actor.getFlag(MODULE_ID, "trueMutualLovePulse") === stamp) return null;
  const copies = copiedItems(actor).filter(item => Number(item.flags[MODULE_ID].copied.uses) > 0);
  const targets = mutualLoveTargets(actor, token);
  if (!copies.length || (!targets.length && game.user.isGM)) return null;
  return { stamp, copies, targets };
}

export async function postTrueMutualLovePulse(actor, activity) {
  const result = await queueCE(actor, async () => {
    const pulse = trueMutualLovePulse(actor, activity);
    if (!pulse) return null;
    await actor.setFlag(MODULE_ID, "trueMutualLovePulse", pulse.stamp);
    return pulse;
  });
  if (!result) return false;
  const copies = result.copies.map(item => esc(item.name)).join(", ");
  const targets = result.targets.map(token => esc(token.name ?? token.actor.name)).join(", ") || t("TrueMutualLove.NoVisibleTargets");
  await chat(actor, `<div class="jjk5e-card"><p><strong>${esc(activity.item.name)}</strong></p><p>${t("TrueMutualLove.Resolve", { copies, targets })}</p>
    <button type="button" data-jjk5e-mutual-love>${t("TrueMutualLove.Cast")}</button></div>`, {
    ...privateTo(actor), flags: { [MODULE_ID]: { mutualLoveRequest: { actor: actor.uuid, stamp: result.stamp } } }
  });
  return true;
}

function mutualLoveChoices(actor) {
  const choices = [];
  for (const item of copiedItems(actor)) {
    if (!(Number(item.flags[MODULE_ID].copied.uses) > 0)) continue;
    const activities = item.system?.activities;
    for (const activity of activities?.contents ?? Object.values(activities ?? {})) {
      if (!activity.id || activity.canUse === false || activity.isRider ||
          !["attack", "save", "damage", "utility"].includes(activity.type) || typeof activity.use !== "function" ||
          !["action", "bonus"].includes(activity.activation?.type) || isFullTurn(activity) || attackReplacement(activity)) continue;
      const affects = activity.target?.affects?.type ?? item.system.target?.affects?.type;
      if (["self", "ally", "object", "space", "willing"].includes(affects)) continue;
      // Activities that only ask for a check may have a separate adjudication or follow-up.
      if (["save", "utility"].includes(activity.type) && !activity.damage?.parts?.length && !activity.effects?.length && !activity.effects?.size) continue;
      choices.push({ item, activity });
    }
  }
  return choices;
}

export function mutualLoveCastPlan(actor, activity, usage) {
  const plan = usage?.jjk5eMutualLoveCast && MUTUAL_LOVE_CASTS.get(actor?.uuid);
  return plan?.id === usage?.jjk5eMutualLoveCast && plan?.item === activity.item?.id && plan?.activity === activity.id ? plan : null;
}

const mutualLoveTargetKey = targets => targets.map(token => token.uuid).sort().join("|");
export function mutualLoveCastAllowed(actor, activity, usage) {
  const plan = mutualLoveCastPlan(actor, activity, usage);
  const source = plan && ownDomainSource(actor, "Domain Expansion: True Mutual Love");
  if (!source || !isActiveGM() || sureHitBlocked(actor) || getDomain(actor)?.lethal === false ||
      domainPulseStamp(actor) !== plan.stamp || actor.getFlag(MODULE_ID, "trueMutualLovePulse") !== plan.stamp) return false;
  return mutualLoveTargetKey(mutualLoveTargets(actor, source)) === plan.targetKey &&
    Number(actor.items.get(plan.item)?.flags?.[MODULE_ID]?.copied?.uses) > 0;
}

export async function castMutualLove(message) {
  const request = message.getFlag?.(MODULE_ID, "mutualLoveRequest");
  if (!isActiveGM() || !request || MUTUAL_LOVE_CASTS.has(request.actor) || message.getFlag(MODULE_ID, "mutualLoveStatus")) return false;
  const plan = { id: foundry.utils.randomID(), stamp: request.stamp };
  MUTUAL_LOVE_CASTS.set(request.actor, plan);
  try {
    const actor = await fromUuid(request.actor).catch(() => null);
    if (!actor || (message.author && !canDirectDomain(message.author, actor))) return false;
    const token = ownDomainSource(actor, "Domain Expansion: True Mutual Love");
    const previous = actor.getFlag(MODULE_ID, "mutualLoveCast");
    if (!token || token.parent.id !== canvas?.scene?.id || domainPulseStamp(actor) !== request.stamp ||
        actor.getFlag(MODULE_ID, "trueMutualLovePulse") !== request.stamp || previous?.stamp === request.stamp) {
      ui.notifications.warn(t("TrueMutualLove.Unavailable"));
      return false;
    }
    const choices = mutualLoveChoices(actor);
    if (!choices.length) { ui.notifications.warn(t("TrueMutualLove.ManualOnly")); return false; }
    const options = choices.map(({ item, activity }, index) => `<option value="${index}">${esc(item.name)} · ${esc(activityLabel(activity))}</option>`).join("");
    const picked = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
      window: { resizable: true, title: t("TrueMutualLove.Cast") }, rejectClose: false,
      content: `<label>${t("TrueMutualLove.Choose")} <select name="copy">${options}</select></label>`,
      ok: { callback: (_event, button) => Number(button.form.elements.copy.value) } });
    const choice = choices[picked];
    if (!choice || !mutualLoveChoices(actor).some(candidate => candidate.item === choice.item && candidate.activity === choice.activity)) return false;
    const targets = mutualLoveTargets(actor, token);
    const placeables = targets.map(doc => doc.object ?? canvas.tokens?.get?.(doc.id));
    if (!targets.length || placeables.some(target => !target)) return false;
    Object.assign(plan, { item: choice.item.id, activity: choice.activity.id, targetKey: mutualLoveTargetKey(targets) });
    const usage = { jjk5eMutualLoveCast: plan.id, consume: { action: false, spellSlot: false },
      scaling: 0, create: { measuredTemplate: false },
      midiOptions: { targetsToUse: new Set(placeables), workflowOptions: { targetConfirmation: "none" } } };
    const copy = await choice.item.clone({}, { keepId: true, parent: actor });
    const activity = copy.system.activities.get(plan.activity);
    if (!activity || !mutualLoveCastAllowed(actor, activity, usage)) return false;
    activity.updateSource({ "activation.type": "special", "activation.override": true,
      "range.units": "spec", "range.override": true,
      "target.template.type": "", "target.affects.type": "creature", "target.affects.count": String(targets.length),
      "target.affects.choice": true, "target.override": true });
    await message.setFlag(MODULE_ID, "mutualLoveStatus", "pending");
    await actor.setFlag(MODULE_ID, "mutualLoveCast", { stamp: plan.stamp, state: "pending" });
    const selected = [...(game.user.targets ?? [])].map(target => target.id);
    const ids = placeables.map(target => target.id);
    let result;
    try {
      // Native dnd5e reads the current targets. Midi-QOL also receives the same explicit target set.
      if (!midiActive()) setTargets(ids);
      result = await activity.use(usage, { configure: false }, {
        ...(targets.some(doc => doc.hidden) ? { rollMode: "gm" } : {}),
        data: { speaker: docClass("ChatMessage").getSpeaker({ actor, token }) }
      });
    } finally {
      if (!midiActive() && [...(game.user.targets ?? [])].map(target => target.id).sort().join("|") === ids.slice().sort().join("|")) {
        setTargets(selected);
      }
    }
    if (!result) {
      if (plan.consumed) return false;
      if (previous) await actor.setFlag(MODULE_ID, "mutualLoveCast", previous);
      else await actor.unsetFlag(MODULE_ID, "mutualLoveCast");
      await message.unsetFlag(MODULE_ID, "mutualLoveStatus");
      return false;
    }
    await actor.setFlag(MODULE_ID, "mutualLoveCast", { stamp: plan.stamp, state: "cast" });
    await message.setFlag(MODULE_ID, "mutualLoveStatus", "cast");
    return true;
  } finally { MUTUAL_LOVE_CASTS.delete(request.actor); }
}

export const isZeroHourPulse = (activity) => !!activity?.id && activity.item?.flags?.[MODULE_ID]?.zeroHourPulse === activity.id;

export function fireHeartPulseAllowed(actor, activity) {
  return !getDomain(actor)?.incomplete && !!domainPulseStamp(actor) && domainPulseAllowed(actor, activity, "fireHeartPulse");
}

export async function postFireHeartPulse(actor, activity) {
  return queueCE(actor, async () => {
    if (!fireHeartPulseAllowed(actor, activity)) return false;
    const stamp = domainPulseStamp(actor);
    const targets = [...game.user.targets].map(token => (token.document ?? token).uuid);
    if (targets.some(uuid => !uuid)) return false;
    const request = { caster: actor.uuid, opening: getDomain(actor).openingId, stamp, targets };
    await actor.setFlag(MODULE_ID, "fireHeartPulse", stamp);
    try {
      const card = await chat(actor, `<p><strong>${esc(activity.item.name)}</strong></p><p>${t("FireHeart.Hint", { count: targets.length })}</p>
        <button type="button" data-jjk5e-fire-heart>${t("FireHeart.Apply")}</button>`,
        { ...privateTo(actor), flags: { [MODULE_ID]: { fireHeartRequest: request } } });
      if (!card) throw new Error("Fire of the Heart could not create its chat card");
      return true;
    } catch (err) {
      if (actor.getFlag(MODULE_ID, "fireHeartPulse") === stamp) await actor.unsetFlag(MODULE_ID, "fireHeartPulse");
      throw err;
    }
  });
}

export async function applyFireHeartCard(message) {
  const request = message?.getFlag?.(MODULE_ID, "fireHeartRequest");
  if (!isActiveGM() || !message.id || !Array.isArray(request?.targets)) return false;
  return queueDomainWork(async () => {
    if (message.getFlag(MODULE_ID, "fireHeartStatus")) return false;
    const caster = await fromUuid(request.caster).catch(() => null);
    if (!caster || (message.author && !canDirectDomain(message.author, caster))) return false;
    const state = getDomain(caster);
    const item = caster.items.find(owned => owned.uuid === state?.domainItemUuid && owned.flags?.[MODULE_ID]?.fireHeartPulse);
    if (!item || state.incomplete || !domainOpen(caster) || state.openingId !== request.opening || domainPulseStamp(caster) !== request.stamp ||
        caster.getFlag(MODULE_ID, "fireHeartPulse") !== request.stamp || caster.getFlag(MODULE_ID, "fireHeartApplied") === request.stamp) return false;
    const targets = domainProfileTargets(caster, [...(game.scenes.get(state.sceneId)?.tokens ?? [])].filter(token => request.targets.includes(token.uuid)));
    const count = Number(caster.system?.attributes?.prof);
    if (!targets.length || !Number.isSafeInteger(count) || count < 1) return false;
    await message.setFlag(MODULE_ID, "fireHeartStatus", "pending");
    await caster.setFlag(MODULE_ID, "fireHeartApplied", request.stamp);
    const profile = { name: item.name, damage: `${count}d${ignitionDie(characterLevel(caster))}`, damageType: "fire", save: "none", condition: "none" };
    const pulseCurrent = () => isActiveGM() && domainOpen(caster) && domainPulseStamp(caster) === request.stamp;
    const applied = await executeDomainProfile(caster, targets, message.id, { sharedDamageProfile: profile, pulseCurrent });
    if (applied) await message.setFlag(MODULE_ID, "fireHeartStatus", "applied");
    return applied;
  });
}

export function zeroHourUseAllowed(actor, activity, messageConfig) {
  if (!isZeroHourPulse(activity)) return true;
  if (!domainPulseAllowed(actor, activity, "zeroHourPulse", 3)) {
    ui.notifications.warn(t("ShadowKiller.ZeroHourTargets"));
    return false;
  }
  if (messageConfig) {
    messageConfig.data ??= {};
    foundry.utils.setProperty(messageConfig.data, `flags.${MODULE_ID}.zeroHourOpening`, getDomain(actor)?.openingId);
  }
  return true;
}

export const zeroGravityMode = activity => activity?.item?.flags?.[MODULE_ID]?.zeroGravityActivities?.[activity.id];
export const zeroGravityDisoriented = actor => actor?.effects?.some(effect => effect.flags?.[MODULE_ID]?.zeroGravityLift?.disoriented && liveWard(effect));
export function zeroGravityAllowsConcentration(actor) {
  if (!zeroGravityDisoriented(actor)) return true;
  ui.notifications.warn(t("ZeroGravity.NoConcentration"));
  return false;
}

function zeroGravityLift(actor, opening, token) {
  return actor?.effects?.find(effect => effect.flags?.[MODULE_ID]?.zeroGravityLift?.token === token &&
    effect.flags[MODULE_ID].openingId === opening && liveWard(effect));
}

export function zeroGravityUseAllowed(actor, activity) {
  if (!canUseDomainActivity(actor, activity)) return false;
  if (zeroGravityMode(activity) === "release") return true;
  const stamp = domainPulseStamp(actor);
  const selected = [...(game.user?.targets ?? [])].map(token => token.document ?? token);
  return !!stamp && actor.getFlag(MODULE_ID, "zeroGravityPulse") !== stamp && selected.length > 0 &&
    domainProfileTargets(actor, selected).length === selected.length;
}

export async function postZeroGravity(actor, activity) {
  const request = await queueCE(actor, async () => {
    if (!zeroGravityUseAllowed(actor, activity)) return null;
    const mode = zeroGravityMode(activity);
    const state = getDomain(actor);
    let selected = [...(game.user?.targets ?? [])].map(token => token.document ?? token);
    const stamp = domainPulseStamp(actor);
    if (mode === "pulse") await actor.setFlag(MODULE_ID, "zeroGravityPulse", stamp);
    else {
      if (!selected.length) selected = [...(game.scenes.get(state.sceneId)?.tokens ?? [])];
      selected = selected.filter(token => zeroGravityLift(token.actor, state.openingId, token.uuid));
    }
    if (!selected.length) return null;
    return { caster: actor.uuid, item: activity.item.id, mode, opening: state.openingId, stamp,
      targets: selected.map(token => token.uuid) };
  });
  if (!request) return false;
  const label = request.mode === "pulse" ? "Apply" : "Release";
  await chat(actor, `<div class="jjk5e-card"><p><strong>${esc(activity.item.name)}</strong></p>
    <p>${t(`ZeroGravity.${label}Hint`, { count: request.targets.length })}</p>
    <button type="button" data-jjk5e-zero-gravity>${t(`ZeroGravity.${label}`)}</button></div>`, {
    ...privateTo(actor), flags: { [MODULE_ID]: { zeroGravityRequest: request } }
  });
  return true;
}

function zeroGravityEndTurn(token) {
  const combat = game.combat;
  const turn = combat?.turns?.findIndex(spot => spot.tokenId === token.id) ?? -1;
  if (!combat?.started || turn < 0 || (combat.scene?.id ?? combat.sceneId ?? token.parent?.id) !== token.parent?.id) return null;
  return { combatId: combat.id, round: combat.round + Number(combat.turn >= turn), turn };
}

async function applyZeroGravityToTarget(caster, item, token, opening) {
  const target = token.actor;
  const templates = [...item.effects];
  const lift = templates.find(effect => effect.flags?.[MODULE_ID]?.zeroGravityRole === "lift");
  if (!lift) return false;
  const disoriented = !!findItemByName(caster, "Gravity Field");
  if (!zeroGravityLift(target, opening, token.uuid)) {
    const { _id, ...data } = lift.toObject();
    data.origin = item.uuid;
    Object.assign(data.flags[MODULE_ID], { kind: "domainProfileCondition", openingId: opening,
      zeroGravityLift: { caster: caster.uuid, token: token.uuid, disoriented } });
    if (!disoriented) { data.changes = []; if (data.system?.changes) data.system.changes = []; }
    await target.createEmbeddedDocuments("ActiveEffect", [fxData(data)]);
  }
  if (disoriented && target.concentration?.effects?.size) await target.endConcentration?.();
  const stun = templates.find(effect => effect.flags?.[MODULE_ID]?.zeroGravityRole === "stun");
  if (!stun || !disoriented || !findItemByName(caster, "Boosted System") ||
      [...(target.system?.traits?.ci?.value ?? [])].includes("stunned")) return true;
  const { _id, ...data } = stun.toObject();
  data.origin = item.uuid;
  const end = zeroGravityEndTurn(token);
  if (end) {
    data.flags[MODULE_ID].zeroGravityStunTurn = end;
    delete data.flags.dae;
    data.duration = {};
  }
  const prior = target.effects.find(effect => effect.flags?.[MODULE_ID]?.zeroGravityRole === "stun" && cameFrom(effect, item.uuid));
  if (prior) await safeDelete(prior);
  await target.createEmbeddedDocuments("ActiveEffect", [fxData(data)]);
  return true;
}

const ZERO_GRAVITY_RESOLVING = new Set();
export async function applyZeroGravityCard(message) {
  const request = message.getFlag?.(MODULE_ID, "zeroGravityRequest");
  if (!isActiveGM() || !Array.isArray(request?.targets) || !["pulse", "release"].includes(request.mode) ||
      !message.uuid || ZERO_GRAVITY_RESOLVING.has(request.caster) || message.getFlag(MODULE_ID, "zeroGravityStatus")) return false;
  ZERO_GRAVITY_RESOLVING.add(request.caster);
  try {
    const caster = await fromUuid(request.caster).catch(() => null);
    if (!caster || (message.author && !canDirectDomain(message.author, caster))) return false;
    const state = getDomain(caster);
    const item = caster.items.get(request.item);
    if (!item?.flags?.[MODULE_ID]?.zeroGravityActivities || !domainOpen(caster) || state?.openingId !== request.opening ||
        state?.domainItemUuid !== item.uuid) return false;
    const scene = game.scenes.get(state.sceneId);
    const selected = [...(scene?.tokens ?? [])].filter(token => request.targets.includes(token.uuid));
    const lift = request.mode === "pulse";
    if (lift && (domainPulseStamp(caster) !== request.stamp || caster.getFlag(MODULE_ID, "zeroGravityPulse") !== request.stamp ||
        caster.getFlag(MODULE_ID, "zeroGravityApplied") === request.stamp)) return false;
    const targets = lift ? domainProfileTargets(caster, selected) : selected.filter(token => zeroGravityLift(token.actor, request.opening, token.uuid));
    if (!targets.length) return false;
    await message.setFlag(MODULE_ID, "zeroGravityStatus", "pending");
    if (lift) await caster.setFlag(MODULE_ID, "zeroGravityApplied", request.stamp);
    for (const token of targets) {
      if (!domainOpen(caster) || getDomain(caster)?.openingId !== request.opening) break;
      if (!lift) await safeDelete(zeroGravityLift(token.actor, request.opening, token.uuid));
      else if (domainProfileTargets(caster, [token]).length) await applyZeroGravityToTarget(caster, item, token, request.opening);
    }
    await message.setFlag(MODULE_ID, "zeroGravityStatus", "applied");
    return true;
  } finally { ZERO_GRAVITY_RESOLVING.delete(request.caster); }
}

export function theiaRollPenalty(actor, token) {
  const penalty = Math.floor(corruptionTotalOf(actor) / 10);
  const doc = token?.document ?? token;
  const scene = doc?.parent;
  if (!penalty || !scene?.id) return 0;
  const casters = new Set([...(game.actors ?? []), ...Array.from(scene.tokens ?? [], token => token.actor)]);
  for (const caster of casters) {
    const domain = caster?.getFlag?.(MODULE_ID, "domainState");
    if (!domain?.open || domain.sceneId !== scene.id || !domainOpen(caster)) continue;
    const item = caster.items.find(owned => owned.uuid === domain.domainItemUuid);
    if (item && baseName(item) === "Domain Expansion: Theia Mania" && insideDomain(domain, doc)) return penalty;
  }
  return 0;
}

const CHAOS_USE_PENDING = new Set();

function chaosText(number) {
  return chaosEffect(number, String(game.i18n?.lang ?? "").startsWith("es"));
}

async function chooseChaosEffects(maximum, count = 1, choices = null) {
  const list = choices ?? Array.from({ length: maximum }, (_, index) => index + 1);
  const options = list.map(number => `<option value="${number}">${number} · ${esc(chaosText(number))}</option>`).join("");
  const fields = Array.from({ length: count }, (_, index) => `<label>${t("Chaos.Choice", { n: index + 1 })}
    <select name="chaos${index}" required><option value="">—</option>${options}</select></label>`).join("");
  const values = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Chaos.Title") }, content: fields,
    ok: { callback: (_event, button) => Array.from({ length: count }, (_, index) => Number(button.form.elements[`chaos${index}`].value)) }
  });
  if (!Array.isArray(values) || values.length !== count || new Set(values).size !== count || !values.every(value => list.includes(value))) {
    if (values) ui.notifications.warn(t("Chaos.Invalid"));
    return null;
  }
  return values;
}

async function rollChaosNumber(actor, ignoreOne = false) {
  const speaker = docClass("ChatMessage").getSpeaker({ actor });
  const formula = ignoreOne ? "1d100rr1" : "1d100";
  const dice = await new Roll(formula).evaluate();
  await dice.toMessage({ speaker, flavor: t("Chaos.Title") });
  const tides = actor.items.some(item => baseName(item) === "Tides of Chaos" && item.flags?.jjk5e);
  if (!tides) return dice.total;
  const other = await new Roll(formula).evaluate();
  await other.toMessage({ speaker, flavor: t("Chaos.Tides") });
  if (other.total === dice.total) return dice.total;
  const picked = await chooseChaosEffects(100, 1, [dice.total, other.total]);
  return picked?.[0] ?? null;
}

async function announceChaos(actor, number, openingId) {
  const effect = chaosText(number);
  if (!effect) return false;
  const inMandala = openingId && chaosOpening(actor) === openingId;
  if (openingId && !inMandala) return false;
  const targets = inMandala ? domainProfileTargets(actor, game.user?.targets ?? []) : [];
  const names = targets.map(token => esc(token?.document?.name ?? token?.name ?? token?.actor?.name)).filter(Boolean);
  const mod = ceMod(actor);
  await chat(actor, `<article class="jjk5e-card"><h3>${t("Chaos.Result", { n: number })}</h3>
    <p>${esc(effect)}</p><p class="hint">${t("Chaos.Modifier", { mod })}</p>
    ${inMandala ? `<p>${t("Chaos.MandalaTargets", { targets: names.join(", ") || "—" })}</p>` : ""}</article>`);
  const damage = chaosImmediateDamage(number);
  // 3.3: Chaos Amplification sube los dados de daño o la duración (1 EM). Si el resultado tiene ambos, se elige uno.
  const knowsAmplification = mod > 0 && actor.items.some(item => baseName(item) === "Chaos Amplification" && item.flags?.jjk5e);
  const longer = knowsAmplification ? amplifiedChaosDuration(chaosDuration(number), mod) : null;
  const amplified = knowsAmplification && (damage || longer) ? await chooseChaosAmplification(!!damage, longer, mod) : null;
  const paid = amplified && await spendCE(actor, 1, t("Chaos.Title"));
  const amplifiedDuration = paid && amplified === "duration" ? longer : null;
  if (amplifiedDuration) await chat(actor, `<p>${t("Chaos.AmplifiedDuration", { n: number, duration: chaosDurationLabel(amplifiedDuration) })}</p>`);
  if (damage && mod > 0) {
    const [faces, type] = damage;
    const count = paid && amplified === "damage" ? 2 * mod : mod;
    const roll = await new Roll(reducedDamageDice(`${count}d${faces}`, actorOutput(actor).tiers)).evaluate();
    const label = CONFIG.DND5E.damageTypes?.[type]?.label ?? type;
    await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Chaos.Damage", { type: esc(label) }) });
  }
  // Both results affect the caster only and use existing HP/CE rules. Other effects may require a GM choice.
  if (number === 58) {
    const temp = Math.max(Number(actor.system?.attributes?.hp?.temp) || 0, characterLevel(actor));
    await actor.update({ "system.attributes.hp.temp": temp });
  }
  if (number === 96) {
    const pool = findPool(actor);
    const spent = pool ? poolMax(pool) - poolValue(pool) : 0;
    if (spent > 0) await spendCE(actor, -spent, t("Chaos.Title"));
  }
  if (number === 1 && game.combat?.started) {
    const { id, round } = game.combat;
    const end = round + outputRounds(actor, amplifiedDuration ? 20 : 10);
    await actor.setFlag(MODULE_ID, "chaosRecurring", { combatId: id, lastRound: round, end });
  }
  return true;
}

function chaosDurationLabel(duration) {
  return t(duration.units === "minute" ? "Chaos.Minutes" : "Chaos.Rounds", { n: duration.value });
}
/** "damage", "duration" or null. One question with the result of each option. */
async function chooseChaosAmplification(damage, longer, mod) {
  if (damage && !longer) return await confirmDialog(t("Chaos.Title"), `<p>${t("Chaos.AmplifyDamage", { mod })}</p>`) ? "damage" : null;
  const duration = chaosDurationLabel(longer);
  if (!damage) return await confirmDialog(t("Chaos.Title"), `<p>${t("Chaos.AmplifyDuration", { duration })}</p>`) ? "duration" : null;
  const pick = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Chaos.Title") }, content: `<p>${t("Chaos.AmplifyChoose", { mod, duration })}</p>`,
    buttons: [{ action: "damage", label: t("Chaos.AmplifyDamageButton", { mod }) },
      { action: "duration", label: t("Chaos.AmplifyDurationButton", { duration }) },
      { action: "none", label: t("Chaos.AmplifyNone"), default: true }] });
  return pick === "damage" || pick === "duration" ? pick : null;
}

function chaosOpening(actor) {
  const state = getDomain(actor);
  if (!state?.open || !domainOpen(actor) || sureHitBlocked(actor) || state.lethal === false) return null;
  const domain = actor.items.find(item => item.uuid === state.domainItemUuid && item.flags?.jjk5e?.technique === "Vairocana");
  const activities = domain?.system?.activities;
  return activities?.has?.(MANDALA_CHAOS_ACTIVITY) || activities?.[MANDALA_CHAOS_ACTIVITY] ? state.openingId : null;
}

async function finishChaosChain(actor, queued, openingId, recurring = false, requireMandala = false) {
  for (let i = 0; i < queued.length; i++) {
    const number = queued[i];
    const activeOpening = requireMandala || chaosOpening(actor) === openingId ? openingId : null;
    if (!(await announceChaos(actor, number, activeOpening))) return false;
    if (number >= 97 && number <= 99) {
      const choices = recurring ? Array.from({ length: 93 }, (_, index) => index + 2) : null;
      queued.push(...(await chooseChaosEffects(94, number - 96, choices) ?? []));
    }
    const rerolls = number === 62 ? 2 : number === 95 ? 3 : 0;
    if (rerolls && queued.length + rerolls > 30) {
      await chat(actor, `<p>${t("Chaos.RerollManually", { n: rerolls })}</p>`);
      continue;
    }
    for (let j = 0; j < rerolls; j++) {
      const next = await rollChaosNumber(actor, recurring);
      if (next) queued.push(next);
    }
  }
  return true;
}

export async function tickRecurringChaos(combat) {
  const actor = combat?.combatant?.actor, state = actor?.getFlag?.(MODULE_ID, "chaosRecurring");
  if (!actor?.isOwner || !state || !combat.started || state.combatId !== combat.id ||
      state.lastRound >= combat.round || CHAOS_USE_PENDING.has(actor.uuid)) return;
  const owner = game.users?.find?.(user => user.active && !user.isGM && actor.testUserPermission?.(user, "OWNER"));
  if (owner ? owner.id !== game.user.id : !isActiveGM()) return;
  CHAOS_USE_PENDING.add(actor.uuid);
  try {
    if (combat.round > state.end) return await actor.unsetFlag(MODULE_ID, "chaosRecurring");
    await actor.setFlag(MODULE_ID, "chaosRecurring", { ...state, lastRound: combat.round });
    const rolled = await rollChaosNumber(actor, true);
    if (rolled > 1) return await finishChaosChain(actor, [rolled], chaosOpening(actor), true);
  } finally { CHAOS_USE_PENDING.delete(actor.uuid); }
}

export async function resolveChaosUse(actor, activity) {
  const mode = chaosActivity(activity);
  if (!mode || !actor?.isOwner || CHAOS_USE_PENDING.has(actor.uuid)) return false;
  CHAOS_USE_PENDING.add(actor.uuid);
  try {
    const openingId = chaosOpening(actor);
    const combat = game.combat;
    const roundNumber = combat?.round;
    const round = combat?.started && openingId ? `${openingId}:${combat.id}:${roundNumber}` : null;
    let queued;
    if (mode === "mandala") {
      if (!openingId || !canUseDomainActivity(actor, activity) || (round && actor.getFlag(MODULE_ID, "chaosMandalaRound") === round)) return false;
      queued = await chooseChaosEffects(90);
      if (!queued || chaosOpening(actor) !== openingId || !canUseDomainActivity(actor, activity) ||
          (round && (combat.id !== game.combat?.id || roundNumber !== game.combat?.round))) return false;
      if (round) await actor.setFlag(MODULE_ID, "chaosMandalaRound", round);
    } else {
      const number = await rollChaosNumber(actor);
      if (!number) return false;
      queued = [number];
    }
    return await finishChaosChain(actor, queued, openingId, false, mode === "mandala");
  } finally { CHAOS_USE_PENDING.delete(actor.uuid); }
}

async function executeDomainProfile(actor, targets, requestId, { sharedDamageProfile, pulseCurrent } = {}) {
  if (!isActiveGM() || pulseCurrent?.() === false || typeof requestId !== "string" || requestId.length > 80) return false;
  const state = getDomain(actor), stored = validateDomainProfile(state?.customProfile);
  const profile = sharedDamageProfile ?? (stored && state.incomplete ? incompleteProfile(stored) : stored);
  const eligible = domainProfileTargets(actor,targets);
  if (!profile || !eligible.length || (state.profileRequests ?? []).includes(requestId)) return false;
  state.profileRequests = [...(state.profileRequests ?? []).slice(-99),requestId];
  await setDomain(actor,state);
  const sharedSimple=new Map();
  let sharedRoll = null;
  for (const tk of eligible) {
    if (getDomain(actor)?.openingId !== state.openingId || pulseCurrent?.() === false) break;
    const target = tk.actor ?? tk.document?.actor;
    // Simple Domain uses a finite barrier; leave it to its existing adjudication rather than bypassing it.
    if (target.effects?.some((fx) => liveWard(fx) && fx.flags?.jjk5e?.kind!=="simpleDomainBarrier" && /^Simple Domain(?: \(10 ft\))?$/.test(fx.name))) {
      await chat(actor,`<p>${esc(target.name)}: ${t("Domain.ProfileSimpleDomain")}</p>`); continue;
    }
    if (typeof target.applyDamage !== "function") continue;
    let success = false;
    if (profile.save !== "none") {
      if (typeof target.rollSavingThrow !== "function") continue;
      // One quick roll per creature, without a dialog for each (the GM resolves the whole domain at once).
      const result = await target.rollSavingThrow({ ability: profile.save, target: profile.dc }, { configure: false });
      const roll = Array.isArray(result) ? result[0] : result;
      if (!Number.isFinite(roll?.total)) continue;
      success = roll.total >= profile.dc;
    }
    // Saving throws may suspend the workflow while a token moves or a ward is activated.
    const latest = getDomain(actor);
    if (latest?.openingId !== state.openingId || !domainProfileTargets(actor,[tk]).length) continue;
    // Increased Potency (300): domain damage gets extra dice equal to the CE modifier.
    const die = profile.damage.match(/d(\d+)/)?.[1];
    const potency = !state.incomplete && (Number(state.refinement) || 0) >= 300 && ceMod(actor) > 0 && die ? ` + ${ceMod(actor)}d${die}` : "";
    const roll = sharedRoll ?? await new Roll(reducedDamageDice(profile.damage + potency, actorOutput(actor).tiers)).evaluate();
    if (!sharedRoll) await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({actor}), flavor: esc(profile.name) + (profile.halved ? ` (${t("Domain.ProfileHalved")})` : "") });
    if (sharedDamageProfile) sharedRoll = roll;
    if (getDomain(actor)?.openingId !== state.openingId || pulseCurrent?.() === false || !domainProfileTargets(actor,[tk]).length) continue;
    let value = Math.max(0, Math.floor(roll.total * (success ? ({half:0.5,none:0,full:1})[profile.onSave] : 1) * (profile.halved ? 0.5 : 1)));
    // V.6: several creatures inside one Simple Domain hit by one area effect: the barrier takes the damage once, and the
    // overflow (if it breaks) reaches each of them. The event id is the barrier's, not the target's.
    // V.6: several creatures inside one Simple Domain hit by one area effect: the barrier takes the damage once, as
    // much as the largest share (targets roll and save separately). Each creature then takes what exceeds the total
    // the barrier absorbed. A larger share later in the list absorbs only the difference, with its own event id.
    const simple=simpleDomainAt(tk);
    if(simple&&value>0){
      const before=sharedSimple.get(simple.uuid),ask=simpleDomainAsk(before,value);
      let took=0;
      if(ask>0){
        const r=await absorbSimpleDomain(simple,ask,`${state.openingId}:${requestId}:${simple.uuid}:${value}`);
        if(!r)continue;
        took=r.absorbed;
      }
      const step=simpleDomainAfter(before,value,took);
      sharedSimple.set(simple.uuid,step.shared);
      value=step.overflow;
    }
    if (pulseCurrent?.() === false) break;
    if (value) await target.applyDamage([{ value, type: profile.damageType }], { jjk5eSimpleDone: true });
    if (!success && profile.condition !== "none") {
      const rounds = outputRounds(actor, profile.rounds);
      await target.createEmbeddedDocuments("ActiveEffect", [fxData({ name: profile.name, img: `${ICONS}/domain.svg`,
        statuses: [profile.condition], duration: { rounds, seconds: rounds*6 },
        flags: { jjk5e: { kind: "domainProfileCondition", openingId: state.openingId } } })]);
    }
  }
  return true;
}
export function domainActivities(actor) {
  const state = getDomain(actor);
  const item = state?.domainItemUuid ? [...actor.items].find((i) => i.uuid === state.domainItemUuid) : domainActivityOf(actor)?.item;
  if (!item?.flags?.jjk5e?.domainActivity) return [];
  return [...(item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {}))]
    .filter((a) => a?.id && a.id !== item.flags.jjk5e.domainActivity);
}
export function initiativePulse240(activity) {
  const f=activity?.item?.flags?.jjk5e;
  return !!activity?.id && (f?.amberCharges?.[activity.id]==="domain" ||
    f?.facelessActivities?.theia===activity.id || f?.zeroHourPulse===activity.id ||
    /\b(?:initiative|iniciativa)\s*[:·-]?\s*20\b/i.test(activity.name??""));
}
/** Pachinko Manifest: «you can now manifest Pachinko Attacks outside your domain». */
const manifestsPachinko = (actor, activity) => !!actor && Object.hasOwn(PACHINKO_GAIN, activity?.id) && !domainOpen(actor) && !inBurnout(actor) && !hasKind(actor, "domainAmplification") && actor.items.some((i) => baseName(i) === "Pachinko Manifest");
export function canUseDomainActivity(actor, activity) {
  if (manifestsPachinko(actor, activity)) return true;
  if (!actor || !getDomain(actor)?.open || !domainOpen(actor) || inBurnout(actor) || hasKind(actor,"domainAmplification")) return false;
  const state = getDomain(actor);
  if (state.domainItemUuid && activity.item?.uuid !== state.domainItemUuid) return false;
  if (!domainActivities(actor).some((a) => a.id === activity.id)) return false;
  if (initiativePulse240(activity) && sureHitBlocked(actor)) return false;
  return true;
}
function uniquePulseV6(tokens) {
  return [...new Map(tokens.map(t=>[t.actor?.uuid ?? t.uuid ?? t,t])).values()];
}
export function amberDomainTick(actor, activity) {
  if (activity?.item?.flags?.jjk5e?.amberCharges?.[activity.id] !== "domain" || !canUseDomainActivity(actor, activity)) return null;
  const state = getDomain(actor);
  const scene = game.scenes?.get?.(state.sceneId);
  const combat = game.combat;
  const tick = combat?.started ? `${combat.id}:${combat.round}` : Math.floor((Number(game.time?.worldTime) || 0) / 6);
  const sources=wardSources279(scene);
  return { key: `${state.openingId}:${tick}`,
    tokens: uniquePulseV6([...(scene?.tokens ?? [])].filter(token => token.actor && !isCopy(token) && insideDomain(state, token) && !domainWard(token,sources) && !barrierMarkerMeta(token) && !isProp(token))) };
}
export function shadowTrapDomainAllowed(actor, activity) {
  if (!activity?.id || activity.item?.flags?.jjk5e?.shadowTrapDomain !== activity.id) return true;
  const targets = [...(game.user.targets ?? [])];
  return targets.length === 1 && !!targets[0]?.actor && domainOpen(actor) && insideDomain(getDomain(actor), targets[0]);
}
async function runDomainActivity(actor, id) {
  if (!actor?.isOwner || !getDomain(actor)?.open || !domainOpen(actor)) return false;
  const activity = domainActivities(actor).find((a) => a.id === id);
  if (!activity || typeof activity.use !== "function" || !canUseDomainActivity(actor,activity)) return false;
  return activity.use({ event: null }, { configure: true }, {});
}
function domainHudDetails(actor, state) {
  const scene = state.sceneId && game.scenes.get(state.sceneId);
  const visible = [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && insideDomain(state,tk) &&
    (game.user.isGM || (!tk.hidden && tk.actor.isOwner)));
  const sources=visible.length>1?wardSources279(scene):null;
  const rows = visible.filter(tk=>!barrierMarkerMeta(tk)&&!isProp(tk)).map(tk=>{
    const ward=domainWard(tk,sources);
    const simple=!ward && game.user.isGM ? simpleDomainAt(tk,sources) : null;
    const status=ward ?? (simple ? "Simple Domain · "+simple.flags.jjk5e.hp+" HP" : t("Domain.ProfileInside"));
    return `<li>${esc(tk.name ?? tk.actor.name)} — ${esc(status)}</li>`;
  }).join("");
  const effect = actor.effects?.find((e) => e.uuid === state.openingId);
  const remaining = secondsLeft(effect?.duration);
  const win = actor.getFlag(MODULE_ID,"domainReactionWindow");
  const counts = win?.offers?.reduce((a,o)=>(a[o.status]=(a[o.status]??0)+1,a),{}) ?? {};
  const progress = win ? `<p>${t("Domain.ProfileResponses")}: ${Object.entries(counts).map(([k,v])=>`${esc(t(`Domain.OfferStatus.${k}`))}: ${v}`).join(" · ")}</p>` : "";
  const buttons = actor.isOwner ? domainActivities(actor).map((a) => `<button type="button" data-action="activity" data-activity="${esc(a.id)}">${esc(a.name ?? a.id)}</button>`).join("") : "";
  return `<p><strong>${t("Domain.ProfileSureHit")}:</strong> ${t(!setting("domainSureHit") || !domainOpen(actor) || sureHitBlocked(actor) ? "Domain.ProfileBlocked" : "Domain.ProfileAvailable")}</p>
    <p>${t("Domain.ProfileRemaining")}: ${state.barrierless ? "∞" : Number.isFinite(remaining) && remaining !== null ? esc(t("Chaos.Rounds", { n: Math.ceil(Math.max(0, remaining) / 6) })) : "—"}</p>${progress}
    ${rows ? `<p><strong>${t("Domain.ProfileParticipants")}</strong></p><ul>${rows}</ul>` : ""}
    ${buttons ? `<p><strong>${t("Domain.ProfileActivities")}</strong></p><div class="btns">${buttons}</div>` : ""}
    ${game.user.isGM && canResolveOutsideBlast(state) ? `<button type="button" data-action="outside" data-opening-id="${esc(state.openingId)}">${t("Domain.OutsideTitle")}</button>` : ""}
    ${state.customProfile && isActiveGM() ? `<button type="button" data-action="applyProfile">${t("Domain.ProfileRun")}: ${esc(state.customProfile.name)}</button>` : ""}`;
}
export async function toggleDomainAmplification(actor) {
  if (!isActiveGM() || refinementOf(actor) < 600 || domainOpen(actor)) return false;
  const dom = domainActivityOf(actor);
  if (!dom || dom.item.flags?.jjk5e?.incompleteDomain) return false;
  const active = kindEffect(actor, "domainAmplification");
  if (active) { const live = liveWard(active); await safeDelete(active); if (live) return true; }
  const until = Number(actor.getFlag(MODULE_ID, "amplificationUntil")) || 0;
  const now = Number(game.time?.worldTime) || 0;
  if (until <= now) {
    const cost = Math.ceil(activityCost(dom.activity) / 2);
    if (cost <= 0 || !(await spendCE(actor, cost, "Domain Amplification"))) return false;
    await actor.setFlag(MODULE_ID, "amplificationUntil", now + 6 * outputRounds(actor, 10));
  }
  const remaining = Math.min(60, Math.max(1, (Number(actor.getFlag(MODULE_ID,"amplificationUntil")) || now) - now));
  await setKindEffect(actor, "domainAmplification", { name: "Domain Amplification", img: `${ICONS}/domain.svg`,
    duration: { rounds: Math.ceil(remaining / 6), seconds: remaining },
    description: `<p>${t("Domain.Ward.Amplification")}</p>` });
  return true;
}
export const DOMAIN_APPS = new Map();
/** The current document for an actor reference (a token's synthetic actor is replaced when the token updates). */
export function liveActor(actor) {
  if (!actor?.uuid) return actor ?? null;
  try {
    const live = fromUuidSync(actor.uuid);
    return live?.documentName === "Actor" ? live : actor;
  } catch { return actor; }
}
export function refreshDomainApps(actor) { renderSoon(DOMAIN_APPS.get(actor?.uuid)); }

function makeDomainClass() {
  const Base = foundry.applications.api.ApplicationV2;
  return class JJKDomain extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return liveActor(this._jjkActor); }
    set actor(a) { this._jjkActor = a; }
    async close(...args) {
      const id=this._jjkActor?.uuid;
      const result=await super.close(...args);
      if (!this.rendered && DOMAIN_APPS.get(id)===this) DOMAIN_APPS.delete(id);
      return result;
    }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-domain"], window: { icon: "fas fa-circle-half-stroke", minimizable: true, resizable: true },
      position: { width: 440, height: "auto" },
      actions: {
        profile: async function (ev, el) { await editDomainProfile(this.actor, el?.dataset?.mode); this.render(); },
        activity: async function (ev, el) { return runDomainActivity(this.actor,el?.dataset?.activity); },
        applyProfile: async function () {
          if (!isActiveGM()) return false;
          const targets = [...(game.user?.targets ?? [])];
          if (!targets.length || !(await confirmDialog(t("Domain.ProfileRun"),`<p>${t("Domain.ProfileRunConfirm")}</p>`))) return false;
          return queueDomainWork(()=>executeDomainProfile(this.actor,targets,foundry.utils.randomID()));
        },
        hit: async function () {
          const res = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.HitBarrier") }, rejectClose: false,
            content: `<label>${t("CE.Amount")}<input type="number" name="n" value="10" min="0"></label>
              <label>${t("Domain.SideLabel")}<select name="side"><option value="outside">${t("Domain.Side.outside")}</option><option value="inside">${t("Domain.Side.inside")}</option></select></label>
              <label class="jjk-check"><input type="checkbox" name="psy"> ${t("Domain.Psychic")}</label>`,
            ok: { callback: (e, b) => ({ n: b.form.elements.n.valueAsNumber, side: b.form.elements.side.value, psy: b.form.elements.psy.checked }) } });
          if (res && game.user.isGM) await queueDomainWork(() => damageBarrier(this.actor, res.n, res.side, res.psy ? "psychic" : ""));
        },
        amplification: async function () {
          const done = await requestDomainAuthority("amplification", { actorUuid: this.actor.uuid });
          if (!done) ui.notifications.warn(t("Domain.AmplificationUnavailable"));
          this.render();
        },
        attack: function () { return promptBarrierAttack(this.actor); },
        outside: async function (_ev, el) {
          await promptOutsideBlast(this.actor, el.dataset.openingId);
          this.render();
        },
        marker: async function(){if(!isActiveGM())return false;const result=await createBarrierMarker(this.actor);this.render();return result;},
        weak: function () { return findWeakSpot(this.actor); },
        ref: async function () {
          if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
          const n = await promptNumber(t("Domain.Refinement"), t("Domain.RefinementPrompt"), refinementOf(this.actor));
          if (n) { await this.actor.setFlag(MODULE_ID, "refinement", clamp(n, 1, 1000)); this.render(); }
        },
        mode: async function (ev, el) {
          await setBarrierMode(this.actor, el.dataset.m);
        },
        lethal: async function(ev, el) {
          await requestDomainAuthority("lethal", { actorUuid: this.actor.uuid, openingId: getDomain(this.actor)?.openingId,
            lethal: el.dataset.m !== "nonlethal" });
          this.render();
        },
        // Not "close": that name is ApplicationV2's own window-close action, so the title bar's X used to try
        // (and fail) to end the domain, and the window could not be closed while a domain was open.
        closeDomain: async function (_ev, el) {
          const done = await closeDomainOf(this.actor, "", el?.dataset.openingId || undefined);
          if (done === false) ui.notifications.warn(t("Domain.CloseFailed"));
          else this.close();
        }
      }
    };
    get title() { return `${t("Domain.HUD")} — ${this.actor?.name ?? ""}`; }
    async _renderHTML() {
      const s = getDomain(this.actor);
      const ref = refinementOf(this.actor);
      if (!s?.open) {
        return `<section class="jjk-panel"><p>${t("Domain.Closed")}</p><p>${t("Domain.Refinement")}: <strong>${ref}</strong>
          ${game.user.isGM ? ` <button type="button" data-action="ref">${t("Common.Edit")}</button>` : ""}</p>
          ${this.actor.isOwner && ref >= 600 ? `<button type="button" data-action="amplification">${t(hasKind(this.actor,"domainAmplification") ? "Domain.AmplificationDismiss" : "Domain.AmplificationActivate")}</button>` : ""}
          ${game.user.isGM ? `<div class="btns">${["form","import","export","clear"].map((m)=>`<button type="button" data-action="profile" data-mode="${m}">${t(({form:"Domain.ProfileEdit",import:"Domain.ProfileImport",export:"Domain.ProfileExport",clear:"Domain.ProfileClear"})[m])}</button>`).join("")}</div>` : ""}</section>`;
      }
      const pct = s.max ? Math.round((s.hp / s.max) * 100) : 0;
      if (!this.actor.isOwner && !game.user.isGM) {
        // Someone else's domain: the barrier state only, without its exact numbers.
        return `<section class="jjk-panel">${barrierMeter(pct, `${pct}%`)}
          ${s.clash ? `<p class="jjk-chip on">${t("Domain.Clash")}</p>` : ""}
          <div class="btns">${s.noBarrier ? "" : `<button type="button" data-action="attack"><i class="fas fa-crosshairs"></i> ${t("Domain.AttackBarrier")}</button>${game.user.isGM ? `<button type="button" data-action="hit"><i class="fas fa-hammer"></i> ${t("Domain.HitBarrier")}</button>` : ""}`}
          <button type="button" data-action="weak"><i class="fas fa-crosshairs"></i> ${t("Domain.WeakSpot")}</button></div></section>`;
      }
      const clash = s.clash ? `<p class="jjk-chip ${s.clash.resolved ? "on" : ""}">${t("Domain.Clash")}: ${t(`Domain.Role.${s.clash.role}`)}`
        + `${s.clash.rounds != null && !s.clash.resolved ? ` · ${t("Domain.RoundsLeft", { n: s.clash.rounds })}` : ""}</p>` : "";
      const mode = s.balanced ? t("Domain.Balanced") : (s.flipped ? t("Domain.Flipped") : t("Domain.Normal"));
      return `<section class="jjk-panel">
        ${s.noBarrier ? "" : barrierMeter(pct, `${s.hp} / ${s.max}`, s.hp, s.max)}
        <p>${t("Domain.Stats", { ac: s.ac, ref: s.refinement, r: s.radius })}</p>${clash}
        <p class="hint">${t("Domain.Mode")}: ${mode}; ${s.lethal === false ? t("Domain.NonLethalMode") : t("Domain.LethalMode")}</p>
        ${domainHudDetails(this.actor,s)}
        ${isActiveGM()&&!s.noBarrier?`<button type="button" data-action="marker">${t("Domain.MarkerCreate")}</button>`:""}
        <div class="btns">${s.noBarrier ? "" : `<button type="button" data-action="attack"><i class="fas fa-crosshairs"></i> ${t("Domain.AttackBarrier")}</button>${game.user.isGM ? `<button type="button" data-action="hit"><i class="fas fa-hammer"></i> ${t("Domain.HitBarrier")}</button>` : ""}`}
          <button type="button" data-action="weak"><i class="fas fa-crosshairs"></i> ${t("Domain.WeakSpot")}</button></div>
        ${this.actor.isOwner ? `<div class="btns"><button type="button" data-action="lethal" data-m="${s.lethal === false ? "lethal" : "nonlethal"}">${s.lethal === false ? t("Domain.MakeLethal") : t("Domain.MakeNonLethal")}</button>${s.refinement >= 100 ? `<button type="button" data-action="mode" data-m="flip">${t("Domain.Flipped")}</button>
          <button type="button" data-action="mode" data-m="balanced">${t("Domain.Balanced")} (5)</button>` : ""}
          <button type="button" data-action="closeDomain" data-opening-id="${esc(s.openingId ?? "")}"><i class="fas fa-xmark"></i> ${t("Domain.Close")}</button></div>` : ""}
      </section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
let JJKDomainClass = null;
/** Barrier integrity read-out: a meter with numbers and a word for its state, not only a coloured fill. */
function barrierMeter(pct, text, value = pct, max = 100) {
  const state = pct > 66 ? "high" : pct > 33 ? "mid" : pct > 0 ? "low" : "broken";
  const word = t(`Domain.Integrity.${state}`);
  return `<div class="jjk-barrier" role="meter" aria-valuemin="0" aria-valuemax="${Number(max) || 0}" aria-valuenow="${Number(value) || 0}"`
    + ` aria-label="${esc(t("Domain.Integrity.Label"))}" aria-valuetext="${esc(`${text} · ${word}`)}" data-integrity="${state}">`
    + `<div class="fill" style="width:${pct}%"></div><span>${esc(text)} · ${esc(word)}</span></div>`;
}
export function openDomainHUD(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  JJKDomainClass ??= makeDomainClass();
  let app = DOMAIN_APPS.get(actor.uuid);
  if (!app) { app = new JJKDomainClass({ id: `jjk5e-domain-${actor.uuid.replace(/\./g, "-")}` }); DOMAIN_APPS.set(actor.uuid, app); }
  app.actor = actor;
  return app.render({ force: true });
}
