/**
 * JJK5e — how long «until the end of your next turn» lasts (3.66). jjk5e.js calls connectTurns once.
 *
 * Foundry 14 ends an effect when its time has passed AND its event arrives. DAE turns the old special durations into that event and keeps the
 * rounds, so «1 round, end of its turn» first let a whole round go by and then waited for the turn: one round too many, two with «2 rounds».
 * An effect says here what the manual says (flags.jjk5e.until) and gets the event alone, with no rounds before it.
 *
 *   turn          the rest of the current turn          «until the end of the turn»
 *   bearerTurn    the end of its bearer's turn: this one when it is the bearer's, else the next one   «until the end of their turn»
 *   casterTurn    the same for whoever used it          «until the end of your turn»
 *   bearerStart, bearerEnd    the start or the end of the bearer's next turn
 *   casterStart, casterEnd    the start or the end of the next turn of whoever used it
 *
 * Foundry 13 has no such events: there DAE reads flags.dae.specialDuration, as before.
 *
 * connectSpent ends what one roll uses up in the two cases where Midi-QOL leaves it on (3.67): a reduction that took all of the damage, and an
 * effect «on the next technique» when that technique is a feature and not a spell.
 */
const TURN_EVENTS = { bearerStart: "targetStart", bearerEnd: "targetEnd", casterStart: "sourceStart", casterEnd: "sourceEnd" };
const TURN_SPECIAL = { turnStart: "bearerStart", turnEnd: "bearerEnd", turnStartSource: "casterStart", turnEndSource: "casterEnd" };
const TURN_NATIVE = Object.fromEntries(Object.entries(TURN_EVENTS).map(([until, event]) => [event, until]));
export const TURN_ENDS = Object.freeze(["turn", "bearerTurn", "casterTurn", ...Object.keys(TURN_EVENTS)]);

/** The duration of Foundry 14 for one of those ends. `turnOf`: whose turn it is now, "bearer", "caster", "both" or null (pure, tested).
 * With no combat there are no turns: a turn is the 6 seconds of a round, and it also lasts into a combat that starts right after. */
export function turnDuration(until, turnOf = null, fighting = true) {
  const own = { bearerTurn: ["bearer", "both"], casterTurn: ["caster", "both"] }[until];
  if (until === "turn" && !fighting) return { value: 1, units: "rounds", expiry: null };
  if (until === "turn" || own?.includes(turnOf)) return { value: 0, units: "rounds", expiry: "turnEnd" };
  const event = TURN_EVENTS[own ? until.replace("Turn", "End") : until];
  if (!event) return null;
  return fighting ? { value: null, units: "seconds", expiry: event } : { value: 1, units: "rounds", expiry: event };
}
/** What an effect says about its end: its own flag, or the special duration of a sheet copied before 3.66 (one or two rounds only). */
export function untilOf(effect) {
  const said = effect?.flags?.jjk5e?.until;
  if (TURN_ENDS.includes(said)) return said;
  const duration = effect?.duration ?? {}, rounds = Number(duration.value ?? duration.rounds) || 0;
  if (rounds > 2 || duration.value != null && duration.units !== "rounds" && duration.units !== undefined) return null;
  return TURN_SPECIAL[(effect?.flags?.dae?.specialDuration ?? []).find((s) => TURN_SPECIAL[s])] ?? TURN_NATIVE[duration.expiry] ?? null;
}
/** The special durations that stay: those that are not a turn («its next attack», «when it is hit»). */
export const otherEvents = (list) => (Array.isArray(list) ? list.filter((s) => !TURN_SPECIAL[s]) : []);
/**
 * Whether an effect still runs. In Foundry 14 one that waits for its event has 0 left and is still on: «until the end of the turn» has 0 from
 * the start, and a minute has 0 during its last round. Foundry says when it is over with `expired`.
 */
export const stillRuns = (duration) => duration?.expired !== true && (duration?.remaining == null || duration.remaining > 0 || !!duration.expiry);
/** Seconds that an effect still lasts, or null without a fixed end. Foundry 14 counts what remains in the unit of the effect (pure, tested). */
export function secondsLeft(duration) {
  const number = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const exact = number(duration?.secondsRemaining), left = number(duration?.remaining);
  if (exact !== null) return exact;
  return left === null ? null : left * ({ rounds: 6, turns: 6, minutes: 60, hours: 3600, days: 86400 }[duration.units] ?? 1);
}

export function connectTurns({ fxV14, originItem, originActor, reportError }) {
  const native = () => fxV14() && !!CONFIG.DND5E?.pseudoExpiryEvents;
  const ours = (effect) => effect?.parent?.documentName === "Actor" && !effect.transfer && (!!effect.flags?.jjk5e || !!originItem(effect)?.flags?.jjk5e);
  const turnOf = (bearer, caster) => {
    const now = game.combat?.started ? game.combat.combatant?.actor?.uuid : null;
    if (!now) return null;
    const mine = bearer?.uuid === now, theirs = caster?.uuid === now;
    return mine && theirs ? "both" : mine ? "bearer" : theirs ? "caster" : null;
  };
  /** Whoever used it. The origin may be the sheet itself. */
  function casterOf(effect) {
    const actor = originActor(effect);
    if (actor) return actor;
    let origin = null;
    try { origin = effect.origin ? fromUuidSync(effect.origin) : null; } catch { origin = null; }
    return origin?.documentName === "Actor" ? origin : null;
  }
  /** The changes that give an effect its end, or null when it has none of these. */
  function ending(effect) {
    const until = untilOf(effect), duration = until && turnDuration(until, turnOf(effect.parent, casterOf(effect)), !!game.combat?.started);
    if (!duration) return null;
    // Lasting Field: «increase the duration by 1 round per CE», and then the start of the turn as always.
    const more = effect.flags?.jjk5e?.antigravityFieldDuration && Number(effect.duration?.value) > 1 ? { value: Number(effect.duration.value), units: "rounds" } : {};
    return { ...duration, ...more };
  }
  // Last of all: DAE and the hooks that change the length of an effect go first.
  Hooks.once("ready", () => setTimeout(() => Hooks.on("preCreateActiveEffect", (effect) => {
    try {
      if (!native() || !ours(effect)) return;
      const duration = ending(effect);
      if (duration) effect.updateSource({ "duration.value": duration.value, "duration.units": duration.units, "duration.expiry": duration.expiry, "flags.dae.specialDuration": otherEvents(effect.flags?.dae?.specialDuration) });
    } catch (err) { reportError("turn duration", err); }
  }), 0));
  // Applied again, dnd5e starts the same effect over and writes a plain «start of the turn» on it.
  Hooks.on("preUpdateActiveEffect", (effect, changes) => {
    try {
      if (!native() || !ours(effect) || !(changes?.start || Object.keys(changes ?? {}).some((k) => k.startsWith("start.")))) return;
      const next = { parent: effect.parent, origin: changes.origin ?? effect.origin, system: effect.system, flags: foundry.utils.mergeObject(foundry.utils.deepClone(effect.flags ?? {}), changes.flags ?? {}, { inplace: false }), duration: changes.duration ?? effect.duration };
      const duration = TURN_ENDS.includes(next.flags.jjk5e?.until) || !changes.duration ? ending(next) : null;
      if (duration) foundry.utils.setProperty(changes, "duration", { ...duration, expired: false });
    } catch (err) { reportError("turn duration", err); }
  });
}

/** An effect that lowers or ignores the damage taken: Midi's reduction, or a resistance or immunity. */
const REDUCES = /^(flags\.midi-qol\.DR\.|system\.traits\.(dr|di|dm)\.)/;
/**
 * Whether a Midi damage entry says that the creature was hit and lost nothing. Midi only ends «the next damage taken» (isDamaged) when hit points
 * or temporary ones go down, so a reduction that leaves 0, like Swift Dodge, stayed on for every other attack of the round (pure, tested).
 */
export function tookNothing(entry) {
  const dealt = (entry?.damages ?? entry?.calculatedDamages ?? []).some((d) => Number(d?.value) > 0 && !["healing", "temphp", "maximum"].includes(d.type));
  return dealt && !Number(entry.hpDamage) && !Number(entry.tempDamage);
}
/** The effects of a creature that a hit without damage uses up (pure, tested). `changesOf` reads the changes of an effect. */
export const spentShields = (effects, changesOf) => [...(effects ?? [])].filter((e) => !e.disabled && (e.flags?.dae?.specialDuration ?? []).includes("isDamaged") && changesOf(e).some((c) => REDUCES.test(c?.key ?? "")));

export function connectSpent({ midiActive, changesOf, ours, isTechnique, viaTech, GM_EXTRA, TECH_ACTIONS, reportError }) {
  const USED_UP = ["isDamaged", "1Spell"];
  GM_EXTRA.endSpent = async ({ actorUuid, ids = [] }) => {
    const doc = await fromUuid(actorUuid).catch(() => null), actor = doc?.actor ?? doc;
    const gone = [...(actor?.effects ?? [])].filter((e) => ids.includes(e.id) && ours(e) && (e.flags?.dae?.specialDuration ?? []).some((s) => USED_UP.includes(s))).map((e) => e.id);
    if (gone.length) await actor.deleteEmbeddedDocuments("ActiveEffect", gone);
    return gone.length > 0;
  };
  TECH_ACTIONS.add("endSpent");
  const end = (actor, effects) => { const ids = effects.filter(ours).map((e) => e.id); return ids.length ? viaTech("endSpent", { actorUuid: actor.uuid, ids }) : null; };
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    (async () => {
      if (!midiActive() || !workflow || workflow.aborted) return;
      for (const entry of workflow.damageList ?? []) {
        if (!tookNothing(entry)) continue;
        const doc = await fromUuid(entry.targetUuid ?? entry.tokenUuid ?? entry.actorUuid ?? "").catch(() => null), actor = doc?.actor ?? doc;
        if (actor?.documentName === "Actor") await end(actor, spentShields(actor.effects, changesOf));
      }
      const { item, activity, actor } = workflow;
      if (!isTechnique(item) || item.type === "spell" || !["attack", "save", "damage"].includes(activity?.type)) return;
      await end(actor, [...(actor?.effects ?? [])].filter((e) => !e.disabled && !e.flags?.jjk5e?.convergence && (e.flags?.dae?.specialDuration ?? []).includes("1Spell")));
    })().catch((err) => reportError("spent effects", err));
  });
}
