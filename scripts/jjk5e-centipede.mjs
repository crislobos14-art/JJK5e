/**
 * JJK5e — the hit points of the Cursed Centipede while it is a shroud, and the damage it shares with its summoner (3.48).
 * jjk5e.js calls connectCentipede once.
 *
 * On an actor, flags.jjk5e.centipedeHP: what the centipede had when it last changed between shroud and token. It is
 * forgotten when it dies and after a long rest. On the effect of the shroud, flags.jjk5e.pool = { value, max }.
 */
/** «Hit points 10 + 3 × your level». Pure. */
export const centipedeMax = (level) => 10 + 3 * Math.max(0, Math.floor(Number(level) || 0));
/** How much of a hit the other one takes: never more than it has. Pure. */
export const shared = (loss, hp) => Math.max(0, Math.min(Math.floor(Number(loss) || 0), Math.floor(Number(hp) || 0)));

export function connectCentipede(d) {
  const { MODULE_ID: ID, t, esc, docClass, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, characterLevel, liveWard, chat } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, SUMMON = new Set(["KS4KSeWm3NqGBdGH", "mmeUeocioyjMqD9Y"]);
  const shroudOf = (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).centipedeShroud === "centipede" && liveWard(e)) ?? null;
  const linkOf = (token) => { const s = flags(token).summon; return s && SUMMON.has(s.activityId) ? s : null; };
  const bodyOf = (actor) => [...(game.scenes?.active?.tokens ?? canvas?.scene?.tokens ?? [])].find((tk) => linkOf(tk)?.summonerUuid === actor?.uuid && Number(tk.actor?.system?.attributes?.hp?.value) > 0) ?? null;
  /** The centipede of this creature: { hp, max, take(n) }. */
  const poolOf = (actor) => {
    const effect = shroudOf(actor), max = centipedeMax(characterLevel(actor));
    if (effect) {
      const pool = flags(effect).pool ?? { value: max, max };
      return { hp: Number(pool.value) || 0, max: pool.max, take: async (n) => { const left = Math.max(0, pool.value - n); if (left > 0) return effect.setFlag(ID, "pool", { ...pool, value: left }); await actor.unsetFlag(ID, "centipedeHP"); GONE.add(effect.id); await actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]); await chat(actor, `<p>${t("Centipede.Dies", { name: esc(actor.name) })}</p>`); } };
    }
    const token = bodyOf(actor), hp = token?.actor?.system?.attributes?.hp;
    return token ? { hp: Number(hp.value) || 0, max: hp.max, take: (n) => token.actor.applyDamage([{ value: n, type: "none" }], { jjkCentipede: true, ignore: true }) } : null;
  };

  /* ---- its hit points go from one form to the other ---- */
  const GONE = new Set();
  Hooks.on("preCreateActiveEffect", (effect) => {
    const actor = effect?.parent;
    if (actor?.documentName !== "Actor" || flags(effect).centipedeShroud !== "centipede" || flags(effect).pool) return;
    const max = centipedeMax(characterLevel(actor)), kept = Number(flags(actor).centipedeHP) || max;
    effect.updateSource({ [`flags.${ID}.pool`]: { value: Math.min(max, kept), max } });
  });
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent, pool = flags(effect).pool;
    if (!isActiveGM() || actor?.documentName !== "Actor" || flags(effect).centipedeShroud !== "centipede" || GONE.delete(effect.id) || !(pool?.value > 0)) return;
    await actor.setFlag(ID, "centipedeHP", pool.value);
  });
  onHook("deleteToken", async (token) => {
    const link = isActiveGM() ? linkOf(token) : null, hp = Number(token?.actor?.system?.attributes?.hp?.value) || 0, actor = link ? await fromUuid(link.summonerUuid).catch(() => null) : null;
    if (!actor) return;
    if (hp > 0) await actor.setFlag(ID, "centipedeHP", hp); else if (flags(actor).centipedeHP) await actor.unsetFlag(ID, "centipedeHP");
  });
  onHook("createToken", async (token) => {
    const link = isActiveGM() ? linkOf(token) : null, actor = link ? await fromUuid(link.summonerUuid).catch(() => null) : null, kept = Number(flags(actor).centipedeHP) || 0;
    if (kept > 0 && token.actor && kept < Number(token.actor.system.attributes.hp.value)) await token.actor.update({ "system.attributes.hp.value": kept });
  });
  onHook("dnd5e.restCompleted", async (actor, result) => {
    if (!actor?.isOwner || !(result?.longRest || result?.type === "long")) return;
    if (flags(actor).centipedeHP) await actor.unsetFlag(ID, "centipedeHP");
    const effect = shroudOf(actor), max = centipedeMax(characterLevel(actor));
    if (effect && flags(effect).pool?.value < max) await effect.setFlag(ID, "pool", { value: max, max });
  });

  /* ---- «you can choose to have the other take the damage instead» ---- */
  const offer = (actor, victim, loss, label, rows) => docClass("ChatMessage").create?.({ whisper: [...(game.users ?? [])].filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id), speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flags: { [ID]: { sealedInkChat: true } },
    content: `<div class="jjk5e-card"><p>${t("Centipede.Hit", { name: esc(victim.name), n: loss.hp + loss.temp })}</p><table class="jjk-ink-share"><thead><tr><th scope="col">${t("Centipede.If")}</th><th scope="col">${t("Centipede.Now")}</th><th scope="col">${t("Centipede.Then")}</th></tr></thead><tbody>${rows.map(([name, now, then]) => `<tr><th scope="row">${esc(name)}</th><td>${now}</td><td class="${then > now ? "is-up" : "is-down"}">${then}</td></tr>`).join("")}</tbody></table>
      <button type="button" data-jjk5e-centipede="${esc(actor.uuid)}" data-victim="${esc(victim.uuid)}" data-hp="${loss.hp}" data-temp="${loss.temp}" data-turn="${esc(turnKey())}">${label}</button></div>` });
  const turnKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : "");
  onHook("dnd5e.applyDamage", async (actor, amount, options) => {
    if (!(Number(amount) > 0) || options?.jjkCentipede || options?.jjk5eReaction || !actor?.isOwner) return;
    const loss = { hp: Math.max(0, Math.floor(Number(options?.jjk5eLoss?.hp ?? amount) || 0)), temp: Math.max(0, Math.floor(Number(options?.jjk5eLoss?.temp) || 0)) };
    const link = linkOf(actor.token), owner = link ? await fromUuid(link.summonerUuid).catch(() => null) : null;
    if (owner) { const n = loss.hp + loss.temp, own = Number(owner.system.attributes.hp.value) || 0, its = Number(actor.system.attributes.hp.value) || 0; if (n > 0) await offer(owner, actor, loss, t("Centipede.You", { name: esc(owner.name) }), [[actor.name, its, its + loss.hp], [owner.name, own, Math.max(0, own - Math.max(0, n - (Number(owner.system.attributes.hp.temp) || 0)))]]); return; }
    const pool = poolOf(actor);
    if (!pool?.hp) return;
    // «If you are reduced to 0 HP, any remaining damage affects the shikigami.»
    const over = shroudOf(actor) && !(Number(actor.system.attributes.hp.value) > 0) ? Math.floor(Number(amount)) - loss.hp - loss.temp : 0;
    if (over > 0) await pool.take(over);
    const left = pool.hp - Math.max(0, over), takes = shared(loss.hp + loss.temp, left), mine = Number(actor.system.attributes.hp.value) || 0;
    if (takes > 0) await offer(actor, actor, loss, t("Centipede.It"), [[actor.name, mine, mine + Math.min(takes, loss.hp)], [t("Centipede.Name"), left, left - takes]]);
  });
  const USED = new Set();
  GM_EXTRA.centipede = async ({ actorUuid, victimUuid, hp, temp, turn, card = null }) => {
    // One use per card, also after a reload or from another window.
    const message = card ? game.messages?.get?.(card) : null;
    if (card && (USED.has(card) || flags(message).centipedeDone)) return false;
    const actor = await fromUuid(actorUuid).catch(() => null), victim = await fromUuid(victimUuid).catch(() => null), lost = [hp, temp].map((n) => Math.max(0, Math.floor(Number(n) || 0)));
    if (!actor || !victim || turn !== turnKey()) return false;
    const own = victim.uuid === actor.uuid, pool = own ? poolOf(actor) : null, whole = lost[0] + lost[1];
    if (!own && linkOf(victim.token)?.summonerUuid !== actor.uuid) return false;
    const moved = own ? shared(whole, pool?.hp) : whole, at = victim.system.attributes.hp;
    if (!(moved > 0)) return false;
    if (card) { USED.add(card); await message?.setFlag?.(ID, "centipedeDone", true); }
    const back = Math.min(moved, lost[0]);
    await victim.update({ "system.attributes.hp.value": Math.min(Number(at.max) + (Number(at.tempmax) || 0), Number(at.value) + back), "system.attributes.hp.temp": (Number(at.temp) || 0) + moved - back }, { jjk5eReaction: true });
    if (own) await pool.take(moved); else await actor.applyDamage([{ value: moved, type: "none" }], { jjkCentipede: true, ignore: true });
    await chat(actor, `<p>${t(own ? "Centipede.TookIt" : "Centipede.TookYou", { name: esc(actor.name), n: moved })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("centipede");
  Hooks.on("renderChatMessageHTML", (message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-centipede]") ?? []) {
      const close = () => { b.disabled = true; b.textContent = t("Centipede.Done"); };
      if (flags(message).centipedeDone) { close(); continue; }
      b.addEventListener("click", (ev) => {
        ev.preventDefault();
        if (b.disabled) return;
        b.disabled = true;
        const { jjk5eCentipede: actorUuid, victim: victimUuid, hp, temp, turn } = b.dataset;
        if (turn !== turnKey()) { b.textContent = t("Centipede.Late"); return; }
        Promise.resolve(viaTech("centipede", { actorUuid, victimUuid, hp: Number(hp), temp: Number(temp), turn, card: message?.id ?? null })).then((done) => { if (done === false) b.disabled = false; else close(); }).catch((err) => { b.disabled = false; reportError("centipede", err); });
      });
    }
  });
  return { poolOf };
}
