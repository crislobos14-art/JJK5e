/**
 * JJK5e — what a use can leave behind when something ends out of order (3.54). jjk5e.js calls connectLeftovers once.
 *  - The caster of an open domain is deleted (its actor, or the token of an unlinked creature): the zone and its marks go with it.
 *  - Concentration ends: the effects of that same activity end too, also those that the module or the GM put by hand and nobody tied to it.
 *  - scan() lists what is left in the world for the Technique Inspector; repair() does only what cannot remove anything of the table.
 * Ending a combat or changing the scene removes nothing here: each effect keeps the duration of its manual.
 */
import { isCopy } from "./jjk5e-base.mjs";

const idsOf = (activity) => new Set((activity?.effects ?? []).map((x) => x._id ?? x.id).filter(Boolean));
/** The effects of `list` that came from an activity which needs concentration: same item, and one of the effects of that activity. Pure. */
export function heldByConcentration(list, itemUuid, activity) {
  const ids = idsOf(activity), names = new Set([...ids].map((id) => activity.item?.effects?.get?.(id)?.name).filter(Boolean));
  return [...(list ?? [])].filter((e) => {
    const from = String(e.flags?.jjk5e?.cause ?? e.origin ?? "");
    return (from === itemUuid || from.startsWith(`${itemUuid}.`)) && (names.has(e.name) || ids.has(e.id));
  });
}
/** Does this effect name an actor or an item that is not there any more? `find(uuid)` answers the document or null. Pure. */
export function lostSource(effect, find) {
  const m = /^((?:Scene\.\w+\.Token\.\w+(?:\.Actor\.\w+)?)|(?:Actor\.\w+))(?:\.|$)/.exec(effect?.origin ?? "");
  return !!m && !find(m[1]);
}

export function connectLeftovers({ MODULE_ID: ID, t, reportError, isActiveGM, safeDelete, sweepDomainLeftovers, queueDomainWork, barrierIssues, repairBarriers, summons, findPool, sceneActors }) {
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };

  /* ---- the caster is gone ---- */
  const sweep = (scenes) => queueDomainWork(async () => { for (const scene of scenes) await sweepDomainLeftovers(scene); }).catch((err) => reportError("leftovers", err));
  const ownsZone = (scene, uuid) => [...(scene?.regions ?? []), ...(scene?.templates ?? [])].some((r) => r.flags?.[ID]?.domain === uuid);
  Hooks.on("deleteActor", (actor) => {
    if (!isActiveGM() || actor?.isToken) return;
    const scenes = [...(game.scenes ?? [])].filter((scene) => ownsZone(scene, actor.uuid));
    if (scenes.length) sweep(scenes);
  });
  Hooks.on("deleteToken", (token) => {
    // The domain of a linked creature belongs to its actor, which is still there.
    if (!isActiveGM() || token?.actorLink || isCopy(token)) return;
    const uuid = token?.actor?.uuid ?? `${token?.uuid}.Actor.${token?.actorId}`;
    if (ownsZone(token?.parent, uuid)) sweep([token.parent]);
  });

  /* ---- concentration ---- */
  const isConcentration = (effect) => !!effect?.statuses?.has?.("concentrating") || [...(effect?.statuses ?? [])].includes("concentrating");
  const activityOf = (effect) => { const x = effect?.flags?.dnd5e?.activity, item = get(effect?.flags?.dnd5e?.item?.uuid), id = x?.id ?? String(x?.uuid ?? "").split(".").at(-1); return item?.system?.activities?.get?.(id) ?? null; };
  /** Whoever a use could reach: the creatures of the scene and of the combat. */
  const near = () => [...new Set([...sceneActors(), ...[...(game.combat?.combatants ?? [])].map((c) => c.actor)].filter(Boolean))];
  Hooks.on("deleteActiveEffect", (effect, options) => {
    if (!isActiveGM() || options?.jjkRewind || !isConcentration(effect)) return;
    const activity = activityOf(effect), itemUuid = activity?.item?.uuid;
    if (!itemUuid || !activity.item.flags?.[ID] || !idsOf(activity).size) return;
    // dnd5e and Midi-QOL end first whatever they had tied to it. Concentration on the same thing again keeps it.
    setTimeout(async () => {
      const again = [...(effect.parent?.effects ?? [])].some((e) => isConcentration(e) && activityOf(e)?.item?.uuid === itemUuid);
      if (again || !isActiveGM()) return;
      try { for (const actor of new Set([effect.parent, ...near()])) for (const e of heldByConcentration(actor.effects, itemUuid, activity)) if (actor.effects.get(e.id) && !e.transfer) await safeDelete(e); }
      catch (err) { reportError("leftovers", err); }
    }, 250);
  });

  /* ---- what is left in the world ---- */
  /** [{ kind, name, where, detail, safe }]: `safe` is what repair() can settle. */
  function scan() {
    const out = [], add = (kind, name, where, detail, safe) => out.push({ kind, name: name || "—", where: where || "—", detail, safe });
    const open = (uuid, opening) => { const s = get(uuid)?.flags?.[ID]?.domainState; return !!s?.open && (!opening || s.openingId === opening); };
    for (const scene of game.scenes ?? []) {
      for (const r of [...(scene.regions ?? []), ...(scene.templates ?? [])]) { const f = r.flags?.[ID]; if (f?.domain && !open(f.domain, f.openingId)) add("zone", r.name, scene.name, t("Leftover.Zone"), true); }
      for (const issue of barrierIssues(scene) ?? []) add("barrier", issue.barrier?.name, scene.name, t(`Leftover.${issue.kind}`), ["noRegion", "destroyedActive", "expiredActive"].includes(issue.kind));
    }
    for (const p of summons?.diagnose?.() ?? []) add("summon", p.token?.name ?? p.entry?.name, p.token?.parent?.name ?? p.actor?.name, t(`Leftover.${p.kind}`), ["orphanRecord", "unrecorded"].includes(p.kind));
    for (const actor of new Set([...near(), ...(game.actors ?? [])])) {
      for (const e of actor.effects ?? []) if (e.flags?.[ID] && lostSource(e, get)) add("effect", e.name, actor.name, t("Leftover.Effect"), false);
      const waiting = (findPool(actor)?.flags?.[ID]?.ceLedger ?? []).filter?.((x) => ["reserved", "review"].includes(x?.state) && !(Date.now() < Number(x.expires))) ?? [];
      if (waiting.length) add("payment", actor.name, "", t("Leftover.Payment", { n: waiting.length }), false);
    }
    return out;
  }
  /** Only links and drawings of the module: no token, no actor and no effect is deleted. Running it twice changes nothing more. */
  async function repair() {
    if (!isActiveGM()) return 0;
    const before = scan().filter((x) => x.safe).length;
    await queueDomainWork(() => sweepDomainLeftovers());
    for (const scene of game.scenes ?? []) if ((barrierIssues(scene) ?? []).length) await repairBarriers(scene);
    await summons?.repair?.({ deleteOrphanTokens: false });
    return before - scan().filter((x) => x.safe).length;
  }
  return { scan, repair };
}
