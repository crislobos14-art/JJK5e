/**
 * JJK5e setup and health: a three-question quick setup, the module settings grouped by feature,
 * a compatibility check at startup and a health check whose problems can be fixed with one click.
 *
 * Pure parts (FEATURE_GROUPS, groupOf, presetChanges, compatibilityIssues, versionAtLeast, whatsNewFor)
 * are exported for the tests; everything that touches Foundry runs only after "ready".
 */
import { countWords } from "./jjk5e-rules.mjs";
import { isCopy } from "./jjk5e-base.mjs";
const ID = "jjk5e";
const api = () => game.modules.get(ID)?.api ?? {};
const t = (key, data) => (data ? countWords(game.i18n.format(`JJK5E.${key}`, data)) : game.i18n.localize(`JJK5E.${key}`));
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const setting = (key, fallback = null) => { try { return game.settings.get(ID, key); } catch { return fallback; } };

/* ------------------------------------------------------------------ settings by feature (pure) */
export const FEATURE_GROUPS = [
  ["ce", "fas fa-droplet", ["autoSpendCE", "transactionalCE", "ceChat", "ceResource", "privateCE", "playerGMRequests", "ceMeter", "npcQuick",
    "sheetStrip", "combatCEBar", "combatCEVisibility", "sealedLowCE"]],
  ["combat", "fas fa-hand-fist", ["blackFlash", "blackFlashDamage", "zoneAdvantage", "zoneRefresh", "summonBlackFlash", "modifierReminders", "autoSelfEffects", "autoTokenBar", "turnSummary",
    "autoExpire", "enableSummoning", "nativeOverTime", "nativeMidiFlags", "damageReactions", "transfiguredCreatures", "transfigOffer", "transfigAtZero", "queueWithoutGM", "techniqueAreaCleanup", "rulingOpposites", "rulingField", "rulingGravity"]],
  ["domain", "fas fa-dharmachakra", ["domainTracking", "domainSureHit", "domainCrossings", "domainPreview", "domainZones", "domainSpace", "domainZoneVisibility", "domainFloorFX", "domainBackdrops", "fxDomains"]],
  ["fx", "fas fa-wand-sparkles", ["animations", "techniqueFX", "jjkAnimationsFirst", "animFamilyTint", "sfxEnabled", "sfxVolume", "screenShake", "lightVisuals", "tmfxAuras",
    "diceColors"]],
  ["build", "fas fa-user-plus", ["dataLanguage", "checkPrereqs", "strictPrereqs", "asiFeatPicker", "levelUpButton", "pointBuyBudget",
    "pointBuyMin", "pointBuyMax", "pointBuyDoubleFrom"]],
  ["ui", "fas fa-table-columns", ["headerButton", "sceneTools", "sheetDesign", "sheetMotion", "fluidWindows", "tableView", "autoHotbar",
    "hotbarPage", "sealedEventToasts", "sealedUrgentSound", "sealedPersistNotices", "sealedCombatHUD"]]
];
/** The feature group a setting belongs to; settings nobody listed go to "other" so none is lost. */
export function groupOf(key) {
  if (key.startsWith("sheetDesign_")) return "ui";
  return FEATURE_GROUPS.find(([, , keys]) => keys.includes(key))?.[0] ?? "other";
}

/* ------------------------------------------------------------------ quick setup (pure) */
export const PRESETS = {
  automation: {
    full: { autoSpendCE: true, enableSummoning: true, transfiguredCreatures: true, transfigOffer: false, domainPreview: true, blackFlash: true, blackFlashDamage: true, zoneAdvantage: true, domainTracking: true, domainSureHit: true, autoExpire: true, modifierReminders: true },
    balanced: { autoSpendCE: true, domainPreview: true, blackFlash: true, blackFlashDamage: false, zoneAdvantage: true, domainTracking: true, domainSureHit: false, autoExpire: true, modifierReminders: true },
    manual: { autoSpendCE: false, blackFlash: true, blackFlashDamage: false, zoneAdvantage: false, domainTracking: true, domainSureHit: false, autoExpire: false, modifierReminders: true }
  },
  visuals: {
    all: { animations: true, domainFloorFX: true, techniqueFX: "auto", sfxEnabled: true, screenShake: true, domainBackdrops: true, fxDomains: true, tmfxAuras: true, domainZones: true },
    subtle: { animations: true, domainFloorFX: false, techniqueFX: "own", sfxEnabled: true, sfxVolume: 0.4, screenShake: false, domainBackdrops: true, fxDomains: false, tmfxAuras: false, domainZones: true },
    none: { animations: false, domainFloorFX: false, techniqueFX: "off", sfxEnabled: false, screenShake: false, domainBackdrops: false, fxDomains: false, tmfxAuras: false, domainZones: true }
  },
  visibility: { owners: { combatCEVisibility: "owners", privateCE: true }, party: { combatCEVisibility: "party", privateCE: true }, all: { combatCEVisibility: "all", privateCE: false } }
};
/** The setting changes for the three answers, only the keys that exist and differ (pure). */
export function presetChanges(answers, current = {}, known = null, modules = null) {
  const out = {};
  for (const [question, choice] of Object.entries(answers ?? {})) {
    for (const [key, value] of Object.entries(PRESETS[question]?.[choice] ?? {})) {
      if (known && !known.has(key)) continue;
      const provider = { fxDomains: "fxmaster", tmfxAuras: "tokenmagic", domainFloorFX: "sequencer" }[key];
      const next = provider && modules && !modules[provider]?.active ? false : value;
      if (current[key] !== next) out[key] = next;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ compatibility (pure) */
/** "14.6.2" >= "14.6"? Missing or unparsable versions count as unknown (false). */
export function versionAtLeast(version, min) {
  if (!version) return false;
  const a = String(version).replace(/^v(?=\d)/i, "").split(/[.-]/).map((n) => parseInt(n, 10)), b = String(min).split(".").map((n) => parseInt(n, 10));
  for (let i = 0; i < b.length; i++) {
    const x = Number.isFinite(a[i]) ? a[i] : 0;
    if (x !== b[i]) return x > b[i];
  }
  return true;
}
/**
 * Known problem combinations, from the requirements each module publishes.
 * env = { foundry, dnd5e, modules: { id: { active, version } }, settings: { key: value } }
 */
export function compatibilityIssues(env) {
  const on = (id) => !!env?.modules?.[id]?.active, ver = (id) => env?.modules?.[id]?.version ?? null;
  const out = [];
  // Use the installed manifest for both the startup alert and the GM's health panel.
  const invalid = moduleInventory(env?.required, new Map(Object.entries(env?.modules ?? {})))
    .filter(row => row.status !== "Active" || row.below);
  if (invalid.length) out.push({ id:"required-modules", severity:"error",
    data:{ list:invalid.map(row => row.id).sort().join(", ") } });
  const midi = on("midi-qol");
  // Keep the native fallback for interrupted upgrades, but flag incomplete installations.
  if (!midi) out.push({ id: "midi-missing", severity: "error" });
  if (midi && !on("dae")) out.push({ id: "dae-missing", severity: "error" });
  if (midi && versionAtLeast(ver("midi-qol"), "14.7") && !versionAtLeast(env?.dnd5e, "6.1")) out.push({ id: "midi-dnd5e-61", severity: "error", data: { midi: ver("midi-qol"), dnd5e: env?.dnd5e ?? "?" } });
  if (midi && on("dae") && versionAtLeast(ver("midi-qol"), "14.7.2") && !versionAtLeast(ver("dae"), "14.6.11")) out.push({ id: "dae-old", severity: "warn", data: { dae: ver("dae") ?? "?" } });
  if (midi && versionAtLeast(ver("midi-qol"), "14.6") && !versionAtLeast(env?.dnd5e, "6.0.6")) out.push({ id: "midi-dnd5e", severity: "error", data: { midi: ver("midi-qol"), dnd5e: env?.dnd5e ?? "?" } });
  // Midi-QOL 14.6 needs Foundry 14.369; 14.7.4 and newer, 14.371.
  const needs = versionAtLeast(ver("midi-qol"), "14.7.4") ? "14.371" : "14.369";
  if (midi && versionAtLeast(ver("midi-qol"), "14.6") && !versionAtLeast(env?.foundry, needs)) out.push({ id: "midi-foundry", severity: "error", data: { midi: ver("midi-qol"), needs, foundry: env?.foundry ?? "?" } });
  // Multilevel Tokens can target a creature and its copy at once: an attack then has two targets with the same hit points.
  if (on("multilevel-tokens") && env?.copies?.sync && env.copies.names?.length) out.push({ id: "copy-targets", severity: "warn", data: { list: env.copies.names.join(", ") } });
  if (env?.settings?.transactionalCE && !on("lib-wrapper")) out.push({ id: "transactional-libwrapper", severity: "warn", fix: { transactionalCE: false } });
  if (!on("sequencer") && env?.settings?.animations !== false) out.push({ id: "sequencer-missing", severity: "info" });
  if (on("sequencer") && !on("JB2A_DnD5e") && !on("jb2a_patreon")) out.push({ id: "jb2a-missing", severity: "info" });
  if (env?.settings?.fxDomains && !on("fxmaster")) out.push({ id: "fxmaster-missing", severity: "info", fix: { fxDomains: false } });
  if (env?.settings?.tmfxAuras && !on("tokenmagic")) out.push({ id: "tokenmagic-missing", severity: "info", fix: { tmfxAuras: false } });
  if (on("theatre") && versionAtLeast(env?.foundry, "14")) out.push({ id: "theatre-v14", severity: "info" });
  if (on("bg3-hud-core") && !on("bg3-hud-dnd5e")) out.push({ id:"bg3-adapter", severity:"warn" });
  if (on("bg3-hud-dnd5e") && !on("bg3-hud-core")) out.push({ id: "bg3-core", severity: "warn" });
  return out;
}

/* ------------------------------------------------------------------ what's new (pure) */
export const WHATS_NEW = {
  "2.14.0": ["Setup", "Health", "Bridges", "Shake", "Countdown", "Seal"],
  "2.23.1": ["Breakthroughs", "Barriers", "CurtainAccess", "SimpleDomain", "Foretelling"],
  "2.24.0": ["Passives", "DarkCube", "Applause", "Marker"]
};
/** The new-feature keys to show after updating from `seen` to `current` (only the current version's). */
export function whatsNewFor(current, seen) {
  if (!current || current === seen) return [];
  return WHATS_NEW[current] ?? [];
}

/* ------------------------------------------------------------------ runtime */
/** Multilevel Tokens: does it target copies with their original, and which creatures have both in one scene? */
function copiesHere() {
  const sync = game.settings?.settings?.has?.("multilevel-tokens.autotarget") ? game.settings.get("multilevel-tokens", "autotarget") === true : false;
  const names = !sync ? [] : [...(game.scenes ?? [])].flatMap((scene) => [...(scene.tokens ?? [])].filter((token) => isCopy(token) && token.actor && scene.tokens.get?.(token.flags["multilevel-tokens"].stoken)).map((token) => token.name));
  return { sync, names: [...new Set(names)].sort() };
}
function environment() {
  const modules = {};
  for (const [id, m] of game.modules?.entries?.() ?? []) modules[id] = { active: !!m.active, version: m.version ?? null };
  const settings = {};
  for (const key of ["transactionalCE", "animations", "fxDomains", "tmfxAuras"]) settings[key] = setting(key);
  return { copies: copiesHere(), required: game.modules.get(ID)?.relationships?.requires, foundry: game.version ?? game.release?.version ?? null, dnd5e: game.system?.version ?? null, modules, settings };
}
function jjkSettings() {
  return [...(game.settings?.settings?.values?.() ?? [])].filter((s) => s.namespace === ID && s.config !== false && !!s.name);
}
const known = () => new Set(jjkSettings().map((s) => s.key));

async function applyChanges(changes) {
  let reload = false, applied = 0;
  for (const [key, value] of Object.entries(changes)) {
    const cfg = game.settings.settings.get(`${ID}.${key}`);
    if (!cfg || (cfg.scope === "world" && !game.user.isGM)) continue;
    try { await game.settings.set(ID, key, value); applied++; if (cfg.requiresReload) reload = true; } catch (err) { console.warn(`${ID} | setting ${key}`, err); }
  }
  if (reload) ui.notifications.warn(t("Setup.Reload"), { permanent: true });
  return applied;
}

/* ---- health checks (each finds one kind of problem and, when it can, fixes it) ---- */
/** Read one Foundry relationship collection without changing installed packages. */
export function moduleInventory(dependencies, modules) {
  const rows = [];
  for (const { id, compatibility } of dependencies?.values?.() ?? []) {
    const mod = modules.get(id);
    const minimum = compatibility?.minimum;
    const version = mod?.version;
    rows.push({ id, version, minimum, verified: compatibility?.verified,
      status: !mod ? "Missing" : mod.active ? "Active" : "Inactive",
      below: Boolean(minimum && /^v?\d/i.test(version) && !versionAtLeast(version, minimum)) });
  }
  return rows;
}

function moduleSection(required) {
  const relationships = game.modules.get(ID)?.relationships;
  const rows = moduleInventory(required ? relationships?.requires : relationships?.recommends, game.modules);
  if (!rows.length) return "";
  const missing = required && rows.some(r => r.status !== "Active" || r.below);
  return `<details${missing ? " open" : ""}><summary>${t(required ? "Health.Required" : "Health.Optional")} (${rows.filter(r => r.status === "Active").length}/${rows.length})</summary>
    <ul class="jjk-health-list">${rows.map(r => {
      const details = [t("Health." + r.status), r.version,
        r.minimum && t("Health.Minimum") + " " + r.minimum,
        r.verified && t("Health.Verified") + " " + r.verified,
        r.below && t("Health.Below")].filter(Boolean).map(esc).join(" · ");
      return `<li class="jjk-health-row ${required && r.status !== "Active" ? "error" : r.below ? "warn" : "info"}"><div><strong>${esc(r.id)}</strong><p>${details}</p></div></li>`;
    }).join("")}</ul></details>`;
}

async function healthChecks() {
  const rows = compatibilityIssues(environment()).map((i) => ({ id: i.id, severity: i.severity,
    title: t(`Health.Issue.${i.id}.Title`), detail: t(`Health.Issue.${i.id}.Detail`, Object.fromEntries(Object.entries(i.data ?? {}).map(([k, v]) => [k, esc(v)]))),
    fix: i.fix ? { label: t("Health.FixSetting"), run: () => applyChanges(i.fix) } : null }));
  const a = api();
  // Domains: an open state with no domain effect, and leftover zones or barrier tokens.
  const stuck = [...(game.actors ?? [])].filter((actor) => {
    const s = actor.getFlag?.(ID, "domainState");
    return s?.open && ![...(actor.effects ?? [])].some((e) => e.flags?.[ID]?.kind === "domain" || e.flags?.[ID]?.domainOpen);
  });
  const staleOpenings=new Map(stuck.map(actor=>[actor,actor.getFlag(ID,"domainState").openingId]));
  if (stuck.length) rows.push({ id: "domain-stuck", severity: "warn", title: t("Health.Issue.domain-stuck.Title"),
    detail: t("Health.Issue.domain-stuck.Detail", { list: stuck.map((x) => esc(x.name)).join(", ") }),
    fix: { label: t("Health.FixDomains"), run: async () => { for (const actor of stuck) {
      const state=actor.getFlag(ID,"domainState");
      if (state?.open && state.openingId===staleOpenings.get(actor) && ![...(actor.effects??[])].some(e=>e.flags?.[ID]?.kind==="domain" || e.flags?.[ID]?.domainOpen)) await a.domainClosed?.(actor);
    } return a.cleanupDomains?.(); } } });
  const leftovers = [...(game.scenes ?? [])].reduce((n, scene) => n + [...(scene.regions ?? [])].filter((r) => {
    const uuid = r.flags?.[ID]?.domain;
    if (!uuid) return false;
    let actor = null; try { actor = fromUuidSync(uuid); } catch { actor = null; }
    return !actor?.getFlag?.(ID, "domainState")?.open;
  }).length, 0);
  if (leftovers) rows.push({ id: "domain-leftovers", severity: "warn", title: t("Health.Issue.domain-leftovers.Title"),
    detail: t("Health.Issue.domain-leftovers.Detail", { n: leftovers }), fix: { label: t("Health.FixDomains"), run: () => a.cleanupDomains?.() } });
  const issues = a.maintenance?.effectIssues?.() ?? [];
  if (issues.length) rows.push({ id: "effects276", severity: "warn", title: t("Health.Issue.effects276.Title"),
    detail: t("Health.Issue.effects276.Detail", { n: issues.length }),
    fix: { label: t("Health.Review"), run: () => a.maintenance.reviewEffects() } });
  // CE transactions waiting for the GM.
  const pending = a.integrationReport?.()?.pending ?? [];
  if (pending.length) rows.push({ id: "ce-pending", severity: "warn", title: t("Health.Issue.ce-pending.Title"),
    detail: t("Health.Issue.ce-pending.Detail", { n: pending.length }), fix: { label: t("Health.Review"), run: () => a.showIntegrationDiagnostics?.() } });
  // Items whose automation is older than the compendium.
  let stale = 0;
  for (const actor of game.actors ?? []) if ((await a.outdatedItems?.(actor))?.length) stale++;
  if (stale) rows.push({ id: "items-outdated", severity: "info", title: t("Health.Issue.items-outdated.Title"),
    detail: t("Health.Issue.items-outdated.Detail", { n: stale }), fix: { label: t("Health.Update"), run: () => a.updateAllAutomation?.() } });
  // Summons: records without a token, tokens without a summoner, tokens never recorded.
  const summonIssues = a.summons?.diagnose?.() ?? [];
  if (summonIssues.length) rows.push({ id: "summons", severity: "warn", title: t("Health.Issue.summons.Title"),
    detail: t("Health.Issue.summons.Detail", { n: summonIssues.length }), fix: { label: t("Health.Review"), run: () => a.openSummons?.() } });
  // Breakthrough ledgers out of step with their mirror, unmigrated counts, Zone without a breakthrough.
  const btActors = [...(game.actors ?? [])].filter((x) => x.type === "character" && (a.breakthroughs?.diagnose?.(x) ?? []).length);
  if (btActors.length) rows.push({ id: "breakthroughs", severity: "info", title: t("Health.Issue.breakthroughs.Title"),
    detail: t("Health.Issue.breakthroughs.Detail", { list: btActors.map((x) => x.name).join(", ") }),
    fix: { label: t("Health.Repair"), run: async () => { for (const x of btActors) await a.breakthroughs.repair(x); } } });
  // Barriers: destroyed or expired but active, missing drawings, no owner.
  const barrierScenes = [...(game.scenes ?? [])].filter((sc) => (a.barriers?.issues?.(sc) ?? []).length);
  if (barrierScenes.length) rows.push({ id: "barriers", severity: "warn", title: t("Health.Issue.barriers.Title"),
    detail: t("Health.Issue.barriers.Detail", { list: barrierScenes.map((sc) => sc.name).join(", ") }),
    fix: { label: t("Health.Repair"), run: async () => { for (const sc of barrierScenes) await a.barriers.repair(sc); } } });
  // Binding vows waiting for the GM (approval or a possible breach).
  const vowWork = a.vows?.gmQueue?.() ?? [];
  if (vowWork.length) rows.push({ id: "vows", severity: "info", title: t("Health.Issue.vows.Title"),
    detail: t("Health.Issue.vows.Detail", { n: vowWork.length }), fix: { label: t("Health.Review"), run: () => a.openVowManager?.() } });
  // Sorcerers without a cursed energy pool.
  const poolless = [...(game.actors ?? [])].filter((actor) => actor.type === "character" && actor.getFlag?.(ID, "technique") && !a.findPool?.(actor));
  if (poolless.length) rows.push({ id: "pool-missing", severity: "warn", title: t("Health.Issue.pool-missing.Title"),
    detail: t("Health.Issue.pool-missing.Detail", { list: poolless.map((x) => esc(x.name)).join(", ") }), fix: null });
  return rows;
}

let HealthApp = null, SetupApp = null;
function makeApps() {
  const Base = foundry.applications.api.ApplicationV2;
  HealthApp ??= class JJKHealth extends Base {
    static DEFAULT_OPTIONS = {
      id: "jjk5e-health", classes: ["jjk5e-ui", "jjk5e-dialog", "jjk5e-health"],
      window: { icon: "fas fa-stethoscope", resizable: true, title: "JJK5E.Health.Title" }, position: { width: 560, height: "auto" },
      actions: {
        fix: async function (ev, el) {
          const row = this._rows?.[Number(el.dataset.index)];
          if (!row?.fix || el.disabled || !game.user.isGM) return;
          el.disabled = true;
          try { const result = await row.fix.run(); if (result !== false && row.fix.label !== t("Health.Review")) ui.notifications.info(t("Health.Fixed", { name: row.title })); }
          catch (err) { console.error(`${ID} | health fix`, err); ui.notifications.error(t("Health.FixFailed")); }
          this.render();
        },
        upgrades: async function () {
          if (game.user.isGM) return (await import("./jjk-monitor.mjs")).openUpgrades();
        },
        monitor: async function () {
          if (game.user.isGM) return (await import("./jjk-monitor.mjs")).openMonitor();
        },
        tokyo: async function () {
          if (game.user.isGM && await (await import("./jjk-table.mjs")).showTokyoSetup()) this.render();
        },
        table: async function () {
          if (!game.user.isGM) return;
          const ok = await foundry.applications.api.DialogV2.confirm({classes: ["jjk5e-ui", "jjk5e-dialog"], window:{resizable:true,title:t("Table.Apply")},
            content:"<p>"+esc(t("Table.Hint"))+"</p>",rejectClose:false});
          if (!ok) return;
          try { await (await import("./jjk-table.mjs")).applyTable(); }
          catch (err) { console.error(ID,err); ui.notifications.error(t("Health.FixFailed")); }
          this.render();
        },
        maintain: async function (ev,el) {
          if (!game.user.isGM || el.disabled) return;
          el.disabled=true;
          try { await api().maintenance.run(el.dataset.task); }
          finally { el.disabled=false; this.render(); }
        },
        recheck: function () { this.render(); },
        setup: function () { openSetup(); }
      }
    };
    async _renderHTML() {
      this._rows = await healthChecks();
      const icon = { error: "fa-circle-xmark", warn: "fa-triangle-exclamation", info: "fa-circle-info" };
      const list = this._rows.length ? this._rows.map((r, i) => `<li class="jjk-health-row ${r.severity}">
          <i class="fas ${icon[r.severity] ?? icon.info}" aria-hidden="true"></i>
          <div><strong>${esc(r.title)}</strong><p>${r.detail}</p></div>
          ${r.fix ? `<button type="button" data-action="fix" data-index="${i}">${esc(r.fix.label)}</button>` : ""}</li>`).join("")
        : `<li class="jjk-health-row ok"><i class="fas fa-circle-check" aria-hidden="true"></i><div><strong>${t("Health.AllGood")}</strong><p>${t("Health.AllGoodHint")}</p></div></li>`;
      const label=k=>t("Health.Issue.maintenance278."+k);
      const errors=api().maintenance?.errors?.()??[];
      const tools=api().maintenance?.run ? `<section><h3>${label("Title")}</h3><p class="hint">${label("hint")}</p>
        <div class="btns" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:5px">
        ${["actor","domains","areas","summons","energy","test"].map(k=>`<button type="button" data-action="maintain" data-task="${k}">${label(k)}</button>`).join("")}</div>
        <details class="jjk-session-errors"><summary>${label("errors")} (${errors.length})</summary><ol style="max-height:12rem;overflow:auto;overflow-wrap:anywhere">
        ${errors.map(r=>`<li><time>${esc(new Date(r.time).toLocaleTimeString())}</time> · <strong>${esc(r.action)}</strong> ×${r.count}<br>${esc(r.message)}</li>`).join("")}</ol></details></section>` : "";
      return `<section class="jjk-panel jjk-health">
        <div class="jjk-watch-nav"><button type="button" data-action="monitor">${game.i18n.lang.startsWith("es")?"Supervisión del combate":"Combat monitor"}</button>
        <button type="button" data-action="upgrades">${game.i18n.lang.startsWith("es")?"Revisión de fichas · 3.0":"Actor review · 3.0"}</button></div>${tools}<ul class="jjk-health-list" aria-live="polite">${list}</ul>${moduleSection(true)}${moduleSection(false)}
        <button type="button" data-action="tokyo"><i class="fas fa-calendar-days"></i> ${t("Table.Tokyo")}</button>
        <button type="button" data-action="table">${t("Table.Setup")}</button>
        <footer class="btns"><button type="button" data-action="setup"><i class="fas fa-sliders"></i> ${t("Setup.Title")}</button>
        <button type="button" class="jjk-primary" data-action="recheck"><i class="fas fa-rotate"></i> ${t("Health.Recheck")}</button></footer></section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
  SetupApp ??= class JJKSetup extends Base {
    static DEFAULT_OPTIONS = {
      id: "jjk5e-setup", classes: ["jjk5e-ui", "jjk5e-dialog", "jjk5e-setup"],
      window: { icon: "fas fa-sliders", resizable: true, title: "JJK5E.Setup.Title" }, position: { width: 640, height: 720 },
      actions: {
        quick: async function () {
          const f = this.element.querySelector("form.jjk-setup-quick");
          const answers = Object.fromEntries(["automation", "visuals", "visibility"].map((q) => [q, f?.elements?.[q]?.value]));
          const current = Object.fromEntries([...known()].map((k) => [k, setting(k)]));
          const n = await applyChanges(presetChanges(answers, current, known(), environment().modules));
          ui.notifications.info(t("Setup.Applied", { n }));
          this.render();
        },
        save: async function () {
          const changes = {};
          for (const el of this.element.querySelectorAll("[data-setting]")) {
            const key = el.dataset.setting, cfg = game.settings.settings.get(`${ID}.${key}`);
            if (!cfg || el.disabled) continue;
            const value = el.type === "checkbox" ? el.checked : cfg.type === Number ? Number(el.value) : el.value;
            if (setting(key) !== value) changes[key] = value;
          }
          const n = await applyChanges(changes);
          ui.notifications.info(t("Setup.Saved", { n }));
          this.render();
        },
        health: function () { openHealth(); }
      }
    };
    async _renderHTML() {
      const gm = game.user.isGM;
      const radio = (q, choices, def) => `<fieldset class="jjk-setup-q"><legend>${t(`Setup.Q.${q}`)}</legend>${choices.map((c) =>
        `<label><input type="radio" name="${q}" value="${c}" ${c === def ? "checked" : ""}><span><strong>${t(`Setup.A.${q}.${c}`)}</strong><small>${t(`Setup.A.${q}.${c}Hint`)}</small></span></label>`).join("")}</fieldset>`;
      const quick = gm ? `<form class="jjk-setup-quick"><p class="jjk-note">${t("Setup.QuickIntro")}</p>
        ${radio("automation", ["full", "balanced", "manual"], "full")}${radio("visuals", ["all", "subtle", "none"], "all")}${radio("visibility", ["owners", "party", "all"], setting("combatCEVisibility", "party"))}
        <div class="btns"><button type="button" class="jjk-primary" data-action="quick"><i class="fas fa-check"></i> ${t("Setup.ApplyQuick")}</button></div></form>` : "";
      const groups = new Map([...FEATURE_GROUPS.map(([g]) => [g, []]), ["other", []]]);
      for (const cfg of jjkSettings()) groups.get(groupOf(cfg.key))?.push(cfg);
      const icons = Object.fromEntries(FEATURE_GROUPS.map(([g, icon]) => [g, icon]));
      const control = (cfg) => {
        const value = setting(cfg.key), locked = cfg.scope === "world" && !gm, dis = locked ? "disabled" : "";
        if (cfg.type === Boolean) return `<input type="checkbox" data-setting="${cfg.key}" ${value ? "checked" : ""} ${dis}>`;
        if (cfg.choices) return `<select data-setting="${cfg.key}" ${dis}>${Object.entries(cfg.choices).map(([k, label]) =>
          `<option value="${esc(k)}" ${String(value) === k ? "selected" : ""}>${esc(game.i18n.localize(label))}</option>`).join("")}</select>`;
        if (cfg.type === Number && cfg.range) return `<input type="range" data-setting="${cfg.key}" min="${cfg.range.min}" max="${cfg.range.max}" step="${cfg.range.step}" value="${esc(value)}" ${dis}>`;
        if (cfg.type === Number || cfg.type === String) return `<input type="${cfg.type === Number ? "number" : "text"}" data-setting="${cfg.key}" value="${esc(value)}" ${dis}>`;
        return "";
      };
      const sections = [...groups].filter(([, list]) => list.length).map(([g, list]) => `<details class="jjk-setup-group" ${g === "ce" ? "open" : ""}>
        <summary><i class="${icons[g] ?? "fas fa-ellipsis"}" aria-hidden="true"></i> ${t(`Setup.Group.${g}`)} <span class="jjk-chip">${list.length}</span></summary>
        ${list.map((cfg) => { const ctl = control(cfg); return ctl ? `<label class="jjk-opt"><span><strong>${esc(game.i18n.localize(cfg.name))}</strong>
          ${cfg.hint ? `<small>${esc(game.i18n.localize(cfg.hint))}</small>` : ""}${cfg.scope === "client" ? `<small class="jjk-scope">${t("Setup.ClientOnly")}</small>` : ""}</span>
          <span class="jjk-opt-ctl">${ctl}</span></label>` : ""; }).join("")}</details>`).join("");
      return `<section class="jjk-panel jjk-setup">${quick}<h3>${t("Setup.ByFeature")}</h3>${sections}
        <footer class="btns"><button type="button" data-action="health"><i class="fas fa-stethoscope"></i> ${t("Health.Title")}</button>
        <button type="button" class="jjk-primary" data-action="save"><i class="fas fa-save"></i> ${t("Setup.Save")}</button></footer></section>`;
    }
    _replaceHTML(result, content) { content.innerHTML = result; }
  };
}
// One window per kind: reopening brings the open one to the front instead of orphaning it.
const reuse = (Cls) => [...(foundry.applications?.instances?.values?.() ?? [])].find((app) => app instanceof Cls) ?? new Cls();
export function openHealth() { if (!game.user.isGM) return null; makeApps(); return reuse(HealthApp).render({ force: true }); }
export function openSetup() { makeApps(); return reuse(SetupApp).render({ force: true }); }

/* ---- startup: one whispered card when something new is wrong, and the what's-new card after an update ---- */
async function startupNotice() {
  if (!game.user.isGM || game.users?.activeGM?.id !== game.user.id) return;
  const issues = compatibilityIssues(environment()).filter((i) => i.severity !== "info");
  const signature = issues.map(i => i.id === "required-modules" ? i.id + ":" + i.data.list : i.id).sort().join(",");
  if (!signature && setting("healthSeen", "")) await game.settings.set(ID, "healthSeen", "");
  if (issues.length && signature !== setting("healthSeen", "")) {
    await ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "JJK 5e" },
      content: `<div class="jjk5e-ui jjk-health-card"><p><strong>${t("Health.StartupTitle", { n: issues.length })}</strong></p>
        <ul>${issues.map((i) => `<li>${esc(t(`Health.Issue.${i.id}.Title`))}</li>`).join("")}</ul>
        <button type="button" data-jjk5e-health><i class="fas fa-stethoscope"></i> ${t("Health.Open")}</button></div>` });
    await game.settings.set(ID, "healthSeen", signature);
  }
  const version = game.modules.get(ID)?.version ?? "";
  const news = whatsNewFor(version, setting("whatsNewSeen", ""));
  if (version && version !== setting("whatsNewSeen", "")) await game.settings.set(ID, "whatsNewSeen", version);
  if (news.length) await ChatMessage.create({ whisper: [game.user.id], speaker: { alias: "JJK 5e" },
    content: `<div class="jjk5e-ui jjk-news-card"><p><strong>${t("News.Title", { version: esc(version) })}</strong></p>
      <ul>${news.map((k) => `<li><strong>${t(`News.${k}.Title`)}</strong> — ${t(`News.${k}.Text`)}</li>`).join("")}</ul>
      <button type="button" data-jjk5e-setup><i class="fas fa-sliders"></i> ${t("Setup.Title")}</button></div>` });
}

Hooks.once("init", () => {
  game.settings.register(ID, "healthSeen", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(ID, "whatsNewSeen", { scope: "world", config: false, type: String, default: "" });
  game.settings.registerMenu(ID, "setupMenu", { name: "JJK5E.Setup.Title", label: "JJK5E.Setup.Open", hint: "JJK5E.Setup.Hint",
    icon: "fas fa-sliders", restricted: false,
    type: class extends (foundry.applications.api.ApplicationV2) { async render() { openSetup(); return this; } } });
  game.settings.registerMenu(ID, "healthMenu", { name: "JJK5E.Health.Title", label: "JJK5E.Health.Open", hint: "JJK5E.Health.Hint",
    icon: "fas fa-stethoscope", restricted: true,
    type: class extends (foundry.applications.api.ApplicationV2) { async render() { openHealth(); return this; } } });
});

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  const mod = api();
  mod.setup = { openSetup, openHealth, healthChecks, compatibilityIssues: () => compatibilityIssues(environment()), presetChanges, FEATURE_GROUPS };
  Hooks.on("renderChatMessageHTML", (message, html) => {
    html?.querySelector?.("[data-jjk5e-health]")?.addEventListener("click", (ev) => { ev.preventDefault(); openHealth(); });
    html?.querySelector?.("[data-jjk5e-setup]")?.addEventListener("click", (ev) => { ev.preventDefault(); openSetup(); });
  });
  setTimeout(() => startupNotice().catch((err) => console.warn(`${ID} | startup check`, err)), 2500);
});
