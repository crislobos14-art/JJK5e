/**
 * JJK5e — Inverse beyond its first rule (3.49): Extreme Opposites and Inverted Field, which the manual leaves open and the GM
 * settles with a world setting, and Maximum: Antithesis, which gives the harm back. jjk5e.js calls connectInversion once.
 *
 * Settings: rulingOpposites "gm" | "after" | "instead"; rulingField "gm" | "caster" | "own". With "gm" nothing changes.
 * On an item, flags.jjk5e.antithesis = { reflect: activityId, transfer: activityId }. On an effect: invertedField true.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { invertDamage } from "./jjk5e-technique-numbers.mjs";
/** The damage taken with Inverse on. `opposites`: how Extreme Opposites joins it, or null without the feature. Pure. */
export function inverted(damage, numbers, opposites = null) {
  if (opposites === "after") return invertDamage(damage, { ...numbers, extreme: true });
  if (opposites === "instead" && numbers.threshold > 0 && damage !== numbers.threshold) return damage > numbers.threshold ? Math.floor(damage / 2) : damage * 2;
  return invertDamage(damage, numbers);
}

export function connectInversion(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, setting, liveWard, hasFeatureNamed, numbersOf, ceMod, actorToken, feetBetween, damageSource } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const inverse = (actor) => [...(actor?.effects ?? [])].some((e) => liveWard(e) && ["Inverse", "Inverse (quick)"].includes(e.name));
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  /** Whose numbers invert this creature's damage: its own Inverse, or a field that reaches it. Null when nothing does. */
  function rule(actor) {
    if (inverse(actor)) return { by: actor, numbers: numbersOf(actor) };
    const how = setting("rulingField");
    if (how !== "caster" && how !== "own") return null;
    const me = docOf(actorToken(actor));
    for (const tk of me?.parent?.tokens ?? []) {
      if (!tk.actor || ![...tk.actor.effects].some((e) => liveWard(e) && flags(e).invertedField) || (tk.id !== me.id && feetBetween(tk, me) > 30)) continue;
      return { by: tk.actor, numbers: numbersOf(how === "own" ? actor : tk.actor) };
    }
    return null;
  }
  /** Damage in, damage out; or null when Inverse does not touch it. */
  function take(actor, damage, options) {
    const found = rule(actor);
    if (!found) return null;
    const how = hasFeatureNamed(actor, "Extreme Opposites") ? setting("rulingOpposites") : null, next = inverted(damage, found.numbers, how === "gm" ? null : how);
    // On the options themselves: with Midi-QOL another client applies the damage, with a copy of them.
    if (options && typeof options === "object") options.jjkInverted = [...(options.jjkInverted ?? []).filter((r) => r.of !== actor.uuid), { of: actor.uuid, original: damage, threshold: found.numbers.threshold }];
    return { next, threshold: found.numbers.threshold };
  }
  // Kept on the sheet, because the GM who answers may not be who applied the damage.
  onHook("dnd5e.applyDamage", async (actor, amount, options) => {
    const { of: _of, ...was } = options?.jjkInverted?.find?.((r) => r.of === actor?.uuid) ?? {};
    if (was.threshold !== undefined && Number(amount) > 0 && actor.isOwner && [...actor.items].some((i) => flags(i).antithesis)) await actor.setFlag(ID, "lastInverted", { ...was, taken: Number(amount), by: damageSource(options).actor?.uuid ?? null, at: stamp() });
  });

  /* ---- Maximum: Antithesis ---- */
  const kind = (activity) => (activity?.id ? Object.entries(flags(activity.item).antithesis ?? {}).find(([, id]) => id === activity.id)?.[0] : null) ?? null;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const mode = kind(activity), actor = actorOf(activity);
    if (!mode || usage?.jjkPain || !actor?.isOwner) return;
    if (!inverse(actor)) { ui.notifications.warn(t("Inversion.NeedInverse")); return false; }
    if (mode === "transfer" && [...(game.user?.targets ?? [])].length !== 1) { ui.notifications.warn(t("Contest.One")); return false; }
    const real = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    askInk({ title: activity.item.name, width: 420, action: t(`Inversion.${mode}`), icon: "fas fa-arrows-rotate", cancel: t("Common.Cancel"), content: inkGroup(t("Inversion.Type"), ["force", "necrotic"].map((key, i) => inkCard({ type: "radio", name: "type", value: key, label: CONFIG.DND5E?.damageTypes?.[key]?.label ?? key, checked: !i })).join("")),
      check: () => ({ text: t(`Inversion.Hint.${mode}`, { n: 2 * Math.max(0, ceMod(actor)) }) }), read: (form) => [...form.querySelectorAll('input[name="type"]')].find((x) => x.checked)?.value ?? null })
      .then((type) => (type ? real?.use({ ...usage, workflow: undefined, jjkPain: type }, { configure: false }, {}) : null)).catch((err) => reportError("antithesis", err));
    return false;
  }, { priority: -91, label: "antithesis" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const mode = kind(activity), actor = actorOf(activity), token = docOf([...(game.user?.targets ?? [])][0]);
    if (mode && usage?.jjkPain && actor?.isOwner) await viaTech("antithesis", { actorUuid: actor.uuid, activityUuid: activity.uuid, type: usage.jjkPain, tokenUuid: token?.uuid ?? null });
  });
  GM_EXTRA.antithesis = async ({ actorUuid, activityUuid, type, tokenUuid }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), mode = kind(activity), hit = flags(actor).lastInverted;
    if (!isActiveGM() || !mode || actor?.uuid !== actorUuid || !["force", "necrotic"].includes(type)) return false;
    const say = (key, data) => chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(key, data)}</p>`).then(() => false);
    if (!hit || hit.at !== stamp()) return say("Inversion.NoHit");
    // «within your threshold» against «below your threshold»: each kind of damage has its own answer.
    if ((mode === "transfer") !== hit.original < hit.threshold) return say(mode === "transfer" ? "Inversion.NotBelow" : "Inversion.NotWithin", { n: hit.original, threshold: hit.threshold });
    const target = mode === "transfer" ? (await fromUuid(tokenUuid ?? "").catch(() => null))?.actor : await fromUuid(hit.by ?? "").catch(() => null), me = docOf(actorToken(actor)), it = docOf(actorToken(target));
    if (!target || target.uuid === actorUuid) return say("Inversion.NoSource");
    if (me && it && feetBetween(me, it) > 30) return say("Inversion.Far", { name: esc(target.name) });
    await actor.unsetFlag(ID, "lastInverted");
    const n = mode === "transfer" ? 2 * Math.max(0, ceMod(actor)) : Math.floor(hit.taken / 2);
    if (n > 0) await target.applyDamage([{ value: n, type }]);
    await say("Inversion.Given", { name: esc(target.name), n });
    return true;
  };
  TECH_ACTIONS.add("antithesis");
  return { take };
}
