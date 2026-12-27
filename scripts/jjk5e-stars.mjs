/**
 * JJK5e — the five stars of Love Rendezvous and Hate Separation, and the anti-domain of Star Guardian (3.60). jjk5e.js calls connectStars once.
 *
 * On an item, flags.jjk5e:
 *   stars      { marks: { [activityId]: index }, restrained: effectId }   Love Rendezvous: whom each mark is for, and what a wrong movement leaves
 *   starsBack  { invert: activityId, effect: name, repel: activityId }    Hate Separation: the order runs backwards while its user has that effect
 *   antiDomain { start, damage, of: [activityIds] }                       Star Guardian: reverses the area of one of those uses
 * On a star effect, starAt: the last star that its bearer touched. On a region, antiDomain: { by: actor uuid }.
 * The module sees who moves towards the wrong star; whoever placed the stars decides with a card, because only the table knows if a way was possible.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { isCopy } from "./jjk5e-base.mjs";

export const STAR_ORDER = Object.freeze(["Imai", "Acrux", "Mimosa", "Ginan", "Gacrux"]);
const CRASH_DICE = { tiny: [1, 4], sm: [1, 6], med: [1, 8], lg: [1, 10], huge: [1, 12], grg: [2, 12] };
/** The dice of a crash: one of its size for every 5 ft, or two for every 10 ft when the stars repel. Null when it did not travel. Pure. */
export function crashDice(feet, size, repels = false) {
  const [n, die] = CRASH_DICE[size] ?? CRASH_DICE.med, times = repels ? 2 * Math.floor((Number(feet) || 0) / 10) : Math.floor((Number(feet) || 0) / 5);
  return times > 0 ? `${n * times}d${die}` : null;
}
/** The star that comes after one, or null at the end of the order. Pure. */
export const starAfter = (at, repels = false) => { const n = Number(at) + (repels ? -1 : 1); return n >= 0 && n < STAR_ORDER.length ? n : null; };
/**
 * What a movement did. `rows`: [{ id, index, was, is }], the feet to each of the other stars before and after.
 * It touched the next star, or it went towards one that is not its turn yet and not towards the next one. Without the next star there is no way to follow. Pure.
 */
export function starMove({ own, at = own, repels = false, rows = [] }) {
  const next = starAfter(at, repels), goals = next === null ? [] : rows.filter((r) => r.index === next);
  if (!goals.length) return { touched: [], broke: null };
  const touched = goals.filter((r) => r.is <= 5).map((r) => r.id);
  if (touched.length || goals.some((r) => r.is < r.was)) return { touched, broke: null };
  const passed = (i) => (i - own) * (repels ? -1 : 1) >= 0 && (at - i) * (repels ? -1 : 1) >= 0;
  return { touched, broke: rows.filter((r) => !passed(r.index) && r.is < r.was).sort((a, b) => a.is - b.is)[0]?.id ?? null };
}

/** Feet between two tokens, side to side, on a grid where a diagonal counts as one square: 5 when they touch, 0 on the same place. Pure. */
export function feetApart(a, b, size = 100, square = 5) {
  const axis = (p, q, w, v) => Math.max(q - (p + w * size), p - (q + v * size)), dx = axis(a.x, b.x, Number(a.width) || 1, Number(b.width) || 1), dy = axis(a.y, b.y, Number(a.height) || 1, Number(b.height) || 1), gap = Math.max(dx, dy);
  return gap < -0.5 ? 0 : Math.round((Math.max(0, gap) / size + 1) * square * 100) / 100;
}

export function connectStars(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, originItem, actorToken, squareFeet, tokenCenter, places, offer, runners, energyOf, ceMod, levelOf, damageSource, sourceActivity } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;

  /* ---- who has which star ---- */
  const indexOf = (effect) => (String(effect?.name ?? "").startsWith("★") && flags(effect).technique === "Love Rendezvous" ? STAR_ORDER.indexOf(effect.name.slice(1).trim()) : -1);
  const starEffects = (actor) => [...(actor?.effects ?? [])].filter((e) => indexOf(e) >= 0 && liveWard(e));
  /** The stars of a token: its own, or the ones of whoever summoned it («everything that has their cursed energy will be marked as well»). */
  function starsOf(token) {
    const own = starEffects(token?.actor), by = own.length ? null : get(flags(token).summon?.summonerUuid);
    return (own.length ? own : starEffects(by)).map((effect) => ({ effect, own: own.length > 0, index: indexOf(effect), caster: originItem(effect)?.actor ?? null })).filter((s) => s.caster);
  }
  const starOf = (token, caster) => starsOf(token).find((s) => s.caster.uuid === caster?.uuid) ?? null;
  const reversed = (caster) => [...(caster?.effects ?? [])].find((e) => flags(e).starsRepel && liveWard(e)) ?? null;
  const loveOf = (caster) => [...(caster?.items ?? [])].find((i) => flags(i).stars) ?? null;
  const marked = (caster, scene) => [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && Number(tk.actor.system?.attributes?.hp?.value) > 0).map((token) => ({ token, star: starOf(token, caster) })).filter((x) => x.star);
  /** Where in the order a token is. A summon has no star of its own: its place is on its token. */
  const placeOf = (token, star) => { const at = flags(star.own ? star.effect : token).starAt; return Number.isInteger(at?.at) && at.of === star.effect.id ? at.at : star.index; };

  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = flags(activity?.item).stars, index = activity?.id ? rule?.marks?.[activity.id] : undefined, actor = actorOf(activity);
    if (index === undefined || !actor?.isOwner) return;
    const scene = docOf(actorToken(actor))?.parent, most = Math.max(1, ceMod(actor)) * (levelOf(actor) >= 11 ? 2 : 1), aimed = new Set([...(game.user?.targets ?? [])].map((tk) => docOf(tk).actor?.uuid));
    const held = new Set(marked(actor, scene).filter((x) => x.star.own && x.star.index === index && !aimed.has(x.token.actor.uuid)).map((x) => x.token.actor.uuid)).size;
    if (held + Math.max(1, aimed.size) > most) return refuse("Star.TooMany", { star: `★${STAR_ORDER[index]}`, n: most });
  }, { priority: -91, label: "stars" });
  // «Only one star can be placed in one creature's cursed energy at a time.»
  onHook("createActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!isActiveGM() || actor?.documentName !== "Actor" || indexOf(effect) < 0) return;
    const mine = originItem(effect)?.uuid, old = mine ? starEffects(actor).filter((e) => e.id !== effect.id && originItem(e)?.uuid === mine) : [];
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old.map((e) => e.id));
  });

  /* ---- Hate Separation: the order runs backwards ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = flags(activity?.item).starsBack;
    if (!activity?.id || rule?.invert !== activity.id || !actor?.isOwner) return;
    const old = reversed(actor);
    if (old) await old.delete();
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: rule.effect, img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: { rounds: 100 }, flags: { [ID]: { technique: "Love Rendezvous", starsRepel: true } } })]);
  });

  /* ---- a movement ---- */
  const WAS = new Map(), OFFERED = new Set();
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  // Every GM remembers where each token is: the one who hears the movement is often not the one who made it.
  const spot = (doc) => { if (doc?.uuid && game.user?.isGM) WAS.set(doc.uuid, { x: doc.x, y: doc.y }); };
  Hooks.on("canvasReady", quiet("stars", () => { WAS.clear(); for (const tk of canvas?.scene?.tokens ?? []) spot(tk); }));
  Hooks.on("createToken", quiet("stars", spot));
  Hooks.on("deleteToken", (doc) => { WAS.delete(doc.uuid); });
  Hooks.on("preUpdateToken", quiet("stars", (doc, changes) => { if ("x" in (changes ?? {}) || "y" in (changes ?? {})) spot(doc); }));
  onHook("updateToken", async (doc, changes, options) => {
    if (!game.user?.isGM || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const from = WAS.get(doc.uuid);
    spot(doc);
    if (!isActiveGM() || options?.jjk5eForcedMove || options?.isUndo || options?.teleport || ["blink", "teleport", "displace"].includes(doc.movement?.action)) return;
    const stars = starsOf(doc);
    if (!stars.length || !from) return;
    const place = (at, other) => feetApart({ x: at.x, y: at.y, width: doc.width, height: doc.height }, other, Number(doc.parent.grid?.size) || 100, squareFeet(doc.parent));
    for (const star of stars) {
      const { caster } = star, repels = !!reversed(caster), at = placeOf(doc, star);
      const out = starMove({ own: star.index, at, repels, rows: marked(caster, doc.parent).filter((x) => x.token.id !== doc.id).map((x) => ({ id: x.token.id, index: x.star.index, was: place(from, x.token), is: place(doc, x.token) })) });
      if (out.touched.length) await touch(doc, star, out.touched, starAfter(at, repels), repels);
      else if (out.broke) {
        const key = `${caster.uuid}|${doc.uuid}|${stamp()}`, wrong = doc.parent.tokens.get(out.broke), next = STAR_ORDER[starAfter(at, repels)];
        if (OFFERED.has(key)) continue;
        OFFERED.add(key);
        if (OFFERED.size > 300) OFFERED.delete(OFFERED.values().next().value);
        await offer(caster, null, { against: doc.uuid, run: { name: "starBreak", from }, label: t(repels ? "Star.Repel" : "Star.Attract"), text: t("Star.Wrong", { name: esc(doc.name), star: `★${STAR_ORDER[star.index]}`, other: esc(wrong?.name ?? ""), to: `★${starOf(wrong, caster) ? STAR_ORDER[starOf(wrong, caster).index] : ""}`, next: `★${next}` }) });
      }
    }
  });
  async function touch(token, star, ids, at, repels) {
    const left = starAfter(at, repels), gone = [];
    // Backwards, «the stars they've touched disappear», and their own when they have touched them all.
    if (repels) for (const id of ids) { const other = starOf(token.parent.tokens.get(id), star.caster); if (other?.own) gone.push(other.effect); }
    if (repels && left === null && star.own) gone.push(star.effect);
    else if (star.own) await star.effect.update({ [`flags.${ID}.starAt`]: { at, of: star.effect.id } });
    else await token.update({ [`flags.${ID}.starAt`]: { at, of: star.effect.id } });
    for (const effect of gone) if (effect.parent?.effects?.get(effect.id)) await effect.delete();
    await chat(star.caster, `<p>${t(gone.length ? "Star.TouchedGone" : "Star.Touched", { name: esc(token.name), star: `★${STAR_ORDER[at]}` })}</p>`);
  }

  /* ---- the crash ---- */
  runners.starBreak = async (actor, { from }, token) => viaTech("starCrash", { actorUuid: actor.uuid, tokenUuid: token.uuid, from });
  /** The free place beside a token that is nearest to another one. */
  function beside(token, anchor) {
    const size = Number(anchor.parent.grid?.size) || 100, w = (Number(token.width) || 1) * size, h = (Number(token.height) || 1) * size, aw = (Number(anchor.width) || 1) * size, ah = (Number(anchor.height) || 1) * size, c = tokenCenter(token), spots = [];
    for (let x = anchor.x - w; x <= anchor.x + aw; x += size) for (let y = anchor.y - h; y <= anchor.y + ah; y += size) if (x === anchor.x - w || x === anchor.x + aw || y === anchor.y - h || y === anchor.y + ah) spots.push({ x: x + w / 2, y: y + h / 2 });
    return spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)).map((p) => places().landing(token, p)).find((to) => !places().problem(token, to)) ?? null;
  }
  GM_EXTRA.starCrash = async ({ actorUuid, tokenUuid, from }) => {
    const caster = get(actorUuid), token = get(tokenUuid), item = loveOf(caster), star = starOf(token, caster), repels = !!reversed(caster);
    if (!isActiveGM() || !item || !star || token?.documentName !== "Token") return false;
    if (repels) {
      // «Being unable to close the distance»: back to where that movement began.
      if ([from?.x, from?.y].every(Number.isFinite)) await token.update({ x: from.x, y: from.y }, { jjk5eForcedMove: true, animate: false });
    } else {
      const source = item.effects.get(flags(item).stars.restrained), { _id, ...data } = source?.toObject() ?? {};
      if (source && ![...token.actor.effects].some((e) => e.name === source.name && liveWard(e))) await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), dae: { specialDuration: ["turnStart"] } } })]);
    }
    const same = marked(caster, token.parent).filter((x) => x.star.index === star.index).map((x) => ({ ...x, energy: Number(energyOf(x.token.actor)) || 0 })).sort((a, b) => (repels ? a.energy - b.energy : b.energy - a.energy));
    const anchor = same[0]?.token, rolls = [], lines = [];
    let taken = 0;
    for (const { token: other } of same.slice(1)) {
      const to = beside(other, anchor), feet = to ? Math.floor(places().feetTo(other, to.centre) / 5 + 0.01) * 5 : 0, dice = crashDice(feet, other.actor.system?.traits?.size, repels);
      if (to && feet > 0) await other.update({ x: to.x, y: to.y }, { jjk5eForcedMove: true, animate: false });
      if (!dice) continue;
      const roll = await new Roll(dice).evaluate();
      rolls.push(roll); taken += roll.total;
      const half = Math.floor(roll.total / 2);
      if (half > 0) await other.actor.applyDamage([{ value: half, type: "bludgeoning" }]);
      lines.push(t("Star.Thrown", { name: esc(other.name), feet, n: half }));
    }
    if (taken > 0) { await anchor.actor.applyDamage([{ value: taken, type: "bludgeoning" }]); lines.unshift(t("Star.Anchor", { name: esc(anchor.name), n: taken })); }
    await chat(caster, `<p><strong>${esc(repels ? reversed(caster).name : item.name)}</strong>: ${t(repels ? "Star.Stopped" : "Star.Held", { name: esc(token.name) })}</p>${lines.length ? `<ul>${lines.map((x) => `<li>${x}</li>`).join("")}</ul>` : `<p>${t("Star.Alone", { star: `★${STAR_ORDER[star.index]}` })}</p>`}`, rolls.length ? { rolls } : {});
    return true;
  };
  TECH_ACTIONS.add("starCrash");

  /** Hate Separation: that attack with cursed energy breaks the order between two stars. */
  function wrongAim(caster, attacker, activity) {
    const me = docOf(actorToken(caster)), foe = docOf(actorToken(attacker)), mine = starOf(me, caster), theirs = starOf(foe, caster);
    if (!reversed(caster) || !mine || !theirs || mine.index === theirs.index) return false;
    const a = typeof activity === "string" ? get(activity) : activity, energy = !!flags(a?.item).technique || a?.attack?.type?.classification === "spell" || Number(flags(a?.item).ceCosts?.[a?.id]) > 0;
    return energy && mine.index !== starAfter(placeOf(foe, theirs), true);
  }
  /** The marked creature with the lowest cursed energy, besides who attacks and who is protected. */
  const lowest = (caster, attacker) => marked(caster, docOf(actorToken(caster))?.parent).filter((x) => ![caster.uuid, attacker?.uuid].includes(x.token.actor.uuid)).sort((a, b) => (Number(energyOf(a.token.actor)) || 0) - (Number(energyOf(b.token.actor)) || 0))[0]?.token.actor ?? null;

  /* ---- Star Guardian ---- */
  const guarded = (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).antiDomain && liveWard(e)) ?? null;
  const pseudo = (actor, rule) => { const scene = docOf(actorToken(actor))?.parent, uuids = new Set([...(actor?.items ?? [])].flatMap((i) => rule.of.map((id) => i.system?.activities?.get?.(id)?.uuid)).filter(Boolean)); return places().areasOf(scene, uuids); };
  const ASKED = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = flags(activity?.item).antiDomain;
    if (!activity?.id || rule?.start !== activity.id || usage?.jjkAnti || !actor?.isOwner) return;
    const list = pseudo(actor, rule);
    if (list.length < 2) return;
    if (ASKED.has(actor.uuid)) return false;
    ASKED.add(actor.uuid);
    const { workflow: _old, ...rest } = usage ?? {};
    askInk({ title: activity.item.name, width: 420, action: t("Star.Reverse"), icon: "fas fa-star", cancel: t("Common.Cancel"), content: inkGroup(t("Star.WhichArea"), list.map((a, i) => inkCard({ type: "radio", name: "area", value: a.uuid, label: a.name || `${t("Star.Area")} ${i + 1}`, checked: !i })).join("")), read: (form) => checked(form, "area") })
      .then((area) => (area ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkAnti: area }, { configure: false }, {}) : null)).catch((err) => reportError("star guardian", err)).finally(() => ASKED.delete(actor.uuid));
    return false;
  }, { priority: -91, label: "star guardian" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), rule = flags(activity?.item).antiDomain;
    if (!activity?.id || rule?.start !== activity.id || !actor?.isOwner) return;
    const area = usage?.jjkAnti ?? pseudo(actor, rule)[0]?.uuid;
    if (area) await viaTech("antiDomain", { actorUuid: actor.uuid, itemId: activity.item.id, area }); else ui.notifications.info(t("Star.NoArea"));
  });
  GM_EXTRA.antiDomain = async ({ actorUuid, itemId, area: uuid }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), rule = flags(item).antiDomain, area = get(uuid);
    if (!isActiveGM() || !rule || !area || !pseudo(actor, rule).some((a) => a.uuid === uuid)) return false;
    if (!guarded(actor)) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Star.Guardian"), img: item.img, origin: item.uuid, transfer: false, disabled: false, flags: { [ID]: { technique: "Star Dictator", antiDomain: true } } })]);
    await area.update({ [`flags.${ID}.antiDomain`]: { by: actor.uuid } });
    return true;
  };
  TECH_ACTIONS.add("antiDomain");
  for (const kind of ["Region", "MeasuredTemplate"]) onHook(`delete${kind}`, async (area) => { const effect = isActiveGM() ? guarded(get(flags(area).antiDomain?.by)) : null; if (effect) await effect.delete(); });
  // Midi-QOL places the effect of the activity by itself, later than the area: only one stays.
  onHook("createActiveEffect", async (effect) => {
    const actor = effect?.parent, twins = isActiveGM() && flags(effect).antiDomain && actor?.documentName === "Actor" ? [...actor.effects].filter((e) => e.id !== effect.id && flags(e).antiDomain).map((e) => e.id) : [];
    if (twins.length) await actor.deleteEmbeddedDocuments("ActiveEffect", twins);
  });
  // «A creature that hits your orbiting shikigami that are creating the anti-domain takes 1d12 slashing damage.»
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!isActiveGM() || !(Number(amount) > 0)) return;
    const owner = get(flags(target.token ?? docOf(actorToken(target))).summon?.summonerUuid), rule = guarded(owner) ? [...owner.items].map((i) => ({ item: i, rule: flags(i).antiDomain })).find((x) => x.rule) : null, { actor: foe } = damageSource(options);
    if (!rule || !foe || foe.uuid === owner.uuid || sourceActivity(options)?.type !== "attack" || ![...target.effects].some((e) => /^Orbiting/.test(e.name) && liveWard(e))) return;
    const rolls = await rule.item.system.activities.get(rule.rule.damage)?.rollDamage?.({}, { configure: false }, { create: false });
    if (!rolls?.length) return;
    await foe.applyDamage(rolls.map((r) => ({ value: r.total, type: r.options?.type ?? "slashing" })));
    await chat(owner, `<p><strong>${esc(rule.item.name)}</strong>: ${t("Star.Cuts", { name: esc(foe.name), n: rolls.reduce((n, r) => n + r.total, 0) })}</p>`, { rolls });
  });

  return { starsOf, wrongAim, lowest, reversed };
}
