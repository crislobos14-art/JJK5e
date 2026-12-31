/**
 * JJK5e — mechanics of innate techniques that the table used to resolve by hand (3.44). jjk5e.js calls connectAdvanced once
 * and hands over its helpers.
 *
 * Declared on an item, flags.jjk5e:
 *   domainPulse   { [activityId]: { who: "all" | "foes" | "choice" | "self", max?: formula } }  whom an "Initiative 20" activity reaches
 *   domainTurn    { when: "start" | "end", who: "hostile" | "spirit" | "others", save?: "cha", check?: "acr", effect?: id, absorb?: true, activity?: id }
 *   damageReaction.choose { max }   the reaction asks how much CE to spend: @choice in `dice`
 *   damageReaction.dice   [number of dice, faces]; damageReaction.level: the level it needs
 *   damageReaction.spirit "sacrifice" | "shield"   the reaction asks which stored cursed spirit takes part
 *   damageReaction.per, hpPer   with `choose`: what each CE absorbs, and the hit points that go with it
 *   damageReaction.whileStarts [names]   it needs an effect whose name begins like one of them
 *   damageReaction.free   true: it does not use the reaction; `melee`, `attack`, `lethal` (`halfFrom`: a level): the hits that call it
 *   damageReaction.soak   true: what it does not absorb stays as temporary hit points; `halves`, `stops`: types that it already weakens
 *   damageReaction.resists   true: its effect gives resistance to the types of that hit
 *   damageReaction.pool   true: the uses of the item are hit points that the damage empties
 * On an effect, flags.jjk5e: depletion (CE lost at the start of its bearer's turns by whoever fails).
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
import { changeDice } from "./jjk5e-rules.mjs";
export const TWENTY = 20;
/** Whether the turn order has just gone past initiative 20 (losing ties): the first turn at 20 or less of the round. Pure. */
export function passesTwenty(turns, turn) {
  const at = (i) => (Number.isFinite(turns[i]) ? turns[i] : -Infinity);
  return turn >= 0 && turn < turns.length && at(turn) <= TWENTY && (turn === 0 || at(turn - 1) > TWENTY);
}
/** Feet moved in a straight line, step after step: a turn of direction starts again. Pure. */
export function straightRun(run, from, to, feetPerPixel, key) {
  const dx = to.x - from.x, dy = to.y - from.y, long = Math.hypot(dx, dy);
  if (!long) return run;
  const dir = { x: dx / long, y: dy / long }, feet = Math.max(Math.abs(dx), Math.abs(dy)) * feetPerPixel;
  const same = run && run.key === key && run.dir.x * dir.x + run.dir.y * dir.y > 0.999;
  return { key, dir, feet: Math.round(((same ? run.feet : 0) + feet) * 100) / 100 };
}
/** "1d8 + 3" with two more dice: "3d8 + 3"; "(@prof)d6": "(@prof + 2)d6". Text without dice stays as it is. Pure. */
export const moreDice = (part, extra) => changeDice(part, (count, faces, mods) => (typeof count === "number" ? `${count + extra}d${faces}${mods}` : `(${/^\(/.test(count) ? count.slice(1, -1) : count} + ${extra})d${faces}${mods}`), true);
/** The properties of a weapon made of two (Construct); light and heavy exclude each other and `keep` decides. Pure. */
export function mixedProperties(a, b, keep = "heavy") {
  const out = new Set([...a, ...b]);
  if (out.has("lgt") && out.has("hvy")) out.delete(keep === "light" ? "hvy" : "lgt");
  return [...out];
}

export function connectAdvanced(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, hasFeatureNamed, liveWard, actorToken, tokenWithinFeet, tokenCenter, squareFeet, docClass, originActor, baseName,
    fxData, getDomain, domainOpen, insideDomain, ownDomainSource, domainActivities, canUseDomainActivity, initiativePulse, domainTargets, domainWard, isSpirit, ceMod, spendCE, poolOf, characterLevel, jjkRollData, spirits, midiActive } = d;
  const rollData = (actor) => ({ ...(actor?.getRollData?.() ?? {}), jjk: jjkRollData(actor) });
  const docOf = (token) => token?.document ?? token;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const flags = (doc) => doc?.flags?.[ID] ?? {};
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && test(flags(e), e) && liveWard(e));
  const ask = (title, content, callback, label = t("Common.OK")) => foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title }, position: { width: 420 }, rejectClose: false,
    content, ok: { label, callback: (_event, button) => callback(button.form) } });
  const turnKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : "free");
  const owners = (actor) => game.users.filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  /** One client acts for a creature: its connected player, or the active GM. */
  const decides = (actor) => {
    const player = [...(game.users ?? [])].filter((u) => u.active && !u.isGM && actor?.testUserPermission?.(u, "OWNER")).sort((a, b) => a.id.localeCompare(b.id))[0];
    return player ? player.id === game.user.id : isActiveGM();
  };
  const tokensHere = () => [...(canvas?.scene?.tokens ?? game.scenes?.active?.tokens ?? [])];
  const openDomains = () => [...new Map(tokensHere().map((tk) => [tk.actor?.uuid, tk.actor])).values()].filter((a) => a && getDomain(a)?.open && domainOpen(a));

  /* ---- initiative 20: a card for the owner of each open domain; its button aims and uses the activity ---- */
  const pulses = (actor) => domainActivities(actor).filter((a) => initiativePulse(a));
  const rowsFor = (actor, activity) => {
    const rule = flags(activity.item).domainPulse?.[activity.id] ?? { who: "choice" };
    if (rule.who === "self") return { rule, tokens: [] };
    const scene = game.scenes?.get?.(getDomain(actor)?.sceneId), side = Number(docOf(actorToken(actor))?.disposition);
    const tokens = domainTargets(actor, [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.actor.uuid !== actor.uuid && Number(tk.actor.system?.attributes?.hp?.value ?? 1) > 0));
    return { rule, tokens: rule.who === "foes" ? tokens.filter((tk) => Number(tk.disposition) !== side) : tokens, side };
  };
  const PASSED = new Set();
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const turns = [...(combat.turns ?? [])].map((c) => Number(c.initiative ?? NaN));
    if (!passesTwenty(turns, Number(combat.turn))) return;
    for (const actor of openDomains()) {
      const key = `${getDomain(actor).openingId}:${combat.id}:${combat.round}`, list = pulses(actor).filter((a) => canUseDomainActivity(actor, a));
      if (PASSED.has(key) || !list.length) continue;
      PASSED.add(key);
      // After a reload, or when another GM becomes the active one, the card of this round is already in the chat.
      if ([...(game.messages ?? [])].slice(-200).some((m) => flags(m).pulse?.key === key)) continue;
      const buttons = list.map((a) => `<button type="button" data-jjk5e-pulse="${esc(a.id)}"><i class="fas fa-dharmachakra"></i> ${esc(d.activityLabel(a))}</button>`).join("");
      await docClass("ChatMessage").create({ whisper: owners(actor), speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flags: { [ID]: { pulse: { actor: actor.uuid, key } } },
        content: `<div class="jjk5e-card"><p>${t("Adv.Pulse", { name: esc(getDomain(actor).name ?? actor.name) })}</p>${buttons}</div>` });
    }
  });
  /** The card is only good for its own opening of the domain, in its own round of its own combat. */
  const pulseLive = (actor, key) => {
    const [round, fight, ...opening] = String(key ?? "").split(":").reverse(), combat = game.combats?.get?.(fight) ?? (game.combat?.id === fight ? game.combat : null);
    return !!combat?.started && Number(combat.round) === Number(round) && opening.length === 1 && getDomain(actor)?.openingId === opening[0] && !!getDomain(actor)?.open;
  };
  const pulseSpent = (actor, key) => { const f = actor?.getFlag?.(ID, "pulseDone"); return (f?.key === key ? f.ids : (f?.past ?? []).find((row) => row.key === key)?.ids) ?? []; };
  /** The active GM decides who uses it: two clicks, or the GM and the player at once, get one use. "free" gives it back when the use did not happen. */
  const CLAIMS = new Map();
  GM_EXTRA.pulseClaim = async ({ actorUuid, key, id, free = false }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), claim = `${actorUuid}|${key}|${id}`;
    if (!actor || (free ? !CLAIMS.has(claim) : CLAIMS.has(claim) || !pulseLive(actor, key) || pulseSpent(actor, key).includes(id) || !pulses(actor).some((a) => a.id === id))) return false;
    if (free) CLAIMS.delete(claim); else CLAIMS.set(claim, true);
    const f = actor.getFlag(ID, "pulseDone"), rows = [...(f?.key ? [{ key: f.key, ids: f.ids ?? [] }] : []), ...(f?.past ?? [])], ids = pulseSpent(actor, key).filter((x) => x !== id);
    await actor.setFlag(ID, "pulseDone", { key, ids: free ? ids : [...ids, id], past: rows.filter((row) => row.key !== key).slice(0, 3) });
    return true;
  };
  TECH_ACTIONS.add("pulseClaim");
  const claimPulse = (payload) => (game.users?.activeGM ? viaTech("pulseClaim", payload) : GM_EXTRA.pulseClaim(payload));
  async function pulse(actor, id, key = null) {
    const activity = domainActivities(actor).find((a) => a.id === id);
    if (!activity || !canUseDomainActivity(actor, activity)) { ui.notifications.warn(t("Adv.PulseOver")); return false; }
    const { rule, tokens, side } = rowsFor(actor, activity);
    let aim = tokens;
    if (rule.who !== "self" && tokens.length) {
      // «Roll a 1d8. That number of creatures of your choice…»: the die is rolled where everyone sees it.
      const dice = /\dd\d/.test(String(rule.max ?? "")) ? await new Roll(String(rule.max)).evaluate() : null;
      await dice?.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flavor: esc(activity.item.name) });
      const max = dice ? Math.max(1, dice.total) : rule.max ? Math.max(1, Math.floor(Number(new Roll(String(rule.max), rollData(actor)).evaluateSync({ strict: false }).total) || 1)) : tokens.length;
      let left = max;
      const first = (tk) => rule.who !== "choice" || Number(tk.disposition) !== side;
      const picked = await ask(activity.item.name, `<p>${t("Adv.PulseChoose", { n: max })}</p>${tokens.map((tk) => `<label class="jjk-check"><input type="checkbox" name="who" value="${esc(tk.id)}" ${first(tk) && left-- > 0 ? "checked" : ""}> ${esc(tk.name)}</label>`).join("")}`,
        (form) => [...form.querySelectorAll('input[name="who"]:checked')].map((x) => x.value));
      if (!picked) return false;
      if (picked.length > max) { ui.notifications.warn(t("Adv.PulseChoose", { n: max })); return false; }
      aim = tokens.filter((tk) => picked.includes(tk.id));
    }
    if (rule.who !== "self") {
      if (!aim.length) { ui.notifications.info(t("Adv.PulseNobody")); return false; }
      await d.aim(aim.map((tk) => tk.id));
    }
    if (!key) return activity.use({}, { configure: false }, {});
    const claim = { actorUuid: actor.uuid, key, id };
    if (await claimPulse(claim) !== true) { ui.notifications.warn(t("Adv.PulseOver")); return false; }
    let used = null;
    try { used = await activity.use({}, { configure: false }, {}); }
    finally { if (!used) await claimPulse({ ...claim, free: true }); }
    return used ?? false;
  }
  /** Cards already drawn follow the combat, the domain and what somebody else has used. */
  const drawPulse = (button, actor) => { button.disabled = button.dataset.busy === "1" || !actor || !pulseLive(actor, button.dataset.pulseKey) || pulseSpent(actor, button.dataset.pulseKey).includes(button.dataset.jjk5ePulse); };
  const redrawPulses = () => {
    for (const button of globalThis.document?.querySelectorAll?.("[data-jjk5e-pulse][data-pulse-actor]") ?? []) { let actor = null; try { actor = fromUuidSync(button.dataset.pulseActor); } catch { /* the actor is gone */ } drawPulse(button, actor); }
  };
  Hooks.on("updateActor", quiet("domain pulse", (_actor, changes) => { if (changes?.flags?.[ID] && ("pulseDone" in changes.flags[ID] || "domainState" in changes.flags[ID] || "-=domainState" in changes.flags[ID])) redrawPulses(); }));
  Hooks.on("updateCombat", quiet("domain pulse", (_combat, changes) => { if ("round" in (changes ?? {})) redrawPulses(); }));
  Hooks.on("deleteCombat", quiet("domain pulse", redrawPulses));
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const data = flags(message).pulse;
    // Kept on the caster: the card belongs to the GM and its player could not write on it.
    let owner = null;
    try { owner = data ? fromUuidSync(data.actor) : null; } catch { /* the actor is gone */ }
    if (data) for (const button of html?.querySelectorAll?.("[data-jjk5e-pulse]") ?? []) {
      const id = button.dataset.jjk5ePulse;
      Object.assign(button.dataset, { pulseKey: data.key, pulseActor: data.actor });
      drawPulse(button, owner);
      button.addEventListener("click", async (event) => {
        event.preventDefault();
        if (button.disabled) return;
        button.disabled = true;
        button.dataset.busy = "1";
        let actor = null;
        try {
          actor = await fromUuid(data.actor).catch(() => null);
          if (actor?.isOwner && pulseLive(actor, data.key) && !pulseSpent(actor, data.key).includes(id)) await pulse(actor, id, data.key);
          else ui.notifications.warn(t("Adv.PulseOver"));
        } catch (err) { reportError("domain pulse", err); }
        finally { delete button.dataset.busy; drawPulse(button, actor); }
      });
    }
  });

  /* ---- a domain that asks something of whoever starts or ends a turn in it; Depletion Zone ---- */
  const once = (() => { const seen = new Set(); return (key) => !seen.has(key) && !!seen.add(key); })();
  /** A cursed energy save uses the better of Wisdom and Charisma, as the effects of the module do. */
  const ceSave = (actor) => ((Number(actor.system?.abilities?.cha?.save?.value) || 0) > (Number(actor.system?.abilities?.wis?.save?.value) || 0) ? "cha" : "wis");
  const total = (rolls) => Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
  async function domainTurn(token, when, stamp) {
    const victim = token?.actor;
    if (!victim || Number(victim.system?.attributes?.hp?.value) <= 0) return;
    for (const caster of openDomains()) {
      const state = getDomain(caster), item = [...caster.items].find((i) => i.uuid === state.domainItemUuid), rule = flags(item).domainTurn;
      if (!rule || rule.when !== when || caster.uuid === victim.uuid || !insideDomain(state, token) || domainWard(token) || !once(`${stamp}:${when}:${caster.uuid}:${victim.uuid}`)) continue;
      if (rule.who === "hostile" && Number(token.disposition) === Number(docOf(actorToken(caster))?.disposition)) continue;
      if (rule.who === "spirit" && (!isSpirit(victim) || flags(victim).cursedSpirit?.caster === caster.uuid)) continue;
      if (rule.activity) {
        // The whole activity falls on whoever ends the turn: Midi-QOL resolves it, or its card waits for the GM.
        await d.aim([token.id]);
        await item.system.activities.get(rule.activity)?.use({}, { configure: false }, {});
        continue;
      }
      const effect = rule.effect ? [...(item.effects ?? [])].find((e) => e.id === rule.effect) : null;
      if (effect && live(victim, (_f, e) => e.name === effect.name).length) continue;
      const dc = Number(jjkRollData(caster).cedc) || 10;
      const result = total(rule.check ? await victim.rollSkill({ skill: rule.check, target: dc }, { configure: false }, {}) : await victim.rollSavingThrow({ ability: rule.save, target: dc }, { configure: false }, {}));
      if (!Number.isFinite(result) || result >= dc) continue;
      if (effect) {
        const { _id, ...data } = effect.toObject();
        await victim.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
      }
      if (rule.absorb && await d.absorb(caster, token)) await chat(caster, `<p>${t("Adv.Absorbed", { name: esc(token.name) })}</p>`);
    }
  }
  async function depletion(token, stamp) {
    const caster = token?.actor, zone = live(caster, (f) => Number(f.depletion) > 0).at(-1);
    if (!zone || !once(`${stamp}:depletion:${caster.uuid}`)) return;
    const n = Number(flags(zone).depletion), dc = Number(jjkRollData(caster).cedc) || 10, lost = [];
    for (const other of tokensHere().filter((tk) => tk.actor && tk.actor.uuid !== caster.uuid && Number(tk.disposition) !== Number(token.disposition) && Number(tk.actor.system?.attributes?.hp?.value) > 0 && tokenWithinFeet(token, tk, 15))) {
      const have = poolOf(other.actor);
      if (!(have > 0)) continue;
      const result = total(await other.actor.rollSavingThrow({ ability: ceSave(other.actor), target: dc }, { configure: false }, {}));
      if (!Number.isFinite(result) || result >= dc) continue;
      const cost = Math.min(have, n);
      if (await spendCE(other.actor, cost, zone.name) !== false) lost.push(`${esc(other.name)} −${cost}`);
    }
    if (lost.length) await chat(caster, `<p><strong>${esc(zone.name)}</strong>: ${lost.join(", ")} ${t("Adv.CE")}</p>`);
  }
  // The number that was paid is fixed when the zone appears.
  Hooks.on("preCreateActiveEffect", quiet("depletion", (effect) => { if (flags(effect).depletion === true) effect.updateSource({ [`flags.${ID}.depletion`]: Math.max(1, d.steps(effect)) }); }));
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const tokenOf = (c) => c?.token ?? docOf(actorToken(c?.actor)), now = combat.combatant, step = turnStep(combat);
    if (!step.forward) return;
    const before = step.before ? tokenOf(step.before) : null, stamp = `${combat.id}:${combat.round}:${combat.turn}`;
    if (before?.actor) await domainTurn(before, "end", stamp);
    const mine = tokenOf(now);
    if (mine?.actor) { await domainTurn(mine, "start", stamp); await depletion(mine, stamp); }
  });

  /* ---- straight lines: Acceleration's momentum and Virtual Mass Decrease ---- */
  const PLACE = new Map(), RUN = new Map();
  const remember = (doc) => { if (doc?.uuid) PLACE.set(doc.uuid, tokenCenter(doc)); };
  Hooks.on("canvasReady", () => { PLACE.clear(); for (const tk of tokensHere()) remember(tk); });
  for (const hook of ["createToken", "deleteToken"]) Hooks.on(hook, (doc) => { if (hook === "createToken") remember(doc); else { PLACE.delete(doc.uuid); RUN.delete(doc.uuid); } });
  Hooks.on("preUpdateToken", (doc, changes) => { if ("x" in changes || "y" in changes) remember(doc); });
  Hooks.on("updateToken", quiet("straight line", (doc, changes, options) => {
    if (!("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const to = tokenCenter(doc), from = PLACE.get(doc.uuid), scale = (Number(squareFeet(doc.parent)) || 5) / (Number(doc.parent?.grid?.size) || 100);
    PLACE.set(doc.uuid, to);
    if (options?.jjk5eForcedMove || options?.teleport || options?.animate === false || !from) { RUN.delete(doc.uuid); return; }
    RUN.set(doc.uuid, straightRun(RUN.get(doc.uuid), from, to, scale, turnKey()));
  }));
  const straightFeet = (actor) => { const run = RUN.get(docOf(actorToken(actor))?.uuid); return run?.key === turnKey() ? run.feet : 0; };
  const MOMENTUM = "WfJX4LPskxoHdcxu";
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id !== MOMENTUM || straightFeet(actorOf(activity)) >= 10) return;
    ui.notifications.warn(t("Adv.NoRun"));
    return false;
  });
  const unarmed = (activity) => activity?.attack?.type?.classification === "unarmed" || /^(unarmed strike|golpe sin armas)$/i.test(baseName(activity?.item));
  Hooks.on("dnd5e.preRollDamageV2", quiet("advanced damage", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (!actor || !roll) return;
    if (activity.id === MOMENTUM) {
      const dice = Math.floor(straightFeet(actor) / 10);
      if (dice) { roll.parts = [`${dice}d6`]; RUN.delete(docOf(actorToken(actor))?.uuid); }
      return;
    }
    if (unarmed(activity)) {
      const bonus = live(actor, (f) => f.virtualMass === 2).length ? Math.floor(straightFeet(actor) / 5) : 0;
      if (bonus) (roll.parts ??= []).push(String(bonus));
    }
    // Threefold Affliction: «All of these items will deal two additional damage dice».
    if (flags(activity.item).constructed?.domain && ownDomainSource(actor, THREEFOLD)) roll.parts = (roll.parts ?? []).map((p, i) => (i ? p : moreDice(p, 2)));
    const gavel = gavelBonus(activity);
    if (gavel) (roll.parts ??= []).push(String(gavel));
  }));

  /* ---- Tool Versatility: the Gavel, never the Executioner's Sword ---- */
  const GAVEL = new Set(["opYdHRz0jtOq1m0z", "ucdauH38da5JjYYJ", "WIxxgdPXb65MOYzR"]);
  const gavelBonus = (activity) => {
    const actor = actorOf(activity);
    if (!(GAVEL.has(activity?.id) || activity?.type === "attack" && flags(activity.item).conjuredAs === "Judge’s Gavel") || !hasFeatureNamed(actor, "Tool Versatility")) return 0;
    const level = characterLevel(actor);
    return level >= 11 ? 3 : level >= 6 ? 2 : 1;
  };
  /* ---- Warstaff, Precognition: half the CE modifier more on criticals and on the fumbles of whoever attacks you ---- */
  const foresight = (bearer, other, kind) => live(bearer, (f, e) => f.versusOrigin === kind && f.technique === "G Warstaff" && originActor(e)?.uuid === other?.uuid).length > 0;
  Hooks.on("dnd5e.preRollAttackV2", quiet("advanced attack", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0], targets = [...(game.user?.targets ?? [])], target = targets.length === 1 ? targets[0].actor : null;
    if (!actor || !roll) return;
    const gavel = gavelBonus(activity);
    if (gavel) (roll.parts ??= []).push(String(gavel));
    if (!target) return;
    const half = (who) => (hasFeatureNamed(who, "Precognition") && [...who.items].some((i) => baseName(i) === "Precognition" && flags(i).technique === "G Warstaff") ? Math.floor(Math.max(0, ceMod(who)) / 2) : 0);
    const wide = foresight(target, actor, "grantsAdvantage") ? half(actor) : 0, fumble = foresight(actor, target, "disadvantage") ? half(target) : 0;
    if (wide) roll.options = { ...(roll.options ?? {}), criticalSuccess: (Number(roll.options?.criticalSuccess) || 20) - wide };
    if (fumble) roll.options = { ...(roll.options ?? {}), criticalFailure: (Number(roll.options?.criticalFailure) || 1) + fumble };
  }));

  /* ---- Construct: a weapon of the system, mixed with another if it is paid for ---- */
  const CONSTRUCT = "BYmBLfm5BYDJi6wX", THREEFOLD = "Domain Expansion: Threefold Affliction", FREE_MAKE = "h9fWj7MJ32BXysr3";
  const BUILDING = new Set();
  const weaponRows = () => Object.entries(CONFIG.DND5E?.weaponIds ?? {}).map(([id, uuid]) => [String(uuid).startsWith("Compendium.") ? uuid : `Compendium.${CONFIG.DND5E.sourcePacks?.ITEMS ?? "dnd5e.items"}.Item.${uuid}`, id])
    .map(([uuid, id]) => { let name = null; try { name = fromUuidSync(uuid)?.name; } catch { /* the pack is not there */ } return name ? { id, uuid, name } : null; }).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (![CONSTRUCT, FREE_MAKE].includes(activity?.id) || usage?.jjkConstruct || !actor?.isOwner) return;
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id), rows = weaponRows();
    // Without the weapons of the system the use goes on as before and the table makes the object.
    if (!original || !rows.length) return;
    if (BUILDING.has(original.uuid)) return false;
    BUILDING.add(original.uuid);
    (async () => {
      const options = (first) => (first ? `<option value="">${first}</option>` : "") + rows.map((r) => `<option value="${esc(r.id)}">${esc(r.name)}</option>`).join("");
      const pick = await ask(activity.item.name, `<label class="jjk-pick"><span>${t("Adv.Weapon")}</span><select name="base">${options(t("Adv.Object"))}</select></label>
        <label class="jjk-pick"><span>${t("Adv.Mix")}</span><select name="mix">${options(t("Adv.NoMix"))}</select></label>
        <label class="jjk-pick"><span>${t("Adv.Keep")}</span><select name="keep"><option value="heavy">${t("Adv.Heavy")}</option><option value="light">${t("Adv.Light")}</option></select></label>`,
      (form) => ({ base: form.elements.base.value, mix: form.elements.mix.value, keep: form.elements.keep.value }));
      if (!pick) return;
      const find = (id) => rows.find((r) => r.id === id) ?? null, base = find(pick.base), mix = base ? find(pick.mix) : null;
      const { workflow: _old, ...rest } = usage ?? {};
      const scaling = Math.max(Number(rest.scaling) || 0, mix && activity.id === CONSTRUCT ? 1 : 0);
      const done = await original.use({ ...rest, scaling, jjkConstruct: true }, { configure: !base }, {});
      if (!done || !base) return;
      const [source, other] = await Promise.all([base, mix].map((r) => (r ? fromUuid(r.uuid) : null)));
      if (!source) return;
      const { _id, ...data } = source.toObject(), domain = !!ownDomainSource(actor, THREEFOLD);
      if (other) {
        const o = other.toObject();
        data.name = `${data.name} + ${o.name}`;
        data.system.properties = mixedProperties(data.system.properties ?? [], o.system.properties ?? [], pick.keep);
        for (const key of ["value", "long", "reach"]) if (Number(o.system.range?.[key]) > (Number(data.system.range?.[key]) || 0)) data.system.range = { ...(data.system.range ?? {}), [key]: o.system.range[key] };
        if (o.system.damage?.versatile?.denomination && !data.system.damage?.versatile?.denomination) data.system.damage = { ...data.system.damage, versatile: o.system.damage.versatile };
      }
      data.system.quantity = 1;
      data.system.equipped = true;
      data.flags = { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), constructed: { domain, at: Number(game.time?.worldTime) || 0 } } };
      await actor.createEmbeddedDocuments("Item", [data]);
      await chat(actor, `<p>${t(domain ? "Adv.MadeDomain" : "Adv.Made", { name: esc(data.name) })}</p>`);
    })().catch((err) => reportError("construct", err)).finally(() => BUILDING.delete(original.uuid));
    return false;
  }, { priority: -60, label: "construct" });
  /** «These weapons will only last until the end of the domain.» */
  onHook("updateActor", async (actor, changes) => {
    if (!decides(actor) || !foundry.utils.hasProperty(changes ?? {}, `flags.${ID}`) || ownDomainSource(actor, THREEFOLD)) return;
    const ids = [...(actor.items ?? [])].filter((i) => flags(i).constructed?.domain).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  });
  /** «Attacks made with them cannot miss.» */
  const cannotMiss = (actor, activity) => !!flags(activity?.item).constructed?.domain && !!ownDomainSource(actor, THREEFOLD);

  /* ---- Cursed Eyes of Fate: what the caster reads in the thread ---- */
  const EYES = "WVjxC1vFewIJD6uf";
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), token = [...(game.user?.targets ?? [])][0], target = token?.actor;
    if (activity?.id !== EYES || !actor?.isOwner || !target) return;
    const sys = target.system ?? {}, abilities = Object.entries(CONFIG.DND5E?.abilities ?? {}).map(([k, v]) => [`abl.${k}`, v.label ?? k]);
    const rows = [["traits", t("Adv.Eyes.traits")], ["level", t("Adv.Eyes.level")], ["hp", t("Adv.Eyes.hp")], ["ac", t("Adv.Eyes.ac")], ...abilities, ["emotions", t("Adv.Eyes.emotions")], ["threads", t("Adv.Eyes.threads")]];
    const what = await ask(activity.item.name, `<label class="jjk-pick"><span>${t("Adv.Eyes.Learn")}</span><select name="what">${rows.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join("")}</select></label>`, (form) => form.elements.what.value);
    if (!what) return;
    const label = rows.find(([k]) => k === what)?.[1] ?? what, list = (key) => [...(sys.traits?.[key]?.value ?? [])].map((x) => game.i18n?.localize?.(CONFIG.DND5E?.damageTypes?.[x]?.label ?? x) ?? x).join(", ") || "—";
    const value = what === "traits" ? `${t("Adv.Eyes.dr")}: ${list("dr")} · ${t("Adv.Eyes.di")}: ${list("di")} · ${t("Adv.Eyes.dv")}: ${list("dv")}` : what === "level" ? String(sys.details?.level || sys.details?.cr || "—")
      : what === "hp" ? String(sys.attributes?.hp?.value ?? "—") : what === "ac" ? String(sys.attributes?.ac?.value ?? "—") : what.startsWith("abl.") ? String(sys.abilities?.[what.slice(4)]?.mod ?? "—") : t("Adv.Eyes.GM");
    await docClass("ChatMessage").create({ whisper: [...new Set([game.user.id, ...game.users.filter((u) => u.isGM).map((u) => u.id)])], speaker: docClass("ChatMessage").getSpeaker?.({ actor }),
      content: `<div class="jjk5e-card"><p><strong>${esc(token.name)}</strong> — ${esc(label)}: ${esc(value)}</p></div>` });
  });

  /* ---- reactions to damage that ask something first ---- */
  async function prepareReaction(actor, item, rule, lost) {
    const title = rule.label ?? item.name;
    const count = (formula) => Math.max(0, Math.floor(Number(new Roll(String(formula), rollData(actor)).evaluateSync({ strict: false }).total) || 0));
    // `dice: [formula, faces]`: how many dice are rolled depends on the level or on the CE.
    const dice = (n) => (rule.dice ? `${count(String(rule.dice[0]).replaceAll("@choice", String(n)))}d${rule.dice[1]}` : rule.formula);
    if (rule.choose) {
      const top = Math.max(1, count(rule.choose.max)), max = Math.min(top, poolOf(actor));
      if (!(max > 0)) { ui.notifications.warn(t("Notify.NotEnoughCE", { value: poolOf(actor), cost: 1 })); return null; }
      const n = await ask(title, `<label>${t("CE.Amount")} <input type="number" name="n" min="1" max="${max}" step="1" value="${max}"></label>`, (form) => Number(form.elements.n.value));
      if (!(Number.isInteger(n) && n > 0 && n <= max)) return null;
      // `hpPer`: that many hit points go with each CE.
      return { cost: n, formula: rule.per ? String(rule.per * n) : dice(n), ...(rule.hpPer ? { after: () => actor.update({ "system.attributes.hp.value": Math.max(0, (Number(actor.system.attributes.hp.value) || 0) - rule.hpPer * n) }, { jjk5eReaction: true }) } : {}) };
    }
    if (rule.spirit) {
      const rows = spirits(actor).filter((r) => r.ready && !r.deployed && r.hp > 0 && (rule.spirit === "shield" ? r.cr <= 5 : r.cr >= 1 && r.cr <= poolOf(actor)));
      if (!rows.length) { ui.notifications.warn(t("Adv.NoSpirit")); return null; }
      const id = await ask(title, `<label class="jjk-pick"><span>${t("Adv.Spirit")}</span><select name="id">${rows.map((r) => `<option value="${esc(r.id)}">${esc(r.name)} (CR ${r.cr}, ${r.hp})</option>`).join("")}</select></label>`, (form) => form.elements.id.value);
      const row = rows.find((r) => r.id === id);
      if (!row) return null;
      if (rule.spirit === "sacrifice") return { cost: Math.floor(row.cr), formula: `${Math.floor(row.cr)}d20`, after: () => viaTech("releaseSpirits", { actorUuid: actor.uuid, ids: [row.id] }) };
      return { formula: String(Math.min(lost, row.hp)), after: (back) => viaTech("shieldSpirit", { actorUuid: actor.uuid, id: row.id, amount: back, sceneId: canvas?.scene?.id }) };
    }
    if (rule.pool) {
      const left = d.usesLeft(item);
      return { formula: String(Math.min(lost, left)), after: async (back) => {
        await item.update({ "system.uses.spent": (Number(item.system.uses?.spent) || 0) + back });
        if (back < left) return;
        const ids = [...actor.effects].filter((e) => e.name === rule.whileEffect).map((e) => e.id);
        if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
        await chat(actor, `<p>${t("Adv.Broken", { name: esc(rule.whileEffect) })}</p>`);
      } };
    }
    return rule.dice ? { formula: dice(1) } : {};
  }
  const reactionReady = (actor, item, rule) => !(rule.level && characterLevel(actor) < rule.level) && !(rule.whileEffect && !live(actor, (_f, e) => e.name === rule.whileEffect).length)
    && !(rule.whileStarts && !live(actor, (_f, e) => rule.whileStarts.some((n) => e.name?.startsWith(n))).length)
    && !(rule.pool && !(d.usesLeft(item) > 0)) && !(rule.spirit && !spirits(actor).some((r) => r.ready && !r.deployed && r.hp > 0));
  GM_EXTRA.shieldSpirit = async ({ actorUuid, id, amount, sceneId }) => {
    const copy = game.actors.get(id), n = Math.floor(Number(amount));
    if (flags(copy).cursedSpirit?.caster !== actorUuid || !(n >= 0)) return false;
    const hp = Number(copy.system.attributes.hp.value) - n;
    await copy.update({ "system.attributes.hp.value": Math.max(0, hp) });
    return hp > 0 ? GM_EXTRA.deploySpirit({ actorUuid, id, sceneId }) : true;
  };
  TECH_ACTIONS.add("shieldSpirit");

  /* ---- Highlighted Panels: half on a failure and nothing on a success against whom you see 2 seconds ahead ---- */
  const seesAhead = (saver, source) => hasFeatureNamed(saver, "Highlighted Panels") && !!source && source.uuid !== saver.uuid && d.seconds(source, saver) >= 2;
  Hooks.on("midi-qol.postCheckSaves", quiet("highlighted panels", (workflow) => {
    if (!workflow?.superSavers?.add || !workflow.activity?.save) return;
    for (const token of [...(workflow.saves?.documents ?? workflow.saves ?? []), ...(workflow.failedSaves?.documents ?? workflow.failedSaves ?? [])]) if (seesAhead(docOf(token)?.actor, workflow.actor)) workflow.superSavers.add(docOf(token));
    // Assigning the set is what makes Midi-QOL store it.
    workflow.superSavers = new Set(workflow.superSavers.documents ?? workflow.superSavers);
  }));

  /* ---- Bloodbath: «your blood manipulation techniques can use hit points from other creatures within the domain» ---- */
  const DONORS = { BloodbathDonor01: ["Blood Manipulation", "Domain Expansion: Bloodbath"], RotBloodDonor001: ["Rot", "Domain Expansion: Mind Palace of Corrupted Ego"] }, HP = "system.attributes.hp.value";
  // Mind Palace of Corrupted Ego: «your Rot Techniques use hit points from other creatures within your domain».
  const donorOf = (actor, technique) => {
    const uuid = actor?.getFlag?.(ID, "bloodDonor"), token = uuid && tokensHere().find((tk) => tk.uuid === uuid);
    return token?.actor && Object.values(DONORS).some(([name, domain]) => (!technique || name === technique) && ownDomainSource(actor, domain)) && insideDomain(getDomain(actor), token) && !domainWard(token) && Number(token.actor.system?.attributes?.hp?.value) > 0 ? token : null;
  };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), token = docOf([...(game.user?.targets ?? [])][0]);
    if (!DONORS[activity?.id] || !actor?.isOwner) return;
    if (!token || token.actor?.uuid === actor.uuid) { await actor.unsetFlag(ID, "bloodDonor"); return ui.notifications.info(t("Adv.OwnBlood")); }
    await actor.setFlag(ID, "bloodDonor", token.uuid);
    ui.notifications[donorOf(actor) ? "info" : "warn"](t(donorOf(actor) ? "Adv.Donor" : "Adv.NoDonor", { name: token.name }));
  });
  Hooks.on("dnd5e.activityConsumption", quiet("bloodbath", (activity, _usage, _message, updates) => {
    const actor = actorOf(activity), update = updates?.actor, technique = flags(activity?.item).technique;
    if (!Object.values(DONORS).some(([name]) => name === technique) || !update) return;
    const token = donorOf(actor, technique), flat = HP in update, now = Number(actor.system?.attributes?.hp?.value), next = Number(flat ? update[HP] : foundry.utils.getProperty(update, HP)), cost = now - next;
    if (!token || !(cost > 0)) return;
    if (flat) update[HP] = now; else foundry.utils.setProperty(update, HP, now);
    viaTech("takeBlood", { actorUuid: actor.uuid, tokenUuid: token.uuid, amount: cost })?.catch?.((err) => reportError("bloodbath", err));
  }));
  GM_EXTRA.takeBlood = async ({ actorUuid, tokenUuid, amount }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), token = donorOf(actor), n = Math.floor(Number(amount));
    if (!token || token.uuid !== tokenUuid || !(n > 0) || n > 100) return false;
    await token.actor.applyDamage([{ value: n, type: "none", properties: new Set() }], { ignore: true, jjk5eReaction: true });
    await chat(actor, `<p>${t("Adv.Blood", { name: esc(token.name), n })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("takeBlood");

  /* ---- Perfect Gravity and Zero Virtual Mass ---- */
  const ZERO_MASS = "ZeroVirtualMass1";
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id !== ZERO_MASS || live(actorOf(activity), (f) => f.virtualMass === 2 && Number(f.massDecrease) > 10).length) return;
    ui.notifications.warn(t("Adv.ZeroMass"));
    return false;
  });
  Hooks.on("preCreateActiveEffect", quiet("advanced effect", (effect) => {
    const f = flags(effect), actor = effect.parent;
    if (actor?.documentName !== "Actor") return;
    const add = (rows) => { const { changes, system } = fxData({ changes: [...d.changesOf(effect), ...rows.map((c) => ({ priority: 20, ...c }))] }); effect.updateSource(system ? { "system.changes": system.changes } : { changes }); };
    // «While a creature is restrained they now automatically fail Dexterity saving throws.»
    if (f.fromLevel && characterLevel(originActor(effect) ?? {}) >= f.fromLevel.level) add(f.fromLevel.changes);
    // «Temporarily takes away half of your maximum hit points.»
    if (f.zeroMass) add([{ key: "system.attributes.hp.tempmax", mode: 2, value: String(-Math.floor((Number(actor.system?.attributes?.hp?.max) || 0) / 2)) }]);
  }));

  /* ---- Projection: the spot chosen when a turn ends is where the next one must end ---- */
  const FRAME_MISSED = "8gqcwIND428qXGci";
  const projecting = (actor) => live(actor, (f) => f.projection).length > 0;
  async function frame(token, stamp) {
    const actor = token?.actor;
    if (!actor || !decides(actor) || !once(`${stamp}:frame:${actor.uuid}`)) return;
    const size = Number(token.parent?.grid?.size) || 100, feet = Number(squareFeet(token.parent)) || 5, plan = actor.getFlag(ID, "frame");
    if (!projecting(actor)) { if (plan) await actor.unsetFlag(ID, "frame"); return; }
    if (plan && plan.scene === token.parent?.id && Math.max(Math.abs(plan.x - token.x), Math.abs(plan.y - token.y)) > size / 2) {
      const item = [...actor.items].find((i) => i.effects?.get?.(FRAME_MISSED)), effect = item?.effects.get(FRAME_MISSED);
      if (effect) {
        const { _id, ...data } = effect.toObject();
        await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
        await chat(actor, `<p>${t("Adv.FrameMissed", { name: esc(actor.name) })}</p>`);
      }
    }
    const spot = await ask(t("Adv.Frame"), `<p>${t("Adv.FrameHint")}</p><label>${t("Adv.Right")} <input type="number" name="x" step="1" value="0"></label><label>${t("Adv.Down")} <input type="number" name="y" step="1" value="0"></label>`,
      (form) => ({ x: Number(form.elements.x.value), y: Number(form.elements.y.value) }));
    if (!spot || ![spot.x, spot.y].every(Number.isInteger)) { if (plan) await actor.unsetFlag(ID, "frame"); return; }
    await actor.setFlag(ID, "frame", { scene: token.parent?.id, x: token.x + spot.x * size, y: token.y + spot.y * size });
    await chat(actor, `<p>${t("Adv.FrameSet", { name: esc(actor.name), n: Math.max(Math.abs(spot.x), Math.abs(spot.y)) * feet })}</p>`);
  }
  onHook("updateCombat", (combat, changes) => {
    if (!combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat), before = step.forward && step.before ? step.before.token ?? docOf(actorToken(step.before.actor)) : null;
    // Not awaited: the window waits for its player and the combat goes on.
    if (before?.actor) frame(before, `${combat.id}:${combat.round}:${combat.turn}`).catch((err) => reportError("projection frame", err));
  });

  return { weaponRows, pulse, straightFeet, cannotMiss, prepareReaction, reactionReady, seesAhead, midi: midiActive };
}
