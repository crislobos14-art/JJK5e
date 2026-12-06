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
 * Flags this file does not handle (superSaver, magicResistance, max.damage, ignoreCover, grants.disadvantage.save) stay
 * Midi-only. OverTime is handled by the nativeOverTime setting in jjk5e.js.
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
  try {
    const applied = actor.appliedEffects;
    if (Array.isArray(applied)) return applied;
  } catch { /* older data */ }
  const all = typeof actor.allApplicableEffects === "function" ? [...actor.allApplicableEffects()] : [...(actor.effects ?? [])];
  return all.filter((e) => e && !e.disabled && !e.isSuppressed);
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

/** Damage reduction applied to dnd5e's calculated damages, in place (pure). Healing and temporary HP are untouched. */
export function applyDamageReduction(damages, amount) {
  let left = Math.max(0, Number(amount) || 0);
  for (const damage of damages ?? []) {
    if (!left) break;
    if (["healing", "temphp"].includes(damage?.type) || !(Number(damage?.value) > 0)) continue;
    const cut = Math.min(left, Number(damage.value));
    damage.value = Number(damage.value) - cut;
    left -= cut;
  }
  return damages;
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

function onD20(config) {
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
  const actionType = kind === "attack" ? config.subject?.actionType ?? null : null;
  const plan = d20Plan(kind, { ability: config.ability ?? null, detail: config.skill ?? config.tool ?? null, actionType },
    stateOf(actor), kind === "attack" ? targetActors().map(stateOf) : []);
  if (plan.fail) {
    failCard(actor, kind === "attack" ? "AttackFails" : "SaveFails");
    return false;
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
  if (!actor || config.isCritical) return;
  const targets = targetActors();
  const crit = !!stateOf(actor)["critical.all"] || (targets.length === 1 && !!stateOf(targets[0])["grants.critical.all"]);
  if (!crit) return;
  config.isCritical = true;
  for (const roll of config.rolls ?? []) { roll.options ??= {}; roll.options.isCritical = true; }
}

function onCalculateDamage(actor, damages) {
  if (!enabled() || !actor) return;
  const dr = stateOf(actor)["DR.all"];
  if (dr > 0) applyDamageReduction(damages, dr);
}

if (globalThis.Hooks) {
  Hooks.once("init", () => {
    game.settings.register(ID, "nativeMidiFlags", {
      name: "JJK5E.Settings.nativeMidiFlags.Name", hint: "JJK5E.Settings.nativeMidiFlags.Hint",
      scope: "world", config: true, type: Boolean, default: true
    });
  });
  Hooks.on("dnd5e.preRollD20TestV2", (config) => onD20(config));
  Hooks.on("dnd5e.preRollDeathSaveV2", (config) => onDeathSave(config));
  Hooks.on("dnd5e.preRollDamageV2", (config) => onDamage(config));
  Hooks.on("dnd5e.calculateDamage", (actor, damages) => onCalculateDamage(actor, damages));
}
