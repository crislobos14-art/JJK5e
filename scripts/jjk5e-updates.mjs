/**
 * JJK5e — bringing the items of a character up to the current compendium, and undoing it. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkUpdates at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID, techniqueLevel, characterLevel } from "./jjk5e-base.mjs";
import { RETIRED } from "./jjk5e-retired.mjs";
import { CURSED_STRIKE_ACTIVITY } from "./jjk5e-character-tools.mjs";
import { chosenTrait, onlyTrait, traitOf } from "./jjk5e-energy-trait.mjs";
import { chosenOptions, onlyOptions } from "./jjk5e-picks.mjs";
import { featAsSpell } from "./jjk5e-technique-passives.mjs";

let applyDataLanguage, confirmDialog, engineActors, ensureAllNpcCE, esc, integrationReport, isActiveGM, loadDataLanguage, promptField, refreshPanels, reportError, requireActor, setDamageTier, setting, showIntegrationDiagnostics, t, ui;
export function linkUpdates(d) { ({ applyDataLanguage, confirmDialog, engineActors, ensureAllNpcCE, esc, integrationReport, isActiveGM, loadDataLanguage, promptField, refreshPanels, reportError, requireActor, setDamageTier, setting, showIntegrationDiagnostics, t, ui } = d); }

// Items copied from the compendium onto an actor do not follow later module updates.
// Each pack item carries flags.jjk5e.rev (a hash of its automation, stamped by tools/stamp-rev.py).
// The updater swaps an outdated item's automation for the compendium version while keeping its
// per-character state (uses spent, equipped, quantity, advancement choices, personal summons, CE ability).
const UPDATABLE_TYPES = new Set(["feat", "spell", "weapon", "equipment", "consumable", "tool", "loot", "container"]);
const SOURCE_RE = new RegExp(`^Compendium\\.((?:${MODULE_ID}|world)\\.jjk5e-[\\w-]+)\\.Item\\.(\\w+)$`);

export async function itemSource(item) {
  for (const uuid of new Set([item._stats?.compendiumSource, item.flags?.core?.sourceId])) {
    const m = typeof uuid === "string" ? SOURCE_RE.exec(uuid) : null;
    if (!m) continue;
    const [, pack, id] = m;
    if (pack.startsWith("world.")) {
      // Imported translations can stay at the same revision even after a module update.
      const shippedPack = pack.replace(/^world\./, `${MODULE_ID}.`);
      const shippedRev = (await packRevs(shippedPack)).get(id);
      if (shippedRev && shippedRev !== (await packRevs(pack)).get(id)) {
        return { uuid, pack: shippedPack, id, localize: true };
      }
    }
    if (game.packs.get(pack) && (await packRevs(pack)).has(id)) return { uuid, pack, id };
  }
  return null;
}

export async function localizeAutomationSource(data, pack, langData) {
  applyDataLanguage({ documents: [data] }, pack.slice(MODULE_ID.length + 1), await langData);
  return data;
}

const revCache = new Map();
async function packRevs(packId) {
  if (revCache.has(packId)) return revCache.get(packId);
  const pack = game.packs.get(packId);
  const index = pack ? await pack.getIndex({ fields: ["flags.jjk5e.rev"] }) : null;
  const map = new Map((index ?? []).map((e) => [e._id, e.flags?.jjk5e?.rev ?? null]));
  revCache.set(packId, map);
  return map;
}

/** Outdated JJK items on an actor: [{item, src}] where the compendium rev differs from the item's. */
export async function outdatedItems(actor) {
  const out = [];
  for (const item of actor?.items ?? []) {
    if (!UPDATABLE_TYPES.has(item.type) || isTransformed(item)) continue;
    const src = await itemSource(item);
    if (!src) continue;
    const rev = (await packRevs(src.pack)).get(src.id);
    if (rev && rev !== item.flags?.jjk5e?.rev) out.push({ item, src });
  }
  return out;
}

/** Whether an item's JJK automation matches its compendium entry: "current", "outdated", "custom" (JJK, no source) or "none". */
export async function itemAutomationStatus(item) {
  if (!item || !UPDATABLE_TYPES.has(item.type)) return { state: item?.flags?.jjk5e ? "custom" : "none" };
  const src = isTransformed(item) ? null : await itemSource(item);
  if (!src) return { state: item.flags?.jjk5e ? "custom" : "none" };
  const rev = (await packRevs(src.pack)).get(src.id);
  return { state: rev && rev !== item.flags?.jjk5e?.rev ? "outdated" : "current", src };
}

const KEEP_SYSTEM = ["quantity", "equipped", "attuned", "attunement", "prepared", "identified", "container", "uses.spent"];
// "copied": a Mimicry copy stays a copy (with its uses) when its source technique is updated from the compendium.
// The rest is what happened to that item at the table: sealed spirits, days of rest, choices, stolen abilities, its own animation.
const KEEP_JJK = ["lastScaling", "fractionalSpent", "copied", "originalName", "devouredCopy", "embodied", "extracted", "borrowed", "custom", "sealed", "resting", "lastSlash", "shattered", "foretelling",
  "elementType", "reflexAbility", "fateExtra", "masteryOriginal", "openTechnique", "techniqueFeat", "autoRCTPool", "rctRegenRound", "ceLedger", "ceHistory", "ceUndo", "expansionReceipt", "personalFor", "anim", "animTheme",
  "learnedFrom", "castAt", "broken", "fromFeat", "chosen", "blocks", "condensed", "usesBase", "semi"];
/** Effects that the module writes on an item from what its owner chose or from its scores: the compendium does not have them. */
const ownEffect = (e) => (e?.type === "enchantment" && e.transfer === true) || !!(e?.flags?.jjk5e?.choice || e?.flags?.jjk5e?.semiTool || e?.flags?.jjk5e?.kind === "ceScore");
/** Items that a feature has turned into something else: an update would undo it, so they wait until they are themselves again. */
const TRANSFORMED = ["weaponImbued", "armorImbued", "transformed", "transformedFrom", "constructed", "totalityMade"];
const isTransformed = (item) => TRANSFORMED.some((key) => item?.flags?.jjk5e?.[key]);

function freshData(item, fresh) {
  const old = item.toObject();
  const data = foundry.utils.deepClone(fresh);
  for (const k of KEEP_SYSTEM) {
    const v = foundry.utils.getProperty(old.system, k);
    if (v !== undefined) foundry.utils.setProperty(data.system, k, v);
  }
  // A table may add a component for a vow. Preserve such additions and the material supply on refresh.
  if (old.type === "spell" && data.flags?.jjk5e?.technique) {
    const props = new Set(old.system.properties ?? []);
    const extras = ["vocal", "somatic", "material"].filter(key => props.has(key));
    data.system.properties = [...new Set([...(data.system.properties ?? []), ...extras])];
    if (props.has("material") && old.system.materials?.value) {
      data.system.materials = { ...data.system.materials, ...old.system.materials };
    } else if (data.system.materials && old.system.materials?.supply != null) {
      data.system.materials.supply = old.system.materials.supply;
    }
  }
  // Activity state: uses spent and personalised summon profiles (customizeShikigami).
  for (const [id, a] of Object.entries(data.system.activities ?? {})) {
    const o = old.system.activities?.[id];
    if (!o) continue;
    if (o.uses?.spent !== undefined && a.uses) a.uses.spent = o.uses.spent;
    if (Array.isArray(a.profiles) && Array.isArray(o.profiles)) {
      for (const p of a.profiles) {
        const op = o.profiles.find((x) => x._id === p._id);
        if (op?.uuid && op.uuid !== p.uuid && !String(op.uuid).startsWith("Compendium.")) Object.assign(p, { uuid: op.uuid, name: op.name });
      }
    }
  }
  // Advancement choices.
  for (const [id, adv] of Object.entries(data.system.advancement ?? {})) {
    const o = old.system.advancement?.[id];
    if (o?.value !== undefined) adv.value = o.value;
  }
  // An advancement that the compendium no longer has, but that already wrote its points on the sheet: it stays, so removing the item takes them back.
  for (const [id, o] of Object.entries(old.system.advancement ?? {})) if (!data.system.advancement?.[id] && Object.values(o?.value?.assignments ?? {}).some((n) => Number(n) > 0)) (data.system.advancement ??= {})[id] = o;
  // CE ability swap (chooseCEAbility rewrites @abilities.<old>.mod in item formulas).
  const choice = item.actor?.getFlag(MODULE_ID, "ceAbility");
  if (choice === "wis" || choice === "cha") {
    const other = `@abilities.${choice === "wis" ? "cha" : "wis"}.mod`;
    const oldJson = JSON.stringify(old.system);
    const json = JSON.stringify(data.system);
    if (!oldJson.includes(other) && json.includes(other)) data.system = JSON.parse(json.split(other).join(`@abilities.${choice}.mod`));
  }
  const flags = foundry.utils.deepClone(old.flags ?? {});
  flags.jjk5e = foundry.utils.deepClone(data.flags?.jjk5e ?? {});
  for (const k of KEEP_JJK) if (old.flags?.jjk5e?.[k] !== undefined) flags.jjk5e[k] = old.flags.jjk5e[k];
  // The CE maximum of a pact comes from what its owner chose.
  if (flags.jjk5e.chosen && old.flags?.jjk5e?.ceMaxBonus !== undefined) flags.jjk5e.ceMaxBonus = old.flags.jjk5e.ceMaxBonus;
  // The module itself gives melee weapons their Cursed Strike: it and its cost stay on the weapon.
  const strike = old.system.activities?.[CURSED_STRIKE_ACTIVITY];
  if (strike && !data.system.activities?.[CURSED_STRIKE_ACTIVITY]) {
    (data.system.activities ??= {})[CURSED_STRIKE_ACTIVITY] = strike;
    for (const key of ["ceCosts", "ceSteps"]) if (old.flags?.jjk5e?.[key]?.[CURSED_STRIKE_ACTIVITY] !== undefined) (flags.jjk5e[key] ??= {})[CURSED_STRIKE_ACTIVITY] = old.flags.jjk5e[key][CURSED_STRIKE_ACTIVITY];
    if (old.flags?.jjk5e?.rawCEActivities?.includes(CURSED_STRIKE_ACTIVITY)) flags.jjk5e.rawCEActivities = [...new Set([...(flags.jjk5e.rawCEActivities ?? []), CURSED_STRIKE_ACTIVITY])];
  }
  if (flags.jjk5e.reversal && old.flags?.jjk5e?.reversal && old.flags.jjk5e.gmGranted === true) flags.jjk5e.gmGranted = true;
  // «Choose one»: an update does not bring back the traits of cursed energy that were not chosen.
  if (flags.jjk5e.traitActs) {
    const trait = chosenTrait(old);
    if (trait) { flags.jjk5e.chosen = { ...flags.jjk5e.chosen, trait }; onlyTrait(data, trait); }
  }
  if (flags.jjk5e.picks) {
    const options = old.flags?.jjk5e?.chosen?.options ?? chosenOptions({ flags, effects: old.effects, actor: item.actor });
    if (options) { flags.jjk5e.chosen = { ...flags.jjk5e.chosen, options }; onlyOptions(Object.assign(data, { flags: { ...data.flags, jjk5e: flags.jjk5e } }), options); }
  }
  return { data, flags, old };
}

/** The entry of the compendium that an item comes from, or the one that ships with the module under its name. */
export async function shippedItem(item) {
  const src = await itemSource(item), doc = src && await game.packs.get(src.pack)?.getDocument(src.id);
  let fresh = doc ? (src.localize ? await localizeAutomationSource(doc.toObject(), src.pack, loadDataLanguage()) : doc.toObject()) : null;
  const plain = String(item.name).replace(/\s*\([^)]*\)\s*$/, ""), first = (x) => x.flags?.jjk5e?.picks?.options?.[0]?.id;
  // Two techniques can have a feature with the same name: its options tell which one it is.
  for (const file of fresh ? [] : ["feats", "techniques", "class-features", "equipment"]) {
    const response = await fetch(`modules/${MODULE_ID}/data/jjk5e-${file}.json`), list = response.ok ? (await response.json()).documents : [];
    fresh = foundry.utils.deepClone(list.find((x) => [plain, item.name].includes(x.name) && first(x) === first(item))) ?? null;
    if (fresh) break;
  }
  return fresh && item.type === "spell" && fresh.type === "feat" ? featAsSpell(fresh, item.system?.level) : fresh;
}

export async function updateItemAutomation(item, fresh, { inPlaceOnly = false } = {}) {
  const { data, flags, old } = freshData(item, fresh);
  if (item.actor && flags.jjk5e.dmgScale) {
    const level = techniqueLevel(item.actor) || characterLevel(item.actor);
    for (const [id, tiers] of Object.entries(flags.jjk5e.dmgScale ?? {})) {
      const part = data.system?.activities?.[id]?.damage?.parts?.[0];
      setDamageTier(part, tiers, level, !!flags.jjk5e.laserLightScaling && flags.jjk5e.ceSteps?.[id]);
    }
  }
  const R = foundry.data.operators?.ForcedReplacement;
  const forced = (v) => (R ? R.create(v) : v);
  // Embedded effects: the compendium ones, keeping the on/off state of toggles the player set.
  const keepDisabled = new Map((old.effects ?? []).map((e) => [e._id, e.disabled]));
  const effects = [...(data.effects ?? []).map((e) => (keepDisabled.has(e._id) && e.transfer && !(traitOf(e) && flags.jjk5e.chosen?.trait) ? { ...e, disabled: keepDisabled.get(e._id) } : e)), ...(old.effects ?? []).filter(ownEffect)];
  try {
    if (!R) throw new Error("ForcedReplacement unavailable");
    await item.update({
      name: data.name, img: data.img,
      system: { ...data.system, activities: forced(data.system.activities ?? {}), advancement: forced(data.system.advancement ?? {}) },
      flags: { ...flags, jjk5e: forced(flags.jjk5e) }
    }, { jjk5eSync: true, diff: false });
  } catch (err) {
    if (inPlaceOnly) throw err;
    // Fallback: recreate the item with the same id (references by id keep working).
    console.warn(`${MODULE_ID} | in-place update failed for ${item.name}, recreating`, err);
    const actor = item.actor;
    const created = { ...data, _id: item.id, flags, effects, folder: old.folder, sort: old.sort, _stats: old._stats };
    await actor.deleteEmbeddedDocuments("Item", [item.id], { jjk5eSync: true });
    await actor.createEmbeddedDocuments("Item", [created], { keepId: true, jjk5eSync: true });
    return;
  }
  const freshIds = new Set(effects.map((e) => e._id));
  const remove = item.effects.filter((e) => !freshIds.has(e.id)).map((e) => e.id);
  if (remove.length) await item.deleteEmbeddedDocuments("ActiveEffect", remove);
  const existing = new Set(item.effects.map((e) => e.id));
  const upd = effects.filter((e) => existing.has(e._id));
  const add = effects.filter((e) => !existing.has(e._id));
  if (upd.length) await item.updateEmbeddedDocuments("ActiveEffect", upd, { recursive: false, diff: false });
  if (add.length) await item.createEmbeddedDocuments("ActiveEffect", add, { keepId: true });
}

/**
 * Update the JJK automation of an actor's items to the current module version.
 * @param {Actor} actor
 * @param {object} [options]
 * @param {boolean} [options.prompt=true]  Ask before updating, listing the items.
 * @returns {Promise<number>} Number of items updated.
 */
export const automationUndo = new Map();
const automationBusy = new Set();

function automationSnapshot(item) {
  const {name, img, flags, system, effects} = item.toObject();
  return {name, img, flags, system, effects};
}

export async function undoAutomation(actor) {
  if (!actor?.isOwner || automationBusy.has(actor.uuid)) return;
  const batch = automationUndo.get(actor.uuid);
  if (!batch?.length) return;
  if (!await confirmDialog(qol("Undo last update","Revertir última actualización"),
    `<p>${qol("Only items unchanged since the update will be restored.","Solo se restaurarán los objetos que no hayan cambiado desde la actualización.")}</p>`)) return;
  if (!actor.isOwner || automationBusy.has(actor.uuid) || automationUndo.get(actor.uuid) !== batch) return;
  automationBusy.add(actor.uuid);
  let restored = 0;
  try {
    for (const entry of batch) {
      const item = actor.items.get(entry.id);
      if (!actor.isOwner || !item || JSON.stringify(automationSnapshot(item)) !== entry.after) continue;
      try {
        await updateItemAutomation(item, entry.before, { inPlaceOnly: true });
        restored++;
      } catch (err) { reportError("automation rollback", err); }
    }
    automationUndo.delete(actor.uuid);
  } finally { automationBusy.delete(actor.uuid); }
  refreshPanels(actor);
  ui.notifications.info(`${qol("Restored","Restaurados")}: ${restored}/${batch.length}`);
}

export async function updateAutomation(actor, { prompt = true, allowUndo = true } = {}) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return 0;
  const list = await outdatedItems(actor);
  if (!list.length) {
    if (prompt && allowUndo && automationUndo.has(actor.uuid)) { await undoAutomation(actor); return 0; }
    if (prompt) ui.notifications.info(t("Update.None", { name: actor.name }));
    return 0;
  }
  if (automationBusy.has(actor.uuid)) return 0;
  const plans = [];
  let langData;
  for (const {item, src} of list) {
    const doc = await game.packs.get(src.pack)?.getDocument(src.id);
    if (!doc) continue;
    let fresh = doc.toObject();
    if (src.localize) {
      langData ??= loadDataLanguage();
      fresh = await localizeAutomationSource(fresh, src.pack, langData);
    }
    const before = automationSnapshot(item);
    // A technique feat shown as a spell keeps updating from its feat entry, converted the same way.
    if (item.type === "spell" && fresh.type === "feat" && item.flags?.jjk5e?.techniqueFeat) fresh = featAsSpell(fresh, item.system?.level);
    const oldActivities = before.system.activities ?? {}, nextActivities = fresh.system.activities ?? {};
    const oldEffects = before.effects ?? [], nextEffects = fresh.effects ?? [];
    // What a new version of the module retired goes away with the update; what the table added asks first.
    const removed = Object.keys(oldActivities).filter(id => !(id in nextActivities) && !RETIRED.has(id) && id !== CURSED_STRIKE_ACTIVITY).map(id => oldActivities[id].name ?? id);
    const extraEffects = oldEffects.filter(e => !ownEffect(e) && !nextEffects.some(next => next._id === e._id) && !RETIRED.has(e._id)).map(e => e.name);
    plans.push({id:item.id, name:item.name, fresh, before, removed, extraEffects});
  }
  let selected = plans;
  if (prompt) {
    const rows = plans.map(({name, before, fresh, removed, extraEffects}, i) => {
      const risky = removed.length || extraEffects.length;
      const list = Object.values(fresh.system.activities ?? {}).map(a => esc(a.name ?? "")).join(", ");
      return `<li><label><input type="checkbox" name="item" value="${i}" ${risky ? "" : "checked"}> ${esc(name)}</label>
      <details><summary>${qol("Preview","Vista previa")}</summary><p>${qol("Activities after update","Actividades tras actualizar")}: ${list || "—"}</p>
      <p>${qol("Effects","Efectos")}: ${before.effects?.length ?? 0} → ${fresh.effects?.length ?? 0}</p>
      ${risky ? `<p>${qol("Added at your table: the update removes them","Añadido en tu mesa: la actualización lo quita")}: ${[...removed,...extraEffects].map(esc).join(", ")}</p>` : ""}</details></li>`;
    }).join("");
    const result = await foundry.applications.api.DialogV2.prompt({ classes:["jjk5e-ui","jjk5e-dialog"],
      window:{title:t("Update.Title"),resizable:true}, rejectClose:false,
      content:`<p>${t("Update.Keeps")}</p><ul class="jjk-update-list">${rows}</ul>`,
      ok:{label:t("Common.OK"),callback:(_event, button) => [...button.form.querySelectorAll("input[name=item]:checked")].map(input => Number(input.value))}
    });
    if (!Array.isArray(result)) return 0;
    selected = result.map(index => plans[index]).filter(Boolean);
  } else {
    selected = plans.filter(entry => !entry.removed.length && !entry.extraEffects.length);
  }
  if (!actor.isOwner || !selected.length || automationBusy.has(actor.uuid)) return 0;
  automationBusy.add(actor.uuid);
  const batch = [];
  let n = 0;
  try {
    for (const entry of selected) {
      const item = actor.items.get(entry.id);
      if (!actor.isOwner || !item || JSON.stringify(automationSnapshot(item)) !== JSON.stringify(entry.before)) continue;
      try {
        await updateItemAutomation(item, entry.fresh, { inPlaceOnly: true });
        n++;
      } catch (err) { reportError("automation update", err); }
      const after = JSON.stringify(automationSnapshot(item));
      if (after !== JSON.stringify(entry.before)) batch.push({...entry,after});
    }
    if (batch.length) automationUndo.set(actor.uuid, batch);
  } finally { automationBusy.delete(actor.uuid); }
  refreshPanels(actor);
  if (prompt) ui.notifications.info(t("Update.Done", { name: actor.name, n }));
  return n;
}

/** Without asking: once more for the items that something else changed while the first pass was writing. */
async function updateQuietly(actor) {
  let n = 0;
  for (let pass = 0; pass < 3; pass++) {
    const done = await updateAutomation(actor, { prompt: false });
    if (!done) break;
    n += done;
  }
  return n;
}

export async function autoUpdateAutomation() {
  if (!isActiveGM() || !setting("autoUpdateAutomation")) return 0;
  const version = game.modules.get(MODULE_ID)?.version ?? "";
  if (!version || game.settings.get(MODULE_ID, "automationUpdatedFor") === version) return 0;
  let n = 0;
  for (const a of engineActors()) {
    try { n += await updateQuietly(a); }
    catch (err) { reportError("automation update", err); }
  }
  const pools = await ensureAllNpcCE();
  if (pools) ui.notifications.info(t("NpcQuick.CEGiven", { n: pools }));
  await game.settings.set(MODULE_ID, "automationUpdatedFor", version);
  if (n) ui.notifications.info(t("Update.Auto", { n, version }));
  return n;
}

/** GM: update every owned character/NPC and unlinked token in the world. */
export async function updateAllAutomation() {
  if (!game.user.isGM) return 0;
  const pools = await ensureAllNpcCE();
  if (pools) ui.notifications.info(t("NpcQuick.CEGiven", { n: pools }));
  const actors = [];
  for (const a of engineActors()) if ((await outdatedItems(a)).length) actors.push(a);
  if (!actors.length) { ui.notifications.info(t("Update.NoneWorld")); return 0; }
  const ok = await confirmDialog(t("Update.Title"), `<p>${t("Update.PromptWorld", { n: actors.length })}</p><ul class="jjk-update-list">${actors.map((a) => `<li>${esc(a.name)}</li>`).join("")}</ul><p class="notes">${t("Update.Keeps")}</p>`);
  if (!ok) return 0;
  let n = 0;
  for (const a of actors) n += await updateQuietly(a);
  ui.notifications.info(t("Update.DoneWorld", { n, actors: actors.length }));
  return n;
}

export const qol = (en, es) => game.i18n.lang.startsWith("es") ? es : en;

export async function openGMStart() {
  if (!game.user.isGM) return;
  const report = integrationReport();
  const actors = engineActors();
  const stale = (await Promise.all(actors.map(async actor => ({ actor, count: (await outdatedItems(actor)).length })))).filter(row => row.count);
  if (!game.user.isGM) return;
  const rows = report.dependencies.map(dep => `<li>${esc(dep.id)} · ${dep.active ? esc(dep.version ?? "—") : qol("Inactive","Inactivo")}</li>`).join("");
  const settings = ["autoSpendCE", "transactionalCE", "domainTracking", "domainSureHit", "playerGMRequests"].map(key =>
    `<li>${esc(t(`Settings.${key}.Name`))} · ${setting(key) ? qol("On","Activo") : qol("Off","Inactivo")}</li>`).join("");
  const pending = report.pending.map(entry => {
    const actor = actors.find(candidate => candidate.uuid === entry.actorUuid);
    return `<li>${esc(actor?.name ?? entry.actorUuid)} · ${esc(t(`Diag.State.${entry.state}`))} · ${entry.cost} CE</li>`;
  });
  for (const actor of actors) {
    const rest = actor.getFlag(MODULE_ID, "shortRestExchange");
    if (rest?.state === "review") pending.push(`<li>${esc(actor.name)} · ${qol("Rest exchange under review","Intercambio de descanso en revisión")}</li>`);
  }
  const choices = stale.map(({actor, count}, index) => `<option value="${index}">${esc(actor.name)} · ${count}</option>`).join("");
  const result = await promptField(qol("JJK GM center","Centro del DJ JJK"),
    `<p>Foundry ${esc(report.foundry ?? "—")} · D&amp;D 5e ${esc(report.dnd5e ?? "—")}</p>
    <details><summary>${qol("Dependencies","Dependencias")}</summary><ul>${rows}</ul></details>
    <details><summary>${qol("World settings","Ajustes del mundo")}</summary><ul>${settings}</ul></details>
    <details open><summary>${qol("Pending resources","Recursos pendientes")} · ${pending.length}</summary><ul>${pending.join("")}</ul></details>
    <label>${qol("Open","Abrir")} <select name="destination"><option value="health">${t("Health.Title")}</option>
    <option value="setup">${t("Setup.Title")}</option><option value="groupSave">${t("Bridge.GroupSave")}</option>
    <option value="diagnostics">${t("Diag.Title")}</option>
    <option value="settings">${qol("Module settings","Ajustes del módulo")}</option>${choices}</select></label>`, "destination");
  if (result == null || !game.user.isGM) return;
  if (result === "diagnostics") return showIntegrationDiagnostics();
  const tools = game.modules.get(MODULE_ID)?.api;
  if (result === "health") return tools?.setup?.openHealth?.();
  if (result === "setup") return tools?.setup?.openSetup?.();
  if (result === "groupSave") return tools?.bridges?.promptGroupSave?.();
  if (result === "settings") return game.settings.sheet?.render({ force: true });
  const actor = stale[Number(result)]?.actor;
  if (actor?.isOwner) return updateAutomation(actor);
}
