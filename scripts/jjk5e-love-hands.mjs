/** V.6 Heart Catch, Hands of Love: two medium constructs with their own AC and HP. Pure rules; no Foundry globals. */
export const LOVE_HANDS_CREATE = "CN6TTssteOaassfF";
export const LOVE_HAND_STRIKE = "ssu5l7lhT2ECtBRs";
export const LOVE_HAND_ACTOR = "Love Hand";

const MARTIAL_CLASSES = ["juggernaut", "warrior", "scout", "shikigami-user", "heavenly-restriction"];

/** AC = CE save DC (+ proficiency with Handy, 3rd). HP = 2, 3 (6th) or 4 (11th) times the CE ability score. */
export function loveHandStats({ dc, score, level, prof } = {}) {
  const [ac, ce, lvl] = [Number(dc), Number(score), Number(level) || 1];
  if (!(ac > 0) || !(ce > 0)) return null;
  return { ac: ac + (lvl >= 3 ? Number(prof) || 0 : 0), hp: ce * (lvl >= 11 ? 4 : lvl >= 6 ? 3 : 2) };
}

/** "You take 1/10th of damage they take", rounded down as every fraction in 5e. */
export const loveHandShare = amount => Math.max(0, Math.floor((Number(amount) || 0) / 10));

/** The largest martial arts die among the actor's classes: the hands deal its unarmed damage. Null keeps the default. */
export function unarmedDie(scale) {
  let best = null;
  for (const id of MARTIAL_CLASSES) {
    const die = scale?.[id]?.die;
    const number = Number(die?.number) || 1, faces = Number(die?.faces ?? die?.denomination);
    if (!(faces > 0)) continue;
    if (!best || number * (faces + 1) > best.number * (best.faces + 1)) best = { number, faces };
  }
  return best ? best.number + "d" + best.faces : null;
}
