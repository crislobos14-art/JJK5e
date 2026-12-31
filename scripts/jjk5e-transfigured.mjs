/**
 * JJK5e — Idle Transfiguration: transfigured creatures, objects and the reserve. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkTransfigured at the end of its own file and hands over what these functions share with the rest.
 */
import { transfigSource, transfigEligible, transfigDamageTypes, transfigReserve, transfigCap, TRANSFIG_FOLDER, transfigRoom, transfiguredActorData, transfigEven, transfigPointPlan, transfigRedistribute, transfigSplitPatch, transfigAbilities } from "./jjk5e-transfiguration.mjs";
import { cardTarget, MODULE_ID, ceMod, characterLevel, baseName } from "./jjk5e-base.mjs";
import { FOUR_IS_A_PARTY_SWAP } from "./jjk5e-clone-rules.mjs";
import { sgnMod } from "./jjk5e-creator.mjs";

let GM_EXTRA, SPIRIT_ABSORB, SPIRIT_ABSORB_ACTION, announceTransfiguration, chat, cloneSourceToken, confirmDialog, docClass, esc, isActiveGM, isCloneCreation, privateTo, renderSoon, reportError, requireActor, setting, showTransfigOffer, spendCE, t, ui, viaTech;
export function linkTransfigured(d) { ({ GM_EXTRA, SPIRIT_ABSORB, SPIRIT_ABSORB_ACTION, announceTransfiguration, chat, cloneSourceToken, confirmDialog, docClass, esc, isActiveGM, isCloneCreation, privateTo, renderSoon, reportError, requireActor, setting, showTransfigOffer, spendCE, t, ui, viaTech } = d); }

// V.6: necrotic damage from an Idle Transfiguration feature that drops a creature to 0 HP turns it into one of the
// caster's Transfigured Creatures (not Constructs; at most level × CE mod). The GM client creates a world NPC copy in
// the "JJK: Transfigured" folder owned by the caster's players; the reserve window opens, deploys and stores them.
const pendingTransfig = new WeakMap();
/** Soul Multiplicity: Body Repel and Polymorphic Soul Isomer spend 2+ transfigured creatures. */
export const SOUL_FUSION = new Set(["Qa1Z5K8PGagni1yp", "DkMPUGZUeB2uIync"]);
const TRANSFIG_SEEN = new Set();
export const TRANSFIG_OFFERED = new Map();   // "<caster>|<target>" → when the choice was offered

export function transfigOrigin(options) {
  const origin = options?.originatingMessage ?? options?.origin;
  const activity = origin?.getAssociatedActivity?.();
  const item = activity?.item ?? origin?.getAssociatedItem?.();
  const caster = activity?.actor ?? item?.actor ?? origin?.getAssociatedActor?.();
  return { origin, item, caster, rolls: origin?.rolls };
}

export function captureTransfiguration(actor, amount, updates, options) {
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

export async function resolveTransfiguration(actor, amount, options) {
  const map = options ? pendingTransfig.get(options) : null;
  const pending = map?.get(actor?.uuid);
  if (!pending) return;
  map.delete(actor.uuid);
  if (Number(actor.system?.attributes?.hp?.value) > 0) return;
  return requestTransfiguration({ targetUuid: actor.uuid, ...pending });
}

function requestTransfiguration(payload) {
  if (game.user.isGM) return GM_EXTRA.transfigure(payload);
  // A player's client saw the kill (Midi-QOL runs the workflow there): ask the GM, who checks the caster has
  // Idle Transfiguration and that the target is down (the GM's own HP-drop watch may also catch it; one copy is made).
  // With "Ask before transfiguring" the player decides here (the same pop-up the GM would send; shown once).
  if (setting("transfigOffer") !== false) {
    return showTransfigOffer({ casterUuid: payload.casterUuid, targetUuid: payload.targetUuid, name: payload.targetName }).catch(() => false);
  }
  return viaTech("transfigureTarget", { actorUuid: payload.casterUuid, targetUuid: payload.targetUuid });
}

/**
 * 2.29.4: the GM recognises a Transfiguration kill by itself, whoever rolled and whichever module applied the damage
 * (dnd5e card buttons, Midi-QOL, a manual edit right after the roll). Every client sees the usage and damage cards of
 * an Idle Transfiguration feature with necrotic damage; the GM keeps them for 30 s with their targets. When an NPC's
 * HP then drops from above 0 to 0, the newest matching card names the caster.
 */
const TRANSFIG_HITS = new Map();
export const TRANSFIG_WINDOW = 120000;
export function noteTransfigCard(message) {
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
  for (const tgt of message.system?.targets ?? message.flags?.dnd5e?.targets ?? []) for (const uuid of [cardTarget(tgt), tgt?.token]) if (uuid) targets.add(uuid);
  const midi = message.flags?.["midi-qol"] ?? {};
  for (const u of [...(midi.targetUuids ?? []), ...(midi.hitTargetUuids ?? []), ...(midi.failedSaveUuids ?? [])]) if (u) targets.add(u);
  const now = Date.now();
  for (const [k, v] of TRANSFIG_HITS) if (now - v.at > TRANSFIG_WINDOW) TRANSFIG_HITS.delete(k);
  const prev = TRANSFIG_HITS.get(message.id);
  TRANSFIG_HITS.set(message.id, { casterUuid: caster.uuid, at: now, targets: new Set([...(prev?.targets ?? []), ...targets]) });
}
/** Evidence that this caster's Idle damage downed this creature (flag from detection, or a recent Idle card). */
export function transfigKillEvidence(target, caster) {
  const ids = transfigCasterIds(caster);
  const mark = target.getFlag?.(MODULE_ID, "idleKill");
  if (mark && ids.has(mark.caster)) return true;
  const now = Date.now();
  return [...TRANSFIG_HITS.values()].some((v) => ids.has(v.casterUuid) && now - v.at <= TRANSFIG_WINDOW
    && v.targets.size > 0 && transfigTargetMatch(v.targets, target));
}
/** Does a recorded target uuid name this actor (actor uuid, its token's uuid or the token actor's)? Pure-ish helper. */
function transfigTargetMatch(targets, actor) {
  if (!targets?.size) return true;
  const ids = new Set([actor.uuid, actor.token?.uuid, ...(actor.getActiveTokens?.() ?? []).map((tk) => tk.document?.uuid)].filter(Boolean));
  for (const u of targets) if (ids.has(u) || [...ids].some((id) => u.startsWith(`${id}.`) || id.startsWith(`${u}.`))) return true;
  return false;
}
export function transfigHpDrop(actor, changes, options) {
  if (!isActiveGM() || !setting("transfiguredCreatures") || options?.midiUndo || actor?.type !== "npc") return;
  const after = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
  const snapshot = options?.jjk5eHpBefore;
  const known = snapshot != null;
  const before = Number(snapshot?.value ?? snapshot);
  if (Number(after) > 0) {
    for (const key of TRANSFIG_OFFERED.keys()) if (key.endsWith("|" + actor.uuid)) TRANSFIG_OFFERED.delete(key);
    for (const hit of TRANSFIG_HITS.values()) {
      for (const uuid of hit.targets) if (transfigTargetMatch(new Set([uuid]), actor)) hit.targets.delete(uuid);
    }
    return;
  }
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
export function midiTransfiguration(workflow) {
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

/**
 * 2.34: every uuid that names this caster. A creature made while the caster was a token actor, or before the world
 * actor was re-imported under the same id, still belongs to it (the panel and the reserve used to disagree).
 */
export function transfigCasterIds(caster) {
  const ids = new Set();
  if (!caster) return ids;
  if (caster.uuid) ids.add(caster.uuid);
  const base = caster.isToken ? (caster.token?.baseActor ?? game.actors?.get?.(caster.token?.actorId)) : caster;
  if (base?.uuid) ids.add(base.uuid);
  if (base?.id) ids.add(`Actor.${base.id}`);
  return ids;
}
export function transfigReserveOf(caster) {
  return transfigReserve(game.actors ?? [], transfigCasterIds(caster), [...(game.scenes ?? [])].flatMap(scene => [...(scene.tokens ?? [])]));
}
/** Player-side message for a Transfiguration result ({ ok, reason, name, cap } or an old GM's boolean). */
function transfigReport(res, name = "") {
  if (res === true || res?.ok) return true;
  const reason = res?.reason ?? "unknown";
  const who = res?.name || name || "?";
  const key = { construct: "Transfig.Construct", full: "Transfig.Full", permission: "Transfig.Why.permission",
    noTechnique: "Transfig.Why.noTechnique", busy: "Transfig.Why.busy", offered: "Transfig.Why.offered",
    notDown: "Transfig.Why.notDown", notNpc: "Transfig.Why.notNpc", already: "Transfig.Why.already", self: "Transfig.Why.self",
    none: "Transfig.Why.none", noEvent: "Transfig.Why.noEvent", noHit: "Transfig.NoHit" }[reason] ?? "Transfig.NoneMade";
  ui.notifications.warn(t(key, { name: who, cap: res?.cap ?? "?" }));
  return false;
}
// Open the editor on the accepting player's client, outside the GM queue. A retry or dismissal never creates a second actor.
export async function takeTransfigured(caster,targetUuid,name="",recovery=false) {
  const result=await viaTech("transfigureTarget",{actorUuid:caster.uuid,targetUuid,recovery}).catch(()=>false);
  if (!transfigReport(result,name)) return false;
  if (result?.reason==="created" && result.copyId) {
    const copy=game.actors.get(result.copyId), tr=copy?.flags?.jjk5e?.transfigured;
    if (tr?.spare>0 && copy.isOwner && transfigCasterIds(caster).has(tr.caster)) {
      try { await transfigSplitDialog(copy); }
      catch (error) { reportError("transfigured allocation",error); }
    }
  }
  return true;
}
export function transfigCapOf(caster) {
  return transfigCap(characterLevel(caster), ceMod(caster));
}

const OBJECT_SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
/** Cost of a plan (pure): properties and size steps at 1, Special at 3. */
export function objectTransfigCost({ add = [], remove = [], steps = 0, special = "" } = {}) {
  return add.length + remove.length + Math.abs(Math.trunc(Number(steps) || 0)) + (String(special).trim() ? 3 : 0);
}
export async function objectTransfigure(actor, paid, { refundable = true } = {}) {
  paid = Math.max(0, Math.floor(Number(paid) || 0));
  const refund = async (n) => { if (refundable && n > 0) await spendCE(actor, -n, t("ObjTransfig.Title")).catch(() => null); };
  const items = [...actor.items].filter((i) => ["weapon", "equipment", "tool", "loot", "consumable"].includes(i.type));
  if (!items.length) { ui.notifications.warn(t("ObjTransfig.NoItem")); await refund(paid); return false; }
  const props = Object.entries(CONFIG.DND5E?.itemProperties ?? {}).filter(([, v]) => v?.label);
  const content = `<p>${t("ObjTransfig.Hint", { paid })}</p>
    <label>${t("ObjTransfig.Item")} <select name="item">${items.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join("")}</select></label>
    <label>${t("ObjTransfig.Add")} <select name="add" multiple size="6">${props.map(([k, v]) => `<option value="${k}">${esc(game.i18n.localize(v.label))}</option>`).join("")}</select></label>
    <label>${t("ObjTransfig.Remove")} <select name="remove" multiple size="4">${props.map(([k, v]) => `<option value="${k}">${esc(game.i18n.localize(v.label))}</option>`).join("")}</select></label>
    <label>${t("ObjTransfig.Size")} <input type="number" name="steps" value="0" step="1" min="-5" max="5"></label>
    <label>${t("ObjTransfig.Special")} <input type="text" name="special" maxlength="200"></label>`;
  const plan = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: t("ObjTransfig.Title"), icon: "fas fa-hammer" }, content, rejectClose: false,
    ok: { label: t("ObjTransfig.Apply"), callback: (_e, b) => { const f = b.form.elements;
      const sel = (n) => [...(f[n]?.selectedOptions ?? [])].map((o) => o.value);
      return { item: f.namedItem("item").value, add: sel("add"), remove: sel("remove"), steps: Number(f.steps.value) || 0, special: f.special.value }; } } });
  if (!plan) { await refund(paid); return false; }
  return applyObjectTransfig(actor, plan, paid, { refundable });
}
export async function applyObjectTransfig(actor, plan, paid, { refundable = true } = {}) {
  const refund = async (n) => { if (refundable && n > 0) await spendCE(actor, -n, t("ObjTransfig.Title")).catch(() => null); };
  const item = actor.items.get(plan.item);
  const cost = objectTransfigCost(plan);
  const max = 2 * (Number(actor.system?.attributes?.prof) || 2);
  if (!item || !cost || cost > Math.min(paid, max)) {
    ui.notifications.warn(t("ObjTransfig.TooMuch", { cost, paid, max }));
    await refund(paid);
    return false;
  }
  if (cost < paid) await refund(paid - cost);
  const have = new Set(item.system?.properties ?? []);
  const added = plan.add.filter((k) => !have.has(k)), removed = plan.remove.filter((k) => have.has(k));
  const next = new Set([...have, ...added].filter((k) => !removed.includes(k)));
  const update = { "system.properties": [...next] };
  const size = item.system?.size;
  if (plan.steps && size !== undefined) {
    const i = Math.max(0, OBJECT_SIZES.indexOf(size ?? "med"));
    update["system.size"] = OBJECT_SIZES[Math.max(0, Math.min(OBJECT_SIZES.length - 1, i + Math.trunc(plan.steps)))];
  }
  update[`flags.${MODULE_ID}.objectTransfig`] = { caster: actor.uuid, added, removed, size: plan.steps ? size ?? null : undefined,
    special: String(plan.special ?? "").trim(), cost };
  await item.update(update);
  await chat(actor, `<p><i class="fas fa-hammer"></i> ${t("ObjTransfig.Done", { name: esc(item.name), cost })}</p>
    ${update[`flags.${MODULE_ID}.objectTransfig`].special ? `<p><em>${t("ObjTransfig.SpecialNote")}</em> ${esc(update[`flags.${MODULE_ID}.objectTransfig`].special)}</p>` : ""}
    <button type="button" data-jjk5e-objtransfig-undo="${esc(item.uuid)}"><i class="fas fa-rotate-left"></i> ${t("ObjTransfig.Undo")}</button>`);
  return true;
}
/** Dismiss (free action, touching): restore only what the transfiguration changed; other changes stay. */
export async function undoObjectTransfig(item) {
  const f = item?.flags?.[MODULE_ID]?.objectTransfig;
  if (!f || !item.isOwner) return false;
  const now = new Set(item.system?.properties ?? []);
  for (const k of f.added ?? []) now.delete(k);
  for (const k of f.removed ?? []) now.add(k);
  const update = { "system.properties": [...now], [`flags.${MODULE_ID}.-=objectTransfig`]: null };
  if (f.size !== undefined && f.size !== null) update["system.size"] = f.size;
  await item.update(update);
  return true;
}
/** Uses whose effect is made by the GM's client (viaTech) after payment. */
export function techniqueUseNeedsGM(activity) {
  const id = activity?.id, flags = activity?.item?.flags?.jjk5e;
  if (!id || !flags) return false;
  return (flags.mindset && baseName(activity.item)==="Exceptional") || isCloneCreation(activity) || !!flags.tokenSwap?.[id] || SOUL_FUSION.has(id) || id === SPIRIT_ABSORB || id === SPIRIT_ABSORB_ACTION
    || (id === FOUR_IS_A_PARTY_SWAP && baseName(activity.item) === "Four is a Party");
}
/** Midi-QOL auto-places self-centred radii and needs a GM to attach them (pure on its arguments). */
export function midiNeedsGMForArea(activity, user, activeGM, midiActive) {
  if (!midiActive || user?.isGM || activeGM) return false;
  const units = activity?.range?.units;
  const type = activity?.target?.template?.type;
  return ["self", undefined, ""].includes(units) && ["radius", "squareRadius"].includes(type);
}
/** Dice the next Body Repel roll takes from the fusion's pool (pure): the chosen split, else all that are left. */
export function soulRepelTake(plan) {
  const left = Math.max(0, Math.floor(Number(plan?.left) || 0));
  const next = Math.floor(Number(plan?.next) || 0);
  return left ? (next > 0 ? Math.min(next, left) : left) : 0;
}
/** Body Repel: 4d8 with two creatures, +1d8 for each one more (pure). */
function soulFusionExtraDice(n) { return Math.max(0, Math.floor(Number(n) || 0) - 2); }
/**
 * 2.34 Soul Multiplicity: the player chooses how many Transfigured Creatures to fuse (two or more) before anything
 * is paid. The usage hook is synchronous: the first use asks and stops; the choice uses the activity again.
 */
export function validFusionSelection269(plan, activity, live, checkTime = true) {
  if (!plan || plan.activityId !== activity.id || !Array.isArray(plan.ids) || !plan.ids.every(id=>typeof id==="string" && id.length>0) ||
      plan.ids.length !== plan.n || plan.n < 2 || new Set(plan.ids).size !== plan.n) return false;
  const age=Date.now()-Number(plan.at);
  if (checkTime && !(age>=0 && age<60000)) return false;
  return plan.ids.every(id => live.has(id));
}

export function soulFusionReady(actor, activity) {
  const rows = transfigReserveOf(actor);
  if (rows.length < 2) { ui.notifications.warn(t("Transfig.NeedTwo")); return false; }
  if (activity.id === ISOMER_ACTIVITY && !cloneSourceToken(actor, canvas?.scene)) { ui.notifications.warn(t("Transfig.IsomerNoToken")); return false; }
  const plan = actor.getFlag?.(MODULE_ID, "soulFusion");
  const live = new Set(rows.map((r) => r.id));
  if (validFusionSelection269(plan, activity, live)) return true;
  soulFusionAsk(actor, rows.length).then(async (n) => {
    if (!n) return;
    // The chosen creatures by id (stored ones first): the same ones are spent after payment, or none.
    const ids = [...transfigReserveOf(actor)].sort((a, b) => (a.deployed ? 1 : 0) - (b.deployed ? 1 : 0)).slice(0, n).map((r) => r.id);
    await actor.setFlag(MODULE_ID, "soulFusion", { activityId: activity.id, n, ids, at: Date.now() });
    return activity.use?.();
  }).catch((err) => reportError("soul multiplicity", err));
  return false;
}
/**
 * The Polymorphic Soul Isomer of V.6 for this many souls. Pure. Every 2 souls after the first 2: +2 to Strength, Dexterity
 * and Constitution, one more damage die (its attack counts it from the souls) and 20 fewer hit points at most. It attacks
 * with the proficiency bonus of its maker.
 */
export function isomerSheet(printed, souls, prof) {
  const data = structuredClone(printed), more = Math.max(0, Math.floor((souls - 2) / 2));
  for (const key of ["str", "dex", "con"]) data.system.abilities[key].value += 2 * more;
  const hp = Math.max(1, data.system.attributes.hp.max - 20 * more);
  Object.assign(data.system.attributes.hp, { value: hp, max: hp });
  data.effects = [...(data.effects ?? []), { name: "Proficiency bonus of its maker", img: data.img, type: "base", transfer: false, disabled: false, statuses: [], duration: {},
    changes: [{ key: "system.attributes.prof", mode: 5, value: String(prof), priority: 20 }], flags: {} }];
  return data;
}
export const ISOMER_ACTIVITY = "DkMPUGZUeB2uIync";
async function soulFusionAsk(actor, max) {
  const n = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"],
    window: { resizable: true, title: `${t("Transfig.FuseTitle")} — ${actor.name}`, icon: "fas fa-people-group" },
    content: `<p>${t("Transfig.FuseAsk", { max })}</p><label>${t("Transfig.FuseCount")} <input type="number" name="n" min="2" max="${max}" step="1" value="2"></label>`,
    ok: { label: t("Transfig.FuseTitle"), callback: (_ev, button) => Number(button.form.elements.n.value) }, rejectClose: false });
  if (n == null) return 0;
  if (!Number.isInteger(n) || n < 2 || n > max) { ui.notifications.warn(t("Transfig.FuseBad", { max })); return 0; }
  return n;
}
/** After the use is paid: release the fused creatures (stored ones first) and keep the extra Body Repel dice. */
export async function spendSoulFusion(actor, activity) {
  const plan = actor.getFlag(MODULE_ID, "soulFusion");
  if (plan?.activityId !== activity.id) { ui.notifications.info(t("Transfig.FuseHint")); return openTransfigReserve(actor); }
  // Claimed once: a second postUse for the same use (retry, second client) finds no plan.
  await actor.unsetFlag(MODULE_ID, "soulFusion");
  const live = new Set(transfigReserveOf(actor).map((r) => r.id));
  // A long roll may outlast the selection window. Never spend a partial or duplicate selection.
  if (!validFusionSelection269(plan, activity, live, false)) { ui.notifications.warn(t("Transfig.FusionStopped")); return 0; }
  const ids = plan.ids;
  if (activity.id === ISOMER_ACTIVITY) {
    const made = await viaTech("fuseIsomer", { actorUuid: actor.uuid, ids, sceneId: canvas?.scene?.id }).catch(() => false);
    if (!made) {
      // Nothing was spent on the creatures; the usage handler gives the CE back when this returns 0.
      ui.notifications.warn(t("Transfig.IsomerFailed"));
      return 0;
    }
    await chat(actor, `<p><i class="fas fa-people-group"></i> ${t("Transfig.FusedIsomer", { name: esc(actor.name), n: ids.length, dice: 0, left: transfigReserveOf(actor).length })}</p>`);
    return ids.length;
  }
  let used = 0;
  for (const id of ids) if (await viaTech("releaseTransfigured", { actorUuid: actor.uuid, id })) used++;
  const dice = 4 + soulFusionExtraDice(used);
  if (activity.id === "Qa1Z5K8PGagni1yp") await actor.setFlag(MODULE_ID, "soulFusionDamage", { n: used, total: dice, left: dice, next: null, at: Date.now() });
  const split = dice > 1 ? `<p>${t("Transfig.RepelSplit")}</p><div class="jjk-repel-split">${Array.from({ length: dice - 1 }, (_, k) =>
    `<button type="button" data-jjk5e-repel-next="${k + 1}" data-actor="${esc(actor.uuid)}">${k + 1}d8</button>`).join("")}</div>` : "";
  await chat(actor, `<p><i class="fas fa-people-group"></i> ${t("Transfig.FusedRepel",
    { name: esc(actor.name), n: used, dice, left: transfigReserveOf(actor).length })}</p>${split}`);
  return used;
}

/** Keep the Soul Multiplicity tracker in step with the reserve. */
/** 2.34.2: the panel reads the reserve directly (setReserveProvider); nothing to write any more. */
export async function syncSoulsTracker() { return; }

/**
 * 2.34: the copy already made for this creature (its flag, the same event, or the same source token). A retry after a
 * half-finished creation (actor made, flag not written) completes it instead of making a second copy.
 */
async function existingTransfigCopy(target, caster, eventId) {
  const into = target.getFlag?.(MODULE_ID, "transfiguredInto");
  const byFlag = into ? await fromUuid(into).catch(() => null) : null;
  if (byFlag) return byFlag;
  return (game.actors ?? []).find((a) => { const tr = a.flags?.jjk5e?.transfigured;
    return tr && (tr.eventId === eventId || (tr.target && tr.target === target.uuid && transfigCasterIds(caster).has(tr.caster))); }) ?? null;
}
export async function transfigureNow({ targetUuid, casterUuid, eventId }, out = {}) {
  if (!game.user.isGM || !eventId) { out.reason = "none"; return false; }
  if (TRANSFIG_SEEN.has(eventId)) { out.reason = "exists"; return false; }
  const target = await fromUuid(targetUuid).catch(() => null);
  const caster = await fromUuid(casterUuid).catch(() => null);
  out.name = target?.name ?? "";
  if (!target || !caster) { out.reason = "none"; return false; }
  // Duplicate requests (two damage paths, a reload, a second click) find the copy already made.
  const existing = await existingTransfigCopy(target, caster, eventId);
  if (existing || target.getFlag?.(MODULE_ID, "transfiguredInto")) {
    if (existing && !target.getFlag?.(MODULE_ID, "transfiguredInto")) await target.setFlag(MODULE_ID, "transfiguredInto", existing.uuid).catch(() => null);
    if (existing) await syncSoulsTracker(caster).catch(() => null);
    out.reason = "exists";
    return false;
  }
  // Optional table rule applies only to the owner's explicit reserve action, never an ambient HP change.
  const atZero = String(eventId).startsWith("manual:") && !!setting("transfigAtZero");
  if (transfigCasterIds(caster).has(target.uuid)) { out.reason="self";return false; }
  if (atZero && ![0,"0"].includes(target.system?.attributes?.hp?.value)) { out.reason="notDown";return false; }
  const check = transfigEligible({ target, caster, before: 1, after: target.system?.attributes?.hp?.value, allowCharacter: atZero });
  if (!check.ok) {
    out.reason = check.reason;
    if (check.reason === "construct") await chat(caster, `<p><i class="fas fa-ban"></i> ${t("Transfig.Construct", { name: esc(target.name) })}</p>`);
    return false;
  }
  if (!atZero && String(eventId).startsWith("manual:") && !transfigKillEvidence(target, caster)) { out.reason = "noEvent"; return false; }
  if (!String(eventId).startsWith("manual:")) await target.setFlag(MODULE_ID, "idleKill", { caster: caster.uuid, eventId, at: Date.now() }).catch(() => null);
  const cap = transfigCapOf(caster);
  const count = transfigReserveOf(caster).length;
  out.cap = cap;
  if (!transfigRoom(count, cap)) {
    out.reason = "full";
    await chat(caster, `<p><i class="fas fa-ban"></i> ${t("Transfig.Full", { name: esc(target.name), cap })}</p>`);
    return false;
  }
  // 2.31.3: a kill the module detects is an offer, not a decision. The caster's player (or the GM for an NPC) decides
  // from the chat card. A retry is still allowed after an automatic write failure.
  if (!String(eventId).startsWith("manual:")) {
    const key = `${caster.uuid}|${target.uuid}`;
    const now = Date.now();
    if (setting("transfigOffer") !== false && now - (TRANSFIG_OFFERED.get(key) ?? 0) < 60000) return false;
    for (const [k, at] of TRANSFIG_OFFERED) if (now - at > TRANSFIG_WINDOW) TRANSFIG_OFFERED.delete(k);
    TRANSFIG_OFFERED.set(key, now);
  }
  if (!String(eventId).startsWith("manual:") && setting("transfigOffer") !== false) {
    // An announcement on the screen of whoever plays the caster (the GM for an NPC or when no owner is online).
    const asked = await announceTransfiguration(caster, target, count, cap);
    if (!asked) await chat(caster, `<p><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Offer", { name: esc(target.name), count, cap })}</p>
      <button type="button" data-jjk5e-transfig-take="${esc(caster.uuid)}" data-target="${esc(target.uuid)}"><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Take")}</button>`,
      privateTo(caster));
    out.reason = "offered";
    return true;
  }
  let folder = game.folders.find((f) => f.type === "Actor" && f.name === TRANSFIG_FOLDER);
  if (!folder) folder = await docClass("Folder").create({ name: TRANSFIG_FOLDER, type: "Actor" });
  const source = target.toObject();
  if (atZero) {
    // Limit a player-owned copy to public appearance, combat stats and movement. Never copy player notes or flags.
    const { abilities, attributes, traits } = source.system;
    source.system = { abilities, attributes: { hp: { value: 0, max: target.system.attributes.hp.max },
      movement: attributes?.movement }, traits: { size: traits?.size } };
    source.flags = {};
    source.items = [];
    source.prototypeToken = { texture: { src: target.prototypeToken?.texture?.src ?? source.img } };
  }
  // Foundry's serialized actor may omit prepared scores from active effects or advancements.
  // Read only the six scores and keep the original sheet untouched.
  source.system.abilities ??= {};
  for (const key of ["str","dex","con","int","wis","cha"]) {
    const value = target.system.abilities?.[key]?.value;
    if (Number.isInteger(value) && value>0) source.system.abilities[key]={...source.system.abilities[key],value};
  }
  const data = transfiguredActorData(source, { caster: caster.uuid, casterName: caster.name, eventId, folder: folder.id,
    strikeName: t("Transfig.Strike"), prefix: t("Transfig.Prefix"), target: target.uuid });
  const owners = Object.entries(caster.ownership ?? {}).filter(([id, lvl]) => id !== "default" && lvl >= 3);
  data.ownership = { default: 0, ...Object.fromEntries(owners.map(([id]) => [id, 3])) };
  const created = await docClass("Actor").create(data);
  if (!created) { out.reason = "failed"; return false; }
  out.reason = "created";
  out.copyId = created.id;
  TRANSFIG_SEEN.add(eventId);
  if (TRANSFIG_SEEN.size>4096) TRANSFIG_SEEN.delete(TRANSFIG_SEEN.values().next().value);
  await target.setFlag(MODULE_ID, "transfiguredInto", created.uuid).catch(() => null);
  await syncSoulsTracker(caster).catch(() => null);
  await chat(caster, `<p><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Created", { name: esc(target.name), count: count + 1, cap })}</p>
    <button type="button" data-jjk5e-transfig="${esc(caster.uuid)}"><i class="fas fa-users"></i> ${t("Transfig.Reserve")}</button>`);
  if (TRANSFIG_APP.app?.rendered) renderSoon(TRANSFIG_APP.app);
  return true;
}

// A synthetic token can use its linked world reserve, with ownership rechecked by the GM.
export async function ownsTransfigured(copy,actorUuid,userId) {
  const owner=copy?.flags?.jjk5e?.transfigured?.caster;
  if (!owner || !actorUuid) return false;
  if (owner===actorUuid) return true;
  const caster=await fromUuid(actorUuid).catch(()=>null);
  if (!transfigCasterIds(caster).has(owner)) return false;
  const user=userId ? game.users.get(userId) : game.user;
  return !!user && (user.isGM || !!copy.testUserPermission?.(user,"OWNER"));
}

/** The Isomer lasts one minute: removed once world time passes it or its combat reaches the tenth round after. */
export async function sweepIsomers() {
  if (!isActiveGM()) return;
  const now = Number(game.time?.worldTime) || 0;
  for (const a of [...(game.actors ?? [])]) {
    const iso = a.flags?.jjk5e?.isomer;
    if (!iso) continue;
    const combat = iso.combat ? game.combats?.get?.(iso.combat) : null;
    const over = combat ? Number(combat.round) > Number(iso.round) : now >= Number(iso.expires);
    if (!over) continue;
    for (const scene of game.scenes ?? []) {
      const tk = (scene.tokens ?? []).filter((d) => d.actorId === a.id).map((d) => d.id);
      if (tk.length) await scene.deleteEmbeddedDocuments("Token", tk);
    }
    await a.delete();
  }
}

const SPLIT_STATS = ["str", "dex", "con"];
const SPLIT_OPEN = new Set();

function transfigBaseScores(copy) {
  const tr = copy.flags?.jjk5e?.transfigured ?? {};
  if (tr.base) return { ...tr.base };
  // Old copies only recorded a total. Use their saved split or the original default.
  const prior = tr.alloc ?? transfigEven(Number(tr.spare) || 0);
  return Object.fromEntries(SPLIT_STATS.map(k=>[k,(Number(copy._source?.system?.abilities?.[k]?.value ??
    copy.system?.abilities?.[k]?.value) || 10) - prior[k]]));
}

function splitFingerprint(copy) {
  const source = copy._source?.system?.abilities ?? copy.system?.abilities;
  return JSON.stringify([copy.flags?.jjk5e?.transfigured, ...SPLIT_STATS.map(k=>source?.[k]?.value)]);
}

function transfigEditorHTML({base,spare,gains,initial,provisional,id}) {
  const label = k => game.i18n.localize(CONFIG.DND5E?.abilities?.[k]?.label ?? k.toUpperCase());
  const breakdown = gains ? ["int","wis","cha"].map(k=>esc(label(k))+" +"+gains[k]).join(" · ") : "";
  const fields = SPLIT_STATS.map(k=>{
    const name=esc(label(k));
    const control=(step,icon,title)=>`<button type="button" data-part="${k}" data-spend="${step}" aria-label="${t("Transfig."+title)} · ${name}"
      title="${t("Transfig."+title)}"><i class="fa-solid fa-${icon}" aria-hidden="true"></i></button>`;
    return `<div class="jjk-pool-stat">
      <label for="jjk-points-${id}-${k}">${name}<small>${t("Transfig.Base")} ${base[k]}</small></label>
      <div class="jjk-pool-step">${control("-","minus","Minus")}
        <input id="jjk-points-${id}-${k}" name="${k}" type="number" step="1" inputmode="numeric" min="0" max="${spare}" required value="${initial[k]}">
        ${control("+","plus","Plus")}${control("max","angles-right","SpendAll")}</div>
      <output data-score="${k}" for="jjk-points-${id}-${k}" aria-label="${name} · ${t("Transfig.Score")}"></output>
    </div>`;
  }).join("");
  return `<section class="jjk-transfig-split">
    <div class="jjk-pool-top"><div>${t("Transfig.Pool")}<strong><span data-left></span> / ${spare}</strong></div>
      <div>${t("Transfig.Armor")}<strong data-ac></strong></div></div>
    <progress max="${Math.max(1,spare)}" value="0" aria-label="${t("Transfig.Pool")}"></progress>
    ${breakdown?`<small>${breakdown}</small>`:""}
    ${fields}
    <p data-message role="status" aria-live="polite"></p>
    <div class="jjk-pool-actions">
      <button type="button" data-spend="clear">${t("Transfig.ClearPool")}</button>
      <button type="button" data-spend="even">${t("Transfig.Distribute")}</button>
      <button type="button" data-spend="restore">${t("Transfig.RestorePool")}</button>
    </div>
    ${provisional?`<small>${t("Transfig.DefaultPool")}</small>`:""}
  </section>`;
}
function readTransfigInputs(form) {
  return Object.fromEntries(SPLIT_STATS.map(k=>[k,form?.elements?.[k]?.value]));
}
function bindTransfigEditor(root,{base,spare,saved}) {
  const panel = root?.querySelector?.(".jjk-transfig-split");
  const form = panel?.closest("form") ?? panel?.querySelector("input")?.form;
  if (!form || panel.dataset.bound) return;
  panel.dataset.bound = "1";
  const save = root.querySelector('button[type="submit"]') ??
    Array.from(root.querySelectorAll("button[data-action]")).find(b=>["ok","yes"].includes(b.dataset.action));
  const current = () => transfigPointPlan(base,spare,readTransfigInputs(form));
  const refresh = () => {
    const plan = current();
    const available = Math.max(0,plan?.remaining ?? 0);
    const valid = !!plan && plan.remaining >= 0;
    const complete = plan?.remaining === 0;
    if (save) save.disabled = !complete;
    panel.dataset.state = !valid ? "invalid" : complete ? "ready" : "editing";
    panel.querySelector("[data-left]").textContent = plan ? available : "—";
    panel.querySelector("progress").value = available;
    panel.querySelector("[data-ac]").textContent = valid ? plan.ac : "—";
    panel.querySelector("[data-message]").textContent = !plan ? t("Transfig.PoolInvalid")
      : !valid ? t("Transfig.TooMany",{n:-plan.remaining})
      : complete ? t("Transfig.PoolReady") : t("Transfig.PoolLeft",{n:available});
    for (const k of SPLIT_STATS) {
      const field = form.elements[k];
      const max = plan ? Math.max(0,plan.points[k]+plan.remaining) : spare;
      field.max = String(max);
      field.setAttribute("aria-invalid",String(!field.validity.valid || !/^\d+$/.test(field.value)));
      panel.querySelector('[data-score="'+k+'"]').textContent = valid ? plan.scores[k]+" ("+sgnMod(plan.scores[k])+")" : "—";
      for (const button of panel.querySelectorAll('[data-part="'+k+'"]')) {
        button.disabled = button.dataset.spend==="-" ? !(plan?.points[k]>0) : available===0;
      }
    }
  };
  panel.addEventListener("input",refresh);
  panel.addEventListener("click",event=>{
    const button = event.target.closest("button[data-spend]");
    if (!button || button.disabled) return;
    event.preventDefault();
    const {spend,part} = button.dataset;
    const plan = current();
    if (part && plan) {
      const change = spend==="max" ? plan.remaining : spend==="+" ? 1 : -1;
      form.elements[part].value = String(plan.points[part]+change);
    } else {
      const values = spend==="restore" ? saved : transfigEven(spend==="even" ? spare : 0);
      for (const k of SPLIT_STATS) form.elements[k].value=String(values[k]);
    }
    refresh();
  });
  // Enter or a custom dialog skin must respect the same validation as the visible button.
  form.addEventListener("submit",event=>{
    if (panel.isConnected && current()?.remaining !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      refresh();
    }
  },true);
  refresh();
}
async function transfigSplitDialog(copy) {
  const tr=copy?.flags?.jjk5e?.transfigured;
  if (!tr || !copy.isOwner || SPLIT_OPEN.has(copy.uuid)) return false;
  SPLIT_OPEN.add(copy.uuid);
  try {
    const snapshot=splitFingerprint(copy);
    let gains=tr.gains, base=transfigBaseScores(copy);
    if (!gains && tr.target) {
      const original=await fromUuid(tr.target).catch(()=>null);
      const abilities=original?.system?.abilities;
      if (abilities && [...SPLIT_STATS,"int","wis","cha"].every(k=>Number.isSafeInteger(abilities[k]?.value))) {
        gains=transfigAbilities(abilities).gains;
        if (!tr.base) base=Object.fromEntries(SPLIT_STATS.map(k=>[k,abilities[k].value]));
      }
    }
    const spare=gains ? gains.int+gains.wis+gains.cha : Number(tr.spare);
    if (!Number.isSafeInteger(spare) || spare<0 || (!spare && !tr.spare)) {
      ui.notifications.info(t("Transfig.EmptyPool"));
      return false;
    }
    const raw=copy._source?.system?.abilities ?? copy.system.abilities;
    const previous=tr.alloc ?? Object.fromEntries(SPLIT_STATS.map(k=>[k,Number(raw?.[k]?.value)-base[k]]));
    const saved=transfigRedistribute(base,spare,previous) ? previous : transfigEven(spare);
    const provisional=!tr.alloc && !!tr.gains;
    const model={id:copy.id,base,spare,gains,saved,initial:provisional ? transfigEven(0) : saved,provisional};
    const answer=await foundry.applications.api.DialogV2.prompt({
      classes:["jjk5e-ui","jjk5e-dialog","jjk-split-dialog"],
      window:{resizable:true,title:t("Transfig.Split")+" — "+copy.name,icon:"fas fa-dumbbell"},position:{width:510},
      content:transfigEditorHTML(model),rejectClose:false,
      render:(event,dialog)=>bindTransfigEditor(dialog?.element ?? event?.target?.element ?? dialog,model),
      ok:{label:t("Transfig.SavePool"),callback:(_ev,button)=>readTransfigInputs(button.form)}
    });
    if (!answer) return false;
    const patch=transfigSplitPatch(base,spare,gains,answer);
    if (!patch) { ui.notifications.warn(t("Transfig.SplitBad",{spare})); return false; }
    if (!copy.isOwner || game.actors.get(copy.id)!==copy || splitFingerprint(copy)!==snapshot) {
      ui.notifications.warn(t("Transfig.Changed"));
      return false;
    }
    const updated=await copy.update(patch);
    if (!updated) return false;
    const scores=Object.fromEntries(SPLIT_STATS.map(k=>[k,updated.system.abilities[k].value]));
    ui.notifications.info(t("Transfig.PoolSaved")+" · "+t("Transfig.PoolDetails",{...scores,ac:updated.system.attributes.ac.flat}));
    return true;
  } finally { SPLIT_OPEN.delete(copy.uuid); }
}
/** Targeted creatures for the manual path, without the caster's own tokens (pure over a Set of tokens). */
function transfigManualTargets(caster, targets, controlled = []) {
  const mine = transfigCasterIds(caster);
  const others = tokens => {
    const unique = new Map();
    for (const token of tokens ?? []) {
      const actor = token?.actor;
      if (!actor?.uuid || mine.has(actor.uuid)) continue;
      if (actor.isToken && actor.token?.actorLink && mine.has(`Actor.${actor.token.actorId}`)) continue;
      unique.set(actor.uuid, actor);
    }
    return [...unique.values()];
  };
  const marked = others(targets);
  if (marked.length) return marked;
  // Multiple linked tokens can represent one actor. Never guess between distinct actors.
  const selected = others(controlled);
  const hp = selected[0]?.system?.attributes?.hp?.value;
  return selected.length === 1 && (hp === 0 || hp === "0") ? selected : [];
}
export const TRANSFIG_APP = { app: null, uuid: null };
function transfigHTML(caster) {
  const rows = transfigReserveOf(caster);
  const cap = transfigCapOf(caster);
  const onMap = !!canvas?.scene;
  const summary = r => {
    const copy=game.actors.get(r.id), tr=copy?.flags?.jjk5e?.transfigured;
    if (!tr || !r.spare) return "";
    const hint=t(tr.alloc ? "Transfig.PoolSaved" : "Transfig.PoolPending");
    const scores=Object.fromEntries(SPLIT_STATS.map(k=>[k,copy.system.abilities?.[k]?.value]));
    if (!SPLIT_STATS.every(k=>Number.isSafeInteger(scores[k]))) return "";
    const ac=copy.system.attributes?.ac?.value ?? copy.system.attributes?.ac?.flat;
    return `<small class="jjk-pool-summary" title="${esc(hint)}">${tr.alloc?"":"◌ "}${t("Transfig.PoolDetails",{...scores,ac})}</small>`;
  };
  const list = rows.map((r) => `<li class="jjk-transfig-row ${r.deployed ? "out" : ""}" data-id="${r.id}">
      <img src="${esc(r.img)}" alt="">
      <span class="name">${esc(r.name)}<small>${t("Transfig.HP", { hp: r.hp, max: r.max })} · ${r.deployed ? t("Transfig.OnMap") : t("Transfig.Stored")}</small>${summary(r)}</span>
      <button type="button" data-action="open" data-id="${r.id}" title="${t("Transfig.Open")}" aria-label="${t("Transfig.Open")}"><i class="fas fa-id-card"></i></button>
      ${r.deployed
        ? `<button type="button" data-action="store" data-id="${r.id}" title="${t("Transfig.Store")}" aria-label="${t("Transfig.Store")}"><i class="fas fa-box-archive"></i> ${t("Transfig.Store")}</button>`
        : `<button type="button" data-action="deploy" data-id="${r.id}" ${onMap ? "" : "disabled"} title="${t("Transfig.Deploy")}" aria-label="${t("Transfig.Deploy")}"><i class="fas fa-person-walking-arrow-right"></i> ${t("Transfig.Deploy")}</button>`}
      ${r.spare || !game.actors.get(r.id)?.flags?.jjk5e?.transfigured?.gains ? `<button type="button" data-action="split" data-id="${r.id}" title="${t("Transfig.Split")}" aria-label="${t("Transfig.Split")}"><i class="fas fa-dumbbell"></i></button>` : ""}
      <button type="button" data-action="release" data-id="${r.id}" title="${t("Transfig.Release")}" aria-label="${t("Transfig.Release")}"><i class="fas fa-skull"></i></button>
    </li>`).join("");
  const anyZero = !!setting("transfigAtZero");
  const rule = game.user.isGM ? `<button type="button" data-action="zeroRule" data-enable="${!anyZero}"
    aria-pressed="${anyZero}">${t(anyZero ? "Transfig.StrictWorld" : "Transfig.ZeroWorld")}</button>` : "";
  return `<div class="jjk-transfig">
    <p class="jjk-transfig-cap"><strong>${rows.length}</strong> / ${cap} <span>${t("Transfig.CapHint")}</span></p>
    <p class="hint">${t(anyZero ? "Transfig.ZeroMode" : "Transfig.StrictMode")}</p>
    ${rule}
    <p><button type="button" data-action="manual"><i class="fas fa-hand-sparkles"></i> ${t("Transfig.Manual")}</button></p>
    ${rows.length ? `<ul class="jjk-transfig-list">${list}</ul>` : `<p class="hint">${t("Transfig.Empty")}</p>`}
  </div>`;
}
function makeTransfigClass() {
  const run = (fn) => async function (ev, el) {
    const caster = await fromUuid(TRANSFIG_APP.uuid).catch(() => null);
    const copy = game.actors.get(el.dataset.id);
    if (el.disabled || !caster?.isOwner || !copy?.isOwner || !transfigCasterIds(caster).has(copy.flags?.jjk5e?.transfigured?.caster)) return;
    el.disabled=true;
    try {
      const result=await fn(caster,copy);
      if (result===false && ["deploy","store"].includes(el.dataset.action)) ui.notifications.warn(t("Transfig.TokenFailed"));
    } catch (err) { reportError("transfigured reserve", err); }
    finally { el.disabled=false; renderSoon(this); }
  };
  return class JJKTransfigReserve extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { id: "jjk5e-transfig-reserve", classes: ["jjk5e-ui", "jjk5e-transfig-app"],
      window: { title: "JJK 5e", icon: "fas fa-users", resizable: true }, position: { width: 560, height: "auto" },
      actions: {
        zeroRule: async function (_event, button) {
          if (!game.user.isGM || button.disabled) return;
          button.disabled = true;
          try { await game.settings.set(MODULE_ID, "transfigAtZero", button.dataset.enable === "true"); }
          finally { button.disabled = false; renderSoon(this); }
        },
        // Only the authoritative GM validates target type, HP, exclusions and room in the reserve.
        manual: async function () {
          const caster = await fromUuid(TRANSFIG_APP.uuid).catch(() => null);
          if (!caster?.isOwner) return;
          // 2.34: the caster's own token never counts (Midi-QOL targets the user for a "self" activity, which made
          // "Player Character is not at 0 HP" when the NPC was the real target).
          const targets = transfigManualTargets(caster, game.user.targets, canvas?.tokens?.controlled);
          if (!targets.length) return ui.notifications.warn(t("Transfig.NeedTarget"));
          for (const target of targets) {
            if ((Number(target.system?.attributes?.hp?.value) || 0) > 0) { ui.notifications.warn(t("Transfig.NotDown", { name: target.name })); continue; }
            await takeTransfigured(caster,target.uuid,target.name,true);
          }
          renderSoon(this);
        },
        open: run(async (caster, copy) => copy.sheet?.render({ force: true })),
        deploy: run(async (caster, copy) => {
          if (!canvas?.scene) return ui.notifications.warn(t("Transfig.NoScene"));
          if (transfigReserveOf(caster).find((r) => r.id === copy.id)?.deployed) return;
          if (!setting("enableSummoning")) return ui.notifications.warn(t("Transfig.SummonOff"));
          return viaTech("deployTransfigured", { actorUuid: caster.uuid, sceneId: canvas.scene.id, id: copy.id }, { deferrable: true, label: copy.name });
        }),
        store: run(async (caster, copy) => viaTech("storeTransfigured",
          { sceneId: canvas?.scene?.id, actorUuid: caster.uuid, id: copy.id }, { deferrable: true, label: copy.name })),
        split: run(async (caster, copy) => transfigSplitDialog(copy)),
        release: run(async (caster, copy) => {
          if (!await confirmDialog(t("Transfig.Release"), `<p>${t("Transfig.ReleaseConfirm", { name: esc(copy.name) })}</p>`)) return;
          return viaTech("releaseTransfigured", { actorUuid: caster.uuid, id: copy.id }, { deferrable: true, label: copy.name });
        })
      } };
    get title() { const c = fromUuidSync(TRANSFIG_APP.uuid); return `${t("Transfig.Reserve")}${c ? ` — ${c.name}` : ""}`; }
    async _renderHTML() { const c = await fromUuid(TRANSFIG_APP.uuid).catch(() => null); return c ? transfigHTML(c) : ""; }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
export async function openTransfigReserve(actor) {
  actor = requireActor(actor);
  if (!actor) return null;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  TRANSFIG_APP.uuid = actor.uuid;
  TRANSFIG_APP.app ??= new (makeTransfigClass())();
  return TRANSFIG_APP.app.render({ force: true });
}
