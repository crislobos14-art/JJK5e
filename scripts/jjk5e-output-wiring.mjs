/**
 * JJK5e — connects Reduced Output by source to Foundry (3.31): Maximum Output, Technique Burnout, Sealing Cube, Soul Punch,
 * rests, Black Flash and the GM's buttons. It also ends the module's effects when Foundry or DAE only mark them as expired.
 */
import { outputSources, outputTotal, addOutput, setOutput, decayOutput, dropOutput, restOutput, blackFlashOutput, effectRanOut, roundsStillLeft, effectSeconds } from "./jjk5e-output-engine.mjs";

export function connectOutput(d) {
  const { MODULE_ID: ID, t, esc, onHook, reportError, isActiveGM, RO_ROWS, ICONS, setKindEffect, safeDelete, liveWard, originActor, originItem, hasFeatureNamed, ceMod, deciders, confirmDialog,
    viaTech, GM_EXTRA, TECH_ACTIONS, isBurnoutFx, optOn } = d;
  const worldTime = () => Number(game.time?.worldTime) || 0;
  const flag = (actor, key) => actor?.getFlag?.(ID, key);
  const read = (actor) => outputSources({ sources: flag(actor, "outputSources"), total: flag(actor, "reducedOutput"), burnout: flag(actor, "burnoutRO"),
    cubes: [...(actor?.effects ?? [])].filter((e) => Number(e.flags?.[ID]?.sealedOutput) > 0).map((e) => ({ effect: e.id, levels: e.flags[ID].sealedOutput })) });

  /** One change at a time per actor: each reads what the previous one wrote. */
  const LINES = new Map();
  function change(actor, edit) {
    const run = (LINES.get(actor.uuid) ?? Promise.resolve()).catch(() => {}).then(async () => write(actor, await edit(read(actor))));
    LINES.set(actor.uuid, run);
    run.catch(() => {}).finally(() => { if (LINES.get(actor.uuid) === run) LINES.delete(actor.uuid); });
    return run;
  }
  async function write(actor, next) {
    if (!next) return outputTotal(read(actor));
    const stored = flag(actor, "outputSources") ?? {}, level = outputTotal(next), changes = { "flags.jjk5e.reducedOutput": level };
    // Entry by entry, so two clients that add different sources keep both.
    for (const id of Object.keys(stored)) if (!next[id]) changes[`flags.jjk5e.outputSources.-=${id}`] = null;
    for (const [id, row] of Object.entries(next)) if (JSON.stringify(stored[id]) !== JSON.stringify(row)) changes[`flags.jjk5e.outputSources.${id}`] = row;
    await actor.update(changes, { jjk5eOutput: true });
    if (flag(actor, "burnoutRO")) await actor.unsetFlag(ID, "burnoutRO");
    const rows = Object.values(next).map((row) => `<li>${t(`Output.Source.${row.kind}`)}: ${row.levels}${row.name ? ` (${esc(row.name)})` : ""} · ${t(`Output.Until.${row.recover}`)}</li>`).join("");
    await setKindEffect(actor, "reduced", level ? { name: `${t("Output.Reduced")} ${level}`, img: `${ICONS}/reduced.svg`,
      description: `<p><strong>${RO_ROWS[level]}</strong></p><ul>${rows}</ul><p>${t("Output.ReducedDescription")}</p>` } : null);
    return level;
  }

  /** By hand. Raising it restarts the minute: an old "last spent" time must not take the new levels at once. */
  const setReducedOutput = (actor, level) => change(actor, async (sources) => {
    if (Number(level) > outputTotal(sources) && Number.isFinite(flag(actor, "lastCESpendTime"))) await actor.unsetFlag(ID, "lastCESpendTime");
    return setOutput(sources, level);
  });
  const addReducedOutput = (actor, { id, levels = 1, cap = Infinity, ...row }) => change(actor, (sources) => addOutput(sources, id, { at: worldTime(), actor: actor.uuid, ...row }, levels, cap));
  const dropReducedOutput = (actor, test) => change(actor, (sources) => dropOutput(sources, test));
  const flashReducedOutput = (actor) => change(actor, blackFlashOutput);

  /** GM, on world time: Maximum Output's own levels fall by 1 for each full minute without spending CE. */
  async function decayReducedOutput(now = worldTime()) {
    const scenes = [...new Set([game.scenes?.active, canvas?.scene].filter(Boolean))];
    const actors = [...(game.actors ?? []), ...scenes.flatMap((sc) => [...(sc.tokens ?? [])].filter((tk) => !tk.actorLink).map((tk) => tk.actor))];
    for (const actor of new Set(actors.filter(Boolean))) {
      if (!(Number(flag(actor, "reducedOutput")) > 0)) continue;
      const step = decayOutput(read(actor), now, flag(actor, "lastCESpendTime"));
      if (!step) continue;
      if (!step.start) await change(actor, (sources) => decayOutput(sources, now, flag(actor, "lastCESpendTime"))?.sources ?? null);
      await actor.setFlag(ID, "lastCESpendTime", step.clock);
    }
  }

  // A macro or an older module version may still write the total alone.
  onHook("updateActor", (actor, changes, options, userId) => {
    if (userId !== game.user.id || options?.jjk5eOutput || !flag(actor, "outputSources")) return;
    const level = foundry.utils.getProperty(changes, "flags.jjk5e.reducedOutput") ?? changes["flags.jjk5e.reducedOutput"];
    if (level !== undefined && level !== outputTotal(read(actor))) setReducedOutput(actor, level).catch((err) => reportError("reduced output", err));
  });

  /* ---- Technique Burnout: 2 temporary levels ---- */
  onHook("createActiveEffect", async (effect, _options, userId) => {
    const actor = effect.parent;
    if (userId !== game.user.id || !isBurnoutFx(effect) || !optOn("outputBurnout") || actor?.documentName !== "Actor") return;
    await addReducedOutput(actor, { id: "burnout", kind: "burnout", levels: 2, cap: 2, effect: effect.uuid });
  });
  onHook("deleteActiveEffect", async (effect, options, userId) => {
    const actor = effect.parent;
    if (userId !== game.user.id || !isBurnoutFx(effect) || options?.jjk5eZone || actor?.documentName !== "Actor") return;
    if (Object.values(read(actor)).some((row) => row.kind === "burnout")) await dropReducedOutput(actor, (row) => row.kind === "burnout");
  });

  /* ---- Sealing Cube: 6 levels while trapped, when its owner chooses to ---- */
  const isCube = (effect) => effect?.parent?.documentName === "Actor" && effect.name === "Trapped in a Perfect Cube";
  onHook("createActiveEffect", async (effect) => {
    if (!isCube(effect)) return;
    const caster = originActor(effect);
    // The caster's player answers; with nobody at that end, the GM does.
    if (!caster || !hasFeatureNamed(caster, "Sealing Cube") || deciders(caster)[0] !== game.user.id) return;
    if (!await confirmDialog("Sealing Cube", `<p>${t("Output.SealAsk", { name: esc(effect.parent.name) })}</p>`)) return;
    await viaTech("sealOutput", { actorUuid: caster.uuid, effectUuid: effect.uuid });
  });
  GM_EXTRA.sealOutput = async ({ actorUuid, effectUuid }) => {
    const effect = await fromUuid(effectUuid).catch(() => null), caster = originActor(effect);
    if (!isActiveGM() || !isCube(effect) || !liveWard(effect) || caster?.uuid !== actorUuid || !hasFeatureNamed(caster, "Sealing Cube")) return false;
    await addReducedOutput(effect.parent, { id: `cube-${effect.id}`, kind: "cube", levels: 6, cap: 6, by: caster.uuid, name: caster.name, item: originItem(effect)?.uuid ?? null, effect: effect.uuid });
    return true;
  };
  TECH_ACTIONS.add("sealOutput");
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent, id = `cube-${effect?.id}`;
    if (!isActiveGM() || actor?.documentName !== "Actor" || !read(actor)[id]) return;
    await dropReducedOutput(actor, (_row, key) => key === id);
  });

  /** Soul Punch: 1 level each time it deals damage, up to the attacker's CE modifier on that target, until a rest. */
  async function soulPunchOutput(target, attacker, name) {
    if (!target || !attacker) return;
    await addReducedOutput(target, { id: `punch-${String(attacker.uuid).replaceAll(".", "_")}`, kind: "punch", levels: 1, cap: Math.max(1, ceMod(attacker)), by: attacker.uuid, name });
  }

  /* ---- Effects that ran out ---- */
  const ours = (effect) => effect?.parent?.documentName === "Actor" && !effect.transfer && (!!effect.flags?.[ID] || !!originItem(effect)?.flags?.[ID]);
  const clockRunsInCombat = () => { try { return !!game.modules?.get?.("calendaria")?.active && !!game.settings.get("calendaria", "clockRunDuringCombat"); } catch (err) { reportError("calendar clock", err); return false; } };
  /** Foundry 14 and DAE mark an expired effect and keep it during combat. The module cleans up when an effect goes, so it goes now. */
  onHook("updateActiveEffect", (effect, changes, options) => {
    if (!isActiveGM() || !effectRanOut(changes, options) || !ours(effect) || effect.flags?.dae?.expiryMode === "suppress") return;
    // 3.64: a calendar whose clock keeps running during the fight ended «10 rounds» after a minute of talk. In combat its rounds count.
    if (clockRunsInCombat() && roundsStillLeft(effect, game.combat)) return effect.update({ "duration.expired": false, "start.time": (Number(game.time?.worldTime) || 0) - 6 * (game.combat.round - effect.start.round) });
    return safeDelete(effect);
  });
  /** What a rest outlasts: timed effects of the module no longer than the rest, when the world clock did not move. */
  onHook("dnd5e.restCompleted", async (actor, result, config) => {
    if (!actor?.isOwner || !result) return;
    const long = result.longRest ?? config?.type === "long";
    if (Object.keys(read(actor)).length) await change(actor, restOutput);
    const seconds = 60 * (Number(config?.duration) || (long ? 480 : 60));
    const over = [...(actor.effects ?? [])].filter((e) => ours(e) && (long || !e.flags?.[ID]?.untilLongRest) && effectSeconds(e.duration) <= seconds && effectSeconds(e.duration) !== null);
    // A domain that ended during the rest also left its burnout behind (jjk5eRest).
    for (const effect of over) if (actor.effects.get(effect.id)) await effect.delete({ jjk5eRest: true });
  });

  return { setReducedOutput, addReducedOutput, dropReducedOutput, flashReducedOutput, decayReducedOutput, soulPunchOutput, outputSourcesOf: read };
}
