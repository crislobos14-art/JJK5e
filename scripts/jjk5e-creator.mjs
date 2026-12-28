/**
 * JJK5e — creating a character: point buy, feats of an improvement, the step by step window. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkCreator at the end of its own file and hands over what these functions share with the rest.
 */
import { clamp, MODULE_ID, baseName, characterLevel } from "./jjk5e-base.mjs";
import { supplementFeatCategory, featLabel301 } from "./jjk5e-feat-fit.mjs";
import { reviewCharacter } from "./jjk5e-character-tools.mjs";
import { getDomain } from "./jjk5e-domain-field.mjs";
import { ownDomainSource, liveActor } from "./jjk5e-domain-desk.mjs";
import { applyArchetype, levelToTarget, reviewSnapshot, reviewHTML, reviewActor } from "./jjk5e-table-tools.mjs";

let ICONS, SUMMON_FOLDER, actorTechniques, canonicalTechnique, chooseCEAbility, chooseTechnique, confirmDialog, docClass, esc, featFitsTechnique, fillHotbar, findPool, isHeavenlyOnly, isMeleeWeapon, jjkPack, missingPrereqs, normName, pickFeat, poolMax, preferredCompendia, promptField, renderSoon, reportError, requireActor, setting, t, ui, viaGM;
export function linkCreator(d) { ({ ICONS, SUMMON_FOLDER, actorTechniques, canonicalTechnique, chooseCEAbility, chooseTechnique, confirmDialog, docClass, esc, featFitsTechnique, fillHotbar, findPool, isHeavenlyOnly, isMeleeWeapon, jjkPack, missingPrereqs, normName, pickFeat, poolMax, preferredCompendia, promptField, renderSoon, reportError, requireActor, setting, t, ui, viaGM } = d); }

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
export function pointCost(score, cfg = pointBuyConfig()) {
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
      <td class="jjk-pb-step"><button type="button" data-pb="-" data-k="${k}" aria-label="−1 · ${esc(game.i18n.localize(label))}">−</button>
        <input type="number" name="${k}" value="${values[k]}" min="${cfg.min}" max="${cfg.max}" step="1" aria-label="${esc(game.i18n.localize(label))}">
        <button type="button" data-pb="+" data-k="${k}" aria-label="+1 · ${esc(game.i18n.localize(label))}">+</button></td>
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

export const sgnMod = (score) => { const m = Math.floor((Number(score) - 10) / 2); return m >= 0 ? `+${m}` : `${m}`; };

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

export async function pointBuy(actor) {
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

export const featDocsCache = new WeakMap();
export async function jjkFeatDocs() {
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
// Local to a single picker render. Confirmation still checks the live actor.
// V.6 incluye dotes homónimas de técnicas diferentes, por ejemplo Shooting Star.
export function featOrigins301(doc) {
  return (doc?.flags?.jjk5e?.forTechniques ?? []).map(normName).sort().join("|");
}
export function featOwned301(actor, doc, owned) {
  const name = normName(baseName(doc));
  if (!owned.has(name)) return false;
  const origin = featOrigins301(doc);
  if (!origin) return true;
  return actor.items.some(i => normName(baseName(i)) === name && (!featOrigins301(i) || featOrigins301(i) === origin));
}
export function featSelectionContext(actor) {
  const items = [...actor.items];
  const owned = new Set(items.map(i => normName(baseName(i))));
  const names = new Set([...owned, ...items.map(i => normName(i.name))]);
  const techniques = actorTechniques(actor);
  const namesFor = test => items.filter(test).map(i => normName(baseName(i)));
  return { owned, names, techniques, heavenly: isHeavenlyOnly(actor),
    techniqueItems: namesFor(i => i.flags?.jjk5e?.technique && i.type !== "background"),
    races: namesFor(i => i.type === "race" || i.system?.type?.value === "race"),
    classes: namesFor(i => ["class", "subclass"].includes(i.type) || i.system?.type?.value === "class") };
}

function featFit(actor, doc, context) {
  const pre = doc.flags?.jjk5e?.prereq ?? {};
  const names = [...(pre.features ?? []).flat(), ...(pre.prefixes ?? []).flat()].map((n) => normName(n));
  const ownedBy = (test) => actor.items.filter(test).map((i) => normName(baseName(i)));
  const matches = (list) => names.some((n) => list.some((o) => o === n || o.startsWith(n)));
  const techniques = context?.techniques ?? actorTechniques(actor);
  // Only technique feats (jjkTechnique, always tied to one technique by data) or feats tied to the actor's
  // technique. The general "Cursed Technique" feats (jjkCursedTechnique: Flow Technique, Infinity (Minor
  // Innate Technique)…) fit any sorcerer and stay in their category.
  if ((doc.flags?.jjk5e?.forTechniques ?? []).length || doc.flags?.jjk5e?.technique || (pre.techniques ?? []).length
      || doc.system?.type?.subtype === "jjkTechnique"
      || matches(context?.techniqueItems ?? ownedBy((i) => i.flags?.jjk5e?.technique && i.type !== "background")) || [...techniques].some((n) => names.includes(n))) return "technique";
  if (matches(context?.races ?? ownedBy((i) => i.type === "race" || i.system?.type?.value === "race"))) return "race";
  // A level requirement alone ("level 1") is not a class feat: only a feature of the actor's class makes one.
  if (matches(context?.classes ?? ownedBy((i) => ["class", "subclass"].includes(i.type) || i.system?.type?.value === "class"))) return "class";
  return "general";
}
/** Technique feats of the actor's technique that a later technique feature unlocks: shown locked, with what they need. */
async function lockedTechniqueFeats(actor, docs, owned, context = featSelectionContext(actor)) {
  const locked = docs.filter((d) => d.system?.type?.value === "feat" && !featOwned301(actor, d, owned)
    && !supplementFeatCategory(d) && featFitsTechnique(actor, d, context.techniques) && featFit(actor, d, context) === "technique" && missingPrereqs(actor, d, context).length)
    .filter((d, i, arr) => arr.findIndex((o) => o.name === d.name && featOrigins301(o) === featOrigins301(d)) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!locked.length) return [];
  let levels = new Map();
  try {
    const index = await jjkPack("jjk5e-techniques")?.getIndex?.({ fields: ["flags.jjk5e.level"] });
    levels = new Map([...(index ?? [])].filter((e) => e.flags?.jjk5e?.level).map((e) => [normName(e.name), Number(e.flags.jjk5e.level)]));
  } catch { /* the reason still names the feature */ }
  return locked.map((doc) => ({ doc, reason: missingPrereqs(actor, doc, context).map((need) => {
    const level = levels.get(normName(need));
    return level ? t("ASI.NeedsAt", { name: need, level }) : need;
  }).join("; ") }));
}

function lockedSupplementFeats(actor, docs, owned, context = featSelectionContext(actor)) {
  return docs.filter(doc => doc.system?.type?.value === "feat" && supplementFeatCategory(doc) &&
    !featOwned301(actor, doc, owned) && featFitsTechnique(actor, doc, context.techniques)).flatMap(doc => {
    const missing = missingPrereqs(actor, doc, context);
    return missing.length ? [{ doc, reason: missing.join("; ") }] : [];
  }).sort((a, b) => a.doc.name.localeCompare(b.doc.name));
}

export function featGroupsHTML(actor, eligible, locked = [], context = featSelectionContext(actor)) {
  const race = actor.items.find((i) => i.type === "race");
  const cls = actor.items.filter((i) => i.type === "class").map((i) => i.name).join(" / ");
  const tech = actor.getFlag?.(MODULE_ID, "technique");
  const head = { technique: t("ASI.FitTechnique", { name: tech ?? "—" }), race: t("ASI.FitRace", { name: race?.name ?? "—" }), class: t("ASI.FitClass", { name: cls || "—" }) };
  const option = (d) => `<option value="${esc(d.uuid)}" data-fit="${featFit(actor, d, context)}">${esc(featLabel301(d))}</option>`;
  const unavailable = ({ doc, reason }) =>
    `<option value="${esc(doc.uuid)}" disabled data-locked="1" data-reason="${esc(reason)}" data-feat-name="${esc(doc.name)}">${esc(featLabel301(doc))} — ${esc(t("ASI.Requires", { list: reason }))}</option>`;
  const out = [];
  const groupBy = (list, key) => list.reduce((acc, d) => ((acc[key(d)] ??= []).push(d), acc), {});
  const fits = groupBy(eligible.filter(d => !supplementFeatCategory(d)), (d) => featFit(actor, d, context));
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

export async function injectASIFeats(app, element) {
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
  const context = featSelectionContext(actor);
  const { owned } = context;
  const eligible = docs.filter((d) => d.system?.type?.value === "feat"
    && (!featOwned301(actor, d, owned) || d.system?.prerequisites?.repeatable)
    && featFitsTechnique(actor, d, context.techniques) && !missingPrereqs(actor, d, context).length)
    .filter((d, i, arr) => arr.findIndex((o) => o.name === d.name && featOrigins301(o) === featOrigins301(d)
      && o.system?.description?.value === d.system?.description?.value) === i)
    .sort((a, b) => a.name.localeCompare(b.name));
  const locked = [...await lockedTechniqueFeats(actor, docs, owned, context), ...lockedSupplementFeats(actor, docs, owned, context)];
  if (!root.isConnected || root.querySelector(".jjk5e-asi")) return;
  const box = document.createElement("fieldset");
  box.className = "jjk5e-asi";
  box.innerHTML = `<legend>${t("ASI.Legend")}</legend>
    <p class="hint">${t("ASI.Hint", { n: eligible.length })}${locked.length ? ` ${t("ASI.LockedHint", { n: locked.length })}` : ""}</p>
    <p class="hint">${t("ASI.RCTHint")}</p>
    <div class="form-group"><select data-jjk-feat style="flex:1" aria-label="${esc(t("ASI.Legend"))}">
      <option value="">—</option>
      ${featGroupsHTML(actor, eligible, locked, context)}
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

export function domainAttackImbued(actor, activity) {
  return isMeleeWeapon(activity) && activity.item.system?.equipped && !getDomain(actor)?.incomplete &&
    !!ownDomainSource(actor, "Domain Expansion: Fire of the Heart");
}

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
export async function addWithAdvancement(actor, doc) {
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

const CREATOR_APPS = new Map();
export const hasType = (actor, type) => actor.items.some((i) => i.type === type);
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
export function refreshCreator(actor) { renderSoon(CREATOR_APPS.get(actor?.uuid)); }

export async function createCharacterWizard(actor) {
  actor = requireActor(actor);
  if (!actor || actor.type !== "character") return;
  if (!actor.isOwner) return ui.notifications.warn(t("Notify.NotOwner"));
  JJKCreatorClass ??= makeCreatorClass();
  let app = CREATOR_APPS.get(actor.uuid);
  if (!app) { app = new JJKCreatorClass({ id: `jjk5e-creator-${actor.uuid.replace(/\./g, "-")}` }); app.actor = actor; CREATOR_APPS.set(actor.uuid, app); }
  return app.render({ force: true });
}

/** Summon activities of the actor whose summoned creature can be customised. */
export function summonProfiles(actor) {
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

export async function personalShikigamiData(actor, src, userId, name) {
  let folder = game.folders.find((f) => f.type === "Actor" && f.name === SUMMON_FOLDER);
  if (!folder) folder = await docClass("Folder").create({ name: SUMMON_FOLDER, type: "Actor" });
  const data = src.toObject();
  delete data._id;
  data.name = name;
  data.folder = folder.id;
  data.ownership = { default: 0, ...Object.fromEntries(Object.entries(actor.ownership ?? {}).filter(([k]) => k !== "default")) };
  if (userId) data.ownership[userId] = 3;
  foundry.utils.setProperty(data, "flags.jjk5e.worldCopy", false);
  foundry.utils.setProperty(data, "flags.jjk5e.personalFor", actor.uuid);
  foundry.utils.setProperty(data, "flags.jjk5e.baseActor", src.uuid);
  if (data.prototypeToken) data.prototypeToken.name = data.name;
  return data;
}

export async function customizeShikigami(actor) {
  actor = requireActor(actor);
  if (!actor) return;
  // One row for each creature of a technique, however many activities bring it.
  const list = summonProfiles(actor).filter((e, i, all) => all.findIndex((x) => x.item.id === e.item.id && x.prof.uuid === e.prof.uuid) === i);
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
