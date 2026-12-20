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

/**
 * Midi-QOL 14.7 keeps its action counts in the actor flag `midi-qol.actions`
 * ({bonusActionsUsed, bonusActionsMax, reactionsUsed, reactionsMax}).
 */
export function bg3MidiSpent(actor) {
  if (globalThis.game?.modules?.get?.("midi-qol")?.active === false) return { bonus: false, reaction: false };
  let counts = actor?.flags?.["midi-qol"]?.actions;
  // Foundry rejects getFlag for unregistered scopes when Midi-QOL is absent.
  if (counts == null) {
    try { counts = actor?.getFlag?.("midi-qol", "actions"); } catch { /* optional integration */ }
  }
  if (!counts || typeof counts !== "object") return { bonus: false, reaction: false };
  return { bonus: (Number(counts.bonusActionsUsed) || 0) >= (Number(counts.bonusActionsMax) || 1),
    reaction: (Number(counts.reactionsUsed) || 0) >= (Number(counts.reactionsMax) || 1) };
}

/** A local patch of the HUD files (the BG3-Midi script) turns its own path back on: then this bridge stays out. */
export const BG3_PATCH_MARK = "game.release.generation === 14 &&";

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
  let patched = false;
  const live = () => !patched && bg3BridgeNeeded() && enabled();
  Hooks.once("ready", () => {
    if (!bg3BridgeNeeded()) return;
    globalThis.fetch?.(`modules/${BG3_HUD}/scripts/features/AdvantageState.js`, { cache: "no-store" })
      .then(response => (response.ok ? response.text() : ""))
      .then(text => { patched = text.includes(BG3_PATCH_MARK); if (patched) console.info("JJK5e | BG3 HUD patched locally: bridge off."); })
      .catch(() => {});
  });
  const app = () => globalThis.ui?.BG3HUD_APP;

  // ADV/DIS buttons: the state lives in the adapter's actor flags (advState, advOnce).
  const clearing = new WeakSet();
  const onRoll = config => {
    if (!live()) return;
    const actor = app()?.currentActor;
    if (!bg3SameActor(actor, bg3RollActor(config)) || clearing.has(actor)) return;
    if (!bg3ApplyHudState(config, actor.getFlag?.(BG3_HUD, "advState"))) return;
    if (!actor.getFlag?.(BG3_HUD, "advOnce") || !actor.isOwner) return;
    const bonuses = app()?.components?.situationalBonuses;
    clearing.add(actor);
    const clear = async () => {
      try {
        if (typeof bonuses?.clearState === "function") await bonuses.clearState();
        else {
          await actor.unsetFlag(BG3_HUD, "advState");
          await actor.unsetFlag(BG3_HUD, "advOnce");
        }
      } catch (err) { report("BG3 HUD advantage", err); }
      finally { clearing.delete(actor); }
    };
    void clear();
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
    const state = turnState(actor), midi = bg3MidiSpent(actor);
    const spent = { bonus: !!(state?.active && (state.bonus || midi.bonus)), reaction: !!(state?.active && (state.reaction || midi.reaction)) };
    for (const button of filters.getAllFilterButtons()) {
      const id = button?.data?.id;
      if (!(id in spent)) continue;
      if (spent[id] !== (filters.used ?? []).includes(button)) filters.used = button;
    }
  };
  const schedule = () => { if (!timer && live()) timer = setTimeout(() => { try { sync(); } catch (err) { report("BG3 HUD filters", err); } }, 120); };
  for (const hook of ["updateCombat", "deleteCombat", "dnd5e.postUseActivity", "createActiveEffect", "updateActiveEffect", "deleteActiveEffect",
    "controlToken", "bg3HudReady", "jjk5e.turnActivity"]) Hooks.on(hook, schedule);
  // Midi-QOL writes its action counts on the actor: follow updates of the actor the HUD shows.
  Hooks.on("updateActor", (actor, changes) => {
    const keys = Object.keys(changes ?? {});
    if (keys.length && keys.every(key => ["_id", "_stats", "folder", "sort"].includes(key))) return;
    const shown = app()?.components?.filters?.actor ?? app()?.currentActor;
    if (shown && bg3SameActor(shown, actor)) schedule();
  });
  return { sync, onRoll };
}
