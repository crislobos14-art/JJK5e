/**
 * JJK5e — Mental Corruption, effects over time without Midi-QOL and Face of Wisdom. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkCorruption at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID, baseName, characterLevel, liveWard, effChanges } from "./jjk5e-base.mjs";
import { corruptionLedger, corruptionStage, corruptionExhaustion, frostbiteChanges, parseOverTime, overTimeDamage, corruptionParanoia } from "./jjk5e-technique-passives.mjs";
import { domainPulseAllowed, recordDomainPulse, zeroGravityAllowsConcentration } from "./jjk5e-domain-desk.mjs";
import { canDirectDomain } from "./jjk5e-domain-field.mjs";

let actorToken, castFeet, chat, docClass, effectSteps, esc, fxData, isActiveGM, jjkRollData, madnessInWorld, originItem, privateTo, promptNumber, reportError, safeDelete, t, tokenDistance, ui, updateOutputActivity;
export function linkCorruption(d) { ({ actorToken, castFeet, chat, docClass, effectSteps, esc, fxData, isActiveGM, jjkRollData, madnessInWorld, originItem, privateTo, promptNumber, reportError, safeDelete, t, tokenDistance, ui, updateOutputActivity } = d); }

export function corruptionDelta(effect) {
  const flags = effect?.flags?.[MODULE_ID];
  const base = Number(flags?.mentalCorruption) || 0;
  const perStep = Number(flags?.madnessPerStep) || 0;
  const source = perStep && originActor(effect);
  const limit = Math.max(0, Number(source?.system?.attributes?.prof) || 0);
  return base + (source ? perStep * Math.min(limit, effectSteps(effect)) : 0);
}
const corruptionQueue = new Map();
export function queueCorruption(actor, fn) {
  const prev = corruptionQueue.get(actor.uuid) ?? Promise.resolve();
  const next = prev.then(fn).catch((err) => console.warn(`${MODULE_ID} | mental corruption`, err));
  corruptionQueue.set(actor.uuid, next);
  return next;
}
export async function addMentalCorruption(effect) {
  const actor = effect.parent, delta = corruptionDelta(effect);
  if (!delta || actor?.documentName !== "Actor" || !isActiveGM()) return;
  const source = originActor(effect);
  const mania = delta > 0 && !!source?.items?.some?.((i) => /^true mania$/i.test(baseName(i)));
  let cap = 100;
  if (source && effect.flags?.[MODULE_ID]?.madnessCap) {
    const hasObsession = source.items.some((item) => baseName(item) === "Obsession and Insanity");
    const level = hasObsession ? characterLevel(source) : 0;
    cap = 25 + 25 * [6, 11, 18].filter((threshold) => level >= threshold).length;
  }
  await queueCorruption(actor, async () => {
    const recoveryDC = delta > 0 && source ? jjkRollData(source).cedc : undefined;
    const next = corruptionLedger(actor.getFlag(MODULE_ID, "mentalCorruption"), delta, { cap, mania, recoveryDC });
    await writeCorruptionSummary(actor, next);
    if (actor.effects.has(effect.id)) await effect.delete({ jjk5eCorruption: true });
  });
}
async function writeCorruptionSummary(actor, led) {
  const summary = actor.effects.find((e) => e.flags?.[MODULE_ID]?.mentalCorruptionState !== undefined);
  const { total } = led;
  if (!total) {
    if (actor.getFlag(MODULE_ID, "mentalCorruption")) await actor.unsetFlag(MODULE_ID, "mentalCorruption");
    if (summary) await summary.delete({ jjk5eCorruption: true });
    return;
  }
  await actor.setFlag(MODULE_ID, "mentalCorruption", led);
  await endCorruptedConcentration(actor).catch(err => reportError("corruption concentration", err));
  const stage = corruptionStage(total);
  // True Mania (feat of the Faceless God): 1 temporary exhaustion level at 50%, 2 at 100%.
  const exhaustion = led.mania ? corruptionExhaustion(total) : 0;
  const data = fxData({
    name: `${t("Corruption.Name")} ${total}%`, img: "modules/jjk5e/icons/states/dazed.svg", changes: stage.changes, statuses: stage.statuses,
    description: stage.notes.length ? `<ul>${stage.notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : "",
    flags: { [MODULE_ID]: { mentalCorruptionState: total, tempExhaustion: exhaustion || null } }
  });
  const prevExhaustion = Number(summary?.flags?.[MODULE_ID]?.tempExhaustion) || 0;
  // Temporary exhaustion is added when the effect is created and removed when it is deleted: a new level means a new effect.
  if (summary && prevExhaustion === exhaustion) return summary.update(data);
  if (summary) await summary.delete({ jjk5eCorruption: true });
  return actor.createEmbeddedDocuments("ActiveEffect", [data]);
}

/** The actor behind an applied effect's origin (item or activity uuid). */
export function originActor(effect) { return originItem(effect)?.actor ?? null; }

export const facelessActivity = (activity, key) => !!activity?.id && activity.item?.flags?.[MODULE_ID]?.facelessActivities?.[key] === activity.id;

function facelessTurn() {
  const combat = game.combat;
  if (!combat?.started) return null;
  return `${combat.id}:${combat.round}:${combat.turn}`;
}

export function facelessActivityAllowed(actor, activity) {
  if (facelessActivity(activity, "wisdom") && activeMadnessInducement(actor) ||
      facelessActivity(activity, "madness") && activeFaceOfWisdom(actor)) {
    ui.notifications.warn(t("Corruption.WisdomConflict"));
    return false;
  }
  if (facelessActivity(activity, "shareWisdom")) {
    const targets = [...(game.user?.targets ?? [])];
    if (activeFaceOfWisdom(actor) && targets.length && targets.every(token => wisdomRecipientAllowed(actor, token))) return true;
    ui.notifications.warn(t("Corruption.WisdomTargets"));
    return false;
  }
  if (facelessActivity(activity, "aura") && !activeMadnessInducement(actor)) {
    ui.notifications.warn(t("Corruption.AuraInactive"));
    return false;
  }
  if (facelessActivity(activity, "enhancement")) {
    const turn = facelessTurn();
    const targets = [...(game.user?.targets ?? [])];
    if (activeMadnessInducement(actor) && targets.length === 1 && targets[0]?.actor && (!turn || actor.getFlag(MODULE_ID, "madnessHitTurn") !== turn)) return true;
    ui.notifications.warn(t("Corruption.EnhancementUnavailable"));
    return false;
  }
  if (facelessActivity(activity, "theia") && !domainPulseAllowed(actor, activity, "theiaPulse")) {
    ui.notifications.warn(t("Corruption.TheiaUnavailable"));
    return false;
  }
  return true;
}

export async function recordFacelessActivity(actor, activity) {
  if (facelessActivity(activity, "wisdom")) return startFaceOfWisdom(actor, activity);
  if (facelessActivity(activity, "theia")) return recordDomainPulse(actor, "theiaPulse");
  const turn = facelessTurn();
  if (turn && facelessActivity(activity, "enhancement")) await actor.setFlag(MODULE_ID, "madnessHitTurn", turn);
}

export const activeMadnessInducement = (actor) => actor?.effects?.some(effect => liveWard(effect) && (
  effect.flags?.[MODULE_ID]?.madnessInducement ||
  (baseName(effect) === "Madness Inducement" && originActor(effect)?.uuid === actor.uuid)));

const wisdomTime = () => Number(game.time?.worldTime) || 0;
export const activeFaceOfWisdom = (actor) => actor?.effects?.find(effect =>
  liveWard(effect) && Number(effect.flags?.[MODULE_ID]?.faceOfWisdomUntil) > wisdomTime());

function wisdomRecipientAllowed(actor, token) {
  const target = token?.actor ?? token?.document?.actor;
  if (!actor || !target || target.uuid === actor.uuid) return false;
  const source = actor.token?.object ?? actorToken(actor);
  return !source?.center || !token.center || tokenDistance(source, token) <= 30;
}

async function startFaceOfWisdom(actor, activity) {
  if (!actor?.isOwner || activeMadnessInducement(actor)) return;
  const template = activity.item.effects.find(effect => effect.flags?.[MODULE_ID]?.faceOfWisdom);
  if (!template) return;
  const previous = activeFaceOfWisdom(actor);
  const data = template.toObject();
  const secondsPerUnit = { round: 6, minute: 60, hour: 3600, day: 86400 };
  const seconds = Number(activity.duration?.value) * (secondsPerUnit[activity.duration?.units] ?? 1) || 120;
  delete data._id;
  data.origin = activity.item.uuid;
  data.duration = { seconds };
  data.flags[MODULE_ID].faceOfWisdomUntil = wisdomTime() + seconds;
  const [created] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData(data)]);
  if (created && previous) await safeDelete(previous);
}

export function prepareFaceOfWisdomEffect(effect) {
  const flags = effect.flags?.[MODULE_ID];
  const target = effect.parent;
  if (!flags?.faceOfWisdom || target?.documentName !== "Actor") return;
  const caster = originActor(effect);
  if (flags.faceOfWisdomUntil) {
    if (activeMadnessInducement(target)) return false;
    return;
  }
  const source = activeFaceOfWisdom(caster);
  if (!source || target.uuid === caster.uuid) return false;
  const token = target.token?.object ?? actorToken(target);
  if (token && !wisdomRecipientAllowed(caster, token)) return false;
  const duration = fxData({ duration: { seconds: source.flags[MODULE_ID].faceOfWisdomUntil - wisdomTime() } }).duration;
  effect.updateSource({ duration, "flags.dnd5e.dependentOn": source.uuid });
}

export function prepareRumination(actor, messageConfig, activity) {
  const targets = [...(game.user?.targets ?? [])];
  const target = targets.length === 1 && targets[0];
  const total = target ? corruptionTotalOf(target.actor) : 0;
  const source = actorToken(actor);
  if (!target?.actor || !total || (source?.center && target.center && tokenDistance(source, target) > castFeet(activity, 30))) {
    ui.notifications.warn(t("Corruption.RuminationTarget"));
    return false;
  }
  const dice = Math.floor(total / 10);
  const embedded = actor.items.get(activity?.item?.id);
  const parts = activity?.item !== embedded && activity?.toObject?.().damage?.parts;
  if (embedded && parts?.[0] && activity.updateSource) {
    parts[0].custom = { enabled: true, formula: ruminationFormula(dice) };
    updateOutputActivity(actor, activity, { "damage.parts": parts });
  }
  if (messageConfig) {
    messageConfig.data ??= {};
    foundry.utils.setProperty(messageConfig.data, `flags.${MODULE_ID}.rumination`,
      { target: target.actor.uuid, dice, disadvantage: total > 50 });
  }
  return true;
}

export function originatingActivityCard(message) {
  const data = message?.data;
  const origin = data?.system?.origin ?? data?.flags?.dnd5e?.originatingMessage ?? data?.["flags.dnd5e.originatingMessage"];
  if (typeof origin === "string") return game.messages?.get?.(origin.replace(/^ChatMessage\./, ""));
  return origin?.documentName === "ChatMessage" ? origin : null;
}

export function ruminationFromRoll(message) {
  return originatingActivityCard(message)?.flags?.[MODULE_ID]?.rumination ?? message?.data?.flags?.[MODULE_ID]?.rumination;
}

const ruminationFormula = (dice) => dice ? `${dice}d10` : "0";

export function ruminationDamage(config, message) {
  if (!facelessActivity(config?.subject, "rumination")) return;
  const roll = config.rolls?.[0];
  const snapshot = ruminationFromRoll(message);
  if (!roll || !snapshot) return;
  roll.parts = [ruminationFormula(snapshot.dice), ...(roll.parts ?? []).slice(1)];
}

export async function frostbiteOn(effect) {
  if (!isActiveGM() || ![...(effect?.statuses ?? [])].includes("restrained") || effect.parent?.documentName !== "Actor") return;
  const item = originItem(effect);
  if (item?.flags?.[MODULE_ID]?.technique !== "Ice Formation") return;
  if (!item.actor?.items?.some?.((i) => /^frostbite$/i.test(baseName(i)))) return;
  await effect.parent.createEmbeddedDocuments("ActiveEffect", [fxData({
    name: "Frostbite", img: item.img, origin: effect.origin, changes: frostbiteChanges(),
    description: "<p>Restrained by the ice: 1 temporary level of exhaustion and −2 to attack rolls and ability checks.</p>",
    flags: { [MODULE_ID]: { frostbiteOf: effect.id, tempExhaustion: 1 } }
  })]);
}
export async function frostbiteOff(effect) {
  if (!isActiveGM() || effect.parent?.documentName !== "Actor") return;
  const ids = effect.parent.effects.filter((e) => e.flags?.[MODULE_ID]?.frostbiteOf === effect.id).map((e) => e.id);
  if (ids.length) await effect.parent.deleteEmbeddedDocuments("ActiveEffect", ids);
}

export async function addExhaustionOutcome(effect) {
  const n = Math.trunc(Number(effect?.flags?.[MODULE_ID]?.addExhaustion)) || 0;
  const actor = effect?.parent;
  if (n <= 0 || actor?.documentName !== "Actor" || !isActiveGM()) return;
  const cur = Number(actor.system?.attributes?.exhaustion) || 0;
  await actor.update({ "system.attributes.exhaustion": Math.min(6, cur + n) });
  if (actor.effects.has(effect.id)) await effect.delete();
  await chat(actor, `<p><strong>${esc(effect.name)}</strong>: ${t("Exhaustion.Added", { n, total: Math.min(6, cur + n) })}</p>`);
}

const OT_KEY = "flags.midi-qol.OverTime";
function overTimeEntries(actor, turn) {
  const out = [];
  for (const effect of actor?.effects ?? []) {
    if (!liveWard(effect)) continue;
    if (turn === "minute") {
      const repeat = effect.flags?.jjk5e?.unlimitedVoidSave;
      if (Number.isFinite(repeat?.dc) && Number.isFinite(repeat.next)) {
        out.push({ effect, spec: { ability: "int", dc: repeat.dc, rollType: "save", saveRemove: true } });
      }
      continue;
    }
    for (const c of effChanges(effect)) {
      if (c.key !== OT_KEY) continue;
      const spec = parseOverTime(c.value);
      // A label-only entry is a reminder Midi itself does nothing with (Jackpot, Mental Corruption are run elsewhere).
      if (spec.turn === turn && (spec.ability || spec.damageRoll)) out.push({ effect, spec });
    }
  }
  return out;
}
const abilityLabel = (spec) => {
  const key = spec.ability ?? "";
  const cfg = spec.rollType === "skill" ? CONFIG.DND5E?.skills?.[key] : CONFIG.DND5E?.abilities?.[key];
  return cfg?.label ?? key.toUpperCase();
};
export async function postOverTime(actor, turn, key, effectId) {
  const entries = overTimeEntries(actor, turn).filter(entry => !effectId || entry.effect.id === effectId);
  if (!entries.length) return;
  const rows = entries.map(({ effect, spec }) => {
    const what = [spec.ability ? t("OverTime.Save", { ability: esc(abilityLabel(spec)), dc: spec.dc ?? "?" }) : "",
      spec.damageRoll ? t("OverTime.Damage", { formula: esc(spec.damageRoll), type: esc(spec.damageType ?? "") }) : ""].filter(Boolean).join(" · ");
    const button = (spec.ability || spec.damageRoll)
      ? `<button type="button" data-jjk5e-overtime="${esc(effect.uuid)}" data-turn="${turn}" data-key="${esc(key ?? "")}">${spec.ability ? t("OverTime.Roll") : t("OverTime.RollDamage")}</button>` : "";
    return `<li><strong>${esc(spec.label || effect.name)}</strong>${what ? `<br><small>${what}</small>` : ""}${button}</li>`;
  }).join("");
  const title = turn === "minute" ? "OverTime.TitleMinute" : turn === "end" ? "OverTime.TitleEnd" : "OverTime.TitleStart";
  await chat(actor, `<div class="jjk5e-overtime"><h4>${t(title)}</h4><ul>${rows}</ul></div>`);
}
/** Formula data with unknown references as 0 (an NPC has no @details.level), so a roll never fails to parse. */
export function safeFormula(formula, data) {
  const R = globalThis.Roll;
  try { return R?.replaceFormulaData ? R.replaceFormulaData(String(formula), data ?? {}, { missing: "0" }) : String(formula); }
  catch { return String(formula); }
}
const minuteSaveInFlight = new WeakSet();
const timedClaims250 = new Map();
export function timedDone250(effect,key) {
  const recent=effect?.getFlag?.(MODULE_ID,"timedHistory");
  return !!key && (effect?.getFlag?.(MODULE_ID,"overTimeDone")===key || (Array.isArray(recent) && recent.includes(key)));
}
async function storeClaim250(effect,key) {
  if (timedDone250(effect,key)) return "done";
  if (!liveWard(effect)) return false;
  const recent=effect.getFlag?.(MODULE_ID,"timedHistory");
  const history=[...(Array.isArray(recent)?recent:[]).slice(-63),key];
  if (typeof effect.update==="function") await effect.update({"flags.jjk5e.overTimeDone":key,"flags.jjk5e.timedHistory":history});
  else await effect.setFlag(MODULE_ID,"overTimeDone",key);
  return true;
}
export async function authorizeTimed250({uuid,key,turn}={}, {user}={}) {
  if (!isActiveGM() || !user?.active || typeof uuid!=="string" || !["start","end"].includes(turn) ||
      typeof key!=="string" || !/^[A-Za-z0-9_-]+:\d+:\d+$/.test(key) || key.length>100) return false;
  const prior=timedClaims250.get(uuid)??Promise.resolve();
  const work=prior.catch(()=>null).then(async()=>{
    const effect=await fromUuid(uuid).catch(()=>null);
    const actor=effect?.parent;
    if (!isActiveGM() || actor?.documentName!=="Actor" || !canDirectDomain(user,actor) ||
        !overTimeEntries(actor,turn).some(e=>e.effect.uuid===uuid)) return false;
    return storeClaim250(effect,key+":"+turn);
  });
  timedClaims250.set(uuid,work);
  try { return await work; }
  finally { if (timedClaims250.get(uuid)===work) timedClaims250.delete(uuid); }
}
async function claimTimed250(effect,key,turn) {
  const gm=game.users?.activeGM;
  const msg={uuid:effect.uuid,key,turn};
  if (gm && typeof gm.query==="function" && /^[A-Za-z0-9_-]+:\d+:\d+$/.test(key)) {
    if (isActiveGM()) return authorizeTimed250(msg,{user:game.user});
    try { return await gm.query(MODULE_ID+".timedClaim",msg,{timeout:15000}); }
    catch(err) { reportError("timed claim",err); return false; }
  }
  return storeClaim250(effect,key+":"+turn);
}
const timedRolls250 = new Set();
export async function resolveOverTime(effectUuid, turn, key = "") {
  if (timedRolls250.has(effectUuid)) return false;
  timedRolls250.add(effectUuid);
  try { return await timedEffect250(effectUuid, turn, key); }
  finally { timedRolls250.delete(effectUuid); }
}
export async function timedEffect250(effectUuid, turn, key = "") {
  const effect = await fromUuid(effectUuid).catch(() => null);
  const actor = effect?.parent;
  if (!effect || actor?.documentName !== "Actor" || !(actor.isOwner || game.user.isGM)) return false;
  const entry = overTimeEntries(actor, turn).find((e) => e.effect.id === effect.id);
  if (!entry) return false;
  // One resolution per card: a second press (another owner, a reload) does nothing.
  const doneKey = key ? `${key}:${turn}` : "";
  if (timedDone250(effect,doneKey)) return "done";
  const { spec } = entry;
  if (turn === "minute") {
    if (minuteSaveInFlight.has(effect)) return false;
    const repeat = effect.flags.jjk5e.unlimitedVoidSave;
    if ((Number(game.time?.worldTime) || 0) < repeat.next) {
      ui.notifications?.info?.(t("OverTime.MinuteWaiting"));
      return false;
    }
    minuteSaveInFlight.add(effect);
    try {
      const rolls = await actor.rollSavingThrow?.({ ability: spec.ability, target: spec.dc });
      const roll = Array.isArray(rolls) ? rolls[0] : rolls;
      if (!Number.isFinite(roll?.total) || !actor.effects.has(effect.id) || !liveWard(effect)) return false;
      if (roll.total >= spec.dc) {
        await effect.delete();
        await chat(actor, `<p>${t("OverTime.Ended", { name: esc(effect.name) })}</p>`);
        return true;
      }
      await effect.setFlag(MODULE_ID, "unlimitedVoidSave", { ...repeat, next: (Number(game.time?.worldTime) || 0) + 60 });
      return "retry";
    } finally { minuteSaveInFlight.delete(effect); }
  }
  let saved = null;
  if (spec.ability) {
    const cfg = { target: spec.dc ?? undefined };
    const rolls = spec.rollType === "skill" ? await actor.rollSkill?.({ ...cfg, skill: spec.ability })
      : spec.rollType === "check" ? await actor.rollAbilityCheck?.({ ...cfg, ability: spec.ability })
      : await actor.rollSavingThrow?.({ ...cfg, ability: spec.ability });
    const roll = Array.isArray(rolls) ? rolls[0] : rolls;
    if (!Number.isFinite(roll?.total) || !liveWard(effect) || !actor.effects.has(effect.id)) return false;
    if (doneKey && effect.getFlag?.(MODULE_ID, "overTimeDone")===doneKey) return "done";
    saved = spec.dc == null ? null : roll.total >= spec.dc;
  }
  // Validate damage before claiming. A rejected roll must not consume the card.
  let damageRoll;
  if (spec.damageRoll) {
    const data=actor.getRollData?.()??{};
    damageRoll=await new Roll(safeFormula(spec.damageRoll,data),data).evaluate();
    if (!Number.isFinite(damageRoll?.total) || !liveWard(effect) || !actor.effects.has(effect.id)) return false;
  }
  if (doneKey) {
    const claimed=await claimTimed250(effect,key,turn);
    if (claimed!==true) return claimed==="done"?"done":false;
  }
  if (damageRoll) {
    const r=damageRoll;
    try { await r.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: `${esc(spec.label || effect.name)}${spec.damageType ? ` (${esc(spec.damageType)})` : ""}` }); }
    catch (err) { reportError("OverTime chat",err); }
    const amount = overTimeDamage(spec, r.total, saved);
    // Type "none" is a count, not hit points (Cursed Bud's CE drain): roll it, apply nothing.
    if (amount > 0 && spec.damageType !== "none" && typeof actor.applyDamage === "function") {
      await actor.applyDamage([{ value: amount, type: spec.damageType ?? undefined }]);
    }
  }
  if ((saved === true && spec.saveRemove) || spec.removeAfter) {
    if (actor.effects.has(effect.id)) await effect.delete();
    if (saved === true) await chat(actor, `<p>${t("OverTime.Ended", { name: esc(spec.label || effect.name) })}</p>`);
  }
  return true;
}

const corruptionStateOf = (actor) => corruptionLedger(actor?.getFlag?.(MODULE_ID, "mentalCorruption"));
const corruptionCanCleanse = (state) => state.rooted && state.total === 25;

export function corruptionTotalOf(actor) {
  return corruptionStateOf(actor).total;
}

export function corruptionAllowsConcentration(actor) {
  if (corruptionTotalOf(actor) < 50) return true;
  ui.notifications.warn(t("Corruption.NoConcentration"));
  return false;
}

export function corruptionAllowsActivity(activity) {
  if (!activity?.requiresConcentration && !activity?.duration?.concentration) return true;
  const actor = activity.actor ?? activity.item?.actor;
  return zeroGravityAllowsConcentration(actor) && corruptionAllowsConcentration(actor);
}

async function endCorruptedConcentration(actor) {
  if (actor?.isOwner && actor.concentration?.effects?.size && corruptionTotalOf(actor) >= 50) {
    await actor.endConcentration?.();
  }
}

export function enforceCorruptionConcentrationFor(actors) {
  if (!isActiveGM()) return;
  for (const actor of new Set(actors ?? [])) {
    endCorruptedConcentration(actor).catch(err => reportError("corruption concentration", err));
  }
}

/** The panel chip: the percentage with −5 / +5. Shown while the creature has corruption, or to the GM when someone has Madness Inducement. */
export function corruptionChip(actor) {
  const led = actor?.getFlag?.(MODULE_ID, "mentalCorruption");
  const gmCanStart = game.user.isGM && madnessInWorld();
  if (!led && !gmCanStart) return "";
  const state = corruptionStateOf(actor);
  const { total } = state;
  const paranoia = corruptionParanoia(total);
  return `<span class="jjk-chip ${total ? "on danger" : ""}" data-tooltip="${esc(corruptionStage(total).notes.join(" · ") || t("Corruption.Hint"))}">
    <i class="fas fa-brain"></i> ${t("Corruption.Name")} ${total}%
    ${paranoia ? `<a data-action="corruptionParanoia" role="button" tabindex="0" aria-label="${t("Corruption.Paranoia")}"><i class="fas fa-dice"></i></a>` : ""}
    ${total >= 90 ? `<a data-action="corruptionDirection" role="button" tabindex="0" aria-label="${t("Corruption.DirectionReminder")}"><i class="fas fa-compass"></i></a>` : ""}
    ${game.user.isGM && corruptionCanCleanse(state) ? `<a data-action="corruptionCleanse" role="button" tabindex="0" aria-label="${t("Corruption.Cleanse")}"><i class="fas fa-bed"></i></a>` : ""}
    <a data-action="corruptionDown" role="button" tabindex="0" aria-label="${t("Corruption.Down")}">−5</a>
    <a data-action="corruptionUp" role="button" tabindex="0" aria-label="${t("Corruption.Up")}">+5</a></span>`;
}
/** Owner or GM: move the corruption ledger by ±5 and rewrite the summary effect. */
export async function adjustCorruption(actor, delta) {
  if (!actor?.isOwner || !delta) return null;
  return queueCorruption(actor, async () => {
    const next = corruptionLedger(actor.getFlag(MODULE_ID, "mentalCorruption"), delta);
    await writeCorruptionSummary(actor, next);
    return next.total;
  });
}

export async function unlockCorruptionRecovery(actor, expectedDC) {
  if (!actor?.isOwner) return false;
  return queueCorruption(actor, async () => {
    const state = corruptionStateOf(actor);
    if (!corruptionCanCleanse(state) || (expectedDC !== undefined && (state.recoveryDC ?? null) !== expectedDC)) return false;
    await writeCorruptionSummary(actor, { ...state, rooted: false });
    return true;
  });
}

const CLEANSING_RESTS = new WeakMap();
export async function cleanseCorruptionOnLongRest(actor, result) {
  if (!actor?.isOwner || !result?.longRest) return false;
  const state = corruptionStateOf(actor);
  if (!corruptionCanCleanse(state)) return false;
  const attempted = CLEANSING_RESTS.get(result) ?? new Set();
  if (attempted.has(actor.uuid)) return false;
  attempted.add(actor.uuid);
  CLEANSING_RESTS.set(result, attempted);

  let dc = state.recoveryDC;
  if (!dc) {
    if (!game.user.isGM) {
      await chat(actor, `<p>${t("Corruption.MissingRecoveryDC")}</p>`, privateTo(actor));
      return false;
    }
    dc = await promptNumber(t("Corruption.Cleanse"), t("Corruption.RecoveryDC"), "");
  }
  if (!Number.isInteger(dc) || dc <= 0) return false;
  const rolls = await actor.rollSavingThrow?.({ ability: "wis", target: dc }, { configure: true },
    { data: { flavor: t("Corruption.Cleanse") } });
  const roll = Array.isArray(rolls) ? rolls[0] : rolls;
  if (!Number.isFinite(roll?.total) || roll.total < dc) return false;
  const unlocked = await unlockCorruptionRecovery(actor, state.recoveryDC ?? null);
  if (unlocked) await chat(actor, `<p>${t("Corruption.Cleansed")}</p>`, privateTo(actor));
  return unlocked;
}

export async function rollCorruptionParanoia(actor) {
  if (!actor?.isOwner) return;
  const paranoia = corruptionParanoia(corruptionTotalOf(actor));
  if (!paranoia) return;
  if (!paranoia.die) return chat(actor, `<p>${t("Corruption.AttackNearest")}</p>`);
  const roll = await new Roll(`1d${paranoia.die}`).evaluate();
  await roll.toMessage({
    speaker: docClass("ChatMessage").getSpeaker({ actor }),
    flavor: t(roll.total <= 2 ? "Corruption.AttackNearest" : "Corruption.NoAttack")
  });
}

const CORRUPTION_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const PENDING_CORRUPTION_DIRECTIONS = new Set();
export async function rollCorruptionDirection(actor) {
  if (!actor?.isOwner || corruptionTotalOf(actor) < 90 || PENDING_CORRUPTION_DIRECTIONS.has(actor.uuid)) return false;
  const turn = facelessTurn();
  const combatant = game.combat?.combatant;
  if (!turn || combatant?.actor?.uuid !== actor.uuid) {
    ui.notifications.warn(t("Corruption.DirectionTurn"));
    return false;
  }
  if (actor.getFlag(MODULE_ID, "corruptionDirectionTurns")?.includes(turn)) return false;
  PENDING_CORRUPTION_DIRECTIONS.add(actor.uuid);
  try {
    let dc = corruptionStateOf(actor).recoveryDC;
    if (!dc && game.user.isGM) dc = await promptNumber(t("Corruption.DirectionReminder"), t("Corruption.RecoveryDC"), "");
    if (!Number.isInteger(dc) || dc <= 0) {
      if (!game.user.isGM) ui.notifications.warn(t("Corruption.DirectionMissingDC"));
      return false;
    }
    const speaker = docClass("ChatMessage").getSpeaker({ actor, token: combatant.token });
    const rolls = await actor.rollSavingThrow?.({ ability: "wis", target: dc }, { configure: true }, { data: { speaker } });
    const roll = Array.isArray(rolls) ? rolls[0] : rolls;
    if (!Number.isFinite(roll?.total) || facelessTurn() !== turn || corruptionTotalOf(actor) < 90) return false;
    const resolved = actor.getFlag(MODULE_ID, "corruptionDirectionTurns") ?? [];
    if (resolved.includes(turn)) return false;
    await actor.setFlag(MODULE_ID, "corruptionDirectionTurns", [...resolved.slice(-15), turn]);
    if (roll.total >= dc) return true;
    const direction = await new Roll("1d8").evaluate();
    const key = CORRUPTION_DIRECTIONS[direction.total - 1];
    await direction.toMessage({ speaker, flavor: t("Corruption.DirectionResult", { direction: t(`Corruption.Direction.${key}`) }) });
    return true;
  } finally {
    PENDING_CORRUPTION_DIRECTIONS.delete(actor.uuid);
  }
}
