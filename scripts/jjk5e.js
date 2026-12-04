/**
 * Jujutsu Kaisen 5e (V.6) — Foundry VTT module for the dnd5e system (4.x / 5.x).
 *
 * - Importer: builds world compendiums from the bundled JSON data.
 * - Cursed Energy: pool items, automatic spending, token bar sync, CE ability (WIS/CHA).
 * - Innate Techniques: choose + auto-grant on level-up, damage / speed scaling.
 * - Black Flash (check, ×3 critical dice), The Zone (crit range, advantage), Domain Expansion (sure-hit notes,
 *   Technique Burnout), Maximum / Reduced Output, Soul Awareness, Limb Damage, summons.
 * - JJK panel on character sheets, Spanish / English UI, effect expiry (unless Times Up is active).
 */
import { readLedger, recordEvent, correctTotal, markRecovered, ledgerTotal, blackFlashCount, blackFlashTarget, blackFlashSucceeds,
  blackFlashEligible, BLACK_FLASH_MULTIPLIER, zoneAfter, zoneThresholds, reducedOutputAfter, understandingStatus, understandingEfficiency,
  efficientCost, rctPoolMax, rctAwakeningPath, diagnoseBreakthroughs, BT_FLAG, BT_GRANTS_ZONE } from "./jjk5e-breakthrough-engine.mjs";
import { BARRIER_FLAG, BARRIER_PROFILES, BARRIER_DAMAGE_TYPES, readBarrierRegistry, pruneBarrierRegistry, cleanBarrier, cleanAccessRules,
  activeBarriers, barrierContains, barrierCrossings, accessDecision, curtainStats, glassBoxStats, glassWeakeningCap, curtainCost, resolveBarrierDamage, endBarrier,
  expiredBarriers, intruderOutcome, wallEnclosure, ENCLOSURE_MATERIALS, alterBarrier, applyBarrierVow, removeBarrierVow, barrierLog, diagnoseBarriers, simpleDomainAsk, simpleDomainAfter } from "./jjk5e-barrier-engine.mjs";
import { activityCECost, ceTransaction, clashRoundsFromRefinement, multiDomainClash, vowBlocksUsage, buildTechniqueItems, TECHNIQUE_SLOTS,
  reducedOutputLimits, reducedDamageDice, maximumDamageDice, reducedDistance, reducedDuration } from "./jjk5e-rules.mjs";
import { createCEEngine } from "./jjk5e-ce-engine.mjs";
import { createIntegrations } from "./jjk5e-integrations.mjs";
import { chaosEffect, chaosActivity, chaosImmediateDamage, MANDALA_CHAOS_ACTIVITY } from "./jjk5e-chaos.mjs";
import { createDomainLifecycle } from "./jjk5e-domain-lifecycle.mjs";
import { createSummonEngine, activeEntries, summonerDead } from "./jjk5e-summon-engine.mjs";
import { createInsectStorage, insectWeightLb } from "./jjk5e-insect-storage.mjs";
import { missingActivityFeature, eternalFlamesOn, eternalFlamesNearMiss, cloneDownRegain, splurgeAllows, reinforcementCap, cleanReinforcements,
  darkCubeStats, applauseAdvantage, applausePairs, APPLAUSE_MAX_CREATURES, featShownAsSpell, featAsSpell,
  PACHINKO_GAIN, PACHINKO_BET, PACHINKO_MULTIPLIER, PACHINKO_JACKPOT_DICE, PACHINKO_JACKPOT_EFFECT, pachinkoBonus, pachinkoAdd, jackpotTriple, corruptionTotal, corruptionStage, corruptionExhaustion, frostbiteChanges, marginOutcomes, parseOverTime, overTimeDamage } from "./jjk5e-technique-passives.mjs";
import { GRADES, FACTIONS, REP_LABELS, nextGrade, needsTrials, MISSION_TABLES, MISSION_PAY, pick, CR_AC, CR_ATK, CR_DC, CR_PROF, CR_HP, CR_DPR,
  GRADE_CR, CURSE_KINDS } from "./jjk5e-generators.mjs";
import { ARCHETYPES, ABILITY_ORDER, archetype, archetypeAbilityUpdate, levelsToAdd, techniquePreview, reviewCharacter, sorcererExtras,
  multiattackResult, searchReference, referenceExcerpt, canUndo, CURSED_STRIKE_ACTIVITY, cursedStrikeTier, isMeleeWeaponData,
  cursedStrikeActivity, attackAbilityExtras, clearableTechniqueEffect, JJK_BASE_WEAPONS, defensiveBonus, countsAsUnarmed } from "./jjk5e-character-tools.mjs";
import { TRANSFIG_FOLDER, transfigDamageTypes, transfigSource, transfigEligible, transfigCap, transfigRoom, transfiguredActorData, transfigReserve,
  downedStatus } from "./jjk5e-transfiguration.mjs";
import { CLONE_CREATORS, FOUR_IS_A_PARTY_SWAP, isCombatClone, cloneTurnKey, cloneActivityGate, cloneSwapHP } from "./jjk5e-clone-rules.mjs";
import { aaShouldDefer, splatterColor, groupRestOptions, jjkCalendarEvents, calendarDiff } from "./jjk5e-compat.mjs";
import { normalizeVow, applyTransition, transitionDenied, vowFingerprint, matchingRules, addAlert, durationOver, WATCH_TEMPLATES, VOW_FINAL } from "./jjk5e-vow-engine.mjs";

const MODULE_ID = "jjk5e";
const DATA_VERSION = "1.25.2";
const FOLDER_NAME = "JJK 5e V.6";
const ICONS = `modules/${MODULE_ID}/icons`;

const log = (...args) => console.log(`${MODULE_ID} |`, ...args);

/* -------------------------------------------- */
/*  Helpers                                      */
/* -------------------------------------------- */

/** Localize "JJK5E.<key>" with optional data; falls back to the key. */
function t(key, data) {
  const k = `JJK5E.${key}`;
  if (!game.i18n?.has?.(k)) return data ? `${key} ${JSON.stringify(data)}` : key;
  return data ? game.i18n.format(k, data) : game.i18n.localize(k);
}

const docClass = (type) => CONFIG[type]?.documentClass ?? globalThis[type];
const setting = (key) => game.settings.get(MODULE_ID, key);
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function getCompendiumClass() {
  return foundry.documents?.collections?.CompendiumCollection ?? globalThis.CompendiumCollection;
}

/** Only one GM runs automated world updates (several GMs can be logged in). */
function isActiveGM() {
  const gm = game.users?.activeGM;
  return !!game.user?.isGM && (gm ? (gm.isSelf ?? gm.id === game.user?.id) : true);
}

/** Delete a document that another client or module may already be deleting (no error popups). */
async function safeDelete(doc) {
  if (!doc || doc._jjkDeleting) return;
  const coll = doc.parent?.[doc.constructor?.metadata?.collection ?? "effects"];
  if (doc.parent && coll?.get && !coll.get(doc.id)) return;
  doc._jjkDeleting = true;
  try { await doc.delete(); } catch (err) { if (!/does not exist|not exist/i.test(String(err?.message))) console.warn(`${MODULE_ID} | delete`, err); }
  finally { doc._jjkDeleting = false; }
}

async function confirmDialog(title, content) {
  return foundry.applications.api.DialogV2.confirm({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title }, content, rejectClose: false });
}

/** Prompt with a form; returns the named field value (or null). */
async function promptField(title, content, field, asNumber = false) {
  const read = (root) => {
    const el = root?.querySelector?.(`[name="${field}"]`) ?? root?.elements?.[field];
    if (!el) return null;
    return asNumber ? el.valueAsNumber : el.value;
  };
  return foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title }, content, rejectClose: false,
    ok: { label: t("Common.OK"), callback: (event, button, dialog) => read(button.form ?? dialog?.element ?? dialog) }
  });
}

/** Returns the number entered, or null when the dialog is cancelled (never 0 by accident). */
async function promptNumber(title, label, value = 1) {
  const content = `<p>${label}</p><input type="number" name="amount" value="${value}" min="0" step="1" style="width:100%">`;
  const v = await promptField(title, content, "amount", true);
  if (v === null || v === undefined || Number.isNaN(Number(v))) return null;
  return Number(v) || 0;
}

async function fetchJSON(path) {
  const response = await fetch(`modules/${MODULE_ID}/${path}`);
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status})`);
  return response.json();
}

function folderDepth(folder, byId) {
  let depth = 0;
  let current = folder;
  while (current?.folder) {
    depth += 1;
    current = byId.get(current.folder);
  }
  return depth;
}

/** Show an error to the user in plain words and keep the details in the console. */
function reportError(where, err) {
  console.error(`${MODULE_ID} | ${where}`, err);
  const msg = String(err?.message ?? err ?? "").split("\n")[0].slice(0, 200);
  ui.notifications?.error?.(t("Notify.ActionFailed", { action: where, error: msg }));
}

function pickActor(actor) {
  return actor ?? canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character ?? null;
}

function requireActor(actor) {
  actor = pickActor(actor);
  if (!actor) ui.notifications.warn(t("Notify.NoActor"));
  return actor;
}

/** Chat options that show a message only to the actor's owners and the GMs (world setting "privateCE"). */
function privateTo(actor) {
  let on = true;
  try { on = game.settings.get(MODULE_ID, "privateCE") !== false; } catch { /* default: private */ }
  if (!on || !actor) return {};
  const users = (game.users ?? []).filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  return users.length ? { whisper: users } : {};
}

async function chat(actor, content, extra = {}) {
  const Chat = docClass("ChatMessage");
  return Chat.create({ speaker: Chat.getSpeaker({ actor }), content, ...extra,
    flags: { ...(extra.flags ?? {}), jjk5e: { ...(extra.flags?.jjk5e ?? {}), sealedInkChat: true } } });
}

/* -------------------------------------------- */
/*  Importer                                     */
/* -------------------------------------------- */

/* ---- 1.19: compendiums ship inside the module (packs/). The world import is only kept for translated copies. ---- */

/** Module packs built? (Release zips have them; a source checkout without packs falls back to the world import.) */
function hasModulePacks() { return !!game.packs.get(`${MODULE_ID}.jjk5e-techniques`); }

/** The pack to read: a translated world copy if one was imported, otherwise the module's own pack. */
function jjkPack(name) {
  const mod = game.packs.get(`${MODULE_ID}.${name}`);
  const world = game.packs.get(`world.${name}`);
  if (mod && dataLanguage() === "en") return mod;
  return world ?? mod ?? null;
}

function preferredCompendia(name) {
  return [...new Set([jjkPack(name), game.packs.get(`${MODULE_ID}.${name}`)].filter(Boolean))];
}

function toWorldUuidsIfImported(data) { return game.packs.get("world.jjk5e-techniques") ? toWorldUuids(data) : data; }

/** Data files reference the module packs; world copies must point at the world packs instead. */
function toWorldUuids(data) {
  return JSON.parse(JSON.stringify(data).replaceAll(`Compendium.${MODULE_ID}.jjk5e-`, "Compendium.world.jjk5e-"));
}

/** Does this world still need the (old) world import? Only for translated data or when packs are missing. */
function needsWorldImport() { return !hasModulePacks() || dataLanguage() !== "en"; }

/** Point world documents (actors' items, sidebar items) at the module packs instead of the old world packs. */
async function migrateWorldUuids({ dryRun = false } = {}) {
  const from = "Compendium.world.jjk5e-";
  const to = `Compendium.${MODULE_ID}.jjk5e-`;
  const fix = (item) => {
    const src = item.toObject();
    const part = { system: src.system, flags: src.flags, compendiumSource: src._stats?.compendiumSource ?? null };
    const json = JSON.stringify(part);
    if (!json.includes(from)) return null;
    const out = JSON.parse(json.replaceAll(from, to));
    const upd = { _id: item.id, system: out.system, flags: out.flags };
    if (out.compendiumSource) upd["_stats.compendiumSource"] = out.compendiumSource;
    return upd;
  };
  let n = 0;
  if (dryRun) {
    for (const actor of game.actors ?? []) n += [...actor.items].filter((i) => fix(i)).length;
    return n + [...(game.items ?? [])].filter((i) => fix(i)).length;
  }
  for (const actor of game.actors ?? []) {
    const updates = [...actor.items].map(fix).filter(Boolean);
    if (!updates.length) continue;
    try { await actor.updateEmbeddedDocuments("Item", updates, { jjk5eSync: true }); n += updates.length; }
    catch (err) { console.error(`${MODULE_ID} | uuid migration ${actor.name}`, err); }
  }
  const worldItems = [...(game.items ?? [])].map(fix).filter(Boolean);
  if (worldItems.length) {
    try { await docClass("Item").updateDocuments(worldItems); n += worldItems.length; }
    catch (err) { console.error(`${MODULE_ID} | uuid migration (items)`, err); }
  }
  return n;
}

/** Old English world packs are now duplicates of the module packs: offer to remove them. */
async function offerRemoveWorldPacks() {
  const old = [...(game.packs.contents ?? game.packs.values())]
    .filter((p) => p.metadata?.packageType === "world" && p.metadata?.name?.startsWith("jjk5e-"));
  if (!old.length) return;
  const ok = await confirmDialog("JJK 5e V.6", t("Import.RemoveOld", { n: old.length }));
  if (!ok) return;
  for (const pack of old) {
    try { await pack.deleteCompendium(); } catch (err) { console.error(`${MODULE_ID} | delete ${pack.collection}`, err); }
  }
  const folder = game.folders.find((f) => f.type === "Compendium" && f.name === FOLDER_NAME && !f.contents?.length);
  try { await folder?.delete(); } catch { /* ignore */ }
}

/** One-time setup when the module packs are present: sidebar copies of tables, macros and shikigami. */
async function setupFromModulePacks() {
  // A world migration cannot be undone: when it would rewrite documents, ask the GM to back up the world first
  // (Setup → right-click the world → Take Backup). Declined: nothing is written and it asks again next time.
  const pending = await migrateWorldUuids({ dryRun: true });
  if (pending && !(await confirmDialog(t("Import.BackupTitle"), `<p>${t("Import.BackupFirst", { n: pending })}</p>`))) return;
  const migrated = pending ? await migrateWorldUuids() : 0;
  if (migrated) log(`re-linked ${migrated} items to the module compendiums`);
  try { await importWorldCopies(); } catch (err) { console.error(`${MODULE_ID} | world copies`, err); }
  await offerRemoveWorldPacks();
  await game.settings.set(MODULE_ID, "importedVersion", DATA_VERSION);
  ui.notifications.info(t("Import.ModulePacks"));
}

async function importAll() {
  if (!game.user.isGM) return;
  const CompendiumCollection = getCompendiumClass();
  const manifest = await fetchJSON("data/manifest.json");

  let compendiumFolder = game.folders.find((f) => f.type === "Compendium" && f.name === FOLDER_NAME);
  if (!compendiumFolder) {
    try {
      compendiumFolder = await docClass("Folder").create({ name: FOLDER_NAME, type: "Compendium", color: "#4b1d6e" });
    } catch (err) {
      log("Compendium folders not supported, skipping.", err);
    }
  }

  const langData = await loadDataLanguage();
  ui.notifications.info(t("Import.Start", { n: manifest.length }));
  for (const entry of manifest) {
    const data = toWorldUuids(applyDataLanguage(await fetchJSON(entry.file), entry.name, langData));
    const collectionId = `world.${entry.name}`;
    let pack = game.packs.get(collectionId);
    if (!pack) {
      pack = await CompendiumCollection.createCompendium({
        label: entry.label, name: entry.name, type: entry.type, package: "world"
      });
    }
    if (pack.locked) await pack.configure({ locked: false });

    const DocumentClass = docClass(entry.type);
    const FolderClass = docClass("Folder");

    const index = await pack.getIndex();
    const oldIds = index.map((i) => i._id);
    if (oldIds.length) await DocumentClass.deleteDocuments(oldIds, { pack: collectionId });
    const oldFolders = [...(pack.folders?.values?.() ?? [])].map((f) => f.id ?? f._id);
    if (oldFolders.length) await FolderClass.deleteDocuments(oldFolders, { pack: collectionId });

    const byId = new Map(data.folders.map((f) => [f._id, f]));
    const sorted = [...data.folders].sort((a, b) => folderDepth(a, byId) - folderDepth(b, byId));
    const depths = [...new Set(sorted.map((f) => folderDepth(f, byId)))];
    for (const depth of depths) {
      const level = sorted.filter((f) => folderDepth(f, byId) === depth).map((f) => ({ ...f, type: entry.type }));
      await FolderClass.createDocuments(level, { pack: collectionId, keepId: true });
    }

    const docs = entry.type === "Item" ? data.documents.map(fxItem) : data.documents;
    for (let i = 0; i < docs.length; i += 100) {
      await DocumentClass.createDocuments(docs.slice(i, i + 100), { pack: collectionId, keepId: true });
    }

    if (compendiumFolder && typeof pack.setFolder === "function") {
      try { await pack.setFolder(compendiumFolder); } catch (err) { log("setFolder failed", err); }
    }
    await pack.configure({ locked: true });
    log(`Imported ${docs.length} documents into ${collectionId}`);
  }

  try { await importWorldCopies(); } catch (err) { console.error(`${MODULE_ID} | world copies`, err); }
  await game.settings.set(MODULE_ID, "importedVersion", DATA_VERSION);
  ui.notifications.info(t("Import.Done"));
}

/* ---- Compendium language (English original + Spanish overrides) ---- */

function dataLanguage() {
  let v = "auto";
  try { v = game.settings.get(MODULE_ID, "dataLanguage") ?? "auto"; } catch { /* not registered yet */ }
  if (v === "en" || v === "es") return v;
  return String(game.i18n?.lang ?? "en").startsWith("es") ? "es" : "en";
}

async function loadDataLanguage() {
  const lang = dataLanguage();
  if (lang === "en") return null;
  try { return await fetchJSON(`data/i18n/${lang}.json`); } catch (err) { log("no data translation", err); return null; }
}

/** Swap names/descriptions for the translated ones; the English name is kept in flags.jjk5e.originalName. */
function applyDataLanguage(data, packName, langData) {
  const tr = langData?.[packName];
  if (!tr) return data;
  for (const f of data.folders ?? []) if (tr._folders?.[f._id]) f.name = tr._folders[f._id];
  for (const d of data.documents ?? []) {
    const o = tr[d._id];
    if (!o) continue;
    d.flags ??= {}; d.flags.jjk5e ??= {};
    d.flags.jjk5e.originalName ??= d.name;
    if (o.name) d.name = o.name;
    if (o.description && d.system?.description) d.system.description.value = o.description;
    if (o.activities && d.system?.activities) for (const [id, n] of Object.entries(o.activities)) {
      if (d.system.activities[id]) d.system.activities[id].name = n;
    }
    if (o.effects && Array.isArray(d.effects)) for (const e of d.effects) if (o.effects[e._id]) e.name = o.effects[e._id];
    const advs = d.system?.advancement;
    if (o.advancement && advs) for (const a of Array.isArray(advs) ? advs : Object.values(advs)) {
      if (o.advancement[a._id]) a.title = o.advancement[a._id];
    }
  }
  return data;
}

/** English name of an item, whatever language the compendium was imported in. */
function baseName(item) { return item?.flags?.jjk5e?.originalName ?? item?.name ?? ""; }

/** Roll tables and macros also go to the world sidebar, so they can be rolled and dragged to the hotbar directly. */
async function importWorldCopies() {
  for (const [type, file] of [["RollTable", "data/jjk5e-tables.json"], ["Macro", "data/jjk5e-macros.json"],
    ["Actor", "data/jjk5e-shikigami.json"]]) {
    const data = toWorldUuidsIfImported(await fetchJSON(file));
    const Cls = docClass(type);
    const coll = type === "Macro" ? game.macros : type === "Actor" ? game.actors : game.tables;
    const keepId = type === "Actor";
    // Shikigami actors are kept once created (GMs/players customise them); only missing ones are added.
    const keepIds = keepId ? new Set(coll.filter((d) => d.flags?.jjk5e?.worldCopy).map((d) => d.id)) : new Set();
    const old = keepId ? [] : coll.filter((d) => d.flags?.jjk5e?.worldCopy).map((d) => d.id);
    if (old.length) await Cls.deleteDocuments(old);
    let folder = game.folders.find((f) => f.type === type && f.name === FOLDER_NAME);
    if (!folder) folder = await docClass("Folder").create({ name: FOLDER_NAME, type, color: "#4b1d6e" });
    const docs = data.documents.filter((d) => !keepIds.has(d._id)).map((d) => {
      const o = foundry.utils.deepClone(d);
      if (!keepId) delete o._id;
      o.folder = folder?.id ?? null;
      o.ownership = { default: keepId ? 3 : 2 };
      foundry.utils.setProperty(o, "flags.jjk5e.worldCopy", true);
      if (Array.isArray(o.results)) o.results = o.results.map(({ _id, ...r }) => r);
      return o;
    });
    if (docs.length) await Cls.createDocuments(docs, { keepId });
  }
}

async function promptImport(reimport = false) {
  const ok = await confirmDialog("JJK 5e V.6", reimport ? t("Import.ConfirmUpdate") : t("Import.ConfirmNew"));
  if (ok) await importAll();
}

const AppV2 = foundry.applications?.api?.ApplicationV2;
class JJKImportMenu extends (AppV2 ?? FormApplication) {
  async render() {
    promptImport(true);
    return this;
  }
}

/* -------------------------------------------- */
/*  Cursed Energy pool                           */
/* -------------------------------------------- */

/** The creator of a combat clone (Clone technique), or null. Body Clones keep their own resources. */
function combatCloneCreator(actor) {
  const flags = actor?.isToken ? actor.token?.flags?.[MODULE_ID] : null;
  if (!isCombatClone(flags)) return null;
  try { const creator = fromUuidSync(flags.cloneOrigin); return creator?.documentName === "Actor" && creator !== actor ? creator : null; }
  catch { return null; }
}
function findPool(actor) {
  if (!actor) return null;
  // V.6 Clone: "Any cursed energy or features used is treated as if you spent it" — a clone uses its creator's pool.
  const creator = combatCloneCreator(actor);
  if (creator) return findPool(creator);
  const pools = actor.items.filter((i) => i.flags?.jjk5e?.cePool);
  if (!pools.length) return null;
  return pools.sort((a, b) => (Number(b.system.uses?.max) || 0) - (Number(a.system.uses?.max) || 0))[0];
}

function poolValue(pool) {
  if (!pool) return 0;
  const uses = pool.system.uses ?? {};
  // D&D5e 6.1 UsesField.spent is INTEGER ONLY. Store sub-unit spending in
  // jjk5e flags, otherwise Six Eyes 0.1-CE costs silently disappear.
  const frac = Number(pool.flags?.jjk5e?.fractionalSpent) || 0;
  return Math.max(0, Math.round((poolMax(pool) - (Number(uses.spent) || 0) - frac) * 1000) / 1000);
}

function poolMax(pool) {
  return Number(pool?.system.uses?.max) || 0;
}

function ceAbility(actor) {
  const a = actor.system.abilities ?? {};
  return actor.getFlag(MODULE_ID, "ceAbility") ?? ((a.cha?.mod ?? 0) > (a.wis?.mod ?? 0) ? "cha" : "wis");
}

function ceMod(actor) {
  return Number(actor.system.abilities?.[ceAbility(actor)]?.mod) || 0;
}

function activityCost(activity, actor = activity?.actor ?? activity?.item?.actor, { ignoreNext = false } = {}) {
  if(isQuickRecovery(activity)) return 0;
  const costs = activity?.item?.flags?.jjk5e?.ceCosts;
  let base = Number(costs?.[activity.id] ?? 0);
  // V.6 Domain Refinement: Efficient Expansions (700) −CE mod, Total Mastery (1000) −proficiency bonus.
  if (base > 1 && activity.item.flags?.jjk5e?.technique === "Boogie Woogie" && hasBoogieFeature(actor, "Clap Back")) base -= 1;
  // V.6 Pure Barrier: an authorised creature inside it casts a Curtain for 1 CE.
  if (base > 1 && actor && baseName(activity.item) === "Basic Curtain") base = pureBarrierCurtainBase(actor, base);
  if (base > 0 && actor && activity?.item?.flags?.jjk5e?.domainActivity === activity.id) {
    const ref = refinementOf(actor);
    if (ref >= 700) base -= Math.max(0, ceMod(actor));
    if (ref >= 1000) base -= Number(actor.system?.attributes?.prof) || 0;
    base = Math.max(1, base);
    // 0.2 Second Expansion (400): the armed expansion costs half (rounded up).
    if (ref >= 400 && quickArmed(actor) && !activity.item.flags?.jjk5e?.incompleteDomain) base = Math.ceil(base / 2);
  }
  // Awakened Understanding (Advanced −1 / Mastered −2): technique base cost, minimum 1.
  if (base > 1 && actor && activity?.item?.flags?.jjk5e?.technique) {
    base = efficientCost(base, understandingEfficiency(actor.items.map((i) => i.flags?.jjk5e?.ceEfficiency)));
  }
  // Refined Domain (Cost Reduction): innate technique costs are halved, rounded up, while your domain is open.
  if (base > 0 && actor && activity?.item?.flags?.jjk5e?.technique && domainOpen(actor)
      && actor.items.some((i) => i.effects?.some((e) => e.flags?.jjk5e?.refinedCostHalf && !e.disabled))) {
    base = Math.ceil(base / 2);
  }
  base = optionalCost(activity, base, actor, { ignoreNext });
  return circuitCost(activity, base, actor);
}

/** Cursed Circuitry: an active Circuit lowers the base CE cost of other features (min 1); 3rd-level
 *  Pure Energy Efficiency then saves 1 CE per 5 spent. Circuit features themselves are not reduced. */
function circuitCost(activity, base, actor = activity?.actor ?? activity?.item?.actor) {
  if (!actor || base <= 0 || activity?.item?.flags?.jjk5e?.technique === "Cursed Circuitry") return base;
  let reduce = 0;
  for (const e of actor.effects ?? []) {
    if (!liveWard(e)) continue;
    reduce = Math.max(reduce, Number(e.flags?.jjk5e?.circuit) || 0);
  }
  if (!reduce) return base;
  let cost = Math.max(1, base - reduce);
  const pee = actor.items?.some((i) => baseName(i) === "Pure Energy Efficiency")
    || (actor.effects ?? []).some((e) => liveWard(e) && e.flags?.jjk5e?.circuitPEE);
  if (pee) cost -= Math.floor(cost / 5);
  return Math.max(1, cost);
}

/** Serializes CE spending within this client to prevent double charges from overlapping hooks. */
const CE_QUEUES = new Map();
const CE_AUTH_QUERY = `${MODULE_ID}.ceAuthority`;
const CE_RECOVERY_RESULTS = new WeakSet();
const CE_MIDI_ATTACKS = new WeakSet();
function actorBoundPileItem(item) {
  const flags = item?.flags?.jjk5e;
  return !!(flags?.cePool || flags?.fractionalSpent || flags?.personalFor ||
    item && baseName(item) === "Reverse Cursed Technique (Healing Pool)" ||
    flags && [...(item?.system?.activities?.values?.() ?? Object.values(item?.system?.activities ?? {}))].some(activity =>
      activity.profiles?.some?.(profile => typeof profile.uuid === "string" && profile.uuid.startsWith("Actor."))));
}

function guardPileTransfer(sources, changes, target) {
  const actors = Array.isArray(sources) ? sources : [sources];
  const updates = Array.isArray(changes) ? changes : [changes];
  const blocked = actors.some((actor, index) => actor?.uuid !== target?.uuid &&
    updates[index]?.itemDeltas?.some(({ item }) =>
      actorBoundPileItem(actor?.items?.get(item?._id ?? item?.id) ?? item)));
  if (!blocked) return;
  ui.notifications.warn(game.i18n.lang.startsWith("es")
    ? "La transferencia incluye un recurso JJK vinculado al actor. Retíralo de la selección para transferir el resto."
    : "This transfer includes an actor-bound JJK resource. Remove it from the selection to transfer the other items.");
  return false;
}

// Keyboard: icon links that act as buttons (×, delete) answer Enter and Space like real buttons.
globalThis.document?.addEventListener?.("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const el = event.target?.closest?.('.jjk5e-ui a[role="button"][data-action], .jjk-panel a[role="button"][data-action]');
  if (!el) return;
  event.preventDefault();
  el.click();
});

Hooks.once("ready", () => {
  if (game.system.id !== "dnd5e" || !game.modules.get("item-piles")?.active) return;
  for (const hook of ["preTransferItems", "preTransferAllItems", "preTransferEverything"]) {
    Hooks.on(`item-piles-${hook}`, guardPileTransfer);
  }
});

function integrationReport(){
  if(!game.user.isGM) return null;
  const modules=["midi-qol","dae","lib-wrapper","times-up","sequencer","JB2A_DnD5e","autoanimations","tokenmagic","fxmaster","token-action-hud-core","token-action-hud-dnd5e","socketlib",
    "quick-insert","combat-tracker-dock","monks-tokenbar","monks-enhanced-journal","forien-quest-log",
    "item-piles","itempilesdnd5e","tidy5e-sheet"];
  return {foundry:game.version??game.release?.version??null,dnd5e:game.system?.version??null,
    dependencies:modules.map(id=>({id,active:!!game.modules.get(id)?.active,version:game.modules.get(id)?.version??null})),
    ...ceDiagnostics(null),pending:engineActors().flatMap(a=>ceLedger(findPool(a)).filter(x=>["reserved","review"].includes(x.state))
      .map(x=>({actorUuid:a.uuid,id:x.id,state:x.state,cost:x.cost,created:x.created,nativeStarted:x.nativeStarted??null}))),
    limitations:["Runtime detection is not a compatibility certification","Unverified resumed Midi workflows remain blocked"]};
}
async function showIntegrationDiagnostics(){
  if(!isActiveGM())return false;
  const report=integrationReport(),pending=report.pending;
  const actorName=(uuid)=>{ try { return fromUuidSync(uuid)?.name ?? uuid; } catch { return uuid; } };
  const row=(k,v,cls="")=>`<tr class="${cls}"><td class="name">${k}</td><td>${v}</td></tr>`;
  const deps=report.dependencies.map(d=>row(esc(d.id),`<span class="jjk-chip ${d.active?"on":""}">${t(d.active?"Diag.Active":"Diag.Inactive")}</span> ${esc(d.version??"—")}`,d.active?"pos":"neg")).join("");
  const choices=pending.slice(0,100).map((r,i)=>`<option value="${i}">${esc(actorName(r.actorUuid))} — ${esc(t(`Diag.State.${r.state}`))} — ${r.cost} ${t("CE.Short")}</option>`).join("");
  const info=`<table class="jjk-rep jjk-diag"><thead><tr><th>${t("Diag.Item")}</th><th>${t("Diag.Value")}</th></tr></thead><tbody>
    ${row("Foundry",esc(report.foundry??"—"))}${row("D&amp;D 5e",esc(report.dnd5e??"—"))}${deps}
    ${row(t("Diag.Transactional"),`<span class="jjk-chip ${report.transactional?"on":""}">${t(report.transactional?"Diag.On":"Diag.Off")}</span>`)}
    ${row(t("Diag.Adapters"),report.adapters.length)}${row(t("Diag.Expiry"),esc(report.expiryAuthority))}
    ${row(t("Diag.Unwrapped"),esc(report.unwrappedTypes.join(", ")||"—"))}
    ${row(t("Diag.Pending"),`<strong class="jjk-num">${pending.length}</strong>`,pending.length?"neg":"pos")}</tbody></table>
    <p class="hint">${t("Diag.NotCertification")}</p>`;
  if(!pending.length) return confirmDialog(t("Diag.Title"),info);
  const answer=await foundry.applications.api.DialogV2.prompt({window:{resizable:true,title:t("Diag.Title")},classes:["jjk5e-ui","jjk5e-dialog"],rejectClose:false,
    content:info+`<label>${t("Diag.Transaction")}<select name="tx">${choices}</select></label>
    <label>${t("Diag.Decision")}<select name="decision"><option value="none">${t("Diag.ReviewOnly")}</option><option value="commit">${t("Diag.Commit")}</option><option value="refund">${t("Diag.Refund")}</option></select></label>`,
    ok:{callback:(_e,b)=>({index:Number(b.form.elements.tx.value),decision:b.form.elements.decision.value})}});
  if(!answer||!["commit","refund"].includes(answer.decision)||!pending[answer.index])return false;
  const rec=pending[answer.index],actor=await domainActor(rec.actorUuid);
  if(!actor||!await confirmDialog(t("Diag.ConfirmTitle"),`<p>${t(answer.decision==="refund"?"Diag.Refund":"Diag.Commit")} — ${rec.cost} ${t("CE.Short")}. ${t("Diag.ConfirmHint")}</p>`))return false;
  return reconcileCE(actor,rec.id,answer.decision==="refund");
}
function ceDiagnostics(actor){
  const types=Object.entries(CONFIG.DND5E?.activityTypes??{}).filter(([,cfg])=>typeof cfg.documentClass?.prototype?.consume==="function").map(([key])=>key);
  return {transactional:ceAuthorityEnabled(),adapters:[...CE_ADAPTER_TARGETS],
    unwrappedTypes:types.filter(key=>!CE_ADAPTER_TARGETS.has(`CONFIG.DND5E.activityTypes.${key}.documentClass.prototype.consume`)),
    midi:!!game.modules.get("midi-qol")?.active,midiVersion:game.modules.get("midi-qol")?.version??null,
    dae:!!game.modules.get("dae")?.active,daeVersion:game.modules.get("dae")?.version??null,
    midiGuardStages:[...MIDI_GUARD_STAGES],expiryAuthority:externalEffectExpiry()?"DAE/Times Up":"JJK fallback",
    libWrapper:!!globalThis.libWrapper?.register,gm:!!(game.users.activeGM||game.user.isGM),
    pending:ceLedger(findPool(actor)).filter(x=>["reserved","review"].includes(x.state))};
}
async function reconcileCE(actor,id,refund){
  if(!game.user.isGM) return false;
  return ceAuthorityRequest("settle",{actorUuid:actor.uuid,id,refund});
}
function ceDiscountFactor(actor) {
  if (!actor) return 1;
  if (actor.items.some((i) => baseName(i) === "Six Eyes (Awakened)")) return 0.1;
  return actor.getFlag(MODULE_ID, "sixEyesNext") ? 0.1 : 1;
}
const hasReverseEnergyPact = actor => !!findItemByName(actor, "Heavenly Pact: Reverse Cursed Energy Generation");

function activityEnergyProfile(actor, activity, usage = {}) {
  const flags = activity?.item?.flags?.jjk5e;
  const name = baseName(activity?.item);
  const rct = /^Reverse Cursed Technique(?: \(Healing Pool\)| Output)?$/.test(name);
  const positive = rct || flags?.reversal === true;
  const positivePool = hasReverseEnergyPact(actor);
  const innateTechnique = !!flags?.technique;
  const base = activityCost(activity, actor);
  const step = isQuickRecovery(activity) ? 0 : Number(flags?.ceSteps?.[activity.id] ?? 0);
  const scaling = Number(usage.scaling ?? 0);
  const maximumMode = maximumModeFor(activity, usage);
  const maximum = maximumMode ? maximumActivityPlan(actor, activity, usage) : null;
  const nominal = activityCECost({ base, step, scaling });
  const costsCE = nominal > 0;
  const vowDelta = costsCE ? getVows(actor).filter(vow => vow.active && !vow.broken)
    .flatMap(vow => vow.terms ?? []).reduce((delta, term) =>
      term.type === "ceCost" && Number.isSafeInteger(Number(term.value)) ? delta + Number(term.value) : delta, 0) : 0;
  const adjusted = costsCE ? Math.max(1, nominal + vowDelta) : nominal;
  const cost = activityCECost({ base: adjusted + (maximum?.extra ?? 0), factor: ceDiscountFactor(actor) / (positivePool && positive ? 2 : 1) });
  const invalidScaling = (base || step) && (!Number.isSafeInteger(scaling) || scaling < 0 ||
    (scaling > 0 && activity?.consumption?.scaling?.allowed === false) ||
    (flags?.technique === "Mythical Beast Amber" && activity.id === AMBER_BEAM && scaling > 4) ||
    (scaling > 0 && flags?.laserLightScaling && step &&
      (!actor || !laserLightDicePerCE(techniqueLevel(actor) || characterLevel(actor)) || scaling > Math.max(0, ceMod(actor)))) ||
    (actor && name === "Reverse Cursed Technique (Healing Pool)" && 1 + scaling > Math.max(1, ceMod(actor))));
  const blocked = invalidScaling || (maximumMode && !maximum) || !Number.isFinite(cost) ? "invalid" :
    (actor && isHeavenlyOnly(actor) && (costsCE || innateTechnique)) ||
    (positivePool && !positive && (costsCE || innateTechnique)) || (rct && isCursedSpiritPC(actor)) ? "restriction" :
    vowBlocksUsage(actor?.effects, { costsCE, innateTechnique }) ? "vow" : null;
  return { base, step, cost, blocked, energy: positivePool ? "reverseCE" : "CE",
    sixEyes: costsCE && !!actor?.getFlag(MODULE_ID, "sixEyesNext") && !findItemByName(actor, "Six Eyes (Awakened)"),
    minusNext: costsCE && innateTechnique && !!actor?.getFlag(MODULE_ID, "costMinusNext") &&
      base < activityCost(activity, actor, { ignoreNext: true }) };
}
function totalActivityCECost(actor, activity, usageConfig = {}) {
  return activityEnergyProfile(actor, activity, usageConfig).cost;
}
function ceHistory(actor) {
  if (!actor?.isOwner) return [];
  const pool = findPool(actor);
  const manual = pool?.getFlag?.(MODULE_ID, "ceHistory");
  return [...(Array.isArray(manual) ? manual : []), ...ceLedger(pool).map(entry => {
    const item = actor.items?.get?.(entry.itemId);
    const activity = ceFromItem(actor,entry.itemId,entry.activityId);
    return { label: activity?.name ?? item?.name ?? "", amount: entry.cost, state: entry.state,
      time: entry.ended ?? entry.created, cardUuid: entry.cardUuid };
  })].sort((a,b) => b.time - a.time).slice(0,30);
}

async function doSpendCE(actor, amount, label = "", { exact = false, quiet = false } = {}) {
  if (!actor?.isOwner || !Number.isFinite(amount) || restReview(actor)) return false;
  const pool = findPool(actor);
  if (!pool) {
    ui.notifications.warn(t("Notify.NoPool", { name: actor?.name ?? "?" }));
    return false;
  }
  if (!exact && amount > 0 && (isHeavenlyOnly(actor) || hasReverseEnergyPact(actor))) {
    ui.notifications.warn(t("Notify.EnergyRestriction"));
    return false;
  }
  const discount = !exact && amount > 0 && ceDiscountFactor(actor) < 1;
  const charge = discount ? activityCECost({ base: amount, factor: 0.1 }) : amount;
  if (!exact && charge > 0 && vowBlocksUsage(actor.effects, { costsCE: true })) {
    ui.notifications.warn(t("Notify.VowBlocksCE"));
    return false;
  }
  const previous = poolValue(pool), maximum = poolMax(pool);
  const result = ceTransaction(previous, maximum, charge);
  if (!result) {
    ui.notifications.warn(t("Notify.NotEnoughCE", { value: previous, cost: charge }));
    return false;
  }
  const whole = Math.floor(result.spent + 1e-6);
  const fractional = Math.max(0, Math.round((result.spent - whole) * 1000) / 1000);
  const actual = Math.round((previous - result.remaining) * 1000) / 1000;
  const previousHistory = pool.getFlag?.(MODULE_ID,"ceHistory");
  const update = { "system.uses.spent": whole, "flags.jjk5e.fractionalSpent": fractional };
  if (actual !== 0) update["flags.jjk5e.ceHistory"] = [...(Array.isArray(previousHistory) ? previousHistory.slice(-29) : []),
    {label:String(label || t("CE.Name")).slice(0,160),amount:actual,balance:result.remaining,state:"adjusted",time:Date.now()}];
  await pool.update(update, { jjk5eCE: true });
  const undoId = !quiet && actual !== 0 ? recordCEUndo(actor, previous, result.remaining, label || t("CE.Name")) : null;
  if (discount && actor.getFlag(MODULE_ID, "sixEyesNext")) await actor.unsetFlag(MODULE_ID, "sixEyesNext");
  if (!quiet && setting("ceChat")) {
    const verb = actual >= 0 ? `−${actual}` : `+${-actual}`;
    await chat(actor, `<p><strong>${esc(label || t("CE.Name"))}</strong>: ${verb} CE `
      + `<span style="opacity:.8">(${t("CE.Remaining", { value: result.remaining, max: maximum })})</span>`
      + (undoId ? ` <button type="button" class="jjk-undo-ce" data-jjk5e-ce-undo="${esc(actor.uuid)}" data-undo-id="${undoId}" title="${esc(t("Tools.UndoCE"))}" aria-label="${esc(t("Tools.UndoCE"))}"><i class="fas fa-rotate-left"></i></button>` : "") + `</p>`,
    privateTo(actor));
  }
  return true;
}
/** Charge every upkeep effect on the actor once (start of its turn). Exported to tests through the harness. */
async function chargeUpkeep(actor) {
  for (const effect of [...(actor?.effects ?? [])]) {
    const cost = Number(effect.flags?.jjk5e?.upkeep) || 0;
    if (cost <= 0 || effect.disabled) continue;
    if (await spendCE(actor, cost, `${effect.name} (${t("CE.Upkeep")})`)) continue;
    await safeDelete(effect);
    await chat(actor, `<p><i class="fas fa-battery-empty" aria-hidden="true"></i> ${t("CE.UpkeepEnded", { name: esc(effect.name) })}</p>`);
  }
}
async function queueCE(actor, fn) {
  const key = actor?.uuid ?? "unknown";
  const previous = CE_QUEUES.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(fn);
  CE_QUEUES.set(key, next);
  try { return await next; }
  finally { if (CE_QUEUES.get(key) === next) CE_QUEUES.delete(key); }
}
async function spendCE(actor, amount, label = "") {
  if(ceAuthorityEnabled()){
    if(!isActiveGM()) return ceAuthorityRequest("adjust",{actorUuid:actor?.uuid,amount,label});
    return queueCE(actor,()=>cePending(findPool(actor))?false:doSpendCE(actor,amount,label));
  }
  return queueCE(actor, () => doSpendCE(actor, amount, label));
}
async function setExactCE(actor, value) {
  if (!game.user.isGM || !Number.isFinite(value) || (ceAuthorityEnabled()&&!isActiveGM())) return false;
  return queueCE(actor, async () => {
    const pool = findPool(actor);
    if (!pool || (ceAuthorityEnabled()&&cePending(pool))) return false;
    return doSpendCE(actor, poolValue(pool) - clamp(value, 0, poolMax(pool)), t("Panel.GMSetCE"), { exact: true });
  });
}
function validActivityCE(actor, activity, usageConfig, { checkPool = true, silent = false } = {}) {
  const { cost, blocked } = activityEnergyProfile(actor, activity, usageConfig);
  if (blocked || (cost > 0 && restReview(actor))) return false;
  if (!validReducedOutput(actor, activity, usageConfig, silent)) return false;
  if (checkPool && cost > 0) {
    const pool = findPool(actor);
    if (!pool || poolValue(pool) < cost) {
      if (!silent) ui.notifications.warn(t("Notify.NotEnoughCE", { value: pool ? poolValue(pool) : 0, cost }));
      return false;
    }
  }
  return true;
}
async function payActivityCE(actor, activity, usageConfig = {}, afterPayment) {
  return queueCE(actor, async () => {
    if (!validActivityCE(actor,activity,usageConfig)) return false;
    const { cost, sixEyes, minusNext } = activityEnergyProfile(actor, activity, usageConfig);
    if (cost > 0 && !(await doSpendCE(actor,cost,`${activity.item?.name ?? ""}${activity.name ? ` — ${activity.name}` : ""}`, { exact: true }))) return false;
    if (sixEyes) await actor.unsetFlag(MODULE_ID,"sixEyesNext");
    if (minusNext) await actor.unsetFlag(MODULE_ID,"costMinusNext");
    await afterPayment?.(cost);
    return true;
  });
}

/* ---- token bar / actor resource sync ---- */

function resourceSlot() {
  const s = setting("ceResource");
  return s && s !== "none" ? s : null;
}

async function syncResource(actor) {
  const slot = resourceSlot();
  if (!actor?.isOwner) return;
  const pool = findPool(actor);
  if (!pool) return;
  const value = poolValue(pool);
  const max = poolMax(pool);
  const cur = slot ? actor.system.resources?.[slot] ?? {} : {};
  const label = t("CE.Name");
  // Current CE for formulas (@flags.jjk5e.ceNow), whatever resource slot the world uses (also "none").
  const update = actor.flags?.jjk5e?.ceNow !== value ? { "flags.jjk5e.ceNow": value } : {};
  if (slot && (cur.value !== value || cur.max !== max || cur.label !== label))
    update[`system.resources.${slot}`] = { value, max, label, sr: false, lr: false };
  if (Object.keys(update).length) await actor.update(update, { jjk5eSync: true });
  if (!slot) return;
  if (setting("autoTokenBar")) {
    const attr = `resources.${slot}`;
    try {
      if (!actor.isToken && !actor.prototypeToken?.bar2?.attribute) {
        await actor.update({ "prototypeToken.bar2.attribute": attr }, { jjk5eSync: true });
      }
      for (const tok of actor.getActiveTokens(false, true)) {
        if (!tok.bar2?.attribute && tok.isOwner) await tok.update({ "bar2.attribute": attr });
      }
    } catch (err) { log("token bar", err); }
  }
}

async function onActorUpdate(actor, changes, options, userId) {
  if (userId !== game.user.id || options?.jjk5eSync) return;
  const slot = resourceSlot();
  if (!slot) return;
  const v = foundry.utils.getProperty(changes, `system.resources.${slot}.value`);
  if (v === undefined) return;
  const pool = findPool(actor);
  if (!pool) return;
  const max = poolMax(pool);
  if (!Number.isFinite(Number(v))) return syncResource(actor);
  if(ceAuthorityEnabled() && (!isActiveGM()||cePending(pool))) return syncResource(actor);
  await queueCE(actor, async () => {
    const spent = Math.round(clamp(max - Number(v), 0, max)*1000)/1000;
    const whole = Math.floor(spent);
    await pool.update({ "system.uses.spent": whole,
      "flags.jjk5e.fractionalSpent": Math.round((spent-whole)*1000)/1000 }, { jjk5eSync: true });
  });
}

/* -------------------------------------------- */
/*  Active effect data: Foundry v14 moved changes to system.changes with a "type" */
/* -------------------------------------------- */

const MODE_TYPES = { 0: "custom", 1: "multiply", 2: "add", 3: "downgrade", 4: "upgrade", 5: "override" };
const TYPE_MODES = Object.fromEntries(Object.entries(MODE_TYPES).map(([mode, type]) => [type, Number(mode)]));
const fxV14 = () => (Number(game.release?.generation) || 0) >= 14;
const effChanges = (e) => e?.system?.changes ?? e?.changes ?? [];

function toTypedChanges(changes) {
  return (changes ?? []).map((c) => {
    const out = { key: c.key, type: c.type ?? MODE_TYPES[c.mode] ?? "add", value: String(c.value ?? "") };
    if (c.priority != null) out.priority = c.priority;
    if (c._id) out._id = c._id;
    return out;
  });
}

/** Effect creation data in the shape the running core expects. */
function fxData(data) {
  if (!fxV14() || !data) return data;
  let out = data;
  if (Array.isArray(data.changes)) {
    const { changes, ...rest } = data;
    out = { ...rest, system: { ...(rest.system ?? {}), changes: toTypedChanges(changes) } };
  }
  const d = out.duration;
  if (d && (d.rounds || d.seconds || d.turns) && d.value === undefined) {
    const { rounds, seconds, turns, ...restD } = d;
    out = { ...out, duration: rounds ? { ...restD, value: rounds, units: "rounds" }
      : turns ? { ...restD, value: turns, units: "turns" } : { ...restD, value: seconds, units: "seconds" } };
  }
  return out;
}

/** Update data that replaces an effect's changes. */
function fxChanges(changes) {
  return fxV14() ? { "system.changes": toTypedChanges(changes) } : { changes };
}

/** Convert every embedded effect of an item (compendium import). */
function fxItem(doc) {
  if (!fxV14() || !Array.isArray(doc?.effects)) return doc;
  return { ...doc, effects: doc.effects.map((e) => fxData(e)) };
}

/* -------------------------------------------- */
/*  Effects helpers                              */
/* -------------------------------------------- */

function kindEffect(actor, kind) {
  return actor.effects.find((e) => e.flags?.jjk5e?.kind === kind);
}

/** Create / update / delete (data = null) the module effect of the given kind. */
async function setKindEffect(actor, kind, data) {
  const existing = kindEffect(actor, kind);
  if (!data) {
    if (existing) await safeDelete(existing);
    return null;
  }
  data = fxData(foundry.utils.mergeObject(data, { flags: { jjk5e: { kind } } }, { inplace: false }));
  if (existing) return existing.update(data);
  const created = await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  return created?.[0] ?? null;
}

const hasKind = (actor, kind) => !!actor?.effects?.some((e) => e.flags?.jjk5e?.kind === kind && liveWard(e));
const domainOpen = (actor) => !!actor?.effects?.some((e) => (e.flags?.jjk5e?.kind === "domain" || e.flags?.jjk5e?.domainOpen) && liveWard(e));
const inBurnout = (actor) => !!actor?.effects?.some((e) => (e.flags?.jjk5e?.kind === "burnout" || e.flags?.jjk5e?.burnout) && liveWard(e));
const zoneEffect = (actor) => actor?.effects?.find((e) => e.flags?.jjk5e?.kind === "zone" || e.flags?.jjk5e?.zone);

/* -------------------------------------------- */
/*  Activity hooks (CE, burnout, sure-hit)       */
/* -------------------------------------------- */

const RO_ROWS = [
  "", "-1 Output", "-2 Output, Die Tier (-1)", "-3 Output, 8 Max", "-4 Output, Die Tier (-2)",
  "-5 Output, AP (75%)", "-6 Output, 6 Max, Die Tier (-3)", "-7 Output, DR (50%)", "-8 Output, AP (50%)",
  "-9 Output, 3 Max, Die Tier (-4)"
];

const actorOutput = actor => reducedOutputLimits(actor?.getFlag?.(MODULE_ID, "reducedOutput"));
function outputStatus(actor) {
  const { level, max, tiers, distance, duration } = actorOutput(actor);
  return level ? t("Output.Summary", { level, max: max ?? "—", tiers, distance: 100 * distance, duration: 100 * duration }) : "";
}
/** Raw cursed energy (not a technique): the whole item, or only the listed activities (Cursed Strike on a weapon). */
const isRawCE = (item, activityId) => !!(item?.flags?.jjk5e?.rawCE || (activityId && (item?.flags?.jjk5e?.rawCEActivities ?? []).includes(activityId)));
const outputActivity = activity => !!(activity?.item?.flags?.jjk5e?.technique || isRawCE(activity?.item, activity?.id) ||
  Number(activity?.item?.flags?.jjk5e?.ceCosts?.[activity.id]) > 0 ||
  Number(activity?.item?.flags?.jjk5e?.ceSteps?.[activity.id]) > 0);

function outputNumber(formula, actor) {
  if (formula === "" || formula == null) return NaN;
  if (Number.isFinite(Number(formula))) return Number(formula);
  try { return Number(dnd5e.utils.simplifyBonus(formula, actor.getRollData())); }
  catch { return NaN; }
}

function outputScalingLimit(actor, activity, output) {
  const flags = activity?.item?.flags?.jjk5e;
  const step = Number(flags?.ceSteps?.[activity.id]) || 0;
  if (!(step > 0) || activity?.consumption?.scaling?.allowed === false) return null;
  // The use dialog receives a clone with the reduced cap. Validate against the unchanged actor item.
  const original = ceFromItem(actor, activity.item.id, activity.id) ?? activity;
  const raw = original.consumption?.scaling?.max;
  let maximum = outputNumber(raw, actor);
  if (!Number.isFinite(maximum)) return null;
  if (String(raw).includes("@")) maximum -= Math.ceil(output.level / step);
  if (output.max !== null) {
    const base = Number(flags?.ceCosts?.[activity.id]) || 0;
    maximum = Math.min(maximum, Math.floor((output.max - base) / step));
  }
  return Math.max(0, Math.floor(maximum));
}

function maximumActivityCost(actor, activity) {
  const item = activity?.item, flags = item?.flags?.jjk5e;
  if (!flags?.technique || flags.rawCE || flags.domainActivity === activity.id || isQuickRecovery(activity)) return null;
  const output = actorOutput(actor);
  const base = Number(flags.ceCosts?.[activity.id]) || 0;
  const step = Number(flags.ceSteps?.[activity.id]) || 0;
  const scaling = step ? outputScalingLimit(actor, activity, output) : 0;
  if (scaling === null) return null;
  const cost = base + step * scaling;
  const summon = activity.type === "summon";
  return cost >= (summon ? 3 : 5) && (output.max === null || cost <= output.max) ? { cost, scaling, summon } : null;
}

function maximumModeFor(activity, usage) {
  const data = usage?.jjk5eMaximum;
  return data && data.itemId === activity?.item?.id && data.activityId === activity?.id ? data.benefit : null;
}

const MAXIMUM_NATIVE_BENEFITS = ["range", "duration", "damage", "attack", "size", "hp", "summonAttack"];
const MAXIMUM_SUMMON_BENEFITS = ["size", "hp", "summonAttack"];

function maximumActivityPlan(actor, activity, usage) {
  const benefit = maximumModeFor(activity, usage);
  if (!MAXIMUM_NATIVE_BENEFITS.includes(benefit) || !actor || !setting("autoSpendCE") ||
      !(Number(actor.system.abilities?.[ceAbility(actor)]?.value) >= 20)) return null;
  const highest = maximumActivityCost(actor, activity);
  if (!highest || highest.summon !== MAXIMUM_SUMMON_BENEFITS.includes(benefit) ||
      highest.scaling !== Number(usage.scaling ?? 0)) return null;
  const original = ceFromItem(actor, activity.item.id, activity.id) ?? activity;
  const output = actorOutput(actor);
  const units = original.duration?.units;
  const unitRounds = { round: 1, minute: 10, hour: 600, day: 14400 }[units];
  const originalRounds = outputNumber(original.duration?.value, actor) * unitRounds;
  const rounds = originalRounds > 0 ? Math.max(1, originalRounds * output.duration) : 0;
  if (benefit === "duration" && !rounds) return null;
  const feet = outputNumber(original.range?.value, actor);
  if (benefit === "range" && (original.range?.units !== "ft" || !(feet > 0))) return null;
  if (benefit === "damage" && (original.type === "heal" || !original.damage?.parts?.length)) return null;
  const dc = Number(original.save?.dc?.value);
  if (benefit === "attack" && !original.attack && !(dc > 0)) return null;
  const halfProf = Math.max(0, Math.ceil((Number(actor.system?.attributes?.prof) || 0) / 2));
  const cast = { benefit, actorUuid: actor.uuid, itemId: activity.item.id, activityId: activity.id, halfProf,
    dc: benefit === "attack" && dc > 0 ? dc + halfProf : null };
  const changes = {};
  let total;
  if (benefit === "range") {
    const amplified = feet + Math.ceil(feet / 10) * 5;
    total = output.distance < 1 ? reducedDistance(amplified, output.distance) : amplified;
    outputActivityField(changes, "range", original.range, { value: String(total) });
  } else if (benefit === "duration") {
    total = Math.max(1, (originalRounds + Math.ceil(originalRounds / 2)) * output.duration);
    outputActivityField(changes, "duration", original.duration, { value: String(total), units: "round" });
  } else {
    changes[`flags.${MODULE_ID}.maximumCast`] = cast;
    if (cast.dc !== null) {
      const bonus = outputNumber(original.save.dc.bonus, actor) || 0;
      changes["save.dc.calculation"] = "";
      changes["save.dc.formula"] = String(cast.dc - bonus);
    }
  }
  return { changes, extra: Math.ceil(highest.cost / 2) + 2 * output.level, ro: output.level,
    cast: ["range", "duration"].includes(benefit) ? null : cast,
    choice: { name: `${activity.item.name} · ${activity.name ?? activity.id}`, rounds: benefit === "duration" ? total : rounds,
      result: t(`Output.NativeResult.${cast.dc !== null ? "saveDC" : benefit}`, { total, dc: cast.dc ?? halfProf }) } };
}

function matchesMaximumCast(cast, activity) {
  return !!cast && cast.actorUuid === (activity?.actor ?? activity?.item?.actor)?.uuid &&
    cast.itemId === activity?.item?.id && cast.activityId === activity?.id;
}

function maximumCastForRoll(config, message) {
  const id = message?.data?.system?.origin ??
    config?.event?.target?.closest?.("[data-message-id]")?.dataset?.messageId;
  const origin = id ? game.messages?.get?.(id) : null;
  const activity = config?.subject;
  const cast = origin?.getFlag?.(MODULE_ID, "maximumCast") ?? activity?.flags?.jjk5e?.maximumCast;
  return matchesMaximumCast(cast, activity) ? { cast, origin } : null;
}

function maximumNativeAttack(config, message) {
  const activity = config?.subject;
  const cast = maximumCastForRoll(config, message)?.cast;
  if (cast?.benefit !== "attack") return;
  const ordinary = activity.getAttackData?.({ ability: config.ability, ammunition: config.ammunition, attackMode: config.attackMode });
  const numeric = (ordinary?.parts ?? []).reduce((bonus, part) => {
    try {
      const roll = new Roll(String(part), ordinary.data);
      if (roll.isDeterministic === false) return bonus;
      const value = Number(dnd5e.utils.simplifyBonus(String(part), ordinary.data));
      return Number.isFinite(value) ? bonus + value : bonus;
    } catch { return bonus; }
  }, 0);
  if (numeric > 0) addPart(config, String(Math.ceil(numeric / 2)));
}

const MAXIMUM_DAMAGE_ROLLS = new WeakSet();
function maximumDamagePart(config, message) {
  const loaded = maximumCastForRoll(config, message);
  if (loaded?.cast?.benefit !== "damage" || MAXIMUM_DAMAGE_ROLLS.has(config)) return;
  const id = loaded.origin?.id;
  if (id && game.messages?.some?.(card => card.getFlag?.(MODULE_ID, "maximumDamageOrigin") === id)) return;
  for (const roll of config.rolls ?? []) {
    const term = roll.parts?.[0];
    if (typeof term !== "string") continue;
    const amended = maximumDamageDice(term);
    if (amended === term) continue;
    roll.parts[0] = amended;
    MAXIMUM_DAMAGE_ROLLS.add(config);
    if (id && message?.data) foundry.utils.setProperty(message.data, `flags.${MODULE_ID}.maximumDamageOrigin`, id);
    break;
  }
}

function prepareMaximumSummon(activity, config) {
  const cast = activity?.flags?.jjk5e?.maximumCast;
  if (!matchesMaximumCast(cast, activity) || !MAXIMUM_SUMMON_BENEFITS.includes(cast.benefit)) return;
  const { actor, actorUpdates, tokenUpdates, placement } = config ?? {};
  if (!actor || !actorUpdates || !tokenUpdates) return;
  tokenUpdates.actorLink = false;
  if (cast.benefit === "hp") {
    const getHP = name => actorUpdates[`system.attributes.hp.${name}`] ??
      foundry.utils.getProperty(actorUpdates, `system.attributes.hp.${name}`) ?? actor.system?.attributes?.hp?.[name];
    const max = Number(getHP("max"));
    if (!(max > 0)) return;
    const extra = Math.ceil(max / 2);
    const hp = { max: max + extra, value: Math.min(max + extra, (Number(getHP("value")) || max) + extra) };
    for (const [name, value] of Object.entries(hp)) {
      const path = `system.attributes.hp.${name}`;
      delete actorUpdates[path];
      foundry.utils.setProperty(actorUpdates, path, value);
    }
    return;
  }
  if (cast.benefit === "size") {
    const order = ["tiny", "sm", "med", "lg", "huge", "grg"];
    const current = actorUpdates["system.traits.size"] ?? foundry.utils.getProperty(actorUpdates, "system.traits.size") ?? actor.system?.traits?.size;
    const index = order.indexOf(current);
    if (index >= 0 && index < order.length - 1) {
      const next = order[index + 1];
      delete actorUpdates["system.traits.size"];
      foundry.utils.setProperty(actorUpdates, "system.traits.size", next);
      const squares = Number(CONFIG.DND5E.actorSizes?.[next]?.token) || [0.5, 1, 1, 2, 3, 4][index + 1];
      tokenUpdates.width = squares;
      tokenUpdates.height = squares;
      if (placement) { placement.width = squares; placement.height = squares; }
    }
  }
  foundry.utils.setProperty(tokenUpdates, `flags.${MODULE_ID}.maximumSummon`,
    { attack: cast.benefit === "summonAttack" ? cast.halfProf : 0, necrotic: cast.benefit === "size" });
}

function maximumSummonDamage(config, actor) {
  if (config?.subject?.type !== "attack" || !actor?.token?.flags?.jjk5e?.maximumSummon?.necrotic) return;
  const main = config.rolls?.[0];
  const faces = /(?:^|[^\w.])\d*d(\d+)/i.exec(main?.parts?.[0] ?? "")?.[1];
  if (!faces) return;
  config.rolls.push({ ...main, parts: [`1d${faces}`],
    options: { ...main.options, type: "necrotic", types: ["necrotic"] } });
}

function outputDistance(actor, feet) {
  const factor = actorOutput(actor).distance;
  return factor < 1 ? reducedDistance(feet, factor) : feet;
}

function outputRounds(actor, rounds) {
  return Math.max(1, rounds * actorOutput(actor).duration);
}

function validReducedOutput(actor, activity, usage, silent = false) {
  const output = actorOutput(actor);
  if (!output.level || !outputActivity(activity)) return true;
  const flags = activity.item.flags.jjk5e;
  const scaling = Number(usage?.scaling ?? 0);
  const base = Number(flags.ceCosts?.[activity.id]) || 0;
  const step = Number(flags.ceSteps?.[activity.id]) || 0;
  const cost = base + step * scaling;
  if (output.max !== null && cost > output.max) {
    if (!silent) ui.notifications.warn(t("Notify.ROMax", { cost, max: output.max, level: output.level }));
    return false;
  }
  const limit = outputScalingLimit(actor, activity, output);
  if (limit === null || scaling <= limit) return true;
  if (!silent) ui.notifications.warn(t("Output.ScalingLimit", { limit }));
  return false;
}

function outputActivityField(changes, key, data, values) {
  if (data.canOverride && !data.override) {
    changes[key] = { ...data, ...values, override: true };
    return;
  }
  for (const [name, value] of Object.entries(values)) changes[`${key}.${name}`] = value;
}

/** Preserve updates through native scaling, which prepares the temporary item again. */
function updateOutputActivity(actor, activity, changes) {
  if (!Object.keys(changes).length) return;
  activity.updateSource(changes);
  const item = activity.item;
  const embedded = actor.items?.get?.(item?.id);
  if (item?.updateSource && embedded && embedded !== item) {
    const source = Object.fromEntries(Object.entries(changes).map(([key, value]) => [`system.activities.${activity.id}.${key}`, value]));
    item.updateSource(source);
  }
}

/** D&D5e gives preUseActivity a temporary copy. Never update the embedded item. */
function prepareReducedOutput(actor, activity, maximumChanges) {
  const output = actorOutput(actor);
  if (!outputActivity(activity) || !activity.updateSource) return;
  if (!output.level) {
    if (maximumChanges) updateOutputActivity(actor, activity, maximumChanges);
    return;
  }
  const changes = { ...maximumChanges };
  const limit = outputScalingLimit(actor, activity, output);
  if (limit !== null) changes["consumption.scaling.max"] = String(limit);
  const range = activity.range;
  const template = activity.target?.template;
  if (output.distance < 1) {
    const reach = outputNumber(range?.value, actor);
    if (!changes.range && !changes["range.value"] && range?.units === "ft" && reach > 0)
      outputActivityField(changes, "range", range, { value: String(reducedDistance(reach, output.distance)) });
    const size = outputNumber(template?.size, actor);
    if (template?.units === "ft" && size > 0 && ["radius", "sphere", "cylinder"].includes(template.type)) {
      const value = String(reducedDistance(size, output.distance));
      if (activity.target.canOverride && !activity.target.override)
        outputActivityField(changes, "target", activity.target, { template: { ...template, size: value } });
      else changes["target.template.size"] = value;
    }
  }
  if (!changes.duration && !changes["duration.value"]) {
    const duration = reducedDuration(outputNumber(activity.duration?.value, actor), activity.duration?.units, output.duration);
    if (duration) outputActivityField(changes, "duration", activity.duration, { ...duration, value: String(duration.value) });
  }
  updateOutputActivity(actor, activity, changes);
}

/** Full-Turn Action: an activity whose activation condition says "Full turn" (e.g. Domain Expansion). */
// Source-audited exceptions in bundled techniques where activation metadata omitted Full Turn/Free Action.
// IDs survive UI localization; require JJK provenance so unrelated D&D activities are untouched.
const JJK_FULL_TURN_IDS=new Set(["lwDPiKBBO4ZbmZfr","8vWFnEg9QnfiwtPh","DqujXlB0omasjWGo","hEA4OYlwEM5hHr1X","By1iifz3o9klqhw7","yn7JrUsDc5H8JdGr","PWy7ySyZWFTbBLUl","3OANy2KyMvwhz2io","BWeIMjTm6woMQob1","y5TidkWt2wHekPJS","886Pnz5kN0SnYAWF"]);
const JJK_FREE_ACTION_IDS=new Set(["tOmjfZVwLHC54lbH","ouA0eQeNTPbAg5Zb","NoFMZTpqmPsDl0T9","T9ncbeSRuf9g99Ja","fGNq4PZAPtSUfT4N","11e01xD5dgvWWq2W","UFgrZvfA5S0POj5u"]);
const isFullTurn = activity => (activity?.activation?.type==="special" && /^full[ -]turn/i.test(activity.activation.condition??"")) ||
  (!!activity?.item?.flags?.jjk5e && JJK_FULL_TURN_IDS.has(activity.id));
// Only on the actor's own turn: a domain used as a clash reaction on another turn is not a full-turn action.
const ownTurn = (actor) => !!game.combat?.started && !!actor && game.combat.combatant?.actor?.uuid === actor.uuid;
// Local turn ledger, complementary to Midi's native action/bonus tracking.
// Only explicit JJK free actions are counted; ordinary object interactions are separate.
const ACTION_TURNS=new Map();
const COMBAT_REACTIONS = new Map();
const RESOLVED_ACTIVITY_USES = new WeakMap();

function claimActivityResult(activity, usage, results) {
  const identity = results?.message ?? results ?? usage;
  if (!identity || typeof identity !== "object") return true;
  let activities = RESOLVED_ACTIVITY_USES.get(identity);
  if (!activities) RESOLVED_ACTIVITY_USES.set(identity, activities = new Set());
  const key = ceUsageKey(activity);
  if (activities.has(key)) return false;
  activities.add(key);
  return true;
}

function reactionCycle(actor) {
  const combat = game.combat;
  if (!combat?.started || !actor) return null;
  const index = combat.turns?.findIndex(c => c.actor?.uuid === actor.uuid) ?? -1;
  if (index < 0) return null;
  return combat.round - (combat.turn < index ? 1 : 0);
}
function reactionSpent(actor, { recheck = false } = {}) {
  const cycle = reactionCycle(actor);
  const local = cycle !== null && COMBAT_REACTIONS.get(game.combat.id)?.get(actor.uuid) === cycle;
  return local || (!recheck && !!globalThis.MidiQOL?.hasUsedReaction?.(actor));
}
function recordReaction(actor) {
  const cycle = reactionCycle(actor);
  if (cycle === null) return;
  let reactions = COMBAT_REACTIONS.get(game.combat.id);
  if (!reactions) COMBAT_REACTIONS.set(game.combat.id, reactions = new Map());
  reactions.set(actor.uuid, cycle);
}
function attackReplacement(activity) {
  return activity?.id === "vvg0y1Ga9QXl6bXU" && activity.item?.flags?.jjk5e?.reversal === true;
}
function usesAttackSlot(activity) {
  return attackReplacement(activity) || (activity?.type === "attack" && activity.activation?.type === "action" &&
    ["weapon", "unarmed"].includes(activity.attack?.type?.classification));
}
function activityReaction(actor, activity) {
  return String(activity?.activation?.type ?? "").startsWith("reaction") || isClaimedDomainReaction(actor, activity);
}
function techniqueIncapacitated(actor) {
  return ["incapacitated", "unconscious", "stunned", "paralyzed", "petrified", "dead"].some(status => actor?.statuses?.has(status));
}

function actionTurn(actor){
  if(!ownTurn(actor))return null;
  const c=game.combat, key=[c.id,c.round,c.turn,c.combatant.id].join(":");
  let state=ACTION_TURNS.get(c.id);
  if(state?.key!==key){state={key,action:false,bonus:false,free:false,moved:false,full:false,lockMovement:false,attacks:0};ACTION_TURNS.set(c.id,state);}
  return state;
}
function unlimitedDomainSwap(activity) {
  const flags = activity?.item?.flags?.jjk5e;
  return flags?.technique === "Boogie Woogie" && !!flags.domainActivity &&
    flags.domainActivity !== activity.id && !!flags.tokenSwap?.[activity.id];
}
function isJJKFree(activity){
  if(!activity?.item?.flags?.jjk5e)return false;
  const a=activity.activation;
  return unlimitedDomainSwap(activity) || JJK_FREE_ACTION_IDS.has(activity.id) || a?.type==="free" || (a?.type==="special" && /^free[ -]action(?:$|[\s(:])/i.test(a.condition??""));
}
function lesserFullTurn(activity){
  // Only explicit exceptions; don't infer from a generic "special" activation.
  const text=String(activity?.activation?.condition??"");
  return /(?:no movement|without movement|action\s*\+\s*bonus action\s*only)/i.test(text);
}
function fullTurnSpent(actor,activity){
  const state=actionTurn(actor);
  if(state && (state.action||state.bonus||state.full||(!lesserFullTurn(activity)&&state.moved)))return true;
  const midi=globalThis.MidiQOL;
  try{return !!(midi?.hasUsedAction?.(actor)||midi?.hasUsedBonusAction?.(actor));}catch{return false;}
}
async function spendFullTurn(actor,activity){
  const state=actionTurn(actor);
  if(!state)return;
  state.action=true;state.bonus=true;state.full=true;
  if(!lesserFullTurn(activity)){state.moved=true;state.lockMovement=true;}
  const midi=globalThis.MidiQOL;
  try{await midi?.setActionUsed?.(actor);await midi?.setBonusActionUsed?.(actor);}catch(err){reportError("full turn",err);}
}
/**
 * Transactional CE applies only where its adapter actually wraps the activity type's consume().
 * Without libWrapper (or with a dnd5e that renamed consume), uses fall back to ordinary CE spending
 * instead of being silently cancelled, which used to stop domains from opening.
 */
function ceTransactional(activity){
  if(!ceAuthorityEnabled()||!setting("autoSpendCE")||!managedCE(activity)) return false;
  return CE_ADAPTER_TARGETS.has(`CONFIG.DND5E.activityTypes.${activity?.type}.documentClass.prototype.consume`);
}
function recordTurnActivity(activity, usage) {
  const actor = activity?.actor ?? activity?.item?.actor;
  if (usage?.consume?.action === false && !attackReplacement(activity) && !isClaimedDomainReaction(actor, activity)) return;
  if (activityReaction(actor, activity)) {
    recordReaction(actor);
    if (isClaimedDomainReaction(actor, activity) && !globalThis.MidiQOL?.hasUsedReaction?.(actor)) {
      Promise.resolve(globalThis.MidiQOL?.setReactionUsed?.(actor)).catch(err => reportError("domain reaction", err));
    }
    return;
  }
  const state = actionTurn(actor);
  if (!state) return;
  if (isJJKFree(activity) && !unlimitedDomainSwap(activity)) state.free = true;
  if (usesAttackSlot(activity)) {
    state.action = true;
    state.attacks++;
  } else if (!isFullTurn(activity) && activity.activation?.type === "action") {
    // Splurge: several receipts with one action, so remember what spent the action.
    if (!state.action) state.actionBy = isRecreation(activity) ? "recreation" : "other";
    if (isRecreation(activity)) state.receipts = (state.receipts || 0) + 1;
    state.action = true;
  }
  if (activity.activation?.type === "bonus") state.bonus = true;
}
/** Contractual Recreation's own receipts (Recreation item). */
function isRecreation(activity) {
  return activity?.item?.flags?.jjk5e?.technique === "Contractual Recreation" && baseName(activity.item) === "Recreation";
}
function isClaimedDomainReaction(actor,activity){
  if (!activity?.id || activity.item?.flags?.jjk5e?.domainActivity !== activity.id) return false;
  const claim=actor?.getFlag(MODULE_ID,"domainReactionClaim");
  return !!claim?.id && Number(claim.expires)>nowMs();
}
function reversalRequirements(actor, item) {
  return item.flags.jjk5e.gmGranted === true || (!reversalPrerequisite(actor) &&
    characterLevel(actor) >= (Number(item.flags.jjk5e.reversalLevel) || 1));
}
function reversalFollowUpAllowed(actor, activity) {
  if (!activity?.item?.flags?.jjk5e?.reversal) return true;
  if (activity.id === "HYyYEzjQxtbFtOSu") {
    return !!actor?.effects?.some(effect => effectOriginUuid(effect) === activity.item.uuid &&
      (effect.system?.type === "concentrating" || effect.statuses?.has?.("concentrating")) && liveWard(effect));
  }
  if (["vvg0y1Ga9QXl6bXU", "nFOeof9kzI5eiJoZ"].includes(activity.id)) {
    const sunnyDay = actor?.items?.find(item => item.flags?.jjk5e?.reversal && baseName(item) === "Sunny Day");
    return !!sunnyDay && !!actor.effects?.some(effect => liveWard(effect) &&
      [sunnyDay.uuid, sunnyDay.uuid + ".Activity.OM31HL66a1JtFZY2"].includes(effectOriginUuid(effect)) &&
      (effect.flags?.jjk5e?.kind === "sunnyDaySource" || baseName(effect) === "Sunny Day"));
  }
  return true;
}
function goldenWeekBlocks(actor, activity) {
  return activity?.id === "kZc1uthKYagtyfvi" && activity.item?.flags?.jjk5e?.technique === "Golden Hour" &&
    !!actor?.effects?.some(effect => effect.flags?.jjk5e?.spellBuffActivity === "egehxj5u7W8TYE5K" && liveWard(effect));
}
function actionGate(actor,activity,{recheck=false}={}){
  const state=actionTurn(actor);
  const flags = activity?.item?.flags?.jjk5e;
  if (flags?.technique && (techniqueIncapacitated(actor) || inBurnout(actor) || hasKind(actor, "domainAmplification"))) return false;
  if (flags?.technique === "Mythical Beast Amber" && !amberUseAllowed(actor, activity)) return false;
  if (actor?.type === "character" && flags?.reversal && !reversalRequirements(actor, activity.item)) return false;
  if (!reversalFollowUpAllowed(actor, activity) || goldenWeekBlocks(actor, activity)) return false;
  if (game.combat?.started && (flags?.technique || isDamageReaction(activity)) && activityReaction(actor, activity)) {
    return !reactionSpent(actor, { recheck });
  }
  if (game.combat?.started && flags?.technique) {
    if (attackReplacement(activity) || (!midiActive() && state && !isFullTurn(activity))) {
      if (attackReplacement(activity)) return !!state && !state.full &&
        ((!state.action && !globalThis.MidiQOL?.hasUsedAction?.(actor)) ||
          (state.attacks > 0 && state.attacks < 1 + extraAttacks(actor)));
      if (activity.activation?.type === "bonus" && state.bonus) return false;
      if (activity.activation?.type === "action" && state.action &&
          (!usesAttackSlot(activity) || !state.attacks || state.attacks >= 1 + extraAttacks(actor)) &&
          !(isRecreation(activity) && splurgeAllows({ actionBy: state.actionBy, uses: state.receipts },
            actor?.system?.attributes?.prof, actor?.items?.some?.((i) => baseName(i) === "Splurge")))) return false;
    }
  }
  if(activity?.item?.flags?.jjk5e?.optAction&&!optOn("additionalActions"))return false;
  if(isJJKFree(activity)&&game.combat?.started&&(!state||(state.free && !unlimitedDomainSwap(activity))))return false;
  if(isFullTurn(activity)&&game.combat?.started&&!isClaimedDomainReaction(actor,activity)&&(!state||(recheck?(state.action||state.bonus||state.full||(!lesserFullTurn(activity)&&state.moved)):fullTurnSpent(actor,activity))))return false;
  if(state?.full&&["action","bonus"].includes(activity.activation?.type))return false;
  return true;
}

/** Read-only UI view of existing action economy; no duplicate action ledger. */
function combatInteractionState(actor) {
  if (!actor?.isOwner) return null;
  const state = actionTurn(actor), active = !!game.combat?.started;
  const midi = globalThis.MidiQOL;
  const used = method => {
    try { const value = midi?.[method]?.(actor); return typeof value === "boolean" ? value : null; }
    catch { return null; }
  };
  const pool = findPool(actor);
  return { active, ownTurn: !!state, round: active ? game.combat.round : null,
    action: state?.action || state?.full ? true : used("hasUsedAction"),
    bonus: state?.bonus || state?.full ? true : used("hasUsedBonusAction"),
    reaction: active ? reactionSpent(actor) : used("hasUsedReaction"), free: state ? !!state.free : null,
    moved: state ? !!state.moved : null, full: state ? !!state.full : null,
    lockMovement: state ? !!state.lockMovement : null,
    ce: pool ? {value:poolValue(pool),max:poolMax(pool),pending:cePending(pool)} : null };
}
function combatInteractionActivity(actor, activity) {
  if (!actor?.isOwner || !activity || activity.item?.actor?.uuid !== actor.uuid) return null;
  const type = activity.activation?.type ?? "";
  const domain = activity.item.flags?.jjk5e?.domainActivity === activity.id;
  const kind = isFullTurn(activity) ? "full" : isJJKFree(activity) ? "free" :
    type === "action" ? "action" : type === "bonus" ? "bonus" :
    String(type).startsWith("reaction") ? "reaction" : "other";
  const energy = activityEnergyProfile(actor, activity);
  const cost = managedCE(activity) ? energy.cost : null;
  const distance = swapRange(actor, activity);
  const range = distance == null ? "" : [distance, activity.range?.units].filter(Boolean).join(" ");
  const secondaryDomain = activity.item.flags?.jjk5e?.domainActivity && !domain;
  return {kind, domain, cost, energy: energy.energy, range, variable:!!activity.item.flags?.jjk5e?.ceSteps?.[activity.id],
    allowed:!energy.blocked && actionGate(actor,activity) && (!secondaryDomain || canUseDomainActivity(actor,activity)), direct: !domain && ["action","bonus","full","free"].includes(kind)};
}

async function startSunnyDay(actor, activity) {
  if (!actor?.isOwner || activity.id !== "OM31HL66a1JtFZY2" || activity.item?.flags?.jjk5e?.reversal !== true) return;
  const existing = actor.effects.filter(effect => effect.flags?.jjk5e?.kind === "sunnyDaySource");
  const [source] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({
    name: activity.item.name, img: activity.item.img, origin: activity.item.uuid,
    duration: { seconds: 120 }, flags: { jjk5e: { kind: "sunnyDaySource" } }
  })]);
  if (source) for (const effect of existing) await safeDelete(effect);
}

const DAMAGE_REACTION_QUERY = `${MODULE_ID}.damageReaction`;
const DAMAGE_REACTION_IDS = new Map([
  ["xn3NjuJcSAg2sDW9", "Reverse Cursed Technique (Healing Pool)"],
  ["t3YJUoKTfGDcA66x", "Increased Affinity"],
  ["sZQ9cxbXdyslRPl6", "Soul Alteration"]
]);
const damageReactionHits = new WeakMap();
const damageReactionPrompts = new Set();

function isDamageReaction(activity) {
  return String(activity?.activation?.type ?? "").startsWith("reaction") &&
    DAMAGE_REACTION_IDS.get(activity.id) === baseName(activity.item);
}

function availableDamageReactions(actor) {
  const hp = actor?.system?.attributes?.hp;
  if (!actor?.isOwner || !(Number(hp?.value) > 0) || Number(hp.value) >= Number(hp.max) + (Number(hp.tempmax) || 0) ||
      techniqueIncapacitated(actor) || reactionSpent(actor) || healingProhibited(actor) || cePending(findPool(actor))) return [];
  return [...actor.items].flatMap(item => [...(item.system?.activities?.values?.() ?? Object.values(item.system?.activities ?? {}))]
    .filter(activity => {
      if (!isDamageReaction(activity) || activity.canUse === false || activity.isHidden || typeof activity.use !== "function") return false;
      if (activity.id === "xn3NjuJcSAg2sDW9" && poolValue(item) < 10) return false;
      if (activity.id === "sZQ9cxbXdyslRPl6" && characterLevel(actor) < 11) return false;
      return actionGate(actor, activity) && validActivityCE(actor, activity, {}, { silent: true, checkPool: setting("autoSpendCE") });
    }));
}

function reactionTurnKey() {
  const combat = game.combat;
  return combat?.started ? `${combat.id}:${combat.round}:${combat.turn}` : null;
}

function captureDamageReaction(actor, amount, updates, options) {
  if (!actor?.uuid || !(amount > 0) || !updates || !options || options.midiUndo) return;
  const hp = actor.system?.attributes?.hp;
  const before = { value: Number(hp?.value) || 0, temp: Number(hp?.temp) || 0 };
  const lost = ["value", "temp"].some(field => {
    const key = `system.attributes.hp.${field}`;
    return Number(updates[key] ?? foundry.utils.getProperty(updates, key)) < before[field];
  });
  if (!lost) return;
  let hits = damageReactionHits.get(options);
  if (!hits) damageReactionHits.set(options, hits = new Map());
  hits.set(actor.uuid, before);
}

async function dispatchDamageReaction(actor, amount, options) {
  if (!(amount > 0) || !options || options.midiUndo) return;
  const hits = damageReactionHits.get(options);
  const hit = hits?.get(actor?.uuid);
  if (!hit) return;
  hits.delete(actor.uuid);
  const hp = actor.system?.attributes?.hp;
  if (!hp) return;
  const damage = Math.max(0, hit.value - Number(hp.value)) + Math.max(0, hit.temp - (Number(hp.temp) || 0));
  if (!(damage > 0)) return;
  const recipient = deciders(actor)[0];
  if (!recipient) return;
  const offer = { actorUuid: actor.uuid, damage, turn: reactionTurnKey(), expires: Date.now() + 30000 };
  if (recipient === game.user.id) return showDamageReaction(offer, { user: game.user });
  const user = game.users.get(recipient);
  if (user?.query) await user.query(DAMAGE_REACTION_QUERY, offer);
}

async function showDamageReaction(offer, { user } = {}) {
  if (!user?.active || !offer?.actorUuid || !Number.isFinite(offer.damage) || offer.damage <= 0 ||
      !Number.isFinite(offer.expires) || offer.expires <= Date.now() || offer.expires > Date.now() + 35000) return false;
  const actor = await fromUuid(offer.actorUuid).catch(() => null);
  if (actor?.documentName !== "Actor" || (!user.isGM && !actor.testUserPermission?.(user, "OWNER")) ||
      deciders(actor)[0] !== game.user.id || reactionTurnKey() !== offer.turn || damageReactionPrompts.has(actor.uuid)) return false;
  const choices = availableDamageReactions(actor);
  if (!choices.length) return false;
  damageReactionPrompts.add(actor.uuid);
  let timeout;
  try {
    const options = choices.map((activity, index) => `<option value="${index}">${esc(activity.item.name)} — ${esc(activity.name)}</option>`).join("");
    const choice = await foundry.applications.api.DialogV2.wait({
      classes: ["jjk5e-ui", "jjk5e-dialog"],
      window: { resizable: true, title: t("ReactionPrompt.Title") },
      content: `<p>${t("ReactionPrompt.Damage", { name: esc(actor.name), amount: offer.damage })}</p><label>${t("ReactionPrompt.Choose")}<select name="activity">${options}</select></label>`,
      rejectClose: false,
      render: (_event, dialog) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => dialog.close().catch(err => reportError("close damage reaction", err)),
          Math.max(0, offer.expires - Date.now()));
      },
      buttons: [
        { action: "use", label: t("ReactionPrompt.Use"), callback: (_event, button) => button.form.elements.activity.value },
        { action: "skip", label: t("ReactionPrompt.Skip"), default: true }
      ]
    });
    if (choice == null || choice === "skip") return false;
    if (Date.now() >= offer.expires || reactionTurnKey() !== offer.turn) {
      ui.notifications.info(t("ReactionPrompt.Expired"));
      return false;
    }
    const selected = choices[Number(choice)];
    if (!selected) return false;
    const owner = liveActor(actor);
    const current = availableDamageReactions(owner)
      .find(activity => activity.id === selected.id && activity.item.id === selected.item.id);
    if (!current) return false;
    // Keep older copies of the healing activity on their own target in Midi-QOL.
    const token = midiActive() ? owner.token ?? owner.getActiveTokens?.(false, true)?.[0] : null;
    const config = token ? { midiOptions: { targetsToUse: new Set([token]), workflowOptions: { targetConfirmation: "none" } } } : {};
    return await current.use(config, { configure: true }, {});
  } finally {
    clearTimeout(timeout);
    damageReactionPrompts.delete(actor.uuid);
  }
}

function filterMidiDamageReactions(activities, _options, _trigger, references) {
  if (!Array.isArray(activities) || !Array.isArray(references)) return;
  const delegated = new Set();
  for (let index = activities.length - 1; index >= 0; index--) {
    const activity = activities[index];
    if (!isDamageReaction(activity)) continue;
    if (activity.uuid) delegated.add(activity.uuid);
    activities.splice(index, 1);
  }
  for (let index = references.length - 1; index >= 0; index--) {
    if (delegated.has(references[index]?.uuid ?? references[index])) references.splice(index, 1);
  }
}

const AREA_CLEANUP_QUERY = `${MODULE_ID}.areaCleanup`;
const pendingAreaCleanup = new Set();
const AREA_ROLL_TYPES = new Set(["save", "damage", "attack", "heal"]);
// These activities have an instant roll, but their area can still matter after that roll.
const LINGERING_AREA_ROLLS = new Set([
  "57bREGK9GUPPD9x7", "FTfDx7P9383cnbMR", // Spiderweb, Typhoon
  "2UD59HgF24X60TJX", "lKkrGWN2fudFZv1s", // Areal Transmute: Slippery, Army of the Dictator
  "G3dpZLmajvGLLBkj", "HYyYEzjQxtbFtOSu", "iekatqZz8ODvkP4j", // Collapse, Dark Vortex, Excavation
  "9cSExV3daZJ4NcQJ", "Was3HiWmu550Xw12", "OWtsChYdrAVIgdA7", // Flash Flood, Gravity System, Impasto Canvas
  "uQNUvgLUnErucYho", "8ixahN2Y5m7p7wWo", "5rKgXD7CCIyON09Q", // Mantles, Mass Disintegration
  "Tw4vEm0vEsWaLLmv", "4LA53X4gsUOzmo1s", "cdUZnJ88N5QDCwP8", // Tsunami, Piercing Blood, Pseudo-Domain
  "UvaaphKlwkGp9O6f", "nFOeof9kzI5eiJoZ" // Recreation: Structure, Sunny Day
]);

function instantAreaRoll(activity) {
  const item = activity?.item;
  const flags = item?.flags?.jjk5e;
  return !!(flags && activity.uuid && activity.target?.template?.type && AREA_ROLL_TYPES.has(activity.type) &&
    activity.duration?.units === "inst" && !activity.duration.concentration && !activity.regionBehavior?.enabled &&
    !activity.applicableBehaviors?.length && !activity.applicableBehaviors?.size &&
    !flags.domainActivity && !flags.keepAreaTemplate && !LINGERING_AREA_ROLLS.has(activity.id));
}

function matchesAreaPlacement(doc, activity, cardUuid) {
  if (!["Region", "MeasuredTemplate"].includes(doc?.documentName) || doc.parent?.documentName !== "Scene" ||
      (doc.behaviors?.size ?? doc.behaviors?.length ?? 0) > 0 || doc.flags?.jjk5e?.domain ||
      doc.flags?.jjk5e?.barrier || doc.flags?.jjk5e?.keepAreaTemplate) return false;
  const dnd = doc.flags?.dnd5e;
  const midi = doc.flags?.["midi-qol"];
  if (midi?.itemCardUuid && midi.itemCardUuid !== cardUuid) return false;
  if (dnd?.activity) return dnd.activity === activity.uuid;
  if (dnd?.origin === activity.uuid) return true;
  return doc.documentName === "MeasuredTemplate" && (dnd?.origin === activity.item.uuid || dnd?.item === activity.item.uuid);
}

async function removeInstantAreaForPlayer({ uuid, activityUuid, cardUuid } = {}, { user } = {}) {
  if (!isActiveGM() || !user?.active || typeof uuid !== "string" || typeof activityUuid !== "string") return false;
  const [doc, activity] = await Promise.all([fromUuid(uuid), fromUuid(activityUuid)]);
  const actor = activity?.actor ?? activity?.item?.actor;
  if (!actor?.testUserPermission?.(user, "OWNER") || !instantAreaRoll(activity) ||
      !matchesAreaPlacement(doc, activity, cardUuid)) return false;
  await safeDelete(doc);
  return true;
}

function scheduleInstantAreaCleanup(activity, uuids, delay, cardUuid) {
  if (!instantAreaRoll(activity)) return;
  for (const uuid of new Set(uuids)) {
    if (!uuid || pendingAreaCleanup.has(uuid)) continue;
    pendingAreaCleanup.add(uuid);
    setTimeout(async () => {
      try {
        const doc = await fromUuid(uuid);
        if (!matchesAreaPlacement(doc, activity, cardUuid) || !instantAreaRoll(activity)) return;
        if (doc.canUserModify?.(game.user, "delete") !== false) await safeDelete(doc);
        else await game.users.activeGM?.query?.(AREA_CLEANUP_QUERY, { uuid, activityUuid: activity.uuid, cardUuid });
      } catch (err) {
        console.warn(`${MODULE_ID} | instant area cleanup`, err);
      } finally {
        pendingAreaCleanup.delete(uuid);
      }
    }, delay);
  }
}

function registerActivityHooks() {
  Hooks.on("dnd5e.preApplyDamage", captureDamageReaction);
  Hooks.on("dnd5e.applyDamage", (actor, amount, options) =>
    dispatchDamageReaction(actor, amount, options).catch(err => reportError("damage reaction", err)));
  Hooks.on("midi-qol.ReactionFilter", filterMidiDamageReactions);
  Hooks.on("dnd5e.postCreateUsageMessage", linkUsageCard);
  Hooks.on("dnd5e.preCreateUsageMessage", (activity, message) => {
    if (chaosActivity(activity) === "roll" && Array.isArray(message?.data?.system?.buttons)) {
      message.data.system.buttons = message.data.system.buttons.filter(button => button.action !== "rollFormula");
    }
  });
  Hooks.on("updateCombat", (combat, changes) => {
    if ("round" in changes || "turn" in changes) return tickRecurringChaos(combat).catch(err => reportError("recurring chaos", err));
  });
  // Native targeting has no workflow-complete hook. Allow time for manual rolls after placement.
  Hooks.on("dnd5e.postUseActivity", (activity, usage, results) => {
    if (!usage?.workflow && !results?.message?.flags?.["midi-qol"]) {
      scheduleInstantAreaCleanup(activity, (results?.templates ?? []).flat().map(doc => doc?.uuid), 20000);
    }
  });
  Hooks.on("deleteCombat", combat => {
    ACTION_TURNS.delete(combat.id);
    COMBAT_REACTIONS.delete(combat.id);
  });
  Hooks.on("preMoveToken",(token,movement)=>{
    const state=actionTurn(token.actor);
    // GM may adjudicate forced movement; only recorded cost-bearing player movement is blocked.
    if(!game.user.isGM&&state?.lockMovement&&movement?.recorded&&Number(movement.pending?.cost)>0){
      ui.notifications.warn(t("Notify.FullTurnUsed"));return false;
    }
  });
  Hooks.on("moveToken",(token,movement)=>{
    const state=actionTurn(token.actor);
    if(state&&movement?.recorded&&Number(movement.passed?.cost)>0)state.moved=true;
  });
  Hooks.on("dnd5e.preUseActivity", (activity, usageConfig, _dialog, messageConfig) => {
    // Activities unlocked at a character level. dnd5e's visibility.level reads the SPELL level for techniques, so
    // the module gates them itself (flags.jjk5e.activityLevel.<activityId> = level). NPCs have no level: no gate.
    const need = Number(activity.item?.flags?.jjk5e?.activityLevel?.[activity.id]) || 0;
    const have = Number((activity.actor ?? activity.item?.actor)?.system?.details?.level);
    if (need && Number.isFinite(have) && have > 0 && have < need) {
      ui.notifications.warn(t("Notify.ActivityLevel", { level: need }));
      return false;
    }
    const lacks = missingActivityFeature(activity.item?.flags?.jjk5e, activity.id,
      [...((activity.actor ?? activity.item?.actor)?.items ?? [])].map((i) => baseName(i)));
    if (lacks) {
      ui.notifications.warn(t("Notify.ActivityFeature", { name: lacks }));
      return false;
    }
    // Soul Multiplicity fuses two or more Transfigured Creatures: with the reserve automated, check it has them.
    const fuser = activity.actor ?? activity.item?.actor;
    if (SOUL_FUSION.has(activity.id) && fuser?.type === "character" && setting("transfiguredCreatures") && transfigReserveOf(fuser).length < 2) {
      ui.notifications.warn(t("Transfig.NeedTwo"));
      return false;
    }
    const minLevel = Number(activity.item?.flags?.jjk5e?.activityMinLevel?.[activity.id]) || 0;
    const user = activity.actor ?? activity.item?.actor;
    if (minLevel && user?.type === "character" && (techniqueLevel(user) || characterLevel(user)) < minLevel) {
      ui.notifications.warn(t("Notify.ActivityLevel", { level: minLevel }));
      return false;
    }
    if([...game.user?.targets??[]].some(tk=>barrierMarkerMeta(tk))){
      ui.notifications.warn(t("Domain.MarkerUseAttack"));
      return false;
    }
    const cloneTok = activity.item?.actor?.token?.flags?.jjk5e;
    // A Body Clone (Idle Transfiguration) keeps Self-Alteration; every other technique feature stays blocked.
    const selfAlteration = cloneTok?.bodyClone && baseName(activity.item) === "Alteration" && /Self-Alteration/i.test(activity.name ?? "");
    if (cloneTok?.bodyClone && activity.item.flags?.jjk5e?.technique && !selfAlteration) {
      ui.notifications.warn(t("Notify.CloneNoTech"));
      return false;
    }
    if (isCombatClone(cloneTok) && cloneUseRefused(activity)) return false;
    if (isCloneCreation(activity)) {
      const user = activity.actor ?? activity.item.actor;
      if (!canCreateClone(combatCloneCreator(user) ?? user, 1, { body: isBodyClone(activity), source: cloneSourceToken(user, canvas?.scene) })) return false;
    }
    if (activity.item?.flags?.jjk5e?.tokenSwap?.[activity.id]) {
      if (!selectedSwap(activity)) return false;
      // dnd5e passes a usage clone. Expose the upgraded range to downstream workflows.
      const caster = activity.actor ?? activity.item.actor;
      if (caster?.items?.get?.(activity.item.id) !== activity.item && activity.range) activity.range.value = swapRange(caster, activity);
    }
    const actor = activity.actor ?? activity.item?.actor;
    if (activity.item?.flags?.jjk5e?.mindset && actor && !actor.system.attributes?.inspiration) {
      ui.notifications.warn(t("Notify.NoInspiration", { name: actor.name }));
      return false;
    }
    if (activity.item?.flags?.jjk5e?.technique && hasKind(actor, "domainAmplification")) {
      ui.notifications.warn(t("Domain.AmplificationBlocks"));
      return false;
    }
    if ((activity.item?.flags?.jjk5e?.technique || activity.item?.flags?.jjk5e?.domainActivity === activity.id) && inBurnout(actor)) {
      ui.notifications.warn(t("Notify.Burnout"));
      return false;
    }
    if (actor?.type === "character" && activity.item?.flags?.jjk5e?.reversal &&
        !reversalRequirements(actor, activity.item)) {
      ui.notifications.warn(t("Reversal.Requirements"));
      return false;
    }
    // Full-Turn Action (Rules of Thumb): needs the action, bonus action and all movement still unused.
    if (!reversalFollowUpAllowed(actor, activity)) {
      ui.notifications.warn(t("Reversal.Inactive"));
      return false;
    }
    if (!amberUseAllowed(actor, activity)) {
      ui.notifications.warn(t("Amber.Unavailable"));
      return false;
    }
    if (!actionGate(actor,activity)) {
      ui.notifications.warn(t(goldenWeekBlocks(actor, activity) ? "Notify.GoldenWeekTimeStop" : "Notify.CombatActivityUnavailable"));
      return false;
    }
    const { cost, blocked } = activityEnergyProfile(actor, activity, usageConfig);
    if (blocked === "restriction") { ui.notifications.warn(t("Notify.EnergyRestriction")); return false; }
    if (blocked === "invalid") return false;
    if (blocked === "vow") {
      ui.notifications.warn(t("Notify.VowBlocksUse"));
      return false;
    }
    // Domain-only activities cannot be launched from an inactive or different domain item.
    if (activity.item?.flags?.jjk5e?.domainActivity && activity.item.flags.jjk5e.domainActivity !== activity.id &&
        !canUseDomainActivity(actor, activity)) {
      ui.notifications.warn(t("Domain.ProfileBlocked"));
      return false;
    }
    if (activity.item?.flags?.jjk5e?.domainActivity === activity.id && !game.user.isGM && !game.users.activeGM) {
      ui.notifications.warn(t("Notify.NoGM"));
      return false;
    }
    if (activity.item?.flags?.jjk5e?.domainActivity === activity.id && (domainOpen(actor) || DOMAIN_OPEN_PENDING.has(actor?.uuid))) {
      ui.notifications.warn(t("Notify.DomainActive"));
      return false;
    }
    if (!validReducedOutput(actor, activity, usageConfig)) return false;
    const maximumMode = maximumModeFor(activity, usageConfig);
    const maximum = maximumMode && maximumActivityPlan(actor, activity, usageConfig);
    if (maximumMode && (!maximum || typeof activity.updateSource !== "function")) {
      ui.notifications.warn(t("Output.InvalidBenefit"));
      return false;
    }
    if (!Number.isFinite(cost)) return false;
    prepareReducedOutput(actor, activity, maximum?.changes);
    if (maximum?.cast && messageConfig && MAXIMUM_SUMMON_BENEFITS.includes(maximum.cast.benefit) === false) {
      messageConfig.data ??= {};
      foundry.utils.setProperty(messageConfig.data, `flags.${MODULE_ID}.maximumCast`, maximum.cast);
    }
    if (!setting("autoSpendCE") || !cost) return;
    const pool = findPool(actor);
    if (!pool) {
      ui.notifications.warn(t("Notify.NoPoolNotSpent", { name: actor?.name ?? "?" }));
      return false;
    }
    if (poolValue(pool) < cost) {
      ui.notifications.warn(t("Notify.NotEnoughCE", { value: poolValue(pool), cost }));
      return false;
    }
  });

  // D&D5e 6.1: this gate runs after the user selected CE scaling, before item consumption.
  Hooks.on("dnd5e.preActivityConsumption", (activity, usageConfig, messageConfig) => {
    if (messageConfig?.message && ceTransactional(activity)) {
      return ceContext(activity, usageConfig)?.state === "reservingNative";
    }
    if (jjkConsumptionGate(activity, usageConfig) === false) return false;
    const actor = activity.actor ?? activity.item?.actor;
    if(ceTransactional(activity)){
      if(ceContext(activity,usageConfig)?.state!=="reservingNative") return false;
      return;
    }
    if (!validActivityCE(actor, activity, usageConfig, { checkPool: setting("autoSpendCE") })) return false;
  });
  Hooks.on("dnd5e.postUseActivity", async (activity, usageConfig, results) => {
    const actor = activity.actor ?? activity.item?.actor;
    const item = activity.item;
    noteCloneAttack(activity);
    const quantity = isCloneCreation(activity) ? cloneQuantity(activity, usageConfig) : 0;
    const swapping = item?.flags?.jjk5e?.tokenSwap?.[activity.id];
    const selection = swapping && (SWAP_SELECTIONS.get(usageConfig) ?? selectedSwap(activity));
    if (swapping && !selection) return;
    const transactional = ceTransactional(activity);
    if (transactional && !cePostOnce(activity, usageConfig, "activity", results?.message)) return;
    if (!claimActivityResult(activity, usageConfig, results)) return;
    // Finish payment before opening domains or applying buffs.
    const maximum = maximumActivityPlan(actor, activity, usageConfig);
    const trackers = game.modules.get(MODULE_ID)?.api?.trackers;
    const vocalStrain = trackers?.isCursedWord?.(activity) ? (cost) =>
      trackers.onCursedWordPaid(activity, cost).catch(err => reportError("vocal strain", err)) : undefined;
    if (!quantity && !transactional && setting("autoSpendCE") && actor && item &&
        !(await payActivityCE(actor, activity, usageConfig, vocalStrain))) return;
    if (transactional && vocalStrain) await queueCE(actor, () => vocalStrain(cePostCost(activity, usageConfig, results?.message)));
    if (quantity) {
      const selected = CLONE_SELECTIONS.get(usageConfig);
      const sceneId = selected?.sceneId ?? canvas?.scene?.id;
      const sourceId = selected?.sourceId ?? cloneSourceToken(actor, canvas?.scene)?.id;
      // A clone creating a clone (Four is a Party) creates it for its creator, from the clone's space.
      const made = await Promise.resolve().then(() => viaTech("createClone", { actorUuid: (combatCloneCreator(actor) ?? actor).uuid, sceneId, sourceId,
        itemId: item.id, activityId: activity.id, scaling: Number(usageConfig?.scaling ?? 0),
        maximumBenefit: maximumModeFor(activity, usageConfig),
        receipt: transactional ? results?.message?.getFlag?.(MODULE_ID, "ceReceipt") ?? ceContext(activity, usageConfig)?.id : null }))
        .catch(err => { reportError("create clone", err); return false; });
      if (made !== true) { ui.notifications.warn(t("Clone.CreationFailed")); return; }
    }
    if (maximum) await recordMaximumOutput(actor, maximum.ro, maximum.extra, maximum.choice).catch(err => reportError("maximum output", err));
    if (actor?.isOwner) recordTurnActivity(activity, usageConfig);
    if (chaosActivity(activity)) await resolveChaosUse(actor, activity).catch(err => reportError("chaos", err));
    if(isFullTurn(activity)&&actor?.isOwner&&!isClaimedDomainReaction(actor,activity))await spendFullTurn(actor,activity);
    await startSunnyDay(actor, activity);
    if(isQuickRecovery(activity)){
      if(!results || typeof results!=="object" || CE_RECOVERY_RESULTS.has(results)) return;
      CE_RECOVERY_RESULTS.add(results);
      const deltas=results?.message?.system?.deltas?.item?.[item.id]??[];
      const used=deltas.filter(x=>x.keyPath==="system.uses.spent").reduce((n,x)=>n+Number(x.delta||0),0);
      if(Number.isSafeInteger(used)&&used>0) await spendCE(actor,-used,`${item.name} — ${t("CE.Regained")}`);
      else ui.notifications.warn(t("Notify.QuickRecoveryUnverified"));
      return;
    }
    if (actor && /^Six Eyes \((Dormant|Stirring)\)$/.test(baseName(item)) &&
        /Perfect CE Manipulation/i.test(activity.name ?? "")) {
      await actor.setFlag(MODULE_ID, "sixEyesNext", true);
    }
    const ids = item?.flags?.jjk5e?.costMinusNext;
    if (actor?.isOwner && Array.isArray(ids) && ids.includes(activity.id)) await actor.setFlag(MODULE_ID,"costMinusNext",true);
    const rawRegain = item?.flags?.jjk5e?.ceRegain?.[activity.id] ?? 0;
    const regain = typeof rawRegain === "string" && actor
      ? Number(dnd5e.utils.simplifyBonus(rawRegain, actor.getRollData())) || 0 : Number(rawRegain) || 0;
    if (actor && regain > 0) await spendCE(actor, -regain, `${item.name} — ${t("CE.Regained")}`);
    if (item?.flags?.jjk5e?.reload?.[activity.id] && Number(item.system?.uses?.spent) > 0) {
      await item.update({ "system.uses.spent": 0 });
    }
    await activateDomainProtection(actor, item, activity);
    await activateBarrierFeature(actor, item, activity, usageConfig, results?.message?.id).catch((err) => reportError("barrier", err));
    await remindModifiers(actor, item);
    if (item?.flags?.jjk5e?.openTechnique) await chooseTechnique(actor);
    const grp = item?.flags?.jjk5e?.activatesGroup?.[activity.id];
    if (grp && actor) await activateGroup(actor, grp);
    if (item?.flags?.jjk5e?.mindset && actor?.system.attributes?.inspiration) {
      await actor.update({ "system.attributes.inspiration": false });
      await chat(actor, `<p><strong>${esc(item.name)}</strong> — ${t("Feats.InspirationUsed")}</p>`);
    }
    if (item?.flags?.jjk5e?.domainActivity === activity.id) await openDomain(actor, item);
    else if (item?.flags?.jjk5e?.technique && domainOpen(actor) && setting("domainSureHit")
      && ["attack", "save"].includes(activity.type)) {
      await chat(actor, `<p><strong>${t("Domain.SureHit")}</strong> — ${activity.type === "attack"
        ? t("Domain.SureHitAttack") : t("Domain.SureHitSave")}</p>`);
    }
    await applySpellSelfBuff(actor, item, activity);
    await applyTokenSwap(actor, selection);
  });
}

/* ---- Technique passives (scripts/jjk5e-technique-passives.mjs) ---- */
const hasFeature = (actor, name) => !!actor?.items?.some?.((i) => baseName(i) === name);
const isMeleeWeapon = (activity) => activity?.item?.type === "weapon" &&
  ((activity.attack?.type?.value ?? activity.actionType) === "melee" || activity.actionType === "mwak");
/** The attacker of a damage card dnd5e is applying (options.originatingMessage). */
function damageCardSource(message) {
  const uuid = message?.system?.item?.uuid ?? message?.flags?.dnd5e?.item?.uuid;
  let item = null;
  try { item = uuid ? fromUuidSync(uuid) : null; } catch { item = null; }
  return item?.actor ? { item, actor: item.actor } : null;
}
/** Eternal Flames: a melee weapon attack missed by the margin deals half the Ignition damage (rolled and posted once). */
async function eternalFlamesMiss(actor, activity, { total, natural, targetsAC }) {
  if (!actor?.isOwner || !isMeleeWeapon(activity)) return null;
  const ignition = Number(actor.getFlag?.(MODULE_ID, "ignition")) || 0;
  if (!eternalFlamesOn(ignition, hasFeature(actor, "Eternal Flames"))) return null;
  const near = eternalFlamesNearMiss({ total, natural, targetsAC, ignitionCE: ignition, level: characterLevel(actor) });
  if (!near) return null;
  const roll = await new Roll(`${near.formula}[fire]`).evaluate();
  const half = Math.floor((Number(roll.total) || 0) / 2);
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
    flavor: `<strong>Eternal Flames</strong> — ${t("Passive.EternalFlamesMiss", { margin: near.margin, half })}` });
  return half;
}
function registerPassiveHooks() {
  // Eternal Flames (dnd5e workflow): the attack card knows the roll; targets come from the user's targets.
  Hooks.on("dnd5e.rollAttackV2", (rolls, data) => {
    if (midiActive()) return;
    const roll = Array.isArray(rolls) ? rolls[0] : rolls, activity = data?.subject;
    const actor = activity?.actor ?? activity?.item?.actor;
    if (!roll || !actor) return;
    const natural = roll.dice?.[0]?.results?.find((r) => r.active !== false)?.result;
    const targetsAC = [...(game.user?.targets ?? [])].map((tk) => Number(tk.actor?.system?.attributes?.ac?.value));
    eternalFlamesMiss(actor, activity, { total: roll.total, natural, targetsAC }).catch((err) => reportError("eternal flames", err));
  });
  if (midiActive()) Hooks.on("midi-qol.AttackRollComplete", (workflow) => {
    if ((workflow?.hitTargets?.size ?? 0) > 0 || workflow?.isCritical) return;
    const targetsAC = [...(workflow?.targets ?? [])].map((tk) => Number(tk.actor?.system?.attributes?.ac?.value));
    eternalFlamesMiss(workflow?.actor, workflow?.activity, { total: workflow?.attackTotal ?? workflow?.attackRoll?.total,
      natural: workflow?.diceRoll, targetsAC }).catch((err) => reportError("eternal flames", err));
  });
  // Eternal Flames: the burning weapon's damage ignores resistance to fire (dnd5e damage application).
  Hooks.on("dnd5e.preCalculateDamage", (actor, damages, options) => {
    try {
      const src = damageCardSource(options?.originatingMessage);
      if (!src || src.item.type !== "weapon" || options.ignore === true) return;
      if (!eternalFlamesOn(src.actor.getFlag?.(MODULE_ID, "ignition"), hasFeature(src.actor, "Eternal Flames"))) return;
      if (!damages?.some?.((d) => d.type === "fire")) return;
      options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {};
      const r = options.ignore.resistance;
      options.ignore.resistance = r === true ? true : new Set([...(r instanceof Set ? r : []), "fire"]);
    } catch (err) { reportError("eternal flames", err); }
  });
  // Three is a Crowd: a clone dropped to 0 HP gives its creator 1 CE, once (the active GM writes it).
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (actor?.token?.flags?.[MODULE_ID]?.cloneOrigin && foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value"))
      options.jjk5eCloneHp = Number(actor.system?.attributes?.hp?.value) || 0;
  });
  Hooks.on("updateActor", (actor, changes, options) => {
    const token = actor?.token, origin = token?.flags?.[MODULE_ID]?.cloneOrigin;
    if (!origin || !isActiveGM() || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value")) return;
    (async () => {
      const creator = await fromUuid(origin).catch(() => null);
      const n = cloneDownRegain({ before: options?.jjk5eCloneHp, after: foundry.utils.getProperty(changes, "system.attributes.hp.value"),
        hasFeature: hasFeature(creator, "Three is a Crowd"), claimed: !!token.flags?.[MODULE_ID]?.cloneRegained });
      if (!n || !creator) return;
      await token.setFlag(MODULE_ID, "cloneRegained", true);
      await spendCE(creator, -n, `Three is a Crowd — ${t("CE.Regained")}`);
    })().catch((err) => reportError("three is a crowd", err));
  });
}

/** Execute explicitly declared token-position swaps without granting players
 * authority over tokens they do not own. */
const SWAP_SELECTIONS = new WeakMap();

async function applyTokenSwap(actor, selection) {
  if (!selection) return;
  await GM_EXTRA.tokenSwap({ ...selection, actorUuid: actor.uuid });
}

function hasBoogieFeature(actor, name) {
  return !!actor?.items?.some(item => item.flags?.jjk5e?.technique === "Boogie Woogie" && baseName(item) === name);
}
function swapRange(actor, activity) {
  const range = activity.range?.value;
  const flags = activity.item?.flags?.jjk5e;
  if (flags?.technique !== "Boogie Woogie" || !flags.tokenSwap?.[activity.id] ||
      flags.domainActivity || activity.range?.units !== "ft" || !(Number(range) > 0)) return range;
  if (hasBoogieFeature(actor, "Round of Applause")) return Math.max(Number(range), 60);
  if (hasBoogieFeature(actor, "Clap Back")) return Math.max(Number(range), 45);
  return range;
}
function swapSource(actor) {
  const scene = canvas?.scene;
  if (!actor || !scene) return null;
  if (actor.isToken) return actor.token?.parent?.id === scene.id ? actor.token : null;
  const controlled = canvas.tokens?.controlled?.find(t => t.actor?.uuid === actor.uuid && t.document.parent?.id === scene.id);
  return controlled?.document ?? actor.getActiveTokens?.(true, true)?.find(t => t.parent?.id === scene.id);
}
function selectedSwap(activity) {
  const actor = activity.actor ?? activity.item?.actor;
  const source = swapSource(actor);
  const targets = [...(game.user?.targets ?? [])];
  const fail = (message) => { ui.notifications.warn(message); return false; };
  // Round of Applause: up to four creatures at once, swapped in pairs in the order they were targeted (1↔2, 3↔4).
  if (targets.length > 1 && hasBoogieFeature(actor, "Round of Applause") && !unlimitedDomainSwap(activity)) {
    const docs = targets.map((tk) => tk.document);
    const pairs = applausePairs(docs.map((d) => d.id));
    if (!source || !pairs || docs.some((d) => d.parent !== source.parent)) return fail(t("Notify.SwapApplause", { n: APPLAUSE_MAX_CREATURES }));
    if (!source.isOwner || docs.some((d) => !d.isOwner)) return fail(t("Notify.SwapOwner"));
    const range = Number(swapRange(actor, activity)), a = tokenCenter(source);
    if (!Number.isFinite(range) || docs.some((d) => { const b = tokenCenter(d);
      return Math.hypot(a.x - b.x, a.y - b.y) / ftToPx(source.parent, 1) > range + 0.001; })) return fail(t("Notify.SwapRange"));
    return { sceneId: source.parent.id, sourceId: source.id, pairs };
  }
  const target = targets.length === 1 ? targets[0].document : null;
  if (!source || !target || source.id === target.id || source.parent !== target.parent)
    return fail(t("Notify.SwapSelect"));
  if (!source.isOwner || !target.isOwner)
    return fail(t("Notify.SwapOwner"));
  if (unlimitedDomainSwap(activity)) {
    const domain = getDomain(actor);
    if (!insideDomain(domain, source) || !insideDomain(domain, target)) return fail(t("Notify.SwapDomain"));
  }
  const a = tokenCenter(source), b = tokenCenter(target);
  const distance = Math.hypot(a.x - b.x, a.y - b.y) / ftToPx(source.parent, 1);
  const range = Number(swapRange(actor, activity));
  if (!Number.isFinite(range) || range <= 0 || distance > range + 0.001)
    return fail(t("Notify.SwapRange"));
  return { sceneId: source.parent.id, sourceId: source.id, targetId: target.id };
}

const CLONE_SELECTIONS = new WeakMap();

function isCloneCreation(activity) {
  if (isBodyClone(activity) || activity?.item?.flags?.jjk5e?.cloneSpawn?.[activity.id]) return true;
  return activity?.item?.flags?.jjk5e?.technique === "Clone" &&
    ["One Man Army", "Twice the Fun"].includes(baseName(activity.item));
}

function cloneQuantity(activity, config) {
  return baseName(activity.item) === "Twice the Fun" ? 1 + Number(config?.scaling ?? 0) : 1;
}

function isBodyClone(activity) {
  const item = activity?.item;
  return !!item?.flags?.jjk5e?.bodyClone?.[activity.id] ||
    (activity?.id === "mnV7x8492brd81Dd" && (sourceItemId(item) === "LyLbkXAvBNfW1loQ" ||
      (item?.flags?.jjk5e?.technique === "Idle Transfiguration" && baseName(item) === "Body Clone")));
}
function cloneSourceToken(actor, scene, sourceId = null) {
  if (!actor || !scene) return null;
  const matches = (tk) => tk && (actor.isToken ? tk.uuid === actor.token?.uuid : tk.actorLink && tk.actorId === actor.id);
  if (sourceId) {
    const selected = scene.tokens.get(sourceId);
    // Four is a Party: a clone of this actor can be the source of a new clone.
    const ownClone = selected && isCombatClone(selected.flags?.[MODULE_ID]) && selected.flags[MODULE_ID].cloneOrigin === actor.uuid;
    return matches(selected) || ownClone ? selected : null;
  }
  const controlled = canvas?.scene?.id === scene.id && canvas.tokens?.controlled?.find(tk => matches(tk.document));
  return controlled?.document ?? scene.tokens.find(matches) ?? null;
}

function clonePositions(scene, source, quantity) {
  const grid = scene.grid?.size ?? 100;
  const width = (Number(source.width) || 1) * grid, height = (Number(source.height) || 1) * grid;
  const rect = scene.dimensions?.sceneRect;
  const candidates = scene.grid?.isHexagonal && source.width === 1 && source.height === 1
    ? scene.grid.getAdjacentOffsets(scene.grid.getOffset({ x: source.x + width / 2, y: source.y + height / 2 }))
      .map(offset => scene.grid.getTopLeftPoint(offset))
    : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
      .map(([dx, dy]) => ({ x: source.x + dx * width, y: source.y + dy * height }));
  return candidates.filter(({ x, y }) => {
    if (rect && (x < rect.x || y < rect.y || x + width > rect.x + rect.width || y + height > rect.y + rect.height)) return false;
    return !scene.tokens.some(tk => {
      if (tk.id === source.id || (tk.levels?.size && source.levels?.size && ![...source.levels].some(level => tk.levels.has(level)))) return false;
      if (scene.grid?.isHexagonal) return Math.hypot(x - tk.x, y - tk.y) < grid / 2;
      return x < tk.x + (Number(tk.width) || 1) * grid && x + width > tk.x &&
        y < tk.y + (Number(tk.height) || 1) * grid && y + height > tk.y;
    });
  }).slice(0, quantity);
}

function canCreateClone(actor, quantity = 1, { body = false, scene = canvas?.scene, source = cloneSourceToken(actor, scene) } = {}) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) return false;
  if (!source || !scene || (!game.user.isGM && typeof game.users.activeGM?.query !== "function")) {
    ui.notifications.warn(t("Notify.CloneScene"));
    return false;
  }
  if (clonePositions(scene, source, quantity).length < quantity) {
    ui.notifications.warn(t("Clone.NoSpace"));
    return false;
  }
  if (body) {
    const alive = [...game.scenes].some((s) => s.tokens.some((tk) => tk.flags?.jjk5e?.cloneOrigin === actor.uuid &&
      tk.flags?.jjk5e?.bodyClone && (tk.actor?.system?.attributes?.hp?.value ?? 0) > 0));
    if (alive) { ui.notifications.warn(t("Clone.BodyOne")); return false; }
    const hp = actor.system?.attributes?.hp;
    if (Number(hp?.value) < 2 || Number(hp?.effectiveMax ?? hp?.max) < 2 || !findPool(actor)) {
      ui.notifications.warn(t("Clone.BodyNeedsResources"));
      return false;
    }
    return true;
  }
  const count = [...game.scenes].reduce((n, s) => n + s.tokens.filter(tk => tk.flags?.jjk5e?.cloneOrigin === actor.uuid && !tk.flags?.jjk5e?.bodyClone).length, 0);
  if (!domainOpen(actor) && count + quantity > actor.system.attributes.prof) {
    ui.notifications.warn(t("Notify.CloneLimit"));
    return false;
  }
  return true;
}

async function createCombatClone(actor, quantity, { scene, source, body, energy, receipt }) {
  const health = actor.system.attributes.hp;
  const hpNow = Number(health.value) || 0, hpMax = Number(health.effectiveMax ?? health.max) || 1;
  const pool = findPool(actor);
  const baseActor = source.baseActor ?? actor;
  const baseHp = Number(baseActor.system.attributes.hp.max) || 1;
  let hp, max, half = 0, extra = {}, delta = {};
  if (body) {
    // Body Clone (V.6): the clone takes half of your current and max HP and of your CE; you get them back on rejoin.
    hp = Math.ceil(hpNow / 2); max = Math.ceil(hpMax / 2);
    half = Math.floor((poolValue(pool) - energy.cost) / 2);
    const spent = Math.round((poolMax(pool) - half) * 1000) / 1000;
    // Foundry validates ActorDelta items as documents before applying the delta.
    const clonePool = pool.toObject();
    clonePool.system.uses.spent = Math.floor(spent);
    clonePool.flags.jjk5e.fractionalSpent = Math.round((spent % 1) * 1000) / 1000;
    delta.items = [clonePool];
    extra = { bodyClone: { hpMax: max, ce: half, pending: true } };
  } else {
    const level = techniqueLevel(actor);
    hp = max = Math.ceil(hpMax / (level >= 11 ? 1 : level >= 6 ? 2 : 4));
  }
  const castId = foundry.utils.randomID();
  const tokenData = {
    actorLink: false, width: source.width, height: source.height, rotation: source.rotation,
    elevation: source.elevation, disposition: source.disposition, hidden: source.hidden,
    ...(source.levels?.size ? { levels: [...source.levels] } : {}),
    flags: { jjk5e: { cloneOrigin: actor.uuid, cloneCastId: castId, ...(receipt ? { cloneReceipt: receipt } : {}),
      ...(!body && { cloneExpiry: (Number(game.time?.worldTime) || 0) + 28800 }), ...extra } },
    // dnd5e adds class advancement HP to the source max, so adjust its effective maximum.
    delta: { ...delta, system: { attributes: { hp: { value: hp, temp: 0, tempmax: max - baseHp },
      ac: { calc: "flat", flat: actor.system.attributes.ac.value } } } } };
  let created;
  try {
    const doc = await baseActor.getTokenDocument(tokenData, { parent: scene });
    const { _id, ...data } = doc.toObject();
    const tokens = clonePositions(scene, source, quantity).map(point => ({ ...data, ...point }));
    if (tokens.length !== quantity) return false;
    created = await scene.createEmbeddedDocuments("Token", tokens);
  } catch (err) {
    // Foundry may reject before producing documents, or report an error after creating some of them.
    const partial = scene.tokens.filter(tk => tk.flags?.jjk5e?.cloneCastId === castId);
    if (partial.length) await scene.deleteEmbeddedDocuments("Token", partial.map(tk => tk.id));
    reportError("clone placement", err);
    return false;
  }
  if (created.length !== quantity) {
    if (created.length) await scene.deleteEmbeddedDocuments("Token", created.map(tk => tk.id));
    return false;
  }
  const charge = energy.cost + half;
  const label = body ? t("Clone.BodyLabel") : energy.label;
  let completed = false;
  const ceBefore = poolValue(pool);
  const oldTempMax = bodyCloneTempMax(actor);
  try {
    if (charge > 0 && !(await doSpendCE(actor, charge, label, { exact: true, quiet: true }))) return false;
    if (body) {
      await actor.update({ "system.attributes.hp.value": hpNow - hp,
        "system.attributes.hp.tempmax": oldTempMax - max }, { jjk5eBodyClone: true });
      if (bodyCloneTempMax(actor) !== oldTempMax - max) return false;
      await created[0].setFlag(MODULE_ID, "bodyClone", { hpMax: max, ce: half, pending: false });
    }
    completed = true;
  } catch (err) {
    reportError("clone resource split", err);
    return false;
  } finally {
    if (!completed) {
      if (body && (bodyCloneTempMax(actor) !== oldTempMax || actor.system.attributes.hp.value !== hpNow)) {
        await actor.update({ "system.attributes.hp.value": hpNow, "system.attributes.hp.tempmax": oldTempMax }, { jjk5eBodyClone: true });
      }
      const taken = ceBefore - poolValue(pool);
      if (taken > 0) await doSpendCE(actor, -taken, label, { exact: true, quiet: true });
      await scene.deleteEmbeddedDocuments("Token", created.map(tk => tk.id));
    }
  }
  if (energy.sixEyes) await actor.unsetFlag(MODULE_ID, "sixEyesNext");
  if (energy.minusNext) await actor.unsetFlag(MODULE_ID, "costMinusNext");
  if (body) chat(actor, `<p><i class="fas fa-people-arrows"></i> ${t("Clone.BodyMade", { hp, max })}</p>
    <button type="button" data-jjk5e-rejoin="${esc(created[0].uuid)}"><i class="fas fa-hand-holding-heart"></i> ${t("Clone.Rejoin")}</button>`)
    .catch(err => reportError("body clone card", err));
  return true;
}
async function gmCreateClone({ actorUuid, sceneId, sourceId, itemId, activityId, scaling = 0, maximumBenefit, receipt,
  userId = game.user.id, cloneSceneAllowed = true }) {
  const actor = await fromUuid(actorUuid).catch(() => null);
  const scene = game.scenes.get(sceneId);
  const activity = ceFromItem(actor, itemId, activityId);
  if (!isCloneCreation(activity) || !Number.isSafeInteger(scaling) || scaling < 0) return false;
  return queueCE(actor, async () => {
    const pool = findPool(actor);
    const transactional = ceTransactional(activity);
    const record = transactional && ceLedger(pool).find(rec => rec.id === receipt && rec.state === "committed" &&
      rec.userId === userId && rec.actorUuid === actor.uuid && rec.itemId === itemId && rec.activityId === activityId && rec.scaling === scaling);
    if (transactional && !record) return false;
    if (record?.cloneResolved || (record && [...game.scenes].some(s => s.tokens.some(tk =>
      tk.flags?.jjk5e?.cloneReceipt === receipt && tk.flags?.jjk5e?.cloneOrigin === actor.uuid)))) return true;
    const source = cloneSourceToken(actor, scene, sourceId);
    const body = isBodyClone(activity), quantity = cloneQuantity(activity, { scaling });
    const usage = { scaling, jjk5eMaximum: { itemId, activityId, benefit: maximumBenefit } };
    const energy = setting("autoSpendCE") && !transactional ? activityEnergyProfile(actor, activity, usage) : { cost: 0 };
    energy.label = activity.item.name;
    const allowed = !!scene && !!sourceId && cloneSceneAllowed && !inBurnout(actor) && !energy.blocked &&
      !(energy.cost && (!pool || poolValue(pool) < energy.cost)) &&
      !cePending(pool) && canCreateClone(actor, quantity, { body, scene, source }) &&
      (!activity.item.flags?.jjk5e?.domainActivity || canUseDomainActivity(actor, activity));
    const made = allowed && await createCombatClone(actor, quantity, { scene, source, body, energy, receipt: record?.id });
    if (record) await settleCloneReceipt(pool, record, made);
    return made;
  });
}

async function settleCloneReceipt(pool, record, made) {
  const balance = !made && ceTransaction(poolValue(pool), poolMax(pool), -record.cost);
  const update = { "flags.jjk5e.ceLedger": ceLedger(pool).map(entry => entry.id !== record.id ? entry :
    { ...entry, cloneResolved: made, ...(balance && { state: "refunded", recovery: "clone-not-created", ended: Date.now() }) }) };
  if (balance) {
    const whole = Math.floor(balance.spent + 1e-6);
    update["system.uses.spent"] = whole;
    update["flags.jjk5e.fractionalSpent"] = Math.round((balance.spent - whole) * 1000) / 1000;
  }
  await pool.update(update, { jjk5eCE: true });
}
/** Rejoin a Body Clone: you get back its share of your max HP and its remaining CE; the clone leaves the map. */
async function gmRejoinClone({ actorUuid, tokenUuid }) {
  const tok = await fromUuid(tokenUuid).catch(() => null);
  const actor = await fromUuid(actorUuid).catch(() => null);
  const info = tok?.flags?.jjk5e?.bodyClone;
  if (!tok || !actor || !info || info.pending || tok.flags.jjk5e.cloneOrigin !== actor.uuid) return false;
  return queueCE(actor, async () => {
    if (!tok.parent?.tokens?.get(tok.id)) return false;
    if (tok.flags.jjk5e.rejoined) return finishCloneRejoin(tok);
    const pool = findPool(actor);
    if (cePending(pool)) return false;
    const source = cloneSourceToken(actor, tok.parent);
    const from = source && tokenCenter(source), to = tokenCenter(tok);
    const distance = from && Math.hypot(from.x - to.x, from.y - to.y) / ftToPx(tok.parent, 1);
    if (distance == null || distance > 5.001 || !(tok.actor?.system?.attributes?.hp?.value > 0)) return false;
    const ce = Math.min(Number(info.ce) || 0, poolValue(findPool(tok.actor)));
    const before = poolValue(pool), oldTempMax = bodyCloneTempMax(actor);
    await tok.setFlag(MODULE_ID, "rejoined", true);
    try {
      await restoreBodyCloneMaximum(actor, info);
      if (ce > 0 && !(await doSpendCE(actor, -ce, t("Clone.Rejoin"), { exact: true, quiet: true }))) throw new Error(t("Clone.RejoinFailed"));
    } catch (err) {
      if (bodyCloneTempMax(actor) !== oldTempMax) await actor.update({ "system.attributes.hp.tempmax": oldTempMax }, { jjk5eBodyClone: true });
      const restored = poolValue(pool) - before;
      if (restored > 0) await doSpendCE(actor, restored, t("Clone.Rejoin"), { exact: true, quiet: true });
      await tok.setFlag(MODULE_ID, "rejoined", false);
      reportError("rejoin clone", err);
      return false;
    }
    return finishCloneRejoin(tok);
  });
}

async function finishCloneRejoin(token) {
  try { await token.delete(); return true; }
  catch (err) { reportError("remove rejoined clone", err); return false; }
}

function bodyCloneTempMax(actor) {
  const hp = actor.system.attributes.hp;
  return Number(hp._source?.tempmax ?? hp.tempmax) || 0;
}

function restoreBodyCloneMaximum(actor, info) {
  return actor.update({ "system.attributes.hp.tempmax": bodyCloneTempMax(actor) + (Number(info.hpMax) || 0) },
    { jjk5eBodyClone: true });
}

/** Apply narrowly defined, verifiable self buffs. Unknown effects remain GM decisions. */
async function applySpellSelfBuff(actor, item, activity) {
  const spec = item?.flags?.jjk5e?.selfBuffs?.[activity?.id];
  if (!spec || !actor?.isOwner) return;
  const original = [...(actor.effects ?? [])].filter((e) =>
    e.flags?.jjk5e?.spellBuffItem === item.uuid &&
    e.flags?.jjk5e?.spellBuffActivity === activity.id);
  const changes = (spec.changes ?? []).filter((c) =>
    /^system\.attributes\.(?:ac\.bonus|movement\.(?:walk|fly|swim|climb|burrow))$/.test(c.key) &&
    ["multiply", "add", "override"].includes(c.type) && Number.isFinite(Number(c.value)));
  if (!changes.length) return;
  const [created] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({
    name: item.name, img: item.img, transfer: false, disabled: false,
    duration: { rounds: Number(spec.rounds) || 10 },
    changes: changes.map((c) => ({ key: c.key, mode: TYPE_MODES[c.type], value: String(c.value) })),
    flags: { jjk5e: { spellBuffItem: item.uuid, spellBuffActivity: activity.id } }
  })]);
  if (!created) return;
  for (const effect of original) await safeDelete(effect);
  if (spec.manual) await chat(actor,
    `<p><strong>${esc(item.name)} — ${t("Common.Reminder")}</strong></p><p>${esc(spec.manual)}</p>`);
}

/* -------------------------------------------- */
/*  Feat links: reminders & prerequisites        */
/* -------------------------------------------- */

const canonicalTechnique = name => name === "████ and Light" ? "Dark and Light" : name;
const normName = (n) => String(canonicalTechnique(n) ?? "").toLowerCase().replace(/[’']/g, "").replace(/\s*:\s*/g, ":").replace(/[^a-z0-9#:]+/g, " ").trim();
const plainText = (htmlStr) => String(htmlStr ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

function modifiersFor(actor, item) {
  const target = normName(baseName(item));
  return actor.items.filter((i) => i.id !== item.id && ((i.flags?.jjk5e?.prereq?.features ?? [])
    .some((group) => group.some((n) => normName(n) === target))
    || (i.flags?.jjk5e?.modifies ?? []).some((n) => normName(n) === target)));
}

async function remindModifiers(actor, item) {
  if (!setting("modifierReminders") || !actor || !item) return;
  // Features that are only partly (or not) automated tell the user what to apply by hand.
  const auto = item.flags?.jjk5e?.automation;
  const manualNote = item.flags?.jjk5e?.automationNotes;
  if (manualNote && ["partial", "manual"].includes(auto)) {
    await chat(actor, `<p><i class="fas fa-hand"></i> <strong>${esc(item.name)}</strong> — ${t(`Automation.${auto}`)}: ${esc(manualNote)}</p>`, privateTo(actor));
  }
  const mods = modifiersFor(actor, item);
  if (!mods.length) return;
  const rows = mods.map((m) => {
    let txt = plainText(String(m.system.description?.value ?? "").replace(/<p>\s*<em>[\s\S]*?<\/em>\s*<\/p>/gi, ""));
    if (txt.length > 260) txt = `${txt.slice(0, 257)}…`;
    return `<li><strong>${esc(m.name)}</strong>: ${esc(txt)}</li>`;
  }).join("");
  await chat(actor, `<p><strong>${t("Feats.ModifiedBy", { name: esc(item.name) })}</strong></p><ul>${rows}</ul>`);
}

function missingPrereqs(actor, item) {
  const pre = item.flags?.jjk5e?.prereq ?? {};
  // Heavenly Restriction (Rules of Thumb): no cursed energy, so no feat that uses or manipulates it.
  const CE_FEATS = ["jjkCursedEnergy", "jjkBarrier", "jjkRCT", "jjkTechnique", "jjkCursedTechnique"];
  if (actor && isHeavenlyOnly(actor) && item.type === "feat" && CE_FEATS.includes(item.system?.type?.subtype)) return [t("Feats.NoCE")];
  if (!item.flags?.jjk5e?.prereq && !item.flags?.jjk5e?.heavenlyPact && !item.flags?.jjk5e?.profaneCost && !item.flags?.jjk5e?.bodyCost) return [];
  const missing = [];
  const names = new Set([...actor.items].flatMap((i) => [normName(i.name), normName(baseName(i))]));
  for (const group of pre.features ?? []) {
    if (!group.some((n) => names.has(normName(n)))) missing.push(group.join(t("Feats.Or")));
  }
  const techs = new Set([actor.getFlag(MODULE_ID, "technique"), ...actor.items.map((i) => i.flags?.jjk5e?.technique)]
    .filter(Boolean).map(normName));
  for (const group of pre.techniques ?? []) {
    if (!group.some((n) => techs.has(normName(n)))) missing.push(group.join(t("Feats.Or")));
  }
  for (const group of pre.prefixes ?? []) {
    if (!group.some((p) => [...names].some((n) => n.startsWith(normName(p))))) missing.push(group.join(t("Feats.Or")));
  }
  for (const group of pre.options ?? []) {
    const found = group.some((lab) => actor.items.some((i) => new RegExp(`<strong>\\s*${lab.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i")
      .test(i.system.description?.value ?? "")));
    if (!found) missing.push(group.join(t("Feats.Or")));
  }
  if (item.flags?.jjk5e?.heavenlyPact && actor.items.some((i) => i.flags?.jjk5e?.heavenlyPact && i.id !== item.id
      && normName(baseName(i)) !== normName(baseName(item)))) missing.push(t("Feats.OnePact"));
  if (pre.ceScore) {
    const score = Number(actor.system.abilities?.[ceAbility(actor)]?.value) || 0;
    if (score < pre.ceScore) missing.push(t("Feats.CEScore", { need: pre.ceScore, have: score }));
  }
  if (pre.classes?.length && !actor.items.some((i) => i.type === "class" && pre.classes.includes(i.system?.identifier))) {
    missing.push(pre.classes.join(t("Feats.Or")));
  }
  if (item.flags?.jjk5e?.classUnderstanding && actor.items.some((i) => i.flags?.jjk5e?.classUnderstanding && i.id !== item.id)) {
    missing.push(t("Opt.Understanding.Have"));
  }
  if (pre.level && characterLevel(actor) < pre.level) missing.push(t("Feats.Level", { need: pre.level }));
  if (pre.breakthroughs) {
    const have = breakthroughTotal(actor);
    if (have < pre.breakthroughs) missing.push(t("Feats.Breakthroughs", { need: pre.breakthroughs, have }));
  }
  const pp = Number(item.flags?.jjk5e?.profaneCost) || 0;
  if (pp && !actor.getFlag?.(MODULE_ID, "cursedPhysiology") && !actor.items.some((i) => Number(i.flags?.jjk5e?.profaneCost) > 0)) {
    missing.push(t("Feats.NeedPhysiology"));
  }
  if (pp) {
    const used = actor.items.reduce((s, i) => s + (Number(i.flags?.jjk5e?.profaneCost) || 0), 0);
    const budget = characterLevel(actor) + (Number(actor.getFlag?.(MODULE_ID, "profaneBonus")) || 0);
    if (used + pp > budget) missing.push(t("Feats.Profane", { need: pp, have: budget - used }));
  }
  if (pre.refinement) {
    const have = clamp(Number(actor.getFlag(MODULE_ID, "refinement")) || 1, 1, 1000);
    if (have < pre.refinement) missing.push(t("Feats.Refinement", { need: pre.refinement, have }));
  }
  if (pre.skill && !(Number(actor.system.skills?.[pre.skill]?.value) >= 1)) missing.push(t("Feats.Skill", { skill: pre.skill }));
  for (const [ab, need] of Object.entries(pre.abilities ?? {})) {
    const have = Number(actor.system.abilities?.[ab]?.value) || 0;
    if (have < need) missing.push(t("Feats.Ability", { ability: ab.toUpperCase(), need, have }));
  }
  // Heavenly Restriction body points & per-category limits
  const cost = Number(item.flags?.jjk5e?.bodyCost) || 0;
  if (cost) {
    const hr = actor.items.find((i) => i.type === "class" && i.system.identifier === "heavenly-restriction");
    const bonus = actor.items.reduce((tot, i) => tot + (Number(i.flags?.jjk5e?.bodyPointBonus) || 0), 0);
    const budget = (Number(hr?.system.levels) || 0) + bonus;
    const used = actor.items.reduce((tot, i) => tot + (Number(i.flags?.jjk5e?.bodyCost) || 0), 0);
    if (used + cost > budget) missing.push(t("Feats.BodyPoints", { used, cost, budget }));
    const cat = item.flags.jjk5e.bodyCategory;
    const limit = Number(actor.system.abilities?.[cat]?.mod) || 0;
    const count = actor.items.filter((i) => i.flags?.jjk5e?.bodyCategory === cat).length;
    if (cat && count + 1 > limit) missing.push(t("Feats.BodyCategory", { ability: cat.toUpperCase(), limit }));
  }
  return missing;
}

/* ---- Multiclassing (V.6) ---- */

const MC_ABILITY = { warrior: "str", scout: "dex", juggernaut: "con", strategist: "int", "support-specialist": "wis", "shikigami-user": "cha" };
const jjkClasses = (actor) => actor.items.filter((i) => i.type === "class");

/** Multiclass problems for adding `item` (a class) to `actor`: 13 in both classes' abilities; Heavenly Restriction (Pure Body) cannot multiclass. */
function multiclassProblems(actor, item) {
  if (item.type !== "class") return [];
  const id = item.system?.identifier;
  const others = jjkClasses(actor).filter((c) => c.system?.identifier !== id);
  if (!others.length) return [];
  const out = [];
  if (id === "heavenly-restriction" || others.some((c) => c.system?.identifier === "heavenly-restriction")) out.push(t("Multiclass.PureBody"));
  for (const cls of [item, ...others]) {
    const ab = MC_ABILITY[cls.system?.identifier];
    if (ab && (Number(actor.system.abilities?.[ab]?.value) || 0) < 13) out.push(t("Multiclass.Ability", { cls: cls.name, ab: ab.toUpperCase() }));
  }
  return out;
}

/** The class whose Cursed Energy table applies when multiclassing: the highest level one (the original class on a tie). */
function ceClass(actor) {
  const classes = jjkClasses(actor).filter((c) => c.system?.identifier !== "heavenly-restriction");
  if (classes.length < 2) return null;
  const original = actor.system?.details?.originalClass;
  return classes.sort((a, b) => (Number(b.system.levels) || 0) - (Number(a.system.levels) || 0)
    || (b.id === original) - (a.id === original))[0];
}

/** Value of a class ScaleValue advancement at a given level (number scale). */
function classScaleAt(cls, identifier, level) {
  const adv = cls?.system?.advancement;
  const list = Array.isArray(adv) ? adv : Object.values(adv?.contents ? Object.fromEntries(adv.contents.map((a) => [a.id, a])) : adv ?? {});
  const sv = list.find((a) => a.type === "ScaleValue" && (a.configuration?.identifier ?? a.identifier) === identifier);
  const scale = sv?.configuration?.scale ?? {};
  const keys = Object.keys(scale).map(Number).filter((l) => l <= level).sort((a, b) => a - b);
  return keys.length ? Number(scale[keys.at(-1)]?.value) || 0 : 0;
}

// Features that a second class must not grant again: keep the first copy.
const MC_SINGLE = ["Cursed Strike", "Cursesight", "Innate Technique", "Unarmored Defense", "Extra Attack"];

async function dedupeMulticlass(actor) {
  if (!actor?.isOwner || jjkClasses(actor).length < 2) return;
  const drop = [];
  for (const name of MC_SINGLE) drop.push(...actor.items.filter((i) => i.type === "feat" && baseName(i) === name).slice(1).map((i) => i.id));
  // One Cursed Energy pool: keep the most used one (it carries the current spent value).
  const pools = actor.items.filter((i) => i.flags?.jjk5e?.cePool && /^Cursed Energy \(/.test(baseName(i)))
    .sort((a, b) => (Number(b.system.uses?.spent) || 0) - (Number(a.system.uses?.spent) || 0));
  drop.push(...pools.slice(1).map((i) => i.id));
  if (drop.length) await actor.deleteEmbeddedDocuments("Item", drop, { jjk5eSync: true });
}

function onPreCreateItem(item, data, options, userId) {
  if (userId !== game.user.id) return;
  const actor = item.parent;
  if (actor?.documentName !== "Actor") return;
  if (game.user.isGM) {
    if (item.flags?.jjk5e?.reversal && !reversalRequirements(actor, item)) {
      item.updateSource({ "flags.jjk5e.gmGranted": true });
    }
    return;
  }
  if (!setting("checkPrereqs") || options?.jjk5eSkipPrereq) return;
  const mc = multiclassProblems(actor, item);
  if (mc.length) {
    ui.notifications.warn(t("Multiclass.Blocked", { name: item.name, list: mc.join("; ") }), { permanent: false });
    if (setting("strictPrereqs")) return false;
  }
  const missing = missingPrereqs(actor, item);
  if (missing.length) {
    ui.notifications.warn(t("Feats.Missing", { name: item.name, list: missing.join("; ") }), { permanent: false });
    // dnd5e advancement creates a level's features and feats in one batch: prerequisites granted in the same
    // batch are not on the actor yet, so never block there (warning only).
    if (setting("strictPrereqs") && !options?.isAdvancement) return false;
  }
}

/* -------------------------------------------- */
/*  Activation groups (Focus, Fury, Reckless…)   */
/* -------------------------------------------- */

function groupEffects(actor, group) {
  const out = [];
  for (const item of actor.items) for (const e of item.effects ?? []) if (e.flags?.jjk5e?.group === group) out.push(e);
  return out;
}

function activeGroups(actor) {
  const set = new Set();
  for (const item of actor.items) for (const e of item.effects ?? []) {
    if (e.flags?.jjk5e?.group && !e.disabled) set.add(e.flags.jjk5e.group);
  }
  return [...set];
}

async function activateGroup(actor, group) {
  const endless = group === "focus" && actor.items.some((i) => baseName(i) === "Endless Focus");
  const rounds = outputRounds(actor, 10);
  const duration = group === "reckless" ? { rounds: 1, turns: 0 } : (endless ? {} : { seconds: 6 * rounds, rounds });
  const start = { startTime: game.time?.worldTime ?? 0, startRound: game.combat?.round ?? null, startTurn: game.combat?.turn ?? null };
  for (const e of groupEffects(actor, group)) {
    await e.update({ disabled: false, duration: { ...duration, ...(Object.keys(duration).length ? start : {}) } });
  }
}

async function endGroup(actor, group) {
  for (const e of groupEffects(actor, group)) if (!e.disabled) await e.update({ disabled: true });
}

/* -------------------------------------------- */
/*  Innate Techniques                            */
/* -------------------------------------------- */

const TECH_PACK = "jjk5e-techniques";

function techniqueLevel(actor) {
  const classes = actor.items.filter((i) => i.type === "class" && i.system.identifier !== "heavenly-restriction");
  return Math.max(0, ...classes.map((c) => Number(c.system.levels) || 0));
}

function characterLevel(actor) {
  return Number(actor.system?.details?.level) || techniqueLevel(actor) || 0;
}

async function techniqueIndex() {
  const packs = preferredCompendia(TECH_PACK);
  if (!packs.length) {
    ui.notifications.error(t("Notify.NoTechPack"));
    return null;
  }
  const entries = new Map();
  for (const pack of packs) {
    const index = await pack.getIndex({ fields: ["flags.jjk5e"] }).catch(err => {
      console.warn(`${MODULE_ID} | technique compendium`, err);
      return [];
    });
    for (const entry of index) if (!entries.has(entry._id)) entries.set(entry._id, { entry, pack });
  }
  return [...entries.values()];
}

const TECHNIQUE_SYNC = new Map();
async function syncTechnique(actor, options = {}) {
  if (!actor?.isOwner) return 0;
  const key = actor.uuid;
  const previous = TECHNIQUE_SYNC.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(() => syncTechniqueOnce(actor,options));
  TECHNIQUE_SYNC.set(key,next);
  try { return await next; }
  finally { if (TECHNIQUE_SYNC.get(key) === next) TECHNIQUE_SYNC.delete(key); }
}
async function syncTechniqueOnce(actor, { notify = true } = {}) {
  if (!actor?.isOwner || isHeavenlyOnly(actor)) return 0;
  const name = canonicalTechnique(actor?.getFlag(MODULE_ID, "technique"));
  if (!name) return 0;
  const lvl = techniqueLevel(actor) || characterLevel(actor);
  const data = await techniqueIndex();
  if (!data) return 0;
  const belongs = item => canonicalTechnique(item.flags?.jjk5e?.technique) === name;
  const owned = new Set(actor.items.filter(belongs).map(baseName));
  const available = data.filter(({ entry }) => belongs(entry) && !entry.flags.jjk5e.reversal &&
    (entry.flags.jjk5e.level ?? 99) <= lvl && !owned.has(baseName(entry)));
  // Original techniques made with the builder live in the world Items directory.
  const customs = (game.items ?? []).filter((i) => i.flags?.jjk5e?.custom && i.flags.jjk5e.technique === name
    && (i.flags.jjk5e.level ?? 99) <= lvl && !owned.has(baseName(i)));
  let langData;
  const docs = [...await Promise.all(available.map(async ({ entry, pack }) => {
    const doc = await pack.getDocument(entry._id);
    if (!doc?.uuid?.startsWith("Compendium.world.")) return doc;
    const src = await itemSource({ _stats: { compendiumSource: doc.uuid } });
    if (!src?.localize) return doc;
    const fresh = await game.packs.get(src.pack)?.getDocument(src.id);
    if (!fresh) return doc;
    langData ??= loadDataLanguage();
    const data = await localizeAutomationSource(fresh.toObject(), src.pack, langData);
    return { flags: data.flags, name: data.name, uuid: doc.uuid, toObject: () => data };
  })), ...customs];
  if (!actor.isOwner || canonicalTechnique(actor.getFlag(MODULE_ID,"technique")) !== name || isHeavenlyOnly(actor)) return 0;
  const latest = new Set(actor.items.filter(belongs).map(baseName));
  const level = techniqueLevel(actor) || characterLevel(actor);
  const toCreate = docs.filter(d=>{ if(!d || latest.has(baseName(d)) || (d.flags?.jjk5e?.level ?? 99) > level) return false; latest.add(baseName(d)); return true; }).map((d) => {
    const obj = d.toObject();
    foundry.utils.setProperty(obj, "_stats.compendiumSource", d.uuid);
    foundry.utils.setProperty(obj, "flags.core.sourceId", d.uuid);
    return obj;
  });
  if (!toCreate.length) return 0;
  const created = await actor.createEmbeddedDocuments("Item", toCreate, { jjk5eSkipPrereq: true });
  if (notify && created.length) ui.notifications.info(t("Notify.Gained", { name: actor.name, list: created.map((d) => d.name).join(", ") }));
  return created.length;
}

async function syncCharacterTechniques(actor) {
  if (!actor?.isOwner) return 0;
  if (!actor.getFlag(MODULE_ID, "technique") && !isHeavenlyOnly(actor)) {
    const roots = new Set(actor.items.map(item => item.flags?.jjk5e?.techniqueRoot).filter(Boolean));
    if (roots.size === 1) await actor.setFlag(MODULE_ID, "technique", roots.values().next().value);
  }
  const added = await syncTechnique(actor);
  const reversals = await syncReversals(actor);
  await applyScaling(actor);
  return added + reversals;
}

function isHeavenlyOnly(actor) {
  const classes = actor.items.filter((i) => i.type === "class");
  return classes.length > 0 && classes.every((c) => c.system.identifier === "heavenly-restriction");
}

const TECHNIQUE_CHOOSERS = new Set();
async function chooseTechnique(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  if (isHeavenlyOnly(actor)) return ui.notifications.warn(t("Notify.HRNoTechnique"));
  const key = actor.uuid;
  if (TECHNIQUE_CHOOSERS.has(key)) return;
  TECHNIQUE_CHOOSERS.add(key);
  try { return await promptTechniqueChoice(actor); }
  finally { TECHNIQUE_CHOOSERS.delete(key); }
}

async function promptTechniqueChoice(actor) {
  const data = await techniqueIndex();
  if (!data) return;
  const customNames = (game.items ?? []).filter((i) => i.flags?.jjk5e?.custom).map((i) => i.flags.jjk5e.technique);
  const names = [...new Set([...data.map(({ entry }) => entry.flags?.jjk5e?.technique), ...customNames]
    .filter(Boolean).map(canonicalTechnique))].sort();
  if (!names.length) return;
  const current = canonicalTechnique(actor.getFlag(MODULE_ID, "technique"));
  const stillCurrent = () => actor.isOwner && !isHeavenlyOnly(actor)
    && canonicalTechnique(actor.getFlag(MODULE_ID, "technique")) === current;
  const options = names.map((n) => `<option value="${esc(n)}" ${n === current ? "selected" : ""}>${esc(n)}</option>`).join("");
  const content = `<p>${t("Technique.Prompt", { name: esc(actor.name), level: techniqueLevel(actor) })}</p>`
    + `<select name="technique" style="width:100%">${options}</select>`
    + (current ? `<p><em>${t("Technique.Current", { name: esc(current) })}</em></p>` : "");
  const choice = canonicalTechnique(await promptField(t("Technique.Title"), content, "technique"));
  if (!names.includes(choice) || !stillCurrent()) return;
  if (choice === current) return syncCharacterTechniques(actor);
  // Preview: the technique's features by level and their CE costs, before anything changes.
  const preview = techniquePreview(data.map(({ entry }) => ({ ...entry, flags: { jjk5e: { ...(entry.flags?.jjk5e ?? {}),
    technique: canonicalTechnique(entry.flags?.jjk5e?.technique) } } })), choice);
  if (preview.length && !(await confirmDialog(t("Technique.Title"), `<p>${t("Tools.TechniquePreview", { name: esc(choice) })}</p>
    <dl class="jjk-tech-preview">${preview.map((row) => `<dt>${t("Tools.Level")} ${row.level}</dt><dd>${row.items.map((i) =>
      `${esc(i.name)}${i.ce ? ` <small>(${i.ce} ${t("CE.Short")})</small>` : ""}`).join(", ")}</dd>`).join("")}</dl>`))) return;
  if (!stillCurrent()) return;
  if (current) {
    const belongs = item => canonicalTechnique(item.flags?.jjk5e?.technique) === current;
    const old = actor.items.filter(belongs);
    const approved = await confirmDialog(t("Technique.Title"),
      `<p>${t("Technique.ChangeConfirm", { from: esc(current), to: esc(choice) })}</p>
       <p>${t("Technique.ChangeRemoves", { n: old.length })}</p>`);
    if (!approved || !stillCurrent()) return;
    const currentItems = actor.items.filter(belongs);
    if (currentItems.length !== old.length || currentItems.some(item => !old.includes(item))) return;
    if (old.length) await actor.deleteEmbeddedDocuments("Item", old.map((i) => i.id));
  }
  await actor.setFlag(MODULE_ID, "technique", choice);
  if (!actor.getFlag(MODULE_ID, "ceAbility")) await chooseCEAbility(actor);
  const added = await syncCharacterTechniques(actor);
  if (!added) ui.notifications.info(t("Notify.TechniqueSet", { name: actor.name, technique: choice }));
}

async function promptCE(mode = "spend", actor) {
  actor = requireActor(actor);
  if (!actor) return;
  const n = await promptNumber(mode === "spend" ? t("CE.SpendTitle") : t("CE.RegainTitle"), t("CE.Amount"));
  if (!n) return;
  return mode === "spend" ? spendCE(actor, n, t("CE.Spent")) : spendCE(actor, -n, t("CE.Regained"));
}

/** Exchange actual unused class Hit Dice for CE (V.6: 1 HD => 1 CE, half total HD cap). */
/** One exchange per confirmed native short rest. An ambiguous write is never retried automatically. */
const REST_EXCHANGE_RESULTS=new WeakSet();
function restExchangePlan(actor, pool, n) {
  if (!pool || !Number.isSafeInteger(n) || n < 1) return null;
  const classes = actor.items.filter(i=>i.type==="class");
  const total = classes.reduce((sum,c)=>sum+Math.max(0,Number(c.system.levels)||0),0);
  if(n>Math.floor(total/2) || n>Math.floor(poolMax(pool)-poolValue(pool))) return null;
  let left=n; const updates=[];
  for(const cls of classes){
    const spent=Number(cls.system.hd?.spent)||0;
    const take=Math.min(left,Math.max(0,(Number(cls.system.levels)||0)-spent));
    if(take){updates.push({_id:cls.id,"system.hd.spent":spent+take});left-=take;}
    if(!left)break;
  }
  if(left)return null;
  const tx=ceTransaction(poolValue(pool),poolMax(pool),-n);
  if(!tx)return null;
  const whole=Math.floor(tx.spent+1e-6);
  updates.push({_id:pool.id,"system.uses.spent":whole,"flags.jjk5e.fractionalSpent":Math.round((tx.spent-whole)*1000)/1000});
  return updates;
}
async function commitRestExchange(actor, restId, n, {requester=null}={}) {
  return queueCE(actor,async()=>{
    if(requester&&(!isActiveGM()||!ceAuthorityEnabled()||!canDirectDomain(requester,actor)))return false;
    const rest=actor.getFlag(MODULE_ID,"shortRestExchange");
    if(!actor.isOwner || rest?.id!==restId || rest.state!=="open" || game.combat?.started) return false;
    if(vowBlocksUsage(actor.effects,{costsCE:true}))return false;
    const pool=findPool(actor);
    if(!pool || cePending(pool))return false;
    const updates=restExchangePlan(actor,pool,n);
    if(!updates)return false;
    // Persist intent before applying the same-actor embedded Item batch.
    // If a write fails or acknowledgement is lost, GM must inspect the journal.
    const before=updates.map(u=>{const item=actor.items.get(u._id);return Object.fromEntries(Object.keys(u).map(k=>[k,k==="_id"?u._id:Number(foundry.utils.getProperty(item,k)??0)]));});
    await actor.setFlag(MODULE_ID,"shortRestExchange",{id:restId,state:"review",amount:n,before,updates});
    try{
      if(requester&&(!isActiveGM()||!canDirectDomain(requester,actor)))throw Error("Rest exchange authority changed");
      if(!restRowsMatch(actor,before))throw Error("Rest resources changed before commit");
      await actor.updateEmbeddedDocuments("Item",updates,{jjk5eCE:true});
      const verified=updates.every(u=>{const item=actor.items.get(u._id);return item&&Object.entries(u).every(([k,v])=>k==="_id"||Number(foundry.utils.getProperty(item,k)??0)===v);});
      if(!verified)throw Error("Rest exchange verification failed");
      await actor.setFlag(MODULE_ID,"shortRestExchange",{id:restId,state:"committed",amount:n});
    }catch(err){
      reportError("short rest CE review",err);
      ui.notifications.error(t("Rest.Uncertain"));
      return false;
    }
    if(setting("ceChat"))try{await chat(actor,`<p><strong>${t("CE.ShortRestLabel",{n})}</strong>: +${n} CE</p>`,privateTo(actor));}catch(err){reportError("rest exchange chat",err);}
    return true;
  });
}
function restRowsMatch(actor,rows){
  return Array.isArray(rows)&&rows.length>0&&rows.every(u=>{
    const item=actor.items.get(u._id);
    return item&&Object.entries(u).every(([k,v])=>k==="_id"||Number(foundry.utils.getProperty(item,k)??0)===v);
  });
}
async function resolveRestExchange(actor){
  if(!isActiveGM()||!restReview(actor))return false;
  return queueCE(actor,async()=>{
    const rec=actor.getFlag(MODULE_ID,"shortRestExchange");
    if(rec?.state!=="review")return false;
    const after=restRowsMatch(actor,rec.updates),before=restRowsMatch(actor,rec.before);
    if(!after&&!before){
      ui.notifications.warn(t("Rest.Mixed"));
      return false;
    }
    const state=after?"committed":"open";
    if(!await confirmDialog(t("Rest.ReconcileTitle"),`<p>${t(after?"Rest.MatchApplied":"Rest.MatchPrior")}</p>`))return false;
    if(!restRowsMatch(actor,after?rec.updates:rec.before))return false;
    await actor.setFlag(MODULE_ID,"shortRestExchange",{id:rec.id,state,amount:after?rec.amount:0});
    return true;
  });
}
async function shortRestCE(actor) {
  actor=requireActor(actor);
  if(!actor?.isOwner)return false;
  const rest=actor.getFlag(MODULE_ID,"shortRestExchange");
  if(rest?.state!=="open" || game.combat?.started){
    ui.notifications.warn(t(rest?.state==="review"?"Rest.InReview":"Rest.NeedShortRest"));
    return false;
  }
  const pool=findPool(actor);
  // Each refusal says why: a silent button reads as broken.
  if(!pool){ui.notifications.warn(t("Panel.NoPool"));return false;}
  if(cePending(pool)){ui.notifications.warn(t("Notify.CEPendingRest"));return false;}
  if(vowBlocksUsage(actor.effects,{costsCE:true})){ui.notifications.warn(t("Notify.VowBlocksCE"));return false;}
  const total=actor.items.filter(i=>i.type==="class").reduce((n,c)=>n+(Number(c.system.levels)||0),0);
  let cap=Math.floor(total/2);
  while(cap>0&&!restExchangePlan(actor,pool,cap))cap--;
  if(cap<1){ui.notifications.warn(t("Notify.NoHitDice"));return false;}
  const n=await promptNumber(t("CE.ShortRestTitle"),t("CE.ShortRestPrompt",{cap}));
  if(!Number.isSafeInteger(n)||n<1||n>cap)return false;
  if(!await confirmDialog(t("CE.ShortRestTitle"),`<p>${t("Rest.Confirm",{n})}</p>`))return false;
  if(ceAuthorityEnabled()&&!isActiveGM())return ceAuthorityRequest("restExchange",{actorUuid:actor.uuid,restId:rest.id,amount:n});
  return commitRestExchange(actor,rest.id,n);
}

/** GM-side handlers for player requests (filled where each feature lives; see GM_EXTRA). */
const GM_EXTRA_LATE = {};
async function negativeEmotion(actor) {
  actor = requireActor(actor);
  if (!actor || !actor.isOwner) return false;
  const pool = findPool(actor);
  if (!pool) { ui.notifications.warn(t("Panel.NoPool")); return false; }
  if (poolValue(pool) >= poolMax(pool)) { ui.notifications.info(t("CE.AlreadyFull")); return false; }
  // V6: the GM adjudicates genuine danger and the qualifying event. Players send the request to the GM.
  if (!game.user.isGM) return viaGM("negEmotion", { actorUuid: actor.uuid });
  const pb = Number(actor.system.attributes?.prof) || 2;
  const confirmed = await confirmDialog(t("CE.NegativeEmotion"),
    `<p>${esc(actor.name)} — ${pb} ${t("CE.Short")}</p><p>${t("CE.NegativeEmotionConfirm")}</p>`);
  if (!confirmed) return false;
  return spendCE(actor, -pb, t("CE.NegativeEmotion"));
}
/** GM side of a player's Negative Emotion request: handleGMRequest already asked the GM to confirm the trigger. */
GM_EXTRA_LATE.negEmotion = async ({ actorUuid }) => {
  const actor = await fromUuid(actorUuid).catch(() => null);
  const pool = findPool(actor);
  if (!actor || !pool || poolValue(pool) >= poolMax(pool)) return false;
  return spendCE(actor, -(Number(actor.system.attributes?.prof) || 2), t("CE.NegativeEmotion"));
};

/* -------------------------------------------- */
/*  Level scaling                                */
/* -------------------------------------------- */

const CE_TOKEN = "max(@abilities.wis.mod, @abilities.cha.mod)";

function laserLightDicePerCE(level) {
  if (level >= 18) return 3;
  if (level >= 11) return 2;
  return level >= 6 ? 1 : 0;
}

/** Return whether the item's first damage part changed at this level. */
function setDamageTier(part, tiers, level, laserLight) {
  const formula = tiers.filter(([minimum]) => minimum <= level).at(-1)?.[1];
  const match = formula?.match(/^(\d+)d(\d+)$/);
  if (!part || !match) return false;
  const dice = Number(match[1]), die = Number(match[2]);
  const perCE = laserLightDicePerCE(level);
  const scalingChanged = laserLight && (part.scaling?.mode !== "whole" || part.scaling?.number !== perCE);
  if (part.number === dice && part.denomination === die && !scalingChanged) return false;
  part.number = dice;
  part.denomination = die;
  if (scalingChanged) part.scaling = { mode: "whole", number: perCE };
  return true;
}

async function applyScaling(actor) {
  if (!actor?.isOwner) return;
  const lvl = techniqueLevel(actor) || characterLevel(actor);
  for (const item of actor.items) {
    const table = item.flags?.jjk5e?.dmgScale;
    if (!table) continue;
    const src = item.toObject().system.activities ?? {};
    const update = {};
    for (const [aid, tiers] of Object.entries(table)) {
      const parts = src[aid]?.damage?.parts;
      if (!parts?.length) continue;
      const laserLight = item.flags.jjk5e.laserLightScaling && item.flags.jjk5e.ceSteps?.[aid];
      if (setDamageTier(parts[0], tiers, lvl, laserLight)) update[`system.activities.${aid}.damage.parts`] = parts;
    }
    if (Object.keys(update).length) await item.update(update);
  }
  const rollData = actor.getRollData();
  for (const item of actor.items) {
    for (const effect of item.effects ?? []) {
      const lt = effect.flags?.jjk5e?.levelTable;
      if (lt) {
        const cls = actor.items.find((i) => i.type === "class" && i.system.identifier === lt.class);
        const lvl = lt.class === "*" ? characterLevel(actor) : (Number(cls?.system.levels) || 0);
        const row = lt.table.filter(([l]) => l <= lvl).pop();
        const v = String(row ? row[1] : 0);
        const keys = lt.keys ?? null;
        const changes = effChanges(effect).map((c) => (!keys || keys.includes(c.key) ? { ...c, value: v } : c));
        if (changes.some((c, i) => c.value !== effChanges(effect)[i].value)) await effect.update(fxChanges(changes));
      }
    }
  }
  for (const item of actor.items) {
    for (const effect of item.effects ?? []) {
      const key = effect.flags?.jjk5e?.scaleKey;
      if (!key) continue;
      const sv = foundry.utils.getProperty(rollData, `scale.${key}`);
      const value = Number(sv?.value ?? sv);
      if (!Number.isFinite(value)) continue;
      const changes = effChanges(effect).map((c) => ({ ...c, value: String(value) }));
      if (changes.some((c, i) => c.value !== effChanges(effect)[i].value)) await effect.update(fxChanges(changes));
    }
  }
  const ab = actor.getFlag(MODULE_ID, "ceAbility");
  const abTok = `@abilities.${ab ?? ceAbility(actor)}.mod`;
  const bonusParts = actor.items.map((i) => i.flags?.jjk5e?.ceMaxBonus).filter((b) => b !== undefined && b !== null && b !== 0)
    .map((b) => (typeof b === "number" ? String(b) : `(${String(b).split(CE_TOKEN).join(abTok)})`));
  // Binding vows that raise (or lower) maximum CE
  const vowCE = getVows(actor).filter((v) => v.active)
    .flatMap((v) => v.terms ?? []).filter((x) => x.type === "ceMax").reduce((sum, x) => sum + (Number(x.value) || 0), 0);
  if (vowCE) bonusParts.push(`(${vowCE})`);
  // Multiclassing: only the highest level class's Cursed Energy, scaling with the total character level.
  const mcClass = ceClass(actor);
  const mcBase = mcClass ? `${classScaleAt(mcClass, "cursed-energy", characterLevel(actor))} + ${CE_TOKEN}`
    + (mcClass.system.identifier === "support-specialist" ? " + @prof" : "") : null;
  for (const pool of actor.items.filter((i) => i.flags?.jjk5e?.cePool)) {
    const srcMax = String(pool.toObject().system.uses?.max ?? "");
    let base = (mcBase && /^Cursed Energy \(/.test(baseName(pool)) ? mcBase : null) ?? pool.flags.jjk5e.baseMax ?? srcMax;
    if (ab) base = base.split(CE_TOKEN).join(`@abilities.${ab}.mod`);
    const desired = bonusParts.length ? `${base} + ${bonusParts.join(" + ")}` : base;
    // The multiclass base is recomputed every time; keep the pool's own formula stored for single-class use.
    const keep = mcBase && base === mcBase ? (pool.flags.jjk5e.baseMax ?? srcMax) : base;
    if (desired !== srcMax || pool.flags.jjk5e.baseMax !== keep) {
      await pool.update({ "system.uses.max": desired, "flags.jjk5e.baseMax": keep });
    }
  }
  if (ab) {
    for (const item of actor.items) {
      if (item.flags?.jjk5e?.cePool) continue;
      const json = JSON.stringify(item.toObject().system);
      if (!json.includes(CE_TOKEN)) continue;
      await item.update({ system: JSON.parse(json.split(CE_TOKEN).join(`@abilities.${ab}.mod`)) });
    }
  }
  await applyCEEffects(actor);
  await syncResource(actor);
}

const UD_NAMES = ["unarmored defense", "restrained body", "hard shell", "integrated armor"];

/** Effects whose values depend on the CE modifier, and the CE score bonus (Immense Cursed Energy). */
async function applyCEEffects(actor) {
  const ab = ceAbility(actor);
  const mod = `@abilities.${ab}.mod`;
  const hasUD = actor.items.some((i) => UD_NAMES.includes(baseName(i).toLowerCase()) && i.flags?.jjk5e);
  for (const item of actor.items) {
    for (const effect of item.effects ?? []) {
      const tpls = effect.flags?.jjk5e?.ceChanges;
      let changes = effChanges(effect);
      let dirty = false;
      if (tpls?.length) {
        changes = tpls.map((c) => ({ key: c.key, mode: c.mode, priority: null,
          value: c.tpl.replace("{CEHALF}", hasUD ? `ceil(${mod} / 2)` : mod).replace("{CE}", mod) }));
        dirty = JSON.stringify(changes.map((c) => c.value)) !== JSON.stringify(effChanges(effect).map((c) => c.value));
      } else if (effChanges(effect).some((c) => String(c.value).includes(CE_TOKEN))) {
        changes = effChanges(effect).map((c) => ({ ...c, value: String(c.value).split(CE_TOKEN).join(mod) }));
        dirty = true;
      }
      if (dirty) await effect.update(fxChanges(changes));
    }
    const bonus = Number(item.flags?.jjk5e?.ceScoreBonus) || 0;
    if (!bonus) continue;
    const key = `system.abilities.${ab}.value`;
    const existing = item.effects?.find((e) => e.flags?.jjk5e?.kind === "ceScore");
    const data = { name: `${item.name}: CE score +${bonus}`, img: item.img, transfer: true, disabled: false,
      changes: [{ key, mode: 2, value: String(bonus), priority: null }], flags: { jjk5e: { kind: "ceScore" } } };
    if (!existing) await item.createEmbeddedDocuments("ActiveEffect", [fxData(data)]);
    else if (effChanges(existing)[0]?.key !== key) await existing.update(fxChanges(data.changes));
  }
}

async function chooseCEAbility(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner || isHeavenlyOnly(actor)) return null;
  const a = actor.system.abilities;
  const current = ceAbility(actor);
  const content = `<p>${t("CE.AbilityPrompt", { name: esc(actor.name) })}</p>`
    + `<select name="ability" style="width:100%">`
    + `<option value="wis" ${current === "wis" ? "selected" : ""}>${t("Common.Wisdom")} (${a.wis?.mod ?? 0})</option>`
    + `<option value="cha" ${current === "cha" ? "selected" : ""}>${t("Common.Charisma")} (${a.cha?.mod ?? 0})</option></select>`;
  const choice = await promptField(t("CE.AbilityTitle"), content, "ability");
  if (!["wis","cha"].includes(choice) || !actor.isOwner || isHeavenlyOnly(actor)) return null;
  const old = actor.getFlag(MODULE_ID, "ceAbility");
  await actor.update({ "system.attributes.spellcasting": choice, [`flags.${MODULE_ID}.ceAbility`]: choice });
  if (old && old !== choice) {
    const from = `@abilities.${old}.mod`;
    for (const item of actor.items) {
      const json = JSON.stringify(item.toObject().system);
      if (item.flags?.jjk5e && json.includes(from)) {
        await item.update({ system: JSON.parse(json.split(from).join(`@abilities.${choice}.mod`)) });
      }
      const bm = item.flags?.jjk5e?.baseMax;
      if (bm?.includes(from)) await item.update({ "flags.jjk5e.baseMax": bm.split(from).join(`@abilities.${choice}.mod`) });
    }
  }
  await applyScaling(actor);
  ui.notifications.info(t("Notify.CEAbility", { name: actor.name, ability: choice.toUpperCase() }));
  return choice;
}

/* -------------------------------------------- */
/*  Black Flash & The Zone                       */
/* -------------------------------------------- */

const handledRolls = new WeakSet();

/** Wait for Dice So Nice to finish showing a message's dice (at most 4 s); resolves at once without it. */
async function waitForDice(message, cap = 4000) {
  const dice3d = game.dice3d;
  if (!message?.id || typeof dice3d?.waitFor3DAnimationByMessageID !== "function") return false;
  return Promise.race([Promise.resolve(dice3d.waitFor3DAnimationByMessageID(message.id)).catch(() => false),
    new Promise((resolve) => setTimeout(() => resolve(false), cap))]);
}

async function onAttackRoll(rolls, subject) {
  if (!setting("blackFlash")) return;
  const roll = Array.isArray(rolls) ? rolls[0] : rolls;
  if (!roll || handledRolls.has(roll)) return;
  handledRolls.add(roll);
  const activity = subject?.activity ?? subject;
  const actor = activity?.actor ?? activity?.item?.actor ?? activity?.parent?.actor;
  if (!actor?.isOwner) return;
  // A new attack always settles the previous Black Flash: a pending ×3 never carries over to another attack.
  if (actor.getFlag(MODULE_ID, "pendingBlackFlash")) await actor.unsetFlag(MODULE_ID, "pendingBlackFlash");
  // V.6 gives Black Flash to sorcerers (player characters). The GM may extend it to summons (setting summonBlackFlash).
  const summoned = !!(actor.flags?.dnd5e?.summon?.origin || actor.getActiveTokens?.()?.some((tk) => (tk.document ?? tk)?.flags?.[MODULE_ID]?.summon));
  const actorType = actor.type === "character" || (summoned && setting("summonBlackFlash")) ? "character" : actor.type;
  if (!blackFlashEligible({ critical: roll.isCritical, attackType: activity?.attack?.type?.value, actionType: activity?.actionType,
    actorType, heavenlyOnly: isHeavenlyOnly(actor) })) return;
  const stacks = Number(zoneEffect(actor)?.flags?.jjk5e?.zone) || 0;
  // One value per item, however many effects the item carries (no feature counts twice).
  const target = blackFlashTarget({ zoneStacks: stacks, itemRanges: actor.items.map((i) => Number(i.flags?.jjk5e?.blackFlashRange) || 0) });
  const check = await new Roll("1d20").evaluate();
  const face = check.dice?.[0]?.results?.find((r) => r.active !== false)?.result ?? check.total;
  // Chosen by the Sparks: every critical hit is a Black Flash.
  const always = actor.items.some((i) => i.flags?.jjk5e?.alwaysBlackFlash);
  const success = blackFlashSucceeds(face, target, always);
  const Chat = docClass("ChatMessage");
  const checkMsg = await check.toMessage({
    speaker: Chat.getSpeaker({ actor }),
    flavor: `<strong>${t("BlackFlash.Check")}</strong> (${t("BlackFlash.Needs", { target })})`
      + (success ? `<h3 class="jjk-bf-title">⚡ BLACK FLASH ⚡</h3><p>${t("BlackFlash.Success")}</p>` : "")
  });
  if (!success) return;
  const eventId = `bf:${checkMsg?.id ?? foundry.utils.randomID()}`;
  // The ×3 damage must be armed before the damage roll; the rest (waiting for Dice So Nice, the breakthrough and
  // The Zone) runs without holding Midi-QOL's workflow, which awaits this hook (2.29.4: faster Midi attacks).
  if (setting("blackFlashDamage")) await actor.setFlag(MODULE_ID, "pendingBlackFlash", { activityUuid: activity?.uuid ?? null, eventId, at: Date.now() });
  const finish = (async () => {
    // With Dice So Nice, the flash (sound, shake, animation) lands when the die stops, not while it is still rolling.
    await waitForDice(checkMsg);
    const done = await addBreakthrough(actor, 1, "Black Flash", { kind: "blackFlash", eventId, item: activity?.item?.name,
      technique: activity?.item?.flags?.jjk5e?.technique });
    if (done?.added && isActiveGM()) await bumpStat(actor, "bf").catch(() => null);
  })();
  finish.catch((err) => reportError("black flash", err));
  BF_PENDING.add(finish);
  finish.finally(() => BF_PENDING.delete(finish)).catch(() => null);
}
/** Black Flash follow-ups still running (tests and the hotkey wait on them; Midi-QOL does not). */
const BF_PENDING = new Set();

/**
 * The Zone (V.6): gained after a breakthrough for 1 minute; its benefits stack every Black Flash. Recoveries
 * (Technique Burnout, the RCT healing pool, one level of Reduced Output) run once per breakthrough event: the event is
 * marked "recovered" in the ledger first, so a reload, a retried hook or an effect update never repeats them.
 */
async function enterZone(actor, { kind, eventId }) {
  if (!actor?.isOwner || !BT_GRANTS_ZONE.has(kind)) return false;
  const marked = await queueCE(actor, async () => {
    const m = markRecovered(readLedger(actor.flags?.[MODULE_ID]), eventId);
    if (m) await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: m }, { jjk5eLedger: true });
    return m;
  });
  if (!marked) return false;
  const zone = zoneEffect(actor);
  const stacks = Number(zone?.flags?.jjk5e?.zone) || 0;
  const next = zoneAfter({ stacks, kind });
  // "+1 Critical Range" per stack, on top of the actor's own range (e.g. Improved Critical 19 → 18).
  // The base is read before the first Zone exists and kept on the effect for later stacks.
  const baseOf = (key) => clamp(Number(zone?.flags?.jjk5e?.[`base_${key}`])
    || Number(foundry.utils.getProperty(actor, `flags.dnd5e.${key}`)) || 20, 2, 20);
  const wBase = baseOf("weaponCriticalThreshold"), sBase = baseOf("spellCriticalThreshold");
  const th = zoneThresholds({ stacks: next, weaponBase: wBase, spellBase: sBase });
  const remaining = Number(zone?.duration?.remaining);
  const keep = zone && !setting("zoneRefresh") && remaining > 0;
  await setKindEffect(actor, "zone", {
    name: `${t("Zone.Name")}${next > 1 ? ` ×${next}` : ""}`, img: `${ICONS}/zone.svg`,
    duration: keep ? { rounds: Math.max(1, Math.ceil(remaining / 6)), seconds: Math.ceil(remaining) } : { rounds: 10, seconds: 60 },
    changes: [
      { key: "flags.dnd5e.weaponCriticalThreshold", mode: 3, value: String(th.weapon) },
      { key: "flags.dnd5e.spellCriticalThreshold", mode: 3, value: String(th.spell) }
    ],
    description: `<p>${t("Zone.Description")}</p>`,
    flags: { jjk5e: { zone: next, base_weaponCriticalThreshold: wBase, base_spellCriticalThreshold: sBase, events: [...(zone?.flags?.jjk5e?.events ?? []).slice(-19), eventId] } }
  });
  // Recover Reverse Cursed Energy Pool.
  for (const item of actor.items.filter((i) => /Reverse Cursed Technique \(Healing Pool\)/i.test(baseName(i)))) {
    if (Number(item.system?.uses?.spent) > 0) await item.update({ "system.uses.spent": 0 });
  }
  // Recover Technique Burnout; read and subtract the Output Burnout levels here (one write), so the burnout delete
  // hook does not race this one. Then lower Reduced Output by 1 level.
  const added = Number(actor.getFlag(MODULE_ID, "burnoutRO")) || 0;
  const burnout = actor.effects.filter((e) => e.flags?.jjk5e?.kind === "burnout" || e.flags?.jjk5e?.burnout).map((e) => e.id);
  const ro = Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0;
  const fromBurnout = burnout.length ? added : 0;
  if (fromBurnout) await actor.unsetFlag(MODULE_ID, "burnoutRO");
  if (burnout.length) await actor.deleteEmbeddedDocuments("ActiveEffect", burnout, { jjk5eZone: true });
  const roNext = reducedOutputAfter({ current: ro, fromBurnout });
  if (roNext !== ro) await setReducedOutput(actor, roNext);
  Hooks.callAll("jjk5e.zone", actor, { stacks: next, kind, eventId });
  return true;
}

function traitChoice(actor, flag) {
  for (const item of actor.items) {
    const e = item.effects?.find((x) => x.flags?.jjk5e?.[flag] && !x.disabled);
    if (e) return e.flags.jjk5e[flag];
  }
  return null;
}

function addPart(config, part) {
  const roll = config?.rolls?.[0];
  if (!roll) return;
  roll.parts ??= [];
  roll.parts.push(part);
}

function onPreRollAttack(config, message) {
  const actor = config?.subject?.actor ?? config?.subject?.item?.actor;
  if (!actor) return;
  maximumNativeAttack(config, message);
  const summonBonus = Number(actor.token?.flags?.jjk5e?.maximumSummon?.attack);
  if (summonBonus > 0) addPart(config, String(summonBonus));
  const outer = !!config.advantage;
  let sources = 0;
  if (setting("zoneAdvantage") && zoneEffect(actor) && !zoneEffect(actor).disabled) { config.advantage = true; sources++; }
  // Activities whose attack is always made with advantage (Hyperspeed: Light Beam).
  if ((config?.subject?.item?.flags?.jjk5e?.attackAdvantage ?? []).includes(config?.subject?.id)) { config.advantage = true; sources++; }
  if (actor.getFlag?.(MODULE_ID, "applauseAdvantage")) {
    config.advantage = true; sources++;
    if (actor.isOwner) actor.unsetFlag(MODULE_ID, "applauseAdvantage").catch((err) => reportError("round of applause", err));
  }
  const melee = (config?.subject?.attack?.type?.value ?? config?.subject?.actionType) === "melee"
    || ["mwak", "msak"].includes(config?.subject?.actionType);
  if (melee && activeGroups(actor).includes("reckless")) { config.advantage = true; sources++; }
  if (isRawCE(config?.subject?.item, config?.subject?.id) && traitChoice(actor, "ceTrait") === "rough") addPart(config, "1");
  // Lance: disadvantage against a target within 5 ft.
  if (config?.subject?.item?.flags?.jjk5e?.closeDisadvantage) {
    const me = actor.getActiveTokens?.()?.[0];
    if (me && [...(game.user?.targets ?? [])].some((t) => tokenDistance(me, t) <= 5)) config.disadvantage = true;
  }
  // Incomplete Domain: advantage on technique attack rolls while it is open.
  if (config?.subject?.item?.flags?.jjk5e?.technique && getDomain(actor)?.incomplete && domainOpen(actor)) { config.advantage = true; sources++; }
  config.jjkOuterAdvantage = outer;
  optionalAttack(config, actor, sources);
  delete config.jjkOuterAdvantage;
  applySureHit(actor, config);
}

/** Incomplete Domain (Improved Hit): creatures inside roll saves against the caster's innate technique with
 * disadvantage. The source is read from the activation card dnd5e links to the save (message.system.origin). */
function incompleteDomainSave(config, message) {
  const id = message?.data?.system?.origin;
  const card = id ? game.messages?.get?.(id) : null;
  const activity = card?.getAssociatedActivity?.();
  const caster = activity?.actor;
  if (!caster || !activity.item?.flags?.jjk5e?.technique) return;
  const state = getDomain(caster);
  if (!state?.incomplete || !domainOpen(caster)) return;
  const saver = config?.subject;
  const token = saver?.token ?? saver?.getActiveTokens?.()?.[0];
  if (!token || saver?.uuid === caster.uuid || !insideDomain(state, token) || domainWard(token)) return;
  config.disadvantage = true;
}

/** Defensive weapons: +1 AC from one equipped weapon at a time. Extra equipped copies get their effect disabled. */
async function syncDefensive(actor) {
  if (!actor?.isOwner || actor.documentName !== "Actor") return;
  let kept = false;
  const updates = [];
  for (const item of actor.items) {
    for (const e of item.effects ?? []) {
      if (!e.flags?.jjk5e?.defensive) continue;
      const equipped = !!item.system?.equipped;
      const active = equipped && !kept;
      if (active) kept = true;
      const disabled = equipped && !active;
      if (e.disabled !== disabled) updates.push(e.update({ disabled }));
    }
  }
  await Promise.all(updates);
}
const isDefensive = (item) => item?.effects?.some?.((e) => e.flags?.jjk5e?.defensive);

function rawCEDamageBonus(actor) {
  const mastery = traitChoice(actor, "ceMastery");
  const trait = traitChoice(actor, "ceTrait");
  const parts = [];
  if (mastery === "rough") parts.push(`2 + @abilities.${ceAbility(actor)}.mod`);
  else if (trait === "rough") parts.push("2");
  if (trait === "elemental") parts.push("@prof");
  return parts;
}

/* ---- Domain Refinement: gains (V.6 Methods of Refinement) and active benefits ---- */
const DAY_SECONDS = 86400, MONTH_SECONDS = 30 * DAY_SECONDS;
/* ---- Session statistics (GM): CE spent, Black Flashes, domains opened, clashes won ---- */
async function bumpStat(actor, key, n = 1, extra = {}) {
  if (!isActiveGM() || !actor?.uuid || !n) return;
  const stats = { ce: 0, bf: 0, domains: 0, clashes: 0, ...(actor.getFlag(MODULE_ID, "sessionStats") ?? {}), ...extra };
  stats[key] = Math.round(((Number(stats[key]) || 0) + n) * 1000) / 1000;
  await actor.setFlag(MODULE_ID, "sessionStats", stats);
}
function openSessionStats() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const rows = [...(game.actors ?? [])].map((a) => [a, a.getFlag(MODULE_ID, "sessionStats")]).filter(([, st]) => st)
    .sort((x, y) => (y[1].ce || 0) - (x[1].ce || 0));
  const body = rows.length ? `<table class="jjk-refinement-log"><thead><tr><th>${t("Stats.Actor")}</th><th>${t("Stats.CE")}</th><th>${t("Stats.BF")}</th><th>${t("Stats.Domains")}</th><th>${t("Stats.Clashes")}</th></tr></thead><tbody>`
    + rows.map(([a, st]) => `<tr><td>${esc(a.name)}</td><td>${st.ce || 0}</td><td>${st.bf || 0}</td><td>${st.domains || 0}</td><td>${st.clashes || 0}</td></tr>`).join("") + "</tbody></table>"
    : `<p class="hint">${t("Stats.Empty")}</p>`;
  return foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Stats.Title") }, position: { width: 560 }, rejectClose: false,
    content: body, buttons: [{ action: "ok", label: t("Common.OK"), default: true }, { action: "reset", label: t("Stats.Reset") }] })
    .then(async (choice) => {
      if (choice !== "reset" || !(await confirmDialog(t("Stats.Reset"), `<p>${t("Stats.ResetHint")}</p>`))) return;
      for (const [a] of rows) await a.unsetFlag(MODULE_ID, "sessionStats");
    });
}

/* ---- Export / import of an actor's JJK data (refinement, vows, diary, domain profile…) ---- */
const JJK_EXPORT_KEYS = ["refinement", "breakthroughs", "breakthroughLog", "ceAbility", "domainLethal", "customDomainProfile", "vows", "refinementLog",
  "domainSuperiority", "career", "reputation", "missions", "soulAwareness", "limbs", "school"];
async function exportJJK(actor) {
  if (!actor?.isOwner) return;
  const data = { module: MODULE_ID, version: game.modules.get(MODULE_ID)?.version ?? "", actor: actor.name,
    flags: Object.fromEntries(JJK_EXPORT_KEYS.map((k) => [k, actor.getFlag(MODULE_ID, k)]).filter(([, v]) => v !== undefined)) };
  const text = JSON.stringify(data, null, 2);
  const save = globalThis.foundry?.utils?.saveDataToFile ?? globalThis.saveDataToFile;
  if (typeof save === "function") save(text, "application/json", `jjk5e-${actor.name.replace(/[^\w-]+/g, "_")}.json`);
  return text;
}
async function importJJK(actor, text = null) {
  if (!actor?.isOwner) return false;
  text ??= await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Transfer.Import") }, rejectClose: false,
    content: `<p>${t("Transfer.ImportHint")}</p><input type="file" name="file" accept=".json,application/json" style="width:100%">
      <p><em>${t("Tools.ImportOrPaste")}</em></p><textarea name="json" rows="10" style="width:100%"></textarea>`,
    ok: { label: t("Transfer.Import"), callback: async (e, b) => {
      const file = b.form.elements.file?.files?.[0];
      return file ? await file.text() : b.form.elements.json.value;
    } } });
  if (!text) return false;
  let data;
  try { data = JSON.parse(text); } catch { ui.notifications.warn(t("Transfer.Invalid")); return false; }
  if (data?.module !== MODULE_ID || !data.flags || typeof data.flags !== "object") { ui.notifications.warn(t("Transfer.Invalid")); return false; }
  const clean = {};
  for (const k of JJK_EXPORT_KEYS) if (k in data.flags) clean[k] = data.flags[k];
  if ("refinement" in clean) clean.refinement = clamp(Number(clean.refinement) || 1, 1, 1000);
  if ("breakthroughs" in clean || "breakthroughLog" in clean) {
    // The ledger is the source of truth: an imported number alone becomes a legacy entry; the mirror follows the ledger.
    const ledger = readLedger({ breakthroughs: clean.breakthroughs, [BT_FLAG]: clean.breakthroughLog });
    clean.breakthroughLog = ledger;
    clean.breakthroughs = ledgerTotal(ledger);
  }
  if ("customDomainProfile" in clean && !validateDomainProfile(clean.customDomainProfile)) delete clean.customDomainProfile;
  for (const k of ["vows", "refinementLog", "domainSuperiority"]) if (k in clean && !Array.isArray(clean[k])) delete clean[k];
  if ("school" in clean && (!clean.school || typeof clean.school !== "object" || Array.isArray(clean.school))) delete clean.school;
  if (!Object.keys(clean).length) { ui.notifications.warn(t("Transfer.Invalid")); return false; }
  if (!(await confirmDialog(t("Transfer.Import"), `<p>${t("Transfer.Confirm", { name: esc(actor.name), keys: Object.keys(clean).join(", ") })}</p>`))) return false;
  await actor.update({ [`flags.${MODULE_ID}`]: clean });
  ui.notifications.info(t("Transfer.Done", { name: actor.name }));
  return true;
}

/* ---- GM: one-click sorcerer NPC by grade (same CR bands as curses), with a CE pool ---- */
async function createSorcerer(grade = null) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  grade ??= await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Sorcerer.Generate") }, rejectClose: false,
    content: `<label>${t("Mission.Grade")}<select name="grade">${GRADES.map((g) => `<option value="${g}">${esc(gradeLabel(g))}</option>`).join("")}</select></label>`,
    ok: { label: t("Mission.Roll"), callback: (e, b) => b.form.elements.grade.value } });
  if (!grade) return null;
  const data = curseData({ grade, kind: "vengeful", name: t("Sorcerer.Name", { grade: gradeLabel(grade) }) });
  const cr = Number(data.system?.details?.cr) || 1;
  // People, not curses: drop the spiritual traits and give them cursed energy and a refinement by grade.
  data.items = (data.items ?? []).filter((i) => i.type === "weapon" || /Multiattack|Ataque múltiple|technique|técnica/i.test(i.name));
  data.items.push({ name: "Cursed Energy (NPC)", type: "feat", img: `${ICONS}/ce.svg`,
    system: { description: { value: `<p>${t("Sorcerer.Pool")}</p>` }, type: { value: "monster", subtype: "" }, activities: {},
      uses: { max: String(Math.max(4, Math.round(cr * 3 + 4))), spent: 0, recovery: [{ period: "lr", type: "recoverAll" }] } },
    flags: { jjk5e: { cePool: true } } });
  data.system.abilities.wis = { value: clamp(12 + Math.floor(cr / 2), 1, 30) };
  data.flags = { ...(data.flags ?? {}), jjk5e: { ...(data.flags?.jjk5e ?? {}), ceAbility: "wis", refinement: { 4: 1, 3: 1, 2: 50, 1: 150, special: 400 }[grade] ?? 1, generatedSorcerer: true } };
  delete data.system?.traits;
  let folder = game.folders?.find?.((f) => f.type === "Actor" && f.name === t("Sorcerer.Folder"));
  try { folder ??= await docClass("Folder").create({ name: t("Sorcerer.Folder"), type: "Actor", color: "#3b1f63" }); } catch { /* */ }
  const actor = await docClass("Actor").create({ ...data, folder: folder?.id ?? null });
  ui.notifications.info(t("Sorcerer.Created", { name: actor?.name ?? data.name, cr }));
  return actor;
}

/** Where we are in time: the current combat turn, or the world time outside combat. */
function turnStamp() {
  const c = game.combat;
  return c?.started ? { combat: c.id, round: c.round, turn: c.turn } : { time: Number(game.time?.worldTime) || 0 };
}
/** 0.2 Second Expansion is armed for this turn only (or one minute of world time outside combat). */
function quickArmed(actor) {
  const f = actor?.getFlag?.(MODULE_ID, "quickDomain");
  if (!f) return false;
  if (f === true) return true;
  const now = turnStamp();
  if (f.combat) return f.combat === now.combat && f.round === now.round && f.turn === now.turn;
  return Number.isFinite(f.time) && !now.combat && (Number(game.time?.worldTime) || 0) - f.time < 60;
}
/** Refinement diary: the last 60 changes (world time, amount, reason, total). */
async function logRefinement(actor, n, total, reason, detail = "") {
  const log = actorFlagArray(actor, "refinementLog").slice(-59);
  await actor.setFlag(MODULE_ID, "refinementLog", [...log, { at: Number(game.time?.worldTime) || 0, n, total, reason, detail: String(detail).slice(0, 80) }]);
}
function openRefinementLog(actor) {
  const rows = actorFlagArray(actor, "refinementLog").slice().reverse();
  const when = (sec) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return t("Domain.LogWhen", { d: d + 1, h: String(h).padStart(2, "0"), m: String(m).padStart(2, "0") }); };
  const body = rows.length ? `<table class="jjk-refinement-log"><thead><tr><th>${t("Domain.LogDate")}</th><th>${t("Domain.LogReason")}</th><th>${t("Domain.LogChange")}</th><th>${t("Domain.LogTotal")}</th></tr></thead><tbody>`
    + rows.map((r) => `<tr><td>${when(Number(r.at) || 0)}</td><td>${esc(t(`Domain.LogReason${r.reason}`))}${r.detail ? ` · ${esc(r.detail)}` : ""}</td>`
      + `<td class="${r.n >= 0 ? "up" : "down"}">${r.n >= 0 ? "+" : ""}${r.n}</td><td><strong>${r.total}</strong></td></tr>`).join("") + "</tbody></table>"
    : `<p class="hint">${t("Domain.LogEmpty")}</p>`;
  return foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: `${t("Domain.Log")}: ${actor.name}` },
    position: { width: 520 }, rejectClose: false, content: `<p>${t("Domain.LogNow", { total: refinementOf(actor) })}</p>${body}`, ok: { label: t("Common.OK") } });
}
async function addRefinement(actor, amount, reasonKey, data = {}) {
  const before = refinementOf(actor);
  const after = clamp(before + amount, 1, 1000);
  if (after === before) return 0;
  await actor.setFlag(MODULE_ID, "refinement", after);
  const reason = { "Domain.TrainDoneChat": "Training", "Domain.CasualtyChat": "Casualty", "Domain.SuperiorityChat": "Superiority" }[reasonKey] ?? "Other";
  await logRefinement(actor, after - before, after, reason, data.target ?? "");
  await chat(actor, `<p><i class="fas fa-circle-half-stroke"></i> ${t(reasonKey, { name: esc(actor.name), n: after - before, total: after, ...data })}</p>`).catch(() => null);
  return after - before;
}
/** Training: once per day, spend CE up to your CE modifier; each point adds one refinement point. */
async function trainRefinement(actor) {
  const day = Math.floor((Number(game.time?.worldTime) || 0) / DAY_SECONDS);
  if (actor.getFlag(MODULE_ID, "refinementTrainingDay") === day) return ui.notifications?.warn?.(t("Domain.TrainDone"));
  const cap = Math.min(Math.max(0, ceMod(actor)), Math.floor(poolValue(findPool(actor))));
  if (cap < 1) return ui.notifications?.warn?.(t("Domain.TrainNoCE"));
  const n = clamp(Math.floor(Number(await promptNumber(t("Domain.Train"), t("Domain.TrainPrompt", { max: cap }), cap)) || 0), 0, cap);
  if (!n) return;
  if (await spendCE(actor, n, t("Domain.Train")) === false) return;
  await actor.setFlag(MODULE_ID, "refinementTrainingDay", day);
  await addRefinement(actor, n, "Domain.TrainDoneChat");
}
/** Compression (900+): bonus action, 5 CE; the outside shrinks to a 5 ft circle, attacks against it have disadvantage. */
async function compressDomain(actor) {
  const s = getDomain(actor);
  if (!s?.open || s.compressed || s.noBarrier || refinementOf(actor) < 900) return;
  // Domain state is written by the active GM: players ask for it.
  if (!isActiveGM()) return requestDomainAuthority("compress", { actorUuid: actor.uuid, openingId: s.openingId });
  if (await spendCE(actor, 5, t("Domain.Compress")) === false) return;
  const fresh = getDomain(actor);
  if (!fresh?.open) return;
  await setDomain(actor, { ...fresh, compressed: true });
  await chat(actor, `<p><i class="fas fa-compress"></i> ${t("Domain.Compressed", { name: esc(actor.name) })}</p>`).catch(() => null);
}
/** Domain Casualties: +20 when a creature inside your domain drops to 0 HP (its CR at least half your level). */
async function domainCasualty(victim) {
  const token = actorToken(victim);
  if (!token) return;
  const cr = Number(victim.system?.details?.cr ?? victim.system?.details?.level) || 0;
  for (const caster of engineActors()) {
    const s = getDomain(caster);
    if (!s?.open || s.incomplete || caster.uuid === victim.uuid || !insideDomain(s, token)) continue;
    const level = Number(caster.system?.details?.level ?? caster.system?.details?.cr) || 1;
    if (cr >= Math.ceil(level / 2)) await addRefinement(caster, 20, "Domain.CasualtyChat", { target: esc(victim.name) });
  }
}
/** Domain Superiority: +100 for winning a clash, once per month and never twice against the same creature. */
async function domainSuperiority(winner, loserUuid) {
  await bumpStat(winner, "clashes").catch(() => null);
  const now = Number(game.time?.worldTime) || 0;
  const log = actorFlagArray(winner, "domainSuperiority");
  if (log.some((e) => e.uuid === loserUuid) || log.some((e) => now - (Number(e.time) || 0) < MONTH_SECONDS)) return 0;
  await winner.setFlag(MODULE_ID, "domainSuperiority", [...log, { uuid: loserUuid, time: now }]);
  return addRefinement(winner, 100, "Domain.SuperiorityChat");
}
function actorFlagArray(actor, key) { const v = actor.getFlag(MODULE_ID, key); return Array.isArray(v) ? v : []; }

/** V.6 Increased Potency (refinement 300+): inside your own complete domain, innate technique damage adds
 *  dice equal to your CE modifier (same die as the technique's first damage die). */
function domainPotencyPart(actor, item, parts) {
  const s = getDomain(actor);
  if (!s?.open || s.incomplete || (Number(s.refinement) || 0) < 300 || !item?.flags?.jjk5e?.technique) return null;
  const mod = ceMod(actor);
  if (mod < 1) return null;
  const token = actorToken(actor);
  if (token && Number.isFinite(s.x) && !insideDomain(s, token)) return null;
  const die = String(parts?.[0] ?? "").match(/\d*d(\d+)/i)?.[1];
  return die ? `${mod}d${die}` : null;
}

function onPreRollDamage(config, message) {
  const actor = config?.subject?.actor ?? config?.subject?.item?.actor;
  // Technique counters (charges, Hair Pin dice, Tsunami) set the dice count first: crits and potency build on it.
  try { game.modules.get(MODULE_ID)?.api?.trackers?.preRollDamage?.(config); } catch (err) { console.warn(`${MODULE_ID} | trackers`, err); }
  maximumDamagePart(config, message);
  const tiers = actorOutput(actor).tiers;
  if (tiers && outputActivity(config?.subject) && config?.subject?.type !== "heal") {
    for (const roll of config.rolls ?? []) {
      const types = roll.options?.types ?? [roll.options?.type];
      if (types.includes?.("healing") || types.has?.("healing")) continue;
      if (Array.isArray(roll.parts)) roll.parts = roll.parts.map(part => reducedDamageDice(part, tiers));
    }
  }
  maximumSummonDamage(config, actor);
  crunchyCrit(config, actor);
  const healing = config?.subject?.type === "heal" || (config?.rolls ?? []).some((r) => (r.options?.types ?? [r.options?.type]).includes?.("healing"));
  const potency = actor && !healing && domainPotencyPart(actor, config?.subject?.item, config?.rolls?.[0]?.parts);
  if (potency) addPart(config, reducedDamageDice(potency, tiers));
  if (actor && isRawCE(config?.subject?.item, config?.subject?.id)) rawCEDamageBonus(actor).forEach((p) => addPart(config, reducedDamageDice(p, tiers)));
  if (!setting("blackFlashDamage")) return;
  const pending = actor?.getFlag?.(MODULE_ID, "pendingBlackFlash");
  if (!pending) return;
  if (pending.activityUuid && pending.activityUuid !== config?.subject?.uuid) return;
  const critical = config.isCritical === true || config.midiOptions?.isCritical === true
    || (config.rolls ?? []).some((r) => r.options?.isCritical === true);
  if (!critical) return;
  for (const r of config.rolls ?? []) {
    r.options ??= {};
    r.options.critical = { ...(r.options.critical ?? {}), multiplier: BLACK_FLASH_MULTIPLIER };
    r.options.jjkBlackFlash = true;
  }
  config.critical = { ...(config.critical ?? {}), multiplier: BLACK_FLASH_MULTIPLIER };
  actor.unsetFlag(MODULE_ID, "pendingBlackFlash");
  chat(actor, `<p><strong>⚡ Black Flash</strong>: ${t("BlackFlash.Damage")}</p>`);
}

/* -------------------------------------------- */
/*  Domain Expansion & Technique Burnout         */
/* -------------------------------------------- */

const DOMAIN_OPEN_PENDING = new Set();

function canOpenDomain(actor) {
  if (!actor?.isOwner || !setting("domainTracking") || domainOpen(actor) || (!game.user.isGM && !game.users.activeGM)) return false;
  // Technique Burnout follows every expansion: no new domain (complete or incomplete) until it ends.
  if (inBurnout(actor)) { ui.notifications?.warn?.(t("Notify.Burnout")); return false; }
  return true;
}

function unlocksBarrierlessDomain(actor) {
  return refinementOf(actor) >= 1000 && Number(actor.getFlag(MODULE_ID, "breakthroughs")) > 0;
}

async function openDomain(actor, item) {
  actor = liveActor(actor);
  const key = actor?.uuid;
  if (DOMAIN_OPEN_PENDING.has(key) || !canOpenDomain(actor)) return;
  DOMAIN_OPEN_PENDING.add(key);
  try {
    const incomplete = !!item?.flags?.jjk5e?.incompleteDomain;
    const barrierlessRequested = !incomplete && unlocksBarrierlessDomain(actor) &&
      await confirmDialog(t("Domain.Barrierless"), `<p>${t("Domain.BarrierlessPrompt")}</p>`);
    actor = liveActor(actor);
    if (!canOpenDomain(actor)) return;
    const barrierless = barrierlessRequested && unlocksBarrierlessDomain(actor);
    // V.6: Incomplete Domain lasts 1 minute. Lasting Domain (500) grants 2 and Total Mastery (1000) grants 3.
    const ref = refinementOf(actor);
    const minutes = incomplete ? 1 : ref >= 1000 ? 3 : ref >= 500 ? 2 : 1;
    // 0.2 Second Expansion (400): armed beforehand, lasts until the end of this turn and hits every creature.
    const quick = !incomplete && !barrierless && ref >= 400 && quickArmed(actor);
    if (actor.getFlag(MODULE_ID, "quickDomain")) await actor.unsetFlag(MODULE_ID, "quickDomain");
    const selected = [...(canvas?.tokens?.controlled ?? [])].filter((tk) => tk.actor?.uuid === actor.uuid);
    const active = actor.getActiveTokens?.() ?? [];
    const origin = selected.length === 1 ? selected[0] : active.length === 1 ? active[0] : null;
    const rounds = Math.max(1, 10 * minutes * actorOutput(actor).duration);
    await setKindEffect(actor, "domain", {
      name: item?.name ?? t("Domain.Zone"), img: `${ICONS}/domain.svg`,
      duration: barrierless ? {} : quick ? { rounds: 1, turns: 0, seconds: 6 } : { rounds, seconds: 6 * rounds },
      description: `<p>${t(incomplete ? "Domain.IncompleteDescription" : barrierless ? "Domain.BarrierlessDescription" : quick ? "Domain.QuickDescription" : "Domain.Description")}</p>`,
      flags: { ...(quick ? { dae: { specialDuration: ["turnEnd"] } } : {}), jjk5e: { domainOpen: true, incomplete, barrierless, quick,
        domainItemUuid: item?.uuid ?? null, originTokenUuid: (origin?.document ?? origin)?.uuid ?? null } }
    });
  } finally {
    DOMAIN_OPEN_PENDING.delete(key);
  }
}

/** Panel, Token Action HUD and VAE all close through the engine: effect and recorded state end together. */
async function closeDomain(actor) {
  return closeDomainOf(actor);
}

/** Technique Burnout's exhaustion as real levels (works on dnd5e 5 and 6), removed when the burnout ends. */
async function burnoutExhaustion(actor, delta) {
  if (!actor?.isOwner) return;
  const cur = Number(actor.system?.attributes?.exhaustion) || 0;
  if (delta > 0) {
    const next = Math.min(cur + delta, 6);
    await actor.setFlag(MODULE_ID, "burnoutExhaustion", next - cur);
    if (next !== cur) await actor.update({ "system.attributes.exhaustion": next });
  } else {
    const added = Number(actor.getFlag(MODULE_ID, "burnoutExhaustion")) || 0;
    if (!added) return;
    await actor.unsetFlag(MODULE_ID, "burnoutExhaustion");
    await actor.update({ "system.attributes.exhaustion": Math.max(0, cur - added) });
  }
}

async function onDeleteEffect(effect) {
  if (!isActiveGM() || !(effect.flags?.jjk5e?.domainOpen || effect.flags?.jjk5e?.kind === "domain")) return;
  const actor = effect.parent;
  if (actor?.documentName !== "Actor") return;
  return queueDomainWork(async () => {
  const state = getDomain(actor);
  if (!state && !setting("domainTracking")) return;
  const others = actor.effects?.some((e) => e.id !== effect.id && (e.flags?.jjk5e?.kind === "domain" || e.flags?.jjk5e?.domainOpen)) ?? false;
  if (state?.openingId && state.openingId !== effect.uuid && others) return;
  if (actor.getFlag(MODULE_ID, "lastDomainBurnout") === effect.uuid) return;
  return finishDomain(actor, effect.uuid, !!effect.flags?.jjk5e?.incomplete);
  });
}

// One finish per opening at a time: two GM closes (HUD click + recovery/clash tick) used to run burnout twice.
const FINISHING_DOMAINS = new Set();
/**
 * JJK reasons to refuse an activity's consumption (other than CE): domain activity rules, clone limit,
 * token swap without a selection. Also run by the CE engine before it reserves CE.
 */
function jjkConsumptionGate(activity, usageConfig) {
  const trackerReason = game.modules.get(MODULE_ID)?.api?.trackers?.cursedWordBlockReason?.(activity.actor ?? activity.item?.actor, activity);
  if (trackerReason) {
    ui.notifications.warn(trackerReason);
    return false;
  }
  if (activity.item?.flags?.jjk5e?.domainActivity && activity.item.flags.jjk5e.domainActivity !== activity.id &&
      !canUseDomainActivity(activity.actor ?? activity.item.actor, activity)) return false;
  if (isCloneCreation(activity)) {
    const user = activity.actor ?? activity.item.actor;
    const scene = canvas?.scene, source = cloneSourceToken(user, scene);
    const actor = combatCloneCreator(user) ?? user;
    if (!canCreateClone(actor, cloneQuantity(activity, usageConfig), { body: isBodyClone(activity), scene, source })) return false;
    if (usageConfig) CLONE_SELECTIONS.set(usageConfig, { sceneId: scene.id, sourceId: source.id });
  }
  if (activity.item?.flags?.jjk5e?.tokenSwap?.[activity.id]) {
    const selection = selectedSwap(activity);
    if (!selection) return false;
    if (usageConfig) SWAP_SELECTIONS.set(usageConfig, selection);
  }
  return true;   // the action gate runs in the CE engine (transactional) and in preUseActivity
}

async function finishDomain(actor, openingId, incomplete) {
  const key = openingId ? `${actor.uuid}:${openingId}` : null;
  if (key && FINISHING_DOMAINS.has(key)) return;
  if (key) FINISHING_DOMAINS.add(key);
  try { await finishDomainNow(actor, openingId, incomplete); } finally { if (key) FINISHING_DOMAINS.delete(key); }
}
async function finishDomainNow(actor, openingId, incomplete) {
  const state = getDomain(actor);
  await domainClosed(actor);
  if (openingId && actor.getFlag(MODULE_ID, "lastDomainBurnout") === openingId) return;
  if (openingId) await actor.setFlag(MODULE_ID, "lastDomainBurnout", openingId);
  // Deadly Sentencing: convicting with Confiscation or Death Penalty spares the judge Technique Burnout.
  const spared = actor.getFlag(MODULE_ID, "burnoutSpared");
  if (spared) {
    await actor.unsetFlag(MODULE_ID, "burnoutSpared");
    if (spared === state?.openingId || spared === openingId) { await chat(actor, `<p><i class="fas fa-scale-balanced"></i> ${t("Trial.NoBurnout")}</p>`); return; }
  }
  const short = incomplete; // Incomplete Domain: 5 rounds of burnout
  await setKindEffect(actor, "burnout", {
    name: t("Burnout.Name"), img: `${ICONS}/burnout.svg`, duration: short ? { rounds: 5, seconds: 30 } : { rounds: 10, seconds: 60 },
    description: `<p>${t("Burnout.Description")}</p>`,
    flags: { jjk5e: { burnout: true, burnoutSceneId: state?.sceneId ?? null } }
  });
  // V.6 Efficient Expansions (refinement 700+): only 1 level of exhaustion after the domain.
  await burnoutExhaustion(actor, refinementOf(actor) >= 700 ? 1 : 2);
  ui.notifications.info(t("Notify.Burnt", { name: actor.name }));
}

/* -------------------------------------------- */
/*  Maximum / Reduced Output                     */
/* -------------------------------------------- */

async function setReducedOutput(actor, level) {
  level = reducedOutputLimits(level).level;
  const burnout = Number(actor.getFlag(MODULE_ID, "burnoutRO")) || 0;
  const changes = { "flags.jjk5e.reducedOutput": level };
  if (burnout > level) changes["flags.jjk5e.burnoutRO"] = level;
  await actor.update(changes);
  await setKindEffect(actor, "reduced", level ? {
    name: `${t("Output.Reduced")} ${level}`, img: `${ICONS}/reduced.svg`,
    description: `<p><strong>${RO_ROWS[level]}</strong></p><p>${t("Output.ReducedDescription")}</p>`
  } : null);
  return level;
}

/** Lowers Reduced Output by 1 for every full minute of world time without spending CE (GM, on world time). */
async function decayReducedOutput(now = Number(game.time?.worldTime) || 0) {
  // World actors plus unlinked tokens of the scenes in use: cheap enough for every world-time tick.
  const scenes = [...new Set([game.scenes?.active, canvas?.scene].filter(Boolean))];
  const actors = [...(game.actors ?? []), ...scenes.flatMap((sc) => [...(sc.tokens ?? [])].filter((tk) => !tk.actorLink).map((tk) => tk.actor))];
  for (const actor of new Set(actors.filter(Boolean))) {
    const ro = actorOutput(actor).level;
    const overuse = ro - (Number(actor.getFlag(MODULE_ID, "burnoutRO")) || 0);
    if (overuse <= 0) continue;
    const last = actor.getFlag(MODULE_ID, "lastCESpendTime");
    if (!Number.isFinite(last)) { await actor.setFlag(MODULE_ID, "lastCESpendTime", now); continue; }
    const minutes = Math.floor((now - last) / 60);
    if (minutes < 1) continue;
    await setReducedOutput(actor, ro - Math.min(minutes, overuse));
    await actor.setFlag(MODULE_ID, "lastCESpendTime", last + 60 * minutes);
  }
}

const MAXIMUM_OUTPUT_PENDING = new Set();

async function maximumOutput(actor, guided = false) {
  actor = requireActor(actor);
  if (!actor?.isOwner || MAXIMUM_OUTPUT_PENDING.has(actor.uuid)) return false;
  if (!(Number(actor.system.abilities?.[ceAbility(actor)]?.value) >= 20)) {
    ui.notifications.warn(t("Notify.MaxOutputScore"));
    return false;
  }
  MAXIMUM_OUTPUT_PENDING.add(actor.uuid);
  try {
    const choice = guided ? await promptMaximumBenefit(actor) : null;
    if (guided && !choice) return false;
    if (choice?.native) {
      const plan = maximumActivityPlan(actor, choice.activity, choice.native);
      if (!plan) { ui.notifications.warn(t("Output.InvalidBenefit")); return false; }
      if (!validActivityCE(actor, choice.activity, choice.native)) return false;
      const config = MAXIMUM_SUMMON_BENEFITS.includes(choice.native.jjk5eMaximum.benefit)
        ? { ...choice.native, create: { summons: true } } : choice.native;
      return !!(await choice.activity.use(config, { configure: true }, {}));
    }
    const base = choice?.base ?? await promptNumber(t("Output.MaxTitle"), t("Output.MaxPrompt"), 5);
    if (base == null) return false;
    if (!Number.isSafeInteger(base) || base < (choice?.summon || !guided ? 3 : 5)) {
      ui.notifications.warn(t("Output.TooLow"));
      return false;
    }
    if (!guided && base < 5) ui.notifications.info(t("Output.ShikigamiOnly"));
    return await resolveMaximumOutput(actor, base, choice);
  } finally { MAXIMUM_OUTPUT_PENDING.delete(actor.uuid); }
}

async function promptMaximumBenefit(actor) {
  const options = ["range", "damage", "attack", "duration", "other", "size", "hp", "summonAttack"];
  const activities = [];
  for (const item of actor.items ?? []) {
    const flags = item.flags?.jjk5e;
    if (!flags?.technique || flags.rawCE) continue;
    for (const activity of item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {})) {
      const highest = maximumActivityCost(actor, activity.item ? activity : { ...activity, item });
      if (highest) activities.push({ activity, name: `${item.name} · ${activity.name ?? activity.id}`, ...highest });
    }
  }
  const content = `<p>${t("Output.GuidedHint")}</p>
    <label>${t("Output.Activity")} <select name="activity"><option value="">${t("Output.ManualActivity")}</option>
    ${activities.map(({ name, cost }, i) => `<option value="${i}">${esc(name)} (${cost} CE)</option>`).join("")}</select></label>
    <label>${t("Output.BaseCost")} <input type="number" name="base" min="3" step="1" required value="5"></label>
    <label>${t("Output.Benefit")} <select name="benefit">${options.map(key => `<option value="${key}">${t(`Output.Choice.${key}`)}</option>`).join("")}</select></label>
    <label>${t("Output.OriginalValue")} <input type="number" name="value" min="0" step="1" value="0" required></label>
    <label>${t("Output.ActiveRounds")} <input type="number" name="rounds" min="0" step="1" value="0" required></label>
    <label class="jjk-check"><input type="checkbox" name="native" checked> ${t("Output.NativeOption")}</label>`;
  const choice = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("Output.MaxTitle") }, content, rejectClose: false,
    ok: { callback: (_event, button) => {
      const fields = button.form.elements;
      return { activity: fields.activity.value, base: fields.base.valueAsNumber, benefit: fields.benefit.value,
        value: fields.value.valueAsNumber, rounds: fields.rounds.valueAsNumber, native: fields.native.checked };
    } }
  });
  if (!choice || !options.includes(choice.benefit)) return null;
  const selected = choice.activity === "" || choice.activity == null ? null : activities[Number(choice.activity)];
  if (choice.activity && !selected) return null;
  const { rounds, benefit } = choice;
  if (choice.native && selected && typeof selected.activity.use === "function" && setting("autoSpendCE") &&
      MAXIMUM_NATIVE_BENEFITS.includes(benefit)) {
    return { activity: selected.activity, native: { scaling: selected.scaling,
      jjk5eMaximum: { benefit, itemId: selected.activity.item.id, activityId: selected.activity.id } } };
  }
  const summon = ["size", "hp", "summonAttack"].includes(benefit);
  const range = selected?.activity.range;
  if (selected && (selected.summon !== summon || (benefit === "range" && range?.units !== "ft"))) {
    ui.notifications.warn(t("Output.InvalidBenefit"));
    return null;
  }
  const rangeValue = benefit === "range" && selected ? outputNumber(range?.value, actor) : NaN;
  const value = Number.isFinite(rangeValue) ? rangeValue : choice.value;
  if (![value, rounds].every(number => Number.isSafeInteger(number) && number >= 0) ||
      (["range", "damage", "duration", "hp", "other"].includes(benefit) && !value)) return null;
  const proficiency = Number(actor.system?.attributes?.prof) || 0;
  const increase = benefit === "range" ? Math.ceil(value / 10) * 5 : Math.ceil(value / 2);
  const result = t(`Output.Result.${benefit}`, { bonus: increase, total: value + increase, dc: Math.ceil(proficiency / 2) });
  return { base: selected?.cost ?? choice.base, result, rounds, summon, name: selected?.name };
}

async function resolveMaximumOutput(actor, base, choice) {
  const { level: ro, max } = actorOutput(actor);
  if (max !== null && base > max) {
    ui.notifications.warn(t("Notify.ROMax", { cost: base, max, level: ro }));
    return false;
  }
  const extra = Math.ceil(base / 2) + 2 * ro;
  if (!(await spendCE(actor, extra, t("Output.Max")))) return false;
  return recordMaximumOutput(actor, ro, extra, choice);
}

async function recordMaximumOutput(actor, ro, extra, choice) {
  const combat = game.combat;
  const key = combat ? `${combat.id}:${combat.round}` : null;
  const last = actor.getFlag(MODULE_ID, "maxOutputRound");
  if (key) await actor.setFlag(MODULE_ID, "maxOutputRound", key);
  // Also checked when a technique magnified by Maximum Output is still active (its effect is still on).
  const stillActive = actor.effects?.some?.((e) => e.flags?.jjk5e?.maxOutputActive && liveWard(e));
  if ((key && last === key) || stillActive) {
    const dc = 15 + 2 * ro;
    const r = await new Roll(`1d20 + ${ceMod(actor)}`).evaluate();
    await r.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Output.Check", { dc }) });
    if (r.total < dc) {
      await setReducedOutput(actor, ro + 1);
      await actor.setFlag(MODULE_ID, "lastCESpendTime", Number(game.time?.worldTime) || 0);
      if (ro < 9) ui.notifications.warn(t("Output.GainedRO", { level: ro + 1 }));
    }
  }
  const rounds = choice ? choice.rounds : (await confirmDialog(t("Output.Max"),
    `<p>${t("Output.SustainPrompt")}</p>`).catch(() => false) ? 10 : 0);
  // Each sustained technique keeps its own expiry, including when several effects overlap.
  if (rounds) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({
    name: t("Output.Sustained"), img: `${ICONS}/reduced.svg`, duration: { rounds, seconds: 6 * rounds },
    flags: { jjk5e: { kind: "maxOutputActive", maxOutputActive: true } }
  })]);
  await chat(actor, `<p><strong>${t("Output.Max")}</strong> (+${extra} CE)${choice?.name ? ` · ${esc(choice.name)}` : ""}</p>${choice ? `<p>${esc(choice.result)}</p>` : t("Output.Benefits")}`);
  return true;
}

/* -------------------------------------------- */
/*  Soul Awareness                               */
/* -------------------------------------------- */

const SOUL_ABILITIES = [
  "Minor Soul Perception", "Lesser Soul Guard", "Medium Soul Perception", "Soul Harming", "Soul Knowledge",
  "Major Soul Perception", "Soul Anchoring", "Greater Soul Guard", "Greater Soul Harming", "Soul Removal"
];

async function setSoulAwareness(actor, level) {
  level = clamp(Number(level) || 0, 0, 10);
  await actor.setFlag(MODULE_ID, "soulAwareness", level);
  const list = SOUL_ABILITIES.slice(0, level).map((n, i) => `<li>${i + 1}. ${n}</li>`).join("");
  await setKindEffect(actor, "soulAwareness", level ? {
    name: `${t("Soul.Name")} ${level}`, img: `${ICONS}/soul.svg`,
    description: `<ul>${list}</ul><p>${t("Soul.Description")}</p>`
  } : null);
  return level;
}

/* -------------------------------------------- */
/*  Limb Damage                                  */
/* -------------------------------------------- */

const LIMBS = [
  { key: "rleg", mult: 1, roll: 1 }, { key: "lleg", mult: 1, roll: 2 }, { key: "rarm", mult: 1, roll: 3 },
  { key: "larm", mult: 1, roll: 4 }, { key: "torso", mult: 2, roll: 5 }, { key: "head", mult: 2, roll: 6 }
];

function limbThreshold(actor, limb) {
  const con = Math.max(1, Number(actor.system.abilities?.con?.mod) || 0);
  // Claws of Calamity (V.6): the damage needed to remove an arm rises by 40 while they are equipped.
  const claws = (limb.key === "rarm" || limb.key === "larm")
    && (actor.items ?? []).some((i) => i.type === "weapon" && i.system?.equipped && /^claws of calamity$/i.test(String(i.name ?? "").trim()));
  return con * characterLevel(actor) * limb.mult + (claws ? 40 : 0);
}

async function setLimb(actor, key, status) {
  const limb = LIMBS.find((l) => l.key === key);
  if (!actor?.isOwner || !limb || !["ok", "broken", "lost"].includes(status)) return;
  const limbs = { ...(actor.getFlag(MODULE_ID, "limbs") ?? {}) };
  limbs[key] = status;
  await actor.setFlag(MODULE_ID, "limbs", limbs);
  if (status === "ok") return setKindEffect(actor, `limb:${key}`, null);
  const name = `${t(`Limb.${key}`)}: ${t(`Limb.${status}`)}`;
  const data = { name, img: `${ICONS}/limb.svg`, changes: [], statuses: [], description: `<p>${t(`Limb.Effect.${key}.${status}`)}</p>` };
  if (key === "rleg" || key === "lleg") data.changes.push({ key: "system.attributes.movement.walk", mode: 1, value: "0.5" });
  if (key === "torso" && status === "broken") {
    const max = Number(actor.system.attributes?.hp?.max) || 0;
    data.changes.push({ key: "system.attributes.hp.bonuses.overall", mode: 2, value: String(-Math.floor(max / 2)) });
  }
  if (key === "head" && status === "broken") data.statuses.push("unconscious");
  if ((key === "torso" || key === "head") && status === "lost") data.statuses.push("dead");
  await setKindEffect(actor, `limb:${key}`, data);
  await chat(actor, `<p><strong>${esc(actor.name)}</strong> — ${esc(name)}</p><p>${t(`Limb.Effect.${key}.${status}`)}</p>`);
}

async function rollLimb(actor, { damage, limitToLimbs = false } = {}) {
  actor = requireActor(actor);
  if (!actor) return;
  const worldTable = game.tables?.find((tb) => tb.flags?.jjk5e?.worldCopy && /limb/i.test(tb.name));
  if (worldTable && damage === undefined && !limitToLimbs) return worldTable.draw();
  const pack = jjkPack("jjk5e-tables");
  const entry = pack && (await pack.getIndex()).find((e) => /limb/i.test(e.name));
  if (entry && damage === undefined && !limitToLimbs) {
    const table = await pack.getDocument(entry._id);
    return table.draw();
  }
  const r = await new Roll(limitToLimbs ? "1d4" : "1d6").evaluate();
  const limb = LIMBS.find((l) => l.roll === r.total) ?? LIMBS[0];
  await r.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: `${t("Limb.Roll")}: ${t(`Limb.${limb.key}`)}` });
  if (!actor.isOwner || !Number.isFinite(damage)) return;
  const threshold = limbThreshold(actor, limb);
  if (!(threshold > 0) || damage < threshold) return;
  return queueCE(actor, async () => {
    const old = actor.getFlag(MODULE_ID, "limbs")?.[limb.key];
    const status = damage >= 2 * threshold ? "lost" : "broken";
    if (old !== "lost" && old !== status) await setLimb(actor, limb.key, status);
    return { key: limb.key, status: old === "lost" ? old : status };
  });
}

/* -------------------------------------------- */
/*  Summons (shikigami, ink creatures, …)        */
/* -------------------------------------------- */

const SUMMON_ALIASES = { "ink wolf": "Wolf", "ink crow": "Giant Eagle", "killer whale": "Killer Whale" };
const SUMMON_FOLDER = "JJK Summons";

async function findSummonSource(name) {
  const n = name.trim().toLowerCase();
  const alias = (SUMMON_ALIASES[n] ?? name).toLowerCase();
  const world = game.actors.find((a) => [n, alias].includes(a.name.toLowerCase()));
  if (world) return { actor: world };
  const packs = [...(game.packs.contents ?? game.packs.values())].filter((p) => p.documentName === "Actor")
    .sort((a, b) => (b.collection.startsWith("dnd5e.") ? 1 : 0) - (a.collection.startsWith("dnd5e.") ? 1 : 0));
  for (const pack of packs) {
    const entry = (await pack.getIndex()).find((e) => [n, alias].includes(e.name.toLowerCase()));
    if (entry) return { pack, id: entry._id };
  }
  return null;
}

/** Apply the V.6 manifestation stats to an independent token, using the summoner's current proficiency. */
function scaleVengefulSpirit(delta, spirit, summoner) {
  const proficiency = Number(summoner?.system?.attributes?.prof);
  if (!spirit?.flags?.jjk5e?.vengefulSpirit || !Number.isInteger(proficiency) || proficiency < 1) return false;
  const base = spirit._source?.system?.attributes ?? spirit.system.attributes;
  const hp = (Number(base?.hp?.max) || 80) + 10 * proficiency;
  const ac = (Number(base?.ac?.flat) || 13) + proficiency;

  // dnd5e already computed bonuses. Replace its prepared AC override and its bonus effects with source values.
  delete delta["system.attributes.ac.override"];
  delta.effects = (delta.effects ?? []).filter(effect => !["dnd5eACBonus0000", "dnd5eHPBonus0000"].includes(effect._id));
  Object.assign(delta, {
    "system.attributes.ac.calc": "flat", "system.attributes.ac.flat": ac,
    "system.attributes.hp.max": hp, "system.attributes.hp.value": hp,
    "flags.jjk5e.summonerCEMod": ceMod(summoner)
  });
  // V.6, Stronger Bond: every manifestation receives temporary HP equal to half
  // the summoner's current HP. Keep it on the unlinked token delta so neither the
  // compendium actor nor a player's customised spirit actor is changed.
  if (summoner?.items?.some?.((item) => baseName(item) === "Stronger Bond")) {
    delta["system.attributes.hp.temp"] = Math.max(0,
      Math.floor((Number(summoner.system?.attributes?.hp?.value) || 0) / 2));
  }
  const pool = findPool(spirit);
  if (pool?.id) {
    delta.items ??= [];
    let update = delta.items.find(item => item._id === pool.id);
    if (!update) { update = { _id: pool.id }; delta.items.push(update); }
    foundry.utils.setProperty(update, "system.uses.max", String(10 * proficiency));
    foundry.utils.setProperty(update, "system.uses.spent", 0);
    foundry.utils.setProperty(update, "flags.jjk5e.fractionalSpent", 0);
  }
  return true;
}

async function gmSummon({ actorUuid, name, count = 1, userId, sceneId, stats = null, sourceUuid = null, itemUuid = null, activityId = null }) {
  if(!game.user.isGM || !setting("enableSummoning") || typeof name!=="string" || !name.trim() || !Number.isSafeInteger(count) || count<1 || count>20)return false;
  const summoner=await domainActor(actorUuid);
  const scene=game.scenes.get(sceneId);
  const requester=userId?game.users.get(userId):game.user;
  if(!summoner||!scene||!canDirectDomain(requester,summoner)||recallBlocked(summoner,name))return false;
  if(stats&&(!Number.isFinite(stats.hp)||stats.hp<=0||!Number.isFinite(stats.ac)||stats.ac<0))return false;
  const byUuid = sourceUuid ? await fromUuid(sourceUuid) : null;
  const src = (byUuid?.documentName === "Actor" && !byUuid.pack) ? { actor: byUuid } : await findSummonSource(name);
  if (!src) return ui.notifications.warn(t("Summon.NotFound", { name }));
  let actor = src.actor;
  if (!actor) {
    let folder = game.folders.find((f) => f.type === "Actor" && f.name === SUMMON_FOLDER);
    if (!folder) folder = await docClass("Folder").create({ name: SUMMON_FOLDER, type: "Actor" });
    actor = await game.actors.importFromCompendium(src.pack, src.id, { folder: folder.id });
  }
  // Only summon copies may be handed to a player: never a character or an actor that already has player owners.
  const summonCopy = ["JJK Shikigami", SUMMON_FOLDER].includes(actor.folder?.name) || !!actor.flags?.jjk5e?.worldCopy || !!actor.flags?.jjk5e?.personalFor;
  const playerOwned = Object.entries(actor.ownership ?? {}).some(([id, lvl]) => id !== "default" && id !== userId && lvl >= 3 && !game.users.get(id)?.isGM);
  if (userId && !game.users.get(userId)?.isGM && (actor.type === "character" || playerOwned || !summonCopy)) {
    ui.notifications.warn(t("Summon.NotASummon", { name: actor.name }));
    return;
  }
  if(actor.flags?.jjk5e?.personalFor&&actor.flags.jjk5e.personalFor!==summoner.uuid)return false;
  if(recallBlocked(summoner,baseName(actor)))return false;
  if (userId && actor.ownership?.[userId] !== 3) await actor.update({ [`ownership.${userId}`]: 3 });
  const baseId = summoner?.isToken ? summoner.token?.actorId : summoner?.id;
  const sTok = scene.tokens.find((tk) => (summoner?.isToken && tk.id === summoner.token?.id) || tk.actorId === baseId);
  const grid = scene.grid?.size ?? 100;
  const tokens = [];
  for (let i = 0; i < count; i++) {
    const x = sTok ? sTok.x + (Number(sTok.width) || 1) * grid + i * grid : grid * (i + 1);
    const y = sTok ? sTok.y : grid;
    const extra = { x, y, disposition: sTok?.disposition ?? 1, flags: { jjk5e: { summonedBy: actorUuid } } };
    // Same identity as dnd5e summons, so the Summoning Manager tracks module summons too.
    const srcItem = itemUuid ? await fromUuid(itemUuid).catch(() => null) : null;
    const srcAct = srcItem?.system?.activities?.get?.(activityId) ?? null;
    SUMMONS.stamp(extra, { summoner, item: srcItem?.parent === summoner ? srcItem : null, activity: srcItem?.parent === summoner ? srcAct : null,
      profile: sourceUuid ? { uuid: sourceUuid } : null });
    if (stats) {
      extra.actorLink = false;
      extra.delta = { system: { attributes: {
        hp: { value: stats.hp, max: stats.hp }, ac: { calc: "flat", flat: stats.ac } } } };
    }
    if (actor.flags?.jjk5e?.vengefulSpirit) {
      const delta = {};
      if (scaleVengefulSpirit(delta, actor, summoner)) {
        extra.actorLink = false;
        extra.delta = foundry.utils.expandObject(delta);
      }
    }
    const td = await actor.getTokenDocument(extra);
    tokens.push(td.toObject());
  }
  return (await scene.createEmbeddedDocuments("Token", tokens)).length===count;
}

async function gmDismiss({ actorUuid, sceneId }) {
  const scene = game.scenes.get(sceneId) ?? canvas.scene;
  if (!scene) return;
  const ids = scene.tokens.filter((tk) => tk.flags?.jjk5e?.summonedBy === actorUuid).map((tk) => tk.id);
  if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids);
}

/** Extra GM-side handlers registered by later systems (domains, curses...). */
const GM_EXTRA = GM_EXTRA_LATE;
GM_EXTRA.createClone = gmCreateClone;
GM_EXTRA.cloneSwap = gmCloneSwap;
GM_EXTRA.transfigureTarget = async ({ actorUuid, targetUuid }) => {
  const caster = await fromUuid(actorUuid).catch(() => null);
  if (!caster?.items?.some?.((i) => i.flags?.jjk5e?.technique === "Idle Transfiguration")) return false;
  return GM_EXTRA.transfigure({ targetUuid, casterUuid: actorUuid, eventId: `manual:${targetUuid}` });
};
GM_EXTRA.rejoinClone = gmRejoinClone;
const GM_QUERY = `${MODULE_ID}.gmRequest`;
/**
 * 2.29.4: technique automation a player triggers but only the GM may write (create a transfigured NPC, a clone token).
 * The GM validates every request against the documents (the sender comes from Foundry's query context, not the
 * payload), so no approval dialog and no "player requests" setting are needed.
 */
const TECH_QUERY = `${MODULE_ID}.technique`;
const TECH_ACTIONS = new Set(["createClone", "rejoinClone", "transfigureTarget", "cloneSwap", "deployTransfigured", "storeTransfigured"]);
async function handleTechQuery(msg, { user } = {}) {
  if (!isActiveGM() || !user?.active || !TECH_ACTIONS.has(msg?.action)) return false;
  const actor = msg.payload?.actorUuid ? await fromUuid(msg.payload.actorUuid).catch(() => null) : null;
  if (!actor?.testUserPermission?.(user, "OWNER")) return false;
  const cloneSceneAllowed = !user.viewedScene || msg.payload.sceneId === user.viewedScene;
  try { return !!(await GM_EXTRA[msg.action]({ ...msg.payload, userId: user.id, cloneSceneAllowed })); }
  catch (err) { reportError(`technique ${msg.action}`, err); return false; }
}
function viaTech(action, payload) {
  if (game.user.isGM) return GM_EXTRA[action](payload);
  const gm = game.users.activeGM;
  if (!gm || typeof gm.query !== "function") return ui.notifications.warn(t("Notify.NoGM"));
  return gm.query(TECH_QUERY, { action, payload }, { timeout: 30000 }).catch((err) => { console.warn(`${MODULE_ID} | technique query`, err); return false; });
}

GM_EXTRA.tokenSwap = async ({ sceneId, sourceId, targetId, pairs, actorUuid }) => {
  const scene = game.scenes.get(sceneId);
  const source = scene?.tokens.get(sourceId);
  const actor = actorUuid ? await fromUuid(actorUuid).catch(() => null) : null;
  if (!scene || !source) return;
  if (!actor || (actor.isToken ? actor.token?.uuid !== source.uuid : source.actorId !== actor.id)) return;
  // Pairs only with Round of Applause, at most four distinct creatures, each within 60 ft of the caster (rechecked here).
  let swaps;
  if (Array.isArray(pairs)) {
    const ids = pairs.flat();
    if (!hasBoogieFeature(actor, "Round of Applause") || ids.length > APPLAUSE_MAX_CREATURES || new Set(ids).size !== ids.length ||
        pairs.some((p) => !Array.isArray(p) || p.length !== 2)) return;
    swaps = pairs.map(([a, b]) => [scene.tokens.get(a), scene.tokens.get(b)]);
    const at = tokenCenter(source);
    if (swaps.flat().some((d) => !d || Math.hypot(tokenCenter(d).x - at.x, tokenCenter(d).y - at.y) / ftToPx(scene, 1) > 60.001)) return;
  } else {
    const target = scene.tokens.get(targetId);
    if (!target || source.id === target.id) return;
    swaps = [[source, target]];
  }
  const before = new Map(swaps.flat().map((d) => [d.id, { x: d.x, y: d.y, elevation: d.elevation }]));
  const updates = swaps.flatMap(([a, b]) => [{ _id: a.id, ...before.get(b.id) }, { _id: b.id, ...before.get(a.id) }]);
  await scene.updateEmbeddedDocuments("Token", updates, { animate: false, jjk5eTokenSwap: true });
  if (hasBoogieFeature(actor, "Round of Applause")) await applauseAfterSwap(actor, scene, source, before).catch((err) => reportError("round of applause", err));
};

/** Round of Applause: a swap that brings allies and enemies into (or out of) melee grants advantage on the next attack. */
async function applauseAfterSwap(actor, scene, source, before) {
  const ppf = ftToPx(scene, 1), mine = Number(source.disposition);
  const side = (d) => (d.id === source.id || Number(d.disposition) === mine ? "ally"
    : mine !== 0 && Number(d.disposition) === -mine ? "enemy" : null);
  const grid = scene.grid?.size ?? 100;
  const feet = (doc, at = doc) => ({ x: (Number(at.x) + (Number(doc.width) || 1) * grid / 2) / ppf,
    y: (Number(at.y) + (Number(doc.height) || 1) * grid / 2) / ppf });
  const moved = [...before.keys()].map((id) => scene.tokens.get(id)).filter(Boolean)
    .map((d) => ({ id: d.id, side: side(d), from: feet(d, before.get(d.id)), to: feet(d) }));
  const others = [...scene.tokens].filter((d) => !before.has(d.id) && (d.actor?.system?.attributes?.hp?.value ?? 1) > 0)
    .map((d) => ({ id: d.id, side: side(d), at: feet(d) }));
  if (!applauseAdvantage(moved, others)) return false;
  await actor.setFlag(MODULE_ID, "applauseAdvantage", { at: Date.now() });
  await chat(actor, `<p><strong>Round of Applause</strong> — ${t("Notify.ApplauseAdvantage")}</p>`);
  return true;
}

/* ---- Advanced Summoning Engine (scripts/jjk5e-summon-engine.mjs) ---- */
const SUMMONS = createSummonEngine({ MODULE_ID, t, L: (en, es) => L({ en, es }), esc, isActiveGM, chat: (a, html) => chat(a, html),
  spendCE: (a, n, label) => spendCE(a, n, label), reportError: (w, e) => reportError(w, e),
  canPay: (a, n) => { const pool = findPool(a); return !!pool && !cePending(pool) && poolValue(pool) >= n; } });

function hasInsectStorage(actor) {
  return actor?.items?.some(item => sourceItemId(item) === "T2Ct1LdagWzoKjCR" ||
    (item.flags?.jjk5e?.technique === "Centipede Shroud" && baseName(item) === "Insect Storage"));
}

function hasCursedCentipede(actor) {
  const isCentipedeItem = item => item?.flags?.jjk5e?.technique === "Centipede Shroud" && baseName(item) === "Cursed Centipede";
  // Existing Centipede activities represent the summoned shroud as an ActiveEffect.
  if (actor.effects?.some(effect => {
    if (effect.flags?.jjk5e?.technique !== "Centipede Shroud" || effect.transfer || !liveWard(effect)) return false;
    const origin = originItem(effect);
    return origin ? origin.actor?.uuid === actor.uuid && isCentipedeItem(origin) : baseName(effect) === "Centipede Shroud";
  })) return true;
  return activeEntries(SUMMONS.readRegistry(actor)).some(entry => {
    if (!isCentipedeItem(actor.items.get(entry.itemId))) return false;
    const token = game.scenes?.get(entry.sceneId)?.tokens?.get(entry.tokenId);
    if (!token || token.uuid !== entry.tokenUuid) return false;
    const bound = token?.flags?.jjk5e?.summon;
    return bound?.id === entry.id && bound.summonerUuid === actor.uuid && Number(token.actor?.system?.attributes?.hp?.value) > 0;
  });
}

const INSECT_STORAGE = createInsectStorage({
  MODULE_ID, hasFeature: hasInsectStorage, isSummoned: hasCursedCentipede, isDead: summonerDead, ceAbility, isActiveGM,
  label: (en, es) => qol(en, es), reportError,
  onSpill: (actor, items) => chat(actor, `<p>${qol("The centipede's contents spill out. The GM can place the items in the scene.", "El contenido del ciempiés sale despedido. El DJ puede colocar los objetos en la escena.")}</p>
    <ul>${items.map(item => `<li>${esc(item.name)}</li>`).join("")}</ul>`)
});

async function openInsectStorage(actor) {
  const current = liveActor(actor);
  if (!current?.isOwner || !hasInsectStorage(current)) return false;
  const state = INSECT_STORAGE.summary(current);
  const title = qol("Insect Storage", "Almacén del ciempiés");
  if (!state.summoned) {
    ui.notifications.warn(qol("Summon your Cursed Centipede before accessing its storage.", "Invoca a tu ciempiés maldito para acceder al almacén."));
    return false;
  }
  const option = (mode, item) => `<option value="${mode}:${esc(item.id)}">${esc(item.name)} (${insectWeightLb(item).toFixed(2)} lb)</option>`;
  const groups = [
    ["withdraw", qol("Withdraw", "Retirar"), state.items],
    ["deposit", qol("Store", "Guardar"), state.available]
  ].filter(([, , items]) => items.length)
    .map(([mode, label, items]) => `<optgroup label="${esc(label)}">${items.map(item => option(mode, item)).join("")}</optgroup>`);
  if (!groups.length) {
    ui.notifications.info(qol("No items are available. Split stacks and unequip a single item first.", "No hay objetos disponibles. Separa la pila y desequipa un objeto primero."));
    return false;
  }
  const choice = await promptField(title,
    `<p>${qol("Stored weight", "Peso guardado")}: ${state.weight.toFixed(2)} / ${state.capacity} lb</p>
     <p>${qol("Each transfer counts as one object interaction.", "Cada movimiento cuenta como una interacción con objeto.")}</p>
     <select name="insectItem" aria-label="${esc(title)}">${groups.join("")}</select>`, "insectItem");
  if (typeof choice !== "string") return false;
  const [operation, id] = choice.split(":");
  if (operation === "deposit") {
    if (!state.available.some(item => item.id === id) || !await confirmDialog(title,
      `<p>${qol("Confirm that this item is no larger than a shield or polearm.", "Confirma que el objeto no es más grande que un escudo o un arma de asta.")}</p>`)) return false;
  } else if (operation !== "withdraw" || !state.items.some(item => item.id === id)) return false;
  const result = await INSECT_STORAGE.move(liveActor(current), operation, id);
  if (result === "ok") ui.notifications.info(qol("Insect Storage updated.", "Almacén del ciempiés actualizado."));
  else ui.notifications.warn(result === "capacity"
    ? qol("This item would exceed the centipede's storage capacity.", "El objeto supera la capacidad del ciempiés.")
    : qol("The transfer could not be confirmed. Check the inventory before retrying.", "No se pudo confirmar el movimiento. Revisa el inventario antes de reintentar."));
  return result === "ok";
}

const SUMMON_APPS = new Map();
function refreshSummonApps() { for (const app of SUMMON_APPS.values()) renderSoon(app); }
function makeSummonManagerClass() {
  return class JJKSummonManager extends foundry.applications.api.ApplicationV2 {
    get actor() { return this._jjkActor ? liveActor(this._jjkActor) : null; }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-summons"], window: { icon: "fas fa-ghost", resizable: true },
      position: { width: 560, height: "auto" },
      actions: {
        sheet: async function (ev, el) { (await fromUuid(el.dataset.actor).catch(() => null))?.sheet?.render(true); },
        select: async function (ev, el) {
          const doc = await fromUuid(el.dataset.token).catch(() => null);
          if (doc?.object) { doc.object.control({ releaseOthers: true }); canvas.animatePan?.({ x: doc.object.center.x, y: doc.object.center.y }); }
          else if (doc?.parent && doc.parent.id !== canvas?.scene?.id) ui.notifications.info(t("Summon.OtherScene", { scene: doc.parent.name }));
        },
        dismiss: async function (ev, el) {
          const summoner = await fromUuid(el.dataset.summoner).catch(() => null);
          if (summoner && await confirmDialog(t("Summon.Dismiss"), `<p>${esc(t("Summon.DismissConfirm", { name: el.dataset.name ?? "" }))}</p>`))
            await SUMMONS.dismiss(summoner, el.dataset.id);
          this.render();
        },
        repair: async function () {
          const n = await SUMMONS.repair({ deleteOrphanTokens: await confirmDialog(t("Summon.Repair"), `<p>${t("Summon.RepairTokens")}</p>`) });
          ui.notifications.info(t("Summon.Repaired", { n })); this.render();
        }
      }
    };
    get title() { return this.actor ? `${t("Summon.Manager")} — ${this.actor.name}` : `${t("Summon.Manager")} — ${t("Panel.GMWorld")}`; }
    async _renderHTML() {
      const owners = this.actor ? [this.actor] : SUMMONS.summoners();
      const card = (summoner, e) => {
        const doc = e.tokenUuid ? fromUuidSync?.(e.tokenUuid) : null;
        const a = doc?.actor;
        const hp = a?.system?.attributes?.hp ?? {}, ac = a?.system?.attributes?.ac?.value;
        const pool = a ? findPool(a) : null;
        const combat = game.combat;
        const left = e.rules?.rounds && e.combat?.id === combat?.id ? Math.max(0, e.combat.round + e.rules.rounds - combat.round) : null;
        const conds = [...(a?.statuses ?? [])].map((s) => CONFIG.statusEffects?.find?.((x) => x.id === s)?.name ?? s).map((n) => game.i18n.localize(n));
        const canDismiss = game.user.isGM || summoner.isOwner;
        return `<li class="jjk-summon" data-id="${esc(e.id)}">
          <img src="${esc(e.img ?? a?.img ?? "icons/svg/mystery-man.svg")}" alt="" width="48" height="48">
          <div class="jjk-summon-body"><header><strong>${esc(e.name)}</strong> <span class="jjk-chip">${esc(a?.system?.details?.type?.value ?? a?.type ?? "")}</span></header>
            <p class="jjk-summon-stats">${t("Summon.HP")} ${hp.value ?? "—"}/${hp.max ?? "—"} · ${t("Summon.AC")} ${ac ?? "—"}${pool ? ` · ${t("CE.Short")} ${poolValue(pool)}/${poolMax(pool)}` : ""}${left !== null ? ` · ${t("Summon.RoundsLeft", { n: left })}` : ""}${e.rules?.upkeep ? ` · ${t("CE.Upkeep")} ${Number(e.rules.upkeep) || 0}` : ""}</p>
            <p class="hint">${esc(e.techniqueName ?? "")}${this.actor ? "" : ` — ${esc(summoner.name)}`}${conds.length ? ` · ${conds.map(esc).join(", ")}` : ""}${doc ? "" : ` · <strong>${t("Summon.NoToken")}</strong>`}</p></div>
          <div class="btns">
            ${a ? `<button type="button" data-action="sheet" data-actor="${a.uuid}" title="${t("Summon.Sheet")}" aria-label="${t("Summon.Sheet")}"><i class="fas fa-id-card"></i></button>` : ""}
            ${doc ? `<button type="button" data-action="select" data-token="${doc.uuid}" title="${t("Summon.Select")}" aria-label="${t("Summon.Select")}"><i class="fas fa-crosshairs"></i></button>` : ""}
            ${canDismiss ? `<button type="button" data-action="dismiss" data-summoner="${esc(summoner.uuid)}" data-id="${esc(e.id)}" data-name="${esc(e.name)}" title="${t("Summon.Dismiss")}" aria-label="${t("Summon.Dismiss")}"><i class="fas fa-person-walking-arrow-right"></i></button>` : ""}
          </div></li>`;
      };
      const groups = owners.map((o) => {
        const list = activeEntries(SUMMONS.readRegistry(o));
        if (!list.length) return this.actor ? `<p class="hint">${t("Summon.None")}</p>` : "";
        return `${this.actor ? "" : `<h3>${esc(o.name)}</h3>`}<ul class="jjk-summon-list">${list.map((e) => card(o, e)).join("")}</ul>`;
      }).join("");
      const issues = game.user.isGM ? SUMMONS.diagnose() : [];
      const gm = game.user.isGM ? `<footer class="jjk-summon-gm"><p>${issues.length ? t("Summon.Issues", { n: issues.length }) : t("Summon.NoIssues")}</p>
        ${issues.length ? `<ul class="hint">${issues.slice(0, 8).map((p) => `<li>${t(`Summon.Issue.${p.kind}`)}: ${esc(p.entry?.name ?? p.token?.name ?? "?")}</li>`).join("")}</ul>
        <button type="button" data-action="repair"><i class="fas fa-screwdriver-wrench"></i> ${t("Summon.Repair")}</button>` : ""}</footer>` : "";
      return `<section class="jjk-panel">${groups || `<p class="hint">${t("Summon.None")}</p>`}${gm}</section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
    _onClose(options) { super._onClose?.(options); SUMMON_APPS.delete(this._jjkKey); }
  };
}
let JJKSummonManagerClass = null;
/** Summoning Manager: one actor's summons, or (GM, no actor) every active summon in the world. */
function openSummons(actor = null) {
  if (actor) { actor = requireActor(actor); if (!actor) return; }
  else if (!game.user.isGM) { actor = requireActor(null); if (!actor) return; }
  JJKSummonManagerClass ??= makeSummonManagerClass();
  const key = actor?.uuid ?? "world";
  let app = SUMMON_APPS.get(key);
  if (!app) {
    app = new JJKSummonManagerClass({ id: `jjk5e-summons-${key.replace(/\./g, "-")}` });
    app.actor = actor; app._jjkKey = key; SUMMON_APPS.set(key, app);
  }
  return app.render({ force: true });
}

/** GM side of a player request (socket or CONFIG.queries). Resolves true if performed. */
async function handleGMRequest(msg) {
  if (!game.user.isGM || !setting("playerGMRequests") || !msg?.requestedBy) return false;
  const requester = game.users.get(msg.requestedBy);
  const action = String(msg.action ?? "");
  const allowed = new Set(["summon", "dismiss", "tokenSwap", "customizeShikigami", "negEmotion", "transfigure", "storeTransfigured", "releaseTransfigured"]);
  if (!requester?.active || requester.isGM || !allowed.has(action)) return false;
  const actor = msg.payload?.actorUuid ? await fromUuid(msg.payload.actorUuid).catch(() => null) : null;
  // GM approval is explicit: client-provided user IDs are NOT a trusted identity.
  const confirmed = await confirmDialog(t("GMRequest.Title"),
    `<p>${t("GMRequest.From", { user: `<b>${esc(requester.name)}</b>`, action: `<b>${esc(action)}</b>`, actor: esc(actor?.name ?? "?") })}</p>
     ${msg.payload?.name || msg.payload?.sourceUuid ? `<p>${t("GMRequest.Target")}: <b>${esc(msg.payload.name ?? "")}</b> ${esc(msg.payload.sourceUuid ?? "")}</p>` : ""}
     <p>${t("GMRequest.Verify")}</p>`);
  if (!confirmed) return false;
  try {
    if (action === "summon") return (await gmSummon(msg.payload)) === true;
    else if (action === "dismiss") await gmDismiss(msg.payload);
    else if (GM_EXTRA[action]) await GM_EXTRA[action](msg.payload);
  } catch (err) { console.error(`${MODULE_ID} | GM request`, err); return false; }
  return true;
}

function viaGM(action, payload) {
  if (game.user.isGM) return GM_EXTRA[action] ? GM_EXTRA[action](payload) : (action === "summon" ? gmSummon(payload) : gmDismiss(payload));
  const gm = game.users.activeGM ?? game.users.find((u) => u.isGM && u.active);
  if (!gm) return ui.notifications.warn(t("Notify.NoGM"));
  // Remote GM requests are disabled unless the world GM opts in.
  if (!setting("playerGMRequests")) return ui.notifications.warn(t("Notify.AskGM"));
  const msg = { action, payload, gm: gm.id, requestedBy: game.user.id };
  // Foundry 13+: CONFIG.queries returns the GM's answer; older cores fall back to the socket.
  if (typeof gm.query === "function" && CONFIG.queries?.[GM_QUERY]) {
    return gm.query(GM_QUERY, msg, { timeout: 120000 })
      .then((done) => { if (!done) ui.notifications.warn(t("Notify.GMDeclined")); return done; })
      .catch((err) => { console.warn(`${MODULE_ID} | GM query`, err); ui.notifications.warn(t("Notify.GMDeclined")); return false; });
  }
  game.socket.emit(`module.${MODULE_ID}`, msg);
}

async function summon(actor, name, count = 1) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!name) return ui.notifications.warn(t("Summon.NeedName"));
  if (!canvas?.scene) return ui.notifications.warn(t("Notify.NoScene"));
  if (recallBlocked(actor,name)) {
    return ui.notifications.warn(t(optOn("totalityAlt") ? "Opt.Totality.UntilRest" : "Opt.Totality.Dead"));
  }
  return viaGM("summon", { actorUuid: actor.uuid, name, count: clamp(Number(count) || 1, 1, 20), userId: game.user.id, sceneId: canvas.scene.id });
}

async function dismissSummons(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!canvas?.scene) return ui.notifications.warn(t("Notify.NoScene"));
  return viaGM("dismiss", { actorUuid: actor.uuid, sceneId: canvas.scene.id });
}

// Existing Power of Words items in worlds already reference this effect.
const RETURN_WORD = "7oQehAPpiUeAQzXx";
const RETURN_EFFECT = "OdAilrDba32JCp7e";
const returningSummons = new Set();

async function returnWordItem(effect) {
  const origin = effectOriginUuid(effect) && await fromUuid(effectOriginUuid(effect)).catch(() => null);
  const template = origin?.documentName === "ActiveEffect" && origin.parent?.documentName === "Item" ? origin : null;
  const activityUuid = effect.flags?.dae?.activity;
  const activity = activityUuid && await fromUuid(activityUuid).catch(() => null);
  const item = template?.parent ?? activity?.item ?? origin?.item ?? origin;
  if (item?.documentName !== "Item" || item.flags?.jjk5e?.technique !== "Cursed Speech" || baseName(item) !== "Power of Words") return null;
  const source = item.effects?.get(RETURN_EFFECT);
  if (!source || (template ? source.uuid !== template.uuid : source.name !== effect.name)) return null;
  if (activityUuid && activityUuid !== `${item.uuid}.Activity.${RETURN_WORD}`) return null;
  return item;
}

function returnTargetToken(actor) {
  if (actor.isToken) return actor.token;
  // An actor effect cannot tell which linked token was selected. Only resolve a unique match.
  const matches = [];
  for (const scene of game.scenes ?? []) {
    for (const token of scene.tokens ?? []) {
      if (token.actorLink && token.actorId === actor.id) matches.push(token);
      if (matches.length > 1) return null;
    }
  }
  return matches[0] ?? null;
}

async function resolveReturnWord(effect, userId) {
  if (!isActiveGM() || effect.disabled || effect.transfer || effect.flags?.jjk5e?.technique !== "Cursed Speech") return;
  const actor = effect.parent;
  if (actor?.documentName !== "Actor") return;
  const item = await returnWordItem(effect);
  const user = game.users.get(userId);
  if (!item?.actor || !user || (!user.isGM && !(item.actor.testUserPermission?.(user, "OWNER") &&
    actor.testUserPermission?.(user, "OWNER")))) return;

  const token = returnTargetToken(actor);
  const nativeOrigin = token?.flags?.dnd5e?.summon?.origin ?? (actor.isToken ? actor.flags?.dnd5e?.summon?.origin : null);
  const summon = token?.flags?.jjk5e;
  if (!token || !(summon?.summon?.summonerUuid || summon?.summonedBy || nativeOrigin)) {
    await safeDelete(effect);
    ui.notifications.warn(t("Summon.ReturnNoTarget", { name: actor.name }));
    return;
  }
  if (returningSummons.has(token.uuid) || !token.parent?.tokens?.has(token.id)) return;
  returningSummons.add(token.uuid);
  try {
    // The summon engine observes deleteToken and closes its registry entry.
    await token.delete({ jjk5eSummon: true });
    if (token.parent?.tokens?.has(token.id)) throw new Error("Return did not remove the summoned token");
    if (!actor.isToken) await safeDelete(effect);
    await chat(item.actor, `<p>${t("Summon.Returned", { name: esc(token.name) })}</p>`);
  } finally { returningSummons.delete(token.uuid); }
}

/* -------------------------------------------- */
/*  Effect expiry (when Times Up is not active)  */
/* -------------------------------------------- */

/** Remove only the exhaustion levels this module previously added for mutual vows. */
async function expireVowExhaustion() {
  if (!isActiveGM()) return;
  const now = Number(game.time?.worldTime) || 0;
  for (const actor of game.actors?.contents ?? []) {
    const penalty = actor.getFlag(MODULE_ID, "mutualVowExhaustion");
    if (!penalty || now < (Number(penalty.expiry) || Infinity)) continue;
    const amount = Math.max(0, Number(penalty.amount) || 0);
    const exhaustion = Number(actor.system.attributes?.exhaustion) || 0;
    await actor.update({ "system.attributes.exhaustion": Math.max(0, exhaustion - amount) });
    await actor.unsetFlag(MODULE_ID, "mutualVowExhaustion");
  }
}

/* -------------------------------------------- */
/*  JJK Panel                                    */
/* -------------------------------------------- */

const PANELS = new Map();

const PANEL_TABS = [["combat", "fa-solid fa-bolt", "Panel.TabCombat"], ["body", "fa-solid fa-person", "Panel.TabBody"],
  ["summon", "fa-solid fa-paw", "Panel.TabSummon"], ["tools", "fa-solid fa-toolbox", "Panel.TabTools"]];

// Keys inside the panel (when no text field has focus). Global shortcuts are in Configure Controls.
const PANEL_KEYS = { "-": "ceMinus", "+": "cePlus", "=": "cePlus", "_": "ceMinus5", "*": "cePlus5", m: "maxOutput",
  r: "shortRest", n: "negEmotion", l: "limbRoll", "?": "help", 1: "tab:combat", 2: "tab:body", 3: "tab:summon", 4: "tab:tools",
  5: "tab:gm" };

/** Button with icon, label and a tooltip that names its shortcut. */
function pbtn(action, icon, label, { key = "", cls = "", data = "", tip = "" } = {}) {
  const tooltip = esc([tip || label, key ? `[${key}]` : ""].filter(Boolean).join(" "));
  return `<button type="button" class="${cls}" data-action="${action}" ${data} data-tooltip="${tooltip}" aria-label="${tooltip}">`
    + `${icon ? `<i class="${icon}"></i>` : ""}${label ? ` <span>${label}</span>` : ""}</button>`;
}

function panelHTML(actor, tab = "combat") {
  const gm = !!game.user.isGM;
  if (tab === "gm" && !gm) tab = "combat";
  const pool = findPool(actor);
  const value = pool ? poolValue(pool) : 0;
  const max = pool ? poolMax(pool) : 0;
  const pct = max ? Math.round((value / max) * 100) : 0;
  const tech = actor.getFlag(MODULE_ID, "technique");
  const ab = actor.getFlag(MODULE_ID, "ceAbility");
  const ro = Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0;
  const soul = Number(actor.getFlag(MODULE_ID, "soulAwareness")) || 0;
  const limbs = actor.getFlag(MODULE_ID, "limbs") ?? {};
  const zone = zoneEffect(actor);
  const zoneStacks = Number(zone?.flags?.jjk5e?.zone) || 0;
  const hr = isHeavenlyOnly(actor);
  // Players see their state; only the GM gets the "×" overrides (closing your own domain is allowed).
  const statusRow = (on, label, action, tone = "") => `<span class="jjk-chip ${on ? `on ${tone}` : ""}">${label}${on && action
    && (gm || action === "closeDomain") ? ` <a data-action="${action}" role="button" tabindex="0" data-tooltip="${t("Common.End")}" aria-label="${t("Common.End")}: ${esc(label)}"><i class="fas fa-times"></i></a>` : ""}</span>`;
  const limbRows = LIMBS.map((l) => {
    const st = limbs[l.key] ?? "ok";
    const btn = (s) => `<button type="button" class="${st === s ? "active" : ""}" data-action="limb" data-limb="${l.key}" data-status="${s}">${t(`Limb.${s}`)}</button>`;
    const cell = gm ? `${btn("ok")}${btn("broken")}${btn("lost")}` : `<span class="jjk-chip ${st === "ok" ? "" : "on"}">${t(`Limb.${st}`)}</span>`;
    return `<tr class="limb-${st}"><td>${t(`Limb.${l.key}`)}</td><td class="num">${limbThreshold(actor, l)}</td>`
      + `<td class="num">${limbThreshold(actor, l) * 2}</td><td class="btns">${cell}</td></tr>`;
  }).join("");
  const soulList = SOUL_ABILITIES.slice(0, soul).map((n) => `<li>${n}</li>`).join("");
  const suggestions = [...new Set([...Object.keys(SUMMON_ALIASES).map((k) => k.replace(/\b\w/g, (c) => c.toUpperCase())),
    ...game.actors.filter((a) => a.folder?.name === SUMMON_FOLDER || a.folder?.name === "JJK Shikigami").map((a) => a.name)])]
    .map((n) => `<option value="${esc(n)}"></option>`).join("");
  const sd = soulDamageOf(actor);
  const alerts = [domainOpen(actor), inBurnout(actor), !!zone, !!actor.getFlag(MODULE_ID, "pendingBlackFlash"), sd > 0, ro > 0]
    .filter(Boolean).length;

  const tabList = gm ? [...PANEL_TABS, ["gm", "fa-solid fa-crown", "Panel.TabGM"]] : PANEL_TABS;
  const tabs = `<nav class="jjk-tabs" role="tablist">${tabList.map(([id, icon, label], i) => `<button type="button" role="tab" aria-selected="${id === tab}" tabindex="${id === tab ? 0 : -1}" class="${id === tab ? "active" : ""}"
    data-action="jjkTab" data-tab="${id}" data-tooltip="${t(label)} [${i + 1}]"><i class="${icon}"></i> ${t(label)}${id === "combat" && alerts
    ? ` <span class="jjk-badge">${alerts}</span>` : ""}</button>`).join("")}</nav>`;

  const ceBlock = pool ? `<fieldset class="jjk-ce-card"><legend>${t("CE.Name")}</legend>
      <div class="jjk-meter ${pct <= 25 ? "low" : ""}">
        <div class="jjk-meter-num"><strong>${value}</strong><span>/ ${max}</span><em>${pct}%</em></div>
        <div class="jjk-bar" role="meter" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${value}" aria-label="${t("CE.Name")}">
          <div class="fill" style="width:${pct}%"></div></div>
      </div>
      <div class="jjk-row jjk-ce-quick">
        ${pbtn("ceMinus5", "", "−5", { key: "_", tip: t("Panel.Spend") + " 5" })}${pbtn("ceMinus", "", "−1", { key: "-", tip: t("Panel.Spend") + " 1" })}
        <input type="number" name="ceAmount" min="1" value="1" class="jjk-count" aria-label="${t("CE.Amount")}">
        ${pbtn("ceSpendN", "fa-solid fa-minus", t("Panel.SpendShort"), { cls: "jjk-primary" })}${pbtn("ceRegainN", "fa-solid fa-plus", t("Panel.RegainShort"))}
        ${pbtn("cePlus", "", "+1", { key: "+", tip: t("Panel.Regain") + " 1" })}${pbtn("cePlus5", "", "+5", { key: "*", tip: t("Panel.Regain") + " 5" })}
      </div>
      <div class="jjk-row">
        ${pbtn("negEmotion", "fas fa-face-angry", t("CE.NegativeEmotionShort"), { key: "N", tip: t("CE.NegativeEmotion") })}
        ${(() => { const rx = actor.getFlag(MODULE_ID, "shortRestExchange")?.state; const ready = rx === "open" && !game.combat?.started;
          return pbtn("shortRest", "fas fa-bed", t("CE.ShortRestShort"), { key: "R", cls: ready ? "" : "jjk-unavailable", data: ready ? "" : 'aria-disabled="true"',
            tip: ready ? t("CE.ShortRestTitle") : t(rx === "review" ? "Rest.InReview" : "Rest.NeedShortRest") }); })()}
      </div></fieldset>` : (hr ? "" : `<p class="jjk-note">${t("Panel.NoPool")} ${pbtn("chooseTechnique", "fas fa-hand-sparkles", t("Panel.ChooseTechnique"))}</p>`);

  const combat = `${ceBlock}${game.modules.get(MODULE_ID)?.api?.trackers?.panelSection?.(actor) ?? ""}
    <fieldset><legend>${t("Panel.Status")}</legend>
      <div class="jjk-row">
        ${statusRow(domainOpen(actor), t("Domain.Open"), "closeDomain")}
        ${statusRow(inBurnout(actor), t("Burnout.Name"), "clearBurnout", "danger")}
        ${statusRow(!!zone, zone ? `${t("Zone.Name")} ×${zoneStacks}` : t("Zone.Name"), "clearZone", "gold")}
        ${statusRow(!!actor.getFlag(MODULE_ID, "pendingBlackFlash"), "Black Flash ×3", "clearBF", "gold")}
        ${sd ? statusRow(true, `<i class="fas fa-ghost"></i> ${t("Soul.Name")} −${sd}`, "clearSoul", "danger") : ""}
        ${corruptionChip(actor)}
        ${activeGroups(actor).map((g) => `<span class="jjk-chip on">${t(`Group.${g}`)} <a data-action="endGroup" data-group="${g}" role="button" tabindex="0" data-tooltip="${t("Common.End")}" aria-label="${t("Common.End")}"><i class="fas fa-times"></i></a></span>`).join("")}
      </div>
      <div class="jjk-row">
        ${pbtn("domainHUD", "fa-solid fa-circle-half-stroke", t("Domain.HUD"))}
        ${pbtn("attackSelectedBarrier","fas fa-crosshairs",t("Domain.MarkerAttack"))}
        ${pbtn("weakHole","fas fa-door-open",t("Domain.WeakHole"), { tip: t("Domain.WeakHoleTip") })}
        ${canRecoverBurnout(actor) ? pbtn("burnoutRecovery", "fas fa-brain", `${t("Burnout.Recovery")} (4 CE)`) : ""}
      </div>
      <div class="jjk-row">
        ${refinementOf(actor) >= 400 && !domainOpen(actor) ? pbtn("quickDomain", "fas fa-stopwatch", t("Domain.Quick"), { cls: quickArmed(actor) ? "on" : "", tip: t("Domain.QuickHint") }) : ""}
        ${refinementOf(actor) >= 900 && domainOpen(actor) && !getDomain(actor)?.compressed && !getDomain(actor)?.noBarrier ? pbtn("compressDomain", "fas fa-compress", `${t("Domain.Compress")} (5 CE)`, { tip: t("Domain.CompressHint") }) : ""}
        ${!domainOpen(actor) && refinementOf(actor) < 1000 ? pbtn("trainRefinement", "fas fa-dumbbell", t("Domain.Train"), { tip: t("Domain.TrainHint") }) : ""}
        ${pbtn("refinementLog", "fas fa-book-open", t("Domain.Log"), { tip: t("Domain.LogHint") })}
        ${game.modules.get(MODULE_ID)?.api?.fx ? pbtn("domainBackdrop", "fas fa-image", t("Domain.Backdrop"), { tip: t("Domain.BackdropHint") }) : ""}
      </div></fieldset>
    ${hr ? "" : `<fieldset><legend>${t("Output.Title")}</legend>
      <div class="jjk-row">
        ${pbtn("maxOutput", "fas fa-bolt", t("Output.Max"), { key: "M" })}
        <span class="jjk-lbl">${t("Output.Reduced")}</span>
        ${gm ? pbtn("roDown", "", "−", { tip: t("Output.Reduced") + " −1" }) : ""}<strong class="jjk-num">${ro}</strong>${gm ? pbtn("roUp", "", "+", { tip: t("Output.Reduced") + " +1" }) : ""}
      </div>
      ${ro ? `<p class="jjk-note">${RO_ROWS[ro]}</p>` : ""}</fieldset>`}`;

  const body = `<fieldset><legend>${t("Soul.Awareness")}</legend>
      <div class="jjk-row">${gm ? pbtn("soulDown", "", "−") : ""}<strong class="jjk-num">${soul}</strong>${gm ? pbtn("soulUp", "", "+") : ""}</div>
      ${soul ? `<ul class="jjk-list">${soulList}</ul>` : ""}</fieldset>
    <fieldset><legend>${t("Soul.Name")}</legend>
      <div class="jjk-row"><span>${sd ? `−${sd} ${t("Soul.MaxHP")}` : "—"}</span>${sd && soul >= 6 && hasRCT(actor) ? pbtn("soulRCT", "fas fa-heart-pulse", t("Soul.HealRCT")) : ""}</div></fieldset>
    <fieldset><legend>${t("Limb.Title")}</legend>
      <table class="jjk-limbs"><thead><tr><th></th><th>${t("Limb.Broken")}</th><th>${t("Limb.Lost")}</th><th></th></tr></thead>
      <tbody>${limbRows}</tbody></table>
      <div class="jjk-row">${pbtn("limbRoll", "fas fa-dice-d6", t("Limb.Roll"), { key: "L" })}</div>
      ${rctPoolOf(actor) ? pbtn("limbRCT", "fas fa-heart-pulse", t("Limb.HealRCT")) : ""}
    </fieldset>`;

  const summonTab = `<fieldset><legend>${t("Summon.Title")}</legend>
      <div class="jjk-row">
        <input type="text" name="summonName" list="jjk-summon-${actor.id}" placeholder="${t("Summon.Placeholder")}">
        <datalist id="jjk-summon-${actor.id}">${suggestions}</datalist>
        <input type="number" name="summonCount" value="1" min="1" max="20" class="jjk-count" aria-label="${t("Summon.Count")}">
        ${pbtn("summon", "fas fa-paw", t("Summon.Do"), { cls: "jjk-primary" })}
        ${pbtn("dismiss", "fas fa-ghost", t("Summon.Dismiss"))}
        ${hasInsectStorage(actor) ? pbtn("insectStorage", "fas fa-box-archive", qol("Insect Storage", "Almacén del ciempiés")) : ""}
      </div>
      <p class="jjk-note">${t("Summon.Hint")}</p></fieldset>`;

  const tools = `<fieldset><legend>${t("Panel.Character")}</legend><div class="jjk-grid">
      ${hr ? "" : pbtn("chooseTechnique", "fas fa-hand-sparkles", t("Panel.ChooseTechnique"))}
      ${actor.type === "character" && !hr ? pbtn("reversals", "fas fa-rotate-left", t("Reversal.Manager")) : ""}
      ${hr ? "" : pbtn("ceAbility", "fas fa-brain", t("Panel.SetAbility"))}
      ${pbtn("techniqueBuilder", "fas fa-wand-magic-sparkles", t("Builder.Title"))}
      ${pbtn("pointBuy", "fas fa-dice-d20", t("PointBuy.Title"))}
      ${pbtn("vows", "fas fa-handshake", t("Vow.Title"))}
      ${pbtn("summons", "fas fa-ghost", t("Summon.Manager"))}
      ${pbtn("breakthroughs", "fas fa-bolt-lightning", t("Breakthrough.Manager"))}
      ${pbtn("barriers", "fas fa-torii-gate", t("Barrier.Manager"))}
      ${pbtn("career", "fas fa-id-badge", t("Career.Title"))}
      ${pbtn("exportJJK", "fas fa-file-export", t("Transfer.Export"), { tip: t("Transfer.ExportHint") })}
      ${pbtn("importJJK", "fas fa-file-import", t("Transfer.Import"), { tip: t("Transfer.ImportHint") })}
      ${pbtn("hotbar", "fas fa-table-cells", t("Keys.hotbar"))}
      ${pbtn("updateAutomation", "fas fa-arrows-rotate", t("Update.Title"))}
      ${pbtn("help", "fas fa-keyboard", t("Panel.Shortcuts"), { key: "?" })}
    </div></fieldset>${schoolPanel(actor, gm)}`;

  const bt = Number(actor.getFlag(MODULE_ID, "breakthroughs")) || 0;
  // Only the effects this actor really has: an empty "End effects" box would be a section with nothing to do.
  const gmClears = gm ? [
    inBurnout(actor) ? pbtn("clearBurnout", "fas fa-brain", `${t("Common.End")}: ${t("Burnout.Name")}`) : "",
    zone ? pbtn("clearZone", "fas fa-bolt-lightning", `${t("Common.End")}: ${t("Zone.Name")}`) : "",
    actor.getFlag(MODULE_ID, "pendingBlackFlash") ? pbtn("clearBF", "fas fa-xmark", `${t("Common.End")}: Black Flash`) : "",
    domainOpen(actor) ? pbtn("closeDomain", "fas fa-circle-xmark", t("Domain.Close")) : ""].join("") : "";
  const gmTab = gm ? `<p class="jjk-note">${t("Panel.GMHint")}</p>
    <fieldset><legend>${t("Panel.GMValues")}</legend><div class="jjk-grid">
      ${pool ? pbtn("gmCE", "fas fa-bolt", `${t("Panel.GMSetCE")} (${value}/${max})`) : ""}
      ${restReview(actor)?pbtn("restReview","fas fa-triangle-exclamation",t("Rest.Reconcile")):""}
      ${actor.flags?.jjk5e?.shikigami&&Number(actor.system.attributes?.hp?.value)===0?pbtn("shikigamiReview","fas fa-ghost",t("Totality.Resolve")):""}
      ${pbtn("engineDiagnostics", "fas fa-stethoscope", t("Diag.Title"))}
      ${pbtn("gmRefinement", "fas fa-circle-half-stroke", `${t("Domain.Refinement")}: ${refinementOf(actor)}`)}
      ${pbtn("advanceMinute", "fas fa-hourglass-half", t("Output.AdvanceMinute"), { tip: t("Output.AdvanceMinuteHint") })}
      ${pbtn("soulDamage", "fas fa-ghost", t("Soul.Apply"))}
      ${sd ? pbtn("clearSoul", "fas fa-xmark", t("Soul.Clear")) : ""}
    </div>
    <div class="jjk-row jjk-stepper"><span class="jjk-lbl-l">${t("Breakthrough.Name")}</span>
      ${pbtn("gmBreakthrough", "", "−", { data: 'data-d="-"' })}<strong class="jjk-num">${bt}</strong>${pbtn("gmBreakthrough", "", "+", { data: 'data-d="+"' })}</div></fieldset>
    <fieldset><legend>${t("Panel.GMClear")}</legend>${gmClears ? `<div class="jjk-grid">${gmClears}</div>` : `<p class="jjk-note">${t("Panel.NothingToClear")}</p>`}</fieldset>
    <fieldset><legend>${t("Panel.GMWorld")}</legend><div class="jjk-grid">
      ${pbtn("openHealth", "fas fa-stethoscope", t("Health.Title"))}
      ${pbtn("openSetup", "fas fa-sliders", t("Setup.Title"))}
      ${pbtn("groupSave", "fas fa-people-group", t("Bridge.GroupSave"))}
      ${pbtn("updateAll", "fas fa-arrows-rotate", t("Update.AllActors"))}
      ${pbtn("summonsWorld", "fas fa-ghost", t("Summon.Manager"))}
      ${pbtn("vowsWorld", "fas fa-handshake", t("Vow.Manager"))}
    </div></fieldset>` : "";

  return `
  <section class="jjk-panel" data-tab="${tab}">
    <header class="jjk-head">
      <img src="${ICONS}/seal-ju.svg" alt="">
      <div>
        <div class="jjk-name">${esc(actor.name)} <span class="jjk-role ${gm ? "gm" : ""}">${gm ? "GM" : t("Panel.Player")}</span></div>
        <div class="jjk-sub">${hr ? t("Panel.HR") : `${t("Panel.Technique")}: <strong>${esc(tech ?? t("Panel.None"))}</strong>`}
          ${hr ? "" : ` · ${t("Panel.CEAbility")}: <strong>${ab ? ab.toUpperCase() : "?"}</strong>`}</div>
      </div>
      <div class="jjk-head-btns">${pbtn("help", "fas fa-keyboard", "", { key: "?", tip: t("Panel.Shortcuts") })}</div>
    </header>
    ${tabs}
    <div class="jjk-tab-body">${{ combat, body, summon: summonTab, tools, gm: gmTab }[tab] ?? combat}${optionalPanel(actor, tab)}</div>
  </section>`;
}

/** Shortcut reference (global keybindings + panel keys). */
async function showShortcuts() {
  const fmt = (k) => k.replace(/^Key/, "").replace("Minus", "−").replace("Equal", "=");
  const global = KEY_ACTIONS.filter(([, , , , gm]) => !gm || game.user.isGM)
    .map(([id, key, mods]) => `<tr><td><kbd>${[...mods, fmt(key)].join(" + ")}</kbd></td><td>${t(`Keys.${id}`)}</td></tr>`).join("");
  const local = Object.entries(PANEL_KEYS).filter(([k]) => !/[0-9_*=]/.test(k))
    .map(([k, a]) => `<tr><td><kbd>${k.toUpperCase()}</kbd></td><td>${t(`Panel.Key.${a}`)}</td></tr>`).join("");
  const content = `<div class="jjk-help"><h3>${t("Panel.GlobalKeys")}</h3><table>${global}</table>
    <p class="notes">${t("Panel.KeysEditable")}</p>
    <h3>${t("Panel.PanelKeys")}</h3><table>${local}<tr><td><kbd>${game.user.isGM ? "1–5" : "1–4"}</kbd></td><td>${t("Panel.Key.tabs")}</td></tr>
    <tr><td><kbd>Shift + −/+</kbd></td><td>${t("Panel.Key.five")}</td></tr></table>
    <p class="notes">${t("Keys.HudHint")}</p></div>`;
  return foundry.applications.api.DialogV2.prompt({ window: { resizable: true, title: t("Panel.Shortcuts") }, classes: ["jjk5e-ui", "jjk5e-dialog"], content, rejectClose: false,
    ok: { label: t("Common.OK") } });
}

const panelAmount = (root) => Math.max(1, Math.floor(Number(root?.querySelector?.("[name=ceAmount]")?.value) || 1));
const PANEL_ACTIONS = {
  insectStorage: actor => openInsectStorage(actor),
  jjkTab: (actor, target, root, app) => { if (app) { app._tab = target.dataset.tab; app._focusTab = true; } },
  ceMinus: (actor) => spendCE(actor, 1, t("CE.Spent")),
  cePlus: (actor) => spendCE(actor, -1, t("CE.Regained")),
  ceMinus5: (actor) => spendCE(actor, 5, t("CE.Spent")),
  cePlus5: (actor) => spendCE(actor, -5, t("CE.Regained")),
  ceSpendN: (actor, target, root) => spendCE(actor, panelAmount(root), t("CE.Spent")),
  ceRegainN: (actor, target, root) => spendCE(actor, -panelAmount(root), t("CE.Regained")),
  domainHUD: (actor) => openDomainHUD(actor),
  quickDomain: (actor) => quickArmed(actor) ? actor.unsetFlag(MODULE_ID, "quickDomain") : actor.setFlag(MODULE_ID, "quickDomain", turnStamp()),
  advanceMinute: () => game.user.isGM && game.time?.advance?.(60),
  compressDomain: (actor) => compressDomain(actor),
  trainRefinement: (actor) => trainRefinement(actor),
  engineDiagnostics: () => showIntegrationDiagnostics(),
  attackSelectedBarrier: () => attackSelectedBarrier(),
  weakHole: () => promptWeakHole(),
  vows: (actor) => openVows(actor),
  summons: (actor) => openSummons(actor),
  breakthroughs: (actor) => openBreakthroughs(actor),
  reversals: (actor) => openReversals(actor),
  barriers: () => openBarriers(),
  exportJJK: (actor) => exportJJK(actor),
  importJJK: (actor) => importJJK(actor),
  career: (actor) => openCareer(actor),
  hotbar: (actor) => fillHotbar(actor),
  help: () => showShortcuts(),
  updateAll: () => updateAllAutomation(),
  gmRefinement: async (actor) => {
    const n = await promptNumber(t("Domain.Refinement"), t("Domain.RefinementPrompt"), refinementOf(actor));
    if (!n) return;
    const before = refinementOf(actor), after = clamp(n, 1, 1000);
    await actor.setFlag(MODULE_ID, "refinement", after);
    if (after !== before) await logRefinement(actor, after - before, after, "GM");
  },
  refinementLog: (actor) => openRefinementLog(actor),
  techTracker: (actor, target) => game.modules.get(MODULE_ID)?.api?.trackers?.act?.(actor, { ...target.dataset }),
  domainBackdrop: (actor) => game.modules.get(MODULE_ID)?.api?.fx?.chooseBackdrop?.(actor),
  gmBreakthrough: async (actor, target) => {
    // A GM correction is a ledger event (no Zone, no recovery): the history shows who changed the count.
    const total = ledgerTotal(readLedger(actor.flags?.[MODULE_ID])) + (target.dataset.d === "-" ? -1 : 1);
    await addBreakthrough(actor, 0, t("Breakthrough.Corrected"), { kind: "correction", total: Math.max(0, total) });
  },
  gmCE: async (actor) => {
    const pool = findPool(actor);
    if (!pool) return;
    const n = await promptNumber(t("Panel.GMSetCE"), t("CE.Amount"), poolValue(pool));
    if (n === null) return;
    await setExactCE(actor,Number(n));
  },
  ceSpend: (actor) => promptCE("spend", actor),
  ceRegain: (actor) => promptCE("regain", actor),
  negEmotion: (actor) => negativeEmotion(actor),
  shortRest: (actor) => shortRestCE(actor),
  restReview: (actor) => resolveRestExchange(actor),
  shikigamiReview: (actor) => recordFallenShikigami(actor),
  chooseTechnique: (actor) => chooseTechnique(actor),
  ceAbility: (actor) => chooseCEAbility(actor),
  pointBuy: (actor) => pointBuy(actor),
  closeDomain: (actor) => closeDomain(actor),
  clearBurnout: async (actor) => {
    const ids = actor.effects.filter((e) => e.flags?.jjk5e?.kind === "burnout" || e.flags?.jjk5e?.burnout).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  },
  clearZone: async (actor) => { const z = zoneEffect(actor); if (z) await safeDelete(z); },
  clearBF: (actor) => actor.unsetFlag(MODULE_ID, "pendingBlackFlash"),
  endGroup: (actor, target) => endGroup(actor, target.dataset.group),
  maxOutput: (actor) => maximumOutput(actor, true),
  roDown: (actor) => setReducedOutput(actor, (Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0) - 1),
  roUp: (actor) => setReducedOutput(actor, (Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0) + 1),
  soulDown: (actor) => setSoulAwareness(actor, (Number(actor.getFlag(MODULE_ID, "soulAwareness")) || 0) - 1),
  soulUp: (actor) => setSoulAwareness(actor, (Number(actor.getFlag(MODULE_ID, "soulAwareness")) || 0) + 1),
  limb: (actor, target) => setLimb(actor, target.dataset.limb, target.dataset.status),
  limbRoll: (actor) => rollLimb(actor),
  summon: (actor, target, root) => summon(actor, root.querySelector("[name=summonName]")?.value,
    root.querySelector("[name=summonCount]")?.valueAsNumber),
  dismiss: (actor) => dismissSummons(actor),
  updateAutomation: (actor) => updateAutomation(actor),
  burnoutRecovery: (actor) => burnoutRecovery(actor),
  clearSoul: (actor) => clearSoulDamage(actor),
  corruptionUp: (actor) => adjustCorruption(actor, 5),
  corruptionDown: (actor) => adjustCorruption(actor, -5),
  soulRCT: (actor) => healSoulWithRCT(actor),
  limbRCT: (actor) => healLimbWithRCT(actor),
  techniqueBuilder: (actor) => techniqueBuilder(actor),
  soulDamage: async (actor) => {
    const n = await promptNumber(t("Soul.Apply"), t("Soul.Amount"), 0);
    if (n > 0) await applySoulDamage(actor, n, { untilRest: true, source: game.user.name });
  }
};

// Overrides that only the GM may use (hidden for players and refused if called anyway).
const GM_PANEL_ACTIONS = new Set(["clearBurnout", "clearZone", "clearBF", "clearSoul", "soulDamage", "roUp", "roDown",
  "soulUp", "soulDown", "limb", "gmRefinement", "gmBreakthrough", "gmCE", "updateAll","engineDiagnostics","restReview","shikigamiReview","advanceMinute"]);

function makePanelClass() {
  const Base = foundry.applications?.api?.ApplicationV2;
  if (!Base) return null;
  const actions = {};
  for (const [name, fn] of Object.entries(PANEL_ACTIONS)) {
    actions[name] = async function (event, target) {
      // One action at a time: further clicks are ignored until it finishes (no double spending).
      if (this._busy) return;
      if (GM_PANEL_ACTIONS.has(name) && !game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
      this._busy = true;
      this.element?.classList?.add("jjk-busy");
      try { await fn(this.actor, target, this.element, this); } catch (err) { reportError(name, err); }
      finally { this._busy = false; this.element?.classList?.remove("jjk-busy"); }
      if (this.rendered) this.render();
    };
  }
  return class JJKPanel extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return liveActor(this._jjkActor); }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-panel-app"],
      window: { icon: "fas fa-yin-yang", resizable: true },
      position: { width: 480, height: "auto" },
      actions
    };

    constructor(actor, options = {}) {
      super(foundry.utils.mergeObject({ id: `jjk5e-panel-${actor.uuid.replace(/\./g, "-")}` }, options));
      this.actor = actor;
    }

    get title() { return `JJK — ${this.actor.name}`; }

    async _renderHTML() { return panelHTML(this.actor, this._tab ?? "combat"); }

    _replaceHTML(result, content) {
      content.innerHTML = result; bindTabKeys(content);
      if (this._focusTab) { this._focusTab = false; content.querySelector(".jjk-tabs button.active")?.focus(); }
    }

    _onRender(context, options) {
      super._onRender?.(context, options);
      if (this._keysBound || !this.element) return;
      this._keysBound = true;
      this.element.tabIndex = -1;
      this.element.addEventListener("keydown", (ev) => {
        if (ev.ctrlKey || ev.metaKey || ev.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName ?? "")) return;
        const act = PANEL_KEYS[ev.key];
        if (!act) return;
        ev.preventDefault(); ev.stopPropagation();
        if (act.startsWith("tab:")) { this._tab = act.slice(4); this.render(); return; }
        const fake = { dataset: {} };
        this.options.actions[act]?.call(this, ev, fake);
      });
      this.element.addEventListener("pointerdown", () => this.element.focus({ preventScroll: true }));
    }

    _onClose(options) {
      PANELS.delete(this.actor.uuid);
      return super._onClose?.(options);
    }
  };
}

let JJKPanelClass = null;

function openPanel(actor, tab) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKPanelClass ??= makePanelClass();
  if (!JJKPanelClass) return ui.notifications.error(t("Notify.NoAppV2"));
  let app = PANELS.get(actor.uuid);
  if (!app) {
    app = new JJKPanelClass(actor);
    PANELS.set(actor.uuid, app);
  }
  if (typeof tab==="string" && (PANEL_TABS.some(([id])=>id===tab)||(tab==="gm"&&game.user.isGM))) app._tab=tab;
  syncResource(actor);
  return app.render({ force: true });
}

/** Coalesce several document updates in the same frame into one render of each open JJK window. */
const RENDER_QUEUE = new Set();
let renderFrame = 0;
function renderSoon(app) {
  if (!app?.rendered) return;
  RENDER_QUEUE.add(app);
  if (renderFrame) return;
  const flush = () => {
    renderFrame = 0;
    const apps = [...RENDER_QUEUE]; RENDER_QUEUE.clear();
    for (const a of apps) if (a.rendered) a.render();
  };
  renderFrame = typeof requestAnimationFrame === "function" ? requestAnimationFrame(flush) : setTimeout(flush, 16);
}

function refreshPanels(actor) {
  if (!actor) return;
  renderSoon(PANELS.get(actor.uuid));
}

Hooks.once("tidy5e-sheet.ready", api => {
  const selector = api.constants?.SHEET_PARTS?.NAME_CONTAINER;
  if (!selector || typeof api.models?.HtmlContent !== "function" || typeof api.registerCharacterContent !== "function") return;
  api.registerCharacterContent(new api.models.HtmlContent({
    html: '<span hidden aria-hidden="true" class="jjk5e-tidy-anchor"></span>',
    injectParams: { selector: `[data-tidy-sheet-part="${selector}"]`, position: "afterend" },
    onRender: ({ app, element }) => addHeaderButton(app, element)
  }));
});

function addHeaderButton(app, root) {
  if (!setting("headerButton")) return;
  const actor = app.actor ?? app.document;
  if (!actor || actor.documentName !== "Actor" || actor.type !== "character" || !actor.isOwner) return;
  root = root instanceof HTMLElement ? root : root?.[0];
  const el = app.element instanceof HTMLElement ? app.element : app.element?.[0] ?? root;
  const header = el?.querySelector?.(".window-header") ?? root?.closest?.(".app, .application")?.querySelector(".window-header");
  if (!header || header.querySelector(".jjk5e-open")) return;
  const isV2 = header.tagName === "HEADER" && !!el?.classList?.contains("application");
  const btn = document.createElement(isV2 ? "button" : "a");
  btn.className = isV2 ? "header-control icon jjk5e-open" : "header-button control jjk5e-open";
  btn.type = isV2 ? "button" : undefined;
  btn.title = t("Panel.Open");
  btn.innerHTML = isV2 ? `<i class="fas fa-yin-yang"></i>` : `<i class="fas fa-yin-yang"></i>JJK`;
  btn.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); openPanel(actor); });
  const anchor = header.querySelector('[data-action="close"], .close, .header-button.close');
  if (anchor) anchor.before(btn);
  else header.append(btn);
}

/* -------------------------------------------- */
/*  Soul Damage (V.6 Rules of Thumb)              */
/* -------------------------------------------- */

// Soul Damage lowers maximum HP. Reverse Cursed Technique and regeneration cannot restore it: the reduction is an
// effect on the actor (hp.tempmax), so healing stops at the reduced maximum. Sources that say "until a long rest"
// mark the reduction as restUntil and it ends on a long rest; other sources stay until the GM removes the effect.
const soulEffect = actor => actor?.effects?.find(effect => effect.flags?.jjk5e?.kind === "soul");
function soulInjury(actor) {
  const flags = soulEffect(actor)?.flags?.jjk5e;
  const total = Math.max(0, Number(flags?.soulDamage) || 0);
  const lasting = Math.min(total, Math.max(0, Number(flags?.soulLastingDamage ?? (flags?.lasting ? total : 0)) || 0));
  return { total, lasting };
}
const soulDamageOf = actor => soulInjury(actor).total;

async function setSoulInjury(actor, total, lasting) {
  if (!total) {
    const effect = soulEffect(actor);
    if (effect) await effect.delete();
    return;
  }
  return setKindEffect(actor, "soul", {
    name: `${t("Soul.Name")} (-${total})`, img: "icons/magic/death/projectile-skull-flaming-purple.webp",
    disabled: false, changes: [{ key: "system.attributes.hp.tempmax", mode: 2, value: String(-total) }],
    description: `<p>${t(lasting ? "Soul.DescriptionLasting" : "Soul.Description", { total })}</p>`,
    flags: { jjk5e: { soulDamage: total, soulLastingDamage: lasting, lasting: lasting > 0 } }
  });
}

async function applySoulDamage(actor, amount, { untilRest = true, source = "" } = {}) {
  actor = requireActor(actor);
  const dmg = Math.floor(Number(amount));
  if (!actor?.isOwner || !Number.isFinite(dmg) || dmg <= 0) return 0;
  return queueCE(actor, async () => {
    const injury = soulInjury(actor);
    const total = injury.total + dmg;
    await setSoulInjury(actor, total, injury.lasting + (untilRest ? 0 : dmg));
    const hp = actor.system?.attributes?.hp ?? {};
    const max = Math.max(0, (Number(hp.max) || 0) + (Number(hp.tempmax) || 0));
    if (Number(hp.value) > max) await actor.update({ "system.attributes.hp.value": max });
    await chat(actor, `<p><i class="fas fa-ghost"></i> ${t("Soul.Applied", { name: esc(actor.name), dmg, total, source: esc(source) })}</p>`);
    return total;
  });
}

function healingProhibited(actor, { natural = false } = {}) {
  return actor?.effects?.some(effect => liveWard(effect) && (effect.flags?.jjk5e?.noHealing ||
    (baseName(effect) === "Mortal" && effect.flags?.jjk5e?.technique === "Eight Heads"))) ||
    (!natural && !!findItemByName(actor, "Heavenly Pact: Healing Incompatibility"));
}

function rctHealingItem(item) {
  return /^(Reverse Cursed Technique(?: \(Healing Pool\))?|Positive Energy Master)$/.test(baseName(item));
}

function healingItem(options) {
  const origin = options.originatingMessage ?? options.origin;
  const item = origin?.getAssociatedActivity?.()?.item ?? origin?.getAssociatedItem?.();
  if (item) return item;
  const uuid = options.jjk5eHealingItemUuid ?? options.midi?.jjk5eHealingItemUuid;
  if (uuid) {
    try { return fromUuidSync(uuid); } catch { return null; }
  }
  return null;
}

function guardHPRecovery(actor, changes, options = {}) {
  const key = "system.attributes.hp.value";
  const flat = Object.hasOwn(changes, key);
  const next = flat ? changes[key] : foundry.utils.getProperty(changes, key);
  const hp = Number(actor.system?.attributes?.hp?.value) || 0;
  if (options.midiUndo || next == null || Number(next) <= hp) return;
  if (!healingProhibited(actor, { natural: options.isRest === true }) && !(rctHealingItem(healingItem(options)) && isCursedSpiritPC(actor))) return;
  if (flat) changes[key] = hp;
  else foundry.utils.setProperty(changes, key, hp);
}

const pendingRestHealing = new WeakMap();

function trackBodyRest(actor, result, config) {
  if (!(result?.longRest ?? config?.type === "long") || !result?.updateData) return;
  const key = "system.attributes.hp.value";
  const desired = result.updateData[key] ?? foundry.utils.getProperty(result.updateData, key);
  if (desired != null) pendingRestHealing.set(result, Number(desired));
}

async function recoverBodyOnLongRest(actor, result) {
  return queueCE(actor, async () => {
    const injury = soulInjury(actor);
    if (injury.total !== injury.lasting) await setSoulInjury(actor, injury.lasting, injury.lasting);
    const mortal = actor.effects.filter(effect => baseName(effect) === "Mortal" && effect.flags?.jjk5e?.technique === "Eight Heads");
    for (const effect of mortal) await safeDelete(effect);
    const desired = pendingRestHealing.get(result);
    pendingRestHealing.delete(result);
    if (!Number.isFinite(desired) || healingProhibited(actor, { natural: true })) return;
    const hp = actor.system?.attributes?.hp ?? {};
    const max = Math.max(0, (Number(hp.max) || 0) + (Number(hp.tempmax) || 0));
    if (Math.min(desired, max) > Number(hp.value)) {
      await actor.update({ "system.attributes.hp.value": Math.min(desired, max) }, { isRest: true });
    }
  });
}

const rctPoolOf = actor => findItemByName(actor, "Reverse Cursed Technique (Healing Pool)");

function rctTreatmentLimit(actor) {
  const uses = rctPoolOf(actor)?.system?.uses;
  return Math.min(Math.floor(Math.max(0, (Number(uses?.max) || 0) - (Number(uses?.spent) || 0)) / 10), Math.max(1, ceMod(actor)));
}

async function commitBodyTreatment(actor, treatment, units) {
  if (!actor?.isOwner || !Number.isSafeInteger(units) || units < 1) return false;
  return queueCE(actor, async () => {
    const pool = rctPoolOf(actor);
    if (!pool || units > rctTreatmentLimit(actor) || healingProhibited(actor) || cePending(findPool(actor))) return false;
    const injury = soulInjury(actor);
    const limb = LIMBS.find(part => part.key === treatment && part.mult === 1);
    const limbStatus = limb && actor.getFlag(MODULE_ID, "limbs")?.[limb.key];
    if (treatment === "soul") {
      if (!injury.total || Number(actor.getFlag(MODULE_ID, "soulAwareness")) < 6 || units > Math.ceil(injury.total / 10)) return false;
    } else if (!["broken", "lost"].includes(limbStatus) || units !== (limbStatus === "lost" ? 2 : 1)) return false;
    const activity = { item: pool, actor, id: "BGwzqb2aPck3yZ7U" };
    const profile = activityEnergyProfile(actor, activity, { scaling: units - 1 });
    if (!(profile.cost > 0) || !validActivityCE(actor, activity, { scaling: units - 1 })) return false;
    const spent = Number(pool.system.uses.spent) || 0;
    if (!(await doSpendCE(actor, profile.cost, t("Soul.HealRCT"), { exact: true }))) return false;
    let poolDebited = false;
    try {
      await pool.update({ "system.uses.spent": spent + 10 * units });
      poolDebited = true;
      if (limb) {
        const effect = kindEffect(actor, "limb:" + limb.key);
        if (effect) await effect.delete();
        await setLimb(actor, limb.key, "ok");
      }
      else {
        const rest = Math.max(0, injury.total - 10 * units);
        const lasting = Math.max(0, injury.lasting - 10 * units);
        await setSoulInjury(actor, rest, lasting);
      }
    } catch (err) {
      if (poolDebited) await pool.update({ "system.uses.spent": spent });
      await doSpendCE(actor, -profile.cost, t("Soul.HealRCT"), { exact: true });
      throw err;
    }
    if (profile.sixEyes) await actor.unsetFlag(MODULE_ID, "sixEyesNext");
    return limb ? 10 * units : Math.min(injury.total, 10 * units);
  });
}

function requestBodyTreatment(actor, treatment, units) {
  if (ceAuthorityEnabled() && !isActiveGM()) return ceAuthorityRequest("bodyTreatment", { actorUuid: actor.uuid, treatment, units });
  return commitBodyTreatment(actor, treatment, units);
}

async function healSoulWithRCT(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  const sd = soulDamageOf(actor), max = Math.min(Math.ceil(sd / 10), rctTreatmentLimit(actor));
  if (max < 1 || Number(actor.getFlag(MODULE_ID, "soulAwareness")) < 6 || healingProhibited(actor)) {
    ui.notifications.warn(t("Soul.HealRCTUnavailable"));
    return false;
  }
  const n = Number(await promptNumber(t("Soul.HealRCT"), t("Soul.HealRCTPrompt", { max, sd }), max));
  if (!Number.isSafeInteger(n) || n < 1 || n > max) return false;
  const healed = await requestBodyTreatment(actor, "soul", n);
  if (healed) await chat(actor, `<p><i class="fas fa-heart-pulse"></i> ${t("Soul.HealRCTDone", { name: esc(actor.name), healed, rest: soulDamageOf(actor) })}</p>`);
  return healed;
}

async function healLimbWithRCT(actor) {
  if (!actor?.isOwner || healingProhibited(actor)) return false;
  const limbs = actor.getFlag(MODULE_ID, "limbs") ?? {};
  const choices = LIMBS.filter(({ key, mult }) => mult === 1 && ["broken", "lost"].includes(limbs[key]) &&
    rctTreatmentLimit(actor) >= (limbs[key] === "lost" ? 2 : 1));
  if (!choices.length) { ui.notifications.warn(t("Soul.HealRCTUnavailable")); return false; }
  const options = choices.map(({ key }) => `<option value="${key}">${t("Limb." + key)} (${limbs[key] === "lost" ? 20 : 10} HP)</option>`).join("");
  const key = await promptField(t("Limb.HealRCT"), `<select name="limb">${options}</select>`, "limb");
  if (!choices.some(choice => choice.key === key)) return false;
  return requestBodyTreatment(actor, key, limbs[key] === "lost" ? 2 : 1);
}

async function clearSoulDamage(actor) {
  actor = requireActor(actor);
  if (actor?.isOwner) return queueCE(actor, () => setSoulInjury(actor, 0, 0));
}

/** Is this damage Soul Damage? Item flag soulDamage: true | [activityIds]; or the attacker's Soul Strike effect. */
function soulDamageSource(workflow) {
  const item = workflow?.item;
  const activity = workflow?.activity;
  const sd = item?.flags?.jjk5e?.soulDamage;
  if (sd === true || (Array.isArray(sd) && sd.includes(activity?.id))) return { source: item.name, lasting: !!item.flags.jjk5e.soulLasting };
  const fx = workflow?.actor?.effects?.find((e) => liveWard(e) && e.flags?.jjk5e?.soulStrike);
  const strike = fx?.flags?.jjk5e?.soulStrike;
  if (!strike) return null;
  const hit = { source: fx.name, lasting: !!fx.flags.jjk5e.soulLasting };
  const unarmed = activity?.attack?.type?.classification === "unarmed" || item?.system?.type?.value === "natural"
    || /unarmed/i.test(item?.name ?? "");
  const types = new Set([...(workflow?.damageRolls ?? [])].flatMap((r) => [r.options?.type, ...(r.options?.types ?? [])]).filter(Boolean));
  if ((strike === "unarmed" && unarmed) || (strike === "fire" && types.has("fire")) || strike === "all") return hit;
  return null;
}

const pendingSoulHits = new WeakMap();

function captureSoulHit(actor, amount, updates, options) {
  if (!actor?.isOwner || !(amount > 0) || !options || options.midiUndo) return;
  const origin = options.originatingMessage ?? options.origin;
  const activity = origin?.getAssociatedActivity?.();
  const item = activity?.item ?? origin?.getAssociatedItem?.();
  const attacker = activity?.actor ?? item?.actor ?? origin?.getAssociatedActor?.();
  const hit = soulDamageSource({ item, activity, actor: attacker, damageRolls: origin?.rolls });
  if (!hit) return;
  const before = Number(actor.system?.attributes?.hp?.value);
  const key = "system.attributes.hp.value";
  const after = Number(updates[key] ?? foundry.utils.getProperty(updates, key));
  if (Number.isFinite(before) && Number.isFinite(after) && before > after) {
    // Midi and dnd5e can clone the updates before writing. The apply event retains the same options.
    let targets = pendingSoulHits.get(options);
    if (!targets) pendingSoulHits.set(options, targets = new Map());
    targets.set(actor.uuid, { before, after, hit });
  }
}

async function resolveSoulHit(actor, amount, options) {
  if (!(amount > 0) || !options) return;
  const targets = pendingSoulHits.get(options);
  const pending = targets?.get(actor.uuid);
  if (!pending) return;
  targets.delete(actor.uuid);
  const after = Math.max(pending.after, Number(actor.system?.attributes?.hp?.value));
  const loss = pending.before - after;
  if (loss > 0) await applySoulDamage(actor, loss, { untilRest: !pending.hit.lasting, source: pending.hit.source });
}

/* -------------------------------------------- */
/*  Idle Transfiguration: Transfigured Creatures  */
/* -------------------------------------------- */

// V.6: necrotic damage from an Idle Transfiguration feature that drops a creature to 0 HP turns it into one of the
// caster's Transfigured Creatures (not Constructs; at most level × CE mod). The GM client creates a world NPC copy in
// the "JJK: Transfigured" folder owned by the caster's players; the reserve window opens, deploys and stores them.
const pendingTransfig = new WeakMap();
/** Soul Multiplicity: Body Repel and Polymorphic Soul Isomer spend 2+ transfigured creatures. */
const SOUL_FUSION = new Set(["Qa1Z5K8PGagni1yp", "DkMPUGZUeB2uIync"]);
const TRANSFIG_SEEN = new Set();
const TRANSFIG_BUSY = new Set();

function transfigOrigin(options) {
  const origin = options?.originatingMessage ?? options?.origin;
  const activity = origin?.getAssociatedActivity?.();
  const item = activity?.item ?? origin?.getAssociatedItem?.();
  const caster = activity?.actor ?? item?.actor ?? origin?.getAssociatedActor?.();
  return { origin, item, caster, rolls: origin?.rolls };
}

function captureTransfiguration(actor, amount, updates, options) {
  if (!actor || !options || options.midiUndo || !setting("transfiguredCreatures")) return;
  const { origin, item, caster, rolls } = transfigOrigin(options);
  if (!caster || !transfigSource(item, rolls)) return;
  const key = "system.attributes.hp.value";
  const before = Number(actor.system?.attributes?.hp?.value);
  const after = Number(updates?.[key] ?? foundry.utils.getProperty(updates ?? {}, key));
  if (!transfigEligible({ target: actor, caster, before, after }).ok) return;
  let map = pendingTransfig.get(options);
  if (!map) pendingTransfig.set(options, map = new Map());
  map.set(actor.uuid, { casterUuid: caster.uuid, eventId: `${origin?.id ?? "x"}:${actor.uuid}` });
}

async function resolveTransfiguration(actor, amount, options) {
  const map = options ? pendingTransfig.get(options) : null;
  const pending = map?.get(actor?.uuid);
  if (!pending) return;
  map.delete(actor.uuid);
  if (Number(actor.system?.attributes?.hp?.value) > 0) return;
  return requestTransfiguration({ targetUuid: actor.uuid, ...pending });
}

function requestTransfiguration(payload) {
  // Only a GM client writes; on player clients the GM sees the same HP drop (transfigHpDrop) and acts on it.
  if (game.user.isGM) return GM_EXTRA.transfigure(payload);
  return null;
}

/**
 * 2.29.4: the GM recognises a Transfiguration kill by itself, whoever rolled and whichever module applied the damage
 * (dnd5e card buttons, Midi-QOL, a manual edit right after the roll). Every client sees the usage and damage cards of
 * an Idle Transfiguration feature with necrotic damage; the GM keeps them for 30 s with their targets. When an NPC's
 * HP then drops from above 0 to 0, the newest matching card names the caster.
 */
const TRANSFIG_HITS = new Map();
const TRANSFIG_WINDOW = 120000;
function noteTransfigCard(message) {
  if (!isActiveGM() || !setting("transfiguredCreatures") || !message) return;
  let activity = null, item = null;
  try { activity = message.getAssociatedActivity?.() ?? null; item = activity?.item ?? message.getAssociatedItem?.() ?? null; } catch { /* */ }
  if (item?.flags?.jjk5e?.technique !== "Idle Transfiguration") return;
  const caster = activity?.actor ?? item.actor;
  const types = transfigDamageTypes(message.rolls);
  // Prefer the actual damage types when a roll has resolved its type.
  if (!types.size) for (const part of activity?.damage?.parts ?? []) for (const ty of part?.types ?? []) types.add(ty);
  if (!caster || !types.has("necrotic")) { TRANSFIG_HITS.delete(message.id); return; }
  const targets = new Set();
  for (const tgt of message.flags?.dnd5e?.targets ?? message.system?.targets ?? []) if (tgt?.uuid) targets.add(tgt.uuid);
  const midi = message.flags?.["midi-qol"] ?? {};
  for (const u of [...(midi.targetUuids ?? []), ...(midi.hitTargetUuids ?? []), ...(midi.failedSaveUuids ?? [])]) if (u) targets.add(u);
  const now = Date.now();
  for (const [k, v] of TRANSFIG_HITS) if (now - v.at > TRANSFIG_WINDOW) TRANSFIG_HITS.delete(k);
  const prev = TRANSFIG_HITS.get(message.id);
  TRANSFIG_HITS.set(message.id, { casterUuid: caster.uuid, at: now, targets: new Set([...(prev?.targets ?? []), ...targets]) });
}
/** Does a recorded target uuid name this actor (actor uuid, its token's uuid or the token actor's)? Pure-ish helper. */
function transfigTargetMatch(targets, actor) {
  if (!targets?.size) return true;
  const ids = new Set([actor.uuid, actor.token?.uuid, ...(actor.getActiveTokens?.() ?? []).map((tk) => tk.document?.uuid)].filter(Boolean));
  for (const u of targets) if (ids.has(u) || [...ids].some((id) => u.startsWith(`${id}.`) || id.startsWith(`${u}.`))) return true;
  return false;
}
function transfigHpDrop(actor, changes, options) {
  if (!isActiveGM() || !setting("transfiguredCreatures") || options?.midiUndo || actor?.type !== "npc") return;
  const after = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
  const snapshot = options?.jjk5eHpBefore;
  const known = snapshot != null;
  const before = Number(snapshot?.value ?? snapshot);
  if (after === undefined || !(Number(after) <= 0) || (known && !(before > 0))) return;
  const now = Date.now();
  // The chat fallback needs a card that names this creature. Native damage carries its own origin.
  const hit = [...TRANSFIG_HITS.entries()].filter(([, v]) => now - v.at <= TRANSFIG_WINDOW
      && v.targets.size > 0 && transfigTargetMatch(v.targets, actor))
    .sort((a, b) => b[1].at - a[1].at)[0];
  if (!hit) return;
  GM_EXTRA.transfigure({ targetUuid: actor.uuid, casterUuid: hit[1].casterUuid, eventId: `${hit[0]}:${actor.uuid}` })
    .catch((err) => reportError("transfiguration", err));
}

/** Midi-QOL applies damage outside dnd5e.applyDamage: read its damage list (oldHP → newHP per target). */
function midiTransfiguration(workflow) {
  if (!setting("transfiguredCreatures") || !workflow?.item || !workflow.actor) return;
  if (!transfigSource(workflow.item, workflow.damageRolls ?? null)) return;
  for (const entry of workflow.damageList ?? []) {
    const uuid = entry?.actorUuid ?? entry?.targetUuid ?? null;
    let target = null;
    try { target = uuid ? fromUuidSync(uuid) : null; } catch { target = null; }
    target = target?.actor ?? target;
    const before = Number(entry?.oldHP), after = Number(entry?.newHP);
    if (!target || !transfigEligible({ target, caster: workflow.actor, before, after }).ok) continue;
    requestTransfiguration({ targetUuid: target.uuid, casterUuid: workflow.actor.uuid,
      eventId: `${workflow.itemCardId ?? workflow.id ?? "midi"}:${target.uuid}` })?.catch?.((err) => reportError("transfiguration", err));
  }
}

function transfigReserveOf(caster) {
  return transfigReserve(game.actors ?? [], caster?.uuid, [...(game.scenes ?? [])].flatMap(scene => [...(scene.tokens ?? [])]));
}
function transfigCapOf(caster) {
  return transfigCap(characterLevel(caster), ceMod(caster));
}

/** Keep the Soul Multiplicity tracker in step with the reserve. */
async function syncSoulsTracker(caster) {
  const count = transfigReserveOf(caster).length;
  const current = caster?.getFlag?.(MODULE_ID, "techTrackers")?.souls?.value;
  if (current !== count && caster?.isOwner) await caster.setFlag(MODULE_ID, "techTrackers", { souls: { value: count } });
}

GM_EXTRA.transfigure = async (payload) => {
  // One creation at a time per target: dnd5e and Midi-QOL can both report the same hit.
  if (!payload?.targetUuid || TRANSFIG_BUSY.has(payload.targetUuid)) return false;
  TRANSFIG_BUSY.add(payload.targetUuid);
  try { return await transfigureNow(payload); } finally { TRANSFIG_BUSY.delete(payload.targetUuid); }
};
async function transfigureNow({ targetUuid, casterUuid, eventId }) {
  if (!game.user.isGM || !eventId || TRANSFIG_SEEN.has(eventId)) return false;
  const target = await fromUuid(targetUuid).catch(() => null);
  const caster = await fromUuid(casterUuid).catch(() => null);
  if (!target || !caster) return false;
  // Duplicate requests (two damage paths, a reload, a second click) find the copy already made.
  if (target.getFlag?.(MODULE_ID, "transfiguredInto") || (game.actors ?? []).some((a) => a.flags?.jjk5e?.transfigured?.eventId === eventId)) return false;
  const check = transfigEligible({ target, caster, before: 1, after: Number(target.system?.attributes?.hp?.value) });
  if (!check.ok) {
    if (check.reason === "construct") await chat(caster, `<p><i class="fas fa-ban"></i> ${t("Transfig.Construct", { name: esc(target.name) })}</p>`);
    else ui.notifications.warn(t(`Transfig.Why.${check.reason}`, { name: target.name }));
    return false;
  }
  const cap = transfigCapOf(caster);
  const count = transfigReserveOf(caster).length;
  if (!transfigRoom(count, cap)) {
    await chat(caster, `<p><i class="fas fa-ban"></i> ${t("Transfig.Full", { name: esc(target.name), cap })}</p>`);
    return false;
  }
  let folder = game.folders.find((f) => f.type === "Actor" && f.name === TRANSFIG_FOLDER);
  if (!folder) folder = await docClass("Folder").create({ name: TRANSFIG_FOLDER, type: "Actor" });
  const data = transfiguredActorData(target.toObject(), { caster: caster.uuid, casterName: caster.name, eventId, folder: folder.id,
    strikeName: t("Transfig.Strike"), prefix: t("Transfig.Prefix") });
  const owners = Object.entries(caster.ownership ?? {}).filter(([id, lvl]) => id !== "default" && lvl >= 3);
  data.ownership = { default: 0, ...Object.fromEntries(owners.map(([id]) => [id, 3])) };
  const created = await docClass("Actor").create(data);
  if (!created) return false;
  TRANSFIG_SEEN.add(eventId);
  await target.setFlag(MODULE_ID, "transfiguredInto", created.uuid).catch(() => null);
  await syncSoulsTracker(caster).catch(() => null);
  await chat(caster, `<p><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Created", { name: esc(target.name), count: count + 1, cap })}</p>
    <button type="button" data-jjk5e-transfig="${esc(caster.uuid)}"><i class="fas fa-users"></i> ${t("Transfig.Reserve")}</button>`);
  if (TRANSFIG_APP.app?.rendered) renderSoon(TRANSFIG_APP.app);
  return true;
}

const TRANSFIG_TOKEN_BUSY = new Set();
GM_EXTRA.deployTransfigured = async ({ sceneId, actorUuid, id, cloneSceneAllowed = true }) => {
  if (!game.user.isGM || !cloneSceneAllowed || !setting("enableSummoning") || TRANSFIG_TOKEN_BUSY.has(id)) return false;
  const scene = game.scenes.get(sceneId), copy = game.actors.get(id);
  if (!scene || !copy || copy.flags?.jjk5e?.transfigured?.caster !== actorUuid) return false;
  TRANSFIG_TOKEN_BUSY.add(id);
  try {
    const caster = await fromUuid(actorUuid).catch(() => null);
    const source = cloneSourceToken(caster, scene);
    if (!source || transfigReserveOf(caster).find(row => row.id === id)?.deployed) return false;
    const point = clonePositions(scene, { x: source.x, y: source.y, levels: source.levels,
      width: Math.max(1, source.width ?? 1, copy.prototypeToken?.width ?? 1),
      height: Math.max(1, source.height ?? 1, copy.prototypeToken?.height ?? 1) }, 1)[0];
    if (!point) { ui.notifications.warn(t("Clone.NoSpace")); return false; }
    const token = await copy.getTokenDocument({ ...point, actorLink: true, hidden: false,
      disposition: source.disposition, elevation: source.elevation,
      ...(source.levels?.size ? { levels: [...source.levels] } : {}) }, { parent: scene });
    const { _id, ...data } = token.toObject();
    return (await scene.createEmbeddedDocuments("Token", [data])).length === 1;
  } finally { TRANSFIG_TOKEN_BUSY.delete(id); }
};

GM_EXTRA.storeTransfigured = async ({ actorUuid, id }) => {
  if (!game.user.isGM) return false;
  const copy = game.actors.get(id);
  if (!copy || copy.flags?.jjk5e?.transfigured?.caster !== actorUuid || TRANSFIG_TOKEN_BUSY.has(id)) return false;
  TRANSFIG_TOKEN_BUSY.add(id);
  try {
    for (const scene of game.scenes ?? []) {
      const tokens = (scene.tokens ?? []).filter(tk => tk.actorId === id);
      const old = tokens.length === 1 && !tokens[0].actorLink ? tokens[0].actor?.system?.attributes?.hp : null;
      if (Number.isFinite(old?.value)) await copy.update({ "system.attributes.hp.value": old.value, "system.attributes.hp.temp": old.temp ?? 0 });
      if (tokens.length) await scene.deleteEmbeddedDocuments("Token", tokens.map(tk => tk.id));
    }
    return true;
  } finally { TRANSFIG_TOKEN_BUSY.delete(id); }
};

GM_EXTRA.releaseTransfigured = async ({ actorUuid, id }) => {
  if (!game.user.isGM) return false;
  const copy = game.actors.get(id);
  if (!copy || copy.flags?.jjk5e?.transfigured?.caster !== actorUuid || TRANSFIG_TOKEN_BUSY.has(id)) return false;
  TRANSFIG_TOKEN_BUSY.add(id);
  try {
    for (const scene of game.scenes ?? []) {
      const ids = (scene.tokens ?? []).filter((tk) => tk.actorId === id).map((tk) => tk.id);
      if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids);
    }
    await copy.delete();
    const caster = await fromUuid(actorUuid).catch(() => null);
    if (caster) await syncSoulsTracker(caster).catch(() => null);
    return true;
  } finally { TRANSFIG_TOKEN_BUSY.delete(id); }
};

const TRANSFIG_APP = { app: null, uuid: null };
function transfigHTML(caster) {
  const rows = transfigReserveOf(caster);
  const cap = transfigCapOf(caster);
  const onMap = !!canvas?.scene;
  const list = rows.map((r) => `<li class="jjk-transfig-row ${r.deployed ? "out" : ""}" data-id="${r.id}">
      <img src="${esc(r.img)}" alt="">
      <span class="name">${esc(r.name)}<small>${t("Transfig.HP", { hp: r.hp, max: r.max })} · ${r.deployed ? t("Transfig.OnMap") : t("Transfig.Stored")}</small></span>
      <button type="button" data-action="open" data-id="${r.id}" title="${t("Transfig.Open")}" aria-label="${t("Transfig.Open")}"><i class="fas fa-id-card"></i></button>
      ${r.deployed
        ? `<button type="button" data-action="store" data-id="${r.id}" title="${t("Transfig.Store")}" aria-label="${t("Transfig.Store")}"><i class="fas fa-box-archive"></i></button>`
        : `<button type="button" data-action="deploy" data-id="${r.id}" ${onMap ? "" : "disabled"} title="${t("Transfig.Deploy")}" aria-label="${t("Transfig.Deploy")}"><i class="fas fa-person-walking-arrow-right"></i></button>`}
      <button type="button" data-action="release" data-id="${r.id}" title="${t("Transfig.Release")}" aria-label="${t("Transfig.Release")}"><i class="fas fa-skull"></i></button>
    </li>`).join("");
  return `<div class="jjk-transfig">
    <p class="jjk-transfig-cap"><strong>${rows.length}</strong> / ${cap} <span>${t("Transfig.CapHint")}</span></p>
    <p><button type="button" data-action="manual"><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Manual")}</button></p>
    ${rows.length ? `<ul class="jjk-transfig-list">${list}</ul>` : `<p class="hint">${t("Transfig.Empty")}</p>`}
  </div>`;
}
function makeTransfigClass() {
  const run = (fn) => async function (ev, el) {
    const caster = await fromUuid(TRANSFIG_APP.uuid).catch(() => null);
    const copy = game.actors.get(el.dataset.id);
    if (!caster?.isOwner || copy?.flags?.jjk5e?.transfigured?.caster !== caster.uuid || !copy.isOwner) return;
    try { await fn(caster, copy); } catch (err) { reportError("transfigured reserve", err); }
    renderSoon(this);
  };
  return class JJKTransfigReserve extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-transfig-reserve", classes: ["jjk5e-ui", "jjk5e-transfig-app"],
      window: { title: "JJK 5e", icon: "fas fa-users", resizable: true }, position: { width: 420, height: "auto" },
      actions: {
        // Manual path: the targeted creatures at 0 HP (the GM still checks NPC, not a Construct, room in the reserve).
        manual: async function () {
          const caster = await fromUuid(TRANSFIG_APP.uuid).catch(() => null);
          const targets = [...(game.user.targets ?? [])].map((tk) => tk.actor).filter(Boolean);
          if (!caster?.isOwner) return;
          if (!targets.length) return ui.notifications.warn(t("Transfig.NeedTarget"));
          let made = 0;
          for (const target of targets) {
            if ((Number(target.system?.attributes?.hp?.value) || 0) > 0) { ui.notifications.warn(t("Transfig.NotDown", { name: target.name })); continue; }
            if (await viaTech("transfigureTarget", { actorUuid: caster.uuid, targetUuid: target.uuid })) made++;
          }
          if (!made) ui.notifications.warn(t("Transfig.NoneMade"));
          renderSoon(this);
        },
        open: run(async (caster, copy) => copy.sheet?.render({ force: true })),
        deploy: run(async (caster, copy) => {
          if (!canvas?.scene) return ui.notifications.warn(t("Transfig.NoScene"));
          if (transfigReserveOf(caster).find((r) => r.id === copy.id)?.deployed) return;
          if (!setting("enableSummoning")) return ui.notifications.warn(t("Transfig.SummonOff"));
          return viaTech("deployTransfigured", { actorUuid: caster.uuid, sceneId: canvas.scene.id, id: copy.id });
        }),
        store: run(async (caster, copy) => viaTech("storeTransfigured",
          { sceneId: canvas?.scene?.id, actorUuid: caster.uuid, id: copy.id })),
        release: run(async (caster, copy) => {
          if (!await confirmDialog(t("Transfig.Release"), `<p>${t("Transfig.ReleaseConfirm", { name: esc(copy.name) })}</p>`)) return;
          return (game.user.isGM ? GM_EXTRA.releaseTransfigured : (p) => viaGM("releaseTransfigured", p))({ actorUuid: caster.uuid, id: copy.id });
        })
      } };
    get title() { const c = fromUuidSync(TRANSFIG_APP.uuid); return `${t("Transfig.Reserve")}${c ? ` — ${c.name}` : ""}`; }
    async _renderHTML() { const c = await fromUuid(TRANSFIG_APP.uuid).catch(() => null); return c ? transfigHTML(c) : ""; }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
async function openTransfigReserve(actor) {
  actor = requireActor(actor);
  if (!actor) return null;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  TRANSFIG_APP.uuid = actor.uuid;
  TRANSFIG_APP.app ??= new (makeTransfigClass())();
  return TRANSFIG_APP.app.render({ force: true });
}
const hasTransfiguration = (actor) => !!actor?.items?.some?.((i) => i.flags?.jjk5e?.technique === "Idle Transfiguration");
for (const h of ["createActor", "deleteActor", "updateActor", "createToken", "deleteToken", "canvasReady"]) {
  Hooks.on(h, () => { if (TRANSFIG_APP.app?.rendered) renderSoon(TRANSFIG_APP.app); });
}

/* -------------------------------------------- */
/*  Technique feats in the Spells tab (2.29.1)    */
/* -------------------------------------------- */

// Some technique feats are used like the technique's spells (Irradiated Light spends CE after a failed save): on the
// actor they become Innate Technique spells with the same id, so advancement and references keep working, and the
// sheet tags them "Technique feat".
const FEAT_SPELL_BUSY = new Set();
async function convertTechniqueFeats(actor) {
  if (!actor?.isOwner || actor.documentName !== "Actor" || !setting("techniqueFeatsAsSpells") || FEAT_SPELL_BUSY.has(actor.uuid)) return 0;
  const feats = actor.items.filter(featShownAsSpell);
  if (!feats.length) return 0;
  FEAT_SPELL_BUSY.add(actor.uuid);
  try {
    const data = feats.map((f) => featAsSpell(f.toObject()));
    await actor.deleteEmbeddedDocuments("Item", feats.map((f) => f.id), { jjk5eSync: true, jjk5eAsSpell: true });
    await actor.createEmbeddedDocuments("Item", data, { keepId: true, jjk5eSync: true, jjk5eAsSpell: true, jjk5eSkipPrereq: true });
    return data.length;
  } finally { FEAT_SPELL_BUSY.delete(actor.uuid); }
}
function tagTechniqueFeats(app, element) {
  const actor = app?.actor ?? app?.document;
  const root = element instanceof HTMLElement ? element : element?.[0];
  if (!actor?.items || !root) return;
  for (const item of actor.items) {
    if (!item.flags?.jjk5e?.techniqueFeat) continue;
    for (const row of root.querySelectorAll(`[data-item-id="${item.id}"]`)) {
      if (row.querySelector(".jjk-feat-tag")) continue;
      const host = row.querySelector(".subtitle") ?? row.querySelector(".item-name, .name");
      if (!host) continue;
      const tag = document.createElement("span");
      tag.className = "jjk-feat-tag";
      tag.textContent = t("Spell.TechniqueFeat", { technique: item.flags.jjk5e.technique ?? "" });
      host.append(tag);
    }
  }
}

/* -------------------------------------------- */
/*  Area techniques around yourself (2.29)        */
/* -------------------------------------------- */

// A JJK save technique centred on the caster ("in a 10 ft radius around yourself") targets the creatures inside its
// area, never the caster. Without targets dnd5e applies the card's effects to the controlled token, so the caster
// ended up Restrained by their own Rain of Light. With Midi-QOL the caster is removed from the workflow targets.
/**
 * An area centred on the user ("around yourself") of any JJK item: techniques, technique feats (Maximum: Hurricane,
 * Veil of the Faceless God, Spiderweb…) and class features. Harmful activities (save, damage, attack) never include
 * the user; a utility only when it is aimed at enemies, so curtains, barriers and ally buffs keep their own rules.
 */
function selfAreaActivity(activity) {
  const jjk = activity?.item?.flags?.jjk5e;
  if (!jjk || !(jjk.technique || jjk.forTechniques || jjk.rev || jjk.spellFrom)) return false;
  const affects = activity.target?.affects?.type;
  const harmful = ["save", "damage", "attack"].includes(activity.type) || (activity.type === "utility" && affects === "enemy");
  if (!harmful) return false;
  const units = activity.range?.units ?? activity.item?.system?.range?.units;
  return units === "self" && !!activity.target?.template?.type && affects !== "self" && affects !== "ally";
}
function pointInArea(doc, x, y, elevation = 0) {
  try {
    if (typeof doc?.testPoint === "function") return !!doc.testPoint({ x, y, elevation }, elevation);
    if (typeof doc?.object?.testPoint === "function") return !!doc.object.testPoint({ x, y, elevation }, elevation);
    const shape = doc?.object?.shape;
    if (shape?.contains) return shape.contains(x - doc.x, y - doc.y);
  } catch { /* */ }
  return false;
}
function areaTargets(activity, areas) {
  const caster = activity.actor;
  const own = caster?.getActiveTokens?.() ?? [];
  const hostileOnly = activity.target?.affects?.type === "enemy";
  const allyOnly = activity.target?.affects?.type === "ally";
  const mine = own[0]?.document?.disposition ?? 0;
  return (canvas?.tokens?.placeables ?? []).filter((tk) => {
    if (!tk.actor || own.includes(tk) || tk.actor === caster || tk.document.hidden) return false;
    if (hostileOnly && tk.document.disposition === mine) return false;
    if (allyOnly && tk.document.disposition !== mine) return false;
    const c = tk.center;
    return areas.some((a) => pointInArea(a, c.x, c.y, tk.document.elevation ?? 0));
  });
}
function targetSelfArea(activity, created) {
  if (!setting("selfAreaTargets") || !selfAreaActivity(activity) || game.modules.get("midi-qol")?.active) return;
  const areas = [created].flat().map((c) => c?.document ?? c).filter(Boolean);
  if (!areas.length) return;
  const ids = areaTargets(activity, areas).map((tk) => tk.id);
  if (typeof canvas?.tokens?.setTargets === "function") canvas.tokens.setTargets(ids);
  else game.user?.updateTokenTargets?.(ids);
}
function midiDropCaster(workflow) {
  if (!setting("selfAreaTargets") || !selfAreaActivity(workflow?.activity)) return;
  const caster = workflow.actor;
  const ownTokens = caster?.getActiveTokens?.() ?? [];
  const mine = (ownTokens[0]?.document ?? workflow.token?.document ?? workflow.token)?.disposition ?? 0;
  const affects = workflow.activity?.target?.affects?.type;
  const drop = (tk) => {
    const doc = tk?.document ?? tk;
    const actor = tk?.actor ?? doc?.actor;
    if (!doc) return false;
    // Never the caster (any of its tokens); "enemy"/"ally" areas also respect disposition.
    const casterTokenUuid = (workflow.token?.document ?? workflow.token)?.uuid;
    if (actor === caster || ownTokens.some((own) => own === tk || own.document === doc) || (casterTokenUuid && doc.uuid === casterTokenUuid)) return true;
    if (affects === "enemy" && doc.disposition === mine) return true;
    if (affects === "ally" && doc.disposition !== mine) return true;
    return false;
  };
  for (const key of ["targets", "hitTargets", "hitTargetsEC", "saveTargets", "saves", "failedSaves", "applicationTargets", "effectTargets"]) {
    const set = workflow[key];
    if (!set?.delete) continue;
    for (const tk of [...(set.documents ?? []), ...set]) if (drop(tk)) set.delete(tk);
  }
  // Midi selects the template's tokens as the user's targets too: keep the selection consistent.
  if (game.user?.targets?.size && [...game.user.targets].some(drop) && typeof canvas?.tokens?.setTargets === "function") {
    canvas.tokens.setTargets([...game.user.targets].filter((tk) => !drop(tk)).map((tk) => tk.id));
  }
}

/* -------------------------------------------- */
/*  Attack ability from class features (2.29.1)   */
/* -------------------------------------------- */

// dnd5e picks the best of the abilities an attack may use. Martial Arts, Quick Strikes, Cursed Imbuement and Curse
// Enhanced Body widen that set (Dex or the CE ability), so the attack and damage use the higher modifier.
// Feat names per actor, kept until the actor's items change: the getter runs for every attack on every data preparation.
const FEAT_NAMES = new WeakMap();
function featNamesOf(actor) {
  const items = actor.items;
  const key = items?.size ?? 0;
  const hit = FEAT_NAMES.get(actor);
  if (hit && hit.items === items && hit.key === key) return hit.names;
  const names = items.filter((i) => i.type === "feat").map((i) => baseName(i));
  FEAT_NAMES.set(actor, { items, key, names });
  return names;
}
for (const h of ["createItem", "deleteItem", "updateItem"]) Hooks.on(h, (item) => { if (item?.parent) FEAT_NAMES.delete(item.parent); });
function featureAttackExtras(activity) {
  const item = activity?.item, actor = activity?.actor ?? item?.actor;
  if (!actor?.items || item?.type !== "weapon" || (activity.attack?.type?.value !== "melee" && !/unarmed/i.test(item.name))) return [];
  const sys = item.system ?? {};
  const properties = [...(sys.properties ?? [])];
  // Fist weapons count as unarmed strikes and as weapons (V.6), so they keep both sets of options.
  const unarmed = countsAsUnarmed({ classification: activity.attack?.type?.classification, baseItem: sys.type?.baseItem, name: item.name, properties });
  const fist = properties.includes("fist");
  const features = featNamesOf(actor);
  return attackAbilityExtras({ unarmed, features, classes: Object.keys(actor.classes ?? {}),
    weapon: unarmed && !fist ? null : { type: sys.type?.value, baseItem: sys.type?.baseItem, properties },
    proficient: Number(sys.prof?.multiplier ?? sys.proficient ?? 0) > 0, ceAbility: actor.type === "character" ? ceAbility(actor) : null });
}
Hooks.once("setup", () => { try { wrapAttackAbilities(); } catch (err) { console.warn(`${MODULE_ID} | attack abilities`, err); } });
function wrapAttackAbilities() {
  const cls = CONFIG.DND5E?.activityTypes?.attack?.documentClass;
  if (!cls || cls.prototype.__jjk5eAbilities) return;
  let proto = cls.prototype, desc = null;
  while (proto && !(desc = Object.getOwnPropertyDescriptor(proto, "availableAbilities"))) proto = Object.getPrototypeOf(proto);
  if (!desc?.get) return;
  const original = desc.get;
  Object.defineProperty(cls.prototype, "availableAbilities", { configurable: true, get() {
    const base = original.call(this);
    let extra = [];
    try { extra = setting("featureAttackAbilities") ? featureAttackExtras(this) : []; } catch { extra = []; }
    if (!extra.length || !base) return base;
    return new Set([...base, ...extra]);
  } });
  Object.defineProperty(cls.prototype, "__jjk5eAbilities", { value: true });
}

/* -------------------------------------------- */
/*  Clear technique effects after a battle (2.29.2) */
/* -------------------------------------------- */

function effectOriginFlags(effect) {
  const origin = effectOriginUuid(effect);
  if (!origin) return null;
  try { const doc = fromUuidSync(origin, { strict: false }); return (doc?.documentName === "Item" ? doc : doc?.item ?? doc?.parent)?.flags ?? null; }
  catch { return null; }
}
function techniqueEffectsOf(actor) {
  return [...(actor?.effects ?? [])].filter((e) => clearableTechniqueEffect(e, effectOriginFlags(e)));
}
/** Actors a user may clean: the GM gets every token on the scene and every combatant; a player, the chosen actor. */
function cleanupActors(actor, everyone) {
  const list = new Set();
  if (everyone && game.user.isGM) {
    for (const tk of canvas?.scene?.tokens ?? []) if (tk.actor) list.add(tk.actor);
    for (const combat of game.combats ?? []) for (const c of combat.combatants ?? []) if (c.actor) list.add(c.actor);
  } else if (actor?.isOwner) {
    list.add(actor);
    for (const tk of canvas?.scene?.tokens ?? []) {
      const by = tk.actor?.getFlag?.(MODULE_ID, "summonedBy") ?? tk.flags?.jjk5e?.summonedBy;
      if (by === actor.uuid && tk.actor?.isOwner) list.add(tk.actor);
    }
  }
  return [...list].filter((a) => a?.isOwner);
}
async function clearTechniqueEffects(actor, { everyone = null, confirm = true } = {}) {
  if (everyone === null && game.user.isGM) {
    everyone = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { title: t("Cleanup.Title"), resizable: true }, content: `<p>${t("Cleanup.Scope")}</p>`,
      buttons: [{ action: "all", label: t("Cleanup.AllScene"), icon: "fas fa-users", default: true, callback: () => true },
        ...(actor ? [{ action: "one", label: esc(actor.name), icon: "fas fa-user", callback: () => false }] : [])] });
    if (everyone === null || everyone === undefined) return 0;
  }
  const actors = cleanupActors(actor, !!everyone);
  const plan = actors.map((a) => ({ actor: a, effects: techniqueEffectsOf(a) })).filter((p) => p.effects.length);
  const total = plan.reduce((n, p) => n + p.effects.length, 0);
  if (!total) { ui.notifications.info(t("Cleanup.None")); return 0; }
  if (confirm) {
    const rows = plan.map((p) => `<li><strong>${esc(p.actor.name)}</strong>: ${p.effects.map((e) => esc(e.name)).join(", ")}</li>`).join("");
    if (!await confirmDialog(t("Cleanup.Title"), `<p>${t("Cleanup.Confirm", { count: total })}</p><ul class="jjk-cleanup-list">${rows}</ul>`)) return 0;
  }
  let removed = 0;
  for (const p of plan) {
    const ids = p.effects.map((e) => e.id).filter((id) => p.actor.effects.has(id));
    if (!ids.length) continue;
    try { await p.actor.deleteEmbeddedDocuments("ActiveEffect", ids); removed += ids.length; }
    catch (err) { reportError("clear technique effects", err); }
  }
  ui.notifications.info(t("Cleanup.Done", { count: removed }));
  return removed;
}

/* -------------------------------------------- */
/*  Pachinko Fever: expectation and jackpot (2.29.5) */
/* -------------------------------------------- */

const pachinkoItem = (activity) => activity?.item?.flags?.jjk5e?.technique === "Pachinko Fever";
const expectationOf = (actor) => Number(actor?.getFlag?.(MODULE_ID, "techTrackers")?.expectation?.value) || 0;
async function setExpectation(actor, value) {
  if (!actor?.isOwner) return;
  await actor.setFlag(MODULE_ID, "techTrackers", { expectation: { value: Math.max(0, Math.min(190, Math.round(value))) } });
}
const jackpotEffectOf = (actor) => [...(actor?.effects ?? [])].find((e) => e.flags?.jjk5e?.jackpot && !e.disabled);
/** Bet and multiplier rolls add +1 per 10 % expectation; On a Roll gives advantage after a jackpot. */
function pachinkoPreRoll(config) {
  const activity = config?.subject;
  if (!pachinkoItem(activity) || !(activity.id === PACHINKO_BET || PACHINKO_MULTIPLIER.has(activity.id))) return;
  const actor = activity.actor ?? activity.item?.actor;
  const roll = config.rolls?.[0];
  if (!actor || !roll?.parts?.length) return;
  // The packs used the scaling field as a manual expectation: drop it, the module adds the tracked value.
  roll.parts[0] = String(roll.parts[0]).replace(/\s*\+\s*@scaling\s*-\s*1/, "");
  if (actor.getFlag(MODULE_ID, "pachinkoOnARoll") && actor.items.some((i) => baseName(i) === "On a Roll")) {
    roll.parts[0] = roll.parts[0].replace(/^1d20/, "2d20kh");
  }
  const bonus = pachinkoBonus(expectationOf(actor));
  if (bonus) roll.parts.push(String(bonus));
}
async function pachinkoAfterRoll(rolls, activity) {
  if (!pachinkoItem(activity)) return;
  const actor = activity.actor ?? activity.item?.actor;
  if (!actor?.isOwner) return;
  const roll = [rolls].flat()[0];
  if (PACHINKO_MULTIPLIER.has(activity.id)) {
    // The event is over: the expectation is spent, On a Roll's advantage too.
    await setExpectation(actor, 0);
    if (actor.getFlag(MODULE_ID, "pachinkoOnARoll")) await actor.unsetFlag(MODULE_ID, "pachinkoOnARoll");
    const natural = roll?.dice?.[0]?.results?.filter((r) => r.active !== false).map((r) => r.result) ?? [];
    if (natural.includes(20) || Number(roll?.total) >= 20) await chat(actor, `<p>🌈 <strong>${t("Pachinko.Rainbow")}</strong></p>`);
    return;
  }
  if (!PACHINKO_JACKPOT_DICE.has(activity.id)) return;
  const values = roll?.dice?.[0]?.results?.filter((r) => r.active !== false).map((r) => r.result) ?? [];
  if (!jackpotTriple(values)) return chat(actor, `<p>${t("Pachinko.NoJackpot", { dice: values.join(" · ") })}</p>`);
  await grantJackpot(actor, activity.item);
}
/** JACKPOT: the item's Jackpot effect on yourself (4 rounds, or CE-mod minutes with Luckiest Sorcerer Alive). */
async function grantJackpot(actor, item) {
  if (jackpotEffectOf(actor)) return;
  const src = item?.effects?.get?.(PACHINKO_JACKPOT_EFFECT)?.toObject?.() ?? null;
  const luckiest = actor.items.some((i) => baseName(i) === "Luckiest Sorcerer Alive");
  const duration = luckiest ? { seconds: 60 * Math.max(1, ceMod(actor)) } : { rounds: 4 };
  const data = { ...(src ?? { name: "Jackpot", img: item?.img, description: "" }), origin: item?.uuid, transfer: false, disabled: false,
    duration: { ...duration, startTime: game.time.worldTime, startRound: game.combat?.round ?? null, startTurn: game.combat?.turn ?? null },
    flags: { ...(src?.flags ?? {}), jjk5e: { ...(src?.flags?.jjk5e ?? {}), jackpot: true } } };
  delete data._id;
  await actor.createEmbeddedDocuments("ActiveEffect", [fxData(data)]);
  if (actor.items.some((i) => baseName(i) === "On a Roll")) await actor.setFlag(MODULE_ID, "pachinkoOnARoll", true);
  await refillJackpotCE(actor);
  await chat(actor, `<h3 class="jjk-bf-title">🎰 JACKPOT 🎰</h3><p>${t("Pachinko.Jackpot")}</p>`);
}
async function refillJackpotCE(actor) {
  const pool = findPool(actor);
  const missing = pool ? poolMax(pool) - poolValue(pool) : 0;
  if (missing > 0) await spendCE(actor, -missing, "Jackpot");
}
/** While the Jackpot lasts you cannot drop below 1 HP; with The Fever, the first drop to 1 each round gives a fever point. */
function jackpotFloor(actor, changes, options) {
  const key = "system.attributes.hp.value";
  const flat = Object.hasOwn(changes ?? {}, key);
  const next = flat ? changes[key] : foundry.utils.getProperty(changes ?? {}, key);
  if (next == null || !(Number(next) < 1) || !jackpotEffectOf(actor)) return;
  if (flat) changes[key] = 1; else foundry.utils.setProperty(changes, key, 1);
  options.jjk5eJackpotFloor = true;
  options.jjk5eJackpotUser = game.user.id;
}
async function feverPoint(actor) {
  if (!actor?.isOwner || !actor.items.some((i) => baseName(i) === "The Fever")) return;
  const round = `${game.combat?.id ?? "none"}:${game.combat?.round ?? 0}`;
  const tr = actor.getFlag(MODULE_ID, "techTrackers")?.fever ?? {};
  if (tr.round === round) return;
  const max = Number(actor.system?.attributes?.prof) || 2;
  await actor.setFlag(MODULE_ID, "techTrackers", { fever: { value: Math.min(max, (Number(tr.value) || 0) + 1), round } });
  await chat(actor, `<p>🔥 ${t("Pachinko.Fever")}</p>`);
}

/* -------------------------------------------- */
/*  Clone: turns, attacks, shared resources (2.29.8) */
/* -------------------------------------------- */

// Attacks made by each combat clone in its creator's current turn: token uuid -> { key, n }.
const CLONE_ATTACKS = new Map();
const isAttackActivity = (activity) => activity?.type === "attack" || !!activity?.attack?.type?.value;
function creatorsTurnNow(creator) {
  const c = game.combat?.combatant;
  if (!c) return true;
  return c.actor === creator || c.actorId === creator?.id || c.token?.actor === creator || c.actor?.uuid === creator?.uuid;
}
function cloneUseRefused(activity) {
  const actor = activity.actor ?? activity.item?.actor;
  const token = actor?.token;
  const creator = combatCloneCreator(actor);
  if (!token || !creator) return false;
  const key = cloneTurnKey(game.combat);
  const seen = CLONE_ATTACKS.get(token.uuid);
  const gate = cloneActivityGate({
    inCombat: !!key, creatorsTurn: creatorsTurnNow(creator), isReaction: activity.activation?.type === "reaction",
    isAttack: isAttackActivity(activity), attacksThisTurn: key && seen?.key === key ? seen.n : 0,
    isTechnique: !!activity.item?.flags?.jjk5e?.technique,
    createsClone: CLONE_CREATORS.has(baseName(activity.item)), fourIsAParty: creator.items.some((i) => baseName(i) === "Four is a Party")
  });
  if (!gate.ok) {
    ui.notifications.warn(t(gate.reason === "technique" ? "Notify.CloneNoTech" : `Clone.${gate.reason === "oneAttack" ? "OneAttack" : "NotYourTurn"}`));
    return true;
  }
  // Uses are shared: a feature the creator has used up is used up for the clone too.
  const own = creator.items.get(activity.item?.id);
  const uses = own?.system?.uses;
  if (own && Number(uses?.max) > 0 && Number(uses?.value ?? (Number(uses.max) - Number(uses.spent || 0))) <= 0) {
    ui.notifications.warn(t("Clone.NoUses", { name: own.name }));
    return true;
  }
  return false;
}
function noteCloneAttack(activity) {
  const actor = activity?.actor ?? activity?.item?.actor;
  const key = cloneTurnKey(game.combat);
  if (!key || !actor?.token || !combatCloneCreator(actor) || !isAttackActivity(activity)) return;
  const seen = CLONE_ATTACKS.get(actor.token.uuid);
  CLONE_ATTACKS.set(actor.token.uuid, { key, n: seen?.key === key ? seen.n + 1 : 1 });
}
/** Feature uses spent by a clone are spent by its creator (same item id on the base actor). */
function cloneUsesBefore(item, changes, options) {
  if (!foundry.utils.hasProperty(changes ?? {}, "system.uses.spent") || item.flags?.jjk5e?.cePool) return;
  if (!combatCloneCreator(item.parent)) return;
  options.jjk5eCloneUses = Number(item.system?.uses?.spent) || 0;
}
async function cloneUsesAfter(item, changes, options, userId) {
  if (userId !== game.user.id || options?.jjk5eCloneUses === undefined) return;
  const creator = combatCloneCreator(item.parent);
  const own = creator?.items?.get(item.id);
  const delta = (Number(foundry.utils.getProperty(changes, "system.uses.spent")) || 0) - options.jjk5eCloneUses;
  if (!own?.isOwner || !delta) return;
  const max = Number(own.system?.uses?.max) || 0;
  const next = Math.max(0, Math.min(max || Infinity, (Number(own.system.uses.spent) || 0) + delta));
  await own.update({ "system.uses.spent": next }, { jjk5eCloneShare: true });
}

/* Four is a Party: swap bodies with a clone (bonus action, 1 CE), or move into one at 0 HP. */
function ownClonesOnScene(creator, scene = canvas?.scene) {
  return [...(scene?.tokens ?? [])].filter((tk) => isCombatClone(tk.flags?.[MODULE_ID]) && tk.flags[MODULE_ID].cloneOrigin === creator.uuid
    && (Number(tk.actor?.system?.attributes?.hp?.value) || 0) > 0);
}
function chosenClone(creator) {
  const clones = ownClonesOnScene(creator);
  const targeted = [...(game.user.targets ?? [])].map((tk) => tk.document ?? tk).filter((d) => clones.includes(d));
  if (targeted.length === 1) return targeted[0];
  return clones.length === 1 ? clones[0] : null;
}
async function gmCloneSwap({ actorUuid, cloneUuid, transfer = false }) {
  const creator = await fromUuid(actorUuid).catch(() => null);
  const clone = await fromUuid(cloneUuid).catch(() => null);
  const scene = clone?.parent;
  if (!creator || !clone || !scene || clone.flags?.[MODULE_ID]?.cloneOrigin !== creator.uuid || !isCombatClone(clone.flags[MODULE_ID])) return false;
  const body = cloneSourceToken(creator, scene);
  if (!body || !clone.actor) return false;
  const ch = creator.system.attributes.hp, kh = clone.actor.system.attributes.hp;
  const hp = cloneSwapHP({ casterHP: ch.value, casterMax: ch.effectiveMax ?? ch.max, cloneHP: kh.value, cloneMax: kh.effectiveMax ?? kh.max });
  const a = { x: body.x, y: body.y }, b = { x: clone.x, y: clone.y };
  await scene.updateEmbeddedDocuments("Token", [{ _id: body.id, ...b }, ...(transfer ? [] : [{ _id: clone.id, ...a }])], { animate: false, teleport: true });
  await creator.update({ "system.attributes.hp.value": hp.caster }, { jjk5eCloneSwap: true });
  if (transfer) await clone.delete();
  else await clone.actor.update({ "system.attributes.hp.value": hp.clone }, { jjk5eCloneSwap: true });
  return true;
}
async function fourIsAPartyUse(activity) {
  if (activity?.id !== FOUR_IS_A_PARTY_SWAP || baseName(activity.item) !== "Four is a Party") return;
  const creator = combatCloneCreator(activity.actor) ?? activity.actor ?? activity.item?.actor;
  const clone = chosenClone(creator);
  if (!clone) return ui.notifications.warn(t("Clone.ChooseClone"));
  const done = await viaTech("cloneSwap", { actorUuid: creator.uuid, cloneUuid: clone.uuid });
  if (done) await chat(creator, `<p><i class="fas fa-people-arrows"></i> ${t("Clone.Swapped", { name: esc(clone.name) })}</p>`);
}
/** At 0 HP with Four is a Party and a clone active, offer to move into a clone. */
function offerCloneTransfer(actor, changes) {
  if (!isActiveGM() || actor?.isToken || !actor?.items?.some?.((i) => baseName(i) === "Four is a Party")) return;
  const hp = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
  if (hp === undefined || Number(hp) > 0) return;
  const clones = ownClonesOnScene(actor, game.scenes.find((s) => s.tokens.some((tk) => tk.actorLink && tk.actorId === actor.id)) ?? canvas?.scene);
  if (!clones.length) return;
  const buttons = clones.map((tk) => `<button type="button" data-jjk5e-clone-transfer="${esc(tk.uuid)}" data-actor="${esc(actor.uuid)}">${esc(tk.name)} · ${Number(tk.actor?.system?.attributes?.hp?.value) || 0} ${t("Clone.HP")}</button>`).join("");
  chat(actor, `<p><i class="fas fa-ghost"></i> ${t("Clone.TransferOffer")}</p>${buttons}`, privateTo(actor)).catch((err) => reportError("four is a party", err));
}

/* -------------------------------------------- */
/*  2.29.11: Unarmored Movement and @jjk roll data */
/* -------------------------------------------- */

// Unarmored Movement (Heavenly Restriction) only applies "while you are not wearing armor or wielding a shield".
const isArmor = (i) => i?.type === "equipment" && ["light", "medium", "heavy", "shield"].includes(i.system?.type?.value);
async function syncUnarmoredMovement(actor) {
  if (!actor?.isOwner || actor.documentName !== "Actor") return;
  const feature = actor.items.find((i) => baseName(i) === "Unarmored Movement");
  const effect = feature?.effects?.find?.((e) => e.flags?.jjk5e?.scaleKey === "heavenly-restriction.unarmored-movement");
  if (!effect) return;
  const armored = actor.items.some((i) => isArmor(i) && i.system?.equipped);
  if (effect.disabled !== armored) await effect.update({ disabled: armored });
}
for (const h of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(h, (item, changes, options, userId) => {
    const uid = typeof options === "string" ? options : typeof changes === "string" ? changes : userId;
    if (uid !== game.user.id || !isArmor(item) || item.parent?.documentName !== "Actor") return;
    syncUnarmoredMovement(item.parent).catch((err) => reportError("unarmored movement", err));
  });
}

/**
 * Formula shortcuts: @jjk.cemod, @jjk.cedc, @jjk.ceattack, @jjk.ce, @jjk.cemax, @jjk.cescore, @jjk.ability. Macros, other modules and
 * homebrew items can use them instead of max(@abilities.wis.mod, @abilities.cha.mod).
 */
function jjkRollData(actor) {
  const ability = ceAbility(actor);
  const cemod = ceMod(actor);
  const prof = Number(actor.system?.attributes?.prof) || 0;
  const pool = findPool(actor);
  const cescore = Number(actor.system?.abilities?.[ability]?.value) || 0;
  return { ability, cemod, cescore, cedc: 8 + cemod + prof, ceattack: cemod + prof, ce: pool ? poolValue(pool) : 0, cemax: pool ? poolMax(pool) : 0 };
}
Hooks.once("setup", () => {
  const proto = CONFIG.Actor?.documentClass?.prototype;
  if (!proto || proto.__jjk5eRollData || typeof proto.getRollData !== "function") return;
  const original = proto.getRollData;
  proto.getRollData = function (...args) {
    const data = original.apply(this, args);
    try { if (data && typeof data === "object" && this.system?.abilities && data.jjk === undefined) data.jjk = jjkRollData(this); }
    catch (err) { console.warn(`${MODULE_ID} | roll data`, err); }
    return data;
  };
  Object.defineProperty(proto, "__jjk5eRollData", { value: true });
});

/* -------------------------------------------- */
/*  2.29.12: V.6 weapon properties                */
/* -------------------------------------------- */

Hooks.once("init", () => {
  const D = CONFIG.DND5E;
  if (!D) return;
  // Defensive (+1 AC) and Fist (counts as an unarmed strike) from the V.6 equipment rules.
  for (const [key, label] of [["def", "JJK5E.WeaponProperty.Defensive"], ["fist", "JJK5E.WeaponProperty.Fist"]]) {
    if (D.itemProperties) D.itemProperties[key] ??= { label };
    if (D.validProperties?.weapon instanceof Set) D.validProperties.weapon.add(key);
  }
  // V.6 weapon types as dnd5e base weapons (proficiency lists, filters and the Base Weapon field).
  if (D.weaponIds) for (const [key, id] of Object.entries(JJK_BASE_WEAPONS)) D.weaponIds[key] ??= `Compendium.${MODULE_ID}.jjk5e-equipment.Item.${id}`;
});

/** One "+1 AC" effect on the actor while it wields a defensive weapon (never two, whatever it equips). */
async function syncDefensiveWeapon(actor) {
  if (!actor?.isOwner || actor.documentName !== "Actor") return;
  const want = defensiveBonus(actor.items.filter((i) => i.type === "weapon").map((i) => ({ equipped: !!i.system?.equipped, properties: [...(i.system?.properties ?? [])] })));
  const have = actor.effects.filter((e) => e.flags?.jjk5e?.defensiveWeapon);
  if (want && !have.length) {
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("WeaponProperty.DefensiveEffect"), img: "icons/svg/shield.svg",
      changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "+1", priority: 20 }], flags: { jjk5e: { defensiveWeapon: true } } })]);
  } else if (!want && have.length) {
    await actor.deleteEmbeddedDocuments("ActiveEffect", have.map((e) => e.id));
  } else if (have.length > 1) {
    await actor.deleteEmbeddedDocuments("ActiveEffect", have.slice(1).map((e) => e.id));
  }
}
for (const h of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(h, (item, changes, options, userId) => {
    const uid = typeof options === "string" ? options : typeof changes === "string" ? changes : userId;
    if (uid !== game.user.id || item?.type !== "weapon" || item.parent?.documentName !== "Actor") return;
    syncDefensiveWeapon(item.parent).catch((err) => reportError("defensive weapon", err));
  });
}

/* -------------------------------------------- */
/*  Downed status at 0 HP (2.29)                  */
/* -------------------------------------------- */

// dnd5e only marks the dead/unconscious status in combat and when its hidden "autoApplyDowned" setting is on (it
// ships "none"), so a token at 0 HP stayed alive on the map. The module marks it on the active GM: ordinary NPCs die,
// important NPCs and characters fall unconscious and make death saves (dead after three failures).
function clampNegativeHP(actor, changes) {
  const key = "system.attributes.hp.value";
  const flat = Object.hasOwn(changes ?? {}, key);
  const next = flat ? changes[key] : foundry.utils.getProperty(changes ?? {}, key);
  if (next == null || !(Number(next) < 0)) return;
  if (flat) changes[key] = 0; else foundry.utils.setProperty(changes, key, 0);
}

async function applyDowned(actor) {
  if (!isActiveGM() || !actor || !setting("autoDowned")) return;
  const hp = actor.system?.attributes?.hp;
  if (!hp || !["npc", "character"].includes(actor.type)) return;
  // dnd5e's own automation already runs in combat when its setting is on: do not stack a second status.
  let dnd = "none";
  try { dnd = game.settings.get("dnd5e", "autoApplyDowned") ?? "none"; } catch { /* */ }
  if (dnd !== "none" && actor.inCombat) return;
  const statuses = [...(actor.statuses ?? [])];
  const plan = downedStatus({ type: actor.type, important: !!actor.system?.traits?.important, hp: hp.value,
    failures: Number(actor.system?.attributes?.death?.failure) || 0, statuses });
  if (!plan) return;
  if (plan.remove) {
    const ours = actor.effects.filter((e) => e.flags?.jjk5e?.autoDowned && [...(e.statuses ?? [])].some((st) => plan.remove.includes(st)));
    if (ours.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ours.map((e) => e.id));
    return;
  }
  const AE = CONFIG.ActiveEffect.documentClass;
  if (typeof AE?.fromStatusEffect !== "function") return;
  const effect = await AE.fromStatusEffect(plan.apply);
  effect.updateSource({ flags: { jjk5e: { autoDowned: true }, dnd5e: { autoDowned: true }, ...(plan.apply === "dead" ? { core: { overlay: true } } : {}) } });
  await AE.create(effect.toObject(), { parent: actor, keepId: true });
  if (plan.apply === "dead") {
    for (const combat of game.combats ?? []) for (const c of combat.combatants ?? []) {
      if (c.actor === actor && !c.defeated) await c.update({ defeated: true }).catch(() => null);
    }
  }
}

/* -------------------------------------------- */
/*  Original Innate Technique builder            */
/* -------------------------------------------- */

const BUILDER_FOLDER = "JJK: Custom Techniques";

function builderRow(i, slot, f = {}) {
  const opt = (list, cur) => list.map(([v, l]) => `<option value="${v}" ${v === (cur ?? "") ? "selected" : ""}>${l}</option>`).join("");
  const isDomain = slot.kind === "Domain Expansion";
  return `<fieldset class="jjk-builder-row"><legend>${t("Builder.Level", { level: slot.level })} — ${slot.kind}</legend>
    <input type="hidden" name="f${i}.level" value="${slot.level}">
    <div class="form-group"><label>${t("Builder.FeatureName")}</label><input type="text" name="f${i}.name" value="${esc(f.name ?? "")}"></div>
    <div class="form-group"><label>${t("Builder.Type")}</label><select name="f${i}.type">${opt([["attack", t("Builder.TAttack")], ["save", t("Builder.TSave")],
      ["damage", t("Builder.TDamage")], ["heal", t("Builder.THeal")], ["utility", t("Builder.TUtility")], ["passive", t("Builder.TPassive")],
      ["domain", t("Builder.TDomain")]], f.type ?? (isDomain ? "domain" : "attack"))}</select>
      <label>${t("Builder.Activation")}</label><select name="f${i}.activation">${opt([["action", "Action"], ["bonus", "Bonus Action"],
      ["reaction", "Reaction"], ["special", "Special"]], f.activation ?? "action")}</select></div>
    <div class="form-group"><label>CE</label><input type="number" min="0" name="f${i}.ce" value="${f.ce ?? (isDomain ? 20 : 1)}" style="width:4em">
      <label>${t("Builder.ScaleMax")}</label><select name="f${i}.scaleMax">${opt([["", "—"], ["ce", t("Builder.UpToCE")], ["prof", t("Builder.UpToProf")],
      ["ce2", t("Builder.UpTo2CE")]], f.scaleMax ?? "")}</select></div>
    <div class="form-group"><label>${t("Builder.Dice")}</label><input type="text" name="f${i}.dice" placeholder="2d8" value="${esc(f.dice ?? "")}" style="width:5em">
      <select name="f${i}.damageType">${opt(["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison",
        "psychic", "radiant", "slashing", "thunder"].map((d) => [d, d]), f.damageType ?? "force")}</select>
      <label><input type="checkbox" name="f${i}.perCE" ${f.perCE ? "checked" : ""}> ${t("Builder.PerCE")}</label></div>
    <div class="form-group"><label>${t("Builder.Save")}</label><select name="f${i}.save">${opt(["str", "dex", "con", "int", "wis", "cha"]
      .map((a) => [a, a.toUpperCase()]), f.save ?? "con")}</select>
      <label>${t("Builder.Range")}</label><input type="number" min="0" name="f${i}.range" value="${f.range ?? 30}" style="width:4em">
      <label>${t("Builder.Area")}</label><input type="number" min="0" name="f${i}.area" value="${f.area ?? 0}" style="width:4em"></div>
    <textarea name="f${i}.description" rows="3" placeholder="${t("Builder.DescriptionHint")}">${esc(f.description ?? "")}</textarea>
  </fieldset>`;
}

function readBuilderForm(form) {
  const out = { features: [] };
  for (const el of form?.elements ?? []) {
    if (!el.name) continue;
    const value = el.type === "checkbox" ? el.checked : el.value;
    const m = /^f(\d+)\.(\w+)$/.exec(el.name);
    if (m) (out.features[Number(m[1])] ??= {})[m[2]] = value;
    else out[el.name] = value;
  }
  if (out.earlyDomain) {
    const d = out.features.find((f) => f?.type === "domain" && Number(f.level) === 18);
    if (d) d.level = 3;
  }
  out.features = out.features.filter((f) => f?.name?.trim());
  return out;
}

/** Create (or replace) the items of an original innate technique in the world Items folder. */
async function saveCustomTechnique(spec) {
  const items = buildTechniqueItems(spec);
  if (!items.length) return [];
  const Folder = docClass("Folder");
  let folder = game.folders?.find((f) => f.type === "Item" && f.name === BUILDER_FOLDER);
  if (!folder && Folder?.create) folder = await Folder.create({ name: BUILDER_FOLDER, type: "Item", color: "#4b0082" });
  const Item = docClass("Item");
  const old = (game.items ?? []).filter((i) => i.flags?.jjk5e?.custom && i.flags.jjk5e.technique === spec.name);
  if (old.length) await Item.deleteDocuments(old.map((i) => i.id));
  return Item.createDocuments(items.map((i) => ({ ...i, folder: folder?.id ?? null })), { keepId: true });
}

/**
 * Open the builder. With an actor, the new technique is also assigned to it (items added up to its level).
 * Follows the manual's guidelines: Lapse (1st), Lapse/Extension (3rd), Extension (6th), Maximum (11th), Domain (18th).
 */
async function techniqueBuilder(actor = null) {
  if (!game.user.isGM && !game.user.can?.("ITEM_CREATE")) return ui.notifications.warn(t("Builder.NoPermission"));
  const content = `<div class="jjk-builder">
    <p class="notes">${t("Builder.Intro")}</p>
    <div class="form-group"><label>${t("Builder.Name")}</label><input type="text" name="name" required></div>
    <label><input type="checkbox" name="earlyDomain"> ${t("Builder.EarlyDomain")}</label>
    ${(() => { const names = Object.keys(game.modules.get(MODULE_ID)?.api?.fx?.table?.techniques ?? {}).sort((a, b) => a.localeCompare(b));
      return names.length ? `<div class="form-group"><label>${t("Builder.FxAs")}</label><select name="fxAs"><option value="">${t("Builder.FxAuto")}</option>
        ${names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select><p class="hint">${t("Builder.FxHint")}</p></div>` : ""; })()}
    ${TECHNIQUE_SLOTS.map((slot, i) => builderRow(i, slot)).join("")}</div>`;
  const spec = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Builder.Title"), resizable: true }, classes: ["jjk5e-ui", "jjk5e-dialog"], position: { width: 640, height: 720 }, content, rejectClose: false,
    ok: { label: t("Builder.Create"), callback: (event, button) => readBuilderForm(button.form) }
  });
  if (!spec?.name?.trim()) return null;
  spec.name = spec.name.trim();
  const created = await saveCustomTechnique(spec);
  ui.notifications.info(t("Builder.Created", { name: spec.name, n: created.length }));
  if (actor?.isOwner) {
    await actor.setFlag(MODULE_ID, "technique", spec.name);
    await syncTechnique(actor);
    await applyScaling(actor);
  }
  return created;
}

/* -------------------------------------------- */
/*  Automation updater                           */
/* -------------------------------------------- */

// Items copied from the compendium onto an actor do not follow later module updates.
// Each pack item carries flags.jjk5e.rev (a hash of its automation, stamped by tools/stamp-rev.py).
// The updater swaps an outdated item's automation for the compendium version while keeping its
// per-character state (uses spent, equipped, quantity, advancement choices, personal summons, CE ability).
const UPDATABLE_TYPES = new Set(["feat", "spell", "weapon", "equipment", "consumable", "tool", "loot", "container"]);
const SOURCE_RE = new RegExp(`^Compendium\\.((?:${MODULE_ID}|world)\\.jjk5e-[\\w-]+)\\.Item\\.(\\w+)$`);

async function itemSource(item) {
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

async function localizeAutomationSource(data, pack, langData) {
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
async function outdatedItems(actor) {
  const out = [];
  for (const item of actor?.items ?? []) {
    if (!UPDATABLE_TYPES.has(item.type)) continue;
    const src = await itemSource(item);
    if (!src) continue;
    const rev = (await packRevs(src.pack)).get(src.id);
    if (rev && rev !== item.flags?.jjk5e?.rev) out.push({ item, src });
  }
  return out;
}

/** Whether an item's JJK automation matches its compendium entry: "current", "outdated", "custom" (JJK, no source) or "none". */
async function itemAutomationStatus(item) {
  if (!item || !UPDATABLE_TYPES.has(item.type)) return { state: item?.flags?.jjk5e ? "custom" : "none" };
  const src = await itemSource(item);
  if (!src) return { state: item.flags?.jjk5e ? "custom" : "none" };
  const rev = (await packRevs(src.pack)).get(src.id);
  return { state: rev && rev !== item.flags?.jjk5e?.rev ? "outdated" : "current", src };
}

const KEEP_SYSTEM = ["quantity", "equipped", "attuned", "attunement", "prepared", "identified", "container", "uses.spent"];
const KEEP_JJK = ["lastScaling", "fractionalSpent"];

function freshData(item, fresh) {
  const old = item.toObject();
  const data = foundry.utils.deepClone(fresh);
  for (const k of KEEP_SYSTEM) {
    const v = foundry.utils.getProperty(old.system, k);
    if (v !== undefined) foundry.utils.setProperty(data.system, k, v);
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
  if (flags.jjk5e.reversal && old.flags?.jjk5e?.reversal && old.flags.jjk5e.gmGranted === true) flags.jjk5e.gmGranted = true;
  return { data, flags, old };
}

async function updateItemAutomation(item, fresh, { inPlaceOnly = false } = {}) {
  const { data, flags, old } = freshData(item, fresh);
  if (item.actor && flags.jjk5e.laserLightScaling) {
    const level = techniqueLevel(item.actor) || characterLevel(item.actor);
    for (const [id, tiers] of Object.entries(flags.jjk5e.dmgScale ?? {})) {
      const part = data.system?.activities?.[id]?.damage?.parts?.[0];
      setDamageTier(part, tiers, level, flags.jjk5e.ceSteps?.[id]);
    }
  }
  const R = foundry.data.operators?.ForcedReplacement;
  const forced = (v) => (R ? R.create(v) : v);
  // Embedded effects: the compendium ones, keeping the on/off state of toggles the player set.
  const keepDisabled = new Map((old.effects ?? []).map((e) => [e._id, e.disabled]));
  const effects = (data.effects ?? []).map((e) => (keepDisabled.has(e._id) && e.transfer ? { ...e, disabled: keepDisabled.get(e._id) } : e));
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
const automationUndo = new Map();
const automationBusy = new Set();

function automationSnapshot(item) {
  const {name, img, flags, system, effects} = item.toObject();
  return {name, img, flags, system, effects};
}

async function undoAutomation(actor) {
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

async function updateAutomation(actor, { prompt = true } = {}) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return 0;
  const list = await outdatedItems(actor);
  if (!list.length) {
    if (prompt && automationUndo.has(actor.uuid)) { await undoAutomation(actor); return 0; }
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
    const removed = Object.keys(oldActivities).filter(id => !(id in nextActivities)).map(id => oldActivities[id].name ?? id);
    const extraEffects = oldEffects.filter(e => !nextEffects.some(next => next._id === e._id)).map(e => e.name);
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
      ${risky ? `<p>${qol("Local entries or entries removed by this revision","Entradas locales o retiradas por esta revisión")}: ${[...removed,...extraEffects].map(esc).join(", ")}</p>` : ""}</details></li>`;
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

async function autoUpdateAutomation() {
  if (!isActiveGM() || !setting("autoUpdateAutomation")) return 0;
  const version = game.modules.get(MODULE_ID)?.version ?? "";
  if (!version || game.settings.get(MODULE_ID, "automationUpdatedFor") === version) return 0;
  let n = 0;
  for (const a of engineActors()) {
    try { n += await updateAutomation(a, { prompt: false }); }
    catch (err) { reportError("automation update", err); }
  }
  const pools = await ensureAllNpcCE();
  if (pools) ui.notifications.info(t("NpcQuick.CEGiven", { n: pools }));
  await game.settings.set(MODULE_ID, "automationUpdatedFor", version);
  if (n) ui.notifications.info(t("Update.Auto", { n, version }));
  return n;
}

/** GM: update every owned character/NPC and unlinked token in the world. */
async function updateAllAutomation() {
  if (!game.user.isGM) return 0;
  const pools = await ensureAllNpcCE();
  if (pools) ui.notifications.info(t("NpcQuick.CEGiven", { n: pools }));
  const actors = [];
  for (const a of engineActors()) if ((await outdatedItems(a)).length) actors.push(a);
  if (!actors.length) { ui.notifications.info(t("Update.NoneWorld")); return 0; }
  const ok = await confirmDialog(t("Update.Title"), `<p>${t("Update.PromptWorld", { n: actors.length })}</p><ul class="jjk-update-list">${actors.map((a) => `<li>${esc(a.name)}</li>`).join("")}</ul><p class="notes">${t("Update.Keeps")}</p>`);
  if (!ok) return 0;
  let n = 0;
  for (const a of actors) n += await updateAutomation(a, { prompt: false });
  ui.notifications.info(t("Update.DoneWorld", { n, actors: actors.length }));
  return n;
}

const qol = (en, es) => game.i18n.lang.startsWith("es") ? es : en;

async function openGMStart() {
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
  const result = await promptField(qol("JJK GM center","Centro del GM JJK"),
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

class JJKGMStartMenu extends (AppV2 ?? FormApplication) {
  async render() {
    await openGMStart();
    return this;
  }
}

class JJKUpdateMenu extends (AppV2 ?? FormApplication) {
  async render() {
    updateAllAutomation();
    return this;
  }
}

/* -------------------------------------------- */
/*  Init / Ready                                 */
/* -------------------------------------------- */

Hooks.once("init", () => {
  const reg = (key, type, def, extra = {}) => game.settings.register(MODULE_ID, key, {
    name: `JJK5E.Settings.${key}.Name`, hint: `JJK5E.Settings.${key}.Hint`,
    scope: "world", config: true, type, default: def, ...extra
  });
  game.settings.register(MODULE_ID, "importedVersion", { scope: "world", config: false, type: String, default: "" });
  reg("dataLanguage", String, "auto", {
    choices: { auto: "JJK5E.Settings.dataLanguage.Auto", en: "JJK5E.Settings.dataLanguage.En",
      es: "JJK5E.Settings.dataLanguage.Es" },
    onChange: () => { if (game.user?.isGM) promptImport(false); }
  });
  reg("autoSpendCE", Boolean, true);
  reg("transactionalCE", Boolean, false, { requiresReload: true });
  reg("playerGMRequests", Boolean, false);
  reg("ceChat", Boolean, true);
  reg("ceResource", String, "tertiary", {
    choices: { none: "JJK5E.Settings.ceResource.None", primary: "JJK5E.Settings.ceResource.Primary",
      secondary: "JJK5E.Settings.ceResource.Secondary", tertiary: "JJK5E.Settings.ceResource.Tertiary" }
  });
  reg("autoTokenBar", Boolean, true);
  reg("blackFlash", Boolean, true);
  reg("blackFlashDamage", Boolean, true);
  reg("zoneAdvantage", Boolean, true);
  reg("zoneRefresh", Boolean, true);
  reg("summonBlackFlash", Boolean, false);
  reg("domainTracking", Boolean, true);
  reg("autoBarrierMarker", Boolean, false);
  reg("domainSureHit", Boolean, true);
  reg("autoExpire", Boolean, true);
  reg("modifierReminders", Boolean, true);
  reg("checkPrereqs", Boolean, true);
  reg("strictPrereqs", Boolean, true);
  reg("headerButton", Boolean, true, { scope: "client" });
  game.settings.registerMenu(MODULE_ID, "importMenu", {
    name: "JJK5E.Settings.importMenu.Name", label: "JJK5E.Settings.importMenu.Label",
    hint: "JJK5E.Settings.importMenu.Hint", icon: "fas fa-file-import", type: JJKImportMenu, restricted: true
  });
  game.settings.registerMenu(MODULE_ID, "gmStartMenu", {
    name: qol("JJK GM center","Centro del GM JJK"), label: qol("Open","Abrir"),
    icon: "fas fa-clipboard-list", type: JJKGMStartMenu, restricted: true
  });
  game.settings.registerMenu(MODULE_ID, "updateMenu", {
    name: "JJK5E.Settings.updateMenu.Name", label: "JJK5E.Settings.updateMenu.Label",
    hint: "JJK5E.Settings.updateMenu.Hint", icon: "fas fa-arrows-rotate", type: JJKUpdateMenu, restricted: true
  });
  SUMMONS.install();
  INSECT_STORAGE.install();
  installVowMonitor();
  Hooks.once("ready", () => { seedVowLedger().catch((err) => reportError("vow ledger", err)); });
  Hooks.on("updateActor", (actor, changes) => { if (foundry.utils.hasProperty(changes ?? {}, `flags.${MODULE_ID}.summonRegistry`)) { refreshSummonApps(); refreshPanels(actor); } });
  if (CONFIG.queries) {
    CONFIG.queries[GM_QUERY] = (msg) => handleGMRequest(msg);
    CONFIG.queries[TECH_QUERY] = (msg, context) => handleTechQuery(msg, context);
    CONFIG.queries[DOMAIN_QUERY] = (msg, context) => handleDomainAuthority(msg, context);
    CONFIG.queries[CE_AUTH_QUERY] = (msg, context) => handleCEAuthority(msg, context);
    CONFIG.queries[AREA_CLEANUP_QUERY] = removeInstantAreaForPlayer;
    CONFIG.queries[DAMAGE_REACTION_QUERY] = (msg, context) => {
      showDamageReaction(msg, context).catch(err => reportError("damage reaction", err));
      return true;
    };
  }
  game.settings.register(MODULE_ID, "privateCE", {
    name: "JJK5E.Settings.privateCE.Name", hint: "JJK5E.Settings.privateCE.Hint",
    scope: "world", config: true, type: Boolean, default: true
  });
  game.settings.register(MODULE_ID, "lastSeenVersion", { scope: "world", config: false, type: String, default: "" });

  game.modules.get(MODULE_ID).api = {
    testing: { effectOriginUuid, techniqueEffectsOf, ceMod },
    importAll, promptImport, spendCE, dataLanguage, baseName,
    regainCE: (actor, amount, label) => spendCE(actor, -Math.abs(amount), label || t("CE.Regained")),
    combatInteractionState, combatInteractionActivity, ceHistory, findPool, poolValue, poolMax, cePending, resolveRestExchange, chooseTechnique, syncTechnique, syncCharacterTechniques, promptCE, shortRestCE, chooseCEAbility, negativeEmotion,
    activityEnergyProfile, applyScaling, openPanel, maximumOutput, configureMaximumOutput: (actor) => maximumOutput(actor, true),
    outputStatus, setReducedOutput, setSoulAwareness, setLimb, rollLimb,
    summon, dismissSummons, openSummons, summons: SUMMONS, openInsectStorage, hasInsectStorage, openVowManager, openBreakthroughs, recordManualBreakthroughs,
    vows: { get: (a) => getVows(requireActor(a)), act: (a, id, action, o) => vowAction(requireActor(a), id, action, o), approve: approveVow, accept: acceptVow,
      gmQueue: () => vowGMQueue(), event: (a, e, c, k) => vowEvent(a, e, c, k) }, syncResource, missingPrereqs, applyCEEffects, activateGroup, endGroup,
    openGMStart, undoAutomation, updateAutomation, updateAllAutomation, outdatedItems, burnoutRecovery, fallDamage, applySoulDamage, clearSoulDamage,
    techniqueBuilder, buildTechniqueItems, itemTheme, ceMeterState, aaHandles, itemAutomationStatus, showIntegrationDiagnostics,
    closeDomain: (actor) => { const a = requireActor(actor); return a ? closeDomainOf(a) : false; }, maxOutput: (actor) => maximumOutput(actor),
    cleanupDomains: async () => { const n = await sweepDomainLeftovers(); await game.modules.get(MODULE_ID)?.api?.fx?.sweepBackdrops?.(); return n; }
  };
});

Hooks.once("ready", async () => {
  if (game.system.id !== "dnd5e") {
    ui.notifications.error(t("Notify.NeedDnd5e"));
    return;
  }
  registerActivityHooks();
  registerPassiveHooks();
  if (game.user.isGM) {
    const inactive = ["midi-qol", "dae"].filter(id => !game.modules.get(id)?.active);
    if (inactive.length) ui.notifications.warn(t("Notify.EnableModules", { list: inactive.join(", ") }));
  }

  Hooks.on("dnd5e.advancementManagerComplete", async (manager) => {
    const actor = manager?.actor;
    if (!actor?.isOwner) return;
    // Only when this completion is the level-down itself (a closed manager leaves the entry; it is checked here).
    const wanted = LEVEL_DOWN_PENDING.get(actor.uuid);
    if (wanted !== undefined) {
      LEVEL_DOWN_PENDING.delete(actor.uuid);
      if (characterLevel(actor) === wanted) await lowerExperience(actor, wanted);
    }
    await dedupeMulticlass(actor);
    if (actor.getFlag(MODULE_ID, "technique")) await syncTechnique(actor);
    await applyScaling(actor);
  });
  let pending = new Set();
  if (isActiveGM()) for (const actor of game.actors ?? []) {
    if (hasReverseEnergyPact(actor)) queueCE(actor, () => syncReverseEnergyPact(actor)).catch(err => reportError("reverse CE pact", err));
  }
  Hooks.on("createItem", (item, options, userId) => {
    if (userId !== game.user.id || !item.actor || !item.flags?.jjk5e) return;
    if (baseName(item) === "Heavenly Pact: Reverse Cursed Energy Generation") {
      queueCE(item.actor, () => syncReverseEnergyPact(item.actor)).catch(err => reportError("reverse CE pact", err));
    }
    pending.add(item.actor);
    setTimeout(() => { const list = [...pending]; pending = new Set(); list.forEach((a) => applyScaling(a)); }, 250);
  });
  Hooks.on("deleteItem", (item, options, userId) => {
    if (userId === game.user.id && item.actor && (item.flags?.jjk5e?.ceMaxBonus || item.flags?.jjk5e?.cePool)) applyScaling(item.actor);
    refreshPanels(item.actor);
  });
  Hooks.on("updateItem", (item, changes, options, userId) => {
    if (userId === game.user.id && item.flags?.jjk5e?.cePool && !options?.jjk5eSync) syncResource(item.actor);
    if (userId === game.user.id && item.actor && isDefensive(item) && changes?.system && "equipped" in changes.system) syncDefensive(item.actor);
    refreshPanels(item.actor);
  });
  for (const h of ["createItem", "deleteItem"]) {
    Hooks.on(h, (item, options, userId) => {
      if (userId === game.user.id && item.actor && isDefensive(item)) syncDefensive(item.actor);
    });
  }
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    onActorUpdate(actor, changes, options, userId);
    refreshPanels(actor);
  });
  for (const h of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) {
    Hooks.on(h, (effect) => refreshPanels(effect.parent?.documentName === "Actor" ? effect.parent : effect.parent?.actor));
  }
  Hooks.on("deleteActiveEffect", onDeleteEffect);
  Hooks.on("preCreateItem", onPreCreateItem);

  // With Midi-QOL the Black Flash check runs inside its workflow (awaited), see registerMidiAutomation.
  Hooks.on("dnd5e.rollAttackV2", (rolls, data) => { if (!midiActive()) onAttackRoll(rolls, data?.subject); });
  Hooks.on("dnd5e.rollAttack", (a, b) => {
    if (midiActive()) return;
    if (Array.isArray(a)) return onAttackRoll(a, b?.subject);
    if (b && typeof b === "object" && "isCritical" in b) return onAttackRoll(b, a?.system?.activities?.contents?.[0] ?? a);
  });
  Hooks.on("dnd5e.preRollAttackV2", (config, _dialog, message) => onPreRollAttack(config, message));
  Hooks.on("dnd5e.preRollSavingThrowV2", (config, dialog, message) => { try { incompleteDomainSave(config, message); } catch (err) { reportError("incomplete domain save", err); } });
  Hooks.on("dnd5e.preRollDamageV2", (config, _dialog, message) => onPreRollDamage(config, message));

  Hooks.on("updateCombat", () => expireEffects());
  for(const hook of ["dnd5e.preShortRest","dnd5e.preLongRest","dnd5e.preRestCompleted"]) {
    Hooks.on(hook,(actor, result)=>{
      if(restReview(actor)||(ceAuthorityEnabled()&&cePending(findPool(actor)))) {
        ui.notifications.warn(t("Notify.CEPendingRest"));
        return false;
      }
      if (hook === "dnd5e.preRestCompleted" && actor?.isOwner && result?.longRest && Array.isArray(result.updateItems)) {
        const pool = findPool(actor);
        if (!pool) return;
        // Extend the system's own rest update so whole and fractional CE recover together on the resting client.
        const recovery = { "system.uses.spent": 0, "flags.jjk5e.fractionalSpent": 0 };
        const entry = result.updateItems.find((item) => item._id === pool.id);
        if (entry) Object.assign(entry, recovery);
        else if (poolValue(pool) < poolMax(pool)) result.updateItems.push({ _id: pool.id, ...recovery });
      }
    });
  }
  Hooks.on("dnd5e.restCompleted", async (actor, result) => {
    if (!actor?.isOwner) return;
    if(!result || typeof result!=="object" || REST_EXCHANGE_RESULTS.has(result))return;
    REST_EXCHANGE_RESULTS.add(result);
    if(actor.getFlag(MODULE_ID,"shortRestExchange")?.state!=="review"){
      if(result?.longRest)await actor.unsetFlag(MODULE_ID,"shortRestExchange");
      else if(result)await actor.setFlag(MODULE_ID,"shortRestExchange",{id:foundry.utils.randomID(),state:"open"});
    }
    if (result?.longRest) {
      const pool = findPool(actor);
      if (pool && !Array.isArray(result.updateItems)) await queueCE(actor, () => {
        if (ceAuthorityEnabled() && (!isActiveGM() || cePending(pool))) return false;
        return pool.update({ "system.uses.spent": 0, "flags.jjk5e.fractionalSpent": 0 }, { jjk5eCE: true });
      });
      return;
    }
    const n = actor.items.reduce((tot, i) => tot + (Number(i.flags?.jjk5e?.srRegainCE) || 0), 0);
    if (n > 0 && findPool(actor)) await spendCE(actor, -n, t("CE.ShortRestRestore", { n }));
  });
  // V.6 Reduced Output: a minute without using CE decays overuse. Fractional payments count too.
  Hooks.on("preUpdateItem", (item, changes, options) => {
    if (item.flags?.jjk5e?.cePool && ["system.uses.spent", "flags.jjk5e.fractionalSpent"].some(path =>
      Object.hasOwn(changes, path) || foundry.utils.hasProperty(changes, path))) options.jjk5eSpentBefore = poolValue(item);
  });
  Hooks.on("updateItem", (item, changes, options) => {
    if (!isActiveGM() || options?.jjk5eSpentBefore === undefined) return;
    const actor = item.parent;
    const delta = options.jjk5eSpentBefore - poolValue(item);
    if (actor?.documentName === "Actor" && delta > 0) bumpStat(actor, "ce", delta).catch((err) => reportError("session stats", err));
    if (actor?.documentName !== "Actor" || !(Number(actor.getFlag(MODULE_ID, "reducedOutput")) > 0)) return;
    if (delta > 0) actor.setFlag(MODULE_ID, "lastCESpendTime", Number(game.time?.worldTime) || 0);
  });
  Hooks.on("updateWorldTime", async () => {
    expireEffects(); expireVowExhaustion();
    if (!isActiveGM()) return;
    await decayReducedOutput().catch((err) => reportError("reduced output", err));
    for (const scene of game.scenes) {
      const expired = scene.tokens.filter(token => token.flags?.jjk5e?.cloneOrigin && !token.flags.jjk5e.bodyClone &&
        token.flags.jjk5e.cloneExpiry <= game.time.worldTime);
      if (expired.length) await scene.deleteEmbeddedDocuments("Token", expired.map(token => token.id));
    }
  });

  Hooks.on("renderActorSheet", (app, html) => addHeaderButton(app, html));
  Hooks.on("renderChatMessageHTML", (message, html) => {
    html?.querySelector?.("[data-jjk5e-update-all]")?.addEventListener("click", (ev) => { ev.preventDefault(); updateAllAutomation(); });
    for (const b of html?.querySelectorAll?.("[data-jjk5e-soul]") ?? []) {
      b.addEventListener("click", async (ev) => {
        ev.preventDefault();
        if (!game.user.isGM) return;
        const doc = await fromUuid(b.dataset.jjk5eSoul).catch(() => null);
        const actor = doc?.actor ?? doc;
        if (actor) await applySoulDamage(actor, Number(b.dataset.amount), { untilRest: b.dataset.rest !== "false" });
        b.disabled = true;
      });
    }
  });
  Hooks.on("renderActorSheetV2", (app, element) => addHeaderButton(app, element));

  game.socket.on(`module.${MODULE_ID}`, (msg) => {
    if (!game.user.isGM || !isActiveGM() || (msg?.gm && msg.gm !== game.user.id)) return;
    handleGMRequest(msg);
  });

  if (game.user.character) syncResource(game.user.character);
  // After a module update: offer to refresh the automation of items already on actors.
  const modVersion = game.modules.get(MODULE_ID)?.version ?? "";
  if (isActiveGM() && game.settings.get(MODULE_ID, "lastSeenVersion") !== modVersion) {
    await game.settings.set(MODULE_ID, "lastSeenVersion", modVersion);
    setTimeout(async () => {
      let stale = 0;
      for (const actor of engineActors()) if ((await outdatedItems(actor)).length) stale++;
      if (!stale) return;
      ChatMessage.create({
        whisper: [game.user.id], speaker: { alias: "JJK 5e" },
        content: `<p>${t("Update.Notice", { version: esc(modVersion), n: stale })}</p>
          <button type="button" data-jjk5e-update-all><i class="fas fa-arrows-rotate"></i> ${t("Update.Title")}</button>`
      });
    }, 3000);
  }
  if (isActiveGM() && setting("importedVersion") !== DATA_VERSION) {
    if (needsWorldImport()) await promptImport(false);
    else await setupFromModulePacks();
  }
});

/* -------------------------------------------- */
/*  1.7: Class-integrated techniques, point buy, */
/*  JJK feats on ASI, domain sure-hit, animations */
/* -------------------------------------------- */

/* ---- Innate technique chosen through the class advancement ---- */

async function onTechniqueRootCreated(item) {
  const name = canonicalTechnique(item.flags?.jjk5e?.techniqueRoot);
  const actor = item.actor;
  if (!name || !actor?.isOwner) return;
  if (actor.getFlag(MODULE_ID, "technique") !== name) await actor.setFlag(MODULE_ID, "technique", name);
  await syncCharacterTechniques(actor);
}

async function onTechniqueRootDeleted(item) {
  const name = canonicalTechnique(item.flags?.jjk5e?.techniqueRoot);
  const actor = item.actor;
  if (!name || !actor?.isOwner) return;
  if (canonicalTechnique(actor.getFlag(MODULE_ID, "technique")) === name) await actor.unsetFlag(MODULE_ID, "technique");
}

/* ---- Point buy ---- */

const ABILITY_KEYS = ["str", "dex", "con", "int", "wis", "cha"];

function pointBuyConfig() {
  return {
    budget: Number(setting("pointBuyBudget")) || 27,
    min: Number(setting("pointBuyMin")) || 10,
    max: Number(setting("pointBuyMax")) || 18,
    double: Number(setting("pointBuyDoubleFrom")) || 14
  };
}

const DEFAULT_POINT_COSTS = "10:0, 11:1, 12:2, 13:3, 14:5, 15:7, 16:10, 17:13, 18:17";

/** Point cost table: "score:cost" pairs (total cost of buying that score). */
function pointCostTable() {
  const table = {};
  for (const pair of String(setting("pointBuyCosts") || DEFAULT_POINT_COSTS).split(/[,;\n]+/)) {
    const [k, v] = pair.split(":").map((x) => Number(x.trim()));
    if (Number.isFinite(k) && Number.isFinite(v)) table[k] = v;
  }
  return table;
}

/** Total cost of a score, from the cost table (falls back to 1 point per step, 2 from the "double" score). */
function pointCost(score, cfg = pointBuyConfig()) {
  const table = pointCostTable();
  if (score in table) return table[score];
  let cost = 0;
  for (let s = cfg.min + 1; s <= score; s++) cost += s >= cfg.double ? 2 : 1;
  return cost;
}

function pointBuyContent(values, cfg) {
  const rows = ABILITY_KEYS.map((k) => {
    const label = CONFIG.DND5E?.abilities?.[k]?.label ?? k.toUpperCase();
    return `<tr data-row="${k}"><td><strong>${esc(game.i18n.localize(label))}</strong></td>
      <td class="jjk-pb-step"><button type="button" data-pb="-" data-k="${k}" aria-label="−1">−</button>
        <input type="number" name="${k}" value="${values[k]}" min="${cfg.min}" max="${cfg.max}" step="1" aria-label="${esc(game.i18n.localize(label))}">
        <button type="button" data-pb="+" data-k="${k}" aria-label="+1">+</button></td>
      <td class="jjk-pb-mod" data-mod="${k}">${sgnMod(values[k])}</td>
      <td class="jjk-pb-cost" data-ability="${k}">${pointCost(values[k], cfg)}</td></tr>`;
  }).join("");
  const spent = ABILITY_KEYS.reduce((n, k) => n + pointCost(values[k], cfg), 0);
  const costs = Object.entries(pointCostTable()).filter(([k]) => Number(k) >= cfg.min && Number(k) <= cfg.max)
    .map(([k, v]) => `<span class="jjk-pb-chip">${k}: <strong>${v}</strong></span>`).join("");
  return `<section class="jjk-pointbuy">
    <div class="jjk-pb-head"><div class="jjk-pb-left"><strong data-remaining>${cfg.budget - spent}</strong><span>/ ${cfg.budget}</span></div>
      <p>${t("PointBuy.Hint", cfg)}</p></div>
    <div class="jjk-pb-costs">${costs}</div>
    <table class="jjk-pb"><thead><tr><th>${t("PointBuy.Ability")}</th><th>${t("PointBuy.Score")}</th><th>${t("PointBuy.Mod")}</th><th>${t("PointBuy.Cost")}</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <p class="jjk-pb-over" data-over hidden></p>
    <div class="jjk-pb-tools"><button type="button" data-pb="reset">${t("PointBuy.Reset")}</button></div>
    <p class="hint"><em>${t("PointBuy.Order")}</em></p></section>`;
}

const sgnMod = (score) => { const m = Math.floor((Number(score) - 10) / 2); return m >= 0 ? `+${m}` : `${m}`; };

function bindPointBuy(root, cfg) {
  if (!root?.querySelector) return;
  const input = (k) => root.querySelector(`input[name="${k}"]`);
  const update = () => {
    let spent = 0;
    for (const k of ABILITY_KEYS) {
      const el = input(k);
      const v = clamp(Math.round(Number(el?.value) || cfg.min), cfg.min, cfg.max);
      const c = pointCost(v, cfg);
      spent += c;
      const cell = root.querySelector(`.jjk-pb-cost[data-ability="${k}"]`);
      if (cell) cell.textContent = c;
      const mod = root.querySelector(`[data-mod="${k}"]`);
      if (mod) mod.textContent = sgnMod(v);
    }
    const over = spent > cfg.budget;
    const rem = root.querySelector("[data-remaining]");
    if (rem) { rem.textContent = cfg.budget - spent; rem.classList.toggle("over", over); }
    const msg = root.querySelector("[data-over]");
    if (msg) { msg.hidden = !over; msg.textContent = over ? t("PointBuy.Over", { spent, budget: cfg.budget }) : ""; }
    // A plan over budget cannot be applied: the button says why instead of failing silently.
    const apply = root.querySelector('button[data-action="apply"]');
    if (apply) apply.disabled = over;
    for (const k of ABILITY_KEYS) {
      const v = clamp(Math.round(Number(input(k)?.value) || cfg.min), cfg.min, cfg.max);
      const plus = root.querySelector(`[data-pb="+"][data-k="${k}"]`);
      const minus = root.querySelector(`[data-pb="-"][data-k="${k}"]`);
      if (plus) plus.disabled = v >= cfg.max || (pointCost(v + 1, cfg) - pointCost(v, cfg)) > (cfg.budget - spent);
      if (minus) minus.disabled = v <= cfg.min;
    }
  };
  root.querySelectorAll("input[type=number]").forEach((i) => i.addEventListener("input", update));
  root.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-pb]");
    if (!b) return;
    ev.preventDefault();
    if (b.dataset.pb === "reset") { for (const k of ABILITY_KEYS) if (input(k)) input(k).value = cfg.min; }
    else {
      const el = input(b.dataset.k);
      if (el) el.value = clamp((Number(el.value) || cfg.min) + (b.dataset.pb === "+" ? 1 : -1), cfg.min, cfg.max);
    }
    update();
  });
  update();
}

async function pointBuy(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  const cfg = pointBuyConfig();
  let values = Object.fromEntries(ABILITY_KEYS.map((k) =>
    [k, clamp(Number(actor.system.abilities?.[k]?.value) || cfg.min, cfg.min, cfg.max)]));
  const DialogV2 = foundry.applications.api.DialogV2;
  for (;;) {
    const result = await DialogV2.wait({
      window: { resizable: true, title: t("PointBuy.Title"), icon: "fas fa-dice-d20" }, classes: ["jjk5e-ui", "jjk5e-dialog"],
      position: { width: 520 },
      content: pointBuyContent(values, cfg),
      rejectClose: false,
      render: (event, dialog) => bindPointBuy((dialog?.element ?? dialog) instanceof HTMLElement
        ? (dialog.element ?? dialog) : event?.target?.element, cfg),
      buttons: [
        { action: "apply", label: t("PointBuy.Apply"), icon: "fas fa-check", default: true,
          callback: (event, button) => Object.fromEntries(ABILITY_KEYS.map((k) =>
            [k, clamp(Math.round(Number(button.form.elements[k]?.value) || cfg.min), cfg.min, cfg.max)])) },
        { action: "cancel", label: t("Common.Cancel"), icon: "fas fa-times" }
      ]
    });
    if (!result || result === "cancel" || typeof result !== "object") return;
    values = result;
    const spent = ABILITY_KEYS.reduce((n, k) => n + pointCost(values[k], cfg), 0);
    if (spent > cfg.budget) {
      ui.notifications.warn(t("PointBuy.Over", { spent, budget: cfg.budget }));
      continue;
    }
    await actor.update(Object.fromEntries(ABILITY_KEYS.map((k) => [`system.abilities.${k}.value`, values[k]])));
    await actor.setFlag(MODULE_ID, "pointBuyDone", true);
    ui.notifications.info(t("PointBuy.Done", { name: actor.name, left: cfg.budget - spent }));
    refreshCreator(actor);
    return values;
  }
}

/* ---- JJK feats inside the Ability Score Improvement step ---- */

const featDocsCache = new WeakMap();
async function jjkFeatDocs() {
  const docs = new Map();
  for (const pack of preferredCompendia("jjk5e-feats")) {
    if (!featDocsCache.has(pack)) featDocsCache.set(pack, pack.getDocuments().catch(err => {
      featDocsCache.delete(pack);
      console.warn(`${MODULE_ID} | feat compendium`, err);
      return [];
    }));
    for (const doc of await featDocsCache.get(pack)) {
      const key = doc.id ?? doc._id ?? normName(baseName(doc));
      if (!docs.has(key)) docs.set(key, doc);
    }
  }
  return [...docs.values()];
}

/** What an eligible feat builds on for this actor: its technique, its race, its class, or nothing in particular. */
function featFit(actor, doc) {
  const pre = doc.flags?.jjk5e?.prereq ?? {};
  const names = [...(pre.features ?? []).flat(), ...(pre.prefixes ?? []).flat()].map((n) => normName(n));
  const ownedBy = (test) => actor.items.filter(test).map((i) => normName(baseName(i)));
  const matches = (list) => names.some((n) => list.some((o) => o === n || o.startsWith(n)));
  const techniques = [...actorTechniques(actor)];
  // Only technique feats (jjkTechnique, always tied to one technique by data) or feats tied to the actor's
  // technique. The general "Cursed Technique" feats (jjkCursedTechnique: Flow Technique, Infinity (Minor
  // Innate Technique)…) fit any sorcerer and stay in their category.
  if ((doc.flags?.jjk5e?.forTechniques ?? []).length || doc.flags?.jjk5e?.technique || (pre.techniques ?? []).length
      || doc.system?.type?.subtype === "jjkTechnique"
      || matches(ownedBy((i) => i.flags?.jjk5e?.technique && i.type !== "background")) || techniques.some((n) => names.includes(n))) return "technique";
  if (matches(ownedBy((i) => i.type === "race" || i.system?.type?.value === "race"))) return "race";
  // A level requirement alone ("level 1") is not a class feat: only a feature of the actor's class makes one.
  if (matches(ownedBy((i) => ["class", "subclass"].includes(i.type) || i.system?.type?.value === "class"))) return "class";
  return "general";
}
/** Technique feats of the actor's technique that a later technique feature unlocks: shown locked, with what they need. */
async function lockedTechniqueFeats(actor, docs, owned) {
  const locked = docs.filter((d) => d.system?.type?.value === "feat" && !owned.has(normName(baseName(d)))
    && !supplementFeatCategory(d) && featFitsTechnique(actor, d) && featFit(actor, d) === "technique" && missingPrereqs(actor, d).length)
    .filter((d, i, arr) => arr.findIndex((o) => o.name === d.name) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!locked.length) return [];
  let levels = new Map();
  try {
    const index = await jjkPack("jjk5e-techniques")?.getIndex?.({ fields: ["flags.jjk5e.level"] });
    levels = new Map([...(index ?? [])].filter((e) => e.flags?.jjk5e?.level).map((e) => [normName(e.name), Number(e.flags.jjk5e.level)]));
  } catch { /* the reason still names the feature */ }
  return locked.map((doc) => ({ doc, reason: missingPrereqs(actor, doc).map((need) => {
    const level = levels.get(normName(need));
    return level ? t("ASI.NeedsAt", { name: need, level }) : need;
  }).join("; ") }));
}

function supplementFeatCategory(doc) {
  if (doc.system?.type?.subtype === "jjkRCT") return "ASI.RCTGroup";
  if (/^creeps\s+(?:and|&)\s+curses\b/i.test(doc.system?.source?.book ?? "")) return "ASI.CyCGroup";
  return null;
}

function lockedSupplementFeats(actor, docs, owned) {
  return docs.filter(doc => doc.system?.type?.value === "feat" && supplementFeatCategory(doc) &&
    !owned.has(normName(baseName(doc))) && featFitsTechnique(actor, doc)).flatMap(doc => {
    const missing = missingPrereqs(actor, doc);
    return missing.length ? [{ doc, reason: missing.join("; ") }] : [];
  }).sort((a, b) => a.doc.name.localeCompare(b.doc.name));
}

function featGroupsHTML(actor, eligible, locked = []) {
  const race = actor.items.find((i) => i.type === "race");
  const cls = actor.items.filter((i) => i.type === "class").map((i) => i.name).join(" / ");
  const tech = actor.getFlag?.(MODULE_ID, "technique");
  const head = { technique: t("ASI.FitTechnique", { name: tech ?? "—" }), race: t("ASI.FitRace", { name: race?.name ?? "—" }), class: t("ASI.FitClass", { name: cls || "—" }) };
  const option = (d) => `<option value="${esc(d.uuid)}" data-fit="${featFit(actor, d)}">${esc(d.name)}</option>`;
  const unavailable = ({ doc, reason }) =>
    `<option value="${esc(doc.uuid)}" disabled data-locked="1" data-reason="${esc(reason)}" data-feat-name="${esc(doc.name)}">${esc(doc.name)} — ${esc(t("ASI.Requires", { list: reason }))}</option>`;
  const out = [];
  const groupBy = (list, key) => list.reduce((acc, d) => ((acc[key(d)] ??= []).push(d), acc), {});
  const fits = groupBy(eligible.filter(d => !supplementFeatCategory(d)), (d) => featFit(actor, d));
  for (const k of ["technique", "race", "class"]) if (fits[k]?.length) out.push(`<optgroup label="${esc(head[k])}">${fits[k].map(option).join("")}</optgroup>`);
  const lockedTechnique = locked.filter(({ doc }) => !supplementFeatCategory(doc));
  if (lockedTechnique.length) out.push(`<optgroup label="${esc(t("ASI.FitTechniqueLocked", { name: tech ?? "—" }))}">${lockedTechnique.map(unavailable).join("")}</optgroup>`);
  for (const category of ["ASI.RCTGroup", "ASI.CyCGroup"]) {
    const options = [...eligible.filter(doc => supplementFeatCategory(doc) === category).map(option),
      ...locked.filter(({ doc }) => supplementFeatCategory(doc) === category).map(unavailable)];
    if (options.length) out.push(`<optgroup label="${esc(t(category))}">${options.join("")}</optgroup>`);
  }
  // General feats keep their JJK categories (Barrier, Cursed Energy, Physical…).
  for (const [sub, list] of Object.entries(groupBy(fits.general ?? [], (d) => d.system?.type?.subtype || "general"))
    .sort(([a], [b]) => featCategoryLabel(a).localeCompare(featCategoryLabel(b)))) {
    out.push(`<optgroup label="${esc(featCategoryLabel(sub))}">${list.map(option).join("")}</optgroup>`);
  }
  return out.join("");
}

async function injectASIFeats(app, element) {
  if (!setting("asiFeatPicker")) return;
  const adv = app?.advancement;
  if (!adv || adv.type !== "AbilityScoreImprovement") return;
  if (!(adv.item?.type === "class" || adv.item?.type === "subclass")) return;
  if (Object.values(adv.configuration?.fixed ?? {}).some((v) => v)) return;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  if (!root || root.querySelector(".jjk5e-asi")) return;
  const actor = adv.actor;
  const docs = await jjkFeatDocs();
  if (!docs.length || !root.isConnected || root.querySelector(".jjk5e-asi")) return;
  const owned = new Set(actor.items.map((i) => normName(baseName(i))));
  const eligible = docs.filter((d) => d.system?.type?.value === "feat"
    && (!owned.has(normName(baseName(d))) || d.system?.prerequisites?.repeatable)
    && featFitsTechnique(actor, d) && !missingPrereqs(actor, d).length)
    .filter((d, i, arr) => arr.findIndex((o) => o.name === d.name
      && o.system?.description?.value === d.system?.description?.value) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
  const locked = [...await lockedTechniqueFeats(actor, docs, owned), ...lockedSupplementFeats(actor, docs, owned)];
  if (!root.isConnected || root.querySelector(".jjk5e-asi")) return;
  const box = document.createElement("fieldset");
  box.className = "jjk5e-asi";
  box.innerHTML = `<legend>${t("ASI.Legend")}</legend>
    <p class="hint">${t("ASI.Hint", { n: eligible.length })}${locked.length ? ` ${t("ASI.LockedHint", { n: locked.length })}` : ""}</p>
    <p class="hint">${t("ASI.RCTHint")}</p>
    <div class="form-group"><select data-jjk-feat style="flex:1" aria-label="${esc(t("ASI.Legend"))}">
      <option value="">—</option>
      ${featGroupsHTML(actor, eligible, locked)}
    </select>
    <button type="button" data-jjk-take style="flex:0 0 auto"><i class="fas fa-plus"></i> ${t("ASI.Take")}</button></div>`;
  const select = box.querySelector("[data-jjk-feat]");
  // The flow form submits (and re-renders, which resets this list) on every change: keep the change to ourselves.
  for (const type of ["change", "input"]) select.addEventListener(type, (ev) => ev.stopPropagation());
  const takeButton = box.querySelector("[data-jjk-take]");
  let busy = false;
  const take = async (ev) => {
    ev?.preventDefault?.(); ev?.stopPropagation?.();
    const uuid = select.value;
    if (!uuid || busy || !box.isConnected) return;
    busy = true;
    takeButton.disabled = true;
    try {
      const item = await fromUuid(uuid);
      if (!item || !featFitsTechnique(adv.actor, item) || missingPrereqs(adv.actor, item).length) return;
      const alreadyOwned = adv.actor.items.some(i => normName(baseName(i)) === normName(baseName(item)));
      if (alreadyOwned && !item.system?.prerequisites?.repeatable) return;
      const ok = item.system?.assertPrerequisites?.(adv.actor, { showMessage: true }) ?? true;
      if (ok !== true) return;
      if (adv.value?.type) await adv.reverse(app.level);
      await adv.apply(app.level, { retainedItems: app.retainedData?.retainedItems, type: "feat", uuid });
      ui.notifications.info(t("ASI.Taken", { name: item?.name ?? "" }));
    } catch (err) { reportError("asi feat", err); }
    finally { busy = false; takeButton.disabled = false; }
    app.render();
  };
  // In Sealed Ink a selection is a preview, not an implicit grant.
  select.addEventListener("change", ev => { if (!box.closest(".jjk-sealed-surface")) take(ev); });
  takeButton.addEventListener("click", take);
  const host = root.querySelector(".feat-section") ?? root.querySelector(".standard-form") ?? root.querySelector("form") ?? root.querySelector(".window-content") ?? root;
  host.append(box);
}

function featCategoryLabel(sub) {
  const label = CONFIG.DND5E?.featureTypes?.feat?.subtypes?.[sub];
  return String(game.i18n.localize(typeof label === "string" ? label : (label?.label ?? sub)) ?? sub);
}

/* ---- Domain sure-hit ---- */

function applySureHit(actor, config) {
  if (!setting("domainSureHit") || !domainOpen(actor) || game.modules.get("midi-qol")?.active) return;
  const item = config?.subject?.item;
  if (!item?.flags?.jjk5e?.technique) return;
  if (sureHitBlocked(actor)) return;
  const targets = [...(game.user?.targets ?? [])];
  const state = getDomain(actor);
  // Vanilla attack-roll hooks are not target-specific. Do not grant an unconditional
  // sure hit when the targeted set contains mixed or unknown locations.
  if (!state || targets.length !== 1 || !insideDomain(state, targets[0])) return;
  if (domainWard(targets[0])) return;
  const roll = config?.rolls?.[0];
  if (!roll) return;
  roll.options ??= {};
  roll.options.criticalFailure = -1;
  addPart(config, `99[${t("Domain.SureHitShort")}]`);
}

/* ---- Animations (Sequencer + JB2A, optional) ---- */

/** Animation sets by theme. proj = projectile (stretch), melee, impact (on target), area (centered), cone, line, buff. */
const ANIM_THEMES = {
  ce: { proj: "jb2a.energy_strands.range.standard.purple.01", melee: "jb2a.unarmed_strike.magical.01.blue",
    impact: "jb2a.impact.001.blue", area: "jb2a.shatter.blue", cone: "jb2a.energy_strands.range.standard.purple.01",
    buff: "jb2a.energy_strands.complete.blue.01", line: "jb2a.energy_beam.normal.blue.01" },
  physical: { melee: "jb2a.unarmed_strike.physical.01.blue", impact: "jb2a.impact.003.blue", area: "jb2a.ground_cracks.orange.01",
    proj: "jb2a.throwable.launch.cannon_ball.01.black", buff: "jb2a.extras.tmfx.border.circle.outpulse.01.normal" },
  fist: { melee: "jb2a.flurry_of_blows.magical.01.blue", impact: "jb2a.impact.004.blue", area: "jb2a.ground_cracks.orange.01",
    proj: "jb2a.energy_strands.range.standard.purple.01", buff: "jb2a.static_electricity.01.blue" },
  blade: { melee: "jb2a.sword.melee.01.white", impact: "jb2a.melee_generic.slash.01.orange",
    proj: "jb2a.melee_generic.slash.01.orange", area: "jb2a.melee_generic.whirlwind.01.orange", targetOnly: true },
  fire: { proj: "jb2a.fire_bolt.orange", impact: "jb2a.explosion.01.orange", area: "jb2a.fireball.explosion.orange",
    cone: "jb2a.burning_hands.01.orange", line: "jb2a.fire_jet.orange", buff: "jb2a.shield_themed.above.fire.01.orange",
    melee: "jb2a.flames.01.orange" },
  cold: { proj: "jb2a.spell_projectile.ice_shard.blue", impact: "jb2a.impact_themed.ice_shard.blue",
    area: "jb2a.ice_spikes.radial.burst.white", cone: "jb2a.cone_of_cold.blue", line: "jb2a.ray_of_frost.blue",
    buff: "jb2a.shield_themed.above.ice.01.blue" },
  lightning: { proj: "jb2a.chain_lightning.primary.blue", impact: "jb2a.static_electricity.01.blue",
    area: "jb2a.thunderwave.center.blue", line: "jb2a.lightning_bolt.wide.blue", cone: "jb2a.lightning_bolt.wide.blue",
    buff: "jb2a.static_electricity.02.blue", melee: "jb2a.static_electricity.03.blue" },
  water: { proj: "jb2a.energy_beam.normal.blue.01", impact: "jb2a.liquid.splash.blue", area: "jb2a.water_splash.circle.01.blue",
    cone: "jb2a.water_splash.cone.01.blue", buff: "jb2a.liquid.blob.blue" },
  earth: { proj: "jb2a.boulder.toss.02.01.stone.brown", impact: "jb2a.ground_cracks.01.orange", area: "jb2a.ground_cracks.orange.02",
    buff: "jb2a.shield_themed.above.molten_earth.01.orange", melee: "jb2a.impact.ground_crack.orange.01" },
  blood: { proj: "jb2a.bullet.01.orange", impact: "jb2a.claws.200px.red", area: "jb2a.bats.complete.01.red",
    buff: "jb2a.bats.loop.01.red", melee: "jb2a.claws.200px.red" },
  shadow: { proj: "jb2a.eldritch_blast.purple", impact: "jb2a.black_tentacles.dark_purple", area: "jb2a.darkness.black",
    buff: "jb2a.shield_themed.above.eldritch_web.01.dark_purple", summon: "jb2a.smoke.puff.ring.01.white",
    melee: "jb2a.claws.200px.red" },
  void: { proj: "jb2a.overcharged_sphere.01.01.dark_purple", impact: "jb2a.sphere_of_annihilation.200px.purple",
    area: "jb2a.sphere_of_annihilation.600px.purple", line: "jb2a.disintegrate.green", buff: "jb2a.energy_field.01.blue" },
  nature: { proj: "jb2a.spell_projectile.ice_shard.blue", impact: "jb2a.entangle.green", area: "jb2a.vine.complete.nature.group.01.green",
    buff: "jb2a.swirling_leaves" },
  wind: { proj: "jb2a.gust_of_wind.veryfast", impact: "jb2a.side_impact.part.smoke.blue.01", area: "jb2a.whirlwind",
    cone: "jb2a.gust_of_wind.default", line: "jb2a.wind_stream.white", buff: "jb2a.wind_lines.01.01.white" },
  sound: { proj: "jb2a.soundwave.02.blue", impact: "jb2a.soundwave.01.blue", area: "jb2a.thunderwave.center.blue",
    cone: "jb2a.soundwave.02.blue", buff: "jb2a.music_notations.beamed_quavers.blue" },
  star: { proj: "jb2a.celestial_bodies.asteroid.disk.iron.red.01", impact: "jb2a.twinkling_stars.points05.white",
    area: "jb2a.particle_burst.01.star.bluepurple", buff: "jb2a.twinkling_stars.points04.white" },
  gun: { proj: "jb2a.bullet.01.orange", impact: "jb2a.impact.005.orange", area: "jb2a.explosion.01.orange",
    line: "jb2a.lasershot.blue" },
  mind: { proj: "jb2a.magic_missile.purple", impact: "jb2a.dizzy_stars", area: "jb2a.sleep.cloud.01.pink",
    buff: "jb2a.eyes.01.dark_green.few" },
  barrier: { buff: "jb2a.shield.01.complete.01.blue", area: "jb2a.energy_wall", impact: "jb2a.ward.rune.yellow.01" },
  heal: { impact: "jb2a.healing_generic.200px.green", area: "jb2a.cure_wounds.400px.blue", buff: "jb2a.healing_generic.400px.green" },
  curse: { proj: "jb2a.eldritch_blast.purple", impact: "jb2a.toll_the_dead.green.skull_smoke", area: "jb2a.toll_the_dead.green.shockwave" }
};

/** Keywords (technique name, item name, description) that pick the theme. First match wins. */
const ANIM_RULES = [
  ["heal", /\b(reverse cursed technique|rct|heal(?:s|ing)?|regenerat|restor)/i],
  ["barrier", /\b(barrier|curtain|veil|shield|ward|wall|simple domain|hollow wicker)/i],
  ["void", /\b(limitless|infinity|hollow purple|purple|blue\b|red\b|void|black hole|gravity|antigravity|sphere)/i],
  ["shadow", /\b(ten shadows|shadow|darkness|dark|abyss|shikigami|chimera)/i],
  ["fire", /\b(fire|flame|blaze|blazing|burn|ember|magma|volcan|disaster flames|heat|explosi)/i],
  ["cold", /\b(ice|frost|cold|freez|snow|glacier)/i],
  ["lightning", /\b(lightning|electr|thunder|spark|amber|voltage|plasma)/i],
  ["water", /\b(water|tide|wave|flood|ocean|sea\b|disaster tides|rain)/i],
  ["earth", /\b(earth|rock|stone|boulder|construction|quake|ground)/i],
  ["blood", /\b(blood|crimson|piercing blood|flowing red)/i],
  ["nature", /\b(plant|verdure|vine|root|flower|tree|wood)/i],
  ["wind", /\b(wind|storm|sky|air|gust|tornado|disaster storms)/i],
  ["sound", /\b(sound|voice|song|speech|music|rockstar|melody|scream|roar)/i],
  ["star", /\b(star|moon|celestial|cosmic|meteor|starlight|comet)/i],
  ["gun", /\b(gun|bullet|cannon|missile|shot|fever|pachinko)/i],
  ["mind", /\b(mind|illusion|mirage|fate|laplace|psychic|madness|faceless|charm|paraly)/i],
  ["blade", /\b(sword|blade|cleave|dismantle|slash|cut|shrine|katana|sever|new shadow style)/i],
  ["fist", /\b(fist|punch|divergent|black flash|strike|kick|martial|fa jin|ratio)/i],
  ["curse", /\b(curse|cursed spirit|rot|vermin|disaster|spirit)/i]
];
const DAMAGE_THEME = { fire: "fire", cold: "cold", lightning: "lightning", thunder: "sound", psychic: "mind",
  necrotic: "curse", radiant: "star", force: "void", acid: "nature", poison: "nature", healing: "heal" };

const ANIM = { blackFlash: "jb2a.impact.005.orange", blackFlash2: "jb2a.static_electricity.03.blue",
  domain: "jb2a.darkness.black", domainAura: "jb2a.template_circle.aura.01.loop.large.bluepurple",
  summon: "jb2a.smoke.puff.ring.01.white", teleport: "jb2a.misty_step.01.blue", weapon: "jb2a.melee_generic.slash.01.orange" };

function animOn() {
  return setting("animations") && game.modules.get("sequencer")?.active && typeof Sequence !== "undefined";
}

function animOverrides() {
  try { return JSON.parse(setting("animOverrides") || "{}"); } catch { return {}; }
}

/** Return a usable Sequencer path, walking down to a parent key for range-based entries. */
function animPath(file) {
  if (!file) return null;
  if (!file.startsWith("jb2a.") || !globalThis.Sequencer?.Database?.entryExists) return file;
  return Sequencer.Database.entryExists(file) ? file : null;
}

function itemTheme(item, activity) {
  const custom = item?.flags?.jjk5e?.animTheme;
  if (custom && ANIM_THEMES[custom]) return custom;
  const tech = item?.flags?.jjk5e?.technique ?? "";
  const text = `${tech} ${baseName(item)} ${item?.name ?? ""}`;
  for (const [theme, re] of ANIM_RULES) if (re.test(text)) return theme;
  const dmg = damageKind(activity);
  if (dmg && DAMAGE_THEME[dmg]) return DAMAGE_THEME[dmg];
  const desc = String(item?.system?.description?.value ?? "").slice(0, 600);
  for (const [theme, re] of ANIM_RULES) if (re.test(desc)) return theme;
  return item?.type === "weapon" ? "physical" : "ce";
}

function themeFile(theme, slot, item) {
  const o = animOverrides();
  const per = item?.flags?.jjk5e?.anim?.[slot];
  const chain = [per, o[`${theme}.${slot}`], o[slot], ANIM_THEMES[theme]?.[slot],
    ANIM_THEMES.ce[slot]].filter(Boolean);
  for (const f of chain) { const p = animPath(f); if (p) return p; }
  return null;
}

/** Automated Animations will animate this item: its own flags, or a Global Automatic Recognition match by name. */
function aaHandles(item, activity = null) {
  if (!game.modules.get("autoanimations")?.active || !item) return false;
  if (aaShouldDefer({ item, activity, enabled: setting("jjkAnimationsFirst") !== false })) return false;
  const flags = item.flags?.autoanimations;
  if (flags?.killAnim || flags?.isEnabled === false) return false;
  if (flags?.isEnabled && flags?.isCustomized) return true;
  try {
    if (game.settings.get("autoanimations", "disableAutoRec")) return !!flags?.isEnabled;
    const rinse = (n) => String(n ?? "").replace(/\s+/g, "").toLowerCase();
    const menus = ["melee", "range", "ontoken", "templatefx", "aura", "preset"]
      .flatMap((k) => { try { return game.settings.get("autoanimations", `aaAutorec-${k}`) ?? []; } catch { return []; } });
    const name = item.name ?? "";
    const rinsed = rinse(name);
    return menus.some((m) => m?.label && (m.advanced?.exactMatch ? m.label === name
      : rinsed.includes(rinse(m.label)) && !(m.advanced?.excludedTerms ?? []).some((x) => rinsed.includes(rinse(x)))));
  } catch { return !!flags?.isEnabled; }
}

function tokenOf(actor) {
  return actor?.getActiveTokens?.()?.[0] ?? null;
}

function damageKind(activity) {
  const types = [...(activity?.damage?.parts ?? [])].flatMap((p) => [...(p.types ?? [])]);
  if (!types.length && activity?.type === "heal") return "healing";
  return types[0] ?? null;
}

/** Same hue, lightness 78 % and saturation at most 70 %: a tint that keeps JB2A's detail readable. */
function lightHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ""));
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h * 60) + 360) % 360;
  const l0 = (max + min) / 2, s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  const sat = Math.min(0.7, s0), l = 0.78, a = sat * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
/** Light tint from the item's identity seal (same family colour as the sheet), or null. */
function familyTint(item) {
  try {
    if (!setting("animFamilyTint")) return null;
    // The technique's own colour (the same one its ink seal uses), lightened; otherwise the family seal's colour.
    const own = game.modules.get(MODULE_ID)?.api?.fx?.fxFor?.(item)?.color;
    if (own) return lightHex(own);
    const id = game.modules.get(MODULE_ID)?.api?.identityOf?.(item);
    if (!id || !Number.isFinite(id.hue)) return null;
    const h = id.hue / 360, sat = Math.min(0.7, (parseFloat(id.sat) || 50) / 100), l = 0.78;
    const f = (n) => { const k = (n + h * 12) % 12, a = sat * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  } catch { return null; }
}
function playAt(file, target, { scale = 1, gridSize = null, tint = null } = {}) {
  if (!file || !target) return;
  const seq = new Sequence().effect().file(file).atLocation(target);
  if (gridSize) seq.size(gridSize, { gridUnits: true });
  else seq.scaleToObject(scale);
  if (tint && typeof seq.tint === "function") seq.tint(tint);
  const level = tokenLevelId(target);
  if (level) seq.onLevels?.(level);
  seq.play();
}

/** Limit the sprite footprint to the scene rectangle, independently of the domain rules. */
function domainVisualSize(scene, { x, y }, gridUnits) {
  const { sceneRect, size } = scene?.dimensions ?? {};
  if (!sceneRect || ![x, y, size, gridUnits, sceneRect.x, sceneRect.y, sceneRect.width, sceneRect.height].every(Number.isFinite)) return 0;
  const edge = Math.min(x - sceneRect.x, y - sceneRect.y,
    sceneRect.x + sceneRect.width - x, sceneRect.y + sceneRect.height - y);
  return Math.max(0, Math.min(gridUnits * size, 2 * edge));
}

function playDomainVisual(file, scene, point, { gridUnits, name, duration, opacity, anchor }) {
  const size = domainVisualSize(scene, point, gridUnits);
  if (!file || size < 1) return;
  try {
    const { x, y, elevation, levelId } = point;
    const effect = new Sequence().effect().file(file);
    if (canvas?.scene?.id === scene.id) effect.atLocation({ x, y });
    else {
      // Sequencer takes the target scene from a source UUID. Use an offset to preserve the recorded center.
      if (!anchor?.uuid) return;
      const center = tokenCenter(anchor);
      effect.atLocation(anchor.uuid, { offset: { x: x - center.x, y: y - center.y } });
    }
    effect.size(size).name(name).belowTokens().opacity(opacity).duration(duration).fadeOut(400);
    if (Number.isFinite(elevation)) effect.elevation?.(elevation, { absolute: true });
    if (levelId) effect.onLevels?.(levelId);
    Promise.resolve(effect.play()).catch(err => reportError("domain animation", err));
  } catch (err) { reportError("domain animation", err); }
}

function animateDomainOpening(actor, state, token) {
  const scene = game.scenes?.get(state.sceneId);
  if (!animOn() || !scene || !token || token.hidden) return;
  const item = state.domainItemUuid && actor.items.find(i => i.uuid === state.domainItemUuid);
  if (item && aaHandles(item)) return;
  const point = { x: state.x, y: state.y, elevation: token.elevation, levelId: state.levelId };
  const id = state.openingId;
  playDomainVisual(animPath(ANIM.domain), scene, point, { gridUnits: 3, name: `jjk5e-domain-burst-${id}`, duration: 2000, opacity: 0.48, anchor: token });
  playDomainVisual(themeFile(itemTheme(item), "area", item), scene, point, { gridUnits: 4, name: `jjk5e-domain-area-${id}`, duration: 1600, opacity: 0.72, anchor: token });
  // The native Region represents any sustained area. The cinematic layers all end automatically.
  playDomainVisual(animPath(ANIM.domainAura), scene, point, { gridUnits: 5, name: `jjk5e-domain-${id}`, duration: 2200, opacity: 0.42, anchor: token });
}

function animateDomainClash(scene, actors) {
  if (!animOn() || !scene || !actors.length) return;
  const animate = game.modules.get(MODULE_ID)?.api?.fx?.animateDomainClash;
  if (animate) return animate(scene, actors);
  const states = actors.map(getDomain);
  // A table-visible animation must not reveal a concealed combatant.
  const tokens = states.map(state => scene.tokens?.find(t => t.uuid === state?.tokenUuid));
  if (tokens.some(token => !token || token.hidden)) return;
  const point = { x: states.reduce((total, state) => total + state.x, 0) / states.length,
    y: states.reduce((total, state) => total + state.y, 0) / states.length,
    elevation: tokens[0].elevation, levelId: states[0].levelId };
  playDomainVisual(animPath(ANIM.blackFlash2), scene, point, {
    gridUnits: 3, name: "jjk5e-domain-clash", duration: 1400, opacity: 0.72, anchor: tokens[0]
  });
}

function playBetween(file, source, target, missed = false, tint = null) {
  if (!file || !source || !target) return;
  // Self-targeted or stacked tokens: Sequencer cannot stretch over 0 px (it posts an error), so play on the target.
  const a = source.center ?? source.object?.center ?? source, b = target.center ?? target.object?.center ?? target;
  const same = source === target || (Number.isFinite(a?.x) && Number.isFinite(b?.x) && Math.hypot(a.x - b.x, a.y - b.y) < 1);
  const seq = same ? new Sequence().effect().file(file).atLocation(target).missed(missed)
    : new Sequence().effect().file(file).atLocation(source).stretchTo(target).missed(missed);
  if (tint && typeof seq.tint === "function") seq.tint(tint);
  const level = tokenLevelId(source);
  if (level) seq.onLevels?.(level);
  seq.play();
}

/** Play the animation for an attack against one target (hit or miss already known). */
function animateHit(item, activity, source, target, missed) {
  const theme = itemTheme(item, activity);
  const melee = (activity?.attack?.type?.value ?? "melee") === "melee";
  if (item.type === "weapon" && !item.flags?.jjk5e?.technique) {
    if (melee) return playBetween(animPath(ANIM.weapon), source, target, missed);
    return playBetween(themeFile("gun", "proj", item), source, target, missed);
  }
  if (melee) {
    const file = themeFile(theme, "melee", item) ?? themeFile(theme, "impact", item);
    if (!missed) playAt(file, target, { scale: 1.6 });
    return;
  }
  if (ANIM_THEMES[theme]?.targetOnly) { if (!missed) playAt(themeFile(theme, "impact", item), target, { scale: 1.6 }); return; }
  playBetween(themeFile(theme, "proj", item), source, target, missed);
  if (!missed) setTimeout(() => playAt(themeFile(theme, "impact", item), target, { scale: 1.3 }), 650);
}

function animateAttack(rolls, subject) {
  if (!animOn() || midiActive()) return;
  const activity = subject?.activity ?? subject;
  const item = activity?.item;
  if (!item?.flags?.jjk5e || aaHandles(item) || ownFXOnly(item, activity)) return;
  const source = tokenOf(item.actor);
  const roll = Array.isArray(rolls) ? rolls[0] : rolls;
  if (!source) return;
  for (const target of game.user.targets) {
    const ac = Number(target.actor?.system?.attributes?.ac?.value);
    const missed = !!roll && !roll.isCritical && Number.isFinite(ac) && roll.total < ac;
    animateHit(item, activity, source, target, missed);
  }
}

/** "Only the module's ink effects": jjk-fx.mjs draws technique items, so the JB2A layer stays out of the way. */
const ownFXOnly = (item, activity = null) => {
  // Activities with their own choreography (jjk-fx-choreo.mjs) are drawn by jjk-fx.mjs only.
  try { if (activity && game.modules.get(MODULE_ID)?.api?.fx?.hasChoreo?.(item, activity)) return true; } catch { /* */ }
  return !!item?.flags?.jjk5e?.technique && (() => { try { return game.settings.get(MODULE_ID, "techniqueFX") === "own"; } catch { return false; } })();
};

function animateActivity(activity, targets = null) {
  if (!animOn() || !activity || activity.type === "attack") return;
  targets ??= [...(game.user.targets ?? [])];
  const item = activity.item;
  if (!item?.flags?.jjk5e || aaHandles(item) || ownFXOnly(item, activity)) return;
  const source = tokenOf(item.actor);
  if (!source) return;
  const theme = itemTheme(item, activity);
  const tint = familyTint(item);
  const tmpl = activity.target?.template ?? {};
  const name = baseName(item).toLowerCase();
  const domainActivity = item.flags.jjk5e.domainActivity;
  if (domainActivity ? domainActivity === activity.id : name.startsWith("domain expansion")) return;
  if (activity.type === "summon") return playAt(themeFile("shadow", "summon", item) ?? animPath(ANIM.summon), source, { scale: 2.5 });
  if (/teleport|blink|swap|boogie/.test(name)) return playAt(animPath(ANIM.teleport), source, { scale: 1.5 });
  if (activity.type === "heal") {
    for (const tk of targets.length ? targets : [source]) playAt(themeFile("heal", "impact", item), tk, { scale: 1.5 });
    return;
  }
  if (activity.type === "save" || activity.type === "damage") {
    const size = Number(tmpl.size) || 0;
    const dist = canvas?.scene?.grid?.distance || 5;
    if (tmpl.type === "cone" || tmpl.type === "line") {
      const slot = tmpl.type === "cone" ? "cone" : "line";
      const tgt = targets[0];
      if (tgt) playBetween(themeFile(theme, slot, item) ?? themeFile(theme, "proj", item), source, tgt, false, tint);
    } else if (tmpl.type) {
      const at = activity.range?.units === "self" || !targets.length ? source : targets[0];
      playAt(themeFile(theme, "area", item), at, size ? { gridSize: (size * 2) / dist, tint } : { scale: 3, tint });
    } else if (activity.range?.units && activity.range.units !== "self" && activity.range.units !== "touch") {
      for (const tk of targets) playBetween(themeFile(theme, "proj", item), source, tk, false, tint);
    }
    for (const tk of targets) setTimeout(() => playAt(themeFile(theme, "impact", item), tk, { scale: 1.4, tint }), 600);
    return;
  }
  if (activity.type === "utility" || activity.type === "enchant") {
    if (targets.length && activity.range?.units !== "self") {
      for (const tk of targets) playAt(themeFile(theme, "impact", item), tk, { scale: 1.4, tint });
    } else playAt(themeFile(theme, "buff", item), source, { scale: 1.8, tint });
  }
}

function endDomainAnimation(actor, openingId, sceneId) {
  if (!globalThis.Sequencer?.EffectManager || !actor) return;
  // Include the names used by pre-1.97 saves to clean up legacy persistent effects.
  const names = [`jjk5e-domain-${actor.id}`, `jjk5e-domain-burst-${actor.id}`];
  if (openingId) names.push(`jjk5e-domain-${openingId}`, `jjk5e-domain-burst-${openingId}`, `jjk5e-domain-area-${openingId}`);
  for (const name of names) {
    try { Promise.resolve(Sequencer.EffectManager.endEffects({ name, ...(sceneId && { sceneId }) })).catch(err => reportError("domain animation", err)); }
    catch (err) { reportError("domain animation", err); }
  }
}

function animateBlackFlash(actor) {
  if (!animOn()) return;
  const source = tokenOf(actor);
  const target = [...game.user.targets][0] ?? source;
  playAt(animPath(ANIM.blackFlash), target, { scale: 2.5 });
  playAt(animPath(ANIM.blackFlash2), target, { scale: 2 });
}

/* ---- Midi-QOL integration (optional) ---- */

function midiActive() {
  return !!game.modules.get("midi-qol")?.active;
}

/** Midi 14.7+ hands workflows TokenDocuments (14.8+ always); older builds hand Token placeables. */
function asToken(t) { return t?.object ?? t ?? null; }

/** Distance in scene units between two tokens: Midi's own measure when present, else Foundry's grid. */
function tokenDistance(a, b) {
  a = asToken(a); b = asToken(b);
  if (!a || !b) return NaN;
  const M = globalThis.MidiQOL;
  try {
    if (typeof M?.computeDistance === "function") return M.computeDistance(a, b, { wallsBlock: true });
  } catch { /* fall through to the grid measure */ }
  try {
    const path = canvas.grid.measurePath([a.center, b.center]);
    const size = canvas.scene?.grid?.distance ?? 5;
    // Edge-to-edge for adjacent large tokens: subtract half of each footprint beyond one square.
    const extra = ((Math.max(a.document.width, a.document.height) - 1) + (Math.max(b.document.width, b.document.height) - 1)) / 2 * size;
    return Math.max(0, path.distance - extra);
  } catch { return NaN; }
}

const CURSED_SILENCE_ROLLS = new Set();

async function guardCursedSilence({ workflow, usage } = {}) {
  const activity = workflow?.activity;
  const actor = activity?.actor ?? activity?.item?.actor;
  if (!actor?.isOwner || activity.activation?.type !== "action" || usage?.consume?.action === false) return;
  const silence = actor.effects?.find(effect => liveWard(effect) && baseName(effect) === "Cursed Silence" &&
    effect.flags?.jjk5e?.technique === "Cursed Speech");
  if (!silence || typeof actor.rollSavingThrow !== "function") return;
  if (CURSED_SILENCE_ROLLS.has(actor.uuid)) return false;
  const turn = actionTurn(actor);
  if (turn?.silenced || turn?.full || (game.combat?.started && globalThis.MidiQOL?.hasUsedAction?.(actor))) return false;
  CURSED_SILENCE_ROLLS.add(actor.uuid);
  try {
    const dc = originSaveDC(silence);
    const result = await actor.rollSavingThrow({ ability: "wis", target: dc }, { configure: false });
    const roll = Array.isArray(result) ? result[0] : result;
    if (!Number.isFinite(roll?.total)) return false;
    if (!actor.effects?.some(effect => effect.id === silence.id && liveWard(effect)) || roll.total >= dc) return;
    if (turn && actionTurn(actor) === turn) {
      turn.action = true;
      turn.silenced = true;
      await globalThis.MidiQOL?.setActionUsed?.(actor);
    }
    ui.notifications.warn(t("Reversal.SilencedAction"));
    return false;
  } finally {
    CURSED_SILENCE_ROLLS.delete(actor.uuid);
  }
}

const FLEXIBLE_UNARMED_IDS = new Set([
  "fqJLFhg38ukeM9oC", // Heavenly Restriction
  "TPa1n9yd5ZwYxzSy", // Scout
  "PWobZpIXP8JCnYX7" // Shikigami User
]);

function carryUnarmedAttackAbility(workflow, activity, damageConfig) {
  if (!damageConfig || !FLEXIBLE_UNARMED_IDS.has(activity?.id) || !activity.item?.flags?.jjk5e ||
      activity.item.system?.type?.value !== "natural" || activity.attack?.type?.classification !== "unarmed") return;
  const ability = workflow?.attackRoll?.options?.ability;
  // Native chat cards pass the prior attack's ability. Midi can start damage in a separate workflow step.
  if (ability === "str" || ability === "dex") damageConfig.ability ??= ability;
}

function registerMidiHooks() {
  if (!midiActive()) return;
  registerMidiCEBridge();
  Hooks.on("midi-qol.preDamageRoll", carryUnarmedAttackAbility);
  Hooks.on("midi-qol.preItemRollV2", guardCursedSilence);
  Hooks.on("midi-qol.preAttackRoll", workflow => {
    if(!midiCEGuard(workflow)) return false;
    const actor = workflow.actor;
    if ((workflow?.activity?.item?.flags?.jjk5e?.attackAdvantage ?? []).includes(workflow?.activity?.id)) workflow.advantage = true;
    if (actor?.getFlag?.(MODULE_ID, "applauseAdvantage")) {
      workflow.advantage = true;
      if (actor.isOwner) actor.unsetFlag(MODULE_ID, "applauseAdvantage").catch((err) => reportError("round of applause", err));
    }
    const attack = workflow.activity?.attack?.type?.value;
    if (attack !== "melee" || workflow.targets?.size !== 1 || !actor?.items.some(item =>
      item.flags?.jjk5e?.technique === "Clone" && baseName(item) === "Twice the Fun")) return;
    const target = asToken([...workflow.targets][0]);
    const adjacent = (canvas?.tokens?.placeables ?? []).some(token => {
      if (token.document.flags?.jjk5e?.cloneOrigin !== actor.uuid || token.actor?.system.attributes.hp.value <= 0) return false;
      const distance = tokenDistance(token, target);
      return Number.isFinite(distance) && distance >= 0 && distance <= 5;
    });
    if (adjacent) workflow.advantage = true;
  });
  // Domain sure-hit: every target of an innate-technique attack is hit.
  const sureHit = (workflow, target) => {
    if (!(workflow && setting("domainSureHit") && domainOpen(workflow.actor)
      && workflow.item?.flags?.jjk5e?.technique && !sureHitBlocked(workflow.actor))) return false;
    const state = getDomain(workflow.actor);
    if (domainWard(target)) return false;
    return !!state && !!target && insideDomain(state, target);
  };
  // Midi decides each target's hit here (after cover, AC bonuses and reactions).
  Hooks.on("midi-qol.premades.checkHitTarget", (hitCheck) => {
    try {
      if (!midiCEGuard(hitCheck?.workflow)||!sureHit(hitCheck?.workflow, hitCheck?.target ?? hitCheck?.token)) return;
      hitCheck.isHit = true;
      if ("isHitEC" in hitCheck) hitCheck.isHitEC = true;
    } catch (err) { console.error(`${MODULE_ID} | midi sure-hit`, err); }
  });
  // Older Midi builds without that hook: force the hit list afterwards.
  Hooks.on("midi-qol.hitsChecked", (workflow) => {
    try {
      if (!workflow||!midiCEGuard(workflow)) return;
      excludeDomainWardedTargets(workflow);
      const eligible = [...(workflow.targets ?? [])].filter((t) => sureHit(workflow, t));
      if (eligible.length) workflow.hitTargets = new Set([...(workflow.hitTargets ?? []), ...eligible]);
    }
    catch (err) { console.error(`${MODULE_ID} | midi sure-hit`, err); }
  });
  // Domain sure-hit: targets automatically fail the saving throws of your innate technique.
  Hooks.on("midi-qol.postCheckSaves", (workflow) => {
    try {
      const item = workflow?.item;
      if (!midiCEGuard(workflow)||!setting("domainSureHit") || !domainOpen(workflow?.actor) || !item?.flags?.jjk5e?.technique || sureHitBlocked(workflow?.actor)) return;
      excludeDomainWardedTargets(workflow);
      const all = new Set([...(workflow.saves ?? []), ...(workflow.failedSaves ?? [])]);
      const forced = [...all].filter((token) => sureHit(workflow, token));
      workflow.failedSaves = new Set([...(workflow.failedSaves ?? []), ...forced]);
      workflow.saves = new Set([...(workflow.saves ?? [])].filter((token) => !forced.includes(token)));
    } catch (err) { console.error(`${MODULE_ID} | midi sure-hit saves`, err); }
  });
  // Animations with Midi's real hit list.
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    if (!workflow?.aborted && !workflow?.damageOnly) {
      // Keep geometry available to animations and let Midi's own cleanup run first if enabled.
      const uuids = workflow?.templateUuids?.length ? workflow.templateUuids : [workflow?.templateUuid];
      scheduleInstantAreaCleanup(workflow?.activity, uuids, 6000, workflow?.itemCardUuid);
    }
    try {
      if (!animOn()||!midiCEGuard(workflow)) return;
      const item = workflow?.item;
      const activity = workflow?.activity;
      if (!item?.flags?.jjk5e || aaHandles(item) || activity?.type !== "attack" || ownFXOnly(item, activity)) return;
      const source = workflow.token ?? tokenOf(item.actor);
      for (const target of workflow.targets ?? []) animateHit(item, activity, asToken(source), asToken(target), !workflow.hitTargets?.has(target));
    } catch (err) { console.error(`${MODULE_ID} | midi animation`, err); }
  });
}

/* ---- Level up from the XP bar ---- */

async function levelUp(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  const classes = actor.items.filter((i) => i.type === "class");
  if (!classes.length) return ui.notifications.warn(t("LevelUp.NoClass"));
  if ((Number(actor.system.details?.level) || 0) >= 20) return ui.notifications.warn(t("LevelUp.Max"));
  let cls = classes[0];
  if (classes.length > 1) {
    const options = classes.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.system.levels})</option>`).join("");
    const id = await promptField(t("LevelUp.Title"), `<p>${t("LevelUp.Which")}</p><select name="cls" style="width:100%">${options}</select>`, "cls");
    if (!id) return;
    cls = actor.items.get(id);
  }
  if (!cls || cls.type !== "class" || !actor.isOwner || characterLevel(actor) >= 20) return false;
  const AM = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
  if (!AM || game.settings.get("dnd5e", "disableAdvancements")) {
    ui.notifications.warn(t("LevelUp.NeedAdvancements"));
    return false;
  }
  const manager = AM.forLevelChange(actor, cls.id, 1);
  if (manager.steps.length) return manager.render({ force: true });
  // A genuinely empty native advancement flow may use the normal level update.
  await cls.update({ "system.levels": cls.system.levels + 1 });
  await dedupeMulticlass(actor);
  await syncTechnique(actor);
  await applyScaling(actor);
  return true;
}

/**
 * Level down: dnd5e's own advancement manager removes one class level and undoes what that level granted (HP, features,
 * choices). A class at its last level cannot go down here (that would delete the class). Experience above the new level's
 * cap is lowered to that level's start, so the level-up button does not reappear at once.
 */
const LEVEL_DOWN_PENDING = new Map();
async function levelDown(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  const classes = actor.items.filter((i) => i.type === "class" && (Number(i.system.levels) || 0) > 1);
  if (!actor.items.some((i) => i.type === "class")) return ui.notifications.warn(t("LevelUp.NoClass"));
  if (!classes.length) return ui.notifications.warn(t("LevelDown.Min"));
  let cls = classes[0];
  if (classes.length > 1) {
    const options = classes.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.system.levels})</option>`).join("");
    const id = await promptField(t("LevelDown.Title"), `<p>${t("LevelDown.Which")}</p><select name="cls" style="width:100%">${options}</select>`, "cls");
    if (!id) return false;
    cls = actor.items.get(id);
  }
  if (!cls || cls.type !== "class" || (Number(cls.system.levels) || 0) <= 1) return false;
  const AM = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
  if (!AM || game.settings.get("dnd5e", "disableAdvancements")) {
    ui.notifications.warn(t("LevelDown.NeedAdvancements"));
    return false;
  }
  const ok = await confirmDialog(t("LevelDown.Title"), `<p>${t("LevelDown.Confirm", { name: esc(actor.name), cls: esc(cls.name),
    from: cls.system.levels, to: cls.system.levels - 1 })}</p>`);
  if (!ok) return false;
  const manager = AM.forLevelChange(actor, cls.id, -1);
  // XP is lowered only once dnd5e finishes the change (closing the manager cancels everything).
  if (manager.steps.length) { LEVEL_DOWN_PENDING.set(actor.uuid, characterLevel(actor) - 1); return manager.render({ force: true }); }
  await cls.update({ "system.levels": cls.system.levels - 1 });
  await lowerExperience(actor, characterLevel(actor));
  await dedupeMulticlass(actor);
  await syncTechnique(actor);
  await applyScaling(actor);
  return true;
}
/** Experience above the cap of `level` goes down to the start of that level (dnd5e's XP table). */
async function lowerExperience(actor, level) {
  const table = CONFIG.DND5E?.CHARACTER_EXP_LEVELS;
  const xp = Number(actor.system.details?.xp?.value);
  if (!Array.isArray(table) || !Number.isFinite(xp) || level < 1) return;
  const start = Number(table[level - 1]) || 0, cap = Number(table[level]);
  if (Number.isFinite(cap) && xp >= cap) await actor.update({ "system.details.xp.value": start });
}

function addLevelUpButton(app, element) {
  const actor = app?.actor ?? app?.document;
  if (!setting("levelUpButton") || actor?.type !== "character" || !actor.isOwner) return;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  const xp = actor.system.details?.xp;
  const lvl = Number(actor.system.details?.level) || 0;
  root?.querySelector?.(".jjk5e-levelup")?.remove();
  if (!xp || !(Number(xp.max) > 0) || Number(xp.value) < Number(xp.max) || lvl >= 20 || lvl < 1) return;
  const bar = root?.querySelector?.(".xp-bar, .experience, .xp");
  if (!bar) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "jjk5e-levelup";
  btn.innerHTML = `<i class="fas fa-angles-up"></i> ${t("LevelUp.Button")}`;
  btn.addEventListener("click", (ev) => { ev.preventDefault(); ev.stopPropagation(); levelUp(actor); });
  bar.after(btn);
}

/* ---- Summons for players without token-creation rights ---- */

async function summonFallback(activity) {
  if (activity?.type !== "summon" || activity.canSummon) return;
  const info = activity.item?.flags?.jjk5e?.summons?.[activity.id];
  const profile = activity.profiles?.[0];
  const name = info?.name ?? profile?.name;
  if (!name) return;
  const actor = activity.actor;
  const rollData = activity.getRollData?.() ?? actor.getRollData();
  const evalF = async (f) => (f ? (await new Roll(String(f), rollData).evaluate()).total : 0);
  const src = (profile?.uuid && fromUuidSync?.(profile.uuid)) || game.actors.find((a) => a.name === name);
  const base = src?.system?.attributes ?? {};
  const stats = {
    hp: (Number(base.hp?.max) || 0) + (await evalF(activity.bonuses?.hp)),
    ac: (Number(base.ac?.flat ?? base.ac?.value) || 10) + (await evalF(activity.bonuses?.ac))
  };
  return viaGM("summon", { actorUuid: actor.uuid, name: src?.name ?? name, sourceUuid: src?.uuid ?? null,
    count: Number(info?.count ?? profile?.count) || 1, userId: game.user.id, sceneId: canvas?.scene?.id, stats,
    itemUuid: activity.item?.uuid ?? null, activityId: activity.id });
}

Hooks.once("init", () => {
  const reg = (key, type, def, extra = {}) => game.settings.register(MODULE_ID, key, {
    name: `JJK5E.Settings.${key}.Name`, hint: `JJK5E.Settings.${key}.Hint`,
    scope: "world", config: true, type, default: def, ...extra
  });
  // Innate technique abilities are spells cast with the "Innate Technique" method (no slots; they spend CE).
  if (CONFIG.DND5E?.spellcasting && !CONFIG.DND5E.spellcasting.technique) {
    CONFIG.DND5E.spellcasting.technique = { label: "JJK5E.Spell.Method", order: -25 };
  }
  if (CONFIG.DND5E?.spellSchools) {
    CONFIG.DND5E.spellSchools.jjk = { label: "JJK5E.Spell.School", icon: `modules/${MODULE_ID}/icons/ce.svg`,
      fullKey: "cursedtechnique" };
  }
  const featSubs = CONFIG.DND5E?.featureTypes?.feat?.subtypes;
  if (featSubs) {
    for (const k of ["Physical", "CursedEnergy", "Barrier", "RCT", "Skill", "Technique", "Pact", "Boon", "Trait", "CursedTechnique"]) {
      featSubs[`jjk${k}`] = `JJK5E.FeatType.${k}`;
    }
  }
  reg("pointBuyBudget", Number, 27);
  reg("pointBuyMin", Number, 10);
  reg("pointBuyMax", Number, 18);
  reg("pointBuyDoubleFrom", Number, 14);
  reg("pointBuyCosts", String, "10:0, 11:1, 12:2, 13:3, 14:5, 15:7, 16:10, 17:13, 18:17");
  reg("asiFeatPicker", Boolean, true);
  reg("animations", Boolean, true, { scope: "client" });
  reg("animFamilyTint", Boolean, true, { scope: "client" });
  reg("animOverrides", String, "");
  reg("levelUpButton", Boolean, true, { scope: "client" });
  reg("enableSummoning", Boolean, true);
  // 2.22: binding vows made by players wait for the GM; the approvals live where only GMs can write.
  reg("vowApproval", Boolean, false, { onChange: (on) => { if (on) seedVowLedger().catch((err) => reportError("vow ledger", err)); } });
  game.settings.register(MODULE_ID, "vowLedger", { scope: "world", config: false, type: Object, default: {} });
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, { pointBuy, pointCost, ANIM, ANIM_THEMES, itemTheme, levelUp, levelDown });
});

Hooks.once("ready", () => {
  if (game.system.id !== "dnd5e") return;
  Hooks.on("createItem", (item, options, userId) => {
    if (userId === game.user.id && item.flags?.jjk5e?.techniqueRoot) {
      return onTechniqueRootCreated(item).catch(err => reportError("innate technique", err));
    }
  });
  Hooks.on("deleteItem", (item, options, userId) => {
    if (userId === game.user.id && item.flags?.jjk5e?.techniqueRoot) onTechniqueRootDeleted(item);
  });
  Hooks.on("renderAbilityScoreImprovementFlow", (app, element) => { injectASIFeats(app, element); });
  Hooks.on("dnd5e.rollAttackV2", (rolls, data) => animateAttack(rolls, data?.subject));
  Hooks.on("dnd5e.postUseActivity", (activity,usageConfig,results) => {
    if(!cePostOnce(activity,usageConfig,"animationSummon",results?.message)) return false;
    animateActivity(activity); summonFallback(activity);
  });
  Hooks.on("renderCharacterActorSheet", (app, element) => addLevelUpButton(app, element));
  Hooks.on("renderActorSheetV2", (app, element) => addLevelUpButton(app, element));
  Hooks.on("updateActor", (actor, changes) => {
    if (foundry.utils.hasProperty(changes, "system.details.xp")) for (const app of foundry.applications.instances?.values?.() ?? []) {
      if (app.document === actor && app.rendered) addLevelUpButton(app, app.element);
    }
  });
  installCEAdapters();
  if (ceAuthorityEnabled() && !CE_ADAPTER_TARGETS.size && isActiveGM()) ui.notifications.warn(t("Notify.CEAdapterMissing"), { permanent: true });
  registerMidiHooks();
  Object.assign(game.modules.get(MODULE_ID).api??{}, {ceDiagnostics,reconcileCE,integrationReport,recoverCEWorld,createBarrierMarker,attackSelectedBarrier,absorbSimpleDomain,simpleDomainAt,claimFallingBlossomOffense,amplificationOutcome});
  Hooks.on("updateToken",(token,changes)=>endMovedSimpleDomain(token,changes).catch(err=>reportError("Simple Domain movement",err)));
  Hooks.on("userConnected",()=>recoverCEWorld().catch(err=>reportError("CE recovery",err)));
  Hooks.on("updateWorldTime",()=>recoverCEWorld().catch(err=>reportError("CE recovery",err)));
  setInterval(()=>recoverCEWorld({ all: false }).catch(err=>reportError("CE recovery",err)),30000);
  recoverCEWorld().catch(err=>reportError("CE recovery",err));
  if (isActiveGM()) sweepDomainLeftovers().catch((err) => reportError("domain cleanup", err));
  if (isActiveGM()) for (const actor of game.actors ?? []) if (refinementOf(actor) >= 200) syncDomainActivation(actor).catch((err) => reportError("domain activation", err));
  if (game.user.isGM && setting("enableSummoning") && game.settings.settings?.has?.("dnd5e.allowSummoning")
    && !game.settings.get("dnd5e", "allowSummoning")) game.settings.set("dnd5e", "allowSummoning", true);
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    // The flag is { activityUuid } (true on older worlds): both mean a Black Flash just landed.
    const bf = foundry.utils.getProperty(changes, `flags.${MODULE_ID}.pendingBlackFlash`);
    if (userId === game.user.id && (bf === true || (bf && typeof bf === "object"))) animateBlackFlash(actor);
  });
  // Only edits inside the feats compendium change the picker; actor items (CE spends…) do not.
  for (const event of ["createItem", "updateItem", "deleteItem"]) {
    Hooks.on(event, (item) => {
      if (item.parent || ![`${MODULE_ID}.jjk5e-feats`, "world.jjk5e-feats"].includes(item.pack)) return;
      featDocsCache.delete(game.packs.get(item.pack));
    });
  }
  Hooks.on("createActiveEffect", (effect) => {
    if (!isActiveGM() || !(effect.flags?.jjk5e?.burnout || effect.flags?.jjk5e?.kind === "burnout")) return;
    const actor = effect.parent;
    if (actor?.documentName === "Actor") return queueDomainWork(() => applyBurnoutConsequences(actor, effect.flags?.jjk5e?.burnoutSceneId)).catch((err) => reportError("burnout", err));
  });
  Hooks.on("deleteActiveEffect", (effect) => {
    if (!isActiveGM() || !(effect.flags?.jjk5e?.burnout || effect.flags?.jjk5e?.kind === "burnout")) return;
    const actor=effect.parent;
    if(actor?.documentName==="Actor") return queueDomainWork(async()=>{
      if(inBurnout(actor)) return;
      await burnoutExhaustion(actor,-1);
      await clearBurnoutSummons(actor, effect.flags?.jjk5e?.burnoutSceneId);
    });
  });
});

/* ---- Error reporter: shows JJK 5e errors as notifications so they can be reported without the console ---- */

function reportJJKError(err) {
  const stack = String(err?.stack ?? "");
  if (!stack.includes(`modules/${MODULE_ID}/`)) return;
  console.error(`${MODULE_ID} |`, err);
  ui.notifications?.error(`JJK 5e: ${err?.message ?? err}`, { permanent: true });
}
globalThis.window?.addEventListener?.("error", (ev) => reportJJKError(ev.error));
globalThis.window?.addEventListener?.("unhandledrejection", (ev) => reportJJKError(ev.reason));

/* ---- Compact JJK menu (one button in the Token scene controls) ---- */

const MENU_ACTIONS = [
  ["panel", "fa-solid fa-yin-yang", "SceneTools.Panel", (a) => openPanel(a)],
  ["spend", "fa-solid fa-bolt", "SceneTools.Spend", (a) => promptCE("spend", a)],
  ["regain", "fa-solid fa-battery-full", "SceneTools.Regain", (a) => promptCE("regain", a)],
  ["technique", "fa-solid fa-hand-sparkles", "SceneTools.Technique", (a) => chooseTechnique(a)],
  ["ceAbility", "fa-solid fa-brain", "SceneTools.CEAbility", (a) => chooseCEAbility(a)],
  ["negEmotion", "fa-solid fa-face-angry", "SceneTools.NegEmotion", (a) => negativeEmotion(a)],
  ["shortRest", "fa-solid fa-bed", "SceneTools.ShortRest", (a) => shortRestCE(a)],
  ["maxOutput", "fa-solid fa-burst", "SceneTools.MaxOutput", (a) => maximumOutput(a, true)],
  ["limb", "fa-solid fa-bone", "SceneTools.Limb", (a) => rollLimb(a)],
  ["pointBuy", "fa-solid fa-dice-d20", "SceneTools.PointBuy", (a) => pointBuy(a)],
  ["levelUp", "fa-solid fa-angles-up", "SceneTools.LevelUp", (a) => levelUp(a)],
  ["levelDown", "fa-solid fa-angles-down", "SceneTools.LevelDown", (a) => levelDown(a)],
  ["levelTo", "fa-solid fa-stairs", "Tools.LevelTo", (a) => levelToTarget(a)],
  ["review", "fa-solid fa-clipboard-check", "Tools.Review", (a) => reviewActor(a)],
  ["undo", "fa-solid fa-rotate-left", "Tools.Undo", (a) => undoMenu(a)],
  ["cleanup", "fa-solid fa-broom", "Cleanup.Title", (a) => clearTechniqueEffects(a)],
  ["updateAll", "fa-solid fa-arrows-rotate", "Update.AllActors", () => updateAllAutomation(), true, true],
  ["selfTest", "fa-solid fa-vial-circle-check", "Tools.SelfTest", () => game.modules.get(MODULE_ID)?.api?.selfTest?.(), true, true],
  ["reference", "fa-solid fa-book-open", "Tools.Reference", () => openReference(), false, true],
  ["groupRest", "fa-solid fa-campground", "Tools.GroupRest", () => groupRest(), true, true],
  ["gmTable", "fa-solid fa-table-list", "Tools.GMTable", () => openGMTable(), true, true],
  ["sorcererBuild", "fa-solid fa-user-ninja", "Tools.SorcererBuild", () => createSorcererBuild(), true, true],
  ["import", "fa-solid fa-file-import", "SceneTools.Import", () => promptImport(true), true]
];

/** Characters the user can act for: controlled tokens first, then their character, then owned characters. */
function menuActors() {
  const list = [];
  const add = (a) => { if (a?.isOwner && !list.includes(a)) list.push(a); };
  canvas?.tokens?.controlled?.forEach((tk) => add(tk.actor));
  add(game.user.character);
  game.actors?.filter((a) => a.type === "character").forEach(add);
  return list;
}

let JJKMenuApp = null;
function makeMenuClass() {
  const Base = foundry.applications.api.ApplicationV2;
  return class JJKMenu extends Base {
    static DEFAULT_OPTIONS = {
      id: "jjk5e-menu",
      classes: ["jjk5e-ui", "jjk5e-menu"],
      window: { resizable: true, title: "JJK 5e", icon: "fas fa-yin-yang", minimizable: true },
      position: { width: 250, height: "auto", left: 110, top: 80 },
      actions: { run: JJKMenu.#run }
    };

    async _renderHTML() {
      const actors = menuActors();
      const keep = this.actorId && actors.some((a) => a.id === this.actorId) ? this.actorId : actors[0]?.id;
      this.actorId = keep;
      const opts = actors.map((a) => `<option value="${a.id}" ${a.id === keep ? "selected" : ""}>${esc(a.name)}</option>`).join("");
      const btns = MENU_ACTIONS.filter(([, , , , gm]) => !gm || game.user.isGM)
        .map(([key, icon, label]) => `<button type="button" data-action="run" data-key="${key}" title="${esc(t(label))}">`
          + `<i class="${icon}"></i><span>${esc(t(label).replace(/^JJK:\s*/, ""))}</span></button>`).join("");
      return `<div class="jjk-menu-actor">${actors.length
        ? `<select name="actor">${opts}</select>` : `<em>${t("Notify.NoActor")}</em>`}</div>
        <div class="jjk-menu-grid">${btns}</div>`;
    }

    _replaceHTML(result, content) {
      content.innerHTML = result;
      content.querySelector("select[name=actor]")?.addEventListener("change", (ev) => { this.actorId = ev.target.value; });
    }

    static async #run(event, target) {
      const entry = MENU_ACTIONS.find(([key]) => key === target.dataset.key);
      if (!entry) return;
      const actor = game.actors.get(this.element.querySelector("select[name=actor]")?.value ?? this.actorId) ?? null;
      if (!actor && entry[0] !== "import" && !entry[5]) return ui.notifications.warn(t("Notify.NoActor"));
      try { await entry[3](actor); } catch (err) {
        console.error(`${MODULE_ID} |`, err);
        ui.notifications.error(`JJK 5e: ${err.message ?? err}`);
      }
    }
  };
}

function toggleMenu() {
  JJKMenuApp ??= new (makeMenuClass())();
  if (JJKMenuApp.rendered) return JJKMenuApp.close();
  return JJKMenuApp.render({ force: true });
}

Hooks.on("getSceneControlButtons", (controls) => {
  if (game.system?.id !== "dnd5e" || !game.settings.settings.has(`${MODULE_ID}.sceneTools`) || !setting("sceneTools")) return;
  const tokens = controls?.tokens;
  if (!tokens?.tools) return;
  tokens.tools.jjk5eMenu = {
    name: "jjk5eMenu", icon: "fa-solid fa-yin-yang", title: "JJK5E.SceneTools.Menu",
    order: Object.keys(tokens.tools).length, button: true, visible: true,
    onChange: () => toggleMenu()
  };
});

Hooks.on("controlToken", () => { if (JJKMenuApp?.rendered) JJKMenuApp.render(); });

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "sceneTools", {
    name: "JJK5E.Settings.sceneTools.Name", hint: "JJK5E.Settings.sceneTools.Hint",
    scope: "client", config: true, type: Boolean, default: true,
    onChange: () => ui.controls?.render?.({ reset: true })
  });
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, { toggleMenu, fxData, fxChanges });
});

/* ============================================================================================ */
/*  v1.11 — Binding vows, sorcerer career (grade, missions, reputation), sheet strip, hotbar    */
/* ============================================================================================ */

const isES = () => String(game.i18n?.lang ?? "en").startsWith("es");
const L = (o) => (typeof o === "string" ? o : (isES() ? o.es : o.en) ?? o.en);
const sgn = (v) => (Number(v) >= 0 ? `+${Number(v)}` : `${Number(v)}`);
const newId = () => (foundry.utils?.randomID?.() ?? Math.random().toString(36).slice(2, 18));
const fmtMoney = (n) => `$${Number(n).toLocaleString("en-US")}`;
const ownedChars = () => (game.actors?.filter?.((a) => a.type === "character") ?? []);

/* ---- Binding vows -------------------------------------------------------------------------- */

const VOW_TERMS = {
  atk: { label: { en: "Attack rolls (all)", es: "Tiradas de ataque (todas)" },
    changes: (v) => ["mwak", "rwak", "msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.attack`, mode: 2, value: sgn(v) })) },
  techAtk: { label: { en: "Technique attack rolls", es: "Ataques de técnica" },
    changes: (v) => ["msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.attack`, mode: 2, value: sgn(v) })) },
  dmg: { label: { en: "Damage (all)", es: "Daño (todo)" },
    changes: (v) => ["mwak", "rwak", "msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.damage`, mode: 2, value: sgn(v) })) },
  techDmg: { label: { en: "Technique damage", es: "Daño de técnica" },
    changes: (v) => ["msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.damage`, mode: 2, value: sgn(v) })) },
  dc: { label: { en: "Technique save DC", es: "CD de salvación de técnica" },
    changes: (v) => [{ key: "system.bonuses.spell.dc", mode: 2, value: String(Number(v)) }] },
  ac: { label: { en: "Armor Class", es: "Clase de Armadura" },
    changes: (v) => [{ key: "system.attributes.ac.bonus", mode: 2, value: sgn(v) }] },
  speed: { label: { en: "Walking speed (ft)", es: "Velocidad caminando (pies)" },
    changes: (v) => [{ key: "system.attributes.movement.walk", mode: 2, value: String(Number(v)) }] },
  save: { label: { en: "Saving throws", es: "Tiradas de salvación" },
    changes: (v) => [{ key: "system.bonuses.abilities.save", mode: 2, value: sgn(v) }] },
  check: { label: { en: "Ability checks", es: "Pruebas de característica" },
    changes: (v) => [{ key: "system.bonuses.abilities.check", mode: 2, value: sgn(v) }] },
  ceCost: { label: { en: "CE cost per paid activity", es: "Coste de EM por actividad de pago" }, changes: () => [] },
  ceMax: { label: { en: "Maximum CE", es: "EM máxima" }, changes: () => [] },
  // Barrier terms: the barrier engine applies them to the owner's active barriers and removes them when the vow ends.
  barrierHp: { label: { en: "Barrier hit points", es: "PG de barrera" }, changes: () => [] },
  barrierAc: { label: { en: "Barrier AC", es: "CA de barrera" }, changes: () => [] },
  barrierRadius: { label: { en: "Barrier radius (ft)", es: "Radio de barrera (pies)" }, changes: () => [] },
  barrierMinutes: { label: { en: "Barrier duration (min)", es: "Duración de barrera (min)" }, changes: () => [] }
};

const VOW_PRESETS = {
  custom: { name: { en: "Custom vow", es: "Voto personalizado" }, kind: "personal", terms: [] },
  overtime: { name: { en: "Overtime", es: "Horas extra" }, kind: "personal", lock: "week",
    restriction: { en: "9:00–17:00: maximum CE reduced by your CE modifier, technique damage die one step lower.",
      es: "De 9:00 a 17:00: EM máxima reducida en tu modificador de EM y dado de daño de técnica un nivel menor." },
    benefit: { en: "After hours: temporary CE = 2 × CE modifier and technique damage die two steps higher, for proficiency-bonus hours.",
      es: "Fuera de horario: EM temporal = 2 × mod. de EM y dado de daño de técnica dos niveles mayor durante tantas horas como tu bonificador por competencia." } },
  reveal: { name: { en: "Revealing One's Hand", es: "Revelar la propia mano" }, kind: "personal", endsOn: "combat",
    terms: [{ type: "techAtk", value: 3 }, { type: "techDmg", value: 3 }],
    restriction: { en: "You explain your technique to a creature that understands you (once per creature).",
      es: "Explicas tu técnica a una criatura que te entienda (una vez por criatura)." },
    benefit: { en: "+3 to attack and damage rolls with the revealed technique until combat ends, plus a GM bonus.",
      es: "+3 al ataque y al daño con la técnica revelada hasta el final del combate, más un bonificador del GM." } },
  mind: { name: { en: "Mind Over Matter", es: "La mente sobre la materia" }, kind: "personal",
    terms: [{ type: "ceMax", value: 5 }],
    restriction: { en: "You give up the use of one limb (no prosthetics).", es: "Renuncias al uso de una extremidad (sin prótesis)." },
    benefit: { en: "+5 maximum CE per limb given up.", es: "+5 a la EM máxima por cada extremidad." } },
  immediate: { name: { en: "Immediate Activation", es: "Activación inmediata" }, kind: "personal",
    restriction: { en: "The technique's action cost rises one step permanently and gains an extra requirement.",
      es: "El coste de acción de la técnica sube un nivel para siempre y gana un requisito adicional." },
    benefit: { en: "Use the technique now as a reaction or free action, ignoring every requirement except CE.",
      es: "Usas la técnica ya como reacción o acción gratuita, ignorando todos los requisitos salvo la EM." } },
  favorite: { name: { en: "Favorite Enemy", es: "Enemigo predilecto" }, kind: "personal",
    restriction: { en: "Other creatures add their proficiency bonus to saves against your techniques; your attacks against them have disadvantage.",
      es: "Las demás criaturas suman su bonificador por competencia a las salvaciones contra tus técnicas y tus ataques contra ellas tienen desventaja." },
    benefit: { en: "Against the chosen creature: advantage on technique attacks, or its saves are reduced by your proficiency bonus.",
      es: "Contra la criatura elegida: ventaja en los ataques de técnica, o sus salvaciones se reducen en tu bonificador por competencia." } },
  master: { name: { en: "Master and Servant", es: "Amo y sirviente" }, kind: "mutual",
    restriction: { en: "The servant's CE, technique range or damage dice are reduced, or they cannot use barriers, until the master releases them.",
      es: "La EM, el alcance o los dados de daño de técnica del sirviente se reducen, o no puede usar barreras, hasta que el amo lo libere." },
    benefit: { en: "When released: the reduced value doubles for rounds equal to the master's proficiency bonus (once per long rest).",
      es: "Al liberarlo: el valor reducido se duplica durante tantas rondas como el bonificador por competencia del amo (una vez por descanso largo)." } },
  taming: { name: { en: "Taming", es: "Domar" }, kind: "mutual",
    // V.6: the vow breaks if you attack or harm the tamed curse — the module flags it for the GM, it never punishes alone.
    watch: [{ when: "damageDealt", if: { cmp: ["target.uuid", "==", "$partner"] }, then: "alert" }],
    restriction: { en: "The vow breaks if you attack or harm the tamed curse.", es: "El voto se rompe si atacas o dañas a la maldición domada." },
    benefit: { en: "Command the tamed cursed spirit as a bonus action.", es: "Das órdenes al espíritu maldito domado como acción adicional." } }
};

const MISFORTUNES = [
  { en: "Death.", es: "Muerte." },
  { en: "You lose a limb.", es: "Pierdes una extremidad." },
  { en: "You lose a sense", es: "Pierdes un sentido" },
  { en: "Your ability scores are reduced by 2.", es: "Tus puntuaciones de característica se reducen en 2." },
  { en: "You cannot use Cursed Energy for 8d4 days.", es: "No puedes usar Energía Maldita durante 8d4 días." },
  { en: "Your Innate Technique is confiscated for 6d4 days.", es: "Te confiscan tu Técnica Innata durante 6d4 días." }
];
const SENSES = [{ en: "touch", es: "tacto" }, { en: "taste", es: "gusto" }, { en: "smell", es: "olfato" }, { en: "sight", es: "vista" }];

/* ---- Advanced Binding Vow Engine (core in scripts/jjk5e-vow-engine.mjs) ----
 * Vows stay in flags.jjk5e.vows (schema v2, migrated on read). With the GM-approval setting on, a vow made by a
 * player starts "pending"; the GM's approval is recorded in a world setting only GMs can write (vowLedger), keyed
 * by a fingerprint of the vow's mechanics. A vow edited after approval (or forged active in the flag) is not live:
 * its effects stay off until the GM approves it again. Pre-2.22 vows keep working (they never required approval). */
// Keyed by vow id + fingerprint: the same vow on a token copy or an imported actor stays approved, and a mutual
// vow's two copies (different partner) have their own entries. With the setting on, EVERY vow needs an entry —
// a player cannot skip approval by editing a marker in their own flag. Vows that existed when the setting was
// turned on are recorded once by the GM (seedVowLedger).
const vowLedgerKey = (vow) => `${vow?.id ?? "?"}:${vowFingerprint(vow)}`;
function vowApproved(actor, vow) {
  if (!setting("vowApproval")) return true;
  return !!(setting("vowLedger") ?? {})[vowLedgerKey(vow)];
}
const getVows = actor => {
  const vows = actor?.getFlag?.(MODULE_ID, "vows");
  if (!Array.isArray(vows)) return [];
  return vows.map((raw) => {
    const v = normalizeVow(foundry.utils.deepClone(raw));
    // Derived: only an approved active vow counts as active anywhere in the module.
    if (v.active && !vowApproved(actor, v)) { v.active = false; v.unapproved = true; }
    return v;
  });
};
async function writeVowLedger(actor, vow, approve = true) {
  if (!game.user.isGM || !vow?.id) return false;
  const ledger = foundry.utils.deepClone(setting("vowLedger") ?? {});
  if (approve) ledger[vowLedgerKey(normalizeVow(vow))] = { by: game.user.id, at: Date.now() };
  else for (const k of Object.keys(ledger)) if (k.startsWith(`${vow.id}:`)) delete ledger[k];
  await game.settings.set(MODULE_ID, "vowLedger", ledger);
  return true;
}
/** GM, once, when approval is switched on: the vows that already exist keep working. */
async function seedVowLedger() {
  if (!isActiveGM() || !setting("vowApproval")) return 0;
  const ledger = foundry.utils.deepClone(setting("vowLedger") ?? {});
  if (ledger.__seeded) return 0;
  let n = 0;
  for (const actor of vowActors()) for (const raw of actor.getFlag(MODULE_ID, "vows") ?? []) {
    const v = normalizeVow(raw);
    if (["active", "suspended"].includes(v.state) && !v.requiresApproval) { ledger[vowLedgerKey(v)] = { by: game.user.id, at: Date.now(), seeded: true }; n++; }
  }
  ledger.__seeded = Date.now();
  await game.settings.set(MODULE_ID, "vowLedger", ledger);
  for (const actor of vowActors()) if (actor.isOwner) await syncVowEffects(actor);
  return n;
}
// Pact Maker: twice the proficiency bonus.
const vowLimit = (actor) => (Number(actor?.system?.attributes?.prof) || 2)
  * Math.max(1, ...(actor?.items ?? []).map((i) => Number(i.flags?.jjk5e?.vowLimitMultiplier) || 1));

function vowChanges(vow) {
  return (vow.terms ?? []).flatMap((term) => VOW_TERMS[term.type]?.changes(term.value) ?? []);
}

async function saveVows(actor, vows) {
  // Store the state, never the derived flags.
  const clean = vows.map((v) => { const n = normalizeVow(v); delete n.unapproved; return n; });
  await actor.setFlag(MODULE_ID, "vows", clean);
  vows = getVows(actor);
  await syncVowEffects(actor, vows);
  refreshVowApps(actor);
}

/** One Active Effect per vow; CE max goes onto the CE pool's formula. */
async function syncVowEffects(actor, vows = getVows(actor)) {
  const effects = [...(actor.effects ?? [])].filter((e) => e.flags?.jjk5e?.vow);
  // Effects belong to vows that are not finished; finished vows (broken, fulfilled, expired, revoked) lose them.
  const kept = vows.filter((v) => !VOW_FINAL.has(v.state) && !["draft"].includes(v.state));
  const remove = effects.filter((e) => !kept.some((v) => v.id === e.flags.jjk5e.vow)).map((e) => e.id);
  if (remove.length) await actor.deleteEmbeddedDocuments("ActiveEffect", remove);
  const create = [];
  for (const vow of kept) {
    const changes = vowChanges(vow);
    const effect = effects.find((e) => e.flags.jjk5e.vow === vow.id);
    const name = `${t("Vow.Prefix")}: ${vow.name}`;
    if (effect) await effect.update(fxData({ name, disabled: !vow.active, changes }));
    else create.push(fxData({ name, img: "icons/magic/symbols/runes-triangle-blue.webp", disabled: !vow.active,
      changes, transfer: false, description: `${esc(vow.restriction ?? "")}<br>${esc(vow.benefit ?? "")}`,
      flags: { jjk5e: { vow: vow.id } } }));
  }
  if (create.length) await actor.createEmbeddedDocuments("ActiveEffect", create);
  await applyScaling(actor);
}

function presetForm(actor) {
  const opts = Object.entries(VOW_PRESETS).map(([k, p]) => `<option value="${k}">${esc(L(p.name))}</option>`).join("");
  const termOpts = `<option value="">—</option>`
    + Object.entries(VOW_TERMS).map(([k, d]) => `<option value="${k}">${esc(L(d.label))}</option>`).join("");
  const partners = ownedChars().filter((a) => a.id !== actor.id)
    .map((a) => `<option value="${a.uuid}">${esc(a.name)}</option>`).join("");
  const row = (i) => `<div class="jjk-vow-term"><select name="t${i}">${termOpts}</select>`
    + `<input type="number" name="v${i}" value="0" step="1"></div>`;
  return `<form class="jjk5e-vow-form">
    <label>${t("Vow.Preset")}<select name="preset">${opts}</select></label>
    <label>${t("Vow.Name")}<input type="text" name="name" placeholder="${t("Vow.FromPreset")}"></label>
    <label>${t("Vow.Kind")}<select name="kind"><option value="">${t("Vow.FromPreset")}</option>
      <option value="personal">${t("Vow.Personal")}</option><option value="mutual">${t("Vow.Mutual")}</option></select></label>
    <label>${t("Vow.Partner")}<select name="partner"><option value="">—</option>${partners}</select></label>
    <label>${t("Vow.Restriction")}<textarea name="restriction" rows="2" placeholder="${t("Vow.FromPreset")}"></textarea></label>
    <label>${t("Vow.Benefit")}<textarea name="benefit" rows="2" placeholder="${t("Vow.FromPreset")}"></textarea></label>
    <fieldset><legend>${t("Vow.Mechanics")}</legend>${row(0)}${row(1)}${row(2)}<p class="hint">${t("Vow.MechanicsHint")}</p></fieldset>
    <label>${t("Vow.Lock")}<select name="lock"><option value="">${t("Vow.FromPreset")}</option>
      <option value="none">${t("Vow.LockNone")}</option><option value="longRest">${t("Vow.LockLongRest")}</option>
      <option value="week">${t("Vow.LockWeek")}</option></select></label>
    <label>${t("Vow.EndsOn")}<select name="endsOn"><option value="">${t("Vow.FromPreset")}</option>
      <option value="none">${t("Vow.EndsNever")}</option><option value="combat">${t("Vow.EndsCombat")}</option></select></label>
    <fieldset><legend>${t("Vow.Rules")}</legend>
      <label>${t("Vow.Target")}<select name="target"><option value="">—</option>${vowTargets(actor)}</select></label>
      ${[0, 1].map((i) => `<label>${t("Vow.Watch")} ${i + 1}<select name="w${i}">${Object.entries(WATCH_TEMPLATES)
        .map(([k, w]) => `<option value="${k}">${w ? esc(L(w.label)) : "—"}</option>`).join("")}</select></label>`).join("")}
      <div class="jjk-vow-term"><label>${t("Vow.Duration")}<select name="durUnit"><option value="">${t("Vow.EndsNever")}</option>
        <option value="rounds">${t("Vow.DurRounds")}</option><option value="hours">${t("Vow.DurHours")}</option></select></label>
        <input type="number" name="durValue" value="0" min="0" step="1" aria-label="${t("Vow.Duration")}"></div>
      <label>${t("Vow.Mode")}<select name="mode"><option value="assisted">${t("Vow.ModeAssisted")}</option>
        <option value="full">${t("Vow.ModeFull")}</option><option value="manual">${t("Vow.ModeManual")}</option></select></label>
      <label>${t("Vow.Visibility")}<select name="visibility"><option value="public">${t("Vow.Public")}</option><option value="gm">${t("Vow.GMOnly")}</option></select></label>
      <p class="hint">${t("Vow.RulesHint")}</p>
    </fieldset>
  </form>`;
}

function readVowForm(form) {
  const f = (n) => form?.elements?.[n]?.value ?? form?.querySelector?.(`[name="${n}"]`)?.value ?? "";
  const preset = VOW_PRESETS[f("preset")] ?? VOW_PRESETS.custom;
  const terms = [0, 1, 2].map((i) => ({ type: f(`t${i}`), value: Number(f(`v${i}`)) || 0 }))
    .filter((term) => term.type && VOW_TERMS[term.type] && term.value);
  return {
    id: newId(), preset: f("preset") || "custom",
    name: f("name").trim() || L(preset.name),
    kind: f("kind") || preset.kind || "personal",
    partner: f("partner") || null,
    restriction: f("restriction").trim() || (preset.restriction ? L(preset.restriction) : ""),
    benefit: f("benefit").trim() || (preset.benefit ? L(preset.benefit) : ""),
    terms: terms.length ? terms : foundry.utils.deepClone(preset.terms ?? []),
    lock: f("lock") || preset.lock || "longRest",
    endsOn: f("endsOn") || preset.endsOn || "none",
    target: f("target") || null,
    watch: [f("w0"), f("w1")].map((k) => WATCH_TEMPLATES[k]?.rule).filter(Boolean).map((r) => foundry.utils.deepClone(r))
      .concat(foundry.utils.deepClone(preset.watch ?? [])),
    durationInput: { unit: f("durUnit"), value: Math.max(0, Math.floor(Number(f("durValue")) || 0)) },
    mode: f("mode") || "assisted", visibility: f("visibility") || "public",
    state: "active", active: true, broken: false, locked: true, created: game.time?.worldTime ?? 0
  };
}

async function createVow(actor, data = null) {
  actor = requireActor(actor);
  if (!actor) return null;
  let vow = null;
  if (data) {
    const preset = VOW_PRESETS[data.preset] ?? VOW_PRESETS.custom;
    vow = { ...readVowForm(null), name: L(preset.name), kind: preset.kind ?? "personal",
      restriction: preset.restriction ? L(preset.restriction) : "", benefit: preset.benefit ? L(preset.benefit) : "",
      terms: foundry.utils.deepClone(preset.terms ?? []), lock: preset.lock ?? "longRest", endsOn: preset.endsOn ?? "none",
      ...data, id: newId() };
  }
  if (!vow) {
    vow = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
      window: { resizable: true, title: t("Vow.New") }, content: presetForm(actor), rejectClose: false, position: { width: 460 },
      ok: { label: t("Vow.Make"), callback: (event, button) => readVowForm(button.form) }
    });
  }
  if (!vow) return null;
  vow.locked = vow.lock !== "none";
  vow.owner = actor.uuid;
  const dur = vow.durationInput; delete vow.durationInput;
  if (dur?.unit === "rounds" && dur.value) vow.duration = { rounds: dur.value };
  else if (dur?.unit === "hours" && dur.value) vow.duration = { seconds: dur.value * 3600 };
  // GM approval (setting): a player's vow waits as "pending"; nothing applies until the GM approves it.
  if (setting("vowApproval") && !game.user.isGM) { vow.requiresApproval = true; vow.state = "pending"; }
  else if (setting("vowApproval")) vow.requiresApproval = true;
  vow.history = [{ at: Date.now(), action: "create", from: null, to: vow.state, by: game.user.id }];
  if (vow.state === "active") vow = startVowDuration(vow);
  vow = normalizeVow(vow);   // the fingerprint is taken on what is stored (invalid rules dropped first)
  const vows = getVows(actor);
  const active = vows.filter((v) => v.active && !v.broken).length;
  if (active >= vowLimit(actor)) ui.notifications.warn(t("Vow.OverLimit", { n: active + 1, max: vowLimit(actor) }));
  vows.push(vow);
  // The approval goes first, so the effects created by saveVows are already live.
  if (setting("vowApproval") && game.user.isGM) await writeVowLedger(actor, vow);
  await saveVows(actor, vows);
  if (vow.state === "pending") {
    await vowNotifyGM(actor, vow);
    ui.notifications.info(t("Vow.Submitted", { name: vow.name }));
    return vow;
  }
  if (vow.kind === "mutual" && vow.partner) {
    const partner = await fromUuid(vow.partner);
    vow.partnerName = partner?.name ?? "";
    if (partner?.isOwner) {
      const pv = getVows(partner);
      const copy = { ...vow, partner: actor.uuid, partnerName: actor.name, owner: partner.uuid, partnerCopy: true };
      if (setting("vowApproval") && game.user.isGM) await writeVowLedger(partner, copy);
      pv.push(copy);
      await saveVows(partner, pv);
    } else if (partner) ui.notifications.info(t("Vow.PartnerManual", { name: partner.name }));
    await actor.setFlag(MODULE_ID, "vows", getVows(actor).map((v) => (v.id === vow.id ? { ...v, partnerName: vow.partnerName } : v)));
  }
  await vowChat(actor, vow, `<div class="jjk5e-card"><h3><i class="fas fa-handshake"></i> ${t("Vow.Made")}: ${esc(vow.name)}</h3>`
    + `<p><strong>${t("Vow.Restriction")}:</strong> ${esc(vow.restriction)}</p>`
    + `<p><strong>${t("Vow.Benefit")}:</strong> ${esc(vow.benefit)}</p>`
    + (vow.partnerName ? `<p><strong>${t("Vow.Partner")}:</strong> ${esc(vow.partnerName)}</p>` : "")
    + (vowChanges(vow).length || vow.terms?.some((x) => ["ceMax", "ceCost"].includes(x.type))
      ? `<p class="hint">${vow.terms.filter((x) => VOW_TERMS[x.type]).map((x) => `${esc(L(VOW_TERMS[x.type].label))} ${sgn(x.value)}`).join(" · ")}</p>` : "")
    + `</div>`);
  return vow;
}

async function toggleVow(actor, id) {
  const vow = getVows(actor).find((v) => v.id === id);
  if (!vow) return;
  return vowAction(actor, id, vow.state === "active" ? "suspend" : "activate");
}

/** One state change of one vow, checked against who may make it, recorded in its history. */
async function vowAction(actor, id, action, { reason = "", silent = false } = {}) {
  const vows = getVows(actor);
  const i = vows.findIndex((v) => v.id === id);
  if (i < 0) return false;
  const vow = vows[i];
  const partner = vow.partner ? fromUuidSync?.(vow.partner) : null;
  const who = { isGM: game.user.isGM, isOwner: !!actor.isOwner, isPartner: !!partner?.isOwner, locked: !!vow.locked };
  const denied = transitionDenied(vow, action, who);
  if (denied) { if (!silent) ui.notifications.warn(t(`Vow.Denied.${denied}`)); return false; }
  let next = applyTransition(vow, action, who, { reason, by: game.user.id });
  if (action === "activate" || action === "approve" || action === "accept" || action === "restore") next.locked = next.lock !== "none";
  if (["approve", "accept"].includes(action)) next = startVowDuration(next);
  vows[i] = next;
  // Ledger first: saveVows then syncs the effects with the approval already in place.
  if (["approve", "accept", "restore"].includes(action)) await writeVowLedger(actor, next);
  if (["reject", "revoke"].includes(action)) await writeVowLedger(actor, next, false);
  await saveVows(actor, vows);
  // Mutual vows: the GM's decisions bind both copies.
  if (game.user.isGM && next.kind === "mutual" && next.partner && ["revoke", "fulfill", "restore", "confirmBreach"].includes(action)) {
    const other = await fromUuid(next.partner).catch(() => null);
    const ov = other ? getVows(other) : [];
    const j = ov.findIndex((v) => v.id === id);
    if (j >= 0) {
      try {
        ov[j] = applyTransition(ov[j], action, { isGM: true }, { reason, by: game.user.id });
        if (action === "restore") await writeVowLedger(other, ov[j]);
        if (action === "revoke") await writeVowLedger(other, ov[j], false);
        await saveVows(other, ov);
      } catch { /* the other copy already moved */ }
    }
  }
  if (!silent) await vowChat(actor, next, `<p><i class="fas fa-handshake" aria-hidden="true"></i> ${esc(next.name)}: ${esc(t(`Vow.State.${next.state}`))}${reason ? ` — ${esc(reason)}` : ""}</p>`);
  return true;
}
/** Chat lines for a vow honour its visibility (GM-only vows are whispered to the GMs and the owner). */
async function vowChat(actor, vow, html) {
  if (vow?.visibility !== "gm") return chat(actor, html);
  const whisper = [...game.users].filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  return chat(actor, html, { whisper });
}
/** Rounds and hours start when the vow becomes active; a rounds duration made outside combat starts with the next combat. */
function startVowDuration(v) {
  const d = v.duration;
  if (!d) return v;
  if (Number(d.seconds) > 0) return { ...v, duration: { ...d, since: game.time?.worldTime ?? 0 } };
  if (Number(d.rounds) > 0) return { ...v, duration: { ...d, combatId: game.combat?.started ? game.combat.id : null, round: game.combat?.round ?? 0 } };
  return v;
}
async function vowNotifyGM(actor, vow) {
  const whisper = [...game.users].filter((u) => u.isGM).map((u) => u.id);
  if (!whisper.length) return;
  await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-scale-balanced" aria-hidden="true"></i> ${t("Vow.Review")}: ${esc(vow.name)}</h3>
    <p>${esc(actor.name)} — ${esc(vow.kind === "mutual" ? t("Vow.Mutual") : t("Vow.Personal"))}</p>
    <button type="button" data-jjk5e-vow-review="${actor.uuid}"><i class="fas fa-scale-balanced" aria-hidden="true"></i> ${t("Vow.Manager")}</button></div>`, { whisper });
}

async function breakVow(actor, id, { gmConfirmed = false, reason = "" } = {}) {
  const vow = getVows(actor).find((v) => v.id === id);
  if (!vow || !["active", "suspended"].includes(vow.state)) return;
  const ok = await confirmDialog(t("Vow.Break"), `<p>${t("Vow.BreakConfirm", { name: esc(vow.name) })}</p>`);
  if (!ok) return;
  if (!await vowAction(actor, id, gmConfirmed ? "confirmBreach" : "break", { reason, silent: true })) return;
  let text = `<p>${t("Vow.LostBenefits")}</p>`;
  if (vow.kind === "mutual") text += await vowPunishment(actor);
  else text += `<p class="hint">${t("Vow.PersonalBreak")}</p>`;
  await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-link-slash"></i> ${t("Vow.Broken")}: ${esc(vow.name)}</h3>${text}</div>`);
  if (vow.kind === "mutual" && vow.partner) {
    const partner = await fromUuid(vow.partner);
    if (partner?.isOwner) {
      const pv = getVows(partner);
      const i = pv.findIndex((v) => v.id === vow.id);
      if (i >= 0 && ["active", "suspended", "approved"].includes(pv[i].state)) {
        pv[i] = normalizeVow({ ...pv[i], state: "broken", history: [...pv[i].history, { at: Date.now(), action: "partnerBroke", from: pv[i].state, to: "broken", by: game.user.id }] });
        await saveVows(partner, pv);
      }
    }
  }
}

/** Mutual vow punishment: 5 exhaustion levels for 10 days, or a roll on the misfortune table. */
async function vowPunishment(actor) {
  const choice = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("Vow.Punishment") }, content: `<p>${t("Vow.PunishmentHint")}</p>`, rejectClose: false,
    buttons: [{ action: "exhaustion", label: t("Vow.Exhaustion"), default: true }, { action: "roll", label: t("Vow.RollMisfortune") }]
  }).catch(() => "exhaustion");
  if (choice !== "roll") {
    const cur = Number(actor.system.attributes?.exhaustion) || 0;
    const applied = Math.min(cur + 5, 6) - cur;
    await actor.update({ "system.attributes.exhaustion": Math.min(cur + 5, 6) });
    await actor.setFlag(MODULE_ID, "mutualVowExhaustion", {
      amount: applied, expiry: (game.time?.worldTime ?? 0) + 10 * 86400
    });
    return `<p>${t("Vow.ExhaustionApplied", { n: Math.min(cur + 5, 6) })} (10 days)</p>`;
  }
  const roll = await new Roll("1d6").evaluate();
  const n = clamp(Number(roll.total) || 1, 1, 6);
  let line = `${n}. ${L(MISFORTUNES[n - 1])}`;
  const days = async (f) => (await new Roll(f).evaluate()).total;
  if (n === 2) {
    // A limb is lost: roll which one among arms and legs and apply it through the limb system.
    const limb = ["rleg", "lleg", "rarm", "larm"][clamp((await new Roll("1d4").evaluate()).total, 1, 4) - 1];
    line += `: ${t(`Limb.${limb}`)}.`;
    await setLimb(actor, limb, "lost");
  } else if (n === 3) {
    const s = clamp((await new Roll("1d4").evaluate()).total, 1, 4);
    line += `: ${L(SENSES[s - 1])}.`;
    // Sight lost is blindness; the other senses are recorded as a permanent effect for the table.
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${t("Vow.Misfortune")}: ${L(SENSES[s - 1])}`, img: "icons/svg/blind.svg",
      statuses: s === 4 ? ["blinded"] : [], flags: { jjk5e: { vowPunishment: true, lostSense: ["touch", "taste", "smell", "sight"][s - 1] } } })]);
  } else if (n === 4) {
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Vow.Misfortune"), img: "icons/svg/downgrade.svg",
      changes: ["str", "dex", "con", "int", "wis", "cha"].map((a) => ({ key: `system.abilities.${a}.value`, mode: 2, value: "-2" })),
      flags: { jjk5e: { vowPunishment: true } } })]);
  } else if (n === 5 || n === 6) {
    const d = await days(n === 5 ? "8d4" : "6d4");
    line += ` (${d} ${t("Common.Days")})`;
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${t("Vow.Misfortune")}: ${L(MISFORTUNES[n - 1])}`,
      img: "icons/svg/cancel.svg", duration: { seconds: d * 86400 }, flags: { jjk5e: { vowPunishment: true, noCE: n === 5, noTechnique: n === 6 } } })]);
  }
  return `<p><strong>${t("Vow.MisfortuneRoll")} (d6 = ${n}):</strong> ${esc(line)}</p>`;
}

async function deleteVow(actor, id) {
  const ok = await confirmDialog(t("Vow.Delete"), `<p>${t("Vow.DeleteConfirm")}</p>`);
  if (!ok) return;
  if (game.user.isGM) await writeVowLedger(actor, { id }, false);
  await saveVows(actor, getVows(actor).filter((v) => v.id !== id));
}

async function unlockVows(actor, kinds) {
  const vows = getVows(actor);
  let changed = false;
  for (const v of vows) if (v.locked && kinds.includes(v.lock)) { v.locked = false; changed = true; }
  if (changed) await saveVows(actor, vows);
}

async function endCombatVows(actor) {
  const vows = getVows(actor);
  const ending = vows.filter((v) => v.state === "active" && v.endsOn === "combat");
  if (!ending.length) return;
  // "Until combat ends" vows (Revealing One's Hand) switch off and unlock, as before 2.22: they can be made again.
  for (const v of ending) {
    const i = vows.indexOf(v);
    vows[i] = normalizeVow({ ...applyTransition(v, "autoSuspend", { isGM: true }, { by: game.user.id, reason: "combatEnd" }), locked: false });
  }
  await saveVows(actor, vows);
  await chat(actor, `<p><i class="fas fa-handshake"></i> ${t("Vow.CombatEnded", { names: ending.map((v) => esc(v.name)).join(", ") })}</p>`);
}

/* ---- Sorcerer career: grade, missions, reputation ------------------------------------------ */

const gradeLabel = (g) => t(`Career.Grade.${g}`);

function getCareer(actor) {
  const c = foundry.utils.deepClone(actor?.getFlag?.(MODULE_ID, "career") ?? {});
  c.grade = GRADES.includes(String(c.grade)) ? String(c.grade) : "4"; c.semi ??= false; c.recs ??= []; c.trials ??= []; c.missions ??= []; c.rep ??= {}; c.history ??= [];
  return c;
}

async function saveCareer(actor, career, note = null) {
  if (note) career.history.unshift({ time: Date.now(), text: note });
  career.history = career.history.slice(0, 30);
  await actor.setFlag(MODULE_ID, "career", career);
  refreshCareerApps(actor);
}


function promotionStatus(actor) {
  const c = getCareer(actor);
  const target = nextGrade(c.grade);
  if (target === c.grade) return { target: null, ready: false, steps: [] };
  if (!needsTrials(c.grade)) return { target, ready: true, steps: [] };
  const passed = c.trials.filter((x) => x.result === "pass").length;
  const steps = [
    { label: t("Career.StepRecs", { n: Math.min(c.recs.length, 2) }), done: c.recs.length >= 2 },
    { label: t("Career.StepSemi", { grade: gradeLabel(target) }), done: c.semi },
    { label: t("Career.StepTrials", { n: Math.min(passed, 3) }), done: passed >= 3 }
  ];
  return { target, ready: steps.every((s) => s.done), steps };
}

async function addRecommendation(actor) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const name = await promptField(t("Career.AddRec"), `<p>${t("Career.RecHint")}</p><input type="text" name="rec" style="width:100%">`, "rec");
  if (!name?.trim()) return;
  const teacher = teacherOf(actor);
  if (teacher && normName(teacher.name) === normName(name)) return ui.notifications.warn(t("Career.TeacherNoRec", { teacher: teacher.name }));
  const c = getCareer(actor);
  c.recs.push({ name: name.trim() });
  await saveCareer(actor, c, t("Career.LogRec", { name: name.trim() }));
}

async function setSemi(actor) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const c = getCareer(actor);
  c.semi = true; c.trials = [];
  const label = t("Career.SemiOf", { grade: gradeLabel(nextGrade(c.grade)) });
  await saveCareer(actor, c, label);
  await chat(actor, `<p><i class="fas fa-medal"></i> <strong>${esc(actor.name)}</strong>: ${label}</p>`);
}

async function promote(actor, dir = 1, { override = false, expectedGrade } = {}) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  if (!actor?.isOwner || ![1, -1].includes(dir)) return false;
  return queueCE(actor, async () => {
    const c = getCareer(actor);
    if (expectedGrade !== undefined && c.grade !== expectedGrade) return false;
    const grade = GRADES[GRADES.indexOf(c.grade) + dir];
    if (!grade || (dir > 0 && !override && !promotionStatus(actor).ready)) return false;
    c.grade = grade; c.semi = false; c.recs = []; c.trials = [];
    const key = dir < 0 ? "Demoted" : override ? "OverridePromoted" : "Promoted";
    const text = t(`Career.${key}`, { name: actor.name, grade: gradeLabel(grade) });
    await saveCareer(actor, c, text);
    await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-${dir > 0 ? "angles-up" : "angles-down"}"></i> ${esc(text)}</h3></div>`);
    return true;
  });
}

async function overridePromotion(actor) {
  if (!game.user.isGM || !actor?.isOwner) return false;
  const grade = getCareer(actor).grade;
  const target = nextGrade(grade);
  if (target === grade) return false;
  const message = t("Career.OverrideConfirm", { name: actor.name, grade: gradeLabel(target) });
  if (!await confirmDialog(t("Career.Override"), `<p>${esc(message)}</p>`)) return false;
  return promote(liveActor(actor), 1, { override: true, expectedGrade: grade });
}

const factionLabel = group => group.name ?? t(`Faction.${group.id}`);

function reputationGroups() {
  const saved = setting("reputationGroups");
  return Array.isArray(saved) ? foundry.utils.deepClone(saved) : FACTIONS.map(id => ({ id }));
}

let reputationGroupQueue = Promise.resolve();
function editReputationGroups(edit) {
  const task = reputationGroupQueue.catch(() => {}).then(async () => {
    if (!game.user.isGM) return false;
    const groups = reputationGroups();
    if (!edit(groups)) return false;
    await game.settings.set(MODULE_ID, "reputationGroups", groups);
    return true;
  });
  reputationGroupQueue = task;
  return task;
}

function addReputationGroup(rawName) {
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 80) return false;
  return editReputationGroups(groups => {
    const key = name.normalize("NFKC").toLowerCase();
    const match = groups.find(group => factionLabel(group).normalize("NFKC").toLowerCase() === key);
    if (match && !match.archived) {
      ui.notifications.warn(t("Career.GroupExists"));
      return false;
    }
    if (match) delete match.archived;
    else groups.push({ id: newId(), name });
    return true;
  });
}

function removeReputationGroup(id) {
  return editReputationGroups(groups => {
    const group = groups.find(entry => entry.id === id && !entry.archived);
    if (!group) return false;
    group.archived = true;
    return true;
  });
}

async function setReputation(actor, faction, delta) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  if (!actor?.isOwner || !Number.isSafeInteger(delta)) return false;
  return queueCE(actor, async () => {
    if (!reputationGroups().some(group => group.id === faction && !group.archived)) return false;
    const c = getCareer(actor);
    c.rep[faction] = clamp((Number(c.rep[faction]) || 0) + delta, -5, 5);
    await saveCareer(actor, c);
    return true;
  });
}

/* ---- Mission generator (original content) ---- */


async function generateMission(opts = {}) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  let { grade, actors, trial } = opts;
  if (!grade) {
    const sel = canvas?.tokens?.controlled?.map((tk) => tk.actor).filter((a) => a?.type === "character") ?? [];
    const chars = ownedChars().filter((a) => a.hasPlayerOwner);
    const gradeOpts = GRADES.map((g) => `<option value="${g}">${esc(gradeLabel(g))}</option>`).join("");
    const actorOpts = chars.map((a) => `<label class="jjk-check"><input type="checkbox" name="a" value="${a.id}" `
      + `${sel.includes(a) ? "checked" : ""}> ${esc(a.name)} <em>(${esc(gradeLabel(getCareer(a).grade))})</em></label>`).join("");
    const res = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
      window: { resizable: true, title: t("Mission.Generate") }, rejectClose: false,
      content: `<form><label>${t("Mission.Grade")}<select name="grade">${gradeOpts}</select></label>`
        + `<fieldset><legend>${t("Mission.Assign")}</legend>${actorOpts || `<p>—</p>`}</fieldset>`
        + `<label class="jjk-check"><input type="checkbox" name="trial"> ${t("Mission.Trial")}</label>`
        + `<label class="jjk-check"><input type="checkbox" name="curse" checked> ${t("Mission.MakeCurse")}</label></form>`,
      ok: { label: t("Mission.Roll"), callback: (event, button) => {
        const f = button.form;
        return { grade: f.elements.grade.value, trial: !!f.elements.trial?.checked, curse: !!f.elements.curse?.checked,
          actors: [...f.querySelectorAll('input[name="a"]:checked')].map((i) => game.actors.get(i.value)).filter(Boolean) };
      } }
    });
    if (!res) return null;
    ({ grade, actors, trial } = res);
    opts.curse = res.curse;
  }
  actors ??= [];
  const [lo, hi] = MISSION_PAY[grade] ?? MISSION_PAY[4];
  const reward = Math.round((lo + Math.random() * (hi - lo)) / 100) * 100;
  const m = { id: newId(), grade, trial: !!trial, status: "active", reward,
    place: L(pick(MISSION_TABLES.place)), curse: L(pick(MISSION_TABLES.curse)),
    twist: L(pick(MISSION_TABLES.twist)), victims: L(pick(MISSION_TABLES.victims)) };
  m.title = `${t("Mission.Title")} (${gradeLabel(grade)}): ${m.place}`;
  if (opts.curse && typeof createCurse === "function") {
    const kind = pick(Object.keys(CURSE_KINDS));
    const npc = await createCurse({ grade, kind, place: false, name: `${L(CURSE_KINDS[kind].name)} — ${m.place}`.slice(0, 80) });
    if (npc) m.curseUuid = npc.uuid;
  }
  const html = `<p><strong>${t("Mission.Place")}:</strong> ${esc(m.place)}</p>`
    + `<p><strong>${t("Mission.Curse")}:</strong> ${esc(m.curse)}${m.curseUuid ? ` @UUID[${m.curseUuid}]` : ""}</p>`
    + `<p><strong>${t("Mission.Victims")}:</strong> ${esc(m.victims)}</p>`
    + `<p><strong>${t("Mission.Twist")}:</strong> ${esc(m.twist)} <em>(${t("Mission.GMOnly")})</em></p>`
    + `<p><strong>${t("Mission.Reward")}:</strong> ${fmtMoney(reward)}${m.trial ? ` · <strong>${t("Mission.Trial")}</strong>` : ""}</p>`
    + (actors.length ? `<p><strong>${t("Mission.Team")}:</strong> ${actors.map((a) => esc(a.name)).join(", ")}</p>` : "");
  try {
    let folder = game.folders?.find?.((f) => f.type === "JournalEntry" && f.name === t("Mission.Folder"));
    if (!folder) folder = await docClass("Folder").create({ name: t("Mission.Folder"), type: "JournalEntry", color: "#4b1d6e" });
    const je = await docClass("JournalEntry").create({ name: m.title.slice(0, 120), folder: folder?.id,
      pages: [{ name: t("Mission.Title"), type: "text", text: { content: html } }], flags: { jjk5e: { mission: m.id } } });
    m.journal = je?.uuid ?? null;
  } catch (err) { log("mission journal", err); }
  for (const a of actors) {
    const c = getCareer(a);
    c.missions.unshift({ ...m });
    await saveCareer(a, c, t("Career.LogMission", { title: m.title }));
  }
  const ChatMessage = docClass("ChatMessage");
  await ChatMessage.create({ content: `<div class="jjk5e-card"><h3><i class="fas fa-scroll"></i> ${esc(m.title)}</h3>${html}</div>`,
    whisper: game.users?.filter?.((u) => u.isGM).map((u) => u.id) ?? [] });
  return m;
}

async function resolveMission(actor, id, result) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const c = getCareer(actor);
  const m = c.missions.find((x) => x.id === id);
  if (!m || m.status !== "active") return;
  m.status = result === "pass" ? "done" : "failed";
  if (m.trial && c.semi) c.trials.push({ mission: m.id, result });
  let note = t(result === "pass" ? "Career.LogDone" : "Career.LogFailed", { title: m.title });
  if (result === "pass") note += ` (${fmtMoney(m.reward)})`;
  await saveCareer(actor, c, note);
  if (result === "pass" && optOn("moneyRules")) await addMoney(actor, m.reward, m.title);
  await chat(actor, `<p><i class="fas fa-scroll"></i> ${esc(note)}</p>`);
}

/* ---- Apps ---- */

const VOW_APPS = new Map();
const CAREER_APPS = new Map();
function refreshVowApps(actor) {
  for (const key of [actor?.uuid, "world"]) { const a = VOW_APPS.get(key); if (a?.rendered) a.render(); }
  refreshPanels(actor);
}
function refreshCareerApps(actor) { renderSoon(CAREER_APPS.get(actor?.uuid)); }

function makeVowClass() {
  const Base = foundry.applications.api.ApplicationV2;
  const pick = (el) => el.closest("[data-id]")?.dataset ?? {};
  const own = async (el) => (pick(el).actor ? await fromUuid(pick(el).actor).catch(() => null) : null);
  return class JJKVows extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return this._jjkActor ? liveActor(this._jjkActor) : null; }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-vows"], window: { icon: "fas fa-handshake", resizable: true },
      position: { width: 560, height: "auto" },
      actions: {
        add: function () { createVow(this.actor); },
        toggle: async function (ev, el) { toggleVow(await own(el), pick(el).id); },
        break: async function (ev, el) { breakVow(await own(el), pick(el).id); },
        del: async function (ev, el) { deleteVow(await own(el), pick(el).id); },
        unlock: function () { unlockVows(this.actor, ["longRest", "week"]); },
        approve: async function (ev, el) { approveVow(await own(el), pick(el).id); },
        reject: async function (ev, el) {
          const reason = await promptField(t("Vow.Reject"), `<label>${t("Vow.Reason")} <input name="r" type="text"></label>`, "r");
          if (reason !== null) vowAction(await own(el), pick(el).id, "reject", { reason });
        },
        accept: async function (ev, el) { acceptVow(await own(el), pick(el).id); },
        revoke: async function (ev, el) { if (await confirmDialog(t("Vow.Revoke"), `<p>${t("Vow.RevokeConfirm")}</p>`)) vowAction(await own(el), pick(el).id, "revoke"); },
        restore: async function (ev, el) { vowAction(await own(el), pick(el).id, "restore"); },
        fulfill: async function (ev, el) { vowAction(await own(el), pick(el).id, "fulfill"); },
        confirmBreach: async function (ev, el) { breakVow(await own(el), pick(el).id, { gmConfirmed: true, reason: el.dataset.alert ?? "" }); },
        dismissAlert: async function (ev, el) { dismissVowAlert(await own(el), pick(el).id, el.dataset.alert); }
      }
    };
    get title() { return this.actor ? `${t("Vow.Title")} — ${this.actor.name}` : `${t("Vow.Manager")} — ${t("Panel.GMWorld")}`; }
    async _renderHTML() {
      const gm = game.user.isGM;
      const list = this.actor ? [this.actor] : vowActors();
      const card = (actor, v) => {
        const mech = (v.terms ?? []).map((x) => `${esc(L(VOW_TERMS[x.type]?.label ?? x.type))} ${sgn(x.value)}`).join(" · ");
        const rules = (v.watch ?? []).map((w) => esc(L(Object.values(WATCH_TEMPLATES).find((tp) => tp && JSON.stringify(tp.rule) === JSON.stringify(w))?.label ?? { en: `${w.when} → ${w.then}`, es: `${w.when} → ${w.then}` }))).join(" · ");
        const left = vowTimeLeft(v);
        const live = v.state === "active" && !v.unapproved;
        const finished = VOW_FINAL.has(v.state);
        const partner = v.partner ? fromUuidSync?.(v.partner) : null;
        const b = (action, icon, label, extra = "") => `<button type="button" data-action="${action}" ${extra}><i class="fas ${icon}" aria-hidden="true"></i> ${label}</button>`;
        const buttons = [
          ["active", "suspended"].includes(v.state) && (actor.isOwner || gm) ? b("toggle", v.state === "active" ? "fa-pause" : "fa-play", v.state === "active" ? t("Vow.Suspend") : t("Vow.Activate")) : "",
          ["active", "suspended"].includes(v.state) && (actor.isOwner || gm) ? b("break", "fa-link-slash", t("Vow.Break")) : "",
          v.state === "pending" && gm ? b("approve", "fa-check", t("Vow.Approve")) + b("reject", "fa-xmark", t("Vow.Reject")) : "",
          v.state === "approved" && (partner?.isOwner || actor.isOwner && v.partnerCopy || gm) ? b("accept", "fa-handshake", t("Vow.Accept")) : "",
          !finished && gm ? b("revoke", "fa-ban", t("Vow.Revoke")) : "",
          ["active", "suspended"].includes(v.state) && gm ? b("fulfill", "fa-flag-checkered", t("Vow.Fulfill")) : "",
          finished && gm ? b("restore", "fa-rotate-left", t("Vow.Restore")) : ""
        ].join("");
        const alerts = (v.alerts ?? []).map((a) => `<li class="jjk-vow-alert"><i class="fas fa-triangle-exclamation" aria-hidden="true"></i> ${esc(a.text || a.event)}
          ${gm ? `${b("confirmBreach", "fa-gavel", t("Vow.ConfirmBreach"), `data-alert="${esc(a.id)}"`)}${b("dismissAlert", "fa-eraser", t("Vow.DismissAlert"), `data-alert="${esc(a.id)}"`)}` : ""}</li>`).join("");
        const hist = (v.history ?? []).slice(-8).reverse().map((h) => `<li>${esc(new Date(h.at).toLocaleString())} · ${esc(t(`Vow.State.${h.to}`))}${h.reason ? ` — ${esc(h.reason)}` : ""}${h.by && game.users.get(h.by) ? ` (${esc(game.users.get(h.by).name)})` : ""}</li>`).join("");
        return `<li class="jjk-vow ${live ? "on" : finished ? (v.state === "broken" ? "broken" : "done") : "off"}" data-id="${esc(v.id)}" data-actor="${esc(actor.uuid)}">
          <header><strong>${esc(v.name)}</strong> <span class="jjk-chip">${v.kind === "mutual" ? t("Vow.Mutual") : t("Vow.Personal")}</span>
            <span class="jjk-chip ${live ? "on" : ""}">${esc(t(`Vow.State.${v.state}`))}${v.unapproved ? ` · ${t("Vow.Unapproved")}` : ""}</span>
            ${v.locked && live ? ` <i class="fas fa-lock" title="${t("Vow.Locked")}" aria-label="${t("Vow.Locked")}"></i>` : ""}
            ${v.visibility === "gm" ? ` <i class="fas fa-eye-slash" title="${t("Vow.GMOnly")}" aria-label="${t("Vow.GMOnly")}"></i>` : ""}</header>
          ${this.actor ? "" : `<p class="hint">${esc(actor.name)}</p>`}
          ${v.partnerName || partner ? `<p><em>${t("Vow.Partner")}: ${esc(v.partnerName || partner?.name || "")}</em></p>` : ""}
          <p><strong>${t("Vow.Restriction")}:</strong> ${esc(v.restriction)}</p>
          <p><strong>${t("Vow.Benefit")}:</strong> ${esc(v.benefit)}</p>
          ${mech ? `<p class="hint">${mech}</p>` : ""}
          ${rules ? `<p class="hint"><i class="fas fa-eye" aria-hidden="true"></i> ${rules}</p>` : ""}
          ${left ? `<p class="hint"><i class="fas fa-hourglass-half" aria-hidden="true"></i> ${esc(left)}</p>` : ""}
          ${alerts ? `<ul class="jjk-vow-alerts">${alerts}</ul>` : ""}
          ${buttons ? `<div class="btns">${buttons}</div>` : ""}
          ${hist ? `<details><summary>${t("Vow.History")}</summary><ul class="jjk-vow-history">${hist}</ul></details>` : ""}
          ${actor.isOwner && (gm || !v.requiresApproval || ["draft", "pending", "revoked"].includes(v.state)) ? `<a data-action="del" class="del" role="button" tabindex="0" title="${t("Vow.Delete")}" aria-label="${t("Vow.Delete")}"><i class="fas fa-trash"></i></a>` : ""}</li>`;
      };
      const groups = list.map((actor) => {
        const vows = getVows(actor).filter((v) => gm || v.visibility !== "gm" || actor.isOwner);
        if (!this.actor) {
          const work = vows.filter((v) => v.state === "pending" || v.state === "approved" || v.alerts?.length || v.state === "active");
          return work.length ? `<ul class="jjk-vow-list">${work.map((v) => card(actor, v)).join("")}</ul>` : "";
        }
        const order = ["pending", "approved", "active", "suspended", "draft", "fulfilled", "expired", "broken", "revoked"];
        vows.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
        return `<ul class="jjk-vow-list">${vows.map((v) => card(actor, v)).join("") || `<li class="hint">${t("Vow.None")}</li>`}</ul>`;
      }).join("");
      const head = this.actor
        ? `<p>${t("Vow.Count", { n: getVows(this.actor).filter((v) => v.active).length, max: vowLimit(this.actor) })}${setting("vowApproval") ? ` · ${t("Vow.ApprovalOn")}` : ""}</p>`
        : `<p>${t("Vow.GMQueue", { n: vowGMQueue().length })}</p>`;
      const foot = this.actor ? `<div class="btns"><button type="button" data-action="add"><i class="fas fa-plus"></i> ${t("Vow.New")}</button>
        ${gm ? `<button type="button" data-action="unlock"><i class="fas fa-lock-open"></i> ${t("Vow.UnlockAll")}</button>` : ""}</div>` : "";
      return `<section class="jjk-panel">${head}${groups || `<p class="hint">${t("Vow.None")}</p>`}${foot}</section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
/** Actors the GM's vow overview covers: world actors and unlinked tokens with vows. */
function vowActors() {
  return [...(game.actors ?? []), ...[...(game.scenes ?? [])].flatMap((s) => [...(s.tokens ?? [])].filter((tk) => !tk.actorLink && tk.actor).map((tk) => tk.actor))]
    .filter((a) => Array.isArray(a.getFlag?.(MODULE_ID, "vows")) && a.getFlag(MODULE_ID, "vows").length);
}
/** What waits for the GM: pending approvals and possible breaches. */
function vowGMQueue() {
  return vowActors().flatMap((a) => getVows(a).filter((v) => v.state === "pending" || v.alerts?.length).map((v) => ({ actor: a, vow: v })));
}
function vowTimeLeft(v) {
  const d = v.duration;
  if (!d || v.state !== "active") return "";
  if (Number(d.seconds) > 0) {
    const left = Math.max(0, (Number(d.since) || 0) + Number(d.seconds) - (game.time?.worldTime ?? 0));
    return t("Vow.TimeLeft", { h: Math.floor(left / 3600), m: Math.floor((left % 3600) / 60) });
  }
  if (Number(d.rounds) > 0 && d.combatId && game.combat?.id === d.combatId) return t("Vow.RoundsLeft", { n: Math.max(0, d.round + d.rounds - game.combat.round) });
  return "";
}
function vowTargets(actor) {
  const seen = new Set();
  return [...(canvas?.tokens?.placeables ?? [])].map((tk) => tk.actor).filter((a) => a && a !== actor && !seen.has(a.uuid) && seen.add(a.uuid))
    .map((a) => `<option value="${a.uuid}">${esc(a.name)}</option>`).join("");
}

/** GM approval. A mutual vow with another player's character waits for that player's acceptance. */
async function approveVow(actor, id) {
  if (!game.user.isGM) return false;
  const vow = getVows(actor).find((v) => v.id === id);
  if (!vow) return false;
  const partner = vow.kind === "mutual" && vow.partner ? await fromUuid(vow.partner).catch(() => null) : null;
  if (!partner) return vowAction(actor, id, "approve");
  if (!await vowAction(actor, id, "awaitPartner", { silent: true })) return false;
  const copy = normalizeVow({ ...getVows(actor).find((v) => v.id === id), partner: actor.uuid, partnerName: actor.name, owner: partner.uuid,
    partnerCopy: true, state: "approved", history: [{ at: Date.now(), action: "proposed", from: null, to: "approved", by: game.user.id }] });
  const pv = getVows(partner).filter((v) => v.id !== id);
  pv.push(copy);
  await saveVows(partner, pv);
  await vowChat(actor, vow, `<p><i class="fas fa-handshake" aria-hidden="true"></i> ${t("Vow.AwaitPartner", { name: esc(vow.name), partner: esc(partner.name) })}</p>`);
  return true;
}
/** The partner accepts: through the GM, who activates both copies (each actor may belong to another player). */
async function acceptVow(partnerActor, id) {
  const payload = { actorUuid: partnerActor.uuid, id };
  if (game.user.isGM) return gmAcceptVow(payload, game.user);
  const gm = game.users.activeGM;
  if (!gm?.query) return ui.notifications.warn(t("Notify.NoGM"));
  return gm.query(VOW_QUERY, { operation: "accept", ...payload }, { timeout: 60000 }).catch(() => false);
}
async function gmAcceptVow({ actorUuid, id }, user) {
  const partnerActor = await fromUuid(actorUuid).catch(() => null);
  if (partnerActor?.documentName !== "Actor" || !(user.isGM || partnerActor.testUserPermission?.(user, "OWNER"))) return false;
  const copy = getVows(partnerActor).find((v) => v.id === id);
  if (copy?.state !== "approved") return false;
  const proposer = copy.partner ? await fromUuid(copy.partner).catch(() => null) : null;
  const mine = proposer && getVows(proposer).find((v) => v.id === id);
  if (!mine || mine.state !== "approved") return false;
  const gmWho = { isGM: true };
  for (const [actor] of [[partnerActor, copy], [proposer, mine]]) {
    const vows = getVows(actor).map((v) => (v.id === id ? startVowDuration({ ...applyTransition(v, "accept", gmWho, { by: user.id }), locked: v.lock !== "none" }) : v));
    if (setting("vowApproval")) await writeVowLedger(actor, vows.find((v) => v.id === id));
    await saveVows(actor, vows);
  }
  await vowChat(proposer, mine, `<div class="jjk5e-card"><h3><i class="fas fa-handshake" aria-hidden="true"></i> ${t("Vow.Made")}: ${esc(mine.name)}</h3><p>${esc(proposer.name)} · ${esc(partnerActor.name)}</p></div>`);
  return true;
}
async function dismissVowAlert(actor, id, alertId) {
  if (!game.user.isGM) return false;
  const vows = getVows(actor).map((v) => (v.id === id ? { ...v, alerts: (v.alerts ?? []).filter((a) => a.id !== alertId),
    history: [...(v.history ?? []), { at: Date.now(), action: "dismissAlert", from: v.state, to: v.state, by: game.user.id, reason: alertId }] } : v));
  await saveVows(actor, vows);
  return true;
}

/* ---- the monitor: reads only declared watch rules; acts on one authoritative client ---- */
const VOW_QUERY = `${MODULE_ID}.vow`;
const vowAuthority = (actor) => {
  if (game.users?.activeGM) return isActiveGM();
  const owners = [...game.users].filter((u) => u.active && actor.testUserPermission?.(u, "OWNER")).sort((a, b) => a.id.localeCompare(b.id));
  return owners[0]?.id === game.user.id;
};
const VOW_WORK = new Map();
/** Every write to an actor's vows from the monitor, durations and combat end runs through this per-actor queue. */
function vowQueue(actor, fn) {
  const id = actor?.uuid ?? "?";
  const run = (VOW_WORK.get(id) ?? Promise.resolve()).catch(() => null).then(fn);
  VOW_WORK.set(id, run);
  run.finally(() => { if (VOW_WORK.get(id) === run) VOW_WORK.delete(id); }).catch(() => null);
  return run;
}
// Events that fire only on the client that acted (postUseActivity, applyDamage, restCompleted, summons).
const VOW_LOCAL = new Set(["techniqueUse", "reaction", "weapon", "damageTaken", "damageDealt", "rest", "summon", "summonEnd"]);
/**
 * Feed one event to an actor's vows. key de-duplicates repeated hooks of the same event. Shared events (combat,
 * time, document updates) are handled by the authority; local events by the acting client when it owns the actor,
 * otherwise they are sent to the GM, who accepts them only as possible-breach alerts.
 */
function vowEvent(actor, event, ctx, key, { remote = false } = {}) {
  if (!actor) return Promise.resolve(false);
  const raw = actor.getFlag?.(MODULE_ID, "vows");
  if (!Array.isArray(raw) || !raw.length) return Promise.resolve(false);
  const local = VOW_LOCAL.has(event) && !remote;
  if (local && !(isActiveGM() || actor.isOwner)) {
    const gm = game.users?.activeGM;
    gm?.query?.(VOW_QUERY, { operation: "event", actorUuid: actor.uuid, event, ctx, key }, { timeout: 30000 })?.catch?.(() => null);
    return Promise.resolve(false);
  }
  if (!local && !remote && !vowAuthority(actor)) return Promise.resolve(false);
  return vowQueue(actor, () => applyVowEvent(actor, event, ctx, key, { alertsOnly: remote }));
}
async function applyVowEvent(actor, event, ctx, key, { alertsOnly = false } = {}) {
  let vows = getVows(actor), changed = false;
  const notes = [];
  for (let i = 0; i < vows.length; i++) {
    const v = vows[i];
    if (v.mode === "manual" || v.unapproved) continue;
    for (const rule of matchingRules(v, event, ctx)) {
      if (alertsOnly && rule.then !== "alert") continue;   // a forwarded event can only raise a question for the GM
      const act = rule.then === "alert" ? null : { fulfill: "fulfill", expire: "expire", suspend: "autoSuspend" }[rule.then];
      if (!act) {
        const next = addAlert(vows[i], { key: key ?? `${Date.now()}`, event, text: t("Vow.PossibleBreach", { event: t(`Vow.Event.${event}`) }) });
        if (next !== vows[i]) { vows[i] = next; changed = true; notes.push(v); }
        continue;
      }
      // Assisted vows only flag; full automation applies the declared ending.
      if (v.mode !== "full" && act !== "expire") {
        const next = addAlert(vows[i], { key: `${act}:${key ?? Date.now()}`, event, text: t("Vow.SuggestState", { state: t(`Vow.State.${{ fulfill: "fulfilled", autoSuspend: "suspended" }[act]}`) }) });
        if (next !== vows[i]) { vows[i] = next; changed = true; notes.push(v); }
        continue;
      }
      try { vows[i] = applyTransition(vows[i], act, { isGM: true }, { reason: event, by: null }); changed = true; } catch { /* already moved */ }
      break;
    }
  }
  if (!changed) return false;
  await saveVows(actor, vows);
  if (notes.length) await vowNotifyGM(actor, notes[0]);
  return true;
}
/** Durations: worldTime (hours) and rounds. */
async function checkVowDurations(actor, ctx) {
  if (!vowAuthority(actor) || !Array.isArray(actor.getFlag?.(MODULE_ID, "vows"))) return;
  return vowQueue(actor, async () => {
    const vows = getVows(actor);
    let changed = false;
    for (let i = 0; i < vows.length; i++) {
      const d = vows[i].duration;
      // A rounds duration started outside combat begins with this combat.
      if (vows[i].state === "active" && Number(d?.rounds) > 0 && !d.combatId && ctx.combatId) { vows[i] = { ...vows[i], duration: { ...d, combatId: ctx.combatId, round: ctx.round } }; changed = true; continue; }
      if (durationOver(vows[i], ctx)) { vows[i] = applyTransition(vows[i], "expire", { isGM: true }, { reason: "duration" }); changed = true; }
    }
    if (changed) await saveVows(actor, vows);
  });
}
function installVowMonitor() {
  if (CONFIG.queries) CONFIG.queries[VOW_QUERY] = async (msg, { user } = {}) => {
    if (!isActiveGM() || !user?.active) return false;
    if (msg?.operation === "accept") return gmAcceptVow(msg, user);
    if (msg?.operation === "event" && VOW_LOCAL.has(msg.event) && typeof msg.key === "string") {
      const actor = await fromUuid(msg.actorUuid ?? "").catch(() => null);
      if (actor?.documentName !== "Actor") return false;
      const ctx = JSON.parse(JSON.stringify(msg.ctx ?? {}));   // plain data only
      return vowEvent(actor, msg.event, ctx, `remote:${msg.key}`, { remote: true });
    }
    return false;
  };
  const pct = (v, m) => (Number(m) > 0 ? Math.round((Number(v) / Number(m)) * 100) : 100);
  const lastTurn = new Map();
  Hooks.on("updateCombat", (combat, changes) => {
    if (!combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const key = `${combat.id}:${combat.round}:${combat.turn}`;
    const prev = lastTurn.get(combat.id);
    if (prev?.actor && prev.key !== key) vowEvent(prev.actor, "turnEnd", { combat: { round: combat.round } }, prev.key);
    const actor = combat.combatant?.actor;
    lastTurn.set(combat.id, { actor, key });
    if (actor) vowEvent(actor, "turnStart", { combat: { round: combat.round } }, key);
    for (const c of combat.combatants ?? []) if (c.actor) checkVowDurations(c.actor, { combatId: combat.id, round: combat.round }).catch(() => null);
  });
  Hooks.on("combatStart", (combat) => { for (const c of combat.combatants ?? []) if (c.actor) vowEvent(c.actor, "combatStart", { combat: { round: 1 } }, combat.id); });
  Hooks.on("deleteCombat", (combat) => { lastTurn.delete(combat.id); for (const c of combat.combatants ?? []) if (c.actor) vowEvent(c.actor, "combatEnd", {}, combat.id); });
  Hooks.on("updateWorldTime", (worldTime) => {
    const hour = Math.floor((worldTime % 86400) / 3600);
    for (const a of vowActors()) { checkVowDurations(a, { worldTime }).catch(() => null); vowEvent(a, "time", { time: { hour } }, `${Math.floor(worldTime / 3600)}`); }
  });
  Hooks.on("dnd5e.postUseActivity", (activity, usage, results) => {
    const actor = activity?.actor ?? activity?.item?.actor;
    if (!actor) return;
    const item = activity.item, key = results?.message?.id ?? `${activity.uuid}:${Date.now()}`;
    const ctx = { technique: { name: item?.name, type: item?.flags?.[MODULE_ID]?.technique ? "innate" : item?.type }, activity: { activation: activity.activation?.type },
      item: { name: item?.name, type: item?.type }, weapon: { name: item?.type === "weapon" ? item.name : "" } };
    if (item?.flags?.[MODULE_ID]?.technique || item?.system?.school === "jjk") vowEvent(actor, "techniqueUse", ctx, key);
    if (activity.activation?.type === "reaction") vowEvent(actor, "reaction", ctx, key);
    if (item?.type === "weapon") vowEvent(actor, "weapon", ctx, key);
  });
  Hooks.on("dnd5e.applyDamage", (target, amount, options) => {
    const n = Number(amount) || 0;
    if (n <= 0 || !target) return;
    const msg = options?.originatingMessage;
    const source = msg?.speaker ? ChatMessage.getSpeakerActor?.(msg.speaker) : null;
    const key = `${msg?.id ?? Date.now()}:${target.uuid}`;
    vowEvent(target, "damageTaken", { damage: { amount: n }, source: { uuid: source?.uuid ?? null } }, key);
    if (source && source !== target) vowEvent(source, "damageDealt", { damage: { amount: n }, target: { uuid: target.uuid } }, key);
  });
  Hooks.on("updateActor", (actor, changes) => {
    if (foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value")) {
      const hp = actor.system?.attributes?.hp ?? {};
      vowEvent(actor, "hp", { hp: { value: hp.value, pct: pct(hp.value, hp.max) } }, `hp:${hp.value}`);
    }
    if (foundry.utils.getProperty(changes ?? {}, `flags.${MODULE_ID}.domainState.open`) === true)
      vowEvent(actor, "domainOpen", { domain: { open: true } }, actor.getFlag(MODULE_ID, "domainState")?.openingId ?? `${Date.now()}`);
  });
  Hooks.on("updateItem", (item, changes) => {
    const actor = item?.parent;
    if (!actor || !item.flags?.[MODULE_ID]?.cePool || !foundry.utils.hasProperty(changes ?? {}, "system.uses.spent")) return;
    const value = poolValue(item), max = poolMax(item);
    vowEvent(actor, "ce", { ce: { value, pct: pct(value, max) } }, `ce:${value}`);
  });
  Hooks.on("createActiveEffect", (effect) => {
    const actor = effect?.parent;
    if (actor?.documentName !== "Actor") return;
    for (const id of effect.statuses ?? []) vowEvent(actor, "condition", { condition: { id } }, `${effect.id}:${id}`);
  });
  Hooks.on("dnd5e.restCompleted", (actor, result) => { if (actor) vowEvent(actor, "rest", { rest: { long: !!result?.longRest } }, `${Date.now()}`); });
  Hooks.on("dnd5e.restCompleted", (actor, result) => { futureAndPastRest(actor, result).catch((err) => reportError("future and past", err)); });
  Hooks.on("jjk5e.summoned", (summoner, entry) => vowEvent(summoner, "summon", { summon: { name: entry?.name ?? "", count: 1 } }, entry?.id));
  Hooks.on("jjk5e.summonEnded", (summoner, entry) => vowEvent(summoner, "summonEnd", { summon: { name: entry?.name ?? "", count: 0 } }, `${entry?.id}:${entry?.state}`));
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const b = html?.querySelector?.("[data-jjk5e-vow-review]");
    if (b) b.addEventListener("click", () => openVowManager());
  });
}
let JJKVowManager = null;
/** GM: every vow that waits for a decision, across the world. */
function openVowManager() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  JJKVowsClass ??= makeVowClass();
  JJKVowManager ??= new JJKVowsClass({ id: "jjk5e-vow-manager" });
  VOW_APPS.set("world", JJKVowManager);
  return JJKVowManager.render({ force: true });
}
let JJKVowsClass = null;
function openVows(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKVowsClass ??= makeVowClass();
  let app = VOW_APPS.get(actor.uuid);
  if (!app) { app = new JJKVowsClass({ id: `jjk5e-vows-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; VOW_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}

/** Arrow keys move between tabs; Enter or Space activates focusable clickable rows. */
function bindTabKeys(root) {
  const list = root?.querySelector?.(".jjk-tabs");
  list?.addEventListener?.("keydown", (ev) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
    const tabs = [...list.querySelectorAll("button")];
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    ev.preventDefault();
    const n = ev.key === "Home" ? 0 : ev.key === "End" ? tabs.length - 1 : (i + (ev.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    tabs[n].focus(); tabs[n].click();
  });
  for (const row of root?.querySelectorAll?.(".jjk-clickable[tabindex]") ?? []) {
    // Only the row itself: Enter on a button inside it (mission Pass/Fail) must press that button.
    row.addEventListener("keydown", (ev) => { if (ev.target === row && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); row.click(); } });
  }
}

function makeCareerClass() {
  const Base = foundry.applications.api.ApplicationV2;
  return class JJKCareer extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return liveActor(this._jjkActor); }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-career"], window: { icon: "fas fa-medal", resizable: true },
      position: { width: 540, height: "auto" },
      actions: {
        careerTab: function (ev, el) { if (this.tab === el.dataset.tab) return; this.tab = el.dataset.tab; this._focusTab = true; this.render(); },
        rec: function () { addRecommendation(this.actor); },
        semi: function () { setSemi(this.actor); },
        promote: function () { return promote(this.actor, 1); },
        overrideGrade: function () { return overridePromotion(this.actor); },
        demote: function () { promote(this.actor, -1); },
        mission: function () { generateMission({ actors: [this.actor], grade: getCareer(this.actor).grade, trial: getCareer(this.actor).semi }); },
        missionFull: function () { generateMission(); },
        pass: function (ev, el) { resolveMission(this.actor, el.closest("[data-id]").dataset.id, "pass"); },
        fail: function (ev, el) { resolveMission(this.actor, el.closest("[data-id]").dataset.id, "fail"); },
        open: async function (ev, el) { (await fromUuid(el.dataset.uuid))?.sheet?.render(true); },
        rep: function (ev, el) { return setReputation(this.actor, el.dataset.f, Number(el.dataset.d)); },
        addRepGroup: async function () {
          if (!game.user.isGM) return;
          const name = await promptField(t("Career.AddGroup"),
            `<label>${t("Career.Faction")} <input name="group" maxlength="80" required></label>`, "group");
          return addReputationGroup(name);
        },
        removeRepGroup: async function (ev, el) {
          if (!game.user.isGM) return;
          const group = reputationGroups().find(entry => entry.id === el.dataset.f && !entry.archived);
          if (!group || !await confirmDialog(t("Career.RemoveGroup"),
            `<p>${esc(t("Career.RemoveGroupConfirm", { name: factionLabel(group) }))}</p>`)) return;
          return removeReputationGroup(group.id);
        }
      }
    };
    get title() { return `${t("Career.Title")} — ${this.actor?.name ?? ""}`; }
    async _renderHTML() {
      const tab = this.tab ?? "grade";
      const c = getCareer(this.actor);
      const gm = game.user.isGM;
      const icons = { grade: "fa-medal", missions: "fa-scroll", rep: "fa-scale-balanced" };
      const active = (c.missions ?? []).filter((m) => m.status === "active").length;
      const tabs = ["grade", "missions", "rep"].map((k) => `<button type="button" role="tab" data-action="careerTab" data-tab="${k}" aria-selected="${tab === k}" tabindex="${tab === k ? 0 : -1}" class="${tab === k ? "active" : ""}"><i class="fas ${icons[k]}"></i> ${t(`Career.Tab.${k}`)}${k === "missions" && active ? ` <span class="jjk-count">${active}</span>` : ""}</button>`).join("");
      let body = "";
      if (tab === "grade") {
        const st = promotionStatus(this.actor);
        const steps = st.steps.map((s) => `<li class="${s.done ? "done" : ""}"><i class="fas fa-${s.done ? "check" : "circle"}"></i> ${esc(s.label)}</li>`).join("");
        body = `<div class="jjk-grade"><span class="jjk-grade-badge g${c.grade}">${esc(gradeLabel(c.grade))}</span>
          ${c.semi ? `<span class="jjk-chip on">${t("Career.SemiOf", { grade: gradeLabel(nextGrade(c.grade)) })}</span>` : ""}</div>
          ${st.target ? `<h4>${t("Career.Next", { grade: gradeLabel(st.target) })}</h4>${steps ? `<ul class="jjk-steps">${steps}</ul>` : `<p class="hint">${t("Career.DirectPromotion")}</p>`}` : ""}
          ${c.recs.length ? `<p><strong>${t("Career.Recs")}:</strong> ${c.recs.map((r) => esc(r.name)).join(", ")}</p>` : ""}
          <p class="hint">${t("Career.RecRule")}</p>
          ${gm ? `<div class="btns">${st.steps.length ? `<button type="button" data-action="rec"><i class="fas fa-signature"></i> ${t("Career.AddRec")}</button>
            <button type="button" data-action="semi" ${c.recs.length >= 2 && !c.semi ? "" : "disabled"}>${t("Career.MakeSemi")}</button>` : ""}
            <button type="button" data-action="promote" ${st.ready ? "" : "disabled"}><i class="fas fa-angles-up"></i> ${t("Career.Promote")}</button>
            ${st.target && !st.ready ? `<button type="button" data-action="overrideGrade"><i class="fas fa-medal"></i> ${t("Career.Override")}</button>` : ""}
            <button type="button" data-action="demote" data-tooltip="${t("Career.Demote")}" aria-label="${t("Career.Demote")}"><i class="fas fa-angles-down" aria-hidden="true"></i></button></div>` : ""}
          <h4>${t("Career.History")}</h4><ul class="jjk-history">${c.history.map((h) => `<li>${esc(h.text)}</li>`).join("") || "<li>—</li>"}</ul>`;
      } else if (tab === "missions") {
        body = (gm ? `<div class="btns"><button type="button" data-action="mission"><i class="fas fa-dice"></i> ${t("Mission.ForActor")}</button>
          <button type="button" data-action="missionFull"><i class="fas fa-users"></i> ${t("Mission.Generate")}</button></div>` : "")
          + `<ul class="jjk-missions">${c.missions.map((m) => `<li data-id="${m.id}" class="${m.status}">${m.journal
              ? `<button type="button" class="jjk-mission-open" data-action="open" data-uuid="${m.journal}" title="${t("Mission.Open")}"><strong>${esc(m.title)}</strong> <i class="fas fa-book-open jjk-open-hint" aria-hidden="true"></i></button>`
              : `<strong>${esc(m.title)}</strong>`}
            <span class="jjk-chip">${t(`Mission.Status.${m.status}`)}</span>${m.trial ? ` <span class="jjk-chip on">${t("Mission.Trial")}</span>` : ""}
            <br><span class="hint">${t("Mission.Reward")}: ${fmtMoney(m.reward)}</span>
            ${gm && m.status === "active" ? `<div class="btns"><button type="button" data-action="pass">${t("Mission.Pass")}</button>
              <button type="button" data-action="fail">${t("Mission.Fail")}</button></div>` : ""}</li>`).join("") || `<li class="hint">${t("Mission.None")}</li>`}</ul>`;
      } else {
        const groups = reputationGroups().filter(group => !group.archived);
        body = (gm ? `<div class="btns"><button type="button" data-action="addRepGroup"><i class="fas fa-plus"></i> ${t("Career.AddGroup")}</button></div>` : "")
          + `<table class="jjk-rep"><thead><tr><th>${t("Career.Faction")}</th><th class="num">${t("Career.Score")}</th><th>${t("Career.Standing")}</th>${gm ? "<th></th>" : ""}</tr></thead><tbody>${groups.map(group => {
          const f = esc(group.id), label = esc(factionLabel(group));
          const v = clamp(Number(c.rep[group.id]) || 0, -5, 5);
          const tone = v >= 2 ? "pos" : v <= -2 ? "neg" : "mid";
          const meter = `<span class="jjk-rep-meter" aria-hidden="true"><span class="${v < 0 ? "neg" : "pos"}" style="${v < 0 ? `right:50%;width:${Math.abs(v) * 10}%` : `left:50%;width:${v * 10}%`}"></span></span>`;
          return `<tr class="${tone}" data-f="${f}"><td class="name">${label}</td><td class="num">${sgn(v)}</td><td><span class="jjk-rep-label">${t(`Rep.${REP_LABELS[v + 5]}`)}</span>${meter}</td>
            ${gm ? `<td class="ctl"><button type="button" data-action="rep" data-f="${f}" data-d="-1" ${v <= -5 ? "disabled" : ""} aria-label="−1 ${label}">−</button><button type="button" data-action="rep" data-f="${f}" data-d="1" ${v >= 5 ? "disabled" : ""} aria-label="+1 ${label}">+</button><button type="button" data-action="removeRepGroup" data-f="${f}" aria-label="${t("Career.RemoveGroup")} ${label}" title="${t("Career.RemoveGroup")}"><i class="fas fa-trash" aria-hidden="true"></i></button></td>` : ""}</tr>`;
        }).join("") || `<tr><td colspan="${gm ? 4 : 3}">${t("Career.NoGroups")}</td></tr>`}</tbody></table>`;
      }
      return `<section class="jjk-panel"><nav class="jjk-tabs" role="tablist" aria-label="${t("Career.Title")}">${tabs}</nav><div class="jjk-tab-body" role="tabpanel">${body}</div></section>`;
    }
    _replaceHTML(result, content) {
      content.innerHTML = result; bindTabKeys(content);
      if (this._focusTab) { this._focusTab = false; content.querySelector(".jjk-tabs button.active")?.focus(); }
    }
  };
}
let JJKCareerClass = null;
function openCareer(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKCareerClass ??= makeCareerClass();
  let app = CAREER_APPS.get(actor.uuid);
  if (!app) { app = new JJKCareerClass({ id: `jjk5e-career-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; CAREER_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}

/* ---- Character sheet strip ---------------------------------------------------------------- */

function addSheetStrip(app, element) {
  const actor = app?.actor ?? app?.document;
  if (actor?.documentName !== "Actor" || actor.type !== "character" || !actor.isOwner) return;
  let enabled = true;
  try { enabled = setting("sheetStrip"); } catch { /* */ }
  if (!enabled) return;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  if (!root?.querySelector) return;
  root.querySelector(".jjk5e-strip")?.remove();
  const pool = findPool(actor);
  const c = getCareer(actor);
  const vows = getVows(actor).filter((v) => v.active && !v.broken);
  const strip = document.createElement("div");
  strip.className = "jjk5e-strip jjk-sheetcard";
  const value = pool ? poolValue(pool) : 0, max = pool ? poolMax(pool) : 0;
  const pct = max ? Math.round((value / max) * 100) : 0;
  const ro = Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0;
  const bt = Number(actor.getFlag(MODULE_ID, "breakthroughs")) || 0;
  const noClass = !actor.items.some((i) => i.type === "class");
  const sb = (a, icon, label, cls = "") => `<button type="button" data-a="${a}" class="${cls}" title="${esc(label)}" aria-label="${esc(label)}"><i class="${icon}"></i><span>${esc(label)}</span></button>`;
  strip.innerHTML = `<div class="jjk-sc-head"><img src="${ICONS}/seal-ju.svg" alt=""><span>Jujutsu Kaisen</span>
      <button type="button" data-a="panel" class="jjk-sc-open" title="${t("Panel.Open")}" aria-label="${t("Panel.Open")}"><i class="fas fa-yin-yang"></i></button></div>
    ${pool ? `<div class="jjk-sc-ce ${pct <= 25 ? "low" : ""}"><span class="jjk-sc-lbl">${t("CE.Short")}</span>
      <button type="button" data-a="ce-" title="−1" aria-label="−1">−</button>
      <strong>${value}</strong><em>/ ${max}</em>
      <button type="button" data-a="ce+" title="+1" aria-label="+1">+</button>
      <div class="jjk-bar"><div class="fill" style="width:${pct}%"></div></div></div>` : ""}
    <div class="jjk-sc-chips">
      <button type="button" data-a="career" class="jjk-grade-badge g${c.grade}" title="${t("Career.Title")}">${esc(gradeLabel(c.grade))}${c.semi ? "*" : ""}</button>
      <button type="button" data-a="school" class="jjk-sc-school ${getSchool(actor).role || "none"}" title="${esc(schoolLabel(actor) || t("School.Title"))}"><i class="fas fa-${getSchool(actor).role === "teacher" ? "chalkboard-user" : "graduation-cap"}"></i> ${esc(schoolLabel(actor) || t("School.Set"))}</button>
      <button type="button" data-a="vows" title="${t("Vow.Title")}"><i class="fas fa-handshake"></i> ${vows.length}/${vowLimit(actor)}</button>
      ${((n) => n ? `<button type="button" data-a="cleanup" title="${t("Cleanup.Title")}"><i class="fas fa-broom"></i> ${n}</button>` : "")(techniqueEffectsOf(actor).length)}
      ${hasTransfiguration(actor) ? `<button type="button" data-a="transfig" title="${t("Transfig.Reserve")}"><i class="fas fa-users"></i> ${transfigReserveOf(actor).length}/${transfigCapOf(actor)}</button>` : ""}
      ${activeEntries(SUMMONS.readRegistry(actor)).length ? `<button type="button" data-a="summons" title="${t("Summon.Manager")}"><i class="fas fa-ghost"></i> ${activeEntries(SUMMONS.readRegistry(actor)).length}</button>` : ""}
      <span title="${t("Breakthrough.Name")}"><i class="fas fa-bolt-lightning"></i> ${bt}</span>
      ${ro ? `<span class="warn" title="${t("Output.Reduced")}">RO ${ro}</span>` : ""}
      ${inBurnout(actor) ? `<span class="danger">${t("Burnout.Name")}</span>` : ""}
    </div>
    <div class="jjk-sc-grid">
      ${sb("create", "fas fa-user-plus", t("Create.Button"), noClass ? "jjk-primary" : "")}
      ${sb("pointbuy", "fas fa-dice-d20", t("PointBuy.Title"))}
      ${isHeavenlyOnly(actor) ? "" : sb("technique", "fas fa-hand-sparkles", t("Sheet.Technique"))}
      ${sb("levelup", "fas fa-angles-up", t("Sheet.LevelUp"))}
      ${sb("leveldown", "fas fa-angles-down", t("Sheet.LevelDown"))}
      ${sb("rest", "fas fa-bed", t("Sheet.ShortRest"))}
      ${sb("hotbar", "fas fa-table-cells", t("Sheet.Hotbar"))}
    </div>`;
  strip.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-a]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const fn = { "ce-": () => spendCE(actor, 1, t("CE.Name")), "ce+": () => spendCE(actor, -1, t("CE.Regained")),
      career: () => openCareer(actor), vows: () => openVows(actor), summons: () => openSummons(actor), panel: () => openPanel(actor),
      technique: () => chooseTechnique(actor), rest: () => shortRestCE(actor), hotbar: () => fillHotbar(actor),
      create: () => createCharacterWizard(actor), school: () => editSchool(actor), pointbuy: () => pointBuy(actor), levelup: () => levelUp(actor), leveldown: () => levelDown(actor),
      transfig: () => openTransfigReserve(actor), cleanup: () => clearTechniqueEffects(actor) }[b.dataset.a];
    if (fn) Promise.resolve(fn()).catch((err) => reportError(`sheet ${b.dataset.a}`, err));
  });
  strip.querySelectorAll("button").forEach((b) => b.classList.add("always-interactive"));
  // dnd5e 5/6 sheet: inside the sidebar card (the header is covered by the ability badges)
  const side = root.querySelector(".sidebar .card .stats") ?? root.querySelector(".sidebar .card");
  if (side) { strip.classList.add("in-sidebar"); side.append(strip); return; }
  const anchor = root.querySelector(".sheet-header, header.sheet-header, .window-content > header");
  if (anchor) anchor.after(strip);
  else (root.querySelector(".window-content") ?? root).prepend?.(strip);
}

/* ---- Cursed Energy meter in the native sheet format ---------------------------------------- */

const CE_EDIT = /^\s*([+=-]?)\s*(\d+(?:[.,]\d+)?)\s*$/;
/** Parse what a player types in the CE meter: "15" or "=15" sets, "+3" regains, "-2" spends. */
function parseCEInput(text, current) {
  const m = CE_EDIT.exec(String(text ?? "").replace("−", "-"));
  if (!m) return null;
  const n = Number(m[2].replace(",", "."));
  if (!Number.isFinite(n)) return null;
  if (m[1] === "+") return { delta: -n };
  if (m[1] === "-") return { delta: n };
  return { set: n, delta: Math.round((current - n) * 1000) / 1000 };
}
function ceFmt(n) { return Number.isInteger(n) ? String(n) : (Math.round(n * 10) / 10).toLocaleString(game.i18n.lang); }
function ceReserved(pool) {
  return ceLedger(pool).filter((x) => x.state === "reserved" || x.state === "review").reduce((sum, x) => sum + (Number(x.cost) || 0), 0);
}
function ceLowThreshold() {
  try { return (Number(game.settings.get(MODULE_ID, "sealedLowCE")) || 25) / 100; } catch { return 0.25; }
}
/** State of the meter: everything the markup needs, without touching the DOM (tested). */
function ceMeterState(actor) {
  const pool = findPool(actor);
  if (!pool) return null;
  const value = poolValue(pool), max = poolMax(pool);
  const reserved = Math.min(ceReserved(pool), value);
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return {
    pool, value, max, reserved,
    pct: Math.round(pct * 10) / 10,
    reservedPct: max > 0 ? Math.round((reserved / max) * 1000) / 10 : 0,
    pending: cePending(pool),
    low: max > 0 && value > 0 && value / max <= ceLowThreshold(),
    empty: value <= 0,
    editable: actor.isOwner
  };
}
async function commitCEInput(actor, text) {
  const st = ceMeterState(actor);
  if (!st) return false;
  const change = parseCEInput(text, st.value);
  if (!change) { if (String(text ?? "").trim()) ui.notifications.warn(t("CE.EditInvalid")); return false; }
  if (st.pending) { ui.notifications.warn(t("CE.PendingLocked")); return false; }
  if ("set" in change && game.user.isGM && !ceAuthorityEnabled()) return setExactCE(actor, change.set);
  if (!change.delta) return false;
  return spendCE(actor, change.delta, change.delta > 0 ? t("CE.Spent") : t("CE.Regained"));
}
/** A Cursed Energy meter built like D&D5e's own HP/HD meters, so it sits in the sheet's grid and theme. */
function addCEMeter(app, element) {
  const actor = app?.actor ?? app?.document;
  if (actor?.documentName !== "Actor" || !["character", "npc"].includes(actor.type)) return;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  if (!root?.querySelector) return;
  let enabled = true;
  try { enabled = setting("ceMeter") !== false; } catch { /* */ }
  root.querySelector(".jjk-ce-group")?.remove();
  const st = enabled && actor.testUserPermission?.(game.user, "OBSERVER") !== false ? ceMeterState(actor) : null;
  root.classList.toggle("jjk-has-ce-meter", !!st);
  if (!st) return;
  // Character: under Hit Dice in the sidebar. NPC: under the HP block in the header.
  const anchor = actor.type === "character"
    ? root.querySelector(".sidebar .meter.hit-dice")?.closest(".meter-group")
    : (root.querySelector(".sheet-header .right .meter.split") ?? root.querySelector(".sheet-header .meter.hit-points"));
  if (!anchor) return;
  const group = document.createElement("div");
  group.className = "meter-group jjk-ce-group";
  const states = [st.low && "low", st.empty && "empty", st.pending && "pending"].filter(Boolean).join(" ");
  const tip = [t("CE.Name") + ": " + ceFmt(st.value) + " / " + ceFmt(st.max),
    st.reserved ? t("CE.ReservedNote", { n: ceFmt(st.reserved) }) : "",
    st.editable && !st.pending ? t("CE.EditHint") : st.pending ? t("CE.PendingLocked") : ""].filter(Boolean).join(" · ");
  group.innerHTML = `<div class="label roboto-condensed-upper"><span>${esc(t("CE.Name"))}</span>
      ${st.editable ? `<span class="jjk-ce-steps">
        <button type="button" class="unbutton always-interactive" data-jjk-ce="spend" data-tooltip="${esc(t("CE.SpendOne"))}" aria-label="${esc(t("CE.SpendOne"))}"><i class="fas fa-minus" inert></i></button>
        <button type="button" class="unbutton always-interactive" data-jjk-ce="regain" data-tooltip="${esc(t("CE.RegainOne"))}" aria-label="${esc(t("CE.RegainOne"))}"><i class="fas fa-plus" inert></i></button>
        <button type="button" class="config-button unbutton always-interactive" data-jjk-ce="panel" data-tooltip="${esc(t("Panel.OpenFull"))}" aria-label="${esc(t("Panel.OpenFull"))}"><i class="fas fa-cog" inert></i></button>
      </span>` : ""}</div>
    <div class="meter sectioned meter-lg jjk-cursed-energy ${states}">
      <div class="progress jjk-cursed-energy" role="meter" aria-valuemin="0" aria-valuenow="${st.value}" aria-valuemax="${st.max}"
           aria-label="${esc(t("CE.Name"))}" data-tooltip="${esc(tip)}" ${st.editable && !st.pending ? 'tabindex="0"' : ""}
           style="--bar-percentage: ${st.pct}%; --jjk-reserved: ${st.reservedPct}%">
        <div class="label">
          <span class="value">${ceFmt(st.value)}</span><span class="separator">&sol;</span><span class="max">${ceFmt(st.max)}</span>
          ${st.reserved ? `<span class="bonus" title="${esc(t("CE.ReservedNote", { n: ceFmt(st.reserved) }))}"><i class="fas fa-lock" inert></i> ${ceFmt(st.reserved)}</span>` : ""}
        </div>
        ${st.editable ? `<input type="text" class="jjk-ce-input always-interactive" inputmode="decimal" placeholder="0" value="${ceFmt(st.value)}" aria-label="${esc(t("CE.EditHint"))}" hidden>` : ""}
      </div>
    </div>`;
  anchor.after(group);
  if (!st.editable) return;
  const bar = group.querySelector('[role="meter"]'), input = group.querySelector(".jjk-ce-input"), label = bar.querySelector(".label");
  const open = () => {
    if (st.pending) { ui.notifications.warn(t("CE.PendingLocked")); return; }
    label.hidden = true; input.hidden = false; input.value = ceFmt(st.value); input.focus(); input.select();
  };
  const close = () => { input.hidden = true; label.hidden = false; };
  let committing = false;
  const commit = async () => {
    if (committing) return;
    committing = true;
    const text = input.value;
    close();
    try { if (text.trim() !== ceFmt(st.value)) await commitCEInput(actor, text); }
    catch (err) { reportError("CE meter", err); }
    finally { committing = false; }
  };
  bar.addEventListener("click", (ev) => { if (ev.target === input) return; ev.stopPropagation(); open(); });
  bar.addEventListener("keydown", (ev) => { if (ev.target !== input && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); open(); } });
  // The input has no name: keep its events away from the sheet form so nothing else is submitted.
  for (const type of ["change", "input"]) input.addEventListener(type, (ev) => ev.stopPropagation());
  input.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Enter") { ev.preventDefault(); commit(); }
    else if (ev.key === "Escape") { ev.preventDefault(); close(); bar.focus(); }
  });
  input.addEventListener("blur", () => { if (!input.hidden) commit(); });
  group.querySelector(".jjk-ce-steps")?.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-jjk-ce]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const run = { spend: () => spendCE(actor, 1, t("CE.Spent")), regain: () => spendCE(actor, -1, t("CE.Regained")), panel: () => openPanel(actor) }[b.dataset.jjkCe];
    if (run) Promise.resolve(run()).catch((err) => reportError("CE meter", err));
  });
}

/* ---- NPC quick tools: cursed energy, breakthroughs, RCT, multiattack (NPC sheet header) ---- */
/** Default CE pool for an NPC: the same band as generated sorcerers (3 × CR + 4, at least 4). */
const npcCEDefault = (actor) => Math.max(4, Math.round((Number(actor?.system?.details?.cr) || 0) * 3 + 4));
async function addNpcCE(actor, max = null) {
  if (!actor?.isOwner || findPool(actor)) return null;
  max ??= await promptNumber(t("NpcQuick.CE"), t("NpcQuick.CEHow", { n: npcCEDefault(actor) }), npcCEDefault(actor));
  max = Math.floor(Number(max));
  if (!Number.isFinite(max) || max < 1) return null;
  const [pool] = await actor.createEmbeddedDocuments("Item", [{ name: "Cursed Energy (NPC)", type: "feat", img: `${ICONS}/ce.svg`,
    system: { description: { value: `<p>${t("Sorcerer.Pool")}</p>` }, type: { value: "monster", subtype: "" }, activities: {},
      uses: { max: String(max), spent: 0, recovery: [{ period: "lr", type: "recoverAll" }] } },
    flags: { jjk5e: { cePool: true } } }]);
  if (!actor.getFlag(MODULE_ID, "ceAbility")) await actor.setFlag(MODULE_ID, "ceAbility", "wis");
  return pool ?? null;
}
/**
 * NPCs that use cursed energy: shikigami, generated sorcerers, NPCs with a JJK technique or JJK class (except
 * Heavenly Restriction alone) or a chosen CE ability. Cursed spirits generated by the module use recharge techniques
 * instead and are left alone unless they get one of the above.
 */
function npcUsesCE(actor) {
  if (actor?.type !== "npc") return false;
  const f = actor.flags?.[MODULE_ID] ?? {};
  if (f.shikigami || f.generatedSorcerer || f.ceAbility) return true;
  const items = [...(actor.items ?? [])];
  if (items.some((i) => i.flags?.[MODULE_ID]?.technique || i.flags?.[MODULE_ID]?.cePool)) return true;
  return items.some((i) => i.type === "class" && i.system?.identifier !== "heavenly-restriction"
    && (i.flags?.[MODULE_ID] || String(i._stats?.compendiumSource ?? i.flags?.core?.sourceId ?? "").includes(`${MODULE_ID}.`)));
}
const npcCEBusy = new Set();
/** Active GM: give a cursed energy pool (3 × CR + 4) to a sorcerer or shikigami NPC that has none. */
async function ensureNpcCE(actor) {
  if (!actor || actor.pack || !isActiveGM() || !npcUsesCE(actor) || findPool(actor) || npcCEBusy.has(actor.uuid)) return null;
  npcCEBusy.add(actor.uuid);
  try { return await addNpcCE(actor, npcCEDefault(actor)); }
  catch (err) { reportError("NPC cursed energy", err); return null; }
  finally { npcCEBusy.delete(actor.uuid); }
}
/** Every NPC of the world and of the scenes' unlinked tokens; returns how many got a pool. */
async function ensureAllNpcCE() {
  if (!isActiveGM()) return 0;
  const seen = new Map();
  for (const a of game.actors ?? []) seen.set(a.uuid, a);
  // An unlinked token inherits its base actor's items: give the pool to the base, so a token never ends up with two.
  for (const scene of game.scenes ?? []) for (const tk of scene.tokens ?? []) {
    if (!tk.actorLink && tk.actor && !tk.baseActor) seen.set(tk.actor.uuid, tk.actor);
  }
  let n = 0;
  for (const a of seen.values()) if (await ensureNpcCE(a)) n++;
  return n;
}
Hooks.on("createActor", (actor) => { ensureNpcCE(actor); });
Hooks.on("createItem", (item) => { if (item.parent?.documentName === "Actor") ensureNpcCE(item.parent); });
Hooks.on("createToken", (token) => { if (!token.actorLink) ensureNpcCE(token.baseActor ?? token.actor); });

/** Things a multiattack can repeat: weapons and features with an attack or save activity. */
function multiattackChoices(actor) {
  const acts = (i) => [...(i.system?.activities?.values?.() ?? Object.values(i.system?.activities ?? {}))];
  return actor.items.filter((i) => !i.flags?.jjk5e?.multiattack && ["weapon", "feat"].includes(i.type)
    && acts(i).some((a) => ["attack", "save"].includes(a.type)));
}
/** Text of a multiattack: N uses of one attack, or N attacks in any mix. */
function multiattackText(count, item) {
  return item ? t("NpcQuick.MultiText", { n: count, name: item.name }) : t("NpcQuick.MultiAny", { n: count });
}
async function setNpcMultiattack(actor, input = null) {
  if (!actor?.isOwner) return null;
  const existing = actor.items.find((i) => i.flags?.jjk5e?.multiattack);
  const choices = multiattackChoices(actor);
  input ??= await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("NpcQuick.Multi") },
    content: `<label>${t("NpcQuick.MultiCount")}<input type="number" name="count" min="2" max="8" step="1" value="${existing?.flags.jjk5e.multiattack.count ?? 2}"></label>
      <label>${t("NpcQuick.MultiWith")}<select name="item"><option value="">${t("NpcQuick.MultiAnyOption")}</option>
      ${choices.map((i) => `<option value="${i.id}" ${existing?.flags.jjk5e.multiattack.itemId === i.id ? "selected" : ""}>${esc(i.name)}</option>`).join("")}</select></label>`,
    ok: { label: t("NpcQuick.Save"), callback: (e, b) => ({ count: b.form.elements.count.value, itemId: b.form.elements.item.value }) } });
  if (!input) return null;
  const count = clamp(Math.floor(Number(input.count) || 0), 2, 8);
  const item = input.itemId ? choices.find((i) => i.id === input.itemId) ?? null : null;
  const data = { name: t("NpcQuick.MultiName"), type: "feat", img: "icons/svg/sword.svg",
    system: { description: { value: `<p>${esc(multiattackText(count, item))}</p>` }, type: { value: "monster", subtype: "" },
      activities: { jjkMultiattack00: { _id: "jjkMultiattack00", type: "utility", name: t("NpcQuick.MultiName"),
        activation: { type: "action", value: 1 } } } },
    flags: { jjk5e: { multiattack: { count, itemId: item?.id ?? null } } } };
  if (existing) { await existing.update({ name: data.name, "system.description.value": data.system.description.value, "flags.jjk5e.multiattack": data.flags.jjk5e.multiattack }); return existing; }
  const [created] = await actor.createEmbeddedDocuments("Item", [data]);
  return created ?? null;
}
/** Quick row in the NPC header (owners only): give CE, breakthroughs −/+ (GM), unlock RCT, set multiattack. */
function addNpcQuick(app, element) {
  const actor = app?.actor ?? app?.document;
  if (actor?.documentName !== "Actor" || actor.type !== "npc" || !actor.isOwner) return;
  let enabled = true;
  try { enabled = setting("npcQuick") !== false; } catch { /* */ }
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  if (!root?.querySelector) return;
  root.querySelector(".jjk-npc-quick")?.remove();
  if (!enabled) return;
  const anchor = root.querySelector(".jjk-ce-group") ?? root.querySelector(".sheet-header .right .meter.split")
    ?? root.querySelector(".sheet-header .meter.hit-points");
  if (!anchor) return;
  const pool = findPool(actor);
  const bt = ledgerTotal(readLedger(actor.flags?.[MODULE_ID]));
  const rct = hasCompleteRCT(actor) || !!actor.getFlag(MODULE_ID, "rctUnlocked");
  const multi = actor.items.find((i) => i.flags?.jjk5e?.multiattack);
  const gm = game.user?.isGM;
  const btn = (a, icon, label, extra = "") => `<button type="button" class="unbutton always-interactive" data-jjk-npc="${a}" data-tooltip="${esc(label)}" aria-label="${esc(label)}" ${extra}><i class="${icon}" inert></i></button>`;
  const row = document.createElement("div");
  row.className = "jjk-npc-quick";
  row.innerHTML = `
    ${pool ? "" : `<button type="button" class="jjk-npc-chip always-interactive" data-jjk-npc="ce"><i class="fas fa-fire-flame-curved" inert></i> ${esc(t("NpcQuick.CE"))}</button>`}
    <span class="jjk-npc-chip" data-tooltip="${esc(t("Breakthrough.Name"))}"><i class="fas fa-bolt-lightning" inert></i> ${bt}
      ${gm ? btn("bt-", "fas fa-minus", t("NpcQuick.BTLess")) + btn("bt+", "fas fa-plus", t("NpcQuick.BTMore")) : ""}</span>
    ${rct ? `<span class="jjk-npc-chip on"><i class="fas fa-heart-pulse" inert></i> RCT</span>`
      : `<button type="button" class="jjk-npc-chip always-interactive" data-jjk-npc="rct" data-tooltip="${esc(t("NpcQuick.RCT"))}"><i class="fas fa-heart-pulse" inert></i> RCT</button>`}
    <button type="button" class="jjk-npc-chip always-interactive ${multi ? "on" : ""}" data-jjk-npc="multi" data-tooltip="${esc(multi ? multi.system?.description?.value?.replace(/<[^>]+>/g, "") ?? "" : t("NpcQuick.Multi"))}">
      <i class="fas fa-hand-fist" inert></i> ${multi ? `×${multi.flags.jjk5e.multiattack.count}` : esc(t("NpcQuick.MultiShort"))}</button>`;
  anchor.after(row);
  row.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-jjk-npc]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const run = { ce: () => addNpcCE(actor), "bt+": () => addBreakthrough(actor, 1, t("NpcQuick.Reason")),
      "bt-": () => addBreakthrough(actor, -1, t("NpcQuick.Reason")), rct: () => unlockRCT(actor, t("NpcQuick.Reason")),
      multi: () => setNpcMultiattack(actor) }[b.dataset.jjkNpc];
    if (run) Promise.resolve(run()).catch((err) => reportError("NPC quick", err));
  });
}

/* ---- 2.26 character tools (scripts/jjk5e-character-tools.mjs): archetypes, level target, review, undo,
        group rest, GM table panel, sorcerer builds, multiattack rolls, rules reference ---- */
const archetypeLabel = (a) => t(`Tools.Archetype.${a.id}`);

/** Apply an archetype to a character with no class yet: standard-array abilities, CE ability, then its class. */
async function applyArchetype(actor, id = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner || actor.type !== "character") return false;
  if (hasType(actor, "class")) { ui.notifications.warn(t("Tools.ArchetypeHasClass")); return false; }
  id ??= await promptField(t("Tools.ArchetypeTitle"), `<p>${t("Tools.ArchetypeHint")}</p><select name="a" style="width:100%">${
    ARCHETYPES.map((a) => `<option value="${a.id}">${esc(archetypeLabel(a))} — ${esc(a.className)}</option>`).join("")}</select>`, "a");
  const a = archetype(id);
  if (!a || !actor.isOwner || hasType(actor, "class")) return false;
  await actor.update({ ...archetypeAbilityUpdate(a), [`flags.${MODULE_ID}.pointBuyDone`]: true,
    ...(a.ceAbility ? { "system.attributes.spellcasting": a.ceAbility, [`flags.${MODULE_ID}.ceAbility`]: a.ceAbility } : {}) });
  const pack = jjkPack("jjk5e-classes");
  const doc = pack ? (await pack.getDocuments()).find((d) => d.type === "class" && d.name === a.className) : null;
  if (!doc) { ui.notifications.warn(t("Tools.ArchetypeNoClass", { name: a.className })); return true; }
  return addWithAdvancement(actor, doc);
}

/** Raise the first class to a target level in one dnd5e level change (its manager walks every level). */
async function levelToTarget(actor, target = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  const classes = actor.items.filter((i) => i.type === "class");
  if (!classes.length) { ui.notifications.warn(t("LevelUp.NoClass")); return false; }
  let cls = classes[0];
  if (classes.length > 1) {
    const id = await promptField(t("Tools.LevelTo"), `<p>${t("LevelUp.Which")}</p><select name="cls" style="width:100%">${
      classes.map((c) => `<option value="${c.id}">${esc(c.name)} (${c.system.levels})</option>`).join("")}</select>`, "cls");
    cls = actor.items.get(id);
    if (!cls) return false;
  }
  target ??= await promptNumber(t("Tools.LevelTo"), t("Tools.LevelToHint", { level: characterLevel(actor) }), Math.min(20, characterLevel(actor) + 1));
  const delta = levelsToAdd(characterLevel(actor), target);
  if (!delta) return false;
  const AM = globalThis.dnd5e?.applications?.advancement?.AdvancementManager;
  if (!AM || game.settings.get("dnd5e", "disableAdvancements")) { ui.notifications.warn(t("LevelUp.NeedAdvancements")); return false; }
  const manager = AM.forLevelChange(actor, cls.id, delta);
  if (manager.steps.length) return manager.render({ force: true });
  await cls.update({ "system.levels": cls.system.levels + delta });
  await syncTechnique(actor);
  await applyScaling(actor);
  return true;
}

/** Plain snapshot of an actor for reviewCharacter. */
function reviewSnapshot(actor) {
  const pool = findPool(actor);
  const tech = canonicalTechnique(actor.getFlag(MODULE_ID, "technique"));
  return {
    type: actor.type, technique: tech || null,
    heavenly: isHeavenlyOnly(actor) || actor.items.some((i) => i.type === "class" && i.system?.identifier === "heavenly-restriction"),
    classes: actor.items.filter((i) => i.type === "class").map((c) => ({ name: c.name, levels: Number(c.system.levels) || 0 })),
    ceAbility: actor.getFlag(MODULE_ID, "ceAbility") ?? null, hasPool: !!pool, poolMax: pool ? poolMax(pool) : 0,
    abilities: Object.fromEntries(ABILITY_ORDER.map((k) => [k, Number(actor.system.abilities?.[k]?.value) || 10])),
    hpMax: Number(actor.system.attributes?.hp?.max) || 0,
    level: techniqueLevel(actor) || characterLevel(actor),
    items: actor.items.map((i) => ({ name: i.name, type: i.type,
      level: Number(i.flags?.jjk5e?.reversal ? i.flags.jjk5e.reversalLevel ?? i.flags.jjk5e.level : i.flags?.jjk5e?.level) || 0,
      technique: i.flags?.jjk5e?.technique ? canonicalTechnique(i.flags.jjk5e.technique) : null,
      foreignOk: !!(i.flags?.jjk5e?.reversal || i.flags?.jjk5e?.custom || i.flags?.jjk5e?.borrowed),
      duplicateOk: !!i.flags?.jjk5e?.cePool || (i.type === "feat" && !i.flags?.jjk5e?.technique) }))
  };
}
function reviewHTML(actor, problems) {
  if (!problems.length) return `<p><i class="fas fa-circle-check"></i> ${t("Tools.ReviewOk", { name: esc(actor.name) })}</p>`;
  return `<p>${t("Tools.ReviewFound", { name: esc(actor.name), n: problems.length })}</p><ul class="jjk-review">${problems.map((p) =>
    `<li class="${p.severity}"><i class="fas fa-${p.severity === "error" ? "circle-xmark" : "triangle-exclamation"}"></i> ${t(`Tools.Issue.${p.id}`,
      Object.fromEntries(Object.entries(p.data).map(([k, v]) => [k, esc(String(v))])))}</li>`).join("")}</ul>`;
}
async function reviewActor(actor) {
  actor = requireActor(actor);
  if (!actor) return null;
  const problems = reviewCharacter(reviewSnapshot(actor));
  await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Tools.Review") }, content: reviewHTML(actor, problems), ok: { label: t("Common.OK") } });
  return problems;
}

/** Undo of the last cursed energy change (doSpendCE records it) and of the last breakthrough event (GM). */
const CE_UNDO = new Map();
function recordCEUndo(actor, before, after, label) {
  if (!actor?.uuid) return null;
  const id = foundry.utils.randomID();
  CE_UNDO.set(actor.uuid, { id, before, after, label: String(label ?? ""), at: Date.now() });
  return id;
}
async function undoLastCE(actor, id = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  if (ceAuthorityEnabled() && !game.user.isGM) { ui.notifications.warn(t("Notify.GMOnly")); return false; }
  const record = CE_UNDO.get(actor.uuid);
  const pool = findPool(actor);
  // A chat card undoes only its own change, and only while it is still the latest one.
  if (!pool || (id && record?.id !== id) || !canUndo(record, poolValue(pool))) { ui.notifications.warn(t("Tools.UndoNone")); return false; }
  CE_UNDO.delete(actor.uuid);
  return queueCE(actor, () => doSpendCE(actor, poolValue(pool) - record.before, t("Tools.UndoLabel", { label: record.label }), { exact: true }));
}
async function undoLastBreakthrough(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  if (!game.user.isGM) { ui.notifications.warn(t("Notify.GMOnly")); return false; }
  const events = readLedger(actor.flags?.[MODULE_ID]).events ?? [];
  const undone = new Set(events.filter((e) => String(e.id).startsWith("undo:")).map((e) => String(e.id).slice(5)));
  const ev = [...events].reverse().find((e) => e.delta && !String(e.id).startsWith("undo:") && !undone.has(String(e.id)));
  if (!ev) { ui.notifications.warn(t("Tools.UndoNone")); return false; }
  return addBreakthrough(actor, -ev.delta, t("Tools.UndoLabel", { label: ev.reason ?? ev.kind }), { kind: "correction", eventId: `undo:${ev.id}` });
}
async function undoMenu(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  const ce = CE_UNDO.get(actor.uuid);
  const pick = await promptField(t("Tools.Undo"), `<select name="u" style="width:100%">
    <option value="ce">${t("Tools.UndoCE")}${ce ? ` — ${esc(ce.label)} (${ce.before} → ${ce.after})` : ""}</option>
    ${game.user.isGM ? `<option value="bt">${t("Tools.UndoBT")}</option>` : ""}</select>`, "u");
  if (pick === "ce") return undoLastCE(actor);
  if (pick === "bt") return undoLastBreakthrough(actor);
  return false;
}

/** Player characters of the world: each user's assigned character, plus characters a player owns. */
function partyActors() {
  const out = new Set(game.users.filter((u) => !u.isGM && u.character).map((u) => u.character));
  for (const a of game.actors ?? []) if (a.type === "character" && a.hasPlayerOwner) out.add(a);
  return [...out];
}
/** GM: short or long rest for the whole party with dnd5e's own rest (the module's rest hooks run as usual). */
async function groupRest(kind = null) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const party = partyActors();
  if (!party.length) return ui.notifications.warn(t("Tools.NoParty"));
  kind ??= await promptField(t("Tools.GroupRest"), `<p>${t("Tools.GroupRestHint", { names: party.map((a) => esc(a.name)).join(", ") })}</p>
    <select name="k" style="width:100%"><option value="short">${t("Tools.ShortRest")}</option><option value="long">${t("Tools.LongRest")}</option></select>`, "k");
  if (!["short", "long"].includes(kind)) return false;
  let done = 0;
  for (const [i, a] of party.entries()) {
    try {
      // Only the first rest advances the clock (Calendaria and dnd5e would otherwise add the rest time once per character).
      const opts = groupRestOptions(i, kind);
      const ok = kind === "long" ? await a.longRest?.(opts) : await a.shortRest?.(opts);
      if (ok !== false) done++;
    } catch (err) { reportError(`group rest ${a.name}`, err); }
  }
  ui.notifications.info(t("Tools.GroupRestDone", { n: done }));
  return done;
}

/** GM table panel: HP, CE and breakthroughs of the combatants (or the party), editable in place. */
const GM_TABLE = { app: null };
function gmTableActors() {
  const fromCombat = [...(game.combat?.combatants ?? [])].map((c) => c.actor).filter(Boolean);
  return fromCombat.length ? [...new Set(fromCombat)] : partyActors();
}
function gmTableHTML() {
  const rows = gmTableActors().map((a) => {
    const hp = a.system?.attributes?.hp ?? {}, pool = findPool(a);
    const statuses = [...(a.statuses ?? [])].length;
    const bt = ledgerTotal(readLedger(a.flags?.[MODULE_ID]));
    const b = (act, icon, label) => `<button type="button" data-action="${act}" data-uuid="${esc(a.uuid)}" aria-label="${esc(label)}" title="${esc(label)}"><i class="${icon}"></i></button>`;
    return `<tr><th scope="row">${esc(a.name)}</th>
      <td>${b("hpDown", "fas fa-minus", t("Tools.HPDown"))} <span>${Number(hp.value) || 0} / ${Number(hp.max) || 0}</span> ${b("hpUp", "fas fa-plus", t("Tools.HPUp"))}</td>
      <td>${pool ? `${b("ceDown", "fas fa-minus", t("CE.SpendOne"))} <span>${poolValue(pool)} / ${poolMax(pool)}</span> ${b("ceUp", "fas fa-plus", t("CE.RegainOne"))}` : "—"}</td>
      <td>${bt}</td><td>${statuses || ""}</td><td>${b("open", "fas fa-id-card", t("Tools.OpenSheet"))}</td></tr>`;
  }).join("");
  return `<section class="jjk-panel jjk-gm-table"><table><thead><tr><th>${t("Tools.Name")}</th><th>${t("Tools.HP")}</th><th>${t("CE.Short")}</th>
    <th title="${esc(t("Breakthrough.Name"))}"><i class="fas fa-bolt-lightning"></i></th><th>${t("Tools.Conditions")}</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="6">${t("Tools.NoParty")}</td></tr>`}</tbody></table></section>`;
}
function makeGMTableClass() {
  const act = (fn) => async function (ev, el) {
    const actor = await fromUuid(el.dataset.uuid).catch(() => null);
    if (actor && game.user.isGM) await fn(actor);
  };
  return class JJKGMTable extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-gm-table", classes: ["jjk5e-ui", "jjk5e-gm-table-app"],
      window: { title: "JJK 5e", icon: "fas fa-table-list", resizable: true }, position: { width: 560, height: "auto" },
      actions: {
        hpDown: act((a) => a.update({ "system.attributes.hp.value": Math.max(0, (Number(a.system.attributes.hp.value) || 0) - 1) })),
        hpUp: act((a) => a.update({ "system.attributes.hp.value": Math.min(Number(a.system.attributes.hp.max) || 0, (Number(a.system.attributes.hp.value) || 0) + 1) })),
        ceDown: act((a) => spendCE(a, 1, t("CE.Spent"))), ceUp: act((a) => spendCE(a, -1, t("CE.Regained"))),
        open: act((a) => a.sheet?.render({ force: true }))
      } };
    get title() { return t("Tools.GMTable"); }
    async _renderHTML() { return gmTableHTML(); }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
async function openGMTable() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  GM_TABLE.app ??= new (makeGMTableClass())();
  return GM_TABLE.app.render({ force: true });
}
for (const h of ["updateActor", "updateItem", "updateCombat", "createCombatant", "deleteCombatant", "deleteCombat"]) {
  Hooks.on(h, () => { if (GM_TABLE.app?.rendered) renderSoon(GM_TABLE.app); });
}

/** Sorcerer NPC with its technique (features up to its CR-level), multiattack, breakthroughs and RCT by grade. */
async function createSorcererBuild() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const data = await techniqueIndex();
  const names = [...new Set((data ?? []).map(({ entry }) => entry.flags?.jjk5e?.technique).filter(Boolean).map(canonicalTechnique))].sort();
  const input = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
    window: { resizable: true, title: t("Tools.SorcererBuild") },
    content: `<label>${t("Mission.Grade")}<select name="grade">${GRADES.map((g) => `<option value="${g}">${esc(gradeLabel(g))}</option>`).join("")}</select></label>
      <label>${t("Technique.Title")}<select name="technique"><option value="">${t("Tools.RandomTechnique")}</option><option value="-">${t("Tools.NoTechnique")}</option>
      ${names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}</select></label>`,
    ok: { label: t("Mission.Roll"), callback: (e, b) => ({ grade: b.form.elements.grade.value, technique: b.form.elements.technique.value }) } });
  if (!input) return null;
  return buildSorcerer(input.grade, input.technique === "" ? names[Math.floor(Math.random() * names.length)] ?? null : input.technique === "-" ? null : input.technique, data);
}
async function buildSorcerer(grade, technique, index = null) {
  const actor = await createSorcerer(grade);
  if (!actor) return null;
  const cr = Number(actor.system?.details?.cr) || 1;
  const extra = sorcererExtras(grade, cr);
  // The generator's text multiattack is replaced by the structured one.
  const textMulti = actor.items.filter((i) => /^(Multiattack|Ataque múltiple)$/i.test(i.name) && !i.flags?.jjk5e?.multiattack);
  if (textMulti.length) await actor.deleteEmbeddedDocuments("Item", textMulti.map((i) => i.id));
  if (extra.attacks > 1) {
    const weapon = multiattackChoices(actor)[0];
    await setNpcMultiattack(actor, { count: extra.attacks, itemId: weapon?.id ?? "" });
  }
  if (technique) {
    index ??= await techniqueIndex();
    const wanted = (index ?? []).filter(({ entry }) => canonicalTechnique(entry.flags?.jjk5e?.technique) === technique
      && (Number(entry.flags?.jjk5e?.reversal ? entry.flags.jjk5e.reversalLevel ?? entry.flags.jjk5e.level : entry.flags?.jjk5e?.level) || 1) <= extra.techniqueLevel);
    const docs = [];
    for (const { entry, pack } of wanted) { const d = await pack.getDocument(entry._id).catch(() => null); if (d) docs.push(d.toObject()); }
    if (docs.length) await actor.createEmbeddedDocuments("Item", docs);
    await actor.setFlag(MODULE_ID, "technique", technique);
  }
  if (extra.breakthroughs) await addBreakthrough(actor, extra.breakthroughs, t("Tools.SorcererBuild"));
  if (extra.rct) await unlockRCT(actor, t("Tools.SorcererBuild"));
  return actor;
}

/** Roll a multiattack: every attack against the first target's AC (if any), damage for each hit, one summary card. */
async function rollMultiattack(actor, feature) {
  const m = feature?.flags?.jjk5e?.multiattack;
  if (!actor?.isOwner || !m) return null;
  let item = m.itemId ? actor.items.get(m.itemId) : null;
  if (!item) {
    const choices = multiattackChoices(actor).filter((i) => attackActivity(i));
    if (!choices.length) { ui.notifications.warn(t("Tools.MultiNoAttack")); return null; }
    const id = choices.length === 1 ? choices[0].id : await promptField(t("NpcQuick.Multi"), `<select name="i" style="width:100%">${
      choices.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join("")}</select>`, "i");
    item = actor.items.get(id);
  }
  const act = attackActivity(item);
  if (!act) { ui.notifications.warn(t("Tools.MultiNoAttack")); return null; }
  const target = [...(game.user?.targets ?? [])][0];
  const ac = Number(target?.actor?.system?.attributes?.ac?.value);
  const rolls = [];
  for (let i = 0; i < m.count; i++) {
    const atk = await act.rollAttack?.({}, { configure: false }, { create: false });
    const r = Array.isArray(atk) ? atk[0] : atk;
    if (!r) break;
    const natural = r.dice?.[0]?.results?.find((x) => x.active !== false)?.result;
    const crit = natural === 20 || r.isCritical === true;
    let damage = 0;
    if (crit || !Number.isFinite(ac) || Number(r.total) >= ac) {
      if (natural !== 1) {
        const dmg = await act.rollDamage?.({ isCritical: crit }, { configure: false }, { create: false });
        damage = (Array.isArray(dmg) ? dmg : [dmg]).reduce((s, d) => s + (Number(d?.total) || 0), 0);
      }
    }
    rolls.push({ total: Number(r.total) || 0, natural, damage });
  }
  const res = multiattackResult(rolls, Number.isFinite(ac) ? ac : NaN);
  if (!res.known) res.rows.forEach((row, i) => { row.hit = row.natural !== 1; row.damage = row.hit ? rolls[i].damage : 0; });
  const total = res.rows.reduce((s, r) => s + r.damage, 0);
  const lines = res.rows.map((r, i) => `<li>${i + 1}. ${r.total}${r.crit ? " ★" : ""} — ${r.hit ? `${r.damage}` : t("Tools.Miss")}</li>`).join("");
  await chat(actor, `<p><strong>${esc(feature.name)}</strong> — ${esc(item.name)} ×${m.count}${target ? ` → ${esc(target.name)} (${t("Tools.AC")} ${ac})` : ""}</p>
    <ul class="jjk-multi">${lines}</ul><p>${res.known ? t("Tools.MultiHits", { hits: res.rows.filter((r) => r.hit).length, n: m.count, damage: total })
      : t("Tools.MultiNoTarget", { damage: total })}</p>`);
  return { ...res, damage: total };
}
function attackActivity(item) {
  const acts = item?.system?.activities;
  return [...(acts?.values?.() ?? Object.values(acts ?? {}))].find((a) => a?.type === "attack") ?? null;
}
Hooks.on("dnd5e.postUseActivity", (activity) => {
  if (activity?.id !== "jjkMultiattack00" || !activity.item?.flags?.jjk5e?.multiattack) return;
  const actor = activity.actor ?? activity.item.actor;
  rollMultiattack(actor, activity.item).catch((err) => reportError("multiattack", err));
});

/** Rules reference: search the rules compendium in the world's language and open the page. */
async function referencePages() {
  const pack = jjkPack("jjk5e-rules") ?? game.packs.get(`${MODULE_ID}.jjk5e-rules`);
  if (!pack) return [];
  const lang = game.i18n?.lang?.startsWith("es") ? "es" : "en";
  const out = [];
  for (const j of await pack.getDocuments()) {
    const jl = j.flags?.jjk5e?.lang;
    if (jl && jl !== lang) continue;
    for (const p of j.pages ?? []) out.push({ name: p.name, text: p.text?.content ?? "", journal: j.name, uuid: p.uuid, page: p });
  }
  return out;
}
async function openReference(query = null) {
  const pages = await referencePages();
  if (!pages.length) return ui.notifications.warn(t("Tools.ReferenceNone"));
  query ??= await promptField(t("Tools.Reference"), `<p>${t("Tools.ReferenceHint")}</p><input type="search" name="q" style="width:100%" autofocus>`, "q");
  if (!query) return null;
  const hits = searchReference(pages, query).slice(0, 12);
  if (!hits.length) { ui.notifications.info(t("Tools.ReferenceEmpty", { q: query })); return []; }
  const pick = hits.length === 1 ? "0" : await promptField(t("Tools.Reference"), `<p>${t("Tools.ReferenceFound", { n: hits.length, q: esc(query) })}</p>
    <select name="p" size="${Math.min(12, hits.length)}" style="width:100%">${hits.map((h, i) =>
      `<option value="${i}" title="${esc(referenceExcerpt(h.text, query))}">${esc(h.name)} — ${esc(h.journal)}</option>`).join("")}</select>`, "p");
  const hit = hits[Number(pick)];
  if (hit) hit.page?.parent?.sheet?.render({ force: true, pageId: hit.page.id });
  return hits;
}

/* ---- 2.27: Cursed Strike on every melee weapon (weapon row → its activities) ---- */
/**
 * Adds (or updates, or removes) the Cursed Strike damage activity on the actor's melee weapons and unarmed strikes,
 * using the best tier it knows. The CE cost (1 per CE step, up to the proficiency bonus) is charged like any module item.
 */
async function syncCursedStrikes(actor) {
  if (!actor?.isOwner || !["character", "npc"].includes(actor.type)) return 0;
  const tier = cursedStrikeTier(actor.items.map((i) => baseName(i)));
  const label = tier ? t("CursedStrike.Activity", { dice: `${tier.number}d${tier.denomination}` }) : "";
  let changed = 0;
  for (const item of actor.items) {
    if (item.type !== "weapon") continue;
    const acts = item.system?.activities;
    const current = acts?.get?.(CURSED_STRIKE_ACTIVITY) ?? acts?.[CURSED_STRIKE_ACTIVITY];
    const want = tier && isMeleeWeaponData(item);
    if (!want) {
      if (current) {
        // Replace whole objects (Foundry v14 ForcedReplacement) instead of the deprecated "-=" deletion keys.
        const src = item.toObject();
        const activities = { ...(src.system?.activities ?? {}) };
        delete activities[CURSED_STRIKE_ACTIVITY];
        const jjk = foundry.utils.deepClone(src.flags?.jjk5e ?? {});
        delete jjk.ceCosts?.[CURSED_STRIKE_ACTIVITY];
        delete jjk.ceSteps?.[CURSED_STRIKE_ACTIVITY];
        jjk.rawCEActivities = (jjk.rawCEActivities ?? []).filter((id) => id !== CURSED_STRIKE_ACTIVITY);
        const R = foundry.data?.operators?.ForcedReplacement;
        if (R) await item.update({ "system.activities": R.create(activities), "flags.jjk5e": R.create(jjk) }, { jjk5eCursedStrike: true });
        else await item.update({ [`system.activities.-=${CURSED_STRIKE_ACTIVITY}`]: null, [`flags.jjk5e.ceCosts.-=${CURSED_STRIKE_ACTIVITY}`]: null,
          [`flags.jjk5e.ceSteps.-=${CURSED_STRIKE_ACTIVITY}`]: null, "flags.jjk5e.rawCEActivities": jjk.rawCEActivities }, { jjk5eCursedStrike: true });
        changed++;
      }
      continue;
    }
    const part = current?.damage?.parts?.[0];
    const same = current && current.name === label && part?.number === tier.number && part?.denomination === tier.denomination
      && Number(item.flags?.jjk5e?.ceCosts?.[CURSED_STRIKE_ACTIVITY]) === 1;
    if (same) continue;
    await item.update({ [`system.activities.${CURSED_STRIKE_ACTIVITY}`]: cursedStrikeActivity(tier, label),
      [`flags.jjk5e.ceCosts.${CURSED_STRIKE_ACTIVITY}`]: 1, [`flags.jjk5e.ceSteps.${CURSED_STRIKE_ACTIVITY}`]: 1,
      "flags.jjk5e.rawCEActivities": [...new Set([...(item.flags?.jjk5e?.rawCEActivities ?? []), CURSED_STRIKE_ACTIVITY])] },
    { jjk5eCursedStrike: true });
    changed++;
  }
  return changed;
}
const CURSED_STRIKE_SYNC = new Map();
function syncCursedStrikesSoon(actor) {
  if (!actor?.isOwner || !actor.uuid) return;
  clearTimeout(CURSED_STRIKE_SYNC.get(actor.uuid));
  CURSED_STRIKE_SYNC.set(actor.uuid, setTimeout(() => {
    CURSED_STRIKE_SYNC.delete(actor.uuid);
    syncCursedStrikes(actor).catch((err) => reportError("cursed strike weapons", err));
  }, 300));
}
const cursedStrikeRelevant = (item) => item?.type === "weapon" || !!cursedStrikeTier([baseName(item)]);
for (const h of ["createItem", "deleteItem"]) Hooks.on(h, (item, options, userId) => {
  if (userId === game.user?.id && item?.parent?.documentName === "Actor" && cursedStrikeRelevant(item)) syncCursedStrikesSoon(item.parent);
});
Hooks.on("updateItem", (item, changes, options, userId) => {
  if (options?.jjk5eCursedStrike || userId !== game.user?.id || item?.type !== "weapon" || item.parent?.documentName !== "Actor") return;
  if (foundry.utils.hasProperty(changes, "system.activities") || foundry.utils.hasProperty(changes, "system.type")) syncCursedStrikesSoon(item.parent);
});
Hooks.once("ready", () => {
  if (!game.user?.isGM) return;
  for (const a of game.actors ?? []) if (a.items.some((i) => cursedStrikeTier([baseName(i)]))) syncCursedStrikesSoon(a);
});

/* ---- 2.28: other modules (scripts/jjk5e-compat.mjs) ---- */
// Automated Animations (and the D&D5e Animations presets it loads): JJK items keep the module's own effects.
Hooks.on("AutomatedAnimations-WorkflowStart", (data) => {
  try {
    let originItem = null;
    if (data?.activeEffect && data.item?.origin) {
      try { const o = fromUuidSync(data.item.origin); originItem = o?.documentName === "Item" ? o : (o?.item ?? null); } catch { originItem = null; }
    }
    if (aaShouldDefer({ item: data?.item, activity: data?.activity, activeEffect: !!data?.activeEffect, originItem,
      enabled: setting("jjkAnimationsFirst") !== false })) data.stopWorkflow = true;
  } catch (err) { reportError("automated animations", err); }
});
// Splatter: barrier markers do not bleed, cursed spirits bleed violet, shikigami and summons bleed ink.
Hooks.on("preCreateToken", (doc, data) => {
  try {
    if (!game.modules?.get?.("splatter")?.active || setting("splatterColors") === false) return;
    const actor = doc.actor ?? game.actors?.get?.(data?.actorId);
    const color = splatterColor({ tokenFlags: data?.flags ?? {}, actorFlags: actor?.flags ?? {},
      itemNames: [...(actor?.items ?? [])].map((i) => i.name) });
    if (color) doc.updateSource({ "flags.splatter.bloodColor": color });
  } catch (err) { reportError("splatter", err); }
});
// Calendaria: notes for the end of timed vows and of the mutual-vow exhaustion (GM, setting calendariaNotes).
const CALENDAR_QUEUE = new Map();
/** One sync at a time per actor, so two quick updates never create the same note twice. */
function syncCalendarNotes(actor) {
  const key = actor?.uuid ?? "";
  const next = (CALENDAR_QUEUE.get(key) ?? Promise.resolve()).catch(() => 0).then(() => syncCalendarNotesOnce(actor));
  CALENDAR_QUEUE.set(key, next);
  next.finally(() => { if (CALENDAR_QUEUE.get(key) === next) CALENDAR_QUEUE.delete(key); }).catch(() => {});
  return next;
}
async function syncCalendarNotesOnce(actor) {
  const api = globalThis.CALENDARIA?.api;
  if (!api || !isActiveGM() || !actor || setting("calendariaNotes") === false) return 0;
  const wanted = jjkCalendarEvents({ vows: getVows(actor), exhaustion: actor.getFlag(MODULE_ID, "mutualVowExhaustion") });
  const existing = actor.getFlag(MODULE_ID, "calendarNotes") ?? {};
  const { create, remove } = calendarDiff(existing, wanted);
  if (!create.length && !remove.length) return 0;
  const next = { ...existing };
  for (const r of remove) {
    try { await api.deleteNote?.(r.id); } catch { /* already gone */ }
    delete next[r.key];
  }
  for (const e of create) {
    const date = api.timestampToDate?.(e.at);
    if (!date) continue;
    const name = e.kind === "vow" ? t("Compat.VowEnds", { actor: actor.name, vow: e.name }) : t("Compat.ExhaustionEnds", { actor: actor.name });
    const note = await api.createNote({ name, content: "", startDate: date, allDay: false, icon: "fas fa-handshake", color: "#7952e7",
      visibility: e.visibility ?? "visible",
      subjects: [actor.uuid], openSheet: false }).catch((err) => { reportError("calendaria note", err); return null; });
    if (note?.id) next[e.key] = { id: note.id, at: e.at };
  }
  const R = foundry.data?.operators?.ForcedReplacement;
  await actor.update({ [`flags.${MODULE_ID}.calendarNotes`]: R ? R.create(next) : next });
  return create.length + remove.length;
}
Hooks.on("updateActor", (actor, changes) => {
  if (!globalThis.CALENDARIA?.api || !isActiveGM()) return;
  const f = changes?.flags?.[MODULE_ID];
  if (!f || !Object.keys(f).some((k) => /^(-=)?(vows|mutualVowExhaustion)$/.test(k))) return;
  syncCalendarNotes(actor).catch((err) => reportError("calendaria", err));
});

/* ---- Hotbar automation --------------------------------------------------------------------- */

function hotbarItems(actor) {
  const acts = (i) => { const a = i.system?.activities; return a?.size ?? (a ? Object.keys(a).length : 0); };
  const rank = (i) => (i.type === "spell" ? 0 : i.flags?.jjk5e?.technique ? 1 : 2);
  return actor.items.filter((i) => i.flags?.jjk5e && !i.flags.jjk5e.cePool && acts(i) > 0
    && (i.type === "spell" || ["feat", "weapon"].includes(i.type)))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 10);
}

async function fillHotbar(actor, { page = null, quiet = false } = {}) {
  actor = requireActor(actor);
  if (!actor) return 0;
  page ??= (() => { try { return Number(setting("hotbarPage")) || 5; } catch { return 5; } })();
  const items = hotbarItems(actor);
  const Macro = docClass("Macro");
  let n = 0;
  try {
    for (const [i, item] of items.entries()) {
      const name = `JJK: ${item.name} (${actor.name})`;
      const command = `const item = await fromUuid(${JSON.stringify(item.uuid)});\nif (item) item.use();\nelse ui.notifications.warn(${JSON.stringify(item.name)});`;
      let macro = game.macros?.find?.((m) => m.flags?.jjk5e?.hotbar === item.uuid && m.isOwner);
      if (macro) await macro.update({ name, img: item.img, command });
      else macro = await Macro.create({ name, type: "script", img: item.img, command, scope: "global", flags: { jjk5e: { hotbar: item.uuid } } });
      await game.user.assignHotbarMacro(macro, (page - 1) * 10 + i + 1);
      n += 1;
    }
  } catch (err) {
    console.error(`${MODULE_ID} | hotbar`, err);
    ui.notifications.warn(t("Hotbar.NoPermission"));
    return n;
  }
  if (!quiet) ui.notifications.info(t("Hotbar.Filled", { n, page }));
  return n;
}

/* ---- Turn summary ------------------------------------------------------------------------- */

async function turnSummary(combat) {
  let on = true;
  try { on = setting("turnSummary"); } catch { /* */ }
  const actor = combat?.combatant?.actor;
  if (!on || !actor || actor.type !== "character") return;
  const owner = game.users?.find?.((u) => !u.isGM && u.active && actor.testUserPermission?.(u, "OWNER")) ?? null;
  const me = owner ? owner.id === game.user.id : game.user.isGM;
  if (!me) return;
  const pool = findPool(actor);
  const vows = getVows(actor).filter((v) => v.active && !v.broken);
  const groups = typeof activeGroups === "function" ? activeGroups(actor) : [];
  const parts = [];
  if (pool) parts.push(`<i class="fas fa-bolt"></i> ${t("CE.Short")} ${poolValue(pool)}/${poolMax(pool)}`);
  if (vows.length) parts.push(`<i class="fas fa-handshake"></i> ${vows.map((v) => esc(v.name)).join(", ")}`);
  if (groups.length) parts.push(`<i class="fas fa-fire"></i> ${groups.map(esc).join(", ")}`);
  if (!parts.length) return;
  await docClass("ChatMessage").create({ content: `<div class="jjk5e-turn"><strong>${esc(actor.name)}</strong> — ${parts.join(" · ")}</div>`,
    whisper: [game.user.id] });
}

const HOTBAR_TIMERS = new Map();

/* ---- Wiring ------------------------------------------------------------------------------- */

Hooks.once("init", () => {
  const reg = (key, type, def, extra = {}) => game.settings.register(MODULE_ID, key, {
    name: `JJK5E.Settings.${key}.Name`, hint: `JJK5E.Settings.${key}.Hint`, scope: "client", config: true, type, default: def, ...extra
  });
  game.settings.register(MODULE_ID, "reputationGroups", {
    scope: "world", config: false, type: Array, default: FACTIONS.map(id => ({ id })),
    onChange: () => { for (const app of CAREER_APPS.values()) renderSoon(app); }
  });
  reg("sheetStrip", Boolean, true);
  reg("ceMeter", Boolean, true);
  reg("npcQuick", Boolean, true);
  game.settings.register(MODULE_ID, "jjkAnimationsFirst", { name: "JJK5E.Settings.jjkAnimationsFirst.Name", hint: "JJK5E.Settings.jjkAnimationsFirst.Hint",
    scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "splatterColors", { name: "JJK5E.Settings.splatterColors.Name", hint: "JJK5E.Settings.splatterColors.Hint",
    scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "calendariaNotes", { name: "JJK5E.Settings.calendariaNotes.Name", hint: "JJK5E.Settings.calendariaNotes.Hint",
    scope: "world", config: true, type: Boolean, default: true });
  reg("turnSummary", Boolean, true);
  reg("autoHotbar", Boolean, false);
  reg("hotbarPage", Number, 5, { range: { min: 1, max: 5, step: 1 } });
});

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, {
    createVow, openVows, toggleVow, breakVow, getVows, syncVowEffects,
    openCareer, getCareer, promote, setSemi, addRecommendation, generateMission, resolveMission, setReputation,
    fillHotbar, addSheetStrip, addCEMeter, addNpcQuick, addNpcCE, setNpcMultiattack, openTransfigReserve, clearTechniqueEffects
  });
  for (const hook of ["renderCharacterActorSheet", "renderActorSheetV2", "renderActorSheet"]) {
    Hooks.on(hook, (app, element) => {
      try { addSheetStrip(app, element); } catch (err) { console.error(`${MODULE_ID} | strip`, err); }
      try { addCEMeter(app, element); } catch (err) { console.error(`${MODULE_ID} | CE meter`, err); }
      try { addNpcQuick(app, element); } catch (err) { console.error(`${MODULE_ID} | NPC quick`, err); }
    });
  }
  Hooks.on("preUpdateActor", guardHPRecovery);
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    clampNegativeHP(actor, changes);
    jackpotFloor(actor, changes, options);
    // Update options reach every client: the GM reads the HP before the hit in updateActor (Transfiguration).
    if (foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value")) options.jjk5eHpBefore ??= Number(actor.system?.attributes?.hp?.value) || 0;
  });
  Hooks.on("dnd5e.preRollFormulaV2", (config) => { try { pachinkoPreRoll(config); } catch (err) { reportError("pachinko", err); } });
  Hooks.on("dnd5e.rollFormulaV2", (rolls, data) => { pachinkoAfterRoll(rolls, data?.subject).catch((err) => reportError("pachinko", err)); });
  Hooks.on("dnd5e.postUseActivity", (activity) => {
    if (!pachinkoItem(activity) || !(activity.id in PACHINKO_GAIN)) return;
    const actor = activity.actor ?? activity.item?.actor;
    if (actor?.isOwner) setExpectation(actor, pachinkoAdd(expectationOf(actor), activity.id)).catch((err) => reportError("pachinko", err));
  });
  Hooks.on("updateActor", (actor, changes, options) => {
    if (options?.jjk5eJackpotFloor && actor.isOwner && game.user.id === options?.jjk5eJackpotUser) feverPoint(actor).catch((err) => reportError("the fever", err));
  });
  Hooks.on("combatTurnChange", (combat) => {
    if (!isActiveGM()) return;
    const actor = combat?.combatant?.actor;
    if (actor && jackpotEffectOf(actor)) refillJackpotCE(actor).catch((err) => reportError("jackpot", err));
  });
  Hooks.on("preUpdateItem", (item, changes, options) => { try { cloneUsesBefore(item, changes, options); } catch (err) { reportError("clone uses", err); } });
  Hooks.on("updateItem", (item, changes, options, userId) => { cloneUsesAfter(item, changes, options, userId).catch((err) => reportError("clone uses", err)); });
  Hooks.on("dnd5e.postUseActivity", (activity) => { fourIsAPartyUse(activity).catch((err) => reportError("four is a party", err)); });
  Hooks.on("updateActor", (actor, changes) => { try { offerCloneTransfer(actor, changes); } catch (err) { reportError("four is a party", err); } });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-clone-transfer]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const done = await viaTech("cloneSwap", { actorUuid: b.dataset.actor, cloneUuid: b.dataset.jjk5eCloneTransfer, transfer: true });
      if (done) b.closest(".message-content")?.querySelectorAll("[data-jjk5e-clone-transfer]").forEach((x) => { x.disabled = true; });
    });
  });
  Hooks.on("createChatMessage", (message) => { try { noteTransfigCard(message); } catch (err) { reportError("transfiguration", err); } });
  Hooks.on("updateChatMessage", (message) => { try { noteTransfigCard(message); } catch (err) { reportError("transfiguration", err); } });
  Hooks.on("updateActor", (actor, changes, options) => { try { transfigHpDrop(actor, changes, options); } catch (err) { reportError("transfiguration", err); } });
  Hooks.on("createItem", (item, options, userId) => {
    if (userId !== game.user.id || options?.jjk5eAsSpell || options?.isAdvancement || !featShownAsSpell(item) || item.parent?.documentName !== "Actor") return;
    setTimeout(() => convertTechniqueFeats(item.parent).catch((err) => reportError("technique feat", err)), 0);
  });
  Hooks.on("dnd5e.advancementManagerComplete", (manager) => {
    const a = manager?.actor;
    if (a?.items?.some?.(featShownAsSpell)) convertTechniqueFeats(a).catch((err) => reportError("technique feat", err));
  });
  Hooks.on("renderActorSheetV2", (app, element) => tagTechniqueFeats(app, element));
  // Self-healing JJK features (Undaunted…): without Midi-QOL, dnd5e leaves the roll on the card; apply it to yourself.
  Hooks.on("dnd5e.rollDamageV2", (rolls, data) => {
    const activity = data?.subject;
    if (activity?.type !== "heal" || activity.target?.affects?.type !== "self" || !activity.item?.flags?.jjk5e) return;
    const actor = activity.actor ?? activity.item?.actor;
    if (!actor?.isOwner || midiActive() || !setting("selfHealAuto")) return;
    const damages = [rolls].flat().filter(Boolean).map((r) => ({ value: Number(r.total) || 0, type: r.options?.type ?? "healing" }));
    if (damages.some((d) => d.value > 0)) {
      actor.applyDamage(damages, { jjk5eHealingItemUuid: activity.item.uuid }).catch((err) => reportError("self heal", err));
    }
  });
  // When a combat ends, the GM gets a whispered card to clear the technique effects left on the scene.
  Hooks.on("deleteCombat", (combat, _options, userId) => {
    if (!isActiveGM() || !setting("cleanupAfterCombat")) return;
    const any = [...(combat.combatants ?? [])].some((c) => c.actor && techniqueEffectsOf(c.actor).length);
    if (!any) return;
    ChatMessage.implementation.create({ whisper: game.users.filter((u) => u.isGM).map((u) => u.id), speaker: { alias: "JJK 5e" },
      content: `<div class="jjk5e-card"><p><i class="fas fa-broom"></i> ${t("Cleanup.CombatEnded")}</p>
        <button type="button" data-jjk5e-cleanup="all"><i class="fas fa-broom"></i> ${t("Cleanup.Title")}</button></div>` }).catch(() => null);
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-rejoin]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const tok = await fromUuid(b.dataset.jjk5eRejoin).catch(() => null);
      const origin = tok?.flags?.jjk5e?.cloneOrigin;
      if (!origin) return ui.notifications.warn(t("Clone.Gone"));
      const done = await viaTech("rejoinClone", { actorUuid: origin, tokenUuid: tok.uuid });
      if (done) b.disabled = true;
      else ui.notifications.warn(t("Clone.RejoinFailed"));
    });
  });
  // A Body Clone removed without rejoining (it died or the GM deleted it) gives back the max HP it took.
  Hooks.on("updateActor", (actor, changes) => {
    const tk = actor.token, marker = tk?.flags?.jjk5e;
    if (!isActiveGM() || !marker?.bodyClone || marker.bodyClone.pending || marker.rejoined ||
        Number(foundry.utils.getProperty(changes, "system.attributes.hp.value")) !== 0) return;
    return safeDelete(tk);
  });
  Hooks.on("deleteToken", (tok) => {
    const info = tok.flags?.jjk5e?.bodyClone;
    if (!isActiveGM() || !info || info.pending || tok.flags.jjk5e.rejoined) return;
    return fromUuid(tok.flags.jjk5e.cloneOrigin).then((actor) => actor && queueCE(actor, () => restoreBodyCloneMaximum(actor, info)))
      .catch((err) => reportError("body clone", err));
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-cleanup]") ?? []) b.addEventListener("click", (ev) => {
      ev.preventDefault();
      clearTechniqueEffects(null, { everyone: game.user.isGM }).catch((err) => reportError("clear technique effects", err));
    });
  });

  // Placed regions (Foundry v14) and the older measured templates: target the creatures inside, never the caster.
  Hooks.on("dnd5e.postCreateMeasuredTemplate", (activity, created) => { try { targetSelfArea(activity, created); } catch (err) { reportError("area targets", err); } });
  Hooks.on("dnd5e.createActivityTemplate", (activity) => {
    // Old templates are previews until placed: target once the template of this activity exists.
    if (!selfAreaActivity(activity)) return;
    const id = Hooks.on("createMeasuredTemplate", (doc, _options, userId) => {
      if (userId !== game.user.id || doc.flags?.dnd5e?.origin !== activity.uuid) return;
      Hooks.off("createMeasuredTemplate", id);
      setTimeout(() => { try { targetSelfArea(activity, [doc]); } catch (err) { reportError("area targets", err); } }, 50);
    });
    setTimeout(() => Hooks.off("createMeasuredTemplate", id), 120000);
  });
  // Midi adds the template's tokens after the preamble (template placement), so filter at every stage that reads targets.
  for (const stage of ["preambleComplete", "templatePlaced", "preValidateRoll", "preCheckSaves", "postCheckSaves", "preDamageRoll", "preApplyDynamicEffects"]) {
    Hooks.on(`midi-qol.${stage}`, (workflow) => { try { midiDropCaster(workflow); } catch (err) { reportError("area targets", err); } });
  }
  Hooks.once("ready", () => {
    if (!isActiveGM()) return;
    (async () => {
      for (const a of game.actors ?? []) if (a.items?.some?.(featShownAsSpell)) await convertTechniqueFeats(a).catch((err) => reportError("technique feat", err));
      setTimeout(() => autoUpdateAutomation().catch((err) => reportError("automation update", err)), 4000);
      for (const a of game.actors ?? []) if (a.items?.some?.((i) => baseName(i) === "Unarmored Movement")) await syncUnarmoredMovement(a).catch(() => null);
      for (const a of game.actors ?? []) if (a.items?.some?.((i) => i.type === "weapon")) await syncDefensiveWeapon(a).catch(() => null);
    })();
  });
  Hooks.on("updateActor", (actor, changes) => {
    if (!foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp") && !foundry.utils.hasProperty(changes ?? {}, "system.attributes.death")) return;
    applyDowned(actor).catch((err) => reportError("downed status", err));
  });
  Hooks.on("preUpdateActor", guardBarrierMarker);
  Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => {
    if (simpleDomainIntercept(actor, amount, options) === false) return false;
    guardHPRecovery(actor, updates, options);
    if (!options?.midiUndo) {
      const key = "system.attributes.hp.value";
      const next = updates[key] ?? foundry.utils.getProperty(updates, key);
      const gained = Number(next) - Number(actor.system?.attributes?.hp?.value);
      if (gained > 0) {
        const rct = rctHealingItem(healingItem(options ?? {}));
        game.modules.get(MODULE_ID)?.api?.trackers?.healVocalCords?.(actor, updates, gained, { rct });
      }
    }
    captureSoulHit(actor, amount, updates, options);
    captureTransfiguration(actor, amount, updates, options);
  });
  Hooks.on("midi-qol.preTargetDamageApplication", (_target, { item, damageItem } = {}) => {
    // Keep the source in the Midi damage options passed to the applying GM and to its damage card.
    const midi = damageItem?.calcDamageOptions?.midi;
    if (midi && item?.uuid && rctHealingItem(item)) midi.jjk5eHealingItemUuid = item.uuid;
  });
  Hooks.on("dnd5e.applyDamage", (actor, amount, options) => {
    resolveSoulHit(actor, amount, options).catch(err => reportError("soul damage", err));
    resolveTransfiguration(actor, amount, options)?.catch?.(err => reportError("transfiguration", err));
  });
  Hooks.on("dnd5e.postUseActivity", (activity) => {
    const a = activity?.actor ?? activity?.item?.actor;
    if (!SOUL_FUSION.has(activity?.id) || !a?.isOwner || a.type !== "character" || !setting("transfiguredCreatures")) return;
    ui.notifications.info(t("Transfig.FuseHint"));
    openTransfigReserve(a)?.catch?.((err) => reportError("transfigured reserve", err));
  });
  Hooks.on("midi-qol.RollComplete", (workflow) => { try { midiTransfiguration(workflow); } catch (err) { reportError("transfiguration", err); } });
  Hooks.on("createActiveEffect", (effect, _options, userId) => resolveReturnWord(effect, userId).catch(err => reportError("Return", err)));
  Hooks.on("updateActiveEffect", (effect, changes, _options, userId) => {
    if (changes.disabled === false) return resolveReturnWord(effect, userId).catch(err => reportError("Return", err));
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-transfig]") ?? []) b.addEventListener("click", (ev) => {
      ev.preventDefault();
      fromUuid(b.dataset.jjk5eTransfig).then((a) => a?.isOwner && openTransfigReserve(a)).catch((err) => reportError("transfigured reserve", err));
    });
  });
  Hooks.on("dnd5e.preRestCompleted", trackBodyRest);
  Hooks.on("dnd5e.restCompleted", (actor, result, config) => {
    if ((result?.longRest ?? config?.type === "long") && actor?.isOwner) {
      recoverBodyOnLongRest(actor, result).catch(err => reportError("body rest", err));
    }
    if ((result?.longRest ?? config?.type === "long") && actor?.isOwner && actor.getFlag(MODULE_ID, "burnoutRecoveries")) {
      actor.unsetFlag(MODULE_ID, "burnoutRecoveries");
    }
    if (!actor?.isOwner) return;
    const long = result?.longRest ?? (config?.type === "long");
    if (long) unlockVows(actor, ["longRest"]);
  });
  Hooks.on("deleteCombat", (combat) => {
    if (!isActiveGM()) return;
    for (const c of combat.combatants ?? []) if (c.actor) vowQueue(c.actor, () => endCombatVows(c.actor));
  });
  Hooks.on("combatTurnChange", (combat) => turnSummary(combat));
  Hooks.on("updateActor", (actor) => { refreshCareerApps(actor); });
  Hooks.on("createItem", (item, options, userId) => {
    if (userId !== game.user.id || !item.parent || item.parent.type !== "character") return;
    let auto = false;
    try { auto = setting("autoHotbar"); } catch { /* */ }
    if (!auto || !item.flags?.jjk5e) return;
    clearTimeout(HOTBAR_TIMERS.get(item.parent.id));
    HOTBAR_TIMERS.set(item.parent.id, setTimeout(() => fillHotbar(item.parent, { quiet: true }), 800));
  });
});

MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0,
  ["vows", "fa-solid fa-handshake", "SceneTools.Vows", (a) => openVows(a)],
  ["career", "fa-solid fa-medal", "SceneTools.Career", (a) => openCareer(a)],
  ["mission", "fa-solid fa-scroll", "SceneTools.Mission", () => generateMission(), true],
  ["hotbar", "fa-solid fa-table-cells", "SceneTools.Hotbar", (a) => fillHotbar(a)]);

/* ============================================================================================ */
/*  v1.12 — Domain zone & barrier, domain clashes, curse generator, Dice So Nice                 */
/* ============================================================================================ */

const DOMAIN_RADIUS = 175;
const DOMAIN_QUERY = `${MODULE_ID}.domainAuthority`;
let DOMAIN_AUTH_QUEUE = Promise.resolve();
const DOMAIN_TASK_LIMIT = 15000;
let DOMAIN_TASK = { busy: false, started: 0 };
function queueDomainWork(fn) {
  // A task running for more than 15 s (a dialog nobody answers, a lost socket) no longer freezes every later
  // domain open or close: the next task starts without waiting for it (the stuck one still finishes on its own).
  const stalled = DOMAIN_TASK.busy && Date.now() - DOMAIN_TASK.started > DOMAIN_TASK_LIMIT;
  const prev = stalled ? Promise.resolve() : DOMAIN_AUTH_QUEUE.catch(() => {});
  const next = prev.then(async () => {
    if (!isActiveGM()) return false;
    const mine = DOMAIN_TASK = { busy: true, started: Date.now() };
    try { return await fn(); } finally { mine.busy = false; }
  });
  DOMAIN_AUTH_QUEUE = next;
  return next;
}
function canDirectDomain(user, actor) {
  return !!user?.active && !!actor && (user.isGM || actor.testUserPermission?.(user, "OWNER") === true);
}
async function requestDomainAuthority(operation, payload) {
  if (isActiveGM()) return handleDomainAuthority({ operation, payload }, { user: game.user });
  const gm = game.users.activeGM;
  if (!gm?.query) { ui.notifications.warn(t("Notify.NoGM")); return false; }
  try { return await gm.query(DOMAIN_QUERY, { operation, payload }, { timeout: 120000 }); }
  catch (err) { reportError("domain authority", err); return false; }
}
async function domainActor(uuid) {
  if (typeof uuid !== "string" || uuid.length > 256) return null;
  const doc = await fromUuid(uuid).catch(() => null);
  return doc?.documentName === "Actor" ? doc : null;
}
/** Query context.user is supplied by Foundry; never accept a sender ID from the payload. */
async function handleDomainAuthority(msg, { user } = {}) {
  if (!isActiveGM() || !user?.active || !msg?.payload || !["claim", "finish", "decline", "mode", "close", "lethal", "attack", "weakSpot", "weakHole", "outsideBlast", "compress", "amplification", "trial"].includes(msg.operation)) return false;
  const { operation, payload: data } = msg;
  const actor = await domainActor(data.actorUuid);
  if (!actor) return false;
  const cross = ["attack", "weakSpot", "weakHole"].includes(operation);
  const source = cross ? await domainActor(data.seekerUuid) : actor;
  if (!canDirectDomain(user, source) || (operation === "outsideBlast" && !user.isGM)) return false;
  if (cross && !user.isGM) {
    if (!setting("playerGMRequests")) return false;
    const detail = operation === "attack" ? `+ ${esc(String(data.bonus))} / ${esc(String(data.formula))} / ${esc(String(data.range))} ft` : esc(String(data.total));
    if (!(await confirmDialog(t("GMRequest.Title"), `<p>${esc(user.name)}: ${esc(source.name)} → ${esc(actor.name)} (${esc(operation)})</p><p>${detail}</p>`))) return false;
  }
  return queueDomainWork(async () => {
    if (!canDirectDomain(user, source)) return false;
    if (["claim", "finish", "decline"].includes(operation)) return processClashDecision(operation, actor, data, user);
    if (operation === "amplification") return toggleDomainAmplification(actor);
    if (operation === "trial") {
      const defendant = data.defendantUuid ? await domainActor(data.defendantUuid) : null;
      return runTrial(actor, defendant, { evidenceOnly: !!data.evidenceOnly });
    }
    const state = getDomain(actor);
    if (operation === "close") return closeDomainOf(actor, "", data.openingId ?? null);
    if (!state?.open || !data.openingId || state.openingId !== data.openingId) return false;
    if (operation === "mode") return setBarrierMode(actor, data.mode);
    if (operation === "lethal" && typeof data.lethal === "boolean") {
      await actor.setFlag(MODULE_ID, "domainLethal", data.lethal);
      return setDomain(actor, { ...state, lethal: data.lethal });
    }
    if (operation === "attack") return attackBarrier(actor, source, data);
    if (operation === "weakHole") return formWeakHole(actor, source, data);
    if (operation === "outsideBlast") return outsideBlast(actor, data);
    if (operation === "compress") return compressDomain(actor);
    if (operation === "weakSpot" && Number.isFinite(data.total) && data.total >= 30) {
      const scene = game.scenes.get(state.sceneId);
      if (!scene || ![...(scene.tokens ?? [])].some((tk) => tk.actor?.uuid === source.uuid)) return false;
      state.weakSpot = [...new Set([...(state.weakSpot ?? []), source.uuid])];
      return setDomain(actor, state);
    }
    return false;
  });
}
const getDomain = (actor) => foundry.utils.deepClone(actor?.getFlag?.(MODULE_ID, "domainState") ?? null);
const refinementOf = (actor) => clamp(Number(actor?.getFlag?.(MODULE_ID, "refinement")) || 1, 1, 1000);
const actorToken = (actor) => actor?.getActiveTokens?.()?.[0] ?? null;
const ftToPx = (scene, ft) => (ft * (scene?.grid?.size ?? 100)) / (scene?.grid?.distance ?? 5);

function tokenCenter(token) {
  const doc = token?.document ?? token;
  const scene = doc?.parent ?? canvas?.scene;
  const size = scene?.grid?.size ?? 100;
  if (token?.center) return { x: token.center.x, y: token.center.y };
  return { x: (doc?.x ?? 0) + ((doc?.width ?? 1) * size) / 2, y: (doc?.y ?? 0) + ((doc?.height ?? 1) * size) / 2 };
}

function insideDomain(state, token) {
  if (!state?.sceneId || ![state.x, state.y, state.radius].every(Number.isFinite) || state.radius <= 0) return false;
  const doc = token?.document ?? token;
  const sceneId = doc?.parent?.id ?? token?.scene?.id;
  if (sceneId !== state.sceneId) return false;
  const tokenLevel = typeof doc?.level === "string" ? doc.level : doc?.level?.id;
  if (state.levelId && tokenLevel !== state.levelId) return false;
  const scene = game.scenes?.get?.(state.sceneId);
  if (!scene) return false;
  if (![token?.center?.x, token?.center?.y].every(Number.isFinite)
      && ![doc?.x, doc?.y].every(Number.isFinite)) return false;
  const c = tokenCenter(token);
  return [c.x, c.y].every(Number.isFinite)
    && Math.hypot(c.x - state.x, c.y - state.y) <= ftToPx(scene, state.radius) + 1;
}

/* V6: Falling Blossom negates guaranteed effects on its wearer; Hollow Wicker Basket
 * protects only selected creatures within 15 ft. Simple Domain redirects damage into
 * a finite barrier, so it must not be treated as unconditional immunity. */
const DOMAIN_WARD_KINDS = new Set(["fallingBlossomDefense", "fallingBlossomOffense", "hollowWickerProtection", "domainAmplification","simpleDomainBarrier"]);
const SIMPLE_DOMAIN_QUEUES=new Map();
function simpleDomainHP(actor){return Math.max(0,(Number(actor?.system?.attributes?.prof)||0)*2*ceMod(actor));}
function simpleDomainAt(target){
  const doc=target?.document??target,scene=doc?.parent;
  if(!scene?.id||!doc?.uuid) return null;
  const candidates=[];
  for(const source of scene.tokens??[]){
    const effect=source.actor?.effects?.find(e=>liveWard(e)&&e.flags?.jjk5e?.kind==="simpleDomainBarrier");
    const f=effect?.flags?.jjk5e;
    if(!f||f.originTokenUuid!==source.uuid||!(f.hp>0)||tokenLevelId(source)!==tokenLevelId(doc)) continue;
    const origin=tokenCenter(source),point=tokenCenter(doc);
    if(origin.x!==f.x||origin.y!==f.y||tokenLevelId(source)!==(f.levelId??null)||Number(source.elevation??0)!==Number(f.elevation??0)) continue;
    const distance=Math.hypot(origin.x-point.x,origin.y-point.y);
    if(distance<=ftToPx(scene,f.radius??10)+1) candidates.push({effect,distance});
  }
  candidates.sort((a,b)=>a.distance-b.distance||String(a.effect.uuid).localeCompare(String(b.effect.uuid)));
  return candidates[0]?.effect??null;
}
/**
 * V.6 Simple Domain against any damaging cursed technique that targets an area (native or Midi damage application):
 * the barrier takes the damage instead, once per effect (the largest share when several protected creatures are hit),
 * and only what exceeds its hit points reaches the creature. Domain profiles already do this themselves
 * (jjk5eSimpleDone). Returns false to replace the original damage application.
 */
const SIMPLE_SHARED=new Map();
const SIMPLE_QUERY=`${MODULE_ID}.simpleDomain`;
function simpleOrigin(options){
  const origin=options?.originatingMessage;
  const activity=origin?.getAssociatedActivity?.();
  const item=activity?.item??origin?.getAssociatedItem?.();
  if(!origin?.id||!item||!(item.flags?.jjk5e?.technique||item.type==="spell")||!activity?.target?.template?.type)return null;
  return {origin,activity,item};
}
function simpleDomainIntercept(actor,amount,options){
  if(!(amount>0)||!options||options.jjk5eSimpleDone||options.midiUndo)return true;
  const src=simpleOrigin(options);
  if(!src)return true;
  const token=actor.getActiveTokens?.()?.[0],doc=token?.document??token;
  const simple=doc?simpleDomainAt(doc):null;
  if(!simple||!(Number(simple.flags.jjk5e.hp)>0))return true;
  // The GM decides how much the barrier takes (one shared record per card and barrier, whoever applies the damage).
  // Without a GM the damage goes through unchanged.
  if(!isActiveGM()&&typeof game.users?.activeGM?.query!=="function")return true;
  const payload={effectUuid:simple.uuid,messageId:src.origin.id,targetUuid:doc.uuid,amount:Math.floor(amount)};
  (async()=>{
    const res=isActiveGM()?await handleSimpleQuery(payload,{user:game.user})
      :await Promise.resolve(game.users.activeGM.query(SIMPLE_QUERY,payload,{timeout:30000})).catch(()=>null);
    const overflow=res&&Number.isFinite(Number(res.overflow))?Math.max(0,Number(res.overflow)):amount;
    if(res?.took>0)await chat(actor,`<p><i class="fas fa-shield-halved"></i> ${t("Domain.SimpleAbsorbed",{name:esc(actor.name),dmg:res.took,left:overflow})}</p>`);
    // amount already carries dnd5e's multiplier and damage modifications: apply the rest as plain damage.
    if(overflow>0)await actor.applyDamage(overflow,{multiplier:1,ignore:true,isDelta:options.isDelta,originatingMessage:options.originatingMessage,jjk5eSimpleDone:true});
  })().catch(err=>reportError("simple domain",err));
  return false;
}
/**
 * GM: one damage share of an area technique against a Simple Domain. Checks that the card is a real area technique,
 * that the user wrote it or owns the target, that the target really stands in that Simple Domain and that the amount
 * is not above twice the card's damage; then shares the absorption per card and barrier (simpleDomainAsk/After). A
 * target asked about twice gets its first answer back.
 */
async function handleSimpleQuery(msg,{user}={}){
  if(!isActiveGM()||!msg||typeof msg.effectUuid!=="string"||typeof msg.targetUuid!=="string"||typeof msg.messageId!=="string")return null;
  const amount=Math.floor(Number(msg.amount));
  // The barrier is the one the target really stands in (never a document the request merely names).
  const target=await fromUuid(msg.targetUuid).catch(()=>null);
  const message=game.messages?.get?.(msg.messageId);
  // A barrier this card already broke no longer shows up around the target: its record for the card still counts.
  const known=SIMPLE_SHARED.get(`${msg.messageId}:${msg.effectUuid}`);
  const effect=(target?simpleDomainAt(target):null)??(known?{uuid:msg.effectUuid,broken:true}:null);
  if(!effect||!target||!message||!user||!(amount>0)||amount>100000)return null;
  if(!simpleOrigin({originatingMessage:message}))return null;
  const author=message.author?.id??message.user?.id??message.user;
  if(!user.isGM&&author!==user.id&&!target.actor?.testUserPermission?.(user,"OWNER"))return null;
  if(effect.uuid!==msg.effectUuid)return null;
  const rolled=(message.rolls??[]).reduce((n,r)=>n+(Number(r.total)||0),0);
  if(rolled>0&&amount>2*rolled)return null;
  const key=`${message.id}:${effect.uuid}`;
  // Serialized per card and barrier: two clients applying the same card at once share one record.
  const prev=SIMPLE_KEY_QUEUE.get(key)??Promise.resolve();
  const run=prev.catch(()=>{}).then(()=>simpleShare(key,effect,target,amount));
  SIMPLE_KEY_QUEUE.set(key,run);
  try{return await run;}finally{if(SIMPLE_KEY_QUEUE.get(key)===run)SIMPLE_KEY_QUEUE.delete(key);}
}
const SIMPLE_KEY_QUEUE=new Map();
async function simpleShare(key,effect,target,amount){
  const entry=SIMPLE_SHARED.get(key)??{shared:null,targets:new Map(),at:Date.now()};
  if(entry.targets.has(target.uuid))return entry.targets.get(target.uuid);
  const ask=simpleDomainAsk(entry.shared,amount);
  let took=0;
  if(ask>0&&!effect.broken){
    const r=await absorbSimpleDomain(effect,ask,`${key}:${amount}`);
    took=r?r.absorbed:0;
  }
  const step=simpleDomainAfter(entry.shared,amount,took);
  entry.shared=step.shared;
  const out={took,overflow:step.overflow};
  entry.targets.set(target.uuid,out);
  SIMPLE_SHARED.set(key,entry);
  for(const [k,v] of SIMPLE_SHARED) if(Date.now()-v.at>10*60*1000) SIMPLE_SHARED.delete(k);
  return out;
}
async function absorbSimpleDomain(effect,damage,eventId){
  if(!isActiveGM()||effect?.flags?.jjk5e?.kind!=="simpleDomainBarrier"||
      !Number.isFinite(damage)||damage<0||typeof eventId!=="string"||eventId.length>200) return null;
  const key=effect.uuid,previous=SIMPLE_DOMAIN_QUEUES.get(key)??Promise.resolve();
  const next=previous.catch(()=>{}).then(async()=>{
    if(!isActiveGM()) return null;
    const current=effect.parent?.effects?.get?.(effect.id);
    if(!current||current.uuid!==key)return null;
    const f=current.flags.jjk5e,history=Array.isArray(f.events)?f.events:[];
    const old=history.find(x=>x.id===eventId);
    if(old) return old.damage===damage?old:null;
    if(!liveWard(current)||!Number.isFinite(f.hp)||f.hp<0) return null;
    const absorbed=Math.min(f.hp,damage),result={id:eventId,damage,absorbed,overflow:damage-absorbed,hp:f.hp-absorbed};
    await current.update({"flags.jjk5e.hp":result.hp,"flags.jjk5e.events":[...history.slice(-99),result],disabled:result.hp===0});
    return result;
  });
  SIMPLE_DOMAIN_QUEUES.set(key,next);
  try{return await next;}finally{if(SIMPLE_DOMAIN_QUEUES.get(key)===next)SIMPLE_DOMAIN_QUEUES.delete(key);}
}
async function endMovedSimpleDomain(token,changes){
  if(!isActiveGM()||!["x","y","elevation","level"].some(k=>Object.hasOwn(changes??{},k))) return;
  const actor=token.actor;
  const effect=actor?.effects?.find(e=>e.flags?.jjk5e?.kind==="simpleDomainBarrier"&&e.flags.jjk5e.originTokenUuid===token.uuid);
  if(!effect) return;
  const f=effect.flags.jjk5e,c=tokenCenter(token);
  if(c.x!==f.x||c.y!==f.y||tokenLevelId(token)!==(f.levelId??null)||Number(token.elevation??0)!==Number(f.elevation??0)) await safeDelete(effect);
}
function amplificationOutcome(defenderRef,attackerRef,maximumOutput=false){
  if(!maximumOutput)return "immune";
  if(!Number.isFinite(defenderRef)||!Number.isFinite(attackerRef))return "unknown";
  const difference=attackerRef-defenderRef;
  return difference>=51?"normal":difference<=-51?"immune":"resistant";
}
async function claimFallingBlossomOffense(actor){
  if(!isActiveGM())return false;
  return queueDomainWork(async()=>{
    const e=actor?.effects?.find(x=>x.flags?.jjk5e?.kind==="fallingBlossomOffense"&&liveWard(x));
    if(!e)return false;
    await safeDelete(e);
    return !actor.effects.get(e.id);
  });
}
function liveWard(effect) {
  return !!effect && !effect.disabled && effect.isSuppressed!==true && effect.duration?.expired !== true &&
    (effect.duration?.remaining == null || effect.duration.remaining > 0);
}
function tokenLevelId(token) {
  const doc = token?.document ?? token;
  return typeof doc?.level === "string" ? doc.level : doc?.level?.id ?? null;
}
function domainWard(target) {
  const doc = target?.document ?? target;
  const actor = target?.actor ?? doc?.actor;
  if (!actor) return null;
  if (actor.flags?.jjk5e?.sureHitImmune) return "Celestial Body";
  if (actor.effects?.some((e) => liveWard(e) && e.flags?.jjk5e?.kind === "fallingBlossomDefense")) return "Falling Blossom Emotion";
  if (actor.effects?.some((e) => liveWard(e) && e.flags?.jjk5e?.kind === "domainAmplification")) return "Domain Amplification";
  const scene = doc?.parent;
  if (!scene?.id || !doc?.uuid) return null;
  for (const source of scene.tokens ?? []) {
    const ward = source.actor?.effects?.find((e) => liveWard(e) && e.flags?.jjk5e?.kind === "hollowWickerProtection");
    const meta = ward?.flags?.jjk5e;
    if (!meta || meta.originTokenUuid !== source.uuid || !meta.chosenTokens?.includes(doc.uuid)) continue;
    if (tokenLevelId(source) !== tokenLevelId(doc)) continue;
    const center = tokenCenter(source), point = tokenCenter(doc);
    if (Math.hypot(center.x - point.x, center.y - point.y) <= ftToPx(scene, meta.radius ?? 15) + 1) return "Hollow Wicker Basket";
  }
  return null;
}
async function activateDomainProtection(actor, item, activity) {
  if (!actor?.isOwner || !item || !activity) return;
  const name = baseName(item);
  const cost = Number(item.flags?.jjk5e?.ceCosts?.[activity.id]);
  const rounds = outputRounds(actor, 10);
  const duration = { rounds, seconds: 6 * rounds };
  if (name === "Falling Blossom Emotion" && cost === 5) {
    return setKindEffect(actor, "fallingBlossomDefense", { name, img: `${ICONS}/domain.svg`, duration,
      description: `<p>${t("Domain.Ward.FallingBlossom")}</p>` });
  }
  if(name==="Falling Blossom Emotion"&&cost===4){
    return setKindEffect(actor,"fallingBlossomOffense",{name:"Falling Blossom Emotion (Offense)",img:`${ICONS}/domain.svg`,
      duration,description:`<p>${t("Domain.Ward.FallingBlossomOffense")}</p>`});
  }
  const simple=name==="Simple Domain"&&item.flags?.jjk5e?.simpleDomainBarrier===true&&cost===4;
  if (!simple&&(name !== "Hollow Wicker Basket" || cost !== 4)) return;
  const selected = [...(canvas?.tokens?.controlled ?? [])].filter((tk) => tk.actor?.uuid === actor.uuid);
  const tokens = actor.getActiveTokens?.() ?? [];
  const source = selected.length === 1 ? selected[0] : tokens.length === 1 ? tokens[0] : null;
  const origin = source?.document ?? source;
  const scene = origin?.parent;
  if (!origin?.uuid || !scene?.id) return;
  if(simple){
    const hp=simpleDomainHP(actor),center=tokenCenter(origin);
    if(!(hp>0))return false;
    const radius=outputDistance(actor,10);
    return setKindEffect(actor,"simpleDomainBarrier",{name:`Simple Domain (${radius} ft)`,img:`${ICONS}/domain.svg`,
      disabled:false,duration,
      description:`<p>${t("Domain.Ward.SimpleDomain",{hp})}</p>`,
      flags:{jjk5e:{hp,max:hp,events:[],radius,originTokenUuid:origin.uuid,x:center.x,y:center.y,levelId:tokenLevelId(origin),elevation:Number(origin.elevation??0)}}});
  }
  const radius = outputDistance(actor, 15);
  const chosen = [origin, ...[...(game.user?.targets ?? [])].map((tk) => tk.document ?? tk)]
    .filter((tk) => tk?.parent?.id === scene.id && tokenLevelId(tk) === tokenLevelId(origin))
    .filter((tk) => { const a = tokenCenter(origin), b = tokenCenter(tk); return Math.hypot(a.x-b.x,a.y-b.y) <= ftToPx(scene,radius)+1; })
    .map((tk) => tk.uuid).filter(Boolean);
  return setKindEffect(actor, "hollowWickerProtection", { name, img: `${ICONS}/domain.svg`, duration,
    description: `<p>${t("Domain.Ward.HollowWicker")}</p>`,
    flags: { jjk5e: { originTokenUuid: origin.uuid, radius, chosenTokens: [...new Set(chosen)] } } });
}
function domainGuaranteedTarget(workflow, target) {
  return !!workflow?.actor && setting("domainSureHit") && domainOpen(workflow.actor)
    && !!workflow.item?.flags?.jjk5e?.technique && !sureHitBlocked(workflow.actor)
    && insideDomain(getDomain(workflow.actor), target);
}
function excludeDomainWardedTargets(workflow) {
  if (!workflow?.targets) return [];
  // Do not strip allied targets from explicitly healing, summoning, teleport or utility activities.
  const type=workflow.activity?.type;
  if(type && !["attack","save","damage"].includes(type)) return [];
  const protectedTargets = (workflow.targets.documents??[...workflow.targets]).filter((tk) => domainGuaranteedTarget(workflow, tk) && domainWard(tk));
  if (!protectedTargets.length) return [];
  const ids = new Set(protectedTargets.map((tk) => (tk?.document ?? tk)?.uuid).filter(Boolean));
  const exclude = (tk) => protectedTargets.includes(tk) || ids.has((tk?.document ?? tk)?.uuid);
  for (const key of ["targets", "hitTargets", "hitTargetsEC", "saves", "failedSaves", "applicationTargets", "effectTargets"]) {
    if (typeof workflow[key]?.has === "function" && typeof workflow[key]?.delete==="function") {
      // Midi TokenDocumentSets can include off-canvas documents invisible to their iterator.
      for(const tk of (workflow[key].documents??[...workflow[key]])) if(exclude(tk)) workflow[key].delete(tk);
    }
  }
  return protectedTargets;
}
/** No sure hit during an unresolved clash, or against targets outside the domain. */
function sureHitBlocked(actor) {
  const state = getDomain(actor);
  if (!state) return false;
  if (state.clash && !state.clash.resolved) return true;
  let root = actor;
  if (state.reactionRootUuid) { try { root = fromUuidSync(state.reactionRootUuid); } catch { root = null; } }
  const window = root?.getFlag?.(MODULE_ID, "domainReactionWindow");
  if (window?.status === "open" && (state.reactionRootUuid ? window.openingId === state.reactionRootOpening : window.openingId === state.openingId)) return true;
  return state.lethal === false || !!state.noSureHit;
}

/* ---- GM side: zone on the canvas ---- */

const regionShape = (type, x, y, r) => (type === "circle" ? { type, x, y, radius: r, rotation: 0, hole: false }
  : { type: "ellipse", x, y, radiusX: r, radiusY: r, rotation: 0, hole: false });

/** The drawn barrier: the rules circle (its radius stays in feet) clipped to the map, so it never covers the padding. */
function sceneRectOf(scene) {
  const rect = scene?.dimensions?.sceneRect;
  return rect && [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) && rect.width > 0 && rect.height > 0 ? rect : null;
}
function domainFits(scene, x, y, r) {
  const rect = sceneRectOf(scene);
  return !rect || (x - r >= rect.x && y - r >= rect.y && x + r <= rect.x + rect.width && y + r <= rect.y + rect.height);
}
function clippedDomainPolygon(scene, x, y, r, steps = 72) {
  const rect = sceneRectOf(scene);
  const points = [];
  for (let i = 0; i < steps; i++) {
    const a = (2 * Math.PI * i) / steps;
    // Projection onto the rectangle never moves a point away from a centre inside it: the outline stays within the rules circle.
    const px = Math.round(clamp(x + r * Math.cos(a), rect.x, rect.x + rect.width));
    const py = Math.round(clamp(y + r * Math.sin(a), rect.y, rect.y + rect.height));
    const last = points.length - 2;
    if (last >= 0 && points[last] === px && points[last + 1] === py) continue;
    points.push(px, py);
  }
  return { type: "polygon", points, hole: false };
}
/** Region visibility for domain and clash zones (pure). Unknown values fall back to "layer". */
function zoneVisibility(choice = setting("domainZoneVisibility")) {
  const V = globalThis.CONST?.REGION_VISIBILITY ?? { LAYER: 0, GAMEMASTER: 1, ALWAYS: 2 };
  return choice === "always" ? V.ALWAYS ?? 2 : choice === "gm" ? V.GAMEMASTER ?? 1 : V.LAYER ?? 0;
}
async function restyleDomainZones() {
  const visibility = zoneVisibility();
  for (const scene of game.scenes ?? []) {
    const ids = [...(scene.regions ?? [])].filter((r) => (r.flags?.jjk5e?.domain || r.flags?.jjk5e?.clashZone) && r.visibility !== visibility).map((r) => ({ _id: r.id, visibility }));
    if (ids.length) await scene.updateEmbeddedDocuments("Region", ids);
  }
}
function domainZoneShape(scene, type, x, y, r) {
  return type === "polygon" ? clippedDomainPolygon(scene, x, y, r) : regionShape(type, x, y, r);
}
/** A template cannot be clipped: shrink its drawn radius (feet) until the circle fits the map. */
function fittedTemplateDistance(scene, x, y, radius) {
  const rect = sceneRectOf(scene);
  if (!rect) return radius;
  const room = Math.min(x - rect.x, y - rect.y, rect.x + rect.width - x, rect.y + rect.height - y);
  const grid = scene?.grid ?? {};
  const ft = (room / (Number(grid.size) || 100)) * (Number(grid.distance) || 5);
  return Math.max(Math.min(radius, Math.floor(ft)), Number(grid.distance) || 5);
}

GM_EXTRA.domainZone = async ({ sceneId, x, y, radius, name, color, actorUuid, openingId }) => {
  if (!isActiveGM()) return;
  const actor = await domainActor(actorUuid);
  const state = getDomain(actor);
  const scene = game.scenes?.get?.(sceneId);
  if (!scene || !state?.open || state.openingId !== openingId || state.sceneId !== sceneId) return;
  if (state.zone && scene.getEmbeddedDocument?.(state.zone.kind, state.zone.id)) return;
  ({ x, y, radius } = state);
  const r = ftToPx(scene, radius);
  let zone = null;
  const v14 = (Number(game.release?.generation) || 0) >= 14;
  const shapes = v14 ? ["circle", "ellipse"] : ["ellipse", "circle"];
  if (!domainFits(scene, x, y, r)) shapes.unshift("polygon");
  for (const shape of shapes) {
    if (zone) break;
    try {
      const data = { name, color, shapes: [domainZoneShape(scene, shape, x, y, r)],
        visibility: zoneVisibility(), flags: { jjk5e: { domain: actorUuid, openingId } } };
      if (v14 && state.levelId) data.levels = [state.levelId];
      const [region] = await scene.createEmbeddedDocuments("Region", [data]);
      if (region) zone = { kind: "Region", id: region.id, shape };
    } catch (err) { log(`region (${shape}) failed`, err); }
  }
  // Foundry 14 removed MeasuredTemplate: the template fallback only exists on older cores.
  if (!zone && CONFIG.MeasuredTemplate?.documentClass) {
    try {
      const [tpl] = await scene.createEmbeddedDocuments("MeasuredTemplate", [{ t: "circle", x, y, distance: fittedTemplateDistance(scene, x, y, radius),
        fillColor: color, borderColor: color, flags: { jjk5e: { domain: actorUuid, openingId } } }]);
      if (tpl) zone = { kind: "MeasuredTemplate", id: tpl.id };
    } catch (err) { log("template failed", err); }
  }
  const latest = getDomain(actor);
  if (zone && latest?.open && latest.openingId === openingId) {
    await setDomain(actor, { ...latest, zone });
    await domainSceneFX(scene, true);
  } else if (zone) await safeDelete(scene.getEmbeddedDocument?.(zone.kind, zone.id));
};

/**
 * V.6 clash area: two clashing domains share a 350 ft area (175 ft each); every extra domain widens it by 175 ft.
 * Drawn as one Region per clash group, centred between the casters and clipped to the map. Rules still use each
 * domain's own radius: this is the picture of the shared battlefield.
 */
const CLASH_ZONE_COLOR = "#c41e3a";
function clashGroups(scene) {
  const open = engineActors().map((a) => [a, getDomain(a)])
    .filter(([, s]) => s?.open && s.sceneId === scene.id && s.clash && !s.clash.resolved && Number.isFinite(s.x) && Number.isFinite(s.y));
  const byUuid = new Map(open.map(([a, s]) => [a.uuid, s]));
  const seen = new Set(), groups = [];
  for (const [actor] of open) {
    if (seen.has(actor.uuid)) continue;
    const group = [], stack = [actor.uuid];
    while (stack.length) {
      const uuid = stack.pop();
      if (seen.has(uuid) || !byUuid.has(uuid)) continue;
      seen.add(uuid); group.push(uuid);
      for (const peer of [byUuid.get(uuid).clash.with].flat()) if (!seen.has(peer)) stack.push(peer);
    }
    if (group.length > 1) groups.push(group.sort());
  }
  return groups.map((uuids) => {
    const states = uuids.map((u) => byUuid.get(u));
    return { key: uuids.join("|"), x: states.reduce((n, st) => n + st.x, 0) / states.length,
      y: states.reduce((n, st) => n + st.y, 0) / states.length, radius: 87.5 * uuids.length, levelId: states[0].levelId ?? null };
  });
}
async function syncClashZones(scene) {
  if (!isActiveGM() || !scene) return 0;
  const groups = setting("domainZones") ? clashGroups(scene) : [];
  const existing = [...(scene.regions ?? [])].filter((r) => r.flags?.jjk5e?.clashZone);
  let removed = 0;
  for (const region of existing) if (!groups.some((g) => g.key === region.flags.jjk5e.clashZone)) { await safeDelete(region); removed++; }
  const v14 = (Number(game.release?.generation) || 0) >= 14;
  for (const g of groups) {
    if (existing.some((r) => r.flags.jjk5e.clashZone === g.key && scene.getEmbeddedDocument?.("Region", r.id))) continue;
    const r = ftToPx(scene, g.radius);
    const shape = domainFits(scene, g.x, g.y, r) ? (v14 ? "circle" : "ellipse") : "polygon";
    const data = { name: t("Domain.ClashZone"), color: CLASH_ZONE_COLOR, shapes: [domainZoneShape(scene, shape, g.x, g.y, r)],
      visibility: zoneVisibility(), flags: { jjk5e: { clashZone: g.key } } };
    if (v14 && g.levelId) data.levels = [g.levelId];
    try { await scene.createEmbeddedDocuments("Region", [data]); } catch (err) { log("clash region failed", err); }
  }
  return removed;
}

GM_EXTRA.domainZoneResize = async ({ sceneId, zone, x, y, radius, actorUuid, openingId }) => {
  if (!isActiveGM()) return;
  const scene = game.scenes?.get?.(sceneId);
  const doc = zone && scene?.getEmbeddedDocument?.(zone.kind, zone.id);
  if (!doc || doc.flags?.jjk5e?.domain !== actorUuid ||
      (doc.flags?.jjk5e?.openingId && doc.flags.jjk5e.openingId !== openingId)) return;
  const r = ftToPx(scene, radius);
  if (zone.kind === "Region") {
    // A shrinking loser may come to fit the map (or a clipped one may stop fitting): keep the drawn shape inside it.
    const shape = domainFits(scene, x, y, r) ? (zone.shape === "polygon" ? ((Number(game.release?.generation) || 0) >= 14 ? "circle" : "ellipse") : zone.shape ?? "ellipse") : "polygon";
    await doc.update({ shapes: [domainZoneShape(scene, shape, x, y, r)] });
  } else await doc.update({ distance: fittedTemplateDistance(scene, x, y, radius) });
};

GM_EXTRA.domainZoneDelete = async ({ sceneId, zone, actorUuid, openingId }) => {
  if (!isActiveGM()) return;
  const scene = game.scenes?.get?.(sceneId);
  const doc = zone && scene?.getEmbeddedDocument?.(zone.kind, zone.id);
  if (doc && (doc.flags?.jjk5e?.domain !== actorUuid ||
      (doc.flags?.jjk5e?.openingId && doc.flags.jjk5e.openingId !== openingId))) return;
  if (doc) await safeDelete(doc);
  if (zone && scene) await domainSceneFX(scene, false, actorUuid);
};

async function setDomain(actor, state) {
  if (!isActiveGM() || !actor) return false;
  const previous = getDomain(actor);
  if (state === null) await actor.unsetFlag(MODULE_ID, "domainState");
  else await actor.setFlag(MODULE_ID, "domainState", state);
  if (state?.openingId && previous?.openingId === state.openingId && previous.radius !== state.radius) {
    const scene = game.scenes?.get(state.sceneId);
    if (state.radius < previous.radius) {
      for (const uuid of previous.blastTargets ?? []) {
        const token = await fromUuid(uuid).catch(() => null);
        const effects = token?.actor?.effects?.filter(effect => effect.flags?.jjk5e?.kind === "domainWallPin" &&
          effect.flags.jjk5e.openingId === state.openingId) ?? [];
        for (const effect of effects) await safeDelete(effect);
      }
    }
    const moves = [...(scene?.tokens ?? [])].filter(token => {
      const marker = barrierMarkerMeta(token);
      return marker?.actorUuid === actor.uuid && marker.openingId === state.openingId;
    }).map(token => ({ _id: token.id, ...barrierMarkerPosition(scene, state) }));
    if (moves.length) await scene.updateEmbeddedDocuments("Token", moves).catch(err => reportError("barrier marker resize", err));
  }
  refreshDomainApps(actor);
  return true;
}

/* ---- Opening / closing ---- */

async function damageBarrier(actor, amount, side = "outside", type = "") {
  if (!isActiveGM() || !["inside", "outside"].includes(side)) return null;
  const state = getDomain(actor);
  if (!state?.open || state.noBarrier || !Number.isFinite(Number(amount)) || Number(amount) < 0) return null;
  let dmg = Number(amount);
  const balanced = state.balanced;
  const flipped = state.flipped;
  if (!balanced) {
    const vulnSide = flipped ? "inside" : "outside";
    if (side === vulnSide && type !== "psychic") dmg *= 2;
    else if (side !== vulnSide) dmg = Math.floor(dmg / 2);
  }
  state.hp = Math.max(0, state.hp - dmg);
  state.damageTaken = (state.damageTaken ?? 0) + dmg;
  await setDomain(actor, state);
  for(const proxy of game.actors??[]){
    const f=proxy.flags?.jjk5e?.barrierMarker;
    if(f?.actorUuid===actor.uuid&&f.openingId===state.openingId)
      await proxy.update({"system.attributes.hp.value":state.hp},{jjk5eBarrier:true}).catch(err => reportError("barrier marker HP",err));
  }
  await chat(actor, `<p><i class="fas fa-shield-halved"></i> ${t("Domain.BarrierHit", { dmg, side: t(`Domain.Side.${side}`), hp: state.hp, max: state.max })}</p>`)
    .catch(err => reportError("barrier damage chat",err));
  if (state.hp <= 0) await closeDomainOf(actor, t("Domain.Shattered", { name: esc(actor.name) }), state.openingId);
  return state.hp;
}

/** Barrier attacks use a GM-reviewed dice formula and measured distance to the circle. */
function barrierAttackGeometry(state, token) {
  if (!state?.open || state.noBarrier || ![state.x, state.y, state.radius].every(Number.isFinite) || state.radius <= 0) return null;
  const doc = token?.document ?? token;
  const scene = game.scenes.get(state.sceneId);
  if (!scene || doc?.parent?.id !== scene.id || ![doc.x, doc.y].every(Number.isFinite)) return null;
  const level = typeof doc.level === "string" ? doc.level : doc.level?.id;
  if (state.levelId && level !== state.levelId) return null;
  const center = tokenCenter(doc);
  const units = Number(scene.grid?.distance ?? 5), pixels = Number(scene.grid?.size ?? 100);
  if (!(units > 0 && pixels > 0)) return null;
  const distance = Math.hypot(center.x - state.x, center.y - state.y) * units / pixels;
  return { side: distance <= state.radius ? "inside" : "outside", distance: Math.abs(distance - state.radius) };
}
async function attackBarrier(actor, seeker, data) {
  if (!isActiveGM() || !seeker) return false;
  const state = getDomain(actor);
  if (!state?.open || state.openingId !== data.openingId || state.noBarrier) return false;
  if (typeof data.tokenUuid !== "string" || data.tokenUuid.length > 256) return false;
  const token = await fromUuid(data.tokenUuid).catch(() => null);
  if (token?.actor?.uuid !== seeker.uuid) return false;
  const geo = barrierAttackGeometry(state, token);
  // Weak Points: from inside, the barrier can only be damaged once this attacker has found its weak spot.
  if (geo?.side === "inside" && !(state.weakSpot ?? []).includes(seeker.uuid)) {
    await chat(seeker, `<p><i class="fas fa-crosshairs"></i> ${t("Domain.NeedWeakSpot", { name: esc(seeker.name) })}</p>`);
    return false;
  }
  const bonus = Number(data.bonus), range = Number(data.range);
  const formula = String(data.formula ?? "").trim();
  if (!geo || !Number.isFinite(range) || range < 0 || range > 2000 || geo.distance > range ||
      !Number.isInteger(bonus) || Math.abs(bonus) > 100 ||
      !/^\d{1,2}d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d{1,3})?$/.test(formula) ||
      !["", "psychic"].includes(data.type ?? "")) return false;
  if (typeof data.requestId !== "string" || data.requestId.length > 80) return false;
  if ((state.barrierRequests ?? []).includes(data.requestId)) return false;
  state.barrierRequests = [...(state.barrierRequests ?? []).slice(-99), data.requestId];
  await setDomain(actor, state);
  // Compression (900): attacks against the compressed barrier from outside have disadvantage.
  const disadvantage = !!state.compressed && geo.side === "outside";
  const attack = await new Roll(`${disadvantage ? "2d20kl1" : "1d20"} + (${bonus})`).evaluate();
  const natural = attack.dice?.[0]?.results?.find((d) => d.active !== false)?.result ?? attack.dice?.[0]?.total;
  const hit = natural === 20 || (natural !== 1 && attack.total >= state.ac);
  await attack.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t(hit ? "Domain.BarrierAttackHit" : "Domain.BarrierAttackMiss") });
  if (!hit) return { hit: false };
  if (data.nonmagical === true && (Number(state.refinement) || 0) >= 800) {
    await chat(actor, `<p><i class="fas fa-shield-halved"></i> ${t("Domain.DurableImmune", { name: esc(actor.name) })}</p>`);
    return { hit: true, hp: state.hp };
  }
  const damage = await new Roll(formula).evaluate();
  await damage.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t("Domain.HitBarrier") });
  if (getDomain(actor)?.openingId !== data.openingId) return false;
  const hp = await damageBarrier(actor, Math.max(0, damage.total), geo.side, data.type);
  return { hit: true, hp };
}
/**
 * A barrier marker's HP mirrors the domain barrier. HP changed on the marker by anything but the module (a damage card
 * applied to the marker, a sheet edit) is not written to the marker: damage goes to the domain barrier as an outside
 * hit, which then writes the marker; healing is refused (only the domain's own rules restore its barrier).
 */
function guardBarrierMarker(actor, changes, options) {
  const meta = actor?.flags?.jjk5e?.barrierMarker;
  if (!meta || options?.jjk5eBarrier) return;
  const next = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
  if (next === undefined) return;
  const before = Number(actor.system?.attributes?.hp?.value) || 0;
  const dmg = Math.max(0, Math.floor(before - (Number(next) || 0)));
  if (dmg > 0 && isActiveGM()) {
    domainActor(meta.actorUuid).then((owner) => {
      if (getDomain(owner)?.openingId !== meta.openingId) return null;
      return damageBarrier(owner, dmg, "outside");
    }).catch((err) => reportError("barrier marker damage", err));
  }
  return false;
}
function barrierMarkerMeta(token){
  const doc=token?.document??token;
  const f=doc?.flags?.jjk5e?.barrierMarker;
  return f?.actorUuid&&f?.openingId?f:null;
}
function barrierMarkerPosition(scene, state) {
  const size = Number(scene.grid?.size) || 100;
  const radius = ftToPx(scene, state.radius);
  let x = state.x + radius - size / 2, y = state.y - size / 2;
  const rect = sceneRectOf(scene);
  if (rect) {
    if (x + size > rect.x + rect.width && state.x - radius - size / 2 >= rect.x) x = state.x - radius - size / 2;
    x = clamp(x, rect.x, Math.max(rect.x, rect.x + rect.width - size));
    y = clamp(y, rect.y, Math.max(rect.y, rect.y + rect.height - size));
  }
  return { x, y };
}
async function createBarrierMarker(actor){
  return queueDomainWork(() => ensureBarrierMarker(actor));
}
async function ensureBarrierMarker(actor){
    if (!isActiveGM()) return false;
    const state=getDomain(actor),scene=game.scenes.get(state?.sceneId);
    if(!state?.open||state.noBarrier||!scene||!Number.isFinite(state.x)||!Number.isFinite(state.y)||!Number.isFinite(state.radius)) return false;
    const meta={actorUuid:actor.uuid,openingId:state.openingId};
    const existing=[...scene.tokens].find(t=>{const f=barrierMarkerMeta(t);return f?.actorUuid===meta.actorUuid&&f.openingId===meta.openingId;});
    if(existing) return existing;
    const ActorClass=docClass("Actor");
    if(typeof ActorClass?.create!=="function"||typeof scene.createEmbeddedDocuments!=="function") return false;
    const proxy=await ActorClass.create({name:t("Domain.MarkerName",{name:actor.name}),type:"npc",img:`${ICONS}/domain.svg`,
      system:{attributes:{hp:{value:state.hp,max:state.max},ac:{calc:"flat",flat:state.ac}},
        // Durable Barrier (800+): immune to non-magical damage (dnd5e: physical types bypassed by magic).
        ...((Number(state.refinement)||0)>=800?{traits:{di:{value:["bludgeoning","piercing","slashing"],bypasses:["mgc"]}}}:{})},
      flags:{jjk5e:{barrierMarker:meta}},ownership:{default:0}});
    if(!proxy) return false;
    try{
      const {x,y}=barrierMarkerPosition(scene,state);
      const data={name:proxy.name,actorId:proxy.id,actorLink:true,x,y,width:1,height:1,
        texture:{src:`${ICONS}/domain.svg`},flags:{jjk5e:{barrierMarker:meta}}};
      if(state.levelId) data.level=state.levelId;
      const [marker]=await scene.createEmbeddedDocuments("Token",[data]);
      if(!marker) throw Error("No barrier marker created");
      return marker;
    }catch(err){
      await safeDelete(proxy);
      reportError("barrier marker",err);return false;
    }
}
async function attackSelectedBarrier(){
  const targets=[...(game.user?.targets??[])];
  if(targets.length!==1) return false;
  const meta=barrierMarkerMeta(targets[0]);
  if(!meta) return false;
  const actor=await domainActor(meta.actorUuid),state=getDomain(actor);
  if(!state?.open||state.openingId!==meta.openingId||state.noBarrier) return false;
  return promptBarrierAttack(actor);
}
async function promptBarrierAttack(actor) {
  const tk = canvas?.tokens?.controlled?.[0];
  const seeker = tk?.actor;
  if (!seeker?.isOwner || !tk?.document?.uuid) return ui.notifications.warn(t("Domain.SelectAttacker"));
  const state = getDomain(actor);
  if (!state?.open || state.noBarrier) return;
  const result = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.AttackBarrier") }, rejectClose: false,
    content: `<p>${t("Domain.BarrierAttackHint")}</p><label>${t("Domain.AttackBonus")}<input name="bonus" type="number" value="0"></label>
      <label>${t("Domain.AttackRange")}<input name="range" type="number" min="0" value="5"></label>
      <label>${t("Domain.DamageFormula")}<input name="formula" value="1d8"></label>
      <label><input type="checkbox" name="psychic">${t("Domain.Psychic")}</label>
      <label><input type="checkbox" name="nonmagical">${t("Domain.NonMagical")}</label>`,
    ok: { callback: (e,b) => ({ bonus: b.form.elements.bonus.valueAsNumber, range: b.form.elements.range.valueAsNumber,
      formula: b.form.elements.formula.value, type: b.form.elements.psychic.checked ? "psychic" : "", nonmagical: !!b.form.elements.nonmagical?.checked }) } });
  if (!result) return;
  const done = await requestDomainAuthority("attack", { ...result, actorUuid: actor.uuid, seekerUuid: seeker.uuid,
    tokenUuid: tk.document.uuid, openingId: state.openingId, requestId: foundry.utils.randomID() });
  if (!done) ui.notifications.warn(t("Domain.AttackRejected"));
  return done;
}
/** DC used against a domain: the caster's spell (CE) save DC, else 8 + proficiency + CE modifier. */
function domainSaveDC(actor) {
  return Number(actor?.system?.attributes?.spell?.dc) || 8 + (Number(actor?.system?.attributes?.prof) || 2) + ceMod(actor);
}
/**
 * V.6 Forming a Weak Spot: once the barrier has lost at least 1/3 of its maximum HP, a creature outside can take an
 * action and make a STR, CHA or WIS save (against the caster's CE DC) to open a 10 × 10 ft hole while concentrating.
 */
async function promptWeakHole() {
  const targets = [...(game.user?.targets ?? [])];
  const meta = targets.length === 1 ? barrierMarkerMeta(targets[0]) : null;
  const tk = canvas?.tokens?.controlled?.[0];
  if (!meta || !tk?.actor?.isOwner) return ui.notifications.warn(t("Domain.WeakHoleSelect"));
  const caster = await domainActor(meta.actorUuid), state = getDomain(caster);
  if (!state?.open || state.noBarrier || state.openingId !== meta.openingId) return;
  if ((Number(state.max) - Number(state.hp)) < Math.ceil(Number(state.max) / 3)) return ui.notifications.warn(t("Domain.WeakHoleTooSoon"));
  const ability = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Domain.WeakHole") }, rejectClose: false,
    content: `<p>${t("Domain.WeakHoleHint", { dc: domainSaveDC(caster) })}</p>`,
    buttons: ["str", "cha", "wis"].map((a) => ({ action: a, label: CONFIG.DND5E?.abilities?.[a]?.label ?? a.toUpperCase() })) });
  if (!["str", "cha", "wis"].includes(ability)) return;
  return requestDomainAuthority("weakHole", { actorUuid: caster.uuid, seekerUuid: tk.actor.uuid, tokenUuid: tk.document.uuid, openingId: state.openingId, ability });
}
async function formWeakHole(caster, seeker, data) {
  const state = getDomain(caster);
  if (!state?.open || state.noBarrier || state.openingId !== data.openingId || !["str", "cha", "wis"].includes(data.ability)) return false;
  if ((Number(state.max) - Number(state.hp)) < Math.ceil(Number(state.max) / 3)) return false;
  const token = await fromUuid(data.tokenUuid).catch(() => null);
  if (token?.actor?.uuid !== seeker.uuid || barrierAttackGeometry(state, token)?.side !== "outside") return false;
  const save = Number(seeker.system?.abilities?.[data.ability]?.save?.value ?? seeker.system?.abilities?.[data.ability]?.save ?? seeker.system?.abilities?.[data.ability]?.mod) || 0;
  const dc = domainSaveDC(caster);
  const roll = await new Roll(`1d20 + ${save}`).evaluate();
  const ok = roll.total >= dc;
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: t("Domain.WeakHoleRoll", { dc }) });
  if (ok) {
    await setDomain(caster, { ...getDomain(caster), weakHole: [...new Set([...(state.weakHole ?? []), seeker.uuid])] });
    // The hole stays open while the seeker concentrates: dropping this effect (or concentration) closes it.
    await seeker.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Domain.WeakHoleEffect", { domain: caster.name }), img: "icons/svg/door-exit.svg",
      statuses: ["concentrating"], flags: { jjk5e: { kind: "domainWeakHole", casterUuid: caster.uuid, openingId: state.openingId } } })]);
  }
  await chat(seeker, `<p><i class="fas fa-door-open"></i> ${t(ok ? "Domain.WeakHoleOpen" : "Domain.WeakHoleFail", { name: esc(seeker.name), domain: esc(caster.name) })}</p>`);
  return ok;
}
/**
 * V.6 expansion blast: creatures caught by the expansion but not chosen take Xd6 bludgeoning (X = CE modifier)
 * and are pushed to the edge of the barrier. The GM targets them and presses the card button.
 */
const canResolveOutsideBlast = state => !!(state?.open && !state.noBarrier && !state.incomplete && !state.barrierless &&
  state.sceneId && Number.isFinite(state.x) && Number.isFinite(state.y) && !state.blastDone &&
  (state.openingRadius == null || state.radius === state.openingRadius));

function outsideBlastTarget(caster, state, token) {
  return !!(token?.actor && token.actor.uuid !== caster.uuid && !barrierMarkerMeta(token) &&
    !state.blastTargets?.includes(token.uuid) && insideDomain(state, token));
}

async function promptOutsideBlast(caster, openingId) {
  const state = getDomain(caster);
  if (!game.user.isGM || !canResolveOutsideBlast(state) || state.openingId !== openingId) return false;
  const tokens = [...(game.user?.targets ?? [])].map(tk => tk.document ?? tk)
    .filter(token => outsideBlastTarget(caster, state, token)).slice(0, 50);
  if (!tokens.length) { ui.notifications.warn(t("Domain.OutsideSelect")); return false; }
  const content = `<p>${t("Domain.OutsideGMHint")}</p>${tokens.map((token, i) => `<fieldset>
    <legend>${esc(token.name ?? token.actor.name)}</legend>
    <label>${t("Domain.OutsideObjects")} <input type="number" name="objects${i}" value="0" min="0" max="99" step="1"></label>
    <label class="jjk-check"><input type="checkbox" name="wall${i}"> ${t("Domain.OutsideWall")}</label>
    </fieldset>`).join("")}`;
  const entries = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("Domain.OutsideTitle") }, content, rejectClose: false,
    ok: { callback: (_event, button) => tokens.map((token, i) => ({ uuid: token.uuid,
      objects: button.form.elements[`objects${i}`].valueAsNumber, wall: button.form.elements[`wall${i}`].checked })) }
  });
  if (!entries) return false;
  return requestDomainAuthority("outsideBlast", { actorUuid: caster.uuid, openingId, entries });
}

function outsideBlastDestination(scene, state, token) {
  const center = tokenCenter(token);
  const dx = center.x - state.x, dy = center.y - state.y;
  const distance = Math.hypot(dx, dy);
  // No unique push direction at the center. Scene boundaries and walls require a GM decision.
  if (distance <= 0.5 || typeof token.object?.checkCollision !== "function") return null;
  const size = scene.grid?.size ?? 100;
  const width = (Number(token.width) || 1) * size, height = (Number(token.height) || 1) * size;
  const edge = ftToPx(scene, state.radius) + Math.hypot(width, height) / 2 + 1;
  const destination = { x: state.x + dx * edge / distance, y: state.y + dy * edge / distance };
  const x = Math.round(destination.x - width / 2), y = Math.round(destination.y - height / 2);
  const r = scene.dimensions?.sceneRect;
  if (!r || x < r.x || y < r.y || x + width > r.x + r.width || y + height > r.y + r.height ||
      token.object.checkCollision({ x: x + width / 2, y: y + height / 2 }, { origin: center, type: "move", mode: "any" })) return null;
  return { x, y };
}

async function outsideBlast(caster, data) {
  const state = getDomain(caster);
  if (!isActiveGM() || !canResolveOutsideBlast(state) || state.openingId !== data.openingId ||
      !Array.isArray(data.entries) || data.entries.length > 50) return false;
  const scene = game.scenes.get(state.sceneId);
  if (!scene) return false;
  const targets = new Map();
  for (const entry of data.entries) {
    const { uuid, objects, wall } = entry ?? {};
    if (typeof uuid !== "string" || !Number.isSafeInteger(objects) || objects < 0 || objects > 99 || typeof wall !== "boolean") return false;
    const doc = await fromUuid(uuid).catch(() => null);
    if (outsideBlastTarget(caster, state, doc) && typeof doc.actor.applyDamage === "function" && !targets.has(doc.actor.uuid))
      targets.set(doc.actor.uuid, { doc, objects, wall });
  }
  if (!targets.size) return false;
  const n = Math.max(0, state.openingModifier ?? ceMod(caster));
  const base = n ? await new Roll(reducedDamageDice(`${n}d6`, actorOutput(caster).tiers)).evaluate() : null;
  if (base) await base.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: caster }), flavor: t("Domain.OutsideBase") });
  for (const { doc, objects, wall } of targets.values()) {
    const latest = getDomain(caster);
    if (!canResolveOutsideBlast(latest) || latest.openingId !== state.openingId) return false;
    if (!outsideBlastTarget(caster, latest, doc)) continue;
    const roll = objects ? await new Roll(`${objects}d4`).evaluate() : null;
    const name = esc(doc.name ?? doc.actor.name);
    if (roll) await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor: caster }), flavor: t("Domain.OutsideCollision", { name }) });
    const destination = wall ? null : outsideBlastDestination(scene, state, doc);
    // Record before the non-transactional native HP write so retrying cannot deal damage twice.
    if (!(await setDomain(caster, { ...latest, blastTargets: [...(latest.blastTargets ?? []), doc.uuid] }))) return false;
    try {
      const damage = (base?.total ?? 0) + (roll?.total ?? 0);
      if (damage > 0) await doc.actor.applyDamage([{ value: damage, type: "bludgeoning" }]);
      if (destination) await doc.update(destination);
      if (wall) await doc.actor.createEmbeddedDocuments("ActiveEffect", [{
        name: t("Domain.OutsideBreath"), img: `${ICONS}/domain.svg`,
        description: `<p>${t("Domain.OutsideBreathHint")}</p>`,
        flags: { jjk5e: { kind: "domainWallPin", openingId: state.openingId } }
      }]);
      if (!destination) await chat(caster, `<p>${t("Domain.OutsidePlace", { name })}</p>`);
    } catch (err) {
      reportError("domain expansion target", err);
      ui.notifications.error(t("Domain.OutsideReview", { name: doc.name ?? doc.actor.name }));
    }
  }
  const latest = getDomain(caster);
  if (latest?.openingId !== state.openingId) return false;
  await setDomain(caster, { ...latest, blastDone: true });
  return true;
}

/** Total Mastery (1000): inside your domain, action techniques become bonus actions and bonus actions become free.
 *  Applied when the domain opens and restored when it closes; originals are kept on each item. */
async function setMasteryActivations(actor, on) {
  if (!actor?.isOwner) return 0;
  let n = 0;
  for (const item of actor.items) {
    if (!item.flags?.jjk5e?.technique || item.flags.jjk5e.domainActivity) continue;
    const acts = item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {});
    const saved = item.flags.jjk5e.masteryOriginal ?? {};
    const update = {};
    for (const act of acts) {
      if (!act?.id) continue;
      if (on) {
        const type = act.activation?.type;
        if (!["action", "bonus"].includes(type) || saved[act.id]) continue;
        saved[act.id] = { type, condition: act.activation?.condition ?? "" };
        update[`system.activities.${act.id}.activation.type`] = type === "action" ? "bonus" : "special";
        if (type === "bonus") update[`system.activities.${act.id}.activation.condition`] = t("Domain.MasteryFree");
      } else if (saved[act.id]) {
        update[`system.activities.${act.id}.activation.type`] = saved[act.id].type;
        update[`system.activities.${act.id}.activation.condition`] = saved[act.id].condition;
      }
    }
    if (!Object.keys(update).length) continue;
    update[`flags.${MODULE_ID}.masteryOriginal`] = on ? saved : null;
    await item.update(update);
    n++;
  }
  return n;
}

/** Full turn below 200, an action from 200, a bonus action at 1000 (V.6 Quicker Expansion / Total Mastery). */
function domainActivationFor(ref) {
  return ref >= 1000 ? { type: "bonus", value: 1, condition: "" }
    : ref >= 200 ? { type: "action", value: 1, condition: "" }
      : { type: "special", value: null, condition: "Full turn: Action + Bonus Action + Movement" };
}
async function syncDomainActivation(actor) {
  if (!actor?.isOwner) return 0;
  const want = domainActivationFor(refinementOf(actor));
  let changed = 0;
  for (const item of actor.items) {
    const id = item.flags?.jjk5e?.domainActivity;
    if (!id || item.flags?.jjk5e?.incompleteDomain) continue;
    const act = item.system?.activities?.get?.(id) ?? item.system?.activities?.[id];
    if (!act || (act.activation?.type === want.type && (act.activation?.condition ?? "") === want.condition)) continue;
    await item.update({ [`system.activities.${id}.activation`]: { ...(act.activation ?? {}), ...want, override: true } });
    changed++;
  }
  return changed;
}

async function findWeakSpot(domainActor, seeker) {
  seeker = seeker ?? canvas?.tokens?.controlled?.[0]?.actor ?? game.user.character;
  if (!seeker) return ui.notifications.warn(t("Notify.NoActor"));
  const res = await seeker.rollSkill?.({ skill: "prc" }, {}, {}) ?? null;
  const roll = Array.isArray(res) ? res[0] : res;
  const total = Number(roll?.total);
  if (!Number.isFinite(total)) return null;
  const ok = total >= 30;
  if (ok) await requestDomainAuthority("weakSpot", { actorUuid: domainActor.uuid, seekerUuid: seeker.uuid,
    openingId: getDomain(domainActor)?.openingId, total });
  await chat(seeker, `<p><i class="fas fa-crosshairs"></i> ${t(ok ? "Domain.WeakFound" : "Domain.WeakMissed", { name: esc(seeker.name), total })}</p>`);
  return ok;
}

/* ---- Clashes ---- */

function clashRounds(diff) { return clashRoundsFromRefinement(diff); }

function clashParticipant(actor, state, status = t(`Domain.Role.${state.clash.role}`)) {
  return `<li data-role="${state.clash.role}"><strong>${esc(actor.name)}</strong>
    <span class="jjk-domain-clash-score" title="${esc(t("Domain.Refinement"))}">${esc(String(state.refinement))}</span>
    <small>${esc(status)}</small></li>`;
}

async function detectClash(actor) {
  const mine = getDomain(actor);
  if (!isActiveGM() || !mine?.open) return;
  if (!mine.sceneId) return;
  const scene = game.scenes?.get?.(mine.sceneId);
  if (!scene) return;
  const others = [...(game.actors?.contents ?? []), ...[...(scene.tokens ?? [])].map((tk) => tk.actor)];
  const candidates = [...new Map(others.filter((a) => a?.uuid && a.uuid !== actor.uuid && getDomain(a)?.open)
    .map((a) => [a.uuid, a])).values()].filter((a) => {
    const state = getDomain(a);
    if (state.sceneId !== mine.sceneId || (state.levelId ?? null) !== (mine.levelId ?? null)
        || ![state.x, state.y, mine.x, mine.y, state.radius, mine.radius].every(Number.isFinite)) return false;
    return Math.hypot(state.x - mine.x, state.y - mine.y) <= ftToPx(game.scenes.get(mine.sceneId), state.radius + mine.radius);
  });
  const ids = candidates.map((a) => a.uuid).sort();
  const current = [mine.clash?.with ?? []].flat().sort();
  if (mine.clash && !mine.clash.resolved && ids.length === current.length && ids.every((id, i) => id === current[i])
      && candidates.every((a) => { const st = getDomain(a); return st.clash && !st.clash.resolved && [st.clash.with].flat().includes(actor.uuid); })) return;
  if (candidates.length > 1) {
    const actors = [actor, ...candidates];
    const results = multiDomainClash(actors.map((a) => ({ id: a.uuid, refinement: getDomain(a).refinement })));
    const clashId = foundry.utils.randomID();
    for (const a of actors) {
      const state = getDomain(a);
      const result = results.find((r) => r.id === a.uuid);
      state.clash = {
        id: clashId, with: result.opponents, role: result.role, rounds: result.rounds,
        resolved: false, thirdChecked: false, multi: true
      };
      await setDomain(a, state);
    }
    const lines = actors.map((a) => {
      const state = getDomain(a), result = results.find((r) => r.id === a.uuid);
      const outcome = result.role === "loser" ? t("Domain.MultiRounds", { n: result.rounds }) : t(`Domain.Role.${result.role}`);
      return clashParticipant(a, state, outcome);
    }).join("");
    await docClass("ChatMessage").create({ content: `<div class="jjk5e-card jjk-domain-clash"><h3><i class="fas fa-yin-yang" aria-hidden="true"></i> ${t("Domain.MultiClash")}</h3><ul class="jjk-domain-clash-casters" aria-label="${esc(t("Domain.Refinement"))}">${lines}</ul><p class="hint">${t("Domain.MultiClashHint")}</p></div>` })
      .catch((err) => reportError("domain clash chat", err));
    await syncClashZones(scene).catch((err) => reportError("clash zone", err));
  animateDomainClash(scene, actors);
    for (const a of actors) {
      const result = results.find((r) => r.id === a.uuid);
      if (result.role === "loser" && result.rounds === 0) await closeDomainOf(a, t("Domain.ClashLost", { name: esc(a.name) }));
    }
    return;
  }
  const rival = candidates[0];
  if (!rival) return;
  const rs = getDomain(rival);
  const diff = mine.refinement - rs.refinement;
  // Anti-Domain Clash (non-lethal domains): the domain with more refinement destroys the other at once.
  const antiClash = mine.lethal === false || rs.lethal === false;
  const rounds = antiClash && diff !== 0 ? 0 : clashRounds(Math.abs(diff));
  const [win, lose] = diff >= 0 ? [actor, rival] : [rival, actor];
  const equal = diff === 0;
  const tag = (role, w) => ({ with: w.uuid, role, rounds: equal ? null : rounds, resolved: false, thirdChecked: false });
  mine.clash = tag(equal ? "equal" : (win === actor ? "winner" : "loser"), rival);
  rs.clash = tag(equal ? "equal" : (win === rival ? "winner" : "loser"), actor);
  await setDomain(actor, mine);
  await setDomain(rival, rs);
  const text = equal ? t("Domain.ClashEqual")
    : t(rounds === 0 ? "Domain.ClashResultNow" : "Domain.ClashResult", { win: esc(win.name), lose: esc(lose.name), rounds, diff: Math.abs(diff) });
  await docClass("ChatMessage").create({ content: `<div class="jjk5e-card jjk-domain-clash">
    <h3><i class="fas fa-yin-yang" aria-hidden="true"></i> ${t("Domain.Clash")}</h3>
    <ul class="jjk-domain-clash-casters" aria-label="${esc(t("Domain.Refinement"))}">${clashParticipant(actor, mine)}${clashParticipant(rival, rs)}</ul>
    <p>${text}</p><p class="hint">${t("Domain.ClashNoSureHit")}</p></div>` })
    .catch((err) => reportError("domain clash chat", err));
  await syncClashZones(scene).catch((err) => reportError("clash zone", err));
  animateDomainClash(scene, [actor, rival]);
  if (!equal && rounds === 0) await closeDomainOf(lose, t("Domain.ClashLost", { name: esc(lose.name) }));
}

/** GM: each new round, losing domains shrink 15 ft and lose a round; at 0 they break.
 * Scope ticks to the combat that changed, and persist the last processed round. */
const CLASH_TICK_QUEUES = new Map();
async function tickClashes(combat = game.combat) {
  if (!isActiveGM() || !combat?.id) return;
  const sceneId = combat.scene?.id ?? (typeof combat.scene === "string" ? combat.scene : combat.sceneId);
  const round = Number(combat.round);
  if (!sceneId || !Number.isInteger(round) || round < 1) return;
  const key = combat.id;
  const participants = [...new Map([...(combat.combatants ?? [])].map((c) => c.actor)
    .filter((a) => a?.uuid).map((a) => [a.uuid, a])).values()];
  const previous = CLASH_TICK_QUEUES.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    if (!isActiveGM()) return;
    for (const a of participants) {
      const s = getDomain(a);
      if (!s?.open || s.sceneId !== sceneId || s.clash?.role !== "loser" || s.clash.resolved) continue;
      const last = s.clash.lastTick;
      // Another live combat on the scene does not tick this clash; once that combat is gone, a new one restarts the count.
      const sameCombat = last?.combatId === key;
      if (last && !sameCombat && game.combats?.get?.(last.combatId)) continue;
      if (sameCombat && round <= last.round) continue;
      s.clash.lastTick = { combatId: key, round };
      const elapsed = sameCombat && Number.isInteger(last.round) ? round - last.round : 1;
      s.clash.rounds = Math.max(0, (s.clash.rounds ?? 0) - elapsed);
      s.radius = Math.max(15, s.radius - 15 * elapsed);
      await setDomain(a, s);
      if (s.zone) await GM_EXTRA.domainZoneResize({ sceneId: s.sceneId, zone: s.zone, x: s.x, y: s.y, radius: s.radius,
        actorUuid: a.uuid, openingId: s.openingId }).catch((err) => reportError("domain zone resize", err));
      if (s.clash.rounds <= 0) await closeDomainOf(a, t("Domain.ClashLost", { name: esc(a.name) }));
      else await chat(a, `<p><i class="fas fa-compress"></i> ${t("Domain.ClashShrink", { name: esc(a.name), r: s.radius, rounds: s.clash.rounds })}</p>`)
        .catch((err) => reportError("domain shrink chat", err));
    }
  });
  CLASH_TICK_QUEUES.set(key, next);
  try { await next; }
  finally { if (CLASH_TICK_QUEUES.get(key) === next) CLASH_TICK_QUEUES.delete(key); }
}

/** Barrierless Domain: 1/3 of max HP in one instance → CON save DC 15 + half the damage or the domain is destroyed. */
async function barrierlessHit(actor, dmg) {
  const s = getDomain(actor);
  if (!s?.open || !s.barrierless) return;
  const max = Number(actor.system?.attributes?.hp?.max) || 0;
  if (!max || dmg * 3 < max) return;
  const dc = 15 + Math.floor(dmg / 2);
  let roll;
  if (typeof actor.rollSavingThrow === "function") {
    const result = await actor.rollSavingThrow({ ability: "con", target: dc }, { configure: false });
    roll = Array.isArray(result) ? result[0] : result;
  } else {
    const con = actor.system.abilities?.con ?? {};
    const bonus = Number(con.save?.value ?? con.save ?? con.mod) || 0;
    roll = await new Roll(`1d20 + ${bonus}`).evaluate();
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Domain.BarrierlessSave", { dc }) });
  }
  if (Number.isFinite(roll?.total) && roll.total < dc)
    await closeDomainOf(actor, t("Domain.Shattered", { name: esc(actor.name) }), s.openingId);
}

/**
 * Burnout Recovery (V.6 Rules of Thumb): with Reverse Cursed Technique and 750+ refinement, spend 4 CE (reaction)
 * and make a CON save (DC 5, +5 per success, reset on a long rest). Success ends burnout; failure deals 8d6 psychic
 * and the sorcerer cannot take actions or bonus actions until the start of their next turn.
 */
/** Successes that still raise the DC: +5 each, −5 for every full minute (world time) since the last one. */
function burnoutRecoveryWins(actor) {
  const raw = actor?.getFlag?.(MODULE_ID, "burnoutRecoveries");
  if (!raw) return 0;
  if (typeof raw !== "object") return Math.max(0, Number(raw) || 0); // older numeric flag
  const minutes = Math.floor(Math.max(0, (Number(game.time?.worldTime) || 0) - (Number(raw.time) || 0)) / 60);
  return Math.max(0, (Number(raw.wins) || 0) - minutes);
}

function canRecoverBurnout(actor) {
  return !!actor && inBurnout(actor) && refinementOf(actor) >= 750
    && actor.items.some((i) => /^Reverse Cursed Technique/i.test(baseName(i)));
}

async function burnoutRecovery(actor) {
  actor = requireActor(actor);
  if (!canRecoverBurnout(actor)) return ui.notifications.warn(t("Burnout.RecoveryUnavailable"));
  if (!(await spendCE(actor, 4, t("Burnout.Recovery")))) return false;
  const wins = burnoutRecoveryWins(actor);
  const dc = 5 + 5 * wins;
  const con = actor.system.abilities?.con ?? {};
  const bonus = Number(con.save?.value ?? con.save ?? con.mod) || 0;
  const roll = await new Roll(`1d20 + ${bonus}`).evaluate();
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Burnout.RecoverySave", { dc }) });
  if (roll.total >= dc) {
    await actor.setFlag(MODULE_ID, "burnoutRecoveries", { wins: wins + 1, time: Number(game.time?.worldTime) || 0 });
    const ids = actor.effects.filter((e) => e.flags?.jjk5e?.kind === "burnout" || e.flags?.jjk5e?.burnout).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    await chat(actor, `<p><i class="fas fa-brain"></i> ${t("Burnout.RecoverySuccess", { name: esc(actor.name) })}</p>`);
    return true;
  }
  const dmg = await new Roll("8d6").evaluate();
  await dmg.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Burnout.RecoveryFail") });
  if (typeof actor.applyDamage === "function") await actor.applyDamage([{ value: dmg.total, type: "psychic" }]);
  await setKindEffect(actor, "brainstrain", {
    name: t("Burnout.RecoveryFailEffect"), img: `${ICONS}/burnout.svg`, statuses: ["incapacitated"],
    duration: { rounds: 1, turns: 1 }, description: `<p>${t("Burnout.RecoveryFail")}</p>`
  });
  return false;
}

/** Equal clash: at 1/3 HP the caster rolls a flat DC 15 or the domain breaks. */
async function checkEqualClash(actor) {
  if (!isActiveGM()) return;
  const s = getDomain(actor);
  if (s?.clash?.role !== "equal" || s.clash.resolved || s.clash.thirdChecked) return;
  const hp = actor.system?.attributes?.hp;
  if (!hp || Number(hp.value) > Math.floor(Number(hp.max) / 3)) return;
  s.clash.thirdChecked = true;
  await setDomain(actor, s);
  const roll = await new Roll("1d20").evaluate();
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Domain.EqualCheck") });
  if (roll.total < 15) await closeDomainOf(actor, t("Domain.ClashLost", { name: esc(actor.name) }));
}

/* ---- Domain HUD ---- */

const DOMAIN_MODE_PENDING = new Set();
async function setBarrierMode(actor, mode) {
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

const DOMAIN_PROFILE_TYPES = ["acid", "bludgeoning", "cold", "fire", "force", "lightning", "necrotic", "piercing", "poison", "psychic", "radiant", "slashing", "thunder"];
const DOMAIN_PROFILE_SAVES = ["none", "str", "dex", "con", "int", "wis", "cha"];
const DOMAIN_PROFILE_CONDITIONS = ["none", "restrained", "poisoned", "prone", "frightened", "blinded", "deafened", "stunned"];
function validateDomainProfile(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { name, damage, damageType, save, dc, onSave, condition, rounds } = input;
  if (typeof name !== "string" || !name.trim() || name.length > 80 || typeof damage !== "string" ||
      !/^\d{1,2}d(?:4|6|8|10|12|20|100)(?:\s*[+-]\s*\d{1,3})?$/.test(damage.trim()) ||
      !DOMAIN_PROFILE_TYPES.includes(damageType) || !DOMAIN_PROFILE_SAVES.includes(save) ||
      !Number.isInteger(dc) || dc < 1 || dc > 40 || !["half", "none", "full"].includes(onSave) ||
      !DOMAIN_PROFILE_CONDITIONS.includes(condition) || !Number.isInteger(rounds) || rounds < 1 || rounds > 10) return null;
  const text = (v) => (typeof v === "string" ? v.trim().slice(0, 500) : "");
  return { version: 1, name: name.trim(), damage: damage.trim(), damageType, save, dc, onSave, condition, rounds,
    environment: text(input.environment), improvement: text(input.improvement) };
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
    if (!(await confirmDialog(t("Domain.ProfileClear"), `<p>${t("Domain.ProfileHint")}</p>`))) return false;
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
function domainProfileTargets(actor, targets) {
  const state = getDomain(actor);
  if (!state?.open || state.lethal === false || (!state.incomplete && sureHitBlocked(actor))) return [];
  return [...new Map([...targets].filter((tk) => insideDomain(state,tk) && !domainWard(tk) &&
    (tk?.actor ?? tk?.document?.actor)?.uuid && !barrierMarkerMeta(tk)).map((tk) => [(tk?.actor ?? tk?.document?.actor).uuid, tk])).values()];
}

const CHAOS_USE_PENDING = new Set();

function chaosText(number) {
  return chaosEffect(number, String(game.i18n?.lang ?? "").startsWith("es"));
}

async function chooseChaosEffects(maximum, count = 1, choices = null) {
  const list = choices ?? Array.from({ length: maximum }, (_, index) => index + 1);
  const options = list.map(number => `<option value="${number}">${number} · ${esc(chaosText(number))}</option>`).join("");
  const fields = Array.from({ length: count }, (_, index) => `<label>${t("Chaos.Choice", { n: index + 1 })}
    <select name="chaos${index}" required><option value=""></option>${options}</select></label>`).join("");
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
  if (damage && mod > 0) {
    const [faces, type] = damage;
    const knowsAmplification = actor.items.some(item => baseName(item) === "Chaos Amplification" && item.flags?.jjk5e);
    const amplify = knowsAmplification && await confirmDialog(t("Chaos.Title"), `<p>${t("Chaos.AmplifyDamage", { mod })}</p>`);
    const count = amplify && await spendCE(actor, 1, t("Chaos.Title")) ? 2 * mod : mod;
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
    const end = round + outputRounds(actor, 10);
    await actor.setFlag(MODULE_ID, "chaosRecurring", { combatId: id, lastRound: round, end });
  }
  return true;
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

async function tickRecurringChaos(combat) {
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

async function resolveChaosUse(actor, activity) {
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

async function executeDomainProfile(actor, targets, requestId) {
  if (!isActiveGM() || typeof requestId !== "string" || requestId.length > 80) return false;
  const state = getDomain(actor), stored = validateDomainProfile(state?.customProfile);
  const profile = stored && state.incomplete ? incompleteProfile(stored) : stored;
  const eligible = domainProfileTargets(actor,targets);
  if (!profile || !eligible.length || (state.profileRequests ?? []).includes(requestId)) return false;
  state.profileRequests = [...(state.profileRequests ?? []).slice(-99),requestId];
  await setDomain(actor,state);
  const sharedSimple=new Map();
  for (const tk of eligible) {
    if (getDomain(actor)?.openingId !== state.openingId) break;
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
    const roll = await new Roll(reducedDamageDice(profile.damage + potency, actorOutput(actor).tiers)).evaluate();
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({actor}), flavor: esc(profile.name) + (profile.halved ? ` (${t("Domain.ProfileHalved")})` : "") });
    if (getDomain(actor)?.openingId !== state.openingId || !domainProfileTargets(actor,[tk]).length) continue;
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
function domainActivities(actor) {
  const state = getDomain(actor);
  const item = state?.domainItemUuid ? [...actor.items].find((i) => i.uuid === state.domainItemUuid) : domainActivityOf(actor)?.item;
  if (!item?.flags?.jjk5e?.domainActivity) return [];
  return [...(item.system?.activities?.contents ?? Object.values(item.system?.activities ?? {}))]
    .filter((a) => a?.id && a.id !== item.flags.jjk5e.domainActivity);
}
function canUseDomainActivity(actor, activity) {
  if (!actor || !getDomain(actor)?.open || !domainOpen(actor) || inBurnout(actor) || hasKind(actor,"domainAmplification")) return false;
  const state = getDomain(actor);
  if (state.domainItemUuid && activity.item?.uuid !== state.domainItemUuid) return false;
  if (!domainActivities(actor).some((a) => a.id === activity.id)) return false;
  if (/initiative\s*20/i.test(activity.name ?? "") && sureHitBlocked(actor)) return false;
  return true;
}
async function runDomainActivity(actor, id) {
  if (!actor?.isOwner || !getDomain(actor)?.open || !domainOpen(actor)) return false;
  const activity = domainActivities(actor).find((a) => a.id === id);
  if (!activity || typeof activity.use !== "function" || !canUseDomainActivity(actor,activity)) return false;
  return activity.use({ event: null }, { configure: true }, {});
}
function domainHudDetails(actor, state) {
  const scene = state.sceneId && game.scenes.get(state.sceneId);
  const visible = [...(scene?.tokens ?? [])].filter((tk) => tk.actor && insideDomain(state,tk) &&
    (game.user.isGM || (!tk.hidden && tk.actor.isOwner)));
  const rows = visible.map((tk) => `<li>${esc(tk.name ?? tk.actor.name)} — ${esc(domainWard(tk) ?? t("Domain.ProfileInside"))}</li>`).join("");
  const effect = actor.effects?.find((e) => e.uuid === state.openingId);
  const remaining = effect?.duration?.remaining;
  const win = actor.getFlag(MODULE_ID,"domainReactionWindow");
  const counts = win?.offers?.reduce((a,o)=>(a[o.status]=(a[o.status]??0)+1,a),{}) ?? {};
  const progress = win ? `<p>${t("Domain.ProfileResponses")}: ${Object.entries(counts).map(([k,v])=>`${esc(t(`Domain.OfferStatus.${k}`))}: ${v}`).join(" · ")}</p>` : "";
  const buttons = actor.isOwner ? domainActivities(actor).map((a) => `<button type="button" data-action="activity" data-activity="${esc(a.id)}">${esc(a.name ?? a.id)}</button>`).join("") : "";
  return `<p><strong>${t("Domain.ProfileSureHit")}:</strong> ${t(sureHitBlocked(actor) ? "Domain.ProfileBlocked" : "Domain.ProfileAvailable")}</p>
    <p>${t("Domain.ProfileRemaining")}: ${state.barrierless ? "∞" : Number.isFinite(remaining) ? Math.max(0,remaining) : "—"}</p>${progress}
    ${rows ? `<p><strong>${t("Domain.ProfileParticipants")}</strong></p><ul>${rows}</ul>` : ""}
    ${buttons ? `<p><strong>${t("Domain.ProfileActivities")}</strong></p><div class="btns">${buttons}</div>` : ""}
    ${game.user.isGM && canResolveOutsideBlast(state) ? `<button type="button" data-action="outside" data-opening-id="${esc(state.openingId)}">${t("Domain.OutsideTitle")}</button>` : ""}
    ${state.customProfile && isActiveGM() ? `<button type="button" data-action="applyProfile">${t("Domain.ProfileRun")}: ${esc(state.customProfile.name)}</button>` : ""}`;
}
async function toggleDomainAmplification(actor) {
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
const DOMAIN_APPS = new Map();
/** The current document for an actor reference (a token's synthetic actor is replaced when the token updates). */
function liveActor(actor) {
  if (!actor?.uuid) return actor ?? null;
  try {
    const live = fromUuidSync(actor.uuid);
    return live?.documentName === "Actor" ? live : actor;
  } catch { return actor; }
}
function refreshDomainApps(actor) { renderSoon(DOMAIN_APPS.get(actor?.uuid)); }

function makeDomainClass() {
  const Base = foundry.applications.api.ApplicationV2;
  return class JJKDomain extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return liveActor(this._jjkActor); }
    set actor(a) { this._jjkActor = a; }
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
        return `<section class="jjk-panel"><div class="jjk-barrier"><div class="fill" style="width:${pct}%"></div><span>${pct}%</span></div>
          ${s.clash ? `<p class="jjk-chip on">${t("Domain.Clash")}</p>` : ""}
          <div class="btns">${s.noBarrier ? "" : `<button type="button" data-action="attack"><i class="fas fa-crosshairs"></i> ${t("Domain.AttackBarrier")}</button>${game.user.isGM ? `<button type="button" data-action="hit"><i class="fas fa-hammer"></i> ${t("Domain.HitBarrier")}</button>` : ""}`}
          <button type="button" data-action="weak"><i class="fas fa-crosshairs"></i> ${t("Domain.WeakSpot")}</button></div></section>`;
      }
      const clash = s.clash ? `<p class="jjk-chip ${s.clash.resolved ? "on" : ""}">${t("Domain.Clash")}: ${t(`Domain.Role.${s.clash.role}`)}`
        + `${s.clash.rounds != null && !s.clash.resolved ? ` · ${t("Domain.RoundsLeft", { n: s.clash.rounds })}` : ""}</p>` : "";
      const mode = s.balanced ? t("Domain.Balanced") : (s.flipped ? t("Domain.Flipped") : t("Domain.Normal"));
      return `<section class="jjk-panel">
        <div class="jjk-barrier"><div class="fill" style="width:${pct}%"></div><span>${s.hp} / ${s.max}</span></div>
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
function openDomainHUD(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  JJKDomainClass ??= makeDomainClass();
  let app = DOMAIN_APPS.get(actor.uuid);
  if (!app) { app = new JJKDomainClass({ id: `jjk5e-domain-${actor.uuid.replace(/\./g, "-")}` }); DOMAIN_APPS.set(actor.uuid, app); }
  app.actor = actor;
  return app.render({ force: true });
}

/* ---- Curse generator (stats by CR, manual rules for cursed spirits; numbers in jjk5e-generators.mjs) ---- */

function curseData({ grade = "3", kind = "vengeful", cr = null, name = "" } = {}) {
  const k = CURSE_KINDS[kind] ?? CURSE_KINDS.vengeful;
  cr = cr ?? pick(GRADE_CR[grade] ?? GRADE_CR[3]);
  const prof = CR_PROF(cr);
  const atk = CR_ATK(cr);
  const mod = Math.max(0, atk - prof);
  const dc = CR_DC(cr);
  const attacks = cr < 5 ? 1 : cr < 11 ? 2 : 3;
  const per = CR_DPR(cr) / attacks;
  const die = cr < 5 ? 8 : 10;
  const n = Math.max(1, Math.round((per - mod) / ((die + 1) / 2)));
  const score = (m) => clamp(10 + 2 * m, 1, 30);
  const conMod = Math.min(1 + Math.floor(cr / 4), 7);
  const abilities = { str: { value: score(kind === "swarm" ? 0 : mod) }, dex: { value: score(kind === "swarm" ? mod : 1) },
    con: { value: score(conMod) }, int: { value: score(cr >= 8 ? 2 : -2) }, wis: { value: score(1) }, cha: { value: score(kind === "imaginary" ? mod : 0) } };
  const attackAbility = kind === "swarm" ? "dex" : "str";
  const low = ["4", "3"].includes(String(grade));
  const lbl = L(k.name);
  const traitTxt = (o) => L(o).replace(/\{dc\}/g, dc);
  const feat = (fname, html) => ({ name: fname, type: "feat", img: "icons/svg/aura.svg",
    system: { description: { value: html }, type: { value: "monster", subtype: "" }, activities: {} }, flags: { jjk5e: {} } });
  const actId = newId();
  const items = [
    { name: L({ en: "Cursed strike", es: "Golpe maldito" }), type: "weapon", img: "icons/svg/claw.svg",
      system: { type: { value: "natural", baseItem: "" }, equipped: true, proficient: 1, ability: attackAbility,
        damage: { base: { number: n, denomination: die, bonus: "", types: [k.dmg] } }, range: { reach: 5, units: "ft" },
        activities: { [actId]: { _id: actId, type: "attack", activation: { type: "action", value: 1 },
          attack: { ability: attackAbility, bonus: "", flat: false, type: { value: "melee", classification: "weapon" } },
          damage: { includeBase: true, parts: [] }, target: { affects: { count: "1", type: "creature" } } } } },
      flags: { jjk5e: { curseAttack: true } } },
    feat(L({ en: "Spiritual Nature", es: "Naturaleza espiritual" }), `<p>${L({ en: "Invisible to creatures without cursed energy. Immune to nonmagical bludgeoning, piercing and slashing damage. Doesn't need to eat, drink, breathe or sleep.",
      es: "Invisible para criaturas sin energía maldita. Inmune al daño contundente, perforante y cortante no mágico. No necesita comer, beber, respirar ni dormir." })}</p>`),
    feat(L({ en: "Curse trait", es: "Rasgo de maldición" }), `<p>${traitTxt(k.trait)}</p>`)
  ];
  if (attacks > 1) items.push(feat(L({ en: "Multiattack", es: "Ataque múltiple" }),
    `<p>${L({ en: `It makes ${attacks} cursed strikes.`, es: `Hace ${attacks} golpes malditos.` })}</p>`));
  if (low) items.push(feat(L({ en: "Permeability", es: "Permeabilidad" }), `<p>${L({ en: "It moves through creatures and objects as difficult terrain; it takes 1d10 force damage if it ends its turn inside an object.",
    es: "Atraviesa criaturas y objetos como terreno difícil; recibe 1d10 de daño de fuerza si termina su turno dentro de un objeto." })}</p>`));
  if (cr >= 8) {
    const tn = Math.max(2, Math.round(CR_DPR(cr) / 2 / 4.5));
    items.push(feat(L({ en: "Cursed technique (recharge 5–6)", es: "Técnica maldita (recarga 5–6)" }),
      `<p>${L({ en: "30-ft cone or 20-ft radius within 60 ft.", es: "Cono de 30 pies o radio de 20 pies a 60 pies o menos." })} `
      + `[[/save dex ${dc}]] — [[/damage ${tn}d8 ${k.dmg}]] ${L({ en: "half on a success.", es: "mitad si supera la salvación." })}</p>`));
  }
  const hp = CR_HP(cr);
  return {
    name: name || `${lbl} (${gradeLabel(String(grade))})`, type: "npc", img: "icons/svg/terror.svg",
    system: { abilities, attributes: { ac: { calc: "flat", flat: CR_AC(cr) + (kind === "womb" ? 1 : 0) }, hp: { value: hp, max: hp, formula: "" },
        movement: { walk: 30, fly: kind === "imaginary" ? 30 : 0, units: "ft", hover: kind === "imaginary" } },
      details: { cr, alignment: L({ en: "Chaotic evil", es: "Caótico malvado" }), type: { value: "undead", subtype: "", custom: "" },
        biography: { value: `<p>${lbl} — ${gradeLabel(String(grade))}. ${L({ en: "Generated by JJK 5e.", es: "Generada por JJK 5e." })}</p>` } },
      traits: { size: kind === "womb" ? "sm" : cr >= 8 ? "lg" : "med",
        di: { value: kind === "disease" ? ["poison"] : [], custom: "", bypasses: [] },
        dr: { value: kind === "disease" ? [] : ["poison"], bypasses: [] },
        dv: { value: low ? ["radiant"] : [], bypasses: [] },
        ci: { value: kind === "disease" ? ["poisoned"] : [] } }
    },
    items,
    prototypeToken: { name: name || lbl, disposition: -1, actorLink: false, displayBars: 20, bar1: { attribute: "attributes.hp" },
      texture: { src: "icons/svg/terror.svg" }, width: cr >= 8 ? 2 : 1, height: cr >= 8 ? 2 : 1 },
    flags: { jjk5e: { curse: { grade: String(grade), kind, cr } } }
  };
}

/** Physical immunity: dnd5e stores "nonmagical B/P/S" as di bludgeoning/piercing/slashing with bypass "mgc". */
function addPhysicalImmunity(data) {
  const di = data.system.traits.di;
  di.value = [...new Set([...di.value, "bludgeoning", "piercing", "slashing"])];
  di.bypasses = ["mgc"];
  return data;
}

async function createCurse(opts = {}) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  let { grade, kind, place } = opts;
  if (!grade) {
    const gradeOpts = GRADES.map((g) => `<option value="${g}">${esc(gradeLabel(g))}</option>`).join("");
    const kindOpts = Object.entries(CURSE_KINDS).map(([k2, v]) => `<option value="${k2}">${esc(L(v.name))}</option>`).join("");
    const res = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Curse.Generate") }, rejectClose: false,
      content: `<label>${t("Mission.Grade")}<select name="grade">${gradeOpts}</select></label>
        <label>${t("Curse.Kind")}<select name="kind">${kindOpts}</select></label>
        <label>${t("Vow.Name")}<input type="text" name="name"></label>
        <label class="jjk-check"><input type="checkbox" name="place" checked> ${t("Curse.Place")}</label>`,
      ok: { label: t("Mission.Roll"), callback: (e, b) => ({ grade: b.form.elements.grade.value, kind: b.form.elements.kind.value,
        name: b.form.elements.name.value, place: b.form.elements.place.checked }) } });
    if (!res) return null;
    ({ grade, kind, place } = res);
    opts.name = res.name;
  }
  const data = addPhysicalImmunity(curseData({ grade, kind, name: opts.name }));
  let folder = game.folders?.find?.((f) => f.type === "Actor" && f.name === t("Curse.Folder"));
  try { folder ??= await docClass("Folder").create({ name: t("Curse.Folder"), type: "Actor", color: "#8b1e2d" }); } catch { /* */ }
  const actor = await docClass("Actor").create({ ...data, folder: folder?.id ?? null });
  if (place && actor && canvas?.scene) {
    const view = canvas.stage?.pivot ?? { x: 1000, y: 1000 };
    const td = await actor.getTokenDocument?.({ x: Math.round(view.x), y: Math.round(view.y), hidden: true });
    if (td) await canvas.scene.createEmbeddedDocuments("Token", [td.toObject?.() ?? td]);
  }
  ui.notifications.info(t("Curse.Created", { name: actor?.name ?? data.name, cr: data.system.details.cr }));
  return actor;
}

/* ---- Dice So Nice ---- */

Hooks.once("diceSoNiceReady", (dice3d) => {
  try {
    dice3d.addColorset({ name: "jjk-ce", description: "JJK: Cursed Energy", category: "JJK 5e",
      foreground: "#f1e4ff", background: "#3b0f63", outline: "#12002a", edge: "#9a5cf0", texture: "none", material: "metal", font: "Arial" });
    dice3d.addColorset({ name: "jjk-blackflash", description: "JJK: Black Flash", category: "JJK 5e",
      foreground: "#ff2a2a", background: "#050505", outline: "#ff2a2a", edge: "#ff2a2a", texture: "none", material: "metal", font: "Arial" });
    dice3d.addColorset({ name: "jjk-domain", description: "JJK: Domain", category: "JJK 5e",
      foreground: "#ffffff", background: "#111133", outline: "#000000", edge: "#c9b037", texture: "stars", material: "glass", font: "Arial" });
  } catch (err) { console.error(`${MODULE_ID} | dice colorsets`, err); }
});

Hooks.on("diceSoNiceRollStart", (messageId, context) => {
  let on = true;
  try { on = setting("diceColors"); } catch { /* */ }
  if (!on || !context?.roll) return;
  const msg = game.messages?.get?.(messageId);
  const roll = context.roll;
  let colorset = null;
  if (roll.options?.jjkBlackFlash) colorset = "jjk-blackflash";
  else {
    const uuid = msg?.system?.item?.uuid ?? msg?.flags?.dnd5e?.item?.uuid ?? msg?.flags?.dnd5e?.use?.itemUuid;
    let item = null;
    try { item = uuid ? fromUuidSync(uuid) : null; } catch { /* */ }
    const activityId = msg?.flags?.dnd5e?.activity?.id ?? msg?.system?.activity?.id ?? String(msg?.flags?.dnd5e?.activity?.uuid ?? "").split(".").pop();
    if (item?.flags?.jjk5e?.technique || isRawCE(item, activityId)) colorset = domainOpen(item.actor) ? "jjk-domain" : "jjk-ce";
  }
  if (!colorset) return;
  for (const die of roll.dice ?? []) die.options = { ...(die.options ?? {}), colorset };
});

/* ---- Wiring ---- */

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "diceColors", { name: "JJK5E.Settings.diceColors.Name", hint: "JJK5E.Settings.diceColors.Hint",
    scope: "client", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "domainZones", { name: "JJK5E.Settings.domainZones.Name", hint: "JJK5E.Settings.domainZones.Hint",
    scope: "world", config: true, type: Boolean, default: true });
  // 2.29: the domain Region measures the rules area; by default it is only drawn while the Regions layer is open, so
  // the map, the tokens and the animated floor stay visible.
  game.settings.register(MODULE_ID, "transfiguredCreatures", { name: "JJK5E.Settings.transfiguredCreatures.Name",
    hint: "JJK5E.Settings.transfiguredCreatures.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "techniqueFeatsAsSpells", { name: "JJK5E.Settings.techniqueFeatsAsSpells.Name",
    hint: "JJK5E.Settings.techniqueFeatsAsSpells.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "selfAreaTargets", { name: "JJK5E.Settings.selfAreaTargets.Name",
    hint: "JJK5E.Settings.selfAreaTargets.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "featureAttackAbilities", { name: "JJK5E.Settings.featureAttackAbilities.Name",
    hint: "JJK5E.Settings.featureAttackAbilities.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "cleanupAfterCombat", { name: "JJK5E.Settings.cleanupAfterCombat.Name",
    hint: "JJK5E.Settings.cleanupAfterCombat.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "selfHealAuto", { name: "JJK5E.Settings.selfHealAuto.Name",
    hint: "JJK5E.Settings.selfHealAuto.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "autoUpdateAutomation", { name: "JJK5E.Settings.autoUpdateAutomation.Name",
    hint: "JJK5E.Settings.autoUpdateAutomation.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "automationUpdatedFor", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(MODULE_ID, "nativeOverTime", { name: "JJK5E.Settings.nativeOverTime.Name",
    hint: "JJK5E.Settings.nativeOverTime.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "damageReactions", { name: "JJK5E.Settings.damageReactions.Name",
    hint: "JJK5E.Settings.damageReactions.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "autoDowned", { name: "JJK5E.Settings.autoDowned.Name",
    hint: "JJK5E.Settings.autoDowned.Hint", scope: "world", config: true, type: Boolean, default: true });
  game.settings.register(MODULE_ID, "domainZoneVisibility", { name: "JJK5E.Settings.domainZoneVisibility.Name",
    hint: "JJK5E.Settings.domainZoneVisibility.Hint", scope: "world", config: true, type: String, default: "layer",
    choices: { layer: "JJK5E.Settings.domainZoneVisibility.layer", gm: "JJK5E.Settings.domainZoneVisibility.gm",
      always: "JJK5E.Settings.domainZoneVisibility.always" },
    onChange: () => { if (isActiveGM()) restyleDomainZones().catch((err) => reportError("domain zones", err)); } });
});

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, {
    domainSuperiority, domainOpened, domainClosed, damageBarrier, findWeakSpot, openDomainHUD, detectClash, tickClashes, clashRounds,
    getDomain, createCurse, curseData, sureHitBlocked, domainWard, validateDomainProfile
  });
  Hooks.on("createActiveEffect", (effect) => {
    if (!isActiveGM() || !setting("domainTracking") || !(effect.flags?.jjk5e?.domainOpen || effect.flags?.jjk5e?.kind === "domain")) return;
    if (effect.parent?.documentName === "Actor") return queueDomainWork(() => domainOpened(effect.parent, effect));
  });
  Hooks.on("updateCombat", (combat, changes) => {
    if (isActiveGM() && "round" in (changes ?? {})) return queueDomainWork(() => tickClashes(combat)).catch((err) => reportError("clash tick", err));
  });
  // CE upkeep (flags.jjk5e.upkeep on an effect, e.g. Core Reversal's Offensive Form): the GM charges it at the
  // start of the bearer's turn; without enough CE the effect ends.
  Hooks.on("updateCombat", (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const actor = combat.combatant?.actor;
    if (actor) chargeUpkeep(actor).catch((err) => reportError("CE upkeep", err));
  });
  const recover = () => {
    if (!isActiveGM() || !setting("domainTracking")) return;
    return queueDomainWork(async () => {
      for (const actor of engineActors()) {
        try {
          // An effect that expired (disabled) while no GM was online counts as gone: deleting it runs the normal close.
          const expired = actor.effects?.filter(e => e.disabled && (e.flags?.jjk5e?.domainOpen || e.flags?.jjk5e?.kind === "domain")) ?? [];
          for (const e of expired) await safeDelete(e);
          const effect = actor.effects?.find(e => !e.disabled && (e.flags?.jjk5e?.domainOpen || e.flags?.jjk5e?.kind === "domain"));
          const state = getDomain(actor);
          if (!state?.open && effect) await domainOpened(actor, effect);
          else if (state?.open && !effect && !actor.effects?.some(e => e.flags?.jjk5e?.domainOpen || e.flags?.jjk5e?.kind === "domain"))
            await finishDomain(actor, state.openingId, state.incomplete);
        } catch (err) { reportError("domain recovery", err); }
      }
    });
  };
  Hooks.on("userConnected", recover);
  recover();
  // Domain state now originates on the active GM. Other clients only refresh their UI.
  const seenOpenings = new Set();
  Hooks.on("updateActor", (actor, changes) => {
    if (!foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.domainState`) &&
        !foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.-=domainState`)) return;
    refreshDomainApps(actor);
    // The GM writes the state; the owning player still gets the HUD once per opening.
    const st = getDomain(actor);
    if (!game.user.isGM && actor.isOwner && st?.open && st.openingId && !seenOpenings.has(st.openingId)) {
      seenOpenings.add(st.openingId);
      openDomainHUD(actor);
    }
  });
  Hooks.on("updateActor", (actor, changes) => {
    if (foundry.utils.hasProperty(changes, "system.attributes.hp") && isActiveGM()) return queueDomainWork(() => checkEqualClash(actor));
  });
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (foundry.utils.hasProperty(changes, "system.attributes.hp")) {
      const hp = actor.system?.attributes?.hp ?? {};
      options.jjk5eHP = (Number(hp.value) || 0) + (Number(hp.temp) || 0);
    }
  });
  Hooks.on("updateActor", (actor, changes, options) => {
    if (!isActiveGM() || options?.jjk5eHP === undefined || options.jjk5eHP <= 0) return;
    if ((Number(actor.system?.attributes?.hp?.value) || 0) <= 0) return queueDomainWork(() => domainCasualty(actor));
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (!isActiveGM() || options?.jjk5eHP === undefined) return;
    const hp = actor.system?.attributes?.hp ?? {};
    const dmg = options.jjk5eHP - ((Number(hp.value) || 0) + (Number(hp.temp) || 0));
    if (dmg > 0) return queueDomainWork(() => barrierlessHit(actor, dmg));
  });
});

MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0,
  ["domain", "fa-solid fa-circle-half-stroke", "SceneTools.Domain", (a) => openDomainHUD(a)],
  ["curse", "fa-solid fa-skull", "SceneTools.Curse", () => createCurse(), true],
  ["sorcerer", "fa-solid fa-user-ninja", "SceneTools.Sorcerer", () => createSorcerer(), true],
  ["stats", "fa-solid fa-chart-column", "SceneTools.Stats", () => openSessionStats(), true]);

/* ============================================================================================ */
/*  v1.13 — Shortcuts (keybindings, Token HUD) and Foundry 14 expiry guard                       */
/* ============================================================================================ */

const KEY_ACTIONS = [
  ["menu", "KeyJ", [], () => toggleMenu()],
  ["panel", "KeyJ", ["Shift"], () => openPanel()],
  ["spend1", "Minus", ["Alt"], () => { const a = requireActor(); if (a) spendCE(a, 1, t("CE.Name")); }],
  ["regain1", "Equal", ["Alt"], () => { const a = requireActor(); if (a) spendCE(a, -1, t("CE.Regained")); }],
  ["spend", "KeyG", ["Alt"], () => promptCE("spend")],
  ["vows", "KeyV", ["Alt"], () => openVows()],
  ["career", "KeyC", ["Alt"], () => openCareer()],
  ["domain", "KeyB", ["Alt"], () => openDomainHUD()],
  ["technique", "KeyT", ["Alt"], () => chooseTechnique()],
  ["hotbar", "KeyH", ["Alt"], () => fillHotbar()],
  ["mission", "KeyM", ["Alt"], () => generateMission(), true],
  ["curse", "KeyK", ["Alt"], () => createCurse(), true],
  ["shortRest", "KeyR", ["Alt"], () => shortRestCE()],
  ["maxOutput", "KeyX", ["Alt"], () => maximumOutput(undefined, true)],
  ["negEmotion", "KeyN", ["Alt"], () => negativeEmotion()],
  ["limbRoll", "KeyL", ["Alt"], () => rollLimb(requireActor())],
  ["builder", "KeyI", ["Alt"], () => techniqueBuilder(pickActor())],
  ["update", "KeyU", ["Alt"], () => updateAutomation()],
  ["help", "Slash", ["Alt"], () => showShortcuts()],
  ["pointBuy", "KeyP", ["Alt"], () => pointBuy()],
  ["create", "KeyW", ["Alt"], () => createCharacterWizard()],
  ["levelUp", "KeyE", ["Alt"], () => levelUp(requireActor())],
  ["optRules", "KeyO", ["Alt"], () => openOptionalRules(), true]
];

Hooks.once("init", () => {
  if (!game.keybindings?.register) return;
  for (const [id, key, modifiers, fn, gmOnly] of KEY_ACTIONS) {
    try {
      game.keybindings.register(MODULE_ID, id, {
        name: `JJK5E.Keys.${id}`, editable: [{ key, modifiers }], restricted: !!gmOnly,
        onDown: () => { try { Promise.resolve(fn()).catch((err) => reportError(id, err)); } catch (err) { reportError(id, err); } return true; }
      });
    } catch (err) { console.error(`${MODULE_ID} | keybinding ${id}`, err); }
  }
});

/** Token HUD: left click opens the JJK panel, right click spends 1 CE, shift+right click regains 1. */
function addTokenHUDButton(hud, html) {
  const token = hud?.object ?? hud?.token;
  const actor = token?.actor ?? hud?.document?.actor;
  if (!actor?.isOwner || actor.type !== "character") return;
  const root = html instanceof HTMLElement ? html : html?.[0];
  const col = root?.querySelector?.(".col.left");
  if (!col || col.querySelector(".jjk5e-hud")) return;
  const pool = findPool(actor);
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "control-icon jjk5e-hud";
  btn.setAttribute("aria-label", t("SceneTools.Panel"));
  btn.title = t("Keys.HudHint");
  btn.innerHTML = `<i class="fas fa-yin-yang"></i>${pool ? `<span class="jjk-hud-ce">${poolValue(pool)}</span>` : ""}`;
  btn.addEventListener("click", (ev) => { ev.preventDefault(); openPanel(actor); });
  btn.addEventListener("contextmenu", async (ev) => {
    ev.preventDefault();
    await spendCE(actor, ev.shiftKey ? -1 : 1, ev.shiftKey ? t("CE.Regained") : t("CE.Name"));
    const p = findPool(actor);
    const span = btn.querySelector(".jjk-hud-ce");
    if (p && span) span.textContent = poolValue(p);
  });
  col.append(btn);
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Hooks.on("renderTokenHUD", (hud, html) => { try { addTokenHUDButton(hud, html); } catch (err) { console.error(`${MODULE_ID} | token hud`, err); } });
  // Foundry 14 disables expired effects instead of deleting them: delete JJK timed effects so their cleanup runs.
  Hooks.on("updateActiveEffect", (effect, changes) => {
    if (!isActiveGM() || effect.parent?.documentName!=="Actor" || changes?.disabled !== true) return;
    const f = effect.flags?.jjk5e ?? {};
    // DAE can expire by disabling rather than deleting. Only terminal JJK lifecycle
    // effects are converted to a deletion; never remove the source item's template.
    if (["zone", "burnout", "domain"].includes(f.kind) || f.domainOpen || f.burnout) return safeDelete(effect);
  });
});

/* ---- v1.14: Heavenly Restriction ability limit = 25 at 1st level, +1 per level after (max 40) ---- */

async function syncHRAbilityMax(actor) {
  if (!actor?.isOwner) return;
  const cls = actor.items.find((i) => i.type === "class" && i.system?.identifier === "heavenly-restriction");
  const item = actor.items.find((i) => i.flags?.jjk5e?.hrAbilityMax);
  if (!cls || !item) return;
  const max = String(Math.min(40, 24 + (Number(cls.system.levels) || 1)));
  for (const effect of item.effects ?? []) {
    const changes = effChanges(effect).map((c) => ({ ...c }));
    let dirty = false;
    for (const c of changes) {
      if (/^system\.abilities\.(str|dex|con)\.max$/.test(c.key) && String(c.value) !== max) { c.value = max; dirty = true; }
    }
    if (dirty) await effect.update(fxChanges(changes.map(({ key, mode, type, value }) => ({ key, mode, type, value }))));
  }
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  game.modules.get(MODULE_ID).api.syncHRAbilityMax = syncHRAbilityMax;
  Hooks.on("updateItem", (item, changes, options, userId) => {
    if (userId === game.user.id && item.type === "class" && foundry.utils.hasProperty(changes, "system.levels")) syncHRAbilityMax(item.parent);
  });
  Hooks.on("createItem", (item, options, userId) => {
    if (userId === game.user.id && (item.flags?.jjk5e?.hrAbilityMax || item.system?.identifier === "heavenly-restriction")) syncHRAbilityMax(item.parent);
  });
});

/* ---- v1.17: breakthroughs, Black Flash ignores resistance, RCT pool regeneration ---- */

/**
 * Record a breakthrough (or a GM correction) in the ledger, the single source of truth, and mirror the total into
 * flags.jjk5e.breakthroughs. opts.kind: blackFlash | rct | physiology (real breakthroughs: The Zone follows), manual
 * (the GM records one that happened earlier), correction (± count only). opts.eventId makes the call idempotent.
 * Returns { added, total }.
 */
async function addBreakthrough(actor, n = 1, reason = "", opts = {}) {
  if (!actor?.isOwner) return { added: false, total: 0 };
  const kind = opts.kind ?? (n < 0 ? "correction" : "manual");
  if (["manual", "correction"].includes(kind) && !game.user.isGM) {
    return { added: false, total: ledgerTotal(readLedger(actor.flags?.[MODULE_ID])) };
  }
  const eventId = opts.eventId ?? `${kind}:${foundry.utils.randomID()}`;
  const result = await queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    const event = { id: eventId, kind, delta: Math.trunc(Number(n) || 0), at: Date.now(), worldTime: game.time?.worldTime ?? null,
      sceneId: canvas?.scene?.id ?? null, combatId: game.combat?.id ?? null, round: game.combat?.round ?? null,
      item: opts.item ?? null, technique: opts.technique ?? null, user: game.user?.id ?? null,
      approvedBy: game.user?.isGM ? game.user.id : (opts.approvedBy ?? null), reason: reason || null };
    const r = kind === "correction" && Number.isFinite(opts.total) ? correctTotal(ledger, opts.total, { id: eventId, user: game.user?.id, reason })
      : recordEvent(ledger, event);
    if (!r.added) return r;
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: r.ledger, [`flags.${MODULE_ID}.breakthroughs`]: r.total }, { jjk5eLedger: true });
    return r;
  });
  if (!result?.added) return { added: false, total: result?.total ?? 0 };
  const { total, before } = result;
  if (total > before) await chat(actor, `<p><i class="fas fa-bolt"></i> ${t("Breakthrough.Gained", { name: esc(actor.name), total })}${reason ? ` <em>(${esc(reason)})</em>` : ""}</p>`);
  if (total > before) await offerAwakenedUnderstanding(actor, before, total).catch((err) => reportError("awakened understanding", err));
  if (BT_GRANTS_ZONE.has(kind)) await enterZone(actor, { kind, eventId }).catch((err) => reportError("the zone", err));
  refreshBreakthroughManager(actor);
  Hooks.callAll("jjk5e.breakthrough", actor, { kind, eventId, total, before });
  return { added: true, total };
}

/**
 * Future and Past (Laplace's Demon, V.6): after a long rest roll two d20s (two foretelling rolls; unused ones are
 * lost). After a short rest, 1 CE buys one more, and only one short-rest roll can be held at a time. The item keeps
 * 3 uses (2 + 1); the rolls themselves are recorded on the item (flags.jjk5e.foretelling) and whispered.
 */
async function futureAndPastRest(actor, result) {
  if (!actor?.isOwner) return;
  const item = actor.items.find((i) => baseName(i) === "Future and Past");
  if (!item) return;
  if (result?.longRest) {
    const roll = await new Roll("2d20").evaluate();
    const faces = roll.dice[0].results.map((r) => r.result);
    await item.update({ "system.uses.spent": 1, [`flags.${MODULE_ID}.foretelling`]: { rolls: faces.map((v) => ({ v, sr: false })) } });
    await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Foretelling.Long", { a: faces[0], b: faces[1] }) }, { messageMode: "gm" });
    return;
  }
  const held = item.flags?.[MODULE_ID]?.foretelling?.rolls ?? [];
  if (held.some((r) => r.sr)) return; // one short-rest roll at a time
  if (!(await confirmDialog(t("Foretelling.Title"), `<p>${t("Foretelling.ShortAsk", { name: esc(actor.name) })}</p>`))) return;
  if ((await spendCE(actor, 1, item.name)) === false) return;
  const roll = await new Roll("1d20").evaluate();
  const v = roll.dice[0].results[0].result;
  await item.update({ "system.uses.spent": Math.max(0, (Number(item.system?.uses?.spent) || 0) - 1),
    [`flags.${MODULE_ID}.foretelling`]: { rolls: [...held, { v, sr: true }] } });
  await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Foretelling.Short", { v }) }, { messageMode: "gm" });
}

/* ---- 2.23 Breakthrough Manager (Sealed Ink): totals, The Zone, RCT, Awakened Understanding, history, GM tools ---- */
const BREAKTHROUGH_APPS = new Map();
const BREAKTHROUGH_RECORDING = new Set();

function breakthroughTotal(actor) {
  return ledgerTotal(readLedger(actor?.flags?.[MODULE_ID]));
}

function refreshBreakthroughManager(actor) {
  const app = BREAKTHROUGH_APPS.get(actor.uuid);
  if (!app) return;
  app.actor = liveActor(actor);
  app.render();
}

async function recordManualBreakthroughs(actor) {
  if (!game.user.isGM || !actor?.isOwner || BREAKTHROUGH_RECORDING.has(actor.uuid)) return;
  BREAKTHROUGH_RECORDING.add(actor.uuid);
  try {
    const input = await foundry.applications.api.DialogV2.prompt({
      classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Breakthrough.Record") },
      rejectClose: false,
      content: `<p>${t("Breakthrough.RecordHint")}</p>
        <label>${t("Breakthrough.RecordAmount")} <input name="amount" type="number" min="1" max="100" step="1" value="1" required></label>
        <label>${t("Breakthrough.Note")} <input name="reason" type="text" maxlength="160"></label>`,
      ok: { label: t("Breakthrough.Record"), callback: (_event, button) => ({
        amount: button.form.elements.amount.valueAsNumber, reason: button.form.elements.reason.value
      }) }
    });
    if (!input) return;
    if (!Number.isSafeInteger(input.amount) || input.amount < 1 || input.amount > 100) {
      return ui.notifications.warn(t("Breakthrough.InvalidAmount"));
    }
    return await addBreakthrough(liveActor(actor), input.amount, input.reason?.trim().slice(0, 160) || t("Breakthrough.Manual"),
      { kind: "manual" });
  } finally {
    BREAKTHROUGH_RECORDING.delete(actor.uuid);
  }
}

function breakthroughView(actor) {
  const flags = actor.flags?.[MODULE_ID] ?? {};
  const ledger = readLedger(flags);
  const total = ledgerTotal(ledger);
  const zone = zoneEffect(actor);
  const stacks = Number(zone?.flags?.jjk5e?.zone) || 0;
  const crit = clamp(Number(foundry.utils.getProperty(actor, "flags.dnd5e.weaponCriticalThreshold")) || 20, 2, 20);
  const bfTarget = blackFlashTarget({ zoneStacks: stacks, itemRanges: actor.items.map((i) => Number(i.flags?.jjk5e?.blackFlashRange) || 0) });
  const always = actor.items.some((i) => i.flags?.jjk5e?.alwaysBlackFlash);
  // Chance per melee attack roll: a critical (advantage while in The Zone) times the second d20.
  const pCrit1 = (21 - crit) / 20, pCrit = zone && setting("zoneAdvantage") ? 1 - (1 - pCrit1) ** 2 : pCrit1;
  const pBF = always ? 1 : (21 - bfTarget) / 20;
  const pool = actor.items.find((i) => /Reverse Cursed Technique \(Healing Pool\)/i.test(baseName(i)));
  const owned = actor.items.map((i) => baseName(i));
  const ceScore = Number(actor.system?.abilities?.[ceAbility(actor)]?.value) || 0;
  return { ledger, total, bf: blackFlashCount(ledger), zone, stacks, crit, bfTarget, chance: pCrit * pBF, pool,
    poolMax: rctPoolMax(characterLevel(actor), ceMod(actor)),
    rct: hasCompleteRCT(actor) ? "awakened" : actor.getFlag(MODULE_ID, "cursedPhysiology") ? "physiology"
      : rctAwakeningPath({ heavenlyOnly: isHeavenlyOnly(actor), cursedSpirit: isCursedSpiritPC(actor) }) === "none" ? "unavailable" : "dormant",
    tiers: understandingStatus({ total, ceScore, owned }),
    issues: diagnoseBreakthroughs({ flags, zoneStacks: stacks, zoneHasDuration: !zone || Number(zone.duration?.remaining ?? 1) > 0 }) };
}
function makeBreakthroughManagerClass() {
  return class JJKBreakthroughManager extends foundry.applications.api.ApplicationV2 {
    get actor() { return this._jjkActor ? liveActor(this._jjkActor) : null; }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-breakthroughs"], window: { icon: "fas fa-bolt-lightning", resizable: true },
      position: { width: 620, height: "auto" },
      actions: {
        record: function () { return recordManualBreakthroughs(this.actor); },
        correct: async function () {
          if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
          const n = await promptNumber(t("Breakthrough.Correct"), t("Breakthrough.CorrectHint"), ledgerTotal(readLedger(this.actor.flags?.[MODULE_ID])));
          if (n === null || n === undefined || !Number.isFinite(Number(n))) return;
          await addBreakthrough(this.actor, 0, t("Breakthrough.Corrected"), { kind: "correction", total: Math.max(0, Math.floor(Number(n))) });
          this.render();
        },
        repair: async function () {
          if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
          // Repairs only rewrite the ledger and its mirror from the ledger: they never add a breakthrough or recover anything.
          const a = this.actor;
          await repairBreakthroughs(a);
          const zone = zoneEffect(a);
          if (zone && !(Number(zone.duration?.remaining ?? 1) > 0)) await safeDelete(zone);
          ui.notifications.info(t("Breakthrough.Repaired", { name: a.name })); this.render();
        },
        offer: async function () { if (game.user.isGM) await offerAwakenedUnderstanding(this.actor, 0, ledgerTotal(readLedger(this.actor.flags?.[MODULE_ID]))); },
        moment: async function () { if (game.user.isGM) await rctMoment(this.actor, t("Breakthrough.ByGM")); },
        roll: async function () { await rollRCTAwakening(this.actor); this.render(); }
      }
    };
    get title() { return `${t("Breakthrough.Manager")} — ${this.actor?.name ?? ""}`; }
    async _renderHTML() {
      const a = this.actor;
      if (!a) return `<section class="jjk-panel"><p class="hint">${t("Notify.NoActor")}</p></section>`;
      const v = breakthroughView(a), gm = game.user.isGM;
      const left = v.zone ? Math.max(0, Math.ceil(Number(v.zone.duration?.remaining) || 0)) : 0;
      const stat = (label, value, hint = "") => `<div class="jjk-bt-stat"><span>${label}</span><strong>${value}</strong>${hint ? `<small>${hint}</small>` : ""}</div>`;
      const tier = (x) => `<li class="jjk-bt-tier is-${x.status}"><strong>${esc(x.name)}</strong> <span class="jjk-chip">${t(`Breakthrough.Status.${x.status}`)}</span>
        ${x.missing.length ? `<small>${x.missing.map((m) => m.kind === "feat" ? esc(m.need) : t(`Breakthrough.Need.${m.kind}`, { need: m.need, have: m.have })).join(" · ")}</small>` : ""}</li>`;
      const kindLabel = (k) => t(`Breakthrough.Kind.${k}`);
      const rows = [...v.ledger.events].reverse().slice(0, 40).map((e) => `<tr><td>${e.at ? new Date(e.at).toLocaleString(game.i18n.lang) : "—"}</td>
        <td>${kindLabel(e.kind)}</td><td class="num">${e.delta > 0 ? "+" : ""}${e.delta}</td><td>${esc(e.item ?? e.technique ?? "")}</td>
        <td>${esc(e.reason ?? "")}${e.recovered ? ` <i class="fas fa-bolt-lightning" title="${t("Breakthrough.Recovered")}"></i>` : ""}</td>
        <td>${esc(game.users.get(e.user)?.name ?? "")}</td></tr>`).join("");
      return `<section class="jjk-panel jjk-bt">
        <div class="jjk-bt-stats">
          ${stat(t("Breakthrough.Name"), v.total)}
          ${stat(t("Breakthrough.BlackFlashes"), v.bf)}
          ${stat(t("Breakthrough.CritRange"), `${v.crit}–20`)}
          ${stat(t("Breakthrough.BFRange"), `${v.bfTarget}–20`)}
          ${stat(t("Breakthrough.Chance"), `${(v.chance * 100).toFixed(1)} %`, t("Breakthrough.ChanceHint"))}
          ${stat(t("Zone.Name"), v.zone ? `×${v.stacks}` : "—", v.zone ? t("Breakthrough.SecondsLeft", { n: left }) : "")}
          ${stat(t("Breakthrough.RCTState"), t(`Breakthrough.RCTStatus.${v.rct}`), v.pool ? `${poolValue(v.pool)}/${poolMax(v.pool)} (${t("Breakthrough.PoolRule", { n: v.poolMax })})` : "")}
        </div>
        <h3>${t("Breakthrough.Understanding")}</h3><ul class="jjk-bt-tiers">${v.tiers.map(tier).join("")}</ul>
        <h3>${t("Breakthrough.History")}</h3>
        ${rows ? `<div class="scroll"><table class="jjk-table stack"><thead><tr><th>${t("Breakthrough.When")}</th><th>${t("Breakthrough.Kind.Label")}</th>
          <th class="num">±</th><th>${t("Breakthrough.Source")}</th><th>${t("Breakthrough.Note")}</th><th>${t("Breakthrough.User")}</th></tr></thead><tbody>${rows}</tbody></table></div>`
          : `<p class="hint">${t("Breakthrough.NoHistory")}</p>`}
        ${v.issues.length ? `<p class="jjk-note">${t("Breakthrough.Issues", { n: v.issues.length })}: ${v.issues.map((i) => t(`Breakthrough.Issue.${i.kind}`)).join(", ")}</p>` : ""}
        <footer class="jjk-bt-actions">
          ${a.isOwner && a.getFlag(MODULE_ID, "rctChance") ? `<button type="button" data-action="roll"><i class="fas fa-heart-pulse"></i> ${t("RCT.Roll")}</button>` : ""}
          ${gm ? `<button type="button" data-action="record"><i class="fas fa-plus"></i> ${t("Breakthrough.Record")}</button>
          <button type="button" data-action="correct"><i class="fas fa-pen"></i> ${t("Breakthrough.Correct")}</button>
          <button type="button" data-action="offer"><i class="fas fa-graduation-cap"></i> ${t("Breakthrough.Offer")}</button>
          ${v.rct === "dormant" ? `<button type="button" data-action="moment"><i class="fas fa-heart-pulse"></i> ${t("Breakthrough.Moment")}</button>` : ""}
          <button type="button" data-action="repair"><i class="fas fa-screwdriver-wrench"></i> ${t("Breakthrough.Repair")}</button>` : ""}
        </footer></section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
    _onClose(options) { super._onClose?.(options); BREAKTHROUGH_APPS.delete(this._jjkKey); }
  };
}
/** Rewrite the ledger and its mirror from the ledger itself (migrates an old count once). Grants nothing. */
async function repairBreakthroughs(actor) {
  if (!game.user.isGM || !actor) return false;
  return queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: ledger, [`flags.${MODULE_ID}.breakthroughs`]: ledgerTotal(ledger) }, { jjk5eLedger: true });
    return true;
  });
}
let JJKBreakthroughManagerClass = null;
function openBreakthroughs(actor = null) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  JJKBreakthroughManagerClass ??= makeBreakthroughManagerClass();
  let app = BREAKTHROUGH_APPS.get(actor.uuid);
  if (!app) {
    app = new JJKBreakthroughManagerClass({ id: `jjk5e-breakthroughs-${actor.uuid.replace(/\./g, "-")}` });
    app.actor = actor; app._jjkKey = actor.uuid; BREAKTHROUGH_APPS.set(actor.uuid, app);
  }
  return app.render({ force: true });
}

/** Awakened Understanding: when the breakthrough total reaches a tier's prerequisite, the GM gets a card to grant it. */
async function offerAwakenedUnderstanding(actor, before, total) {
  const docs = (await eligibleFeats(actor)).filter((d) => {
    const need = Number(d.flags?.jjk5e?.prereq?.breakthroughs);
    return Number.isFinite(need) && need > before && need <= total;
  });
  if (!docs.length) return;
  const gms = game.users.filter((u) => u.isGM).map((u) => u.id);
  await docClass("ChatMessage").create({ whisper: [...new Set([...gms, ...game.users.filter((u) => !u.isGM && actor.testUserPermission?.(u, "OWNER")).map((u) => u.id)])],
    speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
    content: `<div class="jjk5e-card"><h3><i class="fas fa-bolt"></i> ${t("Breakthrough.Understanding")}</h3>
      <p>${t("Breakthrough.UnderstandingOffer", { name: esc(actor.name), total })}</p>
      ${docs.map((d) => `<button type="button" data-jjk5e-awaken="${esc(d.uuid)}" data-actor="${esc(actor.uuid)}"><i class="fas fa-plus"></i> ${esc(d.name)}</button>`).join("")}</div>` });
}

/** Breakthrough: RCT awakening roll (d100, 90+) after a near-death moment. */
async function rollRCTAwakening(actor) {
  actor = requireActor(actor);
  if (!actor) return null;
  if (hasCompleteRCT(actor) || actor.getFlag(MODULE_ID, "rctUnlocked") || actor.getFlag(MODULE_ID, "cursedPhysiology")) {
    ui.notifications.info(t("RCT.Already", { name: actor.name }));
    return null;
  }
  // Players roll only in a near-death moment the GM allowed (GM card); the GM can always roll.
  if (!game.user.isGM && !actor.getFlag(MODULE_ID, "rctChance")) {
    ui.notifications.warn(t("RCT.NoChance"));
    return null;
  }
  if (actor.getFlag(MODULE_ID, "rctChance")) await actor.unsetFlag(MODULE_ID, "rctChance");
  await recordRCTDecision(actor, "attempts", game.user.isGM ? "GM" : "player").catch((err) => reportError("rct attempt", err));
  // Blood Conversion (optional rule): Blood Production gives advantage on the roll.
  const adv = rctAdvantage(actor);
  const roll = await new Roll(adv ? "2d100kh" : "1d100").evaluate();
  const ok = roll.total >= 90;
  await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }),
    flavor: `<strong>${t("Breakthrough.RCTRoll")}</strong>${adv ? ` (${t("Opt.bloodConversion.Name")})` : ""} — ${ok ? t("Breakthrough.RCTYes") : t("Breakthrough.RCTNo")}` });
  if (!ok) return false;
  return unlockRCT(actor, t("Breakthrough.RCTRoll"));
}

/** RCT awakening history in the ledger (attempts and GM refusals): one player roll per GM permission. */
async function recordRCTDecision(actor, list, note = "") {
  if (!actor?.isOwner) return;
  await queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    ledger.rct[list] = [...(ledger.rct[list] ?? []).slice(-49), { id: foundry.utils.randomID(), at: Date.now(), user: game.user?.id ?? null, note: String(note).slice(0, 120) }];
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: ledger }, { jjk5eLedger: true });
  });
}

/** Every two rounds in combat the RCT healing pool recovers 10 hit points. */
async function regenRCTPools(combat) {
  if (!isActiveGM() || !combat?.started || !Number.isSafeInteger(combat.round) || combat.round<2 || combat.round%2!==0) return;
  const round=combat.round, combatId=combat.id;
  const actors=new Map([...combat.combatants??[]].filter(c=>c.actor?.uuid).map(c=>[c.actor.uuid,c.actor]));
  for(const actor of actors.values()) await queueCE(actor,async()=>{
    if(!isActiveGM()||!combat.started||combat.round!==round)return;
    const pool=actor.items?.find?.(i=>/Reverse Cursed Technique \(Healing Pool\)/i.test(baseName(i)));
    if(!pool)return;
    const last=pool.getFlag(MODULE_ID,"rctRegenRound");
    if(last?.combatId===combatId&&Number(last.round)>=round)return;
    const spent=Math.max(0,Number(pool.system?.uses?.spent)||0);
    await pool.update({"system.uses.spent":Math.max(0,spent-10),"flags.jjk5e.rctRegenRound":{combatId,round}});
  });
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Object.assign(game.modules.get(MODULE_ID).api, { addBreakthrough, rollRCTAwakening, regenRCTPools, openBreakthroughs,
    breakthroughs: { read: (actor) => readLedger(actor?.flags?.[MODULE_ID]), total: breakthroughTotal,
      diagnose: (actor) => diagnoseBreakthroughs({ flags: actor?.flags?.[MODULE_ID], zoneStacks: Number(zoneEffect(actor)?.flags?.jjk5e?.zone) || 0 }),
      repair: repairBreakthroughs, view: breakthroughView } });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    const flags = changes?.flags?.[MODULE_ID];
    if (flags && (userId !== game.user.id || !options?.jjk5eLedger) &&
        [BT_FLAG, "breakthroughs", "-=" + BT_FLAG, "-=breakthroughs"].some(key => Object.hasOwn(flags, key))) {
      refreshBreakthroughManager(actor);
    }
  });
  Hooks.on("dnd5e.preCalculateDamage", (actor, damages, options) => {
    const rolls = options?.originatingMessage?.rolls ?? [];
    const midiCard = options?.midi?.itemCardUuid;
    if (!rolls.some((r) => r.options?.jjkBlackFlash) && !(midiCard && midiBlackFlashCards.has(midiCard))) return;
    options.ignore ??= {};
    if (options.ignore !== true) options.ignore.resistance = true;
  });
  Hooks.on("updateCombat", (combat, changes) => { if ("round" in (changes ?? {})) regenRCTPools(combat); });
});

MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0,
  ["rct", "fa-solid fa-heart-pulse", "SceneTools.RCT", (a) => rollRCTAwakening(a)],
  ["breakthrough", "fa-solid fa-bolt-lightning", "SceneTools.Breakthrough", recordManualBreakthroughs, true]);

/* -------------------------------------------- */
/*  2.23 Advanced Barrier Engine (runtime)       */
/* -------------------------------------------- */
/*
 * Responsibilities: the barrier engine (scripts/jjk5e-barrier-engine.mjs) owns the rules (stats, access, geometry,
 * damage, Intruder, vow modifiers); this block owns Foundry: the scene registry, GM authority, Regions, movement,
 * CE cost of a Curtain inside a Pure Barrier, expiry and the Barrier Manager. Domain barriers stay in the domain engine.
 */
const BARRIER_QUERY = `${MODULE_ID}.barrier`;
const BARRIER_SCENE_QUEUES = new Map();
const BARRIER_APPS = new Set();
const BARRIER_REQUESTS = new Set();
const BARRIER_USAGE_CLAIMS = new Set();
const barrierPPF = (scene) => (Number(scene?.grid?.size) || 100) / (Number(scene?.grid?.distance) || 5);
const sceneBarriers = (scene) => readBarrierRegistry(scene, MODULE_ID);
function tokenPoint(doc, at = {}) {
  const scene = doc?.parent;
  const size = Number(scene?.grid?.size) || 100;
  const x = Number(at.x ?? doc?.x) || 0, y = Number(at.y ?? doc?.y) || 0;
  return { x: x + ((Number(doc?.width) || 1) * size) / 2, y: y + ((Number(doc?.height) || 1) * size) / 2, z: Number(at.elevation ?? doc?.elevation) || 0 };
}
/** Facts used by access rules, derived from the actor itself (never from what a player sends). */
function barrierFacts(doc) {
  const actor = doc?.actor;
  const summonerUuid = (() => {
    const own = doc?.flags?.[MODULE_ID]?.summon?.summonerUuid;
    if (own) return own;
    const origin = actor?.flags?.dnd5e?.summon?.origin ?? doc?.flags?.dnd5e?.summon?.origin;
    try { return origin ? globalThis.fromUuidSync?.(origin)?.actor?.uuid ?? null : null; } catch { return null; }
  })();
  const curse = !!(actor?.flags?.[MODULE_ID]?.curse || (actor && isCursedSpiritPC(actor)) || /curse/i.test(actor?.system?.details?.type?.subtype ?? ""));
  const hasCE = !!(actor && findPool(actor) && !isHeavenlyOnly(actor));
  return { actorUuid: actor?.uuid ?? null, creatureType: actor?.system?.details?.type?.value ?? (actor?.type === "character" ? "humanoid" : null),
    hasCE, curse, sorcerer: hasCE && !curse, summonerUuid, disposition: Number(doc?.disposition) };
}
async function writeBarrierRegistry(scene, next) {
  pruneBarrierRegistry(next);
  const R = foundry.data?.operators?.ForcedReplacement;
  const key = `flags.${MODULE_ID}.${BARRIER_FLAG}`;
  if (R) return scene.update({ [key]: R.create(next) }, { jjk5eBarrier: true });
  const gone = Object.keys(sceneBarriers(scene).entries).filter((id) => !next.entries[id]);
  return scene.update({ [key]: next, ...Object.fromEntries(gone.map((id) => [`${key}.entries.-=${id}`, null])) }, { jjk5eBarrier: true });
}
/** Serialized read-modify-write of one scene's registry (GM only). fn returns the barrier ids it changed. */
async function withBarriers(scene, fn) {
  if (!isActiveGM() || !scene) return null;
  const key = scene.uuid ?? scene.id;
  const previous = BARRIER_SCENE_QUEUES.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(async () => {
    const reg = sceneBarriers(scene);
    const before = JSON.stringify(reg);
    const out = await fn(reg);
    if (JSON.stringify(reg) !== before) await writeBarrierRegistry(scene, reg);
    return out;
  });
  BARRIER_SCENE_QUEUES.set(key, next);
  try { return await next; } finally { if (BARRIER_SCENE_QUEUES.get(key) === next) BARRIER_SCENE_QUEUES.delete(key); for (const app of BARRIER_APPS) app.render(); }
}
async function drawBarrier(scene, b) {
  if (!scene?.createEmbeddedDocuments) return null;
  const ppf = barrierPPF(scene), v14 = (Number(game.release?.generation) || 0) >= 14;
  const color = b.kind === "curtain" ? "#120d1a" : b.kind === "pureBarrier" ? "#d8c27a" : b.kind === "glassBox" ? "#9fd7e6" : b.kind === "darkCube" ? "#050505" : "#7a2030";
  let shape;
  if (b.shape === "cube") { const s = b.size * ppf; shape = { type: "rectangle", x: b.x - s / 2, y: b.y - s / 2, width: s, height: s, rotation: 0, hole: false }; }
  else {
    const r = b.radius * ppf;
    shape = domainFits(scene, b.x, b.y, r) ? domainZoneShape(scene, v14 ? "circle" : "ellipse", b.x, b.y, r) : domainZoneShape(scene, "polygon", b.x, b.y, r);
  }
  try {
    const [region] = await scene.createEmbeddedDocuments("Region", [{ name: b.name, color, shapes: [shape],
      visibility: globalThis.CONST?.REGION_VISIBILITY?.ALWAYS ?? 2, flags: { [MODULE_ID]: { barrierId: b.id } } }]);
    return region?.id ?? null;
  } catch (err) { reportError("barrier region", err); return null; }
}
async function eraseBarrier(scene, b) {
  const region = b?.regionId ? scene?.getEmbeddedDocument?.("Region", b.regionId) : null;
  if (region) await safeDelete(region);
  for (const r of [...(scene?.regions ?? [])].filter((r) => r.flags?.[MODULE_ID]?.barrierId === b?.id)) await safeDelete(r);
}
/** Player → GM. Resolves the GM's answer, or null without a GM. */
async function barrierRequest(op, data) {
  const msg = { op, ...data, requestId: data.requestId ?? foundry.utils.randomID() };
  if (isActiveGM()) return handleBarrierQuery(msg, { user: game.user });
  const gm = game.users?.activeGM;
  if (!gm?.query) { ui.notifications.warn(t("Barrier.NoGM")); return { noGM: true }; }
  try { return await gm.query(BARRIER_QUERY, msg, { timeout: 30000 }); } catch (err) { reportError("barrier request", err); return null; }
}
const ownsActor = (user, actor) => !!(user?.isGM || actor?.testUserPermission?.(user, "OWNER"));
async function handleBarrierQuery(msg, { user } = {}) {
  if (!isActiveGM() || !msg || typeof msg.op !== "string" || typeof msg.requestId !== "string" || msg.requestId.length > 40) return null;
  if (BARRIER_REQUESTS.has(msg.requestId)) return { duplicate: true };
  BARRIER_REQUESTS.add(msg.requestId);
  if (BARRIER_REQUESTS.size > 500) BARRIER_REQUESTS.delete(BARRIER_REQUESTS.values().next().value);
  const scene = game.scenes?.get?.(msg.sceneId);
  const op = BARRIER_OPS[msg.op];
  if (!op) return null;
  if (!scene) return { refused: true };
  try { return await op(scene, msg, user); } catch (err) { reportError(`barrier ${msg.op}`, err); return { refused: true }; }
}
const BARRIER_OPS = {
  /** Curtain or Glass Box from an activity the user's actor just used. The GM recomputes every value. */
  async create(scene, msg, user) {
    const actor = await fromUuid(msg.actorUuid).catch(() => null);
    const token = await fromUuid(msg.tokenUuid).catch(() => null);
    if (!actor || !ownsActor(user, actor) || token?.actor?.uuid !== actor.uuid || token.parent?.id !== scene.id) return { refused: true };
    if (!["curtain", "glassBox", "darkCube"].includes(msg.kind)) return { refused: true };
    // The barrier must come from a real use of the actor's own feature: the item is on the actor and its usage card is
    // recent and not used before. A player cannot raise a Curtain through the API without using (and paying for) it.
    const item = typeof msg.itemUuid === "string" ? await fromUuid(msg.itemUuid).catch(() => null) : null;
    const itemName = { curtain: "Basic Curtain", glassBox: "Glass Box", darkCube: "Dark Cube" }[msg.kind];
    if (item?.parent?.uuid !== actor.uuid || baseName(item) !== itemName) return { refused: true };
    let paidScaling = Number(msg.extra) || 0;
    if (!user?.isGM) {
      const card = game.messages?.get?.(msg.messageId);
      const d5 = card?.flags?.dnd5e ?? {}, sys = card?.system ?? {};
      const cardItem = sys.item?.uuid ?? d5.item?.uuid ?? null;
      const fresh = Date.now() - (Number(card?.timestamp) || 0) < 5 * 60 * 1000;
      // Claimed before any await, so two requests with one card can never both pass.
      const used = BARRIER_USAGE_CLAIMS.has(msg.messageId) || Object.values(sceneBarriers(scene).entries).some((b) => b.usage && b.usage === msg.messageId);
      if (!card || cardItem !== item.uuid || !fresh || used) return { refused: true };
      BARRIER_USAGE_CLAIMS.add(msg.messageId);
      if (BARRIER_USAGE_CLAIMS.size > 500) BARRIER_USAGE_CLAIMS.delete(BARRIER_USAGE_CLAIMS.values().next().value);
      // Extra CE is what the usage card says was paid (dnd5e stores the scaling on the card), never the player's number.
      paidScaling = Number(sys.scaling ?? d5.scaling) || 0;
    }
    const act = [...(item.system?.activities?.values?.() ?? Object.values(item.system?.activities ?? {}))][0];
    const maxExtra = Math.max(0, Math.floor(Number(act?.consumption?.scaling?.max) || 60));
    const extra = msg.kind === "curtain" ? clamp(Math.floor(paidScaling), 0, maxExtra) : 0;
    const now = Number(game.time?.worldTime) || 0;
    const id = foundry.utils.randomID();
    const placed = msg.kind === "glassBox" || msg.kind === "darkCube";
    const at = placed && msg.point && [msg.point.x, msg.point.y].every(Number.isFinite) ? msg.point : tokenPoint(token);
    if (placed && Math.hypot(at.x - tokenPoint(token).x, at.y - tokenPoint(token).y) > ftToPx(scene, outputDistance(actor, msg.reaction ? 10 : 30)) + 1) return null;
    // Glass Weakening: the GM charges 2 CE per weakening itself (capped by the rule); refused CE means no weakening.
    let weakenings = 0;
    if (msg.kind === "glassBox" && actor.items.some((i) => baseName(i) === "Glass Weakening")) {
      const want = clamp(Math.floor(Number(msg.weakenings) || 0), 0, glassWeakeningCap(ceMod(actor)));
      // With transactional CE the Glass Box's own payment is still being committed: wait (up to 15 s) for it.
      for (let i = 0; want && i < 60 && ceAuthorityEnabled() && cePending(findPool(actor)); i++) await new Promise((r) => setTimeout(r, 250));
      if (want && (await spendCE(actor, 2 * want, "Glass Weakening")) !== false) weakenings = want;
      else if (want) await chat(actor, `<p>${t("Barrier.WeakeningsDropped", { n: want })}</p>`, privateTo(actor));
    }
    // Dark Cube: reinforcements are what the usage card paid, capped by Black Box Reinforcement; the split is cleaned here.
    const reinforce = msg.kind === "darkCube" ? cleanReinforcements(clamp(Math.floor(paidScaling), 0, reinforcementCap(ceMod(actor), characterLevel(actor),
      actor.items.some((i) => baseName(i) === "Black Box Reinforcement"))), msg.split ?? {}) : null;
    const stats = msg.kind === "curtain" ? curtainStats({ ceMod: ceMod(actor), level: characterLevel(actor), ceDC: domainSaveDC(actor), extra })
      : msg.kind === "darkCube" ? darkCubeStats({ prof: actor.system?.attributes?.prof, ceMod: ceMod(actor), ceDC: domainSaveDC(actor), ...reinforce })
      : glassBoxStats({ prof: actor.system?.attributes?.prof, ceDC: domainSaveDC(actor), weakenings });
    const nameKey = { curtain: "Barrier.CurtainOf", glassBox: "Barrier.GlassBoxOf", darkCube: "Barrier.DarkCubeOf" }[msg.kind];
    const b = cleanBarrier({ id, kind: msg.kind, name: t(nameKey, { name: actor.name }), reduce: stats.reduce ?? 0,
      ownerUuid: actor.uuid, sceneId: scene.id, itemUuid: typeof msg.itemUuid === "string" ? msg.itemUuid : null, source: BARRIER_PROFILES[msg.kind].source,
      x: at.x, y: at.y, elevation: Number(token.elevation) || 0, radius: stats.radius ? outputDistance(actor, stats.radius) : 0, size: stats.size ?? 10,
      hp: stats.hp, max: stats.hp, ac: stats.ac, started: { worldTime: now, combatId: game.combat?.id ?? null, round: game.combat?.round ?? 0 },
      expiresAt: now + outputRounds(actor, stats.minutes * 10) * 6, origin: msg.requestId, usage: typeof msg.messageId === "string" ? msg.messageId : null,
      rules: curtainRules(msg.kind === "curtain" ? msg.access : "sealed", token) }, id);
    const vowed = barrierVowSync(b, actor);
    vowed.regionId = await drawBarrier(scene, vowed);
    await withBarriers(scene, (reg) => { reg.entries[id] = vowed; });
    await chat(actor, `<p><i class="fas fa-torii-gate"></i> ${t({ curtain: "Barrier.CurtainUp", glassBox: "Barrier.GlassBoxUp", darkCube: "Barrier.DarkCubeUp" }[msg.kind],
      { name: esc(actor.name), hp: vowed.hp, ac: vowed.ac, minutes: Math.round((vowed.expiresAt - now) / 60), size: vowed.size, reduce: vowed.reduce })}${weakenings
      ? ` ${t("Barrier.Weakened", { n: weakenings, dmg: weakenings * Math.max(0, ceMod(actor)) })}` : ""}</p>`);
    Hooks.callAll("jjk5e.barrierCreated", scene, vowed);
    return { id };
  },
  /** GM-reviewed attack against a physical barrier (same flow as attacking a domain barrier). */
  async attack(scene, msg, user) {
    const seeker = await fromUuid(msg.actorUuid).catch(() => null);
    if (!seeker || !ownsActor(user, seeker)) return null;
    const b = sceneBarriers(scene).entries[msg.barrierId];
    if (!b || b.state !== "active" || !BARRIER_PROFILES[b.kind].attackable) return null;
    const bonus = Number(msg.bonus), formula = String(msg.formula ?? "").trim(), type = String(msg.type ?? "");
    const dice = Number(formula.match(/^(\d+)d/)?.[1]);
    if (!Number.isInteger(bonus) || Math.abs(bonus) > 30 || !/^\d{1,2}d(?:4|6|8|10|12|20)(?:\s*[+-]\s*\d{1,2})?$/.test(formula) || !(dice <= 20) ||
        (type && !BARRIER_DAMAGE_TYPES.includes(type))) return null;
    // A player's numbers are reviewed by the GM before anything is rolled.
    if (!user?.isGM && !(await confirmDialog(t("Barrier.Attack"), `<p>${t("Barrier.AttackReview", { user: esc(user?.name ?? "?"),
      actor: esc(seeker.name), barrier: esc(b.name), bonus: bonus >= 0 ? `+${bonus}` : bonus, formula: esc(formula), type: esc(type || "—") })}</p>`))) return { refused: true };
    const attack = await new Roll(`1d20 + (${bonus})`).evaluate();
    const natural = attack.dice?.[0]?.results?.find((d) => d.active !== false)?.result ?? attack.dice?.[0]?.total;
    const hit = natural === 20 || (natural !== 1 && attack.total >= b.ac);
    await attack.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: `${esc(b.name)} — ${t(hit ? "Domain.BarrierAttackHit" : "Domain.BarrierAttackMiss")}` });
    if (!hit) return { hit: false };
    const dmg = await new Roll(natural === 20 ? formula.replace(/^(\d+)d/, (m, n) => `${2 * Number(n)}d`) : formula).evaluate();
    await dmg.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: seeker }), flavor: `${esc(b.name)}${type ? ` (${esc(type)})` : ""}` });
    return damageSceneBarrier(scene, b.id, dmg.total, type, `atk:${msg.requestId}`, seeker.name);
  },
  /** Direct damage (GM, or a technique resolved by the GM). */
  async damage(scene, msg, user) {
    if (!user?.isGM) return null;
    return damageSceneBarrier(scene, msg.barrierId, Number(msg.amount), String(msg.type ?? ""), `dmg:${msg.requestId}`, user.name);
  },
  async close(scene, msg, user) {
    const b = sceneBarriers(scene).entries[msg.barrierId];
    if (!b || b.state !== "active") return null;
    const owner = b.ownerUuid ? await fromUuid(b.ownerUuid).catch(() => null) : null;
    if (!user?.isGM && !ownsActor(user, owner)) return null;
    return endSceneBarrier(scene, b.id, "closed");
  },
  /** Barrier Intruder: the GM rolls the CE check (d20 + the actor's CE ability check bonus) against the creator's DC. */
  async intrude(scene, msg, user) {
    const actor = await fromUuid(msg.actorUuid).catch(() => null);
    const token = await fromUuid(msg.tokenUuid).catch(() => null);
    if (!actor || !ownsActor(user, actor) || token?.actor?.uuid !== actor.uuid || token.parent?.id !== scene.id) return null;
    if (!actor.items.some((i) => baseName(i) === "Barrier Intruder")) return null;
    const b = sceneBarriers(scene).entries[msg.barrierId];
    if (!b || b.state !== "active" || !BARRIER_PROFILES[b.kind].physical) return null;
    const inside = barrierContains(b, tokenPoint(token), barrierPPF(scene));
    const change = inside ? msg.change : null;
    if (inside && !alterBarrier(b, change)) return null;
    const owner = b.ownerUuid ? await fromUuid(b.ownerUuid).catch(() => null) : null;
    const dc = owner ? domainSaveDC(owner) : Number(b.ac) || 10;
    // d20 + the CE ability's check: modifier, check proficiency and the actor's check bonuses (dnd5e data).
    const key = ceAbility(actor), ab = actor.system?.abilities?.[key] ?? {};
    const simplify = (f) => { try { return Number(dnd5e.utils.simplifyBonus(f ?? 0, actor.getRollData())) || 0; } catch { return 0; } };
    const bonus = (Number(ab.mod) || 0) + (Number(ab.checkProf?.flat) || 0) + simplify(ab.bonuses?.check)
      + simplify(actor.system?.bonuses?.abilities?.check);
    const roll = await new Roll(`1d20 + ${bonus}`).evaluate();
    const out = intruderOutcome({ total: roll.total, dc, inside });
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
      flavor: `<strong>${t("Barrier.Intruder")}</strong> — ${esc(b.name)} (${t("Barrier.DC", { dc })}): ${t(out.success ? "Barrier.IntruderYes" : "Barrier.IntruderNo")}` });
    if (!out.success) return { success: false };
    await withBarriers(scene, (reg) => {
      const cur = reg.entries[b.id];
      if (!cur || cur.state !== "active") return;
      let next = out.mode === "enter" ? { ...cur, passes: [...cur.passes, { actorUuid: actor.uuid, at: Date.now() }] } : alterBarrier(cur, change);
      next.log = barrierLog(cur, { at: Date.now(), kind: out.mode === "enter" ? "intruded" : "altered", by: actor.uuid, change: change ?? null });
      reg.entries[b.id] = next;
    });
    // V.6: the creator knows a creature has entered (the owner's players and the GM are told).
    const whisper = game.users.filter((u) => u.isGM || (owner && owner.testUserPermission?.(u, "OWNER"))).map((u) => u.id);
    await chat(owner ?? actor, `<p><i class="fas fa-door-open"></i> ${t(out.mode === "enter" ? "Barrier.Invaded" : "Barrier.Altered", { barrier: esc(b.name) })}</p>`, { whisper });
    return { success: true, mode: out.mode };
  },
  /** GM tools: Pure Barrier, custom barrier, Incomplete Domain enclosure, edits. */
  async gmCreate(scene, msg, user) {
    if (!user?.isGM) return null;
    const id = foundry.utils.randomID(), now = Number(game.time?.worldTime) || 0;
    const kind = ["pureBarrier", "custom", "enclosure"].includes(msg.kind) ? msg.kind : null;
    if (!kind || ![msg.x, msg.y, msg.radius].every(Number.isFinite) || msg.radius <= 0 || msg.radius > 50000) return null;
    const minutes = Number(msg.minutes);
    const b = cleanBarrier({ id, kind, name: String(msg.name || t(`Barrier.Kind.${kind}`)).slice(0, 80), ownerUuid: msg.ownerUuid ?? null, sceneId: scene.id,
      source: kind === "custom" ? "GM" : BARRIER_PROFILES[kind].source, homebrew: kind === "custom", x: msg.x, y: msg.y,
      elevation: Number(msg.elevation) || 0, radius: msg.radius, shape: msg.shape, hp: Number(msg.hp) || 0, max: Number(msg.hp) || 0, ac: Number(msg.ac) || 0,
      immune: msg.immune, resist: msg.resist, vuln: msg.vuln, rules: msg.rules, authorized: msg.authorized, linkedDomain: msg.linkedDomain ?? null,
      started: { worldTime: now, combatId: game.combat?.id ?? null, round: game.combat?.round ?? 0 },
      expiresAt: minutes > 0 ? now + minutes * 60 : null }, id);
    if (!b) return null;
    b.regionId = await drawBarrier(scene, b);
    await withBarriers(scene, (reg) => { reg.entries[id] = b; });
    return { id };
  },
  async gmEdit(scene, msg, user) {
    if (!user?.isGM) return null;
    return withBarriers(scene, (reg) => {
      const cur = reg.entries[msg.barrierId];
      if (!cur || cur.state !== "active") return null;
      let next = { ...cur };
      if (Number.isFinite(Number(msg.max)) && Number(msg.max) > 0) next.max = Math.floor(Number(msg.max));
      if (Number.isFinite(Number(msg.hp))) next.hp = clamp(Math.floor(Number(msg.hp)), 0, next.max);
      if (Number.isFinite(Number(msg.size)) && Number(msg.size) >= 5 && Number(msg.size) <= 200 && cur.shape === "cube") next.size = Math.floor(Number(msg.size));
      if (Number.isFinite(Number(msg.ac)) && Number(msg.ac) > 0) next.ac = Math.floor(Number(msg.ac));
      if (typeof msg.enabled === "boolean") next.enabled = msg.enabled;
      if (Array.isArray(msg.authorized)) next.authorized = msg.authorized.filter((u) => typeof u === "string").slice(0, 60);
      if (msg.change) next = alterBarrier(next, msg.change) ?? next;
      next.log = barrierLog(cur, { at: Date.now(), kind: "gmEdit", by: user.id });
      reg.entries[cur.id] = cleanBarrier(next, cur.id);
      return { id: cur.id, zeroed: BARRIER_PROFILES[cur.kind].attackable && cur.hp > 0 && next.hp === 0 };
    }).then(async (out) => {
      // Set to 0 by the GM: the barrier is destroyed now (once), as if damage had brought it there.
      if (out?.zeroed) await endSceneBarrier(scene, out.id, "destroyed");
      if (out && Number.isFinite(Number(msg.size)) && Number(msg.size) >= 5 && Number(msg.size) <= 200) {
        const b = sceneBarriers(scene).entries[out.id];
        if (b?.state === "active") { await eraseBarrier(scene, b); const regionId = await drawBarrier(scene, b);
          await withBarriers(scene, (reg) => { if (reg.entries[b.id]) reg.entries[b.id] = { ...reg.entries[b.id], regionId }; }); }
      }
      return out;
    });
  },
  async repair(scene, msg, user) { return user?.isGM ? repairBarriers(scene) : null; }
};
/** Curtain access presets: sealed (V.6 default: only the caster crosses), allies (same disposition), open. */
function curtainRules(access, ownerToken) {
  const both = (sel) => ({ enter: { allow: [sel], deny: [] }, exit: { allow: [sel], deny: [] } });
  if (access === "open") return both({ by: "any" });
  if (access === "allies") return both({ by: "disposition", value: clamp(Number(ownerToken?.disposition) || 0, -1, 1) });
  return { enter: { allow: [], deny: [] }, exit: { allow: [], deny: [] } };
}
async function damageSceneBarrier(scene, barrierId, amount, type, eventId, by = "") {
  let result = null;
  await withBarriers(scene, (reg) => {
    const cur = reg.entries[barrierId];
    if (!cur) return;
    result = resolveBarrierDamage(cur, { amount, type, eventId });
    reg.entries[barrierId] = result.barrier;
  });
  if (!result || result.duplicate || result.ignored) return result;
  const b = result.barrier, owner = b.ownerUuid ? await fromUuid(b.ownerUuid).catch(() => null) : null;
  await chat(owner, `<p><i class="fas fa-shield-halved"></i> ${t("Barrier.Hit", { barrier: esc(b.name), dmg: result.applied, hp: b.hp, max: b.max })}${by ? ` <em>(${esc(by)})</em>` : ""}</p>`);
  if (result.destroyed) await afterBarrierEnded(scene, b, "destroyed");
  return { hit: true, hp: b.hp, applied: result.applied, destroyed: result.destroyed };
}
async function endSceneBarrier(scene, barrierId, reason) {
  let ended = null;
  await withBarriers(scene, (reg) => { const n = endBarrier(reg.entries[barrierId], reason); if (n) { reg.entries[barrierId] = n; ended = n; } });
  if (ended) await afterBarrierEnded(scene, ended, reason);
  return ended ? { id: ended.id, state: ended.state } : null;
}
async function afterBarrierEnded(scene, b, reason) {
  await eraseBarrier(scene, b);
  const owner = b.ownerUuid ? await fromUuid(b.ownerUuid).catch(() => null) : null;
  await chat(owner, `<p><i class="fas fa-torii-gate"></i> ${t(`Barrier.Ended.${reason}`, { barrier: esc(b.name) })}</p>`);
  // V.6 Glass Box: at 0 hit points the cube shatters; the owner rolls its Shatter activity (Dexterity saves nearby).
  if (b.kind === "glassBox" && reason === "destroyed" && owner) {
    const item = b.itemUuid ? await fromUuid(b.itemUuid).catch(() => null) : null;
    const shatter = [...(item?.system?.activities?.values?.() ?? [])].find((a) => /shatter/i.test(a.name ?? ""));
    await chat(owner, `<p>${t("Barrier.GlassShatter", { name: esc(owner.name) })}</p>${shatter ? `<button type="button" data-jjk5e-shatter="${esc(shatter.uuid)}">${esc(shatter.name)}</button>` : ""}`, privateTo(owner));
  }
  Hooks.callAll("jjk5e.barrierEnded", scene, b, reason);
}
/** Vow terms that change a barrier (approved, active vows of the owner). The vow engine decides; this applies. */
const BARRIER_VOW_TERMS = { barrierHp: "hp", barrierAc: "ac", barrierRadius: "radius", barrierMinutes: "minutes" };
function barrierVowSync(b, owner) {
  const vows = owner ? getVows(owner).filter((v) => v.active && !v.broken && vowApproved(owner, v)) : [];
  const want = new Map(vows.map((v) => [v.id, (v.terms ?? []).filter((x) => BARRIER_VOW_TERMS[x.type]).map((x) => ({ type: "barrier", field: BARRIER_VOW_TERMS[x.type], value: x.value }))])
    .filter(([, terms]) => terms.length));
  let next = b;
  for (const v of [...(b.vows ?? [])]) if (!want.has(v.vowId)) next = removeBarrierVow(next, v.vowId);
  for (const [id, terms] of want) next = applyBarrierVow(next, id, terms);
  return next;
}
async function syncBarrierVows(owner) {
  if (!isActiveGM() || !owner) return;
  for (const scene of game.scenes ?? []) {
    const mine = activeBarriers(sceneBarriers(scene)).filter((b) => b.ownerUuid === owner.uuid);
    if (!mine.length) continue;
    await withBarriers(scene, (reg) => { for (const b of mine) if (reg.entries[b.id]?.state === "active") reg.entries[b.id] = barrierVowSync(reg.entries[b.id], owner); });
  }
}
async function expireBarriers() {
  if (!isActiveGM()) return;
  const now = Number(game.time?.worldTime) || 0;
  for (const scene of game.scenes ?? []) {
    for (const b of expiredBarriers(sceneBarriers(scene), now)) await endSceneBarrier(scene, b.id, "expired");
  }
}
function barrierIssues(scene) {
  return diagnoseBarriers(sceneBarriers(scene), { sceneId: scene.id, worldTime: Number(game.time?.worldTime) || 0,
    ownerExists: (u) => { try { return !!globalThis.fromUuidSync?.(u); } catch { return false; } },
    regionExists: (id) => !!scene.getEmbeddedDocument?.("Region", id) });
}
/** Safe repair: end what is already over (destroyed or expired), redraw a missing Region, delete stray barrier Regions.
 *  It never adds hit points, never ends a barrier that is still legitimately active. */
async function repairBarriers(scene) {
  let n = 0;
  for (const issue of barrierIssues(scene)) {
    const b = issue.barrier;
    if (issue.kind === "destroyedActive") { await endSceneBarrier(scene, b.id, "destroyed"); n++; }
    else if (issue.kind === "expiredActive") { await endSceneBarrier(scene, b.id, "expired"); n++; }
    else if (issue.kind === "noRegion") {
      const regionId = await drawBarrier(scene, b);
      await withBarriers(scene, (reg) => { if (reg.entries[b.id]) reg.entries[b.id] = { ...reg.entries[b.id], regionId }; }); n++;
    }
  }
  const live = new Set(activeBarriers(sceneBarriers(scene)).map((b) => b.id));
  for (const r of [...(scene.regions ?? [])].filter((r) => r.flags?.[MODULE_ID]?.barrierId && !live.has(r.flags[MODULE_ID].barrierId))) { await safeDelete(r); n++; }
  return n;
}
/** Pure Barrier discount (V.6): a Curtain costs 1 CE for creatures the holder authorised, inside the Pure Barrier. */
function pureBarrierCurtainBase(actor, base) {
  // Pure Barrier is an optional rule of V.6: no discount unless the GM enabled it in Optional rules.
  if (!optOn("pureBarrier")) return base;
  const token = actorToken(actor)?.document ?? actorToken(actor);
  const scene = token?.parent;
  if (!scene) return base;
  const pure = activeBarriers(sceneBarriers(scene)).filter((b) => b.kind === "pureBarrier");
  return pure.length ? curtainCost({ base, pureBarriers: pure, actorUuid: actor.uuid, point: tokenPoint(token), ppf: barrierPPF(scene) }) : base;
}
/** Movement: physical barriers stop creatures their rules keep in or out (the GM moves freely). */
function barrierMoveCheck(doc, changes, options) {
  if (!["x", "y", "elevation"].some((k) => Object.hasOwn(changes ?? {}, k))) return true;
  const scene = doc?.parent;
  const list = activeBarriers(sceneBarriers(scene)).filter((b) => BARRIER_PROFILES[b.kind].physical);
  if (!list.length || game.user?.isGM) return true;
  const ppf = barrierPPF(scene), from = tokenPoint(doc), to = tokenPoint(doc, changes);
  const teleport = options?.teleport === true || options?.movement?.[doc.id]?.method === "teleport";
  const facts = barrierFacts(doc);
  for (const b of list) {
    for (const dir of barrierCrossings(b, from, to, ppf, { teleport })) {
      const d = accessDecision(b, facts, dir);
      if (!d.allowed) {
        // A summon is judged by itself: say so, so its summoner knows why their own access does not carry over.
        if (facts.summonerUuid) ui.notifications.warn(t("Barrier.BlockedSummon", { name: doc.name, barrier: b.name }));
        else ui.notifications.warn(t(dir === "enter" ? "Barrier.BlockedEnter" : "Barrier.BlockedExit", { barrier: b.name }));
        return false;
      }
    }
  }
  return true;
}
/**
 * GM check of every player move (the client check can be skipped by a modified client or a macro): the GM keeps
 * each token's last accepted position and puts the token back if the move crossed a barrier that keeps it out or in.
 */
const BARRIER_LAST_POS = new Map();
const rawPos = (doc) => ({ x: Number(doc.x) || 0, y: Number(doc.y) || 0, elevation: Number(doc.elevation) || 0 });
function rememberTokens(scene) { for (const tk of scene?.tokens ?? []) BARRIER_LAST_POS.set(tk.uuid, rawPos(tk)); }
async function enforceBarrierMove(doc, changes, options, userId) {
  if (!isActiveGM() || !["x", "y", "elevation"].some((k) => Object.hasOwn(changes ?? {}, k))) return false;
  const before = BARRIER_LAST_POS.get(doc.uuid);
  const now = rawPos(doc);
  const user = game.users?.get?.(userId);
  if (!before || options?.jjk5eBarrierRevert || !user || user.isGM) { BARRIER_LAST_POS.set(doc.uuid, now); return false; }
  const scene = doc.parent, list = activeBarriers(sceneBarriers(scene)).filter((b) => BARRIER_PROFILES[b.kind].physical);
  const ppf = barrierPPF(scene), from = tokenPoint(doc, before), to = tokenPoint(doc, now);
  const teleport = options?.teleport === true || options?.movement?.[doc.id]?.method === "teleport";
  const facts = barrierFacts(doc);
  const blocked = list.find((b) => barrierCrossings(b, from, to, ppf, { teleport }).some((dir) => !accessDecision(b, facts, dir).allowed));
  if (!blocked) { BARRIER_LAST_POS.set(doc.uuid, now); return false; }
  await doc.update(before, { jjk5eBarrierRevert: true, animate: false });
  await chat(doc.actor, `<p><i class="fas fa-torii-gate"></i> ${t("Barrier.Reverted", { name: esc(doc.name), barrier: esc(blocked.name) })}</p>`,
    { whisper: game.users.filter((u) => u.isGM || u.id === userId).map((u) => u.id) });
  return true;
}

/** GM: a pass from Barrier Intruder is used once the creature is inside. */
async function consumeBarrierPasses(doc, changes) {
  if (!isActiveGM() || !["x", "y", "elevation"].some((k) => Object.hasOwn(changes ?? {}, k))) return;
  const scene = doc.parent, actorUuid = doc.actor?.uuid;
  const list = activeBarriers(sceneBarriers(scene)).filter((b) => b.passes.some((p) => p.actorUuid === actorUuid && !p.used));
  if (!list.length) return;
  const ppf = barrierPPF(scene), point = tokenPoint(doc);
  const inside = list.filter((b) => barrierContains(b, point, ppf));
  if (!inside.length) return;
  await withBarriers(scene, (reg) => { for (const b of inside) reg.entries[b.id] = { ...reg.entries[b.id],
    passes: reg.entries[b.id].passes.map((p) => (p.actorUuid === actorUuid ? { ...p, used: true } : p)) }; });
}
/** Activities: Basic Curtain, Glass Box (both activations), Barrier Intruder. */
async function activateBarrierFeature(actor, item, activity, usage, messageId = null) {
  if (!actor?.isOwner || !item || !activity) return;
  const name = baseName(item);
  const tokenObj = [...(canvas?.tokens?.controlled ?? [])].find((tk) => tk.actor?.uuid === actor.uuid) ?? actorToken(actor);
  const token = tokenObj?.document ?? tokenObj;
  if (!token?.parent) return;
  const sceneId = token.parent.id;
  const cost = Number(item.flags?.[MODULE_ID]?.ceCosts?.[activity.id]);
  let request = null;
  if (name === "Basic Curtain" && cost > 0) {
    // Who may cross (V.6 seals a physical barrier; the caster chooses whether allies or everyone may pass).
    const access = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { resizable: true, title: t("Barrier.CurtainAccess") }, content: `<p>${t("Barrier.CurtainAccessHint")}</p>`,
      buttons: [{ action: "sealed", label: t("Barrier.AccessSealed"), default: true }, { action: "allies", label: t("Barrier.AccessAllies") },
        { action: "open", label: t("Barrier.AccessOpen") }] }).catch(() => "sealed");
    request = { kind: "curtain", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, extra: Number(usage?.scaling) || 0,
      access: ["allies", "open"].includes(access) ? access : "sealed" };
  }
  if (name === "Glass Box" && cost > 0) {
    const target = [...(game.user?.targets ?? [])][0];
    const point = target ? tokenPoint(target.document ?? target) : null;
    // Glass Weakening: choose how many weakenings (2 CE each); the GM charges and applies them.
    let weakenings = 0;
    if (actor.items.some((i) => baseName(i) === "Glass Weakening")) {
      const cap = glassWeakeningCap(ceMod(actor));
      const n = cap ? await promptNumber(t("Barrier.Weakenings"), t("Barrier.WeakeningsHint", { cap }), 0) : 0;
      weakenings = clamp(Math.floor(Number(n) || 0), 0, cap);
    }
    request = { kind: "glassBox", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point,
      reaction: activity.activation?.type === "reaction", extra: 0, weakenings };
  }
  if (name === "Dark Cube" && cost > 0) {
    const target = [...(game.user?.targets ?? [])][0];
    const point = target ? tokenPoint(target.document ?? target) : null;
    // Black Box Reinforcement: each extra CE is one reinforcement; the caster splits them (the rest is Persistence).
    const extra = clamp(Math.floor(Number(usage?.scaling) || 0), 0, reinforcementCap(ceMod(actor), characterLevel(actor),
      actor.items.some((i) => baseName(i) === "Black Box Reinforcement")));
    let split = { toughness: 0, size: 0 };
    if (extra > 0) {
      const toughness = await promptNumber(t("Barrier.Reinforce"), t("Barrier.ReinforceToughness", { n: extra }), 0);
      const left = Math.max(0, extra - (Math.floor(Number(toughness)) || 0));
      const size = left > 1 ? await promptNumber(t("Barrier.Reinforce"), t("Barrier.ReinforceSize", { n: left }), 0) : 0;
      split = cleanReinforcements(extra, { toughness, size });
    }
    request = { kind: "darkCube", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point, extra, split };
  }
  if (request) {
    request.requestId = foundry.utils.randomID();
    request.messageId = typeof messageId === "string" ? messageId : null;
    // Glass Weakening is charged after the Glass Box's own payment commits, which happens after this hook returns:
    // do not hold the activity up waiting for it.
    if (request.weakenings > 0 && ceAuthorityEnabled()) { finishBarrierRequest(actor, item, activity, usage, request).catch((err) => reportError("barrier", err)); return null; }
    return finishBarrierRequest(actor, item, activity, usage, request);
  }
  if (name === "Barrier Intruder") return promptBarrierIntruder(actor, token);
}
async function finishBarrierRequest(actor, item, activity, usage, request) {
  {
    const out = await barrierRequest("create", request);
    if (out?.id) return out;
    // Refused by the GM or no GM connected: nothing was created, so the CE paid comes back. A lost answer (timeout)
    // is not refunded: the GM may still be creating it; the Barrier Manager shows whether it exists.
    if (out?.refused || out?.noGM) {
      const paid = activityEnergyProfile(actor, activity, usage ?? {}).cost;
      if (paid > 0) await spendCE(actor, -paid, `${item.name} — ${t("Barrier.Refund")}`);
      ui.notifications.warn(t("Barrier.NotCreated", { name: item.name }));
    } else ui.notifications.warn(t("Barrier.Unknown", { name: item.name }));
    return null;
  }
}
function nearestBarrier(token, { physical = true } = {}) {
  const scene = token?.parent;
  const ppf = barrierPPF(scene), p = tokenPoint(token);
  return activeBarriers(sceneBarriers(scene)).filter((b) => !physical || BARRIER_PROFILES[b.kind].physical)
    .map((b) => ({ b, inside: barrierContains(b, p, ppf), edge: Math.abs(Math.hypot((p.x - b.x) / ppf, (p.y - b.y) / ppf) - (b.radius || b.size / 2)) }))
    .sort((a, b) => Number(b.inside) - Number(a.inside) || a.edge - b.edge)[0] ?? null;
}
async function promptBarrierIntruder(actor, token) {
  const near = nearestBarrier(token);
  if (!near) return ui.notifications.warn(t("Barrier.NoneNear"));
  let change = null;
  if (near.inside) {
    change = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { resizable: true, title: `${t("Barrier.Intruder")} — ${near.b.name}` },
      content: `<p>${t("Barrier.AlterHint")}</p>${barrierChangeFields()}`,
      ok: { label: t("Barrier.Alter"), callback: (e, btn) => readBarrierChange(btn.form) } });
    if (!change) return;
  }
  const out = await barrierRequest("intrude", { sceneId: token.parent.id, barrierId: near.b.id, actorUuid: actor.uuid, tokenUuid: token.uuid, change });
  if (out === null) ui.notifications.warn(t("Barrier.Rejected"));
  return out;
}
function barrierChangeFields() {
  const opt = (v, k) => `<option value="${v}">${t(k)}</option>`;
  return `<div class="jjk-form-grid">
    <label>${t("Barrier.Op")}<select name="op">${opt("add", "Barrier.OpAdd")}${opt("remove", "Barrier.OpRemove")}</select></label>
    <label>${t("Barrier.Direction")}<select name="direction">${opt("enter", "Barrier.Enter")}${opt("exit", "Barrier.Exit")}</select></label>
    <label>${t("Barrier.List")}<select name="list">${opt("deny", "Barrier.Deny")}${opt("allow", "Barrier.Allow")}</select></label>
    <label>${t("Barrier.Who")}<select name="by">${["any", "curse", "sorcerer", "summon", "target"].map((k) => opt(k, `Barrier.By.${k}`)).join("")}</select></label></div>`;
}
function readBarrierChange(form) {
  const f = (n) => form?.elements?.[n]?.value;
  const by = f("by");
  let selector = { by };
  if (by === "target") {
    const tk = [...(game.user?.targets ?? [])][0];
    const uuid = (tk?.document ?? tk)?.actor?.uuid;
    if (!uuid) { ui.notifications.warn(t("Barrier.TargetNeeded")); return null; }
    selector = { by: "actor", uuid, label: (tk?.document ?? tk)?.name };
  }
  return { op: f("op"), direction: f("direction"), list: f("list"), selector };
}
async function promptBarrierAttackOn(scene, b) {
  const tk = canvas?.tokens?.controlled?.[0];
  const seeker = tk?.actor;
  if (!seeker?.isOwner) return ui.notifications.warn(t("Domain.SelectAttacker"));
  const result = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: `${t("Barrier.Attack")} — ${b.name}` }, rejectClose: false,
    content: `<p>${t("Barrier.AttackHint", { ac: b.ac })}</p><label>${t("Domain.AttackBonus")}<input name="bonus" type="number" value="0"></label>
      <label>${t("Domain.DamageFormula")}<input name="formula" value="1d8"></label>
      <label>${t("Barrier.DamageType")}<select name="type"><option value=""></option>${BARRIER_DAMAGE_TYPES.map((d) => `<option value="${d}">${esc(CONFIG.DND5E?.damageTypes?.[d]?.label ?? d)}</option>`).join("")}</select></label>`,
    ok: { callback: (e, btn) => ({ bonus: btn.form.elements.bonus.valueAsNumber, formula: btn.form.elements.formula.value, type: btn.form.elements.type.value }) } });
  if (!result) return;
  return barrierRequest("attack", { ...result, sceneId: scene.id, barrierId: b.id, actorUuid: seeker.uuid });
}

/* ---- Barrier Manager (Sealed Ink): active barriers on this scene, domain barriers read-only, GM tools ---- */
function makeBarrierManagerClass() {
  return class JJKBarrierManager extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = {
      id: "jjk5e-barriers", classes: ["jjk5e-ui", "jjk5e-barriers"], window: { icon: "fas fa-torii-gate", resizable: true },
      position: { width: 640, height: "auto" },
      actions: {
        pan: async function (ev, el) { const b = this._barrier(el); if (b) canvas.animatePan?.({ x: b.x, y: b.y }); },
        attack: async function (ev, el) { const b = this._barrier(el); if (b) await promptBarrierAttackOn(canvas.scene, b); },
        close: async function (ev, el) {
          const b = this._barrier(el);
          if (b && await confirmDialog(t("Barrier.Close"), `<p>${t("Barrier.CloseConfirm", { barrier: esc(b.name) })}</p>`))
            await barrierRequest("close", { sceneId: canvas.scene.id, barrierId: b.id });
        },
        damage: async function (ev, el) {
          const b = this._barrier(el);
          const n = b ? await promptNumber(t("Barrier.Damage"), t("Barrier.DamageHint"), 0) : null;
          if (n) await barrierRequest("damage", { sceneId: canvas.scene.id, barrierId: b.id, amount: n, type: "" });
        },
        sethp: async function (ev, el) {
          const b = this._barrier(el);
          const n = b ? await promptNumber(t("Barrier.SetHP"), t("Barrier.SetHPHint"), b.hp) : null;
          if (n !== null && n !== undefined) await barrierRequest("gmEdit", { sceneId: canvas.scene.id, barrierId: b.id, hp: n });
        },
        size: async function (ev, el) {
          const b = this._barrier(el);
          const n = b ? await promptNumber(t("Barrier.Size"), t("Barrier.SizeHint"), b.size) : null;
          if (n) await barrierRequest("gmEdit", { sceneId: canvas.scene.id, barrierId: b.id, size: n });
        },
        rules: async function (ev, el) {
          const b = this._barrier(el);
          if (!b) return;
          const change = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
            window: { resizable: true, title: `${t("Barrier.Rules")} — ${b.name}` }, content: barrierChangeFields(),
            ok: { label: t("Common.OK"), callback: (e, btn) => readBarrierChange(btn.form) } });
          if (change) await barrierRequest("gmEdit", { sceneId: canvas.scene.id, barrierId: b.id, change });
        },
        authorize: async function (ev, el) {
          const b = this._barrier(el);
          const ids = [...(game.user?.targets ?? [])].map((tk) => (tk.document ?? tk).actor?.uuid).filter(Boolean);
          if (b) await barrierRequest("gmEdit", { sceneId: canvas.scene.id, barrierId: b.id, authorized: [...new Set([...b.authorized, ...ids])] });
          if (!ids.length) ui.notifications.info(t("Barrier.AuthorizeHint"));
        },
        toggle: async function (ev, el) { const b = this._barrier(el); if (b) await barrierRequest("gmEdit", { sceneId: canvas.scene.id, barrierId: b.id, enabled: !b.enabled }); },
        create: async function () { await promptGMBarrier(); },
        enclose: async function () { await encloseIncompleteDomains(); },
        repair: async function () { const n = await barrierRequest("repair", { sceneId: canvas.scene.id }); ui.notifications.info(t("Barrier.Repaired", { n: n ?? 0 })); },
        inspect: async function () { this._inspect = !this._inspect; this.render(); }
      }
    };
    get title() { return `${t("Barrier.Manager")} — ${canvas?.scene?.name ?? ""}`; }
    _barrier(el) { return sceneBarriers(canvas?.scene).entries[el?.closest?.("[data-id]")?.dataset?.id] ?? null; }
    async _renderHTML() {
      const scene = canvas?.scene, gm = game.user.isGM;
      if (!scene) return `<section class="jjk-panel"><p class="hint">${t("Barrier.NoScene")}</p></section>`;
      const now = Number(game.time?.worldTime) || 0;
      const reg = sceneBarriers(scene);
      const row = (b) => {
        const owner = (() => { try { return b.ownerUuid ? globalThis.fromUuidSync?.(b.ownerUuid) : null; } catch { return null; } })();
        const mine = gm || !!owner?.isOwner;
        const left = b.expiresAt != null ? Math.max(0, Math.ceil((b.expiresAt - now) / 60)) : null;
        const profile = BARRIER_PROFILES[b.kind];
        const rules = cleanAccessRules(b.rules);
        const sel = (s) => s.by === "actor" ? esc(s.label ?? s.uuid) : t(`Barrier.By.${s.by}`);
        const ruleText = ["enter", "exit"].flatMap((d) => [...rules[d].deny.map((s) => `${t(`Barrier.${d === "enter" ? "Enter" : "Exit"}`)} ✕ ${sel(s)}`),
          ...rules[d].allow.map((s) => `${t(`Barrier.${d === "enter" ? "Enter" : "Exit"}`)} ✓ ${sel(s)}`)]).join(" · ");
        const btn = (a, icon, label) => `<button type="button" data-action="${a}" title="${label}" aria-label="${label}"><i class="${icon}"></i></button>`;
        return `<li class="jjk-barrier is-${b.kind}${b.enabled ? "" : " is-off"}" data-id="${esc(b.id)}">
          <div class="jjk-barrier-body"><header><strong>${esc(b.name)}</strong> <span class="jjk-chip">${t(`Barrier.Kind.${b.kind}`)}</span>${b.homebrew ? ` <span class="jjk-chip">${t("Barrier.Homebrew")}</span>` : ""}</header>
            ${mine || this._inspect ? `<p class="jjk-barrier-stats">${profile.attackable ? `${t("Summon.HP")} ${b.hp}/${b.max} · ${t("Summon.AC")} ${b.ac} · ` : ""}${b.shape === "cube" ? `${b.size} ft` : `r ${b.radius} ft`}${profile.autoFailSaves ? ` · ${t("Barrier.FailsSaves")}` : ""}${left !== null ? ` · ${t("Barrier.MinutesLeft", { n: left })}` : ""}${b.vows.length ? ` · ${t("Barrier.Vowed", { n: b.vows.length })}` : ""}</p>
            ${ruleText ? `<p class="hint">${ruleText}</p>` : ""}${b.kind === "pureBarrier" ? `<p class="hint">${t("Barrier.Authorized", { n: b.authorized.length })}</p>` : ""}
            ${gm && b.log.length ? `<p class="hint">${b.log.slice(-3).map((l) => esc(t(`Barrier.Log.${l.kind}`, { n: l.amount ?? "" }))).join(" · ")}</p>` : ""}` : `<p class="hint">${t("Barrier.Hidden")}</p>`}
            <p class="hint">${esc(owner?.name ?? "")}${b.source ? ` — ${esc(b.source)}` : ""}</p></div>
          <div class="btns">${btn("pan", "fas fa-location-crosshairs", t("Barrier.Pan"))}
            ${profile.attackable ? btn("attack", "fas fa-crosshairs", t("Barrier.Attack")) : ""}
            ${gm && profile.attackable ? btn("damage", "fas fa-burst", t("Barrier.Damage")) + btn("sethp", "fas fa-heart", t("Barrier.SetHP")) : ""}
            ${gm && profile.physical ? btn("rules", "fas fa-door-open", t("Barrier.Rules")) : ""}
            ${gm && b.shape === "cube" ? btn("size", "fas fa-up-right-and-down-left-from-center", t("Barrier.Size")) : ""}
            ${gm && b.kind === "pureBarrier" ? btn("authorize", "fas fa-user-check", t("Barrier.Authorize")) + btn("toggle", "fas fa-power-off", t("Barrier.Toggle")) : ""}
            ${mine ? btn("close", "fas fa-xmark", t("Barrier.Close")) : ""}</div></li>`;
      };
      const active = activeBarriers(reg);
      const domains = engineActors().map((a) => [a, getDomain(a)]).filter(([, s]) => s?.open && s.sceneId === scene.id && !s.noBarrier);
      const domainRows = domains.map(([a, s]) => `<li class="jjk-barrier is-domain"><div class="jjk-barrier-body"><header><strong>${esc(a.name)}</strong> <span class="jjk-chip">${t("Barrier.Kind.domain")}</span>${s.incomplete ? ` <span class="jjk-chip">${t("Barrier.Incomplete")}</span>` : ""}</header>
        <p class="jjk-barrier-stats">${t("Summon.HP")} ${s.hp ?? "—"}/${s.max ?? "—"} · ${t("Summon.AC")} ${s.ac ?? "—"} · r ${s.radius} ft</p><p class="hint">${t("Barrier.DomainHint")}</p></div></li>`).join("");
      const issues = gm ? barrierIssues(scene) : [];
      return `<section class="jjk-panel jjk-barriers">
        ${active.length || domainRows ? `<ul class="jjk-barrier-list">${active.map(row).join("")}${domainRows}</ul>` : `<p class="hint">${t("Barrier.None")}</p>`}
        ${gm ? `<footer class="jjk-barrier-gm"><p>${issues.length ? t("Barrier.Issues", { n: issues.length }) + ": " + issues.map((i) => t(`Barrier.Issue.${i.kind}`)).join(", ") : t("Barrier.NoIssues")}</p>
          <button type="button" data-action="create"><i class="fas fa-plus"></i> ${t("Barrier.New")}</button>
          ${domains.some(([, st]) => st.incomplete) ? `<button type="button" data-action="enclose"><i class="fas fa-dungeon"></i> ${t("Barrier.Enclose")}</button>` : ""}
          <button type="button" data-action="inspect"><i class="fas fa-eye"></i> ${t(this._inspect ? "Barrier.InspectOff" : "Barrier.Inspect")}</button>
          ${issues.length ? `<button type="button" data-action="repair"><i class="fas fa-screwdriver-wrench"></i> ${t("Barrier.Repair")}</button>` : ""}</footer>` : ""}
      </section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
    _onRender() { BARRIER_APPS.add(this); }
    _onClose(options) { super._onClose?.(options); BARRIER_APPS.delete(this); }
  };
}
let JJKBarrierManagerClass = null;
function openBarriers() {
  JJKBarrierManagerClass ??= makeBarrierManagerClass();
  const app = [...BARRIER_APPS][0] ?? new JJKBarrierManagerClass();
  return app.render({ force: true });
}
/**
 * GM: close each open Incomplete Domain on this scene with the walls around it (V.6 Shortcuts). The structure becomes
 * an "enclosure" barrier with object stats; the domain itself stays incomplete (no sure hit, refinement 0).
 */
async function encloseIncompleteDomains() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const scene = canvas?.scene;
  if (!scene) return;
  // Walls that block movement; an open door is a gap.
  const walls = [...(scene.walls ?? [])].filter((w) => Number(w.move ?? 1) !== 0 && Array.isArray(w.c) && !(Number(w.door) > 0 && Number(w.ds) === 1)).map((w) => w.c);
  const ppf = barrierPPF(scene);
  let made = 0;
  for (const [actor, state] of engineActors().map((a) => [a, getDomain(a)]).filter(([, st]) => st?.open && st.incomplete && st.sceneId === scene.id)) {
    // The domain's own centre (where it was opened), not where the caster stands now.
    const token = actor.getActiveTokens?.()?.[0];
    const center = Number.isFinite(state.x) && Number.isFinite(state.y) ? { x: state.x, y: state.y, z: 0 } : token ? tokenPoint(token.document ?? token) : null;
    if (!center) continue;
    if (activeBarriers(sceneBarriers(scene)).some((b) => b.kind === "enclosure" && b.linkedDomain === actor.uuid)) continue;
    const found = wallEnclosure(center, (Number(state.radius) || 30) * ppf, walls);
    if (!found.enclosed) { ui.notifications.warn(t("Barrier.NotEnclosed", { name: actor.name, n: found.open })); continue; }
    const material = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { resizable: true, title: `${t("Barrier.Enclose")} — ${actor.name}` }, content: `<p>${t("Barrier.EncloseHint")}</p>`,
      buttons: Object.keys(ENCLOSURE_MATERIALS).map((k, i) => ({ action: k, label: t(`Barrier.Material.${k}`), default: i === 1 })) }).catch(() => null);
    const stats = ENCLOSURE_MATERIALS[material];
    if (!stats) continue;
    await barrierRequest("gmCreate", { sceneId: scene.id, kind: "enclosure", name: t("Barrier.EnclosureOf", { name: actor.name }), x: center.x, y: center.y,
      radius: Math.max(5, Math.ceil(found.reach / ppf)), hp: stats.hp, ac: stats.ac, ownerUuid: actor.uuid, linkedDomain: actor.uuid, minutes: 0 });
    made++;
  }
  if (!made) ui.notifications.info(t("Barrier.NoEnclosure"));
}
/** When a domain closes, the structure that closed it stops being a barrier. */
async function endDomainEnclosures(actor) {
  if (!isActiveGM() || getDomain(actor)?.open) return;
  for (const scene of game.scenes ?? []) for (const b of activeBarriers(sceneBarriers(scene)).filter((x) => x.kind === "enclosure" && x.linkedDomain === actor.uuid))
    await endSceneBarrier(scene, b.id, "closed");
}

/** Advanced Barrier Designer (GM): Pure Barrier, custom barrier or the enclosure of an Incomplete Domain. */
async function promptGMBarrier() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const tk = canvas?.tokens?.controlled?.[0];
  const center = tk ? tokenPoint(tk.document ?? tk) : { x: canvas?.scene?.dimensions?.width / 2, y: canvas?.scene?.dimensions?.height / 2, z: 0 };
  const types = BARRIER_DAMAGE_TYPES.map((d) => `<label class="jjk-check"><input type="checkbox" name="imm-${d}">${esc(CONFIG.DND5E?.damageTypes?.[d]?.label ?? d)}</label>`).join("");
  const data = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog", "jjk-barrier-designer"], rejectClose: false, window: { title: t("Barrier.Designer"), resizable: true },
    content: `<p class="hint">${t("Barrier.DesignerHint")}</p><div class="jjk-form-grid">
      <label>${t("Barrier.Name")}<input name="name" maxlength="80"></label>
      <label>${t("Barrier.Type")}<select name="kind">${["pureBarrier", "custom", "enclosure"].map((k) => `<option value="${k}">${t(`Barrier.Kind.${k}`)}</option>`).join("")}</select></label>
      <label>${t("Barrier.Shape")}<select name="shape"><option value="circle">${t("Barrier.ShapeCircle")}</option><option value="dome">${t("Barrier.ShapeDome")}</option></select></label>
      <label>${t("Barrier.Radius")}<input name="radius" type="number" min="5" value="30"></label>
      <label>${t("Summon.HP")}<input name="hp" type="number" min="0" value="0"></label>
      <label>${t("Summon.AC")}<input name="ac" type="number" min="0" value="10"></label>
      <label>${t("Barrier.Minutes")}<input name="minutes" type="number" min="0" value="0"></label>
      <label>${t("Barrier.Owner")}<input name="owner" value="${esc(tk?.actor?.uuid ?? "")}"></label></div>
      <fieldset><legend>${t("Barrier.Immune")}</legend><div class="jjk-check-grid">${types}</div></fieldset>
      <fieldset><legend>${t("Barrier.Rules")}</legend>${barrierChangeFields()}</fieldset>
      <p class="hint">${t("Barrier.DesignerCenter")}</p>`,
    ok: { label: t("Barrier.New"), callback: (e, btn) => {
      const el = btn.form.elements, change = el.by.value ? readBarrierChange(btn.form) : null;
      const rules = { enter: { allow: [], deny: [] }, exit: { allow: [], deny: [] } };
      if (change?.op === "add") rules[change.direction][change.list].push(change.selector);
      return { kind: el.kind.value, name: el.name.value, shape: el.shape.value, radius: el.radius.valueAsNumber, hp: el.hp.valueAsNumber, ac: el.ac.valueAsNumber,
        minutes: el.minutes.valueAsNumber, ownerUuid: el.owner.value || null, rules,
        immune: BARRIER_DAMAGE_TYPES.filter((d) => el[`imm-${d}`]?.checked) };
    } } });
  if (!data) return null;
  return barrierRequest("gmCreate", { ...data, sceneId: canvas.scene.id, x: center.x, y: center.y, elevation: center.z,
    authorized: [...(game.user?.targets ?? [])].map((x) => (x.document ?? x).actor?.uuid).filter(Boolean) });
}
Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  if (CONFIG.queries) CONFIG.queries[BARRIER_QUERY] = (msg, ctx) => handleBarrierQuery(msg, ctx);
  if (CONFIG.queries) CONFIG.queries[SIMPLE_QUERY] = (msg, ctx) => handleSimpleQuery(msg, ctx);
  Hooks.on("preUpdateToken", (doc, changes, options) => barrierMoveCheck(doc, changes, options));
  Hooks.on("updateToken", (doc, changes, options, userId) => {
    enforceBarrierMove(doc, changes, options, userId).then((reverted) => { if (!reverted) return consumeBarrierPasses(doc, changes); })
      .catch((err) => reportError("barrier move", err));
  });
  Hooks.on("createToken", (doc) => { if (isActiveGM()) BARRIER_LAST_POS.set(doc.uuid, rawPos(doc)); });
  Hooks.on("deleteToken", (doc) => BARRIER_LAST_POS.delete(doc.uuid));
  Hooks.on("updateWorldTime", () => { expireBarriers().catch((err) => reportError("barrier expiry", err)); });
  Hooks.on("updateActor", (actor, changes) => {
    if (foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.vows`)) syncBarrierVows(actor).catch((err) => reportError("barrier vows", err));
    const f = changes?.flags?.[MODULE_ID];
    if (f && ("domainState" in f || "-=domainState" in f)) endDomainEnclosures(actor).catch((err) => reportError("domain enclosure", err));
  });
  Hooks.on("updateScene", (scene, changes) => { if (foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.${BARRIER_FLAG}`)) for (const app of BARRIER_APPS) app.render(); });
  // A GM approval lives in the world vowLedger setting: re-apply barrier vows of every barrier owner when it changes.
  Hooks.on("updateSetting", (setting) => {
    if (setting?.key !== `${MODULE_ID}.vowLedger` || !isActiveGM()) return;
    const owners = new Set(game.scenes.contents?.flatMap?.((sc) => activeBarriers(sceneBarriers(sc)).map((b) => b.ownerUuid)) ?? []);
    for (const uuid of owners) { try { const a = uuid ? globalThis.fromUuidSync?.(uuid) : null; if (a) syncBarrierVows(a).catch((err) => reportError("barrier vows", err)); } catch { /* gone */ } }
  });
  Hooks.on("canvasReady", () => { if (isActiveGM()) for (const sc of game.scenes ?? []) rememberTokens(sc); for (const app of BARRIER_APPS) app.render(); });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-shatter]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const activity = await fromUuid(b.dataset.jjk5eShatter).catch(() => null);
      if (activity?.actor?.isOwner) { b.disabled = true; await activity.use?.(); }
    });
  });
  if (isActiveGM()) { for (const sc of game.scenes ?? []) rememberTokens(sc); expireBarriers().catch((err) => reportError("barrier expiry", err)); }
  Object.assign(game.modules.get(MODULE_ID).api, { openBarriers, barriers: { read: sceneBarriers, request: barrierRequest, repair: repairBarriers,
    issues: barrierIssues, facts: barrierFacts, profiles: BARRIER_PROFILES } });
});

/* ---- v1.18: Cursed Technique Reversals — added automatically once the actor has the feat ---- */

const REVERSAL_FEAT = "Cursed Technique Reversal";
const REVERSAL_FEAT_ID = "jKbTlrSmPH5djCQ4";
const REVERSAL_QUERY = `${MODULE_ID}.syncReversals`;
const reversalQueues = new Map();
const reversalFeatGrants = new Set();

function sourceItemId(item) {
  const source = item?._stats?.compendiumSource ?? item?.flags?.core?.sourceId;
  return typeof source === "string" && source.startsWith("Compendium.") ? source.split(".").at(-1) : null;
}
function isReversalFeat(item) {
  return sourceItemId(item) === REVERSAL_FEAT_ID || normName(baseName(item)) === normName(REVERSAL_FEAT);
}
function reversalPrerequisite(actor) {
  if (!actor || isHeavenlyOnly(actor) || isCursedSpiritPC(actor)) return "Unavailable";
  if (!hasRCT(actor)) return "NeedRCT";
  return actor.items.some(isReversalFeat) ? null : "NeedFeat";
}

async function reversalCatalog() {
  const catalog = new Map();
  const names = new Set();
  for (const pack of preferredCompendia(TECH_PACK)) {
    const index = await pack.getIndex({ fields: ["flags.jjk5e"] }).catch(err => {
      console.warn(`${MODULE_ID} | reversal compendium`, err);
      return [];
    });
    for (const doc of index) {
      if (!doc.flags?.jjk5e?.reversal || !doc.flags.jjk5e.technique || catalog.has(doc._id)) continue;
      const key = `${normName(doc.flags.jjk5e.technique)}:${normName(baseName(doc))}`;
      if (names.has(key)) continue;
      names.add(key);
      catalog.set(doc._id, { doc, pack });
    }
  }
  return catalog;
}

function reversalRows(actor, catalog) {
  const items = [...actor.items];
  const native = [actor.getFlag(MODULE_ID, "technique"), ...items.map(i => i.flags?.jjk5e?.techniqueRoot)];
  const techs = new Set(native.filter(name => typeof name === "string" && name).map(normName));
  const knownNames = new Set([...catalog.values()].map(({ doc }) => normName(doc.flags.jjk5e.technique)));
  if (!techs.size) for (const item of items) {
    const flags = item.flags?.jjk5e;
    if (flags?.reversal) continue;
    const inferred = normName(flags?.technique ?? (item.type === "feat" ? baseName(item) : ""));
    if (knownNames.has(inferred)) techs.add(inferred);
  }
  const granted = items.filter(item => item.flags?.jjk5e?.reversal && item.flags.jjk5e.gmGranted);
  const ownedIds = new Set(items.map(sourceItemId));
  const owned = new Set(items.map(i => normName(baseName(i))));
  // Vengeful Spirit Manipulation gains the reversal of a technique the character has copied.
  if (techs.has(normName("Vengeful Spirit Manipulation")) && (ownedIds.has("XiKZVS9s2x5a8XL9") ||
      owned.has(normName("Duplicated Reversal")) || catalog.has("XiKZVS9s2x5a8XL9"))) {
    for (const item of items) {
      const flags = item.flags?.jjk5e;
      if (item.type === "spell" && flags?.technique && !flags.reversal) techs.add(normName(flags.technique));
    }
  }
  const level = characterLevel(actor);
  const prereq = reversalPrerequisite(actor);
  const wasGranted = doc => granted.some(item => sourceItemId(item) === doc._id || baseName(item) === baseName(doc));
  return [...catalog.values()].filter(({ doc }) => techs.has(normName(doc.flags.jjk5e.technique)) || wasGranted(doc))
    .map(({ doc, pack }) => {
      const need = Number(doc.flags.jjk5e.reversalLevel) || 1;
      const existing = ownedIds.has(doc._id) || owned.has(normName(baseName(doc)));
      return { doc, pack, need, existing, blocked: wasGranted(doc) ? null : prereq ?? (level < need ? "NeedLevel" : null) };
    });
}

function syncReversals(actor, { notify = true } = {}) {
  if (!actor?.isOwner || actor.type !== "character" || reversalPrerequisite(actor)) return Promise.resolve(0);
  const gm = game.users?.activeGM;
  if (gm && gm.id !== game.user.id && gm.query && CONFIG.queries?.[REVERSAL_QUERY]) {
    return gm.query(REVERSAL_QUERY, { uuid: actor.uuid, notify });
  }
  const previous = reversalQueues.get(actor.uuid) ?? Promise.resolve();
  const current = previous.catch(() => {}).then(() => grantActorReversals(liveActor(actor), { notify }));
  reversalQueues.set(actor.uuid, current);
  return current.finally(() => {
    if (reversalQueues.get(actor.uuid) === current) reversalQueues.delete(actor.uuid);
  });
}
async function grantActorReversals(actor, { notify } = {}) {
  if (!actor?.isOwner || actor.type !== "character" || reversalPrerequisite(actor)) return 0;
  const catalog = await reversalCatalog();
  const rows = reversalRows(liveActor(actor), catalog).filter(r => !r.blocked && !r.existing);
  const sources = new Map(await Promise.all(rows.map(async ({ doc, pack }) => {
    const fallback = game.packs.get(`${MODULE_ID}.${TECH_PACK}`);
    const load = source => source?.getDocument(doc._id).catch(err => {
      console.warn(`${MODULE_ID} | reversal document`, err);
      return null;
    });
    return [doc._id, await load(pack) ?? (fallback !== pack ? await load(fallback) : null)];
  })));
  actor = liveActor(actor);
  if (!actor.isOwner) return 0;
  const docs = reversalRows(actor, catalog).filter(r => !r.blocked && !r.existing).flatMap(({ doc }) => {
    const source = sources.get(doc._id);
    if (!source) return [];
    const o = source.toObject();
    foundry.utils.setProperty(o, "flags.core.sourceId", source.uuid);
    foundry.utils.setProperty(o, "_stats.compendiumSource", source.uuid);
    return o;
  });
  if (!docs.length) return 0;
  const created = await actor.createEmbeddedDocuments("Item", docs);
  if (created.some(doc => doc.flags?.jjk5e?.dmgScale)) await applyScaling(actor);
  if (notify && created.length) await chat(actor, `<p><i class="fas fa-rotate-left"></i> ${t("Reversal.Added", { names: created.map(d => esc(d.name)).join(", ") })}</p>`);
  return created.length;
}

async function grantReversalFeat(actor) {
  if (!game.user.isGM || !actor?.isOwner || actor.type !== "character" || reversalPrerequisite(actor) !== "NeedFeat" ||
      reversalFeatGrants.has(actor.uuid)) return false;
  reversalFeatGrants.add(actor.uuid);
  try {
    let feat;
    for (const pack of preferredCompendia("jjk5e-feats")) {
      feat = await pack.getDocument(REVERSAL_FEAT_ID);
      if (feat) break;
    }
    actor = liveActor(actor);
    if (!feat || !actor?.isOwner || reversalPrerequisite(actor) !== "NeedFeat") return false;
    const [created] = await actor.createEmbeddedDocuments("Item", [game.items?.fromCompendium?.(feat) ?? feat.toObject()]);
    if (!created) return false;
    await syncReversals(actor);
    return true;
  } finally {
    reversalFeatGrants.delete(actor.uuid);
  }
}

const gmGrantPending = new Set();

async function grantCompendiumItem(actor, source) {
  if (!game.user.isGM || !actor?.isOwner || source?.documentName !== "Item") return false;
  if (!/^(?:jjk5e\.|world\.)jjk5e-/.test(String(source.pack ?? ""))) return false;
  const key = `${actor.uuid}:${source.id}`;
  if (gmGrantPending.has(key)) return false;
  gmGrantPending.add(key);
  try {
    const existing = actor.items.find(item => (sourceItemId(item) === source.id ||
      (item.type === source.type && normName(baseName(item)) === normName(baseName(source)))) &&
      !source.system?.prerequisites?.repeatable);
    if (existing) {
      if (existing.flags?.jjk5e?.reversal && !existing.flags.jjk5e.gmGranted) {
        await existing.setFlag(MODULE_ID, "gmGranted", true);
        return true;
      }
      return false;
    }
    const data = game.items?.fromCompendium?.(source) ?? source.toObject();
    foundry.utils.setProperty(data, "_stats.compendiumSource", source.uuid);
    foundry.utils.setProperty(data, "flags.core.sourceId", source.uuid);
    if (data.flags?.jjk5e?.reversal) foundry.utils.setProperty(data, "flags.jjk5e.gmGranted", true);
    const created = await actor.createEmbeddedDocuments("Item", [data], { jjk5eSkipPrereq: true });
    return created.length > 0;
  } finally {
    gmGrantPending.delete(key);
  }
}

async function openGMGrant(actor) {
  if (!game.user.isGM || !actor?.isOwner) return;
  const packs = new Map();
  for (const pack of game.packs.values()) {
    if (pack.documentName !== "Item" || !/^(?:jjk5e\.|world\.)jjk5e-/.test(pack.collection)) continue;
    const name = pack.collection.split(".").at(-1);
    packs.set(name, jjkPack(name));
  }
  const title = t("GMGrant.Title");
  const select = (field, options) => `<select name="${field}">${options}</select>`;
  const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
  const name = await promptField(title, select("pack", [...packs].map(([id, pack]) => option(id, pack.title ?? id)).join("")), "pack");
  if (!packs.has(name)) return;
  const byId = new Map();
  for (const pack of preferredCompendia(name)) {
    for (const entry of await pack.getIndex()) if (!byId.has(entry._id)) byId.set(entry._id, { entry, pack });
  }
  const choices = [...byId.values()].sort((a, b) => a.entry.name.localeCompare(b.entry.name));
  const id = await promptField(title, `<p>${esc(t("GMGrant.Hint"))}</p>` +
    select("item", choices.map(({ entry }) => option(entry._id, entry.name)).join("")), "item");
  const result = byId.get(id);
  if (!result || !game.user.isGM || !actor.isOwner) return;
  const item = await result.pack.getDocument(id);
  if (await grantCompendiumItem(actor, item)) ui.notifications.info(t("ASI.Taken", { name: item.name }));
}

async function openReversals(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner || actor.type !== "character") return;
  const catalog = await reversalCatalog();
  await syncReversals(actor, { notify: false });
  actor = liveActor(actor);
  if (!actor.isOwner) return;
  const rows = reversalRows(actor, catalog);
  const need = reversalPrerequisite(actor);
  const canAssign = game.user.isGM && need === "NeedFeat" && rows.length > 0;
  const list = rows.map(({ doc, blocked, existing, need: level }) =>
    `<li><strong>${esc(doc.name)}</strong> - ${esc(t(`Reversal.${blocked ?? (existing ? "Learned" : "Ready")}`, { level }))}</li>`).join("");
  const result = await foundry.applications.api.DialogV2.wait({
    classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { title: t("Reversal.Manager"), resizable: true },
    rejectClose: false,
    content: `<p>${esc(t(`Reversal.${need ?? "Requirements"}`))}</p>` +
      (list ? `<ul>${list}</ul>` : `<p>${esc(t(catalog.size ? "Reversal.None" : "Reversal.NoCatalog"))}</p>`),
    buttons: [
      ...(canAssign ? [{ action: "grant", label: t("Reversal.GrantFeat") }] : []),
      ...(game.user.isGM ? [{ action: "grantItem", label: t("GMGrant.Title") }] : []),
      { action: "close", label: t("Reversal.Close"), default: true }
    ]
  });
  if (result === "grant" && await grantReversalFeat(actor)) refreshPanels(actor);
  if (result === "grantItem") await openGMGrant(actor);
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Object.assign(game.modules.get(MODULE_ID).api, { syncReversals, openReversals, openGMGrant, grantCompendiumItem });
  if (CONFIG.queries) CONFIG.queries[REVERSAL_QUERY] = async ({ uuid, notify } = {}, { user } = {}) => {
    if (!isActiveGM() || !user?.active || typeof uuid !== "string") return 0;
    const actor = await fromUuid(uuid).catch(() => null);
    if (actor?.documentName !== "Actor" || (!user.isGM && !actor.testUserPermission?.(user, "OWNER"))) return 0;
    return syncReversals(actor, { notify: notify === true });
  };
  const later = (actor) => {
    if (actor?.type === "character" && !reversalPrerequisite(actor)) {
      setTimeout(() => syncReversals(liveActor(actor)).catch(err => reportError("reversals", err)), 300);
    }
  };
  if (isActiveGM()) for (const actor of engineActors()) later(actor);
  Hooks.on("createItem", (item, options, userId) => {
    if (userId !== game.user.id || item.parent?.documentName !== "Actor" || item.flags?.jjk5e?.reversal) return;
    if (isReversalFeat(item) || /^Reverse Cursed Technique(?: \(Healing Pool\))?$/i.test(baseName(item)) ||
        item.flags?.jjk5e?.technique || item.flags?.jjk5e?.techniqueRoot) later(item.parent);
  });
  Hooks.on("updateItem", (item, changes, options, userId) => {
    if (userId === game.user.id && item.type === "class" && foundry.utils.hasProperty(changes, "system.levels")) later(item.parent);
  });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (userId === game.user.id && (foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.technique`) ||
        foundry.utils.hasProperty(changes, "system.details.level"))) later(actor);
  });
  Hooks.on("dnd5e.advancementManagerComplete", (manager) => later(manager?.actor));
});

/* -------------------------------------------- */
/*  1.20: Character progression                  */
/*  technique-only feats, ASI or feat, creation  */
/*  wizard, personal shikigami                   */
/* -------------------------------------------- */

/** Techniques of the actor (chosen flag + technique items). */
function actorTechniques(actor) {
  return new Set([actor?.getFlag?.(MODULE_ID, "technique"), ...[...(actor?.items ?? [])].map((i) => i.flags?.jjk5e?.technique)]
    .filter(Boolean).map(normName));
}

/** Technique feats only fit characters with that technique. Other feats always fit. */
function featFitsTechnique(actor, doc) {
  const own = doc?.flags?.jjk5e?.forTechniques ?? (doc?.flags?.jjk5e?.technique ? [doc.flags.jjk5e.technique] : null);
  if (!own?.length) return true;
  const techs = actorTechniques(actor);
  return own.some((n) => techs.has(normName(n)));
}

const choiceDocCache = new Map();
async function choiceDoc(uuid) {
  if (!choiceDocCache.has(uuid)) choiceDocCache.set(uuid, fromUuid(uuid).catch(() => null));
  return choiceDocCache.get(uuid);
}

/** Item choice steps (background "Innate Technique Feat", class choices): hide technique feats of other techniques. */
async function filterItemChoiceFlow(app, element) {
  const adv = app?.advancement;
  if (!adv || adv.type !== "ItemChoice") return;
  const actor = adv.actor;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  if (!root?.querySelectorAll) return;
  const rows = [...root.querySelectorAll("li.item[data-uuid]")];
  if (!rows.length) return;
  let hidden = 0; let techFeats = 0;
  for (const li of rows) {
    const doc = await choiceDoc(li.dataset.uuid);
    if (!doc) continue;
    const own = doc.flags?.jjk5e?.forTechniques;
    if (!own?.length) continue;
    techFeats++;
    const checked = li.querySelector("dnd5e-checkbox")?.checked || li.querySelector("input[type=hidden]");
    if (!checked && !featFitsTechnique(actor, doc)) { li.style.display = "none"; hidden++; }
  }
  root.querySelector(".jjk5e-choice-note")?.remove();
  if (!techFeats || !hidden) return;
  const note = document.createElement("p");
  note.className = "hint jjk5e-choice-note";
  note.textContent = actorTechniques(actor).size ? t("Create.OnlyTechnique", { n: techFeats - hidden })
    : t("Create.NoTechniqueYet");
  (root.querySelector(".items-section") ?? root.querySelector(".standard-form") ?? root).before(note);
}

/** Ability Score Improvement step: an explicit "improve abilities" or "take a feat" choice. */
async function asiOrFeatChooser(app, element) {
  const adv = app?.advancement;
  if (!adv || adv.type !== "AbilityScoreImprovement" || adv.item?.type !== "class") return;
  if (!adv.configuration?.points || Object.values(adv.configuration?.fixed ?? {}).some((v) => v)) return;
  if (adv.isEpicBoon) return;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app.element);
  const form = root?.querySelector?.(".standard-form");
  if (!form) return;
  root.querySelector(".jjk5e-asi-mode")?.remove();
  // Modern rules (dnd5e 4+): the flow has its own ASI / feat switch ("asi-selected"). Applying {type:"asi"}
  // without scores there clears the choice and hides the scores, so leave that flow alone.
  if (root.querySelector('[name="asi-selected"]') || form.querySelector(".feat-section .pill-lg")) {
    form.classList.remove("jjk-mode-asi", "jjk-mode-feat", "jjk-mode-none");
    return;
  }
  const type = adv.value?.type ?? null;
  const mode = type === "feat" ? "feat" : type === "asi" ? "asi" : (app._jjkMode ?? null);
  const bar = document.createElement("div");
  bar.className = "jjk5e-asi-mode";
  bar.innerHTML = `<p class="hint">${t("ASI.ChooseHint")}</p>
    <div class="jjk5e-asi-buttons">
      <button type="button" data-m="asi" class="${mode === "asi" ? "active" : ""}"><i class="fas fa-arrow-up-right-dots"></i> ${t("ASI.ModeASI")}</button>
      <button type="button" data-m="feat" class="${mode === "feat" ? "active" : ""}"><i class="fas fa-star"></i> ${t("ASI.ModeFeat")}</button>
    </div>`;
  form.prepend(bar);
  form.classList.toggle("jjk-mode-asi", mode === "asi");
  form.classList.toggle("jjk-mode-feat", mode === "feat");
  form.classList.toggle("jjk-mode-none", !mode);
  bar.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-m]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    app._jjkMode = b.dataset.m;
    try {
      if (b.dataset.m === "asi" && adv.value?.type !== "asi") await adv.apply(app.level, { type: "asi" });
      if (b.dataset.m === "feat" && adv.value?.type === "asi") await adv.reverse(app.level);
    } catch (err) { console.error(`${MODULE_ID} | asi mode`, err); }
    app.render();
  });
}

/* ---- Character creation: abilities → class (+ technique) → race → background ---- */

async function pickFromPack(packName, types, title, predicate = () => true) {
  const pack = jjkPack(packName);
  if (!pack) return null;
  const docs = (await pack.getDocuments()).filter((d) => types.includes(d.type) && predicate(d))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!docs.length) return null;
  const options = docs.map((d) => `<option value="${d.uuid}">${esc(d.name)}</option>`).join("");
  const uuid = await promptField(title, `<select name="pick" style="width:100%">${options}</select>`, "pick");
  return uuid ? docs.find((d) => d.uuid === uuid) : null;
}

/** Add a compendium item through dnd5e's advancement manager and wait until it finishes. */
async function addWithAdvancement(actor, doc) {
  if (!actor?.isOwner || !doc) return false;
  const data = game.items.fromCompendium ? game.items.fromCompendium(doc) : doc.toObject();
  const Manager = dnd5e?.applications?.advancement?.AdvancementManager;
  if (!Manager?.forNewItem) {
    if (Object.keys(data.system?.advancement ?? {}).length) { ui.notifications.warn(t("LevelUp.NoManager")); return false; }
    return (await actor.createEmbeddedDocuments("Item", [data])).length > 0;
  }
  const manager = Manager.forNewItem(actor, data);
  if (!manager.steps?.length) return (await actor.createEmbeddedDocuments("Item", [data])).length > 0;
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => { if (done) return; done = true; Hooks.off("dnd5e.advancementManagerComplete", onDone); resolve(ok); };
    const onDone = (m) => { if (m === manager) finish(true); };
    Hooks.on("dnd5e.advancementManagerComplete", onDone);
    const close = manager.close.bind(manager);
    manager.close = async (...args) => { const r = await close(...args); setTimeout(() => finish(false), 50); return r; };
    manager.render(true);
  });
}

/* Character creation sheet: every step in one window, done in any order, each with its state. */
const CREATOR_APPS = new Map();
const hasType = (actor, type) => actor.items.some((i) => i.type === type);
function creatorSteps(actor) {
  const hr = isHeavenlyOnly(actor) || actor.items.some((i) => i.type === "class" && i.system?.identifier === "heavenly-restriction");
  const pick = (pack, type, title) => async () => {
    if (!actor.isOwner || hasType(actor,type)) return false;
    const d = await pickFromPack(pack, [type], title);
    return d && !hasType(actor,type) ? addWithAdvancement(actor,d) : false;
  };
  const mindset = actor.items.some(i => i.flags?.jjk5e?.mindset);
  const pickMindset = async () => {
    if (!actor.isOwner || actor.items.some(i=>i.flags?.jjk5e?.mindset)) return false;
    const d = await pickFromPack("jjk5e-backgrounds", ["feat"], "Mindset", i=>!!i.flags?.jjk5e?.mindset);
    return d && !actor.items.some(i=>i.flags?.jjk5e?.mindset) ? addWithAdvancement(actor,d) : false;
  };
  return [
    { key: "archetype", icon: "fas fa-user-astronaut", optional: true, done: hasType(actor, "class"), locked: hasType(actor, "class"),
      run: () => applyArchetype(actor) },
    { key: "abilities", icon: "fas fa-dice-d20", done: !!(actor.getFlag(MODULE_ID, "pointBuyDone") || actor.getFlag(MODULE_ID, "creatorAbilitiesReviewed")),
      locked: !!(actor.getFlag(MODULE_ID, "pointBuyDone") || actor.getFlag(MODULE_ID, "creatorAbilitiesReviewed")),
      run: async () => {
        if (!actor.isOwner || actor.getFlag(MODULE_ID,"pointBuyDone") || actor.getFlag(MODULE_ID,"creatorAbilitiesReviewed")) return false;
        if (!["class","race","background"].some(type=>hasType(actor,type))) return pointBuy(actor);
        const es = game.i18n.lang.startsWith("es");
        const ok = await confirmDialog(t("Create.Steps.abilities"), es ?
          "<p>Este personaje ya tiene avances. Revisa sus atributos en la hoja nativa para no sobrescribir bonificaciones. ¿Confirmas los valores actuales?</p>" :
          "<p>This character already has advancement grants. Review ability scores on the native sheet to avoid overwriting bonuses. Confirm current values?</p>");
        if (!ok || !actor.isOwner) return false;
        await actor.setFlag(MODULE_ID,"creatorAbilitiesReviewed",true);
        return true;
      } },
    { key: "class", locked: hasType(actor,"class"), icon: "fas fa-user-graduate", done: hasType(actor, "class"), run: pick("jjk5e-classes", "class", t("Create.Class")) },
    { key: "technique", locked: !hasType(actor,"class"), icon: "fas fa-hand-sparkles", done: hr || !!actor.getFlag(MODULE_ID, "technique"), skip: hr, run: () => chooseTechnique(actor) },
    { key: "ceAbility", locked: !hasType(actor,"class"), icon: "fas fa-brain", done: hr || !!actor.getFlag(MODULE_ID, "ceAbility"), skip: hr, run: () => chooseCEAbility(actor) },
    { key: "race", locked: hasType(actor,"race"), icon: "fas fa-dna", done: hasType(actor, "race"), run: pick("jjk5e-races", "race", t("Create.Race")) },
    { key: "background", locked: hasType(actor,"background"), icon: "fas fa-scroll", done: hasType(actor, "background"), run: pick("jjk5e-backgrounds", "background", t("Create.Background")) },
    { key:"mindset", icon:"fas fa-brain", optional:true, done:mindset, locked:mindset, run:pickMindset },
    { key:"feat", icon:"fas fa-star", optional:true, done:false, locked:!game.user.isGM, run:async()=>{
      if(!game.user.isGM) return false;
      if(!await confirmDialog(t("Create.Feat"),`<p>${t("Create.FeatConfirm")}</p>`)) return false;
      return pickFeat(actor,t("Create.Feat"));
    } },
    { key: "levelTo", icon: "fas fa-stairs", optional: true, done: false, locked: !hasType(actor, "class"), run: () => levelToTarget(actor) },
    { key: "hotbar", icon: "fas fa-table-cells", optional: true, done: false, run: () => fillHotbar(actor) }
  ];
}
/** Final check before play: what the character has, with a link back to each step (Redo). */
function creatorSummary(actor) {
  const pool = findPool(actor);
  const tech = canonicalTechnique(actor.getFlag(MODULE_ID, "technique"));
  const names = (type) => actor.items.filter((i) => i.type === type).map((i) => esc(i.name)).join(", ") || "—";
  const skills = Object.entries(actor.system.skills ?? {}).filter(([, v]) => Number(v?.value) >= 1)
    .map(([k]) => esc(CONFIG.DND5E?.skills?.[k]?.label ?? k)).join(", ") || "—";
  const feats = actor.items.filter((i) => i.type === "feat" && !i.flags?.jjk5e?.cePool).length;
  const problems = reviewCharacter(reviewSnapshot(actor));
  return `<details class="jjk-summary" ${problems.length ? "" : "open"}><summary>${t("Tools.Summary")}</summary><dl>
    <dt>${t("Create.Steps.class")}</dt><dd>${names("class")} (${t("Tools.Level")} ${characterLevel(actor)})</dd>
    <dt>${t("Create.Steps.technique")}</dt><dd>${esc(tech || "—")}</dd>
    <dt>${t("Create.Steps.race")}</dt><dd>${names("race")}</dd><dt>${t("Create.Steps.background")}</dt><dd>${names("background")}</dd>
    <dt>${t("Tools.HP")}</dt><dd>${Number(actor.system.attributes?.hp?.max) || 0}</dd>
    <dt>${t("CE.Short")}</dt><dd>${pool ? poolMax(pool) : "—"}</dd>
    <dt>${t("Tools.Skills")}</dt><dd>${skills}</dd><dt>${t("Tools.Features")}</dt><dd>${feats}</dd></dl>
    ${problems.length ? reviewHTML(actor, problems) : ""}</details>`;
}

function creatorHTML(actor) {
  const steps = creatorSteps(actor);
  const req = steps.filter((st) => !st.optional && !st.skip);
  const done = req.filter((st) => st.done).length;
  const next = req.find((st) => !st.done);
  const ab = ABILITY_KEYS.map((k) => `<span class="jjk-chip on"><b>${k.toUpperCase()}</b> ${Number(actor.system.abilities?.[k]?.value) || 10}</span>`).join("");
  const rows = steps.map((st, i) => `<li class="jjk-step ${st.done ? "done" : ""} ${st.skip ? "skip" : ""} ${st === next ? "next" : ""}">
      <span class="jjk-step-n">${st.done ? '<i class="fas fa-check"></i>' : i + 1}</span>
      <div><strong>${esc(st.label ?? t(`Create.Steps.${st.key}`))}</strong>${st.optional ? ` <em>(${t("Create.Optional")})</em>` : ""}
        <small>${st.skip ? t("Create.Skip") : esc(st.hint ?? t(`Create.StepHint.${st.key}`))}</small></div>
      ${st.skip || st.locked ? "" : `<button type="button" data-action="step" data-step="${st.key}" class="${st === next ? "jjk-primary" : ""}">
        <i class="${st.icon}"></i> ${st.done && !st.optional ? t("Create.Redo") : t("Create.Do")}</button>`}</li>`).join("");
  return `<section class="jjk-panel jjk-creator">
    <header class="jjk-head"><img src="${ICONS}/seal-ju.svg" alt=""><div><div class="jjk-name">${esc(actor.name)}</div>
      <div class="jjk-sub">${t("Create.Progress", { done, total: req.length })}</div></div></header>
    <div class="jjk-bar" role="meter" aria-valuenow="${done}" aria-valuemax="${req.length}"><div class="fill" style="width:${Math.round((done / Math.max(1, req.length)) * 100)}%"></div></div>
    <ol class="jjk-steps">${rows}</ol>
    <div class="jjk-chips">${ab}</div>
    ${creatorSummary(actor)}
    <footer class="btns"><button type="button" data-action="review"><i class="fas fa-clipboard-check"></i> ${t("Tools.Review")}</button>${next ? `<button type="button" class="jjk-primary" data-action="next"><i class="fas fa-forward"></i> ${t("Create.Next")}: ${t(`Create.Steps.${next.key}`)}</button>`
      : `<p class="jjk-note">${t("Create.Done", { name: esc(actor.name) })}</p>`}</footer></section>`;
}

function makeCreatorClass() {
  const Base = foundry.applications.api.ApplicationV2;
  const run = async function (key) {
    if (this._busy) return;
    const st = creatorSteps(this.actor).find((x) => x.key === (key ?? creatorSteps(this.actor).find((y) => !y.optional && !y.skip && !y.done)?.key));
    if (!st || st.skip || st.locked || !this.actor?.isOwner) return;
    this._busy = true;
    try { await st.run(); } catch (err) { reportError(`create ${st.key}`, err); }
    finally { this._busy = false; if (this.rendered) this.render(); }
  };
  return class JJKCreator extends Base {
    // Always act on the live document: token actors are rebuilt when their token changes.
    get actor() { return liveActor(this._jjkActor); }
    set actor(a) { this._jjkActor = a; }
    static DEFAULT_OPTIONS = {
      classes: ["jjk5e-ui", "jjk5e-creator"], window: { icon: "fas fa-user-plus", resizable: true },
      position: { width: 520, height: "auto" },
      actions: {
        step: function (ev, el) { return run.call(this, el.dataset.step); },
        next: function () { return run.call(this, null); },
        review: function () { return reviewActor(this.actor); }
      }
    };
    get title() { return `${t("Create.Title")} — ${this.actor?.name ?? ""}`; }
    async _renderHTML() { return creatorHTML(this.actor); }
    _replaceHTML(result, content) { content.innerHTML = result; }
    _onClose(options) { CREATOR_APPS.delete(this.actor?.uuid); return super._onClose?.(options); }
  };
}
let JJKCreatorClass = null;
function refreshCreator(actor) { renderSoon(CREATOR_APPS.get(actor?.uuid)); }

async function createCharacterWizard(actor) {
  actor = requireActor(actor);
  if (!actor || actor.type !== "character") return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKCreatorClass ??= makeCreatorClass();
  let app = CREATOR_APPS.get(actor.uuid);
  if (!app) { app = new JJKCreatorClass({ id: `jjk5e-creator-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; CREATOR_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}
Hooks.on("updateActor", (actor) => refreshCreator(actor));
for (const h of ["createItem", "deleteItem"]) Hooks.on(h, (item) => refreshCreator(item.parent));

/* ---- Personal shikigami (Ten Shadows and other summons) ---- */

/** Summon activities of the actor whose summoned creature can be customised. */
function summonProfiles(actor) {
  const out = [];
  for (const item of actor.items) {
    const acts = item.system?.activities;
    for (const act of (acts?.contents ?? Object.values(acts ?? {}))) {
      if (act?.type !== "summon") continue;
      for (const prof of act.profiles ?? []) {
        if (!prof?.uuid) continue;
        const src = fromUuidSync?.(prof.uuid);
        out.push({ item, act, prof, src, personal: !!src?.flags?.jjk5e?.personalFor });
      }
    }
  }
  return out;
}

GM_EXTRA.customizeShikigami = async ({ actorUuid, itemId, activityId, profileId, userId }) => {
  const actor = await fromUuid(actorUuid);
  const item = actor?.items.get(itemId);
  const act = item?.system?.activities?.get?.(activityId) ?? item?.system?.activities?.[activityId];
  const prof = act?.profiles?.find((p) => p._id === profileId);
  const src = prof?.uuid ? await fromUuid(prof.uuid) : null;
  if (!src) return ui.notifications.warn(t("Summon.NotFound", { name: prof?.name ?? "?" }));
  let folder = game.folders.find((f) => f.type === "Actor" && f.name === SUMMON_FOLDER);
  if (!folder) folder = await docClass("Folder").create({ name: SUMMON_FOLDER, type: "Actor" });
  const data = src.toObject();
  delete data._id;
  data.name = `${src.name} (${actor.name})`;
  data.folder = folder.id;
  data.ownership = { default: 0, ...Object.fromEntries(Object.entries(actor.ownership ?? {}).filter(([k]) => k !== "default")) };
  if (userId) data.ownership[userId] = 3;
  foundry.utils.setProperty(data, "flags.jjk5e.worldCopy", false);
  foundry.utils.setProperty(data, "flags.jjk5e.personalFor", actor.uuid);
  foundry.utils.setProperty(data, "flags.jjk5e.baseActor", src.uuid);
  if (data.prototypeToken) data.prototypeToken.name = data.name;
  const copy = await docClass("Actor").create(data);
  const profiles = act.toObject ? act.toObject().profiles : foundry.utils.deepClone(act.profiles);
  for (const p of profiles) if (p._id === profileId) { p.uuid = copy.uuid; p.name = copy.name; }
  await item.update({ [`system.activities.${activityId}.profiles`]: profiles });
  ui.notifications.info(t("Shikigami.Created", { name: copy.name }));
  if (userId === game.user.id) copy.sheet?.render(true);
};

async function customizeShikigami(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  const list = summonProfiles(actor);
  if (!list.length) return ui.notifications.warn(t("Shikigami.None"));
  const options = list.map((e, i) => `<option value="${i}">${esc(e.src?.name ?? e.prof.name ?? "?")}${e.personal ? " ✎" : ""} — ${esc(e.item.name)}</option>`).join("");
  const pick = await promptField(t("Shikigami.Title"), `<p>${t("Shikigami.Hint")}</p><select name="s" style="width:100%">${options}</select>`, "s");
  if (pick === null || pick === undefined || pick === "") return;
  const e = list[Number(pick)];
  if (!e) return;
  if (e.personal) return e.src?.sheet?.render(true);
  return viaGM("customizeShikigami", { actorUuid: actor.uuid, itemId: e.item.id, activityId: e.act.id,
    profileId: e.prof._id, userId: game.user.id });
}

Hooks.once("init", () => {
  Hooks.on("renderItemChoiceFlow", (app, element) => { filterItemChoiceFlow(app, element).catch((err) => console.error(`${MODULE_ID} | choice filter`, err)); });
  Hooks.on("renderAbilityScoreImprovementFlow", (app, element) => { asiOrFeatChooser(app, element).catch((err) => console.error(`${MODULE_ID} | asi mode`, err)); });
  MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0,
    ["create", "fa-solid fa-user-plus", "SceneTools.Create", (a) => createCharacterWizard(a)],
    ["shikigami", "fa-solid fa-dog", "SceneTools.Shikigami", (a) => customizeShikigami(a)]);
});

Hooks.once("ready", () => {
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, { createCharacterWizard, customizeShikigami, featFitsTechnique,
    filterItemChoiceFlow, asiOrFeatChooser, actorTechniques });
});


/* -------------------------------------------- */
/*  1.21: Midi-QOL automation                    */
/* -------------------------------------------- */

/** Chat cards of Midi workflows whose damage was a Black Flash (the damage ignores resistance). */
const midiBlackFlashCards = new Set();

/** Save DC of the creature that applied an effect (for OverTime repeat saves baked into the compendium data). */
/**
 * Where an applied effect came from. Midi-QOL and older dnd5e fill `origin`; dnd5e 6 on Foundry 14 applies effects
 * from the chat card with `system.origin.{activity|item|actor}` and may leave `origin` empty.
 */
function effectOriginUuid(effect) {
  const o = effect?.system?.origin ?? {};
  return effect?.origin || o.activity || o.item || o.actor || null;
}

function originSaveDC(effect) {
  let origin = null;
  try { origin = effectOriginUuid(effect) ? fromUuidSync(effectOriginUuid(effect)) : null; } catch { origin = null; }
  const item=origin?.documentName==="Item"?origin:origin?.item;
  const actor = item?.actor ?? origin?.actor ?? (origin?.documentName === "Actor" ? origin : null);
  const dc = Number(actor?.system?.attributes?.spell?.dc) || Number(actor?.system?.attributes?.spelldc);
  if (dc && !item?.flags?.jjk5e) return dc;
  const prof = Number(actor?.system?.attributes?.prof) || 2;
  const mod = Number(actor?.system?.abilities?.[actor ? ceAbility(actor) : "wis"]?.mod) || 0;
  return 8 + prof + mod;
}

/** CE modifier of the effect's origin actor (JJKORIGINCEMOD placeholder, e.g. Cursed Buds drain). */
function originCEMod(effect) {
  let item = null;
  try { item = effectOriginUuid(effect) ? fromUuidSync(effectOriginUuid(effect)) : null; } catch { item = null; }
  const actor = item?.actor ?? (item?.documentName === "Actor" ? item : null);
  return Math.max(1, Number(actor?.system?.abilities?.[actor ? ceAbility(actor) : "wis"]?.mod) || 1);
}

function originLevel(effect) {
  let item = null;
  try { item = effectOriginUuid(effect) ? fromUuidSync(effectOriginUuid(effect)) : null; } catch { item = null; }
  const actor = item?.actor ?? (item?.documentName === "Actor" ? item : null);
  return Math.max(1, Number(actor?.system?.details?.level) || Number(actor?.system?.details?.cr) || 1);
}

/** Usage scaling (dnd5e @scaling: 1 + extra CE steps) of the last use of each item, for JJKSCALING in effects. */
const LAST_SCALING = new Map();
function originItem(effect) {
  let doc = null;
  try { doc = effectOriginUuid(effect) ? fromUuidSync(effectOriginUuid(effect)) : null; } catch { doc = null; }
  return doc?.documentName === "Item" ? doc : (doc?.item ?? null);
}
function originScaling(effect) {
  const item = originItem(effect);
  if (!item) return 1;
  return Number(LAST_SCALING.get(item.uuid) ?? item.getFlag?.(MODULE_ID, "lastScaling")) || 1;
}
function usesScalingToken(activity) {
  const ids = new Set((activity?.effects ?? []).map((e) => e._id ?? e.id ?? e.effect?.id));
  return (activity?.item?.effects ?? []).some((e) => ids.has(e.id)
    && effChanges(e).some((c) => String(c.value).includes("JJKSCALING")));
}
function recordScaling(activity, usageConfig) {
  const item = activity?.item;
  if (!item || !usesScalingToken(activity)) return;
  const scaling=Number(usageConfig?.scaling??0);
  if(!Number.isSafeInteger(scaling)||scaling<0) return;
  if(ceTransactional(activity)&&ceContext(activity,usageConfig)?.state!=="reservingNative") return;
  const value = 1 + scaling;
  LAST_SCALING.set(item.uuid, value);
  if (item.isOwner && item.getFlag(MODULE_ID, "lastScaling") !== value) item.setFlag(MODULE_ID, "lastScaling", value).catch(() => {});
}
/** Cursed Energy save for OverTime: the target's better Wisdom/Charisma save. */
function bestSaveAbility(effect, a, b) {
  const actor = effect?.parent?.documentName === "Actor" ? effect.parent : null;
  const val = (k) => { const sv = actor?.system?.abilities?.[k]?.save; return Number(typeof sv === "object" ? sv?.value : sv) || 0; };
  return val(b) > val(a) ? b : a;
}
function ceSaveAbility(effect) { return bestSaveAbility(effect, "wis", "cha"); }

const ORIGIN_TOKENS = /JJKORIGINDC|JJKORIGINCEMOD|JJKORIGINLEVEL|JJKSCALING|JJKCESAVE|JJKBEST_/;
function resolveOverTimeDC(effect, data) {
  // Only effects landing on an actor: an item's own effect templates must keep their placeholders.
  if (effect?.parent?.documentName !== "Actor") return;
  // Pure Energy Efficiency belongs to the Circuit's caster: carry it on Circuits placed on other creatures.
  if (effect.flags?.jjk5e?.circuit && !effect.flags.jjk5e.circuitPEE
      && originItem(effect)?.actor?.items?.some((i) => baseName(i) === "Pure Energy Efficiency")) {
    effect.updateSource({ "flags.jjk5e.circuitPEE": true });
  }
  const sub = (v) => v.replaceAll("JJKORIGINDC", String(originSaveDC(effect)))
    .replaceAll("JJKORIGINCEMOD", String(originCEMod(effect)))
    .replaceAll("JJKORIGINLEVEL", String(originLevel(effect)))
    .replaceAll("JJKSCALING", String(originScaling(effect)))
    .replaceAll("JJKCESAVE", ceSaveAbility(effect))
    .replace(/JJKBEST_([a-z]{3})_([a-z]{3})/g, (m, a, b) => bestSaveAbility(effect, a, b));
  const fix = (list) => (list ?? []).map((c) => (typeof c?.value === "string" && ORIGIN_TOKENS.test(c.value)
    ? { ...c, value: sub(c.value) } : c));
  const upd = {};
  if (effect.flags?.jjk5e?.durationCEModRounds) {
    // Lasts rounds equal to the caster's CE modifier (Irradiated Light).
    const caster = originItem(effect)?.actor;
    const rounds = Math.max(1, caster ? ceMod(caster) : 1);
    if (fxV14()) { upd["duration.value"] = rounds; upd["duration.units"] = "rounds"; }
    else upd["duration.rounds"] = rounds;
  }
  if (effect.flags?.jjk5e?.cosmicGenesisDuration) {
    const caster = originItem(effect)?.actor;
    const rounds = Math.max(2, caster ? 2 * ceMod(caster) : 2);
    if (fxV14()) {
      upd["duration.value"] = rounds;
      upd["duration.units"] = "rounds";
    } else upd["duration.rounds"] = rounds;
  }
  const top = data?.changes ?? effect?._source?.changes;
  if (top?.some?.((c) => ORIGIN_TOKENS.test(String(c?.value)))) upd.changes = fix(top);
  const sys = data?.system?.changes ?? effect?._source?.system?.changes;
  if (sys?.some?.((c) => ORIGIN_TOKENS.test(String(c?.value)))) upd["system.changes"] = fix(sys);
  if (Object.keys(upd).length) effect.updateSource(upd);
}

function registerMidiAutomation() {
  if (!midiActive()) return;
  // Black Flash: check after Midi's attack roll, before its damage roll (Midi awaits these hooks).
  Hooks.on("midi-qol.AttackRollComplete", async (workflow) => {
    try {
      if(!midiCEGuard(workflow)) return;
      const roll = workflow?.attackRoll;
      if (!roll || typeof roll!=="object" || CE_MIDI_ATTACKS.has(roll)) return;
      CE_MIDI_ATTACKS.add(roll);
      if (workflow.isCritical && !roll.isCritical) {
        await onAttackRoll(Object.assign(Object.create(Object.getPrototypeOf(roll)), roll, { isCritical: true }), workflow.activity);
      } else await onAttackRoll(roll, workflow.activity);
    } catch (err) { console.error(`${MODULE_ID} | midi black flash`, err); }
  });
  Hooks.on("midi-qol.DamageRollComplete", (workflow) => {
    const rolls = workflow?.damageRolls ?? [];
    if (rolls.some((r) => r.options?.jjkBlackFlash) && workflow.itemCardUuid) {
      midiBlackFlashCards.add(workflow.itemCardUuid);
      setTimeout(() => midiBlackFlashCards.delete(workflow.itemCardUuid), 120000);
    }
  });
}

Hooks.once("init", () => {
  Hooks.on("preCreateActiveEffect", (effect, data) => { try { resolveOverTimeDC(effect, data); } catch (err) { console.error(`${MODULE_ID} | overtime dc`, err); } });
  Hooks.on("dnd5e.preActivityConsumption", (activity, usageConfig) => { try { recordScaling(activity, usageConfig); } catch (err) { console.error(`${MODULE_ID} | scaling`, err); } });
});
Hooks.once("ready", () => {
  registerMidiAutomation();
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, { originSaveDC, resolveOverTimeDC, registerMidiAutomation });
});


/* -------------------------------------------- */
/*  1.22: Recommended modules (all optional)     */
/*  Token Magic FX, FXMaster, Visual Active      */
/*  Effects, Automated Animations                */
/* -------------------------------------------- */

const modActive = (id) => !!game.modules?.get?.(id)?.active;

/* ---- FXMaster: scene tint while a domain is open (GM side) ---- */

// One tint per scene, under a fixed FXMaster API id, while at least one domain with a zone is open there.
// The id survives reloads, so closing a domain (or the ready sweep) always finds and removes it.
const FXM_DOMAIN_ID = "apiMacro_jjk5eDomain_f";
const FXM_DOMAIN_COLOR = "#4b1d6e";
// A light mood shift, never a dark plate: no colour multiply (that turned dark maps into a black rectangle).
const FXM_DOMAIN_FILTER = { type: "color",
  options: { color: { value: FXM_DOMAIN_COLOR, apply: false }, saturation: 0.75, contrast: 1.08, brightness: 0.97 } };
/** Our tint ids on a scene: the fixed id, plus random ids left by 1.9x saves (same colour filter). */
function domainFXIds(scene) {
  const filters = scene?.getFlag?.("fxmaster", "filters") ?? {};
  return Object.entries(filters).filter(([id, f]) => id === FXM_DOMAIN_ID
    || (f?.type === "color" && String(f?.options?.color?.value ?? "").toLowerCase() === FXM_DOMAIN_COLOR)).map(([id]) => id);
}
/** Actors with an open domain that has a zone on this scene, except the one being closed. */
function openDomainsOn(scene, exceptUuid = null) {
  const actors = [...(game.actors?.contents ?? []), ...[...(scene?.tokens ?? [])].map((tk) => tk.actor)];
  return [...new Map(actors.filter((a) => a?.uuid && a.uuid !== exceptUuid).map((a) => [a.uuid, a])).values()]
    .filter((a) => { const s = getDomain(a); return s?.open && s.sceneId === scene?.id && s.zone; });
}
async function domainSceneFX(scene, on, exceptUuid = null) {
  const api = globalThis.FXMASTER?.api?.effects;
  if (!scene || !modActive("fxmaster") || !api) return;
  try {
    const ids = domainFXIds(scene);
    if (on) {
      if (!setting("fxDomains") || ids.length) return;
      await api.play({ scene, filters: [{ ...foundry.utils.deepClone(FXM_DOMAIN_FILTER), id: FXM_DOMAIN_ID }] });
    } else if (ids.length && !openDomainsOn(scene, exceptUuid).length) {
      if (typeof api.filters?.stop === "function") await api.filters.stop(ids, { scene });
      else await api.stop({ scene, filters: ids });
    }
  } catch (err) { console.warn(`${MODULE_ID} | FXMaster domain filter`, err); }
}

/* ---- Token Magic FX: token auras for the Zone and an open domain ---- */

const TMFX_AURAS = {
  zone: { filterType: "glow", filterId: "jjk5e-zone", outerStrength: 5, innerStrength: 0, color: 0x220000, quality: 0.5, padding: 10,
    animated: { color: { active: true, loopDuration: 1200, animType: "colorOscillation", val1: 0x000000, val2: 0xd00000 } } },
  domain: { filterType: "glow", filterId: "jjk5e-domain", outerStrength: 7, innerStrength: 1, color: 0x4b1d6e, quality: 0.5, padding: 12,
    animated: { color: { active: true, loopDuration: 3000, animType: "colorOscillation", val1: 0x2a0a40, val2: 0xa76fd6 } } }
};

function auraKind(effect) {
  const f = effect?.flags?.jjk5e ?? {};
  if (f.kind === "zone") return "zone";
  if (f.kind === "domain" || f.domainOpen) return "domain";
  return null;
}

async function syncTokenAuras(actor) {
  if (!modActive("tokenmagic") || !globalThis.TokenMagic || !setting("tmfxAuras") || !actor?.isOwner) return;
  const active = new Set(actor.effects.filter((e) => !e.disabled).map(auraKind).filter(Boolean));
  for (const token of actor.getActiveTokens?.() ?? []) {
    for (const [kind, params] of Object.entries(TMFX_AURAS)) {
      try {
        const has = globalThis.TokenMagic.hasFilterId?.(token, params.filterId);
        if (active.has(kind) && !has) await globalThis.TokenMagic.addUpdateFilters(token, [foundry.utils.deepClone(params)]);
        if (!active.has(kind) && has) await globalThis.TokenMagic.deleteFilters(token, params.filterId);
      } catch (err) { console.warn(`${MODULE_ID} | Token Magic FX`, err); }
    }
  }
}

/* ---- Visual Active Effects: buttons on JJK effects ---- */

function vaeButtons(effect, buttons) {
  const actor = effect?.parent;
  if (!actor || actor.documentName !== "Actor" || !actor.isOwner || !Array.isArray(buttons)) return;
  const f = effect.flags?.jjk5e ?? {};
  if (f.kind === "domain" || f.domainOpen) {
    buttons.push({ label: t("Domain.Close"), callback: () => closeDomainOf(actor) });
    buttons.push({ label: t("Domain.HUD"), callback: () => openDomainHUD(actor) });
  }
  if (f.vow) buttons.push({ label: t("Vow.Title"), callback: () => openVows(actor) });
  if (f.kind === "burnout" || f.burnout) buttons.push({ label: t("SceneTools.ShortRest"), callback: () => shortRestCE(actor) });
  if (f.kind === "reduced") buttons.push({ label: t("Output.ResetReduced"), callback: () => setReducedOutput(actor, 0) });
}

Hooks.once("init", () => {
  const reg = (key, def) => game.settings.register(MODULE_ID, key, {
    name: `JJK5E.Settings.${key}.Name`, hint: `JJK5E.Settings.${key}.Hint`, scope: "world", config: true, type: Boolean, default: def });
  reg("tmfxAuras", true);
  reg("fxDomains", true);
  const auraHook = (effect, data, userId) => {
    if (userId !== game.user.id || !auraKind(effect) || effect.parent?.documentName !== "Actor") return;
    syncTokenAuras(effect.parent);
  };
  Hooks.on("createActiveEffect", (e, o, u) => auraHook(e, o, u));
  Hooks.on("updateActiveEffect", (e, c, o, u) => auraHook(e, c, u));
  Hooks.on("deleteActiveEffect", (e, o, u) => auraHook(e, o, u));
  Hooks.on("createToken", (doc, o, userId) => { if (userId === game.user.id && doc.actor) setTimeout(() => syncTokenAuras(doc.actor), 200); });
  Hooks.on("dnd5e.preSummonToken", (activity, _profile, config) => {
    const { actor, actorUpdates, tokenUpdates } = config ?? {};
    if (actorUpdates && tokenUpdates && scaleVengefulSpirit(actorUpdates, actor, activity?.actor ?? activity?.item?.actor)) {
      tokenUpdates.actorLink = false;
    }
  });
  Hooks.on("dnd5e.preSummonToken", (activity, _profile, config) => prepareMaximumSummon(activity, config));
  // Summons that use their summoner's cursed energy modifier (Vengeful Spirit's beam): the GM records it on the token.
  Hooks.on("createToken", async (doc) => {
    const actor = doc.actor;
    if (!isActiveGM() || !actor || actor.flags?.jjk5e?.summonerCEMod === undefined) return;
    let summoner = null;
    // dnd5e 5/6 writes flags.dnd5e.summon.origin (the summoning ITEM's uuid) on the summoned actor (delta for unlinked tokens).
    const origin = actor.flags?.dnd5e?.summon?.origin ?? doc.flags?.dnd5e?.summon?.origin;
    if (origin) { const src = await fromUuid(origin).catch(() => null); summoner = src?.actor ?? src?.item?.actor ?? (src?.documentName === "Actor" ? src : null); }
    if (!summoner && doc.flags?.jjk5e?.summonedBy) summoner = await fromUuid(doc.flags.jjk5e.summonedBy).catch(() => null);
    if (summoner?.documentName !== "Actor") return;
    const mod = ceMod(summoner);
    if (Number(actor.flags?.jjk5e?.summonerCEMod) !== mod) {
      await actor.setFlag(MODULE_ID, "summonerCEMod", mod).catch((err) => reportError("summoner CE", err));
    }
  });
  Hooks.on("visual-active-effects.createEffectButtons", (effect, buttons) => { try { vaeButtons(effect, buttons); } catch (err) { console.warn(`${MODULE_ID} | VAE`, err); } });
});

Hooks.once("ready", () => {
  Object.assign(game.modules.get(MODULE_ID).api ?? {}, { syncTokenAuras, domainSceneFX, aaHandles, vaeButtons });
});

/* ---- 1.22.2: Innate Technique spells never use spell slots ---------------------------------------------- */
/* dnd5e treats any spell activity that can scale as needing a spell slot: the usage dialog then offered the
   caster's spell slots (none for JJK classes) instead of the "extra CE" scaling field, so "1+ CE" techniques could
   not spend more CE. Technique spells scale with Cursed Energy, not slots. */
Hooks.once("setup", () => {
  try {
    const proto = globalThis.dnd5e?.dataModels?.activity?.BaseActivityData?.prototype;
    const desc = proto && Object.getOwnPropertyDescriptor(proto, "requiresSpellSlot");
    if (!desc?.get || desc.get._jjk5e) return;
    const original = desc.get;
    const patched = function () {
      if (this.item?.type === "spell" && this.item.system?.method === "technique") return false;
      return original.call(this);
    };
    patched._jjk5e = true;
    Object.defineProperty(proto, "requiresSpellSlot", { ...desc, get: patched });
  } catch (err) { console.error(`${MODULE_ID} | technique spell slots`, err); }
});

/* ============================================================================================ */
/*  v1.68 — Optional Rules of the manual, RCT awakening, Class Specific Understandings           */
/* ============================================================================================ */

/** [key, default, choices?]. Every rule is off until the GM enables it in "Optional rules". */
const OPT_RULES = [
  ["totalityAlt", false], ["lessBlood", "1", ["1", "0.5", "0.25"]], ["bloodConversion", false], ["mythicalAccuracy", false],
  ["advantageStacking", false], ["crunchyCrits", false], ["criticalSaves", false], ["callingShots", false],
  ["fightForLife", false], ["takeTheHit", false], ["weaponClash", false], ["flanking", "off", ["off", "adv", "plus2"]],
  ["techniqueless", false], ["repetitiveAbilities", false], ["featImprovement", false], ["pureBarrier", false],
  ["executionEvasion", false], ["soulChecks", false], ["outputBurnout", false], ["increasedAffinity", false],
  ["sixEyesDependency", false], ["increasedHP", false], ["toughTrials", false], ["additionalActions", false],
  ["classUnderstanding", false], ["moneyRules", false], ["yearlyProgression", false], ["findCurse", false],
  ["cursedUponDeath", false], ["objectSoul", false]
];

function opt(key) {
  const def = OPT_RULES.find((r) => r[0] === key);
  let store = {};
  try { store = game.settings.get(MODULE_ID, "optionalRules") ?? {}; } catch { /* not registered yet */ }
  return store?.[key] ?? def?.[1];
}
const optOn = (key) => { const v = opt(key); return v === true || (typeof v === "string" && !["off", "1", ""].includes(v)); };

function makeOptMenuClass() {
  const Base = foundry.applications.api.ApplicationV2;
  return class JJKOptionalRules extends Base {
    static DEFAULT_OPTIONS = {
      id: "jjk5e-optional-rules", classes: ["jjk5e-ui", "jjk5e-dialog", "jjk5e-optrules"],
      window: { icon: "fas fa-scroll", resizable: true, title: "JJK5E.Opt.Title" }, position: { width: 620, height: 680 },
      actions: {
        save: async function () { await saveOptionalRules(this.element); this.close(); },
        midi: function () { return midiAutomate(); },
        all: function (ev, el) { for (const c of this.element?.querySelectorAll?.("input[type=checkbox]") ?? []) c.checked = el.dataset.v === "1"; }
      }
    };
    async _renderHTML() { return optionalRulesHTML(); }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}

function optionalRulesHTML() {
  const rows = OPT_RULES.map(([key, def, choices]) => {
    const v = opt(key);
    const ctl = choices
      ? `<select name="${key}">${choices.map((c) => `<option value="${c}" ${String(v) === c ? "selected" : ""}>${t(`Opt.${key}.C${c.replace(".", "")}`)}</option>`).join("")}</select>`
      : `<input type="checkbox" name="${key}" ${v ? "checked" : ""}>`;
    return `<label class="jjk-opt"><span><strong>${t(`Opt.${key}.Name`)}</strong>
      <small>${t(`Opt.${key}.Hint`)}</small></span><span class="jjk-opt-ctl">${ctl}</span></label>`;
  }).join("");
  return `<section class="jjk-panel jjk-optrules"><p class="jjk-note">${t("Opt.Intro")}</p>
    <div class="btns"><button type="button" data-action="midi"><i class="fas fa-wand-magic-sparkles"></i> ${t("Midi.Title")}</button>
      <button type="button" data-action="all" data-v="1">${t("Opt.All")}</button>
      <button type="button" data-action="all" data-v="0">${t("Opt.None")}</button></div>
    <div class="jjk-opt-list">${rows}</div>
    <footer class="btns"><button type="button" class="jjk-primary" data-action="save"><i class="fas fa-save"></i> ${t("Opt.Save")}</button></footer></section>`;
}

async function saveOptionalRules(root) {
  if (!game.user.isGM) return;
  const out = {};
  for (const [key, , choices] of OPT_RULES) {
    const el = root?.querySelector?.(`[name="${key}"]`);
    if (!el) continue;
    out[key] = choices ? el.value : !!el.checked;
  }
  await game.settings.set(MODULE_ID, "optionalRules", out);
  ui.notifications.info(t("Opt.Saved"));
  if (out.flanking && out.flanking !== "off" && midiFlanking()) ui.notifications.warn(t("Opt.MidiFlanking"));
  for (const a of game.actors ?? []) refreshPanels(a);
}

let JJKOptMenuClass = null;
function openOptionalRules() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  JJKOptMenuClass ??= makeOptMenuClass();
  const open = [...(foundry.applications?.instances?.values?.() ?? [])].find((app) => app instanceof JJKOptMenuClass);
  return (open ?? new JJKOptMenuClass()).render({ force: true });
}

const optTarget = () => [...(game.user?.targets ?? [])][0]?.actor ?? null;
const sceneOf = (actor) => actor?.token?.parent ?? globalThis.canvas?.scene ?? null;
const hasItem = (actor, re) => !!actor?.items?.some?.((i) => re.test(baseName(i)));
const findItemByName = (actor, name) => actor?.items?.find?.((i) => baseName(i) === name);

/** Index entry lookup by English name (works with translated world copies). */
async function packDocByName(packName, name) {
  const pack = jjkPack(packName);
  if (!pack?.getIndex) return null;
  const index = await pack.getIndex({ fields: ["flags.jjk5e.originalName"] });
  const entry = [...(index ?? [])].find((e) => (e.flags?.jjk5e?.originalName ?? e.name) === name);
  return entry ? pack.getDocument(entry._id) : null;
}
async function grantByName(actor, packName, name) {
  if (findItemByName(actor, name)) return null;
  const doc = await packDocByName(packName, name);
  if (!doc) return null;
  const data = game.items?.fromCompendium ? game.items.fromCompendium(doc) : doc.toObject();
  return (await actor.createEmbeddedDocuments("Item", [data]))?.[0] ?? null;
}

/* ---- CE costs: Pure Barrier, Six Eyes Dependency, Enhanced Creativity ---- */

function optionalCost(activity, base, actor, { ignoreNext = false } = {}) {
  if (!actor || !(base > 0)) return base;
  const item = activity?.item;
  const name = baseName(item);
  // The compendium feat is "Basic Curtain" (older worlds may have a "Curtain").
  if (optOn("pureBarrier") && ["Curtain", "Basic Curtain"].includes(name) && actor.getFlag?.(MODULE_ID, "pureBarrierPermit")
    && sceneOf(actor)?.getFlag?.(MODULE_ID, "pureBarrier")) return 1;
  if (optOn("sixEyesDependency") && !hasItem(actor, /^Six Eyes/)) {
    if (/Hollow Purple/i.test(`${name} ${activity?.name ?? ""}`)) base += 5;
    else if (item?.flags?.jjk5e?.technique === "Limitless") {
      if (name === "Infinity") base = Math.max(base, 3);
      else if (["Lapse Blue", "Reversal Red", "Teleportation", "Offensive Infinity"].includes(name)) base *= 2;
    }
  }
  if (!ignoreNext && item?.flags?.jjk5e?.technique && actor.getFlag?.(MODULE_ID, "costMinusNext")) base = Math.max(1, base - 1);
  return base;
}

/* ---- RCT awakening ---- */

const hasRCT = (actor) => hasItem(actor, /^Reverse Cursed Technique( \(Healing Pool\))?$/i);

/** Awaken the Reverse Cursed Technique: grant its features and 1 Breakthrough (Awakened Understanding). */
const isCursedSpiritPC = (actor) => !!actor?.items?.some((i) => i.type === "race" && /^Cursed Spirit \(/i.test(baseName(i)));

async function syncReverseEnergyPact(actor) {
  if (!actor?.isOwner || !hasReverseEnergyPact(actor) || isCursedSpiritPC(actor)) return false;
  const classFeatures = ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)"];
  const feats = ["Cursed Technique Reversal", "Reverse Cursed Technique Output"];
  for (const name of classFeatures) await grantByName(actor, "jjk5e-class-features", name);
  for (const name of feats) await grantByName(actor, "jjk5e-feats", name);
  if (hasCompleteRCT(actor)) await syncReversals(actor);
  return hasCompleteRCT(actor);
}

function hasCompleteRCT(actor) {
  return !!findItemByName(actor, "Reverse Cursed Technique") && !!findItemByName(actor, "Reverse Cursed Technique (Healing Pool)");
}

async function unlockRCT(actor, reason = "") {
  actor = requireActor(actor);
  if (!actor?.isOwner) return false;
  if (hasCompleteRCT(actor) || actor.getFlag(MODULE_ID, "rctUnlocked")) {
    ui.notifications.info(t("RCT.Already", { name: actor.name }));
    return false;
  }
  // Cursed Physiology: positive energy is poison to a Cursed Spirit; it gains Profane Points instead of RCT.
  if (isCursedSpiritPC(actor)) {
    if (actor.getFlag(MODULE_ID, "cursedPhysiology")) { ui.notifications.info(t("RCT.Already", { name: actor.name })); return false; }
    await actor.setFlag(MODULE_ID, "cursedPhysiology", true);
    await chat(actor, `<p><i class="fas fa-skull"></i> <strong>${t("RCT.Physiology", { name: esc(actor.name), points: characterLevel(actor) })}</strong>${reason ? ` <em>(${esc(reason)})</em>` : ""}</p>`);
    await addBreakthrough(actor, 1, t("Breakthrough.RCT"), { kind: "physiology", eventId: `physiology:${actor.id}` });
    return true;
  }
  for (const n of ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)"]) {
    await grantByName(actor, "jjk5e-class-features", n);
    if(!findItemByName(actor,n))return false;
  }
  await actor.setFlag(MODULE_ID, "rctUnlocked", true);
  await chat(actor, `<p><i class="fas fa-heart-pulse"></i> <strong>${t("RCT.Unlocked", { name: esc(actor.name) })}</strong>`
    + `${reason ? ` <em>(${esc(reason)})</em>` : ""}</p><p>${t("RCT.UnlockedHint")}</p>`);
  // One awakening per actor, ever: the fixed event id keeps a second unlock (or a reload) from counting twice.
  await addBreakthrough(actor, 1, t("Breakthrough.RCT"), { kind: "rct", eventId: `rct:${actor.id}` });
  return true;
}

/** GM card: a near-death moment where the GM can bestow RCT or let the player roll for it. */
async function rctMoment(actor, why) {
  if (!isActiveGM() || hasCompleteRCT(actor) || actor.getFlag(MODULE_ID, "rctUnlocked") || actor.getFlag(MODULE_ID, "cursedPhysiology")) return;
  const gms = game.users.filter((u) => u.isGM).map((u) => u.id);
  await docClass("ChatMessage").create({ whisper: gms, speaker: { alias: "JJK 5e" },
    content: `<p><i class="fas fa-heart-pulse"></i> ${t("RCT.Moment", { name: esc(actor.name), why: esc(why) })}</p>
      <div class="jjk-card-btns"><button type="button" data-jjk5e-rct="${esc(actor.uuid)}" data-mode="grant">${t("RCT.Grant")}</button>
      <button type="button" data-jjk5e-rct="${esc(actor.uuid)}" data-mode="allow">${t("RCT.Allow")}</button>
      <button type="button" data-jjk5e-rct="${esc(actor.uuid)}" data-mode="roll">${t("RCT.Roll")}</button>
      <button type="button" data-jjk5e-rct="${esc(actor.uuid)}" data-mode="decline" data-why="${esc(why)}">${t("RCT.Decline")}</button></div>` });
}

const rctAdvantage = (actor) => optOn("bloodConversion") && hasItem(actor, /^Blood Production$/);

/* ---- Burnout → Reduced Output, death saves, near-death ---- */

const isBurnoutFx = (e) => !!(e?.flags?.jjk5e?.kind === "burnout" || e?.flags?.jjk5e?.burnout);

async function fightForLife(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner || !optOn("fightForLife")) return false;
  if ((Number(actor.system.attributes?.hp?.value) || 0) > 0) return ui.notifications.warn(t("Opt.Fight.NotDying"));
  const used = Number(actor.getFlag(MODULE_ID, "fightExhaustion")) || 0;
  if (used >= 5) return ui.notifications.warn(t("Opt.Fight.Max"));
  const cur = Number(actor.system.attributes?.exhaustion) || 0;
  if(cur>=6)return false;
  await actor.update({ "system.attributes.exhaustion": cur + 1 });
  await actor.setFlag(MODULE_ID, "fightExhaustion", used + 1);
  await chat(actor, `<p><strong>${t("Opt.fightForLife.Name")}</strong>: ${t("Opt.Fight.Done", { name: esc(actor.name), n: used + 1 })}</p>`);
  if (typeof actor.rollDeathSave === "function") return actor.rollDeathSave({ advantage: true });
}

/* ---- Damage modifiers (Critical Saves, Take the Hit, Clash) ---- */

const SAVE_NATURALS = new Map();
/** Server time when available, so two clients agree on the 60-second window. */
const nowMs = () => Number(game.time?.serverTime) || Date.now();
function naturalD20(roll) {
  const r = Array.isArray(roll) ? roll[0] : roll;
  const die = r?.d20 ?? r?.dice?.find?.((d) => d.faces === 20);
  const n = Number(die?.total);
  return Number.isFinite(n) ? n : null;
}
function recordSaveNatural(actor, roll) {
  if (!optOn("criticalSaves") || !actor?.uuid) return;
  const nat = naturalD20(roll);
  const hit = nat === 1 || nat === 20 ? { nat, at: nowMs() } : null;
  if (hit) SAVE_NATURALS.set(actor.uuid, hit); else SAVE_NATURALS.delete(actor.uuid);
  // The damage is often applied on another client (the GM's): keep it on the actor too.
  if (actor.isOwner && (hit || actor.getFlag?.(MODULE_ID, "critSave"))) {
    (hit ? actor.setFlag(MODULE_ID, "critSave", hit) : actor.unsetFlag(MODULE_ID, "critSave"))?.catch?.(() => {});
  }
}
const saveNatural = (actor) => SAVE_NATURALS.get(actor.uuid) ?? actor.getFlag?.(MODULE_ID, "critSave") ?? null;

/** Midi-QOL's own Flanking rule: when it is on, the JJK one stays out of the way (no double bonus). */
function midiFlanking() {
  try {
    const cs = globalThis.MidiQOL?.configSettings?.() ?? game.settings.get("midi-qol", "ConfigSettings");
    const v = cs?.optionalRules?.checkFlanking ?? cs?.checkFlanking;
    return !!v && v !== "off";
  } catch { return false; }
}

/** dnd5e.preCalculateDamage: every damage application (Midi or the chat card) passes here. */
function optionalDamage(actor, damages, options) {
  if (!actor || !Array.isArray(damages) || options?.only === "healing" || options?.originatingMessage?.system?.isHealing) return;
  const harmful = damages.filter((d) => !["healing", "temphp"].includes(d.type) && Number(d.value) > 0);
  if (!harmful.length) return;
  const notes = [];
  const sv = saveNatural(actor);
  if (sv && optOn("criticalSaves") && nowMs() - sv.at < 60000) {
    for (const d of harmful) d.value = sv.nat === 20 ? 0 : Number(d.value) * 2;
    notes.push(t(sv.nat === 20 ? "Opt.CritSave.Twenty" : "Opt.CritSave.One"));
  }
  const take = kindEffect(actor, "takeHit");
  if (take) {
    for (const d of harmful) d.value = Number(d.value) * 2;
    notes.push(t("Opt.TakeHit.Doubled"));
  }
  const clash = kindEffect(actor, "weaponClash");
  if (clash) {
    let pool = Number(clash.flags?.jjk5e?.clashTotal) || 0;
    const psychicOK = !!clash.flags?.jjk5e?.psychic;
    for (const d of harmful) {
      if (d.type === "psychic" && !psychicOK) continue;
      const cut = Math.min(pool, Number(d.value));
      d.value = Number(d.value) - cut; pool -= cut;
    }
    notes.push(t("Opt.Clash.Reduced", { n: (Number(clash.flags?.jjk5e?.clashTotal) || 0) - pool }));
    if (pool > 0) notes.push(t("Opt.Clash.Overflow", { n: pool }));
  }
  // Damage previews (chat damage tray, Midi cards) also pass here: nothing is used up until the damage is applied.
  if (notes.length) DAMAGE_PENDING.set(actor.uuid, notes); else DAMAGE_PENDING.delete(actor.uuid);
}

const DAMAGE_PENDING = new Map();
/** The damage was really applied: use up Critical Saves / Take the Hit / Clash and report them once. */
async function consumeOptionalDamage(actor) {
  const notes = DAMAGE_PENDING.get(actor?.uuid);
  if (!notes) return;
  DAMAGE_PENDING.delete(actor.uuid);
  SAVE_NATURALS.delete(actor.uuid);
  if (!actor.isOwner) return;
  if (actor.getFlag(MODULE_ID, "critSave")) await actor.unsetFlag(MODULE_ID, "critSave");
  for (const kind of ["takeHit", "weaponClash"]) { const e = kindEffect(actor, kind); if (e) await safeDelete(e); }
  await chat(actor, `<p><strong>${esc(actor.name)}</strong>: ${notes.map(esc).join(" · ")}</p>`);
}

async function takeTheHit(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  await setKindEffect(actor, "takeHit", { name: t("Opt.takeTheHit.Name"), img: `${ICONS}/limb.svg`, duration: { rounds: 1 },
    description: `<p>${t("Opt.TakeHit.Effect")}</p>` });
  const ally = optTarget();
  await chat(actor, `<p><strong>${t("Opt.takeTheHit.Name")}</strong>: ${t("Opt.TakeHit.Done", { name: esc(actor.name), ally: esc(ally?.name ?? "—") })}</p>`);
}

function meleeWeapon(actor) {
  const weapons = [...(actor?.items ?? [])].filter((i) => i.type === "weapon");
  const melee = (i) => /M$/.test(i.system?.type?.value ?? "") || [...(i.system?.activities ?? [])].some?.((a) => a?.attack?.type?.value === "melee");
  return weapons.find((i) => i.system?.equipped && melee(i)) ?? weapons.find(melee) ?? null;
}

async function weaponClash(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  const used = Number(actor.getFlag(MODULE_ID, "clashUsed")) || 0;
  const max = Number(actor.system.attributes?.prof) || 2;
  if (used >= max) return ui.notifications.warn(t("Opt.Clash.NoUses", { max }));
  const weapon = meleeWeapon(actor);
  if (!weapon) return ui.notifications.warn(t("Opt.Clash.NoWeapon"));
  let total = 0;
  const acts = (i) => { const a = i?.system?.activities; return a?.values ? [...a.values()] : Object.values(a ?? {}); };
  const atk = acts(weapon).find((a) => a.type === "attack");
  try {
    const rolls = atk?.rollDamage ? await atk.rollDamage({}, { configure: false }, { create: true }) : null;
    total = (Array.isArray(rolls) ? rolls : [rolls]).reduce((s, r) => s + (Number(r?.total) || 0), 0);
  } catch (err) { console.warn(`${MODULE_ID} | clash damage`, err); }
  if (!total) {
    const base = weapon.system?.damage?.base;
    const formula = base?.formula || (base?.number && base?.denomination ? `${base.number}d${base.denomination}` : "1d6");
    const roll = await new Roll(`${formula} + @mod`, { mod: Number(actor.system.abilities?.str?.mod) || 0 }).evaluate();
    await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: `${t("Opt.weaponClash.Name")} — ${esc(weapon.name)}` });
    total = roll.total;
  }
  const psychic = [...actor.items].some((i) => acts(i).some((a) => (a.damage?.parts ?? []).some((p) => [...(p.types ?? [])].includes("psychic"))));
  await actor.setFlag(MODULE_ID, "clashUsed", used + 1);
  await setKindEffect(actor, "weaponClash", { name: `${t("Opt.weaponClash.Name")} (−${total})`, img: `${ICONS}/burnout.svg`,
    duration: { rounds: 1 }, description: `<p>${t("Opt.Clash.Effect", { n: total })}</p>`,
    flags: { jjk5e: { clashTotal: total, psychic } } });
  await chat(actor, `<p><strong>${t("Opt.weaponClash.Name")}</strong>: ${t("Opt.Clash.Done", { n: total, left: max - used - 1 })}</p>`);
}

/* ---- Attack and damage roll changes ---- */

function incapacitated(actor) {
  const st = actor?.statuses ?? new Set();
  return ["incapacitated", "unconscious", "paralyzed", "stunned", "petrified", "dead"].some((s) => st.has?.(s))
    || (Number(actor?.system?.attributes?.hp?.value) || 0) <= 0;
}

/** Flanking: an ally (not incapacitated) within 5 ft of the target on the opposite side. */
function isFlanking(actor) {
  const me = actor?.getActiveTokens?.()?.[0];
  const targets = [...(game.user?.targets ?? [])];
  if (!me || targets.length !== 1 || !globalThis.canvas?.tokens) return false;
  const target = targets[0];
  if (!(tokenDistance(me, target) <= 5)) return false;
  const c = (tk) => tk.center ?? { x: tk.x, y: tk.y };
  const v = (a) => ({ x: c(a).x - c(target).x, y: c(a).y - c(target).y });
  const a = v(me);
  return (canvas?.tokens?.placeables ?? []).some((o) => {
    if (o === me || o === target || !o.actor || o.document?.disposition !== me.document?.disposition || incapacitated(o.actor)) return false;
    if (!(tokenDistance(o, target) <= 5)) return false;
    const b = v(o);
    const cos = (a.x * b.x + a.y * b.y) / ((Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y)) || 1);
    return cos <= Math.cos((135 * Math.PI) / 180);
  });
}

/** Advantage sources Midi reported for this attack (attribution strings start with "ADV"). */
function midiAdvantageSources(config) {
  const M = globalThis.MidiQOL;
  let wf = null;
  try { wf = config?.workflow ?? M?.Workflow?.getWorkflow?.(config?.subject?.uuid); } catch { wf = null; }
  const attr = wf?.attackAdvAttribution ?? wf?.advantageAttribution;
  if (!attr) return null;
  return [...(attr instanceof Map ? attr.keys() : attr)].filter((s) => /^ADV/i.test(String(s))).length;
}

/** Called from onPreRollAttack with the number of advantage sources the module itself added. */
function optionalAttack(config, actor, jjkSources) {
  let sources = jjkSources;
  const mode = opt("flanking");
  if (mode !== "off" && !midiFlanking() && isFlanking(actor)) {
    if (mode === "plus2") addPart(config, "2");
    else { config.advantage = true; sources += 1; }
  }
  // The shot is used up only when the attack is really rolled (dnd5e.rollAttackV2), not when the dialog is cancelled.
  if (actor?.getFlag?.(MODULE_ID, "callingShot")) addPart(config, "-5");
  if (optOn("advantageStacking") && config.advantage && !config.disadvantage) {
    const midi = midiAdvantageSources(config);
    const total = (midi ?? (config.jjkOuterAdvantage ? 1 : 0)) + sources;
    if (total > 1) addPart(config, String(total - 1));
  }
}

/** Crunchy Crits: roll the dice normally and double the whole damage roll (modifiers included). */
function crunchyCrit(config, actor) {
  if (!optOn("crunchyCrits")) return;
  const critical = config?.isCritical === true || config?.midiOptions?.isCritical === true
    || (config?.rolls ?? []).some((r) => r.options?.isCritical === true);
  if (!critical || actor?.getFlag?.(MODULE_ID, "pendingBlackFlash")) return;
  for (const r of config.rolls ?? []) {
    if (!r.parts?.length || r.options?.jjkCrunchy) continue;
    r.parts = [`(${r.parts.join(" + ")}) * 2`];
    r.options ??= {};
    r.options.jjkCrunchy = true;
    r.options.critical = { ...(r.options.critical ?? {}), multiplier: 1, multiplyNumeric: false };
  }
  config.critical = { ...(config.critical ?? {}), multiplier: 1, multiplyNumeric: false };
}

/** Black Flash ×3 / Crunchy Crits when "Critical" was only chosen in the damage dialog (after preRollDamageV2). */
function postDamageCritical(rolls, config) {
  const actor = config?.subject?.actor ?? config?.subject?.item?.actor;
  const DamageRoll = CONFIG.Dice?.DamageRoll;
  if (!actor || !DamageRoll || !Array.isArray(rolls)) return;
  const pending = actor.getFlag?.(MODULE_ID, "pendingBlackFlash");
  const bf = !!pending && setting("blackFlashDamage") && (!pending.activityUuid || pending.activityUuid === config?.subject?.uuid);
  let usedBF = false;
  rolls.forEach((roll, i) => {
    if (!roll?.isCritical || roll.options?.jjkCrunchy || roll.options?.jjkBlackFlash) return;
    const rc = config.rolls?.[i];
    if (!rc?.parts?.length) return;
    const base = { ...roll.options, configured: false };
    if (bf) {
      rolls[i] = new DamageRoll(rc.parts.join(" + "), rc.data ?? roll.data, { ...base, jjkBlackFlash: true,
        critical: { ...(roll.options.critical ?? {}), multiplier: 3 } });
      usedBF = true;
    } else if (optOn("crunchyCrits")) {
      rolls[i] = new DamageRoll(`(${rc.parts.join(" + ")}) * 2`, rc.data ?? roll.data, { ...base, jjkCrunchy: true,
        critical: { ...(roll.options.critical ?? {}), multiplier: 1, multiplyNumeric: false } });
    }
  });
  if (usedBF && actor.isOwner) {
    actor.unsetFlag(MODULE_ID, "pendingBlackFlash").catch(() => {});
    chat(actor, `<p><strong>⚡ Black Flash</strong>: ${t("BlackFlash.Damage")}</p>`);
  }
}

/** Largest hit die face + CON modifier (Calling Shots threshold). */
function calledShotThreshold(actor) {
  let face = 0;
  for (const i of actor?.items ?? []) {
    if (i.type !== "class") continue;
    face = Math.max(face, Number(String(i.system?.hd?.denomination ?? i.system?.hitDice ?? "").replace(/\D/g, "")) || 0);
  }
  if (!face) face = Number(String(actor?.system?.attributes?.hp?.formula ?? "").match(/d(\d+)/)?.[1]) || 8;
  return face + (Number(actor?.system?.abilities?.con?.mod) || 0);
}

async function calledShotUsed(actor) {
  if (!actor?.isOwner || !actor.getFlag(MODULE_ID, "callingShot")) return;
  const targets = [...(game.user?.targets ?? [])].map((tk) => tk.actor?.uuid).filter(Boolean);
  await actor.setFlag(MODULE_ID, "calledShotPending", targets);
  await actor.unsetFlag(MODULE_ID, "callingShot");
}

async function calledShotCheck(attacker, target, dmg) {
  const need = calledShotThreshold(target);
  await chat(attacker, `<p><strong>${t("Opt.callingShots.Name")}</strong>: ${esc(target.name)} — ${dmg} / ${need}. `
    + `${dmg > need ? t("Opt.Called.Crippled") : t("Opt.Called.NoEffect")}</p>`);
  if (dmg > need) await rollLimb(target, { damage: dmg });
}

async function calledShotResult(workflow) {
  const actor = workflow?.actor;
  const pending = actor?.getFlag?.(MODULE_ID, "calledShotPending");
  if (!pending) return;
  if (actor.isOwner) await actor.unsetFlag(MODULE_ID, "calledShotPending");
  for (const entry of workflow?.damageList ?? []) {
    const doc = await fromUuid(entry.actorUuid ?? entry.tokenUuid ?? "").catch(() => null);
    const target = doc?.actor ?? doc;
    if (target?.documentName !== "Actor" || (pending.length && !pending.includes(target.uuid))) continue;
    const dmg = Number(entry.totalDamage ?? entry.hpDamage) || 0;
    await calledShotCheck(actor, target, dmg);
  }
}

/* ---- Execution Evasion, Soul checks, Object Soul Awareness ---- */

async function executionEvasion(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  const limbs = LIMBS.filter((l) => l.mult === 1);
  const opts = limbs.map((l) => `<option value="${l.key}">${t(`Limb.${l.key}`)} — ${2 * limbThreshold(actor, l)} ${t("Opt.Evasion.Damage")}</option>`).join("");
  const key = await promptField(t("Opt.executionEvasion.Name"), `<p>${t("Opt.Evasion.Prompt")}</p><select name="limb">${opts}</select>`, "limb");
  const limb = LIMBS.find((l) => l.key === key);
  if (!limb) return;
  const dmg = 2 * limbThreshold(actor, limb);
  const hp = Number(actor.system.attributes?.hp?.value) || 0;
  await actor.update({ "system.attributes.hp.value": Math.max(0, hp - dmg) });
  const executed = actor.effects.filter((e) => /Executed|Ejecutad/i.test(e.name) || (e.statuses?.has?.("dead") && /Sentencing|Sentencia/i.test(String(effectOriginUuid(e) ?? "") + e.name)));
  if (executed.length) await actor.deleteEmbeddedDocuments("ActiveEffect", executed.map((e) => e.id));
  await setLimb(actor, limb.key, "lost");
  await chat(actor, `<p><strong>${t("Opt.executionEvasion.Name")}</strong>: ${t("Opt.Evasion.Done", { name: esc(actor.name), limb: t(`Limb.${limb.key}`), n: dmg })}</p>`);
}

async function soulCheck(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  const lvl = Number(actor.getFlag(MODULE_ID, "soulAwareness")) || 0;
  const roll = await new Roll(`${lvl ? "1d20" : "2d20kl"} + ${lvl}`).evaluate();
  await roll.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }),
    flavor: `<strong>${t("Opt.soulChecks.Name")}</strong> (${t("Soul.Name")} ${lvl})${lvl ? "" : ` — ${t("Opt.Soul.Disadvantage")}`}` });
  return roll;
}

const OBJECT_SOUL = ["Object Soul Perception", "Soul Shatter", "Greater Object Soul Perception"];
async function setObjectSoul(actor, level) {
  if(!game.user.isGM||!actor?.isOwner)return false;
  level = clamp(Number(level) || 0, 0, 3);
  if(level>0&&!optOn("objectSoul"))return false;
  await actor.setFlag(MODULE_ID, "objectSoul", level);
  await setKindEffect(actor, "objectSoul", level ? {
    name: `${t("Opt.objectSoul.Name")} ${level}`, img: `${ICONS}/soul.svg`,
    changes: level >= 3 ? [{ key: "system.attributes.senses.blindsight", mode: 4, value: "30" }] : [],
    description: `<ul>${OBJECT_SOUL.slice(0, level).map((n, i) => `<li>${i + 1}. ${n} — ${t(`Opt.ObjectSoul.L${i + 1}`)}</li>`).join("")}</ul>`
  } : null);
  return level;
}

/* ---- Ability score helpers (Techniqueless, Yearly Progression, Feat Improvement) ---- */

const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"];
async function asiDialog(actor, points, title, perAbility = points) {
  const content = `<p>${t("Opt.ASI.Prompt", { n: points })}</p><div class="jjk-grid">${ABILITIES.map((a) =>
    `<label>${a.toUpperCase()} (${Number(actor.system.abilities?.[a]?.value) || 10})
      <input type="number" name="${a}" value="0" min="0" max="${perAbility}"></label>`).join("")}</div>`;
  const res = await foundry.applications.api.DialogV2.prompt({ window: { resizable: true, title }, content, rejectClose: false, classes: ["jjk5e-ui", "jjk5e-dialog"],
    ok: { label: t("Common.OK"), callback: (e, b) => Object.fromEntries(ABILITIES.map((a) => [a, Math.max(0, Number(b.form.elements[a].value) || 0)])) } });
  if (!res) return false;
  const sum = Object.values(res).reduce((s, v) => s + v, 0);
  if (sum !== points || Object.entries(res).some(([a,v]) => !Number.isSafeInteger(v) || v < 0 || v > perAbility || (v > 0 && (Number(actor.system.abilities?.[a]?.value) || 10) + v > 20))) { ui.notifications.warn(t("Opt.ASI.TooMany", { n: points })); return false; }
  const update = {};
  for (const [a, v] of Object.entries(res)) if (v) update[`system.abilities.${a}.value`] = Math.min(20, (Number(actor.system.abilities?.[a]?.value) || 10) + v);
  if (!actor.isOwner || !Object.keys(update).length) return false;
  await actor.update(update);
  return true;
}

/** JJK feats this actor can take now: not owned (unless repeatable), right technique, prerequisites met. */
async function eligibleFeats(actor) {
  const docs = await jjkFeatDocs();
  const owned = new Set(actor.items.map((i) => normName(baseName(i))));
  return docs.filter((d) => d.type === "feat" && d.system?.type?.value === "feat"
    && (!owned.has(normName(baseName(d))) || d.system?.prerequisites?.repeatable)
    && featFitsTechnique(actor, d) && !missingPrereqs(actor, d).length)
    .filter((d, i, arr) => arr.findIndex((o) => o.name === d.name) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
}

async function pickFeat(actor, title) {
  const list = await eligibleFeats(actor);
  if (!list.length) { ui.notifications.warn(t("Create.NoFeats")); return false; }
  const groups = featGroupsHTML(actor, list);
  const uuid = await promptField(title, `<p class="hint">${t("ASI.Hint", { n: list.length })}</p><select name="pick" style="width:100%">${groups}</select>`, "pick");
  const doc = uuid ? list.find((d) => d.uuid === uuid) : null;
  if (!doc) return false;
  const missing = missingPrereqs(actor, doc);
  if (missing.length || !featFitsTechnique(actor, doc)) { ui.notifications.warn(`${doc.name}: ${missing.join(", ")}`); return false; }
  if (!actor.isOwner || (!doc.system?.prerequisites?.repeatable && actor.items.some(i => normName(baseName(i)) === normName(baseName(doc))))) return false;
  if ((doc.system?.assertPrerequisites?.(actor, { showMessage: true }) ?? true) !== true) return false;
  return addWithAdvancement(actor, doc);
}

const TECHNIQUELESS = [[1, 2, 1], [3, 2, 1], [6, 3, 1], [11, 3, 1], [18, 3, 2]];
async function techniquelessLevelUp(actor) {
  if (!optOn("techniqueless") || !actor?.isOwner || !actor.items.some((i) => i.flags?.jjk5e?.techniqueless)) return;
  const done = new Set(actor.getFlag(MODULE_ID, "techniquelessDone") ?? []);
  const level = characterLevel(actor);
  for (const [lvl, points, feats] of TECHNIQUELESS) {
    if (lvl > level || done.has(lvl)) continue;
    const title = `${t("Opt.techniqueless.Name")} (${t("Opt.Level", { n: lvl })})`;
    // Persist each accepted step; canceling a feat must not repeat the ASI.
    const progress = foundry.utils.deepClone(actor.getFlag(MODULE_ID,"techniquelessProgress") ?? {});
    const current = progress[lvl] ?? { asi:false, feats:0 };
    if (!current.asi) {
      if (!(await asiDialog(actor,points,title))) return;
      current.asi=true; progress[lvl]=current;
      await actor.setFlag(MODULE_ID,"techniquelessProgress",progress);
    }
    while(current.feats < feats) {
      if (!(await pickFeat(actor,title))) return;
      current.feats++; progress[lvl]=current;
      await actor.setFlag(MODULE_ID,"techniquelessProgress",progress);
    }
    done.add(lvl);
    await actor.setFlag(MODULE_ID, "techniquelessDone", [...done]);
  }
}

async function yearlyProgression(actor) {
  actor = requireActor(actor);
  if (!actor || !game.user.isGM || !optOn("yearlyProgression")) return false;
  const n = Number(actor.getFlag(MODULE_ID, "yearly")) || 0;
  if (n >= 4) return ui.notifications.warn(t("Opt.Yearly.Max"));
  const choice = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Opt.yearlyProgression.Name") }, rejectClose: false,
    content: `<p>${t("Opt.Yearly.Prompt", { name: esc(actor.name), n: n + 1 })}</p>`,
    buttons: [{ action: "asi", label: t("Opt.Yearly.ASI"), default: true }, { action: "feat", label: t("Opt.Yearly.Feat") }] });
  let ok = false;
  if (choice === "asi") ok = await asiDialog(actor, 2, t("Opt.yearlyProgression.Name"), 2);
  else if (choice === "feat") ok = await pickFeat(actor, t("Opt.yearlyProgression.Name"));
  if (!ok) return;
  await actor.setFlag(MODULE_ID, "yearly", n + 1);
  await chat(actor, `<p><strong>${t("Opt.yearlyProgression.Name")}</strong> ${n + 1}/4 — ${esc(actor.name)}</p>`);
}

/* ---- After the advancement manager: Feat Improvement, Increased HP, Increased Affinity, Techniqueless ---- */

const ADVANCING = new Set();
async function afterAdvancement(manager) {
  const actor = manager?.actor;
  if (!actor?.isOwner || actor.documentName !== "Actor") return;
  // Feats picked from here open their own advancement manager: do not run this again for them.
  if (ADVANCING.has(actor.uuid)) return;
  ADVANCING.add(actor.uuid);
  try { await afterAdvancementSteps(manager, actor); } finally { ADVANCING.delete(actor.uuid); }
}
async function afterAdvancementSteps(manager, actor) {
  if (optOn("increasedHP")) {
    for (const cls of actor.items.filter((i) => i.type === "class")) {
      const adv = cls.advancement?.byType?.HitPoints?.[0];
      if (!adv?.value || typeof adv.update !== "function") continue;
      const value = { ...adv.value };
      let changed = false;
      for (const k of Object.keys(value)) if (value[k] !== "max") { value[k] = "max"; changed = true; }
      if (changed) await adv.update({ value });
    }
  }
  if (optOn("featImprovement")) {
    let asi = 0;
    for (const step of manager.steps ?? []) {
      const adv = step?.flow?.advancement;
      if (step?.type !== "forward" || !adv || !["class", "subclass"].includes(adv.item?.type)) continue;
      const type = adv.constructor?.typeName ?? adv.constructor?.name ?? "";
      if (!/AbilityScoreImprovement/.test(type)) continue;
      const real = actor.items.get(adv.item?.id)?.advancement?.byId?.[adv.id] ?? adv;
      if ((real.value?.type ?? adv.value?.type) === "asi") asi++;
    }
    for (let i = 0; i < asi; i++) await pickFeat(actor, t("Opt.featImprovement.Name"));
  }
  if (optOn("increasedAffinity") && characterLevel(actor) >= 10 && actor.items.some((i) => i.type === "race" && /^Cursed Spirit/.test(baseName(i)))) {
    const item = await grantByName(actor, "jjk5e-feats", "Increased Affinity");
    if (item) await chat(actor, `<p><strong>${esc(item.name)}</strong> — ${t("Opt.Affinity.Granted", { name: esc(actor.name) })}</p>`);
  }
  await techniquelessLevelUp(actor);
}

/* ---- Repetitive Abilities ---- */

const REPEATS = [
  { better: (i) => !!i.flags?.jjk5e?.domainActivity && !i.flags?.jjk5e?.incompleteDomain, lesser: "Incomplete Domain" },
  { better: (i) => baseName(i) === "Reverse Technique Understanding", lesser: "Reverse Technique Prodigy" }
];
async function checkRepetitive(item) {
  const actor = item?.parent;
  if (!optOn("repetitiveAbilities") || actor?.documentName !== "Actor") return;
  for (const r of REPEATS) {
    const lesser = findItemByName(actor, r.lesser);
    const better = actor.items.find((i) => r.better(i));
    if (!lesser || !better || (item !== lesser && item !== better && item.id !== lesser.id && item.id !== better.id)) continue;
    const ids = [...new Set([...game.users.filter((u) => u.isGM).map((u) => u.id), game.user.id])];
    await docClass("ChatMessage").create({ whisper: ids, speaker: { alias: "JJK 5e" },
      content: `<p>${t("Opt.Repeat.Found", { name: esc(actor.name), lesser: esc(lesser.name), better: esc(better.name) })}</p>
        <button type="button" data-jjk5e-swap="${esc(lesser.uuid)}">${t("Opt.Repeat.Swap")}</button>` });
  }
}

/* ---- Money (Ways to Make Money) ---- */

const money = (actor) => Number(actor?.getFlag?.(MODULE_ID, "money")) || 0;
async function addMoney(actor, n, why) {
  if (!actor?.isOwner || !n) return;
  await actor.setFlag(MODULE_ID, "money", Math.max(0, money(actor) + n));
  await chat(actor, `<p><i class="fas fa-sack-dollar"></i> ${esc(actor.name)}: ${n > 0 ? "+" : "−"}${fmtMoney(Math.abs(n))} `
    + `<em>(${esc(why)})</em> → ${fmtMoney(money(actor))}</p>`);
}
const TOOL_MULT = { 4: 1, 3: 10, 2: 25, 1: 50 };

async function workWeek(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  const special = !!actor.getFlag(MODULE_ID, "technique") || hasRCT(actor);
  const choice = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Opt.moneyRules.Name") }, rejectClose: false,
    content: `<p>${t("Opt.Money.Prompt")}</p>`, buttons: [
      { action: "wage", label: t("Opt.Money.Wage"), default: true },
      ...(special ? [{ action: "special", label: t("Opt.Money.Special") }] : []),
      ...(hasItem(actor, /^Tool Maker/) ? [{ action: "tool", label: t("Opt.Money.Tool") }] : [])] });
  if (choice === "wage") {
    const n = await promptNumber(t("Opt.Money.Wage"), t("Opt.Money.WageHint"), 300);
    if (n) await addMoney(actor, clamp(n, 0, 500), t("Opt.Money.Wage"));
  } else if (choice === "special") {
    if (hasItem(actor, /^(Reverse Technique Prodigy|Mastered Reverse Technique)$/)) return addMoney(actor, 10000, t("Opt.Money.Special"));
    const r = await new Roll(`${Math.max(1, ceMod(actor))}d4 * 100`).evaluate();
    await r.toMessage({ speaker: docClass("ChatMessage").getSpeaker({ actor }), flavor: t("Opt.Money.Special") });
    await addMoney(actor, r.total, t("Opt.Money.Special"));
  } else if (choice === "tool") {
    const items = actor.items.filter((i) => ["weapon", "equipment"].includes(i.type));
    if (!items.length) return;
    const res = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Opt.Money.Tool") }, rejectClose: false,
      content: `<label>${t("Opt.Money.Item")}<select name="item">${items.map((i) => `<option value="${i.id}">${esc(i.name)} (${Number(i.system?.price?.value) || 0})</option>`).join("")}</select></label>
        <label>${t("Mission.Grade")}<select name="grade">${Object.keys(TOOL_MULT).map((g) => `<option value="${g}">${esc(gradeLabel(g))} ×${TOOL_MULT[g]}</option>`).join("")}</select></label>`,
      ok: { label: t("Opt.Money.Sell"), callback: (e, b) => ({ item: b.form.elements.item.value, grade: b.form.elements.grade.value }) } });
    const item = res && actor.items.get(res.item);
    if (!item) return;
    const value = (Number(item.system?.price?.value) || 0) * (TOOL_MULT[res.grade] ?? 1);
    if (!(await confirmDialog(t("Opt.Money.Tool"), `<p>${t("Opt.Money.SellConfirm", { item: esc(item.name), n: fmtMoney(value) })}</p>`))) return;
    await item.delete();
    await addMoney(actor, value, t("Opt.Money.Tool"));
  }
}

/* ---- Finding a Cursed Spirit, Cursed Upon Death, Tough Trials ---- */

const FIND_GRADES = [[50, "4", "Grade 4"], [75, "3", "Grade 3"], [90, "2", "Semi-Grade 2"], [99, "2", "Grade 2"], [100, "1", "Semi-Grade 1"]];
async function findCursedSpirit(actor) {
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
async function cursedUponDeath(actor) {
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
  await pickFeat(actor, t("Opt.Death.Feat"));
}

async function setMadness(actor, level) {
  await actor.setFlag(MODULE_ID, "madness", level);
  await setKindEffect(actor, "madness", level ? { name: t("Opt.Death.Madness", { n: level }), img: `${ICONS}/soul.svg`,
    description: `<p>${t("Opt.Death.MadnessHint")}</p>` } : null);
}

async function weeklyMadnessSave(actor) {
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

async function toughTrial(actor) {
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
  const cr = Math.max(0, Number(target.system.details?.cr) || 0);
  const abil = ["str", "dex", "con"].sort((a, b) => (Number(target.system.abilities?.[b]?.value) || 0) - (Number(target.system.abilities?.[a]?.value) || 0));
  const dmg = String(2 * cr);
  const changes = [
    { key: "system.attributes.hp.max", mode: 2, value: String(10 * cr) },
    ...["mwak", "rwak", "msak", "rsak"].map((k) => ({ key: `system.bonuses.${k}.damage`, mode: 2, value: dmg })),
    { key: "system.bonuses.spell.dc", mode: 2, value: String(Math.floor(cr / 2)) },
    ...abil.slice(0, 2).map((a) => ({ key: `system.abilities.${a}.value`, mode: 2, value: "2" }))
  ];
  await setKindEffect(target, "toughTrial", { name: t("Opt.toughTrials.Name"), img: `${ICONS}/burnout.svg`, changes,
    description: `<p>${t("Opt.Tough.Effect")}</p>` });
  const hp = Number(target.system.attributes?.hp?.value) || 0;
  await target.update({ "system.attributes.hp.value": hp + 10 * cr });
  await chat(target, `<p><strong>${t("Opt.toughTrials.Name")}</strong>: ${t("Opt.Tough.Applied", { name: esc(target.name), hp: 10 * cr, dmg, dc: Math.floor(cr / 2) })}</p>`);
}

/* ---- Totality: dead shikigami, Mythical Beast Accuracy ---- */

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

const SHIKIGAMI_DECISIONS=new Set();
function recallBlocked(actor,name){
  const key=String(name??"").trim().toLowerCase();
  return fallen(actor).includes(key)||(actor?.getFlag(MODULE_ID,"recalledShikigami")??[]).includes(key);
}
async function recordFallenShikigami(actor) {
  if(!isActiveGM()||!actor?.flags?.jjk5e?.shikigami)return;
  const tokens=actor.token?[actor.token]:(actor.getActiveTokens?.()??[]).map(t=>t.document).filter(Boolean);
  // Do not guess which linked token fell, or treat unrelated summons as Ten Shadows.
  if(tokens.length!==1)return;
  const token=tokens[0], key=token.uuid;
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

/* ---- Deadly Sentencing: the trial runs itself (evidence from the table, contested Persuasion, verdict) ---- */
const TRIAL_TIERS = [
  { key: "innocent", max: 1, auto: "fail", punish: [] },
  { key: "guilty", max: 9, punish: ["confiscation"] },
  { key: "very", max: 14, advantage: true, punish: ["confiscation"] },
  { key: "severe", max: 19, punish: ["death"] },
  { key: "unforgivable", max: Infinity, auto: "win", punish: ["death", "confiscation"] }
];
/** Pure: the evidence tier of a d20 total (table: 1 · 2–9 · 10–14 · 15–19 · 20). */
function evidenceTier(total) {
  const n = Math.round(Number(total));
  return TRIAL_TIERS.find((tier) => (Number.isFinite(n) ? n : 1) <= tier.max) ?? TRIAL_TIERS[0];
}
/** Pure: the verdict. The judge must beat the defendant (a tie keeps the defendant innocent). */
function trialVerdict(tier, judge, defendant) {
  if (tier.auto === "fail") return { convicted: false, punish: [] };
  if (tier.auto === "win") return { convicted: true, punish: tier.punish };
  const convicted = Number(judge) > Number(defendant);
  return { convicted, punish: convicted ? tier.punish : [] };
}
const isTrialItem = (item) => item?.flags?.jjk5e?.technique === "Deadly Sentencing" && !!item?.flags?.jjk5e?.domainActivity;
const trialKind = (activity) => {
  const f = activity?.item?.flags?.jjk5e ?? {};
  if (activity?.id && activity.id === f.trialActivity) return "trial";
  if (activity?.id && activity.id === f.evidenceActivity) return "evidence";
  return /^Trial/i.test(String(activity?.name ?? "")) ? "trial" : /^Evidence/i.test(String(activity?.name ?? "")) ? "evidence" : null;
};

/** The evidence roll: drawn from the "Domain Expansion: Deadly Sentencing" table when it exists, else a d20. */
async function drawEvidence(judge) {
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
async function runTrial(judge, defendant, { evidenceOnly = false } = {}) {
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
      const src = item?.effects?.find?.((e) => /confiscation/i.test(e.name));
      if (src) {
        const data = src.toObject(); delete data._id;
        Object.assign(data, { transfer: false, disabled: false, origin: item.uuid });
        foundry.utils.setProperty(data, "flags.jjk5e.trialOf", judge.uuid);
        await defendant.createEmbeddedDocuments("ActiveEffect", [data]).catch((err) => reportError("trial confiscation", err));
      }
      lines.push(`<p>${t("Trial.Confiscation")}</p>`);
    }
    if (verdict.punish.includes("death")) lines.push(`<p>${t("Trial.Death")}</p>`);
    // V.6: a conviction with Confiscation or Death Penalty spares the judge Technique Burnout; the domain then ends.
    if (state?.openingId) await judge.setFlag(MODULE_ID, "burnoutSpared", state.openingId);
  }
  await chat(judge, `<div class="jjk5e-card"><h3><i class="fas fa-scale-balanced"></i> ${t("Trial.Title", { name: esc(defendant.name) })}</h3>${lines.join("")}</div>`);
  // The sentence lasts 1 minute and the domain ends; the Executioner's Sword stays usable until it does.
  if (verdict.convicted && state?.open && !verdict.punish.includes("death")) await closeDomainOf(judge, "", state.openingId);
  return { evidence, tier: tier.key, judge: judgeTotal, defendant: defTotal, ...verdict };
}
async function trialActivity(activity) {
  const judge = activity?.actor ?? activity?.item?.actor;
  if (!judge?.isOwner || !isTrialItem(activity?.item)) return;
  const kind = trialKind(activity);
  if (!kind) return;
  const target = [...(game.user?.targets ?? [])][0]?.actor ?? null;
  if (kind === "trial" && !target) { ui.notifications.warn(t("Trial.NoDefendant")); return; }
  return requestDomainAuthority("trial", { actorUuid: judge.uuid, defendantUuid: target?.uuid ?? null, evidenceOnly: kind === "evidence" });
}

/* ---- Mythical Beast Amber: stages advance on their own (V.6: every 5 rounds; 1 round per 2 CE spent on Expedite) ---- */
const AMBER_ROUNDS = 5;
const AMBER_RELEASE = "KCuyWY0C4k6wvr81";
const AMBER_BEAM = "mF6qqggdpt7QB4d9";
const AMBER_EXPEDITE = "cVKrpaZ3MezN66DU";
const AMBER_SUPPRESSION = "4X6RNuHFao1ebYqd";
const AMBER_LOUD_BLAST = new Set(["nnPZ4RpD5UlygSib", "v32k7Qixy55vE2b9"]);
const AMBER_DEACTIVATE = ["VqSBK13O6BXb6dY3", "O7Lv9UqDYo0UTJHp", "vGFkGvgrLsRDAU0T", "lIlK6GmUg64vx8Cd", "u4ueAdiBFfCqe6X5"];
const AMBER_MANUAL_ADVANCE = new Set(["yDAYfXhIIUeV17oo", "BtAE354yGN6DR0DO", "DWkghWsO7Aofqjp5", "EuYPQw3iqdd8vFRa"]);
const AMBER_EXTRA = [null, "", "+1 Attack", "+1 Attack, +1 Bonus Action", "+1 Action, +1 Bonus Action", "+2 Actions, +1 Bonus Action"];
const amberStageOf = (effect) => Number(effect?.flags?.jjk5e?.amberStage) || 0;
const amberEffects = (actor) => actor?.effects?.filter?.((e) => amberStageOf(e) > 0) ?? [];
const amberCurrent = (actor) => amberEffects(actor).filter((e) => !e.disabled).sort((x, y) => amberStageOf(y) - amberStageOf(x))[0] ?? null;
const amberItem = (actor) => actor?.items?.find?.((i) => /^Mythical Beast Amber Release/i.test(baseName(i)));

function amberUseAllowed(actor, activity) {
  if (activity?.item?.flags?.jjk5e?.technique !== "Mythical Beast Amber") return true;
  const id = activity.id;
  const stage = amberStageOf(amberCurrent(actor));
  if (id === AMBER_RELEASE) {
    const item = actor?.items?.get?.(activity.item.id) ?? activity.item;
    return stage === 0 && !(Number(item.system?.uses?.spent) > 0);
  }
  if (id === AMBER_EXPEDITE || id === AMBER_SUPPRESSION) return stage > 0;
  if (id === AMBER_BEAM) return stage === 5;
  if (AMBER_LOUD_BLAST.has(id)) return stage >= 2;
  if (AMBER_MANUAL_ADVANCE.has(id)) return !!game.user.isGM;
  const deactivateStage = AMBER_DEACTIVATE.indexOf(id) + 1;
  return !deactivateStage || stage === deactivateStage;
}

/** Pure: where a transformation stands after `rounds` more rounds (stage up every 5; Stage 5 ends after 5). */
function amberProgress(stage, spent, rounds) {
  let st = Number(stage) || 0, r = (Number(spent) || 0) + (Number(rounds) || 0), dead = false;
  while (st > 0 && r >= AMBER_ROUNDS) {
    if (st >= 5) { dead = true; r = AMBER_ROUNDS; break; }
    st += 1; r -= AMBER_ROUNDS;
  }
  return { stage: st, rounds: r, dead };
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
  if (!cur || !(rounds > 0)) return null;
  const st = amberStageOf(cur), spent = Number(cur.flags?.jjk5e?.amberRounds) || 0;
  const next = amberProgress(st, spent, rounds);
  if (next.dead) return amberDeath(actor);
  if (next.stage !== st) return setAmberStage(actor, next.stage, next.rounds, round);
  await cur.update({ "flags.jjk5e.amberRounds": next.rounds, "flags.jjk5e.amberRound": round });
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
async function advanceAmber(combat) {
  if (!isActiveGM()) return;
  const actor = combat?.combatant?.actor;
  const cur = amberCurrent(actor);
  if (!cur) return;
  // Counted once per round, on the user's own turn; the round the stage started in does not count.
  const round = Number(combat.round) || 0;
  if (Number(cur.flags?.jjk5e?.amberRound) === round) return;
  if (optOn("mythicalAccuracy")) {
    const st = amberStageOf(cur);
    if (st >= 5) return amberAddRounds(actor, 1, round);
    return setAmberStage(actor, st + 1, 0, round);
  }
  return amberAddRounds(actor, 1, round);
}

/** Owner side: Expedite adds 1 round per 2 CE; deactivating ends the form; a stage applied by hand replaces the last. */
async function amberActivity(activity, usageConfig) {
  const actor = activity?.actor ?? activity?.item?.actor;
  if (!actor?.isOwner || !/^Mythical Beast Amber Release/i.test(baseName(activity?.item))) return;
  if (activity.id === AMBER_EXPEDITE) return amberAddRounds(actor, 1 + Math.max(0, Number(usageConfig?.scaling) || 0));
  const stage = AMBER_DEACTIVATE.indexOf(activity.id) + 1;
  if (stage && stage === amberStageOf(amberCurrent(actor))) {
    for (const e of amberEffects(actor)) await safeDelete(e);
    await chat(actor, `<p><i class="fas fa-bolt-lightning"></i> ${t("Amber.Ended", { name: esc(actor.name) })}</p>`);
  }
}

/* ---- Additional Actions (Distract, Charge, Coup de Grace, Sunder) ---- */

function extraAttacks(actor) {
  let n = 0;
  for (const i of actor?.items ?? []) {
    const m = baseName(i).match(/^Extra Attack(?: \((\d)\))?/);
    if (m) n = Math.max(n, Number(m[1] ?? 1));
  }
  return n;
}

async function onOptionalAction(activity) {
  const key = activity?.item?.flags?.jjk5e?.optAction;
  const actor = activity?.actor ?? activity?.item?.actor;
  if (!key || !actor || !optOn("additionalActions")) return;
  const targets = [...(game.user?.targets ?? [])].map((tk) => tk.actor).filter(Boolean);
  if (key === "charge") {
    const n = extraAttacks(actor);
    await setKindEffect(actor, "charge", { name: t("Opt.Action.Charge", { n }), img: `${ICONS}/burnout.svg`, duration: { rounds: 1 },
      changes: [{ key: "system.attributes.movement.walk", mode: 2, value: "10" },
        ...(n ? ["mwak", "msak"].map((k) => ({ key: `system.bonuses.${k}.attack`, mode: 2, value: String(n) })) : [])],
      description: `<p>${t("Opt.Action.ChargeHint")}</p>` });
  } else if (key === "distract") {
    // V.6 Distract: a concentrating target makes a concentration check now; afterwards each distraction raises the DC
    // of its concentration checks by +1 (at most +3 from all distractors) until the start of the distractor's turn.
    // The raise is a −1 per stack to concentration saves (same odds as +1 DC), kept on one "distracted" effect.
    for (const tg of targets) {
      const prev = kindEffect(tg, "distracted");
      const stacks = Math.min(3, Number(prev?.flags?.jjk5e?.stacks) || 0);
      const conc = tg.concentration?.effects?.size || tg.statuses?.has?.("concentrating");
      await chat(actor, `<p><strong>${t("Opt.Action.Distract")}</strong>: ${esc(tg.name)} — ${t(stacks >= 3 ? "Opt.Action.DistractMax" : "Opt.Action.DistractDC")}`
        + `${conc ? ` ${t("Opt.Action.DistractCheck", { dc: 10 + stacks })}` : ""}</p>`);
      if (conc && tg.isOwner && typeof tg.challengeConcentration === "function") await tg.challengeConcentration({ dc: 10 });
      const next = Math.min(3, stacks + 1);
      if (tg.isOwner && next > stacks) await setKindEffect(tg, "distracted", { name: t("Opt.Action.Distracted", { n: next }), img: `${ICONS}/burnout.svg`,
        duration: { rounds: 1 }, changes: [{ key: "system.attributes.concentration.bonuses.save", mode: 2, value: String(-next) }],
        description: `<p>${t("Opt.Action.DistractedHint", { n: next })}</p>`, flags: { jjk5e: { stacks: next } } });
    }
  } else if (key === "sunder") {
    await chat(actor, `<p><strong>${t("Opt.Action.Sunder")}</strong>: ${t("Opt.Action.SunderHint")}</p>`);
  } else if (key === "coup") {
    const down = targets.filter((tg) => tg.statuses?.has?.("unconscious") || (Number(tg.system.attributes?.hp?.value) || 0) <= 0);
    await chat(actor, `<p><strong>${t("Opt.Action.Coup")}</strong>: ${down.length ? t("Opt.Action.CoupHint") : t("Opt.Action.CoupNone")}</p>`);
    if (down.length) await actor.setFlag(MODULE_ID, "coupPending", down.map((a) => a.uuid));
  }
}

async function coupResult(workflow) {
  const actor = workflow?.actor;
  const pending = actor?.getFlag?.(MODULE_ID, "coupPending");
  if (!pending?.length) return;
  if (actor.isOwner) await actor.unsetFlag(MODULE_ID, "coupPending");
  for (const entry of workflow?.damageList ?? []) {
    const doc = await fromUuid(entry.actorUuid ?? entry.tokenUuid ?? "").catch(() => null);
    const target = doc?.actor ?? doc;
    if (!target || !pending.includes(target.uuid)) continue;
    const dc = Number(entry.totalDamage ?? entry.hpDamage) || 0;
    await chat(actor, `<p><strong>${t("Opt.Action.Coup")}</strong>: ${esc(target.name)} — [[/save con ${dc}]] ${t("Opt.Action.CoupDie")}</p>`);
  }
}

/* ---- Class Specific Understandings ---- */

async function classUnderstanding(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return;
  if (actor.items.some((i) => i.flags?.jjk5e?.classUnderstanding)) return ui.notifications.warn(t("Opt.Understanding.Have"));
  const bt = breakthroughTotal(actor);
  if (bt < 2) return ui.notifications.warn(t("Feats.Breakthroughs", { need: 2, have: bt }));
  const pack = jjkPack("jjk5e-class-features");
  const docs = pack ? (await pack.getDocuments()).filter((d) => d.flags?.jjk5e?.classUnderstanding) : [];
  const classes = new Set(actor.items.filter((i) => i.type === "class").map((i) => i.system?.identifier));
  const fit = docs.filter((d) => classes.has(d.flags.jjk5e.classUnderstanding));
  if (!fit.length) return ui.notifications.warn(t("Opt.Understanding.None"));
  let doc = fit[0];
  if (fit.length > 1) {
    const uuid = await promptField(t("Opt.classUnderstanding.Name"), `<select name="pick">${fit.map((d) => `<option value="${d.uuid}">${esc(d.name)}</option>`).join("")}</select>`, "pick");
    doc = fit.find((d) => d.uuid === uuid);
  }
  if (!doc) return;
  await actor.createEmbeddedDocuments("Item", [game.items?.fromCompendium ? game.items.fromCompendium(doc) : doc.toObject()]);
  await chat(actor, `<p><strong>${t("Opt.classUnderstanding.Name")}</strong>: ${esc(actor.name)} — ${esc(doc.name)}</p>`);
}

/** Reliable Skill (Scout understanding): proficient skill checks count a d20 of 9 or lower as 10. */
function reliableSkill(config) {
  const actor = config?.subject;
  const skill = config?.skill;
  if (!actor || !skill || !(Number(actor.system?.skills?.[skill]?.value) >= 1)) return;
  if (!actor.items?.some?.((i) => i.flags?.jjk5e?.reliableSkill)) return;
  config.rolls ??= [{}];
  for (const r of config.rolls) { r.options ??= {}; r.options.minimum = Math.max(Number(r.options.minimum) || 0, 10); }
}

/* ---- Panel sections ---- */

function optionalPanel(actor, tab) {
  const gm = !!game.user.isGM;
  const b = [];
  if (tab === "combat") {
    const rival = rivalDomainFor(actor, null, null, true);
    const clashBtn = rival ? `<fieldset class="jjk-clash-react"><legend>${t("Clash.OfferTitle")}</legend><p class="jjk-note">${t("Clash.Offer", { name: esc(actor.name), opener: esc(rival.name) })}</p>
      <div class="jjk-grid">${pbtn("domainClash", "fas fa-circle-half-stroke", t("Clash.Expand"), { cls: "jjk-primary" })}</div></fieldset>` : "";
    if (optOn("weaponClash")) b.push(pbtn("weaponClash", "fas fa-shield-halved", `${t("Opt.weaponClash.Name")} (${(Number(actor.system.attributes?.prof) || 2) - (Number(actor.getFlag(MODULE_ID, "clashUsed")) || 0)})`));
    if (optOn("takeTheHit")) b.push(pbtn("takeHit", "fas fa-person-falling-burst", t("Opt.takeTheHit.Name")));
    if (optOn("callingShots")) b.push(pbtn("callShot", "fas fa-crosshairs", t("Opt.callingShots.Name"), { cls: actor.getFlag(MODULE_ID, "callingShot") ? "on" : "" }));
    if (optOn("fightForLife") && (Number(actor.system.attributes?.hp?.value) || 0) <= 0) b.push(pbtn("fightForLife", "fas fa-heart-crack", t("Opt.fightForLife.Name")));
    if (optOn("executionEvasion")) b.push(pbtn("executionEvasion", "fas fa-scissors", t("Opt.executionEvasion.Name")));
    if (optOn("soulChecks")) b.push(pbtn("soulCheck", "fas fa-ghost", t("Opt.soulChecks.Name")));
    if (!b.length) return clashBtn;
    return `${clashBtn}<fieldset><legend>${t("Opt.Panel")}</legend><div class="jjk-grid">${b.join("")}</div></fieldset>`;
  }
  if (tab === "body") {
    if (!optOn("objectSoul")) return "";
    const lvl = Number(actor.getFlag(MODULE_ID, "objectSoul")) || 0;
    return `<fieldset><legend>${t("Opt.objectSoul.Name")}</legend>
      <div class="jjk-row">${gm ? pbtn("objSoulDown", "", "−") : ""}<strong class="jjk-num">${lvl}</strong>${gm ? pbtn("objSoulUp", "", "+") : ""}</div>
      ${lvl ? `<ul class="jjk-list">${OBJECT_SOUL.slice(0, lvl).map((n, i) => `<li title="${esc(t(`Opt.ObjectSoul.L${i + 1}`))}">${esc(n)}</li>`).join("")}</ul>` : ""}</fieldset>`;
  }
  if (tab === "tools") {
    b.push(pbtn("fall", "fas fa-person-falling", t("Fall.Name")));
    if (optOn("moneyRules")) b.push(pbtn("work", "fas fa-sack-dollar", `${t("Opt.Money.Work")} (${fmtMoney(money(actor))})`));
    if (optOn("findCurse")) b.push(pbtn("findCurse", "fas fa-magnifying-glass", t("Opt.findCurse.Name")));
    if (optOn("classUnderstanding") && !actor.items.some((i) => i.flags?.jjk5e?.classUnderstanding)
      && (Number(actor.getFlag(MODULE_ID, "breakthroughs")) || 0) >= 2) b.push(pbtn("classUnderstanding", "fas fa-lightbulb", t("Opt.classUnderstanding.Name")));
    if (!hasRCT(actor) && !isHeavenlyOnly(actor) && actor.getFlag(MODULE_ID, "rctChance")) b.push(pbtn("rctRoll", "fas fa-heart-pulse", t("RCT.Roll")));
    return b.length ? `<fieldset><legend>${t("Opt.Panel")}</legend><div class="jjk-grid">${b.join("")}</div></fieldset>` : "";
  }
  if (tab === "gm" && gm) {
    b.push(pbtn("optRules", "fas fa-scroll", t("Opt.Title")));
    if (midiActive()) {
      b.push(pbtn("midiAuto", "fas fa-wand-magic-sparkles", t("Midi.Title")));
      b.push(pbtn("midiRestore", "fas fa-rotate-left", t("Midi.Restore")));
    }
    if (!hasRCT(actor) && !isHeavenlyOnly(actor)) {
      b.push(pbtn("rctGrant", "fas fa-heart-pulse", t("RCT.Grant")));
      b.push(pbtn("rctRoll", "fas fa-dice-d20", t("RCT.Roll")));
    }
    if (optOn("pureBarrier")) {
      b.push(pbtn("pureScene", "fas fa-torii-gate", `${t("Opt.Pure.Scene")}: ${sceneOf(actor)?.getFlag?.(MODULE_ID, "pureBarrier") ? "✓" : "✗"}`));
      b.push(pbtn("purePermit", "fas fa-key", `${t("Opt.Pure.Permit")}: ${actor.getFlag(MODULE_ID, "pureBarrierPermit") ? "✓" : "✗"}`));
    }
    if (optOn("yearlyProgression")) b.push(pbtn("yearly", "fas fa-graduation-cap", `${t("Opt.yearlyProgression.Name")} (${Number(actor.getFlag(MODULE_ID, "yearly")) || 0}/4)`));
    if (optOn("toughTrials")) b.push(pbtn("toughTrial", "fas fa-dragon", t("Opt.Tough.Toggle")));
    if (optOn("cursedUponDeath")) b.push(pbtn("cursedDeath", "fas fa-skull", t("Opt.cursedUponDeath.Name")));
    if (actor.getFlag(MODULE_ID, "cursedDeath")) b.push(pbtn("madnessSave", "fas fa-brain", t("Opt.Death.Weekly")));
    if (optOn("moneyRules")) b.push(pbtn("gmMoney", "fas fa-coins", `${t("Opt.Money.Set")} (${fmtMoney(money(actor))})`));
    return `<fieldset><legend>${t("Opt.Panel")}</legend><div class="jjk-grid">${b.join("")}</div></fieldset>`;
  }
  return "";
}

Object.assign(PANEL_ACTIONS, {
  weaponClash: (actor) => weaponClash(actor),
  takeHit: (actor) => takeTheHit(actor),
  callShot: async (actor) => {
    const on = !actor.getFlag(MODULE_ID, "callingShot");
    if (on) await actor.setFlag(MODULE_ID, "callingShot", true); else await actor.unsetFlag(MODULE_ID, "callingShot");
    ui.notifications.info(t(on ? "Opt.Called.On" : "Opt.Called.Off"));
  },
  fightForLife: (actor) => fightForLife(actor),
  executionEvasion: (actor) => executionEvasion(actor),
  soulCheck: (actor) => soulCheck(actor),
  objSoulUp: (actor) => setObjectSoul(actor, (Number(actor.getFlag(MODULE_ID, "objectSoul")) || 0) + 1),
  objSoulDown: (actor) => setObjectSoul(actor, (Number(actor.getFlag(MODULE_ID, "objectSoul")) || 0) - 1),
  work: (actor) => workWeek(actor),
  findCurse: (actor) => findCursedSpirit(actor),
  classUnderstanding: (actor) => classUnderstanding(actor),
  rctRoll: (actor) => rollRCTAwakening(actor),
  rctGrant: (actor) => unlockRCT(actor, t("RCT.ByGM")),
  optRules: () => openOptionalRules(),
  pureScene: async (actor) => {
    const scene = sceneOf(actor);
    if (!scene) return ui.notifications.warn(t("Notify.NoScene"));
    await scene.setFlag(MODULE_ID, "pureBarrier", !scene.getFlag(MODULE_ID, "pureBarrier"));
  },
  purePermit: (actor) => actor.setFlag(MODULE_ID, "pureBarrierPermit", !actor.getFlag(MODULE_ID, "pureBarrierPermit")),
  yearly: (actor) => yearlyProgression(actor),
  toughTrial: (actor) => toughTrial(actor),
  cursedDeath: (actor) => cursedUponDeath(actor),
  madnessSave: (actor) => weeklyMadnessSave(actor),
  gmMoney: async (actor) => {
    const n = await promptNumber(t("Opt.Money.Set"), t("Opt.Money.Amount"), money(actor));
    if (n === null) return;
    await actor.setFlag(MODULE_ID, "money", Math.max(0, Number(n) || 0));
  }
});
for (const a of ["objSoulUp", "objSoulDown", "rctGrant", "optRules", "pureScene", "purePermit", "yearly", "toughTrial", "cursedDeath", "madnessSave", "gmMoney"]) GM_PANEL_ACTIONS.add(a);

MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0,
  ["findCurse", "fa-solid fa-magnifying-glass", "Opt.findCurse.Name", (a) => findCursedSpirit(a)],
  ["optRules", "fa-solid fa-scroll", "Opt.Title", () => openOptionalRules(), true]);

/* ---- Registration ---- */

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "optionalRules", { scope: "world", config: false, type: Object, default: {},
    onChange: () => { for (const a of game.actors ?? []) refreshPanels(a); } });
  game.settings.registerMenu(MODULE_ID, "optionalRulesMenu", { name: "JJK5E.Opt.Title", label: "JJK5E.Opt.Open", hint: "JJK5E.Opt.Intro",
    icon: "fas fa-scroll", type: makeOptMenuClass(), restricted: true });
});

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Object.assign(game.modules.get(MODULE_ID).api, { unlockRCT, openOptionalRules, optionalRules: () => Object.fromEntries(OPT_RULES.map(([k]) => [k, opt(k)])),
    findCursedSpirit, cursedUponDeath, yearlyProgression, workWeek, classUnderstanding });
  Hooks.on("dnd5e.preCalculateDamage", (actor, damages, options) => {
    try { optionalDamage(actor, damages, options); } catch (err) { reportError("optional damage", err); }
  });
  Hooks.on("dnd5e.rollSavingThrow", (rolls, data) => {
    // Concentration and death saves also go through rollSavingThrow: they are not saves against a damaging effect.
    const r = Array.isArray(rolls) ? rolls[0] : rolls;
    const type = r?.data?.roll?.type ?? r?.options?.saveType;
    if (r?.options?.isConcentration || type === "concentration" || type === "death") return;
    recordSaveNatural(data?.subject, rolls);
  });
  Hooks.on("dnd5e.rollAbilitySave", (actor, roll) => recordSaveNatural(actor, roll));
  // Concentration saves come after the damage: they never count for Critical Saves.
  for (const h of ["dnd5e.rollConcentrationV2", "dnd5e.rollConcentration"]) {
    Hooks.on(h, (a, b) => {
      const actor = a?.documentName === "Actor" ? a : b?.subject;
      if (!actor?.uuid) return;
      SAVE_NATURALS.delete(actor.uuid);
      if (actor.isOwner && actor.getFlag?.(MODULE_ID, "critSave")) actor.unsetFlag(MODULE_ID, "critSave").catch(() => {});
    });
  }
  Hooks.on("dnd5e.preRollSkillV2", (config) => reliableSkill(config));
  Hooks.on("dnd5e.postDamageRollConfiguration", (rolls, config) => {
    try { postDamageCritical(rolls, config); } catch (err) { reportError("critical damage", err); }
  });
  Hooks.on("dnd5e.rollAttackV2", (rolls, data) => {
    const actor = data?.subject?.actor ?? data?.subject?.item?.actor;
    calledShotUsed(actor).catch((err) => reportError("called shot", err));
  });
  // Without Midi-QOL the called shot resolves when its damage is applied from the chat card.
  Hooks.on("dnd5e.applyDamage", (target, amount, options) => {
    if (midiActive() || !(amount > 0)) return;
    const msg = options?.originatingMessage;
    const attacker = msg?.getAssociatedActor?.() ?? game.actors?.get(msg?.speaker?.actor);
    const pending = attacker?.getFlag?.(MODULE_ID, "calledShotPending");
    if (!pending || (pending.length && !pending.includes(target.uuid))) return;
    if (attacker.isOwner) attacker.unsetFlag(MODULE_ID, "calledShotPending").catch(() => {});
    calledShotCheck(attacker, target, amount).catch((err) => reportError("called shot", err));
  });
  Hooks.on("dnd5e.advancementManagerComplete", (manager) => { afterAdvancement(manager).catch((err) => reportError("advancement", err)); });
  Hooks.on("dnd5e.postUseActivity", (activity,usageConfig,results) => {
    if(!cePostOnce(activity,usageConfig,"optionalAction",results?.message)) return false;

    onOptionalAction(activity).catch((err) => reportError("optional action", err));
    // Items that roll the Limb Damage table for their targets (e.g. Judicial Amputation).
    const limb = activity?.item?.flags?.jjk5e?.limbRoll;
    if (Array.isArray(limb) && limb.includes(activity.id)) {
      for (const tk of game.user?.targets ?? []) if (tk.actor) rollLimb(tk.actor, { limitToLimbs: true }).catch((err) => reportError("limb", err));
    }
  });
  // Less Blood: Blood Manipulation and Rot hit point costs are reduced.
  Hooks.on("dnd5e.activityConsumption", (activity, usageConfig, messageConfig, updates) => {
    const f = Number(opt("lessBlood"));
    if (!(f > 0 && f < 1) || !["Blood Manipulation", "Rot"].includes(activity?.item?.flags?.jjk5e?.technique)) return;
    const u = updates?.actor;
    const key = "system.attributes.hp.value";
    if (!u) return;
    const flat = key in u;
    const next = flat ? u[key] : foundry.utils.getProperty(u, key);
    if (next === undefined) return;
    const cur = Number((activity.actor ?? activity.item?.actor)?.system?.attributes?.hp?.value) || 0;
    const costHP = cur - Number(next);
    if (costHP <= 0) return;
    const value = cur - Math.max(1, Math.ceil(costHP * f));
    if (flat) u[key] = value; else foundry.utils.setProperty(u, key, value);
  });
  // Output Burnout: Technique Burnout gives 2 temporary levels of Reduced Output.
  Hooks.on("createActiveEffect", async (effect, options, userId) => {
    if (userId !== game.user.id || !isBurnoutFx(effect) || !optOn("outputBurnout")) return;
    const actor = effect.parent;
    if (actor?.documentName !== "Actor" || actor.getFlag(MODULE_ID, "burnoutRO")) return;
    const level = actorOutput(actor).level;
    const added = Math.min(2, 9 - level);
    if (!added) return;
    await actor.setFlag(MODULE_ID, "burnoutRO", added);
    await setReducedOutput(actor, level + added);
  });
  Hooks.on("deleteActiveEffect", async (effect, options, userId) => {
    if (userId !== game.user.id || !isBurnoutFx(effect) || options?.jjk5eZone) return;
    const actor = effect.parent;
    const added = Number(actor?.getFlag?.(MODULE_ID, "burnoutRO")) || 0;
    if (!added || actor.documentName !== "Actor") return;
    await actor.unsetFlag(MODULE_ID, "burnoutRO");
    await setReducedOutput(actor, (Number(actor.getFlag(MODULE_ID, "reducedOutput")) || 0) - added);
  });
  // RCT moments: reduced from max HP to 0 in one hit; nat 20 after two failed death saves.
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    const hp = foundry.utils.getProperty(changes, "system.attributes.hp.value");
    const temp = foundry.utils.getProperty(changes, "system.attributes.hp.temp");
    if (hp === undefined && temp === undefined) return;
    const cur = actor.system?.attributes?.hp ?? {};
    options.jjk5eHpBefore = { value: Number(cur.value) || 0, max: Number(cur.max) || 0, temp: Number(cur.temp) || 0 };
    // Damage taken (HP or temporary HP went down): pending optional-rule damage changes are used up.
    if ((hp !== undefined && Number(hp) < (Number(cur.value) || 0)) || (temp !== undefined && Number(temp) < (Number(cur.temp) || 0))) {
      options.jjk5eDamaged = true;
    }
  });
  Hooks.on("dnd5e.applyDamage", (actor) => { consumeOptionalDamage(actor).catch((err) => reportError("optional damage", err)); });
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    const b = options?.jjk5eHpBefore;
    if (options?.jjk5eDamaged && userId === game.user.id) consumeOptionalDamage(actor).catch((err) => reportError("optional damage", err));
    if (b && actor.type === "character" && b.max > 0 && b.value >= b.max && (Number(actor.system.attributes?.hp?.value) || 0) <= 0) {
      rctMoment(actor, t("RCT.OneHit")).catch((err) => reportError("rct moment", err));
    }
    if (b && b.value>0 && (Number(actor.system.attributes?.hp?.value) || 0) <= 0) recordFallenShikigami(actor).catch((err) => reportError("totality", err));
    if (userId === game.user.id && foundry.utils.getProperty(changes, "system.attributes.exhaustion") === 0 && actor.getFlag(MODULE_ID, "fightExhaustion")) {
      actor.unsetFlag(MODULE_ID, "fightExhaustion").catch(() => {});
    }
  });
  const deathSave = (actor, roll) => {
    if (!actor || actor.type !== "character") return;
    if ((Number(actor.system.attributes?.death?.failure) || 0) >= 2 && naturalD20(roll) === 20) rctMoment(actor, t("RCT.Nat20")).catch(() => {});
  };
  Hooks.on("dnd5e.rollDeathSaveV2", (rolls, data) => deathSave(data?.subject, rolls));
  Hooks.on("dnd5e.rollDeathSave", (actor, roll) => { if (actor?.documentName === "Actor") deathSave(actor, roll); });
  Hooks.on("updateCombat", (combat, changes) => {
    if ("turn" in (changes ?? {}) || "round" in (changes ?? {})) advanceAmber(combat).catch((err) => reportError("amber", err));
  });
  Hooks.on("dnd5e.postUseActivity", (activity, usageConfig) => { amberActivity(activity, usageConfig).catch((err) => reportError("amber", err)); });
  Hooks.on("dnd5e.postUseActivity", (activity) => { trialActivity(activity).catch((err) => reportError("trial", err)); });
  // "Advance to Stage N" applies the new stage through its activity: the GM removes the previous one and starts its count.
  Hooks.on("createActiveEffect", async (effect, options) => {
    if (!isActiveGM() || options?.jjk5eAmber || !amberStageOf(effect) || effect.parent?.documentName !== "Actor") return;
    const actor = effect.parent;
    for (const e of amberEffects(actor)) if (e.id !== effect.id) await safeDelete(e);
    await effect.update({ "flags.jjk5e.amberRounds": 0, "flags.jjk5e.amberRound": Number(game.combat?.round) || 0 });
    const stage = amberStageOf(effect);
    await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-bolt-lightning"></i> ${esc(effect.name)}</h3><p>${t("Amber.Stage", { stage, extra: AMBER_EXTRA[stage] || "—", n: AMBER_ROUNDS })}</p>`
      + (stage === 5 ? `<p><strong>${t("Amber.Last")}</strong></p>` : "") + `</div>`).catch((err) => reportError("amber", err));
  });
  Hooks.on("dnd5e.restCompleted", async (actor, result) => {
    if (!actor?.isOwner || !result?.longRest) return;
    if (actor.getFlag(MODULE_ID, "clashUsed")) await actor.unsetFlag(MODULE_ID, "clashUsed");
    if (actor.getFlag(MODULE_ID,"recalledShikigami")?.length) await actor.unsetFlag(MODULE_ID,"recalledShikigami");
    if (optOn("totalityAlt") && actor.getFlag(MODULE_ID, "fallenShikigami")?.length) {
      await actor.unsetFlag(MODULE_ID, "fallenShikigami");
      await chat(actor, `<p>${t("Opt.Totality.Back", { name: esc(actor.name) })}</p>`);
    }
  });
  Hooks.on("createItem", (item, options, userId) => { if (userId === game.user.id) checkRepetitive(item).catch((err) => reportError("repetitive", err)); });
  // Totality: dead shikigami cannot come back through the dnd5e summon activity either.
  Hooks.on("dnd5e.preSummon", (activity, profile) => {
    const actor = activity?.actor ?? activity?.item?.actor;
    let name = profile?.name;
    try { name ||= globalThis.fromUuidSync?.(profile?.uuid)?.name; } catch { /* compendium not indexed */ }
    if (!actor || !name || !recallBlocked(actor,name)) return;
    ui.notifications.warn(t(optOn("totalityAlt") ? "Opt.Totality.UntilRest" : "Opt.Totality.Dead"));
    return false;
  });
  // v1.69: Soul Awareness used the same effect kind as Soul Damage; give old awareness effects their own kind.
  if (isActiveGM()) {
    for (const a of game.actors ?? []) {
      for (const e of a.effects ?? []) {
        if (e.flags?.jjk5e?.kind === "soul" && !e.flags?.jjk5e?.soulDamage) e.update({ "flags.jjk5e.kind": "soulAwareness" }).catch(() => {});
      }
    }
  }
  if (midiActive()) {
    Hooks.on("midi-qol.RollComplete", (workflow) => {
      if(!midiCEGuard(workflow)) return;
      calledShotResult(workflow).catch((err) => reportError("called shot", err));
      coupResult(workflow).catch((err) => reportError("coup", err));
      if (optOn("executionEvasion") && /Executioner|Verdugo/i.test(workflow?.activity?.name ?? "")) {
        for (const tk of workflow.hitTargets ?? []) {
          const a = asToken(tk)?.actor;
          if (a) chat(a, `<p><strong>${t("Opt.executionEvasion.Name")}</strong>: ${t("Opt.Evasion.Offer", { name: esc(a.name) })}</p>
            <button type="button" data-jjk5e-evade="${esc(a.uuid)}">${t("Opt.executionEvasion.Name")}</button>`, privateTo(a));
        }
      }
    });
  }
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-ce-undo]") ?? []) {
      // Only the client that made the change keeps its undo record; elsewhere, or once superseded, the button is hidden.
      let actor = null;
      try { actor = fromUuidSync(b.dataset.jjk5eCeUndo); } catch { actor = null; }
      if (!actor?.isOwner || CE_UNDO.get(actor.uuid)?.id !== b.dataset.undoId) { b.remove(); continue; }
      b.addEventListener("click", async (ev) => {
        ev.preventDefault();
        if (await undoLastCE(actor, b.dataset.undoId)) b.remove();
      });
    }
    for (const b of html?.querySelectorAll?.("[data-jjk5e-rct]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const doc = await fromUuid(b.dataset.jjk5eRct).catch(() => null);
      const actor = doc?.actor ?? doc;
      if (!actor?.isOwner) return;
      b.disabled = true;
      if (b.dataset.mode === "decline") {
        if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
        await recordRCTDecision(actor, "declined", b.dataset.why ?? "");
        if (actor.getFlag(MODULE_ID, "rctChance")) await actor.unsetFlag(MODULE_ID, "rctChance");
        await chat(actor, `<p><i class="fas fa-heart-crack"></i> ${t("RCT.Declined", { name: esc(actor.name) })}</p>`, { whisper: game.users.filter((u) => u.isGM).map((u) => u.id) });
      } else if (b.dataset.mode === "grant") await unlockRCT(actor, t("RCT.ByGM"));
      else if (b.dataset.mode === "allow") {
        await actor.setFlag(MODULE_ID, "rctChance", true);
        await chat(actor, `<p><i class="fas fa-heart-pulse"></i> ${t("RCT.Allowed", { name: esc(actor.name) })}</p>`);
      } else await rollRCTAwakening(actor);
    });
    for (const b of html?.querySelectorAll?.("[data-jjk5e-awaken]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
      const doc = await fromUuid(b.dataset.jjk5eAwaken).catch(() => null);
      const actor = await fromUuid(b.dataset.actor).catch(() => null);
      if (!doc || !actor) return;
      if (actor.items.some((i) => normName(baseName(i)) === normName(baseName(doc)))) { b.disabled = true; return; }
      const missing = missingPrereqs(actor, doc);
      if (missing.length) return ui.notifications.warn(`${doc.name}: ${missing.join(", ")}`);
      b.disabled = true;
      await addWithAdvancement(actor, doc);
    });
    for (const b of html?.querySelectorAll?.("[data-jjk5e-swap]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const item = await fromUuid(b.dataset.jjk5eSwap).catch(() => null);
      const actor = item?.parent;
      if (!actor?.isOwner) return;
      if (await pickFeat(actor, t("Opt.Repeat.Swap"))) { await item.delete(); b.disabled = true; }
    });
    for (const b of html?.querySelectorAll?.("[data-jjk5e-evade]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const doc = await fromUuid(b.dataset.jjk5eEvade).catch(() => null);
      const actor = doc?.actor ?? doc;
      if (actor?.isOwner) { b.disabled = true; await executionEvasion(actor); }
    });
  });
});

/* ---- v1.69: automation status on JJK item sheets ---- */

function addAutomationBanner(app, element) {
  const item = app?.document ?? app?.item;
  const fl = item?.flags?.jjk5e;
  const root = element?.querySelector ? element : element?.[0];
  if (!fl || !root?.querySelector || item.documentName !== "Item") return;
  root.querySelector(".jjk-auto-banner")?.remove();
  const status = fl.automation;
  if (!status) return;
  const div = document.createElement("div");
  div.className = `jjk-auto-banner ${status}`;
  div.innerHTML = `<i class="fas ${status === "automated" ? "fa-circle-check" : "fa-hand"}"></i> <strong>JJK 5e</strong> · `
    + `${t(`Automation.${status}`)}${fl.automationNotes ? ` — ${esc(fl.automationNotes)}` : ""}`;
  const anchor = root.querySelector(".tab[data-tab='description'], .tab.description, .window-content");
  anchor?.prepend(div);
}
for (const h of ["renderItemSheet5e", "renderItemSheetV2"]) {
  Hooks.on(h, (app, element) => { try { addAutomationBanner(app, element); } catch (err) { console.error(`${MODULE_ID} | banner`, err); } });
}

/* ---- v1.70: write effect keys in the current dnd5e format ---- */

/** Rewrite deprecated effect keys with the system's own shim table (dnd5e 6.x). Older dnd5e: no table, no change. */
function modernChange(change) {
  const AE = CONFIG.ActiveEffect?.documentClass;
  const table = AE?.SHIM_FIELDS;
  if (!table || !change?.key) return change;
  let shim = table[change.key];
  if (!shim) {
    const m = change.key.match(/^system\.(abilities|skills|tools)\.(\w+)\.bonuses\.(check|save)$/);
    if (m) shim = { key: `system.${m[1]}.${m[2]}.${m[1] === "abilities" ? `${m[3]}.` : ""}roll.bonus` };
  }
  if (!shim) return jjkModernChange(change);
  const out = { ...change, key: shim.key };
  if (shim.type !== undefined) {
    if (change.type !== undefined || change.mode === undefined) out.type = shim.type;
    if (change.mode !== undefined && TYPE_MODES[shim.type] !== undefined) out.mode = TYPE_MODES[shim.type];
  }
  if (shim.value !== undefined) out.value = shim.value;
  return out;
}
/** JJK pack keys that dnd5e 6 no longer reads (audit v1.95):
 * - system.attributes.movement.all: dnd5e 6 keeps speeds in movement.speeds, so a MULTIPLY on "all" changed nothing
 *   and DAE's custom handler only reaches top-level numbers. dnd5e's own movement.multiplier scales every speed.
 * - system.traits.{dr,di,dv}.all: written as the native "ALL" damage type, independent of DAE's field mapping. */
const AE_MODE = { CUSTOM: 0, MULTIPLY: 1, ADD: 2, OVERRIDE: 5 };
/** Foundry 14 changes may carry `type` ("multiply") instead of `mode` (1): read either, write back in the same form. */
const changeMode = (c) => c?.mode !== undefined && c?.mode !== null ? Number(c.mode) : (TYPE_MODES[c?.type] ?? NaN);
function withMode(change, mode) {
  const out = { ...change };
  if (change.mode !== undefined || change.type === undefined) out.mode = mode;
  if (change.type !== undefined) out.type = MODE_TYPES[mode];
  return out;
}
function jjkModernChange(change) {
  const mode = changeMode(change);
  if (change.key === "system.attributes.movement.all") {
    const n = Number(String(change.value ?? "").trim());
    if (mode === AE_MODE.MULTIPLY && Number.isFinite(n)) return { ...change, key: "system.attributes.movement.multiplier" };
    if (mode === AE_MODE.CUSTOM && n === 0 && String(change.value).trim() !== "") return { ...withMode(change, AE_MODE.OVERRIDE), key: "system.attributes.movement.multiplier", value: "0" };
    return change;
  }
  const trait = change.key.match(/^system\.traits\.(dr|di|dv)\.all$/);
  if (trait && !["0", "false", ""].includes(String(change.value ?? "").trim().toLowerCase())) {
    return { ...withMode(change, AE_MODE.ADD), key: `system.traits.${trait[1]}.value`, value: "ALL" };
  }
  return change;
}
/** dnd5e 6 rebuilds attributes.exhaustion from its exhaustion effect after effects apply, so an effect that ADDs
 * exhaustion did nothing. Move the amount to flags.jjk5e.tempExhaustion; real levels are added while the effect lasts. */
function exhaustionToFlag(data) {
  const out = {};
  let total = 0;
  for (const path of ["system.changes", "changes"]) {
    const list = foundry.utils.getProperty(data ?? {}, path);
    if (!Array.isArray(list)) continue;
    const keep = list.filter((c) => {
      if (c?.key !== "system.attributes.exhaustion" || changeMode(c) !== AE_MODE.ADD) return true;
      total += Math.trunc(Number(c.value)) || 0;
      return false;
    });
    if (keep.length !== list.length) out[path] = keep;
  }
  if (total > 0) out["flags.jjk5e.tempExhaustion"] = Math.min(6, total);
  return out;
}
async function tempExhaustion(effect, on, userId) {
  const amount = Number(effect?.flags?.jjk5e?.tempExhaustion) || 0;
  const actor = effect?.parent;
  if (!amount || actor?.documentName !== "Actor" || userId !== game.user.id || !actor.isOwner) return;
  const key = `tempExhaustion.${effect.id}`;
  const cur = Number(actor.system?.attributes?.exhaustion) || 0;
  if (on) {
    if (effect.disabled || actor.getFlag(MODULE_ID, key)) return;
    const next = Math.min(cur + amount, 6);
    await actor.setFlag(MODULE_ID, key, Math.max(1, next - cur));
    if (next !== cur) await actor.update({ "system.attributes.exhaustion": next });
  } else {
    const added = Number(actor.getFlag(MODULE_ID, key)) || 0;
    if (!added) return;
    await actor.unsetFlag(MODULE_ID, key);
    await actor.update({ "system.attributes.exhaustion": Math.max(0, cur - added) });
  }
}
function modernChanges(list) {
  if (!Array.isArray(list)) return null;
  let changed = false;
  const out = list.map((c) => { const n = modernChange(c); if (n !== c) changed = true; return n; });
  return changed ? out : null;
}
function modernEffectData(data) {
  const sys = data?.["system.changes"] ?? data?.system?.changes;
  const top = data?.changes;
  const a = modernChanges(sys), b = modernChanges(top);
  const upd = {};
  if (a) upd["system.changes"] = a;
  if (b) upd.changes = b;
  // Exhaustion is read from the already modernised lists so both rewrites land together.
  const ex = exhaustionToFlag({ system: { changes: a ?? sys }, changes: b ?? top });
  if (ex["system.changes"]) upd["system.changes"] = ex["system.changes"];
  if (ex.changes) upd.changes = ex.changes;
  if (ex["flags.jjk5e.tempExhaustion"]) upd["flags.jjk5e.tempExhaustion"] = ex["flags.jjk5e.tempExhaustion"];
  return upd;
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e" || !CONFIG.ActiveEffect?.documentClass?.SHIM_FIELDS) return;
  Hooks.on("preCreateActiveEffect", (effect, data) => {
    try { const upd = modernEffectData(data); if (Object.keys(upd).length) effect.updateSource(upd); } catch (err) { console.warn(`${MODULE_ID} | effect keys`, err); }
  });
  Hooks.on("createActiveEffect", (effect, options, userId) => { tempExhaustion(effect, true, userId).catch((err) => console.warn(`${MODULE_ID} | temporary exhaustion`, err)); });
  Hooks.on("deleteActiveEffect", (effect, options, userId) => { tempExhaustion(effect, false, userId).catch((err) => console.warn(`${MODULE_ID} | temporary exhaustion`, err)); });
  Hooks.on("updateActiveEffect", (effect, changes, options, userId) => {
    if (!("disabled" in (changes ?? {}))) return;
    tempExhaustion(effect, !changes.disabled, userId).catch((err) => console.warn(`${MODULE_ID} | temporary exhaustion`, err));
  });
  Hooks.on("preUpdateActiveEffect", (effect, changes) => {
    try {
      const upd = modernEffectData(changes);
      for (const [k, v] of Object.entries(upd)) {
        if (Object.hasOwn(changes, k)) changes[k] = v;
        else foundry.utils.setProperty(changes, k, v);
      }
    } catch (err) { console.warn(`${MODULE_ID} | effect keys`, err); }
  });
  Hooks.on("preCreateItem", (item, data) => {
    if (!data?.flags?.jjk5e || !Array.isArray(data.effects)) return;
    try {
      let touched = false;
      const effects = data.effects.map((e) => {
        const upd = modernEffectData(e);
        if (!Object.keys(upd).length) return e;
        touched = true;
        const copy = foundry.utils.deepClone(e);
        for (const [k, v] of Object.entries(upd)) foundry.utils.setProperty(copy, k, v);
        return copy;
      });
      if (touched) item.updateSource({ effects });
    } catch (err) { console.warn(`${MODULE_ID} | item effect keys`, err); }
  });
});

/* ---- v1.72: Midi-QOL full automation preset for JJK (attack → hit check → damage; saves rolled automatically) ---- */

/** Wanted Midi workflow values. Only keys that already exist in this Midi version's config are written. */
const MIDI_AUTO = {
  autoRollAttack: true, autoCheckHit: "all", autoRollDamage: "onHit", autoCheckSaves: "allShow",
  autoApplyDamage: "yesCard", autoTarget: "wallsBlock", playerRollSaves: "none", rollNPCSaves: "auto",
  gmAutoAttack: true, gmAutoDamage: "onHit", gmAutoFastForwardAttack: true, gmAutoFastForwardDamage: true,
  autoItemEffects: "applyRemove", allowUseMacro: true
};
const MIDI_FF = ["attack", "damage"];

function midiConfig() {
  try { return foundry.utils.deepClone(game.settings.get("midi-qol", "ConfigSettings") ?? null); } catch { return null; }
}

function midiAutoPlan(cs) {
  const plan = {};
  for (const [k, v] of Object.entries(MIDI_AUTO)) {
    if (!(k in cs)) continue;
    if (typeof cs[k] !== typeof v) continue; // different meaning in this Midi version: leave it
    if (cs[k] !== v) plan[k] = v;
  }
  for (const k of ["autoFastForward", "gmAutoFastForward"]) {
    if (!(k in cs)) continue;
    if (Array.isArray(cs[k])) { const merged = [...new Set([...cs[k], ...MIDI_FF])]; if (merged.length !== cs[k].length) plan[k] = merged; }
    else if (typeof cs[k] === "boolean" && !cs[k]) plan[k] = true;
  }
  return plan;
}

async function midiAutomate() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  if (!midiActive()) return ui.notifications.warn(t("Midi.NotActive"));
  const cs = midiConfig();
  if (!cs) return ui.notifications.warn(t("Midi.NoConfig"));
  const plan = midiAutoPlan(cs);
  if (!Object.keys(plan).length) return ui.notifications.info(t("Midi.Already"));
  const rows = Object.entries(plan).map(([k, v]) => `<li><code>${esc(k)}</code>: ${esc(JSON.stringify(cs[k]))} → <strong>${esc(JSON.stringify(v))}</strong></li>`).join("");
  if (!(await confirmDialog(t("Midi.Title"), `<p>${t("Midi.Confirm")}</p><ul>${rows}</ul><p class="hint">${t("Midi.Backup")}</p>`))) return;
  await game.settings.set(MODULE_ID, "midiBackup", Object.fromEntries(Object.keys(plan).map((k) => [k, cs[k]])));
  await game.settings.set("midi-qol", "ConfigSettings", foundry.utils.mergeObject(cs, plan, { inplace: false }));
  ui.notifications.info(t("Midi.Done", { n: Object.keys(plan).length }));
}

async function midiRestore() {
  if (!game.user.isGM) return;
  const backup = game.settings.get(MODULE_ID, "midiBackup") ?? {};
  const cs = midiConfig();
  if (!cs || !Object.keys(backup).length) return ui.notifications.info(t("Midi.NoBackup"));
  await game.settings.set("midi-qol", "ConfigSettings", foundry.utils.mergeObject(cs, backup, { inplace: false }));
  await game.settings.set(MODULE_ID, "midiBackup", {});
  ui.notifications.info(t("Midi.Restored"));
}

Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "midiBackup", { scope: "world", config: false, type: Object, default: {} });
});
Object.assign(PANEL_ACTIONS, { midiAuto: () => midiAutomate(), midiRestore: () => midiRestore() });
// 2.15: the GM tab reaches the setup, health check and group save of jjk-setup.mjs / jjk-bridges.mjs.
Object.assign(PANEL_ACTIONS, {
  openHealth: () => game.modules.get(MODULE_ID)?.api?.setup?.openHealth?.(),
  openSetup: () => game.modules.get(MODULE_ID)?.api?.setup?.openSetup?.(),
  groupSave: () => game.modules.get(MODULE_ID)?.api?.bridges?.promptGroupSave?.()
});
// 2.22: world-wide Summoning Manager and Binding Vow Manager for the GM.
Object.assign(PANEL_ACTIONS, { summonsWorld: () => openSummons(null), vowsWorld: () => openVowManager() });
for (const a of ["openHealth", "openSetup", "groupSave", "summonsWorld", "vowsWorld"]) GM_PANEL_ACTIONS.add(a);
GM_PANEL_ACTIONS.add("midiAuto"); GM_PANEL_ACTIONS.add("midiRestore");
MENU_ACTIONS.splice(MENU_ACTIONS.length - 1, 0, ["midiAuto", "fa-solid fa-wand-magic-sparkles", "Midi.Title", () => midiAutomate(), true]);

/* ---- v1.73: Domain Clash as a reaction ---------------------------------------------------- */
/* Rule (Domain Clashes): when a creature expands its domain, you can use your reaction to expand yours as well.
 * Non-lethal domains: a lethal domain cannot be opened as a reaction to a non-lethal one; a non-lethal domain can
 * answer a lethal one. The active GM offers the reaction to the owners of every eligible creature on the scene. */

/** The Domain Expansion item and activity of an actor (full domains first, then Incomplete Domain). */
function domainActivityOf(actor) {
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
    if (!a || a.flags?.jjk5e?.barrierMarker || seen.has(a.uuid)) continue;
    seen.add(a.uuid);
    if (!clashBlocker(a, opener)) out.push(a);
  }
  return out;
}

/** Users who decide for this actor: its active player owners, else the GM. */
function deciders(actor) {
  const players = game.users.filter((u) => u.active && !u.isGM && actor.testUserPermission?.(u, "OWNER"));
  const gm = game.users.activeGM ?? game.users.find((u) => u.isGM && u.active);
  return players.length ? players.map((u) => u.id) : gm ? [gm.id] : [];
}

// One persisted response window per expansion; expires on turn advance or after 120 seconds.
function reactionWindow(opener) {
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
async function processClashDecision(operation, actor, data, user) {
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
async function settleReactionWindow(opener) {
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
async function offerDomainClash(opener) {
  if (!isActiveGM()) return;
  const state = getDomain(opener);
  if (!state?.open || !state.openingId || !state.sceneId ||
      opener.getFlag(MODULE_ID, "domainReactionWindow")?.openingId === state.openingId) return;
  const candidates = clashCandidates(opener);
  const combat = game.combat;
  const sceneId = combat?.scene?.id ?? (typeof combat?.scene === "string" ? combat.scene : combat?.sceneId);
  const sameCombat = combat?.id && sceneId === state.sceneId;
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
async function promptDomainClash({ actorUuid, opener, openerUuid, openingId }) {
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
async function reactDomainClash(actor, openerUuid = null, openingId = null) {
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
function rivalDomainFor(actor, openerUuid = null, openingId = null, pendingOnly = false) {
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

Object.assign(PANEL_ACTIONS, { domainClash: (actor) => reactDomainClash(actor), fall: (actor) => fallDamage(actor),
  schoolEdit: (actor) => editSchool(actor), schoolYear: (actor) => advanceSchoolYear(actor),
  schoolOpen: async (actor, target) => { const a = await fromUuid(target.dataset.uuid).catch(() => null); a?.sheet?.render(true); } });

/* ---- Jujutsu High: students, school year and teachers ---------------------------------------- */

const SCHOOLS = ["tokyo", "kyoto"];
function getSchool(actor) {
  const s = actor?.getFlag?.(MODULE_ID, "school") ?? {};
  return { school: SCHOOLS.includes(s.school) ? s.school : "", role: ["student", "teacher"].includes(s.role) ? s.role : "",
    year: clamp(Number(s.year) || 1, 1, 3), teacher: typeof s.teacher === "string" ? s.teacher : "", graduated: !!s.graduated };
}
const schoolActors = () => (game.actors?.contents ?? [...(game.actors ?? [])]).filter((a) => a.type === "character" && getSchool(a).role);
const teachersOf = (school) => schoolActors().filter((a) => getSchool(a).role === "teacher" && (!school || getSchool(a).school === school));
const studentsOf = (teacher) => schoolActors().filter((a) => getSchool(a).role === "student" && getSchool(a).teacher === teacher?.uuid);
function teacherOf(actor) {
  const uuid = getSchool(actor).teacher;
  if (!uuid) return null;
  try { return fromUuidSync(uuid); } catch { return null; }
}
/** "2.º año · Tokio", "Profesor · Kioto", "Graduado · Tokio" (short = without the school). */
function schoolLabel(actor, short = false) {
  const s = getSchool(actor);
  if (!s.role) return "";
  const role = s.role === "teacher" ? t("School.Teacher") : s.graduated ? t("School.Graduated") : t("School.YearN", { n: s.year });
  return short || !s.school ? role : `${role} · ${t(`School.Name.${s.school}`)}`;
}

function schoolPanel(actor, gm) {
  const s = getSchool(actor);
  const teacher = s.role === "student" ? teacherOf(actor) : null;
  const students = s.role === "teacher" ? studentsOf(actor).sort((a, b) => getSchool(a).year - getSchool(b).year || a.name.localeCompare(b.name)) : [];
  const link = (a, extra = "") => `<li class="jjk-clickable" data-action="schoolOpen" data-uuid="${esc(a.uuid)}" tabindex="0" role="button">${esc(a.name)}${extra}</li>`;
  return `<fieldset class="jjk-school"><legend>${t("School.Title")}</legend>
    ${s.role ? `<div class="jjk-row"><span class="jjk-chip on ${s.role === "teacher" ? "gold" : ""}"><i class="fas fa-${s.role === "teacher" ? "chalkboard-user" : "graduation-cap"}"></i> ${esc(schoolLabel(actor))}</span></div>` : `<p class="jjk-note">${t("School.None")}</p>`}
    ${s.role === "student" ? `<p class="jjk-note">${t("School.TeacherIs")}: ${teacher ? `<strong>${esc(teacher.name)}</strong>` : "—"}</p>` : ""}
    ${s.role === "teacher" ? `<p class="jjk-lbl">${t("School.Students")} (${students.length})</p>${students.length ? `<ul class="jjk-list">${students.map((a) => link(a, ` <em>${esc(schoolLabel(a, true))}</em>`)).join("")}</ul>` : `<p class="jjk-note">—</p>`}` : ""}
    <div class="jjk-grid">${pbtn("schoolEdit", "fas fa-school", t("School.Edit"))}
      ${gm && s.role === "student" && !s.graduated ? pbtn("schoolYear", "fas fa-forward-step", s.year >= 3 ? t("School.Graduate") : t("School.NextYear")) : ""}</div></fieldset>`;
}

async function editSchool(actor) {
  actor = requireActor(actor);
  if (!actor?.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  const s = getSchool(actor);
  const opt = (v, label, cur) => `<option value="${v}" ${String(cur) === String(v) ? "selected" : ""}>${esc(label)}</option>`;
  const teachers = teachersOf("").filter((a) => a.uuid !== actor.uuid);
  const content = `<label>${t("School.School")}<select name="school">${opt("", t("School.NoSchool"), s.school)}${SCHOOLS.map((k) => opt(k, t(`School.Name.${k}`), s.school)).join("")}</select></label>
    <label>${t("School.Role")}<select name="role">${opt("", t("School.NoRole"), s.role)}${opt("student", t("School.Student"), s.role)}${opt("teacher", t("School.Teacher"), s.role)}</select></label>
    <label>${t("School.Year")}<select name="year">${[1, 2, 3].map((n) => opt(n, t("School.YearN", { n }), s.year)).join("")}</select></label>
    <label>${t("School.TeacherIs")}<select name="teacher">${opt("", "—", s.teacher)}${teachers.map((a) => opt(a.uuid, `${a.name}${getSchool(a).school ? ` (${t(`School.Name.${getSchool(a).school}`)})` : ""}`, s.teacher)).join("")}</select></label>
    ${game.user.isGM ? `<label class="jjk-check"><input type="checkbox" name="graduated" ${s.graduated ? "checked" : ""}> ${t("School.Graduated")}</label>` : ""}
    <p class="hint">${t("School.Hint")}</p>`;
  const res = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: `${t("School.Title")} — ${actor.name}`, icon: "fas fa-school" },
    rejectClose: false, content, ok: { label: t("Common.Save"), callback: (e, b) => { const f = b.form.elements;
      return { school: f.school.value, role: f.role.value, year: Number(f.year.value), teacher: f.teacher.value, graduated: f.graduated ? f.graduated.checked : s.graduated }; } } });
  if (!res) return false;
  const next = { school: SCHOOLS.includes(res.school) ? res.school : "", role: ["student", "teacher"].includes(res.role) ? res.role : "",
    year: clamp(res.year, 1, 3), teacher: res.role === "student" ? res.teacher : "", graduated: res.role === "student" && !!res.graduated };
  if (!next.role) { await actor.unsetFlag(MODULE_ID, "school"); refreshPanels(actor); return true; }
  await actor.setFlag(MODULE_ID, "school", next);
  refreshPanels(actor);
  return true;
}

Hooks.once("ready", () => {
  // A student's school or teacher changed: open panels (e.g. the teacher's list of students) refresh.
  Hooks.on("updateActor", (actor, changes) => {
    if (!foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.school`) && !foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.-=school`)) return;
    for (const app of PANELS.values()) renderSoon(app);
  });
});

/** GM: the student moves up a school year (after the 3rd they graduate). With Yearly Progression, it is offered too. */
async function advanceSchoolYear(actor) {
  actor = requireActor(actor);
  if (!actor || !game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const s = getSchool(actor);
  if (s.role !== "student" || s.graduated) return false;
  const next = s.year >= 3 ? { ...s, graduated: true } : { ...s, year: s.year + 1 };
  await actor.setFlag(MODULE_ID, "school", next);
  await chat(actor, `<p><i class="fas fa-graduation-cap"></i> ${t(next.graduated ? "School.GraduatedMsg" : "School.NextYearMsg", { name: esc(actor.name), n: next.year })}</p>`);
  if (optOn("yearlyProgression")) await yearlyProgression(actor);
  refreshPanels(actor);
  return true;
}

/** Falling (Rules of Thumb): one die per 10 ft (max 200 ft) sized by the creature; it lands prone unless it took no damage. */
const FALL_DIE = { tiny: "1", sm: "1d4", med: "1d6", lg: "1d8", huge: "1d10", grg: "1d12" };
async function fallDamage(actor, feet = null) {
  actor = requireActor(actor);
  if (!actor) return null;
  if (feet === null) feet = await promptNumber(t("Fall.Name"), t("Fall.Prompt"), 30);
  feet = Math.min(200, Math.max(0, Math.floor(Number(feet) || 0)));
  const n = Math.floor(feet / 10);
  if (!n) return 0;
  const die = FALL_DIE[actor.system?.traits?.size] ?? "1d6";
  const formula = die === "1" ? `${n}` : `${n}${die.slice(1)}`;
  const roll = await new Roll(formula).evaluate();
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: t("Fall.Flavor", { feet, formula }) });
  const before = Number(actor.system?.attributes?.hp?.value) + (Number(actor.system?.attributes?.hp?.temp) || 0);
  if (typeof actor.applyDamage === "function") await actor.applyDamage([{ value: roll.total, type: "bludgeoning" }]);
  const after = Number(actor.system?.attributes?.hp?.value) + (Number(actor.system?.attributes?.hp?.temp) || 0);
  if (!(after >= before) && typeof actor.toggleStatusEffect === "function" && !actor.statuses?.has?.("prone")) {
    await actor.toggleStatusEffect("prone", { active: true });
  }
  return roll.total;
}

Hooks.once("ready", () => {
  // Persisted windows are reconciled on turn change, login and periodic GM-only expiry.
  // The periodic pass only reads scenes someone is on (active or viewed); login and turn changes scan them all.
  const settleWindows = (all = true) => {
    if (!isActiveGM()) return;
    const viewed = new Set(game.users?.map?.((u) => u.viewedScene).filter(Boolean) ?? []);
    const scenes = [...(game.scenes ?? [])].filter((scene) => all || scene.active || viewed.has(scene.id));
    const actors = [...(game.actors?.contents ?? []), ...scenes.flatMap((scene) => [...(scene.tokens ?? [])].filter((tk) => !tk.actorLink).map((tk) => tk.actor))];
    const pending = [...new Map(actors.filter((a) => a?.uuid && a.getFlag(MODULE_ID, "domainReactionWindow")?.status === "open").map((a) => [a.uuid, a])).values()];
    if (pending.length) return queueDomainWork(async () => {
      for (const actor of pending) {
        try { await settleReactionWindow(actor); } catch (err) { reportError("domain window",err); }
      }
    });
  };
  Hooks.on("updateCombat", (combat, changes) => { if ("round" in changes || "turn" in changes) return settleWindows(); });
  Hooks.on("userConnected", () => settleWindows());
  setInterval(() => { settleWindows(false)?.catch?.((err) => reportError("domain recovery",err)); }, 5000);
  settleWindows();
  game.socket?.on?.(`module.${MODULE_ID}`, (msg) => {
    if (msg?.type !== "jjkClashOffer" || !msg.users?.includes(game.user.id)) return;
    promptDomainClash(msg).catch((err) => reportError("clash prompt", err));
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-clash]") ?? []) b.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const doc = await fromUuid(b.dataset.jjk5eClash).catch(() => null);
      const actor = doc?.actor ?? doc;
      if (!actor?.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
      b.disabled = true;
      try {
        if (!b.dataset.jjk5eOpener || !b.dataset.jjk5eOpening) return ui.notifications.warn(t("Clash.Expired"));
        await reactDomainClash(actor, b.dataset.jjk5eOpener, b.dataset.jjk5eOpening);
      } finally { b.disabled = false; }
    });
  });
});

/* ---- Sealed Ink for module content tables (journals, item descriptions, roll tables) ---------- */

/** True when a document comes from this module's compendiums or carries its data. */
function isModuleDoc(doc) {
  for (let d = doc, i = 0; d && i < 4; d = d.parent, i++) {
    const src = String(d._stats?.compendiumSource ?? d.flags?.core?.sourceId ?? "");
    if (String(d.pack ?? "").startsWith(`${MODULE_ID}.`) || src.startsWith(`Compendium.${MODULE_ID}.`) || d.flags?.[MODULE_ID]) return true;
  }
  return false;
}
/** Mark the tables of a module document so styles/jjk5e.css draws them in Sealed Ink. */
function inkTables(app, element) {
  const doc = app?.document;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app?.element);
  if (!doc || !root?.querySelectorAll || !isModuleDoc(doc)) return;
  if (doc.documentName === "RollTable") root.classList.add("jjk5e-rolltable");
  markInkTables(root);
  // Journal pages can render after the sheet's hook: watch for tables that arrive later.
  if (!app._jjkInkObserver && typeof MutationObserver === "function") {
    let queued = false;
    app._jjkInkObserver = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; markInkTables(root); });
    });
    app._jjkInkObserver.observe(root, { childList: true, subtree: true });
  }
}
function markInkTables(root) {
  for (const table of root.querySelectorAll("table")) {
    if (table.closest(".jjk5e-ui") || table.classList.contains("jjk-ink-table")) continue;
    table.classList.add("jjk-ink-table");
    // A first column of dice ranges (1, 2–3, 01–05…) marks a lookup table: rows get the hover cue.
    const cells = [...table.querySelectorAll("tbody tr > td:first-child")].map((td) => td.textContent.trim());
    if (cells.length && cells.every((c) => /^\d{1,3}(?:\s*[–-]\s*\d{1,3})?$/.test(c))) table.classList.add("jjk-ink-roll");
  }
}
Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  Hooks.on("renderApplicationV2", (app, element) => {
    try { keyboardActions(element instanceof HTMLElement ? element : element?.[0]); } catch (err) { reportError("keyboard actions", err); }
    try { inkTables(app, element); } catch (err) { reportError("ink tables", err); }
    try { fitTablesIn(app, element); } catch (err) { reportError("adaptive tables", err); }
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    try { if (html?.querySelector?.("table")) fitTables(html); } catch (err) { reportError("adaptive tables", err); }
  });
  // Session statistics: count each new opening once (GM).
  // The last counted opening is stored with the stats, so a reload or a later state update never counts it twice.
  Hooks.on("updateActor", (actor, changes) => {
    if (!isActiveGM() || !foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.domainState`)) return;
    const s = getDomain(actor);
    if (!s?.open || !s.openingId || actor.getFlag(MODULE_ID, "sessionStats")?.lastOpening === s.openingId) return;
    bumpStat(actor, "domains", 1, { lastOpening: s.openingId }).catch(() => null);
  });
  // Total Mastery: follow the domain state on the owner's client (the GM writes the state).
  Hooks.on("updateActor", (actor, changes) => {
    if (!foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.domainState`) && !foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.-=domainState`)) return;
    const owner = game.users?.find?.((u) => u.active && !u.isGM && actor.testUserPermission?.(u, "OWNER")) ?? game.users?.activeGM;
    if (owner?.id !== game.user.id) return;
    const s = getDomain(actor);
    const on = !!s?.open && !s.incomplete && (Number(s.refinement) || 0) >= 1000;
    setMasteryActivations(actor, on).catch((err) => reportError("total mastery", err));
  });
  // Weak spot hole: losing the concentration effect closes it.
  Hooks.on("deleteActiveEffect", (effect) => {
    const f = effect.flags?.jjk5e;
    if (!isActiveGM() || f?.kind !== "domainWeakHole") return;
    queueDomainWork(async () => {
      const caster = await domainActor(f.casterUuid), st = getDomain(caster);
      const seeker = effect.parent;
      if (!st?.open || st.openingId !== f.openingId || !(st.weakHole ?? []).includes(seeker?.uuid)) return;
      await setDomain(caster, { ...st, weakHole: st.weakHole.filter((u) => u !== seeker.uuid) });
      await chat(seeker, `<p><i class="fas fa-door-closed"></i> ${t("Domain.WeakHoleClosed", { name: esc(seeker.name), domain: esc(caster.name) })}</p>`).catch(() => null);
    }).catch((err) => reportError("weak hole", err));
  });
  // Domain opening card: the expansion blast is the GM's call (who was chosen, who was not).
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const button = html?.querySelector?.("[data-jjk-domain-card=outside]");
    if (!button) return;
    if (!game.user.isGM) { button.hidden = true; return; }
    button.addEventListener("click", async (ev) => {
      ev.preventDefault();
      const caster = await domainActor(button.dataset.actor);
      if (caster) await promptOutsideBlast(caster, button.dataset.openingId).catch((err) => reportError("domain blast", err));
    });
  });
  // Quicker Expansion (200) and Total Mastery (1000): the domain activity's activation follows the refinement.
  Hooks.on("updateActor", (actor, changes, options, userId) => {
    if (userId === game.user.id && foundry.utils.hasProperty(changes, `flags.${MODULE_ID}.refinement`)) syncDomainActivation(actor).catch((err) => reportError("domain activation", err));
  });
});

/** Rows, chips and links with a data-action respond to Enter/Space like buttons and are reachable with Tab. */
const KEY_CLICKABLE = "[data-action]:not(button, input, select, textarea, option, a[href], form)";
function keyboardActions(root) {
  if (!root?.matches?.(".jjk5e-ui")) return;
  for (const el of root.querySelectorAll(KEY_CLICKABLE)) {
    if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
    if (!el.hasAttribute("role")) el.setAttribute("role", "button");
  }
  if (root.dataset.jjkKeys) return;
  root.dataset.jjkKeys = "1";
  root.addEventListener("keydown", (ev) => {
    // Already handled by a row's own key listener (career, school lists): do not click twice.
    if ((ev.key !== "Enter" && ev.key !== " ") || ev.defaultPrevented) return;
    // A real control (button, link, field) handles its own keys, even inside a clickable row.
    if (ev.target?.closest?.("button, a[href], input, select, textarea") && ev.target !== ev.target.closest?.(KEY_CLICKABLE)) return;
    const el = ev.target?.closest?.(KEY_CLICKABLE);
    if (!el || !root.contains(el)) return;
    ev.preventDefault(); ev.stopPropagation();
    el.click();
  });
}

/* ---- Adaptive tables: every module table follows its window's width and the chosen view ------ */

const TABLE_VIEWS = ["auto", "comfortable", "compact", "stacked", "scroll"];
/** Where a table belongs to the module: its windows, Sealed Ink surfaces, ink tables and JJK cards. */
const FIT_SCOPE = ".jjk5e-ui, .jjk-sealed-surface, .jjk-sealed-sheet, .jjk5e-rolltable, .jjk5e-card, .jjk-sealed-chat";
function tableView() {
  try { const v = setting("tableView"); return TABLE_VIEWS.includes(v) ? v : "auto"; } catch { return "auto"; }
}
/** Header text for each column, following colspan, from <thead> or a first row made only of <th>. */
function tableHeads(table) {
  const row = table.tHead?.rows?.[0] ?? [...(table.rows ?? [])].find((r) => r.cells.length && [...r.cells].every((c) => c.tagName === "TH"));
  if (!row) return { row: null, heads: [] };
  const heads = [];
  for (const cell of row.cells) for (let i = 0; i < (Number(cell.colSpan) || 1); i++) heads.push(cell.textContent.trim().replace(/\s+/g, " "));
  return { row, heads };
}
/** Wrap a table in a sized scroll container and label its cells so the stacked view can show the column name. */
function fitTable(table) {
  // Never touch a table being edited: the wrapper or the labels would be saved into the document.
  if (table.closest("[contenteditable=true], prose-mirror, .editor-content.editable, textarea")) return false;
  let wrap = table.parentElement;
  if (!wrap?.classList?.contains("jjk-table-wrap")) {
    wrap = document.createElement("div");
    wrap.className = "jjk-table-wrap";
    table.before(wrap);
    wrap.append(table);
  }
  const { row, heads } = tableHeads(table);
  let cols = heads.length;
  for (const tr of table.rows ?? []) {
    if (tr === row) continue;
    let col = 0;
    for (const cell of tr.cells) {
      const label = heads[col];
      if (label && cell.dataset.label !== label) cell.dataset.label = label;
      col += Number(cell.colSpan) || 1;
    }
    cols = Math.max(cols, col);
  }
  table.classList.add("jjk-fit");
  table.dataset.jjkCols = String(cols);
  table.classList.toggle("jjk-fit-labeled", heads.length > 0);
  // Editable grids (point buy, roll table results) keep their columns: cards would separate inputs from their row.
  table.classList.toggle("jjk-fit-form", !!table.querySelector("input, select, textarea"));
  return true;
}
function fitTables(root, { force = false } = {}) {
  if (!root?.querySelectorAll) return 0;
  const inScope = force || root.matches?.(FIT_SCOPE);
  let n = 0;
  for (const table of root.querySelectorAll("table")) {
    if (!inScope && !table.closest(FIT_SCOPE) && !table.classList.contains("jjk-ink-table")) continue;
    if (fitTable(table)) n += 1;
  }
  if (n) root.dataset.jjkTables = tableView();
  return n;
}
function fitTablesIn(app, element) {
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app?.element);
  if (!root?.querySelectorAll) return;
  fitTables(root);
  // Journal pages, panel tabs and roll results can add tables after the render hook.
  if (!app._jjkFitObserver && typeof MutationObserver === "function" && (root.matches?.(FIT_SCOPE) || root.querySelector(".jjk-ink-table"))) {
    let queued = false;
    app._jjkFitObserver = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; if (root.isConnected) fitTables(root); else { app._jjkFitObserver?.disconnect(); app._jjkFitObserver = null; } });
    });
    app._jjkFitObserver.observe(root, { childList: true, subtree: true });
  }
}
function applyTableView() {
  const view = tableView();
  for (const node of document.querySelectorAll("[data-jjk-tables]")) node.dataset.jjkTables = view;
}
Hooks.once("init", () => {
  game.settings.register(MODULE_ID, "tableView", {
    name: "JJK5E.Settings.tableView.Name", hint: "JJK5E.Settings.tableView.Hint", scope: "client", config: true, type: String, default: "auto",
    choices: Object.fromEntries(TABLE_VIEWS.map((v) => [v, `JJK5E.Settings.tableView.${v}`])), onChange: applyTableView
  });
});

function bindNativeWorkflow(activity, usageConfig) {
  const workflow = usageConfig.workflow ?? globalThis.MidiQOL?.Workflow?.workflowFor?.(activity);
  if (workflow?.activity && ceUsageKey(workflow.activity) === ceUsageKey(activity)) {
    return captureMidiUsage({ workflow, usage: usageConfig }) !== false;
  }
  return true;
}

const {
  cePostAllowed,
  cePostCost,
  cePostOnce,
  ceCardRecord,
  linkUsageCard,
  isQuickRecovery,
  ceAuthorityEnabled,
  managedCE,
  ceLedger,
  restReview,
  cePending,
  ceUsageKey,
  ceContext,
  ceFromItem,
  ceAuthorityRequest,
  handleCEAuthority,
  consumeWithCE,
  recoverCEActor,
  engineActors,
  ceRecoveryDue,
  recoverCEWorld
} = createCEEngine({
  consumptionGate: (activity, usageConfig) => jjkConsumptionGate(activity, usageConfig),
  CE_AUTH_QUERY,
  MODULE_ID,
  actionGate,
  baseName,
  bindNativeWorkflow,
  canDirectDomain,
  canUseDomainActivity,
  ceTransaction,
  ceTransactional,
  confirmDialog,
  domainActor,
  domainOpen,
  doSpendCE,
  esc,
  findPool,
  hasKind,
  inBurnout,
  isActiveGM,
  poolMax,
  poolValue,
  queueCE,
  reportError,
  setting,
  t,
  activityEnergyProfile,
  maximumModeFor,
  validActivityCE,
  commitRestExchange,
  commitBodyTreatment
});

const {
  MIDI_GUARD_STAGES,
  captureMidiUsage,
  midiCEGuard,
  midiDomainGuard,
  registerMidiCEBridge,
  CE_ADAPTER_TARGETS,
  installCEAdapters,
  externalEffectExpiry,
  expireEffects
} = createIntegrations({
  MODULE_ID,
  DOMAIN_WARD_KINDS,
  barrierMarkerMeta,
  ceTransactional,
  ceCardRecord,
  ceAuthorityRequest,
  ceContext,
  ceUsageKey,
  consumeWithCE,
  excludeDomainWardedTargets,
  isActiveGM,
  reportError,
  safeDelete,
  setting,
  t
});
// Bound for the test harness and the module API; the engines call them internally.
void [cePostAllowed, recoverCEActor, ceRecoveryDue, midiDomainGuard];

const {
  domainOpened,
  domainClosed,
  closeDomainOf,
  applyBurnoutConsequences,
  clearBurnoutSummons,
  sweepDomainLeftovers
} = createDomainLifecycle({
  finishDomain,
  ensureBarrierMarker,
  MODULE_ID,
  ICONS,
  DOMAIN_RADIUS,
  domainOutputRadius: (actor, radius) => reducedDistance(radius, actorOutput(actor).distance),
  GM_EXTRA,
  actorToken,
  animateDomainOpening,
  barrierMarkerMeta,
  ceMod,
  chat,
  detectClash,
  syncClashZones,
  domainSuperiority,
  domainActor,
  domainFXIds,
  domainSceneFX,
  endDomainAnimation,
  engineActors,
  esc,
  getDomain,
  inBurnout,
  isActiveGM,
  kindEffect,
  liveActor,
  offerDomainClash,
  openDomainHUD,
  openDomainsOn,
  reactionWindow,
  refinementOf,
  refreshDomainApps,
  reportError,
  requestDomainAuthority,
  safeDelete,
  setDomain,
  setKindEffect,
  setting,
  settleReactionWindow,
  t,
  tokenCenter,
  validateDomainProfile
});

/* ---- Faceless God: Mental Corruption ----
 * Each "+5% / +10% / +25% / −5%" effect of Madness Inducement is a one-off marker: the active GM adds it to a ledger on
 * the creature (flags.jjk5e.mentalCorruption = {up, down, mania}) and deletes it, so applying the same effect again
 * (dnd5e and Midi-QOL refresh an effect that is already there) still stacks. One summary effect ("Mental Corruption N%")
 * carries the table rows reached; deleting it clears the corruption. */
const corruptionDelta = (effect) => Number(effect?.flags?.[MODULE_ID]?.mentalCorruption) || 0;
const corruptionQueue = new Map();
function queueCorruption(actor, fn) {
  const prev = corruptionQueue.get(actor.uuid) ?? Promise.resolve();
  const next = prev.then(fn).catch((err) => console.warn(`${MODULE_ID} | mental corruption`, err));
  corruptionQueue.set(actor.uuid, next);
  return next;
}
async function addMentalCorruption(effect) {
  const actor = effect.parent, delta = corruptionDelta(effect);
  if (!delta || actor?.documentName !== "Actor" || !isActiveGM()) return;
  const mania = delta > 0 && !!originActor(effect)?.items?.some?.((i) => /^true mania$/i.test(baseName(i)));
  await queueCorruption(actor, async () => {
    const led = { up: 0, down: 0, mania: false, ...(actor.getFlag(MODULE_ID, "mentalCorruption") ?? {}) };
    // Lowering stops at the floor (0, or 25 once past 25%), so a later rise always shows instead of being swallowed.
    if (delta > 0) led.up = Math.min(100, led.up + delta); else led.down = Math.min(Math.max(0, led.up - (led.up > 25 ? 25 : 0)), led.down - delta);
    led.mania ||= mania;
    await actor.setFlag(MODULE_ID, "mentalCorruption", led);
    if (actor.effects.has(effect.id)) await effect.delete({ jjk5eCorruption: true });
    await writeCorruptionSummary(actor, led);
  });
}
async function writeCorruptionSummary(actor, led) {
  const summary = actor.effects.find((e) => e.flags?.[MODULE_ID]?.mentalCorruptionState !== undefined);
  const total = corruptionTotal([led.up, -led.down]);
  const stage = corruptionStage(total);
  // True Mania (feat of the Faceless God): 1 temporary exhaustion level at 50%, 2 at 100%.
  const exhaustion = led.mania ? corruptionExhaustion(total) : 0;
  const data = fxData({
    name: `${t("Corruption.Name")} ${total}%`, img: "icons/svg/daze.svg", changes: stage.changes, statuses: stage.statuses,
    description: stage.notes.length ? `<ul>${stage.notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : "",
    flags: { [MODULE_ID]: { mentalCorruptionState: total, tempExhaustion: exhaustion || null } }
  });
  const prevExhaustion = Number(summary?.flags?.[MODULE_ID]?.tempExhaustion) || 0;
  // Temporary exhaustion is added when the effect is created and removed when it is deleted: a new level means a new effect.
  if (summary && prevExhaustion === exhaustion) return summary.update(data);
  if (summary) await summary.delete({ jjk5eCorruption: true });
  return actor.createEmbeddedDocuments("ActiveEffect", [data]);
}
Hooks.on("createActiveEffect", (effect) => { if (corruptionDelta(effect)) addMentalCorruption(effect); });
Hooks.on("deleteActiveEffect", (effect, options) => {
  // Deleting the summary by hand (or a long-rest cleanse) clears the corruption.
  if (options?.jjk5eCorruption || effect.flags?.[MODULE_ID]?.mentalCorruptionState === undefined || !isActiveGM()) return;
  const actor = effect.parent;
  if (actor?.documentName === "Actor") queueCorruption(actor, () => actor.unsetFlag(MODULE_ID, "mentalCorruption"));
});

/** The actor behind an applied effect's origin (item or activity uuid). */
function originActor(effect) { return originItem(effect)?.actor ?? null; }

/* ---- Frostbite (Ice Formation feat): while restrained by your ice, +1 temporary exhaustion and −2 to attacks and ability checks ---- */
async function frostbiteOn(effect) {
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
async function frostbiteOff(effect) {
  if (!isActiveGM() || effect.parent?.documentName !== "Actor") return;
  const ids = effect.parent.effects.filter((e) => e.flags?.[MODULE_ID]?.frostbiteOf === effect.id).map((e) => e.id);
  if (ids.length) await effect.parent.deleteEmbeddedDocuments("ActiveEffect", ids);
}
Hooks.on("createActiveEffect", (effect) => { frostbiteOn(effect).catch((err) => console.warn(`${MODULE_ID} | frostbite`, err)); });
Hooks.on("deleteActiveEffect", (effect) => { frostbiteOff(effect).catch((err) => console.warn(`${MODULE_ID} | frostbite`, err)); });

/* ---- Exhaustion levels as an outcome (failed saves of Gravity System, Hollow Purple, Shears of Three Fates…) ----
 * An effect with flags.jjk5e.addExhaustion is a one-off: the active GM adds real levels and removes the marker, so
 * applying it again stacks (dnd5e and Midi-QOL refresh an effect that is already there) and a long rest recovers them. */
async function addExhaustionOutcome(effect) {
  const n = Math.trunc(Number(effect?.flags?.[MODULE_ID]?.addExhaustion)) || 0;
  const actor = effect?.parent;
  if (n <= 0 || actor?.documentName !== "Actor" || !isActiveGM()) return;
  const cur = Number(actor.system?.attributes?.exhaustion) || 0;
  await actor.update({ "system.attributes.exhaustion": Math.min(6, cur + n) });
  if (actor.effects.has(effect.id)) await effect.delete();
  await chat(actor, `<p><strong>${esc(effect.name)}</strong>: ${t("Exhaustion.Added", { n, total: Math.min(6, cur + n) })}</p>`);
}
Hooks.on("createActiveEffect", (effect) => { addExhaustionOutcome(effect).catch((err) => console.warn(`${MODULE_ID} | exhaustion`, err)); });

/* ---- "If it fails the save by 5 or more" (2.30.0) ----
 * Items map a save activity to the extra effects a big failure earns: flags.jjk5e.failBy = { [activityId]: [{ by, effects }] }.
 * Native dnd5e: the active GM reads each save message (type "save", system.activity, the roll's target DC).
 * Midi-QOL: the workflow's client reads the failed saves at postCheckSaves and asks the GM to apply them. */
const MARGIN_DONE = new Set();   // "<use>|<target>": a re-rolled or re-posted save never applies its extra effects twice
async function applyMarginOutcome({ activityUuid, targetUuid, total, dc: rolledDC = null, useKey = null }) {
  if (!game.user.isGM) return false;
  const activity = await fromUuid(activityUuid).catch(() => null);
  const item = activity?.item;
  const tiers = item?.flags?.[MODULE_ID]?.failBy?.[activity?.id];
  const dc = rolledDC !== null && Number.isFinite(Number(rolledDC)) ? Number(rolledDC) : Number(activity?.save?.dc?.value);
  if (!tiers || !Number.isFinite(dc)) return false;
  const ids = marginOutcomes(tiers, total, dc);
  if (!ids.length) return false;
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
  if (!data.length) return false;
  await target.createEmbeddedDocuments("ActiveEffect", data);
  await chat(target, `<p><strong>${esc(item.name)}</strong>: ${t("FailBy.Applied", { n: dc - Number(total), effects: esc(data.map((d) => d.name).join(", ")) })}</p>`);
  return true;
}
GM_EXTRA.marginOutcome = async ({ actorUuid, activityUuid, targetUuid, total, useKey }) => {
  const activity = await fromUuid(activityUuid).catch(() => null);
  if (!activity?.item?.actor || activity.item.actor.uuid !== actorUuid) return false;   // only the caster's own activity
  // The DC comes from the activity itself here, never from the request.
  return applyMarginOutcome({ activityUuid, targetUuid, total, useKey: useKey ? String(useKey) : null });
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
  const useKey = message.system?.origin ? `msg:${message.system.origin}` : null;
  applyMarginOutcome({ activityUuid, targetUuid: actor.uuid, total: roll.total, dc: Number(roll.options.target), useKey })
    .catch((err) => reportError("fail by 5", err));
});
Hooks.on("midi-qol.postCheckSaves", (workflow) => {
  try {
    const activity = workflow?.activity;
    if (!activity?.item?.flags?.[MODULE_ID]?.failBy?.[activity.id] || !activity.item.actor?.isOwner) return;
    // Midi keeps Token placeables in some versions and TokenDocuments in others: compare by document.
    const docOf = (tk) => tk?.document ?? tk;
    const failed = new Set([...(workflow.failedSaves ?? [])].map((tk) => docOf(tk)?.uuid).filter(Boolean));
    for (const row of workflow.saveDisplayData ?? []) {
      const token = docOf(row?.target ?? row?.token);
      const total = Number(row?.rollTotal ?? row?.total);
      if (!token?.uuid || !Number.isFinite(total) || !failed.has(token.uuid)) continue;
      const targetUuid = token.actor?.uuid;
      if (targetUuid) viaTech("marginOutcome", { actorUuid: activity.item.actor.uuid, activityUuid: activity.uuid, targetUuid, total,
        useKey: `midi:${workflow.id ?? workflow.uuid ?? ""}:${workflow.itemCardUuid ?? ""}` });
    }
  } catch (err) { reportError("fail by 5", err); }
});

/* ---- Effects that tick every turn, without Midi-QOL (2.30.0) ----
 * Technique effects carry Midi's flags.midi-qol.OverTime ("turn=end, saveAbility=con, saveDC=15, label=…").
 * Without Midi nothing reads them, so the active GM posts one card at the start or end of the creature's turn with a
 * button per effect: roll the save (a success ends the effect), the damage, or both. Owners and the GM can press it. */
const OT_KEY = "flags.midi-qol.OverTime";
function overTimeEntries(actor, turn) {
  const out = [];
  for (const effect of actor?.effects ?? []) {
    if (effect.disabled || effect.isSuppressed) continue;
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
async function postOverTime(actor, turn, key) {
  const entries = overTimeEntries(actor, turn);
  if (!entries.length) return;
  const rows = entries.map(({ effect, spec }) => {
    const what = [spec.ability ? t("OverTime.Save", { ability: esc(abilityLabel(spec)), dc: spec.dc ?? "?" }) : "",
      spec.damageRoll ? t("OverTime.Damage", { formula: esc(spec.damageRoll), type: esc(spec.damageType ?? "") }) : ""].filter(Boolean).join(" · ");
    const button = (spec.ability || spec.damageRoll)
      ? `<button type="button" data-jjk5e-overtime="${esc(effect.uuid)}" data-turn="${turn}" data-key="${esc(key ?? "")}">${spec.ability ? t("OverTime.Roll") : t("OverTime.RollDamage")}</button>` : "";
    return `<li><strong>${esc(spec.label || effect.name)}</strong>${what ? `<br><small>${what}</small>` : ""}${button}</li>`;
  }).join("");
  await chat(actor, `<div class="jjk5e-overtime"><h4>${t(turn === "end" ? "OverTime.TitleEnd" : "OverTime.TitleStart")}</h4><ul>${rows}</ul></div>`);
}
/** Formula data with unknown references as 0 (an NPC has no @details.level), so a roll never fails to parse. */
function safeFormula(formula, data) {
  const R = globalThis.Roll;
  try { return R?.replaceFormulaData ? R.replaceFormulaData(String(formula), data ?? {}, { missing: "0" }) : String(formula); }
  catch { return String(formula); }
}
async function resolveOverTime(effectUuid, turn, key = "") {
  const effect = await fromUuid(effectUuid).catch(() => null);
  const actor = effect?.parent;
  if (!effect || actor?.documentName !== "Actor" || !(actor.isOwner || game.user.isGM)) return false;
  const entry = overTimeEntries(actor, turn).find((e) => e.effect.id === effect.id);
  if (!entry) return false;
  // One resolution per card: a second press (another owner, a reload) does nothing.
  const doneKey = key ? `${key}:${turn}` : "";
  if (doneKey && effect.getFlag?.(MODULE_ID, "overTimeDone") === doneKey) return "done";
  const { spec } = entry;
  let saved = null;
  if (spec.ability) {
    const cfg = { target: spec.dc ?? undefined };
    const rolls = spec.rollType === "skill" ? await actor.rollSkill?.({ ...cfg, skill: spec.ability })
      : spec.rollType === "check" ? await actor.rollAbilityCheck?.({ ...cfg, ability: spec.ability })
      : await actor.rollSavingThrow?.({ ...cfg, ability: spec.ability });
    const roll = Array.isArray(rolls) ? rolls[0] : rolls;
    if (!roll) return false;
    saved = spec.dc == null ? null : roll.total >= spec.dc;
  }
  // Marked once the roll is made (a cancelled dialog leaves the button usable).
  if (doneKey) await effect.setFlag(MODULE_ID, "overTimeDone", doneKey);
  if (spec.damageRoll) {
    const data = actor.getRollData?.() ?? {};
    const r = await new Roll(safeFormula(spec.damageRoll, data), data).evaluate();
    await r.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: `${esc(spec.label || effect.name)}${spec.damageType ? ` (${esc(spec.damageType)})` : ""}` });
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
const otLastTurn = new Map();
Hooks.on("updateCombat", (combat, changes) => {
  if (!isActiveGM() || !setting("nativeOverTime") || game.modules.get("midi-qol")?.active) return;
  if (!combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
  const round = Number(combat.round) || 0, turn = Number(combat.turn) || 0;
  // After a reload the map is empty: Foundry's own record of the previous turn fills in.
  const fromCore = combat.previous?.combatantId ? { round: Number(combat.previous.round) || 0, turn: Number(combat.previous.turn) || 0,
    actor: combat.combatants?.get?.(combat.previous.combatantId)?.actor ?? null } : null;
  const prev = otLastTurn.get(combat.id) ?? fromCore;
  const now = { round, turn, actor: combat.combatant?.actor ?? null };
  otLastTurn.set(combat.id, now);
  if (prev && (prev.round > round || (prev.round === round && prev.turn >= turn))) return;   // same turn, or the GM stepped back
  (async () => {
    if (prev?.actor) await postOverTime(prev.actor, "end", `${combat.id}:${prev.round}:${prev.turn}`);
    if (now.actor) await postOverTime(now.actor, "start", `${combat.id}:${round}:${turn}`);
  })().catch((err) => reportError("over time", err));
});
Hooks.on("deleteCombat", (combat) => otLastTurn.delete(combat.id));
Hooks.on("renderChatMessageHTML", (message, html) => {
  for (const b of html?.querySelectorAll?.("[data-jjk5e-overtime]") ?? []) {
    // Already resolved, or the effect is gone: the button stays off after a reload.
    let effect = null;
    try { effect = globalThis.fromUuidSync?.(b.dataset.jjk5eOvertime) ?? null; } catch { effect = null; }
    if (!effect || (b.dataset.key && effect.getFlag?.(MODULE_ID, "overTimeDone") === `${b.dataset.key}:${b.dataset.turn}`)) b.disabled = true;
    b.addEventListener("click", (ev) => {
      ev.preventDefault();
      b.disabled = true;
      resolveOverTime(b.dataset.jjk5eOvertime, b.dataset.turn, b.dataset.key).then((ok) => { if (!ok) b.disabled = false; })
        .catch((err) => { b.disabled = false; reportError("over time", err); });
    });
  }
});

/* ---- Mental Corruption in the JJK panel (2.30.0) ---- */
function corruptionTotalOf(actor) {
  const led = actor?.getFlag?.(MODULE_ID, "mentalCorruption");
  return led ? corruptionTotal([led.up, -led.down]) : 0;
}
/** Whether any actor has Madness Inducement: read once and kept until an item or actor is added or removed. */
let MADNESS_KNOWN = null;
function madnessInWorld() {
  MADNESS_KNOWN ??= [...(game.actors ?? [])].some((a) => a.items?.some?.((i) => baseName(i) === "Madness Inducement"));
  return MADNESS_KNOWN;
}
for (const hook of ["createItem", "deleteItem", "createActor", "deleteActor"]) Hooks.on(hook, () => { MADNESS_KNOWN = null; });
/** The panel chip: the percentage with −5 / +5. Shown while the creature has corruption, or to the GM when someone has Madness Inducement. */
function corruptionChip(actor) {
  const led = actor?.getFlag?.(MODULE_ID, "mentalCorruption");
  const gmCanStart = game.user.isGM && madnessInWorld();
  if (!led && !gmCanStart) return "";
  const total = corruptionTotalOf(actor);
  return `<span class="jjk-chip ${total ? "on danger" : ""}" data-tooltip="${esc(corruptionStage(total).notes.join(" · ") || t("Corruption.Hint"))}">
    <i class="fas fa-brain"></i> ${t("Corruption.Name")} ${total}%
    <a data-action="corruptionDown" role="button" tabindex="0" aria-label="${t("Corruption.Down")}">−5</a>
    <a data-action="corruptionUp" role="button" tabindex="0" aria-label="${t("Corruption.Up")}">+5</a></span>`;
}
/** Owner or GM: move the corruption ledger by ±5 and rewrite the summary effect. */
async function adjustCorruption(actor, delta) {
  if (!actor?.isOwner || !delta) return null;
  return queueCorruption(actor, async () => {
    const led = { up: 0, down: 0, mania: false, ...(actor.getFlag(MODULE_ID, "mentalCorruption") ?? {}) };
    // Lowering stops at the floor (0, or 25 once past 25%), so a later rise always shows instead of being swallowed.
    if (delta > 0) led.up = Math.min(100, led.up + delta); else led.down = Math.min(Math.max(0, led.up - (led.up > 25 ? 25 : 0)), led.down - delta);
    if (corruptionTotal([led.up, -led.down]) === 0 && led.up <= 25) {
      // Back to zero: no ledger, no summary.
      const summary = actor.effects.find((e) => e.flags?.[MODULE_ID]?.mentalCorruptionState !== undefined);
      await actor.unsetFlag(MODULE_ID, "mentalCorruption");
      if (summary) await summary.delete({ jjk5eCorruption: true });
      return 0;
    }
    await actor.setFlag(MODULE_ID, "mentalCorruption", led);
    await writeCorruptionSummary(actor, led);
    return corruptionTotal([led.up, -led.down]);
  });
}

/* ---- Reactions that reduce damage you take (2.30.0) ----
 * Items declare flags.jjk5e.damageReaction = { activity, formula, types?, label }. After dnd5e applies damage to a
 * creature that has one (Midi-QOL applies through dnd5e too), its owners and the GM get a card: the button spends the
 * activity's CE, rolls the reduction and gives the hit points back, once per round. */
function damageReactionsOf(actor) {
  return [...(actor?.items ?? [])].filter((i) => {
    const r = i.flags?.[MODULE_ID]?.damageReaction;
    if (!r?.formula || !i.system?.activities?.get?.(r.activity)) return false;
    // Dark Vortex's Absorb: only while the creature keeps concentrating on the vortex.
    if (r.whileConcentrating && ![...(actor.concentration?.items ?? [])].some((x) => x?.id === i.id)) return false;
    return true;
  });
}
/** What the hit took: hit points and temporary hit points, read before dnd5e writes them. */
Hooks.on("dnd5e.preApplyDamage", (actor, amount, updates, options) => {
  try {
    if (!options || !updates) return;
    const hp = actor?.system?.attributes?.hp ?? {};
    const val = Number(hp.value) || 0, temp = Number(hp.temp) || 0;
    const nv = "system.attributes.hp.value" in updates ? Number(updates["system.attributes.hp.value"]) : val;
    const nt = "system.attributes.hp.temp" in updates ? Number(updates["system.attributes.hp.temp"]) || 0 : temp;
    options.jjk5eLoss = { hp: Math.max(0, val - nv), temp: Math.max(0, temp - nt) };
  } catch { /* */ }
});
Hooks.on("dnd5e.calculateDamage", (actor, damages, options) => {
  try { if (options && Array.isArray(damages)) options.jjk5eDamageTypes = [...new Set(damages.filter((d) => Number(d.value) > 0).map((d) => d.type).filter(Boolean))]; } catch { /* */ }
});
Hooks.on("dnd5e.applyDamage", (actor, amount, options) => {
  if (!setting("damageReactions") || !(Number(amount) > 0) || options?.jjk5eReaction) return;
  const types = options?.jjk5eDamageTypes ?? [];
  const usable = damageReactionsOf(actor).filter((i) => {
    const need = i.flags[MODULE_ID].damageReaction.types;
    return !need?.length || !types.length || types.some((x) => need.includes(x));
  });
  if (!usable.length) return;
  const round = game.combat?.started ? `${game.combat.id}:${game.combat.round}` : null;
  if (round && actor.getFlag(MODULE_ID, "reactionRound") === round) return;
  const owners = game.users.filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  const buttons = usable.map((i) => {
    const r = i.flags[MODULE_ID].damageReaction;
    const cost = Number(i.flags?.[MODULE_ID]?.ceCosts?.[r.activity]) || 0;
    const loss = options?.jjk5eLoss ?? { hp: Math.floor(amount), temp: 0 };
    return `<button type="button" data-jjk5e-dmgreact="${esc(actor.uuid)}" data-item="${i.id}" data-hp="${Math.floor(loss.hp)}" data-temp="${Math.floor(loss.temp)}">${esc(r.label ?? i.name)}${cost ? ` (${cost} CE)` : ""}</button>`;
  }).join("");
  docClass("ChatMessage").create?.({ whisper: owners, speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
    content: `<div class="jjk5e-dmgreact"><p>${t("DamageReaction.Prompt", { name: esc(actor.name), n: Math.floor(amount) })}</p>${buttons}</div>` })
    ?.catch?.((err) => reportError("damage reaction", err));
});
async function useDamageReaction(actorUuid, itemId, lost) {
  const actor = await fromUuid(actorUuid).catch(() => null);
  const item = actor?.items?.get(itemId);
  const r = item?.flags?.[MODULE_ID]?.damageReaction;
  if (!r || !(actor.isOwner || game.user.isGM)) return false;
  const round = game.combat?.started ? `${game.combat.id}:${game.combat.round}` : null;
  if (round && actor.getFlag(MODULE_ID, "reactionRound") === round) { ui.notifications.warn(t("DamageReaction.Used")); return false; }
  const cost = Number(item.flags?.[MODULE_ID]?.ceCosts?.[r.activity]) || 0;
  if (cost && !(await spendCE(actor, cost, r.label ?? item.name))) return false;
  const data = actor.getRollData?.() ?? {};
  const roll = await new Roll(safeFormula(r.formula, data), data).evaluate();
  // Give back what the hit took: hit points first, then the temporary ones it ate.
  const lostHP = Math.max(0, Math.floor(Number(lost?.hp) || 0)), lostTemp = Math.max(0, Math.floor(Number(lost?.temp) || 0));
  const back = Math.max(0, Math.min(lostHP + lostTemp, Math.floor(roll.total)));
  const hpBack = Math.min(back, lostHP), tempBack = back - hpBack;
  const hp = actor.system?.attributes?.hp ?? {};
  const max = Number(hp.effectiveMax ?? hp.max) || Infinity;
  const upd = {};
  if (hpBack > 0) upd["system.attributes.hp.value"] = Math.min(max, (Number(hp.value) || 0) + hpBack);
  if (tempBack > 0) upd["system.attributes.hp.temp"] = (Number(hp.temp) || 0) + tempBack;
  if (Object.keys(upd).length) await actor.update(upd, { jjk5eReaction: true });
  // The reaction's own after-effects (Flow: + proficiency to the next damage).
  const extra = (r.applyEffects ?? []).map((id) => item.effects?.get?.(id)).filter(Boolean).map((e) => {
    const d = e.toObject();
    delete d._id;
    Object.assign(d, { transfer: false, disabled: false, origin: item.uuid });
    return fxData(d);
  });
  if (extra.length) await actor.createEmbeddedDocuments("ActiveEffect", extra);
  if (round) await actor.setFlag(MODULE_ID, "reactionRound", round);
  await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
    flavor: t("DamageReaction.Result", { label: esc(r.label ?? item.name), n: back }) });
  return true;
}
Hooks.on("renderChatMessageHTML", (message, html) => {
  for (const b of html?.querySelectorAll?.("[data-jjk5e-dmgreact]") ?? []) b.addEventListener("click", (ev) => {
    ev.preventDefault();
    for (const x of b.parentElement?.querySelectorAll?.("button") ?? [b]) x.disabled = true;
    useDamageReaction(b.dataset.jjk5eDmgreact, b.dataset.item, { hp: Number(b.dataset.hp ?? b.dataset.amount), temp: Number(b.dataset.temp) || 0 })
      .then((ok) => { if (!ok) for (const x of b.parentElement?.querySelectorAll?.("button") ?? [b]) x.disabled = false; })
      .catch((err) => reportError("damage reaction", err));
  });
});

/* Effects that last while temporary hit points do (Maximum: Fortress): gone when the temporary HP reach 0. */
Hooks.on("updateActor", (actor, changes) => {
  if (!isActiveGM() || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.temp")) return;
  if ((Number(actor.system?.attributes?.hp?.temp) || 0) > 0) return;
  const ids = actor.effects.filter((e) => e.flags?.[MODULE_ID]?.endsWithTempHP).map((e) => e.id);
  if (ids.length) actor.deleteEmbeddedDocuments("ActiveEffect", ids).catch((err) => reportError("temporary HP effects", err));
});
