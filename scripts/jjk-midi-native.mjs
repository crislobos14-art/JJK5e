/**
 * JJK 5e without Midi-QOL.
 *
 * The compendium effects carry Midi-QOL's flags (flags.midi-qol.advantage.attack.all, …DR.all, …). With Midi-QOL
 * active they are Midi's job. Without it, this file reads the same changes from the creature's active effects and
 * applies them to native dnd5e rolls:
 * - advantage / disadvantage on attacks, saves, checks, skills, tools and death saves, including the target's
 *   grants.advantage / grants.disadvantage on attacks against it;
 * - fail.attack / fail.ability.save / fail.deathSave: the roll is not made and the card says it fails;
 * - critical.all (attacker) and grants.critical.all (single target): the damage roll is a critical hit;
 * - DR.all: damage reduction after resistances.
 * - superSaver.<ability>: against a save activity of that ability, no damage on a success and half on a failure;
 * - magicResistance.all: advantage on saves against techniques and spells;
 * - grants.disadvantage.save.all: creatures saving against this creature's activities roll with disadvantage;
 * - max.damage.all: damage dice rolled at their maximum;
 * - ignoreCover: the creature's area saves ignore the target's cover bonus to Dexterity saves.
 * OverTime is handled by the nativeOverTime setting in jjk5e.js.
 */
const ID = "jjk5e";
const PREFIX = "flags.midi-qol.";

const changesOf = (effect) => {
  const sys = effect?.system?.changes;
  return Array.isArray(sys) && sys.length ? sys : (effect?.changes ?? []);
};

/** Active effects that apply to an actor (its own and the ones transferred by its items). */
export function activeEffectsOf(actor) {
  if (!actor) return [];
  const live = e => e && !e.disabled && !e.isSuppressed && !e.isExpired && !e.duration?.expired;
  try {
    const applied = actor.appliedEffects;
    if (Array.isArray(applied)) return applied.filter(live);
  } catch { /* older data */ }
  const all = typeof actor.allApplicableEffects === "function" ? [...actor.allApplicableEffects()] : [...(actor.effects ?? [])];
  return all.filter(live);
}

/** "1", "true", a non-zero number or formula count as on; "0", "false" and "" as off. */
export function flagOn(value, evaluate = Number) {
  const text = String(value ?? "").trim();
  if (!text || /^(0|false|off|no)$/i.test(text)) return false;
  if (/^(1|true|on|yes)$/i.test(text)) return true;
  const n = evaluate(text);
  return Number.isFinite(n) ? n !== 0 : true;
}

/**
 * The Midi flags set on a list of active effects: { "advantage.attack.all": true, "DR.all": 4, … } (pure).
 * Booleans are on when any effect sets them; DR sums.
 */
export function midiFlagState(effects, evaluate = Number) {
  const state = {};
  for (const effect of effects ?? []) {
    for (const change of changesOf(effect)) {
      const key = String(change?.key ?? "");
      if (!key.startsWith(PREFIX) || key.startsWith(`${PREFIX}OverTime`)) continue;
      const name = key.slice(PREFIX.length);
      if (name.startsWith("DR.")) {
        const n = evaluate(String(change.value ?? "0"));
        if (Number.isFinite(n) && n > 0) state[name] = (state[name] ?? 0) + n;
      } else if (flagOn(change.value, evaluate)) state[name] = true;
    }
  }
  return state;
}

const any = (state, keys) => keys.some((k) => !!state?.[k]);

/**
 * What a d20 roll gets from the Midi flags (pure).
 * kind: "attack" | "save" | "check" | "skill" | "tool" | "death"; detail: ability, skill/tool id or attack action type.
 * targets: flag states of the attack's targets (grants.*).
 */
export function d20Plan(kind, { ability = null, detail = null, actionType = null } = {}, state = {}, targets = []) {
  const plan = { advantage: false, disadvantage: false, fail: false };
  const both = (prefix) => {
    const keys = [`${prefix}.all`];
    if (kind === "attack") keys.push(`${prefix}.attack.all`, actionType && `${prefix}.attack.${actionType}`);
    if (kind === "save") keys.push(`${prefix}.ability.save.all`, ability && `${prefix}.ability.save.${ability}`);
    if (["check", "skill", "tool"].includes(kind)) keys.push(`${prefix}.ability.check.all`, ability && `${prefix}.ability.check.${ability}`);
    if (kind === "skill") keys.push(`${prefix}.skill.all`, detail && `${prefix}.skill.${detail}`);
    if (kind === "tool") keys.push(`${prefix}.tool.all`, detail && `${prefix}.tool.${detail}`);
    if (kind === "death") keys.push(`${prefix}.deathSave`);
    return keys.filter(Boolean);
  };
  plan.advantage = any(state, both("advantage"));
  plan.disadvantage = any(state, both("disadvantage"));
  if (kind === "attack") {
    const grants = (mode) => ["all", actionType].filter(Boolean).map((t) => `grants.${mode}.attack.${t}`);
    if (targets.some((s) => any(s, grants("advantage")))) plan.advantage = true;
    if (targets.some((s) => any(s, grants("disadvantage")))) plan.disadvantage = true;
    plan.fail = any(state, ["fail.attack.all", actionType && `fail.attack.${actionType}`].filter(Boolean));
  }
  if (kind === "save") plan.fail = any(state, ["fail.ability.save.all", ability && `fail.ability.save.${ability}`].filter(Boolean));
  if (kind === "death") plan.fail = any(state, ["fail.deathSave"]);
  return plan;
}

const NOT_DAMAGE = new Set(["healing", "temphp", "maximum"]);
const hurtParts = (damages) => (damages ?? []).filter((d) => !NOT_DAMAGE.has(d?.type) && Number(d?.value) > 0);

/**
 * Damage reduction applied to dnd5e's calculated damages, in place (pure). Healing, temporary HP and maximum HP are
 * untouched. dnd5e 6.1 applies the summary (damages.amount) after the calculateDamage hook, so it follows.
 */
export function applyDamageReduction(damages, amount) {
  let left = Math.max(0, Number(amount) || 0);
  let cutTotal = 0;
  for (const damage of hurtParts(damages)) {
    if (!left) break;
    const cut = Math.min(left, Number(damage.value));
    damage.value = Number(damage.value) - cut;
    left -= cut;
    cutTotal += cut;
  }
  if (cutTotal && Number.isFinite(damages?.amount)) damages.amount = Math.trunc(damages.amount - cutTotal);
  return damages;
}

/** Scales the damage (not healing) by a factor, in place, keeping dnd5e's summary in step (pure). */
export function scaleDamage(damages, factor) {
  let delta = 0;
  for (const damage of hurtParts(damages)) {
    const next = Math.floor(Number(damage.value) * factor);
    delta += next - Number(damage.value);
    damage.value = next;
  }
  if (delta && Number.isFinite(damages?.amount)) damages.amount = Math.trunc(damages.amount + delta);
  return damages;
}

/** Super saver (Evasion-like): no damage on a successful save, half on a failed one. outcome: "success" | "failure". */
export function superSaverFactor(outcome) {
  if (outcome === "success") return 0;
  if (outcome === "failure") return 0.5;
  return 1;
}

/** Dice in a damage formula at their maximum (pure): "2d6 + 1d8[fire] + 3" → "12 + 8[fire] + 3". */
export function maximizeFormula(formula) {
  return String(formula ?? "").replace(/(\d*)d(\d+)((?:[a-z][a-z0-9<>=]*)?)/gi, (_, n, faces, mods) => {
    let count = Number(n) || 1;
    const keep = /k[h]?(\d+)/i.exec(mods ?? "");
    if (keep) count = Math.min(count, Number(keep[1]));
    return String(count * Number(faces));
  });
}

/* ------------------------------------------------------------------ hooks */
const midiActive = () => !!game.modules.get("midi-qol")?.active;
const enabled = () => {
  if (midiActive()) return false;
  try { return game.settings.get(ID, "nativeMidiFlags") !== false; } catch { return true; }
};

function evaluator(actor) {
  return (text) => {
    if (Number.isFinite(Number(text))) return Number(text);
    try { return Number(globalThis.dnd5e?.utils?.simplifyBonus?.(text, actor?.getRollData?.() ?? {})); } catch { return NaN; }
  };
}
const stateOf = (actor) => midiFlagState(activeEffectsOf(actor), evaluator(actor));
const targetActors = () => [...(game.user?.targets ?? [])].map((t) => t?.actor).filter(Boolean);

function failCard(actor, key) {
  const text = game.i18n.format(`JJK5E.MidiNative.${key}`, { name: actor?.name ?? "" });
  ChatMessage.create({ content: `<p>${text}</p>`, speaker: ChatMessage.getSpeaker({ actor }) }).catch(() => null);
}

function applyPlan(config, plan) {
  if (plan.advantage) config.advantage = true;
  if (plan.disadvantage) config.disadvantage = true;
}

/** The activity a save roll answers (dnd5e stores the usage card id in the save message's system.origin). */
function saveSource(message) {
  const originId = message?.data?.system?.origin ?? message?.system?.origin;
  if (!originId) return null;
  try { return game.messages?.get?.(originId)?.getAssociatedActivity?.() ?? null; } catch { return null; }
}
const isMagical = (item) => !!item && (item.type === "spell" || !!item.flags?.[ID]?.technique);

function attackCode(activity) {
  if (["mwak", "rwak", "msak", "rsak"].includes(activity?.actionType)) return activity.actionType;
  const type = activity?.attack?.type;
  const range = type?.value === "melee" ? "m" : type?.value === "ranged" ? "r" : null;
  if (!range || !["weapon", "unarmed", "spell"].includes(type.classification)) return null;
  return range + (type.classification === "spell" ? "sak" : "wak");
}

function onD20(config, message) {
  if (!enabled()) return;
  const names = config?.hookNames ?? [];
  const actor = config?.subject?.actor ?? (config?.subject?.documentName === "Actor" ? config.subject : null);
  if (!actor) return;
  let kind = null;
  if (names.includes("attack")) kind = "attack";
  else if (names.includes("SavingThrow") || names.includes("savingThrow")) kind = "save";
  else if (names.includes("skill")) kind = "skill";
  else if (names.includes("tool")) kind = "tool";
  else if (names.includes("AbilityCheck") || names.includes("abilityCheck")) kind = "check";
  if (!kind) return;
  const actionType = kind === "attack" ? attackCode(config.subject) : null;
  const plan = d20Plan(kind, { ability: config.ability ?? null, detail: config.skill ?? config.tool ?? null, actionType },
    stateOf(actor), kind === "attack" ? targetActors().map(stateOf) : []);
  if (plan.fail) {
    failCard(actor, kind === "attack" ? "AttackFails" : "SaveFails");
    return false;
  }
  if (kind === "save") {
    const source = saveSource(message);
    const origin = source?.actor ?? null;
    if (source && isMagical(source.item) && stateOf(actor)["magicResistance.all"]) plan.advantage = true;
    if (origin && origin !== actor && stateOf(origin)["grants.disadvantage.save.all"]) plan.disadvantage = true;
    // dnd5e adds the target's cover to Dexterity saves as @cover.
    if (origin && config.ability === "dex" && stateOf(origin).ignoreCover)
      for (const roll of config.rolls ?? []) if (roll?.data && "cover" in roll.data) roll.data.cover = 0;
  }
  applyPlan(config, plan);
}

function onDeathSave(config) {
  if (!enabled()) return;
  const actor = config?.subject ?? null;
  if (!actor) return;
  const plan = d20Plan("death", {}, stateOf(actor));
  if (plan.fail) { failCard(actor, "DeathSaveFails"); return false; }
  applyPlan(config, plan);
}

function onDamage(config) {
  if (!enabled()) return;
  const actor = config?.subject?.actor;
  if (!actor) return;
  if (config.subject.type === "heal") return;
  const damage = (config.rolls ?? []).filter(roll => {
    const types = roll.options?.type ?? roll.options?.types ?? [];
    return typeof types === "string" ? !NOT_DAMAGE.has(types) : !Array.from(types).some(type => NOT_DAMAGE.has(type));
  });
  if (!damage.length) return;
  const state = stateOf(actor);
  if (state["max.damage.all"])
    for (const roll of damage) if (Array.isArray(roll?.parts)) roll.parts = roll.parts.map(maximizeFormula);
  if (config.isCritical) return;
  const targets = targetActors();
  const crit = !!state["critical.all"] || (targets.length === 1 && !!stateOf(targets[0])["grants.critical.all"]);
  if (!crit) return;
  if (damage.length === config.rolls.length) config.isCritical = true;
  for (const roll of damage) { roll.options ??= {}; roll.options.isCritical = true; }
}

function saveOutcome(actor, options) {
  const card = options?.originatingMessage;
  const usage = card?.system?.origin ?? null;
  const outcomes = usage?.system?.outcomes;
  if (!outcomes?.get) return { outcome: null, ability: null };
  const uuids = [actor.uuid, actor.token?.uuid, ...(actor.getActiveTokens?.(false, true) ?? []).map((t) => t?.uuid)].filter(Boolean);
  const outcome = uuids.map((u) => outcomes.get(u)).find(Boolean) ?? null;
  const activity = usage.getAssociatedActivity?.() ?? card.getAssociatedActivity?.();
  const saves = activity?.save?.ability;
  const ability = typeof saves === "string" ? saves : saves?.first?.() ?? saves?.values?.().next().value ?? null;
  return { outcome, ability, source: activity?.actor ?? activity?.item?.actor ?? null };
}

function onCalculateDamage(actor, damages, options) {
  if (!enabled() || !actor || !Array.isArray(damages)) return;
  const state = stateOf(actor);
  const { outcome, ability, source } = saveOutcome(actor, options);
  // Highlighted Panels does the same against a creature whose future is known.
  if (ability && outcome && (state[`superSaver.${ability}`] || game.modules.get(ID)?.api?.seesAhead?.(actor, source))) {
    // A super saver takes no damage on a success and half on a failure, whatever the activity's own onSave.
    scaleDamage(damages, superSaverFactor(outcome));
  }
  const dr = state["DR.all"];
  if (dr > 0) applyDamageReduction(damages, dr);
}

if (globalThis.Hooks) {
  Hooks.once("init", () => {
    game.settings.register(ID, "nativeMidiFlags", {
      name: "JJK5E.Settings.nativeMidiFlags.Name", hint: "JJK5E.Settings.nativeMidiFlags.Hint",
      scope: "world", config: true, type: Boolean, default: true
    });
  });
  Hooks.on("dnd5e.preRollD20TestV2", (config, _dialog, message) => onD20(config, message));
  Hooks.on("dnd5e.preRollDeathSaveV2", (config) => onDeathSave(config));
  Hooks.on("dnd5e.preRollDamageV2", (config) => onDamage(config));
  Hooks.on("dnd5e.calculateDamage", (actor, damages, options) => onCalculateDamage(actor, damages, options));
}
