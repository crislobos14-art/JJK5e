/**
 * JJK5e — what follows a save or a d20 (3.47): Blackened Blood, Crippling Neurotoxin, the third die of Greater Foresight, the
 * stored die of Omniscient Reader's Viewpoint and the bare hands of Armored Missile Fist. jjk5e.js calls connectOutcomes once.
 *
 * On an item, flags.jjk5e:
 *   blackened     { effect, max }                              a CON save against the technique failed by 5 gives that effect
 *   neurotoxin    { ready, save, success, fail, badly }        `ready`: the activity that pays; `save`: [item, activityId] it replaces; lists of effect ids
 *   onSuccess     { [activityId]: { effect?, immune?, strain? } }  `strain`: the eyes of the user take that damage for each point over the DC. A success gives that effect, or seconds of immunity to the item's effects
 *   failAlso      { item, activity | [activities], effect, offered? }                 a failed save against that activity of another item also gives this effect
 *                 or { technique, effect, whileEffect? }                         the same for every save of that technique, only while that effect lasts
 *   omniscient    { store, swap }                              the activity that rolls the die, and the one that uses it
 * On an effect: wary true: advantage on the next save against the item it comes from.
 * On an actor: blackened { [casterId]: levels }, storedDie { target, name, die }, immuneTo { [caster_item]: world time }.
 */
import { originCardId, isCopy, turnStep } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
/** Which outcome of Crippling Neurotoxin a save earns. Pure. */
export const neuroTier = (total, dc) => (total >= dc ? "success" : dc - total >= 5 ? "badly" : "fail");
/** Whether another level is due: `kept` counts only while the creature still has that exhaustion. Pure. */
export const blackenedNext = (kept, exhaustion, max = 3) => { const n = Math.min(Math.max(0, Number(kept) || 0), Math.max(0, Number(exhaustion) || 0)); return n < max ? n + 1 : null; };
/** The total of a roll whose d20 is replaced. Pure. */
export const swappedTotal = (roll, die) => (Number.isFinite(Number(roll?.natural)) && roll?.natural !== null ? Number(roll.total) - Number(roll.natural) + die : null);
/** The damage of an unarmed strike with another die: its first term changes, what is added to it stays. Pure. */
export function fistFormula(formula, dice) {
  const [first, ...rest] = String(formula ?? "").split(/\s+\+\s+/);
  return [dice, ...(/^@mod$/.test(first.trim()) ? [first.trim()] : []), ...rest].join(" + ");
}

export function connectOutcomes(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, baseName, ceMod, characterLevel, liveWard, hasFeatureNamed, actorToken, originActor, originItem, docClass, seconds, midiActive, updateActivity } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const withFlag = (actor, key) => [...(actor?.items ?? [])].find((i) => flags(i)[key]) ?? null;
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };

  /* ---- every save against a technique, once ---- */
  const DONE = new Set();
  const blackenedFor = (activity) => { const item = withFlag(actorOf(activity), "blackened"); return item && flags(activity.item).technique === "Rot" && [...(activity.save?.ability ?? [])].includes("con") ? item : null; };
  const neuroFor = (activity) => { const actor = actorOf(activity), item = withFlag(actor, "neurotoxin"), save = flags(item).neurotoxin?.save; return save && baseName(activity.item) === save[0] && activity.id === save[1] && live(actor, (f) => f.neuroReady).length ? item : null; };
  const wants = (activity) => activity?.type === "save" && (blackenedFor(activity) || neuroFor(activity) || winFor(activity) || chainsFor(activity).length);
  const chainsFor = (activity) => [...(actorOf(activity)?.items ?? [])].filter((i) => {
    const r = flags(i).failAlso;
    if (r?.technique) return flags(activity.item).technique === r.technique && (!r.whileEffect || live(actorOf(activity), (_f, e) => e.name === r.whileEffect).length > 0);
    return r && [r.activity].flat().includes(activity.id) && r.item === baseName(activity.item);
  });
  const winFor = (activity) => (activity?.id ? flags(activity.item).onSuccess?.[activity.id] : null) ?? null;
  async function outcome({ activityUuid, targetUuid, total, dc: rolled = null, useKey }) {
    const activity = await fromUuid(activityUuid).catch(() => null), found = await fromUuid(targetUuid).catch(() => null), target = found?.actor ?? found, dc = Number(rolled ?? activity?.save?.dc?.value);
    if (!activity || target?.documentName !== "Actor" || !Number.isFinite(dc) || !Number.isFinite(Number(total))) return false;
    const key = `${useKey}|${target.uuid}`;
    if (DONE.has(key) || !wants(activity)) return false;
    DONE.add(key);
    if (DONE.size > 500) DONE.delete(DONE.values().next().value);
    const actor = actorOf(activity), black = blackenedFor(activity), neuro = neuroFor(activity);
    const give = (item, ids, extra = {}) => target.createEmbeddedDocuments("ActiveEffect", ids.map((id) => item.effects.get(id)).filter(Boolean).map((e) => { const { _id, ...data } = e.toObject(); return fxData({ ...data, transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), ...extra } } }); }));
    for (const linked of total < dc ? chainsFor(activity) : []) {
      const { effect, offered } = flags(linked).failAlso;
      if ((!offered || d.offered(actor, offered, target.uuid)) && !live(target, (_f, e) => e.name === linked.effects.get(effect)?.name && originItem(e)?.uuid === linked.uuid).length) await give(linked, [effect]);
    }
    const win = total >= dc ? winFor(activity) : null;
    if (win?.effect) await give(activity.item, [win.effect]);
    if (win?.strain && total > dc) await d.strain(actor, (total - dc) * win.strain);
    if (win?.immune) await immunize(target, activity.item, win.immune);
    if (black && dc - total >= 5) {
      const rule = flags(black).blackened, next = blackenedNext(flags(target).blackened?.[actor.id], target.system?.attributes?.exhaustion, rule.max);
      if (next) { await target.setFlag(ID, `blackened.${actor.id}`, next); await give(black, [rule.effect]); }
    }
    if (neuro) {
      const rule = flags(neuro).neurotoxin, tier = neuroTier(total, dc), weak = () => [...target.effects].filter((e) => e.name === `Poisoned (${rule.save[0]})` && originActor(e)?.uuid === actor.uuid).map((e) => e.id);
      await actor.deleteEmbeddedDocuments("ActiveEffect", live(actor, (f) => f.neuroReady).map((e) => e.id));
      const made = await give(neuro, rule[tier], { neuroAt: stamp() });
      if (weak().length) await target.deleteEmbeddedDocuments("ActiveEffect", weak());
      await chat(target, `<p><strong>${esc(neuro.name)}</strong>: ${esc(made.map((e) => e.name).join(", "))}</p>`);
    }
    return true;
  }
  GM_EXTRA.saveOutcome = async ({ actorUuid, activityUuid, targetUuid, total, useKey }) => {
    const activity = await fromUuid(activityUuid).catch(() => null);
    return actorOf(activity)?.uuid === actorUuid ? outcome({ activityUuid, targetUuid, total: Number(total), useKey: String(useKey) }) : false;
  };
  TECH_ACTIONS.add("saveOutcome");
  Hooks.on("midi-qol.postCheckSaves", quiet("save outcome", (workflow) => {
    const activity = workflow?.activity;
    if (!wants(activity) || !actorOf(activity)?.isOwner) return;
    const dc = Number(activity.save?.dc?.value), saved = new Set([...(workflow.saves?.documents ?? workflow.saves ?? [])].map((tk) => docOf(tk)?.uuid));
    for (const row of workflow.saveDisplayData ?? []) {
      const token = docOf(row?.target ?? row?.token), target = token?.actor, text = String(row?.rollTotal ?? row?.total ?? "");
      // Midi writes "∞" for a save that succeeds or fails without a number: it has no margin.
      const total = text === "∞" ? (saved.has(token?.uuid) ? dc : dc - 1) : text.trim() ? Number(text) : NaN;
      if (target && Number.isFinite(total)) viaTech("saveOutcome", { actorUuid: actorOf(activity).uuid, activityUuid: activity.uuid, targetUuid: target.uuid, total, useKey: `midi:${workflow.id ?? workflow.uuid ?? ""}:${workflow.itemCardUuid ?? ""}` });
    }
  }));
  Hooks.on("createChatMessage", (message) => {
    if (!isActiveGM() || message?.type !== "save" || midiActive()) return;
    const activityUuid = message.system?.activity?.uuid, roll = message.rolls?.[0], dc = Number(roll?.options?.target), actor = docClass("ChatMessage").getSpeakerActor?.(message.speaker);
    if (!activityUuid || !actor || !Number.isFinite(dc)) return;
    outcome({ activityUuid, targetUuid: actor.uuid, total: Number(roll.total), dc, useKey: `msg:${originCardId(message) ?? message.id}` }).catch((err) => reportError("save outcome", err));
  });

  /* ---- «Once a creature passes this saving throw, it becomes immune to this effect for 24 hours» ---- */
  const immuneKey = (item) => `${item?.actor?.id}_${item?.id}`, clock = () => Number(game.time?.worldTime) || 0;
  const immuneRule = (item) => Object.values(flags(item).onSuccess ?? {}).find((r) => r?.immune) ?? null;
  const immunize = (target, item, time) => target.setFlag(ID, `immuneTo.${immuneKey(item)}`, clock() + time);
  Hooks.on("preCreateActiveEffect", quiet("immunity", (effect) => {
    const target = effect?.parent, item = target?.documentName === "Actor" && effect.origin ? originItem(effect) : null;
    if (!immuneRule(item) || !(Number(flags(target).immuneTo?.[immuneKey(item)]) > clock())) return;
    ui.notifications.info(t("Outcome.Immune", { name: target.name, item: item.name }));
    return false;
  }));
  // The save repeated at the end of its turns counts too.
  onHook("dnd5e.rollSavingThrow", async (rolls, data) => {
    const target = data?.subject, roll = [rolls].flat()[0], dc = Number(roll?.options?.target);
    if (target?.documentName !== "Actor" || !target.isOwner || !Number.isFinite(dc) || roll.total < dc) return;
    for (const item of new Set(live(target, (_f, e) => !e.transfer && e.origin).map((e) => originItem(e)))) {
      const rule = immuneRule(item), activity = rule && item.system.activities.get(Object.keys(flags(item).onSuccess).find((id) => flags(item).onSuccess[id] === rule));
      if (activity && [...(activity.save?.ability ?? [])].includes(data.ability)) await immunize(target, item, rule.immune);
    }
  });
  /* ---- «advantage on the next save against this feature that happens within 1 minute» ---- */
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("wary", (config) => {
    const target = config?.subject, effect = live(target, (f) => f.wary)[0], item = effect && originItem(effect), activity = item?.system?.activities?.get?.(Object.keys(flags(item).onSuccess ?? {})[0]), dc = Number(config?.target ?? config?.rolls?.[0]?.options?.target);
    if (!activity || !target.isOwner || ![...(activity.save?.ability ?? [])].includes(config.ability) || (Number.isFinite(dc) && dc !== Number(activity.save.dc?.value))) return;
    config.advantage = true;
    target.deleteEmbeddedDocuments("ActiveEffect", [effect.id]).catch((err) => reportError("wary", err));
  }));

  /* ---- Crippling Neurotoxin: paid before the save, and stronger than the poison it replaces ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).neurotoxin?.ready !== activity.id || !actor?.isOwner || live(actor, (f) => f.neuroReady).length) return;
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: activity.item.name, img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: { turns: 1 }, flags: { [ID]: { neuroReady: true } } })]);
  });
  Hooks.on("preCreateActiveEffect", quiet("neurotoxin", (effect) => {
    const target = effect?.parent, from = target?.documentName === "Actor" && /^Poisoned \(/.test(effect.name) ? originActor(effect) : null, save = from && flags(withFlag(from, "neurotoxin")).neurotoxin?.save;
    if (save && effect.name === `Poisoned (${save[0]})` && live(target, (f, e) => f.neuroAt === stamp() && originActor(e)?.uuid === from.uuid).length) return false;
  }));

  /* ---- Greater Foresight: three dice too for the enemy that has disadvantage because of it ---- */
  Hooks.on("dnd5e.postAttackRollConfiguration", quiet("greater foresight", (rolls, config) => {
    const actor = actorOf(config?.subject), targets = [...(game.user?.targets ?? [])], target = targets.length === 1 ? targets[0].actor : null;
    if (!actor || !target || !hasFeatureNamed(target, "Greater Foresight") || !live(actor, (f, e) => f.versusOrigin === "disadvantage" && f.technique === "G Warstaff" && originActor(e)?.uuid === target.uuid).length) return;
    for (const roll of rolls ?? []) {
      const die = roll?.d20, i = die?.modifiers?.indexOf?.("dis") ?? -1;
      if (i < 0) continue;
      die.modifiers[i] = "dis2";
      roll.resetFormula?.();
    }
  }));

  /* ---- Omniscient Reader's Viewpoint ---- */
  const runsHere = (actor) => { const player = [...(game.users ?? [])].filter((u) => u.active && !u.isGM && actor?.testUserPermission?.(u, "OWNER")).sort((a, b) => a.id.localeCompare(b.id))[0]; return player ? player.id === game.user?.id : isActiveGM(); };
  const marked = (actor) => [...(actorToken(actor)?.parent?.tokens ?? docOf(actorToken(actor))?.parent?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.actor.uuid !== actor.uuid && !tk.hidden && seconds(tk.actor, actor) >= 6);
  const STORING = new Set();
  async function store(actor, item) {
    if (STORING.has(actor.uuid)) return false;
    STORING.add(actor.uuid);
    try {
      const list = marked(actor);
      if (!list.length) return refuse("Outcome.NoneMarked");
      const id = list.length === 1 ? list[0].id : await askInk({ title: item.name, width: 420, action: t("Outcome.Roll"), icon: "fas fa-dice-d20", cancel: t("Common.Cancel"), content: inkGroup(t("Outcome.Whose"), list.map((tk, i) => inkCard({ type: "radio", name: "creature", value: tk.id, label: tk.name, checked: !i })).join("")),
        check: () => ({ text: t("Outcome.Hint") }), read: (form) => [...form.querySelectorAll('input[name="creature"]')].find((x) => x.checked)?.value ?? null });
      const token = list.find((tk) => tk.id === id);
      if (!token) return false;
      const roll = await new Roll("1d20").evaluate();
      await actor.setFlag(ID, "storedDie", { target: token.actor.uuid, name: token.name, die: roll.total, at: stamp() });
      await chat(actor, `<p>${t("Outcome.Stored", { name: esc(token.name), die: roll.total })}</p>`, { rolls: [roll] });
      return true;
    } finally { STORING.delete(actor.uuid); }
  }
  Hooks.on("updateCombat", (combat, changes) => {
    const actor = combat?.combatant?.actor, item = combat?.started && ("turn" in (changes ?? {}) || "round" in (changes ?? {})) && turnStep(combat).forward ? withFlag(actor, "omniscient") : null;
    if (!item || !runsHere(actor)) return;
    // «At the beginning of your turn, you lose any unused rolls.»
    (async () => { if (flags(actor).storedDie) await actor.unsetFlag(ID, "storedDie"); if (marked(actor).length) await store(actor, item); })().catch((err) => reportError("omniscient", err));
  });
  const lastOf = (uuid) => { const target = fromUuidSync(uuid); return Object.values(flags(target?.actor ?? target).lastRolls ?? {}).filter((r) => ["attack", "save"].includes(r?.type) && Date.now() - r.at < 180000 && swappedTotal(r, 1) !== null).sort((a, b) => b.at - a.at)[0] ?? null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).omniscient, held = flags(actor).storedDie;
    if (!rule) return;
    if (activity.id === rule.store && game.combat?.started && (game.combat.combatant?.actor?.uuid !== actor.uuid || held)) return refuse(held ? "Outcome.Held" : "Outcome.NotYourTurn");
    if (activity.id !== rule.swap) return;
    if (!held) return refuse("Outcome.NoDie");
    if (!lastOf(held.target)) return refuse("Outcome.NoRoll", { name: held.name });
  }, { priority: -91, label: "omniscient" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).omniscient, held = flags(actor).storedDie;
    if (!rule || !actor?.isOwner) return;
    if (activity.id === rule.store) return void await store(actor, activity.item);
    const roll = activity.id === rule.swap && held ? lastOf(held.target) : null;
    if (!roll) return;
    const total = swappedTotal(roll, held.die), whisper = [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id);
    await actor.unsetFlag(ID, "storedDie");
    await chat(actor, `<p>${t("Outcome.Swapped", { name: esc(held.name), kind: t(`Board.Kind.${roll.type}`), old: roll.total, die: held.die, total })}</p>`);
    if (await d.settle(activity.item, { ...roll, actor: held.target }, { total, natural: held.die })) return;
    const lines = d.outcomes({ ...roll, name: held.name }, total, held.die).map((o) => t(`Board.Outcome.${roll.type}.${o.ok ? "yes" : "no"}`, { name: esc(o.name) }));
    if (lines.length && whisper.length) await chat(actor, `<p>${lines.join(" ")}</p>`, { whisper });
  });

  /* ---- Armored Missile Fist: the unarmed strikes are Missile Fists ---- */
  const fists = (activity) => { const actor = actorOf(activity); return activity?.type === "attack" && activity.item?.type === "weapon" && activity.attack?.type?.classification === "unarmed" && live(actor, (f) => f.missileHands).length ? actor : null; };
  const modOf = (activity, actor) => Number(actor.system?.abilities?.[activity.ability]?.mod) || 0;
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = fists(activity);
    if (actor) updateActivity(actor, activity, { "range.value": "10", "range.units": "ft", "range.override": true });
  }, { priority: -20, label: "missile hands" });
  Hooks.on("dnd5e.preRollAttackV2", quiet("missile hands", (config) => {
    const activity = config?.subject, actor = fists(activity), more = actor ? ceMod(actor) - modOf(activity, actor) : 0;
    if (more > 0 && config.rolls?.[0]) (config.rolls[0].parts ??= []).push(String(more));
  }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("missile hands", (config) => {
    const activity = config?.subject, actor = fists(activity), roll = config?.rolls?.[0];
    if (!actor || !roll?.parts?.length) return;
    const level = characterLevel(actor), dice = `${1 + [6, 11, 18].filter((n) => level >= n).length}d8`, more = ceMod(actor) - modOf(activity, actor);
    roll.parts = [fistFormula(roll.parts[0], dice), ...roll.parts.slice(1), ...(more > 0 ? [String(more)] : [])];
    roll.options = { ...(roll.options ?? {}), type: "necrotic", types: ["necrotic"] };
  }));

  return { neuroFor, blackenedFor };
}
