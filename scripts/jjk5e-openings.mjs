/**
 * JJK5e — attacks that a moment opens (3.53): a creature that crosses a Simple Domain (Evening Moon Sword Drawing, Instantaneous Attack), an
 * attack against Falling Blossom Emotion, the longer reach of Perfect Shadow Style; the saves that a Living Straw Doll shares and the Miracle
 * that makes a technique certain. jjk5e.js calls connectOpenings once.
 *
 * On an item, flags.jjk5e:
 *   crossing     { activity, way: "both" | "enter", melee?: true }   offered when an enemy crosses the edge of its user's Simple Domain
 *   longReach    { activity, attacks, feet, n }    that activity takes the user's Simple Domain to `feet` until the end of the turn, and
 *                `attacks` gives `n` free weapon attacks against one creature that it reaches
 *   whileDodging [activityId]                      those activities need the Dodge action
 *   movingDomain true                              the user's Simple Domain moves with them (jjk5e-domain-field.mjs)
 * On an effect, flags.jjk5e: sureSave true (the next technique of its bearer: nobody saves against it), sureFor (that activity).
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { isCopy } from "./jjk5e-base.mjs";

/** The shortest distance from a point to the way between two others. Pure. */
export function distanceToPath(point, from, to) {
  const dx = to.x - from.x, dy = to.y - from.y, long = dx * dx + dy * dy, at = long ? Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / long)) : 0;
  return Math.hypot(point.x - from.x - at * dx, point.y - from.y - at * dy);
}
/** Whether that way crosses the edge of a circle: "enter", "leave", or null. Going through it is entering; a `jump` (teleport) goes through nothing. Pure. */
export function crossing(center, radius, from, to, jump = false) {
  const was = Math.hypot(from.x - center.x, from.y - center.y) <= radius, is = Math.hypot(to.x - center.x, to.y - center.y) <= radius;
  if (was && is) return null;
  return was ? "leave" : is || (!jump && distanceToPath(center, from, to) <= radius) ? "enter" : null;
}

export function connectOpenings(d) {
  const { cards, MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, tokenCenter, ftToPx, actorToken, deciders, aim, saveActivity, reactionSpent, spendReaction, claimBlossom } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };

  /* ---- the card that offers it, for whoever decides for that creature ---- */
  /** What a card can set off besides an activity or an attack, by name: jjk5e-props.mjs adds its own. */
  const RUNNERS = {};
  /** `run`: { name, … } calls one of them. `against` is an actor or a token uuid; `swing`: { n, melee, wielded, advantage, critical, type } makes weapon attacks after the activity. */
  async function offer(actor, activity, { against, text, swing = null, blossom = null, run = null, label = null }) {
    if (!activity && !blossom && !swing && !run) return null;
    return chat(actor, `<section class="jjk-moment is-opening"><header><i class="fas fa-bolt" inert></i><b>${esc(actor.name)}</b><span>${text}</span></header><footer><span></span><button type="button" data-jjk5e-opening>${esc(label ?? (blossom ? t("Opening.Counter") : null) ?? activity?.item.name ?? t("Opening.Attack"))}</button></footer></section>`,
      { whisper: [...new Set([...[...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id), ...deciders(actor)])], flags: { [ID]: { opening: { actor: actor.uuid, activity: activity?.uuid ?? null, against, swing, blossom, ...(run ? { run } : {}), at: stamp() } } } });
  }
  const tokenFor = (uuid) => { const doc = get(uuid); return doc?.documentName === "Token" ? doc : doc ? docOf(actorToken(doc)) : null; };
  async function take(message) {
    const o = flags(message).opening, actor = get(o?.actor), activity = get(o?.activity), token = o?.against ? tokenFor(o.against) : docOf([...(game.user?.targets ?? [])][0]);
    if (!actor?.isOwner || flags(message).taken) return false;
    if (!token) return refuse("Opening.Gone");
    await aim([token.id]);
    if (o.run && !await RUNNERS[o.run.name]?.(actor, o.run, token)) return false;
    if (o.blossom && !await viaTech("counterBlossom", { actorUuid: actor.uuid, effectUuid: o.blossom })) return refuse("Opening.Gone");
    if (activity && !await activity.use({}, {}, {})) return false;
    if (o.swing) await swing(actor, token, o.swing);
    await viaTech("openingTaken", { actorUuid: actor.uuid, messageId: message.id });
    return true;
  }
  GM_EXTRA.openingTaken = async ({ actorUuid, messageId }) => { const message = game.messages?.get?.(messageId); return flags(message).opening?.actor === actorUuid ? !!await message.update({ [`flags.${ID}.taken`]: true }) : false; };
  TECH_ACTIONS.add("openingTaken");
  /** Whether somebody can still take it: what the window of reactions gathers (jjk5e-reactions.mjs). */
  const waiting = (message) => { const o = flags(message).opening; return !!o && !flags(message).taken && !cards.done(message, "opening") && (!o.at || o.at === stamp()); };
  function bind(message, html) {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-opening]") ?? []) {
      b.disabled = !!flags(message).taken || cards.done(message, "opening");
      b.addEventListener("click", (event) => {
        event.preventDefault();
        if (b.disabled) return;
        b.disabled = true;
        cards.once(message, "opening", get(flags(message).opening?.actor), () => take(message)).then((done) => { if (!done) b.disabled = false; }).catch((err) => { b.disabled = false; reportError("opening", err); });
      });
    }
  }
  Hooks.on("renderChatMessageHTML", quiet("opening", bind));

  /* ---- a weapon attack that costs no action ---- */
  const isMelee = (a) => (a.attack?.type?.value || (/R$/.test(String(a.item?.system?.type?.value ?? "")) ? "ranged" : "melee")) === "melee";
  const weaponAttacks = (actor, { melee, wielded, unarmed }) => [...(actor.items ?? [])].filter((i) => i.type === "weapon" && i.system?.equipped !== false && !(wielded && (flags(i).basicStrike || i.system?.type?.value === "natural")) && !(unarmed && !flags(i).basicStrike && i.system?.type?.value !== "natural"))
    .map((i) => [...(i.system?.activities?.values?.() ?? [])].find((a) => a.type === "attack" && (!melee || isMelee(a)))).filter(Boolean);
  const SWING = new Map();
  /** `with`: the activity of that same attack; `ammo`: the piece that is still in the air, which is not taken from the quiver again; `paid`: it is one of the attacks of its turn. */
  async function swing(actor, token, rule) {
    const list = rule.with ? [get(rule.with)].filter((a) => a?.item?.actor === actor) : weaponAttacks(actor, rule);
    if (!list.length) return refuse(rule.unarmed ? "Opening.NoUnarmed" : rule.melee ? "Opening.NoMelee" : "Opening.NoWeapon");
    const id = list.length === 1 ? list[0].item.id : await askInk({ title: t("Opening.Title"), width: 420, action: t("Opening.Attack"), icon: "fas fa-khanda", cancel: t("Common.Cancel"),
      content: inkGroup(t("Opening.Which"), list.map((a, i) => inkCard({ type: "radio", name: "weapon", value: a.item.id, label: a.item.name, checked: !i })).join("")),
      check: () => ({ text: t("Opening.Free", { n: rule.n ?? 1, name: token.name }) }), read: (form) => [...form.querySelectorAll('input[name="weapon"]')].find((x) => x.checked)?.value ?? null });
    const activity = list.find((a) => a.item.id === id);
    if (!activity) return false;
    for (let i = 0; i < (rule.n ?? 1); i++) {
      if (rule.advantage || rule.critical || rule.type || rule.ammo) SWING.set(activity.uuid, { ...rule, at: Date.now() });
      await aim([token.id]);
      await activity.use(rule.paid ? {} : { consume: { action: false } }, { configure: false }, {});
    }
    return true;
  }
  const swinging = (activity) => { const rule = SWING.get(activity?.uuid); return rule && Date.now() - rule.at < 120000 ? rule : null; };
  // What it gives is for that attack alone: another use of the same weapon ends it, hit or miss.
  onHook("dnd5e.preUseActivity", quiet("opening", (activity) => { const rule = SWING.get(activity?.uuid); if (rule?.used) SWING.delete(activity.uuid); else if (rule) rule.used = true; }), { label: "opening used" });
  Hooks.on("dnd5e.preRollAttackV2", quiet("opening", (config) => { const rule = swinging(config?.subject); if (rule?.advantage) config.advantage = true; if (rule?.ammo) config.ammunition = rule.ammo; }));
  Hooks.on("dnd5e.rollAttackV2", quiet("opening", (_rolls, data) => {
    const rule = swinging(data?.subject), piece = rule?.ammo && data?.ammoUpdate?.id === rule.ammo ? data.subject.actor?.items?.get(rule.ammo) : null;
    if (piece) Object.assign(data.ammoUpdate, { quantity: piece.system.quantity, destroy: !!flags(piece).fired && !(Number(piece.system.quantity) > 0) });
  }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("opening", (config) => {
    const rule = swinging(config?.subject);
    if (!rule) return;
    SWING.delete(config.subject.uuid);
    if (rule.critical) config.isCritical = true;
    for (const roll of config.rolls ?? []) Object.assign((roll.options ??= {}), rule.critical ? { isCritical: true } : {}, rule.type ? { type: rule.type, types: [rule.type] } : {});
  }));

  /* ---- the edge of a Simple Domain ---- */
  const barrierOf = (token) => live(token?.actor, (f) => f.kind === "simpleDomainBarrier" && f.originTokenUuid === token.uuid && f.hp > 0)[0] ?? null;
  const WAS = new Map(), OFFERED = new Set();
  const once = (key) => { if (OFFERED.has(key)) return false; OFFERED.add(key); if (OFFERED.size > 400) OFFERED.delete(OFFERED.values().next().value); return true; };
  const foes = (a, b) => Number(docOf(a)?.disposition) !== Number(docOf(b)?.disposition);
  const spot = (doc) => { if (doc?.uuid) WAS.set(doc.uuid, tokenCenter(doc)); };
  Hooks.on("canvasReady", () => { WAS.clear(); for (const tk of canvas?.scene?.tokens ?? []) spot(tk); });
  Hooks.on("createToken", spot);
  Hooks.on("deleteToken", (doc) => { WAS.delete(doc.uuid); });
  Hooks.on("preUpdateToken", (doc, changes) => { if ("x" in changes || "y" in changes) spot(doc); });
  onHook("updateToken", async (doc, changes, options) => {
    // Every GM remembers the place, so that whoever is the active one knows where it was.
    if (!game.user?.isGM || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const from = WAS.get(doc.uuid) ?? null, to = tokenCenter(doc);
    WAS.set(doc.uuid, to);
    // «Willingly»: a push, a pull or the undo of a movement is not.
    if (!isActiveGM() || !from || !doc.actor || options?.jjk5eForcedMove || options?.isUndo || Number(doc.actor.system?.attributes?.hp?.value) <= 0) return;
    for (const source of doc.parent?.tokens ?? []) {
      const barrier = source.uuid !== doc.uuid && source.actor && foes(source, doc) ? barrierOf(source) : null;
      if (!barrier) continue;
      const way = crossing(tokenCenter(source), ftToPx(doc.parent, flags(barrier).radius ?? 10) + 1, from, to, !!options?.teleport || ["blink", "teleport", "displace"].includes(doc.movement?.action));
      if (!way) continue;
      Hooks.callAll("jjk5e.moment", { kind: way === "enter" ? "areaEnter" : "areaLeave", source: doc.actor.uuid, subject: source.actor.uuid, activity: null, root: null });
      for (const item of source.actor.items ?? []) {
        const rule = flags(item).crossing, activity = rule && item.system?.activities?.get?.(rule.activity);
        if (!activity || (rule.way === "enter" && way !== "enter") || !once(`${item.uuid}|${doc.uuid}|${stamp()}`)) continue;
        await offer(source.actor, activity, { against: doc.uuid, swing: { n: 1, melee: rule.melee === true }, text: t(way === "enter" ? "Opening.Enters" : "Opening.Leaves", { name: esc(doc.name), item: esc(item.name) }) });
      }
    }
  });

  /* ---- «If you have taken the dodge action, you can use this reaction on allies within 5 feet» ---- */
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.id && flags(activity.item).whileDodging?.includes?.(activity.id) && !d.dodging(actorOf(activity))) return refuse("Opening.NotDodging"); }, { priority: -91, label: "while dodging" });

  /* ---- Falling Blossom Emotion, ready to strike back ---- */
  onHook("dnd5e.rollAttackV2", async (_rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity);
    if (!actor?.isOwner) return;
    for (const tk of [...(game.user?.targets ?? [])].map(docOf)) if (tk?.actor && tk.actor.uuid !== actor.uuid && live(tk.actor, (f) => f.kind === "fallingBlossomOffense").length) await viaTech("offerBlossom", { actorUuid: actor.uuid, targetUuid: tk.actor.uuid });
  });
  GM_EXTRA.offerBlossom = async ({ actorUuid, targetUuid }) => {
    const target = get(targetUuid), attacker = get(actorUuid), effect = live(target, (f) => f.kind === "fallingBlossomOffense")[0];
    if (!effect || !attacker || reactionSpent(target) || !once(`${effect.uuid}|${Math.floor(Date.now() / 1500)}`)) return false;
    return !!await offer(target, null, { against: actorUuid, blossom: effect.uuid, swing: { n: 1, melee: true, wielded: true, advantage: true, critical: true, type: "necrotic" }, text: t("Opening.Blossom", { name: esc(attacker.name) }) });
  };
  GM_EXTRA.counterBlossom = async ({ actorUuid, effectUuid }) => {
    const actor = get(actorUuid), effect = get(effectUuid);
    if (effect?.parent?.uuid !== actorUuid || !liveWard(effect) || reactionSpent(actor) || !weaponAttacks(actor, { melee: true, wielded: true }).length) return false;
    if (!await claimBlossom(actor)) return false;
    await spendReaction(actor);
    return true;
  };
  for (const name of ["offerBlossom", "counterBlossom"]) TECH_ACTIONS.add(name);

  /* ---- Perfect Shadow Style: up to 60 feet until the end of the turn ---- */
  const reachRule = (activity) => { const rule = activity?.id ? flags(activity.item).longReach : null; return rule && (rule.activity === activity.id || rule.attacks === activity.id) ? rule : null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = reachRule(activity), actor = actorOf(activity);
    if (rule?.activity === activity?.id && rule && !barrierOf(docOf(actorToken(actor)))) return refuse("Opening.NoDomain");
    if (rule?.attacks === activity?.id && rule && [...(game.user?.targets ?? [])].length !== 1) return refuse("Contest.One");
  }, { priority: -91, label: "long reach" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = reachRule(activity), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    const mine = docOf(actorToken(actor));
    if (activity.id === rule.attacks) return void await swing(actor, docOf([...game.user.targets][0]), { n: rule.n });
    const barrier = barrierOf(mine), old = Number(flags(barrier).radius) || 10, center = tokenCenter(mine);
    if (!barrier || old >= rule.feet) return;
    await barrier.update({ name: barrier.name.replace(/\(\d+ ft\)/, `(${rule.feet} ft)`), [`flags.${ID}.radius`]: rule.feet, [`flags.${ID}.radiusBack`]: old });
    const far = (tk) => { const c = tokenCenter(tk); return Math.hypot(c.x - center.x, c.y - center.y); }, scene = mine.parent;
    const reached = [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.id !== mine.id && !tk.hidden && foes(tk, mine) && Number(tk.actor.system?.attributes?.hp?.value) > 0 && far(tk) > ftToPx(scene, old) + 1 && far(tk) <= ftToPx(scene, rule.feet) + 1);
    const attacks = activity.item.system.activities.get(rule.attacks), left = (Number(activity.item.system?.uses?.max) || 0) - (Number(activity.item.system?.uses?.spent) || 0);
    if (!reached.length || !attacks || left <= 0) return;
    const id = await askInk({ title: activity.item.name, width: 440, action: t("Opening.Attack"), icon: "fas fa-khanda", cancel: t("Opening.NotNow"),
      content: inkGroup(t("Opening.Reached"), reached.map((tk, i) => inkCard({ type: "radio", name: "creature", value: tk.id, label: tk.name, checked: !i })).join("")),
      check: () => ({ text: t("Opening.TwoFree", { n: rule.n, left }) }), read: (form) => [...form.querySelectorAll('input[name="creature"]')].find((x) => x.checked)?.value ?? null });
    if (!id) return;
    await aim([id]);
    await attacks.use({}, { configure: false }, {});
  });
  const shrink = async (actor) => { for (const e of live(actor, (f) => f.radiusBack > 0)) { const old = flags(e).radiusBack; await e.update({ name: e.name.replace(/\(\d+ ft\)/, `(${old} ft)`), [`flags.${ID}.radius`]: old, [`flags.${ID}.radiusBack`]: null }); } };
  Hooks.on("updateCombat", (combat, changes) => {
    if (!isActiveGM() || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    // «Until the end of your turn»: everybody whose turn it is not.
    for (const c of combat.combatants ?? []) if (c.actor && c.id !== combat.combatant?.id) shrink(c.actor).catch((err) => reportError("long reach", err));
  });

  /* ---- Living Straw Doll: «the creature affected by this feature must make the same saving throw as you do» ---- */
  const ASKED = new WeakMap(), SHARING = new Set();
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("straw doll", (config, _dialog, message) => { const actor = config?.subject; if (flags(actor).strawDollLink) ASKED.set(actor, saveActivity(config, message)?.uuid ?? null); }));
  onHook("dnd5e.rollSavingThrow", async (rolls, data) => {
    const actor = data?.subject, link = flags(actor).strawDollLink, dc = Number([rolls].flat()[0]?.options?.target);
    if (!link || !actor.isOwner || SHARING.has(actor.uuid) || !live(actor, (_f, e) => e.name === "Living Straw Doll").length) return;
    const activityUuid = ASKED.get(actor) ?? null;
    ASKED.delete(actor);
    await viaTech("dollSave", { actorUuid: actor.uuid, ability: data.ability, dc: Number.isFinite(dc) && dc > 0 ? dc : null, activityUuid });
  });
  GM_EXTRA.dollSave = async ({ actorUuid, ability, dc = null, activityUuid = null }) => {
    const actor = get(actorUuid), link = flags(actor).strawDollLink, target = get(link?.uuid);
    if (!target?.rollSavingThrow || !(ability in (CONFIG.DND5E?.abilities ?? { [ability]: 1 })) || SHARING.has(target.uuid) || Number(target.system?.attributes?.hp?.value) <= 0) return false;
    SHARING.add(target.uuid);
    try {
      const [roll] = [await target.rollSavingThrow({ ability, ...(dc ? { target: dc } : {}) }, { configure: false }, {})].flat(), activity = get(activityUuid);
      if (!roll || !dc || !activity?.effects) return !!roll;
      // «suffering any additional effects other than damage»: the quarter of the damage goes with the damage itself.
      const saved = roll.total >= dc, held = new Set([...target.effects].map((e) => e.name)), rows = activity.effects.filter((x) => !saved || x.onSave).map((x) => activity.item.effects?.get?.(x._id)).filter((e) => e && !held.has(e.name));
      if (rows.length) await target.createEmbeddedDocuments("ActiveEffect", rows.map((e) => { const { _id, ...rest } = e.toObject(); return d.fxData({ ...rest, transfer: false, disabled: false, origin: activity.item.uuid }); }));
      await chat(actor, `<p>${t(saved ? "Opening.DollSaves" : "Opening.DollFails", { name: esc(target.name) })}${rows.length ? ` ${esc(rows.map((e) => e.name).join(", "))}.` : ""}</p>`);
      return true;
    } finally { SHARING.delete(target.uuid); }
  };
  TECH_ACTIONS.add("dollSave");
  // «until the creature has been reduced to 0 hit points, you are dead»
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value") || Number(actor.system?.attributes?.hp?.value) > 0) return;
    for (const tk of canvas?.scene?.tokens ?? []) {
      const link = flags(tk.actor).strawDollLink;
      if (!link || (link.uuid !== actor.uuid && !(tk.actor.uuid === actor.uuid && actor.type !== "character"))) continue;
      for (const e of live(tk.actor, (_f, x) => x.name === "Living Straw Doll")) await e.delete();
      await tk.actor.unsetFlag(ID, "strawDollLink");
    }
  });

  /* ---- a Miracle on a technique that asks for a save ---- */
  const isTechnique = (activity) => activity?.type === "save" && !!flags(activity.item).technique;
  const sureOf = (actor, activity) => live(actor, (f) => f.sureSave && (!f.sureFor || f.sureFor === activity.uuid))[0] ?? null;
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("miracle", (config, _dialog, message) => {
    const activity = saveActivity(config, message);
    if (isTechnique(activity) && sureOf(actorOf(activity), activity) && !d.antiDomain(config.subject) && config.rolls?.[0]) (config.rolls[0].parts ??= []).push(`-99[${t("Domain.SureHitShort")}]`);
  }));
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!actor?.isOwner || !(isTechnique(activity) || activity?.type === "attack")) return;
    for (const e of live(actor, (f) => f.sureSave && f.sureFor && f.sureFor !== activity.uuid)) await e.delete();
    const effect = isTechnique(activity) ? sureOf(actor, activity) : null;
    // It is spent on this technique: everybody it asks for a save fails, and a later attack does not find it.
    if (effect && !flags(effect).sureFor) await effect.update({ [`flags.${ID}.sureFor`]: activity.uuid, [`flags.${ID}.nextD20`]: null });
  });
  return { offer, swing, bind, waiting, runners: RUNNERS, dodging: d.dodging };
}
