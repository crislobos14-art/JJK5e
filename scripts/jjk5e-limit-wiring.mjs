/**
 * JJK5e — connects the limits and choices of jjk5e-limit-rules.mjs to Foundry (3.30). jjk5e.js calls connectLimits once and
 * hands over its helpers; it keeps the returned object to ask, before a use, whether a limit is spent.
 */
import { turnStep } from "./jjk5e-base.mjs";
import { limitSpent, limitAdd, limitKeys, extraReactionRule, extraReactionsOf, toolGuard, TOOL_SIZES, THROW_CHOICE, throwType, durableHitDie, piercerDie, fateSave, compassStep } from "./jjk5e-limit-rules.mjs";
import { turnDelta, undoTurn, limitUndo, trackerUndo, operationAdd, operationOf } from "./jjk5e-operations.mjs";

export function connectLimits(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, onHook, reportError, isActiveGM, midiActive, viaTech, GM_EXTRA, TECH_ACTIONS, hasFeatureNamed, liveWard, actorToken, squareFeet,
    fxData, originActor, originItem, reactionCycle, updateOutputActivity, promptField, actionTurn, remainingAction, bonusLeft, lastAttack, latestCEUndo, reactionSpent, clearReaction, ceMod = () => 0, spendCE, poolValueOf = () => 0 } = d;
  const poolKey = (rule) => (rule.pool ?? rule.feature).replaceAll(" ", "");
  const docOf = (token) => token?.document ?? token;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const originalOf = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id)?.system?.activities?.get?.(activity.id) ?? activity;
  const targets = () => [...(game.user?.targets ?? [])].map((tk) => docOf(tk)).filter((tk) => tk?.actor);
  const dialog = (title, content, buttons) => foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title }, rejectClose: false, content, buttons });
  /** Ask first and use the activity again with the answer: neither dnd5e nor Midi waits inside its own hooks. */
  const again = (activity, usage, message, extra) => { const { workflow: _old, ...rest } = usage ?? {}; return originalOf(activity).use({ ...rest, ...extra }, { configure: false }, message ?? {}); };
  const early = (fn, label) => {
    onHook("dnd5e.preUseActivity", (activity, usage) => fn(activity, usage), { priority: -90, label });
    // Midi classifies the action from its own copy before dnd5e's hook.
    Hooks.once("ready", () => { if (midiActive()) Hooks.on("midi-qol.preTargeting", ({ activity, config } = {}) => fn(activity, config)); });
  };

  /* ---- once per turn, once per round ---- */
  const LOCAL = new Map(), TAKEN = new WeakMap(), COUNTED = new Set();
  const now = (actor) => (game.combat?.started ? { turn: `${game.combat.id}:${game.combat.round}:${game.combat.turn}`, round: `${game.combat.id}:r${reactionCycle(actor) ?? game.combat.round}` } : null);
  const ledger = (actor) => {
    // This client may be ahead of its own save, and another owner ahead of this client: the current turn wins.
    const out = { ...(LOCAL.get(actor.uuid) ?? {}) }, at = now(actor), live = (row) => !!row && (row.at === at?.turn || row.at === at?.round);
    for (const { key, ...row } of actor.getFlag?.(ID, "useLimits") ?? []) if (!live(out[key]) || (live(row) && row.n > out[key].n)) out[key] = row;
    return out;
  };
  const save = (actor, used) => {
    LOCAL.set(actor.uuid, used);
    return actor.setFlag(ID, "useLimits", Object.entries(used).map(([key, row]) => ({ key, ...row }))).catch((err) => reportError("limits", err));
  };
  const uuids = () => targets().map((tk) => tk.actor.uuid);
  const spent = (actor, activity) => (actor && activity?.item && setting("useLimits") ? limitSpent(activity.id, activity.item.id, ledger(actor), now(actor), uuids(), d.levelOf(actor)) : []);
  const count = (actor, activityId, itemId) => { const next = limitAdd(activityId, itemId, ledger(actor), now(actor), uuids()); return next && save(actor, next); };
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), over = spent(actor, activity);
    if (!over.length) return;
    const names = targets().filter((tk) => over.includes(tk.actor.uuid)).map((tk) => tk.name);
    ui.notifications.warn(names.length ? t("Limit.SpentOn", { item: activity.item.name, names: names.join(", ") }) : t("Limit.Spent", { item: activity.item.name }));
    return false;
  }, { priority: -80, label: "use limits" });
  onHook("dnd5e.postUseActivity", (activity, usage, results) => {
    const actor = actorOf(activity), id = results?.message?.id;
    if (!actor?.isOwner || !activity.item || (id && COUNTED.has(id))) return;
    if (id) { COUNTED.add(id); if (COUNTED.size > 200) COUNTED.delete(COUNTED.values().next().value); }
    const at = now(actor), next = setting("useLimits") ? limitAdd(activity.id, activity.item.id, ledger(actor), at, uuids()) : null;
    if (!next) return;
    if (usage) TAKEN.set(usage, limitKeys(activity.id, activity.item.id, uuids()).map((key) => ({ key, at: next[key].at })));
    save(actor, next);
  }, { priority: 90, label: "count limited uses" });

  /** Another owner's client used this actor: what it spent this turn counts here too. */
  Hooks.on("updateActor", (actor, changes, _options, userId) => {
    if (userId === game.user?.id || !foundry.utils.getProperty(changes ?? {}, "flags.jjk5e.turnState") || !game.combat?.started) return;
    const state = actionTurn(actor), stored = actor.getFlag(ID, "turnState");
    if (state?.key && stored?.key === state.key) Object.assign(state, stored);
  });

  /* ---- one use at a time: a double click pays once ---- */
  const PENDING = new Map(), PENDING_MS = 3000;
  const pending = (actor) => (PENDING.get(actor?.uuid) ?? []).filter((row) => Date.now() - row.since < PENDING_MS);
  const timed = (activity) => ["action", "bonus"].includes(activity.activation?.type);
  /** Runs last, once the cost is known and before it is written. A use whose result never arrives stops counting after 3 seconds. */
  Hooks.once("ready", () => Hooks.on("dnd5e.activityConsumption", (activity, usage, message) => {
    const actor = actorOf(activity);
    if (!actor || !activity.item?.flags?.[ID] || !usage || message?.message) return;
    // The limit may have been spent while the dialog was open.
    if (spent(actor, activity).length) { ui.notifications.warn(t("Limit.Spent", { item: activity.item.name })); return false; }
    const rows = pending(actor).filter((row) => row.usage !== usage), same = `${activity.item.id}.${activity.id}`;
    const state = game.combat?.started ? actionTurn(actor) : null, type = timed(activity) && activity.type !== "attack" && state ? activity.activation.type : null;
    // Another action of this actor has been paid and is not on its turn yet: only a second whole action may start.
    const busy = type && rows.some((row) => row.type === type) && !(type === "action" ? remainingAction(actor, { ...state, action: true, actionsSpent: (state.actionsSpent || 0) + 1 })
      : bonusLeft(actor, { ...state, bonus: true, bonusesSpent: (state.bonusesSpent || 0) + 1 }));
    if (rows.some((row) => row.same === same) || busy) { ui.notifications.warn(t("Limit.Busy", { item: activity.item.name })); return false; }
    PENDING.set(actor.uuid, [...rows, { usage, same, type, since: Date.now() }]);
  }));
  onHook("dnd5e.postUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rows = pending(actor).filter((row) => row.usage !== usage);
    if (rows.length) PENDING.set(actor.uuid, rows); else PENDING.delete(actor?.uuid);
  }, { priority: 95, label: "end of a use" });

  /* ---- one record per use: undoing it returns exactly what it took ---- */
  /** Called once a use is paid and counted. `before` is the turn's state just before jjk5e.js recorded the action. */
  async function journal(activity, usage, results, before) {
    const actor = actorOf(activity);
    if (!actor?.isOwner || !game.combat?.started) return;
    const state = actionTurn(actor), acted = turnDelta(before?.turn, state), changes = {};
    const reaction = !before?.reaction && reactionSpent(actor, { ordinary: true, recheck: true });
    if (acted) changes["flags.jjk5e.turnState"] = { ...state };
    const last = Number(activity.item?.flags?.[ID]?.ceCosts?.[activity.id]) > 0 || Number(usage?.scaling) > 0 ? latestCEUndo(actor) : null;
    // The change of cursed energy belongs to this use only when it is recent and no other use claimed it.
    const ce = last?.id && Date.now() - Number(last.at) < 60000 && !operationOf(actor.getFlag(ID, "operations"), last.id) ? last.id : null, card = results?.message?.id;
    // A use without cost is kept by its card: undoing it whole gives back its action, its limits and its counters.
    const taken = acted || reaction || TAKEN.get(usage)?.length || usage?.jjkExtraKey || usage?.jjkTrackerOps?.length, key = ce ?? (card && taken ? `card:${card}` : null);
    if (key) changes["flags.jjk5e.operations"] = operationAdd(actor.getFlag(ID, "operations"), { ce: key, item: activity.item.id, activity: activity.id, message: card ?? null, at: Date.now(),
      limits: TAKEN.get(usage) ?? [], extra: usage?.jjkExtraKey ?? null, trackers: usage?.jjkTrackerOps ?? [], acted, reaction });
    if (Object.keys(changes).length) await actor.update(changes);
  }
  async function undo(actor, ceId) {
    const op = actor?.isOwner ? operationOf(actor.getFlag(ID, "operations"), ceId) : null;
    if (!op) return;
    const back = [], changes = { "flags.jjk5e.operations": (actor.getFlag(ID, "operations") ?? []).filter((o) => o.ce !== ceId) };
    if (op.limits.length) { const used = limitUndo(ledger(actor), op.limits); LOCAL.set(actor.uuid, used); changes["flags.jjk5e.useLimits"] = Object.entries(used).map(([key, row]) => ({ key, ...row })); back.push(t("Undo.Limit")); }
    if (op.extra) { const { at, ...used } = extraUsed(actor); if (at === op.extra.at && used[op.extra.key] > 0) { changes["flags.jjk5e.extraReactions"] = { at, used: { ...used, [op.extra.key]: used[op.extra.key] - 1 } }; back.push(t("Undo.Reaction")); } }
    const state = actionTurn(actor), turn = undoTurn(state, op.acted);
    if (turn) {
      const had = { action: state.action, bonus: state.bonus };
      for (const k of Object.keys(state)) if (!(k in turn)) delete state[k];
      Object.assign(state, turn);
      changes["flags.jjk5e.turnState"] = { ...turn };
      if (had.action && !turn.action) { back.push(t("Undo.Action")); await globalThis.MidiQOL?.removeActionUsed?.(actor); }
      if (had.bonus && !turn.bonus) { back.push(t("Undo.Bonus")); await globalThis.MidiQOL?.removeBonusActionUsed?.(actor); }
    }
    await actor.update(changes);
    if (op.reaction && now(actor)) { await clearReaction(actor); back.push(t("Undo.Reaction")); }
    const trackers = game.modules.get(ID)?.api?.trackers;
    for (const row of op.trackers) if (await trackers?.restore?.(actor, row.id, (value) => trackerUndo(value, row))) back.push(t("Undo.Counter"));
    if (back.length) ui.notifications.info(t("Undo.Returned", { what: [...new Set(back)].join(", ") }));
  }
  /** `jobs` collects the work, for whoever has to wait for it. */
  Hooks.on("jjk5e.ceUndone", (actor, ceId, jobs) => { const job = undo(actor, ceId).catch((err) => reportError("undo", err)); jobs?.push?.(job); });

  /* ---- reactions for one feature only: they go first, so the ordinary reaction stays free ---- */
  const ruleFor = (actor, activity) => extraReactionRule(activity.id, activity.item?.flags?.[ID], (name) => hasFeatureNamed(actor, name), (name) => [...(actor.effects ?? [])].some((e) => e.name === name && liveWard(e)));
  const extraUsed = (actor) => { const row = actor.getFlag?.(ID, "extraReactions"), at = now(actor)?.round; return row?.at === at ? { at, ...row.used } : { at }; };
  const extraLeft = (actor, activity) => {
    if (!actor || !now(actor) || !String(activity?.activation?.type ?? "").startsWith("reaction")) return 0;
    const rule = ruleFor(actor, activity);
    if (!rule || (rule.pays && poolValueOf(actor) < rule.pays)) return 0;
    return Math.max(0, extraReactionsOf(rule, actor, ceMod(actor)) - (Number(extraUsed(actor)[poolKey(rule)]) || 0));
  };
  early((activity, usage) => {
    const actor = actorOf(activity);
    if (!usage || !actor?.isOwner || !activity.updateSource || !extraLeft(actor, activity)) return;
    const rule = ruleFor(actor, activity);
    if (rule?.after && !reactionSpent(actor)) return;
    usage.jjkExtraReaction = true;
    updateOutputActivity(actor, activity, { "activation.type": "special", "activation.override": true });
  }, "extra reactions");
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), rule = usage?.jjkExtraReaction && actor?.isOwner && ruleFor(actor, activity);
    if (!rule) return;
    const { at, ...used } = extraUsed(actor), key = poolKey(rule);
    if (!at) return;
    if (rule.pays) await spendCE(actor, rule.pays, rule.feature);
    used[key] = (Number(used[key]) || 0) + 1;
    usage.jjkExtraKey = { key, at };
    await actor.setFlag(ID, "extraReactions", { at, used });
    ui.notifications.info(t("Limit.ExtraReaction", { name: rule.feature, n: extraReactionsOf(rule, actor, ceMod(actor)) - used[key] }));
  });

  /* ---- Faster Throws: action or bonus action ---- */
  const throwChoice = (actor, activity) => {
    if (!actor || !THROW_CHOICE.activities.includes(activity?.id) || !now(actor) || !hasFeatureNamed(actor, THROW_CHOICE.feature)) return undefined;
    const state = actionTurn(actor), midi = globalThis.MidiQOL;
    if (!state) return undefined;
    return throwType({ action: remainingAction(actor, state) && !midi?.hasUsedAction?.(actor), bonus: bonusLeft(actor, state) && !midi?.hasUsedBonusAction?.(actor) });
  };
  /** The dialog of Self-Destruction asks when both are free. Midi reads the type before that dialog's answer reaches the activity. */
  early((activity, usage) => {
    const actor = actorOf(activity);
    if (!usage || !actor?.isOwner || !activity.updateSource) return;
    const left = usage.jjkSix ? null : throwChoice(actor, activity), type = THROW_CHOICE.activities.includes(activity?.id) ? usage.jjkSix?.timing ?? left : null;
    if (type !== "action" && type !== "bonus") return;
    if (left) usage.jjkSix = { timing: type };
    updateOutputActivity(actor, activity, { "activation.type": type, "activation.override": true, "activation.condition": "" });
  }, "faster throws");

  /* ---- Combat Tool Improvement: the size of the imbued tool ---- */
  const GUARD = { ac: "akoyaBelu1j40XNt", reduce: "XfNxQcO26sDUAC0J" };
  async function guardWith(activity, usage, message) {
    const actor = actorOf(activity), imbued = [...actor.items].flatMap((item) => [...(item.effects ?? [])].filter((e) => e.flags?.[ID]?.imbuedTool && liveWard(e)).map((effect) => ({ item, effect })));
    let pick = imbued.length === 1 && imbued[0].effect.flags[ID].toolSize ? { ...imbued[0], size: imbued[0].effect.flags[ID].toolSize } : null;
    if (!pick) {
      const tools = imbued.length > 1 ? `<label>${t("Limit.Tool")} <select name="tool">${imbued.map(({ item }, i) => `<option value="${i}">${esc(item.name)}</option>`).join("")}</select></label>` : "";
      const known = imbued[0]?.effect.flags[ID].toolSize ?? "med";
      const answer = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, rejectClose: false,
        content: `${tools}<label>${t("Limit.ToolSize")} <select name="size">${Object.entries(TOOL_SIZES).map(([key, [ac, n, die]]) => `<option value="${key}"${key === known ? " selected" : ""}>${t(`Limit.Size.${key}`)} (+${ac}, ${n}d${die})</option>`).join("")}</select></label>`,
        ok: { label: t("Common.OK"), callback: (_event, button) => ({ size: button.form?.querySelector?.('[name="size"]')?.value, tool: Number(button.form?.querySelector?.('[name="tool"]')?.value ?? 0) }) } });
      if (!answer) return;
      pick = { ...(imbued[answer.tool] ?? {}), size: TOOL_SIZES[answer.size] ? answer.size : "med" };
      if (pick.effect?.isOwner) await pick.effect.setFlag(ID, "toolSize", pick.size);
    }
    const weapon = pick.item?.type === "weapon", sys = pick.item?.system ?? {};
    const guard = toolGuard(pick.size, { mastery: hasFeatureNamed(actor, "Tool Mastery"),
      ac: weapon ? 0 : (Number(sys.armor?.magicalBonus) || 0) + (pick.item ? 1 : 0), damage: weapon ? (Number(sys.magicalBonus) || 0) + (Number(pick.effect.flags[ID].imbuedTool) || 0) : 0 });
    await actor.setFlag(ID, "toolGuard", guard);
    await again(activity, usage, message, { jjkGuard: guard });
  }
  onHook("dnd5e.preUseActivity", (activity, usage, _dialog, message) => {
    const actor = actorOf(activity);
    if (!Object.values(GUARD).includes(activity?.id) || !actor?.isOwner) return;
    if (!usage?.jjkGuard) { guardWith(activity, usage, message).catch((err) => reportError("tool guard", err)); return false; }
    if (activity.id === GUARD.reduce && activity.updateSource) updateOutputActivity(actor, activity, { "healing.custom.enabled": true, "healing.custom.formula": usage.jjkGuard.formula });
  }, { priority: -60, label: "tool guard" });
  Hooks.on("preCreateActiveEffect", (effect) => {
    const actor = effect.parent, flags = effect.flags?.[ID];
    if (actor?.documentName !== "Actor" || !flags) return;
    const guard = flags.toolGuard && actor.getFlag(ID, "toolGuard");
    if (guard) {
      const data = effect.toObject(), typed = !!data.system?.changes?.length, rows = (typed ? data.system.changes : data.changes ?? []).map((c) => (c.key === "system.attributes.ac.bonus" ? { ...c, value: `+${guard.ac}` } : c));
      effect.updateSource(typed ? { "system.changes": rows } : { changes: rows });
    }
    if (flags.shears && [...actor.effects].some((e) => liveWard(e) && e.flags?.[ID]?.shearsImmune)) {
      ui.notifications.warn(t("Limit.ShearsImmune", { name: actor.name }));
      return false;
    }
  });

  /* ---- Maximum: Black Seance: the hit points of the dead creature ---- */
  onHook("dnd5e.preUseActivity", (activity, usage, _dialog, message) => {
    if (activity?.id !== "721nZ5oYwxoP5WfB" || !actorOf(activity)?.isOwner) return;
    const actor = actorOf(activity), hp = Number(usage?.jjkSeanceHP ?? actor.getFlag(ID, "seanceHP"));
    if (Number.isInteger(hp) && hp > 0) { if (activity.updateSource) updateOutputActivity(actor, activity, { "healing.custom.enabled": true, "healing.custom.formula": String(hp) }); return; }
    promptField(activity.item.name, `<p>${t("Limit.SeanceHP")}</p><input type="number" name="hp" min="1" step="1">`, "hp", true)
      .then((value) => (Number.isInteger(value) && value > 0 ? again(activity, usage, message, { jjkSeanceHP: value }) : null)).catch((err) => reportError("seance", err));
    return false;
  }, { priority: -60, label: "black seance" });

  /* ---- Lifeblood: the next Rot technique heals what it would have damaged ---- */
  Hooks.on("dnd5e.preRollDamageV2", (config) => {
    const activity = config?.subject, actor = actorOf(activity);
    if (activity?.item?.flags?.[ID]?.technique !== "Rot" || activity.id === "qxwr7MCLQF64tLOc" || activity.type === "heal" || !Array.isArray(config.rolls)) return;
    const effect = [...(actor?.effects ?? [])].find((e) => liveWard(e) && e.flags?.[ID]?.lifeblood);
    if (!effect) return;
    for (const roll of config.rolls) Object.assign((roll.options ??= {}), { type: "healing", types: ["healing"] });
    if (effect.isOwner) effect.delete().catch((err) => reportError("lifeblood", err));
  });

  /* ---- Evening Moon: extra dice of the weapon that just attacked: flags.jjk5e.weaponDie = [activityId] ---- */
  Hooks.on("dnd5e.preRollDamageV2", (config) => {
    const activity = config?.subject, roll = config?.rolls?.[0];
    if (!roll || !activity?.item?.flags?.[ID]?.weaponDie?.includes?.(activity.id)) return;
    const weapon = lastAttack(actorOf(activity))?.item, base = weapon?.type === "weapon" ? weapon.system?.damage?.base : null, die = Number(base?.denomination);
    if (!(die > 0)) return;
    roll.parts = (roll.parts ?? []).map((part) => String(part).replace(/d\d+/g, `d${die}`));
    const types = [...(base.types ?? [])];
    if (types.length) Object.assign((roll.options ??= {}), { type: types[0], types });
  });

  /* ---- Poisoner: a batch fills the doses ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), item = actor?.items?.get?.(activity?.item?.id);
    if (!item?.isOwner || item.flags?.[ID]?.refillUses !== activity.id) return;
    await item.update({ "system.uses.spent": 0 });
  });

  /* ---- Durable and Piercer ---- */
  Hooks.on("dnd5e.preRollHitDieV2", (config) => {
    const actor = config?.subject, roll = config?.rolls?.[0];
    if (!actor?.items || !roll?.parts?.length || !hasFeatureNamed(actor, "Durable")) return;
    roll.parts = [durableHitDie(roll.parts.join(" + "), actor.system?.abilities?.con?.mod)];
  });
  async function piercer(rolls, config) {
    const activity = config?.subject, actor = actorOf(activity), type = (r) => [r.options?.type, ...(r.options?.types ?? [])];
    if (activity?.type !== "attack" || !actor?.isOwner || !hasFeatureNamed(actor, "Piercer") || !rolls.some((r) => type(r).includes("piercing"))) return false;
    if (limitSpent("piercer", "feat", ledger(actor), now(actor)).length) return false;
    const dice = rolls.flatMap((roll) => (roll.dice ?? []).flatMap((die) => (die.results ?? []).filter((r) => r.active !== false && !r.discarded && Number.isInteger(die.faces))
      .map((result) => ({ roll, die, result, faces: die.faces, value: result.result }))));
    const index = piercerDie(dice), low = dice[index];
    if (!low || typeof low.roll._evaluateTotal !== "function") return false;
    const pick = await dialog("Piercer", `<p>${t("Limit.PiercerAsk", { die: `d${low.faces}`, n: low.value })}</p>`, [
      { action: "yes", label: t("Limit.Reroll"), icon: "fas fa-rotate", default: true }, { action: "no", label: t("Limit.Keep"), icon: "fas fa-check" }]);
    if (pick !== "yes") return false;
    const fresh = await new Roll(`1d${low.faces}`).evaluate();
    Object.assign(low.result, { active: false, rerolled: true });
    low.die.results.push({ result: fresh.total, active: true });
    low.roll._total = low.roll._evaluateTotal();
    if (now(actor)) await count(actor, "piercer", "feat");
    return true;
  }

  /* ---- Grappler: pin a creature you grapple ---- */
  const PIN = "KEi2TT9lebrDpJRl";
  const grappled = (actor) => !!actor?.statuses?.has?.("grappled");
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id !== PIN) return;
    const at = targets();
    if (at.length === 1 && grappled(at[0].actor)) return;
    ui.notifications.warn(t("Limit.PinTarget"));
    return false;
  }, { priority: -60, label: "pin" });
  onHook("dnd5e.postUseActivity", (activity) => {
    const actor = actorOf(activity), [target] = targets();
    if (activity?.id === PIN && actor?.isOwner && target) return viaTech("pin", { actorUuid: actor.uuid, targetUuid: target.uuid, itemUuid: activity.item.uuid });
  });
  GM_EXTRA.pin = async ({ actorUuid, targetUuid, itemUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = (await fromUuid(targetUuid).catch(() => null))?.actor;
    if (!isActiveGM() || !actor || !target || !grappled(target)) return false;
    const skill = (who, key) => Number(who.system?.skills?.[key]?.total) || 0;
    const mine = await new Roll(`1d20 + ${skill(actor, "ath")}`).evaluate(), theirs = await new Roll(`1d20 + ${Math.max(skill(target, "ath"), skill(target, "acr"))}`).evaluate();
    const won = mine.total > theirs.total;
    if (won) for (const who of [actor, target]) await who.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Limit.Pinned"), img: "modules/jjk5e/icons/states/escape.svg", origin: itemUuid, statuses: ["restrained"],
      flags: { [ID]: { pin: { by: actor.uuid, held: target.uuid } } } })]);
    await chat(actor, `<p><strong>Grappler</strong>: ${t(won ? "Limit.PinYes" : "Limit.PinNo", { name: esc(target.name), mine: mine.total, theirs: theirs.total })}</p>`, { rolls: [mine, theirs] });
    return won;
  };
  TECH_ACTIONS.add("pin");
  onHook("deleteActiveEffect", async (effect) => {
    const held = effect?.parent;
    if (!isActiveGM() || held?.documentName !== "Actor" || !effect.statuses?.has?.("grappled") || [...held.effects].some((e) => e.id !== effect.id && e.statuses?.has?.("grappled"))) return;
    const pin = [...held.effects].find((e) => e.flags?.[ID]?.pin?.held === held.uuid);
    if (!pin) return;
    const holder = await fromUuid(pin.flags[ID].pin.by).catch(() => null);
    await pin.delete();
    for (const e of [...(holder?.effects ?? [])].filter((x) => x.flags?.[ID]?.pin?.held === held.uuid)) await e.delete();
  });

  /* ---- Shears of Three Fates: the death saves of the severed thread ---- */
  const cut = (actor) => [...(actor?.effects ?? [])].find((e) => liveWard(e) && e.flags?.[ID]?.shears);
  async function freeFromShears(actor, effect) {
    await effect.delete();
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Limit.ShearsSafe"), img: effect.img, origin: effect.origin, duration: { seconds: 259200 }, flags: { [ID]: { shearsImmune: true } } })]);
  }
  async function shearsTurn(actor) {
    const effect = cut(actor);
    if (!effect) return;
    const roll = await new Roll("1d20").evaluate(), next = fateSave(effect.flags[ID].shearsCount, roll.total);
    const exhaustion = Number(actor.system?.attributes?.exhaustion) || 0;
    if (next.fails) await actor.update({ "system.attributes.exhaustion": Math.min(6, exhaustion + next.fails) });
    await chat(actor, `<p><strong>${esc(effect.name)}</strong>: ${t(`Limit.Shears${next.end === "death" ? "Death" : next.end === "free" ? "Free" : "Turn"}`, { name: esc(actor.name), roll: roll.total, success: next.success, failure: next.failure })}</p>`, { rolls: [roll] });
    if (next.end === "death") {
      await effect.delete();
      await actor.update({ "system.attributes.hp.value": 0, "system.attributes.hp.temp": 0 });
      await actor.toggleStatusEffect?.("dead", { active: true, overlay: true });
      // «They are unable to be revived by cursed techniques.»
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Hand.FateCut"), img: effect.img, origin: effect.origin, transfer: false, disabled: false, flags: { [ID]: { noRevival: true } } })]);
    } else if (next.end === "free") await freeFromShears(actor, effect);
    else await effect.setFlag(ID, "shearsCount", { success: next.success, failure: next.failure });
  }
  const TURNS = new Set();
  Hooks.on("combatTurnChange", (combat) => {
    const actor = combat?.combatant?.actor, key = `${combat?.id}:${combat?.round}:${combat?.turn}`;
    if (!isActiveGM() || !cut(actor) || TURNS.has(key) || !turnStep(combat).forward) return;
    TURNS.add(key);
    shearsTurn(actor).catch((err) => reportError("shears", err));
  });
  const everyone = () => new Set([...(game.actors ?? []), ...[...(canvas?.scene?.tokens ?? [])].map((tk) => tk.actor)].filter(Boolean));
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || !(Number(changes?.system?.attributes?.hp?.value) <= 0)) return;
    for (const other of everyone()) { const effect = cut(other); if (effect && originActor(effect)?.uuid === actor.uuid) await freeFromShears(other, effect); }
    // Ryu leaves when its summoner drops.
    for (const effect of [...actor.effects].filter((e) => e.flags?.[ID]?.ryu)) await effect.delete();
  });

  /* ---- Ryu: one at a time, with its ten minutes counted from the summon ---- */
  // 3.62: a copy with the summon of its own (the stat block of the manual) is tracked by the summon engine; this is for older copies.
  const oldRyu = (activity) => activity?.id === RYU && !!activity.item?.flags?.[ID]?.ceCosts?.[RYU];
  const RYU = "bNBcgNDbBlDvJeU3", ryuOf = (actor) => [...(actor?.effects ?? [])].find((e) => liveWard(e) && e.flags?.[ID]?.ryu);
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!oldRyu(activity) || !ryuOf(actorOf(activity))) return;
    ui.notifications.warn(t("Limit.RyuActive"));
    return false;
  }, { priority: -60, label: "ryu" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), source = oldRyu(activity) && [...(originalOf(activity).item?.effects ?? [])].find((e) => e.flags?.[ID]?.ryu);
    if (!source || !actor?.isOwner || ryuOf(actor)) return;
    const { _id, ...data } = source.toObject();
    await actor.createEmbeddedDocuments("ActiveEffect", [{ ...data, transfer: false, disabled: false, origin: originalOf(activity).item.uuid }]);
  });

  /* ---- Lapse Blue, Maximum Output: the sphere moves with whoever is stuck in it ---- */
  /** Lapse Blue moves its sphere 30 ft; flags.jjk5e.movesArea { [activityId]: { of, feet } } moves the area of another use of the same item (Hellscape). */
  const movedArea = (item, id) => { const f = item?.flags?.[ID] ?? {}; return id && f.lapseBlue?.move === id ? { of: f.lapseBlue.maximum, feet: 30, blue: true } : (id && f.movesArea?.[id]) || null; };
  const COMPASS = ["nw", "n", "ne", "w", "e", "sw", "s", "se"];
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = movedArea(activity?.item, activity?.id), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    const answer = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog", "jjk-compass"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: `<label>${t("Limit.Feet")} <input type="number" name="feet" min="5" max="${rule.feet}" step="5" value="${rule.feet}"></label><p>${t("Limit.Direction")}</p>`,
      buttons: COMPASS.map((dir) => ({ action: dir, label: t(`Limit.Compass.${dir}`), icon: `fas fa-arrow-up jjk-dir-${dir}`,
        callback: (_event, button) => ({ dir, feet: Number(button.form?.querySelector?.('[name="feet"]')?.value) || rule.feet }) })) });
    const dir = answer?.dir ?? (COMPASS.includes(answer) ? answer : null);
    if (dir) await viaTech("moveSphere", { actorUuid: actor.uuid, itemId: activity.item.id, activityId: activity.id, dir, feet: Math.min(rule.feet, Math.max(5, Number(answer.feet) || rule.feet)) });
  });
  GM_EXTRA.moveSphere = async ({ actorUuid, itemId, activityId, dir, feet }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get?.(itemId), rule = movedArea(item, activityId ?? item?.flags?.[ID]?.lapseBlue?.move), scene = docOf(actorToken(actor))?.parent;
    if (!isActiveGM() || !rule || !scene || !COMPASS.includes(dir)) return false;
    const uuid = item.system.activities.get(rule.of)?.uuid, mine = (a) => [a.flags?.dnd5e?.activity, a.flags?.dnd5e?.origin].includes(uuid);
    const region = [...(scene.regions ?? [])].filter(mine).at(-1), template = region ? null : [...(scene.templates ?? [])].filter(mine).at(-1);
    if (!region && !template) { ui.notifications.warn(t(rule.blue ? "Limit.NoSphere" : "Limit.NoArea", { name: item.name })); return false; }
    const size = Number(scene.grid?.size) || 100, step = compassStep(dir, Math.min(rule.feet, Number(feet) || 0), size / (Number(squareFeet(scene)) || 5));
    if (region) await region.update({ shapes: region.toObject().shapes.map((s) => (Number.isFinite(s.x) && Number.isFinite(s.y) ? { ...s, x: s.x + step.x, y: s.y + step.y } : s)) });
    else await template.update({ x: template.x + step.x, y: template.y + step.y });
    const own = docOf(actorToken(actor))?.id;
    const stuck = !rule.blue ? [] : [...scene.tokens].filter((tk) => tk.id !== own && [...(tk.actor?.effects ?? [])].some((e) => liveWard(e) && e.statuses?.has?.("grappled") && originItem(e)?.uuid === item.uuid));
    if (stuck.length) await scene.updateEmbeddedDocuments("Token", stuck.map((tk) => ({ _id: tk.id, x: tk.x + step.x, y: tk.y + step.y })), { jjk5eForcedMove: true });
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t(rule.blue ? "Limit.SphereMoved" : "Limit.AreaMoved", { feet: Math.min(rule.feet, Number(feet) || 0), names: esc(stuck.map((tk) => tk.name).join(", ")) || "—" })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("moveSphere");

  return { spent: (actor, activity) => spent(actor, activity).length > 0, count: (actor, activity) => count(actor, activity.id, activity.item.id), extraLeft, throwChoice, piercer, journal };
}
