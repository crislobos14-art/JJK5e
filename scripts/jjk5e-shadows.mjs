/**
 * JJK5e — Ten Shadows (3.46): the ritual of a Totality or a Chimera, Embodiment, the shadow storage, the clones of the
 * domain and what a dispelled summon goes through. jjk5e.js calls connectShadows once and hands over its helpers.
 *
 * On an item, flags.jjk5e:
 *   totalityMade  { use, base, donors, actor }   the summon item that a finished ritual adds to the sheet
 *   embodies      activityId                     Maximum: Embodiment
 *   shadowStore   { [activityId]: "deposit" | "withdraw" }
 *   shadowEject   [activityId]                   uses that make the shadow storage unstable (DC 15 concentration)
 *   shadowClones  activityId                     places one clone of the caster for each CE
 *   damageReaction.swapClone                     the reaction needs one of those clones and gives it the damage
 * On an effect, flags.jjk5e.embodied: its items leave with it. On a token, flags.jjk5e.shadowClone = { origin, opening }.
 */
import { cameFrom } from "./jjk5e-base.mjs";

const half = (score) => Math.max(0, Math.floor((Number(score) - 10) / 2));
/** How many shikigami can go into one Chimera besides its base: half the proficiency bonus, rounded up, + 1. Pure. */
export const chimeraLimit = (prof) => Math.ceil(Math.max(0, Number(prof) || 0) / 2) + 1;
/**
 * A Chimera: the Totality rules with every shikigami at once. Hit points and speeds add up, each score is the highest plus
 * the modifiers of the others, and the cost is the highest plus half of each other. Chimera Agito of V.6 is built this way.
 * `sum(a, b)` is totalityPlan for one pair and checks each donor. Pure.
 */
export function chimeraPlan(base, donors, sum) {
  if (!donors?.length || new Set([base?.id, ...donors.map((x) => x.id)]).size !== donors.length + 1) return null;
  const pairs = donors.map((donor) => sum(base, { ...donor, fallen: true }));
  if (pairs.some((x) => !x)) return null;
  const all = [base, ...donors], by = (key) => all.map((x) => Number(x[key])).sort((a, b) => b - a), rest = (key, fn) => by(key).slice(1).reduce((n, x) => n + fn(x), by(key)[0]);
  const abilities = Object.fromEntries(Object.keys(pairs[0].abilities).map((key) => {
    const [top, ...others] = all.map((x) => Number(x.abilities[key])).sort((a, b) => b - a);
    return [key, others.reduce((n, x) => n + half(x), top)];
  }));
  const own = sum(base, { ...donors[0], fallen: true }), alone = Object.fromEntries(Object.keys(own.speeds).map((key) => [key, pairs.reduce((n, x) => n + x.speeds[key], 0)]));
  const feet = (key) => { const v = Number(base.speeds?.[key]) || 0; return base.speeds?.units === "m" ? v * 10 / 3 : v; };
  return { abilities, hp: all.reduce((n, x) => n + x.hp, 0), ac: Math.max(...all.map((x) => x.ac)), cost: rest("ce", (x) => x / 2), cr: rest("cr", (x) => Math.ceil(x / 2)),
    speeds: Object.fromEntries(Object.entries(alone).map(([key, value]) => [key, Math.round(100 * (value - (pairs.length - 1) * feet(key))) / 100])),
    sizes: [...new Set(pairs.flatMap((x) => x.sizes))] };
}
/** What Embodiment takes from a shikigami: speeds that go up and one ability score. Pure. */
export function embodyChanges(movement, ability, score) {
  const speeds = movement?.speeds && typeof movement.speeds === "object" ? movement.speeds : movement ?? {}, k = movement?.units === "m" ? 10 / 3 : 1;
  return [...["walk", "burrow", "climb", "fly", "swim"].filter((key) => Number(speeds[key]) > 0).map((key) => ({ key: `system.attributes.movement.${key}`, mode: 4, value: String(Math.round(Number(speeds[key]) * k)), priority: 20 })),
    ...(ability && Number.isFinite(Number(score)) ? [{ key: `system.abilities.${ability}.value`, mode: 5, value: String(score), priority: 20 }] : [])];
}

export function connectShadows(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, docClass, baseName, ceMod, fxData, liveWard, hasFeatureNamed, getDomain, domainOpen, clonePositions, storage, profilesOf } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {};
  const ask = (title, content, read) => foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title }, position: { width: 460 }, rejectClose: false, content, ok: { label: t("Common.OK"), callback: (_e, button) => read(button.form) } });
  const pick = (name, label, rows) => `<label class="jjk-pick"><span>${label}</span><select name="${name}">${rows.map(([id, text]) => `<option value="${esc(id)}">${esc(text)}</option>`).join("")}</select></label>`;
  const again = (activity, usage, extra) => { const { workflow: _old, ...rest } = usage ?? {}; return actorOf(activity).items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, ...extra }, { configure: false }, {}); };
  /** Asks before anything is paid: `open` answers what the second use carries, or null to leave it. */
  const BUSY = new Set();
  const before = (label, test, open) => onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = test(activity);
    if (!rule || usage?.jjkShadow || !actor?.isOwner) return;
    const key = `${actor.uuid}|${activity.id}`;
    if (BUSY.has(key)) return false;
    BUSY.add(key);
    Promise.resolve().then(() => open(actor, activity, rule)).then((extra) => { BUSY.delete(key); return extra ? again(activity, usage, { ...extra, jjkShadow: extra.jjkShadow ?? true }) : null; }).catch((err) => { BUSY.delete(key); reportError(label, err); });
    return false;
  }, { priority: -92, label });
  const mine = (actor) => isActiveGM() || (!game.users?.activeGM && actor?.isOwner);

  /* ---- Totality and Chimera: once the ritual is done, its owner can summon it ---- */
  const SOURCE = "iJfJqbRp67ZRn61O", DOING = new Set();
  async function finishRitual(message) {
    const request = flags(message).totalityDraft;
    if (!isActiveGM() || !request?.actor || request.done || DOING.has(message.uuid)) return false;
    DOING.add(message.uuid);
    try {
      const owner = await fromUuid(request.actorUuid).catch(() => null), made = await fromUuid(request.actor).catch(() => null), item = [...(owner?.items ?? [])].find((i) => i.flags?.[ID]?.totalityPlan && i.system?.activities?.get?.(SOURCE));
      if (!item || !made) { ui.notifications.warn(t("Shadow.NoSheet")); return false; }
      // The draft's name says it is one; a name that the GM already changed is kept.
      const draft = t("Shikigami.TotalityDraftName", { name: "\u0001", donor: "" }).split("\u0001")[0];
      if (draft && made.name.startsWith(draft)) { const name = `Totality: ${made.name.slice(draft.length)}`; await made.update({ name, "prototypeToken.name": name }); }
      const known = [...owner.items].find((i) => flags(i).totalityMade?.use === message.uuid), cost = Math.max(1, Math.ceil(Number(flags(made).totalityDraft?.cost) || 1));
      if (!known) {
        const id = foundry.utils.randomID(), source = item.toObject().system.activities[SOURCE], data = item.toObject();
        // Its own feature, without a compendium source: updating automations leaves it alone.
        await owner.createEmbeddedDocuments("Item", [{ name: made.name, type: data.type, img: made.img ?? data.img, system: { ...data.system, description: { ...data.system.description, value: `<p>${t("Shadow.MadeText", { name: esc(made.name) })}</p>` },
          activities: { [id]: { ...source, _id: id, name: t("Shadow.Summon", { name: made.name, n: cost }), bonuses: {}, profiles: [{ ...source.profiles[0], _id: foundry.utils.randomID(), name: made.name, uuid: made.uuid, count: "1" }] } } },
        flags: { [ID]: { technique: "Ten Shadows", level: 3, originalName: "Totality", ceCosts: { [id]: cost }, summons: { [id]: { name: made.name, count: 1 } }, automation: "automated", automationNotes: t("Shadow.MadeNote"),
          totalityMade: { use: message.uuid, base: request.baseId, donors: request.donorIds ?? [request.donorId], actor: made.uuid } } } }]);
      }
      // Chimerafication: a tamed shikigami that went into it is spent, as if it had fallen.
      const spent = request.sacrificed ?? [];
      if (spent.length) {
        const list = [...new Set([...(owner.getFlag(ID, "fallenShikigami") ?? []), ...spent])];
        await owner.update({ [`flags.${ID}.fallenShikigami`]: list, ...Object.fromEntries(spent.filter((name) => owner.getFlag(ID, "techTrackers")?.shadows?.list?.[name]).map((name) => [`flags.${ID}.techTrackers.shadows.list.${name}`, "lost"])) });
      }
      await message.setFlag(ID, "totalityDraft", { ...request, done: true });
      await chat(owner, `<p>${t("Shadow.Made", { name: esc(made.name), n: cost })}</p>`);
      return true;
    } finally { DOING.delete(message.uuid); }
  }
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const button = html?.querySelector?.("[data-jjk5e-totality-done]"), request = flags(message).totalityDraft;
    if (!button) return;
    button.disabled = !isActiveGM() || !request?.actor || !!request.done;
    button.addEventListener("click", (event) => { event.preventDefault(); if (button.disabled) return; button.disabled = true; finishRitual(message).then((ok) => { if (!ok) button.disabled = false; }).catch((err) => { button.disabled = false; reportError("totality ritual", err); }); });
  });

  /* ---- Maximum: Embodiment ---- */
  before("embodiment", (activity) => activity?.id && flags(activity.item).embodies === activity.id, async (actor, activity) => {
    const rows = (await profilesOf(actor)).filter((x) => x.living && !x.totality);
    if (!rows.length) { ui.notifications.warn(t("Shadow.NoTamed")); return null; }
    const abilities = Object.entries(CONFIG.DND5E?.abilities ?? {}).map(([key, x]) => [key, x.label ?? key]);
    const out = await ask(activity.item.name, `${pick("who", t("Shadow.Which"), rows.map((x) => [x.id, `${x.name} (${Math.max(1, x.ce / 2)} ${t("Adv.CE")})`]))}${pick("ability", t("Shadow.Ability"), abilities)}`, (form) => ({ who: form.elements.who.value, ability: form.elements.ability.value }));
    const row = out && rows.find((x) => x.id === out.who);
    return row ? { scaling: Math.max(2, Math.round(row.ce)), jjkEmbody: { uuid: row.uuid, name: row.name, ability: out.ability } } : null;
  });
  const release = async (actor, effectId) => { const ids = [...(actor?.items ?? [])].filter((i) => flags(i).embodied === effectId).map((i) => i.id); if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids); };
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), what = usage?.jjkEmbody;
    if (!what || flags(activity?.item).embodies !== activity.id || !actor?.isOwner) return;
    const source = await fromUuid(what.uuid).catch(() => null);
    if (!source) return;
    const old = [...actor.effects].filter((e) => flags(e).embodied).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Shadow.Embodying", { name: what.name }), img: source.img ?? activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: { seconds: 3600 },
      changes: embodyChanges(source.toObject().system.attributes?.movement, what.ability, source.system?.abilities?.[what.ability]?.value), flags: { [ID]: { embodied: true, technique: "Ten Shadows" } } })]);
    if (!effect) return;
    const items = [...source.items].filter((i) => !flags(i).cePool && ["feat", "weapon", "equipment"].includes(i.type)).map((i) => { const { _id, ...data } = i.toObject(); return { ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), embodied: effect.id } } }; });
    if (items.length) await actor.createEmbeddedDocuments("Item", items);
    await chat(actor, `<p>${t("Shadow.Embodied", { name: esc(what.name) })}</p>`);
  });
  onHook("deleteActiveEffect", async (effect) => { const actor = effect?.parent; if (flags(effect).embodied && actor?.documentName === "Actor" && mine(actor)) await release(actor, effect.id); });

  /* ---- Shadow Storage ---- */
  const storeRule = (activity) => flags(activity?.item).shadowStore?.[activity?.id];
  before("shadow storage", (activity) => storeRule(activity), async (actor, activity, mode) => {
    const state = storage.summary(actor), rows = mode === "deposit" ? state.available : state.items;
    if (!rows.length) { if (mode === "deposit") { ui.notifications.warn(t("Shadow.NothingToStore")); return null; } return { jjkShadow: "none" }; }
    const id = await ask(activity.item.name, pick("stored", t(mode === "deposit" ? "Shadow.Store" : "Shadow.Take"), [...rows.map((i) => [i.id, i.name]), ...(mode === "deposit" ? [] : [["", t("Shadow.Other")]])]), (form) => form.elements.stored.value);
    return id === null || id === undefined ? null : { jjkShadow: id || "none" };
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), mode = storeRule(activity), item = mode && actor?.isOwner && actor.items.get(usage?.jjkShadow);
    if (!item) return;
    const result = await storage.move(actor, mode, item.id);
    if (result === "ok") await chat(actor, `<p>${t(mode === "deposit" ? "Shadow.Stored" : "Shadow.Taken", { name: esc(item.name) })}</p>`);
    else ui.notifications.warn(t("Shadow.NotMoved"));
  });
  /** «Using Light Manipulation causes your shadow storage to become unstable»: DC 15, or one random object leaves it. */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!(flags(activity?.item).shadowEject ?? []).includes?.(activity.id) || !actor?.isOwner) return;
    const rows = storage.summary(actor).items;
    if (!rows.length) return;
    const rolls = await actor.rollConcentration({ target: 15 }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
    if (!Number.isFinite(total) || total >= 15) return;
    const roll = await new Roll(`1d${rows.length}`).evaluate(), item = rows[Math.max(0, Math.min(rows.length - 1, roll.total - 1))];
    if (await storage.move(actor, "withdraw", item.id) === "ok") await chat(actor, `<p>${t("Shadow.Ejected", { name: esc(item.name) })}</p>`);
  });

  /* ---- Shadow Clones of the domain ---- */
  const clonesOf = (actor) => [...(canvas?.scene?.tokens ?? [])].filter((tk) => flags(tk).shadowClone?.origin === actor?.uuid && Number(tk.actor?.system?.attributes?.hp?.value) > 0);
  const bodyOf = (actor, scene) => (actor?.isToken ? actor.token : [...(scene?.tokens ?? [])].find((tk) => tk.actorId === actor?.id && !flags(tk).shadowClone));
  const refuse = (key) => { ui.notifications.warn(t(key)); return false; };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).shadowClones !== activity.id || !actor) return;
    const scene = canvas?.scene, body = bodyOf(actor, scene), n = 1 + Math.max(0, Number(usage?.scaling) || 0);
    if (!body || !game.users?.activeGM) return refuse("Shadow.NoPlace");
    if (clonePositions(scene, body, n).length < n) return refuse("Clone.NoSpace");
  }, { priority: -70, label: "shadow clones" });
  onHook("dnd5e.postUseActivity", async (activity, usage, results) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).shadowClones !== activity.id || !actor?.isOwner) return;
    const n = 1 + Math.max(0, Number(usage?.scaling) || 0);
    if (await viaTech("shadowClones", { actorUuid: actor.uuid, sceneId: canvas?.scene?.id, count: n }) !== true) {
      // Only what the module took for this use goes back.
      const paid = Number(d.paidFor(activity, usage, results?.message)) || 0;
      if (paid > 0) await d.spendCE(actor, -paid, activity.item.name);
      refuse("Shadow.NoPlace");
    }
  });
  GM_EXTRA.shadowClones = async ({ actorUuid, sceneId, count }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), scene = game.scenes.get(sceneId), body = bodyOf(actor, scene), hp = Math.max(1, ceMod(actor));
    if (!body || !domainOpen(actor) || !Number.isSafeInteger(count) || count < 1 || count > hp) return false;
    const base = body.baseActor ?? game.actors.get(body.actorId) ?? actor, spots = clonePositions(scene, body, count);
    if (spots.length < count) return false;
    // «All your features and stats, but not weapons or hit points and cannot use Cursed Energy.»
    const gone = [...actor.items].filter((i) => i.type === "weapon" || flags(i).cePool).map((i) => ({ _id: i.id, _tombstone: true }));
    const doc = await base.getTokenDocument({ actorLink: false, sight: { enabled: false }, light: { dim: 0, bright: 0 }, disposition: body.disposition, elevation: body.elevation, width: body.width, height: body.height,
      flags: { [ID]: { shadowClone: { origin: actor.uuid, opening: getDomain(actor)?.openingId ?? null } } },
      delta: { items: gone, system: { attributes: { hp: { value: hp, temp: 0, tempmax: hp - (Number(base.system.attributes.hp.max) || 1) } } } } }, { parent: scene });
    const { _id, ...data } = doc.toObject();
    return (await scene.createEmbeddedDocuments("Token", spots.map((at) => ({ ...data, ...at, name: `${body.name} · ${t("Shadow.Clone")}` })))).length === count;
  };
  TECH_ACTIONS.add("shadowClones");
  /** «Switch places with a clone when you are hit, making the clone take the hit instead.» */
  GM_EXTRA.shadowSwap = async ({ actorUuid, cloneUuid, damage }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), clone = await fromUuid(cloneUuid).catch(() => null), body = bodyOf(actor, clone?.parent);
    if (!body || flags(clone).shadowClone?.origin !== actor.uuid) return false;
    const a = { x: body.x, y: body.y }, b = { x: clone.x, y: clone.y };
    await clone.parent.updateEmbeddedDocuments("Token", [{ _id: body.id, ...b }, { _id: clone.id, ...a }], { animate: false, teleport: true });
    const hp = Number(clone.actor?.system?.attributes?.hp?.value) || 0;
    await clone.actor.update({ "system.attributes.hp.value": Math.max(0, hp - Math.max(0, Math.floor(Number(damage) || 0))) });
    return true;
  };
  TECH_ACTIONS.add("shadowSwap");
  const swapReaction = async (actor, item) => {
    const rows = clonesOf(actor);
    if (!rows.length) return null;
    const id = rows.length === 1 ? rows[0].id : await ask(item.name, pick("clone", t("Shadow.WhichClone"), rows.map((tk, i) => [tk.id, `${tk.name} ${i + 1} (${tk.actor.system.attributes.hp.value})`])), (form) => form.elements.clone.value);
    const clone = rows.find((tk) => tk.id === id);
    return clone ? { after: (back) => viaTech("shadowSwap", { actorUuid: actor.uuid, cloneUuid: clone.uuid, damage: back }) } : null;
  };
  const dropClones = async (test) => { for (const scene of game.scenes ?? []) { const ids = [...(scene.tokens ?? [])].filter((tk) => flags(tk).shadowClone && test(tk)).map((tk) => tk.id); if (ids.length) await scene.deleteEmbeddedDocuments("Token", ids); } };
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM()) return;
    if (actor.isToken && flags(actor.token).shadowClone && Number(foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value")) <= 0) await dropClones((tk) => tk.id === actor.token.id);
    else if (changes?.flags?.[ID] && ("domainState" in changes.flags[ID] || "-=domainState" in changes.flags[ID])) { const open = getDomain(actor)?.open ? getDomain(actor).openingId : null; await dropClones((tk) => flags(tk).shadowClone.origin === actor.uuid && flags(tk).shadowClone.opening !== open); }
  });

  /* ---- Summon Dispelling: the summon is inverted, or leaves and cannot be called for a while ---- */
  const DISPELLED = new Set();
  GM_EXTRA.dispelSummon = async ({ messageUuid, margin }) => {
    const message = await fromUuid(messageUuid).catch(() => null), request = flags(message).summonDispelling, token = request && await fromUuid(request.targetUuid).catch(() => null);
    if (!token?.actor || !(margin > 0) || DISPELLED.has(messageUuid)) return false;
    DISPELLED.add(messageUuid);
    if (margin < 5) {
      const item = request.itemUuid && await fromUuid(request.itemUuid).catch(() => null), effect = [...(item?.effects ?? [])].find((e) => e.name === "Summon inverted");
      if (!effect || [...token.actor.effects].some((e) => cameFrom(e, item.uuid) && e.name === effect.name)) return false;
      const { _id, ...data } = effect.toObject();
      await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
      return true;
    }
    const summoner = await fromUuid(request.summonerUuid).catch(() => null), entry = flags(token).summon;
    if (summoner && request.rounds > 0) await summoner.setFlag(ID, "dispelledSummons", [...locksOf(summoner), { item: entry?.itemId ?? null, activity: entry?.activityId ?? null, name: String(token.actor.name ?? token.name), until: now() + 6 * request.rounds }]);
    await token.delete();
    return true;
  };
  TECH_ACTIONS.add("dispelSummon");
  const now = () => Number(game.time?.worldTime) || 0;
  const locksOf = (actor) => (actor?.getFlag?.(ID, "dispelledSummons") ?? []).filter((row) => Number(row?.until) > now());
  const locked = (actor, activity, profile = null) => locksOf(actor).find((row) => (row.activity ? row.activity === activity?.id && row.item === activity.item?.id : (activity?.profiles ?? []).some((p) => (!profile || p._id === profile) && p.name === row.name)));
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), row = activity?.type === "summon" && locked(actor, activity, usage?.summons?.profile);
    if (!row) return;
    ui.notifications.warn(t("Shadow.Locked", { name: row.name, n: Math.ceil((row.until - now()) / 6) }));
    return false;
  }, { priority: -98, label: "dispelled summon" });

  return { clonesOf, swapReaction, finishRitual, locked, embodied: (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).embodied && liveWard(e)) ?? null, chimeric: (actor) => hasFeatureNamed(actor, "Chimerafication"), nameOf: baseName, docClass };
}
