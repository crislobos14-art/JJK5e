/**
 * JJK5e — Ten Shadows, second part (3.55): what a trial does to its summoner and to the shikigami, the creature trapped in a shadow,
 * the altered shikigami on the map and the window where the GM keeps the roster. jjk5e.js calls connectShadowRealm once.
 *
 * On an item, flags.jjk5e.shadowTrap = { check, domain, dark, effect }: the two activities of the trap and its two effects.
 */
import { askInk, inkGroup, inkStepper, inkTable } from "./jjk5e-ink-forms.mjs";
import { activeBarriers, barrierContains, readBarrierRegistry } from "./jjk5e-barrier-engine.mjs";
import { spaceTaken } from "./jjk5e-feat-wiring.mjs";
import { cameFrom, heightFeet } from "./jjk5e-base.mjs";

export const SHIKIGAMI = ["Divine Dogs", "Gama", "Nue", "Great Serpent", "Rabbit Escape", "Mourn Tiger", "Max Elephant", "Round Deer", "Piercing Ox", "Divine General Mahoraga"];
const plainName = (name) => String(name ?? "").trim().toLowerCase().replace("mourning tiger", "mourn tiger").replace(/^mahoraga/, "divine general mahoraga").replace(/^divine dog\b(?!s).*/, "divine dogs");
export const sameShikigami = (a, b) => plainName(a) === plainName(b);
/** What the roster of a sheet becomes when the GM corrects it. `next`: { name: "untamed" | "tamed" | "lost" }. Pure. */
export function correctedRoster({ list = {}, fallen = [], recalled = [] }, next) {
  const out = { list: { ...list }, fallen: [...fallen], recalled: [...recalled] };
  for (const [name, state] of Object.entries(next)) {
    out.list[name] = state;
    out.recalled = out.recalled.filter((x) => !sameShikigami(x, name));
    if (state !== "lost") out.fallen = out.fallen.filter((x) => !sameShikigami(x, name));
    else if (!out.fallen.some((x) => sameShikigami(x, name))) out.fallen.push(name);
  }
  return out;
}
/** «A number of minutes equal to their Constitution modifier (min of 1)». */
export const breathMinutes = (con) => Math.max(1, Math.floor(Number(con) || 0));
/** «You do not make death saving throws until all participants are unconscious.» `others`: hit points of the rest who take part. Pure. */
export const holdsDeathSaves = (others) => others.length > 0 && others.some((hp) => Number(hp) > 0);

export function connectShadowRealm(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, actorToken, feetBetween, tokenCenter, squareFeet, ftToPx, getDomain, domainOpen, insideDomain, aim, fxData, summons, activeEntries, draftOf, registerTokens, originItem } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, now = () => Number(game.time?.worldTime) || 0;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const gms = () => [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id), hpOf = (actor) => Number(actor?.system?.attributes?.hp?.value) || 0;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const summonerOf = (token) => get(flags(token).summon?.summonerUuid) ?? get(token?.actor?.flags?.dnd5e?.summon?.origin)?.actor ?? null;

  /** Free places for a token around a point, the nearest first; `feet` limits how far its centre can be. */
  function placesAround(scene, token, around, n = 1, feet = Infinity) {
    const size = Number(scene.grid?.size) || 100, w = (Number(token.width) || 1) * size, h = (Number(token.height) || 1) * size, taken = [], out = [];
    const map = scene.dimensions?.sceneRect ?? { x: 0, y: 0, width: Number(scene.dimensions?.width ?? scene.width) || Infinity, height: Number(scene.dimensions?.height ?? scene.height) || Infinity };
    for (let ring = 1; ring <= 12 && out.length < n; ring++) for (let i = -ring; i <= ring && out.length < n; i++) for (let j = -ring; j <= ring && out.length < n; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== ring) continue;
      const x = Math.round((around.x + i * size - w / 2) / size) * size, y = Math.round((around.y + j * size - h / 2) / size) * size, centre = { x: x + w / 2, y: y + h / 2 };
      if (Math.hypot(centre.x - around.x, centre.y - around.y) > ftToPx(scene, feet) * 1.5 || x < map.x || y < map.y || x + w > map.x + map.width || y + h > map.y + map.height) continue;
      if (spaceTaken(scene, token, centre, tokenCenter, squareFeet(scene)) || taken.some((c) => Math.abs(c.x - centre.x) < w - 1 && Math.abs(c.y - centre.y) < h - 1)) continue;
      taken.push(centre); out.push({ x, y });
    }
    return out;
  }

  /* ---- the trial: berserk shikigami, and death saves that wait ---- */
  const trials = (scene) => [...(scene?.tokens ?? [])].filter((tk) => flags(tk).tenShadowsRitual === true && hpOf(tk.actor) > 0);
  const helper = (token, summoner) => summonerOf(token)?.uuid === summoner?.uuid;
  /** Everybody within 50 feet of the shikigami, but itself, its summoner and their other shikigami. */
  const partners = (trial, summoner) => [...trial.parent.tokens].filter((tk) => tk.id !== trial.id && tk.actor && !tk.hidden && tk.actor.uuid !== summoner?.uuid && !helper(tk, summoner) && !flags(tk).tenShadowsRitual && feetBetween(tk, trial) <= 50);
  Hooks.on("dnd5e.preRollDeathSaveV2", quiet("trial death saves", (config) => {
    const actor = config?.subject, scene = docOf(actorToken(actor))?.parent;
    const mine = trials(scene).find((tk) => summonerOf(tk)?.uuid === actor?.uuid);
    if (!mine || !holdsDeathSaves(partners(mine, actor).map((tk) => hpOf(tk.actor)))) return;
    ui.notifications.info(t("Realm.NoDeathSave", { name: actor.name }));
    return false;
  }));
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const token = docOf(combat.combatant?.token);
    if (!token?.actor || flags(token).tenShadowsRitual !== true || hpOf(token.actor) <= 0) return;
    const near = [...token.parent.tokens].filter((tk) => tk.id !== token.id && tk.actor && !tk.hidden && hpOf(tk.actor) > 0).map((tk) => ({ tk, feet: feetBetween(tk, token) })).sort((a, b) => a.feet - b.feet), first = near.filter((x) => Math.abs(x.feet - (near[0]?.feet ?? 0)) < 0.5);
    if (!first.length) return;
    // «Berserk (attack the nearest creature)». Two at the same distance: the GM chooses.
    if (first.length === 1) await aim([first[0].tk.id]);
    await chat(token.actor, `<p>${t(first.length === 1 ? "Realm.Berserk" : "Realm.BerserkTie", { name: esc(token.name), who: esc(first.map((x) => x.tk.name).join(", ")), feet: Math.round(first[0].feet) })}</p>`, { whisper: gms() });
  });

  /* ---- the creature trapped in a shadow ---- */
  const trapOf = (item) => flags(item).shadowTrap ?? null;
  const inVeil = (token) => { const scene = token.parent, c = tokenCenter(token); return activeBarriers(readBarrierRegistry(scene, ID)).some((b) => b.kind === "curtain" && barrierContains(b, { x: c.x, y: c.y, z: heightFeet(token) }, ftToPx(scene, 1))); };
  /** Complete darkness: magical darkness, or a dark scene without a light that reaches the place. */
  const inDark = (token) => {
    if (canvas?.scene?.id !== token.parent?.id || !canvas?.effects) return false;
    const c = { ...tokenCenter(token), elevation: Number(token.elevation) || 0 }, lit = canvas.effects.testInsideLight?.(c);
    return canvas.effects.testInsideDarkness?.(c) === true || (Number(token.parent.environment?.darknessLevel) >= 1 && lit === false);
  };
  GM_EXTRA.realmDark = async ({ actorUuid, itemId, targetUuid }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), rule = trapOf(item), effect = item?.effects?.get(rule?.dark), target = get(targetUuid);
    if (!effect || target?.documentName !== "Actor") return false;
    const { _id, ...data } = effect.toObject();
    if (![...target.effects].some((e) => cameFrom(e, item.uuid) && e.name === effect.name)) await target.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
    return true;
  };
  TECH_ACTIONS.add("realmDark");
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = trapOf(activity?.item);
    if (!rule || activity.id !== rule.check || usage?.jjkTrap || !actor?.isOwner) return;
    const token = docOf([...(game.user?.targets ?? [])][0]);
    if (!token?.actor) return;
    const { workflow: _old, ...rest } = usage ?? {}, own = actor.items.get(activity.item.id)?.system?.activities, next = (id) => own?.get?.(id)?.use({ ...rest, jjkTrap: true }, { configure: false }, {});
    // «Automatically fail within your domain.»
    if (domainOpen(actor) && insideDomain(getDomain(actor), token)) { ui.notifications.info(t("Realm.TrapDomain", { name: token.name })); Promise.resolve(next(rule.domain)).catch((err) => reportError("shadow trap", err)); return false; }
    if (!inVeil(token) && !inDark(token)) return;
    viaTech("realmDark", { actorUuid: actor.uuid, itemId: activity.item.id, targetUuid: token.actor.uuid }).then(() => next(rule.check)).catch((err) => reportError("shadow trap", err));
    return false;
  }, { priority: -91, label: "shadow trap" });
  const trappedBy = (effect) => { const item = effect?.parent?.documentName === "Actor" ? originItem(effect) : null, rule = trapOf(item); return rule && item.effects.get(rule.effect)?.name === effect.name ? item.actor : null; };
  const cargo = (caster, target) => [...(caster?.items ?? [])].find((i) => flags(i).trapped === target.uuid);
  const poundsOf = (actor) => { const w = actor?.system?.details?.weight, n = Number.parseFloat(String(w?.value ?? w ?? "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? (/kg/i.test(String(w?.units ?? w)) ? n * 2.20462 : n) : 0; };
  const putCargo = async (caster, target, pounds) => {
    const known = cargo(caster, target), weight = { value: Math.round(pounds * 100) / 100, units: "lb" };
    if (known) return known.update({ "system.weight": weight });
    return caster.createEmbeddedDocuments("Item", [{ name: t("Realm.Cargo", { name: target.name }), type: "loot", img: target.img ?? "icons/svg/net.svg", system: { quantity: 1, weight, description: { value: `<p>${t("Realm.CargoText")}</p>` } }, flags: { [ID]: { trapped: target.uuid } } }]);
  };
  onHook("createActiveEffect", async (effect, options) => {
    const caster = isActiveGM() && !options?.jjkRewind ? trappedBy(effect) : null;
    if (!caster) return;
    const target = effect.parent, minutes = breathMinutes(target.system?.abilities?.con?.mod), pounds = poundsOf(target);
    await effect.update({ [`flags.${ID}.trap`]: { by: caster.uuid, until: now() + 60 * minutes } });
    await putCargo(caster, target, pounds);
    await chat(caster, `<p>${t(pounds ? "Realm.Trapped" : "Realm.TrappedNoWeight", { name: esc(target.name), n: minutes, lb: Math.round(pounds) })}</p>`);
  });
  onHook("deleteActiveEffect", async (effect, options) => {
    const trap = flags(effect).trap, target = effect?.parent;
    if (!isActiveGM() || !trap || target?.documentName !== "Actor") return;
    const caster = get(trap.by), load = caster && cargo(caster, target);
    if (load) await load.delete();
    if (options?.jjkRewind) return;
    // «Appearing prone in an unoccupied space within 5 ft.»
    const token = docOf(actorToken(target)), home = docOf(actorToken(caster));
    if (token && home?.parent?.id === token.parent?.id) {
      const reach = 5 + (Math.max(Number(home.width) || 1, Number(home.height) || 1) + Math.max(Number(token.width) || 1, Number(token.height) || 1)) / 2 * squareFeet(home.parent), [at] = placesAround(home.parent, token, tokenCenter(home), 1, reach);
      if (at) await token.update(at, { animate: false, teleport: true });
    }
    if (!target.statuses?.has?.("prone")) await target.toggleStatusEffect?.("prone", { active: true });
    await chat(target, `<p>${t("Realm.Freed", { name: esc(target.name) })}</p>`);
  });
  onHook("updateWorldTime", async () => {
    if (!isActiveGM()) return;
    for (const token of canvas?.scene?.tokens ?? []) for (const effect of token.actor?.effects ?? []) {
      const trap = flags(effect).trap;
      if (!trap || trap.choking || !liveWard(effect) || now() < trap.until) continue;
      await effect.update({ [`flags.${ID}.trap.choking`]: true });
      await chat(token.actor, `<p>${t("Realm.NoAir", { name: esc(token.name) })}</p>`, { whisper: gms() });
    }
  });

  /* ---- Well's Unknown Abyss: the altered shikigami on the map ---- */
  const PLACING = new Set();
  async function placeAltered(message) {
    let request = flags(message).abyssRegistration;
    if (!isActiveGM() || !request || request.done || request.tokens || PLACING.has(message.id)) return false;
    PLACING.add(message.id);
    try {
      if (!request.draft && !await draftOf(message)) return false;
      request = flags(message).abyssRegistration;
      const caster = get(request.actorUuid), home = docOf(actorToken(caster)), draft = get(request.draft) ?? await fromUuid(request.draft).catch(() => null);
      if (!home?.parent || !draft) { ui.notifications.warn(t("Shadow.NoPlace")); return false; }
      const doc = await draft.getTokenDocument({ actorLink: false, disposition: home.disposition, elevation: home.elevation }, { parent: home.parent }), { _id, ...data } = doc.toObject(), spots = placesAround(home.parent, doc, tokenCenter(home), request.count);
      if (spots.length < request.count) { ui.notifications.warn(t("Clone.NoSpace")); return false; }
      const tokens = await home.parent.createEmbeddedDocuments("Token", spots.map((at) => ({ ...data, ...at })));
      await message.setFlag(ID, "abyssRegistration", { ...request, tokens: tokens.map((tk) => tk.uuid) });
      if (await registerTokens(message)) return true;
      // Without room for them the tokens do not stay behind.
      await home.parent.deleteEmbeddedDocuments("Token", tokens.map((tk) => tk.id).filter((id) => home.parent.tokens.get(id)));
      const { tokens: _gone, ...rest } = flags(message).abyssRegistration;
      await message.update({ [`flags.${ID}.abyssRegistration`]: { ...rest, tokens: null } });
      return false;
    } finally { PLACING.delete(message.id); }
  }
  Hooks.on("renderChatMessageHTML", quiet("altered shikigami", (message, html) => {
    const b = html?.querySelector?.("[data-jjk5e-abyss-place]"), request = flags(message).abyssRegistration;
    if (!b) return;
    b.disabled = !isActiveGM() || !request || !!request.done || !!request.tokens;
    b.addEventListener("click", (event) => { event.preventDefault(); if (b.disabled) return; b.disabled = true; placeAltered(message).then((ok) => { if (!ok) b.disabled = false; }).catch((err) => { b.disabled = false; reportError("altered shikigami", err); }); });
  }));

  /* ---- the window of the GM ---- */
  const isUser = (actor) => [...(actor?.items ?? [])].some((i) => flags(i).technique === "Ten Shadows");
  const stateNow = (actor, name) => {
    const f = flags(actor), list = f.techTrackers?.shadows?.list ?? {};
    return (f.fallenShikigami ?? []).some((x) => sameShikigami(x, name)) || list[name] === "lost" ? "lost" : name === "Divine Dogs" || ["tamed", "out"].includes(list[name]) ? "tamed" : "untamed";
  };
  const trialsOf = (actor) => [...(game.scenes ?? [])].flatMap((scene) => trials(scene)).filter((tk) => summonerOf(tk)?.uuid === actor.uuid);
  const STATES = ["untamed", "tamed", "lost"];
  function read(actor) {
    const f = flags(actor);
    return { roster: SHIKIGAMI.map((name) => ({ name, state: stateNow(actor, name), recalled: (f.recalledShikigami ?? []).some((x) => sameShikigami(x, name)) })),
      made: [...actor.items].filter((i) => flags(i).totalityMade), trials: trialsOf(actor), cargo: [...actor.items].filter((i) => flags(i).trapped), out: activeEntries(summons.readRegistry(actor)) };
  }
  /** Writes what the GM corrected. `next`: { roster, unmake: [itemId], calledOff: [tokenUuid], weights: { itemId: lb } }. */
  async function correct(actor, next) {
    if (!game.user.isGM || !isUser(actor)) return false;
    const f = flags(actor), changed = Object.fromEntries(Object.entries(next.roster ?? {}).filter(([name, state]) => SHIKIGAMI.includes(name) && STATES.includes(state) && stateNow(actor, name) !== state));
    if (Object.keys(changed).length) {
      const out = correctedRoster({ list: f.techTrackers?.shadows?.list, fallen: f.fallenShikigami, recalled: f.recalledShikigami }, changed);
      await actor.update({ [`flags.${ID}.fallenShikigami`]: out.fallen, [`flags.${ID}.recalledShikigami`]: out.recalled, ...Object.fromEntries(Object.entries(changed).map(([name, state]) => [`flags.${ID}.techTrackers.shadows.list.${name}`, state])) });
    }
    const gone = (next.unmake ?? []).filter((id) => flags(actor.items.get(id)).totalityMade);
    if (gone.length) await actor.deleteEmbeddedDocuments("Item", gone);
    for (const uuid of next.calledOff ?? []) { const token = get(uuid); if (flags(token).tenShadowsRitual) await token.delete(); }
    for (const [id, pounds] of Object.entries(next.weights ?? {})) if (flags(actor.items.get(id)).trapped && Number(pounds) >= 0) await actor.items.get(id).update({ "system.weight.value": Number(pounds) });
    return Object.keys(changed).length + gone.length + (next.calledOff ?? []).length;
  }
  async function manage(actor) {
    if (!isUser(actor)) return false;
    if (!game.user.isGM) { ui.notifications.warn(t("Realm.OnlyGM")); return false; }
    const now3 = read(actor), box = (name, value, label, note) => `<label class="jjk-ink-card"><input type="checkbox" name="${name}" value="${esc(value)}"><span class="jjk-ink-text"><b>${esc(label)}</b><small>${esc(note)}</small></span></label>`;
    const rows = now3.roster.map((x, i) => ({ key: `s${i}`, label: x.name, note: x.recalled ? t("Realm.Recalled") : "", state: STATES.indexOf(x.state) }));
    const near = (tk) => partners(tk, actor).map((x) => x.name).join(", ");
    const content = inkGroup(t("Realm.Roster"), inkTable(t("Realm.Shikigami"), STATES.map((s, i) => [i, t(`Realm.State.${s}`)]), rows), { wide: true })
      + (now3.trials.length ? inkGroup(t("Realm.Trials"), now3.trials.map((tk) => box("off", tk.uuid, t("Realm.CallOff", { name: tk.name }), t("Realm.TrialNote", { hp: hpOf(tk.actor), scene: tk.parent.name, who: near(tk) || t("Realm.Nobody") }))).join("")) : "")
      + (now3.made.length ? inkGroup(t("Realm.Totalities"), now3.made.map((i) => box("unmake", i.id, t("Realm.Unmake", { name: i.name }), t("Realm.UnmakeNote"))).join("")) : "")
      + (now3.cargo.length ? inkGroup(t("Realm.Inside"), now3.cargo.map((i) => inkStepper({ name: `w-${i.id}`, label: `${i.name} (lb)`, value: Math.round(Number(i.system.weight?.value) || 0), min: 0, max: 100000, less: t("Ink.Less", { name: i.name }), more: t("Ink.More", { name: i.name }) })).join("")) : "");
    const pick = (form) => ({ roster: Object.fromEntries(now3.roster.map((x, i) => [x.name, STATES[Number([...form.querySelectorAll(`input[name="s${i}"]`)].find((b) => b.checked)?.value)]]).filter(([, s]) => s)),
      unmake: [...form.querySelectorAll('input[name="unmake"]')].filter((b) => b.checked).map((b) => b.value), calledOff: [...form.querySelectorAll('input[name="off"]')].filter((b) => b.checked).map((b) => b.value),
      weights: Object.fromEntries(now3.cargo.map((i) => [i.id, Number(form.querySelector(`input[name="w-${i.id}"]`)?.value)]).filter(([id, n]) => Number.isFinite(n) && n !== Math.round(Number(actor.items.get(id)?.system.weight?.value) || 0))) });
    const out = await askInk({ title: t("Realm.Title", { name: actor.name }), width: 600, icon: "fas fa-pen", action: t("Realm.Save"), cancel: t("Common.Cancel"), content, read: pick,
      check: (form) => { const x = pick(form), n = now3.roster.filter((r) => x.roster[r.name] && x.roster[r.name] !== r.state).length + x.unmake.length + x.calledOff.length + Object.keys(x.weights).length; return { text: n ? t("Realm.Changes", { n }) : t("Realm.NoChanges"), blocked: !n }; } });
    return out ? correct(actor, out) : false;
  }

  return { manage, correct, read, placeAltered, placesAround, trappedBy };
}
