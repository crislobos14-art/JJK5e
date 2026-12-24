/**
 * JJK5e — Vengeful Spirit, Mimicry and Cursed Spirit Manipulation. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkSpirits at the end of its own file and hands over what these functions share with the rest.
 */
import { baseName, ceMod, liveWard, MODULE_ID, ceAbility, hasFeatureNamed, techniqueLevel, characterLevel } from "./jjk5e-base.mjs";
import { activeEntries } from "./jjk5e-summon-engine.mjs";
import { mimicryCap, mimicryEligible, mimicryReplacementCount, crValue, mimicryDC, mimicryUses, isCursedSpiritData, spiritAbsorbable, spiritGlutDue, spiritGlutExhaustion, spiritSummonCost } from "./jjk5e-hard-rules.mjs";
import { goesToSpirit } from "./jjk5e-vengeful.mjs";
import { clonePositions } from "./jjk5e-areas.mjs";
import { summonPresent277 } from "./jjk5e-shadows-trials.mjs";
import { qol } from "./jjk5e-updates.mjs";
import { getDomain } from "./jjk5e-domain-field.mjs";
import { ownDomainSource } from "./jjk5e-domain-desk.mjs";

let SUMMONS, actorToken, chat, cloneSourceToken, concentrating237, confirmDialog, docClass, effectOriginUuid, esc, findPool, isActiveGM, jjkRollData, kindEffect, maximumModeFor, poolValue, queueCE, renderSoon, reportError, requireActor, reversalRequirements, safeDelete, setKindEffect, setting, spendCE, t, tokenWithinFeet, ui, viaTech;
export function linkSpirits(d) { ({ SUMMONS, actorToken, chat, cloneSourceToken, concentrating237, confirmDialog, docClass, effectOriginUuid, esc, findPool, isActiveGM, jjkRollData, kindEffect, maximumModeFor, poolValue, queueCE, renderSoon, reportError, requireActor, reversalRequirements, safeDelete, setKindEffect, setting, spendCE, t, tokenWithinFeet, ui, viaTech } = d); }

export const VENGEFUL_SUMMONS = new Set(["oCCxKr1vIWc7C6QN", "6a1PKvsLrgOQ3ntG"]);
export const VENGEFUL_TECHNIQUE = "Vengeful Spirit Manipulation";
const STRONGER_BOND_ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
export const hasStrongerBond = actor => !!actor?.items?.some(item => baseName(item) === "Stronger Bond");

export function manifestationCEMod(actor) {
  // The token is prepared before its registry entry switches on the summoner's effect.
  return ceMod(actor) + Number(hasStrongerBond(actor) && !liveWard(kindEffect(actor, "strongerBondCE")));
}

export function hasManifestedSpirit(actor) {
  return activeEntries(SUMMONS.readRegistry(actor)).some(entry => entry.technique === VENGEFUL_TECHNIQUE &&
    VENGEFUL_SUMMONS.has(entry.activityId) && summonPresent277(entry));
}

export function strongerBondChoices(actor) {
  const saved = actor?.getFlag(MODULE_ID, "strongerBondAbilities");
  const keys = Array.isArray(saved) ? [...new Set(saved)] : [];
  return keys.length === 2 && keys.every(key => STRONGER_BOND_ABILITIES.includes(key)) ? keys : [];
}

export async function chooseStrongerBond(actor) {
  if (!actor?.isOwner || !hasStrongerBond(actor)) return false;
  const saved = strongerBondChoices(actor);
  const options = (index) => STRONGER_BOND_ABILITIES.map((key, pos) =>
    `<option value="${key}"${key === (saved[index] ?? STRONGER_BOND_ABILITIES[index]) ? " selected" : ""}>${esc(CONFIG.DND5E?.abilities?.[key]?.label ?? key.toUpperCase())}</option>`).join("");
  const selection = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("VengefulSpirit.BondAbilities") }, rejectClose: false,
    content: `<p>${t("VengefulSpirit.BondHint")}</p><label>${t("VengefulSpirit.FirstAbility")} <select name="first">${options(0)}</select></label>
      <label>${t("VengefulSpirit.SecondAbility")} <select name="second">${options(1)}</select></label>`,
    ok: { callback: (_event, button) => [button.form.elements.first.value, button.form.elements.second.value] } });
  if (!selection) return false;
  if (new Set(selection).size !== 2 || !selection.every(key => STRONGER_BOND_ABILITIES.includes(key))) {
    ui.notifications.warn(t("VengefulSpirit.BondDistinct"));
    return false;
  }
  await actor.setFlag(MODULE_ID, "strongerBondAbilities", selection);
  return true;
}

function syncStrongerBond(actor) {
  if (!isActiveGM() || !actor) return;
  return queueCE(actor, async () => {
    const effect = kindEffect(actor, "strongerBondCE");
    if (!hasStrongerBond(actor) || !hasManifestedSpirit(actor)) {
      if (effect) await safeDelete(effect);
      return;
    }
    const ability = actor.getFlag(MODULE_ID, "ceAbility") ?? effect?.flags?.[MODULE_ID]?.bondAbility ?? ceAbility(actor);
    if (!STRONGER_BOND_ABILITIES.includes(ability) || (effect?.flags?.[MODULE_ID]?.bondAbility === ability && !effect.disabled)) return;
    const changes = ["value", "max"].map(field => ({ key: `system.abilities.${ability}.${field}`, mode: 2, value: "2" }));
    await setKindEffect(actor, "strongerBondCE", { name: "Stronger Bond", img: "modules/jjk5e/icons/techniques/vengeful-spirit-manipulation.svg",
      disabled: false, changes, flags: { [MODULE_ID]: { bondAbility: ability } } });
  });
}

export function refreshStrongerBond(actor) {
  return syncStrongerBond(actor)?.catch(err => reportError("Stronger Bond", err));
}

export const MIMICRY_REPLICATE = "4fgZQbTNRVg0yeXw";
const MIMICRY_USES = new Map();

export const copiedItems = (actor) => [...(actor?.items ?? [])].filter((i) => i.flags?.[MODULE_ID]?.copied)
  .sort((a, b) => (Number(a.flags[MODULE_ID].copied.at) || 0) - (Number(b.flags[MODULE_ID].copied.at) || 0));
export function mimicryClawTarget(actor) {
  if (!hasManifestedSpirit(actor)) {
    ui.notifications.warn(t("Mimicry.NeedSpirit"));
    return null;
  }
  const targets = [...(game.user?.targets ?? [])];
  if (targets.length !== 1 || !targets[0].actor?.uuid) {
    ui.notifications.warn(t("Mimicry.NeedTarget"));
    return null;
  }
  return targets[0].actor;
}

/** Technique Storage: twice as many copies, the additional ones inside the spirit. */
const mimicryCapacity = (actor) => mimicryCap(ceMod(actor)) * (hasFeatureNamed(actor, "Technique Storage") ? 2 : 1);
function validMimicrySelection(actor, plan) {
  const cap = mimicryCapacity(actor);
  if (!cap || !plan?.item || plan.src.items.get(plan.item.id) !== plan.item) return false;
  const copies = copiedItems(actor);
  if (!mimicryEligible(plan.item, { level: techniqueLevel(actor) || characterLevel(actor),
    reversalOk: !plan.item.flags?.jjk5e?.reversal || reversalRequirements(actor, plan.item) }).ok) return false;
  return Array.isArray(plan.replace) && new Set(plan.replace).size === plan.replace.length &&
    plan.replace.length === mimicryReplacementCount(copies.length, cap) &&
    plan.replace.every(id => copies.some(item => item.id === id));
}

export function mimicryPlan(actor, activity, usage) {
  const plan = MIMICRY_USES.get(actor?.uuid);
  if (!plan || !actor.isOwner || plan.id !== usage?.jjk5eMimicryUse || plan.activityUuid !== activity.uuid) return null;
  return validMimicrySelection(actor, plan) ? plan : null;
}

export async function promptMimicry(actor, activity, usage, message) {
  if (!actor?.isOwner || typeof activity.use !== "function" || MIMICRY_USES.has(actor.uuid)) return false;
  const cap = mimicryCapacity(actor);
  if (!cap) { ui.notifications.warn(t("Mimicry.NoCapacity")); return false; }
  const plan = { id: foundry.utils.randomID(), activityUuid: activity.uuid };
  MIMICRY_USES.set(actor.uuid, plan);
  try {
    const choice = await chooseMimicryCopy(actor, cap);
    if (!choice) return false;
    Object.assign(plan, choice);
    if (!validMimicrySelection(actor, plan)) { ui.notifications.warn(t("Mimicry.CopySelectionChanged")); return false; }
    return await activity.use({ ...usage, jjk5eMimicryUse: plan.id }, { configure: false }, message ?? {});
  } finally {
    MIMICRY_USES.delete(actor.uuid);
  }
}

export function mimicrySummonCRAllowed(value) {
  const rating = String(value ?? "").trim();
  return /^(?:\d+(?:\.\d+)?|\d+\/[1-9]\d*)$/.test(rating) && crValue(rating) < 5;
}

async function mimicryCopyData(item) {
  const data = item.toObject();
  const activities = data.system?.activities ?? {};
  const summons = Object.entries(activities).filter(([, activity]) => activity.type === "summon");
  for (const [id, activity] of summons) {
    const profiles = [];
    for (const profile of activity.profiles ?? []) {
      if (activity.summon?.mode === "cr") {
        if (mimicrySummonCRAllowed(profile.cr)) profiles.push(profile);
      } else if (profile.uuid) {
        const actor = await fromUuid(profile.uuid).catch(() => null);
        if (actor?.type === "npc" && mimicrySummonCRAllowed(actor.system?.details?.cr)) profiles.push(profile);
      }
    }
    if (profiles.length) activity.profiles = profiles;
    else delete activities[id];
  }
  return summons.length && !Object.keys(activities).length ? null : data;
}

/** The table confirms the feature was seen and whether the user has a body part. */
async function chooseMimicryCopy(actor, cap) {
  const level = techniqueLevel(actor) || characterLevel(actor);
  const sources = [];
  for (const d of actor.getFlag(MODULE_ID, "mimicryDNA") ?? []) {
    const src = await fromUuid(d.uuid).catch(() => null);
    if (src?.items) sources.push(src);
  }
  const options = [];
  for (const src of sources) for (const item of src.items) {
    const ok = mimicryEligible(item, { level, reversalOk: !item.flags?.jjk5e?.reversal || reversalRequirements(actor, item) });
    if (!ok.ok) continue;
    const data = await mimicryCopyData(item);
    if (data) options.push({ src, item, data });
  }
  if (!options.length) { ui.notifications.warn(t("Mimicry.Nothing")); return null; }
  const copies = copiedItems(actor);
  const count = mimicryReplacementCount(copies.length, cap);
  const replacementChoices = count ? `<fieldset><legend>${t("Mimicry.ReplaceCopies", { count })}</legend>${copies.map(item =>
    `<label class="jjk-check"><input type="checkbox" name="replace" value="${esc(item.id)}"> ${esc(item.name)}</label>`).join("")}</fieldset>` : "";
  const html = `<label>${t("Mimicry.Pick")}<select name="pick" style="width:100%">${options.map((o, i) =>
    `<option value="${i}">${esc(o.item.name)} — ${esc(o.src.name)}</option>`).join("")}</select></label>
    <label class="jjk-check"><input type="checkbox" name="limb"> ${t("Mimicry.Limb")}</label>${replacementChoices}`;
  const answer = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Mimicry.Title") },
    content: html, rejectClose: false, ok: { callback: (_event, button) => ({ pick: Number(button.form.elements.pick.value),
      limb: button.form.elements.limb.checked, replace: [...button.form.querySelectorAll('[name="replace"]:checked')].map(input => input.value) }) } });
  const source = options[answer?.pick];
  return source ? { ...source, limb: answer.limb, replace: [...new Set(answer.replace ?? [])] } : null;
}

/** A successful CE check replaces only the selected copies. */
export async function replicateTechnique(actor, plan) {
  const { src, item, limb, replace } = plan;
  const key = `${src.name}::${baseName(item)}`;
  const history = actor.getFlag(MODULE_ID, "mimicryHistory") ?? [];
  let success = history.includes(key);
  const dc = mimicryDC(jjkRollData(src).cedc);
  if (!success) {
    const roll = await new Roll(`1d20 + ${ceMod(actor)}`).evaluate();
    await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Mimicry.Check", { name: esc(item.name), dc }) });
    success = roll.total >= dc;
  }
  if (!success) return chat(actor, `<p><i class="fas fa-xmark"></i> ${t("Mimicry.Failed", { name: esc(item.name), dc })}</p>`);
  return queueCE(actor, async () => {
    if (!validMimicrySelection(actor, plan)) { ui.notifications.warn(t("Mimicry.CopySelectionChanged")); return false; }
    const uses = mimicryUses(actor.system?.attributes?.prof, limb);
    const data = foundry.utils.deepClone(plan.data);
    delete data._id;
    data.name = `${baseName(item)} (${t("Mimicry.Tag")} ${uses}/${uses})`;
    foundry.utils.setProperty(data, "flags.jjk5e.originalName", baseName(item));
    // Technique Storage: what goes over the plain limit waits inside the spirit.
    const carried = copiedItems(actor).filter(copy => !copy.flags[MODULE_ID].copied.stored && !replace.includes(copy.id)).length;
    const stored = goesToSpirit(carried, mimicryCap(ceMod(actor)), hasFeatureNamed(actor, "Technique Storage"));
    foundry.utils.setProperty(data, "flags.jjk5e.copied", { from: src.name, uses, max: uses, at: Date.now(), ...(stored ? { stored: true } : {}) });
    const [created] = await actor.createEmbeddedDocuments("Item", [data]);
    if (!created) return false;
    if (replace.length) {
      try { await actor.deleteEmbeddedDocuments("Item", replace); }
      catch (error) { await created.delete(); throw error; }
    }
    const latest = actor.getFlag(MODULE_ID, "mimicryHistory") ?? [];
    if (!latest.includes(key)) await actor.setFlag(MODULE_ID, "mimicryHistory", [...latest, key]);
    return chat(actor, `<p><i class="fas fa-clone"></i> ${t("Mimicry.Copied", { name: esc(item.name), from: esc(src.name), uses })}</p>`);
  });
}

export function copyRefusal(actor,activity,usage) {
  const flags=activity.item.flags[MODULE_ID];
  if (!(Number(actor?.items?.get?.(activity.item.id)?.flags?.[MODULE_ID]?.copied?.uses)>0))
    return qol("No copied uses left","La copia no tiene usos disponibles");
  if (flags.copied?.stored) return t("Vengeful.InSpirit");
  if (maximumModeFor(activity,usage) || Number(usage?.scaling??0)!==0) return t("Mimicry.BaseOnly");
  // V.6: simultaneous copies must belong to one technique. Ignore passive equipment and expired effects.
  if (flags.technique && copiedItems(actor).some(other=>{
    const family=other.flags[MODULE_ID].technique;
    return family && family!==flags.technique && (concentrating237(actor,other) ||
      actor.effects?.some(e=>{
        const origin=effectOriginUuid(e);
        return !e.transfer && liveWard(e) && (origin===other.uuid || String(origin).startsWith(other.uuid+".Activity.") || String(origin).startsWith(other.uuid+".ActiveEffect."));
      }));
  })) return qol("End the other copied technique first","Finaliza primero la otra técnica copiada");
  return null;
}
export function mimicryBaseUseAllowed(activity, usage) {
  if (!activity?.item?.flags?.[MODULE_ID]?.copied) return true;
  const why=copyRefusal(activity.actor??activity.item.actor,activity,usage);
  if (why) ui.notifications.warn(why);
  return !why;
}

export async function spendMimicryUse(actor, itemId, message, usedItem) {
  return queueCE(actor, async () => {
    const embedded = actor.items.get(itemId);
    const copy = embedded?.flags?.[MODULE_ID]?.copied;
    if (!copy || !(Number(copy.uses) > 0)) return;
    if (usedItem?.flags?.jjk5e?.copied?.at != null && copy.at !== usedItem.flags.jjk5e.copied.at) return;
    // Technique Storage: while the spirit is out, each copy has CE modifier more uses. They go first and never come back.
    const extra = hasFeatureNamed(actor, "Technique Storage") && hasManifestedSpirit(actor) ? ceMod(actor) - (Number(copy.extra) || 0) : 0;
    if (extra > 0) {
      await embedded.update({ "flags.jjk5e.copied.extra": (Number(copy.extra) || 0) + 1 });
      ui.notifications.info(t("Mimicry.Extra", { name: baseName(embedded), n: extra - 1 }));
      return;
    }
    const left = Number(copy.uses) - 1;
    if (!(left > 0)) {
      if (typeof message?.update === "function") {
        try { await message.update({ "flags.dnd5e.item.data": (usedItem ?? embedded).toObject() }); }
        catch (error) {
          await embedded.update({ "flags.jjk5e.copied.uses": 0 });
          throw error;
        }
      }
      await embedded.delete();
      return chat(actor, `<p><i class="fas fa-hourglass-end"></i> ${t("Mimicry.WornOut", { name: esc(baseName(embedded)) })}</p>`);
    }
    await embedded.update({ name: `${baseName(embedded)} (${t("Mimicry.Tag")} ${left}/${copy.max})`, "flags.jjk5e.copied.uses": left });
  });
}

export function availableUzumakiSpirits(actor) {
  return spiritReserveOf(actor).filter(r => r.ready && !r.deployed && r.hp > 0);
}
export function validUzumaki(actor, ids) {
  if (!Array.isArray(ids) || ids.length < 2 || new Set(ids).size !== ids.length) return false;
  const available = new Set(availableUzumakiSpirits(actor).map(r => r.id));
  return ids.every(id => available.has(id));
}
function wombProfusionFree(caster) {
  return !getDomain(caster)?.incomplete && !!ownDomainSource(caster, "Domain Expansion: Womb Profusion");
}
export function spiritReserveOf(caster) {
  const tokens = [...(game.scenes ?? [])].flatMap((scene) => [...(scene.tokens ?? [])]);
  return [...(game.actors ?? [])].filter((a) => a?.flags?.jjk5e?.cursedSpirit?.caster === caster?.uuid)
    .map((a) => ({ id: a.id, name: a.name, img: a.img, cr: crValue(a.system?.details?.cr), ready: !a.flags.jjk5e.cursedSpirit.afterRest,
      deployed: tokens.filter((tk) => tk.actorId === a.id).length, hp: Number(a.system?.attributes?.hp?.value) || 0,
      max: Number(a.system?.attributes?.hp?.max) || 0 }))
    .sort((a, b) => b.cr - a.cr || a.name.localeCompare(b.name));
}
/** Actor data of the orb: a full-HP copy of the spirit that obeys the caster (Curse Infused Spirits: +CE mod STR/DEX/CON). */
export function spiritCopyData(source, caster, { folder = null, afterRest = false, infused = false, cemod = 0 } = {}) {
  const data = foundry.utils.deepClone(source);
  delete data._id;
  data.folder = folder;
  const hp = data.system?.attributes?.hp;
  if (hp) { hp.value = Number(hp.max) || hp.value; hp.temp = 0; }
  if (infused) {
    for (const k of ["str", "dex", "con"]) if (data.system?.abilities?.[k]) data.system.abilities[k].value = (Number(data.system.abilities[k].value) || 10) + cemod;
    const ci = data.system?.traits?.ci;
    if (ci) ci.value = [...new Set([...(ci.value ?? []), "charmed", "frightened"])];
  }
  const downed = ["dead", "unconscious", "prone", "incapacitated", "stunned", "paralyzed"];
  data.effects = (data.effects ?? []).filter((e) => !e.flags?.jjk5e?.autoDowned && !e.flags?.dnd5e?.autoDowned &&
    !(e.statuses ?? []).some((st) => downed.includes(st)));
  foundry.utils.setProperty(data, "flags.jjk5e.cursedSpirit", { caster: caster.uuid, casterName: caster.name, afterRest, infused, at: Date.now() });
  foundry.utils.setProperty(data, "flags.jjk5e.worldCopy", true);
  data.prototypeToken = { ...(data.prototypeToken ?? {}), actorLink: true, disposition: 1 };
  const owners = Object.entries(caster.ownership ?? {}).filter(([id, lvl]) => id !== "default" && lvl >= 3);
  data.ownership = { default: 0, ...Object.fromEntries(owners.map(([id]) => [id, 3])) };
  return data;
}

export async function deploySpirit277({ actorUuid, id, sceneId }) {
  if (!game.user.isGM) return false;
  const scene = game.scenes.get(sceneId), copy = game.actors.get(id);
  const caster = await fromUuid(actorUuid).catch(() => null);
  if (!caster || !scene || !copy || copy.flags?.jjk5e?.cursedSpirit?.caster !== actorUuid || copy.flags.jjk5e.cursedSpirit.afterRest) return false;
  if (!(Number(copy.system?.attributes?.hp?.value) > 0) ||
      [...game.scenes].some(s => s.tokens.some(tk => tk.actorId === id))) return false;
  const source = cloneSourceToken(caster, scene);
  if (!source) return false;
  const point = clonePositions(scene, { x: source.x, y: source.y, levels: source.levels,
    width: Math.max(1, copy.prototypeToken?.width ?? 1), height: Math.max(1, copy.prototypeToken?.height ?? 1) }, 1)[0];
  if (!point) { ui.notifications.warn(t("Clone.NoSpace")); return false; }
  const token = await copy.getTokenDocument({ ...point, actorLink: true, hidden: false, disposition: source.disposition, elevation: source.elevation }, { parent: scene });
  const { _id, ...tokenData } = token.toObject();
  if (!isActiveGM() || !setting("enableSummoning") || game.scenes.get(sceneId)!==scene || game.actors.get(id)!==copy ||
      copy.flags?.jjk5e?.cursedSpirit?.caster!==actorUuid || copy.flags.jjk5e.cursedSpirit.afterRest ||
      !(Number(copy.system?.attributes?.hp?.value)>0) || [...game.scenes].some(s=>s.tokens.some(tk=>tk.actorId===id))) return false;
  foundry.utils.setProperty(tokenData, "flags.jjk5e.summonedBy", actorUuid);
  return (await scene.createEmbeddedDocuments("Token", [tokenData])).length === 1;
}

/** Absorb the targeted spirits: eat above your level with a CON save; a failure costs 2 exhaustion and CR d12 necrotic. */
export function selectedAbsorptionTarget(caster, feet = 120) {
  const targets = [...(game.user?.targets ?? [])];
  const token = targets[0], doc = token?.document ?? token;
  const spirit = doc?.actor;
  if (targets.length !== 1 || !spirit || !caster || spirit.uuid === caster.uuid ||
      token.visible === false || spirit.flags?.jjk5e?.cursedSpirit?.caster === caster.uuid ||
      !tokenWithinFeet(caster.token ?? actorToken(caster), token, feet)) return null;
  return spiritAbsorbable({cr:spirit.system?.details?.cr,hp:spirit.system?.attributes?.hp?.value,
    prof:caster.system?.attributes?.prof,level:characterLevel(caster),isSpirit:isCursedSpiritData(spirit)}).ok ? doc : null;
}
export async function absorbTargets(caster, selectedUuid) {
  const selected = selectedUuid ? await fromUuid(selectedUuid).catch(() => null) : selectedAbsorptionTarget(caster);
  if (!selected?.actor) return ui.notifications.warn(t("Spirits.NeedTarget"));
  const targets = [selected];
  const perfect = hasFeatureNamed(caster, "Perfect Control");
  for (const tk of targets) {
    const target = tk.actor;
    const check = spiritAbsorbable({ cr: target.system?.details?.cr, hp: target.system?.attributes?.hp?.value,
      prof: caster.system?.attributes?.prof, level: characterLevel(caster), isSpirit: isCursedSpiritData(target), perfectControl: perfect, ceModifier: ceMod(caster) });
    if (!check.ok) { ui.notifications.warn(t(`Spirits.Why.${check.reason}`, { name: target.name })); continue; }
    let afterRest = false;
    if (check.eatDC) {
      const rolls = await caster.rollSavingThrow?.({ ability: "con", target: check.eatDC });
      const total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
      if (!Number.isFinite(total)) return;
      if (total < check.eatDC) {
        const cr = Math.max(1, Math.ceil(crValue(target.system?.details?.cr)));
        const r = await new Roll(`${cr}d12`).evaluate();
        await r.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: caster }), flavor: t("Spirits.Indigestion", { name: esc(target.name) }) });
        await caster.applyDamage?.([{ value: r.total, type: "necrotic" }]);
        await caster.update({ "system.attributes.exhaustion": Math.min(6, (Number(caster.system?.attributes?.exhaustion) || 0) + 2) });
        continue;
      }
      afterRest = true;
    }
    if (!(await viaTech("absorbSpirit", { actorUuid: caster.uuid, targetUuid: tk.uuid ?? target.uuid, afterRest }))) continue;
    await chat(caster, `<p><i class="fas fa-circle"></i> ${t(afterRest ? "Spirits.AbsorbedLater" : "Spirits.Absorbed", { name: esc(target.name) })}</p>`);
    await spiritMeal(caster, perfect);
  }
  if (SPIRIT_APP.app?.rendered) renderSoon(SPIRIT_APP.app);
}
/** Count the meal; every 10 (20 with Perfect Control) a DC 10 Wisdom save: 1, 2 or 3 exhaustion levels on a failure. */
async function spiritMeal(caster, perfect) {
  const before = Number(caster.getFlag(MODULE_ID, "spiritsEaten")) || 0;
  await caster.setFlag(MODULE_ID, "spiritsEaten", before + 1);
  if (!spiritGlutDue(before, before + 1, perfect)) return;
  const rolls = await caster.rollSavingThrow?.({ ability: "wis", target: 10 });
  const n = spiritGlutExhaustion(Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total), 10);
  if (!n) return;
  await caster.update({ "system.attributes.exhaustion": Math.min(6, (Number(caster.system?.attributes?.exhaustion) || 0) + n) });
  await chat(caster, `<p>${t("Spirits.Glut", { n })}</p>`);
}
/** Summon a stored spirit within 10 ft: CE = its CR (Perfect Control: − CE mod, min 1; free inside Womb Profusion). */
async function summonSpirit(caster, id) {
  const copy = game.actors.get(id);
  if (!copy || !canvas?.scene) return ui.notifications.warn(t("Transfig.NoScene"));
  if (!setting("enableSummoning") || copy.flags?.jjk5e?.cursedSpirit?.caster!==caster.uuid ||
      !(Number(copy.system?.attributes?.hp?.value)>0) || [...game.scenes].some(sc=>sc.tokens.some(tk=>tk.actorId===id))) {
    ui.notifications.warn(qol("Spirit unavailable for summoning.","El espíritu no está disponible para invocarlo."));
    return false;
  }
  if (copy.flags?.jjk5e?.cursedSpirit?.afterRest) return ui.notifications.warn(t("Spirits.NotYet", { name: copy.name }));
  const domain = wombProfusionFree(caster);
  const cost = spiritSummonCost(copy.system?.details?.cr, { perfectControl: hasFeatureNamed(caster, "Perfect Control"), ceModifier: ceMod(caster), domain });
  if (cost > 0) {
    const pool = findPool(caster);
    if (!pool || poolValue(pool) < cost) return ui.notifications.warn(t("Notify.NotEnoughCE", { value: pool ? poolValue(pool) : 0, cost }));
    if (!(await spendCE(caster, cost, `${t("Spirits.Summon")}: ${copy.name}`))) return false;
  }
  const ok = await viaTech("deploySpirit", { actorUuid: caster.uuid, id, sceneId: canvas.scene.id }, { deferrable: true, refund: cost, label: copy.name });
  if (!ok && cost > 0) await spendCE(caster, -cost, t("Spirits.Refund"));
  return ok;
}

export const SPIRIT_APP = { app: null, uuid: null };
function spiritHTML(caster) {
  const rows = spiritReserveOf(caster);
  const perfect = hasFeatureNamed(caster, "Perfect Control");
  const domain = wombProfusionFree(caster);
  const list = rows.map((r) => {
    const cost = spiritSummonCost(r.cr, { perfectControl: perfect, ceModifier: ceMod(caster), domain });
    return `<li class="jjk-transfig-row ${r.deployed ? "out" : ""}" data-id="${r.id}">
      <img src="${esc(r.img)}" alt="">
      <span class="name">${esc(r.name)}<small>CR ${r.cr} · ${t("Transfig.HP", { hp: r.hp, max: r.max })} · ${r.deployed ? t("Transfig.OnMap") : r.ready ? t("Spirits.Cost", { cost }) : t("Spirits.AfterRest")}</small></span>
      <button type="button" data-action="open" data-id="${r.id}" title="${t("Transfig.Open")}" aria-label="${t("Transfig.Open")}"><i class="fas fa-id-card"></i></button>
      ${r.deployed
        ? `<button type="button" data-action="store" data-id="${r.id}" title="${t("Spirits.Unsummon")}" aria-label="${t("Spirits.Unsummon")}"><i class="fas fa-box-archive"></i></button>`
        : `<button type="button" data-action="deploy" data-id="${r.id}" ${r.ready && canvas?.scene ? "" : "disabled"} title="${t("Spirits.Summon")}" aria-label="${t("Spirits.Summon")}"><i class="fas fa-person-walking-arrow-right"></i></button>`}
      ${r.spare ? `<button type="button" data-action="split" data-id="${r.id}" title="${t("Transfig.Split")}" aria-label="${t("Transfig.Split")}"><i class="fas fa-dumbbell"></i></button>` : ""}
      <button type="button" data-action="release" data-id="${r.id}" title="${t("Spirits.Release")}" aria-label="${t("Spirits.Release")}"><i class="fas fa-skull"></i></button>
    </li>`;
  }).join("");
  return `<div class="jjk-transfig">
    <p class="jjk-transfig-cap"><strong>${rows.length}</strong> <span>${t("Spirits.Eaten", { n: Number(caster.getFlag(MODULE_ID, "spiritsEaten")) || 0, step: perfect ? 20 : 10 })}</span></p>
    <p><button type="button" data-action="absorb"><i class="fas fa-circle"></i> ${t("Spirits.AbsorbTargets")}</button></p>
    ${rows.length ? `<ul class="jjk-transfig-list">${list}</ul>` : `<p class="hint">${t("Spirits.Empty")}</p>`}
  </div>`;
}
function makeSpiritClass() {
  const run = (fn) => async function (ev, el) {
    const caster = await fromUuid(SPIRIT_APP.uuid).catch(() => null);
    const copy = el?.dataset?.id ? game.actors.get(el.dataset.id) : null;
    if (!caster?.isOwner || (el?.dataset?.id && copy?.flags?.jjk5e?.cursedSpirit?.caster !== caster.uuid)) return;
    try { await fn(caster, copy); } catch (err) { reportError("cursed spirits", err); }
    renderSoon(this);
  };
  return class JJKSpiritReserve extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-spirit-reserve", classes: ["jjk5e-ui", "jjk5e-transfig-app"],
      window: { title: "JJK 5e", icon: "fas fa-ghost", resizable: true }, position: { width: 440, height: "auto" },
      actions: {
        absorb: run(async (caster) => absorbTargets(caster)),
        open: run(async (caster, copy) => copy?.sheet?.render({ force: true })),
        deploy: run(async (caster, copy) => summonSpirit(caster, copy.id)),
        store: run(async (caster, copy) => viaTech("storeSpirit", { actorUuid: caster.uuid, id: copy.id }, { deferrable: true, label: copy.name })),
        release: run(async (caster, copy) => {
          if (!await confirmDialog(t("Spirits.Release"), `<p>${t("Spirits.ReleaseConfirm", { name: esc(copy.name) })}</p>`)) return;
          return viaTech("releaseSpirits", { actorUuid: caster.uuid, ids: [copy.id] }, { deferrable: true, label: copy.name });
        })
      } };
    get title() { const c = fromUuidSync(SPIRIT_APP.uuid); return `${t("Spirits.Reserve")}${c ? ` — ${c.name}` : ""}`; }
    async _renderHTML() { const c = await fromUuid(SPIRIT_APP.uuid).catch(() => null); return c ? spiritHTML(c) : ""; }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
export async function openSpiritReserve(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  SPIRIT_APP.uuid = actor.uuid;
  SPIRIT_APP.app ??= new (makeSpiritClass())();
  return SPIRIT_APP.app.render({ force: true });
}
