import { bindChoiceTools, bindGuide, combatStrip, explain, restoreGuide as saveGuide, rememberUse, useFromTable } from "./jjk-technique-guide.mjs";
/**
 * Technique trackers: the resources V.6 gives some techniques (Jin charges, vocal cords, Miracles, fever points,
 * shikigami rosters…) shown as controls in the JJK panel and kept by the module where the rule says when they change.
 *
 * Each tracker is declared once in TRACKERS with the rule's own numbers. State lives in the actor flag
 * flags.jjk5e.techTrackers.<id> (or in an item's own uses when `itemUses` names it); only owners write it. Automation
 * (all from documents every client sees, written by one owner): long/short rests, end of combat, start of the actor's
 * turn, a missed melee attack for Fa Jin, and the activities that declare it in their item flags:
 *   flags.jjk5e.trackerUse.<activityId>  = rule | [rules]  — { tracker, op: add|set|start|unit|rewind, n, need, needPerScaling, perScaling, perTarget, active }
 *   flags.jjk5e.trackerDice.<activityId> = { tracker, die, after: "zero", need, active } — the damage roll's dice count
 */
import { onHook } from "./jjk5e-hook-bus.mjs";
import { turnStep, liveWard } from "./jjk5e-base.mjs";
import { livesState } from "./jjk5e-technique-numbers.mjs";
import { vocalCordsMax } from "./jjk5e-technique-passives.mjs";
import { setViewReader, panelExtra, findActivity, mainTechnique, hasTechniqueTable, techniquePanel, techniqueGuide, TECHNIQUE_PANELS } from "./jjk-technique-panels.mjs";
export { findActivity, pachinkoRoundsLeft, pachinkoKeep, freeExpansionsLeft } from "./jjk-technique-panels.mjs";

const ID = "jjk5e";
const FLAG = "techTrackers", LIVES = "eightLives";
const livesTime = () => Number(globalThis.game?.time?.worldTime) || 0;
const L = (en, es) => (game.i18n?.lang?.startsWith?.("es") ? es : en);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/* ------------------------------------------------------------------ actor numbers used by the rules */
export function stats(actor) {
  const sys = actor?.system ?? {};
  const level = Number(sys.details?.level) || Number(sys.details?.cr) || 1;
  const prof = Number(sys.attributes?.prof) || Math.floor((level + 7) / 4);
  const ab = actor?.getFlag?.(ID, "ceAbility") || "wis";
  const ceMod = Number(sys.abilities?.[ab]?.mod) || 0;
  const hpMax = Number(sys.attributes?.hp?.max) || 0;
  const con = Number(sys.abilities?.con?.mod) || 0;
  return { level, prof, ceMod, hpMax, con };
}
const hasItem = (actor, re) => !!actor?.items?.some?.((i) => re.test(String(i.flags?.[ID]?.originalName ?? i.name ?? "")));

/* ------------------------------------------------------------------ declarations */
// kind: "count" (number with max), "meter" (hit-point-like), "pips" (small fixed max), "roster" (named entries),
// "toggles" (on/off list), "stars" (one count per named star). Text comes from V.6 (Creeps and Curses).
export const TRACKERS = {
  "Fa Jin": [{
    id: "jin", kind: "count", label: ["Jin charges", "Cargas de Jin"], itemUses: /^Store and Release$/i, panel: "jin",
    max: (s) => s.prof + s.level, perUse: (s) => s.prof, reset: { lr: "zero" }, auto: { meleeMiss: +1 },
    hint: ["Gained on a missed melee attack. Spend up to your proficiency bonus at once: +2 to hit or one extra damage die each.",
      "Se gana al fallar un ataque cuerpo a cuerpo. Gasta hasta tu bonificador de competencia a la vez: +2 al ataque o un dado de daño extra cada una."]
  }],
  "Cursed Speech": [{
    id: "vocal", kind: "meter", label: ["Vocal cords", "Cuerdas vocales"],
    max: (s, a) => vocalCordsMax(s.hpMax, hasItem(a, /^Iron Chords$/i)), reset: { sr: "fullIfAbove0", lr: "full" }, auto: { turnStart: +1 },
    zero: ["You cannot use cursed words and suffer one level of exhaustion until they heal (RCT or long rest).",
      "No puedes usar palabras malditas y sufres un nivel de agotamiento hasta que sanen (TMI o descanso largo)."],
    hint: ["Lose 1 per cursed energy spent on a cursed word; regain 1 at the start of your turn unless at 0.",
      "Pierdes 1 por cada EM gastada en una palabra maldita; recuperas 1 al empezar tu turno salvo a 0."]
  }],
  "Paralyzing Gaze": [{
    id: "eyes", kind: "meter", label: ["Eyes", "Ojos"],
    max: (s, a) => Math.ceil(s.hpMax / (hasItem(a, /Maximum: Paralyzing Gaze/i) ? 2 : 3)), reset: { lr: "full" }, auto: { turnStart: +1 },
    zero: ["You are blinded; your eyes only heal with RCT or a long rest.", "Quedas cegado; tus ojos solo sanan con TMI o descanso largo."],
    hint: ["Take 1 damage for every point a creature rolls above your save DC; regain 1 at the start of your turn unless at 0.",
      "Reciben 1 de daño por cada punto que una criatura saque por encima de tu CD; recuperan 1 al empezar tu turno salvo a 0."]
  }],
  "Disaster Verdure": [{
    id: "woodBalls", kind: "count", label: ["Wooden balls", "Bolas de madera"], max: () => 99, requires: /^Root Bundle$/i,
    hint: ["Balls floating around you. Each use of Root Bundle makes two; sending one spends it, hit or miss.",
      "Bolas que flotan a tu alrededor. Cada uso de Root Bundle crea dos; enviar una la gasta, acierte o falle."]
  }],
  "Black Bird Manipulation": [{
    id: "crows", kind: "count", label: ["Crows", "Cuervos"], max: () => 99, start: 3,
    hint: ["Crows you currently have. Raven's Eye (6th) adds +1 passive Perception per crow.",
      "Cuervos que tienes ahora. Raven's Eye (nivel 6) suma +1 a Percepción pasiva por cuervo."]
  }, {
    id: "doves", kind: "count", label: ["Doves", "Palomas"], max: () => 99, requires: /^White Bird Manipulation$/i,
    hint: ["Doves you currently have. They follow the rules of crows but cannot be used for Bird Strike; healing with one spends it.",
      "Palomas que tienes ahora. Siguen las reglas de los cuervos, pero no sirven para Bird Strike; curar con una la gasta."]
  }],
  "Mythical Beast Amber": [{
    id: "charges", kind: "count", label: ["Positive charges", "Cargas positivas"], max: (s) => 2 * s.ceMod, requires: /Lightning Discharge/i,
    reset: { combatEnd: "zero", lr: "zero" }, derived: (n) => [L(`Discharge bolt: ${n}d12`, `Rayo de descarga: ${n}d12`)],
    hint: ["Positive charge on an Electric Energy hit adds one (1 minute, up to twice your CE modifier). The bolt spends them all.",
      "Carga positiva al acertar con Electric Energy suma una (1 minuto, hasta el doble de tu modificador de EM). El rayo las gasta todas."]
  }, {
    id: "staff", kind: "count", label: ["Nyoi Staff charges", "Cargas del Nyoi Staff"], max: () => 99, requires: /^Nyoi Staff$/i, derived: (n) => [L(`Bolt to the staff: ${n}d12`, `Rayo al bastón: ${n}d12`)],
    hint: ["Positive charges in the Nyoi Staff: one per turn for 1 CE. The bolt to the staff spends them all.",
      "Cargas positivas del Nyoi Staff: una por turno por 1 EM. El rayo al bastón las gasta todas."]
  }],
  "Disaster Tides": [{
    id: "tsunami", kind: "count", label: ["Tsunami (rounds)", "Tsunami (rondas)"], max: () => 6, toggle: true, requires: /Maximum: Tsunami/i,
    reset: { combatEnd: "zero" }, auto: { turnStartWhileOn: +1 }, endAtMax: true, dice: (st) => Math.max(0, 6 - st.value), concentration: /^Maximum: Tsunami$/i,
    derived: (n) => [L(`Wall ${300 - 50 * n} ft high`, `Muro de ${300 - 50 * n} pies de alto`), L(`Moving wall: ${Math.max(0, 6 - n)}d10`, `Muro en marcha: ${Math.max(0, 6 - n)}d10`)],
    ended: ["The wall reached 0 ft: Tsunami ends.", "El muro llegó a 0 pies: Tsunami termina."],
    hint: ["Starts when you cast it. At the start of your turn the wall moves 50 ft, loses 50 ft of height and 1d10 of damage.",
      "Empieza al lanzarlo. Al empezar tu turno el muro avanza 50 pies y pierde 50 pies de alto y 1d10 de daño."]
  }],
  "Blood Manipulation": [{
    id: "bags", kind: "count", label: ["Blood in Blood Bags (HP)", "Sangre en bolsas (PG)"], requires: /^Blood Constructs$/i,
    max: (s, a) => Math.max(0, Number(a?.system?.abilities?.con?.mod) || 0) * s.prof,
    derived: (n, s) => [L(`Bags: up to ${Math.max(0, Number(s.con) || 0)}`, `Bolsas: hasta ${Math.max(0, Number(s.con) || 0)}`)],
    hint: ["During a long rest, $100 and up to your proficiency bonus in HP fill one bag (one per CON modifier, 5 days without a fridge). Enable bag payment to use stored blood when it covers the full cost. Otherwise the actor pays HP.",
      "Durante un descanso largo, $100 y hasta tu bonificador de competencia en PG llenan una bolsa (una por modificador de CON, 5 días sin nevera). Activa el pago con bolsas para usar la sangre guardada si cubre todo el coste. Si falta sangre, se gastan PG propios."]
  }, {
    id: "constructs", kind: "units", label: ["Blood constructs", "Constructos de sangre"], requires: /Blood Constructs/i, limit: 20,
    unitName: ["Construct", "Constructo"],
    hint: ["Each Blood Constructs use adds one with HP equal to your level × CE spent. At 0 HP it breaks.",
      "Cada uso de Blood Constructs añade uno con PG iguales a tu nivel × EM gastada. A 0 PG se rompe."]
  }],
  Rot: [{
    id: "bags", kind: "count", label: ["Blood in Blood Bags (HP)", "Sangre en bolsas (PG)"], requires: /^Rotten Blood$/i,
    max: (s, a) => Math.max(0, Number(a?.system?.abilities?.con?.mod) || 0) * s.prof,
    derived: (n, s) => [L(`Bags: up to ${Math.max(0, Number(s.con) || 0)}`, `Bolsas: hasta ${Math.max(0, Number(s.con) || 0)}`)],
    hint: ["During a long rest, $100 and up to your proficiency bonus in HP fill one bag (one per CON modifier, 5 days without a fridge). Enable bag payment to use stored blood when it covers the full cost. Otherwise the actor pays HP.",
      "Durante un descanso largo, $100 y hasta tu bonificador de competencia en PG llenan una bolsa (una por modificador de CON, 5 días sin nevera). Activa el pago con bolsas para usar la sangre guardada si cubre todo el coste. Si falta sangre, se gastan PG propios."]
  }],
  "Straw Doll Technique": [
    { id: "nails", kind: "count", label: ["Nails", "Clavos"], max: () => 99, start: 24,
      hint: ["You start with 24. Each nail attack and each nail you drive spends one; +1 when you recover one (DC 10 Dexterity at 6th).",
        "Empiezas con 24. Cada ataque de clavo y cada clavo que clavas gasta uno; +1 al recuperar uno (Destreza CD 10 a nivel 6)."] },
    { id: "pins", kind: "count", label: ["Detonation dice (Hair Pin)", "Dados de detonación (Hair Pin)"], max: () => 99, requires: /Hair Pin/i,
      reset: { combatEnd: "zero" }, derived: (n) => [L(`Detonation: ${n}d8 (DEX save, half)`, `Detonación: ${n}d8 (salvación de DES, mitad)`)],
      hint: ["+1 per nail driven (+1 per extra CE), +1 for a nail stuck by a hit. Detonating spends them all.",
        "+1 por clavo clavado (+1 por EM extra), +1 por un clavo clavado al acertar. Detonar los gasta todos."] }
  ],
  Miracle: [
    { id: "miracles", kind: "pips", label: ["Miracles", "Milagros"], max: () => 6, itemUses: /^Little Miracles$/i,
      hint: ["Lucky!, Equal Numbers!, Treasure! or Overcoming Hardship: gain one (two at 11th level, three at 18th).",
        "¡Suerte!, ¡Números iguales!, ¡Tesoro! o Superar la adversidad: ganas uno (dos a nivel 11, tres a nivel 18)."],
      step: (s) => (s.level >= 18 ? 3 : s.level >= 11 ? 2 : 1) },
    { id: "calamity", kind: "pips", label: ["Calamity Marks", "Marcas de Calamidad"], max: () => 6, requires: /Calamity/i, itemUses: /^Calamity$/i, tone: "gold",
      hint: ["Unlucky…, Opposite Numbers…, Trash… or Failing with Ease…: gain one.", "Mala suerte…, Números opuestos…, Basura… o Fallar con facilidad…: ganas una."] }
  ],
  "Pachinko Fever": [{
    id: "expectation", kind: "count", label: ["Expectation %", "Expectativa %"], max: () => 190, requires: /Idle Death Gamble/i, panel: "pachinko",
    quick: [-10, 10, 25, 50], unit: "%",
    derived: (n) => [L(`Bet and multiplier +${Math.min(19, Math.floor(n / 10))}`, `Apuesta y multiplicador +${Math.min(19, Math.floor(n / 10))}`)],
    hint: ["Green Balls +10 %, Red Rod +25 %, Golden Train Door +50 % (added automatically). Spent by the multiplier roll.",
      "Bolas verdes +10 %, Vara roja +25 %, Puerta del tren dorado +50 % (se suman solas). La tirada de multiplicador la gasta."]
  }, {
    id: "fever", kind: "pips", label: ["Fever points", "Puntos de fiebre"], max: (s) => s.prof, requires: /The Fever/i, reset: { combatEnd: "zero" },
    hint: ["Once per round when you drop to 1 hit point. Spend one: a chosen critical hit, an extra action or +10 to a save or check. Lost when combat ends.",
      "Una vez por ronda al quedar a 1 punto de golpe. Gasta uno: crítico elegido, una acción extra o +10 a una salvación o prueba. Se pierden al terminar el combate."]
  }],
  Fate: [{
    id: "fate", kind: "count", label: ["Fate points", "Puntos de destino"], max: () => 3, requires: /Karmic Entanglement/i, toggle: true, whileEffect: "fateControl",
    // «Unused fate points disappear at the start of your turn»: three each turn, never more.
    reset: { combatEnd: "zero" }, auto: { turnStartWhileOn: +3 },
    hint: ["Fate Control (8 CE, 1 minute): 3 at the start of your turns; the ones you did not use are lost. Spend one for −5 to the next roll of a creature you see within 30 ft.",
      "Control del destino (8 EM, 1 minuto): 3 al empezar tus turnos; los que no usaste se pierden. Gasta uno para dar −5 a la próxima tirada de una criatura que veas a 30 pies."]
  }],
  Teleportation: [{
    id: "marks", kind: "count", label: ["Marks", "Marcas"], itemUses: /^Teleport$/i, counts: "spent", adopted: true, max: (s, a) => s.ceMod * (hasItem(a, /Improved Marking/i) ? 3 : 2),
    hint: ["Marks last 12 hours (forever for 5 extra CE after Improved Marking).", "Las marcas duran 12 horas (para siempre por 5 EM más tras Improved Marking)."]
  }],
  "Love Rendezvous": [{
    id: "stars", kind: "stars", label: ["Stars", "Estrellas"], names: ["Imai", "Acrux", "Mimosa", "Ginan", "Gacrux"], max: (s, a) => (hasItem(a, /^Shining Stars$/i) ? 2 : 1) * s.ceMod, // 3.7: Shining Stars (11) duplica
    hint: ["Each star can mark up to your CE modifier creatures; one star per creature.", "Cada estrella marca hasta tu modificador de EM criaturas; una estrella por criatura."]
  }],
  "Black Box": [{
    id: "reinforce", kind: "count", label: ["Cube reinforcements", "Refuerzos del cubo"], max: (s) => s.ceMod * (s.level >= 11 ? 2 : 1), requires: /Black Box Reinforcement/i,
    derived: (n, s) => [L(`HP +${10 * n}`, `PG +${10 * n}`), L(`AC +${Math.floor(n / 2)}`, `CA +${Math.floor(n / 2)}`), L(`+${Math.floor(n / 3)} min`, `+${Math.floor(n / 3)} min`),
      L(`Damage −${n}`, `Daño −${n}`), L(`${10 + 5 * Math.floor(n / 2)} ft cube`, `Cubo de ${10 + 5 * Math.floor(n / 2)} pies`)],
    hint: ["One reinforcement per extra CE spent on a Dark Cube.", "Un refuerzo por cada EM extra gastada en un Cubo oscuro."]
  }],
  "Star Dictator": [
    { id: "minor", kind: "count", label: ["Minor shikigami", "Shikigami menores"], max: (s) => s.prof },
    { id: "orbit", kind: "count", label: ["Orbiting", "En órbita"], max: (s) => s.prof, requires: /Pseudo-Domain Constitution/i,
      derived: (n) => [L(`Radius up to ${5 * n} ft`, `Radio hasta ${5 * n} pies`)] }
  ],
  "Ten Shadows": [{
    id: "shadows", kind: "roster", label: ["Ten Shadows", "Diez Sombras"], limit: (s) => Math.ceil(s.level / 2),
    entries: [["Divine Dogs", 1], ["Gama", 1], ["Nue", 2], ["Great Serpent", 4], ["Rabbit Escape", 6], ["Mourn Tiger", 7],
      ["Max Elephant", 8], ["Round Deer", 9], ["Piercing Ox", 10], ["Divine General Mahoraga", 20]],
    states: ["untamed", "tamed", "out", "lost"],
    hint: ["Tame each shikigami in a solo trial. Out at once: half your level, rounded up (Divine Dogs and Rabbits count as one).",
      "Doma cada shikigami en una prueba en solitario. Fuera a la vez: la mitad de tu nivel, redondeando hacia arriba (Perros divinos y Conejos cuentan como uno)."]
  }],
  "Eight Heads": [
    { id: "lives", kind: "pips", label: ["Lives", "Vidas"], max: () => 8, start: "full", lives: true,
      hint: ["Spend 1 CE at 0 hit points to return at half your hit points. One life returns after eight days.", "Gasta 1 EM a 0 PG para volver con la mitad de tus PG. Recuperas una vida tras ocho días."] },
    { id: "revivals", kind: "pips", label: ["Revivals this long rest", "Resurrecciones por descanso largo"], max: (s) => (s.level >= 6 ? 8 : s.level >= 3 ? 4 : 3), itemUses: /^Eight Lives$/i, adopted: true }
  ],
  "Prayer Song": [{
    id: "beat", kind: "count", label: ["Beat (turns active)", "Ritmo (turnos activo)"], max: (s, a) => (crescendoOf(a) ? 10 : 5), toggle: true, onValue: 1,
    reset: { combatEnd: "zero" }, auto: { turnStartWhileOn: +1 },
    derived: (n, s, a) => (crescendoOf(a) ? CRESCENDO_ROWS : PRAYER_ROWS).slice(0, n).map((row) => L(...row)),
    hint: ["Bonus action, 1 CE. +1 at the start of your turn; your effect for the turn is applied for you. Ends if you are stunned, paralyzed, grappled, restrained or knocked prone.",
      "Acción adicional, 1 EM. +1 al empezar tu turno; tu efecto del turno se aplica solo. Termina si quedas aturdido, paralizado, agarrado, apresado o derribado."]
  }],
  "Projection Sorcery": [{
    id: "accel", kind: "count", label: ["Consecutive turns", "Turnos consecutivos"], max: () => 99, toggle: true, requires: /Acceleration/i,
    reset: { combatEnd: "zero" }, auto: { turnStartWhileOn: +1 }, derived: (n) => [L(`Speed +${10 + 10 * n} ft`, `Velocidad +${10 + 10 * n} pies`)],
    hint: ["Keep Projection active (1 CE at the start of each turn): +10 ft per consecutive turn.", "Mantén Projection activa (1 EM al empezar cada turno): +10 pies por turno consecutivo."]
  }],
  "Cursed Spirit Manipulation": [{
    id: "spirits", kind: "roster", label: ["Absorbed spirits", "Espíritus absorbidos"], free: true, states: ["ready", "out", "lost"],
    threshold: (s, a) => (hasItem(a, /Perfect Control/i) ? 20 : 10),
    hint: ["For every 10 spirits consumed (20 with Perfect Control) make a DC 10 Wisdom save.", "Por cada 10 espíritus consumidos (20 con Perfect Control) haz una salvación de Sabiduría CD 10."]
  }],
  "Idle Transfiguration": [{
    id: "souls", kind: "reserve", label: ["Transfigured creatures", "Criaturas transfiguradas"], requires: /Soul Multiplicity/i,
    hint: ["Fuse two or more (5 CE): Body Repel adds 1d8 for each beyond the first two.", "Fusiona dos o más (5 EM): Body Repel suma 1d8 por cada una más allá de las dos primeras."]
  }],
  "Triple Core": [{
    id: "cores", kind: "toggles", label: ["Cores", "Núcleos"], names: [["First", "Primero"], ["Second", "Segundo"], ["Third", "Tercero"]],
    hint: ["At 11th level you can lose a core for a week to return at half your hit points instead of dropping to 0.",
      "A nivel 11 puedes perder un núcleo durante una semana para volver con la mitad de tus PG en vez de caer a 0."]
  }]
};

const crescendoOf = (a) => a?.items?.find?.((i) => /^Crescendo$/i.test(String(i.name ?? "")) && i.flags?.[ID]?.technique === "Prayer Song") ?? null;
const PRAYER_ROWS = [["AC and Dex saves +2", "CA y salvaciones de Des +2"], ["Enemies' AC −2", "CA de los enemigos −2"],
  ["+CE mod to attack rolls", "+mod. de EM al ataque"], ["Enemies attack with disadvantage; your saves with advantage", "Los enemigos atacan con desventaja; tus salvaciones con ventaja"],
  ["+proficiency to your damage", "+competencia a tu daño"]];
const CRESCENDO_ROWS = [["AC and Dex saves +3", "CA y salvaciones de Des +3"], ["Enemy's AC −3", "CA del enemigo −3"],
  ["+CE mod to attack and damage rolls", "+mod. de EM al ataque y al daño"], ["Enemy attacks with disadvantage; your saves with advantage", "El enemigo ataca con desventaja; tus salvaciones con ventaja"],
  ["+proficiency to your damage", "+competencia a tu daño"], ["Enemy's damage −proficiency", "Daño del enemigo −competencia"],
  ["Extra attack on the Attack action", "Ataque extra con la acción de Atacar"], ["Enemy's AC −5 in total and −5 to its saves", "CA del enemigo −5 en total y −5 a sus salvaciones"],
  ["Critical range +2", "Rango de crítico +2"], ["Enemy takes only an action, bonus action or movement", "El enemigo solo hace una acción, acción adicional o movimiento"]];
// Effect ids on the Prayer and Crescendo items (embedded ids survive copying an item onto an actor).
const PRAYER_FX = ["mADpGEWRzZcXJVgX", "zMFfFehLAmYiJa6s", "6fMCfmfxe60NOZTI", "0AozsidSJ51M5R7C", "9On28S8VTbc5DWQa"];
const CRESCENDO_FX = [[9, "bhmy8jW7SD1JZtpX"], [5, "cRsc5ProfDmg5plu"], [4, "cRsc4AdvSaves4pl"], [3, "GOf1Ctzt3cWh8a3k"], [1, "VPYCaxpzIcv6pN5w"]];
const OFF_BEAT_FX = "18Fa8gjVvOzaJssq";
const BEAT_BREAKERS = ["stunned", "paralyzed", "grappled", "restrained", "prone"];
const DEADLY_MIRACLE_FX = "mue65r1P6DLthGW0";

const STATE_LABEL = {
  untamed: ["Untamed", "Sin domar"], tamed: ["Tamed", "Domado"], out: ["Summoned", "Invocado"], lost: ["Destroyed", "Destruido"], ready: ["Ready", "Listo"]
};

/* ------------------------------------------------------------------ state (pure, tested) */
export function techniqueOf(actor) {
  return actor?.getFlag?.(ID, "technique") ?? actor?.items?.find?.((i) => i.flags?.[ID]?.technique && TRACKERS[i.flags[ID].technique])?.flags?.[ID]?.technique ?? null;
}
export function trackersFor(actor) {
  const defs = TRACKERS[techniqueOf(actor)] ?? [];
  return defs.filter((d) => !d.requires || hasItem(actor, d.requires));
}
/** The item whose own uses hold this tracker (Little Miracles, Calamity), when it has a maximum. */
export function usesItem(actor, def) {
  if (!def?.itemUses) return null;
  // 2.86: a translated item keeps its V.6 name in flags.jjk5e.originalName.
  const item = actor?.items?.find?.((i) => def.itemUses.test(String(i.name ?? "")) || def.itemUses.test(String(i.flags?.[ID]?.originalName ?? "")));
  return Number(item?.system?.uses?.max) > 0 ? item : null;
}
/**
 * 2.34.2: the Transfigured Creatures line reads the real reserve (world actors and capacity) through a provider the
 * main script registers, so the panel, the Spells tab and the fusion all show the same number. A count kept by the old
 * +/− buttons is only shown as a note, never as creatures.
 */
const apiReserve = { rows: (a) => game.modules?.get?.(ID)?.api?.transfigReserveOf?.(a) ?? [],
  cap: (a) => game.modules?.get?.(ID)?.api?.transfigCapOf?.(a) ?? 0, open: (a) => game.modules?.get?.(ID)?.api?.openTransfigReserve?.(a) };
let RESERVE = apiReserve;
export function setReserveProvider(provider) { RESERVE = provider; }
export function readState(actor, def) {
  const s = stats(actor);
  if (def.kind === "reserve") {
    const rows = RESERVE?.rows?.(actor) ?? [];
    const legacy = Number(actor?.getFlag?.(ID, FLAG)?.[def.id]?.value);
    return { value: rows.length, max: RESERVE?.cap?.(actor) ?? 0, deployed: rows.filter((r) => r.deployed).length,
      legacy: Number.isFinite(legacy) && legacy !== rows.length ? legacy : null, s };
  }
  const raw = actor?.getFlag?.(ID, FLAG)?.[def.id] ?? {};
  const held = usesItem(actor, def);
  if (held) {
    // Above the item's maximum (Luck of the Draw has no cap) the extra is kept in flags.jjk5e.techTrackers.<id>Over.
    const max = Math.floor(Number(held.system.uses.max));
    const over = Math.max(0, Math.floor(Number(actor.getFlag?.(ID, FLAG)?.[`${def.id}Over`]) || 0));
    const spent = clamp(Number(held.system.uses.spent) || 0, 0, max);
    // counts "spent": the item's uses are what is left to place (Teleport), and the tracker shows what is out.
    if (def.counts === "spent") return { value: spent, max, over: 0, active: false, s, item: held };
    return { value: max - spent + over, max: max + over, over, active: false, s, item: held };
  }
  // Eight Lives keeps its lives (and the day one returns) in its own flag; the panel reads and writes that one.
  if (def.lives) return { value: livesState(actor?.getFlag?.(ID, LIVES), livesTime()).n, max: 8, active: false, s };
  const max = def.max ? Math.max(0, Math.floor(def.max(s, actor))) : null;
  if (def.kind === "units") {
    const list = [...(raw.items ?? [])].map((u) => ({ hp: clamp(Number(u.hp) || 0, 0, 9999), max: clamp(Number(u.max) || 0, 0, 9999), size: String(u.size ?? "") }));
    return { list, limit: def.limit ?? 20, s };
  }
  if (def.kind === "roster") {
    const list = def.entries
      ? def.entries.map(([name, cost]) => ({ name, cost, state: raw.list?.[name] ?? (name === "Divine Dogs" ? "tamed" : "untamed") }))
      : [...(raw.items ?? [])].map((e) => ({ name: e.name, cost: Number(e.cr) || 0, state: e.state ?? "ready" }));
    return { list, out: list.filter((e) => e.state === "out").length, limit: def.limit?.(s, actor) ?? null, threshold: def.threshold?.(s, actor) ?? null, s };
  }
  if (def.kind === "stars") return { counts: Object.fromEntries(def.names.map((n) => [n, clamp(Number(raw.counts?.[n]) || 0, 0, max)])), max, s };
  if (def.kind === "toggles") return { on: def.names.map((_, i) => raw.on?.[i] !== false), s };
  const legacyCrows = def.id === "crows" ? actor?.getFlag?.(ID, "crows") : undefined;
  const fallback = typeof legacyCrows === "number" && Number.isFinite(legacyCrows) ? legacyCrows :
    Number.isFinite(def.start) ? def.start : def.start === "full" || def.kind === "meter" ? max : 0;
  const value = clamp(Number.isFinite(Number(raw.value)) && raw.value !== undefined ? Number(raw.value) : fallback, 0, max ?? 99);
  return { value, max, active: !!raw.active, s };
}

/** New stored value for an operation (pure, tested). */
export function applyOp(actor, def, op, arg = null) {
  const cur = actor?.getFlag?.(ID, FLAG)?.[def.id] ?? {};
  const st = readState(actor, def);
  if (def.kind === "roster") {
    if (def.entries) {
      const list = { ...(cur.list ?? {}) };
      if (op === "cycle" && arg) {
        const now = st.list.find((e) => e.name === arg)?.state ?? "untamed";
        const order = def.states;
        let next = order[(order.indexOf(now) + 1) % order.length];
        if (next === "out" && st.limit !== null && st.out >= st.limit) next = order[(order.indexOf("out") + 1) % order.length];
        list[arg] = next;
      }
      return { ...cur, list };
    }
    const items = [...(cur.items ?? [])];
    if (op === "add" && arg?.name) items.push({ name: String(arg.name).slice(0, 60), cr: clamp(Number(arg.cr) || 0, 0, 30), state: "ready" });
    if (op === "cycle" && Number.isInteger(arg) && items[arg]) {
      const order = def.states; items[arg] = { ...items[arg], state: order[(order.indexOf(items[arg].state ?? "ready") + 1) % order.length] };
    }
    if (op === "remove" && Number.isInteger(arg)) items.splice(arg, 1);
    return { ...cur, items };
  }
  if (def.kind === "stars") {
    const counts = { ...(cur.counts ?? {}) };
    if (arg && def.names.includes(arg)) counts[arg] = clamp((Number(counts[arg]) || 0) + (op === "inc" ? 1 : -1), 0, st.max);
    return { ...cur, counts };
  }
  if (def.kind === "units") {
    const items = st.list.map((u) => ({ ...u }));
    if (op === "unit" && Number(arg?.hp) > 0 && items.length < st.limit) items.push({ hp: Math.floor(Number(arg.hp)), max: Math.floor(Number(arg.hp)), size: String(arg.size ?? "").slice(0, 40) });
    if (op === "hit" && Number.isInteger(arg?.index) && items[arg.index]) {
      items[arg.index].hp = clamp(items[arg.index].hp - Math.floor(Number(arg.amount) || 0), 0, items[arg.index].max);
      if (items[arg.index].hp <= 0) items.splice(arg.index, 1);
    }
    if (op === "remove" && Number.isInteger(arg) && items[arg]) items.splice(arg, 1);
    if (op === "zero") items.length = 0;
    return { ...cur, items };
  }
  if (def.kind === "toggles") {
    const on = def.names.map((_, i) => cur.on?.[i] !== false);
    if (Number.isInteger(arg) && arg >= 0 && arg < on.length) on[arg] = !on[arg];
    return { ...cur, on };
  }
  const step = op === "inc" ? (def.step?.(st.s) ?? 1) : op === "dec" ? -1 : 0;
  let value = st.value;
  if (op === "inc" || op === "dec") value = clamp(value + step, 0, st.max ?? 99);
  if (op === "add") value = clamp(value + Number(arg || 0), 0, st.max ?? 99);
  if (op === "full") value = st.max ?? value;
  if (op === "zero") value = 0;
  if (op === "set") value = clamp(Math.floor(Number(arg) || 0), 0, st.max ?? 99);
  const next = { ...cur, value };
  if (op === "start") { next.active = true; next.value = clamp(Math.floor(Number(arg) || 0), 0, st.max ?? 99); }
  if (op === "toggle") { next.active = !st.active; next.value = next.active ? clamp(def.onValue ?? 0, 0, st.max ?? 99) : 0; }
  if (op === "zero" && def.toggle) next.active = false;
  return next;
}

/** Store a tracker's new state: in its item's uses when it has one, else in the actor flag. */
async function write(actor, def, data) {
  if (!actor?.isOwner) return false;
  const held = usesItem(actor, def);
  if (held) {
    const max = Math.floor(Number(held.system.uses.max));
    const value = Math.max(0, Math.floor(Number(data?.value) || 0));
    if (def.counts === "spent") { await held.update({ "system.uses.spent": clamp(value, 0, max) }); return true; }
    const over = Math.max(0, value - max), was = readState(actor, def).over;
    await held.update({ "system.uses.spent": clamp(max - value, 0, max) });
    if (over !== was) await actor.update({ [`flags.${ID}.${FLAG}.${def.id}Over`]: over });
    return true;
  }
  if (def.lives) {
    const saved = livesState(actor.getFlag(ID, LIVES), livesTime());
    await actor.setFlag(ID, LIVES, { n: clamp(Math.floor(Number(data?.value) || 0), 0, 8), last: saved.n >= 8 ? livesTime() : saved.last });
    return true;
  }
  const updates = {};
  trackerUpdate(actor, def, data, updates);
  await actor.update(updates);
  return true;
}

function initializeCrows(actor) {
  const def = defOf(actor, "crows");
  if (def && writer(actor) && actor.getFlag(ID, FLAG)?.crows?.value == null) {
    return write(actor, def, { ...(actor.getFlag(ID, FLAG)?.crows ?? {}), value: readState(actor, def).value });
  }
}

function trackerUpdate(actor, def, data, updates) {
  const key = `flags.${ID}.${FLAG}.${def.id}`;
  updates[key] = data;
  if (def.id !== "vocal") return;
  const current = Number(actor.system?.attributes?.exhaustion) || 0;
  const previous = actor.getFlag(ID, FLAG)?.vocal?.exhaustion === 1 ? 1 : 0;
  const exhaustion = data.value <= 0 && (previous || current < 6) ? 1 : 0;
  updates[key] = { ...data, exhaustion };
  if (previous !== exhaustion) updates["system.attributes.exhaustion"] = clamp(current + exhaustion - previous, 0, 6);
}

/** Add recovery to the same update as the applied healing. */
function healVocalCords(actor, updates, healed, { rct = false } = {}) {
  const vocal = defOf(actor, "vocal");
  if (!vocal || !Number.isFinite(healed) || healed <= 0) return;
  const { value, max } = readState(actor, vocal);
  if (value >= max || (value <= 0 && !rct)) return;
  trackerUpdate(actor, vocal, applyOp(actor, vocal, "add", healed), updates);
}

/* ------------------------------------------------------------------ panel markup (Sealed Ink) */
const btn = (op, def, icon, label, extra = "") => `<button type="button" data-action="techTracker" data-tracker="${def.id}" data-op="${op}" ${extra}
  aria-label="${esc(label)}" data-tooltip="${esc(label)}"><i class="fas ${icon}" aria-hidden="true"></i></button>`;

/** 3.19: labelled steps for counters that move in jumps (Expectation: −10, +10, +25, +50). */
function quickSteps(def) {
  return (def.quick ?? []).map((n) => `<button type="button" class="jjk-tt-step" data-action="techTracker" data-tracker="${def.id}" data-op="add" data-arg="${n}"
    aria-label="${esc((n > 0 ? "+" : "") + n + (def.unit ?? ""))}">${n > 0 ? "+" : "−"}${Math.abs(n)}${esc(def.unit ?? "")}</button>`).join("");
}

function trackerBody(actor, def, opts = {}) {
  if (def.id === "charges" && amberUsesTargetCharges(actor)) {
    const rows = liveCharges(actor);
    return rows.length
      ? `<ul class="jjk-tt-derived">${rows.map(row => `<li>${esc(row.name)} · ${row.charges.length}d12</li>`).join("")}</ul>`
      : `<p class="jjk-tt-empty">${L("No active charges.", "Sin cargas activas.")}</p>`;
  }
  const st = readState(actor, def);
  const owner = !!actor.isOwner;
  const name = L(...def.label);
  if (def.kind === "meter") {
    const pct = st.max ? Math.round((st.value / st.max) * 100) : 0;
    return `<div class="jjk-tt-meter ${st.value <= 0 ? "zero" : ""}" role="meter" aria-label="${esc(name)}" aria-valuenow="${st.value}" aria-valuemin="0" aria-valuemax="${st.max}">
        <span class="jjk-tt-fill" style="width:${pct}%"></span><span class="jjk-tt-num">${st.value} / ${st.max}</span></div>
      ${owner ? `<div class="jjk-tt-ops">${btn("dec", def, "fa-minus", L("Lose 1", "Pierde 1"))}${btn("inc", def, "fa-plus", L("Regain 1", "Recupera 1"))}${btn("full", def, "fa-rotate-left", L("Restore all", "Restaurar todo"))}</div>` : ""}
      ${st.value <= 0 && def.zero ? `<p class="jjk-tt-warn">${esc(L(...def.zero))}</p>` : ""}`;
  }
  if (def.kind === "pips") {
    const pips = Array.from({ length: st.max }, (_, i) => `<span class="jjk-tt-pip ${i < st.value ? "on" : ""} ${def.tone ?? ""}"></span>`).join("");
    return `<div class="jjk-tt-pips" role="meter" aria-label="${esc(name)}" aria-valuenow="${st.value}" aria-valuemin="0" aria-valuemax="${st.max}">${pips}<span class="jjk-tt-num">${st.value}/${st.max}</span></div>
      ${owner ? `<div class="jjk-tt-ops">${btn("dec", def, "fa-minus", L("Spend 1", "Gasta 1"))}${btn("inc", def, "fa-plus", def.step && def.step(st.s) > 1 ? L(`Gain ${def.step(st.s)}`, `Gana ${def.step(st.s)}`) : L("Gain 1", "Gana 1"))}</div>` : ""}`;
  }
  if (def.kind === "reserve") {
    return `<div class="jjk-tt-count"><strong class="jjk-num">${st.value} / ${st.max}</strong>
        <span class="jjk-tt-sub">${esc(L(`${st.deployed} on the scene`, `${st.deployed} en escena`))}</span></div>
      ${st.legacy !== null ? `<p class="jjk-tt-warn">${esc(L(`The old counter said ${st.legacy}; only creatures in the reserve count.`, `El contador antiguo decía ${st.legacy}; solo cuentan las criaturas de la reserva.`))}</p>` : ""}
      ${owner ? `<div class="jjk-tt-ops">${btn("open", def, "fa-box-archive", L("Open the reserve", "Abrir la reserva"))}</div>` : ""}`;
  }
  if (def.kind === "count") {
    const shown = st.max >= 99 ? `${st.value}` : `${st.value} / ${st.max}`;
    const extra = def.derived ? `<ul class="jjk-tt-derived">${def.derived(st.value, st.s, actor).map((d) => `<li>${esc(d)}</li>`).join("")}</ul>` : "";
    return `<div class="jjk-tt-count"><strong class="jjk-num">${shown}</strong>
        ${def.id==="bags" && owner ? btn("bagList",def,"fa-list",L("See each bag","Ver cada bolsa")) : ""}
        ${def.id==="bags" && owner ? btn("payBlood",def,"fa-droplet",actor.getFlag(ID,"payBloodBags") ? L("Bags first · on","Priorizar bolsas · sí") : L("Bags first · off","Priorizar bolsas · no")) : ""}
        ${def.perUse ? `<span class="jjk-tt-sub">${esc(L(`up to ${def.perUse(st.s)} per attack`, `hasta ${def.perUse(st.s)} por ataque`))}</span>` : ""}
        ${def.toggle ? `<span class="jjk-chip ${st.active ? "on gold" : ""}">${st.active ? L("Active", "Activo") : L("Inactive", "Inactivo")}</span>` : ""}</div>
      ${owner ? `<div class="jjk-tt-ops">${def.toggle ? btn("toggle", def, st.active ? "fa-stop" : "fa-play", st.active ? L("End", "Terminar") : L("Start", "Empezar")) : ""}
        ${btn("dec", def, "fa-minus", L("−1", "−1"))}${btn("inc", def, "fa-plus", L("+1", "+1"))}${quickSteps(def)}${btn("zero", def, "fa-eraser", L("Clear", "Vaciar"))}
        ${def.panel && !opts.popup && !opts.resourcesOnly ? btn("window", def, "fa-up-right-from-square", L("Open the table", "Abrir la tabla")) : ""}</div>` : ""}${extra}${opts.resourcesOnly ? "" : panelExtra(actor, def, st)}`;
  }
  if (def.kind === "stars") {
    return `<div class="jjk-tt-stars">${def.names.map((n) => `<div class="jjk-tt-star"><span><i class="fas fa-star" aria-hidden="true"></i> ${n}</span>
        <strong class="jjk-num">${st.counts[n]}/${st.max}</strong>
        ${owner ? `${btn("dec", def, "fa-minus", `${n} −1`, `data-arg="${n}"`)}${btn("inc", def, "fa-plus", `${n} +1`, `data-arg="${n}"`)}` : ""}</div>`).join("")}</div>`;
  }
  if (def.kind === "toggles") {
    return `<div class="jjk-tt-toggles">${def.names.map((n, i) => `<button type="button" data-action="techTracker" data-tracker="${def.id}" data-op="flip" data-arg="${i}"
        class="jjk-tt-toggle ${st.on[i] ? "on" : "off"}" aria-pressed="${st.on[i]}" ${owner ? "" : "disabled"}>${esc(L(...n))}: ${st.on[i] ? L("available", "disponible") : L("lost (1 week)", "perdido (1 semana)")}</button>`).join("")}</div>`;
  }
  if (def.kind === "units") {
    const unit = L(...def.unitName);
    const rows = st.list.map((u, i) => `<li class="jjk-tt-roster-row ready">
        <span class="jjk-tt-roster-name">${esc(`${unit} ${i + 1}`)}${u.size ? ` <span class="jjk-tt-sub">${esc(u.size)}</span>` : ""}</span>
        <div class="jjk-tt-meter" role="meter" aria-label="${esc(`${unit} ${i + 1}`)}" aria-valuenow="${u.hp}" aria-valuemin="0" aria-valuemax="${u.max}">
          <span class="jjk-tt-fill" style="width:${u.max ? Math.round((u.hp / u.max) * 100) : 0}%"></span><span class="jjk-tt-num">${u.hp} / ${u.max}</span></div>
        ${owner ? `${btn("hit", def, "fa-burst", L("Damage", "Dañar"), `data-arg="${i}"`)}${btn("remove", def, "fa-trash", L("Remove", "Quitar"), `data-arg="${i}"`)}` : ""}</li>`).join("");
    return `<p class="jjk-tt-sub">${esc(L(`${st.list.length} of ${st.limit}`, `${st.list.length} de ${st.limit}`))}</p>
      <ul class="jjk-tt-roster jjk-tt-units">${rows || `<li class="jjk-tt-empty">${esc(L("None yet.", "Ninguno todavía."))}</li>`}</ul>
      ${owner ? `<div class="jjk-tt-ops">${btn("unit", def, "fa-plus", L("Add construct", "Añadir constructo"))}${st.list.length ? btn("zero", def, "fa-eraser", L("Clear", "Vaciar")) : ""}</div>` : ""}`;
  }
  if (def.kind === "roster") {
    const row = (e, i) => `<li class="jjk-tt-roster-row ${e.state}">
        <span class="jjk-tt-roster-name">${esc(e.name)}</span><span class="jjk-tt-sub">${def.entries ? (e.name === "Divine Dogs" ? L("1 CE per dog (1 or 2)", "1 EM por perro (1 o 2)") : e.cost ? L(`${e.cost} CE`, `${e.cost} EM`) : L("free", "gratis")) : L(`CR ${e.cost}`, `VD ${e.cost}`)}</span>
        ${owner ? `<button type="button" class="jjk-tt-state" data-action="techTracker" data-tracker="${def.id}" data-op="cycle" data-arg="${def.entries ? esc(e.name) : i}">${esc(L(...STATE_LABEL[e.state]))}</button>`
          : `<span class="jjk-tt-state">${esc(L(...STATE_LABEL[e.state]))}</span>`}
        ${owner && !def.entries ? btn("remove", def, "fa-trash", L("Remove", "Quitar"), `data-arg="${i}"`) : ""}</li>`;
    // 2.94: a fixed roster (Ten Shadows) folds its untamed entries so the panel shows what you can summon first.
    const fold = def.entries && def.states?.includes("untamed");
    const rows = st.list.map((e, i) => (fold && e.state === "untamed" ? "" : row(e, i))).join("");
    const waiting = fold ? st.list.map((e, i) => (e.state === "untamed" ? row(e, i) : "")).join("") : "";
    const foldKey = `ref:roster:${def.id}`;
    const untamed = waiting ? `<details class="jjk-tt-roster-more"${!rows || isOpen(viewPrefs(), foldKey) ? " open" : ""}><summary data-action="techTracker" data-tracker="view" data-op="fold" data-arg="${foldKey}">${esc(L(`Untamed (${st.list.filter((e) => e.state === "untamed").length})`, `Sin domar (${st.list.filter((e) => e.state === "untamed").length})`))}</summary>
      <ul class="jjk-tt-roster">${waiting}</ul></details>` : "";
    const head = [st.limit !== null ? L(`Out: ${st.out}/${st.limit}`, `Fuera: ${st.out}/${st.limit}`) : "",
      st.threshold ? L(`Consumed: ${st.list.length} (save every ${st.threshold})`, `Consumidos: ${st.list.length} (salvación cada ${st.threshold})`) : ""].filter(Boolean).join(" · ");
    return `${head ? `<p class="jjk-tt-sub">${esc(head)}</p>` : ""}${rows || !untamed ? `<ul class="jjk-tt-roster">${rows || `<li class="jjk-tt-empty">${esc(L("None yet.", "Ninguno todavía."))}</li>`}</ul>` : ""}${untamed}
      ${owner && def.free ? `<div class="jjk-tt-ops">${btn("add", def, "fa-plus", L("Add spirit", "Añadir espíritu"))}</div>` : ""}`;
  }
  return "";
}

/* ------------------------------------------------------------------ 2.86: pop-up table for one tracker */
/* ------------------------------------------------------------------ 2.87: view preferences (this client only) */
// Size and position of each kind of pop-up, text scale of each table and folded sections, in the client setting
// techTrackerView (kept in memory when the setting is not registered, as in tests).
const VIEW_KEY = "techTrackerView";
export const SCALE = { min: 0.8, max: 1.6, step: 0.1 };
let viewMemory = {}, saveTimer = null, writing = null;
export function viewPrefs() {
  // Include pending drags when another table moves or the user zooms before the debounce ends.
  if (saveTimer || writing) return JSON.parse(JSON.stringify(viewMemory));
  try { const v = game.settings.get(ID, VIEW_KEY); return v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : {}; } catch { return JSON.parse(JSON.stringify(viewMemory)); }
}
setViewReader(viewPrefs);
async function saveView(prefs) {
  clearTimeout(saveTimer);
  saveTimer = null;
  viewMemory = prefs;
  const write = async () => {
    try { await game.settings.set(ID, VIEW_KEY, prefs); } catch { /* unregistered: memory only */ }
  };
  const current = writing ? writing.then(write) : write();
  writing = current;
  await current;
  if (writing === current) writing = null;
}
/** Text scale of a table scope ("inline" for the JJK panel, else the pop-up's tracker id), clamped (pure, tested). */
export function scaleOf(prefs, scope) {
  const n = Number(prefs?.scale?.[scope]);
  return Number.isFinite(n) ? Math.min(SCALE.max, Math.max(SCALE.min, Math.round(n * 10) / 10)) : 1;
}
export function nextScale(current, op) {
  const n = op === "zoomIn" ? current + SCALE.step : op === "zoomOut" ? current - SCALE.step : 1;
  return Math.min(SCALE.max, Math.max(SCALE.min, Math.round(n * 10) / 10));
}
const FOLD_DEFAULT = { panel: true, guide: false };
// Reference tables inside a technique table ("ref:…") start folded.
export const isOpen = (prefs, key) => (typeof prefs?.open?.[key] === "boolean" ? prefs.open[key] : FOLD_DEFAULT[key] ?? !String(key).startsWith("ref:"));
/** Text size controls for a scope; windows also get a size reset. */
function zoomBar(scope, { windowed = false, prefs = viewPrefs() } = {}) {
  const scale = scaleOf(prefs, scope);
  const b = (op, icon, label, disabled = false) => `<button type="button" data-action="techTracker" data-tracker="view" data-op="${op}" data-arg="${esc(scope)}"
    aria-label="${esc(label)}" data-tooltip="${esc(label)}" ${disabled ? "disabled" : ""}><i class="fas ${icon}" aria-hidden="true"></i></button>`;
  return `<div class="jjk-tt-zoom" role="group" aria-label="${esc(L("Table size", "Tamaño de la tabla"))}">
    ${b("zoomOut", "fa-magnifying-glass-minus", L("Smaller text", "Texto más pequeño"), scale <= SCALE.min)}
    <span class="jjk-tt-sub jjk-num" aria-live="polite">${Math.round(scale * 100)} %</span>
    ${b("zoomIn", "fa-magnifying-glass-plus", L("Larger text", "Texto más grande"), scale >= SCALE.max)}
    ${b("zoomReset", "fa-text-height", L("Normal text size", "Tamaño de texto normal"), scale === 1)}
    ${windowed ? b("sizeReset", "fa-up-right-and-down-left-from-center", L("Reset the window size", "Restablecer el tamaño de la ventana")) : ""}</div>`;
}
/** Redraw every JJK panel and pop-up table after a view change. */
function redrawViews(scope) {
  for (const app of foundry.applications?.instances?.values?.() ?? []) {
    if (!app?.rendered) continue;
    if (TrackerWindow && app instanceof TrackerWindow) {
      if (app.trackerId === scope || scope === "all") app.render();
    } else if ((scope === "inline" || scope === "all") && !app._busy && /JJKPanel/.test(app.constructor?.name ?? "")) app.render();
  }
}
/** View actions (text size, folding, window size): any viewer, nothing on the actor changes. */
async function viewAct(dataset) {
  const prefs = viewPrefs(), scope = String(dataset.arg ?? "inline");
  if (["zoomIn", "zoomOut", "zoomReset"].includes(dataset.op)) {
    prefs.scale = { ...(prefs.scale ?? {}), [scope]: nextScale(scaleOf(prefs, scope), dataset.op) };
  } else if (dataset.op === "fold") {
    prefs.open = { ...(prefs.open ?? {}), [scope]: !isOpen(prefs, scope) };
  } else if (dataset.op === "sizeReset") {
    if (prefs.windows) delete prefs.windows[scope];
    for (const app of foundry.applications?.instances?.values?.() ?? []) {
      if (TrackerWindow && app instanceof TrackerWindow && app.trackerId === scope) app.setPosition?.({ width: 460, height: "auto" });
    }
  } else return false;
  await saveView(prefs);
  redrawViews(dataset.op === "fold" ? (scope.startsWith("ref:") ? "all" : "inline") : scope);
  return true;
}
function rememberWindow(trackerId, pos) {
  const keep = ["width", "height", "left", "top"].filter((k) => pos?.[k] != null && Number.isFinite(Number(pos[k])));
  if (!keep.length) return;
  viewMemory = viewPrefs();
  viewMemory.windows = { ...(viewMemory.windows ?? {}), [trackerId]: { ...viewMemory.windows?.[trackerId], ...Object.fromEntries(keep.map((k) => [k, Math.round(Number(pos[k]))])) } };
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveView(viewMemory).catch(() => null), 400);
}

let TrackerWindow = null;
// Synthetic actors share the base actor id. Their scene and token UUID select the actual sheet.
const windowId = (actor, id) => {
  const key = actor?.isToken && actor.uuid ? actor.uuid.replaceAll(".", "-") : actor?.id;
  return `jjk5e-tracker-${key}-${id}`;
};
const dismissed = new Set();

// Per-window navigation. Nothing is saved to the actor or shared across tokens.
const searches = new WeakMap();
const offsets = new WeakMap();
function restoreGuide(app, content) {
  saveGuide(app, content);
  const tab = content.querySelector?.(".jjk-tabs button.active")?.dataset?.tab;
  offsets.set(app, { tab, top: content.scrollTop, left: content.scrollLeft });
}
const searchText = text => String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function trackerMatch(text, query, activation, selected) {
  if (selected && activation !== selected) return false;
  return matchNormalized(searchText(text), searchText(query));
}
function matchNormalized(haystack, needle) {
  if (!needle) return true;
  if (/^\d+\+?\s*(ce|em)$/.test(needle)) {
    const cost = needle.match(/^\d+/)[0];
    return haystack.match(/\b\d+\+?\s*(?:ce|em)\b/g)?.some(hit => hit.match(/^\d+/)[0] === cost) ?? false;
  }
  return needle.split(/\s+/).every(word => haystack.includes(word));
}
export function bindTrackerSearch(app, content) {
  if (!content?.querySelectorAll) return;
  if (!searches.has(app)) searches.set(app, {});
  const state = searches.get(app);
  const last = offsets.get(app);
  offsets.delete(app);
  const navigating = !!app.guideTarget || !!app._focusTab;
  const zoom = content.querySelector?.(".jjk-tt-zoom");
  const popup = content.querySelector?.(".jjk-tt-popup");
  if (popup && zoom) {
    const scale = Number(popup.style.zoom) || 1;
    popup.style.setProperty("--tt-top", ((zoom.offsetHeight || 32) / scale) + "px");
  }
  const actor = app.actor;
  if (actor?.isOwner) {
    for (const popup of content.querySelectorAll(".jjk-tt-popup:not([data-tracker='guide'])")) popup.prepend(combatStrip(actor));
    for (const b of content.querySelectorAll(".jjk-ttg-companions")) b.onclick = () => game.modules.get(ID)?.api?.openSummons?.(actor);
  }
  for (const root of content.querySelectorAll(".jjk-tt-guide, .jjk-tt-panel, .jjk-tt-roster")) {
    const roster = root.matches(".jjk-tt-roster");
    const guide = root.matches(".jjk-tt-guide");
    const rows = [...root.querySelectorAll(guide ? ".jjk-tt-guide-use" : roster ? ".jjk-tt-roster-row" : ".jjk-tt-odds tbody tr")];
    if (!rows.length || (!guide && rows.length < 5)) continue;
    const key = guide ? "guide" : root.className + root.closest("[data-tracker]")?.dataset.tracker;
    const prefs = state[key] ??= { query: "", kind: "" };
    const groups = [...root.querySelectorAll(guide ? ".jjk-tt-guide-item" : ".jjk-tt-odds")];
    const entries = rows.map(row => {
      const group = roster ? root : row.closest(guide ? ".jjk-tt-guide-item" : "table");
      const label = group.querySelector(guide ? "strong" : "caption")?.textContent;
      // 3.1: el nombre completo (title) sigue siendo buscable aunque la fila lo muestre abreviado.
      const text = [...row.children].map(el => el.textContent).concat(guide ? [row.title ?? ""] : []).join(" ");
      return { el: guide ? row.parentElement : row, group, text: (label ?? "") + " " + text, kind: row.dataset.activation };
    });
    const bar = document.createElement("div");
    bar.className = "jjk-tt-search";
    const placeholder = guide ? L("Search abilities or CE", "Buscar habilidad o EM") : L("Search table", "Buscar en la tabla");
    const reset = L("Clear filters", "Limpiar filtros");
    bar.innerHTML = `<input type="search" aria-label="${placeholder}" placeholder="${placeholder}">
      <select aria-label="${L("Activation", "Tipo de acción")}"><option value="">${L("All actions", "Todas las acciones")}</option></select>
      <button type="button" aria-label="${reset}" title="${reset}">×</button><span role="status"></span>`;
    const input = bar.querySelector("input"), select = bar.querySelector("select");
    const clear = bar.querySelector("button"), count = bar.querySelector("span");
    const types = new Map(rows.map(row => [row.dataset.activation, row.dataset.when]).filter(([id, name]) => id && name));
    for (const [id, name] of types) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = name;
      select.add(option);
    }
    select.hidden = types.size < 2;
    select.value = !select.hidden && types.has(prefs.kind) ? prefs.kind : "";
    input.value = prefs.query;
    const apply = () => {
      prefs.query = input.value;
      prefs.kind = select.value;
      const visible = new Set();
      let n = 0;
      const needle = searchText(prefs.query);
      for (const entry of entries) {
        if (entry.indexedText !== entry.text) {
          entry.indexedText = entry.text;
          entry.normalized = searchText(entry.text);
        }
        entry.el.hidden = !!entry.excluded || (!!prefs.kind && entry.kind !== prefs.kind) || !matchNormalized(entry.normalized, needle);
        if (!entry.el.hidden) { visible.add(entry.group); n++; }
      }
      for (const group of groups) group.hidden = !visible.has(group);
      count.textContent = n ? n + " / " + rows.length : L("No matches", "Sin resultados");
      clear.disabled = !prefs.query && !prefs.kind;
    };
    input.addEventListener("input", apply);
    select.addEventListener("change", apply);
    clear.addEventListener("click", () => { input.value = select.value = ""; apply(); input.focus(); });
    input.addEventListener("keydown", ev => {
      if (ev.key === "Enter") ev.preventDefault();
      if (ev.key === "Escape" && !clear.disabled) { ev.preventDefault(); ev.stopPropagation(); clear.click(); }
    });
    root.before(bar);
    apply();
    if (guide && actor?.isOwner) {
      try { bindGuide({app,root,bar,entries,input,apply,actor,host:content}); }
      catch (err) { console.warn("jjk5e | technique guide",err); }
    }
  }
  if (last && !navigating && last.tab === content.querySelector?.(".jjk-tabs button.active")?.dataset?.tab) {
    content.scrollTop = last.top;
    content.scrollLeft = last.left;
  }
}
function trackerWindowClass() {
  if (TrackerWindow) return TrackerWindow;
  TrackerWindow = class JJKTrackerWindow extends foundry.applications.api.ApplicationV2 {
    static DEFAULT_OPTIONS = { classes: ["jjk5e-ui", "jjk5e-tracker-window"], window: { icon: "fas fa-dice-d20", resizable: true },
      position: { width: 460, height: "auto" },
      actions: { jjkMinimize: function () { return this.minimized ? this.maximize() : this.minimize(); },
        techTracker: async function (event, target) {
        if (target.tagName === "SUMMARY") event?.preventDefault?.();
        if (target.disabled) return;
        target.disabled = true;
        try { await act(this.actor, { ...target.dataset }); } finally { target.disabled = false; }
      } } };
    constructor(actor, trackerId, options = {}) {
      // 2.87: each kind of table reopens with the size and place the user left it at.
      const saved = viewPrefs().windows?.[trackerId];
      super({ ...options, id: windowId(actor, trackerId), ...(saved ? { position: { width: 460, height: "auto", ...saved } } : {}) });
      this.actor = actor; this.trackerId = trackerId; this.sized = !!saved?.height;
    }
    setPosition(position) {
      const out = super.setPosition?.(position) ?? position;
      if (this.rendered && this.positioned) rememberWindow(this.trackerId, out);
      return out;
    }
    _onFirstRender(context, options) {
      super._onFirstRender?.(context, options);
      // A long table opens at most 85 % of the screen tall and scrolls inside; the user can resize it freely.
      const max = Math.round((globalThis.innerHeight || 900) * 0.85);
      if (!this.sized && (this.element?.offsetHeight ?? 0) > max) super.setPosition?.({ height: max });
      this.positioned = true;
    }
    get title() {
      if (VIEWS[this.trackerId]) return `${this.actor?.name ?? ""} — ${viewTitle(this.actor, this.trackerId)}`;
      const def = trackersFor(this.actor).find((d) => d.id === this.trackerId);
      return `${this.actor?.name ?? ""} — ${def ? L(...def.label) : "JJK 5e"}`;
    }
    // 3.17.1: a visible minimise button beside the close button (double-clicking the title still works).
    async _renderFrame(options) {
      const frame = await super._renderFrame(options);
      const close = frame?.querySelector?.('.window-header [data-action="close"]');
      if (close && !frame.querySelector('[data-action="jjkMinimize"]')) {
        const label = L("Minimize", "Minimizar");
        close.insertAdjacentHTML("beforebegin", `<button type="button" class="header-control icon fa-solid fa-window-minimize" data-action="jjkMinimize" data-tooltip="${esc(label)}" aria-label="${esc(label)}"></button>`);
      }
      return frame;
    }
    async _renderHTML() { return trackerWindowBody(this.actor, this.trackerId); }
    _replaceHTML(result, content) { restoreGuide(this,content); content.innerHTML = result; bindTrackerSearch(this, content); }
    _onClose(options) { dismissed.add(this.id); return super._onClose?.(options); }
  };
  return TrackerWindow;
}
/** Content of a pop-up table (pure: also rendered by the size checks). */
export function trackerWindowBody(actor, trackerId) {
  if (VIEWS[trackerId]) {
    const body = VIEWS[trackerId](actor);
    return body ? `${zoomBar(trackerId, { windowed: true })}<section class="jjk-tt jjk-tt-popup" data-tracker="${trackerId}" style="zoom: ${scaleOf(viewPrefs(), trackerId)}">${body}</section>`
      : `<p class="jjk-tt-empty">${esc(L("This character no longer has this technique.", "Este personaje ya no tiene esta técnica."))}</p>`;
  }
  const def = trackersFor(actor).find((d) => d.id === trackerId);
  if (!def) return `<p class="jjk-tt-empty">${esc(L("This character no longer has this resource.", "Este personaje ya no tiene este recurso."))}</p>`;
  return `${zoomBar(trackerId, { windowed: true })}<section class="jjk-tt jjk-tt-popup" data-tracker="${def.id}" style="zoom: ${scaleOf(viewPrefs(), trackerId)}">${trackerBody(actor, def, { popup: true })}
    ${def.hint ? `<p class="hint">${esc(L(...def.hint))}</p>` : ""}</section>`;
}
/** Open (or bring forward) the pop-up table of one tracker. `auto` respects a window the user closed this session. */
export function openTrackerWindow(actor, trackerId, { auto = false, locate = null } = {}) {
  if (!actor) return null;
  if (VIEWS[trackerId] ? !(trackerId === "guide" ? hasGuide(actor) : hasTechniqueTable(actor)) : !trackersFor(actor).some((d) => d.id === trackerId && d.panel)) return null;
  const id = windowId(actor, trackerId);
  const open = foundry.applications?.instances?.get?.(id);
  if (open) { if (locate) open.guideTarget=locate; open.render({ force: !auto }); if (!auto) open.bringToFront?.(); return open; }
  if (auto && dismissed.has(id)) return null;
  dismissed.delete(id);
  const Win = trackerWindowClass();
  const app = new Win(actor, trackerId);
  app.guideTarget=locate;
  app.render({ force: true });
  return app;
}
// One pass over the currently open windows per burst, even in large combats.
// Resolve the latest synthetic actor by token UUID, never by base actor ID.
// Solo ignoramos cambios de organización. Un dato desconocido puede afectar una técnica.
const directoryFields = new Set(["_id", "_stats", "folder", "sort"]);
function directoryOnly(changes) {
  const keys = Object.keys(changes ?? {});
  return keys.length > 0 && keys.every(key => directoryFields.has(key));
}
let refreshBatch = new Map();
let flushTimer = null;
let choiceCount = 0;
const activeChoices = new WeakMap();
function refreshWindows(actor, panel = false) {
  if (!actor || (!TrackerWindow && !panel && !choiceCount)) return;
  const key = actor.uuid || actor;
  refreshBatch.set(key, { actor, panel: panel || !!refreshBatch.get(key)?.panel });
  if (flushTimer === null) flushTimer = setTimeout(flushWindows, 50);
}
function flushWindows() {
  flushTimer = null;
  const changed = refreshBatch;
  refreshBatch = new Map();
  const summoners = new Set();
  for (const {actor} of changed.values()) {
    const owner = actor.flags?.jjk5e?.summon?.summonerUuid ?? actor.token?.flags?.jjk5e?.summon?.summonerUuid;
    if (owner) summoners.add(owner);
  }
  for (const app of foundry.applications?.instances?.values?.() ?? []) {
    if (!app?.rendered) continue;
    const choice = activeChoices.get(app);
    if (choice) {
      const current = app.item?.actor;
      if (!current || !changed.has(current.uuid || current)) continue;
      if (!current.isOwner || !current.items.get(app.item.id) || mainTechnique(current) !== choice.tech) {
        app.close?.();
      } else if (choice.menu.isConnected && !choice.element.querySelector("[aria-busy=true]")) {
        refreshChoice(app, choice.element, choice.menu);
      }
      continue;
    }
    const popup = TrackerWindow && app instanceof TrackerWindow;
    if (!popup && !/JJKPanel/.test(app.constructor?.name ?? "")) continue;
    const actor = app.actor;
    if (!actor) continue;
    const update = changed.get(actor.uuid || actor);
    if (popup) {
      if (update) app.actor = update.actor;
      else if (!summoners.has(actor.uuid)) continue;
    } else if (!update?.panel || app._busy) continue;
    app.render();
  }
}
const popupWanted = (actor) => {
  try { if (game.settings.get(ID, "techTrackerPopup") === false) return false; } catch { /* unregistered */ }
  return writer(actor);
};

// Check eligibility without generating hidden rows or binding their handlers.
function hasGuide(actor) {
  const tech = mainTechnique(actor);
  if (!tech) return false;
  for (const item of actor.items ?? []) {
    if (item.flags?.[ID]?.technique === tech && item.system?.activities?.size) return true;
  }
  return false;
}
// D&D5e resolves the original Item.use promise through its "choose" action.
// Render the table inside that dialog. Never call activity.use or spend resources here.
export function choiceTable(item) {
  const actor = item?.actor, flags = item?.flags?.[ID];
  if (!actor?.isOwner || !flags?.technique) return "";
  // A copied feature belongs to its original family. Never show that family's
  // unowned actions, counters or scaling to the caster.
  if (flags.copied) return techniqueGuide(actor, item);
  if (flags.technique !== mainTechnique(actor)) return "";
  // 3.17: inverse techniques list their own uses with the quick guide.
  if (flags.reversal) return techniqueGuide(actor, item);
  const extra = trackersFor(actor).filter(def => def.panel)
    .map(def => panelExtra(actor, def, readState(actor, def))).join("");
  return choiceCounters(actor) + (extra || techniquePanel(actor) || techniqueGuide(actor, item));
}

/** 3.19: the technique's own counters (Expectation, Jin charges, Miracles…) at the top of the selector, with working buttons. */
export function choiceCounters(actor) {
  const defs = trackersFor(actor);
  if (!defs.length) return "";
  return `<div class="jjk-choice-counters">${defs.map((def) => `<section class="jjk-tt jjk-choice-counter" data-tracker="${def.id}">
    <h4>${esc(L(...def.label))}</h4>${trackerBody(actor, def, { resourcesOnly: true, popup: true })}</section>`).join("")}</div>`;
}

// Single-activity and passive items bypass ActivityChoiceDialog entirely.
export function addTechniqueTableButtons(app, element) {
  const actor = app?.actor ?? app?.document;
  const root = element?.[0] ?? element;
  if (!root?.querySelectorAll) return;
  // Partial sheet renders can reuse a row for a new item or change permissions.
  for (const old of root.querySelectorAll(".jjk-open-tech-table")) old.remove();
  if (!actor?.isOwner || !hasTechniqueTable(actor)) return;
  const tech = mainTechnique(actor);
  for (const row of root.querySelectorAll('[data-item-id]')) {
    const item = actor.items.get(row.dataset.itemId);
    if (item?.flags?.[ID]?.technique !== tech) continue;
    const host = row.querySelector(".item-name");
    if (!host || host.querySelector(".jjk-open-tech-table")) continue;
    const button = row.ownerDocument.createElement("button");
    button.type = "button";
    button.className = "unbutton jjk-open-tech-table";
    button.title = L("Technique table", "Tabla de la técnica") + " · " + tech;
    button.setAttribute("aria-label", button.title);
    button.innerHTML = '<i class="fas fa-table" aria-hidden="true"></i>';
    button.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") event.stopPropagation();
    });
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      if (event.detail > 1 || !actor.isOwner || mainTechnique(actor) !== tech ||
          actor.items.get(row.dataset.itemId) !== item) return;
      openTrackerWindow(actor, "panel");
    });
    host.append(button);
  }
}

export function renderTechniqueChoice(app, element, { keepSize = false } = {}) {
  const menu = element?.querySelector?.("menu:has(button[data-activity-id])");
  if (!menu || menu.previousElementSibling?.classList.contains("jjk-activity-table")) return;
  const choices = new Map(Array.from(menu.querySelectorAll("button[data-activity-id]:enabled"))
    .filter(button => button.dataset.action === "choose")
    .map(button => [button.dataset.activityId, button]));
  if (!choices.size) return;
  const html = choiceTable(app.item);
  if (!html) return;
  const wrapper = menu.ownerDocument.createElement("div");
  wrapper.className = "jjk-activity-table jjk5e-ui jjk5e-tracker-window";
  wrapper.innerHTML = '<div class="jjk-tt jjk-tt-popup">' + html + '</div>';
  // Reference tables (e.g. Ten Shadows) have no action links of their own.
  const linked = new Set(Array.from(wrapper.querySelectorAll('button[data-op="use"], button[data-op="locate"]'), b => b.dataset.arg));
  const missing = new Set([...choices.keys()].filter(id => !linked.has(id)));
  if (missing.size) wrapper.firstElementChild.insertAdjacentHTML("beforeend", techniqueGuide(app.item.actor, app.item, missing));
  const covered = new Set();
  const live = new Set(wrapper.querySelectorAll('.jjk-choice-counters [data-action="techTracker"]'));
  for (const control of live) {
    control.removeAttribute("data-action");
    control.classList.add("jjk-choice-live");
  }
  for (const control of wrapper.querySelectorAll('[data-action="techTracker"]')) {
    const { op, arg } = control.dataset;
    control.removeAttribute("data-action");
    if (op === "fold") continue; // native details
    const native = choices.get(arg);
    if (!native || !["use", "locate"].includes(op)) {
      // Other features may be listed for reference, but cannot be selected on this item.
      if (control.closest(".jjk-tt-uses")) control.remove();
      else control.replaceWith(control.textContent);
      continue;
    }
    // Disabled table actions must never be reintroduced through the guide or menu.
    covered.add(arg);
    control.dataset.activityId = arg;
    if (native.disabled || native.getAttribute?.("aria-disabled")==="true") {
      control.disabled = true;
      if (native.title) control.title = native.title;
    }
    if (!control.disabled) control.dataset.action = native.dataset.action;
    if (op === "locate" && !control.disabled) control.removeAttribute("title");
    const uses = native.querySelector(".uses");
    if (uses) control.append(" ", uses.cloneNode(true));

  }
  for (const button of wrapper.querySelectorAll(".jjk-ttg-companions")) button.remove();
  for (const group of wrapper.querySelectorAll(".jjk-tt-uses:empty")) {
    (group.closest("details") ?? group).remove();
  }
  if (!covered.size && !live.size && !wrapper.querySelector("table")) return;
  const item = app.item, actor = item.actor, tech = mainTechnique(actor);
  tidyChoice(wrapper, actor);
  bindChoiceTools(app, wrapper, item, async () => {
    const view = menu.ownerDocument.defaultView;
    const width = Math.min(560, Math.max(1,view.innerWidth-24));
    app.setPosition?.({width,height:"auto",left:(view.innerWidth-width)/2});
    await viewAct({op:"sizeReset",arg:"choice"});
  });
  wrapper.addEventListener("click", async event => {
    const counter = event.target.closest?.("button.jjk-choice-live");
    if (counter) {
      event.preventDefault();
      event.stopPropagation();
      if (counter.disabled || !actor.isOwner || mainTechnique(actor) !== tech || !actor.items.get(item.id)) return;
      counter.disabled = true;
      counter.setAttribute("aria-busy","true");
      try {
        await act(actor, { ...counter.dataset });
      } catch (error) {
        console.warn(ID + " | counter", error);
        globalThis.ui?.notifications?.warn?.(L("Check the counter before retrying.", "Revisa el contador antes de repetir la operación."));
      } finally { counter.disabled = false; counter.removeAttribute("aria-busy"); }
      if (wrapper.parentElement && !wrapper.querySelector("[aria-busy=true]") && actor.isOwner && mainTechnique(actor) === tech) refreshChoice(app, element, menu);
      return;
    }
    const button = event.target.closest?.("button[data-activity-id]");
    if (!button) return;
    const activity = item.system.activities.get(button.dataset.activityId);
    if (wrapper.querySelector("[aria-busy=true]") || event.detail > 1 || button.disabled || !actor.isOwner || mainTechnique(actor) !== tech ||
        !actor.items.get(item.id) || !activity || activity.canUse === false) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  menu.before(wrapper);
  if (app.addEventListener) {
    if (!activeChoices.has(app)) {
      choiceCount++;
      app.addEventListener("close", () => {
        if (activeChoices.delete(app)) choiceCount--;
      }, { once:true });
    }
    activeChoices.set(app, {element,menu,tech});
  }
  // Keep unrepresented options, including additional activities from other modules.
  // Covered options leave the menu but are kept, so the selector can be rebuilt after a counter changes.
  menu.jjkCovered = [...(menu.jjkCovered ?? []), ...[...covered].map(id => choices.get(id).closest("li")).filter(Boolean)];
  for (const li of menu.jjkCovered) li.remove();
  if (!menu.querySelector("button")) menu.style.display = "none";
  // Detached sheets have their own viewport. Never expand past its edges.
  // 3.18: the user can resize the selector; it reopens at the size they left it.
  if (keepSize) return;
  const view = menu.ownerDocument.defaultView;
  const saved = viewPrefs().windows?.choice ?? {};
  const width = Math.min(Number(saved.width) || 560, Math.max(1, view.innerWidth - 24));
  const height = Number(saved.height) ? Math.min(Number(saved.height), Math.max(1, view.innerHeight - 16)) : "auto";
  app.setPosition?.({ width, height, left: (view.innerWidth - width) / 2 });
  resizableChoice(app);
}

/** Rebuilds the table after a counter changed (the new value changes the odds and the buttons). */
function refreshChoice(app, element, menu) {
  const box = element?.querySelector?.(".window-content");
  const top = box?.scrollTop ?? 0;
  const field = element.querySelector(".jjk-choice-tools input");
  const query = field?.value;
  const focused = field && field.ownerDocument.activeElement === field;
  const cursor = field?.selectionStart;
  const history = element.querySelector(".jjk-choice-tools details")?.open;
  element.querySelector(".jjk-activity-table")?.remove();
  for (const li of menu.jjkCovered ?? []) menu.append(li);
  menu.jjkCovered = [];
  menu.style.display = "";
  renderTechniqueChoice(app, element, { keepSize: true });
  if (query || focused) {
    const input = element.querySelector(".jjk-choice-tools input");
    if (input) { input.value = query; input.oninput?.(); }
    if (input && focused) { input.focus({preventScroll:true}); input.setSelectionRange(cursor,cursor); }
  }
  const details = element.querySelector(".jjk-choice-tools details");
  if (history && details) details.open = true;
  if (box) box.scrollTop = top;
}

/** 3.18: fewer things open at once. Actions stay visible; reference tables and automatic effects fold away. */
function tidyChoice(wrapper, actor) {
  const doc = wrapper.ownerDocument;
  for (const details of wrapper.querySelectorAll("details:has(button[data-activity-id])")) details.open = true;
  // Reference tables open as the user last left them (shared with the panel and the pop-up tables).
  for (const details of wrapper.querySelectorAll("details.jjk-tt-ref")) {
    if (details.querySelector("button[data-activity-id]")) continue;
    const key = details.querySelector(":scope > summary")?.dataset.arg;
    if (!key?.startsWith("ref:")) continue;
    details.open = isOpen(viewPrefs(), key);
    details.addEventListener("toggle", () => {
      if (details.open !== isOpen(viewPrefs(), key)) act(actor, { tracker: "view", op: "fold", arg: key }).catch(() => null);
    });
  }
  // Effects that apply on their own are listed once, folded, at the end.
  const autos = [...wrapper.querySelectorAll(".jjk-tt-guide li:has(> button.is-auto)")];
  if (autos.length) {
    const fold = doc.createElement("details");
    fold.className = "jjk-tt-ref jjk-choice-auto";
    fold.innerHTML = `<summary><span>${esc(L("Applied for you", "Se aplican solos"))}</span><span class="jjk-tt-count">${autos.length}</span></summary><p class="jjk-tt-ref-note">${esc(L("The module rolls or applies these when the technique calls for them. You don't need to pick them.", "El módulo los tira o aplica cuando la técnica lo pide. No hace falta elegirlos."))}</p><ul class="jjk-tt-guide jjk-choice-auto-list"></ul>`;
    const list = fold.querySelector("ul");
    for (const li of autos) {
      const owner = li.closest(".jjk-tt-guide-item")?.querySelector(":scope > strong")?.textContent;
      const button = li.querySelector("button");
      if (owner && button && !button.title.includes(owner)) button.title = `${owner} · ${button.title}`;
      list.append(li);
    }
    for (const item of wrapper.querySelectorAll(".jjk-tt-guide-item")) if (!item.querySelector("li")) item.remove();
    for (const guide of wrapper.querySelectorAll(".jjk-tt-guide:not(.jjk-choice-auto-list)")) if (!guide.querySelector("li")) guide.remove();
    wrapper.firstElementChild.append(fold);
  }
  const hint = doc.createElement("p");
  hint.className = "jjk-choice-hint";
  hint.textContent = L("Pick an action to use it. Hover over it to see its details.", "Elige una acción para usarla. Pasa el ratón por encima para ver sus detalles.");
  wrapper.prepend(hint);
}

/** Corner grip on the selector window; its size is remembered like the pop-up tables. */
function resizableChoice(app) {
  const el = app.element;
  if (!el?.classList || el.classList.contains("jjk-choice-resizable")) return;
  el.classList.add("jjk-choice-resizable");
  const View = el.ownerDocument?.defaultView;
  if (!View?.ResizeObserver) return;
  let first = true;
  const observer = new View.ResizeObserver(([entry]) => {
    if (first) { first = false; return; }
    if (!el.isConnected) { observer.disconnect(); return; }
    const box = entry.target.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) rememberWindow("choice", { width: box.width, height: box.height });
  });
  observer.observe(el);
  app.addEventListener?.("close", () => observer.disconnect(), { once: true });
}

export function panelSection(actor, { resourcesOnly = false } = {}) {
  const defs = trackersFor(actor);
  // 2.86: a technique table (Amber, Blood, Deadly Sentencing) and the quick guide of every technique.
  const table = !resourcesOnly && hasTechniqueTable(actor), guide = !resourcesOnly && hasGuide(actor);
  if (!defs.length && !table && !guide) return "";
  const pop = (id) => (actor?.isOwner ? `<button type="button" class="jjk-tt-pop" data-action="techTracker" data-tracker="${id}" data-op="window"
    aria-label="${esc(L("Open the table", "Abrir la tabla"))}" data-tooltip="${esc(L("Open the table", "Abrir la tabla"))}"><i class="fas fa-up-right-from-square" aria-hidden="true"></i></button>` : "");
  const prefs = viewPrefs();
  const fold = (key, title, body) => `<details class="jjk-tt jjk-tt-fold" data-tracker="${key}" ${isOpen(prefs, key) ? "open" : ""}>
    <summary data-action="techTracker" data-tracker="view" data-op="fold" data-arg="${key}">${esc(title)}</summary>
    <div class="jjk-tt-fold-tools">${pop(key)}</div>${body}</details>`;
  return `<fieldset class="jjk-tech-trackers" style="zoom: ${scaleOf(prefs, "inline")}"><legend>${esc(techniqueOf(actor) ?? mainTechnique(actor))}</legend>
    ${zoomBar("inline", { prefs })}
    ${guide && actor?.isOwner ? `<button type="button" class="jjk-ttg-btn" data-action="techTracker" data-tracker="guide" data-op="window">${L("Open quick guide","Abrir guía rápida")}</button>` : ""}
    ${table ? fold("panel", L("Technique table", "Tabla de la técnica"), isOpen(prefs, "panel") ? techniquePanel(actor) : "") : ""}
    ${defs.map((def) => `<section class="jjk-tt" data-tracker="${def.id}"><h4>${esc(L(...def.label))}</h4>${trackerBody(actor, def, { resourcesOnly })}
      ${def.hint ? `<p class="hint">${esc(L(...def.hint))}</p>` : ""}</section>`).join("")}
    ${guide ? fold("guide", L("Quick guide: every use of the technique", "Guía rápida: todos los usos de la técnica"), isOpen(prefs, "guide") ? techniqueGuide(actor) : "") : ""}</fieldset>`;
}
/** Pseudo-trackers with a pop-up: the technique table and the quick guide. */
function panelWithControls(actor) {
  if (!hasTechniqueTable(actor)) return "";
  const panel=techniquePanel(actor);
  if (!panel) return "";
  const controls=trackersFor(actor).map(def=>`<section class="jjk-tt" data-tracker="${esc(def.id)}"><h4>${esc(L(...def.label))}</h4>${trackerBody(actor,def,{popup:true})}</section>`);
  return controls.join("")+panel;
}
const VIEWS = { panel: panelWithControls, guide: (a) => techniqueGuide(a) };
const viewTitle = (actor, id) => (id === "guide" ? L(`Guide: ${mainTechnique(actor)}`, `Guía: ${mainTechnique(actor)}`) : String(mainTechnique(actor) ?? "JJK 5e"));

/** Panel action: data-tracker, data-op and data-arg on the clicked control. */
// Serialize reads and writes, not just update(). Never retry a timed-out GM
// request on the player: the original update may already have been committed.
const mutations = new Map();
const counterQuery = "jjk5e.counterStep";
const receipts = new Map();
export function serializeTracker(actor, task) {
  const key = actor.uuid || actor;
  const previous = mutations.get(key) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(task);
  mutations.set(key, next);
  return next.finally(() => { if (mutations.get(key) === next) mutations.delete(key); });
}
function simpleStep(def, op, arg) {
  return def?.kind === "count" && (["inc","dec","zero"].includes(op) ||
    (op === "toggle" && !!def.toggle) ||
    (op === "add" && Number.isFinite(Number(arg)) && def.quick?.includes(Number(arg))));
}
export async function handleCounterStep(msg, { user } = {}) {
  if (!user?.active || !game.user.isGM || game.users.activeGM?.id !== game.user.id ||
      !/^[a-zA-Z0-9]{16}$/.test(msg?.id ?? "") ||
      !/^(Actor\.[a-zA-Z0-9_-]+|Scene\.[a-zA-Z0-9_-]+\.Token\.[a-zA-Z0-9_-]+\.Actor\.[a-zA-Z0-9_-]+)$/.test(msg.actorUuid)) return false;
  const actor = await fromUuid(msg.actorUuid);
  if (!actor?.testUserPermission?.(user,"OWNER") || actor.uuid !== msg.actorUuid) return false;
  const key = [user.id, actor.uuid, msg.id].join(":");
  if (receipts.has(key)) return receipts.get(key);
  const job = serializeTracker(actor, () => {
    const def = defOf(actor, msg.tracker);
    if (!actor.testUserPermission(user, "OWNER") || mainTechnique(actor) !== msg.tech ||
        !simpleStep(def, msg.op, msg.arg)) return false;
    return write(actor, def, applyOp(actor, def, msg.op, msg.arg));
  });
  receipts.set(key, job);
  try { return await job; }
  finally { if (receipts.size > 256) receipts.delete(receipts.keys().next().value); }
}

export async function act(actor, dataset = {}) {
  if (dataset.tracker === "view") return viewAct(dataset);
  if (VIEWS[dataset.tracker]) {
    if (!actor?.isOwner) return false;
    if (dataset.op === "locate" && dataset.tracker==="guide" && findActivity(actor,dataset.arg)) return !!openTrackerWindow(actor,"guide",{locate:dataset.arg});
    if (dataset.op === "window") return !!openTrackerWindow(actor, dataset.tracker);
    // Constructs of light: only what the row names, and only its own.
    if (dataset.op === "finish") {
      const [what, id] = String(dataset.arg ?? "").split(":");
      if (!actor?.isOwner || !id) return false;
      if (what === "effect") { const effect = actor.effects?.get?.(id); if (!effect) return false; await effect.delete(); return true; }
      return !!(what === "barrier" && await game.modules.get(ID)?.api?.barriers?.request?.("close", { sceneId: globalThis.canvas?.scene?.id, barrierId: id }));
    }
    if (dataset.op !== "use") return false;
    const activity = findActivity(actor, dataset.arg);
    return useFromTable(actor, activity);
  }
  const def = trackersFor(actor).find((d) => d.id === dataset.tracker);
  if (!def || !actor?.isOwner) return false;
  if (def.id==="bags" && dataset.op==="bagList") {
    const saved = await game.modules.get(ID)?.api?.bloodBags?.open?.(actor);
    refreshWindows(actor);
    return !!saved;
  }
  if (def.id==="bags" && dataset.op==="payBlood") return serializeTracker(actor,async()=>{
    await actor.setFlag(ID,"payBloodBags",!actor.getFlag(ID,"payBloodBags"));
    refreshWindows(actor);
    return true;
  });
  if (dataset.op === "window") return !!openTrackerWindow(actor, def.id);
  if (dataset.op === "manage") { const done = await game.modules.get(ID)?.api?.tenShadows?.manage?.(actor); refreshWindows(actor); return !!done; }
  if (dataset.op === "use") {
    const activity = findActivity(actor, dataset.arg);
    return useFromTable(actor, activity);
  }
  if (def.kind === "reserve") return dataset.op === "open" ? (RESERVE?.open?.(actor) ?? false) : false;
  let op = dataset.op, arg = dataset.arg ?? null;
  if (def.kind === "toggles" && op === "flip") arg = Number(arg);
  if (def.kind === "roster" && !def.entries && arg !== null) arg = Number(arg);
  if (def.kind === "units" && op === "remove") arg = Number(arg);
  if (def.kind === "units" && (op === "hit" || op === "unit")) {
    const hit = op === "hit";
    const n = await foundry.applications.api.DialogV2.prompt({
      classes: ["jjk5e-ui", "jjk5e-dialog"], rejectClose: false,
      window: { resizable: true, title: hit ? L("Damage the construct", "Dañar el constructo") : L("New blood construct", "Nuevo constructo de sangre") },
      content: `<label>${hit ? L("Damage", "Daño") : L("CE spent", "EM gastada")} <input name="n" type="number" min="1" max="999" step="1" value="1" required autofocus></label>`,
      ok: { label: hit ? L("Apply", "Aplicar") : L("Add", "Añadir"), callback: (e, b) => Number(b.form.elements.n.value) }
    });
    if (!(n > 0)) return false;
    arg = hit ? { index: Number(dataset.arg), amount: n } : { hp: stats(actor).level * n };
  }
  if (op === "add" && def.kind === "roster") {
    const data = await foundry.applications.api.DialogV2.prompt({
      classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: L("Absorb a cursed spirit", "Absorber un espíritu maldito") }, rejectClose: false,
      content: `<label>${L("Name", "Nombre")} <input name="name" type="text" maxlength="60" required autofocus></label>
        <label>${L("CR", "VD")} <input name="cr" type="number" min="0" max="30" step="1" value="1"></label>`,
      ok: { label: L("Add", "Añadir"), callback: (e, b) => ({ name: b.form.elements.name.value.trim(), cr: b.form.elements.cr.value }) }
    });
    if (!data?.name) return false;
    arg = data;
  }
  const tech = mainTechnique(actor);
  const gm = game.users?.activeGM;
  if (simpleStep(def, op, arg) && gm?.query && gm.id !== game.user.id && actor.uuid && globalThis.CONFIG?.queries?.[counterQuery]) {
    return gm.query(counterQuery, { actorUuid:actor.uuid, tech, tracker:def.id, op, arg, id:foundry.utils.randomID() }, { timeout:30000 });
  }
  return serializeTracker(actor, () => {
    if (!actor.isOwner || mainTechnique(actor) !== tech || !defOf(actor, def.id)) return false;
    return write(actor, def, applyOp(actor, def, op, arg));
  });
}

/* ------------------------------------------------------------------ automation */
/** Only one client writes: the first active owner that is a player, else the active GM. */
function writer(actor) {
  const owners = [...(game.users ?? [])].filter((u) => u.active && !u.isGM && actor.testUserPermission?.(u, "OWNER"));
  if (owners.length) return owners.sort((a, b) => a.id.localeCompare(b.id))[0].id === game.user.id;
  return !!game.user.isGM && (!game.users?.activeGM || game.users.activeGM.id === game.user.id);
}

async function resetAll(actor, when) {
  const updates = {};
  for (const def of trackersFor(actor)) {
    const how = def.reset?.[when];
    if (usesItem(actor, def)) {
      if (when === "lr" && readState(actor, def).over) updates[`flags.${ID}.${FLAG}.${def.id}Over`] = 0;
      continue;
    }
    if (!how) continue;
    const st = readState(actor, def);
    let next = null;
    if (how === "zero") next = applyOp(actor, def, "zero");
    else if (how === "full") next = applyOp(actor, def, "full");
    else if (how === "fullIfAbove0" && st.value > 0) next = applyOp(actor, def, "full");
    if (next) trackerUpdate(actor, def, next, updates);
  }
  if (Object.keys(updates).length) await actor.update(updates);
}

const say = (actor, html) => globalThis.ChatMessage?.create?.({ speaker: ChatMessage.getSpeaker?.({ actor }) ?? { alias: actor?.name }, content: `<div class="jjk5e-card">${html}</div>` });

/** Start of the actor's turn: regain/advance counters; a counter that `endAtMax` stops there (Tsunami). Exported for tests. */
export async function onTurnStart(actor) {
  const updates = {}, ended = [];
  for (const def of trackersFor(actor)) {
    if (usesItem(actor, def)) continue;
    const st = readState(actor, def);
    if (def.auto?.turnStart && st.value > 0 && st.value < st.max) updates[`flags.${ID}.${FLAG}.${def.id}`] = applyOp(actor, def, "add", def.auto.turnStart);
    // Fate Control ran out: its counter stops. A counter turned on by hand, without the effect, goes on.
    const spell = def.whileEffect ? [...(actor.effects ?? [])].filter((e) => e.flags?.[ID]?.[def.whileEffect]) : [];
    if (st.active && spell.length && !spell.some((e) => liveWard(e))) { updates[`flags.${ID}.${FLAG}.${def.id}`] = applyOp(actor, def, "zero"); continue; }
    if (def.auto?.turnStartWhileOn && st.active) {
      // Double Time: «you treat every turn as if two turns passed».
      const twice = def.id === "beat" && [...(actor.effects ?? [])].some((e) => e.flags?.[ID]?.doubleTime && liveWard(e)) ? 2 : 1;
      const next = applyOp(actor, def, "add", def.auto.turnStartWhileOn * twice);
      if (def.endAtMax && next.value >= st.max) { Object.assign(next, { active: false, value: 0 }); ended.push(def); }
      updates[`flags.${ID}.${FLAG}.${def.id}`] = next;
    }
  }
  if (Object.keys(updates).length) await actor.update(updates);
  for (const def of ended) {
    const item = def.concentration && actor.items?.find?.((i) => def.concentration.test(String(i.name ?? "")));
    if (item && typeof actor.endConcentration === "function") await actor.endConcentration(item).catch(() => null);
    if (def.ended) await say(actor, `<p><strong>${esc(L(...def.label))}</strong> — ${esc(L(...def.ended))}</p>`);
  }
}

/** Concentration on the counter's item ended (failed save, new spell, by hand): the counter stops too. Exported for tests. */
export async function onConcentrationEnded(effect) {
  const actor = effect?.parent;
  if (!actor || actor.documentName !== "Actor" || !writer(actor)) return false;
  if (!effect.statuses?.has?.("concentrating")) return false;
  const itemId = effect.flags?.dnd5e?.item?.id;
  const item = itemId && actor.items?.get?.(itemId);
  if (!item) return false;
  let done = false;
  for (const def of trackersFor(actor)) {
    if (!def.concentration?.test(String(item.name ?? "")) || !readState(actor, def).active) continue;
    done = (await write(actor, def, applyOp(actor, def, "zero"))) || done;
    if (def.ended) await say(actor, `<p><strong>${esc(L(...def.label))}</strong> — ${esc(L("Concentration ended.", "Terminó la concentración."))}</p>`);
  }
  return done;
}

/** Before 2.18 the panel kept Miracles and Calamity Marks in a flag; they now live in the item's uses. Exported for tests. */
export async function migrateItemCounters(actor) {
  if (!actor?.isOwner) return false;
  const stored = actor.getFlag?.(ID, FLAG) ?? {};
  let done = false;
  for (const def of trackersFor(actor)) {
    const held = usesItem(actor, def);
    if (!held || stored[def.id] === undefined) continue;
    const old = Math.floor(Number(stored[def.id]?.value) || 0);
    const st = readState(actor, def);
    // An adopted counter ran apart from the item's uses, which are the right ones: only the old copy goes away.
    if (!def.adopted && old > st.value) await write(actor, def, { value: Math.min(old, st.max) });
    await actor.unsetFlag(ID, `${FLAG}.${def.id}`);
    done = true;
  }
  return done;
}

/** Fa Jin: a melee attack card whose every target was missed grants one Jin charge. */
const midiOn = () => !!game.modules.get("midi-qol")?.active;
const isMelee = (activity, item) => (activity?.attack?.type?.value ?? item?.system?.attackType ?? (item?.system?.range?.value > 5 ? "ranged" : "melee")) === "melee";

/** Fa Jin under Midi-QOL: the workflow knows the targets that were hit; it runs on the attacker's client. Pure-ish, tested. */
export async function onMidiAttack(workflow) {
  const item = workflow?.item, actor = workflow?.actor ?? item?.actor;
  if (!actor?.isOwner) return false;
  const def = trackersFor(actor).find((d) => d.auto?.meleeMiss);
  if (!def || !isMelee(workflow.activity, item) || workflow.isCritical) return false;
  if (!(workflow.targets?.size) || (workflow.hitTargets?.size ?? 0) > 0) return false;
  return serializeTracker(actor, () => write(actor, def, applyOp(actor, def, "add", def.auto.meleeMiss)));
}

export async function onAttackCard(message) {
  if (midiOn()) return;                                  // Midi folds attacks into one card: its own hook handles Fa Jin
  const d5 = message?.flags?.dnd5e ?? {}, sys = message?.system ?? {};
  // dnd5e 6: typed "attack" message with system.item/activity/targets; 5.x: flags.dnd5e.messageType "roll".
  const attack = message?.type === "attack" || (d5.messageType === "roll" && d5.roll?.type === "attack");
  if (!attack) return;
  const src = { item: sys.item ?? d5.item, activity: sys.activity ?? d5.activity, targets: sys.targets?.length ? sys.targets : d5.targets };
  let item = null;
  try { item = globalThis.fromUuidSync?.(src.item?.uuid); } catch { /* */ }
  const actor = item?.actor;
  if (!actor || !writer(actor)) return;
  const def = trackersFor(actor).find((d) => d.auto?.meleeMiss);
  if (!def) return;
  let activity = null;
  try { activity = src.activity?.uuid ? globalThis.fromUuidSync?.(src.activity.uuid) : null; } catch { /* */ }
  const melee = isMelee(activity, item);
  const roll = message.rolls?.[0];
  const targets = [...(src.targets ?? [])].filter((t) => Number.isFinite(Number(t.ac)));
  if (!melee || !roll || roll.isCritical || !targets.length) return;
  if (targets.every((t) => Number(roll.total) < Number(t.ac))) await serializeTracker(actor, () => write(actor, def, applyOp(actor, def, "add", def.auto.meleeMiss)));
}

/* ------------------------------------------------------------------ activities that move a tracker */
const ownerOf = (activity) => activity?.actor ?? activity?.item?.actor ?? null;
const rulesOf = (activity) => {
  const r = activity?.item?.flags?.[ID]?.trackerUse?.[activity?.id];
  return (Array.isArray(r) ? r : r ? [r] : []).filter((x) => x && typeof x === "object");
};
const diceRuleOf = (activity) => activity?.item?.flags?.[ID]?.trackerDice?.[activity?.id] ?? null;
const defOf = (actor, id) => trackersFor(actor).find((d) => d.id === id) ?? null;

const amberRule = (activity) => activity?.item?.flags?.[ID]?.amberCharges?.[activity?.id];
const amberUsesTargetCharges = (actor) => actor?.items?.some?.(item =>
  Object.values(item.flags?.[ID]?.amberCharges ?? {}).includes("bolt"));
const amberChargeQueue = new WeakMap();
const chargeTime = () => Number(game.time?.worldTime) || 0;
const chargeTarget = (token) => (token?.document ?? token)?.uuid;
const aimedTokens = () => [...(game.user?.targets ?? [])].filter(token => (token.actor ?? token.document?.actor) && chargeTarget(token));
const amberChargeMax = actor => Math.max(0, 2 * (actor.getFlag(ID, "ceAbility") ? stats(actor).ceMod :
  Math.max(Number(actor.system?.abilities?.wis?.mod) || 0, Number(actor.system?.abilities?.cha?.mod) || 0)));

function liveCharges(actor) {
  return (actor.getFlag(ID, FLAG)?.chargeTargets ?? []).map(row => ({
    ...row, charges: row.charges.filter(charge => charge.expires > chargeTime())
  })).filter(row => row.charges.length);
}

function writeChargeTargets(actor, change) {
  if (!actor?.isOwner) return false;
  const pending = (amberChargeQueue.get(actor) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const rows = liveCharges(actor);
    const updates = { [`flags.${ID}.${FLAG}.chargeTargets`]: rows };
    if (!change(rows, updates)) return false;
    await actor.update(updates);
    return true;
  });
  amberChargeQueue.set(actor, pending);
  return pending;
}

function addCharges(actor, tokens, domainKey = null) {
  return writeChargeTargets(actor, (rows, updates) => {
    if (domainKey && actor.getFlag(ID, FLAG)?.amberDomainTick === domainKey) return false;
    const max = amberChargeMax(actor);
    let changed = false;
    for (const token of tokens) {
      const uuid = chargeTarget(token);
      if (!uuid) continue;
      let row = rows.find(value => value.uuid === uuid);
      if (!domainKey && (row?.charges.length ?? 0) >= max) continue;
      if (!row) {
        row = { uuid, name: token.hidden ? L("Creature", "Criatura") : token.name ?? token.document?.name ?? "", charges: [] };
        rows.push(row);
      }
      for (let i = 0; i < (domainKey ? 3 : 1); i++) {
        row.charges.push({ id: foundry.utils.randomID(), expires: chargeTime() + 60 });
      }
      changed = true;
    }
    if (changed && domainKey) updates[`flags.${ID}.${FLAG}.amberDomainTick`] = domainKey;
    return changed;
  });
}

function amberTargetWarning() {
  return L("Choose exactly one creature as the target of Lightning Discharge.", "Elige exactamente una criatura como objetivo de Lightning Discharge.");
}

function damageChargeTarget(message) {
  const data = message?.data;
  const d5e = data?.flags?.dnd5e;
  const originId = data?.system?.origin ?? d5e?.originatingMessage ?? data?.["flags.dnd5e.originatingMessage"];
  const origin = originId ? game.messages?.get?.(originId) : null;
  const fixed = origin?.flags?.[ID]?.amberChargeTarget;
  if (fixed) return fixed;
  const targets = data?.system?.targets ?? d5e?.targets;
  if (targets?.length) return targets.length === 1 ? targets[0]?.token ?? targets[0]?.uuid ?? null : null;
  const selected = aimedTokens();
  return selected.length === 1 ? chargeTarget(selected[0]) : null;
}

export function isCursedWord(activity) {
  const { item } = activity ?? {};
  const flags = item?.flags?.[ID];
  if (flags?.technique !== "Cursed Speech" || !Object.hasOwn(flags.ceCosts ?? {}, activity.id)) return false;
  return (game.modules.get(ID)?.api?.baseName?.(item) ?? flags.originalName ?? item.name) === "Power of Words";
}

export function cursedWordBlockReason(actor, activity) {
  if (!actor || !isCursedWord(activity)) return "";
  const [vocal] = TRACKERS["Cursed Speech"];
  return readState(actor, vocal).value <= 0 ? L(...vocal.zero) : "";
}

/** What the eyes take, halved with Eye Drops, and whether they reach 0. */
export async function hurtEyes(actor, damage, halved = true) {
  const [eyes] = TRACKERS["Paralyzing Gaze"], n = halved ? Math.floor(damage / 2) : damage, before = readState(actor, eyes).value;
  return { taken: n, before, zero: before > 0 && before - n <= 0, write: (value) => write(actor, eyes, { ...applyOp(actor, eyes, "add", value - before) }) };
}

/** Use the verified CE debit, including discounts, after JJK claims this use. */
export async function onCursedWordPaid(activity, cost) {
  const actor = ownerOf(activity);
  if (!actor?.isOwner || !isCursedWord(activity) || !Number.isFinite(cost) || cost <= 0) return false;
  // Megaphone: while it lasts, the words wear it out and not the vocal cords.
  const cone = [...(actor.effects ?? [])].find((e) => !e.disabled && !e.transfer && Number(e.flags?.[ID]?.megaphone) > 0);
  if (cone) {
    const left = Number(cone.flags[ID].megaphone) - cost;
    if (left > 0) await cone.update({ [`flags.${ID}.megaphone`]: left, name: `Megaphone (${left})` });
    else await actor.deleteEmbeddedDocuments("ActiveEffect", [cone.id]);
    return true;
  }
  const [vocal] = TRACKERS["Cursed Speech"];
  const next = applyOp(actor, vocal, "add", -cost);
  next.value = Math.round(next.value * 1000) / 1000;
  return write(actor, vocal, next);
}

/** Why this activity cannot be used now (missing charges, nails, Miracles…), or "" (pure, tested). */
export function blockReason(actor, activity, tokens = aimedTokens(), scaling = 0) {
  const amber = amberRule(activity);
  if (amber === "mark" || amber === "bolt") {
    if (tokens.length !== 1) return amberTargetWarning();
    const count = liveCharges(actor).find(row => row.uuid === chargeTarget(tokens[0]))?.charges.length ?? 0;
    if (amber === "bolt" && !count) return L("That creature has no positive charges.", "Esa criatura no tiene cargas positivas.");
    const max = amberChargeMax(actor);
    if (amber === "mark" && count >= max) return L(`The creature is at its normal charge limit (${max}).`, `La criatura ha alcanzado su límite normal de cargas (${max}).`);
  }
  for (const rule of [...rulesOf(activity), diceRuleOf(activity)].filter(Boolean)) {
    if (!rule.tracker) continue;
    const def = defOf(actor, rule.tracker);
    if (!def) continue;
    const st = readState(actor, def), name = L(...def.label);
    if (rule.active && !st.active) return L(`${name}: not active.`, `${name}: no está activo.`);
    const need = (Number(rule.need) || 0) * (rule.needPerScaling ? 1 + Math.max(0, Number(scaling) || 0) : 1);
    if (need && st.value < need) return L(`${name}: ${st.value} of ${need} needed.`, `${name}: tienes ${st.value} y necesitas ${need}.`);
    if (rule.op === "add" && rule.cap !== false && Number(rule.n) > 0 && st.max !== null && st.max < 99 && st.value >= st.max) return L(`${name}: already at the maximum (${st.max}).`, `${name}: ya está al máximo (${st.max}).`);
  }
  return cursedWordBlockReason(actor, activity);
}

/** Apply the activity's declared tracker rules after a use. Exported for tests. */
export async function onActivityUsed(activity, usageConfig = {}) {
  const actor = ownerOf(activity);
  if (!actor?.isOwner) return false;
  return serializeTracker(actor, () => applyPaidTrackers(actor, activity, usageConfig));
}
/** Undo of one use: `next` receives the current value, so later changes stay. */
async function restore(actor, id, next) {
  const def = defOf(actor, id);
  if (!def || !actor?.isOwner) return false;
  return serializeTracker(actor, () => write(actor, def, { value: next(readState(actor, def).value) }));
}
async function applyPaidTrackers(actor, activity, usageConfig) {
  const amber = amberRule(activity);
  if (amber === "mark") {
    const token = usageConfig.jjkAmberMark;
    return token ? addCharges(actor, [token]) : false;
  }
  if (amber === "domain") {
    const tick = game.modules.get(ID)?.api?.amberDomainTick?.(actor, activity);
    return tick ? addCharges(actor, tick.tokens, tick.key) : false;
  }
  const scaling = Math.max(0, Math.floor(Number(usageConfig?.scaling) || 0));
  let done = false;
  for (const rule of rulesOf(activity)) {
    if (rule.op === "rewind") { await postRewindCard(actor, activity); done = true; continue; }
    const def = defOf(actor, rule.tracker);
    if (!def) continue;
    let data;
    if (rule.op === "unit") {
      const f = activity.item.flags?.[ID] ?? {};
      const ce = (Number(f.ceCosts?.[activity.id]) || 0) + (Number(f.ceSteps?.[activity.id]) || 0) * scaling;
      data = applyOp(actor, def, "unit", { hp: stats(actor).level * Math.max(1, ce), size: ce > 1 ? L(`${5 * ce} ft`, `${5 * ce} pies`) : "" });
    } else if (rule.op === "add" && rule.cap === false && usesItem(actor, def)) {
      data = { value: readState(actor, def).value + (Number(rule.n) || 0) + (Number(rule.perScaling) || 0) * scaling };
    } else if (rule.op === "add") data = applyOp(actor, def, "add", ((Number(rule.n) || 0) + (Number(rule.perScaling) || 0) * scaling) * (rule.perTarget ? Math.max(1, aimedTokens().length) : 1));
    else if (rule.op === "set" || rule.op === "start") data = applyOp(actor, def, def.toggle ? "start" : rule.op, rule.n);
    else continue;
    const from = readState(actor, def).value;
    done = (await write(actor, def, data)) || done;
    const to = readState(actor, def).value;
    if (usageConfig && from !== to) (usageConfig.jjkTrackerOps ??= []).push({ id: def.id, from, to });
  }
  return done;
}

/** The damage roll of a `trackerDice` activity uses the tracker's count as its number of dice (pure, tested). */
export function diceFormula(actor, activity, formula) {
  const rule = diceRuleOf(activity);
  const def = rule && defOf(actor, rule.tracker);
  if (!def) return null;
  const st = readState(actor, def);
  const n = Math.max(0, Math.floor(def.dice ? def.dice(st) : st.value));
  const die = /^d\d+$/.test(rule.die ?? "") ? rule.die : "d6";
  const dice = n ? `${n}${die}` : "0";
  return /\d*d\d+/.test(String(formula ?? "")) ? String(formula).replace(/\d*d\d+/, dice) : dice;
}
export function onPreRollDamage(config, message) {
  const activity = config?.subject;
  const actor = ownerOf(activity);
  const roll = config?.rolls?.[0];
  if (!actor || !roll) return;
  const parts = Array.isArray(roll.parts) ? roll.parts : [];
  if (amberRule(activity) === "bolt") {
    const uuid = damageChargeTarget(message);
    const charges = liveCharges(actor).find(row => row.uuid === uuid)?.charges;
    if (!charges?.length) {
      ui.notifications?.warn?.(uuid ? L("That creature has no positive charges.", "Esa criatura no tiene cargas positivas.") : amberTargetWarning());
      return false;
    }
    roll.parts = [`${charges.length}d12`, ...parts.slice(1)];
    roll.options ??= {};
    roll.options.jjkAmberDischarge = { uuid, ids: charges.map(charge => charge.id) };
    return;
  }
  if (!diceRuleOf(activity)) return;
  const next = diceFormula(actor, activity, parts[0]);
  if (next !== null) roll.parts = [next, ...parts.slice(1)];
}
export async function onDamageRolled(rolls, data) {
  const activity = data?.subject;
  const rule = diceRuleOf(activity), actor = ownerOf(activity);
  if (amberRule(activity) === "bolt") {
    const spent = rolls?.[0]?.options?.jjkAmberDischarge;
    if (!spent?.ids?.length) return false;
    return writeChargeTargets(actor, rows => {
      const index = rows.findIndex(row => row.uuid === spent.uuid);
      if (index < 0) return false;
      const row = rows[index];
      const remaining = row.charges.filter(charge => !spent.ids.includes(charge.id));
      if (remaining.length === row.charges.length) return false;
      if (remaining.length) row.charges = remaining;
      else rows.splice(index, 1);
      return true;
    });
  }
  if (rule?.after !== "zero" || !actor?.isOwner) return;
  const def = defOf(actor, rule.tracker);
  if (def) await write(actor, def, applyOp(actor, def, "zero"));
}

/* ------------------------------------------------------------------ Prayer Song: the beat's own effect, and what breaks it */
/** The source effect for the current beat: Crescendo's tier at 11th, else Prayer's turn (pure, tested). */
export function beatSource(actor) {
  const def = defOf(actor, "beat");
  if (!def) return null;
  const st = readState(actor, def);
  if (!st.active || st.value < 1) return null;
  const cres = crescendoOf(actor);
  if (cres) {
    const id = CRESCENDO_FX.find(([n]) => st.value >= n)?.[1];
    const fx = id && cres.effects?.get?.(id);
    if (fx) return { item: cres, effect: fx };
  }
  const prayer = actor.items?.find?.((i) => i.flags?.[ID]?.technique === "Prayer Song" && i.effects?.get?.(PRAYER_FX[0]));
  const fx = prayer?.effects?.get?.(PRAYER_FX[Math.min(st.value, 5) - 1]);
  return fx ? { item: prayer, effect: fx } : null;
}
const beatNames = (actor) => new Set((actor.items ?? []).filter((i) => i.flags?.[ID]?.technique === "Prayer Song")
  .flatMap((i) => [...(i.effects ?? [])].filter((e) => e.id !== OFF_BEAT_FX && (PRAYER_FX.includes(e.id) || CRESCENDO_FX.some(([, id]) => id === e.id))).map((e) => e.name)));

const BEAT_QUEUE = new Map();
/** Keep exactly the current beat's effect on the actor; calls for one actor run one after another. Exported for tests. */
export function syncBeat(actor) {
  const key = actor?.uuid ?? actor?.id ?? "?";
  const next = (BEAT_QUEUE.get(key) ?? Promise.resolve()).catch(() => null).then(() => syncBeatNow(actor));
  BEAT_QUEUE.set(key, next);
  next.finally(() => { if (BEAT_QUEUE.get(key) === next) BEAT_QUEUE.delete(key); }).catch(() => null);
  return next;
}
async function syncBeatNow(actor) {
  if (!actor?.isOwner || !defOf(actor, "beat")) return false;
  const src = beatSource(actor);
  const names = beatNames(actor);
  const old = [...(actor.effects ?? [])].filter((e) => e.flags?.[ID]?.beatEffect || names.has(e.name));
  const keep = src && old.length === 1 && old[0].flags?.[ID]?.beatEffect === src.effect.id;
  if (keep) return false;
  if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old.map((e) => e.id));
  if (src) {
    const data = src.effect.toObject();
    delete data._id;
    Object.assign(data, { transfer: false, disabled: false, origin: src.item.uuid });
    data.flags = { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), beatEffect: src.effect.id } };
    await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  }
  return true;
}
async function onCondition(effect) {
  const actor = effect?.parent;
  if (!actor || actor.documentName !== "Actor" || !writer(actor)) return;
  if (![...(effect.statuses ?? [])].some((s) => BEAT_BREAKERS.includes(s))) return;
  const def = defOf(actor, "beat");
  if (!def || !readState(actor, def).active) return;
  await write(actor, def, applyOp(actor, def, "zero"));
  await say(actor, `<p><strong>${esc(L(...def.label))}</strong> — ${esc(L("The beat breaks.", "El ritmo se rompe."))}</p>`);
}

/** Deadly Miracle: advantage on death saves only while at least one Miracle is held. Exported for tests. */
export async function syncDeadlyMiracle(actor) {
  const def = defOf(actor, "miracles");
  const item = actor?.items?.find?.((i) => i.effects?.get?.(DEADLY_MIRACLE_FX));
  const fx = item?.effects?.get?.(DEADLY_MIRACLE_FX);
  if (!def || !fx || !actor.isOwner) return false;
  const off = readState(actor, def).value < 1;
  if (!!fx.disabled === off) return false;
  await fx.update({ disabled: off });
  return true;
}

/* ------------------------------------------------------------------ Samsara Rewind (Golden Hour, 11th level) */
const REWIND_FT = 100;
const hasRewind = (actor) => hasItem(actor, /^Samsara Rewind$/i);
function poolOf(actor) {
  return [...(actor?.items ?? [])].filter((i) => i.flags?.[ID]?.cePool).sort((a, b) => (Number(b.system.uses?.max) || 0) - (Number(a.system.uses?.max) || 0))[0] ?? null;
}
/** Everything a rewind restores, for every token on the scene (pure, tested). */
export function snapshotScene(scene, combat) {
  const tokens = [...(scene?.tokens ?? [])].filter((tk) => tk.actor).map((tk) => {
    const hp = tk.actor.system?.attributes?.hp ?? {};
    const pool = poolOf(tk.actor);
    return { id: tk.id, x: tk.x, y: tk.y, elevation: tk.elevation ?? 0, hp: Number(hp.value) || 0, temp: Number(hp.temp) || 0,
      ce: pool ? { id: pool.id, spent: Number(pool.system.uses?.spent) || 0, frac: Number(pool.flags?.[ID]?.fractionalSpent) || 0 } : null };
  });
  return { sceneId: scene?.id ?? null, round: Number(combat?.round) || 0, turn: Number(combat?.turn) || 0, tokens };
}
/** Which snapshot tokens a rewind reaches: within 100 ft of the user then or now (pure, tested). */
export function rewindTargets(snap, casterTokenId, scene) {
  const unit = String(scene?.grid?.units ?? "ft").trim().toLowerCase();
  const fpu = Number(globalThis.CONFIG?.DND5E?.movementUnits?.[unit]?.conversion) || ({ m: 10 / 3, km: 10000 / 3, mi: 5280 }[unit] ?? 1);
  const size = Number(scene?.grid?.size) || 100, dist = (Number(scene?.grid?.distance) || 5) * fpu;
  const me = snap?.tokens?.find((t) => t.id === casterTokenId);
  const now = scene?.tokens?.get?.(casterTokenId);
  if (!me) return [];
  const ft = (a, b) => (Math.hypot(a.x - b.x, a.y - b.y) / size) * dist;
  return snap.tokens.filter((t) => {
    const cur = scene?.tokens?.get?.(t.id);
    return ft(t, me) <= REWIND_FT + 1e-6 || (cur && now && ft(cur, now) <= REWIND_FT + 1e-6);
  });
}
async function snapshotTurn(combat) {
  const actor = combat?.combatant?.actor;
  if (!actor || !hasRewind(actor) || !game.user.isGM || (game.users?.activeGM && game.users.activeGM.id !== game.user.id)) return;
  const scene = combat.scene ?? game.scenes?.get?.(combat.combatant.sceneId) ?? globalThis.canvas?.scene;
  if (!scene) return;
  const key = combat.combatant.id;
  const list = [...(combat.getFlag?.(ID, "rewind")?.[key] ?? [])].slice(-1);
  list.push(snapshotScene(scene, combat));
  await combat.update({ [`flags.${ID}.rewind.${key}`]: list });
}
async function postRewindCard(actor, activity) {
  const combat = game.combat;
  const combatant = combat?.combatants?.find?.((c) => c.actor === actor || c.actorId === actor.id);
  const cost = Number(activity.item.flags?.[ID]?.ceCosts?.[activity.id]) || 0;
  const ok = !!combatant && (combat.getFlag?.(ID, "rewind")?.[combatant.id]?.length ?? 0) > 0;
  const body = ok ? L("The GM restores positions, HP and CE within 100 ft to the start of your previous turn.", "El DJ devuelve posiciones, PG y EM a 100 pies al inicio de tu turno anterior.")
    : L("No rewind point yet: the module records one at the start of each of your turns in combat.", "Aún no hay punto de retroceso: el módulo guarda uno al empezar cada uno de tus turnos en combate.");
  await ChatMessage.create({
    speaker: ChatMessage.getSpeaker?.({ actor }) ?? { alias: actor.name },
    content: `<div class="jjk5e-card"><h3><i class="fas fa-clock-rotate-left" aria-hidden="true"></i> ${esc(activity.item.name)}</h3><p>${esc(body)}</p>
      ${ok ? `<button type="button" data-jjk5e-rewind><i class="fas fa-clock-rotate-left" aria-hidden="true"></i> ${esc(L("Rewind (GM)", "Retroceder (DJ)"))}</button>` : ""}</div>`,
    flags: { [ID]: { rewind: ok ? { combatId: combat.id, combatantId: combatant.id, actorUuid: actor.uuid, cost } : null } }
  });
}
/** GM: put every creature within 100 ft back where it was. Exported for tests. */
export async function applyRewind(message) {
  const req = message?.flags?.[ID]?.rewind;
  if (!game.user.isGM || !req || req.done) return false;
  const combat = game.combats?.get?.(req.combatId);
  const list = combat?.getFlag?.(ID, "rewind")?.[req.combatantId] ?? [];
  const snap = list.length > 1 ? list[list.length - 2] : list[0];
  const scene = game.scenes?.get?.(snap?.sceneId);
  const casterToken = combat?.combatants?.get?.(req.combatantId)?.tokenId;
  if (!snap || !scene || !casterToken) { ui.notifications?.warn?.(L("No rewind point to go back to.", "No hay punto de retroceso.")); return false; }
  const targets = rewindTargets(snap, casterToken, scene);
  const moves = [];
  for (const t of targets) {
    const tk = scene.tokens.get(t.id);
    if (!tk?.actor) continue;
    moves.push({ _id: t.id, x: t.x, y: t.y, elevation: t.elevation });
    await tk.actor.update({ "system.attributes.hp.value": t.hp, "system.attributes.hp.temp": t.temp }, { jjk5eRewind: true });
    const pool = t.ce && tk.actor.items.get(t.ce.id);
    if (pool) {
      const max = Number(pool.system.uses?.max) || 0;
      const extra = tk.id === casterToken ? Number(req.cost) || 0 : 0;   // the rewind's own CE stays spent
      await pool.update({ "system.uses.spent": clamp(Math.floor(t.ce.spent + extra), 0, max), [`flags.${ID}.fractionalSpent`]: t.ce.frac }, { jjk5eCE: true });
    }
  }
  if (moves.length) await scene.updateEmbeddedDocuments("Token", moves, { animate: false, jjk5eRewind: true, bypass: true });
  await message.update({ [`flags.${ID}.rewind.done`]: true });
  await ChatMessage.create({ speaker: message.speaker, content: `<div class="jjk5e-card"><p><i class="fas fa-clock-rotate-left" aria-hidden="true"></i> ${esc(L(`Time rewound: ${moves.length} creature(s) back to round ${snap.round}.`, `Tiempo retrocedido: ${moves.length} criatura(s) vuelven a la ronda ${snap.round}.`))}</p></div>` });
  return true;
}

Hooks.once("ready", () => {
  if (game.system?.id !== "dnd5e") return;
  if (globalThis.CONFIG?.queries) CONFIG.queries[counterQuery] = handleCounterStep;
  Hooks.on("renderActivityChoiceDialog", renderTechniqueChoice);
  Hooks.on("renderActorSheetV2", addTechniqueTableButtons);
  const api = game.modules.get(ID)?.api;
  if (api) api.trackers = { restore, bindTrackerSearch, restoreGuide, rememberUse(activity) { rememberUse(activity); refreshWindows(activity?.item?.actor); }, TRACKERS, trackersFor, readState, serializeTracker, panelSection: actor => panelSection(actor, { resourcesOnly: true }), act, onMidiAttack, blockReason, onActivityUsed,
    isCursedWord, cursedWordBlockReason, onCursedWordPaid, hurtEyes, healVocalCords, applyRewind, preRollDamage: onPreRollDamage, openWindow: openTrackerWindow, rememberWindow, viewPrefs, explain, panels: TECHNIQUE_PANELS };
  onHook("dnd5e.preUseActivity", (activity, usageConfig, _dialogConfig, messageConfig) => {
    const actor = ownerOf(activity);
    const tokens = aimedTokens();
    const why = actor && blockReason(actor, activity, tokens, usageConfig?.scaling);
    if (why) { ui.notifications?.warn?.(why); return false; }
    const amber = amberRule(activity);
    if (amber === "mark" && usageConfig) {
      usageConfig.jjkAmberMark = { uuid: chargeTarget(tokens[0]), name: tokens[0].name ?? tokens[0].document?.name };
    }
    if (amber === "bolt" && messageConfig) {
      messageConfig.data ??= {};
      foundry.utils.setProperty(messageConfig.data, `flags.${ID}.amberChargeTarget`, chargeTarget(tokens[0]));
    }
  });
  // The paid activity handler dispatches tracker updates after payment and deduplication.
  // The dice count is set from jjk5e.js's own preRollDamageV2 handler, before crits, Black Flash and domain potency read the parts.
  Hooks.on("dnd5e.rollDamageV2", (rolls, data) => { onDamageRolled(rolls, data).catch((err) => console.warn(`${ID} | trackers`, err)); });
  Hooks.on("createActiveEffect", (effect) => { onCondition(effect).catch(() => null); });
  Hooks.on("deleteActiveEffect", (effect) => { onConcentrationEnded(effect).catch(() => null); });
  for (const actor of game.actors ?? []) {
    Promise.resolve(initializeCrows(actor)).catch(err => console.warn(`${ID} | crows`, err));
    if (!writer(actor) || !trackersFor(actor).some((d) => d.itemUses)) continue;
    migrateItemCounters(actor).then(() => syncDeadlyMiracle(actor)).catch(() => null);
  }
  Hooks.on("createItem", (item) => {
    const actor = item?.parent;
    if (actor?.documentName !== "Actor" || !writer(actor)) return;
    if (item.flags?.[ID]?.technique === "Black Bird Manipulation") {
      Promise.resolve(initializeCrows(actor)).catch(err => console.warn(`${ID} | crows`, err));
    }
    const miracles = defOf(actor, "miracles");
    if (item.effects?.get?.(DEADLY_MIRACLE_FX) || (miracles && usesItem(actor, miracles) === item)) syncDeadlyMiracle(actor).catch(() => null);
  });
  Hooks.on("createActor", actor => Promise.resolve(initializeCrows(actor)).catch(err => console.warn(`${ID} | crows`, err)));
  // 2.86: the pop-up tables follow their actor; Expectation and Jin charges open theirs the first time they change.
  Hooks.on("updateItem", (item, changes) => {
    const actor = item?.parent;
    if (actor?.documentName !== "Actor") return;
    refreshWindows(actor);
    const jin = defOf(actor, "jin");
    if (jin && usesItem(actor, jin) === item && foundry.utils.hasProperty(changes ?? {}, "system.uses.spent") && popupWanted(actor)) openTrackerWindow(actor, "jin", { auto: true });
  });
  for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) Hooks.on(hook, (effect) => { if (effect?.parent?.documentName === "Actor") refreshWindows(effect.parent); });
  // Mythical Beast Amber: the stage table opens itself when the transformation starts or moves up a stage.
  Hooks.on("createActiveEffect", (effect) => {
    const actor = effect?.parent;
    if (actor?.documentName === "Actor" && Number(effect.flags?.[ID]?.amberStage) > 0 && popupWanted(actor)) openTrackerWindow(actor, "panel", { auto: true });
  });
  for (const hook of ["updateCombat","deleteCombat"]) Hooks.on(hook, (combat) => {
    for (const c of combat?.combatants ?? []) refreshWindows(c.actor);
  });
  for (const hook of ["createItem","deleteItem"]) Hooks.on(hook, item => {
    if (item?.parent?.documentName === "Actor") refreshWindows(item.parent);
  });
  Hooks.on("updateItem", (item, changes) => {
    const actor = item?.parent;
    if (!actor || !foundry.utils.hasProperty(changes ?? {}, "system.uses") || !writer(actor)) return;
    syncDeadlyMiracle(actor).catch(() => null);
    refreshWindows(actor, true);
  });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    if (message.flags?.[ID]?.amberChargeTarget && !midiOn() && String(game.system?.version).startsWith("5.")) {
      // The native 5.x button starts damage without passing its source card.
      // Reuse the native roll with the origin metadata 5.x supplies on auto-rolls.
      const source = message.flags.dnd5e;
      let activity;
      try {
        const item = source?.item?.uuid && fromUuidSync(source.item.uuid);
        activity = item?.system?.activities?.get?.(source.activity?.id) ??
          (source?.activity?.uuid && fromUuidSync(source.activity.uuid));
      } catch { /* stale card */ }
      if (amberRule(activity) === "bolt" && activity.item?.isOwner) {
        html?.querySelector?.("[data-action=rollDamage]")?.addEventListener("click", event => {
          event.preventDefault();
          event.stopImmediatePropagation();
          activity.rollDamage({ event }, {}, { data: { "flags.dnd5e.originatingMessage": message.id, "flags.dnd5e.targets": source.targets } })
            .catch(err => console.warn(`${ID} | Lightning Discharge`, err));
        }, { capture: true });
      }
    }
    const b = html?.querySelector?.("[data-jjk5e-rewind]");
    if (!b) return;
    if (!game.user.isGM || message.flags?.[ID]?.rewind?.done) { b.disabled = true; return; }
    b.addEventListener("click", (ev) => { ev.preventDefault(); b.disabled = true; applyRewind(message).catch((err) => console.warn(`${ID} | rewind`, err)); });
  });
  // dnd5e fires restCompleted only on the client that ran the rest (GM or any owner), so no writer() check here.
  Hooks.on("dnd5e.restCompleted", (actor, result) => {
    if (!actor?.isOwner) return;
    resetAll(actor, result?.longRest ? "lr" : "sr").then(() => (result?.longRest ? resetAll(actor, "sr") : null)).catch((err) => console.warn(`${ID} | trackers`, err));
  });
  Hooks.on("deleteCombat", (combat) => {
    for (const c of combat?.combatants ?? []) if (c.actor && writer(c.actor)) resetAll(c.actor, "combatEnd").catch(() => null);
  });
  Hooks.on("updateCombat", (combat, changes) => {
    if (!combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const actor = combat.combatant?.actor;
    if (actor && writer(actor)) onTurnStart(actor).catch((err) => console.warn(`${ID} | trackers`, err));
    snapshotTurn(combat).catch((err) => console.warn(`${ID} | rewind`, err));
  });
  Hooks.on("createChatMessage", (message) => { onAttackCard(message).catch(() => null); });
  if (midiOn()) Hooks.on("midi-qol.AttackRollComplete", (workflow) => { onMidiAttack(workflow).catch(() => null); });
  // The JJK panel shows these trackers: redraw it when they change.
  onHook("updateActor", (actor, changes) => {
    if (directoryOnly(changes)) return;
    const trackerChanged = foundry.utils.hasProperty(changes ?? {}, `flags.${ID}.${FLAG}`);
    refreshWindows(actor, trackerChanged || foundry.utils.hasProperty(changes ?? {}, `flags.${ID}.${LIVES}`));
    if (foundry.utils.hasProperty(changes ?? {}, `flags.${ID}.${FLAG}.expectation`)) {
      const expectation = defOf(actor, "expectation");
      if (expectation && readState(actor, expectation).value > 0 && popupWanted(actor))
        openTrackerWindow(actor, "expectation", { auto: true });
    }
    if (!trackerChanged) return;
    if (foundry.utils.hasProperty(changes, `flags.${ID}.${FLAG}.beat`) && writer(actor)) syncBeat(actor).catch((err) => console.warn(`${ID} | prayer`, err));
  });
});
