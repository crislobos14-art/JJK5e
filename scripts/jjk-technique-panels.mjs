import { guideSpanish } from "./jjk-technique-guide.mjs";
import { previewStats, areaLabel, guideName, guideAuto } from "./jjk-technique-preview.mjs";
import { activityNameEs } from "./jjk-technique-names-es.mjs";
import { automationNote } from "./jjk5e-technique-notes.mjs";
/**
 * Technique tables (2.86): one friendly table per technique with many moving parts, shown in the JJK panel and in a
 * pop-up. Each reads the state the automation keeps (flags, effects, item uses) and offers buttons that use the
 * technique's own activities, so the rules stay in jjk5e.js. Markup only: no document is written from here.
 */
import { pachinkoBonus, pachinkoEventOdds, pachinkoMultiplierOdds, pachinkoJackpotOdds, PACHINKO_BET,
  PACHINKO_MULTIPLIER } from "./jjk5e-technique-passives.mjs";
import { TRIAL_TIERS } from "./jjk5e-trial-rules.mjs";

const ID = "jjk5e";
const L = (en, es) => (game.i18n?.lang?.startsWith?.("es") ? es : en);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pct = (p) => `${Math.round(Math.max(0, Math.min(1, Number(p) || 0)) * 100)} %`;
const originalName = (i) => String(i?.flags?.[ID]?.originalName ?? i?.name ?? "");
const hasNamed = (actor, re) => !!actor?.items?.some?.((i) => re.test(originalName(i)) || re.test(String(i?.name ?? "")));
const itemNamed = (actor, re) => actor?.items?.find?.((i) => re.test(originalName(i)) || re.test(String(i?.name ?? ""))) ?? null;
/** Level, proficiency and ability modifiers the tables need. */
export function sheetStats(actor) {
  const sys = actor?.system ?? {};
  const level = Number(sys.details?.level) || Number(sys.details?.cr) || 1;
  const prof = Number(sys.attributes?.prof) || Math.floor((level + 7) / 4);
  const mod = (k) => Number(sys.abilities?.[k]?.mod) || 0;
  const ab = actor?.getFlag?.(ID, "ceAbility") || "wis";
  return { level, prof, ceMod: mod(ab), con: mod("con") };
}
const activeEffect = e => !e.disabled && !e.isSuppressed && e.active !== false && e.duration?.expired !== true;
const liveEffect = (actor, test) => [...(actor?.effects ?? [])].find((e) => activeEffect(e) && test(e)) ?? null;
const usesLeft = (item) => {
  const max = Number(item?.system?.uses?.max) || 0;
  return max > 0 ? Math.max(0, max - (Number(item.system.uses.spent) || 0)) : null;
};
/*
 * 2.92: compact tables. A technique table shows its state and its buttons; every reference table is folded under a
 * one-line summary (closed until the user opens it, remembered per technique in the client view settings).
 */
let readView = () => ({});
/** The trackers module passes its view settings reader (this module cannot import it). */
export function setViewReader(fn) { if (typeof fn === "function") readView = fn; }
let renderingTech = "";
const refKey = (caption, head) => `ref:${renderingTech}:${String(caption).replace(/[\d+−-]+/g, "#").slice(0, 40)}|${head.join("|")}`;
export function refOpen(key) {
  try { return readView()?.open?.[key] === true; } catch { return false; }
}
/** A small table folded under its caption: header cells and rows of cells (already escaped HTML); `on` marks a row. */
export function table(caption, head, rows, stack = false, { key = refKey(caption, head), open = false, count = rows.length, flat = false } = {}) {
  // Four or more columns stack into labelled cards when the panel is narrow (CSS container query).
  if (flat) return `<table class="jjk-tt-odds${stack || head.length > 3 ? " wide" : ""}"><caption>${esc(caption)}</caption>` + tableBody(head, rows) + "</table>";
  const shown = open || refOpen(key);
  const [title, note] = splitCaption(String(caption));
  return `<details class="jjk-tt-ref" ${shown ? "open" : ""}><summary data-action="techTracker" data-tracker="view" data-op="fold" data-arg="${esc(key)}"${note ? ` title="${esc(caption)}"` : ""}>
    <span>${esc(title)}</span>${count ? `<span class="jjk-tt-count">${count}</span>` : ""}</summary>${note ? `<p class="jjk-tt-ref-note">${esc(note)}</p>` : ""}
    <table class="jjk-tt-odds${stack || head.length > 3 ? " wide" : ""}">${tableBody(head, rows)}</table></details>`;
}
// 2.94: one word alone says too little on a closed fold; these get a short title of their own.
const SHORT_TITLES = {
  Recreation: ["Recreation · CE by size", "Recreation · EM por tamaño"], Uzumaki: ["Uzumaki · extract an action", "Uzumaki · extraer una acción"],
  Evidence: ["Evidence and contest", "Pruebas y Persuasión"], Pruebas: ["Evidence and contest", "Pruebas y Persuasión"],
  "Self-Destruction": ["Self-Destruction · DEX save", "Self-Destruction · salvación de DES"],
  "Object Distortion": ["Object Distortion · CE by size", "Object Distortion · EM por tamaño"],
  Miracles: ["Miracles · what grants one", "Milagros · qué da uno"], Milagros: ["Miracles · what grants one", "Milagros · qué da uno"],
  Resonance: ["Resonance · effect by body part", "Resonance · efecto por parte"],
  Reaction: ["Tool guard (reaction)", "Guardia con herramienta (reacción)"], "Reacción": ["Tool guard (reaction)", "Guardia con herramienta (reacción)"]
};
/** A long caption keeps a short title on the fold; the rest is shown as a note when it opens (pure, tested). */
export function splitCaption(caption, max = 40) {
  if (caption.length <= max) return [caption, ""];
  const at = (sep) => { let depth = 0; for (let i = 0; i < caption.length; i++) { const c = caption[i];
    if (c === "(") { if (!depth && caption.startsWith(sep, i)) return i; depth++; } else if (c === ")") depth--;
    else if (!depth && caption.startsWith(sep, i)) return i; } return -1; };
  for (const sep of [": ", " · ", " ("]) {
    const i = at(sep);
    if (i < 5 || i > max + 10) continue;
    const note = caption.slice(i).replace(/^:\s*|^\s*·\s*/, "").trim().replace(/^\((.*)\)$/, "$1").replace(/\)\s*\(/g, " · ");
    const head = caption.slice(0, i).trim();
    return [SHORT_TITLES[head] ? L(...SHORT_TITLES[head]) : head, note];
  }
  return [caption, ""];
}
function tableBody(head, rows) {
  return `<thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
    <tbody>${rows.map((r) => {
      const cls = [r.on && "on", r.off && "off"].filter(Boolean).join(" ");
      return `<tr${cls ? ` class="${cls}"` : ""}>${r.cells.map((c, i) => `<td${r.num?.includes(i) ? ' class="jjk-num"' : r.nw?.includes(i) ? ' class="nw"' : ""} data-label="${esc(head[i] ?? "")}"><div>${c}</div></td>`).join("")}</tr>`;
    }).join("")}</tbody>`;
}
/** One-line state; `more` (plain text) goes behind an info mark instead of filling the panel. */
const status = (text, tone = "", more = "") => more
  ? `<div class="jjk-tt-status has-info ${tone}"><span>${text}</span>${info(more)}</div>` : `<p class="jjk-tt-status ${tone}">${text}</p>`;
// 2.93: a details toggle, so the rule also opens with a tap or the keyboard (no hover on tablets); the tooltip stays for the mouse.
const info = (text) => `<details class="jjk-tt-info"><summary aria-label="${esc(text)}" data-tooltip="${esc(text)}"><i class="fas fa-circle-info" aria-hidden="true"></i></summary><span class="jjk-tt-info-text">${esc(text)}</span></details>`;
/** Key numbers as small chips: [label, value, tone]. */
const strip = (items) => { const list = items.filter(Boolean); return list.length ? `<div class="jjk-tt-strip">${list.map(([label, value, tone = ""]) =>
  `<span class="jjk-tt-stat ${tone}"><b>${esc(value)}</b> ${esc(label)}</span>`).join("")}</div>` : ""; };
const uses = (buttons) => { const b = buttons.filter(Boolean).join(""); return b ? `<div class="jjk-tt-uses">${b}</div>` : ""; };

/* ------------------------------------------------------------------ Pachinko Fever and Fa Jin (2.86.0) */
/** The actor's activity with this id and its item, wherever it is (null when the actor lacks it). */
// Only reuse lookups during a synchronous render. Clicks always consult the live document.
const renderLookups = new WeakMap();
export function findActivity(actor, id) {
  const index = renderLookups.get(actor);
  // 3.64: a conjured weapon keeps the ids of the feature that made it. While it exists, its own attacks are the ones to use.
  const items = [...(actor?.items ?? [])], held = items.filter((i) => i.flags?.[ID]?.conjured);
  if (held.length) items.unshift(...held);
  if (index) {
    if (!index.ready) {
      for (const item of items) {
        for (const a of item.system?.activities?.values?.() ?? []) if (a.id && !index.has(a.id)) index.set(a.id,a);
      }
      index.ready = true;
    }
    if (index.has(id)) return index.get(id);
  }
  for (const item of items) {
    const activity = item.system?.activities?.get?.(id);
    if (activity) return activity;
  }
  return null;
}
/** A labelled button that uses one of the actor's activities; "" when the actor does not have it. */
function useBtn(actor, def, id, icon, label, { disabled = false, hint = "" } = {}) {
  if (!actor?.isOwner || !findActivity(actor, id)) return "";
  return `<button type="button" class="jjk-tt-use" data-action="techTracker" data-tracker="${def.id}" data-op="use" data-arg="${esc(id)}"
    ${disabled ? "disabled" : ""} data-tooltip="${esc(hint || label)}"><i class="fas ${icon}" aria-hidden="true"></i> ${esc(label)}</button>`;
}
/** 3.19: jackpot dice of each event (the activity that rolls 3dN). */
const PACHINKO_JACKPOT = { 12: "SJauT0beJfqGoXwS", 10: "JfyV0rpkejrL2IBd", 8: "lXMK1RskNkp5PhpW", 6: "3kdkGNbt0P3vooG1" };
const PACHINKO_EVENT_NAME = { transport: "Transport Gate", seat: "Seat Argument", squeeze: "Tight Squeeze", lastTrain: "Last Train" };
const PACHINKO_ATTACKS = [["TXwXx9fXzICCIwJX", "fa-circle", ["Green Balls · 1 CE · +10 %", "Bolas verdes · 1 EM · +10 %"]],
  ["2YBYxZ5VY36SuFOh", "fa-grip-lines-vertical", ["Red Rod · 3 CE · +25 %", "Vara roja · 3 EM · +25 %"]],
  ["9tZPXV2hWCQnKAV3", "fa-train-subway", ["Golden Train Door · 4 CE · +50 %", "Puerta del tren dorado · 4 EM · +50 %"]]];
/** Rounds the running event still lasts (0 = the multiplier can be rolled), or null without an event. */
export function pachinkoRoundsLeft(event, combat = game.combat, worldTime = game.time?.worldTime) {
  if (!event?.rounds) return null;
  const rounds = Number(event.rounds) || 0;
  if (event.combat && combat?.started && combat.id === event.combat) {
    const left = rounds - ((Number(combat.round) || 0) - (Number(event.round) || 0));
    return left < 0 || (left === 0 && (Number(combat.turn) || 0) >= (Number(event.turn) || 0)) ? 0 : Math.max(1, left);
  }
  return Math.max(0, Math.ceil(((Number(event.time) || 0) + 6 * rounds - (Number(worldTime) || 0)) / 6));
}
/** Dice kept-highest on the bet and the multiplier: On a Roll after a jackpot (2), Luckiest Sorcerer Alive (3). */
export function pachinkoKeep(actor) {
  const onARoll = !!actor?.getFlag?.(ID, "pachinkoOnARoll") && hasNamed(actor, /^On a Roll$/i);
  const choice = actor?.getFlag?.(ID, "pachinkoChoice");
  const luckiest = sheetStats(actor).level >= 18 && hasNamed(actor, /^Luckiest Sorcerer Alive$/i);
  return { bet: onARoll && choice !== "multiplier" ? 2 : 1, multiplier: luckiest ? 3 : onARoll ? 2 : 1 };
}
const gambleItem = (actor) => actor?.items?.find?.((i) => i.flags?.[ID]?.technique === "Pachinko Fever" && i.flags?.[ID]?.domainActivity);
/** Free Idle Death Gamble expansions left (its item uses: 1 per long rest, +1 from a jackpot). */
export function freeExpansionsLeft(actor) {
  const uses = gambleItem(actor)?.system?.uses;
  const max = Number(uses?.max) || 0;
  return max > 0 ? Math.max(0, max - (Number(uses.spent) || 0)) : 0;
}
function pachinkoPanel(actor, def, st) {
  const bonus = pachinkoBonus(st.value);
  const keep = pachinkoKeep(actor);
  const event = actor?.getFlag?.(ID, "pachinkoEvent") ?? null;
  const left = pachinkoRoundsLeft(event);
  const jackpot = [...(actor?.effects ?? [])].some((e) => e.flags?.[ID]?.jackpot && activeEffect(e));
  const eventName = event ? PACHINKO_EVENT_NAME[event.key] ?? event.key : "";
  const free = freeExpansionsLeft(actor);
  const head = strip([event ? [L(`3d${event.die}`, `3d${event.die}`), eventName, "gold"] : null,
    free ? [L("free domain", "dominio gratis"), String(free), "gold"] : null]);
  const now = jackpot ? status(`<i class="fas fa-crown" aria-hidden="true"></i> ${esc(L("JACKPOT active", "JACKPOT activo"))}`, "gold",
      L("CE refills, RCT each turn, you cannot drop below 1 HP.", "La EM se rellena, TMI cada turno y no bajas de 1 PG."))
    : event ? status(`<i class="fas fa-train-subway" aria-hidden="true"></i> ${esc(L(`Event: ${eventName} · jackpot dice 3d${event.die}`, `Evento: ${eventName} · dados del jackpot 3d${event.die}`))} ·
        <strong>${esc(left ? L(`${left} round(s) left`, `quedan ${left} asalto(s)`) : L("ended: roll the multiplier", "terminado: tira el multiplicador"))}</strong>`)
    : status(esc(L("No event: build expectation, then bet.", "Sin evento: acumula expectativa y apuesta.")), "",
      L(`Bonus +${bonus}: 1 per 10 % expectation, max +19. The bet is a bonus action.`, `Bonificador +${bonus}: 1 por cada 10 % de expectativa, máx. +19. Apostar es una acción adicional.`));
  const advantage = (k) => (k === 3 ? L(" (best of 3d20)", " (mejor de 3d20)") : k === 2 ? L(" (advantage)", " (ventaja)") : "");
  const events = pachinkoEventOdds(bonus, keep.bet).map((r) => ({ on: event?.key === r.key, num: [3, 4],
    cells: [r.range, esc(PACHINKO_EVENT_NAME[r.key]), `3d${r.die}`, pct(r.chance), pct(pachinkoJackpotOdds(r.die, bonus, keep.multiplier))] }));
  const mults = pachinkoMultiplierOdds(bonus, keep.multiplier).map((r) => ({ num: [2], cells: [r.range,
    r.rainbow ? esc(L("Rainbow: automatic jackpot", "Arcoíris: jackpot automático")) : `×${r.multiplier} ${esc(L(`(${r.multiplier} re-rolls)`, `(${r.multiplier} repeticiones)`))}`, pct(r.chance)] }));
  const gamble = gambleItem(actor);
  const ops = uses([
    gamble ? useBtn(actor, def, gamble.flags[ID].domainActivity, "fa-dungeon", free ? L(`Domain · free (${free})`, `Dominio · gratis (${free})`) : L("Domain · 20 CE", "Dominio · 20 EM"),
      { hint: L("Expand Idle Death Gamble. Free once per long rest (and once more after a jackpot); then 20 CE.", "Expandir Idle Death Gamble. Gratis una vez por descanso largo (y otra tras un jackpot); después 20 EM.") }) : "",
    ...PACHINKO_ATTACKS.map(([id, icon, label]) => useBtn(actor, def, id, icon, L(...label))),
    useBtn(actor, def, PACHINKO_BET, "fa-dice-d20", L(`Bet: d20 + ${bonus}`, `Apostar: d20 + ${bonus}`), { disabled: !!event }),
    [...PACHINKO_MULTIPLIER].map((id) => useBtn(actor, def, id, "fa-xmark", L("Multiplier", "Multiplicador"),
      { disabled: !event, hint: L(`d20 + ${bonus} when the event ends. The jackpot dice are re-rolled for you.`, `d20 + ${bonus} al terminar el evento. Los dados del jackpot se repiten solos.`) })).find(Boolean) ?? "",
    event && PACHINKO_JACKPOT[event.die] ? useBtn(actor, def, PACHINKO_JACKPOT[event.die], "fa-crown", L(`Jackpot: roll 3d${event.die}`, `Jackpot: tirar 3d${event.die}`),
      { hint: L(`Roll the jackpot dice of ${eventName} now. Three equal dice are a jackpot.`, `Tira ahora los dados del jackpot de ${eventName}. Tres dados iguales son jackpot.`) }) : ""]);
  return `<div class="jjk-tt-panel jjk-tt-pachinko">${head}${now}${ops}
    ${table(L(`Bet odds: d20 + ${bonus}${advantage(keep.bet)}`, `Probabilidad de la apuesta: d20 + ${bonus}${advantage(keep.bet)}`),
      [L("Roll", "Tirada"), L("Event", "Evento"), L("Dice", "Dados"), L("Chance", "Prob."), L("Jackpot", "Jackpot")], events)}
    ${table(L(`Multiplier odds (end of the event, d10 rounds)${advantage(keep.multiplier)}`, `Probabilidad del multiplicador (al terminar el evento, d10 asaltos)${advantage(keep.multiplier)}`),
      [L("Roll", "Tirada"), L("Result", "Resultado"), L("Chance", "Prob.")], mults)}</div>`;
}
const JIN = { gain: "cbOplIjiLd2Rj3Iu", attack: "7Q6eriB8SlAkXxjM", damage: "KFjbrbzT5i4VEov2", speed: "aQlY9v16dDN0jPM5",
  move: "uYNLpYVeMNEcRGOe", cone: "fZFMhutSZEES7qco", line: "5bGgr3ZlxuYKmqhs", give: "gg6Cm5uMOgzvt7fn" };
function jinPanel(actor, def, st) {
  const n = st.value, cap = def.perUse?.(st.s) ?? st.s.prof;
  const maxed = n >= 3 && hasNamed(actor, /^Maximize Potential Energy$/i);
  const thunder = maxed ? esc(L(" thunder", " trueno")) : "";
  const fist = findActivity(actor, JIN.cone) ? table(L(`Fist of Explosive Power with ${Math.max(1, n)} charge(s) (3 CE, action)`, `Fist of Explosive Power con ${Math.max(1, n)} carga(s) (3 EM, acción)`),
    [L("Weapon", "Arma"), L("Area", "Área"), L("Save", "Salvación"), L("Damage", "Daño")], [
      { num: [3], cells: [esc(L("Unarmed / bludgeoning", "Desarmado / contundente")), esc(L(`${maxed ? 45 : 15}-ft cone`, `Cono de ${maxed ? 45 : 15} pies`)), esc(L("CON (prone)", "CON (derribado)")), `${2 * Math.max(1, n)}d6${thunder}`] },
      { num: [3], cells: [esc(L("Slashing / piercing", "Cortante / perforante")), esc(L(`${maxed ? 60 : 30}-ft line`, `Línea de ${maxed ? 60 : 30} pies`)), "DEX", `${2 * Math.max(1, n)}d10${thunder}`] }]) : "";
  const ops = uses([
    useBtn(actor, def, JIN.gain, "fa-bolt", L("Gain 1", "Ganar 1"), { disabled: n >= st.max, hint: L("1 CE, or forgo your movement at the start of the turn.", "1 EM, o renunciar a tu movimiento al empezar el turno.") }),
    useBtn(actor, def, JIN.attack, "fa-crosshairs", L("+2 to hit", "+2 al ataque"), { disabled: !n, hint: L(`+2 to hit per charge, up to ${cap}.`, `+2 al ataque por carga, hasta ${cap}.`) }),
    useBtn(actor, def, JIN.damage, "fa-burst", L("+1 damage die", "+1 dado de daño"), { disabled: !n, hint: L(`+1 damage die per charge, up to ${cap}.`, `+1 dado de daño por carga, hasta ${cap}.`) }),
    useBtn(actor, def, JIN.speed, "fa-person-running", L("+10 ft", "+10 pies"), { disabled: !n, hint: L("Spend 1: +10 ft speed and triple jump distance.", "Gasta 1: +10 pies de velocidad y salto triple.") }),
    useBtn(actor, def, JIN.move, "fa-wind", L("Reaction move", "Moverse (reacción)"), { disabled: !n, hint: L("Reaction: move 10 ft per charge.", "Reacción: moverte 10 pies por carga.") }),
    useBtn(actor, def, JIN.cone, "fa-hand-fist", L("Fist: cone", "Puño: cono"), { disabled: !n, hint: L("Unarmed or bludgeoning: cone, CON save, prone on a failure.", "Desarmado o contundente: cono, salvación de CON, derribado al fallar.") }),
    useBtn(actor, def, JIN.line, "fa-hand-fist", L("Fist: line", "Puño: línea"), { disabled: !n, hint: L("Slashing or piercing: line, DEX save.", "Cortante o perforante: línea, salvación de DES.") }),
    useBtn(actor, def, JIN.give, "fa-hand-holding", L("Give charges", "Dar cargas"), { hint: L("Give charges by touch.", "Dar cargas por toque.") })]);
  // The tracker above already shows the charges and the per-attack limit.
  return `<div class="jjk-tt-panel jjk-tt-jin">${status(esc(L("A missed melee attack gains one.", "Fallar un ataque cuerpo a cuerpo da una.")), "",
      L("Declare charges before the attack: they are lost if it misses. All charges are lost on a long rest.", "Declara las cargas antes del ataque: se pierden si falla. Se pierden todas al descansar."))}
    ${ops}${fist}</div>`;
}
export function panelExtra(actor, def, st) {
  renderingTech = def.id;
  if (def.panel === "pachinko") return pachinkoPanel(actor, def, st);
  if (def.panel === "jin") return jinPanel(actor, def, st);
  return "";
}

/* ------------------------------------------------------------------ Mythical Beast Amber */
const PANEL = { id: "panel" };
const AMBER = { release: "KCuyWY0C4k6wvr81", beam: "mF6qqggdpt7QB4d9", expedite: "cVKrpaZ3MezN66DU", blast: "nnPZ4RpD5UlygSib",
  bolt: "ixdRf2qdEBTsV0aX", suppression: "4X6RNuHFao1ebYqd",
  deactivate: ["VqSBK13O6BXb6dY3", "O7Lv9UqDYo0UTJHp", "vGFkGvgrLsRDAU0T", "lIlK6GmUg64vx8Cd", "u4ueAdiBFfCqe6X5"] };
/** V.6 Amber Release table: ability bonus, speed, extra actions, what the body gains, deactivation save. */
export const AMBER_STAGES = [
  { stage: 1, ability: 2, speed: 20, extra: ["—", "—"], gain: ["Cursed Claw: unarmed +1 die + 1d10 lightning", "Cursed Claw: sin armas +1 dado + 1d10 relámpago"], dc: 10, fail: 1, save: 0 },
  { stage: 2, ability: 3, speed: 40, extra: ["+1 attack", "+1 ataque"], gain: ["Loud Blast: 6d10 lightning + 6d6 thunder", "Loud Blast: 6d10 relámpago + 6d6 trueno"], dc: 15, fail: 2, save: 1 },
  { stage: 3, ability: 4, speed: 60, extra: ["+1 attack, +1 bonus", "+1 ataque, +1 adicional"], gain: ["Lightning Armor: damage reduction = CE mod", "Lightning Armor: reducción de daño = mod. EM"], dc: 20, fail: 3, save: 2 },
  { stage: 4, ability: 5, speed: 80, extra: ["+1 action, +1 bonus", "+1 acción, +1 adicional"], gain: ["X-Ray Vision: truesight 120 ft", "X-Ray Vision: visión verdadera 120 pies"], dc: 25, fail: 4, save: 3 },
  { stage: 5, ability: 6, speed: 100, extra: ["+2 actions, +1 bonus", "+2 acciones, +1 adicional"], gain: ["Cursed Beam (6 CE): 10d10 force line", "Cursed Beam (6 EM): línea de 10d10 de fuerza"], dc: 30, fail: 6, save: 5 }
];
/** Current Amber Release stage effect and the rounds it has run (0 = not transformed). */
export function amberState(actor) {
  const effect = [...(actor?.effects ?? [])].filter((e) => activeEffect(e) && Number(e.flags?.[ID]?.amberStage) > 0)
    .sort((a, b) => Number(b.flags[ID].amberStage) - Number(a.flags[ID].amberStage))[0];
  const stage = Number(effect?.flags?.[ID]?.amberStage) || 0;
  const rounds = Math.max(0, Math.min(4, Number(effect?.flags?.[ID]?.amberRounds) || 0));
  return { stage, rounds, left: stage ? 5 - rounds : 0, toDeath: stage ? (5 - stage) * 5 + (5 - rounds) : null };
}
/** Electric Energy dice at the actor's level (flags.jjk5e.dmgScale on the item, V.6 table as fallback). */
export function electricDice(actor) {
  const item = itemNamed(actor, /^Electric Energy$/i);
  const scale = Object.values(item?.flags?.[ID]?.dmgScale ?? {})[0] ??
    [[1, "1d10"], [3, "2d10"], [6, "3d10"], [11, "4d10"], [14, "5d10"], [18, "6d10"]];
  const level = sheetStats(actor).level;
  return scale.filter(([min]) => level >= Number(min)).at(-1)?.[1] ?? "1d10";
}
function deactivateLabel(actor, stage) {
  const b = AMBER_STAGES[stage - 1 - (hasNamed(actor, /^Grounded Charge$/i) ? 1 : 0)];
  return b ? L(`Deactivate (DC ${b.dc} CON)`, `Desactivar (CD ${b.dc} CON)`) : L("Deactivate (no side effects)", "Desactivar (sin secuelas)");
}
function amberPanel(actor) {
  const s = sheetStats(actor), st = amberState(actor);
  const release = itemNamed(actor, /^Mythical Beast Amber Release/i);
  const spent = Number(release?.system?.uses?.spent) > 0;
  const suppression = liveEffect(actor, (e) => Number.isSafeInteger(e.flags?.[ID]?.amberSuppression?.left));
  const discharge = hasNamed(actor, /^Lightning Discharge$/i);
  const head = strip([[L("Electric Energy", "Electric Energy"), `+${electricDice(actor)}`],
    discharge ? [L("charges per target", "cargas por objetivo"), String(2 * s.ceMod)] : null,
    st.stage ? [L("stage", "etapa"), String(st.stage), st.stage >= 4 ? "warn" : "gold"] : null]);
  const charges = "";
  const tips = [L(`Electric Energy: +${electricDice(actor)} lightning once per turn on melee damage (1 CE).`, `Electric Energy: +${electricDice(actor)} de relámpago una vez por turno al dañar cuerpo a cuerpo (1 EM).`),
    discharge ? L("Lightning Discharge: positive charges last 1 minute; the bolt deals 1d12 per charge on its target.", "Lightning Discharge: las cargas positivas duran 1 minuto; el rayo hace 1d12 por carga a su objetivo.") : ""].filter(Boolean).join(" ");
  let form = "", now = release ? "" : status(esc(L("Electric Energy: once per turn, 1 CE.", "Electric Energy: una vez por turno, 1 EM.")), "", tips);
  if (release) {
    now = st.stage
      ? status(`<i class="fas fa-bolt-lightning" aria-hidden="true"></i> ${esc(L(`Stage ${st.stage}: ${st.left} round(s) to the next stage`, `Etapa ${st.stage}: ${st.left} ronda(s) para la siguiente`))}
          ${st.stage === 5 ? `· <strong>${esc(L(`death in ${st.left} round(s)`, `muerte en ${st.left} ronda(s)`))}</strong>` : `· ${esc(L(`death in ${st.toDeath} rounds if never deactivated`, `muerte en ${st.toDeath} rondas si no la desactivas`))}`}
          ${suppression ? `· ${esc(L("Suppression running", "Supresión en curso"))}` : ""}`, st.stage >= 4 ? "warn" : "gold")
      : status(esc(spent ? L("Release already used: the body cannot take it again.", "Release ya usado: el cuerpo no lo resiste otra vez.")
        : L("Release ready (8 CE, action).", "Release listo (8 EM, acción).")), "",
        L(`Stage 1, then one stage every 5 rounds; Expedite adds 1 round per 2 CE. ${tips}`, `Etapa 1 y luego una etapa cada 5 rondas; acelerar suma 1 ronda por cada 2 EM. ${tips}`));
    // Grounded Charge: each stage's deactivation uses the side effects of the stage below (Stage 1: none).
    const grounded = hasNamed(actor, /^Grounded Charge$/i);
    const backlash = (r) => {
      const b = grounded ? AMBER_STAGES[r.stage - 2] : r;
      return b ? L(`DC ${b.dc}: ${b.fail} exh. (${b.save} on success)`, `CD ${b.dc}: ${b.fail} agot. (${b.save} si salvas)`) : L("No side effects", "Sin secuelas");
    };
    const rows = AMBER_STAGES.map((r) => ({ on: r.stage === st.stage, num: [1, 2],
      cells: [String(r.stage), `+${r.ability}`, `+${r.speed}`, esc(L(...r.extra)), esc(L(...r.gain)), esc(backlash(r))] }));
    form = table(L("Release stages", "Etapas de Release"),
      [L("Stage", "Etapa"), L("Abil.", "Carac."), L("Speed", "Vel."), L("Extra", "Extra"), L("New", "Nuevo"), L("Deactivate (CON)", "Desactivar (CON)")], rows);
  }
  const ops = uses([
    useBtn(actor, PANEL, AMBER.bolt, "fa-bolt-lightning", L("Discharge bolt (action)", "Rayo de descarga (acción)")),
    !st.stage && !spent ? useBtn(actor, PANEL, AMBER.release, "fa-burst", L("Release · 8 CE", "Release · 8 EM")) : "",
    st.stage ? useBtn(actor, PANEL, AMBER.expedite, "fa-forward", L("Expedite · 2 CE per round", "Acelerar · 2 EM por ronda"), { disabled: !!suppression }) : "",
    st.stage >= 2 ? useBtn(actor, PANEL, AMBER.blast, "fa-volume-high", L("Loud Blast (action)", "Loud Blast (acción)")) : "",
    st.stage === 5 ? useBtn(actor, PANEL, AMBER.beam, "fa-sun", L("Cursed Beam · 6 CE", "Cursed Beam · 6 EM")) : "",
    st.stage ? useBtn(actor, PANEL, AMBER.deactivate[st.stage - 1], "fa-power-off", deactivateLabel(actor, st.stage)) : "",
    st.stage && !suppression ? useBtn(actor, PANEL, AMBER.suppression, "fa-hand", L("Suppression · 6 CE", "Supresión · 6 EM")) : ""
  ]);
  return head + charges + now + ops + form;
}

/* ------------------------------------------------------------------ Blood Manipulation */
const BLOOD = [
  { id: "pyzvctFBrnf7glUx", name: "Crimson Binding", cost: ["1 CE · 1 HP", "1 EM · 1 PG"], use: ["Action · 30 ft", "Acción · 30 pies"],
    effect: ["STR save or restrained (Large or smaller), repeats each turn", "Salvación de FUE o apresado (Grande o menor); repite cada turno"], quick: ["+1 DC", "+1 CD"] },
  { id: "LQwCsS5mLRIqnXs9", name: "Slicing Exorcism", cost: ["1 CE · 1 HP", "1 EM · 1 PG"], use: ["Action · 60 ft", "Acción · 60 pies"],
    effect: ["Ranged CE attack: 1d10 + CE mod necrotic", "Ataque de EM a distancia: 1d10 + mod. EM necrótico"], quick: ["+1 die", "+1 dado"],
    conv: ["CE mod even on a miss by 5 or less", "mod. EM aunque falle por 5 o menos"] },
  { id: "fGNq4PZAPtSUfT4N", name: "Blood Edge", cost: ["CE ≤ CE mod", "EM ≤ mod. EM"], use: ["Free · 1 minute", "Libre · 1 minuto"],
    effect: ["Magic melee weapon; +1 damage tier per 2 CE (d10 → d12 → 2d8)", "Arma cuerpo a cuerpo mágica; +1 grado de daño por cada 2 EM (d10 → d12 → 2d8)"], quick: ["—", "—"],
    conv: ["only the damage tier", "solo el grado de daño"] },
  { id: "F4wHJtXWhPY2U4aV", name: "Crimson Rain", cost: ["3 CE · 2 HP", "3 EM · 2 PG"], use: ["Action · 60 ft", "Acción · 60 pies"],
    effect: ["15-ft radius, DEX: 3d10 piercing (half)", "Radio de 15 pies, DES: 3d10 perforante (mitad)"], quick: ["+1 per die", "+1 por dado"],
    conv: ["prone on a failed save", "derribado al fallar"] },
  { id: "PmibjlGyLJHcNUUJ", name: "Blood Burst", cost: ["1 CE · 1 HP", "1 EM · 1 PG"], use: ["On a weapon hit, 1/turn", "Al impactar con arma, 1/turno"],
    effect: ["DEX save: 4d6 necrotic", "Salvación de DES: 4d6 necrótico"], quick: ["+1 die", "+1 dado"] },
  { id: "mTfa2oqNcRd1A2Rq", name: "Blood Meteorite", cost: ["1 CE · 3 HP", "1 EM · 3 PG"], use: ["Action · 30 ft", "Acción · 30 pies"],
    effect: ["Ranged CE attack: 4d4 + CE mod bludgeoning", "Ataque de EM a distancia: 4d4 + mod. EM contundente"], quick: ["+1 die", "+1 dado"] },
  { id: "r1ByqvEfwSQ6F5Cy", name: "Blood Geyser", cost: ["3 CE · 3 HP", "3 EM · 3 PG"], use: ["Action · 10 ft", "Acción · 10 pies"],
    effect: ["5-ft space: DEX 5d10 bludgeoning and launched 30 ft (half)", "Casilla de 5 pies: DES 5d10 contundente y lanzado 30 pies (mitad)"], quick: ["+1 per die", "+1 por dado"] }
];
/** Blood Techniques a character knows (3, 5 at 6th, 7 at 11th) from flags.jjk5e.bloodKnownV6. */
export function bloodKnown(actor) {
  const s = sheetStats(actor);
  const limit = 3 + 2 * Number(s.level >= 6) + 2 * Number(s.level >= 11);
  const ids = BLOOD.map((b) => b.id);
  const known = [...new Set(actor?.getFlag?.(ID, "bloodKnownV6") ?? [])].filter((id) => ids.includes(id)).slice(0, limit);
  return { limit, known: limit >= 7 ? ids : known, open: limit >= 7 ? 0 : Math.max(0, limit - known.length) };
}
const quickCE = (level) => (level >= 18 ? 3 : level >= 11 ? 2 : 1);
function bloodPanel(actor) {
  const s = sheetStats(actor), { limit, known, open } = bloodKnown(actor);
  const technique = itemNamed(actor, /^Blood Techniques$/i);
  const convergence = hasNamed(actor, /^Convergence$/i);
  const charged = Math.min(2, Math.max(0, Number(actor?.getFlag?.(ID, "convergence")?.n) || 0));
  const scale = liveEffect(actor, (e) => /^Flowing Red Scale$/i.test(String(e.name ?? "")));
  const lines = [strip([technique ? [L(`of ${limit} known`, `de ${limit} conocidas`), String(known.length)] : null,
    convergence ? ["Convergence", `${charged}/2`, charged ? "gold" : ""] : null,
    scale ? [L("active", "activo"), "Flowing Red Scale", "gold"] : null])];
  const hpRule = L("Every Blood Technique costs HP. Another source of blood (a Blood Bag, or creatures inside Bloodbath) can pay it instead.",
    "Cada técnica de sangre cuesta PG. Otra fuente de sangre (una bolsa, o las criaturas dentro de Bloodbath) puede pagarlo.");
  if (convergence && charged) lines.push(status(`<i class="fas fa-droplet" aria-hidden="true"></i> ${esc(L(`Convergence charged ×${charged}: next action technique +${s.prof * charged} dice, ${charged} die step(s) up, +${30 * charged} ft${charged > 1 ? ", advantage or disadvantage on the first save" : ""}.`,
      `Convergence cargada ×${charged}: la próxima técnica de una acción gana +${s.prof * charged} dados, ${charged} grado(s) de dado y +${30 * charged} pies${charged > 1 ? ", ventaja o desventaja en la primera salvación" : ""}.`))}`, "gold", hpRule));
  else lines.push(status(esc(L("Each technique costs HP.", "Cada técnica cuesta PG.")), "", hpRule + (convergence ? " " + L(
    `Convergence: charge with bonus action, reaction and movement, or pay up to ${quickCE(s.level)} extra CE (not both).`,
    `Convergence: carga con acción adicional, reacción y movimiento, o paga hasta ${quickCE(s.level)} EM extra (no ambas).`) : "")));
  // Buttons for what the character knows; the rest wait under "to learn" while choices are open.
  const hint = (b) => [L(...b.use), L(...b.effect), convergence && b.conv ? "Convergence: " + L(...b.conv) : "", convergence ? L("Extra CE: ", "EM extra: ") + L(...b.quick) : ""].filter(Boolean).join(" · ");
  const btn = (b) => useBtn(actor, PANEL, b.id, "fa-droplet", b.name, { hint: `${L(...b.cost)} · ${hint(b)}` });
  lines.push(uses([
    ...BLOOD.filter((b) => known.includes(b.id)).map(btn),
    convergence ? useBtn(actor, PANEL, "qNvp8X1IeGQJn56M", "fa-compress", L(`Charge Convergence (${charged}/2)`, `Cargar Convergence (${charged}/2)`), { disabled: charged >= 2 }) : "",
    !scale ? useBtn(actor, PANEL, "SBbp4UPlSVhFiioL", "fa-heart-pulse", "Flowing Red Scale", { hint: L("3 CE: double speed, +2 AC, advantage on DEX saves and STR checks, one extra limited action.", "3 EM: velocidad doble, +2 CA, ventaja en salvaciones de DES y pruebas de FUE, una acción limitada extra.") }) : "",
    useBtn(actor, PANEL, "wVNUhJj3IichuJs5", "fa-cube", L("Construct", "Constructo"), { hint: L(`Blood construct: HP = ${s.level} × CE spent.`, `Constructo de sangre: PG = ${s.level} × EM gastada.`) }),
    useBtn(actor, PANEL, "4LA53X4gsUOzmo1s", "fa-grip-lines", "Piercing Blood", { hint: L("8 CE, 5 HP: 10d8.", "8 EM, 5 PG: 10d8.") })
  ]));
  if (open > 0) {
    const toLearn = BLOOD.filter((b) => !known.includes(b.id)).map(btn).filter(Boolean);
    if (toLearn.length) lines.push(`<details class="jjk-tt-ref"><summary><span>${esc(L(`Learn a technique (${open} to choose)`, `Aprender una técnica (eliges ${open})`))}</span><span class="jjk-tt-count">${toLearn.length}</span></summary><div class="jjk-tt-uses">${toLearn.join("")}</div></details>`);
  }
  if (technique) {
    const rows = BLOOD.filter((b) => known.includes(b.id)).map((b) => ({ nw: [1], cells: [`<span data-tooltip="${esc(hint(b))}">${esc(b.name)}</span>`, esc(L(...b.cost)), esc(L(...b.effect))] }));
    if (rows.length) lines.push(table(L(`Your Blood Techniques: ${known.length} of ${limit}`, `Tus técnicas de sangre: ${known.length} de ${limit}`),
      [L("Technique", "Técnica"), L("Cost", "Coste"), L("Effect", "Efecto")], rows));
  }
  return lines.join("");
}

/* ------------------------------------------------------------------ Deadly Sentencing */
const TRIAL = { domain: "MGIi4U05pEvEsoP9", trial: "ZrZLCkaELzSTs9w3", evidence: "ntA78JqzibjeNcT8", sword: "OCfC7P1i2Ck5vbpK",
  summon: "JlbrFRiWuFCCoI5D", free: "7dh0pRNk1WUwM33y", enlarge: "i3XrSuMfGBZEYwb7", slam: "YcdY6qSwX3tuOvYg" };
const TIER_TEXT = {
  innocent: { roll: "1", name: ["Innocent", "Inocente"], trial: ["You fail unless they admit it", "Fallas salvo que lo admita"], sentence: ["—", "—"] },
  guilty: { roll: "2–9", name: ["Guilty", "Culpable"], trial: ["Normal roll", "Tirada normal"], sentence: ["Confiscation", "Confiscación"] },
  very: { roll: "10–14", name: ["Very guilty", "Muy culpable"], trial: ["Advantage", "Ventaja"], sentence: ["Confiscation", "Confiscación"] },
  severe: { roll: "15–19", name: ["Severely guilty", "Gravemente culpable"], trial: ["Normal roll", "Tirada normal"], sentence: ["Death Penalty", "Pena de muerte"] },
  unforgivable: { roll: "20", name: ["Unforgivably guilty", "Culpable sin perdón"], trial: ["Automatic win", "Éxito automático"], sentence: ["Death Penalty + Confiscation", "Pena de muerte + Confiscación"] }
};
/** Evidence dice the judge keeps the best of: 1, 2 with Better Evidence, 3 at 18th level. */
export function evidenceKeep(actor) {
  if (!hasNamed(actor, /^Better Evidence$/i)) return 1;
  return sheetStats(actor).level >= 18 ? 3 : 2;
}
/** Chance of each evidence tier when the best of `keep` d20 counts (pure, tested). */
export function evidenceOdds(keep = 1) {
  const k = Math.max(1, Math.min(3, Math.floor(Number(keep) || 1)));
  const at = (n) => (n ** k - (n - 1) ** k) / 20 ** k;
  let low = 1;
  return TRIAL_TIERS.map((tier) => {
    const high = Math.min(20, tier.max);
    let chance = 0;
    for (let n = low; n <= high; n++) chance += at(n);
    low = high + 1;
    return { key: tier.key, chance };
  });
}
const GAVEL = [["opYdHRz0jtOq1m0z", ["Light hammer", "Martillo ligero"], "1d4", "1d6", "hammer"], ["ucdauH38da5JjYYJ", ["Maul", "Mazo"], "2d6", "2d8", "maul"],
  ["WIxxgdPXb65MOYzR", ["Pole hammer (reach)", "Martillo de asta (alcance)"], "1d10", "1d12", "pole"]];
const twice = (dice) => dice.replace(/^(\d+)/, (n) => String(2 * Number(n)));
function trialPanel(actor) {
  const keep = evidenceKeep(actor);
  const domain = actor?.items?.find?.((i) => i.flags?.[ID]?.technique === "Deadly Sentencing" && i.flags?.[ID]?.domainActivity);
  const free = usesLeft(domain);
  const gavelItem = itemNamed(actor, /^Judge.s Gavel$/i);
  const improved = hasNamed(actor, /^Gavel Improvements$/i);
  const enlarged = !!liveEffect(actor, (e) => e.name === "Enlarged Gavel");
  const freeSummon = usesLeft(gavelItem);
  // 3.68: the gavel in the hand has one form at a time (jjk5e-conjured.mjs), and the table and the buttons say which.
  const held = actor?.items?.find?.((i) => i.flags?.[ID]?.conjuredAs === "Judge’s Gavel") ?? null, shape = String(held?.flags?.[ID]?.conjuredKey ?? "").split("|")[0];
  const lines = [strip([domain ? [L("free domain", "dominio gratis"), String(free ?? 0), free ? "gold" : ""] : null,
    domain ? [L("evidence dice", "dados de pruebas"), keep > 1 ? L(`best of ${keep}`, `mejor de ${keep}`) : "1d20"] : null,
    held ? [L("in your hand", "en la mano"), held.name.replace(/^.*?: /, ""), "gold"] : null,
    enlarged ? [L("gavel", "mazo"), L("enlarged", "agrandado"), "gold"] : null])];
  const refs = [];
  const confiscation = L("Confiscation: magic items first, then the innate technique, then CE. Death Penalty: the Executioner's Sword kills the accused on a hit. Either one spares you Technique Burnout.",
    "Confiscación: primero los objetos mágicos, luego la técnica innata y si no la EM. Pena de muerte: la Espada del Verdugo mata al acusado al impactar. Cualquiera de las dos te libra del Technique Burnout.");
  if (domain) {
    lines.push(status(`<i class="fas fa-scale-balanced" aria-hidden="true"></i> ${esc(free
      ? L(`Domain: ${free} free expansion(s) left this long rest.`, `Dominio: te quedan ${free} expansión(es) gratis este descanso largo.`)
      : L("Domain: no free expansion left; it costs 20 CE.", "Dominio: sin expansiones gratis; cuesta 20 EM."))}`, free ? "gold" : "",
      L("No one can take offensive actions inside. Target one defendant, then start the trial. ", "Dentro nadie puede atacar. Marca a un solo acusado y empieza el juicio. ") + confiscation));
    const odds = evidenceOdds(keep);
    refs.push(table(L(`Evidence: d20${keep > 1 ? `, best of ${keep}` : ""} · then contested Persuasion`, `Pruebas: d20${keep > 1 ? `, la mejor de ${keep}` : ""} · luego Persuasión enfrentada`),
      [L("Roll", "Tirada"), L("Verdict", "Veredicto"), L("Your Persuasion", "Tu Persuasión"), L("Sentence (1 minute)", "Condena (1 minuto)"), L("Chance", "Prob.")],
      odds.map((o) => { const t = TIER_TEXT[o.key]; return { num: [4], cells: [t.roll, esc(L(...t.name)), esc(L(...t.trial)), esc(L(...t.sentence)), pct(o.chance)] }; })));
  }
  if (gavelItem) {
    lines.push(status(esc(freeSummon ? L("Judge's Gavel: free summon available (1 per long rest).", "Mazo del Juez: invocación gratis disponible (1 por descanso largo).")
      : improved ? L("Judge's Gavel: re-summon as a free action (1 CE).", "Mazo del Juez: reinvócalo como acción libre (1 EM).") : L("Judge's Gavel: re-summon for 1 CE (action).", "Mazo del Juez: reinvócalo por 1 EM (acción)."))));

    const head = [L("Form", "Forma"), L("Damage", "Daño")];
    if (improved) head.push(L("Enlarged", "Agrandado"), L("Slam (DEX, 10-ft square)", "Golpe (DES, cuadrado de 10 pies)"));
    refs.push(table(L(enlarged ? "Gavel forms · enlarged (1 minute)" : "Gavel forms", enlarged ? "Formas del mazo · agrandado (1 minuto)" : "Formas del mazo"), head,
      GAVEL.map(([, name, base, big, form]) => ({ on: held ? form === shape : enlarged, cells: [esc(L(...name)), base, ...(improved ? [big, twice(big)] : [])] }))));
  }
  lines.push(uses([
    domain ? useBtn(actor, PANEL, TRIAL.domain, "fa-landmark", free ? L(`Expand domain · free (${free})`, `Expandir dominio · gratis (${free})`) : L("Expand domain · 20 CE", "Expandir dominio · 20 EM")) : "",
    useBtn(actor, PANEL, TRIAL.trial, "fa-gavel", L("Trial (one target)", "Juicio (un objetivo)")),
    useBtn(actor, PANEL, TRIAL.evidence, "fa-magnifying-glass", L("Evidence only", "Solo pruebas")),
    useBtn(actor, PANEL, TRIAL.sword, "fa-skull", L("Executioner's Sword", "Espada del Verdugo")),
    freeSummon ? useBtn(actor, PANEL, TRIAL.free, "fa-hand-sparkles", L("Summon gavel · free", "Invocar mazo · gratis")) : useBtn(actor, PANEL, TRIAL.summon, "fa-hand-sparkles", L("Summon gavel · 1 CE", "Invocar mazo · 1 EM")),
    ...GAVEL.filter((row) => !held || row[4] === shape).map(([id, name, base, big]) => useBtn(actor, PANEL, id, "fa-hammer", `${L(...name)} · ${enlarged ? big : base}`)),
    held ? useBtn(actor, PANEL, "GavelChangeForm1", "fa-shapes", L("Change its form", "Cambiar su forma")) : "",
    improved && !enlarged ? useBtn(actor, PANEL, TRIAL.enlarge, "fa-up-right-and-down-left-from-center", L("Enlarge gavel · 2 CE", "Agrandar mazo · 2 EM")) : "",
    improved ? useBtn(actor, PANEL, TRIAL.slam, "fa-arrows-down-to-line", L("Slam (action)", "Golpe en área (acción)"), { disabled: !enlarged }) : ""
  ]));
  return lines.join("") + refs.join("");
}

/* ------------------------------------------------------------------ Lookup tables (2.86): the manual's tables, worked out for the sheet */
const SIZES = [["Tiny", "Diminuto"], ["Small", "Pequeño"], ["Medium", "Mediano"], ["Large", "Grande"], ["Huge", "Enorme"], ["Gargantuan", "Gargantuesco"]];
const sizeRows = (values) => values.map((v, i) => ({ cells: [esc(L(...SIZES[i])), esc(v)] }));

function explosiveFleshPanel(actor) {
  const s = sheetStats(actor), con = Math.max(1, s.con), x = Math.max(1, s.ceMod);
  const rows = [
    [["Tiny (tooth, finger, hair)", "Diminuta (diente, dedo, pelo)"], `1 · ${con}`, ["Free · 120 ft", "Libre · 120 pies"], ["5 ft", "5 pies"], `${x}d6`, ["—", "—"]],
    [["Small (ear, nose)", "Pequeña (oreja, nariz)"], `2 · ${con * Math.floor(s.level / 2)}`, ["Bonus · 100 ft", "Adicional · 100 pies"], ["10 ft", "10 pies"], `${x}d8`, ["prone", "derribado"]],
    [["Medium (hand, foot)", "Mediana (mano, pie)"], `4 · ${con * s.level}`, ["Action · 80 ft", "Acción · 80 pies"], ["15 ft", "15 pies"], `${x}d10`, ["prone", "derribado"]],
    [["Large (arm, leg)", "Grande (brazo, pierna)"], `6 · ${con * s.level}`, ["Full turn · 60 ft", "Turno completo · 60 pies"], ["20 ft", "20 pies"], `${x}d12`, ["prone", "derribado"]]
  ].map(([part, cost, use, area, dmg, extra]) => ({ cells: [esc(L(...part)), cost, esc(L(...use)), esc(L(...area)), `${dmg} ${esc(L("force", "fuerza"))}`, esc(L(...extra))] }));
  return table(L("Self-Destruction: DEX save for half · double damage to objects", "Self-Destruction: salvación de DES para la mitad · doble daño a objetos"),
    [L("Body part", "Parte"), L("CE · HP", "EM · PG"), L("Throw", "Lanzar"), L("Radius", "Radio"), L("Damage", "Daño"), L("Fail", "Al fallar")], rows)
    + `<p class="hint">${esc(L("The part is removed after the blast. X is your CE modifier; CON counts as at least 1.", "La parte queda arrancada tras la explosión. X es tu modificador de EM; CON cuenta como mínimo 1."))}</p>`;
}
function strawDollPanel(actor) {
  const s = sheetStats(actor);
  const rows = [
    [["> 10 % of its HP: blood or hair", "> 10 % de sus PG: sangre o pelo"], ["Disadvantage on attacks until the end of its next turn", "Desventaja en ataques hasta el final de su siguiente turno"], `${s.prof}d6`],
    [["> 25 %: teeth, skin, bones", "> 25 %: dientes, piel, huesos"], ["Loses its reactions until the end of its next turn", "Pierde sus reacciones hasta el final de su siguiente turno"], `${s.ceMod + s.prof}d8`],
    [["> 50 %: limbs", "> 50 %: extremidades"], ["CON save or stunned for 1 minute (repeats at end of turn)", "Salvación de CON o aturdido 1 minuto (repite al final del turno)"], `${2 * s.ceMod + s.prof}d10`]
  ].map(([need, effect, dice]) => ({ cells: [esc(L(...need)), esc(L(...effect)), dice] }));
  return table(L("Resonance: the body part you hold decides the effect", "Resonance: la parte del cuerpo que tienes decide el efecto"),
    [L("Damage dealt before", "Daño hecho antes"), L("Effect", "Efecto"), L("Damage", "Daño")], rows)
    + `<p class="hint">${esc(L("Reaction within 5 ft of a creature that just took slashing or piercing damage: Sleight of Hand against its AC takes the piece. Mixing it into the doll costs 3 CE; then an action hurts it from up to 200 ft.",
      "Reacción a 5 pies de una criatura que acaba de recibir daño cortante o perforante: Juego de Manos contra su CA te da la pieza. Mezclarla en el muñeco cuesta 3 EM; luego una acción la daña hasta a 200 pies."))}</p>`;
}
const CORRUPTION = [[10, ["−1 AC", "−1 CA"]], [20, ["−1 to saves", "−1 a salvaciones"]], [25, ["Paranoia: d10 each turn, 1–2 attacks the closest creature", "Paranoia: d10 cada turno, con 1–2 ataca a la criatura más cercana"]],
  [30, ["−4 passive Perception", "−4 a Percepción pasiva"]], [40, ["−2 AC and saves", "−2 a CA y salvaciones"]], [50, ["Paranoia on a d6; cannot keep concentration", "Paranoia con d6; no puede mantener concentración"]],
  [60, ["Disadvantage on skill checks", "Desventaja en pruebas de habilidad"]], [70, ["Charmed by you", "Hechizado por ti"]], [75, ["Paranoia on a d4", "Paranoia con d4"]],
  [80, ["−4 AC and saves", "−4 a CA y salvaciones"]], [90, ["WIS save each turn or moves in a random direction", "Salvación de SAB cada turno o se mueve en dirección aleatoria"]], [100, ["Cannot talk, only scream; paranoia every turn", "No puede hablar, solo gritar; paranoia cada turno"]]];
function facelessPanel(actor) {
  const s = sheetStats(actor), cap = s.level >= 18 ? 100 : s.level >= 11 ? 75 : s.level >= 6 ? 50 : 25;
  return status(esc(L(`Your cap: ${cap} %.`, `Tu límite: ${cap} %.`)), "", L(`Madness Inducement (3 CE, 1 minute): +5 % Mental Corruption to each creature that ends its turn within 60 ft and sees you. Your cap: ${cap} %.`,
    `Madness Inducement (3 EM, 1 minuto): +5 % de Corrupción Mental a cada criatura que termine su turno a 60 pies y te vea. Tu límite: ${cap} %.`))
    + table(L("Mental Corruption (effects add up)", "Corrupción Mental (los efectos se suman)"), [L("Rate", "Nivel"), L("Effect", "Efecto")],
      CORRUPTION.map(([n, text]) => ({ off: n > cap, cells: [`${n} %`, esc(L(...text))] })))
    + `<p class="hint">${esc(L("Out of your sight a creature makes a WIS save each turn to lose 5 %; above 25 % it cannot drop below 25 % until a long rest save.",
      "Sin verte, la criatura hace una salvación de SAB cada turno para bajar un 5 %; por encima del 25 % no baja de 25 % hasta la salvación del descanso largo."))}</p>`;
}
const FORESIGHT = [["Its attacks against you have disadvantage", "Sus ataques contra ti tienen desventaja"], ["Advantage on saves against it", "Ventaja en salvaciones contra ella"],
  ["Advantage on attacks against it", "Ventaja en ataques contra ella"], ["The DM tells you its next actions at the start of its turn", "El DJ te dice sus próximas acciones al empezar su turno"],
  ["… at the end of your turn", "… al final de tu turno"], ["… at the start of your turn", "… al empezar tu turno"]];
function warstaffPanel(actor) {
  const s = sheetStats(actor);
  return status(esc(L(`Foresight up to ${s.prof} s, on up to ${s.ceMod} creatures.`, `Previsión hasta ${s.prof} s, en hasta ${s.ceMod} criaturas.`)), "",
    L(`Each hit with G Warstaff adds 1 second of foresight on that creature (up to ${s.prof} s, on up to ${s.ceMod} creatures). Bonus action or reaction, 1 CE: view it again.`,
    `Cada impacto con G Warstaff suma 1 segundo de previsión sobre esa criatura (hasta ${s.prof} s, en hasta ${s.ceMod} criaturas). Acción adicional o reacción, 1 EM: vuelve a mirar.`))
    + table(L("Foresight until the start of your next turn (earlier seconds included)", "Previsión hasta el inicio de tu próximo turno (incluye los segundos anteriores)"),
      [L("Seconds", "Segundos"), L("Foresight", "Previsión")], FORESIGHT.map((t, i) => ({ off: i + 1 > s.prof, cells: [String(i + 1), esc(L(...t))] })));
}
const FATES = [["Bonds", 1, false, ["+2 AC to both", "+2 a la CA de ambos"]], ["Promised Time?", 1, false, ["Both have advantage or disadvantage on attacks against each other", "Ambos tienen ventaja o desventaja en ataques entre sí"]],
  ["Mirrored", 1, false, ["A 20 or 1 on one's turn makes the other's next roll the opposite", "Un 20 o un 1 en el turno de uno hace la próxima tirada del otro la opuesta"]],
  ["Magnetic", 1, true, ["Pulled 10 ft closer each turn within 30 ft; at 5 ft tangled and prone (STR save)", "Se acercan 10 pies cada turno a 30 pies; a 5 pies quedan enredados y derribados (salvación de FUE)"]],
  ["Shared Strengths", 6, false, ["Both share one resistance, immunity, vulnerability or condition immunity", "Comparten una resistencia, inmunidad, vulnerabilidad o inmunidad a estado"]],
  ["Linked Suffering", 6, true, ["Damage to one is split half and half", "El daño a uno se reparte a medias"]],
  ["Destined Death", 11, true, ["Both have advantage or disadvantage on saves against each other", "Ambos tienen ventaja o desventaja en salvaciones entre sí"]]];
function fatePanel(actor) {
  const s = sheetStats(actor), many = !!actor?.items?.some?.((i) => String(i.flags?.jjk5e?.originalName ?? i.name) === "Web of Fate");
  const ends = many ? [`up to ${1 + s.prof} creatures`, `a hasta ${1 + s.prof} criaturas`] : ["two creatures", "a dos criaturas"];
  return status(esc(L(`Up to ${s.prof} Fates per binding.`, `Hasta ${s.prof} destinos por unión.`)), "",
    L(`Fate Manipulation (action, 2 CE, 1 minute): target and bind ${ends[0]} within 30 ft. One Fate, +1 per 2 extra CE, up to ${s.prof}.`,
    `Fate Manipulation (acción, 2 EM, 1 minuto): marca y ata ${ends[1]} a 30 pies. Un Destino, +1 por cada 2 EM extra, hasta ${s.prof}.`))
    + table(L("Fates (while both stay within 30 ft)", "Destinos (mientras sigan a 30 pies)"), [L("Fate", "Destino"), L("Effect", "Efecto"), L("Needs", "Requiere")],
      FATES.map(([name, lvl, touch, text]) => ({ off: s.level < lvl, cells: [esc(name), esc(L(...text)), esc([lvl > 1 ? L(`level ${lvl}`, `nivel ${lvl}`) : "", touch ? L("touch", "toque") : ""].filter(Boolean).join(", ") || "—")] })));
}
const costPanel = (caption, head, rows, note = "") => () => table(L(...caption), head.map((h) => L(...h)), rows()) + (note ? `<p class="hint">${esc(L(...note))}</p>` : "");
const SIZE_HEAD = [["Size", "Tamaño"], ["CE", "EM"]];
const contractualPanel = costPanel(["Recreation: CE by size (action, from a receipt, within 100 ft)", "Recreation: EM según tamaño (acción, desde un recibo, a 100 pies)"], SIZE_HEAD,
  () => sizeRows(["2", "4", "6", "8", "10", "20"]), ["The receipt turns to ash; wet receipts cannot be used.", "El recibo se vuelve ceniza; los recibos mojados no sirven."]);
const mirageObjectPanel = costPanel(["Object Distortion: CE by object size (+3 CE to make it invisible)", "Object Distortion: EM según tamaño del objeto (+3 EM para hacerlo invisible)"], SIZE_HEAD,
  () => sizeRows(["1", "2", "3", "4", "6", "10"]), ["A creature can see through it with INT (Investigation) against your CE DC.", "Una criatura lo descubre con INT (Investigación) contra tu CD de EM."]);
function lovePanel(actor) {
  return table(L("Attraction damage by size (star order: Imai → Acrux → Mimosa → Ginan → Gacrux)", "Daño de atracción según tamaño (orden: Imai → Acrux → Mimosa → Ginan → Gacrux)"),
    [L("Size", "Tamaño"), L("Damage dice", "Dados de daño")], sizeRows(["1d4", "d6", "d8", "d10", "d12", "2d12"]))
    + `<p class="hint">${esc(L("A marked creature that does not move straight to its next star is restrained until its next turn and pulled with every creature or object of the same star.",
      "Una criatura marcada que no va directa a su siguiente estrella queda apresada hasta su próximo turno y es atraída junto con todo lo marcado con la misma estrella."))}</p>`;
}
const toolPanel = costPanel(["Reaction: an imbued tool protects you (its own bonuses included)", "Reacción: una herramienta imbuida te protege (incluye sus bonificadores)"],
  [["Size", "Tamaño"], ["AC", "CA"], ["Reduction", "Reducción"]], () => [["+1", "1d4"], ["+2", "2d4"], ["+3", "2d6"], ["+4", "2d8"], ["+5", "2d10"]].map(([ac, red], i) => ({ cells: [esc(L(...SIZES[i])), ac, red] })),
  ["+1 to attack and damage with an imbued tool for each CE spent.", "+1 al ataque y al daño con una herramienta imbuida por cada EM gastada."]);
const darkClawPanel = costPanel(["Zenith Claw (11th, action): CE to crush a cursed tool", "Zenith Claw (nivel 11, acción): EM para aplastar una herramienta maldita"],
  [["Grade", "Grado"], ["CE", "EM"]], () => [["4th grade", "Grado 4", "3"], ["3rd grade", "Grado 3", "4"], ["2nd grade", "Grado 2", "6"], ["1st grade", "Grado 1", "10"]].map(([en, es, ce]) => ({ cells: [esc(L(en, es)), ce] })),
  ["One Zenith option at a time; swap it on a short or long rest.", "Una opción Zenith a la vez; se cambia en un descanso corto o largo."]);
const spiritPanel = costPanel(["Uzumaki: CE to extract one action from a consumed spirit (single use)", "Uzumaki: EM para extraer una acción de un espíritu consumido (un solo uso)"],
  [["Action", "Acción"], ["CE", "EM"]], () => [["Bonus action", "Acción adicional", "3"], ["Action", "Acción", "4"], ["Reaction", "Reacción", "5"], ["Legendary action", "Acción legendaria", "10"]].map(([en, es, ce]) => ({ cells: [esc(L(en, es)), ce] })),
  ["Each spirit beyond 2 adds 5 ft of area and 1d12 damage.", "Cada espíritu más allá de 2 suma 5 pies de área y 1d12 de daño."]);
function tidesPanel(actor) {
  const s = sheetStats(actor);
  const domain = actor?.items?.find?.((i) => i.flags?.[ID]?.technique === "Disaster Tides" && i.flags?.[ID]?.domainActivity);
  const free = usesLeft(domain);
  return (domain ? status(esc(free ? L(`Horizon of Captivating Skhanda: ${free} free expansion(s) left (2 per long rest).`, `Horizon of Captivating Skhanda: te quedan ${free} expansión(es) gratis (2 por descanso largo).`)
    : L("Horizon of Captivating Skhanda: no free expansion left; it costs 20 CE.", "Horizon of Captivating Skhanda: sin expansiones gratis; cuesta 20 EM.")), free ? "gold" : "")
    + uses([useBtn(actor, PANEL, domain.flags[ID].domainActivity, "fa-water", free ? L(`Expand domain · free (${free})`, `Expandir dominio · gratis (${free})`) : L("Expand domain · 20 CE", "Expandir dominio · 20 EM"))]) : "")
    + table(L(`Death Swarm (in the domain, action): up to ${s.ceMod} sea shikigami, each makes one sure hit`, `Death Swarm (en el dominio, acción): hasta ${s.ceMod} shikigami marinos, cada uno da un golpe seguro`),
      [L("Shikigami", "Shikigami"), L("CE", "EM")], [["Giant Sea Eel", 1], ["Swarm of Piranhas", 2], ["River Serpent", 4], ["Killer Whale", 6], ["Sperm Whale", 12]].map(([n, c]) => ({ cells: [esc(n), String(c)] })));
}
const SHADOW_ROWS = [["Divine Dogs", "1", ["Pack Tactics", "Tácticas de manada"], "mcfefVYZhnhS45Sw"], ["Gama", "1", ["Standing Leap", "Salto sin carrerilla"], "CgMIB2UA7oyD1B7b"], ["Nue", "2", ["60 ft fly", "Vuelo 60 pies"], "WiGe14HGuDNFK3oT"],
  ["Great Serpent", "4", ["+15 HP, Constrict", "+15 PG, Constreñir"], "EYNXif8dlmqnAGSU"], ["Rabbit Escape", "6", ["—", "—"], "y1WkAUYBMEjnrzyj"], ["Mourn Tiger", "7", ["Mourning Roar", "Rugido de luto"], "mZEglaN8EEboJKdr"],
  ["Max Elephant", "8", ["+50 HP", "+50 PG"], "SuazGsEn6RwAuSlo"], ["Round Deer", "9", ["Antler attack", "Ataque de astas"], "ZOCLEJjcHkbpPPJH"], ["Piercing Ox", "10", ["Unrelenting Charge", "Carga implacable"], "IRTS95BmUOD4S1x2"],
  ["Divine General Mahoraga", "20", ["—", "—"], "EEmAyNxjNLkLCRhI"]];
const SHADOW_STATE = { untamed: ["Untamed", "Sin domar"], tamed: ["Ready", "Disponible"], out: ["Out", "Fuera"], lost: ["Dead", "Muerto"], recalled: ["Until a long rest", "Hasta el descanso largo"], locked: ["Dispelled", "Disipado"] };
/** Where each shikigami is now: the roster of the sheet, the summons on the map, the dead, the recalled and the dispelled. Pure. */
export function shadowStates({ list = {}, fallen = [], recalled = [], locks = [], out = [], now = 0 }) {
  const has = (names, name) => names.some((n) => String(n).toLowerCase().replace("mourning tiger", "mourn tiger").replace(/^mahoraga/, "divine general mahoraga") === name.toLowerCase());
  return Object.fromEntries(SHADOW_ROWS.map(([name, , , id]) => {
    const here = out.filter((e) => e.activityId === id || (id === "mcfefVYZhnhS45Sw" && e.activityId === "ajQ0RdpMMz5EBr4j")), lock = locks.find((l) => l.activity === id && Number(l.until) > now);
    const state = has(fallen, name) || list[name] === "lost" ? "lost" : here.length ? "out" : has(recalled, name) ? "recalled" : lock ? "locked" : name === "Divine Dogs" || ["tamed", "out"].includes(list[name]) ? "tamed" : "untamed";
    return [name, { state, out: here, rounds: lock ? Math.ceil((Number(lock.until) - now) / 6) : 0 }];
  }));
}
function tenShadowsPanel(actor) {
  const f = actor?.flags?.[ID] ?? {}, registry = Object.values(f.summonRegistry?.entries ?? {}).filter((e) => e.state === "active"), def = { id: "shadows" };
  const states = shadowStates({ list: f.techTrackers?.shadows?.list, fallen: f.fallenShikigami, recalled: f.recalledShikigami, locks: f.dispelledSummons, out: registry, now: Number(globalThis.game?.time?.worldTime) || 0 });
  const hp = (e) => { let a = null; try { a = globalThis.fromUuidSync?.(e.tokenUuid)?.actor; } catch { /* the token is on another scene or gone */ } const v = a?.system?.attributes?.hp; return v ? `${v.value}/${v.effectiveMax ?? v.max}` : ""; };
  const text = (s) => `${esc(L(...SHADOW_STATE[s.state]))}${s.out.length && s.state === "out" ? ` ${esc(s.out.map(hp).filter(Boolean).join(" · "))}` : s.rounds && s.state === "locked" ? ` (${s.rounds})` : ""}`;
  const button = (id, off) => (id ? useBtn(actor, def, id, "fa-ghost", L("Summon", "Invocar"), { disabled: off }) : "");
  const rows = SHADOW_ROWS.map(([name, ce, alt, id]) => { const s = states[name], idle = !["tamed", "out"].includes(s.state) || (s.state === "out" && name !== "Divine Dogs"); return { on: s.state === "out", off: idle && s.state !== "out", nw: [1], cells: [esc(name), name === "Divine Dogs" ? esc(L("1 / dog", "1 / perro")) : ce, text(s), esc(L(...alt)), button(id, idle)] }; });
  for (const item of actor?.items ?? []) for (const [id, ce] of Object.entries(item.flags?.[ID]?.totalityMade ? item.flags[ID].ceCosts ?? {} : {})) {
    const here = registry.filter((e) => e.activityId === id);
    rows.push({ on: !!here.length, cells: [esc(item.name), String(ce), text({ state: here.length ? "out" : "tamed", out: here, rounds: 0 }), "—", button(id, !!here.length)] });
  }
  const body = [...(actor?.effects ?? [])].find((e) => !e.disabled && e.flags?.[ID]?.embodied), stored = [...(actor?.items ?? [])].filter((i) => i.system?.container === "JjkShadowStorage").length;
  return strip([[L("out at once", "a la vez"), `${registry.filter((e) => e.technique === "Ten Shadows" && !e.gardenCopy).length} / ${Math.ceil(sheetStats(actor).level / 2)}`], stored ? [L("stored in your shadow", "en tu sombra"), String(stored)] : null, body ? [L("embodied", "encarnado"), body.name.replace(/^[^:]+:\s*/, "")] : null])
    + table(L("Shikigami: state and CE to summon", "Shikigami: estado y EM para invocar"), [L("Shikigami", "Shikigami"), L("CE", "EM"), L("State", "Estado"), L("Gives when fused", "Aporta al fusionarse"), L("Action", "Acción")], rows)
    // The GM corrects the roster, calls off rituals and removes a Totality from here.
    + (globalThis.game?.user?.isGM ? uses([`<button type="button" class="jjk-tt-use" data-action="techTracker" data-tracker="shadows" data-op="manage"><i class="fas fa-scroll" aria-hidden="true"></i> ${esc(L("Manage the roster (GM)", "Gestionar la lista (DJ)"))}</button>`]) : "");
}
const IDLE_ALTER = [["Sword Arms", 2, ["Unarmed strikes slash; light, finesse, martial", "Golpes sin armas cortantes; ligeros, sutiles, marciales"], ["No Spike Hands or Wings", "Sin Spike Hands ni Wings"]],
  ["Spike Hands", 2, ["Unarmed strikes pierce, + proficiency damage", "Golpes sin armas perforantes, + competencia al daño"], ["No Sword Arms or Wings", "Sin Sword Arms ni Wings"]],
  ["Arm Shields", 2, ["+2 AC", "+2 CA"], ["No Wings", "Sin Wings"]], ["Long Arms", 2, ["+10 ft melee reach", "+10 pies de alcance"], ["No Wings", "Sin Wings"]],
  ["Horse Hooves", 3, ["+10 ft speed, Dash as a bonus action", "+10 pies de velocidad, Correr como acción adicional"], ["—", "—"]],
  ["Spiked Skin", 2, ["Reaction to a melee attack: piercing = 4 × proficiency", "Reacción a un ataque cuerpo a cuerpo: perforante = 4 × competencia"], ["—", "—"]],
  ["Wings", 4, ["60 ft fly; +2 AC while 15 ft away", "Vuelo 60 pies; +2 CA a 15 pies o más"], ["No Spike Hands, Sword Arms, Arm Shields or Long Arms", "Sin Spike Hands, Sword Arms, Arm Shields ni Long Arms"]]];
function idlePanel(actor) {
  const s = sheetStats(actor);
  const active = new Set([...(actor?.effects ?? [])].filter(activeEffect).map((e) => String(e.name ?? "")));
  return table(L("Self-transfiguration alterations", "Alteraciones de autotransfiguración"), [L("Alteration", "Alteración"), L("CE", "EM"), L("Effect", "Efecto"), L("Cannot combine", "No combina")],
    IDLE_ALTER.map(([n, ce, text, no]) => ({ on: active.has(n), cells: [esc(n), String(ce), esc(L(...text).replace("4 × proficiency", `${4 * s.prof}`).replace("4 × competencia", `${4 * s.prof}`)), esc(L(...no))] })));
}
const miraclePanel = costPanel(["Miracles: what grants one (you or an ally you can see)", "Milagros: qué da uno (tú o un aliado que veas)"], [["Miracle", "Milagro"], ["Trigger", "Cuándo"]],
  () => [["Lucky!", ["Rolls the maximum on a roll", "Saca el máximo en una tirada"]], ["Equal Numbers!", ["Rolls the same number twice in a row", "Saca el mismo número dos veces seguidas"]],
    ["Treasure!", ["Finds an item worth $1,000 or more", "Encuentra un objeto de $1.000 o más"]], ["Overcoming Hardship", ["Succeeds on a roll made with disadvantage", "Tiene éxito en una tirada con desventaja"]]]
    .map(([n, t]) => ({ cells: [esc(n), esc(L(...t))] })));

/* ------------------------------------------------------------------ Quick guide: every technique */
const ACTIVATION = { action: ["Action", "Acción"], bonus: ["Bonus", "Adicional"], reaction: ["Reaction", "Reacción"], special: ["Special", "Especial"],
  minute: ["Minutes", "Minutos"], hour: ["Hours", "Horas"], legendary: ["Legendary", "Legendaria"], none: ["Free", "Libre"] };
/** The actor's innate technique: its own flag, else the technique of its first technique item. */
export function mainTechnique(actor) {
  return actor?.getFlag?.(ID, "technique") ?? actor?.items?.find?.((i) => i.flags?.[ID]?.technique && !i.flags[ID].reversal)?.flags?.[ID]?.technique ?? null;
}
/** Every activity of the technique, grouped by feature in level order, with its action and CE cost. */
export function techniqueGuide(actor, selectedItem = null, activityIds = null) {
  const technique = selectedItem?.flags?.[ID]?.copied ? selectedItem.flags[ID].technique : mainTechnique(actor);
  if (!technique) return "";
  const items = (selectedItem ? [selectedItem] : [...(actor.items ?? [])]).filter((i) => i.flags?.[ID]?.technique === technique && i.system?.activities?.size)
    .sort((a, b) => (Number(!!a.flags[ID].reversal) - Number(!!b.flags[ID].reversal)) || ((Number(a.flags[ID].level) || 99) - (Number(b.flags[ID].level) || 99)));
  if (!items.length) return "";
  const rows = items.map((item) => {
    const f = item.flags[ID];
    const acts = [...item.system.activities.values()].filter(a => !activityIds || activityIds.has(a.id)).sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0));
    if (!acts.length) return "";
    const list = acts.map((a) => {
      const ce = Number(f.ceCosts?.[a.id]) || 0;
      const cost = ce ? `${ce}${!f.copied && f.ceSteps?.[a.id] ? "+" : ""} ${L("CE", "EM")}` : "";
      const when = ACTIVATION[a.activation?.type] ? L(...ACTIVATION[a.activation.type]) : "";
      const auto = guideAuto(a.name);
      const shown = a.name ? L(a.name, activityNameEs(a.name)) : item.name;
      const tag = [a.activation?.type === "special" ? "" : when, cost].filter(Boolean).join(" · ") || (auto ? L("Automatic", "Automático") : "");
      return `<li><button type="button" class="jjk-tt-guide-use${auto ? " is-auto" : ""}" data-item-id="${esc(item.id)}" data-activation="${esc(a.activation?.type ?? "")}" data-when="${esc(when)}"${cost ? ` data-ce="${esc(cost)}"` : ""}${auto ? ` data-auto="1"` : ""} data-action="techTracker" data-tracker="guide" data-op="use" data-arg="${esc(a.id)}"
        ${actor.isOwner ? "" : "disabled"} title="${esc(shown)}"><span data-en="${esc(a.name || item.name)}">${esc(guideName(shown, !!cost))}</span><span class="jjk-tt-sub">${esc(tag)}</span></button></li>`;
    }).join("");
    const lvl = f.reversal ? L("Reversal", "Inversión") : f.level ? L(`Level ${f.level}`, `Nivel ${f.level}`) : "";
    return `<li class="jjk-tt-guide-item"><strong>${esc(item.name)}</strong>${lvl ? ` <span class="jjk-tt-sub">${esc(lvl)}</span>` : ""}<ul>${list}</ul></li>`;
  }).join("");
  return rows ? `<ul class="jjk-tt-guide">${rows}</ul>` : "";
}

function liveTechnique(actor) {
  const tech = mainTechnique(actor);
  const items = [...(actor.items ?? [])].filter(i => i.flags?.[ID]?.technique === tech);
  const effects = [...(actor.effects ?? [])].filter(e => activeEffect(e) &&
    (e.flags?.[ID]?.technique === tech || items.some(i => i.uuid && (e.origin === i.uuid || e.origin?.startsWith(i.uuid+".")))));
  const lines = effects.map(e => [e.name,e.duration?.label].filter(Boolean).join(" · "));
  for (const i of items) {
    const uses = i.system?.uses;
    if (Number(uses?.max)>0) lines.push(i.name+" · "+(uses.value ?? Math.max(0,uses.max-(uses.spent??0)))+"/"+uses.max);
  }
  const heading = tech === "Dark and Light" ? L("Constructs and effects","Constructos y efectos") :
    tech === "Vengeful Spirit Manipulation" ? L("Manifestation","Manifestación") : L("Active effects and uses","Efectos activos y usos");
  if (!lines.length) return "";
  // 2.92: active effects and uses as chips; more than four fold away.
  const chip = line => `<span class="jjk-tt-stat">${esc(line)}</span>`;
  const head = lines.slice(0, 4).map(chip).join(""), rest = lines.slice(4);
  return `<div class="jjk-tt-strip" aria-label="${esc(heading)}">${head}</div>` + (rest.length
    ? `<details class="jjk-tt-ref"><summary><span>${esc(heading)}</span><span class="jjk-tt-count">${rest.length}</span></summary><div class="jjk-tt-strip">${rest.map(chip).join("")}</div></details>` : "");
}
function companions(actor) {
  if (!actor?.isOwner || profiles.get(mainTechnique(actor))?.[2]!=="summon" && !["Ten Shadows","Cursed Spirit Manipulation"].includes(mainTechnique(actor))) return "";
  const rows = game.modules?.get?.(ID)?.api?.techniqueCompanions?.(actor) ?? [];
  return rows.map(({name,img,hp,ce})=>`<div class="jjk-ttg-strip">${img ? `<img width="28" height="28" alt="" src="${esc(img)}">` : ""}<strong>${esc(name)}</strong>
    ${hp ? esc(L("HP ","PG ")+hp.value+"/"+hp.max) : ""} ${ce ? esc(L("CE ","EM ")+ce.value+"/"+ce.max) : ""}</div>`).join("")+
    `<button type="button" class="jjk-ttg-btn jjk-ttg-companions">${L("Manage summons","Gestionar invocaciones")}</button>`;
}
// Each profile selects the signature feature to pin and the relevant tactical information.
const profiles = new Map([
  ["Antigravity System",["Gravity fields and height","Campos de gravedad y altura","field","Antigravity"]],
  ["Auspicious Beast Summon",["Beast abilities","Habilidades de las bestias","summon","Auspicious Beast"]],
  ["Black Bird Manipulation",["Crow flock and sacrifice","Bandada y sacrificio de cuervos","summon","Cursed Crows"]],
  ["Black Box",["Cube reinforcement","Refuerzo de cubos","field","Dark Cube"]],
  ["Blazing Courage",["Ignition and flames","Ignición y llamas","stance","Ignition"]],
  ["Body Manipulation",["Body and stolen skills","Cuerpo y habilidades robadas","stance","Skill Theft"]],
  ["Boogie Woogie",["Exchange distances","Distancias de intercambio","move","Boogie"]],
  ["Centipede Shroud",["Centipede and insect storage","Ciempiés y reserva de insectos","summon","Insect Storage"]],
  ["Clone",["Copies and deployment","Copias y despliegue","summon","Twice the Fun"]],
  ["Comedian",["Comedy effects","Efectos de comedia","stance","Comedy"]],
  ["Construction",["Objects, grades and metal","Objetos, grados y metal","craft","Cursed Creation"]],
  ["Cursed Cannon",["Blast dice and reach","Dados y alcance de descargas","attack","Granite Blast"]],
  ["Cursed Circuitry",["Circuit states","Estados del circuito","stance","Circuit"]],
  ["Cursed Corpse Creation",["Corpses and mutations","Cadáveres y mutaciones","summon","Cursed Corpse"]],
  ["Cursed Speech",["Words and saving throws","Palabras y salvaciones","save","Power of Words"]],
  ["Cursed Transmutation",["Materials and formulae","Materiales y fórmulas","craft","Chemical Formulae"]],
  ["Disaster Flames",["Volcanoes and eruptions","Volcanes y erupciones","field","Erupting Volcanoes"]],
  ["Disaster Storms",["Storm radius and lightning","Radio de tormenta y rayos","field","Storm Creation"]],
  ["Disaster Verdure",["Roots, flowers and buds","Raíces, flores y brotes","field","Root Bundle"]],
  ["Disaster Vermin",["Insects and swarm","Insectos y enjambre","summon","Earthen Insect Trance"]],
  ["Divergent Fist",["Impact and stances","Impacto y posturas","attack","Divergent Flow"]],
  ["Dragon Vein",["Ley lines and anchors","Líneas ley y anclajes","field","Ley Line Command"]],
  ["Earth Manipulation",["Stone blocks and armor","Bloques y armadura de piedra","craft","Excavation"]],
  ["Eight Heads",["Lives and fangs","Vidas y colmillos","summon","Fangs of Orochi"]],
  ["Esoteric Art",["Paintings and ink wolves","Pinturas y lobos de tinta","summon","Impasto Canvas"]],
  ["Fa Jin",["Stored energy and release","Energía acumulada y descarga","attack","Store and Release"]],
  ["Golden Hour",["Extra turns and rewind","Turnos extra y rebobinado","stance","Majestic Pose"]],
  ["Hair Manipulation",["Hair forms","Formas del cabello","stance","Scorpion Hair"]],
  ["Heart Catch",["Hands and shields","Manos y escudos","stance","Hand Shield"]],
  ["Ice Formation",["Ice and cold zones","Hielo y zonas de frío","field","Ice Creation"]],
  ["Inverse",["Inversion and reactions","Inversión y reacciones","stance","Inversion"]],
  ["Laplace’s Demon",["Predictions and overload","Predicciones y sobrecarga","stance","Future and Past"]],
  ["Missile Fist",["Missile barrage","Salva de proyectiles","attack","Devastating Barrage"]],
  ["Moon Dregs",["Jellyfish and venom","Medusa y veneno","summon","Lunar Jellyfish"]],
  ["New Shadow Style",["Sword draws and simple domain","Desenvaine y dominio simple","stance","Batto Sword Draw"]],
  ["Pachinko Fever",["Luck and fever","Suerte y fiebre","stance","Great Luck"]],
  ["Pain Killer",["Analgesia and temporary HP","Analgesia y PG temporales","support","Pain Killer"]],
  ["Paralyzing Gaze",["Targets and gaze saves","Objetivos y salvaciones de mirada","save","Peripheral Vision"]],
  ["Prayer Song",["Rhythm and crescendos","Ritmo y crescendos","stance","Prayer"]],
  ["Projection Sorcery",["Frames and acceleration","Fotogramas y aceleración","move","Projection"]],
  ["Puppet Manipulation",["Puppet deployment","Despliegue de marionetas","summon","Puppet"]],
  ["Ratio",["Critical rolls and collapse","Tiradas críticas y derrumbe","attack","Ratio"]],
  ["Regalia",["Treasure and protection","Tesoro y protección","stance","Regalia"]],
  ["Retrograde",["Reversion and causality","Reversión y causalidad","stance","Reversion"]],
  ["Rockstar",["Music and solo dice","Música y dados del solo","attack","Sound Amplification"]],
  ["Rot",["Blood, shield and decay","Sangre, escudo y descomposición","support","Rot Techniques"]],
  ["Schrift X",["Shots and marks","Disparos y marcas","attack","X-Axis Shot"]],
  ["Seance",["Invocation and possession","Invocación y posesión","stance","Seance"]],
  ["Shadow Killer",["Binding and shadow steps","Ataduras y pasos de sombra","move","Void Steps"]],
  ["Shrine",["Cuts and flames","Cortes y llamas","attack","Dismantle"]],
  ["Sky Manipulation",["Sky shapes and armor","Formas del cielo y armadura","stance","Sky Shape"]],
  ["Solo Forbidden Zone",["Ritual and ally bonuses","Ritual y bonificaciones a aliados","support","Ritual Dance"]],
  ["Star Dictator",["Minor and major stars","Estrellas menores y mayores","summon","Minor Star"]],
  ["Star Rage",["Virtual mass and movement","Masa virtual y movimiento","stance","Virtual Mass Increase"]],
  ["Starlight Symphony",["Fog and kitsune","Niebla y kitsune","field","Cursed Fog"]],
  ["Technique Extermination",["Extinguishment and targets","Extinción y objetivos","save","Extinguishment"]],
  ["Teleportation",["Marks and destinations","Marcas y destinos","move","Teleport"]],
  ["Triple Core",["Core forms and exhaustion","Formas del núcleo y agotamiento","stance","First Core"]],
  ["Vairocana",["Harmony and chaos","Armonía y caos","attack","Chaos"]],
  ["Voracity",["Devoured forms and digestion","Formas devoradas y digestión","stance","Digestion"]],
  ["Dark and Light",["Constructs and rays","Constructos y rayos","attack","Light Constructs"]],
  ["Limitless",["Infinity, pull radius and teleport","Infinito, radio de atracción y teletransporte","move","Lapse Blue"]],
  ["Vengeful Spirit Manipulation",["Claw and manifestation","Garra y manifestación","summon","Partial Manifestation"]]
]);
const headers = {
  field:["Area and duration","Área y duración"], attack:["Dice and reach","Dados y alcance"],
  summon:["Deployment","Despliegue"], move:["Distance and targets","Distancia y objetivos"],
  craft:["Creation","Creación"], support:["Effect and duration","Efecto y duración"],
  stance:["Form and effect","Forma y efecto"], save:["Save and effect","Salvación y efecto"]
};
function techniqueSummary(actor,tech,ctx) {
  const {level,prof,ceMod}=sheetStats(actor);
  const mod=ctx.data?.jjk?.cemod??ceMod;
  const api=game.modules?.get?.(ID)?.api;
  const badges=[];
  if (tech==="Vengeful Spirit Manipulation") {
    const c=actor.isOwner && api?.techniqueClaws?.(actor);
    const max=c?.max??(1+Number(level>=6)+Number(level>=11));
    badges.push(c?.manifested?L("Manifested","Manifestación activa"):L("Claws ","Garras ")+(c?Math.max(0,max-c.used)+"/":"")+max+" · 1d12");
  }
  if (tech==="Dark and Light" && level>=6 && hasNamed(actor,/Hyperspeed/i)) badges.push(L("Extra dice per CE +","Dados por EM extra +")+(1+Number(level>=11)+Number(level>=18)));
  if (tech==="Limitless") badges.push(L("Blue limit ","Límite de Azul ")+Math.max(0,mod)+L(" CE"," EM"));
  if (tech==="Earth Manipulation") badges.push(L("Cube HP ","PG por cubo ")+5*mod+" · "+L("AC ","CA ")+(8+mod+prof));
  if (tech==="Disaster Flames" && actor.isOwner && api?.techniqueVolcanoes) badges.push(L("Volcanoes ","Volcanes ")+api.techniqueVolcanoes(actor)+"/"+Math.max(1,mod));
  if (tech==="Construction") badges.push(L("Grades 4 / 3 / 2 / 1 · 3 / 5 / 7 / 9 CE","Grados 4 / 3 / 2 / 1 · 3 / 5 / 7 / 9 EM"));
  if (tech==="Cursed Transmutation") badges.push(L("Wood, earth, stone, metal · HP +10 / 15 / 20 / 30","Madera, tierra, piedra, metal · PG +10 / 15 / 20 / 30"));
  if (tech==="Ratio") badges.push(L("Critical faces · 3 / 7","Caras críticas · 3 / 7"));
  if (tech==="Cursed Speech") badges.push(L("Word scaling +","Escalado de palabras +")+[3,6,11,18].filter(n=>level>=n).length);
  if (tech==="Star Rage") badges.push(L("Mass limit ","Límite de masa ")+Math.max(0,(2+Number(level>=6)+Number(level>=11))*mod));
  if (!badges.length) return "";
  return '<div class="jjk-ttg-strip">'+badges.map(b=>"<span>"+esc(b)+"</span>").join("")+"</div>";
}
// 2.94: a row with no roll, save or range says what it does instead of a bare dash: its target and the effect it applies.
const TARGET = { self: ["On you", "Sobre ti"], creature: ["Creature", "Criatura"], ally: ["Allies", "Aliados"], enemy: ["Enemies", "Enemigos"],
  object: ["Object", "Objeto"], space: ["Area", "Área"], any: ["Any target", "Cualquier objetivo"], willing: ["Willing creature", "Criatura voluntaria"] };
// Condition names at the start of an effect name read in Spanish; the source in brackets keeps its proper name.
const ABILITY_ES = { str: "FUE", dex: "DES", con: "CON", int: "INT", wis: "SAB", cha: "CAR" };
const CONDITIONS_ES = { Exhausted: "Agotado", Prone: "Derribado", Restrained: "Apresado", Stunned: "Aturdido", Blinded: "Cegado", Deafened: "Ensordecido", Charmed: "Hechizado",
  Frightened: "Asustado", Poisoned: "Envenenado", Grappled: "Agarrado", Paralyzed: "Paralizado", Disoriented: "Desorientado", Slowed: "Ralentizado",
  Unconscious: "Inconsciente", Confused: "Confundido", Nauseated: "Con náuseas", Bleeding: "Sangrado", Pushed: "Empujado", Invisible: "Invisible", Asleep: "Dormido" };
function conditionName(name) {
  if (!name || !game.i18n?.lang?.startsWith?.("es")) return name;
  return String(name).replace(/^([A-Z][a-z]+)\b/, (w) => CONDITIONS_ES[w] ?? w);
}
function fallbackEffect(a, item) {
  const kind = a.target?.affects?.type;
  const ids = Array.from(a.effects ?? []).map((e) => e?._id ?? e?.id).filter(Boolean);
  const find = (id) => (typeof item.effects?.get === "function" ? item.effects.get(id) : Array.from(item.effects ?? []).find((e) => (e?._id ?? e?.id) === id));
  const applied = [...new Set(ids.map((id) => conditionName(find(id)?.name)).filter(Boolean))].slice(0, 2);
  return [TARGET[kind] ? L(...TARGET[kind]) : "", applied.length ? L("Applies ", "Aplica ") + applied.join(", ") : ""].filter(Boolean).join(" · ");
}
function profilePanel(actor) {
  const tech=mainTechnique(actor);
  const [en,es,kind,focus]=profiles.get(tech);
  const items=[...(actor.items??[])].filter(i=>i.flags?.[ID]?.technique===tech);
  const api=game.modules?.get?.(ID)?.api;
  const priority=i=>originalName(i).includes(focus)?0:i.flags[ID].reversal?3:i.flags[ID].domain?2:1;
  items.sort((a,b)=>priority(a)-priority(b)||Number(a.flags[ID].level??0)-Number(b.flags[ID].level??0));
  const stats=sheetStats(actor);
  const ctx=(actor.isOwner && api?.techniquePreviewContext?.(actor)) || {level:stats.level,data:{details:{level:stats.level},prof:stats.prof,abilities:actor.system?.abilities,jjk:{cemod:stats.ceMod}}};
  const rows=[], notes=[];
  for (const item of items) {
    const flags=item.flags[ID];
    const acts=Array.from(item.system?.activities?.values?.()??[]);
    if (flags.automationNotes) notes.push('<li><strong>'+esc(item.name)+'</strong> '+esc(automationNote(flags.automationNotes))+'</li>');
    for (const a of acts) {
      const id=a.id??a._id;
      const base=flags.ceCosts?.[id], step=flags.ceSteps?.[id];
      const price=base!=null || step ? (base??0)+(step?"+":"")+L(" CE"," EM") : "";
      const translation=tech==="Dark and Light" && game.i18n?.lang?.startsWith("es") ? Object.values(guideSpanish).find(d=>d.activities?.[id]) : null;
      const name=areaLabel(a,translation?.activities?.[id]||(a.name?L(a.name,activityNameEs(a.name)):item.name),ctx);
      const activation=ACTIVATION[a.activation?.type];
      const label=actor.isOwner ? '<button type="button" class="jjk-ttg-btn jjk-tt-profile-link" data-action="techTracker" data-tracker="guide" data-op="locate" data-arg="'+esc(id)+'" title="'+L("Open in guide","Ver en la guía")+'">'+esc(name)+'</button>' : esc(name);
      const detail=previewStats(a,0,"",{...ctx,flags,localize:true,hideBase:true});
      const save=a.save?.ability ? Array.from(typeof a.save.ability==="string"?[a.save.ability]:a.save.ability).map(k=>L(String(k).toUpperCase(),ABILITY_ES[k]??String(k).toUpperCase())).join("/") : "";
      // 2.93: cost and effect share one column; "Special" activation adds nothing and is left out.
      const when=activation && a.activation?.type!=="special" ? L(...activation) : "";
      const effect=[save,detail,when].filter(Boolean).join(" · ")||fallbackEffect(a,item);
      const cost=price ? '<b class="jjk-tt-cost">'+esc(price)+'</b>' : "";
      rows.push({focus:originalName(item).includes(focus),cells:[label,[cost,esc(effect)].filter(Boolean).join(" ")||"—"]});
    }
    if (!acts.length) rows.push({cells:[esc(item.name),esc(L("Passive","Pasiva"))]});
  }
  // 2.92: the signature feature (up to four uses) stays open; everything else folds into "All abilities".
  const head=[L("Ability","Habilidad"),L("CE · ","EM · ")+L(...headers[kind]).toLowerCase()];
  const main=rows.filter(r=>r.focus).slice(0,4);
  const lead=main.length ? main : rows.slice(0,3);
  const extra=notes.length ? '<details class="jjk-tt-ref jjk-tt-profile-notes"><summary><span>'+esc(L("Automation notes","Notas de automatización"))+'</span><span class="jjk-tt-count">'+notes.length+'</span></summary><ul>'+notes.join("")+'</ul></details>' : "";
  return techniqueSummary(actor,tech,ctx)+liveTechnique(actor)+table(L(en,es),head,lead,false,{flat:true})
    // 2.94: the fold lists only the abilities that are not already in the lead table.
    +(rows.length>lead.length ? table(L("Other abilities","Otras habilidades"),head,rows.filter(r=>!lead.includes(r)),false,{key:"ref:"+tech+":all"}) : "")+extra;
}

/** Tables keyed by technique; "" for a technique without one. */
/** Dark and Light: what is made of light right now, how long it lasts, what it can do and how to end it. */
function lightPanel(actor) {
  const api = game.modules?.get?.(ID)?.api, s = sheetStats(actor), effects = [...(actor?.effects ?? [])].filter(activeEffect);
  const effect = (test) => effects.find((e) => test(String(e.name ?? ""), e)), left = (e) => e?.duration?.label || L("active", "activo");
  const end = (what, id) => (actor?.isOwner && id ? `<button type="button" class="jjk-tt-use" data-action="techTracker" data-tracker="${PANEL.id}" data-op="finish" data-arg="${esc(`${what}:${id}`)}"><i class="fas fa-xmark" aria-hidden="true"></i> ${esc(L("End", "Finalizar"))}</button>` : "");
  const act = (id, icon, label) => { const a = findActivity(actor, id), why = a && api?.techniqueWarning?.(actor, a); return a ? useBtn(actor, PANEL, id, icon, label, { disabled: !!why, hint: why || "" }) : ""; };
  const why = (id) => { const a = findActivity(actor, id); return (a && api?.techniqueWarning?.(actor, a)) || ""; };
  const bar = effect((n, e) => n === "Light Construct" || String(e.origin ?? "").endsWith("sPeGpWAiD6mGsa6M")), shield = effect((n) => n === "Shield of light"), vortex = effect((n, e) => e.statuses?.has?.("concentrating") && String(e.origin ?? "").startsWith(`${findActivity(actor, "HYyYEzjQxtbFtOSu")?.item?.uuid}`));
  const panels = Object.values(api?.barriers?.read?.(globalThis.canvas?.scene)?.entries ?? {}).filter((b) => b.kind === "lightPanel" && b.state === "active" && b.ownerUuid === actor?.uuid), now = Number(globalThis.game?.time?.worldTime) || 0;
  const idle = L("Not formed", "Sin formar"), row = (on, name, ce, state, stats, buttons, blocked) => ({ on: !!on, nw: [1], cells: [esc(name), ce, blocked && !on ? `<span class="jjk-tt-sub">${esc(blocked)}</span>` : esc(on ? state : idle), esc(stats), `<div class="jjk-tt-uses">${buttons.filter(Boolean).join("")}</div>`] });
  const rows = [row(bar, L("Bar of light", "Barra de luz"), "2", left(bar), L(`2d8 + ${s.ceMod} radiant, 20/60 ft`, `2d8 + ${s.ceMod} radiante, 20/60 pies`), bar ? [act("LWbfaI1BvAmLEHo5", "fa-khanda", L("Strike", "Golpear")), act("LightBeamAct0001", "fa-bolt", L("Beam", "Rayo")), end("effect", bar.id)] : [act("S6EdYAtrPkgs1rHd", "fa-wand-sparkles", L("Form", "Formar"))], why("S6EdYAtrPkgs1rHd"))];
  if (findActivity(actor, "LightShieldAct01")) {
    rows.push(row(shield, L("Shield of light", "Escudo de luz"), "2", left(shield), L("+2 AC", "+2 CA"), [shield ? end("effect", shield.id) : act("LightShieldAct01", "fa-shield-halved", L("Form", "Formar"))], why("LightShieldAct01")));
    for (const b of panels) rows.push(row(b, L("Panel of light", "Panel de luz"), "2", `${Math.max(0, Math.ceil((b.expiresAt - now) / 6))} ${L("rounds", "asaltos")} · ${b.rules?.enter?.allow?.length ? L("not solid", "no sólido") : L("solid", "sólido")}`, L(`${b.hp}/${b.max} HP, AC ${b.ac}`, `${b.hp}/${b.max} PG, CA ${b.ac}`), [act("V7nPaQEVLbt2dL1a", "fa-person-walking-arrow-right", L("Solid or not", "Sólido o no")), end("barrier", b.id)]));
    if (!panels.length) rows.push(row(null, L("Panel of light", "Panel de luz"), "2", "", L(`${Math.max(1, s.level * s.ceMod)} HP, AC ${8 + s.prof + s.ceMod}`, `${Math.max(1, s.level * s.ceMod)} PG, CA ${8 + s.prof + s.ceMod}`), [act("LightPanelAct001", "fa-square", L("Raise", "Levantar"))], why("LightPanelAct001")));
  }
  if (findActivity(actor, "z0ZuXBlsQJj8QDH1")) rows.push(row(vortex, L("Dark Vortex", "Dark Vortex"), "12", left(vortex), L("Concentration; an action each turn repeats the save", "Concentración; una acción cada turno repite la salvación"), vortex ? [act("HYyYEzjQxtbFtOSu", "fa-rotate", L("Maintain", "Mantener")), end("effect", vortex.id)] : [act("z0ZuXBlsQJj8QDH1", "fa-tornado", L("Open", "Abrir"))], why("z0ZuXBlsQJj8QDH1")));
  return table(L("Constructs of light", "Constructos de luz"), [L("Construct", "Constructo"), L("CE", "EM"), L("State", "Estado"), L("Statistics", "Estadísticas"), L("Actions", "Acciones")], rows) + profilePanel(actor);
}
export const TECHNIQUE_PANELS = { ...Object.fromEntries([...profiles.keys()].map(tech=>[tech,profilePanel])), "Mythical Beast Amber": amberPanel, "Blood Manipulation": bloodPanel, "Deadly Sentencing": trialPanel,
  "Explosive Flesh": explosiveFleshPanel, "Straw Doll Technique": strawDollPanel, "Faceless God": facelessPanel, "G Warstaff": warstaffPanel,
  Fate: fatePanel, "Contractual Recreation": contractualPanel, "Illusive Mirage": mirageObjectPanel, "Love Rendezvous": lovePanel,
  "Tool Manipulation": toolPanel, "Dark Claw": darkClawPanel, "Cursed Spirit Manipulation": spiritPanel, "Disaster Tides": tidesPanel,
  "Ten Shadows": tenShadowsPanel, "Dark and Light": lightPanel, "Idle Transfiguration": idlePanel, Miracle: miraclePanel };
export function hasTechniqueTable(actor) {
  const tech=mainTechnique(actor);
  return Object.hasOwn(TECHNIQUE_PANELS,tech) && (!profiles.has(tech) || [...(actor?.items??[])].some(i=>i.flags?.[ID]?.technique===tech));
}
export function techniquePanel(actor) {
  const tech=mainTechnique(actor);
  const fn = Object.hasOwn(TECHNIQUE_PANELS,tech) && TECHNIQUE_PANELS[tech];
  if (!fn) return "";
  renderLookups.set(actor, new Map());
  renderingTech = tech;
  try {
    return `<div class="jjk-tt-panel jjk-tt-${tech.toLowerCase().replace(/[^a-z]+/g, "-")}">${fn(actor)}${companions(actor)}</div>`;
  } finally { renderLookups.delete(actor); }
}
