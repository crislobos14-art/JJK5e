/**
 * BG3 Inspired HUD bridge (bg3-hud-core / bg3-hud-dnd5e 0.8.0).
 *
 * On Foundry 14 and dnd5e 6 the HUD turns off two of its own features: its ADV/DIS buttons stop
 * changing rolls, and its Bonus/Reaction filters stop following the action economy. JJK5e puts
 * both back from its own turn state, only while the HUD's own path is off.
 */
const BG3_HUD = "bg3-hud-dnd5e";
const BG3_ROLL_EVENTS = ["dnd5e.preRollAttackV2", "dnd5e.preRollSavingThrowV2", "dnd5e.preRollSkillV2",
  "dnd5e.preRollAbilityCheckV2", "dnd5e.preRollConcentrationV2", "dnd5e.preRollDeathSaveV2", "dnd5e.preRollToolV2"];
const bg3Major = version => Number.parseInt(String(version ?? "").split(".")[0], 10) || 0;

/** True when the HUD's dnd5e adapter is active on dnd5e 6 or later, where its own ADV/DIS and filter sync are off. */
export function bg3BridgeNeeded(g = globalThis.game) {
  return !!g?.modules?.get?.(BG3_HUD)?.active && g?.system?.id === "dnd5e" && bg3Major(g.system.version) >= 6;
}

/** The actor a dnd5e (or Midi-QOL) roll config belongs to. */
export function bg3RollActor(config) {
  if (config?.workflow?.actor) return config.workflow.actor;
  const subject = config?.subject;
  if (!subject) return null;
  return subject.documentName === "Actor" ? subject : subject.actor ?? subject.item?.actor ?? null;
}

const bg3SameActor = (a, b) => !!a && !!b && (a === b || (a.uuid && a.uuid === b.uuid));

/** Put the HUD's ADV/DIS state on the roll. Returns whether it applied. */
export function bg3ApplyHudState(config, state) {
  if (!config || !["advBtn", "disBtn"].includes(state)) return false;
  config.advantage = state === "advBtn";
  config.disadvantage = state === "disBtn";
  return true;
}

/**
 * @param {object} deps
 * @param {(actor: Actor) => {active:boolean, bonus:boolean|null, reaction:boolean|null}|null} deps.turnState
 * @param {() => boolean} deps.enabled
 * @param {(where: string, err: Error) => void} [deps.report]
 */
export function registerBG3Bridge({ turnState, enabled, report = () => {} }) {
  const live = () => bg3BridgeNeeded() && enabled();
  const app = () => globalThis.ui?.BG3HUD_APP;

  // ADV/DIS buttons: the state lives in the adapter's actor flags (advState, advOnce).
  const onRoll = config => {
    if (!live()) return;
    const actor = app()?.currentActor;
    if (!bg3SameActor(actor, bg3RollActor(config))) return;
    if (!bg3ApplyHudState(config, actor.getFlag?.(BG3_HUD, "advState"))) return;
    if (!actor.getFlag?.(BG3_HUD, "advOnce") || !actor.isOwner) return;
    const bonuses = app()?.components?.situationalBonuses;
    const clear = typeof bonuses?.clearState === "function" ? bonuses.clearState()
      : actor.unsetFlag(BG3_HUD, "advState").then(() => actor.unsetFlag(BG3_HUD, "advOnce"));
    Promise.resolve(clear).catch(err => report("BG3 HUD advantage", err));
  };
  for (const event of BG3_ROLL_EVENTS) Hooks.on(event, onRoll);

  // Bonus/Reaction filters: mark them used while the actor has spent its bonus action or reaction.
  let timer = null;
  const sync = () => {
    timer = null;
    if (!live()) return;
    const filters = app()?.components?.filters;
    const actor = filters?.actor ?? app()?.currentActor;
    if (!filters || !actor || typeof filters.getAllFilterButtons !== "function") return;
    const state = turnState(actor);
    const spent = { bonus: !!(state?.active && state.bonus), reaction: !!(state?.active && state.reaction) };
    for (const button of filters.getAllFilterButtons()) {
      const id = button?.data?.id;
      if (!(id in spent)) continue;
      if (spent[id] !== (filters.used ?? []).includes(button)) filters.used = button;
    }
  };
  const schedule = () => { if (!timer && live()) timer = setTimeout(() => { try { sync(); } catch (err) { report("BG3 HUD filters", err); } }, 120); };
  for (const hook of ["updateCombat", "deleteCombat", "dnd5e.postUseActivity", "createActiveEffect", "deleteActiveEffect",
    "controlToken", "bg3HudReady", "jjk5e.turnActivity"]) Hooks.on(hook, schedule);
  return { sync, onRoll };
}
