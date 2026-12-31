/**
 * Sealed Ink — what is running right now, what a use would cost and what has happened (3.39).
 *
 * Read-outs for the combat panel and the combat HUD. Everything is read from the module API, the chat and the actor's own
 * documents. A preview never uses, pays or writes anything. The one write here is ending one of your own effects, and that
 * takes two clicks on purpose.
 */
import { previewStats } from "./jjk-technique-preview.mjs";
import { statusChips } from "./sealed-ink-status.mjs";
import { extraReactionRule, extraReactionsOf } from "./jjk5e-limit-rules.mjs";
import { explain } from "./jjk-technique-guide.mjs";
import { effectOriginUuid, bodies, isCopy } from "./jjk5e-base.mjs";
import { secondsLeft, stillRuns } from "./jjk5e-turns.mjs";

const ID = "jjk5e";
const L = (key, data) => { const i18n = globalThis.game?.i18n, full = `JJK5E.Live.${key}`; return data ? i18n?.format?.(full, data) ?? full : i18n?.localize?.(full) ?? full; };
const flagsOf = (doc) => doc?.flags?.[ID] ?? {};
const number = (value) => (value !== "" && value != null && Number.isFinite(Number(value)) ? Number(value) : null);
const list = (value) => Array.from(value?.contents ?? value?.values?.() ?? value ?? []);
const activitiesOf = (item) => list(item?.system?.activities);
const running = (effect) => !effect.disabled && !effect.isSuppressed && stillRuns(effect.duration);
function node(tag, cls, text) { const out = document.createElement(tag); if (cls) out.className = cls; if (text != null) out.textContent = String(text); return out; }
function icon(name) { const out = node("i", name); out.setAttribute("aria-hidden", "true"); return out; }
function button(label, run, cls = "") { const out = node("button", cls, label); out.type = "button"; out.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); run(event); }); return out; }

/* ------------------------------------------------------------------ effects */
/** Kinds with their own way out, or that are a cost you cannot skip: they never get an "End" button. */
const KEPT = new Set(["burnout", "domain", "zone", "reducedOutput", "vow", "exhaustion", "sunnyDaySource"]);
/**
 * May the owner end this effect? Only a benefit the actor gave itself: its source is one of the actor's own items, it is not
 * passive, it carries no condition and it is not a cost (Burnout, Reduced Output…) (pure, tested).
 */
export function canEnd(actor, effect) {
  const flags = flagsOf(effect), origin = String(effectOriginUuid(effect) ?? "");
  if (!actor?.isOwner || !effect || effect.transfer || effect.parent && effect.parent !== actor) return false;
  if (KEPT.has(flags.kind) || flags.domainOpen || flags.burnout || flags.penalty || flags.vowId) return false;
  if ([...(effect.statuses ?? [])].length) return false;
  return !!actor.uuid && origin.startsWith(`${actor.uuid}.Item.`);
}
/** What the actor has running: [{ id, name, img, left, upkeep, concentration, end }], the ones that end sooner first (pure, tested). */
export function liveEffects(actor) {
  const focus = new Set(list(actor?.concentration?.effects).map((effect) => effect.id));
  return list(actor?.effects).filter((effect) => running(effect) && (number(effect.duration?.remaining) != null || !!effect.duration?.expiry || Number(flagsOf(effect).upkeep) > 0 || focus.has(effect.id) || canEnd(actor, effect)))
    .map((effect) => ({ id: effect.id, name: effect.name, img: effect.img, remaining: number(effect.duration?.remaining), seconds: secondsLeft(effect.duration), left: number(effect.duration?.remaining) != null || effect.duration?.expiry ? String(effect.duration.label || effect.duration.remaining || "") : "",
      upkeep: Number(flagsOf(effect).upkeep) || 0, concentration: focus.has(effect.id), end: canEnd(actor, effect) }))
    .sort((a, b) => (a.seconds ?? Infinity) - (b.seconds ?? Infinity) || a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------ turn */
/** Feet walked this turn and the speed, when Foundry recorded the path (pure, tested). */
export function walked(token, actor) {
  const history = token?.movementHistory;
  const speeds = actor?.system?.attributes?.movement ?? {}, speed = Math.max(0, ...["walk", "fly", "swim", "climb", "burrow"].map((key) => number(speeds[key]) ?? 0));
  if (!Array.isArray(history) || !speed) return null;
  return { used: Math.round(history.reduce((sum, step) => sum + (number(step?.cost) ?? 0), 0)), speed };
}
/** Reactions some features add for one use only: [{ name, left, max }] of this round (pure, tested). */
export function extraReactions(actor, stamp) {
  const names = new Set(list(actor?.items).map((item) => flagsOf(item).originalName ?? item.name)), row = flagsOf(actor).extraReactions, out = new Map();
  for (const item of list(actor?.items)) for (const activity of activitiesOf(item)) {
    if (!String(activity.activation?.type ?? "").startsWith("reaction")) continue;
    const rule = extraReactionRule(activity.id, flagsOf(item), (name) => names.has(name), (name) => list(actor?.effects).some((e) => e.name === name && !e.disabled));
    if (rule) out.set(rule.feature, { name: rule.feature, max: extraReactionsOf(rule, actor), left: Math.max(0, extraReactionsOf(rule, actor) - (row?.at === stamp ? Number(row.used?.[rule.feature.replaceAll(" ", "")]) || 0 : 0)) });
  }
  return [...out.values()];
}

/* ------------------------------------------------------------------ preview of one use */
/**
 * What a use would cost and do, before the native dialog. Rows: { key, label, value, tone? }. It only reads: the energy
 * profile, the native activity and the same gate the "Use" button asks (tested: no document changes).
 */
export function usePreview(actor, activity, api, { scaling = 0, kind = "" } = {}) {
  const meta = api?.combatInteractionActivity?.(actor, activity, null, undefined, scaling);
  if (!meta) return { rows: [], blocked: "", warnings: [] };
  const profile = api.energyProfile?.(actor, activity, { scaling }) ?? {}, parts = profile.parts ?? {}, state = api.combatInteractionState?.(actor), rows = [], warnings = [];
  const add = (key, value, tone) => { if (value !== null && value !== undefined && value !== "") rows.push({ key, label: L(`Preview.${key}`), value: String(value), ...(tone ? { tone } : {}) }); };
  const unit = L(meta.energy === "reverseCE" ? "UnitReverse" : "UnitCE");
  if (meta.cost != null && (meta.cost > 0 || parts.base > 0)) {
    add("base", `${parts.base ?? profile.base ?? 0} ${unit}`);
    if (parts.scaled > 0) add("scaling", `+${parts.scaled} ${unit}`);
    if (parts.vow) add(parts.vow > 0 ? "increase" : "discount", L("Preview.ByVow", { n: `${parts.vow > 0 ? "+" : "−"}${Math.abs(parts.vow)}` }));
    if (parts.extra > 0) add("increase", `+${parts.extra} ${unit}`);
    if (parts.waived) add("discount", L("Preview.Waived"));
    if (parts.factor < 1) add("discount", L("Preview.Factor", { n: Math.round((1 - parts.factor) * 100) }));
    add("final", `${meta.cost} ${unit}`, "ce");
    const pool = meta.energy === "reverseCE" ? null : state?.ce;
    if (pool) add("left", `${pool.value} → ${Math.max(0, Math.round((pool.value - meta.cost) * 1000) / 1000)}`, meta.cost > pool.value ? "danger" : "");
  }
  const flags = flagsOf(activity.item);
  for (const target of list(activity.consumption?.targets)) {
    const amount = number(target?.value) ?? target?.value;
    if (target?.type === "attribute" && /attributes\.hp/.test(target.target ?? "")) add("hp", amount);
    else if (target?.type === "hitDice") add("hitDice", amount);
  }
  for (const uses of [activity.uses, activity.item?.system?.uses]) {
    const max = number(uses?.max);
    if (max > 0) add("uses", `${Math.max(0, max - (Number(uses.spent) || 0))} / ${max}`);
  }
  add("action", kind);
  const data = actor.getRollData?.() ?? {};
  const affects = activity.target?.affects, count = number(affects?.count);
  if (affects?.type) add("targets", [count && count > 1 ? count : "", globalThis.CONFIG?.DND5E?.individualTargetTypes?.[affects.type]?.label ? globalThis.game.i18n.localize(globalThis.CONFIG.DND5E.individualTargetTypes[affects.type].label) : affects.type].filter(Boolean).join(" "));
  try { add("effect", previewStats(activity, scaling, meta.range, { data, level: Number(data.details?.level) || undefined, hideBase: true, localize: true, flags })); } catch { /* the native card still shows it */ }
  const blocked = meta.allowed ? "" : explain(meta, state) || L("Preview.Blocked");
  for (const text of [meta.advice, meta.warning, api.trackers?.blockReason?.(actor, activity), api.techniqueWarning?.(actor, activity), api.outputStatus?.(actor)]) if (text && text !== blocked && !warnings.includes(text)) warnings.push(String(text));
  return { rows, blocked, warnings, variable: !!meta.variable };
}
/** The preview as a list, with − and + when the use scales. It is drawn when it opens, never before. */
export function previewBox(actor, activity, api, kind = "") {
  const box = node("details", "jjk-live-preview"), body = node("div", "jjk-live-preview-body");
  box.append(node("summary", "", L("Preview.Title")), body);
  let step = 0;
  const draw = () => {
    const view = usePreview(actor, activity, api, { scaling: step, kind }), dl = node("dl"), limit = api.techniqueLimit?.(actor, activity);
    for (const row of view.rows) { const dt = node("dt", "", row.label), dd = node("dd", "", row.value); if (row.tone) dd.dataset.tone = row.tone; dl.append(dt, dd); }
    body.replaceChildren(dl);
    if (view.variable) {
      const less = button("−", () => { step = Math.max(0, step - 1); draw(); }), more = button("+", () => { step += 1; draw(); });
      less.disabled = step === 0; more.disabled = limit != null && step >= limit;
      less.setAttribute("aria-label", L("Preview.Less")); more.setAttribute("aria-label", L("Preview.More"));
      const row = node("div", "jjk-live-step"); row.append(less, node("span", "", L("Preview.Steps", { n: step })), more); body.append(row);
    }
    for (const text of view.warnings) body.append(node("p", "jjk-live-warning", text));
    if (view.blocked) { const p = node("p", "jjk-live-blocked"); p.append(icon("fa-solid fa-ban"), ` ${view.blocked}`); body.append(p); }
  };
  box.addEventListener("toggle", () => { if (box.open) draw(); else body.replaceChildren(); });
  return box;
}

/* ------------------------------------------------------------------ history */
/** Every use of the actor still in the chat, newest first: [{ time, item, activity, scaling, id }] (pure, tested). */
export function actionHistory(actor, messages, max = 60) {
  const out = [], all = list(messages);
  for (let i = all.length - 1; i >= 0 && out.length < max; i--) {
    const message = all[i], uuid = message?.type === "usage" ? message.system?.activity?.uuid : message?.flags?.dnd5e?.messageType === "usage" ? message.flags.dnd5e.activity?.uuid : null;
    if (!uuid || !(uuid.startsWith(`${actor?.uuid}.Item.`)) || message.visible === false) continue;
    const [, itemId, activityId] = uuid.match(/\.Item\.([^.]+)\.Activity\.([^.]+)/) ?? [], item = actor.items?.get?.(itemId), activity = item?.system?.activities?.get?.(activityId);
    out.push({ id: message.id, time: Number(message.timestamp) || 0, item: item?.name ?? message.system?.item?.name ?? "—", activity: activity?.name && activity.name !== item?.name ? activity.name : "", scaling: Number(message.system?.scaling) || 0 });
  }
  return out;
}
const clock = (time) => (time ? new Date(time).toLocaleTimeString(globalThis.game?.i18n?.lang, { hour: "2-digit", minute: "2-digit" }) : "");

/* ------------------------------------------------------------------ rests */
const snapshot = (actor, api) => {
  const hp = actor.system?.attributes?.hp ?? {}, meter = api?.combatInteractionState?.(actor)?.ce, chips = statusChips(actor, api), rct = chips.find((chip) => chip.key === "rct");
  return { hp: Number(hp.value) || 0, ce: meter ? Number(meter.value) : null, rct: rct ? Number.parseInt(rct.value, 10) : null, output: Number(flagsOf(actor).reducedOutput) || 0,
    burnout: chips.some((chip) => chip.key === "burnout"), hd: Number(actor.system?.attributes?.hd?.value) || 0 };
};
/** What a rest changed, in reading order: [{ key, from, to }] (pure, tested). */
export function restChanges(before, after) {
  return ["hp", "hd", "ce", "rct", "output", "burnout"].filter((key) => before?.[key] != null && after?.[key] != null && before[key] !== after[key]).map((key) => ({ key, from: before[key], to: after[key] }));
}
const BEFORE = new Map();
const showRest = (key, value) => (key === "burnout" ? L(value ? "Yes" : "No") : value);
globalThis.Hooks?.once?.("ready", () => {
  if (globalThis.game?.system?.id !== "dnd5e") return;
  const api = () => game.modules.get(ID)?.api;
  if (api()) api().live = { usePreview, canEnd, liveEffects, actionHistory, restChanges, summonsOf, sections: (actor) => liveSections(actor, api()) };
  for (const name of ["dnd5e.preShortRest", "dnd5e.preLongRest"]) Hooks.on(name, (actor) => { if (actor?.isOwner) BEFORE.set(actor.uuid, snapshot(actor, api())); });
  Hooks.on("dnd5e.restCompleted", (actor, result) => {
    const before = BEFORE.get(actor?.uuid);
    if (!before) return;
    BEFORE.delete(actor.uuid);
    // The module gives back CE, RCT and output after the native rest: read them once those have finished.
    setTimeout(() => {
      const rest = { long: !!(result?.longRest ?? result?.type === "long"), at: Date.now(), changes: restChanges(before, snapshot(actor, api())) };
      Promise.resolve(actor.setFlag(ID, "lastRest", rest)).catch((err) => console.warn(`${ID} | rest summary`, err));
    }, 1500);
  });
});

/* ------------------------------------------------------------------ sections */
/** Remembers which folds the reader opened, so a refresh does not close them. */
const OPEN = new Map();
function fold(actor, key, title, open = false) {
  const box = node("details", "jjk-live-fold"), id = `${actor.uuid}|${key}`;
  box.dataset.fold = key; box.open = OPEN.get(id) ?? open;
  box.append(node("summary", "", title));
  box.addEventListener("toggle", () => { if (OPEN.size > 200) OPEN.clear(); OPEN.set(id, box.open); });
  return box;
}
/** "End" asks again before it acts, and ignores the second half of a double click. */
function endButton(actor, row) {
  let armed = 0;
  const out = button(L("End"), async () => {
    if (!armed) { armed = Date.now(); out.textContent = L("EndSure"); out.classList.add("jjk-armed"); setTimeout(() => { if (out.isConnected && armed) { armed = 0; out.textContent = L("End"); out.classList.remove("jjk-armed"); } }, 4000); return; }
    if (Date.now() - armed < 450) return;
    const effect = actor.effects?.get?.(row.id);
    out.disabled = true; armed = 0;
    try { if (effect && canEnd(actor, effect)) await effect.delete(); } catch (err) { console.warn(`${ID} | end effect`, err); globalThis.ui?.notifications?.warn(L("EndFailed")); out.disabled = false; }
  });
  out.setAttribute("aria-label", L("EndNamed", { name: row.name }));
  return out;
}
/** Tokens this actor summoned in the open scene. */
export function summonsOf(actor, tokens) {
  return list(tokens).filter((token) => token.actor && !isCopy(token) && token.actor !== actor && (flagsOf(token).summonedBy === actor.uuid || String(token.flags?.dnd5e?.summon?.origin ?? token.actor.flags?.dnd5e?.summon?.origin ?? "").startsWith(`${actor.uuid}.`)));
}
/** Status, effects, summons, history and last rest of one actor. `summons: false` leaves them to a host that already lists them. */
export function liveSections(actor, api, { summons = true } = {}) {
  const out = node("div", "jjk-live"), chips = statusChips(actor, api).filter((chip) => !["grade", "technique"].includes(chip.key));
  const c = globalThis.game?.combat, tiles = [];
  const token = actor.token ?? bodies(actor)[0]?.document, moved = c?.started ? walked(token, actor) : null;
  if (moved) tiles.push({ label: L("Movement"), value: L("Feet", moved), tone: moved.used > moved.speed ? "danger" : "" });
  if (c?.started) for (const row of extraReactions(actor, api?.reactionRound?.(actor))) tiles.push({ label: L("ExtraReaction", { name: row.name }), value: `${row.left} / ${row.max}`, tone: row.left ? "" : "warning" });
  const focus = list(actor.concentration?.effects)[0];
  if (focus) tiles.push({ label: L("Concentration"), value: focus.name, tone: "ce" });
  for (const chip of chips) tiles.push({ label: chip.label, value: chip.value, tone: chip.tone, detail: chip.detail, icon: chip.icon });
  if (tiles.length) {
    const ul = node("ul", "jjk-live-status"); ul.setAttribute("aria-label", L("Status"));
    for (const tile of tiles) { const li = node("li"); if (tile.tone) li.dataset.tone = tile.tone; if (tile.detail) li.title = tile.detail; li.append(node("small", "", tile.label), node("span", "", tile.value)); ul.append(li); }
    out.append(ul);
  }
  const effects = liveEffects(actor);
  if (effects.length) {
    const box = fold(actor, "effects", L("Active", { n: effects.length }), true), ul = node("ul", "jjk-live-list");
    for (const row of effects) {
      const li = node("li"), info = node("div"), facts = [row.left && L("Left", { time: row.left }), row.upkeep && L("Upkeep", { n: row.upkeep }), row.concentration && L("Concentration")].filter(Boolean);
      info.append(node("strong", "", row.name)); if (facts.length) info.append(node("small", "", facts.join(" · ")));
      li.append(info); if (row.end) li.append(endButton(actor, row)); ul.append(li);
    }
    box.append(ul); out.append(box);
  }
  const mine = summons ? summonsOf(actor, globalThis.canvas?.scene?.tokens) : [];
  if (mine.length) {
    const box = fold(actor, "summons", L("Summons", { n: mine.length })), ul = node("ul", "jjk-live-list");
    for (const tk of mine) {
      const li = node("li"), info = node("div"), hp = tk.actor.system?.attributes?.hp ?? {};
      info.append(node("strong", "", tk.name), node("small", "", L("HP", { value: hp.value ?? "—", max: hp.max ?? "—" })));
      li.append(info, button(L("Find"), () => { const object = tk.object; object?.control?.({ releaseOthers: true }); if (object?.center) void globalThis.canvas?.animatePan?.(object.center); }), button(L("Sheet"), () => { if (tk.actor.isOwner) tk.actor.sheet?.render({ force: true }); }));
      ul.append(li);
    }
    box.append(ul); out.append(box);
  }
  const history = fold(actor, "history", L("Actions")), energy = fold(actor, "energy", L("Energy"));
  // Read only when it is open: the chat of a long campaign holds thousands of cards.
  const lazy = (box, draw) => { let done = false; const go = () => { if (box.open && !done) { done = true; draw(); } }; box.addEventListener("toggle", go); go(); };
  lazy(history, () => {
    const rows = actionHistory(actor, globalThis.game?.messages), ol = node("ol", "jjk-live-log");
    for (const row of rows) { const li = node("li"); li.append(node("time", "", clock(row.time)), node("span", "", [row.item, row.activity, row.scaling ? `+${row.scaling}` : ""].filter(Boolean).join(" · "))); ol.append(li); }
    history.append(rows.length ? ol : node("p", "", L("NoActions")));
  });
  lazy(energy, () => {
    const rows = api?.ceHistory?.(actor) ?? [], ol = node("ol", "jjk-live-log");
    for (const row of rows) { const spent = Number(row.amount) || 0, li = node("li"); if (spent < 0) li.dataset.tone = "gain"; li.append(node("time", "", clock(row.time)), node("span", "", row.label || L("NoLabel")), node("strong", "", `${spent > 0 ? "−" : "+"}${Math.abs(spent)}`)); ol.append(li); }
    energy.append(rows.length ? ol : node("p", "", L("NoEnergy")));
  });
  out.append(history, energy);
  const rest = flagsOf(actor).lastRest;
  if (rest?.at) {
    const box = fold(actor, "rest", L(rest.long ? "LongRest" : "ShortRest")), ul = node("ul", "jjk-live-log");
    for (const row of rest.changes ?? []) { const li = node("li"); li.append(node("span", "", L(`Rest.${row.key}`)), node("strong", "", `${showRest(row.key, row.from)} → ${showRest(row.key, row.to)}`)); ul.append(li); }
    box.append(rest.changes?.length ? ul : node("p", "", L("NoRest"))); out.append(box);
  }
  return out;
}
