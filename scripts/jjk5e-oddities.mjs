/**
 * JJK5e — small engines that several techniques and feats share (3.55). jjk5e.js calls connectOddities once.
 *
 * On an item, flags.jjk5e:
 *   statPoints { activity, budget, max?, summon? }   that activity shares `budget` points among the scores of one summon (up to `max`); every
 *              time it appears it has them. `summon`: only that one, by name
 *   diceBySize { [activityId]: [[size key, formula], …] }   the size of the thing decides the dice: asked before the CE is paid
 *   thenOffer  { [activityId]: activityId }          after the first use a card offers the second against the same target
 *   conga      activityId                            its user and their clones move 30 feet and attack
 *   soulSwap   activityId                            two willing creatures exchange minds for an hour
 *   possess    { take, keep, lie }                   its user drives another body while it pays at the start of each turn
 * On an effect: endsWithEffect "name": it ends when that effect of its bearer does. quench { type }  the next cursed technique that deals that damage does nothing to its bearer.
 */
import { askInk, inkCard, inkGroup, inkPick, inkStepper } from "./jjk5e-ink-forms.mjs";
import { cameFrom, turnStep } from "./jjk5e-base.mjs";

const SCORES = ["str", "dex", "con", "int", "wis", "cha"], MIND = ["int", "wis", "cha"];
/** The scores of a summon with its points, never above `max` unless they already were. Pure. */
export const raisedScores = (scores, points, max = null) => Object.fromEntries(Object.entries(points ?? {}).filter(([key, n]) => SCORES.includes(key) && Number(n) > 0).map(([key, n]) => { const now = Number(scores?.[key]) || 0, up = now + Math.floor(Number(n)); return [key, max ? Math.max(now, Math.min(max, up)) : up]; }));

export function connectOddities(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, baseName, actorToken, feetBetween, updateActivity, rollData, summonProfiles, summonDoc, places, offer, attacksOf, damageSource, confirm, isCursedWord } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent;
    if (!isActiveGM() || options?.jjkRewind || actor?.documentName !== "Actor") return;
    const ids = [...actor.effects].filter((e) => flags(e).endsWithEffect === effect.name).map((e) => e.id);
    if (ids.length && ![...actor.effects].some((e) => e.name === effect.name && liveWard(e))) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const label = (key) => CONFIG.DND5E?.abilities?.[key]?.label ?? key.toUpperCase();
  const number = (formula, actor) => { try { return Math.floor(Number(new Roll(String(formula), rollData(actor)).evaluateSync({ strict: false }).total)) || 0; } catch { return 0; } };
  const targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);

  /* ---- points for a summon ---- */
  const nameOf = (doc) => String(doc?.flags?.[ID]?.originalName ?? doc?.name ?? "");
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = flags(activity?.item).statPoints;
    if (!rule || rule.activity !== activity.id || !actor?.isOwner) return;
    const found = await Promise.all(summonProfiles(actor).filter((x) => !rule.summon || nameOf(x.src) === rule.summon || x.prof.name === rule.summon).map((x) => summonDoc(x.prof)));
    const rows = [...new Map(found.filter(Boolean).map((x) => [x.uuid, x])).values()], budget = number(rule.budget, actor), last = actor.getFlag(ID, "statPoints")?.[activity.item.id];
    if (!rows.length || budget < 1) return void refuse("Odd.NoSummon");
    const chosen = rows.find((x) => x.uuid === last?.uuid) ?? rows[0], docs = new Map(rows.map((x) => [x.uuid, x]));
    const read = (form) => ({ uuid: form.querySelector('select[name="who"]')?.value ?? chosen.uuid, points: Object.fromEntries(SCORES.map((key) => [key, Number(form.querySelector(`input[name="${key}"]`)?.value) || 0])) });
    const out = await askInk({ title: activity.item.name, width: 480, icon: "fas fa-ghost", action: t("Common.Save"), cancel: t("Common.Cancel"), read,
      content: `${rows.length > 1 ? inkPick("who", t("Odd.Which"), rows.map((x) => [x.uuid, x.name]), chosen.uuid) : ""}${inkGroup(t("Odd.Points", { n: budget }), SCORES.map((key) => inkStepper({ name: key, label: label(key), value: Number(last?.points?.[key]) || 0, max: budget, less: t("Ink.Less", { name: label(key) }), more: t("Ink.More", { name: label(key) }) })).join(""), { wide: true })}`,
      check: (form) => {
        const x = read(form), spent = Object.values(x.points).reduce((n, v) => n + v, 0), scores = docs.get(x.uuid)?.system?.abilities ?? {}, over = rule.max ? SCORES.filter((key) => x.points[key] > 0 && (Number(scores[key]?.value) || 0) + x.points[key] > rule.max) : [];
        return spent > budget ? { blocked: true, text: t("Odd.Over", { n: spent - budget }) } : over.length ? { blocked: true, text: t("Odd.Cap", { names: over.map(label).join(", "), max: rule.max }) } : { text: t("Odd.Left", { n: budget - spent }) };
      } });
    if (!out) return;
    await actor.setFlag(ID, "statPoints", { ...(actor.getFlag(ID, "statPoints") ?? {}), [activity.item.id]: { uuid: out.uuid, name: docs.get(out.uuid)?.name ?? chosen.name, points: out.points, max: rule.max ?? null } });
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t("Odd.Shared", { name: esc(docs.get(out.uuid)?.name ?? ""), list: Object.entries(out.points).filter(([, n]) => n).map(([key, n]) => `${esc(label(key))} +${n}`).join(", ") || "—" })}</p>`);
  });
  Hooks.on("jjk5e.summoned", (actor, entry) => {
    const plans = Object.entries(actor?.getFlag?.(ID, "statPoints") ?? {}).filter(([id]) => flags(actor.items?.get?.(id)).statPoints);
    if (!plans.length || !isActiveGM()) return undefined;
    return (async () => {
      const token = await fromUuid(entry?.tokenUuid).catch(() => null), being = token?.actor, activity = actor.items.get(entry?.itemId)?.system?.activities?.get?.(entry?.activityId), sources = [...(activity?.profiles ?? [])].map((p) => p.uuid);
      if (!being || flags(being).statPointsDone) return;
      const updates = {};
      for (const [, plan] of plans) if (sources.includes(plan.uuid) || plan.name === being.name || plan.name === activity?.profiles?.[0]?.name) for (const [key, n] of Object.entries(raisedScores(Object.fromEntries(SCORES.map((k) => [k, updates[`system.abilities.${k}.value`] ?? being.system.abilities[k]?.value])), plan.points, plan.max))) updates[`system.abilities.${key}.value`] = n;
      if (Object.keys(updates).length) await being.update({ ...updates, [`flags.${ID}.statPointsDone`]: true });
    })().catch((err) => reportError("summon points", err));
  });

  /* ---- dice by size ---- */
  const ASKING = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rows = activity?.id && flags(activity.item).diceBySize?.[activity.id], actor = actorOf(activity);
    if (!rows || !actor?.isOwner) return;
    const pick = rows.find(([key]) => key === usage?.jjkSize);
    if (pick) { const part = (activity.toObject?.() ?? activity).damage?.parts?.[0] ?? {}, [, n, die] = /^(\d+)d(\d+)$/.exec(pick[1]) ?? []; updateActivity(actor, activity, { "damage.parts": [{ ...part, number: Number(n), denomination: Number(die) }] }); return; }
    if (ASKING.has(activity.uuid)) return false;
    ASKING.add(activity.uuid);
    const { workflow: _old, ...rest } = usage ?? {}, size = (key) => CONFIG.DND5E?.actorSizes?.[key]?.label ?? key;
    askInk({ title: activity.item.name, action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Odd.Size"), rows.map(([key, dice], i) => inkCard({ type: "radio", name: "size", value: key, label: size(key), figure: dice, checked: !i })).join("")), read: (form) => [...form.querySelectorAll('input[name="size"]')].find((x) => x.checked)?.value ?? null })
      .then((key) => { ASKING.delete(activity.uuid); return key ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkSize: key }, { configure: false }, {}) : null; }).catch((err) => { ASKING.delete(activity.uuid); reportError("dice by size", err); });
    return false;
  }, { priority: -90, label: "dice by size" });

  /* ---- one use that opens another ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const next = activity?.id && flags(activity.item).thenOffer?.[activity.id], actor = actorOf(activity), second = next && actor?.isOwner ? actor.items.get(activity.item.id)?.system?.activities?.get?.(next) : null;
    if (second) await offer(actor, second, { against: targets()[0]?.uuid ?? actor.uuid, text: t("Odd.Then", { name: esc(second.name) }) });
  });

  /* ---- Conga Line ---- */
  const clonesOf = (actor, scene) => [...(scene?.tokens ?? [])].filter((tk) => flags(tk).cloneOrigin === actor.uuid && tk.actor && Number(tk.actor.system?.attributes?.hp?.value) > 0);
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).conga !== activity.id || !actor?.isOwner) return;
    const home = docOf(actorToken(actor)), against = targets()[0];
    if (!home?.parent) return;
    for (const token of [home, ...clonesOf(actor, home.parent)]) {
      const to = token.isOwner ? await places().pick(token, { feet: 30, title: activity.item.name, label: t("Odd.CongaMove", { name: token.name }) }) : null;
      if (to) await token.update({ x: to.x, y: to.y });
      await offer(token.actor, null, { against: against?.uuid ?? null, swing: { n: attacksOf(token.actor) }, text: t("Odd.CongaAttack", { name: esc(token.name) }) });
    }
  });

  /* ---- quenched flames ---- */
  Hooks.on("dnd5e.preCalculateDamage", quiet("quench", (actor, damages, options) => {
    const effect = [...(actor?.effects ?? [])].find((e) => liveWard(e) && flags(e).quench);
    if (!effect || !Array.isArray(damages) || !flags(damageSource(options).item).technique) return;
    const hit = damages.filter((x) => x.type === flags(effect).quench.type && Number(x.value) > 0);
    if (!hit.length) return;
    for (const x of hit) x.value = 0;
    options.jjkQuenched = effect.uuid;
  }));
  Hooks.on("dnd5e.applyDamage", (actor, _amount, options) => { const effect = options?.jjkQuenched && get(options.jjkQuenched); if (effect?.isOwner) effect.delete().catch((err) => reportError("quench", err)); });

  /* ---- cursed words through a megaphone reach a cone ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!isCursedWord(activity) || ![...(actor?.effects ?? [])].some((e) => liveWard(e) && Number(flags(e).megaphone) > 0)) return;
    updateActivity(actor, activity, { "target.override": true, "target.template": { type: "cone", size: "60", units: "ft", count: "1", contiguous: false, width: "", height: "" }, "target.affects": { type: "creature", count: "", choice: false, special: "" }, "range.units": "self", "range.override": true });
  }, { priority: -60, label: "megaphone" });

  /* ---- a mind in another body ---- */
  const owners = (actor) => Object.fromEntries(Object.entries(actor.ownership ?? {}).filter(([, n]) => Number(n) >= 3));
  const mindOf = (from) => MIND.map((key) => ({ key: `system.abilities.${key}.value`, mode: 5, value: String(from.system.abilities[key]?.value ?? 10), priority: 50 }));
  const wear = async (actor, body, item, { name, seconds, changes, data }) => {
    const before = { ...(actor.ownership ?? {}) };
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name, img: item.img, origin: item.uuid, transfer: false, disabled: false, ...(seconds ? { duration: { seconds } } : {}), changes, flags: { [ID]: { technique: null, borrowed: { ...data, before } } } })]);
    await actor.update({ ownership: { ...before, ...owners(body) } });
    return effect;
  };
  GM_EXTRA.soulSwap = async ({ actorUuid, itemId, targets: list }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), pair = [...(list ?? [])].map((uuid) => get(uuid)?.actor).filter(Boolean);
    if (!flags(item).soulSwap || pair.length !== 2 || pair[0].uuid === pair[1].uuid || pair.some((a) => [...a.effects].some((e) => flags(e).borrowed))) return false;
    const [a, b] = pair, minds = [mindOf(b), mindOf(a)], hands = [owners(a), owners(b)];
    const one = await wear(a, { ownership: hands[1] }, item, { name: t("Odd.MindOf", { name: b.name }), seconds: 3600, changes: minds[0], data: { kind: "swap", other: b.uuid } });
    const two = await wear(b, { ownership: hands[0] }, item, { name: t("Odd.MindOf", { name: a.name }), seconds: 3600, changes: minds[1], data: { kind: "swap", other: a.uuid } });
    if (one && two) await chat(actor, `<p>${t("Odd.Swapped", { a: esc(a.name), b: esc(b.name) })}</p>`);
    return !!(one && two);
  };
  GM_EXTRA.possess = async ({ actorUuid, itemId, target }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), rule = flags(item).possess, body = get(target)?.actor;
    if (!rule || !body || body.uuid === actor.uuid || [...body.effects].some((e) => flags(e).borrowed)) return false;
    const changes = [...SCORES.map((key) => ({ key: `system.abilities.${key}.value`, mode: 5, value: String(actor.system.abilities[key]?.value ?? 10), priority: 50 }))];
    await wear(body, actor, item, { name: t("Odd.PossessedBy", { name: actor.name }), changes, data: { kind: "possess", by: actor.uuid, item: item.id, paid: game.combat?.started ? `${game.combat.round}` : null } });
    const lie = item.effects.get(rule.lie);
    if (lie && ![...actor.effects].some((e) => e.name === lie.name && cameFrom(e, item.uuid))) { const { _id, ...data } = lie.toObject(); await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]); }
    await chat(actor, `<p>${t("Odd.Possessed", { name: esc(body.name), who: esc(actor.name) })}</p>`);
    return true;
  };
  GM_EXTRA.possessKept = async ({ actorUuid }) => {
    const effect = drivenBy(actorUuid);
    if (!effect) return false;
    await effect.update({ [`flags.${ID}.borrowed.paid`]: `${game.combat?.round ?? ""}` });
    return true;
  };
  for (const name of ["soulSwap", "possess", "possessKept"]) TECH_ACTIONS.add(name);
  const drivenBy = (uuid) => { for (const tk of canvas?.scene?.tokens ?? []) for (const e of tk.actor?.effects ?? []) if (flags(e).borrowed?.kind === "possess" && flags(e).borrowed.by === uuid && liveWard(e)) return e; return null; };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), f = flags(activity?.item);
    if (!activity?.id || !actor) return;
    if (f.soulSwap === activity.id) { const list = targets(), me = actorToken(actor); if (list.length !== 2 || list.some((tk) => tk.actor.uuid !== actor.uuid && me && feetBetween(me, tk) > 5)) return refuse("Odd.TwoTargets"); return; }
    if (f.possess?.take !== activity.id || usage?.jjkWilling) return;
    const [token] = targets();
    if (!token || token.actor.uuid === actor.uuid) return refuse("Odd.OneTarget");
    if (["restrained", "incapacitated", "unconscious", "paralyzed", "petrified", "stunned"].some((s) => token.actor.statuses?.has?.(s))) return;
    const { workflow: _old, ...rest } = usage ?? {};
    Promise.resolve(confirm(activity.item.name, `<p>${t("Odd.Willing", { name: esc(token.name) })}</p>`)).then((yes) => (yes ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkWilling: true }, { configure: false }, {}) : null)).catch((err) => reportError("possession", err));
    return false;
  }, { priority: -90, label: "borrowed bodies" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), f = flags(activity?.item);
    if (!activity?.id || !actor?.isOwner) return;
    if (f.soulSwap === activity.id && !await viaTech("soulSwap", { actorUuid: actor.uuid, itemId: activity.item.id, targets: targets().map((tk) => tk.uuid) })) refuse("Odd.TwoTargets");
    if (f.possess?.take === activity.id && !await viaTech("possess", { actorUuid: actor.uuid, itemId: activity.item.id, target: targets()[0]?.uuid })) refuse("Odd.OneTarget");
    if (f.possess?.keep === activity.id) await viaTech("possessKept", { actorUuid: actor.uuid });
  });
  /** «You return to your original body once the cursed energy is not spent on this»: at the end of a turn in which it was not. */
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat), mover = step.forward ? step.before?.actor : null;
    if (!mover) return;
    const effect = drivenBy(mover.uuid), round = Number(combat.previous?.round) || 0;
    if (effect && Number(flags(effect).borrowed.paid) !== round) await effect.delete();
  });
  onHook("deleteActiveEffect", async (effect) => {
    const data = flags(effect).borrowed, actor = effect?.parent;
    if (!isActiveGM() || !data || actor?.documentName !== "Actor") return;
    // Whoever had no level of their own goes back to the default one.
    const before = data.before ?? {}, base = Number(before.default) || 0;
    await actor.update({ ownership: Object.fromEntries(Object.keys(actor.ownership ?? {}).map((id) => [id, before[id] ?? base])) });
    if (data.kind === "swap") { const other = get(data.other), ids = [...(other?.effects ?? [])].filter((e) => flags(e).borrowed?.other === actor.uuid).map((e) => e.id); if (ids.length) await other.deleteEmbeddedDocuments("ActiveEffect", ids); return; }
    const user = get(data.by), item = user?.items?.get(data.item), lie = item?.effects?.get(flags(item).possess?.lie), ids = [...(user?.effects ?? [])].filter((e) => cameFrom(e, item?.uuid) && e.name === lie?.name).map((e) => e.id);
    if (ids.length) await user.deleteEmbeddedDocuments("ActiveEffect", ids);
    if (user) await chat(user, `<p>${t("Odd.Returned", { name: esc(user.name) })}</p>`);
  });

  /* ---- Double Time ends with the song ---- */
  onHook("updateActor", async (actor, changes) => {
    const beat = changes?.flags?.[ID]?.techTrackers?.beat;
    if (!beat || !isActiveGM() || actor.getFlag(ID, "techTrackers")?.beat?.active) return;
    const ids = [...actor.effects].filter((e) => flags(e).doubleTime).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });

  return { drivenBy, clonesOf, nameOf: baseName };
}
