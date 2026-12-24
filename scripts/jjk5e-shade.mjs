/**
 * JJK5e — attacks through the shadow (3.49): the attack roll of Shadow Strike, Dark Binding, Shadows of Mortality and Merciful
 * Shadow, who knows the technique, the weapon left in the shadow and the bindings that Shadow Release breaks.
 * jjk5e.js calls connectShade once.
 *
 * On an item, flags.jjk5e: breaksBindings = { [activityId]: "check" | "advantage" }.
 * On an effect, flags.jjk5e: shadowAware true: its bearer knows the technique of whoever it comes from.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

/** What an attack roll does against a shadow. `dex`: whether the save succeeded, or null when none was asked. Pure. */
export function shadowHit({ total, natural, ac, unaware = false, dex = null, threshold = 20 }) {
  const critical = natural >= threshold;
  if (unaware || dex === false) return { hit: true, critical, sure: true };
  return { hit: natural === 20 || (natural !== 1 && total >= ac), critical, sure: false };
}
/** «If your attack roll is higher than the creature's passive Perception, they are unaware […] lower, then they […] become aware». Pure. */
export const noticed = (total, passive) => total < passive;

export function connectShade(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, actorToken, feetBetween, originActor, originItem, ceDC, checkBonus, promptField, dexSave } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const awareOf = (actor, target) => live(target, (f, e) => f.shadowAware && originActor(e)?.uuid === actor.uuid)[0] ?? null;

  /** The window before anything is paid: the attack, and whether the module rolls it or the table already has. */
  const ask = ({ actor, title, mode, attacks, targets, label }) => {
    const strike = mode === "strike" || mode === "mortality", versatile = attacks.map((a) => !!a.item?.system?.isVersatile), knows = strike && awareOf(actor, targets[0]?.actor);
    const chosen = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value;
    const roll = mode === "zero" ? "" : inkGroup(t("Shade.Roll"), [["roll", "Shade.Normal"], ["advantage", "Shade.Advantage"], ["disadvantage", "Shade.Disadvantage"], ["hit", "Shade.AlreadyHit"], ...(mode === "binding" ? [] : [["critical", "Shade.AlreadyCritical"]]), ["miss", "Shade.AlreadyMiss"]]
      .map(([value, key], i) => inkCard({ type: "radio", name: "outcome", value, label: t(key), checked: !i })).join(""));
    return askInk({ title, width: 480, action: t(mode === "zero" ? "Shade.Pulse" : "Shade.Strike"), icon: "fas fa-user-ninja", cancel: t("Common.Cancel"),
      content: inkGroup(t("ShadowKiller.AttackSource"), attacks.map((a, i) => inkCard({ type: "radio", name: "index", value: i, label: a.item.name, note: a.item.name === label(a) ? "" : label(a), checked: !i })).join("")) + (mode !== "binding" && versatile.some(Boolean) ? inkGroup(t("Shade.Grip"), inkCard({ name: "twoHanded", value: "1", label: t("Shade.TwoHanded") }), { key: "grip" }) : "") + roll,
      check: (form) => {
        const grip = form.querySelector('[data-group="grip"]');
        if (grip) grip.hidden = !versatile[Number(chosen(form, "index"))];
        return { text: t(mode === "zero" ? "Shade.ZeroHint" : strike ? (knows ? "Shade.AwareHint" : "Shade.UnawareHint") : mode === "binding" ? "Shade.BindingHint" : "Shade.MercifulHint", { name: targets[0]?.name ?? "" }) };
      },
      read: (form) => ({ index: chosen(form, "index"), twoHanded: !!form.querySelector('[name="twoHanded"]')?.checked, outcome: chosen(form, "outcome") }) });
  };

  /** Rolls the declared attack and tells the GM's client to compare it. Returns { hit, critical }, or null without an answer. */
  async function strike(actor, plan, mode) {
    const attack = plan.attack, data = attack.getAttackData?.(plan.twoHanded ? { attackMode: "twoHanded" } : {}) ?? {}, parts = Array.isArray(data.parts) ? data.parts : [String(data.bonus ?? 0)];
    const roll = await new Roll([{ advantage: "2d20kh", disadvantage: "2d20kl" }[plan.mode] ?? "1d20", ...parts].join(" + "), data.data ?? attack.getRollData?.() ?? {}).evaluate();
    const natural = roll.dice?.[0]?.results?.find((r) => r.active !== false && !r.discarded)?.result ?? roll.dice?.[0]?.total;
    await chat(actor, `<p><strong>${esc(attack.item.name)}</strong> · ${t("Shade.Rolled", { n: roll.total })}</p>`, { rolls: [roll] });
    const out = await viaTech("shadeTest", { actorUuid: actor.uuid, itemUuid: plan.itemUuid, tokenUuid: plan.targets[0].uuid ?? plan.targets[0].actor.uuid, total: roll.total, natural, threshold: Number(attack.criticalThreshold) || 20, mode });
    return out && typeof out === "object" ? out : null;
  }
  GM_EXTRA.shadeTest = async ({ actorUuid, itemUuid, tokenUuid, total, natural, threshold, mode }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = await fromUuid(itemUuid).catch(() => null), found = await fromUuid(tokenUuid).catch(() => null), target = found?.actor ?? found, name = found?.name ?? target?.name;
    if (!flags(item).shadowAttack || item.actor?.uuid !== actorUuid || target?.documentName !== "Actor" || !Number.isFinite(Number(total))) return false;
    const ac = Number(target.system?.attributes?.ac?.value) || 10, asked = mode === "strike" || mode === "mortality", aware = asked ? awareOf(actor, target) : null;
    // dexSave answers whether the save failed, or null when it could not be rolled.
    const failed = aware ? await dexSave(actor, target, false) : null, dex = failed === null ? null : !failed;
    const out = shadowHit({ total: Number(total), natural: Number(natural), ac, unaware: asked && !aware, dex, threshold: Number(threshold) || 20 });
    const seen = asked && !aware && noticed(Number(total), Number(target.system?.skills?.prc?.passive) || 10);
    if (seen) await target.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Shade.Aware", { name: actor.name }), img: item.img, origin: item.uuid, transfer: false, disabled: false, flags: { [ID]: { shadowAware: true, technique: "Shadow Killer" } } })]);
    await chat(actor, `<p>${t(out.hit ? (out.sure ? "Shade.Sure" : "Shade.Hits") : "Shade.Misses", { name: esc(name) })}${seen ? ` ${t("Shade.Noticed", { name: esc(name) })}` : ""}</p>`);
    return { hit: out.hit, critical: out.critical && out.hit };
  };
  TECH_ACTIONS.add("shadeTest");

  /* ---- Dark Binding: the weapon stays in the shadow until somebody pulls it out with an attack ---- */
  const pinWeapon = (effect) => { try { return fromUuidSync(flags(effect).shadowPinWeapon ?? ""); } catch { return null; } };
  onHook("createActiveEffect", async (effect, _options, userId) => { const weapon = userId === game.user?.id && flags(effect).darkBinding && effect.parent?.documentName === "Actor" ? pinWeapon(effect) : null; if (weapon?.system?.equipped) await weapon.update({ "system.equipped": false, [`flags.${ID}.pinning`]: true }); });
  onHook("deleteActiveEffect", async (effect, _options, userId) => { const weapon = userId === game.user?.id && flags(effect).darkBinding ? pinWeapon(effect) : null; if (flags(weapon).pinning) await weapon.update({ [`flags.${ID}.-=pinning`]: null }); });
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.type === "attack" && flags(activity.item).pinning) { ui.notifications.warn(t("Shade.WeaponAway", { item: activity.item.name })); return false; } }, { priority: -98, label: "pinning weapon" });
  GM_EXTRA.shadowUnpin = async ({ targetUuid }) => {
    const found = await fromUuid(targetUuid).catch(() => null), target = found?.actor ?? found, ids = live(target, (f) => f.darkBinding).map((e) => e.id);
    if (!ids.length) return false;
    await target.deleteEmbeddedDocuments("ActiveEffect", ids);
    await chat(target, `<p>${t("Shade.Unpinned", { name: esc(target.name) })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("shadowUnpin");
  Hooks.on("renderChatMessageHTML", (_message, html) => {
    for (const b of html?.querySelectorAll?.("[data-jjk5e-unpin]") ?? []) b.addEventListener("click", (ev) => {
      ev.preventDefault();
      if (b.disabled) return;
      b.disabled = true;
      const who = game.user.character ?? [...(game.actors ?? [])].find((x) => x.isOwner && x.type === "character");
      Promise.resolve(viaTech("shadowUnpin", { actorUuid: who?.uuid ?? b.dataset.jjk5eUnpin, targetUuid: b.dataset.jjk5eUnpin })).then((ok) => { if (ok === false) ui.notifications.info(t("Shade.NoPin")); }).catch((err) => { b.disabled = false; reportError("unpin", err); });
    });
  });

  /* ---- Shadow Release: a Cursed Energy check against the DC of the bindings ---- */
  const bound = (e) => [...(e.statuses ?? [])].some((s) => s === "grappled" || s === "restrained");
  const bindings = (actor) => live(actor, (_f, e) => bound(e));
  const release = (activity) => (activity?.id ? flags(activity.item).breaksBindings?.[activity.id] : null) ?? null;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (!release(activity) || usage?.jjkBinding || !actor?.isOwner) return;
    const token = docOf([...(game.user?.targets ?? [])][0]), body = docOf(actorToken(actor)), target = token?.actor ?? actor, list = bindings(target);
    if (!list.length) { ui.notifications.warn(t("Shade.NotBound", { name: token?.name ?? actor.name })); return false; }
    if (token && body && token.id !== body.id && feetBetween(body, token) > 10) { ui.notifications.warn(t("Shade.FarBinding", { name: token.name })); return false; }
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id), go = (id) => (id ? original?.use({ ...usage, workflow: undefined, jjkBinding: id, jjkBound: token?.uuid ?? actor.uuid }, { configure: false }, {}) : null);
    if (list.length === 1) { Promise.resolve(go(list[0].id)).catch((err) => reportError("shadow release", err)); return false; }
    askInk({ title: activity.item.name, width: 420, action: t("Shade.Break"), icon: "fas fa-link-slash", cancel: t("Common.Cancel"), content: inkGroup(t("Shade.Which", { name: token?.name ?? actor.name }), list.map((e, i) => inkCard({ type: "radio", name: "binding", value: e.id, label: e.name, note: originItem(e)?.name ?? "", checked: !i })).join("")),
      read: (form) => [...form.querySelectorAll('input[name="binding"]')].find((x) => x.checked)?.value ?? null }).then(go).catch((err) => reportError("shadow release", err));
    return false;
  }, { priority: -91, label: "shadow release" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity);
    if (release(activity) && usage?.jjkBinding && actor?.isOwner) await viaTech("shadowRelease", { actorUuid: actor.uuid, activityUuid: activity.uuid, targetUuid: usage.jjkBound, effectId: usage.jjkBinding });
  });
  GM_EXTRA.shadowRelease = async ({ actorUuid, activityUuid, targetUuid, effectId }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), rule = release(activity), found = await fromUuid(targetUuid).catch(() => null), target = found?.actor ?? found, effect = target?.effects?.get?.(effectId);
    if (!rule || actor?.uuid !== actorUuid || !effect || !bound(effect)) return false;
    const by = originActor(effect), item = originItem(effect);
    // The DC of whoever made them; the GM writes it when the module cannot tell.
    let dc = flags(item).technique || flags(item).rev ? ceDC(by) : Number([...(item?.system?.activities?.values?.() ?? [])].find((a) => a.type === "save")?.save?.dc?.value);
    if (!(dc > 0)) dc = Number(await promptField(activity.item.name, `<p>${t("Shade.AskDC", { name: esc(effect.name) })}</p><input type="number" name="dc" min="1" max="40" step="1" value="15">`, "dc", true));
    if (!(dc > 0)) return false;
    const roll = await new Roll(`${rule === "advantage" ? "2d20kh" : "1d20"} + ${checkBonus(actor)}`).evaluate(), won = roll.total >= dc;
    if (won) await target.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(won ? "Shade.Broken" : "Shade.Holds", { binding: esc(effect.name), name: esc(target.name), n: roll.total })}</p>`, { rolls: [roll] });
    return won;
  };
  TECH_ACTIONS.add("shadowRelease");

  return { ask, strike };
}
