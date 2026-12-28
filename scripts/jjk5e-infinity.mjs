/**
 * JJK5e — Infinity (Limitless) answers attacks and saving throws by itself with Midi-QOL (3.33). V.6: when a weapon, spell or
 * cursed energy attack, or a save from outside the body, targets its bearer, a d6 of 4+ (3+ from level 6, 2+ from level 11) makes it
 * fail to touch them. Dodging rolls the d6 with advantage. It does not stop poison, or attacks its bearer cannot see, before level 6.
 */
export const infinityNeeds = (level) => (level >= 11 ? 2 : level >= 6 ? 3 : 4);

/** Why Infinity does not answer this use, or null when it rolls. */
export function infinityBypass({ level = 1, seen = true, poison = false, amplified = false, sureHit = false, own = false, nullified = false, type = "attack", melee = false }) {
  if (own) return "own";
  if (!["attack", "save"].includes(type)) return "other";
  if (nullified) return "weapon";   // Inverted Spear of Heaven: «All magic and cursed energy-related features are deactivated against this weapon»
  if (sureHit) return "domain";
  if (amplified && melee) return "amplification";
  return level < 6 && (poison || !seen) ? (poison ? "poison" : "unseen") : null;
}

export function connectInfinity(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, reportError, onHook, liveWard, characterLevel, hasKind, sureHit, sustained, feetBetween = () => Infinity } = d;
  const docOf = (token) => token?.document ?? token, list = (set) => [...(set?.documents ?? set ?? [])];
  // «You can not use your Innate Technique unless you dismiss Domain Amplification»: Infinity rests while its bearer wears a domain.
  const active = (actor) => !hasKind(actor, "domainAmplification") && [...(actor?.effects ?? [])].some((e) => liveWard(e) && !e.transfer && e.name === "Infinity");
  // The Minor Innate Technique of Creeps and Curses: always a 4 or higher, with no exception written for poison or for what is not seen.
  const minor = (actor) => { const e = [...(actor?.effects ?? [])].find((x) => liveWard(x) && !x.transfer && x.name === "Infinity"); return e?.flags?.[ID]?.minorInfinity === true; };
  const ROLLED = new WeakMap();
  const dodging = (actor) => ["dodge", "dodging"].some((s) => actor?.statuses?.has?.(s)) || [...(actor?.effects ?? [])].some((e) => liveWard(e) && /^(dodge|dodge action|esquivar)$/i.test(e.name));
  /** Whose Infinity covers this token: its own, or that of a dodging ally that has it within reach («you can grant its benefits to any creatures within your reach»). */
  const coverOf = (token) => {
    const doc = docOf(token);
    if (active(doc?.actor)) return doc.actor;
    return [...(doc?.parent?.tokens ?? [])].find((tk) => tk.id !== doc.id && tk.actor && Number(tk.disposition) === Number(doc.disposition) && active(tk.actor) && dodging(tk.actor) && feetBetween(tk, doc) <= 5)?.actor ?? null;
  };
  /** The d6 of one creature, with what it has paid for. True when Infinity stops it. */
  async function d6(actor, name) {
    const six = sustained(actor) || actor.getFlag(ID, "infinityNext"), roll = await new Roll(six ? "6" : dodging(actor) ? "2d6kh" : "1d6").evaluate(), need = minor(actor) ? 4 : infinityNeeds(characterLevel(actor)), stops = roll.total >= need;
    if (actor.getFlag(ID, "infinityNext") && !sustained(actor) && actor.isOwner) await actor.unsetFlag(ID, "infinityNext");
    await chat(actor, `<p><strong>Infinity</strong>: ${t(stops ? "Infinity.Stops" : "Infinity.Passes", { roll: roll.total, need, name: esc(name ?? "") })}</p>`, six ? {} : { rolls: [roll] });
    return stops;
  }

  // 1 CE spent off your own turn is the automatic 6 of the next roll; on your turn the same activity is the upkeep.
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = activity?.actor ?? activity?.item?.actor;
    if ((activity?.id !== "5U2nqwCaRX6vM4sS" && !(activity?.id && activity.item?.flags?.[ID]?.infinitySix === activity.id)) || !actor?.isOwner || (game.combat?.started && game.combat.combatant?.actor?.uuid === actor.uuid)) return;
    await actor.setFlag(ID, "infinityNext", true);
    ui.notifications.info(t("Infinity.Next"));
  });

  async function answer(workflow) {
    const activity = workflow?.activity, attacker = workflow?.actor, type = activity?.type;
    if (!setting("infinityRoll") || !attacker || ROLLED.has(workflow)) return;
    const bearers = list(type === "attack" ? workflow.hitTargets : workflow.targets).filter((tk) => coverOf(tk));
    if (!bearers.length) return;
    const stopped = [];
    ROLLED.set(workflow, stopped);
    for (const token of bearers) {
      const actor = coverOf(token), level = minor(actor) ? 6 : characterLevel(actor);
      const damage = new Set((activity.damage?.parts ?? []).flatMap((p) => [...(p.types ?? [])]));
      let seen = true; try { seen = globalThis.MidiQOL?.canSense?.(docOf(token), workflow.token ?? workflow.tokenUuid) !== false; } catch { seen = true; }
      if (infinityBypass({ level, seen, poison: damage.size === 1 && damage.has("poison"), own: attacker.uuid === actor.uuid || attacker.uuid === docOf(token).actor?.uuid, type, melee: activity.attack?.type?.value === "melee", nullified: !!activity.item?.flags?.[ID]?.nullifies,
        amplified: hasKind(attacker, "domainAmplification"), sureHit: sureHit(workflow, token) })) continue;
      if (await d6(actor, activity.item?.name)) stopped.push(docOf(token).uuid);
    }
    for (const key of ["targets", "hitTargets", "hitTargetsEC", "saves", "failedSaves", "applicationTargets", "effectTargets"]) {
      if (typeof workflow[key]?.delete === "function") for (const tk of list(workflow[key])) if (stopped.includes(docOf(tk)?.uuid)) workflow[key].delete(tk);
    }
  }
  const run = (workflow) => answer(workflow).catch((err) => reportError("Infinity", err));
  Hooks.on("midi-qol.hitsChecked", (workflow) => (workflow?.activity?.type === "attack" ? run(workflow) : undefined));
  Hooks.on("midi-qol.preCheckSaves", (workflow) => (workflow?.activity?.type === "save" ? run(workflow) : undefined));
  /** For the saves that the module asks for by itself, outside a workflow. */
  return { stops: async (actor, name) => (setting("infinityRoll") && active(actor) ? d6(actor, name) : false) };
}
