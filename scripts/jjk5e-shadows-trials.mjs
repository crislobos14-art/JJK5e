/**
 * JJK5e — Totality, shadow attacks, dispelled shikigami, trials and Mythical Beast Amber. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkShadowsTrials at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID, baseName, ceAbility, ceMod, characterLevel, hasFeatureNamed, liveWard, AMBER_SUPPRESSION, amberStageOf, amberCurrent, AMBER_ROUNDS, amberEffects, amberItem } from "./jjk5e-base.mjs";
import { readLedger, BT_FLAG } from "./jjk5e-breakthrough-engine.mjs";
import { activeEntries, abyssPlan, totalityPlan, inheritTotality } from "./jjk5e-summon-engine.mjs";
import { activityCECost } from "./jjk5e-rules.mjs";
import { ABYSS_ALTERATIONS, shadowAttackMode, SHADOW_ATTACK_USES, shadowWeaponAttacks, ABYSS_USES, ABYSS_DONOR_FEATURES, SHIKIGAMI_TOKEN_SIZES, ABYSS_CARD_BUSY, isAbyssFusion, ABYSS_REGISTERING_CASTERS, abyssGroup240, summonDispellingCost, evidenceDice, evidenceTier, isTrialItem, amberProgress, isAmberSuppression } from "./jjk5e-technique-numbers.mjs";
import { chimeraPlan, chimeraLimit } from "./jjk5e-shadows.mjs";
import { trialVerdict, confiscationPlan, trialMagicItems, trialKind } from "./jjk5e-trial-rules.mjs";
import { addWithAdvancement, summonProfiles, personalShikigamiData } from "./jjk5e-creator.mjs";
import { ownDomainSource, canUseDomainActivity } from "./jjk5e-domain-desk.mjs";
import { getDomain, canDirectDomain, insideDomain, requestDomainAuthority } from "./jjk5e-domain-field.mjs";
import { qol } from "./jjk5e-updates.mjs";

let ABILITIES, ICONS, SUMMONS, actionGate, actionTurn, activityEnergyProfile, actorTechniques, actorToken, castFeet, cePending, chat, closeDomainOf, combatInteractionState, confirmDialog, createCurse, doSpendCE, docClass, esc, findPool, fxData, isActiveGM, jjkPack, jjkRollData, kindEffect, normName, optOn, optTarget, packDocByName, pickFeat, poolValue, privateTo, queueCE, reactionTurnKey, recordTurnActivity, reportError, requireActor, safeDelete, setKindEffect, setting, summonDoc, t, tokenDistance, ui, viaTech;
export function linkShadowsTrials(d) { ({ ABILITIES, ICONS, SUMMONS, actionGate, actionTurn, activityEnergyProfile, actorTechniques, actorToken, castFeet, cePending, chat, closeDomainOf, combatInteractionState, confirmDialog, createCurse, doSpendCE, docClass, esc, findPool, fxData, isActiveGM, jjkPack, jjkRollData, kindEffect, normName, optOn, optTarget, packDocByName, pickFeat, poolValue, privateTo, queueCE, reactionTurnKey, recordTurnActivity, reportError, requireActor, safeDelete, setKindEffect, setting, summonDoc, t, tokenDistance, ui, viaTech } = d); }

const FIND_GRADES = [[50, "4", "Grade 4"], [75, "3", "Grade 3"], [90, "2", "Semi-Grade 2"], [99, "2", "Grade 2"], [100, "1", "Semi-Grade 1"]];
export async function findCursedSpirit(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  const sk = actor.system.skills ?? {};
  const bonus = Math.max(Number(sk.prc?.total) || 0, Number(sk.inv?.total) || 0);
  const check = await new Roll(`1d20 + ${bonus}`).evaluate();
  await check.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Opt.Find.Check") });
  if (check.total < 20) { await chat(actor, `<p>${t("Opt.Find.None")}</p>`); return null; }
  const d = await new Roll("1d100").evaluate();
  const [, grade, label] = FIND_GRADES.find(([hi]) => d.total <= hi) ?? FIND_GRADES[0];
  await d.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: `${t("Opt.findCurse.Name")}: <strong>${label}</strong>` });
  if (game.user.isGM && await confirmDialog(t("Opt.findCurse.Name"), `<p>${t("Opt.Find.Create", { label })}</p>`)) await createCurse({ grade, kind: "vengeful", place: true });
  return grade;
}

const RCT_LOSS = /^(Reverse Cursed|Reverse Technique|Reversed Technique|Mastered Reverse|Heavenly Pact: Reverse|Reverse Cursed Master)/;
export async function cursedUponDeath(actor) {
  actor = requireActor(actor);
  if (!actor || !game.user.isGM) return;
  if (!(await confirmDialog(t("Opt.cursedUponDeath.Name"), `<p>${t("Opt.Death.Confirm", { name: esc(actor.name) })}</p>`))) return;
  const lost = actor.items.filter((i) => RCT_LOSS.test(baseName(i)));
  // "Cursed Physiology breakthrough replaces the Reverse Cursed Technique breakthrough": same total, recorded as such.
  await queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    const i = ledger.events.findIndex((e) => e.kind === "rct");
    if (i < 0) return;
    ledger.events[i] = { ...ledger.events[i], kind: "physiology", reason: t("Opt.Death.Physiology") };
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: ledger, [`flags.${MODULE_ID}.cursedPhysiology`]: true }, { jjk5eLedger: true });
  });
  const feats = lost.filter((i) => i.type === "feat" && i.system?.type?.value === "feat").length;
  const races = actor.items.filter((i) => i.type === "race");
  const raceIds = new Set(races.map((i) => i.id));
  const granted = actor.items.filter((i) => raceIds.has(String(i.flags?.dnd5e?.advancementOrigin ?? "").split(".")[0]));
  const del = [...new Set([...lost, ...races, ...granted].map((i) => i.id))];
  if (del.length) await actor.deleteEmbeddedDocuments("Item", del);
  const race = await packDocByName("jjk5e-races", "Cursed Spirit (Vengeful)");
  if (race) await addWithAdvancement(actor, race);
  const ce = ceAbility(actor);
  const update = { [`flags.${MODULE_ID}.profaneBonus`]: (Number(actor.getFlag(MODULE_ID, "profaneBonus")) || 0) + 2 * feats,
    [`flags.${MODULE_ID}.madness`]: 1, [`flags.${MODULE_ID}.cursedDeath`]: true };
  for (const a of new Set(["str", "dex", "con", ce])) {
    const ab = actor.system.abilities?.[a] ?? {};
    update[`system.abilities.${a}.value`] = (Number(ab.value) || 10) + 2;
    update[`system.abilities.${a}.max`] = (Number(ab.max) || 20) + 2;
  }
  for (const a of ["int", "wis", "cha"].filter((x) => x !== ce)) update[`system.abilities.${a}.value`] = Math.max(1, (Number(actor.system.abilities?.[a]?.value) || 10) - 4);
  await actor.update(update);
  await setMadness(actor, 1);
  await chat(actor, `<p><strong>${t("Opt.cursedUponDeath.Name")}</strong>: ${t("Opt.Death.Done", { name: esc(actor.name), n: lost.length, pp: 2 * feats })}</p>`);
  // V.6: one Cursed Energy Feat or Innate Technique Feat the character meets the requirements of.
  await pickFeat(actor, t("Opt.Death.Feat"), { subtypes: ["jjkCursedEnergy", "jjkTechnique"] });
}

async function setMadness(actor, level) {
  await actor.setFlag(MODULE_ID, "madness", level);
  await setKindEffect(actor, "madness", level ? { name: t("Opt.Death.Madness", { n: level }), img: `${ICONS}/soul.svg`,
    description: `<p>${t("Opt.Death.MadnessHint")}</p>` } : null);
}

export async function weeklyMadnessSave(actor) {
  actor = requireActor(actor);
  if (!actor || !actor.getFlag(MODULE_ID, "cursedDeath")) return;
  let total = null;
  if (typeof actor.rollSavingThrow === "function") {
    const r = await actor.rollSavingThrow({ ability: "wis", target: 25 });
    total = (Array.isArray(r) ? r[0] : r)?.total ?? null;
  } else {
    const r = await new Roll(`1d20 + ${Number(actor.system.abilities?.wis?.mod) || 0}`).evaluate();
    await r.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Opt.Death.Weekly") });
    total = r.total;
  }
  if (total === null) return;
  if (total >= 25) {
    await setMadness(actor, 0);
    await actor.unsetFlag(MODULE_ID, "cursedDeath");
    await chat(actor, `<p>${t("Opt.Death.Free", { name: esc(actor.name) })}</p>`);
  } else await setMadness(actor, (Number(actor.getFlag(MODULE_ID, "madness")) || 0) + 1);
}

/**
 * Tough Trials (V.6 optional rule): the GM chooses ANY of the four increases for an untamed shikigami: +10 × CR hit
 * points, +2 × CR to its damage rolls, +½ CR to the DC of its features, +2 to one to three ability scores.
 */
async function toughTrialChoices(target) {
  const cr = Math.max(0, Number(target.system.details?.cr) || 0);
  const phys = ["str", "dex", "con"].sort((a, b) => (Number(target.system.abilities?.[b]?.value) || 0) - (Number(target.system.abilities?.[a]?.value) || 0));
  const box = (name, label, on = true) => `<label class="jjk-check"><input type="checkbox" name="${name}" ${on ? "checked" : ""}> ${label}</label>`;
  const abil = ABILITIES.map((a) => box(`ab_${a}`, a.toUpperCase(), phys.slice(0, 2).includes(a))).join(" ");
  return foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Opt.toughTrials.Name") },
    content: `<p>${t("Opt.Tough.Choose", { name: esc(target.name) })}</p>
      ${box("hp", t("Opt.Tough.OptHP", { n: 10 * cr }))}${box("dmg", t("Opt.Tough.OptDamage", { n: 2 * cr }))}
      ${box("dc", t("Opt.Tough.OptDC", { n: Math.floor(cr / 2) }))}<p>${t("Opt.Tough.OptAbilities")}</p><div>${abil}</div>`,
    ok: { label: t("Common.OK"), callback: (_e, button) => {
      const el = button.form.elements;
      return { hp: el.hp.checked, dmg: el.dmg.checked, dc: el.dc.checked, abilities: ABILITIES.filter((a) => el[`ab_${a}`]?.checked) };
    } } });
}

export async function toughTrial(actor, picks = null) {
  const target = optTarget();
  if (!game.user.isGM) return;
  if (!target) return ui.notifications.warn(t("Opt.Tough.NoTarget"));
  const old = kindEffect(target, "toughTrial");
  if (old) {
    await safeDelete(old);
    const hp = target.system.attributes?.hp ?? {};
    if (Number(hp.value) > Number(hp.max)) await target.update({ "system.attributes.hp.value": Number(hp.max) || 0 });
    return chat(target, `<p><strong>${t("Opt.toughTrials.Name")}</strong>: ${t("Opt.Tough.Removed", { name: esc(target.name) })}</p>`);
  }
  if(!optOn("toughTrials"))return false;
  const choice = picks ?? await toughTrialChoices(target);
  if (!choice) return false;
  const abilities = [...new Set(choice.abilities ?? [])].filter((a) => ABILITIES.includes(a));
  if (abilities.length > 3 || (!choice.hp && !choice.dmg && !choice.dc && !abilities.length)) {
    ui.notifications.warn(t("Opt.Tough.Invalid"));
    return false;
  }
  const cr = Math.max(0, Number(target.system.details?.cr) || 0);
  const dmg = String(2 * cr);
  const dc = Math.floor(cr / 2);
  const changes = [
    ...(choice.hp ? [{ key: "system.attributes.hp.max", mode: 2, value: String(10 * cr) }] : []),
    ...(choice.dmg ? ["mwak", "rwak", "msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.damage`, mode: 2, value: dmg })) : []),
    ...(choice.dc ? [{ key: "system.bonuses.spell.dc", mode: 2, value: String(dc) }] : []),
    ...abilities.map((a) => ({ key: `system.abilities.${a}.value`, mode: 2, value: "2" }))
  ];
  const parts = [choice.hp && `+${10 * cr} ${t("Opt.Tough.HP")}`, choice.dmg && `+${dmg} ${t("Opt.Tough.Damage")}`,
    choice.dc && `+${dc} ${t("Opt.Tough.DC")}`, abilities.length && `+2 ${abilities.map((a) => a.toUpperCase()).join(", ")}`].filter(Boolean);
  await setKindEffect(target, "toughTrial", { name: t("Opt.toughTrials.Name"), img: `${ICONS}/burnout.svg`, changes,
    description: `<p>${t("Opt.Tough.Effect")}</p><p>${esc(parts.join(" · "))}</p>` });
  if (choice.hp) {
    const hp = Number(target.system.attributes?.hp?.value) || 0;
    await target.update({ "system.attributes.hp.value": hp + 10 * cr });
  }
  await chat(target, `<p><strong>${t("Opt.toughTrials.Name")}</strong>: ${esc(target.name)} — ${esc(parts.join(" · "))}</p>`);
}

export const isTenShadowsRitual = activity => !!activity?.id && activity.item?.flags?.jjk5e?.tenShadowsTrial?.ritual === activity.id;
const TEN_SHADOWS_HOUR_ITEMS = ["Divine Dogs", "Trial", "Totality"];
const TEN_SHADOWS_DOGS = new Set(["mcfefVYZhnhS45Sw", "ajQ0RdpMMz5EBr4j"]);
const TEN_SHADOWS_RABBITS = "y1WkAUYBMEjnrzyj";
const TEN_SHADOWS_RITUAL = "GIb9Yt3s4aeTqp4K";
const TEN_SHADOWS_ABYSS = "hNJjLKYxQtIoCxkj";

export function gardenSummonFree(actor, activity) {
  return activity?.type === "summon" && activity.item?.flags?.[MODULE_ID]?.technique === "Ten Shadows" &&
    TEN_SHADOWS_HOUR_ITEMS.includes(baseName(activity.item)) && !isTenShadowsRitual(activity) &&
    !!ownDomainSource(actor, "Domain Expansion: Chimera Shadow Garden");
}

function gardenCopyProfiles(actor) {
  return summonProfiles(actor).filter(({ act, item, prof }) => {
    const flags = item.flags?.[MODULE_ID];
    const source = flags?.summons?.[act.id];
    return flags?.technique === "Ten Shadows" && TEN_SHADOWS_HOUR_ITEMS.includes(baseName(item)) &&
      Number(source?.count) === 1 && Number(prof.count || 1) === 1 && !isTenShadowsRitual(act) &&
      ![source.name, prof.name].some(name => /mahoraga/i.test(name ?? "") || (name && recallBlocked(actor, name))) &&
      !(source.name && fallen(actor).includes(source.name.toLowerCase())) && tenShadowsTrialAllowed(actor, act, prof, false);
  });
}

function gardenCopyWindow(actor) {
  const token = ownDomainSource(actor, "Domain Expansion: Chimera Shadow Garden");
  const turn = token && actionTurn(actor);
  if (!turn || activeEntries(SUMMONS.readRegistry(actor)).some(entry => entry.activityId === TEN_SHADOWS_ABYSS && summonPresent277(entry))) return null;
  const last = actor.getFlag(MODULE_ID, "gardenCopyTurn");
  const opening = getDomain(actor).openingId;
  return { token, turn: turn.key, opening, available: Math.max(0, ceMod(actor) - (last?.turn === turn.key ? last.count : 0)) };
}

function gardenCopyPrice(actor, source) {
  const energy = activityEnergyProfile(actor, source, {}, { outsideDomain: true });
  return energy.blocked || !Number.isFinite(energy.cost) || energy.cost <= 0 ? null : energy;
}

export async function promptGardenCopies(actor, activity) {
  const window = gardenCopyWindow(actor);
  if (!window?.available || !canUseDomainActivity(actor, activity)) { ui.notifications.warn(t("Shikigami.CopyUnavailable")); return false; }
  const choices = gardenCopyProfiles(actor).map(source => ({ ...source, energy: gardenCopyPrice(actor, source.act) })).filter(entry => entry.energy);
  if (!choices.length) { ui.notifications.warn(t("Shikigami.CopyUnavailable")); return false; }
  const options = choices.map(({ prof, energy }, index) => `<option value="${index}">${esc(prof.name)} (${energy.cost} CE)</option>`).join("");
  const picked = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: activity.item.name }, rejectClose: false,
    content: `<label>${t("Shikigami.CopyProfile")} <select name="source">${options}</select></label>
      <label>${t("Shikigami.FusionCount")} <input name="count" type="number" min="1" max="${window.available}" value="1" required></label>`,
    ok: { callback: (_event, button) => ({ index: Number(button.form.elements.source.value), count: button.form.elements.count.valueAsNumber }) } });
  const choice = choices[picked?.index];
  if (!choice || !Number.isInteger(picked.count) || picked.count < 1 || picked.count > window.available) return false;
  const cost = activityCECost({ base: choice.energy.cost * picked.count });
  const request = { actor: actor.uuid, item: choice.item.id, activity: choice.act.id, profile: choice.prof._id,
    source: choice.prof.uuid, count: picked.count, cost, opening: window.opening, turn: window.turn };
  await chat(actor, `<div class="jjk5e-card"><p>${t("Shikigami.CopyQuote", { name: esc(choice.prof.name), count: picked.count, cost })}</p>
    <button type="button" data-jjk5e-garden-copy>${t("Shikigami.CopyPlace")}</button></div>`,
  { ...privateTo(actor), flags: { [MODULE_ID]: { gardenCopyRequest: request } } });
  return true;
}

function gardenCopyRequest(actor, request) {
  const window = gardenCopyWindow(actor);
  if (!window || window.turn !== request.turn || window.opening !== request.opening ||
      !Number.isSafeInteger(request.count) || request.count < 1 || request.count > window.available) return null;
  const profile = gardenCopyProfiles(actor).find(({ item, act, prof }) => item.id === request.item &&
    act.id === request.activity && prof._id === request.profile && prof.uuid === request.source);
  if (!profile) return null;
  if (!actionGate(actor, profile.act) || (profile.act.activation?.type === "action" && combatInteractionState(actor)?.action) ||
      (profile.act.activation?.type === "bonus" && combatInteractionState(actor)?.bonus)) return null;
  const energy = gardenCopyPrice(actor, profile.act);
  if (!energy || activityCECost({ base: energy.cost * request.count }) !== request.cost) return null;
  return { profile, window, energy };
}

const GARDEN_COPY_PLACING = new Set();
export async function placeGardenCopies(message) {
  const request = message.getFlag?.(MODULE_ID, "gardenCopyRequest");
  if (!isActiveGM() || !request || !message.uuid || message.getFlag(MODULE_ID, "gardenCopyStatus") || GARDEN_COPY_PLACING.has(request.actor)) return false;
  GARDEN_COPY_PLACING.add(request.actor);
  try {
    const actor = await fromUuid(request.actor).catch(() => null);
    if (!actor || (message.author && !canDirectDomain(message.author, actor))) return false;
    const plan = gardenCopyRequest(actor, request);
    const scene = plan?.window.token.parent;
    if (!plan || scene.id !== canvas?.scene?.id) { ui.notifications.warn(t("Shikigami.CopyUnavailable")); return false; }
    const pool = findPool(actor);
    const availableCE = pool ? poolValue(pool) : 0;
    if (setting("autoSpendCE") && availableCE < request.cost) {
      ui.notifications.warn(t("Notify.NotEnoughCE", { value: availableCE, cost: request.cost }));
      return false;
    }
    const { act, prof, item } = plan.profile;
    const options = {};
    const source = await docClass("Actor").fetchExisting(prof.uuid, { folderId: actor.folder?.id ?? null,
      origin: { key: "flags.dnd5e.summon.origin", value: item.uuid } });
    if (!source?.prototypeToken || source.type !== "npc") return false;
    const positions = await act.getPlacement(source.prototypeToken, { ...prof, count: String(request.count) }, options);
    if (positions?.length !== request.count) return false;
    const domain = getDomain(actor);
    const tokens = [];
    for (const placement of positions) {
      const updates = await act.getChanges(source, prof, options);
      if (domain?.levelId && !placement.level && !updates.tokenUpdates.level) updates.tokenUpdates.level = domain.levelId;
      const size = { width: source.prototypeToken.width, height: source.prototypeToken.height, ...placement, ...updates.tokenUpdates };
      if (!insideDomain(domain, { ...size, parent: scene })) { ui.notifications.warn(t("Shikigami.CopyOutside")); return false; }
      updates.tokenUpdates.actorLink = false;
      updates.tokenUpdates.disposition = plan.window.token.disposition;
      const token = await act.getTokenData({ actor: source, placement, ...updates });
      SUMMONS.stamp(token, { summoner: actor, item, activity: act, profile: prof });
      foundry.utils.setProperty(token, `flags.${MODULE_ID}.gardenCopy`, request.opening);
      tokens.push(token);
    }
    return await queueCE(actor, async () => {
      const current = gardenCopyRequest(actor, request);
      if (!current || (setting("autoSpendCE") && cePending(findPool(actor)))) return false;
      if (current.window.token.parent?.id!==scene.id || canvas?.scene?.id!==scene.id ||
          (message.author && !canDirectDomain(message.author,actor)) ||
          !tokens.every(token=>insideDomain(getDomain(actor),{...token,parent:scene}))) return false;
      await message.setFlag(MODULE_ID, "gardenCopyStatus", "pending");
      const auto = setting("autoSpendCE");
      if (auto && !await doSpendCE(actor, request.cost, item.name, { exact: true, quiet: true })) {
        await message.unsetFlag(MODULE_ID, "gardenCopyStatus");
        return false;
      }
      const previous = actor.getFlag(MODULE_ID, "gardenCopyTurn");
      const previousCount = ceMod(actor) - current.window.available;
      const activation = act.activation?.type;
      // Keep the reservation if Foundry cannot confirm whether token creation took effect.
      await actor.setFlag(MODULE_ID, "gardenCopyTurn", { turn: request.turn, count: previousCount + tokens.length, activation });
      const created = await scene.createEmbeddedDocuments("Token", tokens, { dnd5e: { autoRollNPCHP: "no" } });
      if (auto && created.length < tokens.length) {
        const refund = activityCECost({ base: current.energy.cost * (tokens.length - created.length) });
        await doSpendCE(actor, -refund, item.name, { exact: true, quiet: true });
      }
      if (!created.length) {
        if (previous) await actor.setFlag(MODULE_ID, "gardenCopyTurn", previous);
        else await actor.unsetFlag(MODULE_ID, "gardenCopyTurn");
        await message.unsetFlag(MODULE_ID, "gardenCopyStatus");
        return false;
      }
      if (created.length < tokens.length) await actor.setFlag(MODULE_ID, "gardenCopyTurn", { turn: request.turn, count: previousCount + created.length, activation });
      if (auto && current.energy.sixEyes) await actor.unsetFlag(MODULE_ID, "sixEyesNext");
      if (auto && current.energy.minusNext) await actor.unsetFlag(MODULE_ID, "costMinusNext");
      recordTurnActivity(act, {});
      await message.setFlag(MODULE_ID, "gardenCopyStatus", "placed");
      try {
        if (activation === "action") await globalThis.MidiQOL?.setActionUsed?.(actor);
        if (activation === "bonus") await globalThis.MidiQOL?.setBonusActionUsed?.(actor);
      } catch (err) { reportError("Shikigami Clones action", err); }
      return true;
    });
  } finally { GARDEN_COPY_PLACING.delete(request.actor); }
}

// Legacy entries and scenes unavailable on this client stay authoritative until the GM reconciles them.
export function summonPresent277(entry) {
  if (!entry?.sceneId || !entry.tokenId || !entry.tokenUuid) return true;
  const tokens=game.scenes?.get?.(entry.sceneId)?.tokens;
  if (!tokens?.get) return true;
  const doc=tokens.get(entry.tokenId);
  if (!doc || doc.uuid!==entry.tokenUuid) return false;
  const mark=doc.flags?.jjk5e?.summon;
  return !mark || (mark.id===entry.id && (!entry.summonerUuid || mark.summonerUuid===entry.summonerUuid));
}
export function tenShadowsCapacityReason(actor, activity, gm = game.user.isGM, requestedCount) {
  if (gm || !actor || activity?.type !== "summon" || activity.item?.flags?.jjk5e?.technique !== "Ten Shadows" ||
      !TEN_SHADOWS_HOUR_ITEMS.includes(baseName(activity.item))) return "";
  const live = activeEntries(SUMMONS.readRegistry(actor)).filter(entry =>
    entry.technique === "Ten Shadows" && entry.activityId !== TEN_SHADOWS_RITUAL && !entry.gardenCopy && summonPresent277(entry));
  if (live.some(entry => entry.activityId === TEN_SHADOWS_ABYSS)) return "Summon.AbyssActive";
  const level = characterLevel(actor);
  if (!level || isTenShadowsRitual(activity)) return "";
  const groups = new Set(live.map(entry => TEN_SHADOWS_DOGS.has(entry.activityId) ? "dogs" :
    entry.activityId === TEN_SHADOWS_RABBITS ? "rabbits" : entry.id));
  const count = requestedCount ?? (Number(activity.item.flags.jjk5e.summons?.[activity.id]?.count) || 1);
  if (TEN_SHADOWS_DOGS.has(activity.id)) {
    const dogs = live.filter(entry => TEN_SHADOWS_DOGS.has(entry.activityId)).length;
    return dogs + count <= 2 && (groups.has("dogs") || groups.size + 1 <= Math.ceil(level / 2)) ? "" : "Summon.TrialCapacity";
  }
  if (activity.id === TEN_SHADOWS_RABBITS && groups.has("rabbits")) return "Summon.TrialCapacity";
  return groups.size + count <= Math.ceil(level / 2) ? "" : "Summon.TrialCapacity";
}

/** Honor native profile level limits, then apply V.6 taming rules. Shared by the sheet, dialog and GM fallback. */
export function eligibleSummons(actor, activity, gm = game.user.isGM) {
  const profiles = activity.availableProfiles ?? activity.profiles ?? [];
  if (!isTenShadowsRitual(activity) || gm) return profiles;
  return profiles.filter(p => tenShadowsTrialAllowed(actor, activity, p, gm));
}

export function prepareTrialChoice(actor, activity, usage) {
  const profiles = eligibleSummons(actor, activity);
  if (!profiles.length) return false;
  // D&D5e 6.1.2 prepares the default before preUseActivity. Only narrow its temporary copy.
  const owned = actor?.items?.get?.(activity.item.id);
  const original = owned?.system.activities?.get?.(activity.id) ?? owned?.system.activities?.[activity.id];
  if (owned && owned !== activity.item && Array.isArray(activity.profiles) && original?.profiles !== activity.profiles) {
    activity.profiles.splice(0, activity.profiles.length, ...profiles);
  }
  if (usage?.summons && !profiles.some(p => p._id === usage.summons.profile)) usage.summons.profile = profiles[0]._id;
  return true;
}

export function tenShadowsTrialAllowed(actor, activity, profile = null, gm = game.user.isGM) {
  const rules = activity?.item?.flags?.jjk5e?.tenShadowsTrial;
  if (!rules || !actor || gm) return true;
  const ritual = isTenShadowsRitual(activity);
  if (ritual && !profile) return eligibleSummons(actor, activity, gm).length > 0;
  const name = ritual ? rules.profiles?.[profile._id] : rules.paid?.[activity.id];
  if (!name) return !ritual;
  const state = actor.getFlag(MODULE_ID, "techTrackers")?.shadows?.list?.[name] ?? "untamed";
  return ritual ? state === "untamed" : state === "tamed" || state === "out";
}

export function prepareTenShadowsRitualToken(activity, data) {
  if (!data || !isTenShadowsRitual(activity)) return;
  data.disposition = CONST.TOKEN_DISPOSITIONS?.HOSTILE ?? -1;
  data.actorLink = false;
  foundry.utils.setProperty(data, "flags.jjk5e.tenShadowsRitual", true);
}

export async function shikigamiFusionProfiles(actor) {
  const lost = new Set(fallen(actor));
  const roster = actor.getFlag(MODULE_ID, "techTrackers")?.shadows?.list ?? {};
  const profiles = [];
  for (const item of actor.items ?? []) {
    const book = baseName(item);
    const flags = item.flags?.jjk5e;
    if (flags?.technique !== "Ten Shadows" || !TEN_SHADOWS_HOUR_ITEMS.includes(book)) continue;
    for (const activity of item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {})) {
      const id = activity.id ?? activity._id;
      const source = flags.summons?.[id];
      if (activity.type !== "summon" || !source || Number(source.count) !== 1) continue;
      const key = flags.tenShadowsTrial?.paid?.[id] ??
        ({ "Mourning Tiger": "Mourn Tiger", Mahoraga: "Divine General Mahoraga" })[source.name] ?? source.name;
      for (const profile of activity.profiles ?? []) {
        const doc = await summonDoc(profile);
        if (doc?.documentName !== "Actor" || doc.type !== "npc") continue;
        const system = doc.system;
        const names = [key, source.name, profile.name, baseName(doc)].filter(Boolean).map(name => name.toLowerCase());
        const dead = names.some(name => lost.has(name)) || roster[key] === "lost";
        const known = book === "Divine Dogs" || book === "Totality" || ["tamed", "out"].includes(roster[key]) || game.user.isGM;
        const [alteration, bonusHP] = ABYSS_ALTERATIONS[key] ?? [];
        profiles.push({ id: `${item.id}:${id}:${profile._id}`, key, name: doc.name, uuid: doc.uuid,
          living: known && !dead && !names.some(name => recallBlocked(actor, name)),
          fallen: dead, totality: book === "Totality", excluded: ["Rabbit Escape", "Divine General Mahoraga"].includes(key),
          alteration, bonusHP, ce: Number(flags.ceCosts?.[id]), cr: Number(system.details?.cr),
          hp: Number(system.attributes?.hp?.max), ac: Number(system.attributes?.ac?.value ?? system.attributes?.ac?.flat),
          size: system.traits?.size, speeds: system.attributes?.movement,
          abilities: Object.fromEntries(Object.entries(system.abilities ?? {}).map(([name, ability]) => [name, Number(ability.value)])) });
      }
    }
  }
  return profiles;
}

async function chooseShikigamiFusion(title, bases, donors, proficiency = null, most = 1, second = false) {
  // The two have to be different: the first proposal already is, and without such a pair there is nothing to choose.
  const differ = (base, donor) => base.id !== donor.id && (!base.key || base.key !== donor.key);
  const first = bases.find(base => donors.some(donor => differ(base, donor)));
  if (!first) {
    ui.notifications.warn(t("Shikigami.NoFusionProfiles"));
    return null;
  }
  const options = (entries, chosen) => entries.map(entry => `<option value="${esc(entry.id)}"${entry === chosen ? " selected" : ""}>${esc(entry.name)}</option>`).join("");
  const quantity = proficiency === null ? "" :
    `<label>${t("Shikigami.FusionCount")} <input type="number" name="count" min="1" max="${proficiency}" value="1" step="1" required></label>
      <label><input name="shrink" type="checkbox"> ${t("Shikigami.FusionShrink")}</label>`;
  const form = `<label>${t("Shikigami.FusionBase")} <select name="base">${options(bases, first)}</select></label>
    <label>${t("Shikigami.FusionDonor")} <select name="donor">${options(donors, donors.find(donor => differ(first, donor)))}</select></label>${second ? `<label>${t("Realm.Second")} <select name="second"><option value="">${t("Realm.NoSecond")}</option>${options(donors)}</select></label>` : ""}${quantity}${most > 1 ? `<fieldset><legend>${t("Shadow.More", { n: most })}</legend>${donors.map(entry => `<label class="jjk-check"><input type="checkbox" name="more" value="${esc(entry.id)}"> ${esc(entry.name)}</label>`).join("")}</fieldset>` : ""}`;
  const pick = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title }, content: form, rejectClose: false,
    ok: { callback: (_event, button) => {
      const fields = button.form.elements;
      return { base: fields.base.value, donor: fields.donor.value, count: fields.count?.valueAsNumber, shrink: fields.shrink?.checked, ...(second ? { second: fields.second.value } : {}),
        ...(most > 1 ? { more: [...button.form.querySelectorAll('input[name="more"]:checked')].map(box => box.value) } : {}) };
    } }
  });
  if (!pick) return null;
  return { ...pick, base: bases.find(entry => entry.id === pick.base), donor: donors.find(entry => entry.id === pick.donor), extra: donors.find(entry => entry.id === pick.second) ?? null };
}

function abyssSummary(plan) {
  return t("Shikigami.AbyssSummary", { name: esc(plan.name), count: plan.count, hp: plan.hp, cost: plan.cost,
    size: esc(CONFIG.DND5E?.actorSizes?.[plan.size]?.label ?? plan.size),
    alteration: [plan.alteration, plan.second].filter(Boolean).map(key => t(`Shikigami.Alteration.${key}`)).join(" + ") });
}

export function abyssAvailable(actor, limited = [], ownRegistration = null) {
  const active = activeEntries(SUMMONS.readRegistry(actor)).filter(entry =>
    entry.activityId === TEN_SHADOWS_ABYSS && summonPresent277(entry) && (!ownRegistration || entry.abyss?.use !== ownRegistration));
  const remaining = (Number(actor.system?.attributes?.prof) || 0) - active.length;
  return Math.max(0, Math.min(remaining, ...limited.map(key =>
    2 - active.filter(entry => entry.abyss?.sources?.includes(key)).length)));
}

export function shadowTargets(activity) {
  const targets = [...(game.user?.targets ?? [])].map(target => target.document ?? target);
  const max = shadowAttackMode(activity) === "zero" ? 3 : 1;
  return targets.length && targets.length <= max && targets.every(target => target.actor) ? targets : [];
}

export const shadowTargetKey = (targets) => targets.map(target => target.uuid ?? target.actor.uuid).sort().join("|");

export function mortalityCritical(target) {
  const combat = game.combat;
  if (target.actor?.statuses?.has?.("surprised")) return true;
  if (!combat?.started || combat.round !== 1) return false;
  const index = combat.turns?.findIndex(combatant => combatant.tokenId === target.id) ?? -1;
  return index > combat.turn;
}

export function shadowAttackPlan(actor, activity, usage) {
  const mode = shadowAttackMode(activity);
  if (!mode || !actor?.isOwner) return null;
  const plan = SHADOW_ATTACK_USES.get(actor.uuid);
  if (!plan || usage?.jjk5eShadowUse !== plan.id || plan.activityUuid !== activity.uuid || !plan.attack) return null;
  if (shadowTargetKey(shadowTargets(activity)) !== plan.targetKey || !shadowWeaponAttacks(actor, mode).includes(plan.attack)) return null;
  return plan;
}

export function shadowOutcomeV6(mode,outcome) {
  return ["hit","critical","miss"].includes(outcome) || (mode==="strike" && ["unaware","failedDex"].includes(outcome));
}

/** A result that the module has rolled does not wait for the GM's click: a pin always, damage and healing with Midi-QOL. */
export async function settleShadow(actor, plan, message) {
  if (message?.id && (plan.rolls || !message.getFlag?.(MODULE_ID, "shadowResult")?.weapon)) await viaTech("shadowApply", { actorUuid: actor.uuid, messageId: message.id });
  return message;
}

const PENDING_SHADOW_RESULTS = new Set();
export async function applyShadowResult(message, index) {
  const result = message?.getFlag?.(MODULE_ID, "shadowResult");
  const target = Number.isInteger(index) ? result?.targets?.[index] : null;
  if (!isActiveGM() || !target) return false;
  const binding = result.type === "binding";
  if (!binding && (!Number.isFinite(result.total) || result.total <= 0 || !["healing", "necrotic"].includes(result.type))) return false;
  const flag = `shadowResultApplied.${index}`;
  const key = `${message.id}:${index}`;
  if (PENDING_SHADOW_RESULTS.has(key) || message.getFlag(MODULE_ID, flag)) return false;
  PENDING_SHADOW_RESULTS.add(key);
  try {
    const document = await fromUuid(target.uuid);
    const actor = document?.actor ?? document;
    if (actor?.uuid !== target.actor) return false;
    const pin = binding ? await shadowBindingEffect(result) : null;
    if (binding ? !pin : typeof actor.applyDamage !== "function") return false;
    // Reserve before the write so a failed response cannot turn a retry into a second application.
    await message.setFlag(MODULE_ID, flag, "pending");
    if (binding) await actor.createEmbeddedDocuments("ActiveEffect", [pin]);
    else await actor.applyDamage([{ value: result.total, type: result.type }], { isDelta: true, originatingMessage: message });
    await message.setFlag(MODULE_ID, flag, "applied");
    return true;
  } finally {
    PENDING_SHADOW_RESULTS.delete(key);
  }
}

async function shadowBindingEffect(result) {
  const source = await fromUuid(result.source);
  const weapon = await fromUuid(result.weapon);
  if (!source?.actor || weapon?.actor?.uuid !== source.actor.uuid || weapon.type !== "weapon" ||
      !Object.values(source.flags?.[MODULE_ID]?.shadowAttack ?? {}).includes("binding")) return null;
  const template = source.effects?.find(effect => effect.flags?.[MODULE_ID]?.darkBinding);
  if (!template) return null;
  const { _id, ...data } = template.toObject();
  data.origin = source.uuid;
  data.flags[MODULE_ID].shadowPinWeapon = weapon.uuid;
  return data;
}

export async function promptAbyssFusion(actor, activity, usage, message) {
  if (!actor?.isOwner || typeof activity.use !== "function" || ABYSS_USES.has(actor.uuid)) return;
  const pending = { activityUuid: activity.uuid, id: foundry.utils.randomID() };
  ABYSS_USES.set(actor.uuid, pending);
  try {
    const available = abyssAvailable(actor);
    if (!available) { ui.notifications.warn(t("Shikigami.AbyssCapacity")); return false; }
    const living = (await shikigamiFusionProfiles(actor)).filter(entry => entry.living);
    const picked = await chooseShikigamiFusion(activity.item.name, living, living.filter(entry => entry.alteration), available, 1, hasFeatureNamed(actor, "Chimerafication"));
    if (!picked) return false;
    const profiles = [picked.base, picked.donor, picked.extra].filter(Boolean);
    const sources = profiles.map(entry => entry.key);
    const limited = profiles.filter(entry => entry.cr >= 4).map(entry => entry.key);
    const plan = abyssPlan(picked.base, picked.donor, { ...picked, proficiency: abyssAvailable(actor, limited) });
    if (!plan) { ui.notifications.warn(t("Shikigami.AbyssInvalid")); return false; }
    pending.plan = { ...plan, sources, limited, name: picked.base.name, baseId: picked.base.id, donorId: picked.donor.id, ...(picked.extra ? { extraId: picked.extra.id } : {}), shrink: picked.shrink ?? false };
    if (!await confirmDialog(activity.item.name, `<p>${abyssSummary(pending.plan)}</p>`)) return false;
    const config = { ...usage, scaling: plan.cost * 2, jjk5eAbyssId: pending.id };
    return await activity.use(config, { configure: false }, message ?? {});
  } finally { ABYSS_USES.delete(actor.uuid); }
}

export async function postAbyssPlan(actor, activity, plan) {
  await chat(actor, `<div class="jjk5e-card"><p>${abyssSummary(plan)}</p><p>${t("Shikigami.AbyssPlacement")}</p>
    <button type="button" data-jjk5e-abyss-place>${t("Realm.Place", { n: plan.count })}</button>
    <button type="button" data-jjk5e-abyss-draft>${t("Shikigami.AbyssDraft")}</button>
    <button type="button" data-jjk5e-abyss-register>${t("Shikigami.AbyssRegister")}</button></div>`, {
    flags: { jjk5e: { abyssRegistration: { actorUuid: actor.uuid, itemId: activity.item.id, count: plan.count,
      sources: plan.sources, limited: plan.limited, baseId: plan.baseId, donorId: plan.donorId, shrink: plan.shrink,
      cost: plan.cost, hp: plan.hp, size: plan.size, alteration: plan.alteration, ...(plan.extraId ? { extraId: plan.extraId, second: plan.second } : {}) } } }
  });
}

export async function createAbyssDraft(message) {
  const request = message.flags?.jjk5e?.abyssRegistration;
  if (!isActiveGM() || !request?.baseId || request.done || request.draft || !message.uuid || ABYSS_CARD_BUSY.has(message.uuid)) return false;
  ABYSS_CARD_BUSY.add(message.uuid);
  try {
    const caster = await fromUuid(request.actorUuid).catch(() => null);
    const item = caster?.items?.get(request.itemId);
    if (item?.flags?.[MODULE_ID]?.abyssFusion !== TEN_SHADOWS_ABYSS) return false;
    const existing = game.actors?.find(actor => actor.flags?.[MODULE_ID]?.abyssDraft === message.uuid &&
      actor.flags?.[MODULE_ID]?.personalFor === caster.uuid);
    if (existing) {
      await message.setFlag(MODULE_ID, "abyssRegistration", { ...request, draft: existing.uuid });
      return true;
    }
    const profiles = await shikigamiFusionProfiles(caster);
    const base = profiles.find(entry => entry.id === request.baseId);
    const donor = profiles.find(entry => entry.id === request.donorId);
    const extra = request.extraId ? profiles.find(entry => entry.id === request.extraId) ?? {} : null;
    const rules = abyssPlan(base, donor, { extra, count: request.count, shrink: request.shrink, proficiency: caster.system?.attributes?.prof });
    if (!rules || ["cost", "hp", "size", "alteration", "second"].some(key => rules[key] !== request[key])) {
      ui.notifications.warn(t("Shikigami.AbyssDraftChanged"));
      return false;
    }
    const source = await fromUuid(base.uuid).catch(() => null);
    const donorActor = await fromUuid(donor.uuid).catch(() => null);
    const extraActor = extra ? await fromUuid(extra.uuid).catch(() => null) : null;
    if (!source || !donorActor || (extra && !extraActor)) return false;
    const gifts = [[rules.alteration, donorActor], [rules.second, extraActor]].filter(([key]) => ABYSS_DONOR_FEATURES[key])
      .map(([key, from]) => ({ test: ABYSS_DONOR_FEATURES[key], feature: from.items?.find(owned => ABYSS_DONOR_FEATURES[key].test(baseName(owned))) }));
    if (gifts.some(gift => !gift.feature)) { ui.notifications.warn(t("Shikigami.AbyssDraftChanged")); return false; }
    const name = t("Shikigami.AbyssDraftName", { name: base.name, donor: [donor, extra].filter(Boolean).map(entry => entry.name).join(" + ") });
    const data = await personalShikigamiData(caster, source, null, name);
    data.system.attributes.hp = { ...data.system.attributes.hp, max: rules.hp, value: rules.hp, temp: 0 };
    data.system.traits.size = rules.size;
    const prototype = data.prototypeToken ??= { name };
    prototype.actorLink = false;
    if (request.shrink) prototype.width = prototype.height = SHIKIGAMI_TOKEN_SIZES[rules.size];
    if ([rules.alteration, rules.second].includes("Flight")) {
      const movement = data.system.attributes.movement ??= { units: "ft" };
      const fly = movement.units === "m" ? 18.288 : 60;
      // dnd5e 6 keeps speeds under movement.speeds; dnd5e 5.3 keeps them on movement itself.
      if (movement.speeds && typeof movement.speeds === "object") movement.speeds.fly = Math.max(Number(movement.speeds.fly) || 0, fly);
      else movement.fly = Math.max(Number(movement.fly) || 0, fly);
    }
    for (const { test, feature } of gifts) if (!data.items?.some(owned => test.test(baseName(owned)))) {
      const { _id, ...copied } = feature.toObject();
      (data.items ??= []).push(copied);
    }
    foundry.utils.setProperty(data, "flags.jjk5e.abyssDraft", message.uuid);
    const draft = await docClass("Actor").create(data);
    if (!draft) return false;
    await message.setFlag(MODULE_ID, "abyssRegistration", { ...request, draft: draft.uuid });
    draft.sheet?.render(true);
    return true;
  } finally { ABYSS_CARD_BUSY.delete(message.uuid); }
}

export async function registerAbyssTokens(message) {
  const data = message.flags?.jjk5e?.abyssRegistration;
  if (!isActiveGM() || !data?.actorUuid || data.done || !message.uuid || ABYSS_CARD_BUSY.has(message.uuid) ||
      ABYSS_REGISTERING_CASTERS.has(data.actorUuid)) return false;
  ABYSS_CARD_BUSY.add(message.uuid);
  ABYSS_REGISTERING_CASTERS.add(data.actorUuid);
  try {
    const caster = await fromUuid(data.actorUuid).catch(() => null);
    const item = caster?.items?.get?.(data.itemId);
    const activity = item?.system?.activities?.get?.(TEN_SHADOWS_ABYSS);
    if (!isAbyssFusion(activity) || !Number.isSafeInteger(data.count) || data.count < 1 || data.count > 20) return false;
    const draft = data.draft ? await fromUuid(data.draft).catch(() => null) : null;
    if (data.draft && draft?.flags?.[MODULE_ID]?.abyssDraft !== message.uuid) return false;
    if (data.count > abyssAvailable(caster, data.limited, message.uuid)) {
      ui.notifications.warn(t("Shikigami.AbyssCapacity"));
      return false;
    }
    const tokens = data.tokens ? await Promise.all(data.tokens.map(uuid => fromUuid(uuid).catch(() => null))) :
      [...(canvas?.tokens?.controlled ?? [])].map(token => token.document);
    if (!abyssGroup240(tokens) || tokens.length !== data.count || new Set(tokens.map(token => token?.uuid)).size !== data.count ||
        tokens.some(token => !token?.uuid || !token.actor?.isToken || token.actor.type !== "npc" ||
        (draft && token.actorId !== draft.id) ||
        (token.flags?.jjk5e?.summon && token.flags?.jjk5e?.abyssAltered !== message.uuid))) {
      ui.notifications.warn(t("Shikigami.AbyssSelectTokens", { count: data.count }));
      return false;
    }
    if (!data.tokens) await message.setFlag(MODULE_ID, "abyssRegistration", { ...data, tokens: tokens.map(token => token.uuid) });
    for (const token of tokens) {
      if (token.flags?.jjk5e?.abyssAltered !== message.uuid) {
        const updates = {};
        SUMMONS.stamp(updates, { summoner: caster, item, activity });
        foundry.utils.setProperty(updates, "flags.jjk5e.abyssAltered", message.uuid);
        foundry.utils.setProperty(updates, "flags.jjk5e.abyssSources", data.sources);
        await token.update(updates);
      }
      await SUMMONS.register(token, game.user.id);
      if (SUMMONS.readRegistry(caster).entries[token.flags?.jjk5e?.summon?.id]?.tokenUuid !== token.uuid) return false;
    }
    await message.setFlag(MODULE_ID, "abyssRegistration", { ...data, tokens: tokens.map(token => token.uuid), done: true });
    return true;
  } finally {
    ABYSS_CARD_BUSY.delete(message.uuid);
    ABYSS_REGISTERING_CASTERS.delete(data.actorUuid);
  }
}

export async function promptTotalityPlan(actor) {
  if (!actor?.isOwner || optOn("totalityAlt")) return;
  const profiles = (await shikigamiFusionProfiles(actor)).filter(entry => !entry.excluded);
  // Chimerafication: tamed shikigami can be sacrificed too, and more than one can go into the fusion.
  const chimeric = hasFeatureNamed(actor, "Chimerafication"), most = chimeric ? chimeraLimit(actor.system?.attributes?.prof) : 1;
  const picked = await chooseShikigamiFusion("Totality", profiles.filter(entry => entry.living && !entry.totality),
    profiles.filter(entry => entry.fallen || (chimeric && entry.living && !entry.totality)), null, most);
  if (!picked) return;
  const donors = [...new Set([picked.donor, ...(picked.more ?? []).map(id => profiles.find(entry => entry.id === id))])].filter(entry => entry && entry.id !== picked.base?.id);
  const plan = donors.length > 1 || (donors[0] && !donors[0].fallen) ? (donors.length <= most ? chimeraPlan(picked.base, donors, totalityPlan) : null) : totalityPlan(picked.base, picked.donor);
  if (!plan) { ui.notifications.warn(t("Shikigami.NoFusionProfiles")); return; }
  const abilities = Object.entries(plan.abilities).map(([key, value]) => `${esc(CONFIG.DND5E?.abilities?.[key]?.label ?? key.toUpperCase())} ${value}`);
  const speeds = Object.entries(plan.speeds).filter(([, speed]) => speed > 0).map(([key, speed]) =>
    `${esc(CONFIG.DND5E?.movementTypes?.[key]?.label ?? key)} ${speed} ft`);
  const sizes = plan.sizes.map(size => esc(CONFIG.DND5E?.actorSizes?.[size]?.label ?? size));
  const size = plan.sizes.length > 1 ? await chooseTotalitySize(plan.sizes) : plan.sizes[0];
  if (plan.sizes.length > 1 && !size) return;
  await chat(actor, `<div class="jjk5e-card"><h4>${esc(picked.base.name)} + ${donors.map(entry => esc(entry.name)).join(" + ")}</h4>
    <p>${t("Shikigami.TotalityStats", plan)}</p><p>${[...abilities, ...speeds, ...sizes].join(" · ")}</p>
    <p>${t("Shikigami.TotalityManual")}</p>
    <button type="button" data-jjk5e-totality-draft>${t("Shikigami.TotalityDraft")}</button>
    <button type="button" data-jjk5e-totality-done>${t("Shadow.RitualDone")}</button></div>`, {
    flags: { jjk5e: { totalityDraft: { actorUuid: actor.uuid, baseId: picked.base.id, donorId: donors[0].id, ...(size ? { size } : {}),
      ...(donors.length > 1 || !donors[0].fallen ? { donorIds: donors.map(entry => entry.id), sacrificed: donors.filter(entry => !entry.fallen).map(entry => entry.key ?? entry.name) } : {}) } } }
  });
}
/** «Their size can be either of the shikigami.» */
async function chooseTotalitySize(sizes) {
  const label = (size) => CONFIG.DND5E?.actorSizes?.[size]?.label ?? size;
  return foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: "Totality" }, rejectClose: false,
    content: `<label>${t("Shadow.Size")} <select name="size">${sizes.map(size => `<option value="${esc(size)}">${esc(label(size))}</option>`).join("")}</select></label>`,
    ok: { callback: (_event, button) => button.form.elements.size.value } });
}

const totalityDrafts = new Set();
export async function createTotalityDraft(message) {
  const request = message.flags?.jjk5e?.totalityDraft;
  if (!isActiveGM() || optOn("totalityAlt") || !request || request.actor || !message.uuid || totalityDrafts.has(message.uuid)) return false;
  totalityDrafts.add(message.uuid);
  try {
    const owner = await fromUuid(request.actorUuid).catch(() => null);
    if (!owner?.items?.some(item => item.flags?.jjk5e?.totalityPlan)) return false;
    const profiles = await shikigamiFusionProfiles(owner);
    const base = profiles.find(entry => entry.id === request.baseId);
    const donor = profiles.find(entry => entry.id === request.donorId);
    const donors = request.donorIds?.length ? request.donorIds.map(id => profiles.find(entry => entry.id === id)) : [donor];
    const chimeric = request.donorIds?.length && hasFeatureNamed(owner, "Chimerafication") && donors.length <= chimeraLimit(owner.system?.attributes?.prof);
    if (!base?.living || base.totality || base.excluded || donors.some(entry => !entry || !(entry.fallen || (chimeric && entry.living && !entry.totality)) || entry.excluded || entry.id === base.id)) return false;
    const plan = chimeric ? chimeraPlan(base, donors, totalityPlan) : totalityPlan(base, donor);
    if (!plan) return false;
    const source = await fromUuid(base.uuid).catch(() => null);
    if (!source) return false;
    const name = t("Shikigami.TotalityDraftName", { name: base.name, donor: donors.map(entry => entry.name).join(" + ") });
    const draft = await personalShikigamiData(owner, source, null, name);
    for (const entry of donors) {
      const other = await fromUuid(entry.uuid).catch(() => null);
      if (!other || other.uuid === source.uuid) return false;
      inheritTotality(draft, other.toObject(), plan.abilities);
    }
    if (request.size && plan.sizes.includes(request.size)) {
      draft.system.traits.size = request.size;
      const squares = SHIKIGAMI_TOKEN_SIZES[request.size];
      if (squares && draft.prototypeToken) draft.prototypeToken.width = draft.prototypeToken.height = squares;
    }
    for (const [key, value] of Object.entries(plan.abilities)) draft.system.abilities[key].value = value;
    draft.system.attributes.hp = { ...draft.system.attributes.hp, max: plan.hp, value: plan.hp };
    draft.system.attributes.ac = { ...draft.system.attributes.ac, calc: "flat", flat: plan.ac };
    draft.system.attributes.movement = { ...draft.system.attributes.movement, ...plan.speeds, units: "ft" };
    draft.system.details.cr = plan.cr;
    foundry.utils.setProperty(draft, "flags.jjk5e.totalityDraft", { use: message.uuid, donor: donor.uuid, cost: plan.cost });
    const existing = game.actors?.find?.(actor => actor.flags?.jjk5e?.totalityDraft?.use === message.uuid &&
      actor.flags?.jjk5e?.personalFor === owner.uuid);
    const doc = existing ?? await docClass("Actor").create(draft);
    await message.setFlag(MODULE_ID, "totalityDraft", { ...request, actor: doc.uuid });
    doc.sheet?.render(true);
    return true;
  } finally { totalityDrafts.delete(message.uuid); }
}

const fallen = (actor) => (actor?.getFlag?.(MODULE_ID, "fallenShikigami") ?? []).map((n) => String(n).toLowerCase());
/** The actor who summoned this token: the module's own summon flag or dnd5e's summon activity origin (item UUID). */
async function summonerOf(actor) {
  const token = actor?.token ?? actor?.getActiveTokens?.()?.[0]?.document;
  const own = token?.flags?.jjk5e?.summonedBy;
  if (own) return fromUuid(own).catch(() => null);
  const origin = token?.flags?.dnd5e?.summon?.origin ?? actor?.flags?.dnd5e?.summon?.origin;
  if (!origin) return null;
  const item = await fromUuid(origin).catch(() => null);
  return item?.actor ?? null;
}

function dispellingSummoner(token) {
  const own = token.flags?.jjk5e?.summon?.summonerUuid ?? token.flags?.jjk5e?.summonedBy;
  const origin = token.flags?.dnd5e?.summon?.origin ?? (token.actor?.isToken ? token.actor.flags?.dnd5e?.summon?.origin : null);
  try {
    const doc = own ? fromUuidSync(own) : origin ? fromUuidSync(origin) : null;
    return own ? doc : doc?.actor ?? doc?.item?.actor ?? null;
  } catch { return null; }
}

export function prepareSummonDispelling(activity, usage, dialog) {
  const targets = [...(game.user.targets ?? [])];
  const caster = activity.actor ?? activity.item.actor;
  const token = targets.length === 1 ? targets[0].document ?? targets[0] : null;
  const source = caster.token?.object ?? actorToken(caster);
  const cost = summonDispellingCost(token?.actor);
  const summon = token && (game.user.isGM || dispellingSummoner(token));
  if (!usage || !summon || cost == null || (source && targets[0]?.center && tokenDistance(source, targets[0]) > castFeet(activity, 120))) {
    ui.notifications.warn(t("SummonDispelling.Target"));
    return false;
  }
  usage.jjkSummonDispellingTarget = token.uuid;
  usage.scaling = cost;
  if (dialog) dialog.configure = false;
  return true;
}

export function dispellingTarget(usage) {
  if (!usage?.jjkSummonDispellingTarget) return null;
  try {
    const token = fromUuidSync(usage.jjkSummonDispellingTarget);
    if (!token?.actor || summonDispellingCost(token.actor) !== Number(usage.scaling ?? 0) ||
        (!game.user.isGM && !dispellingSummoner(token))) return null;
    return token;
  } catch { return null; }
}

export async function postSummonDispelling(activity, usage) {
  const token = dispellingTarget(usage);
  if (!token) return;
  const caster = activity.actor ?? activity.item.actor;
  const dc = jjkRollData(caster).cedc;
  const summoner = dispellingSummoner(token);
  const rounds = Math.max(0, ceMod(caster));
  const button = summoner ? `<button type="button" data-jjk5e-summon-dispelling>${t("SummonDispelling.Roll")}</button>` : "";
  const notice = summoner ? t("SummonDispelling.Request", { name: esc(summoner.name), summon: esc(token.name), dc }) :
    t("SummonDispelling.Manual", { summon: esc(token.name), dc });
  await chat(caster, `<div class="jjk5e-card"><p>${notice}</p>${button}</div>`, {
    flags: { jjk5e: { summonDispelling: { summonerUuid: summoner?.uuid, itemUuid: activity.item.uuid, targetUuid: token.uuid, dc, rounds } } }
  });
}

export function dispellingResolved(message) {
  return game.messages?.some?.(reply => reply.flags?.jjk5e?.dispellingReply === message.uuid) ?? false;
}

export async function rollSummonDispelling(message) {
  const request = message.flags?.jjk5e?.summonDispelling;
  if (!request?.summonerUuid || !Number.isFinite(request.dc) || dispellingResolved(message)) return false;
  const token = await fromUuid(request.targetUuid).catch(() => null);
  const summoner = token && dispellingSummoner(token);
  if (!summoner?.isOwner || summoner.uuid !== request.summonerUuid) return false;
  const result = await summoner.rollSavingThrow?.({ ability: ceAbility(summoner), target: request.dc });
  const roll = Array.isArray(result) ? result[0] : result;
  if (!Number.isFinite(roll?.total)) return false;
  const margin = request.dc - roll.total;
  if (margin > 0) await viaTech("dispelSummon", { actorUuid: summoner.uuid, messageUuid: message.uuid, margin });
  const key = margin >= 5 ? "Dismiss" : margin > 0 ? "Invert" : "Saved";
  await chat(summoner, `<p>${t(`SummonDispelling.${key}`, { name: esc(token.name), rounds: request.rounds })}</p>`,
    { flags: { jjk5e: { dispellingReply: message.uuid } } });
  return true;
}

const SHIKIGAMI_DECISIONS=new Set();
export function recallBlocked(actor,name){
  const key=String(name??"").trim().toLowerCase();
  return fallen(actor).includes(key)||(actor?.getFlag(MODULE_ID,"recalledShikigami")??[]).includes(key);
}
export async function recordFallenShikigami(actor) {
  if(!isActiveGM()||!actor?.flags?.jjk5e?.shikigami)return;
  const tokens=actor.token?[actor.token]:(actor.getActiveTokens?.()??[]).map(t=>t.document).filter(Boolean);
  // Do not guess which linked token fell, or treat unrelated summons as Ten Shadows.
  if(tokens.length!==1)return;
  const token=tokens[0], key=token.uuid;
  if (token.flags?.jjk5e?.tenShadowsRitual || token.flags?.jjk5e?.abyssAltered || token.flags?.jjk5e?.gardenCopy) return;
  if(SHIKIGAMI_DECISIONS.has(key))return;
  SHIKIGAMI_DECISIONS.add(key);
  try{
    const summoner=await summonerOf(actor);
    if(!summoner||!actorTechniques(summoner).has(normName("Ten Shadows")))return;
    const name=baseName(actor), normalized=name.trim().toLowerCase();
    if(!name||recallBlocked(summoner,name)||Number(actor.system.attributes?.hp?.value)>0)return;
    const midi=globalThis.MidiQOL;
    const canRecall=!midi?.hasUsedReaction?.(summoner);
    // Seeing the creature, ritual vs domesticated status and reaction eligibility are GM decisions.
    const buttons=[];
    if(canRecall)buttons.push({action:"recall",label:t("Totality.Recall")});
    buttons.push({action:"lost",label:t("Totality.Lost")},{action:"cancel",label:t("Totality.Cancel")});
    const choice=await foundry.applications.api.DialogV2.wait({
      classes:["jjk5e-ui","jjk5e-dialog"],window:{resizable:true,title:"Ten Shadows — "+name},rejectClose:false,
      content:`<p>${esc(summoner.name)} — ${esc(name)}</p><p>${t("Totality.Hint")}</p>`,
      buttons
    });
    if(!isActiveGM()||Number(actor.system.attributes?.hp?.value)>0||!token.parent?.tokens?.get(token.id)||recallBlocked(summoner,name))return;
    if(choice==="recall"){
      if(midi?.hasUsedReaction?.(summoner))return;
      if(midi?.setReactionUsed)await midi.setReactionUsed(summoner);
      const list=new Set(summoner.getFlag(MODULE_ID,"recalledShikigami")??[]);
      list.add(normalized);
      await summoner.setFlag(MODULE_ID,"recalledShikigami",[...list]);
      await token.delete();
      await chat(summoner,`<p><strong>${esc(name)}</strong> — ${t("Totality.Recalled")}</p>`);
    }else if(choice==="lost"){
      const list=new Set(summoner.getFlag(MODULE_ID,"fallenShikigami")??[]);
      list.add(name);
      await summoner.setFlag(MODULE_ID,"fallenShikigami",[...list]);
      await chat(summoner,`<p><strong>${esc(name)}</strong> — ${t(optOn("totalityAlt")?"Opt.Totality.Returns":"Opt.Totality.Dead")}</p>`);
    }
  }finally{SHIKIGAMI_DECISIONS.delete(key);}
}

async function drawEvidence(judge) {
  const n = evidenceDice(judge);
  let best = null;
  for (let i = 0; i < n; i++) {
    const total = await drawEvidenceOnce(judge);
    if (best === null || total > best) best = total;
  }
  if (n > 1) await chat(judge, `<p><i class="fas fa-magnifying-glass"></i> ${t("Trial.BetterEvidence", { n, best })}</p>`);
  return best;
}
/** One evidence roll: drawn from the "Domain Expansion: Deadly Sentencing" table when it exists, else a d20. */
async function drawEvidenceOnce(judge) {
  const name = "Domain Expansion: Deadly Sentencing";
  let table = game.tables?.getName?.(name) ?? null;
  if (!table) {
    const pack = jjkPack("jjk5e-tables");
    const entry = pack && (await pack.getIndex()).find((e) => e.name === name);
    table = entry ? await pack.getDocument(entry._id) : null;
  }
  if (table?.draw) {
    const draw = await table.draw({ displayChat: true });
    const total = Number(draw?.roll?.total);
    if (Number.isFinite(total)) return total;
  }
  const roll = await new Roll("1d20").evaluate();
  await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: judge }), flavor: t("Trial.Evidence") });
  return roll.total;
}
async function persuasion(actor, advantage = false) {
  try {
    const rolls = await actor.rollSkill?.({ skill: "per", advantage }, { configure: false }, { create: true });
    const total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
    if (Number.isFinite(total)) return total;
  } catch (err) { reportError("trial persuasion", err); }
  const bonus = Number(actor.system?.skills?.per?.total) || 0;
  const roll = await new Roll(`${advantage ? "2d20kh" : "1d20"} + ${bonus}`).evaluate();
  await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: `${t("Trial.Persuasion")}${advantage ? ` (${t("Trial.Advantage")})` : ""}` });
  return roll.total;
}

/** GM: the whole trial. Evidence only (`evidenceOnly`) draws the table and stops. */
export async function runTrial(judge, defendant, { evidenceOnly = false } = {}) {
  if (!isActiveGM() || !judge) return null;
  const state = getDomain(judge);
  const item = judge.items?.find?.(isTrialItem);
  const evidence = await drawEvidence(judge);
  const tier = evidenceTier(evidence);
  if (evidenceOnly || !defendant) {
    await chat(judge, `<div class="jjk5e-card"><h3><i class="fas fa-gavel"></i> ${t("Trial.Evidence")}: ${evidence}</h3><p>${t(`Trial.Tier.${tier.key}`)}</p>${defendant ? "" : `<p class="hint">${t("Trial.NoDefendant")}</p>`}</div>`);
    return { evidence, tier: tier.key };
  }
  const judgeTotal = tier.auto ? null : await persuasion(judge, !!tier.advantage);
  const defTotal = tier.auto ? null : await persuasion(defendant, false);
  const verdict = trialVerdict(tier, judgeTotal, defTotal);
  const lines = [`<p><strong>${t("Trial.Evidence")}:</strong> ${evidence} — ${t(`Trial.Tier.${tier.key}`)}</p>`];
  if (!tier.auto) lines.push(`<p><strong>${t("Trial.Persuasion")}:</strong> ${esc(judge.name)} ${judgeTotal} · ${esc(defendant.name)} ${defTotal}</p>`);
  lines.push(`<p><strong>${verdict.convicted ? t("Trial.Guilty", { name: esc(defendant.name) }) : t("Trial.NotGuilty", { name: esc(defendant.name) })}</strong></p>`);
  if (verdict.convicted) {
    if (verdict.punish.includes("confiscation")) {
      // V.6: magic items first; without them the innate technique; a creature without either loses its CE.
      const plan = confiscationPlan(defendant);
      const src = item?.effects?.find?.((e) => /confiscation/i.test(e.name));
      const data = src ? src.toObject() : { name: "Confiscation", img: "modules/jjk5e/icons/states/confiscation.svg", duration: { rounds: 10 } };
      delete data._id;
      Object.assign(data, { transfer: false, disabled: false, origin: item?.uuid ?? null });
      foundry.utils.setProperty(data, "flags.jjk5e.trialOf", judge.uuid);
      foundry.utils.setProperty(data, "flags.jjk5e.confiscation", plan.mode);
      if (plan.mode==="items") foundry.utils.setProperty(data,"flags.jjk5e.seizedItems",trialMagicItems(defendant).map(i=>i.id).filter(Boolean));
      const applied=await defendant.createEmbeddedDocuments("ActiveEffect", [fxData(data)]).catch((err) => reportError("trial confiscation", err));
      if (!applied?.length) lines.push("<p>"+qol("Confiscation failed. GM review required.","No se aplicó la confiscación. El DJ debe revisar el fallo.")+"</p>");
      else lines.push(`<p>${t("Trial.Confiscation")}</p><p>${t(`Trial.Confiscate.${plan.mode}`, { items: plan.items.map(esc).join(", ") })}</p>`);
    }
    if (verdict.punish.includes("death")) lines.push(`<p>${t("Trial.Death")}</p>`);
    // V.6: a conviction with Confiscation or Death Penalty spares the judge Technique Burnout; the domain then ends.
    if (state?.openingId) {
      if (judge.getFlag(MODULE_ID, "burnoutSpared") !== state.openingId) Hooks.callAll("jjk5e.burnoutSpared", judge, item, state.openingId);
      await judge.setFlag(MODULE_ID, "burnoutSpared", state.openingId);
    }
  }
  await chat(judge, `<div class="jjk5e-card"><h3><i class="fas fa-scale-balanced"></i> ${t("Trial.Title", { name: esc(defendant.name) })}</h3>${lines.join("")}</div>`);
  // The sentence lasts 1 minute and the domain ends; the Executioner's Sword stays usable until it does.
  if (verdict.convicted && state?.open && !verdict.punish.includes("death")) {
    Hooks.callAll("jjk5e.domainEndsBy", judge, item);
    await closeDomainOf(judge, "", state.openingId);
  }
  return { evidence, tier: tier.key, judge: judgeTotal, defendant: defTotal, ...verdict };
}
const trialTargets277 = new WeakMap();
export function prepareTrial277(activity,usage) {
  if (!isTrialItem(activity?.item) || trialKind(activity)!=="trial") return;
  const targets=[...(game.user?.targets??[])];
  const target=targets[0]?.actor;
  if (targets.length!==1 || !target?.uuid) {
    ui.notifications.warn(qol("Select one defendant before the trial.","Selecciona a un solo acusado antes del juicio."));
    return false;
  }
  if (usage && typeof usage==="object") trialTargets277.set(usage,{id:activity.id,judge:activity.item?.actor?.uuid??activity.actor?.uuid,target});
}
export async function trialActivity(activity,usage) {
  const judge = activity?.actor ?? activity?.item?.actor;
  if (!judge?.isOwner || !isTrialItem(activity?.item)) return;
  const kind = trialKind(activity);
  if (!kind) return;
  const plan=trialTargets277.get(usage);
  if (plan && (plan.id!==activity.id || plan.judge!==judge.uuid || plan.claimed)) return;
  if (plan) plan.claimed=true;
  const targets = [...(game.user?.targets ?? [])];
  const target = plan?.target ?? targets[0]?.actor ?? null;
  if (!plan && kind === "trial" && targets.length>1) {
    ui.notifications.warn(qol("Select one defendant.","Selecciona a un solo acusado."));
    return false;
  }
  if (kind === "trial" && !target) { ui.notifications.warn(t("Trial.NoDefendant")); return; }
  return requestDomainAuthority("trial", { actorUuid: judge.uuid, defendantUuid: target?.uuid ?? null, evidenceOnly: kind === "evidence" });
}

const AMBER_RELEASE = "KCuyWY0C4k6wvr81";
export const AMBER_BEAM = "mF6qqggdpt7QB4d9";
const AMBER_EXPEDITE = "cVKrpaZ3MezN66DU";
const AMBER_LOUD_BLAST = new Set(["nnPZ4RpD5UlygSib", "v32k7Qixy55vE2b9"]);
const AMBER_DEACTIVATE = ["VqSBK13O6BXb6dY3", "O7Lv9UqDYo0UTJHp", "vGFkGvgrLsRDAU0T", "lIlK6GmUg64vx8Cd", "u4ueAdiBFfCqe6X5"];
const AMBER_MANUAL_ADVANCE = new Set(["yDAYfXhIIUeV17oo", "BtAE354yGN6DR0DO", "DWkghWsO7Aofqjp5", "EuYPQw3iqdd8vFRa"]);
export const AMBER_EXTRA = [null, "", "+1 Attack", "+1 Attack, +1 Bonus Action", "+1 Action, +1 Bonus Action", "+2 Actions, +1 Bonus Action"];
const amberDeactivating = new WeakSet();
const amberSuppressionEffect = (actor) => actor?.effects?.find?.(effect => liveWard(effect) &&
  Number.isSafeInteger(effect.flags?.jjk5e?.amberSuppression?.left));

export function electricEnergySpent(actor,activity) {
  const turn=reactionTurnKey();
  return activity?.id==="RTkzKBIlRPkP4yDy" && !!turn && actor?.getFlag?.(MODULE_ID,"electricEnergyTurn")===turn;
}
export function amberUseAllowed(actor, activity) {
  if (activity?.item?.flags?.jjk5e?.technique !== "Mythical Beast Amber") return true;
  const id = activity.id;
  const stage = amberStageOf(amberCurrent(actor));
  if (electricEnergySpent(actor,activity)) return false;
  if (id === AMBER_RELEASE) {
    const item = actor?.items?.get?.(activity.item.id) ?? activity.item;
    return stage === 0 && !(Number(item.system?.uses?.spent) > 0);
  }
  if (id === AMBER_EXPEDITE || id === AMBER_SUPPRESSION) return stage > 0 && !amberSuppressionEffect(actor);
  if (id === AMBER_BEAM) return stage === 5;
  if (AMBER_LOUD_BLAST.has(id)) return stage >= 2;
  if (AMBER_MANUAL_ADVANCE.has(id)) return !!game.user.isGM;
  const deactivateStage = AMBER_DEACTIVATE.indexOf(id) + 1;
  return !deactivateStage || (stage === deactivateStage && !amberDeactivating.has(actor));
}

/** Replace the current stage with `stage` (from the Release item's own stage effects), keeping one stage at a time. */
async function setAmberStage(actor, stage, rounds = 0, round = Number(game.combat?.round) || 0) {
  const item = amberItem(actor);
  const src = item?.effects?.find?.((e) => amberStageOf(e) === stage);
  if (!src) return null;
  const data = src.toObject();
  delete data._id;
  Object.assign(data, { transfer: false, disabled: false, origin: item.uuid });
  foundry.utils.setProperty(data, "flags.jjk5e.amberRounds", rounds);
  foundry.utils.setProperty(data, "flags.jjk5e.amberRound", round);
  foundry.utils.setProperty(data, "flags.jjk5e.amberCombat", game.combat?.id??null);
  const old = amberEffects(actor);
  const [created] = await actor.createEmbeddedDocuments("ActiveEffect", [data], { jjk5eAmber: true });
  for (const e of old) await safeDelete(e);
  await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-bolt-lightning"></i> ${esc(src.name)}</h3>`
    + `<p>${t("Amber.Stage", { stage, extra: AMBER_EXTRA[stage] || "—", n: AMBER_ROUNDS - rounds })}</p>`
    + (stage === 5 ? `<p><strong>${t("Amber.Last")}</strong></p>` : "") + `</div>`);
  return created;
}

async function amberAddRounds(actor, rounds, round = Number(game.combat?.round) || 0) {
  const cur = amberCurrent(actor);
  if (!cur || !(rounds > 0) || amberSuppressionEffect(actor)) return null;
  const st = amberStageOf(cur), spent = Number(cur.flags?.jjk5e?.amberRounds) || 0;
  const next = amberProgress(st, spent, rounds);
  if (next.dead) return amberDeath(actor);
  if (next.stage !== st) return setAmberStage(actor, next.stage, next.rounds, round);
  await cur.update({ "flags.jjk5e.amberRounds": next.rounds, "flags.jjk5e.amberRound": round, "flags.jjk5e.amberCombat":game.combat?.id??null });
  return cur;
}

/** V.6: after the fifth round in Stage 5 the form ends and its user dies. */
async function amberDeath(actor) {
  for (const e of amberEffects(actor)) await safeDelete(e);
  await actor.update({ "system.attributes.hp.value": 0 });
  if (typeof actor.toggleStatusEffect === "function" && !actor.statuses?.has?.("dead")) await actor.toggleStatusEffect("dead", { active: true, overlay: true });
  await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-skull"></i> Mythical Beast Amber</h3><p>${t("Amber.Death", { name: esc(actor.name) })}</p></div>`);
  return null;
}

/** Start of the user's turn: one more round in the stage (or one stage per turn with Mythical Beast Accuracy). */
const advancingAmber277 = new WeakMap();
export async function advanceAmber(combat) {
  const actor=combat?.combatant?.actor;
  if (!actor || !isActiveGM()) return;
  const stamp=[combat.id,combat.round].join(":");
  const pending=advancingAmber277.get(actor);
  if (pending?.stamp===stamp) return pending.work;
  const work=Promise.resolve(pending?.work).catch(()=>{}).then(()=>{
    if (combat.combatant?.actor===actor && stamp===[combat.id,combat.round].join(":")) return tickAmber277(combat);
  });
  advancingAmber277.set(actor,{stamp,work});
  try { return await work; }
  finally { if (advancingAmber277.get(actor)?.work===work) advancingAmber277.delete(actor); }
}
async function tickAmber277(combat) {
  if (!isActiveGM()) return;
  const actor = combat?.combatant?.actor;
  if (amberDeactivating.has(actor)) return;
  const cur = amberCurrent(actor);
  if (!cur) return;
  const suppression = amberSuppressionEffect(actor);
  if (suppression) return tickAmberSuppression(actor, suppression, combat);
  // Counted once per round, on the user's own turn; the round the stage started in does not count.
  const round = Number(combat.round) || 0;
  if (Number(cur.flags?.jjk5e?.amberRound) === round &&
      (!cur.flags.jjk5e.amberCombat || cur.flags.jjk5e.amberCombat===combat.id)) return;
  if (optOn("mythicalAccuracy")) {
    const st = amberStageOf(cur);
    if (st >= 5) return amberAddRounds(actor, 1, round);
    return setAmberStage(actor, st + 1, 0, round);
  }
  return amberAddRounds(actor, 1, round);
}

export function captureAmberSuppression(actor, data, activity) {
  if (!isAmberSuppression(activity)) return;
  const current = amberCurrent(actor);
  if (!current || amberSuppressionEffect(actor)) return false;
  const left = (amberStageOf(current) - 1) * AMBER_ROUNDS + (Number(current.flags?.jjk5e?.amberRounds) || 0);
  const lastTurn = game.combat?.started ? `${game.combat.id}:${game.combat.round}` : null;
  foundry.utils.setProperty(data, "flags.jjk5e.amberSuppression", { left, lastTurn });
}

const amberSuppressionTicking = new WeakSet();
async function tickAmberSuppression(actor, effect, combat) {
  if (amberSuppressionTicking.has(effect)) return;
  const state = effect.flags.jjk5e.amberSuppression;
  const lastTurn = combat ? `${combat.id}:${combat.round}` : null;
  if (lastTurn === state.lastTurn && state.left > 0) return;
  amberSuppressionTicking.add(effect);
  try {
    if (state.left <= 1) {
      for (const stage of amberEffects(actor)) await safeDelete(stage);
      await safeDelete(effect);
      await chat(actor, `<p>${t("Amber.SuppressionComplete", { name: esc(actor.name) })}</p>`);
    } else {
      await effect.setFlag(MODULE_ID, "amberSuppression", { left: state.left - 1, lastTurn });
    }
  } finally { amberSuppressionTicking.delete(effect); }
}

export function loseAmberSuppression(effect, userId) {
  if (!Number.isSafeInteger(effect.flags?.jjk5e?.amberSuppression?.left)) return;
  const actor = effect.parent;
  if (actor?.documentName !== "Actor" || (game.users.activeGM ? !isActiveGM() : game.user.id !== userId)) return;
  const current = amberCurrent(actor);
  if (current) return resolveAmberDeactivation(actor, current).catch(err => reportError("amber suppression", err));
}

/** Pure: the stage whose deactivation side effects apply (Grounded Charge lowers it by one). */
function amberBacklashStage(stage, grounded) {
  return Math.max(0, (Number(stage) || 0) - (grounded ? 1 : 0));
}
async function resolveAmberDeactivation(actor, current) {
  if (!current || amberDeactivating.has(actor)) return false;
  amberDeactivating.add(actor);
  try {
    // 2.88 Grounded Charge: the side effects are those of one stage lower; Stage 1 then has none.
    const stage = amberBacklashStage(amberStageOf(current), hasFeatureNamed(actor, "Grounded Charge"));
    let levels = 0;
    if (stage > 0) {
      const target = 5 * stage + 5;
      const rolls = await actor.rollSavingThrow?.({ ability: "con", target }, { configure: false });
      const roll = Array.isArray(rolls) ? rolls[0] : rolls;
      if (!Number.isFinite(roll?.total) || amberCurrent(actor)?.id !== current.id) return false;
      levels = (stage === 5 ? 6 : stage) - (roll.total >= target ? 1 : 0);
    }
    if (levels > 0) {
      const exhaustion = Number(actor.system?.attributes?.exhaustion) || 0;
      await actor.update({ "system.attributes.exhaustion": Math.min(6, exhaustion + levels) });
    }
    for (const e of amberEffects(actor)) await safeDelete(e);
    await safeDelete(amberSuppressionEffect(actor));
    await chat(actor, `<p>${t("Amber.Backlash", { name: esc(actor.name), levels })}</p>`);
    return true;
  } finally { amberDeactivating.delete(actor); }
}

/** Owner side: Expedite adds one round per 2 CE; deactivation resolves the backlash before ending the form. */
export async function amberActivity(activity, usageConfig) {
  const actor = activity?.actor ?? activity?.item?.actor;
  if (actor?.isOwner && isAmberSuppression(activity)) {
    const effect = amberSuppressionEffect(actor);
    const rounds = effect?.flags.jjk5e.amberSuppression.left;
    if (rounds === 0) return tickAmberSuppression(actor, effect, null);
    if (rounds > 0) return chat(actor, `<p>${t("Amber.SuppressionStarted", { rounds })}</p>`);
    return ui.notifications.warn(t("Amber.SuppressionNeedsConcentration"));
  }
  if (!actor?.isOwner || !/^Mythical Beast Amber Release/i.test(baseName(activity?.item))) return;
  if (activity.id === AMBER_EXPEDITE) return amberAddRounds(actor, 1 + Math.max(0, Number(usageConfig?.scaling) || 0));
  const stage = AMBER_DEACTIVATE.indexOf(activity.id) + 1;
  const current = amberCurrent(actor);
  if (stage && stage === amberStageOf(current)) {
    if (activity.item.flags?.jjk5e?.amberDeactivationSave) return resolveAmberDeactivation(actor, current);
    for (const e of amberEffects(actor)) await safeDelete(e);
    await chat(actor, `<p><i class="fas fa-bolt-lightning"></i> ${t("Amber.Ended", { name: esc(actor.name) })}</p>`);
  }
}
