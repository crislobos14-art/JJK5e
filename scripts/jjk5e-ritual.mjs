/**
 * JJK5e — the taming ritual of Ten Shadows (3.33). V.6: the shikigami must fall to its summoner alone, without their other
 * shikigami, and any creature within 50 ft takes part. The module keeps who was near and who hurt it; the GM decides.
 */
import { bodies } from "./jjk5e-base.mjs";

/** `near` and `dealers`: [{ uuid, name }]. `own`: uuids of the summoner and `helpers`, of their shikigami. Pure. */
export function ritualVerdict({ own, helpers = [], near = [], dealers = [] }) {
  const others = new Map();
  for (const who of [...near, ...dealers]) if (who?.uuid && who.uuid !== own) others.set(who.uuid, { ...who, own: helpers.includes(who.uuid), dealt: dealers.some((d) => d.uuid === who.uuid) });
  const rows = [...others.values()].filter((who) => !who.own || who.dealt);
  return { alone: !rows.length, didIt: dealers.some((d) => d.uuid === own), rows };
}

export function connectRitual(d) {
  const { MODULE_ID: ID, t, esc, docClass, reportError, isActiveGM, onHook, tokenDistance, trackers } = d;
  const docOf = (token) => token?.document ?? token;
  const isRitual = (token) => token?.flags?.[ID]?.tenShadowsRitual === true;
  const tokenOf = (actor) => docOf(actor?.token ?? bodies(actor)[0]);
  const from = (uuid) => { try { return fromUuidSync(uuid); } catch { return null; } };
  function summonerOf(token) {
    const entry = token?.flags?.[ID]?.summon, origin = token?.actor?.flags?.dnd5e?.summon?.origin ?? token?.flags?.dnd5e?.summon?.origin;
    const doc = from(entry?.summonerUuid ?? entry?.summoner) ?? from(origin);
    return doc?.documentName === "Actor" ? doc : doc?.actor ?? doc?.item?.actor ?? null;
  }
  const helpersOf = (token, summoner) => [...(token.parent?.tokens ?? [])].filter((o) => o.id !== token.id && o.actor && summonerOf(o)?.uuid === summoner?.uuid).map((o) => o.actor.uuid);
  const near = (token) => [...(token.parent?.tokens ?? [])].filter((o) => o.id !== token.id && o.actor && !o.hidden && tokenDistance(token.object ?? token, o.object ?? o) <= 50 * (/^m/i.test(token.parent?.grid?.units ?? "") ? 0.3048 : 1))
    .map((o) => ({ uuid: o.actor.uuid, name: o.name }));
  const merge = (a, b) => [...new Map([...(a ?? []), ...b].map((x) => [x.uuid, x])).values()];

  onHook("createToken", async (token) => { if (isActiveGM() && isRitual(token)) await token.setFlag(ID, "ritualNear", near(token)); });
  Hooks.on("dnd5e.applyDamage", (actor, amount, options) => {
    const token = tokenOf(actor);
    if (!(Number(amount) > 0) || !isRitual(token) || !actor.isOwner) return;
    const card = options?.originatingMessage ?? options?.origin, activity = card?.getAssociatedActivity?.(), attacker = activity?.actor ?? activity?.item?.actor ?? card?.getAssociatedActor?.();
    if (!attacker) return;
    token.setFlag(ID, "ritualBy", merge(token.getFlag(ID, "ritualBy"), [{ uuid: attacker.uuid, name: attacker.name }])).then(() => fallen(actor)).catch((err) => reportError("ritual", err));
  });
  const POSTED = new Set();
  async function fallen(actor) {
    const token = tokenOf(actor);
    if (!isActiveGM() || !isRitual(token) || Number(actor.system?.attributes?.hp?.value) > 0 || POSTED.has(token.uuid)) return;
    const summoner = summonerOf(token), def = trackers()?.trackersFor?.(summoner)?.find((x) => x.id === "shadows"), names = (def?.entries ?? []).map(([name]) => name);
    const base = String(actor.name ?? token.name), name = names.find((n) => n.toLowerCase() === base.toLowerCase()) ?? names.find((n) => base.toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes(base.toLowerCase()));
    if (!summoner || !name) return;
    POSTED.add(token.uuid);
    const verdict = ritualVerdict({ own: summoner.uuid, helpers: helpersOf(token, summoner), near: merge(token.getFlag(ID, "ritualNear"), near(token)), dealers: token.getFlag(ID, "ritualBy") ?? [] });
    const rows = verdict.rows.map((r) => `<li>${esc(r.name)}: ${t(r.own ? "Ritual.OwnShikigami" : r.dealt ? "Ritual.Dealt" : "Ritual.Near")}</li>`).join("");
    const Chat = docClass("ChatMessage");
    await Chat.create({ whisper: game.users.filter((u) => u.isGM).map((u) => u.id), speaker: Chat.getSpeaker?.({ actor: summoner }), flags: { [ID]: { ritual: { actor: summoner.uuid, name } } },
      content: `<div class="jjk5e-dmgreact"><p>${t(verdict.alone && verdict.didIt ? "Ritual.Alone" : "Ritual.Doubt", { name: esc(name), who: esc(summoner.name) })}</p>${rows ? `<ul>${rows}</ul>` : ""}
        <button type="button" data-jjk5e-tame="yes"><i class="fas fa-link"></i> ${t("Ritual.Tame")}</button></div>` });
  }
  onHook("updateActor", async (actor, changes) => { if (Number(foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value")) <= 0) await fallen(actor); });
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const data = message.flags?.[ID]?.ritual, button = data && html?.querySelector?.("[data-jjk5e-tame]");
    if (!button) return;
    button.disabled = !game.user.isGM || !!data.done;
    button.addEventListener("click", async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      try {
        const actor = from(data.actor);
        if (!actor) return;
        const state = actor.getFlag(ID, "techTrackers")?.shadows?.list?.[data.name] ?? "untamed";
        if (state === "untamed") await actor.update({ [`flags.${ID}.techTrackers.shadows.list.${data.name}`]: "tamed" });
        await message.setFlag(ID, "ritual.done", true);
        ui.notifications.info(t("Ritual.Tamed", { name: data.name, who: actor.name }));
      } catch (err) { button.disabled = false; reportError("ritual", err); }
    });
  });
}
