/**
 * JJK5e — the managers of breakthroughs and of barriers. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkManagers at the end of its own file and hands over what these functions share with the rest.
 */
import { secondsLeft, stillRuns } from "./jjk5e-turns.mjs";
import { areaCentre } from "./jjk5e-props.mjs";
import { heightFeet, bodies, MODULE_ID, clamp, baseName, ceAbility, isCursedSpiritPC, ceMod, characterLevel, liveWard } from "./jjk5e-base.mjs";
import { readLedger, ledgerTotal, blackFlashCount, blackFlashTarget, understandingStatus, rctAwakeningPath, diagnoseBreakthroughs, BT_FLAG } from "./jjk5e-breakthrough-engine.mjs";
import { rctCapacity, supportSpecialistLevel } from "./jjk5e-rct-lookup.mjs";
import { sceneBarriers, domainFits, tokenPoint, curtainRules, clonePositions } from "./jjk5e-areas.mjs";
import { BARRIER_FLAG, pruneBarrierRegistry, BARRIER_PROFILES, BARRIER_DAMAGE_TYPES, cleanBarrier, barrierContains, curtainStats, classCurtainStats, classBarrierStats, glassBoxStats, glassWeakeningCap, intruderOutcome, alterBarrier, barrierLog, resolveBarrierDamage, endBarrier, applyBarrierVow, removeBarrierVow, activeBarriers, expiredBarriers, diagnoseBarriers, curtainCost, barrierCrossings, accessDecision, throughHole, cleanAccessRules, wallEnclosure, ENCLOSURE_MATERIALS } from "./jjk5e-barrier-engine.mjs";
import { cleanReinforcements, darkCubeStats } from "./jjk5e-technique-passives.mjs";
import { liveActor, ownDomainSource } from "./jjk5e-domain-desk.mjs";
import { squareFeet, domainZoneShape, getDomain, ftToPx, insideDomain, domainSaveDC, darkCubeReinforcementCap, sceneCasters278 } from "./jjk5e-domain-field.mjs";
import { vowApproved, getVows } from "./jjk5e-vow-desk.mjs";

let activityEnergyProfile, actorToken, addBreakthrough, ceAuthorityEnabled, cePending, chat, confirmDialog, docClass, eligibleFeats, engineActors, esc, findPool, hasCompleteRCT, isActiveGM, isHeavenlyOnly, jjkRollData, optOn, outputDistance, outputRounds, privateTo, promptNumber, queueCE, rctAdvantage, rctMoment, rctReadout, rctSourceLabel, reportError, requireActor, safeDelete, setting, spendCE, t, ui, unlockRCT, zoneEffect;
export function linkManagers(d) { ({ activityEnergyProfile, actorToken, addBreakthrough, ceAuthorityEnabled, cePending, chat, confirmDialog, docClass, eligibleFeats, engineActors, esc, findPool, hasCompleteRCT, isActiveGM, isHeavenlyOnly, jjkRollData, optOn, outputDistance, outputRounds, privateTo, promptNumber, queueCE, rctAdvantage, rctMoment, rctReadout, rctSourceLabel, reportError, requireActor, safeDelete, setting, spendCE, t, ui, unlockRCT, zoneEffect } = d); }

const BREAKTHROUGH_APPS = new Map();
const BREAKTHROUGH_RECORDING = new Set();

export function breakthroughTotal(actor) {
  return ledgerTotal(readLedger(actor?.flags?.[MODULE_ID]));
}

export function refreshBreakthroughManager(actor) {
  const app = BREAKTHROUGH_APPS.get(actor.uuid);
  if (!app) return;
  app.actor = liveActor(actor);
  app.render();
}

export async function recordManualBreakthroughs(actor) {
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

export function breakthroughView(actor) {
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
    poolMax: rctCapacity(actor,pool),
    rct: hasCompleteRCT(actor) ? "awakened" : actor.getFlag(MODULE_ID, "cursedPhysiology") ? "physiology"
      : rctAwakeningPath({ heavenlyOnly: isHeavenlyOnly(actor), cursedSpirit: isCursedSpiritPC(actor) }) === "none" ? "unavailable" : "dormant",
    tiers: understandingStatus({ total, ceScore, owned }),
    issues: diagnoseBreakthroughs({ flags, zoneStacks: stacks, zoneHasDuration: !zone || stillRuns(zone.duration) }) };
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
          if (zone && !stillRuns(zone.duration)) await safeDelete(zone);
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
      const left = v.zone ? Math.max(0, Math.ceil(Number(secondsLeft(v.zone.duration)) || 0)) : 0;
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
          ${stat(t("Breakthrough.CritRange"), v.crit>=20?"20":`${v.crit}–20`)}
          ${stat(t("Breakthrough.BFRange"), v.bfTarget>=20?"20":`${v.bfTarget}–20`)}
          ${stat(t("Breakthrough.Chance"), `${(v.chance * 100).toFixed(1)} %`, t("Breakthrough.ChanceHint"))}
          ${stat(t("Zone.Name"), v.zone ? `×${v.stacks}` : "—", v.zone ? t("Breakthrough.SecondsLeft", { n: left }) : "")}
          ${stat(t("Breakthrough.RCTState"), v.rct === "awakened" ? esc(rctSourceLabel(a)) : t(`Breakthrough.RCTStatus.${v.rct}`), v.pool ? esc(rctReadout(a,v.pool)) : "")}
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
export async function repairBreakthroughs(actor) {
  if (!game.user.isGM || !actor) return false;
  return queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: ledger, [`flags.${MODULE_ID}.breakthroughs`]: ledgerTotal(ledger) }, { jjk5eLedger: true });
    return true;
  });
}
let JJKBreakthroughManagerClass = null;
export function openBreakthroughs(actor = null) {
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
export async function offerAwakenedUnderstanding(actor, before, total) {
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
export async function rollRCTAwakening(actor) {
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
export async function recordRCTDecision(actor, list, note = "") {
  if (!actor?.isOwner) return;
  await queueCE(actor, async () => {
    const ledger = readLedger(actor.flags?.[MODULE_ID]);
    ledger.rct[list] = [...(ledger.rct[list] ?? []).slice(-49), { id: foundry.utils.randomID(), at: Date.now(), user: game.user?.id ?? null, note: String(note).slice(0, 120) }];
    await actor.update({ [`flags.${MODULE_ID}.${BT_FLAG}`]: ledger }, { jjk5eLedger: true });
  });
}

/** Every two rounds in combat the RCT healing pool recovers 10 hit points. */
export async function regenRCTPools(combat) {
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

export const BARRIER_QUERY = `${MODULE_ID}.barrier`;
const BARRIER_SCENE_QUEUES = new Map();
export const BARRIER_APPS = new Set();
const BARRIER_REQUESTS = new Set();
const BARRIER_USAGE_CLAIMS = new Set();
const barrierPPF = (scene) => (Number(scene?.grid?.size) || 100) / squareFeet(scene);
/** Facts used by access rules, derived from the actor itself (never from what a player sends). */
export function barrierFacts(doc) {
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
export async function barrierRequest(op, data) {
  const msg = { op, ...data, requestId: data.requestId ?? foundry.utils.randomID() };
  if (isActiveGM()) return handleBarrierQuery(msg, { user: game.user });
  const gm = game.users?.activeGM;
  if (!gm?.query) { ui.notifications.warn(t("Barrier.NoGM")); return { noGM: true }; }
  try { return await gm.query(BARRIER_QUERY, msg, { timeout: 30000 }); } catch (err) { reportError("barrier request", err); return null; }
}
const ownsActor = (user, actor) => !!(user?.isGM || actor?.testUserPermission?.(user, "OWNER"));
export async function handleBarrierQuery(msg, { user } = {}) {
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
/** Where an attacker stands on the scene of the barrier (null when it has no token there). */
const seekerPoint = (scene, actor) => { const tk = [...(scene?.tokens ?? [])].find((x) => x.actor?.uuid === actor?.uuid); return tk ? { ...tokenPoint(tk), z: heightFeet(tk) } : null; };
const BARRIER_OPS = {
  /** Curtain or Glass Box from an activity the user's actor just used. The GM recomputes every value. */
  async create(scene, msg, user) {
    const actor = await fromUuid(msg.actorUuid).catch(() => null);
    const token = await fromUuid(msg.tokenUuid).catch(() => null);
    if (!actor || !ownsActor(user, actor) || token?.actor?.uuid !== actor.uuid || token.parent?.id !== scene.id) return { refused: true };
    if (!["curtain", "glassBox", "darkCube", "lightPanel", "classBarrier", "talisman"].includes(msg.kind)) return { refused: true };
    // The barrier must come from a real use of the actor's own feature: the item is on the actor and its usage card is
    // recent and not used before. A player cannot raise a Curtain through the API without using (and paying for) it.
    const item = typeof msg.itemUuid === "string" ? await fromUuid(msg.itemUuid).catch(() => null) : null;
    const itemName = { curtain: "Basic Curtain", glassBox: "Glass Box", darkCube: "Dark Cube", lightPanel: "Defensive Constructs", classBarrier: "Barrier Technique", talisman: "Lesser Warding Talisman" }[msg.kind];
    const classCurtain = msg.kind === "curtain" && item?.flags?.[MODULE_ID]?.classBarrier === true;
    const perfectCast = msg.kind === "darkCube" && baseName(item) === "Perfect Cube" && item?.flags?.[MODULE_ID]?.perfectCubeCast;
    if (item?.parent?.uuid !== actor.uuid || (baseName(item) !== itemName && !perfectCast && !classCurtain)) return { refused: true };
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
    const maxExtra = Math.max(0, Math.floor(Number(act?.consumption?.scaling?.max) || (msg.kind === "classBarrier" ? ceMod(actor) : 60)));
    const extra = ["curtain", "classBarrier"].includes(msg.kind) ? clamp(Math.floor(paidScaling), 0, maxExtra) : 0;
    const now = Number(game.time?.worldTime) || 0;
    const id = foundry.utils.randomID();
    const placed = ["glassBox", "darkCube", "lightPanel", "talisman"].includes(msg.kind);
    const at = placed && msg.point && [msg.point.x, msg.point.y].every(Number.isFinite) ? msg.point : tokenPoint(token);
    if (placed && Math.hypot(at.x - tokenPoint(token).x, at.y - tokenPoint(token).y) > ftToPx(scene, (msg.kind === "talisman" ? (n) => n : (n) => outputDistance(actor, n))(msg.kind === "talisman" ? 10 : msg.kind === "lightPanel" ? 20 : msg.reaction ? 10 : 30)) + 1) return { refused: true };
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
    const reinforce = msg.kind === "darkCube" ? cleanReinforcements((perfectCast ? 5 : 0) + clamp(Math.floor(paidScaling), 0, darkCubeReinforcementCap(actor)), msg.split ?? {}) : null;
    const domain = msg.kind === "darkCube" && ownDomainSource(actor, "Domain Expansion: Primordial Gap") ? getDomain(actor) : null;
    const perfect = !!perfectCast || !!(domain?.sceneId === scene.id && insideDomain(domain, { parent: scene, level: token.level, center: at }));
    const numbers = { ceMod: ceMod(actor), level: supportSpecialistLevel(actor) || characterLevel(actor), ceDC: domainSaveDC(actor) };
    const stats = classCurtain ? classCurtainStats({ ...numbers, extra }) : msg.kind === "classBarrier" ? classBarrierStats({ ...numbers, ce: 1 + extra }) : msg.kind === "curtain" ? curtainStats({ ceMod: ceMod(actor), level: characterLevel(actor), ceDC: domainSaveDC(actor), extra })
      : msg.kind === "darkCube" ? darkCubeStats({ prof: actor.system?.attributes?.prof, ceMod: ceMod(actor), ceDC: jjkRollData(actor).cedc, ...reinforce })
      : msg.kind === "lightPanel" ? { hp: Math.max(1, characterLevel(actor) * ceMod(actor)), ac: jjkRollData(actor).cedc, size: 5, minutes: 1 }
      : msg.kind === "talisman" ? { hp: 30, ac: 15, size: 5, minutes: 1 }
      : glassBoxStats({ prof: actor.system?.attributes?.prof, ceDC: jjkRollData(actor).cedc, weakenings });
    const nameKey = perfect ? "Barrier.PerfectCubeOf" : { curtain: "Barrier.CurtainOf", glassBox: "Barrier.GlassBoxOf", darkCube: "Barrier.DarkCubeOf", lightPanel: "Barrier.LightPanelOf", classBarrier: "Barrier.ClassBarrierOf", talisman: "Barrier.TalismanOf" }[msg.kind];
    // Permanent Techniques (Support Specialist 20): curtains and barriers stay until they are destroyed.
    const lasting = ["curtain", "classBarrier"].includes(msg.kind) && actor.items.some((i) => baseName(i) === "Permanent Techniques");
    const b = cleanBarrier({ id, kind: msg.kind, resistOutside: stats.resistOutside === true, name: t(nameKey, { name: actor.name }), reduce: stats.reduce ?? 0, perfect,
      ownerUuid: actor.uuid, sceneId: scene.id, itemUuid: typeof msg.itemUuid === "string" ? msg.itemUuid : null, source: BARRIER_PROFILES[msg.kind].source,
      x: at.x, y: at.y, elevation: heightFeet(token), radius: stats.radius ? outputDistance(actor, stats.radius) : 0, size: stats.size ?? 10,
      hp: stats.hp, max: stats.hp, ac: stats.ac, started: { worldTime: now, combatId: game.combat?.id ?? null, round: game.combat?.round ?? 0 },
      expiresAt: lasting ? null : now + outputRounds(actor, stats.minutes * 10) * 6, origin: msg.requestId, usage: typeof msg.messageId === "string" ? msg.messageId : null,
      rules: curtainRules(["curtain", "classBarrier"].includes(msg.kind) ? msg.access : "sealed", token) }, id);
    if (weakenings) b.weakenings = weakenings;
    const vowed = barrierVowSync(b, actor);
    vowed.regionId = await drawBarrier(scene, vowed);
    await withBarriers(scene, (reg) => { reg.entries[id] = vowed; });
    const drawn = [...(scene.regions ?? [])].filter((a) => (msg.areas ?? []).includes?.(a.id) && String(a.flags?.dnd5e?.activity ?? "").startsWith(`${item.uuid}.Activity.`)).map((a) => a.id);
    if (drawn.length) await scene.deleteEmbeddedDocuments("Region", drawn);
    await chat(actor, `<p><i class="fas fa-torii-gate"></i> ${t(perfect ? "Barrier.PerfectCubeUp" : { curtain: "Barrier.CurtainUp", glassBox: "Barrier.GlassBoxUp", darkCube: "Barrier.DarkCubeUp", lightPanel: "Barrier.LightPanelUp", classBarrier: "Barrier.ClassBarrierUp", talisman: "Barrier.TalismanUp" }[msg.kind],
      { name: esc(actor.name), hp: vowed.hp, ac: vowed.ac, minutes: lasting ? "∞" : Math.round((vowed.expiresAt - now) / 60), size: vowed.size, radius: vowed.radius, reduce: vowed.reduce })}${weakenings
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
    return damageSceneBarrier(scene, b.id, dmg.total, type, `atk:${msg.requestId}`, seeker.name, seekerPoint(scene, seeker));
  },
  /** Direct damage (GM, or a technique resolved by the GM). */
  async damage(scene, msg, user) {
    if (!user?.isGM) return null;
    return damageSceneBarrier(scene, msg.barrierId, Number(msg.amount), String(msg.type ?? ""), `dmg:${msg.requestId}`, user.name);
  },
  /** Defensive Constructs: solid or not, as a bonus action. */
  async panel(scene, msg, user) {
    const owner = await fromUuid(msg.actorUuid).catch(() => null);
    if (!ownsActor(user, owner)) return null;
    const panels = Object.values(sceneBarriers(scene).entries).filter((b) => b.kind === "lightPanel" && b.state === "active" && b.ownerUuid === owner.uuid);
    if (!panels.length) return null;
    const open = !panels.some((b) => b.rules?.enter?.allow?.length);
    await withBarriers(scene, (reg) => { for (const { id } of panels) reg.entries[id] = { ...reg.entries[id], rules: open ? { enter: { allow: [{ by: "any" }], deny: [] }, exit: { allow: [{ by: "any" }], deny: [] } } : { enter: { allow: [], deny: [] }, exit: { allow: [], deny: [] } } }; });
    await chat(owner, `<p>${t(open ? "Space.PanelOpen" : "Space.PanelSolid")}</p>`);
    return { ok: true };
  },
  /** Basic Cursed Tool Knife: a 5-ft hole in the curtain beside its user, without telling who raised it. */
  async cut(scene, msg, user) {
    const actor = await fromUuid(msg.actorUuid).catch(() => null), token = await fromUuid(msg.tokenUuid).catch(() => null);
    if (!ownsActor(user, actor) || token?.actor?.uuid !== actor.uuid || !actor.items.some((i) => i.flags?.[MODULE_ID]?.cutsBarrier)) return null;
    const b = weakBarrierBy(token, 5);
    if (!b) return null;
    const at = tokenPoint(token);
    await withBarriers(scene, (reg) => { const cur = reg.entries[b.id]; if (cur) reg.entries[b.id] = { ...cur, holes: [...(cur.holes ?? []), { x: at.x, y: at.y }] }; });
    return { ok: true };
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
    if (!b || b.state !== "active" || b.perfect || !BARRIER_PROFILES[b.kind].physical) return null;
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
      if (!cur || cur.state !== "active" || cur.perfect) return;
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
async function damageSceneBarrier(scene, barrierId, amount, type, eventId, by = "", from = null) {
  let result = null;
  await withBarriers(scene, (reg) => {
    const cur = reg.entries[barrierId];
    if (!cur) return;
    result = resolveBarrierDamage(cur, { amount, type, eventId, outside: !!from && !barrierContains(cur, from, barrierPPF(scene)) });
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
export async function syncBarrierVows(owner) {
  if (!isActiveGM() || !owner) return;
  for (const scene of game.scenes ?? []) {
    const mine = activeBarriers(sceneBarriers(scene)).filter((b) => b.ownerUuid === owner.uuid);
    if (!mine.length) continue;
    await withBarriers(scene, (reg) => { for (const b of mine) if (reg.entries[b.id]?.state === "active") reg.entries[b.id] = barrierVowSync(reg.entries[b.id], owner); });
  }
}
export async function expireBarriers() {
  if (!isActiveGM()) return;
  const now = Number(game.time?.worldTime) || 0;
  for (const scene of game.scenes ?? []) {
    for (const b of expiredBarriers(sceneBarriers(scene), now)) await endSceneBarrier(scene, b.id, "expired");
  }
}
export function barrierIssues(scene) {
  return diagnoseBarriers(sceneBarriers(scene), { sceneId: scene.id, worldTime: Number(game.time?.worldTime) || 0,
    ownerExists: (u) => { try { return !!globalThis.fromUuidSync?.(u); } catch { return false; } },
    regionExists: (id) => !!scene.getEmbeddedDocument?.("Region", id) });
}
/** Safe repair: end what is already over (destroyed or expired), redraw a missing Region, delete stray barrier Regions.
 *  It never adds hit points, never ends a barrier that is still legitimately active. */
export async function repairBarriers(scene) {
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
export function pureBarrierCurtainBase(actor, base) {
  // Pure Barrier is an optional rule of V.6: no discount unless the GM enabled it in Optional rules.
  if (!optOn("pureBarrier")) return base;
  const token = actorToken(actor)?.document ?? actorToken(actor);
  const scene = token?.parent;
  if (!scene) return base;
  const pure = activeBarriers(sceneBarriers(scene)).filter((b) => b.kind === "pureBarrier");
  return pure.length ? curtainCost({ base, pureBarriers: pure, actorUuid: actor.uuid, point: tokenPoint(token), ppf: barrierPPF(scene) }) : base;
}
/** Movement: physical barriers stop creatures their rules keep in or out (the GM moves freely). */
export function barrierMoveCheck(doc, changes, options) {
  if (game.user?.isGM || !["x", "y", "elevation"].some(key => Object.hasOwn(changes ?? {}, key) && changes[key] !== doc?.[key])) return true;
  if (doc?.actor?.effects?.some(effect => effect.flags?.[MODULE_ID]?.darkBinding && liveWard(effect))) {
    ui.notifications.warn(t("ShadowKiller.Pinned"));
    return false;
  }
  const scene = doc?.parent;
  const list = activeBarriers(sceneBarriers(scene)).filter((b) => BARRIER_PROFILES[b.kind].physical);
  if (!list.length) return true;
  const ppf = barrierPPF(scene), from = tokenPoint(doc), to = tokenPoint(doc, changes);
  const teleport = options?.teleport === true || options?.movement?.[doc.id]?.method === "teleport";
  const facts = barrierFacts(doc);
  for (const b of list) {
    if (throughHole(b, from, to, ppf)) continue;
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
export const BARRIER_LAST_POS = new Map();
export const rawPos = (doc) => ({ x: Number(doc.x) || 0, y: Number(doc.y) || 0, elevation: Number(doc.elevation) || 0 });
export function rememberTokens(scene) { for (const tk of scene?.tokens ?? []) BARRIER_LAST_POS.set(tk.uuid, rawPos(tk)); }
export async function enforceBarrierMove(doc, changes, options, userId) {
  if (!isActiveGM() || !["x", "y", "elevation"].some((k) => Object.hasOwn(changes ?? {}, k))) return false;
  const before = BARRIER_LAST_POS.get(doc.uuid);
  const now = rawPos(doc);
  const user = game.users?.get?.(userId);
  if (!before || options?.jjk5eBarrierRevert || !user || user.isGM) { BARRIER_LAST_POS.set(doc.uuid, now); return false; }
  const scene = doc.parent, list = activeBarriers(sceneBarriers(scene)).filter((b) => BARRIER_PROFILES[b.kind].physical);
  const ppf = barrierPPF(scene), from = tokenPoint(doc, before), to = tokenPoint(doc, now);
  const teleport = options?.teleport === true || options?.movement?.[doc.id]?.method === "teleport";
  const facts = barrierFacts(doc);
  const blocked = list.find((b) => !throughHole(b, from, to, ppf) && barrierCrossings(b, from, to, ppf, { teleport }).some((dir) => !accessDecision(b, facts, dir).allowed));
  if (!blocked) { BARRIER_LAST_POS.set(doc.uuid, now); return false; }
  // Undoing a move is not walking back: "bypass" keeps Monk's Active Tile Triggers from firing the same trap again.
  await doc.update(before, { jjk5eBarrierRevert: true, animate: false, bypass: true });
  await chat(doc.actor, `<p><i class="fas fa-torii-gate"></i> ${t("Barrier.Reverted", { name: esc(doc.name), barrier: esc(blocked.name) })}</p>`,
    { whisper: game.users.filter((u) => u.isGM || u.id === userId).map((u) => u.id) });
  return true;
}

/** GM: a pass from Barrier Intruder is used once the creature is inside. */
export async function consumeBarrierPasses(doc, changes) {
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
export async function activateBarrierFeature(actor, item, activity, usage, messageId = null) {
  if (!actor?.isOwner || !item || !activity) return;
  const name = baseName(item);
  const tokenObj = [...(canvas?.tokens?.controlled ?? [])].find((tk) => tk.actor?.uuid === actor.uuid) ?? actorToken(actor);
  const token = tokenObj?.document ?? tokenObj;
  if (!token?.parent) return;
  const sceneId = token.parent.id;
  const cost = Number(item.flags?.[MODULE_ID]?.ceCosts?.[activity.id]);
  let request = null;
  const ofClass = item.flags?.[MODULE_ID]?.classBarrier === true;
  if ((name === "Basic Curtain" || ofClass) && cost > 0) {
    // Who may cross (V.6 seals a physical barrier; the caster chooses whether allies or everyone may pass).
    const access = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { resizable: true, title: t("Barrier.CurtainAccess") }, content: `<p>${t("Barrier.CurtainAccessHint")}</p>`,
      buttons: [{ action: "sealed", label: t("Barrier.AccessSealed"), default: true }, { action: "allies", label: t("Barrier.AccessAllies") },
        { action: "open", label: t("Barrier.AccessOpen") }] }).catch(() => "sealed");
    request = { kind: name === "Barrier Technique" ? "classBarrier" : "curtain", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, extra: Number(usage?.scaling) || 0,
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
  const perfectCast = name === "Perfect Cube" && item.flags?.[MODULE_ID]?.perfectCubeCast === activity.id;
  if ((name === "Dark Cube" || perfectCast) && cost > 0) {
    const target = [...(game.user?.targets ?? [])][0];
    const point = target ? tokenPoint(target.document ?? target) : null;
    // Black Box Reinforcement: each extra CE is one reinforcement; the caster splits them (the rest is Persistence).
    const extra = clamp(Math.floor(Number(usage?.scaling) || 0), 0, darkCubeReinforcementCap(actor));
    const reinforcements = extra + (perfectCast ? 5 : 0);
    let split = { toughness: 0, size: 0 };
    if (reinforcements > 0) {
      const toughness = await promptNumber(t("Barrier.Reinforce"), t("Barrier.ReinforceToughness", { n: reinforcements }), 0);
      const left = Math.max(0, reinforcements - (Math.floor(Number(toughness)) || 0));
      const size = left > 1 ? await promptNumber(t("Barrier.Reinforce"), t("Barrier.ReinforceSize", { n: left }), 0) : 0;
      split = cleanReinforcements(reinforcements, { toughness, size });
    }
    request = { kind: "darkCube", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point, extra, split };
  }
  if (name === "Lesser Warding Talisman") {
    const target = [...(game.user?.targets ?? [])][0];
    request = { kind: "talisman", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point: target ? tokenPoint(target.document ?? target) : panelPoint(token) };
  }
  if (name === "Defensive Constructs" && activity.id === "LightPanelAct001") {
    const target = [...(game.user?.targets ?? [])][0];
    request = { kind: "lightPanel", sceneId, actorUuid: actor.uuid, tokenUuid: token.uuid, itemUuid: item.uuid, point: target ? tokenPoint(target.document ?? target) : panelPoint(token) };
  }
  if (name === "Defensive Constructs" && activity.id === "V7nPaQEVLbt2dL1a") return barrierRequest("panel", { sceneId, actorUuid: actor.uuid }).then((out) => { if (!out?.ok) ui.notifications.warn(t("Space.NoPanel")); return out; });
  if (request) {
    request.requestId = foundry.utils.randomID();
    // The cube goes where its area was placed; only without one does it go to the marked creature. The barrier draws its own area.
    const placed = [...(token.parent.regions ?? [])].filter((a) => a.flags?.dnd5e?.activity === activity.uuid), centre = placed.length && "point" in request ? areaCentre(placed.at(-1), ftToPx(token.parent, 1), Number(token.parent.grid?.size) || 100) : null;
    if (centre && Number.isFinite(centre.x)) request.point = centre;
    request.areas = placed.map((a) => a.id);
    request.messageId = typeof messageId === "string" ? messageId : null;
    // Glass Weakening is charged after the Glass Box's own payment commits, which happens after this hook returns:
    // do not hold the activity up waiting for it.
    if (request.weakenings > 0 && ceAuthorityEnabled()) { finishBarrierRequest(actor, item, activity, usage, request).catch((err) => reportError("barrier", err)); return null; }
    return finishBarrierRequest(actor, item, activity, usage, request);
  }
  if (name === "Barrier Intruder") return promptBarrierIntruder(actor, token);
}
/** Without a target, the panel goes in front of its maker: the free square next to the token. */
function panelPoint(token) {
  const at = clonePositions(token.parent, token, 1)[0], size = Number(token.parent?.grid?.size) || 100;
  return at ? { x: at.x + size / 2, y: at.y + size / 2 } : null;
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
/** A curtain whose wall is that near the token. */
export function weakBarrierBy(token, feet) {
  const scene = token?.parent, at = tokenPoint(token), ppf = barrierPPF(scene), body = 2.5 * (Number(token.width) || 1);
  return activeBarriers(sceneBarriers(scene)).find((b) => b.kind === "curtain" && Math.abs(Math.hypot(at.x - b.x, at.y - b.y) / ppf - b.radius) <= feet + body) ?? null;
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
      const domains = sceneCasters278(scene).map((a) => [a, getDomain(a)]).filter(([, s]) => !s.noBarrier);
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
export function openBarriers() {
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
    const token = bodies(actor)[0];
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
export async function endDomainEnclosures(actor) {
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
