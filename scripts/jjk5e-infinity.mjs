/**
 * JJK5e — Infinity (Limitless) answers attacks and saving throws by itself with Midi-QOL (3.33). V.6: when a weapon, spell or
 * cursed energy attack, or a save from outside the body, targets its bearer, a d6 of 4+ (3+ from level 6, 2+ from level 11) makes it
 * fail to touch them. Dodging rolls the d6 with advantage. It does not stop poison, or attacks its bearer cannot see, before level 6.
 */
export const infinityNeeds = (level) => (level >= 11 ? 2 : level >= 6 ? 3 : 4);

/** Why Infinity does not answer this use, or null when it rolls. */
export function infinityBypass({ level = 1, seen = true, poison = false, amplified = false, sureHit = false, own = false, type = "attack", melee = false }) {
  if (own) return "own";
  if (!["attack", "save"].includes(type)) return "other";
  if (sureHit) return "domain";
  if (amplified && melee) return "amplification";
  return level < 6 && (poison || !seen) ? (poison ? "poison" : "unseen") : null;
}

export function connectInfinity(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, reportError, onHook, liveWard, characterLevel, hasKind, sureHit, sustained } = d;
  const docOf = (token) => token?.document ?? token, list = (set) => [...(set?.documents ?? set ?? [])];
  const active = (actor) => [...(actor?.effects ?? [])].some((e) => liveWard(e) && !e.transfer && e.name === "Infinity");
  const ROLLED = new WeakMap();

  // 1 CE spent off your own turn is the automatic 6 of the next roll; on your turn the same activity is the upkeep.
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = activity?.actor ?? activity?.item?.actor;
    if (activity?.id !== "5U2nqwCaRX6vM4sS" || !actor?.isOwner || (game.combat?.started && game.combat.combatant?.actor?.uuid === actor.uuid)) return;
    await actor.setFlag(ID, "infinityNext", true);
    ui.notifications.info(t("Infinity.Next"));
  });

  async function answer(workflow) {
    const activity = workflow?.activity, attacker = workflow?.actor, type = activity?.type;
    if (!setting("infinityRoll") || !attacker || ROLLED.has(workflow)) return;
    const bearers = list(type === "attack" ? workflow.hitTargets : workflow.targets).filter((tk) => active(docOf(tk)?.actor));
    if (!bearers.length) return;
    const stopped = [];
    ROLLED.set(workflow, stopped);
    for (const token of bearers) {
      const actor = docOf(token).actor, level = characterLevel(actor);
      const damage = new Set((activity.damage?.parts ?? []).flatMap((p) => [...(p.types ?? [])]));
      let seen = true; try { seen = globalThis.MidiQOL?.canSense?.(docOf(token), workflow.token ?? workflow.tokenUuid) !== false; } catch { seen = true; }
      if (infinityBypass({ level, seen, poison: damage.size === 1 && damage.has("poison"), own: attacker.uuid === actor.uuid, type, melee: activity.attack?.type?.value === "melee",
        amplified: hasKind(attacker, "domainAmplification"), sureHit: sureHit(workflow, token) })) continue;
      const six = sustained(actor) || actor.getFlag(ID, "infinityNext"), dodge = ["dodge", "dodging"].some((s) => actor.statuses?.has?.(s)) || [...actor.effects].some((e) => liveWard(e) && /^(dodge|dodge action|esquivar)$/i.test(e.name));
      const roll = await new Roll(six ? "6" : dodge ? "2d6kh" : "1d6").evaluate(), need = infinityNeeds(level), stops = roll.total >= need;
      if (actor.getFlag(ID, "infinityNext") && !sustained(actor) && actor.isOwner) await actor.unsetFlag(ID, "infinityNext");
      if (stops) stopped.push(docOf(token).uuid);
      await chat(actor, `<p><strong>Infinity</strong>: ${t(stops ? "Infinity.Stops" : "Infinity.Passes", { roll: roll.total, need, name: esc(activity.item?.name ?? "") })}</p>`, six ? {} : { rolls: [roll] });
    }
    for (const key of ["targets", "hitTargets", "hitTargetsEC", "saves", "failedSaves", "applicationTargets", "effectTargets"]) {
      if (typeof workflow[key]?.delete === "function") for (const tk of list(workflow[key])) if (stopped.includes(docOf(tk)?.uuid)) workflow[key].delete(tk);
    }
  }
  const run = (workflow) => answer(workflow).catch((err) => reportError("Infinity", err));
  Hooks.on("midi-qol.hitsChecked", (workflow) => (workflow?.activity?.type === "attack" ? run(workflow) : undefined));
  Hooks.on("midi-qol.preCheckSaves", (workflow) => (workflow?.activity?.type === "save" ? run(workflow) : undefined));
}
