// 3.5: Body Improvements de Heavenly Restriction (JJK 5e V.6), reglas puras. jjk5e.js las conecta con dnd5e y Midi-QOL.

/** Niveles de Heavenly Restriction en los que se puede tomar Strength Technique (V.6). */
export const STRENGTH_TECHNIQUE_LEVELS = Object.freeze([2, 5, 11, 17]);

/** Strength Technique: cuántas copias permite el nivel actual, y si cabe una más (pure, tested). */
export function strengthTechniqueAllowance(level, owned) {
  const allowed = STRENGTH_TECHNIQUE_LEVELS.filter(l => (Number(level) || 0) >= l).length;
  return { allowed, ok: (Number(owned) || 0) < allowed };
}

/**
 * Monstrous y Godly Might: «el dado de artes marciales aumenta 1 dado, después de los aumentos de nivel».
 * mode "size" (por defecto): sube un tamaño de dado (d6, d8, d10, d12, 2d6, 2d8, 2d10, 2d12).
 * mode "count": añade un dado del mismo tamaño (1d10, 2d10, 3d10).
 */
const DIE_LADDER = [[1, 4], [1, 6], [1, 8], [1, 10], [1, 12], [2, 6], [2, 8], [2, 10], [2, 12]];
export function martialDieStep(number, faces, steps, mode = "size") {
  const n = Math.max(1, Number(number) || 1), f = Number(faces) || 0, s = Math.max(0, Math.trunc(Number(steps) || 0));
  if (!f || !s) return { number: n, faces: f };
  if (mode === "count") return { number: n + s, faces: f };
  const at = DIE_LADDER.findIndex(([dn, df]) => dn === n && df === f);
  if (at < 0) return { number: n + s, faces: f };
  const [rn, rf] = DIE_LADDER[Math.min(DIE_LADDER.length - 1, at + s)];
  const extra = Math.max(0, at + s - (DIE_LADDER.length - 1));
  return { number: rn + extra, faces: rf };
}

/** Nombres de las mejoras que el código consulta. */
export const BODY = Object.freeze({
  monstrous: "Monstrous Might", godly: "Godly Might", destructive: "Destructive Force", leap: "Strong Leap",
  strength: "Strength Technique", sight: "Sight Speed", light: "Light Speed", minorPrecog: "Minor Precognition",
  lighting: "Lighting Reflexes"
});

/** Strong Leap triplica el salto; Record Breaker (raza) lo duplica. Se aplica el mayor. */
export function jumpMultiplier(names) {
  const set = new Set(names ?? []);
  return set.has(BODY.leap) ? 3 : set.has("Record Breaker") ? 2 : 1;
}

/** Pasos de dado de artes marciales: Monstrous Might +1 y Godly Might +1 más. */
export function martialDieSteps(names) {
  const set = new Set(names ?? []);
  return (set.has(BODY.monstrous) ? 1 : 0) + (set.has(BODY.godly) ? 1 : 0);
}

/**
 * Ataques de reacción contra alguien con Sight o Light Speed (ataques de oportunidad, sobre todo).
 * Light Speed: durante el turno del objetivo (cuando se mueve), quien no tiene vista ciega no puede reaccionar.
 * Sight Speed: los ataques de oportunidad contra él tienen desventaja.
 * Devuelve { block, disadvantage } (pure, tested).
 */
export function reactionAttackRule({ targetNames, isReaction, targetsTurn, attackerBlindsight = 0 }) {
  if (!isReaction) return { block: false, disadvantage: false };
  const set = new Set(targetNames ?? []);
  // 3.6: Unfathomable Speed (Juggernaut 20): el movimiento no provoca ataques de oportunidad, ni siquiera con vista ciega.
  if (set.has("Unfathomable Speed") && targetsTurn) return { block: true, disadvantage: false };
  if (set.has(BODY.light) && targetsTurn && !(Number(attackerBlindsight) > 0)) return { block: true, disadvantage: false };
  return { block: false, disadvantage: set.has(BODY.sight) || set.has(BODY.light) };
}

/**
 * Minor Precognition: los ataques no vistos no tienen ventaja contra ti. Si la única ventaja del atacante es
 * no ser visto, se quita; si tiene otras fuentes, la ventaja se mantiene (pure, tested).
 */
export function unseenAdvantageCleared({ targetNames, attackerUnseen, advantageCount }) {
  return new Set(targetNames ?? []).has(BODY.minorPrecog) && !!attackerUnseen && Number(advantageCount) === 1;
}

/**
 * Destructive Force: tras impactar con un ataque de arma de FUE, cada criatura elegida a 20 pies del objetivo
 * (sin contar al objetivo ni al atacante) a la que también alcance la tirada recibe la mitad del daño, redondeado
 * hacia abajo (pure, tested).
 */
export function destructiveForceTargets(candidates, attackTotal, range = 20) {
  const total = Number(attackTotal);
  if (!Number.isFinite(total)) return [];
  return (candidates ?? []).filter(c => !c.isTarget && !c.isAttacker && Number(c.distance) <= range && Number(c.ac) <= total);
}
export function destructiveForceDamage(total) {
  return Math.max(0, Math.floor((Number(total) || 0) / 2));
}
/** Ataque de arma con FUE: arma o golpe sin armas (clasificación weapon o unarmed) cuya característica resuelta es FUE. */
export function isStrengthWeaponAttack({ itemType, attackType, ability }) {
  return (itemType === "weapon" || attackType === "weapon" || attackType === "unarmed") && ability === "str";
}

/**
 * 3.6: estilos de combate. Great Weapon Fighting repite los 1 y 2 (Improved: 1, 2 y 3) de los dados de daño de un
 * arma cuerpo a cuerpo a dos manos. Two-Weapon Fighting suma el modificador al ataque de la otra mano (Improved: +1).
 * Devuelve las partes de daño nuevas (pure, tested).
 */
export function greatWeaponParts(parts, max) {
  if (!(max > 0)) return parts;
  return (parts ?? []).map(part => String(part).replace(/(\b\d*d\d+)(?![\dr])/g, `$1r<=${max}`));
}
export function twoWeaponParts(parts, bonus) {
  if (bonus === null || bonus === undefined) return parts;
  const list = [...(parts ?? [])];
  if (!list.some(part => String(part).includes("@mod"))) list.push("@mod");
  if (bonus > 0) list.push(String(bonus));
  return list;
}
/** Nivel de cada estilo según los rasgos del actor: el mejorado gana. */
export function fightingStyleLevels(names) {
  const set = new Set(names ?? []);
  return {
    greatWeapon: set.has("Improved Great Weapon Fighting") ? 3 : set.has("Great Weapon Fighting") ? 2 : 0,
    twoWeapon: set.has("Improved Two-Weapon Fighting") ? 1 : set.has("Two-Weapon Fighting") ? 0 : null
  };
}

/** Brutal Blows (Juggernaut): 1 dado extra en críticos cuerpo a cuerpo a nivel 9, 2 a nivel 13 y 3 a nivel 17. */
export function brutalBlowsDice(juggernautLevel) {
  const level = Math.floor(Number(juggernautLevel) || 0);
  return level >= 17 ? 3 : level >= 13 ? 2 : level >= 9 ? 1 : 0;
}
