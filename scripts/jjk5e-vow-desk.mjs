/**
 * JJK5e — the windows and actions of binding vows and of the sorcerer career. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkVowDesk at the end of its own file and hands over what these functions share with the rest.
 */
import { vowFingerprint, normalizeVow, VOW_FINAL, WATCH_TEMPLATES, applyTransition, transitionDenied, matchingRules, addAlert, durationOver } from "./jjk5e-vow-engine.mjs";
import { MODULE_ID, clamp, turnStep } from "./jjk5e-base.mjs";
import { VOW_PRESETS, MISFORTUNES } from "./jjk5e-vow-data.mjs";
import { GRADES, nextGrade, needsTrials, FACTIONS, MISSION_TABLES, MISSION_PAY, pick, CURSE_KINDS, REP_LABELS } from "./jjk5e-generators.mjs";
import { moneyChanges, money, workHistory } from "./jjk5e-technique-numbers.mjs";
import { onHook } from "./jjk5e-hook-bus.mjs";
import { activeEntries } from "./jjk5e-summon-engine.mjs";
import { liveActor } from "./jjk5e-domain-desk.mjs";
import { openTransfigReserve } from "./jjk5e-transfigured.mjs";
import { pointBuy, createCharacterWizard } from "./jjk5e-creator.mjs";
import { openSpiritReserve } from "./jjk5e-spirits.mjs";

let ICONS, L, SENSES, SUMMONS, VOW_TERMS, applyScaling, chat, chooseTechnique, clearTechniqueEffects, confirmDialog, createCurse, docClass, editReputationGroups, editSchool, esc, fillHotbar, findPool, fmtMoney, futureAndPastRest, fxData, getSchool, inBurnout, isActiveGM, isHeavenlyOnly, levelDown, levelUp, log, newId, openPanel, openSummons, optOn, ownedChars, poolMax, poolValue, promptField, queueCE, refreshPanels, renderSoon, reportError, requireActor, schoolLabel, setLimb, setting, sgn, shortRestCE, spendCE, t, teacherOf, techniqueEffectsOf, ui, workWeek;
export function linkVowDesk(d) { ({ ICONS, L, SENSES, SUMMONS, VOW_TERMS, applyScaling, chat, chooseTechnique, clearTechniqueEffects, confirmDialog, createCurse, docClass, editReputationGroups, editSchool, esc, fillHotbar, findPool, fmtMoney, futureAndPastRest, fxData, getSchool, inBurnout, isActiveGM, isHeavenlyOnly, levelDown, levelUp, log, newId, openPanel, openSummons, optOn, ownedChars, poolMax, poolValue, promptField, queueCE, refreshPanels, renderSoon, reportError, requireActor, schoolLabel, setLimb, setting, sgn, shortRestCE, spendCE, t, teacherOf, techniqueEffectsOf, ui, workWeek } = d); }

// Keyed by vow id + fingerprint: the same vow on a token copy or an imported actor stays approved, and a mutual
// vow's two copies (different partner) have their own entries. With the setting on, EVERY vow needs an entry —
// a player cannot skip approval by editing a marker in their own flag. Vows that existed when the setting was
// turned on are recorded once by the GM (seedVowLedger).
const vowLedgerKey = (vow) => `${vow?.id ?? "?"}:${vowFingerprint(vow)}`;
export function vowApproved(actor, vow) {
  if (!setting("vowApproval")) return true;
  return !!(setting("vowLedger") ?? {})[vowLedgerKey(vow)];
}
export const getVows = actor => {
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
export async function seedVowLedger() {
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
export async function syncVowEffects(actor, vows = getVows(actor)) {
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
  return `<div class="jjk5e-vow-form">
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
  </div>`;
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

export async function createVow(actor, data = null) {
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

export async function toggleVow(actor, id) {
  const vow = getVows(actor).find((v) => v.id === id);
  if (!vow) return;
  return vowAction(actor, id, vow.state === "active" ? "suspend" : "activate");
}

/** One state change of one vow, checked against who may make it, recorded in its history. */
export async function vowAction(actor, id, action, { reason = "", silent = false } = {}) {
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

export async function breakVow(actor, id, { gmConfirmed = false, reason = "" } = {}) {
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
    // The manual does not say whether a limb that a broken vow takes can grow back: the GM is asked.
    await setLimb(actor, limb, "lost", { source: L(MISFORTUNES[n - 1]) });
  } else if (n === 3) {
    const s = clamp((await new Roll("1d4").evaluate()).total, 1, 4);
    line += `: ${L(SENSES[s - 1])}.`;
    // Sight lost is blindness; the other senses are recorded as a permanent effect for the table.
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${t("Vow.Misfortune")}: ${L(SENSES[s - 1])}`, img: "modules/jjk5e/icons/states/blind.svg",
      statuses: s === 4 ? ["blinded"] : [], flags: { jjk5e: { vowPunishment: true, lostSense: ["touch", "taste", "smell", "sight"][s - 1] } } })]);
  } else if (n === 4) {
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Vow.Misfortune"), img: "modules/jjk5e/icons/reduced.svg",
      changes: ["str", "dex", "con", "int", "wis", "cha"].map((a) => ({ key: `system.abilities.${a}.value`, mode: 2, value: "-2" })),
      flags: { jjk5e: { vowPunishment: true } } })]);
  } else if (n === 5 || n === 6) {
    const d = await days(n === 5 ? "8d4" : "6d4");
    line += ` (${d} ${t("Common.Days")})`;
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${t("Vow.Misfortune")}: ${L(MISFORTUNES[n - 1])}`,
      img: "modules/jjk5e/icons/states/forbidden.svg", duration: { seconds: d * 86400 }, flags: { jjk5e: { vowPunishment: true, noCE: n === 5, noTechnique: n === 6 } } })]);
  }
  return `<p><strong>${t("Vow.MisfortuneRoll")} (d6 = ${n}):</strong> ${esc(line)}</p>`;
}

async function deleteVow(actor, id) {
  const ok = await confirmDialog(t("Vow.Delete"), `<p>${t("Vow.DeleteConfirm")}</p>`);
  if (!ok) return;
  if (game.user.isGM) await writeVowLedger(actor, { id }, false);
  await saveVows(actor, getVows(actor).filter((v) => v.id !== id));
}

export async function unlockVows(actor, kinds) {
  const vows = getVows(actor);
  let changed = false;
  for (const v of vows) if (v.locked && kinds.includes(v.lock)) { v.locked = false; changed = true; }
  if (changed) await saveVows(actor, vows);
}

export async function endCombatVows(actor) {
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

export const gradeLabel = (g) => t(`Career.Grade.${g}`);

export function getCareer(actor) {
  const c = foundry.utils.deepClone(actor?.getFlag?.(MODULE_ID, "career") ?? {});
  c.grade = GRADES.includes(String(c.grade)) ? String(c.grade) : "4"; c.semi ??= false; c.recs ??= []; c.trials ??= []; c.missions ??= []; c.rep ??= {}; c.history ??= [];
  return c;
}

async function saveCareer(actor, career, note = null, changes = {}) {
  if (note) career.history.unshift({ time: Date.now(), text: note });
  career.history = career.history.slice(0, 30);
  await actor.update({ ...changes, "flags.jjk5e.career": career });
  refreshCareerApps(actor);
}

const recommenderKey = value => String(value ?? "").normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
function recommendationCount(actor, c) {
  const teacher = recommenderKey(teacherOf(actor)?.name);
  return new Set(c.recs.map(r => recommenderKey(r.name)).filter(name => name && name !== teacher)).size;
}
function promotionStatus(actor) {
  const c = getCareer(actor);
  const target = nextGrade(c.grade);
  if (target === c.grade) return { target: null, ready: false, steps: [] };
  if (!needsTrials(c.grade)) return { target, ready: true, steps: [] };
  const passed = new Set(c.trials.filter(x => x.result === "pass" && x.mission).map(x => x.mission)).size;
  const recs = recommendationCount(actor, c);
  const steps = [
    { label: t("Career.StepRecs", { n: Math.min(recs, 2) }), done: recs >= 2 },
    { label: t("Career.StepSemi", { grade: gradeLabel(target) }), done: c.semi },
    { label: t("Career.StepTrials", { n: Math.min(passed, 3) }), done: passed >= 3 }
  ];
  return { target, ready: steps.every((s) => s.done), steps };
}

export async function addRecommendation(actor) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const name = await promptField(t("Career.AddRec"), `<p>${t("Career.RecHint")}</p><input type="text" name="rec" style="width:100%">`, "rec");
  if (!name?.trim()) return;
  const teacher = teacherOf(actor);
  if (teacher && recommenderKey(teacher.name) === recommenderKey(name)) return ui.notifications.warn(t("Career.TeacherNoRec", { teacher: teacher.name }));
  return queueCE(actor, async () => {
    const c = getCareer(actor);
    if (c.recs.some(r => recommenderKey(r.name) === recommenderKey(name))) return ui.notifications.warn(t("Career.RepeatedRec"));
    c.recs.push({ name: name.trim() });
    await saveCareer(actor, c, t("Career.LogRec", { name: name.trim() }));
  });
}

export async function setSemi(actor) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const c = getCareer(actor);
  if (!needsTrials(c.grade) || c.semi || recommendationCount(actor, c) < 2) return false;
  c.semi = true; c.trials = [];
  const label = t("Career.SemiOf", { grade: gradeLabel(nextGrade(c.grade)) });
  await saveCareer(actor, c, label);
  await chat(actor, `<p><i class="fas fa-medal"></i> <strong>${esc(actor.name)}</strong>: ${label}</p>`);
}

export async function promote(actor, dir = 1, { override = false, expectedGrade } = {}) {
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

export const factionLabel = group => group.name ?? t(`Faction.${group.id}`);

export function reputationGroups() {
  const saved = setting("reputationGroups");
  return Array.isArray(saved) ? foundry.utils.deepClone(saved) : FACTIONS.map(id => ({ id }));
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

export async function setReputation(actor, faction, delta) {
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

export async function generateMission(opts = {}) {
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
      content: `<label>${t("Mission.Grade")}<select name="grade">${gradeOpts}</select></label>`
        + `<fieldset><legend>${t("Mission.Assign")}</legend>${actorOpts || `<p>—</p>`}</fieldset>`
        + `<label class="jjk-check"><input type="checkbox" name="trial"> ${t("Mission.Trial")}</label>`
        + `<label class="jjk-check"><input type="checkbox" name="curse" checked> ${t("Mission.MakeCurse")}</label>`,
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
  actors = [...new Map((actors ?? []).filter(a => a?.uuid).map(a => [a.uuid, a])).values()];
  grade = String(grade);
  if (!GRADES.includes(grade)) return null;
  const [lo, hi] = MISSION_PAY[grade];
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
  // Keep the twist in the GM journal and whisper, never in the player-owned actor.
  const { twist: _twist, ...brief } = m;
  const mentor = actors.find(a => getCareer(a).grade === "1");
  for (const a of actors) await queueCE(a, async () => {
    const c = getCareer(a);
    const candidate = m.trial && c.semi && needsTrials(c.grade);
    c.missions.unshift({ ...brief, trial: !!candidate, trialGrade: candidate ? c.grade : null,
      mentor: candidate && mentor ? mentor.name : null });
    await saveCareer(a, c, t("Career.LogMission", { title: m.title }));
  });
  const ChatMessage = docClass("ChatMessage");
  await ChatMessage.create({ content: `<div class="jjk5e-card"><h3><i class="fas fa-scroll"></i> ${esc(m.title)}</h3>${html}</div>`,
    whisper: game.users?.filter?.((u) => u.isGM).map((u) => u.id) ?? [] });
  return m;
}

export async function resolveMission(actor, id, result) {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  const c = getCareer(actor);
  if (!["pass", "fail"].includes(result)) return false;
  const initial = c.missions.find(x => x.id === id && x.status === "active");
  if (!initial) return false;
  let mentor = initial.mentor;
  if (result === "pass" && initial.trial && c.semi && (!initial.trialGrade || initial.trialGrade === c.grade) && !mentor) {
    mentor = (await promptField(t("Mission.Trial"), `<label>${t("Mission.Mentor")}<input type="text" name="mentor" maxlength="80"></label>`, "mentor"))?.trim();
    if (!mentor) return false;
  }
  return queueCE(actor, async () => {
    const career = getCareer(actor);
    const m = career.missions.find(row => row.id === id);
    if (!m || m.status !== "active" || !game.user.isGM) return false;
    const pass = result === "pass";
    const reward = Number(m.reward);
    if (pass && (!Number.isFinite(reward) || reward < 0)) return false;
    m.status = pass ? "done" : "failed";
    if (m.trial && career.semi && (!m.trialGrade || m.trialGrade === career.grade) &&
        !career.trials.some(row => row.mission === id)) {
      if (pass && !mentor) return false;
      m.mentor = mentor || null;
      career.trials.push({ mission: m.id, result, mentor: m.mentor });
    }
    let note = t(pass ? "Career.LogDone" : "Career.LogFailed", { title: m.title });
    if (pass) note += ` (${fmtMoney(reward)})`;
    const payout = pass && optOn("moneyRules") ? moneyChanges(actor, reward, m.title, { mission: id }) : {};
    await saveCareer(actor, career, note, payout);
    if (getCareer(actor).missions.find(row => row.id === id)?.status !== m.status) return false;
    await chat(actor, `<p><i class="fas fa-scroll"></i> ${esc(note)}</p>`);
    return true;
  });
}

const VOW_APPS = new Map();
export const CAREER_APPS = new Map();
function refreshVowApps(actor) {
  for (const key of [actor?.uuid, "world"]) { const a = VOW_APPS.get(key); if (a?.rendered) a.render(); }
  refreshPanels(actor);
}
export function refreshCareerApps(actor) { renderSoon(CAREER_APPS.get(actor?.uuid)); }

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
        : vowGMQueue().length ? `<p>${t("Vow.GMQueue", { n: vowGMQueue().length })}</p>` : "";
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
export function vowGMQueue() {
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
export async function approveVow(actor, id) {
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
export async function acceptVow(partnerActor, id) {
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

const VOW_QUERY = `${MODULE_ID}.vow`;
const vowAuthority = (actor) => {
  if (game.users?.activeGM) return isActiveGM();
  const owners = [...game.users].filter((u) => u.active && actor.testUserPermission?.(u, "OWNER")).sort((a, b) => a.id.localeCompare(b.id));
  return owners[0]?.id === game.user.id;
};
const VOW_WORK = new Map();
/** Every write to an actor's vows from the monitor, durations and combat end runs through this per-actor queue. */
export function vowQueue(actor, fn) {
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
export function vowEvent(actor, event, ctx, key, { remote = false } = {}) {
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
export function installVowMonitor() {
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
    if (!turnStep(combat).forward) return void lastTurn.set(combat.id, { actor: combat.combatant?.actor, key });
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
  onHook("dnd5e.postUseActivity", (activity, usage, results) => {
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
  onHook("updateActor", (actor, changes) => {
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
export function openVowManager() {
  if (!game.user.isGM) return ui.notifications.warn(t("Notify.GMOnly"));
  JJKVowsClass ??= makeVowClass();
  JJKVowManager ??= new JJKVowsClass({ id: "jjk5e-vow-manager" });
  VOW_APPS.set("world", JJKVowManager);
  return JJKVowManager.render({ force: true });
}
let JJKVowsClass = null;
export function openVows(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKVowsClass ??= makeVowClass();
  let app = VOW_APPS.get(actor.uuid);
  if (!app) { app = new JJKVowsClass({ id: `jjk5e-vows-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; VOW_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}

/** Arrow keys move between tabs; Enter or Space activates focusable clickable rows. */
export function bindTabKeys(root) {
  const lists=root?.querySelectorAll?.(".jjk-tabs")??[root?.querySelector?.(".jjk-tabs")];
  for (const list of lists) list?.addEventListener?.("keydown", (ev) => {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(ev.key)) return;
    const tabs = [...list.querySelectorAll("button")].filter(b=>!b.disabled && !b.hidden &&
      !b.closest?.('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]'));
    const i = tabs.indexOf((list.ownerDocument??document).activeElement);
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
        rec: function () { return addRecommendation(this.actor); },
        workWeek: function () { return workWeek(this.actor); },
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
      const showWork = this.actor.isOwner && optOn("moneyRules");
      const tab = this.tab === "work" && !showWork ? "grade" : this.tab ?? "grade";
      const c = getCareer(this.actor);
      const gm = game.user.isGM;
      const icons = { grade: "fa-medal", missions: "fa-scroll", rep: "fa-scale-balanced", work: "fa-coins" };
      const active = (c.missions ?? []).filter((m) => m.status === "active").length;
      const tabs = ["grade", "missions", "rep", ...(showWork ? ["work"] : [])].map((k) => `<button type="button" role="tab" data-action="careerTab" data-tab="${k}" aria-selected="${tab === k}" tabindex="${tab === k ? 0 : -1}" class="${tab === k ? "active" : ""}"><i class="fas ${icons[k]}"></i> ${t(`Career.Tab.${k}`)}${k === "missions" && active ? ` <span class="jjk-count">${active}</span>` : ""}</button>`).join("");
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
            <button type="button" data-action="semi" ${recommendationCount(this.actor, c) >= 2 && !c.semi ? "" : "disabled"}>${t("Career.MakeSemi")}</button>` : ""}
            <button type="button" data-action="promote" ${st.ready ? "" : "disabled"}><i class="fas fa-angles-up"></i> ${t("Career.Promote")}</button>
            ${st.target && !st.ready ? `<button type="button" data-action="overrideGrade"><i class="fas fa-medal"></i> ${t("Career.Override")}</button>` : ""}
            <button type="button" data-action="demote" data-tooltip="${t("Career.Demote")}" aria-label="${t("Career.Demote")}"><i class="fas fa-angles-down" aria-hidden="true"></i></button></div>` : ""}
          <h4>${t("Career.History")}</h4><ul class="jjk-history">${c.history.map((h) => `<li>${esc(h.text)}</li>`).join("") || "<li>—</li>"}</ul>`;
      } else if (tab === "work") {
        const rows = workHistory(this.actor).map(entry => {
          const hours = entry.hours ? ` · ${Number(entry.hours)} h` : "";
          const sign = entry.delta > 0 ? "+" : "";
          return `<li><span>${esc(entry.why)}${hours}</span><strong>${sign}${fmtMoney(entry.delta)}</strong>
            <small>${t("Opt.Money.Balance")} ${fmtMoney(entry.balance)}</small></li>`;
        });
        body = `<div class="jjk-work-summary"><div>${t("Opt.Money.Balance")} <strong>${fmtMoney(money(this.actor))}</strong></div>
          <button type="button" data-action="workWeek"><i class="fas fa-coins"></i> ${t("Opt.Money.Work")}</button></div>
          <p class="hint">${t("Opt.Money.Guide")}</p>
          <h4>${t("Opt.Money.History")}</h4>
          <ol class="jjk-history jjk-income">${rows.join("") || `<li>${t("Opt.Money.Empty")}</li>`}</ol>`;
      } else if (tab === "missions") {
        body = (gm ? `<div class="btns"><button type="button" data-action="mission"><i class="fas fa-dice"></i> ${t("Mission.ForActor")}</button>
          <button type="button" data-action="missionFull"><i class="fas fa-users"></i> ${t("Mission.Generate")}</button></div>` : "")
          + `<ul class="jjk-missions">${c.missions.map((m) => `<li data-id="${m.id}" class="${m.status}">${m.journal
              ? `<button type="button" class="jjk-mission-open" data-action="open" data-uuid="${m.journal}" title="${t("Mission.Open")}"><strong>${esc(m.title)}</strong> <i class="fas fa-book-open jjk-open-hint" aria-hidden="true"></i></button>`
              : `<strong>${esc(m.title)}</strong>`}
            <span class="jjk-chip">${t(`Mission.Status.${m.status}`)}</span>${m.trial ? ` <span class="jjk-chip on">${t("Mission.Trial")}</span>` : ""}
            <br><span class="hint">${t("Mission.Reward")}: ${fmtMoney(m.reward)}${m.mentor ? ` · ${t("Mission.Escort")} ${esc(m.mentor)}` : ""}</span>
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
export function openCareer(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKCareerClass ??= makeCareerClass();
  let app = CAREER_APPS.get(actor.uuid);
  if (!app) { app = new JJKCareerClass({ id: `jjk5e-career-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; CAREER_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}

/** Sheet Tailor's Freeform Sheet (module "freeform-sheets"): its layout is the user's; JJK adds rolls through its adapter. */
export function isFreeformSheet(app) {
  const cls = game.modules?.get?.("freeform-sheets")?.api?.sheetClass;
  if (cls && app instanceof cls) return true;
  const el = app?.element instanceof HTMLElement ? app.element : app?.element?.[0];
  return !!el?.classList?.contains?.("ffs-sheet");
}

/** Sheets whose character actions are unfolded: a new render of the sheet keeps them as they were. */
const SHEET_UNFOLDED = new WeakMap();
/**
 * The JJK card of the sidebar: state first, then the short rest. What is used once in a while (creation, level, technique, hotbar) is
 * folded, so the favorites stay in sight. The panel opens from the CE meter; the card repeats that button and the CE only without the meter.
 */
export function addSheetStrip(app, element) {
  if (isFreeformSheet(app)) return;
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
  let meter = !!pool;
  try { meter &&= setting("ceMeter") !== false; } catch { /* */ }
  const school = getSchool(actor).role ? "" : sb("school", "fas fa-graduation-cap", t("School.Title"));
  strip.innerHTML = `${meter ? "" : `<div class="jjk-sc-head"><img src="${ICONS}/seal-ju.svg" alt=""><span>Jujutsu Kaisen</span>
      <button type="button" data-a="panel" class="jjk-sc-open" title="${t("Panel.Open")}" aria-label="${t("Panel.Open")}"><i class="fas fa-yin-yang"></i></button></div>`}
    ${pool && !meter ? `<div class="jjk-sc-ce ${pct <= 25 ? "low" : ""}"><span class="jjk-sc-lbl">${t("CE.Short")}</span>
      <button type="button" data-a="ce-" title="${esc(t("CE.SpendOne"))}" aria-label="${esc(t("CE.SpendOne"))}">−</button>
      <strong>${value}</strong><em>/ ${max}</em>
      <button type="button" data-a="ce+" title="${esc(t("CE.RegainOne"))}" aria-label="${esc(t("CE.RegainOne"))}">+</button>
      <div class="jjk-bar"><div class="fill" style="width:${pct}%"></div></div></div>` : ""}
    <div class="jjk-sc-chips">
      <button type="button" data-a="career" class="jjk-grade-badge g${c.grade}" title="${t("Career.Title")}"><i class="fas fa-award" aria-hidden="true"></i> ${esc(gradeLabel(c.grade))}${c.semi ? "*" : ""}</button>
      ${school ? "" : `<button type="button" data-a="school" class="jjk-sc-school ${getSchool(actor).role || "none"}" title="${esc(schoolLabel(actor) || t("School.Title"))}"><i class="fas fa-${getSchool(actor).role === "teacher" ? "chalkboard-user" : "graduation-cap"}"></i> ${esc(schoolLabel(actor) || t("School.Set"))}</button>`}
      <button type="button" data-a="vows" title="${t("Vow.Title")}"><i class="fas fa-handshake"></i> ${vows.length}/${vowLimit(actor)}</button>
      ${((n) => n ? `<button type="button" data-a="cleanup" title="${t("Cleanup.Title")}"><i class="fas fa-broom"></i> ${n}</button>` : "")(techniqueEffectsOf(actor).length)}

      ${activeEntries(SUMMONS.readRegistry(actor)).length ? `<button type="button" data-a="summons" title="${t("Summon.Manager")}"><i class="fas fa-ghost"></i> ${activeEntries(SUMMONS.readRegistry(actor)).length}</button>` : ""}
      <span title="${t("Breakthrough.Name")}"><i class="fas fa-bolt-lightning"></i> ${bt}</span>
      ${ro ? `<span class="warn" title="${t("Output.Reduced")}">RO ${ro}</span>` : ""}
      ${inBurnout(actor) ? `<span class="danger">${t("Burnout.Name")}</span>` : ""}
    </div>
    ${pool ? `<div class="jjk-sc-grid jjk-sc-main">${sb("rest", "fas fa-bed", t("Sheet.ShortRest"))}</div>` : ""}
    <details class="jjk-sc-more"${noClass || SHEET_UNFOLDED.get(app) ? " open" : ""}><summary class="always-interactive">${esc(t("Sheet.More"))}</summary><div class="jjk-sc-grid">
      ${sb("create", "fas fa-user-plus", t("Create.Button"), noClass ? "jjk-primary" : "")}
      ${sb("pointbuy", "fas fa-dice-d20", t("PointBuy.Title"))}
      ${isHeavenlyOnly(actor) ? "" : sb("technique", "fas fa-hand-sparkles", t("Sheet.Technique"))}
      ${sb("levelup", "fas fa-angles-up", t("Sheet.LevelUp"))}
      ${sb("leveldown", "fas fa-angles-down", t("Sheet.LevelDown"))}
      ${sb("hotbar", "fas fa-table-cells", t("Sheet.Hotbar"))}
      ${school}
    </div></details>`;
  strip.querySelector(".jjk-sc-more").addEventListener("toggle", (ev) => SHEET_UNFOLDED.set(app, ev.currentTarget.open));
  strip.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-a]");
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const fn = { "ce-": () => spendCE(actor, 1, t("CE.Name")), "ce+": () => spendCE(actor, -1, t("CE.Regained")),
      career: () => openCareer(actor), vows: () => openVows(actor), summons: () => openSummons(actor), panel: () => openPanel(actor),
      technique: () => chooseTechnique(actor), rest: () => shortRestCE(actor), hotbar: () => fillHotbar(actor),
      create: () => createCharacterWizard(actor), school: () => editSchool(actor), pointbuy: () => pointBuy(actor), levelup: () => levelUp(actor), leveldown: () => levelDown(actor),
      transfig: () => openTransfigReserve(actor), spirits: () => openSpiritReserve(actor), cleanup: () => clearTechniqueEffects(actor) }[b.dataset.a];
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
