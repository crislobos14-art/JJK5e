import { bodies } from "./jjk5e-base.mjs";

/**
 * 2.34: barrier statistics (V.6). HP = 10 × CE mod + 1 per refinement point (Durable Barrier at 800 doubles the
 * refinement); AC = 10 + CE mod + 1 per full hundred of refinement. Pure.
 */
export function domainBarrierStats(mod, ref) {
  const m = Math.floor(Number(mod) || 0), r = Math.max(0, Math.floor(Number(ref) || 0));
  return { hp: Math.max(1, 10 * m + (r >= 800 ? 2 * r : r)), ac: 10 + m + Math.floor(r / 100) };
}

/**
 * 2.34: what the opening preview shows: radius, diameter, perimeter and the radius in squares of this scene. Pure.
 * `gridDistance` is the scene's feet per square (5 or 10 in the brief's cases).
 */
export function domainGeometry(radiusFt, gridDistance = 5) {
  const r = Math.max(0, Number(radiusFt) || 0), g = Number(gridDistance) > 0 ? Number(gridDistance) : 5;
  return { radius: r, diameter: 2 * r, perimeter: Math.round(2 * Math.PI * r), squares: Math.round((r / g) * 10) / 10 };
}

export function createDomainLifecycle({
  finishDomain,
  ensureBarrierMarker,
  MODULE_ID,
  ICONS,
  DOMAIN_RADIUS,
  sceneDistance = (_scene, feet) => feet,
  GM_EXTRA,
  actorToken,
  animateDomainOpening,
  barrierMarkerMeta,
  ceMod,
  chat,
  detectClash,
  syncClashZones,
  domainSuperiority,
  takeBackSuperiority,
  domainActor,
  domainFXIds,
  domainSceneFX,
  endDomainAnimation,
  engineActors,
  esc,
  getDomain,
  inBurnout,
  isActiveGM,
  kindEffect,
  liveActor,
  offerDomainClash,
  openDomainHUD,
  openDomainsOn,
  reactionWindow,
  refinementOf,
  domainOutputRadius,
  refreshDomainApps,
  reportError,
  requestDomainAuthority,
  safeDelete,
  setDomain,
  setKindEffect,
  setting,
  settleReactionWindow,
  t,
  tokenCenter,
  validateDomainProfile
}) {
  async function domainOpened(actor, effect = null) {
    if (!isActiveGM() || !actor) return;
    if (effect && (!actor.effects?.get(effect.id) || effect.disabled)) return;
    if (effect?.uuid && getDomain(actor)?.openingId === effect.uuid) return;
    const mod = ceMod(actor);
    const kind = effect?.flags?.jjk5e ?? actor.effects.find((e) => e.flags?.jjk5e?.domainOpen)?.flags?.jjk5e ?? {};
    const incomplete = !!kind.incomplete, barrierless = !!kind.barrierless;
    const ref = incomplete ? 0 : refinementOf(actor);
    const origin = kind.originTokenUuid ? await fromUuid(kind.originTokenUuid).catch(() => null) : null;
    const token = origin?.actor?.uuid === actor.uuid ? origin : (Object.hasOwn(kind, "originTokenUuid") ? null : actorToken(actor));
    const tokenDoc = token?.document ?? token;
    const c = token ? tokenCenter(token) : null;
    const sourceScene = tokenDoc?.parent ?? null;
    const levelId = typeof tokenDoc?.level === "string" ? tokenDoc.level : tokenDoc?.level?.id ?? null;
    // Domain Durability: +1 HP per refinement point; Durable Barrier (800+) doubles it.
    const { hp: max, ac } = domainBarrierStats(mod, ref);
    const radius = domainOutputRadius(actor, incomplete ? 100 : barrierless ? 655 : DOMAIN_RADIUS);
    const state = { open: true, openingId: effect?.uuid ?? foundry.utils.randomID(),
      hp: max, max, ac, refinement: ref,
      radius, openingRadius: radius, openingModifier: mod, lethal: actor.getFlag(MODULE_ID, "domainLethal") !== false,
      noBarrier: incomplete || barrierless, noSureHit: incomplete, incomplete, barrierless,
      sceneId: sourceScene?.id ?? null, tokenUuid: tokenDoc?.uuid ?? null, levelId,
      domainItemUuid: kind.domainItemUuid ?? null,
      customProfile: validateDomainProfile(actor.getFlag(MODULE_ID, "customDomainProfile")),
      x: c?.x ?? null, y: c?.y ?? null,
      damageTaken: 0, zone: null, clash: null, name: actor.name };
    const opened = await setDomain(actor, state);
    if (!opened) return;
    if (state.sceneId && !state.noBarrier && setting("autoBarrierMarker"))
      await step("domain barrier marker", () => ensureBarrierMarker(actor));
    if (effect && actor.effects.get(effect.id) && !effect.disabled) animateDomainOpening(actor, state, tokenDoc);
    if (c && state.sceneId && setting("domainZones")) await GM_EXTRA.domainZone({ sceneId: state.sceneId,
      name: `${t("Domain.Zone")}: ${actor.name}`, color: "#a77fe0", actorUuid: actor.uuid, openingId: state.openingId })
      .catch((err) => reportError("domain zone", err));
    const displayRadius = `${Number(sceneDistance(sourceScene, radius).toFixed(3))} ${esc(sourceScene?.grid?.units || "ft")}`;
    await chat(actor, `<div class="jjk5e-card"><h3><i class="fas fa-circle-half-stroke"></i> ${t("Domain.Opened", { name: esc(actor.name) })}</h3>`
      + `<p>${state.noBarrier ? t(incomplete ? "Domain.IncompleteStats" : "Domain.BarrierlessStats", { radius: displayRadius }) : t("Domain.BarrierStats", { hp: max, ac: state.ac, ref, radius: displayRadius })}</p>${state.customProfile?.environment ? `<p class="jjk-domain-env"><i class="fas fa-mountain-sun"></i> ${esc(state.customProfile.environment)}</p>` : ""}`
      + `${state.customProfile?.improvement ? `<p class="jjk-domain-env"><i class="fas fa-arrow-up-right-dots"></i> ${esc(state.customProfile.improvement)}${incomplete ? ` (${t("Domain.ProfileHalved")})` : ""}</p>` : ""}`
      + (!state.noBarrier && c ? `<button type="button" data-jjk-domain-card="outside" data-actor="${esc(actor.uuid)}" data-opening-id="${esc(state.openingId)}"><i class="fas fa-burst"></i> ${t("Domain.OutsideTitle")}</button>` : "")
      + "</div>")
      .catch((err) => reportError("domain opening chat", err));
    // Clashes change the rival's domain too, which only the GM can always write: the active GM resolves them.
    const claim = actor.getFlag(MODULE_ID, "domainReactionClaim");
    const root = claim?.openerUuid ? await domainActor(claim.openerUuid) : null;
    const window = root && reactionWindow(root);
    const offer = window?.offers.find((o) => o.actorUuid === actor.uuid && o.claimId === claim.id && o.status === "claimed");
    if (offer && window.openingId === claim.openingId) {
      const current = getDomain(actor);
      await setDomain(actor, { ...current, reactionRootUuid: root.uuid, reactionRootOpening: window.openingId });
      offer.status = "used";
      await root.setFlag(MODULE_ID, "domainReactionWindow", window);
      await actor.unsetFlag(MODULE_ID, "domainReactionClaim");
      try { await globalThis.MidiQOL?.setReactionUsed?.(actor); } catch (err) { reportError("domain reaction", err); }
      await settleReactionWindow(root);
    } else {
      await offerDomainClash(actor);
      await settleReactionWindow(actor);
    }
    if (actor.isOwner) openDomainHUD(actor);
  }

  /** Run one cleanup step; a failure is reported and never stops the steps after it. */
  async function step(name, fn) {
    try { return await fn(); } catch (err) { reportError(name, err); return null; }
  }

  const closing = new Map();
  async function domainClosed(actor) {
    const id = getDomain(actor)?.openingId;
    if (!isActiveGM() || !id) return cleanOpening(actor);
    const key = actor.uuid + ":" + id;
    if (closing.has(key)) return closing.get(key);
    const job = Promise.resolve().then(() => {
      if (getDomain(actor)?.openingId === id) return cleanOpening(actor);
    }).finally(() => closing.delete(key));
    closing.set(key, job);
    return job;
  }

  async function cleanOpening(actor) {
    if (!isActiveGM()) return;
    const state = getDomain(actor);
    if (!state) return;
    const scene = state.sceneId && game.scenes.get(state.sceneId);
    await step("domain animation", () => endDomainAnimation(actor, state.openingId, state.sceneId));
    await step("domain marker cleanup", () => removeBarrierMarkers(actor.uuid, state.openingId, scene));
    if (state.zone) await step("domain zone cleanup", () => GM_EXTRA.domainZoneDelete({ sceneId: state.sceneId, zone: state.zone, actorUuid: actor.uuid, openingId: state.openingId }));
    const window = actor.getFlag(MODULE_ID, "domainReactionWindow");
    const survivors = [];
    await step("domain reactions", async () => {
    for (const offer of window?.offers ?? []) {
      const responder = await domainActor(offer.actorUuid);
      if (!responder) continue;
      const claim = responder.getFlag(MODULE_ID, "domainReactionClaim");
      if (offer.claimId && claim?.id === offer.claimId && claim.openerUuid === actor.uuid) await responder.unsetFlag(MODULE_ID, "domainReactionClaim");
      const rs = getDomain(responder);
      if (rs?.open && rs.reactionRootUuid === actor.uuid && rs.reactionRootOpening === state.openingId) {
        rs.reactionRootUuid = null; rs.reactionRootOpening = null;
        await setDomain(responder, rs);
        survivors.push(responder);
      }
    }
    if (getDomain(actor)?.openingId === state.openingId) await actor.unsetFlag(MODULE_ID, "domainReactionWindow");
    });
    await step("domain conditions", async () => {
    const actors = [...new Map([...(game.actors?.contents ?? []), ...[...(scene?.tokens ?? [])].map((tk)=>tk.actor)]
      .filter((a)=>a?.uuid).map((a)=>[a.uuid,a])).values()];
    for (const target of actors) {
      const ids = target.effects?.filter((e)=>["domainProfileCondition", "domainWeakHole", "domainWallPin"].includes(e.flags?.jjk5e?.kind) && e.flags.jjk5e.openingId === state.openingId).map((e)=>e.id) ?? [];
      for (const id of ids) await safeDelete(target.effects.get(id));
    }
    });
    const peers = state.clash?.with ? [state.clash.with].flat() : [];
    const reclash = [];
    await step("domain clash", async () => {
    for (const uuid of new Set(peers)) {
      if (getDomain(actor)?.openingId !== state.openingId) return;
      const other = await fromUuid(uuid).catch(() => null);
      const os = getDomain(other);
      if (os?.clash && [os.clash.with].flat().includes(actor.uuid)) {
        const remaining = [os.clash.with].flat().filter((id) => id !== actor.uuid);
        // A multi-clash that loses a caster is decided again between the domains still open: their roles
        // and rounds came from a refinement comparison that included the one that just left.
        os.clash = remaining.length ? null : { ...os.clash, with: remaining, resolved: true };
        await setDomain(other, os);
        if (!remaining.length) {
          await chat(other, `<p><i class="fas fa-crown"></i> ${t("Domain.ClashWon", { name: esc(other.name) })}</p>`)
            .catch((err) => reportError("domain clash chat", err));
          // Superiority is for beating a domain, not for outlasting a winner whose own time ran out.
          if (state.clash?.role !== "winner") await domainSuperiority?.(other, actor.uuid)?.catch?.((err) => reportError("domain superiority", err));
        }
        else reclash.push(other);
      }
    }
    });
    if (getDomain(actor)?.openingId !== state.openingId) return;
    await setDomain(actor, null);
    await step("domain clash", async () => {
      for (const other of reclash) if (getDomain(other)?.open && !getDomain(other)?.clash) await detectClash(other);
      if (window?.status === "open") for (const survivor of survivors) await detectClash(survivor);
    });
    // The recorded scene and, if the caster moved, the scene they stand on now (not the whole world: see tests).
    const here = (actor.token ?? bodies(actor)[0]?.document ?? null)?.parent ?? null;
    for (const sc of new Set([scene, here].filter(Boolean))) await step("domain cleanup", () => sweepDomainLeftovers(sc));
    refreshDomainApps(actor);
  }

  const isDomainEffect = (e) => !!(e?.flags?.jjk5e?.kind === "domain" || e?.flags?.jjk5e?.domainOpen);

  /**
   * Close a domain. `openingId` guards against closing a newer domain with an old button; leave it out to
   * close whatever is open. The effect is deleted (its deletion runs the cleanup) and, when the recorded state
   * and the effect disagree, the state is closed directly so the domain can never stay half open.
   */
  async function closeDomainOf(actor, reason = "", openingId = undefined) {
    actor = liveActor(actor);
    if (!actor) return false;
    const recorded = getDomain(actor);
    const guard = openingId === undefined ? (recorded?.openingId ?? null) : openingId;
    const effects = actor.effects?.filter?.(isDomainEffect) ?? [];
    if (!isActiveGM()) {
      // The owner can delete their own effect at once; the GM's deletion hook does the rest.
      if (actor.isOwner && effects.length && (!guard || effects.some((e) => e.uuid === guard) || !recorded?.open)) {
        for (const e of effects) await safeDelete(e);
        return !liveActor(actor)?.effects?.some?.(isDomainEffect);
      }
      return requestDomainAuthority("close", { actorUuid: actor.uuid, openingId: guard });
    }
    // An explicit opening id (even null, from a stale request) must match the open domain.
    if (recorded?.open && (recorded.openingId ?? null) !== guard) return false;
    if (!recorded && !effects.length) return true;
    if (reason) await chat(actor, `<p><i class="fas fa-burst"></i> ${reason}</p>`)
      .catch((err) => reportError("domain closing chat", err));
    if ((getDomain(actor)?.openingId ?? null) !== (recorded?.openingId ?? null)) return false;
    if (effects.length) {
      // The deletion hook closes the recorded state (also when the effect's uuid is not the recorded opening).
      for (const e of effects) await safeDelete(e);
      return !liveActor(actor)?.effects?.some?.(isDomainEffect);
    }
    // No effect left but the state is still open (effect lost while no GM was online, for example): close it here.
    await finishDomain(actor, recorded.openingId, recorded.incomplete);
    return true;
  }

  /** The domains that a state is in a clash with, as they are now: what the undo of a use needs to put them back. */
  const clashPeers = (state) => [state?.clash?.with ?? []].flat().map((uuid) => ({ uuid, other: fromUuidSync(uuid) })).filter((p) => p.other).map(({ uuid, other }) => foundry.utils.deepClone({ uuid,
    openingId: getDomain(other)?.openingId ?? null, clash: getDomain(other)?.clash ?? null, superiority: other.flags?.[MODULE_ID]?.domainSuperiority ?? [], clashes: other.flags?.[MODULE_ID]?.sessionStats?.clashes ?? 0 }));

  /**
   * Close a domain as if it had never opened: its zone, marker and clash go as always, without Technique Burnout, and nobody has beaten it.
   * Resolves once all of that is done; call it outside the queue of domain work.
   */
  async function takeBackOpening(actor, openingId, queue) {
    const state = getDomain(actor), peers = clashPeers(state);
    if (!isActiveGM() || !state?.open || state.openingId !== openingId) return false;
    // The deletion hook puts the closing in the queue: what comes after it waits for that.
    for (const e of actor.effects.filter(isDomainEffect)) await safeDelete(e, { jjk5eRest: true });
    await queue(async () => {
      if (getDomain(actor)?.openingId === openingId) await finishDomain(actor, openingId, state.incomplete, true);
      for (const peer of peers) await step("domain superiority", () => takeBackSuperiority(fromUuidSync(peer.uuid), actor.uuid, peer));
    });
    return !getDomain(actor)?.open;
  }

  /**
   * Open again a domain that closed, as it was then: `state` and `data` are its recorded state and its effect. The recorded opening goes
   * back first, so the new effect is not taken for another opening and no reaction is offered. `peers` are the domains it was in a clash with
   * (uuid, openingId, clash and what winning gave them): while all of them are still open the clash goes on where it was, else it is decided again.
   */
  async function reopenDomain(actor, state, data, peers = []) {
    actor = liveActor(actor);
    if (!isActiveGM() || !actor || !state?.openingId || !data?._id || getDomain(actor)?.open || actor.effects.some(isDomainEffect)) return false;
    const rivals = peers.map((peer) => ({ peer, other: fromUuidSync(peer.uuid) })), names = new Set([actor.uuid, ...peers.map((p) => p.uuid)]);
    const same = rivals.length > 0 && rivals.every(({ peer, other }) => { const s = getDomain(other); return s?.open && s.openingId === peer.openingId && [s.clash?.with ?? []].flat().every((uuid) => names.has(uuid)); });
    // Its next closing brings Technique Burnout again.
    if (actor.getFlag(MODULE_ID, "lastDomainBurnout") === state.openingId) await actor.unsetFlag(MODULE_ID, "lastDomainBurnout");
    await setDomain(actor, { ...state, open: true, zone: null, clash: same ? state.clash : null, reactionRootUuid: null, reactionRootOpening: null });
    const [effect] = (await actor.createEmbeddedDocuments("ActiveEffect", [data], { keepId: true })) ?? [];
    if (!effect) { await setDomain(actor, null); return false; }
    if (state.sceneId && !state.noBarrier && setting("autoBarrierMarker")) await step("domain barrier marker", () => ensureBarrierMarker(actor));
    await step("domain animation", () => animateDomainOpening(actor, getDomain(actor), state.tokenUuid ? fromUuidSync(state.tokenUuid) : null));
    if (state.sceneId && Number.isFinite(state.x) && setting("domainZones")) await step("domain zone", () => GM_EXTRA.domainZone({ sceneId: state.sceneId,
      name: `${t("Domain.Zone")}: ${actor.name}`, color: "#a77fe0", actorUuid: actor.uuid, openingId: state.openingId }));
    // Whoever stayed won nothing after all.
    for (const { peer, other } of rivals) if (other) await step("domain superiority", () => takeBackSuperiority(other, actor.uuid, peer));
    if (same) {
      for (const { peer, other } of rivals) await step("domain clash", () => setDomain(other, { ...getDomain(other), clash: peer.clash }));
      const scene = state.sceneId && game.scenes.get(state.sceneId);
      if (scene) await step("clash zone", () => syncClashZones?.(scene));
    } else await step("domain clash", () => detectClash(actor));
    refreshDomainApps(actor);
    return true;
  }

  /* ---- Barrier damage, weak spot ---- */

  async function removeBarrierMarkers(actorUuid, openingId, scene) {
    if (!isActiveGM()) return;
    if (scene) {
      const ids = [...(scene.tokens ?? [])].filter((token) => {
        const meta = barrierMarkerMeta(token);
        return meta?.actorUuid === actorUuid && meta.openingId === openingId;
      }).map((token) => token.id);
      if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids);
    }
    for(const proxy of game.actors??[]){
      const f=proxy.flags?.jjk5e?.barrierMarker;
      if(f?.actorUuid===actorUuid&&f.openingId===openingId) await safeDelete(proxy);
    }
  }

  function burnoutSceneActors(actor, sceneId) {
    const source = actor.token ?? actorToken(actor);
    const scene = sceneId ? game.scenes?.get(sceneId) : (source?.document ?? source)?.parent ?? canvas?.scene;
    const tokens = [...(scene?.tokens ?? [])];
    const actors = [...(game.actors?.contents ?? []), ...tokens.map((token) => token.actor), actor];
    return [...new Map(actors.filter((a) => a?.uuid).map((a) => [a.uuid, a])).values()];
  }

  function techniqueOrigins(actor) {
    return actor.items.filter((item) => item.flags?.jjk5e?.technique).map((item) => item.uuid);
  }

  function fromTechnique(effect, origins) {
    const o = effect?.system?.origin ?? {};
    const origin = String(effect?.origin || o.activity || o.item || "");
    return !!origin && origins.some((uuid) => origin === uuid || origin.startsWith(`${uuid}.`));
  }

  /** Technique Burnout ends innate technique effects and stuns its summons until burnout ends. */
  async function applyBurnoutConsequences(actor, sceneId) {
    if (!isActiveGM() || !actor || !inBurnout(actor)) return;
    const origins = techniqueOrigins(actor);
    if (!origins.length) return;
    const ended = [], stunned = [];
    for (const a of burnoutSceneActors(actor, sceneId)) {
      const ids = a.effects.filter((e) => !e.flags?.jjk5e?.kind && !e.flags?.jjk5e?.burnout && fromTechnique(e, origins)).map((e) => e.id);
      if (ids.length) {
        await a.deleteEmbeddedDocuments("ActiveEffect", ids, { jjk5eBurnout: true });
        ended.push(`${esc(a.name)} (${ids.length})`);
      }
      if (a.uuid === actor.uuid || kindEffect(a, "burnoutSummon")) continue;
      const token = a.token ?? bodies(a)[0]?.document;
      const own = token?.flags?.jjk5e?.summonedBy;
      const origin = token?.flags?.dnd5e?.summon?.origin ?? a.flags?.dnd5e?.summon?.origin;
      const mine = own === actor.uuid || (!!origin && origins.some((u) => origin === u || origin.startsWith(`${u}.`)));
      if (!mine) continue;
      const flying = (Number(a.system?.attributes?.movement?.fly) || 0) > 0 || a.statuses?.has?.("flying");
      await setKindEffect(a, "burnoutSummon", { name: t("Burnout.SummonName"), img: `${ICONS}/burnout.svg`,
        statuses: flying ? ["stunned", "prone"] : ["stunned"], description: `<p>${t("Burnout.SummonDescription")}</p>`,
        flags: { jjk5e: { burnoutOf: actor.uuid } } });
      stunned.push(esc(a.name));
    }
    if (ended.length || stunned.length) await chat(actor, `<p><i class="fas fa-brain"></i> <strong>${t("Burnout.Name")}</strong></p>
      ${ended.length ? `<p>${t("Burnout.FormsEnded")}: ${ended.join(", ")}</p>` : ""}${stunned.length ? `<p>${t("Burnout.SummonsStunned")}: ${stunned.join(", ")}</p>` : ""}`);
  }
  async function clearBurnoutSummons(actor, sceneId) {
    if (!isActiveGM() || !actor) return;
    // Older burnout effects did not store their source scene.
    const candidates = sceneId ? burnoutSceneActors(actor, sceneId) : engineActors();
    for (const a of candidates) {
      const fx = kindEffect(a, "burnoutSummon");
      if (fx?.flags?.jjk5e?.burnoutOf === actor.uuid) await safeDelete(fx);
    }
  }

  /** GM: remove what closed domains left behind (zones, barrier markers, tint, Sequencer layers). */
  async function sweepDomainLeftovers(targetScene = null) {
    if (!isActiveGM()) return 0;
    let removed = 0;
    const live = (uuid, openingId) => {
      let actor = null;
      try { actor = fromUuidSync(uuid); } catch { actor = null; }
      const s = getDomain(actor);
      return !!s?.open && (!openingId || s.openingId === openingId);
    };
    const scenes = targetScene ? [targetScene] : [...(game.scenes ?? [])];
    for (const scene of scenes) {
      let clashRegions = 0;
      for (const kind of ["Region", "MeasuredTemplate"]) {
        const list = [...(scene[kind === "Region" ? "regions" : "templates"] ?? [])];
        if (kind === "Region") clashRegions = list.filter((d) => d.flags?.jjk5e?.clashZone).length;
        const docs = list.filter((d) => d.flags?.jjk5e?.domain && !live(d.flags.jjk5e.domain, d.flags.jjk5e.openingId));
        for (const d of docs) { await safeDelete(d); removed++; }
      }
      // Domain backdrops (Drawings and Tiles) whose domain is no longer open, even if their zone is somehow still there.
      for (const [type, docs] of [["Drawing", scene.drawings], ["Tile", scene.tiles]]) {
        const backdrops = [...(docs ?? [])].filter((d) => d.flags?.jjk5e?.domainBackdrop && (!d.flags.jjk5e.domain || !live(d.flags.jjk5e.domain, d.flags.jjk5e.openingId)));
        if (backdrops.length) { await scene.deleteEmbeddedDocuments(type, backdrops.map((d) => d.id)); removed += backdrops.length; }
      }
      const markers = [...(scene.tokens ?? [])].filter((t) => { const f = barrierMarkerMeta(t); return f && !live(f.actorUuid, f.openingId); });
      if (markers.length) { await scene.deleteEmbeddedDocuments("Token", markers.map((t) => t.id)); removed += markers.length; }
      if (domainFXIds(scene).length && !openDomainsOn(scene).length) { await domainSceneFX(scene, false); removed++; }
      if (clashRegions) removed += (await syncClashZones?.(scene)) ?? 0;
    }
    for (const proxy of targetScene ? [] : (game.actors ?? [])) {
      const f = proxy.flags?.jjk5e?.barrierMarker;
      if (f && !live(f.actorUuid, f.openingId)) { await safeDelete(proxy); removed++; }
    }
    if (globalThis.Sequencer?.EffectManager) {
      for (const scene of scenes) {
        const states = [...(game.actors ?? []), ...[...(scene.tokens ?? [])].map((token) => token.actor)]
          .map((actor) => [actor, getDomain(actor)]).filter(([, state]) => state?.open && state.sceneId === scene.id);
        const active = states.map(([actor, state]) => [actor?.id, state.openingId]);
        // 2.34.2: floor layers are named by zone and layer (jjk5e-domain-floor-<zone>-core|wall|wave); a layer whose
        // zone still belongs to an open domain stays, whatever its suffix.
        const liveZones = new Set(states.map(([, state]) => state.zone?.id).filter(Boolean));
        for (const r of [...(scene.regions ?? []), ...(scene.templates ?? [])]) {
          const f = r?.flags?.jjk5e;
          if (f?.domain && live(f.domain, f.openingId)) liveZones.add(r.id);
        }
        // Sequencer's getEffects ignores sceneId (it lists the viewed scene's effects): keep only this scene's.
        for (const effect of (Sequencer.EffectManager.getEffects?.({ sceneId: scene.id }) ?? []).filter((e) => e?.data?.sceneId === scene.id)) {
          const name = String(effect?.data?.name ?? effect?.name ?? "");
          if (!/^jjk5e-domain-/.test(name) || name === "jjk5e-domain-clash") continue;
          const floor = /^jjk5e-domain-floor-(.+)-(core|wall|wave)$/.exec(name);
          if (floor && liveZones.has(floor[1])) continue;
          if (!floor && active.some((ids) => ids.some((id) => id && name.endsWith(`-${id}`)))) continue;
          try { await Sequencer.EffectManager.endEffects({ name, sceneId: scene.id }); removed++; }
          catch (err) { reportError("domain animation", err); }
        }
      }
    }
    return removed;
  }

  return {
    domainOpened,
    domainClosed,
    closeDomainOf,
    reopenDomain,
    takeBackOpening,
    clashPeers,
    applyBurnoutConsequences,
    clearBurnoutSummons,
    sweepDomainLeftovers
  };
}
