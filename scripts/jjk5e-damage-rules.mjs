/**
 * JJK5e — techniques and feats that change a damage roll, or how it is taken (3.47): claw options, dice rolled twice,
 * resistances that a feature ignores, damage that a success avoids. jjk5e.js calls connectDamageRules once.
 *
 * On an item, flags.jjk5e:
 *   clawChoice    activityId                                   opens the choice of claw options
 *   ignoreResist  { [activityId]: { types, immune?, spirit? } } its damage ignores those resistances; `spirit`: only of cursed spirits
 *   failOnly      { [activityId]: { types?, free? } }          a success avoids those types, or all; `free`: only with no extra CE paid
 *   waveSplash    { from, to }                                 `to` deals the necrotic dice of the last `from`
 *   denseShield   activityId                                   Dense Antigravity Shield
 *   shatters      activityId                                   it needs, and ends, the restrained of the user's ice
 *   panacea       activityId                                   its target is at 0 hit points within 10 ft, and gets Pain Killer
 *   freePerTurn   { effect, item, activity }                   while that effect lasts, that activity is free once per turn
 * On an effect: luckMax true (Innate Luck: the next die of the technique rolls its maximum).
 * On an actor: darkClaws { list: ["brutal", "pure+", …], element }; the plus is the upgraded option.
 */
import { usageSteps } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup, inkTable } from "./jjk5e-ink-forms.mjs";
export const CLAWS = ["brutal", "elemental", "absorbing", "pure", "barbed"], ELEMENTS = ["fire", "cold", "lightning", "thunder", "acid"];
/** How many claw options, and how many of them upgraded, at this level. Pure. */
export const clawRoom = (level, upgraded) => ({ options: level < 3 ? 0 : 2 + [6, 11, 18].filter((n) => level >= n).length, upgraded: !upgraded || level < 6 ? 0 : level >= 11 ? 2 : 1 });
/** Whether these options fit: `options` maps a claw to 1, or to 2 when it is upgraded. Pure. */
export function clawsFit(options, room) {
  const list = Object.entries(options ?? {});
  return list.every(([key, n]) => CLAWS.includes(key) && [1, 2].includes(n)) && list.length <= room.options && list.filter(([, n]) => n === 2).length <= room.upgraded;
}
export const readClaws = (list) => Object.fromEntries((Array.isArray(list) ? list : []).map((x) => [String(x).replace("+", ""), String(x).endsWith("+") ? 2 : 1]));
/** What the claws add to one strike. Pure. */
export function clawStrike(claws, level, prof) {
  const o = claws?.options ?? {}, die = level >= 18 ? 8 : level >= 11 ? 12 : level >= 6 ? 10 : level >= 3 ? 8 : 6, plus = o.brutal === 2 ? (level >= 11 ? 3 : 2) : 0;
  return { parts: [...(o.brutal ? [`1d${die}`] : []), ...(plus ? [String(plus)] : []), ...(o.elemental === 2 ? [String(prof)] : [])], attack: plus, type: o.elemental && ELEMENTS.includes(claws.element) ? claws.element : null, pure: Number(o.pure) || 0 };
}
/** Every die of a formula rolled twice for the higher result, or at its maximum. `count` resolves a number of dice in brackets. Pure. */
export function luckyDice(formula, count = (x) => Number(x), maximum = false) {
  const text = String(formula ?? ""), dice = /d(\d+|\()/gi;
  let out = "", from = 0;
  const open = (at) => { let depth = 1, i = at - 1; while (i >= 0 && depth) { if (text[i] === ")") depth++; if (text[i] === "(") depth--; if (depth) i--; } return depth ? -1 : i; };
  const close = (at) => { let depth = 1, i = at + 1; while (i < text.length && depth) { if (text[i] === "(") depth++; if (text[i] === ")") depth--; if (depth) i++; } return depth ? -1 : i; };
  for (let hit; (hit = dice.exec(text));) {
    let start = hit.index, end = dice.lastIndex, faces = hit[1], n = 1;
    if (/[\w@.]/.test(text[start - 1] ?? "") && !/\d/.test(text[start - 1])) continue;
    if (faces === "(") { const last = close(end - 1); if (last < 0) continue; faces = count(text.slice(end, last)); end = last + 1; }
    if (text[start - 1] === ")") { const first = open(start - 1); if (first < from) continue; n = count(text.slice(first + 1, start - 1)); start = first; }
    else { const digits = /\d+$/.exec(text.slice(from, start))?.[0]; if (digits) { n = Number(digits); start -= digits.length; } }
    faces = Number(faces); n = Math.max(0, Math.floor(Number(n) || 0));
    // The d20 of an attack, a check or a save is not a die of the technique.
    if (!(faces > 0) || faces === 20) continue;
    out += text.slice(from, start) + (maximum ? String(n * faces) : n ? `(${Array.from({ length: n }, () => `2d${faces}kh`).join(" + ")})` : "0");
    from = end; dice.lastIndex = end;
  }
  return out + text.slice(from);
}
/** Half of the fall dice of Antigravity at full height. `scale`: [[level, "XdY"], …]. Pure. */
export function halfFall(scale, level) {
  const [, dice] = [...(scale ?? [])].filter(([n]) => level >= n).at(-1) ?? [], [, n, faces] = /^(\d+)d(\d+)$/.exec(dice ?? "") ?? [];
  return n ? `${Math.max(1, Math.floor(n / 2))}d${faces}` : null;
}

export function connectDamageRules(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, baseName, ceMod, characterLevel, liveWard, hasFeatureNamed, isSpirit, actorToken, feetBetween } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const warn = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(e));
  const targetOf = () => { const list = [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor); return list.length === 1 ? list[0] : null; };
  const ruleOf = (activity, key) => (activity?.id ? flags(activity.item)[key]?.[activity.id] : null) ?? null;
  const sourceOf = (options) => { const card = options?.originatingMessage; return card?.getAssociatedActivity?.() ?? null; };

  /* ---- Dark Claw: the options, for the claws only ---- */
  const isClaw = (activity) => activity?.type === "attack" && flags(activity.item).technique === "Dark Claw" && baseName(activity.item) === "Claw";
  const claws = (actor) => {
    const saved = flags(actor).darkClaws, level = characterLevel(actor), own = saved && { options: readClaws(saved.list), element: saved.element };
    return own && clawsFit(own.options, clawRoom(level, hasFeatureNamed(actor, "Ultimate Claws"))) && hasFeatureNamed(actor, "Claws Modifications") ? clawStrike(own, level, Number(actor.system?.attributes?.prof) || 0) : null;
  };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id && flags(activity.item).clawChoice === activity.id && actor?.isOwner) await chooseClaws(actor, activity.item);
  });
  // 3.63: Absorbing and Barbed are options too: once its owner has chosen, the ones left out cannot be used.
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), need = ruleOf(activity, "clawNeeds"), list = flags(actor).darkClaws?.list;
    return !need || !list?.length || list.includes(need) ? undefined : warn("ClawOption.NotYours", { name: t(`ClawOption.${need.replace("+", "")}`) });
  }, { priority: 92, label: "claw options" });
  Hooks.on("createItem", (item, options, userId) => {
    const actor = item?.actor;
    if (userId === game.user?.id && actor?.type === "character" && flags(item).clawChoice && !options?.jjk5eSync) chooseClaws(actor, item).catch((err) => reportError("claws", err));
  });
  async function chooseClaws(actor, item) {
    const level = characterLevel(actor), room = clawRoom(level, hasFeatureNamed(actor, "Ultimate Claws")), own = { options: readClaws(flags(actor).darkClaws?.list), element: flags(actor).darkClaws?.element };
    const read = (form) => ({ options: Object.fromEntries(CLAWS.map((key) => [key, Number([...form.querySelectorAll(`input[name="${key}"]`)].find((x) => x.checked)?.value) || 0]).filter(([, n]) => n)), element: [...form.querySelectorAll('input[name="element"]')].find((x) => x.checked)?.value ?? ELEMENTS[0] });
    const note = (key) => (room.upgraded ? `${t(`ClawOption.Note.${key}`)} ${t("ClawOption.Up", { text: t(`ClawOption.NoteUp.${key}`, { n: level >= 11 ? 3 : 2 }) })}` : t(`ClawOption.Note.${key}`));
    const out = await askInk({ title: item.name, width: 560, action: t("ClawOption.Save"), cancel: t("Common.Cancel"), read,
      content: inkTable(t("ClawOption.Option"), [[0, t("ClawOption.State0")], [1, t("ClawOption.State1")], ...(room.upgraded ? [[2, t("ClawOption.State2")]] : [])], CLAWS.map((key) => ({ key, label: t(`ClawOption.${key}`), note: note(key), state: Math.min(Number(own.options?.[key]) || 0, room.upgraded ? 2 : 1) })))
        + inkGroup(t("ClawOption.Element"), ELEMENTS.map((x, i) => inkCard({ type: "radio", name: "element", value: x, label: CONFIG.DND5E?.damageTypes?.[x]?.label ?? x, checked: own.element ? own.element === x : !i })).join(""), { key: "element" }),
      check: (form) => {
        const { options } = read(form), used = Object.keys(options).length, up = Object.values(options).filter((n) => n === 2).length, group = form.querySelector('[data-group="element"]'), data = { used, n: room.options, upUsed: up, up: room.upgraded };
        if (group) group.hidden = !options.elemental;
        return clawsFit(options, room) ? { text: t(room.upgraded ? "ClawOption.CountUp" : "ClawOption.Count", data) } : { blocked: true, text: t(used > room.options ? "ClawOption.OverOptions" : "ClawOption.OverUp", { ...data, over: used > room.options ? used - room.options : up - room.upgraded }) };
      } });
    if (!out) return;
    if (!clawsFit(out.options, room)) return warn("ClawOption.TooMany", { n: room.options, up: room.upgraded });
    await actor.setFlag(ID, "darkClaws", { list: Object.entries(out.options).map(([key, n]) => (n === 2 ? `${key}+` : key)), element: out.element });
    // The old switch of Brutal Claws counted for every melee weapon.
    const old = [...actor.effects].filter((e) => e.name === "Brutal Claws").map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    await chat(actor, `<p>${t("ClawOption.Chosen", { list: esc(Object.entries(out.options).map(([key, n]) => `${t(`ClawOption.${key}`)}${n === 2 ? ` (${t("ClawOption.State2")})` : ""}`).join(", ") || "—") })}</p>`);
  }
  Hooks.on("dnd5e.preRollAttackV2", quiet("claws", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (!roll || !isClaw(activity)) return;
    const own = claws(actor), level = characterLevel(actor);
    if (own?.attack) (roll.parts ??= []).push(String(own.attack));
    // Cutting Edge: +1, +2 from level 11, +3 from level 18, with the claws and nothing else.
    const wide = hasFeatureNamed(actor, "Cutting Edge") ? 1 + [11, 18].filter((n) => level >= n).length : 0;
    if (wide) roll.options = { ...(roll.options ?? {}), criticalSuccess: (Number(roll.options?.criticalSuccess) || 20) - wide };
  }));

  /* ---- dice of the technique ---- */
  const count = (actor) => (text) => Number(new Roll(String(text), actor?.getRollData?.() ?? {}).evaluateSync({ strict: false }).total) || 0;
  const lucky = (activity, rolls) => {
    const actor = actorOf(activity);
    if (flags(activity?.item).technique !== "Miracle" || !hasFeatureNamed(actor, "Innate Luck")) return;
    const top = live(actor, (e) => flags(e).luckMax);
    let used = false;
    for (const roll of rolls ?? []) roll.parts = (roll.parts ?? []).map((part) => { const maximum = top.length > 0 && !used && /d\d|d\(/.test(String(part)); used ||= maximum; return luckyDice(part, count(actor), maximum); });
    if (used && actor.isOwner) actor.deleteEmbeddedDocuments("ActiveEffect", top.map((e) => e.id)).catch((err) => reportError("innate luck", err));
  };
  Hooks.on("dnd5e.preRollFormulaV2", quiet("innate luck", (config) => lucky(config?.subject, config?.rolls)));
  /** What the last main wave had, for the creatures around its target. */
  const WAVE = new Map();
  Hooks.on("dnd5e.preRollDamageV2", quiet("damage rules", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!actor || !rolls?.length) return;
    lucky(activity, rolls);
    if (isClaw(activity)) {
      const own = claws(actor);
      if (own?.parts.length) (rolls[0].parts ??= []).push(...own.parts);
      if (own?.type) for (const roll of rolls) if (!roll.options?.type || roll.options.type === "slashing") roll.options = { ...(roll.options ?? {}), type: own.type, types: [own.type] };
      // Pure Claws, upgraded, at 18th level: the most slashing damage against whoever has nothing to stop it.
      const traits = targetOf()?.actor?.system?.traits, stops = (key) => ["all", "slashing"].some((x) => traits?.[key]?.value?.has?.(x));
      if (own?.pure === 2 && !own.type && characterLevel(actor) >= 18 && traits && !stops("dr") && !stops("di")) for (const roll of rolls) roll.parts = (roll.parts ?? []).map((part) => luckyDice(part, count(actor), true));
    }
    // Love Rendezvous, Gravity: the collision becomes force.
    if (flags(activity.item).sizeDie?.includes?.(activity.id) && hasFeatureNamed(actor, "Gravity") && characterLevel(actor) >= 11) for (const roll of rolls) roll.options = { ...(roll.options ?? {}), type: "force", types: ["force"] };
    const wave = flags(activity.item).waveSplash;
    if (wave && wave.from === activity.id) WAVE.set(actor.uuid, String(rolls[0].parts?.join(" + ") ?? ""));
    if (wave && wave.to === activity.id && WAVE.get(actor.uuid)) rolls[0].parts = [WAVE.get(actor.uuid)];
  }));

  /* ---- how it is taken ---- */
  const ignore = (options, key, types) => {
    if (options.ignore === true) return;
    options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {};
    const known = options.ignore[key];
    if (known !== true) options.ignore[key] = new Set([...(known instanceof Set ? known : []), ...types]);
  };
  const SAVED = new Map(), PAID = new Map();
  Hooks.on("midi-qol.postCheckSaves", quiet("saved", (workflow) => {
    if (ruleOf(workflow?.activity, "failOnly")) SAVED.set(workflow.activity.uuid, new Set([...(workflow.saves?.documents ?? workflow.saves ?? [])].map((tk) => docOf(tk)?.actor?.uuid)));
  }));
  onHook("dnd5e.postUseActivity", (activity, usage) => { if (ruleOf(activity, "failOnly")) PAID.set(activity.uuid, Number(usage?.scaling) || 0); });
  Hooks.on("dnd5e.preCalculateDamage", quiet("damage taken", (actor, damages, options) => {
    if (!Array.isArray(damages) || !options) return;
    const activity = sourceOf(options), user = actorOf(activity);
    if (!activity || !user) return;
    const rule = ruleOf(activity, "ignoreResist");
    if (rule && (!rule.spirit || isSpirit(actor))) { ignore(options, "resistance", rule.types); if (rule.immune) ignore(options, "immunity", rule.types); }
    if (flags(activity.item).sizeDie?.includes?.(activity.id) && hasFeatureNamed(user, "Gravity")) { const level = characterLevel(user); if (level < 11) ignore(options, "resistance", ["bludgeoning"]); else if (level >= 18) ignore(options, "resistance", ["force"]); }
    const own = isClaw(activity) ? claws(user) : null;
    if (own?.pure) { const types = damages.map((x) => x.type); ignore(options, "resistance", types); if (own.pure === 2) ignore(options, "immunity", types); }
    const fail = ruleOf(activity, "failOnly"), steps = Number(usageSteps(options.originatingMessage) ?? PAID.get(activity.uuid)) || 0;
    // Midi-QOL knows who saved; without it, half damage from the card is what a success takes.
    const saved = fail && (options.midi ? SAVED.get(activity.uuid)?.has(actor.uuid) : Number(options.multiplier) === 0.5);
    if (saved && !(fail.free && steps > 0)) for (const x of damages) if (!fail.types || fail.types.includes(x.type)) x.value = 0;
  }));

  /* ---- Fated for Fortune: the total of Miraculous Outcome ---- */
  const CRIT = new WeakMap(), turnKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : null), LAST = new WeakMap(), OUTCOME = "4aEwGySubtb2WGSz";
  Hooks.on("dnd5e.rollAttackV2", quiet("last attack", (_rolls, data) => { const activity = data?.subject, actor = actorOf(activity); if (actor) { LAST.set(actor, { id: activity.id, item: activity.item?.id, turn: turnKey() }); CRIT.delete(actor); } }));
  onHook("dnd5e.rollFormulaV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), die = Number([rolls].flat()[0]?.total);
    if (activity?.id !== OUTCOME || !actor?.isOwner || !Number.isFinite(die)) return;
    const roll = Object.values(flags(actor).lastRolls ?? {}).filter((r) => ["attack", "save"].includes(r?.type) && Date.now() - r.at < 180000).sort((a, b) => b.at - a.at)[0];
    if (!roll) return;
    const total = roll.total + die, best = total >= 20 && hasFeatureNamed(actor, "Fated for Fortune"), last = LAST.get(actor);
    if (best && roll.type === "attack" && last) CRIT.set(actor, last);
    await chat(actor, `<p>${t(best ? "Luck.Critical" : "Luck.Total", { kind: t(`Board.Kind.${roll.type}`), old: roll.total, die, total })}</p>`);
    if (await d.settle(activity.item, { ...roll, actor: actor.uuid }, { total, natural: best ? 20 : roll.natural })) return;
    const lines = d.outcomes(roll, total, best ? 20 : roll.natural).map((o) => t(`Board.Outcome.${roll.type}.${o.ok ? "yes" : "no"}`, { name: esc(o.name) })), whisper = [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id);
    if (lines.length && whisper.length) await chat(actor, `<p>${lines.join(" ")}</p>`, { whisper });
  });
  Hooks.on("dnd5e.preRollDamageV2", quiet("fated critical", (config) => {
    const activity = config?.subject, actor = actorOf(activity), hit = CRIT.get(actor);
    if (!hit || hit.id !== activity.id || hit.item !== activity.item?.id || hit.turn !== turnKey()) return;
    CRIT.delete(actor);
    config.isCritical = true;
    for (const roll of config.rolls ?? []) roll.options = { ...(roll.options ?? {}), isCritical: true };
  }));

  /* ---- Dense Antigravity Shield ---- */
  const shieldOf = (actor) => live(actor, (e) => e.name === "Antigravity Shield" && !flags(e).dense)[0] ?? null;
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.id && flags(activity.item).denseShield === activity.id && !shieldOf(actorOf(activity))) return warn("Rule.NoShield"); }, { priority: -91, label: "dense shield" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), effect = activity?.id && flags(activity.item).denseShield === activity.id && actor?.isOwner ? shieldOf(actor) : null;
    const scale = Object.values(flags([...(actor?.items ?? [])].find((i) => baseName(i) === "Antigravity" && flags(i).technique === "Antigravity System")).dmgScale ?? {})[0], dice = effect && halfFall(scale, characterLevel(actor));
    if (!dice) return;
    const roll = await new Roll(dice).evaluate(), data = effect.toObject(), rows = data.system?.changes ?? data.changes ?? [], keep = rows.filter((c) => !/traits\.dm\.amount/.test(c.key));
    const all = Object.keys(CONFIG.DND5E?.damageTypes ?? {}).map((key) => ({ key: `system.traits.dm.amount.${key}`, mode: 2, value: `-${roll.total}`, priority: 20 }));
    const { _id, ...rest } = data;
    await actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
    await actor.createEmbeddedDocuments("ActiveEffect", [d.fxData({ ...rest, system: undefined, changes: [...keep.map(({ key, mode, value, priority, type }) => ({ key, mode: mode ?? ({ add: 2, override: 5, multiply: 1, custom: 0 }[type] ?? 0), value, priority })), ...all], flags: { ...(rest.flags ?? {}), [ID]: { ...(rest.flags?.[ID] ?? {}), dense: true } } })]);
    await chat(actor, `<p>${t("Rule.Dense", { n: roll.total })}</p>`, { rolls: [roll] });
  });

  /* ---- Shatter ---- */
  const frozen = (actor, target) => [...(target?.effects ?? [])].filter((e) => {
    if (!liveWard(e) || ![...(e.statuses ?? [])].includes("restrained")) return false;
    const item = d.originItem(e);
    return flags(item).technique === "Ice Formation" && item?.actor?.uuid === actor?.uuid;
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), token = targetOf();
    if (activity?.id && flags(activity.item).shatters === activity.id && (!token || !frozen(actor, token.actor).length || feetBetween(actorToken(actor), token) > 5)) return warn("Rule.NoIce");
  }, { priority: -91, label: "shatter" });
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity), token = activity?.id && flags(activity.item).shatters === activity.id && actor?.isOwner && targetOf(); if (token) await viaTech("thaw", { actorUuid: actor.uuid, targetUuid: token.actor.uuid }); });
  GM_EXTRA.thaw = async ({ actorUuid, targetUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = await fromUuid(targetUuid).catch(() => null), ids = frozen(actor, target).map((e) => e.id);
    if (ids.length) await target.deleteEmbeddedDocuments("ActiveEffect", ids);
    return ids.length > 0;
  };
  TECH_ACTIONS.add("thaw");

  /* ---- Panacea ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!activity?.id || flags(activity.item).panacea !== activity.id) return;
    const token = targetOf(), mine = actorToken(actorOf(activity));
    if (!token || Number(token.actor.system?.attributes?.hp?.value) > 0 || (token.actor.uuid !== actorOf(activity).uuid && feetBetween(mine, token) > 10)) return warn("Rule.NotDown");
  }, { priority: -91, label: "panacea" });
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity), token = activity?.id && flags(activity.item).panacea === activity.id && actor?.isOwner && targetOf(); if (token) await viaTech("relief", { actorUuid: actor.uuid, itemId: activity.item.id, targetUuid: token.actor.uuid }); });
  GM_EXTRA.relief = async ({ actorUuid, itemId, targetUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = await fromUuid(targetUuid).catch(() => null), item = actor?.items?.get(itemId), effect = [...(item?.effects ?? [])].find((e) => flags(e).stopsDamageOverTime);
    if (!target || !flags(item).panacea || !effect) return false;
    const temp = Math.max(0, ceMod(actor)) + characterLevel(actor), { _id, ...data } = effect.toObject();
    if (temp > (Number(target.system.attributes.hp.temp) || 0)) await target.update({ "system.attributes.hp.temp": temp });
    if (![...target.effects].some((e) => e.name === effect.name && liveWard(e))) await target.createEmbeddedDocuments("ActiveEffect", [d.fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
    return true;
  };
  TECH_ACTIONS.add("relief");

  /* ---- free once per turn while an effect lasts ---- */
  const stamp = () => turnKey() ?? `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`;
  const freeRule = (activity) => {
    const actor = actorOf(activity);
    for (const item of actor?.items ?? []) { const rule = flags(item).freePerTurn; if (rule && rule.activity === activity?.id && rule.item === baseName(activity.item) && live(actor, (e) => e.name === rule.effect).length) return { actor, item }; }
    return null;
  };
  const freeNow = (activity) => { const hit = activity?.id && freeRule(activity); return !!hit && flags(hit.actor).freeTurn?.[activity.id] !== stamp(); };
  // Marked once the payment of this same use has gone through: the authority prices it again after the use.
  onHook("dnd5e.postUseActivity", (activity) => {
    const hit = activity?.id && freeRule(activity), key = stamp();
    if (hit && hit.actor.isOwner && flags(hit.actor).freeTurn?.[activity.id] !== key) d.queueCE(hit.actor, () => hit.actor.setFlag(ID, `freeTurn.${activity.id}`, key)).catch((err) => reportError("free use", err));
  }, { priority: 95, label: "free use" });

  return { freeNow, claws, isClaw, isActiveGM };
}
