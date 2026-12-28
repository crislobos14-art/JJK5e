/**
 * JJK5e — cursed technique reversals and armor that ask one more thing (3.49): the weapon of Freezing Resolve, the healing blood
 * of Lifeblood, who shares Face of Wisdom, how Midnight Armor spends its reinforcements, the shards of Glass Box and the
 * penalty that Judgeman gives to a save DC. jjk5e.js calls connectReversals once.
 *
 * On an item, flags.jjk5e: midnightArmor activityId; bloodPlus activityId (the extra healing for the next Rot technique);
 *   iceWeapon true (its effects only sharpen the chosen weapon).
 * On an effect, flags.jjk5e: bloodPlus true; iceWeapon { item, formula }; shell { toughness } (it breaks with its temporary hit
 *   points); punishDC n (its bearer's technique save DC is that much lower).
 */
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";
import { inFeet, isCopy } from "./jjk5e-base.mjs";
/** What the reinforcements of Midnight Armor give. Pure. */
export const armorSplit = (persistence, toughness) => ({ hp: 10 * persistence, ac: Math.floor(persistence / 2), minutes: 1 + Math.floor(persistence / 3), reduce: toughness });
/** Whether a square token stands within `feet` of a cube, and whether it is inside. Pixels; `c` and `p` are centres. Pure. */
export function besideCube(c, side, p, body, feet, foot) {
  const gap = Math.max(Math.abs(c.x - p.x), Math.abs(c.y - p.y)) - side / 2;
  return { inside: gap < 0, near: gap - body / 2 <= feet * foot - 1 };
}

export function connectReversals(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, fxChanges, changesOf, liveWard, ceMod, ceDC, actorToken, feetBetween, tokenCenter, originItem, baseName, aim, damageSource, bloodDice } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const picked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;
  /** Asks first and uses the real activity again with the answer. */
  const again = (activity, usage, extra, dialog = { configure: false }) => actorOf(activity).items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...usage, workflow: undefined, ...extra }, dialog, {});

  /* ---- Freezing Resolve: «while holding a melee weapon, freezing said weapon» ---- */
  const COLD = /bonuses\.(mwak|weapon)\.damage$/, WEAPON = new Map();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).iceWeapon !== true || usage?.jjkWeapon || !actor?.isOwner) return;
    const held = [...actor.items].filter((i) => i.type === "weapon" && i.system?.equipped && !/R$/.test(i.system.type?.value ?? ""));
    if (!held.length) return refuse("Finish.Melee", { item: activity.item.name });
    const go = (id) => { if (!id) return null; WEAPON.set(actor.uuid, id); return again(activity, usage, { jjkWeapon: id }); };
    (held.length === 1 ? Promise.resolve(held[0].id) : askInk({ title: activity.item.name, width: 420, action: t("Reversal.Freeze"), icon: "fas fa-snowflake", cancel: t("Common.Cancel"), content: inkGroup(t("Reversal.Weapon"), held.map((i, n) => inkCard({ type: "radio", name: "weapon", value: i.id, label: i.name, checked: !n })).join("")), read: (form) => picked(form, "weapon") }))
      .then(go).catch((err) => reportError("freezing resolve", err));
    return false;
  }, { priority: -91, label: "frozen weapon" });
  // After the module has filled in the numbers of the caster, which happens in hooks that are registered when the game is ready.
  const last = (label, fn) => Hooks.once("ready", () => Hooks.on("preCreateActiveEffect", quiet(label, fn)));
  last("frozen weapon", (effect) => {
    const actor = effect.parent, item = actor?.documentName === "Actor" ? originItem(effect) : null, weapon = item && flags(item).iceWeapon === true ? WEAPON.get(actor.uuid) : null;
    if (!weapon) return;
    WEAPON.delete(actor.uuid);
    const rows = changesOf(effect), cold = rows.find((c) => COLD.test(c.key));
    if (!cold) return;
    effect.updateSource({ ...fxChanges(rows.filter((c) => c !== cold)), name: `${effect.name} · ${actor.items.get(weapon)?.name ?? ""}`, [`flags.${ID}.iceWeapon`]: { item: weapon, formula: String(cold.value).replace(/^\s*\+\s*/, "").replace(/\[\w+\]\s*$/, "") } });
  });
  // The same weapon keeps only the last ice; the name now carries the weapon, so dnd5e would let both stay.
  onHook("createActiveEffect", async (effect, _options, userId) => {
    const mine = flags(effect).iceWeapon, actor = effect.parent;
    if (!mine?.item || userId !== game.user?.id || actor?.documentName !== "Actor") return;
    const old = [...actor.effects].filter((e) => e.id !== effect.id && flags(e).iceWeapon?.item === mine.item).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
  });
  Hooks.on("dnd5e.preRollDamageV2", quiet("frozen weapon", (config) => {
    const activity = config?.subject, actor = actorOf(activity);
    if (activity?.type !== "attack" || !activity.item?.id || !Array.isArray(config.rolls) || activity.attack?.type?.value === "ranged") return;
    for (const e of live(actor, (f) => f.iceWeapon?.item === activity.item.id)) config.rolls.push({ parts: [flags(e).iceWeapon.formula], data: actor.getRollData?.() ?? {}, options: { type: "cold", types: ["cold"] } });
  }));

  /* ---- Lifeblood: «the target must make a Constitution saving throw […] On a success, they regain additional hit points» ---- */
  const BLED = new Map();
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!target?.isOwner || !Number(amount) || options?.midiUndo || options?.jjkBlood) return;
    const { actor, item } = damageSource(options), ready = actor && flags(item).technique === "Rot" ? live(actor, (f) => f.bloodPlus)[0] : null;
    if (!ready) return;
    const key = `${ready.uuid}|${target.uuid}`;
    if (BLED.has(key)) return;
    BLED.set(key, true);
    const dc = ceDC(actor), rolls = await target.rollSavingThrow?.({ ability: "con", target: dc }, { configure: false }), total = Number([rolls].flat()[0]?.total);
    // It lasts for this use: every creature it hurts, and then no more.
    setTimeout(() => { BLED.delete(key); Promise.resolve(viaTech("bloodSpent", { actorUuid: target.uuid, effectUuid: ready.uuid })).catch((err) => reportError("lifeblood", err)); }, 1500);
    if (!Number.isFinite(total)) return;
    if (total < dc) { await chat(target, `<p><strong>Lifeblood</strong>: ${t("Reversal.NoBlood", { name: esc(target.name) })}</p>`); return; }
    const roll = await new Roll(`(${bloodDice(actor)}) + (${bloodDice(actor)})`).evaluate();
    await target.applyDamage([{ value: roll.total, type: "healing" }], { jjkBlood: true });
    await chat(target, `<p><strong>Lifeblood</strong>: ${t("Reversal.Blood", { name: esc(target.name), n: roll.total })}</p>`, { rolls: [roll] });
  });

  GM_EXTRA.bloodSpent = async ({ effectUuid }) => { const effect = await fromUuid(effectUuid).catch(() => null); if (!flags(effect).bloodPlus || effect.parent?.documentName !== "Actor") return false; await effect.delete(); return true; };
  TECH_ACTIONS.add("bloodSpent");

  /* ---- Face of Wisdom: «You and creatures of your choice within 30 ft that can see you» ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).facelessActivities;
    if (!rule || rule.wisdom !== activity.id || !actor?.isOwner) return;
    const me = docOf(actorToken(actor)), near = [...(me?.parent?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.id !== me.id && !tk.hidden && Number(tk.actor.system?.attributes?.hp?.value) > 0 && feetBetween(me, tk) <= 30);
    if (!near.length) return;
    const chosen = await askInk({ title: activity.item.name, width: 440, action: t("Reversal.Share"), icon: "fas fa-eye", cancel: t("Reversal.OnlyMe"), content: inkGroup(t("Reversal.WhoSees"), near.map((tk) => inkCard({ name: "ally", value: tk.uuid, label: tk.name, checked: tk.disposition === me.disposition })).join("")),
      check: (form) => { const n = form.querySelectorAll('[name="ally"]:checked').length; return n ? { text: t("Reversal.Sharing", { n }) } : { blocked: true, text: t("Reversal.PickOne") }; }, read: (form) => [...form.querySelectorAll('[name="ally"]')].filter((x) => x.checked).map((x) => x.value) });
    if (chosen?.length) await viaTech("shareWisdom", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, tokens: chosen });
  });
  GM_EXTRA.shareWisdom = async ({ actorUuid, itemUuid, tokens = [] }) => {
    const item = await fromUuid(itemUuid).catch(() => null), source = [...(item?.effects ?? [])].find((e) => flags(e).faceOfWisdom), me = docOf(actorToken(item?.actor));
    if (!source || item.actor?.uuid !== actorUuid) return false;
    for (const uuid of tokens.slice(0, 40)) {
      const token = docOf(await fromUuid(uuid).catch(() => null));
      if (!token?.actor || token.actor.uuid === actorUuid || (me && feetBetween(me, token) > 30)) continue;
      const { _id, ...data } = source.toObject();
      await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
    }
    return true;
  };
  TECH_ACTIONS.add("shareWisdom");

  /* ---- Maximum: Midnight Armor: hit points, armor and toughness from the reinforcements ---- */
  const armorOf = (activity) => (activity?.id && flags(activity.item).midnightArmor === activity.id ? actorOf(activity) : null);
  const SPLIT = new Map();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = armorOf(activity), cap = Math.max(0, 2 * (actor ? ceMod(actor) : 0));
    if (!actor?.isOwner || usage?.jjkArmor || !cap) return;
    const n = (form, name) => Number(form.querySelector(`[name="${name}"]`)?.value) || 0;
    askInk({ title: activity.item.name, width: 460, action: t("Reversal.WearArmor"), icon: "fas fa-shield-halved", cancel: t("Common.Cancel"),
      content: inkGroup(t("Reversal.Reinforce", { n: cap }), ["persistence", "toughness"].map((name) => inkStepper({ name, label: t(`Reversal.${name}`), max: cap, less: t("Ink.Less", { name: t(`Reversal.${name}`) }), more: t("Ink.More", { name: t(`Reversal.${name}`) }) })).join(""), { wide: true }),
      check: (form) => { const p = n(form, "persistence"), h = n(form, "toughness"), s = armorSplit(p, h); return p + h > cap ? { blocked: true, text: t("Reversal.OverArmor", { n: p + h - cap }) } : { text: t("Reversal.ArmorIs", { cost: 6 + p + h, ...s }) }; },
      read: (form) => ({ persistence: n(form, "persistence"), toughness: n(form, "toughness") }) })
      .then((split) => { if (!split) return null; SPLIT.set(actor.uuid, split); return again(activity, usage, { jjkArmor: true, scaling: split.persistence + split.toughness }); }).catch((err) => reportError("midnight armor", err));
    return false;
  }, { priority: -91, label: "midnight armor" });
  // Every paid point adds 10 hit points to the roll: those of Toughness are not hit points.
  Hooks.on("dnd5e.preRollDamageV2", quiet("midnight armor", (config) => {
    const actor = armorOf(config?.subject), split = actor && SPLIT.get(actor.uuid), roll = config?.rolls?.[0];
    if (split?.toughness && roll) (roll.parts ??= []).push(`-${10 * split.toughness}`);
  }));
  last("midnight armor", (effect) => {
    const actor = effect.parent, item = actor?.documentName === "Actor" ? originItem(effect) : null, split = item && flags(item).midnightArmor ? SPLIT.get(actor.uuid) : null;
    if (!split) return;
    const s = armorSplit(split.persistence, split.toughness), time = effect.toObject().duration ?? {};
    const rows = changesOf(effect).map((c) => (/ac\.formula$/.test(c.key) && s.ac ? { ...c, value: `${c.value} + ${s.ac}` } : c)), guard = s.reduce ? Object.keys(CONFIG.DND5E?.damageTypes ?? {}).map((key) => ({ key: `system.traits.dm.amount.${key}`, mode: 2, value: `-${s.reduce}` })) : [];
    effect.updateSource({ ...fxChanges([...rows, ...guard]), [`flags.${ID}.shell`]: { toughness: s.reduce }, ...(s.minutes > 1 ? { duration: { ...time, ...(time.units ? { value: s.minutes, units: "minutes" } : { seconds: 60 * s.minutes, rounds: 10 * s.minutes }) } } : {}) });
  });
  // «for 1 minute or until the armor is destroyed»
  Hooks.on("preUpdateActor", (actor, changes, options) => { if (Number(actor.system?.attributes?.hp?.temp) > 0 && foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.temp") !== undefined) options.jjkHadTemp = true; });
  onHook("updateActor", async (actor, _changes, options) => {
    if (!isActiveGM() || !options?.jjkHadTemp || Number(actor.system?.attributes?.hp?.temp) > 0) return;
    const ids = live(actor, (f) => f.shell).map((e) => e.id);
    if (!ids.length) return;
    await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    await chat(actor, `<p>${t("Reversal.ArmorBreaks", { name: esc(actor.name) })}</p>`);
  });

  /* ---- Glass Box: «all creatures within 5 ft […] Creatures within your cube make this save at disadvantage» ---- */
  const BROKEN = new Map();
  Hooks.on("jjk5e.barrierEnded", (scene, b, reason) => {
    if (b?.kind !== "glassBox" || reason !== "destroyed" || !isActiveGM()) return;
    const size = Number(scene.grid?.size) || 100, foot = size / inFeet(Number(scene.grid?.distance) || 5, scene), near = [], inside = [];
    for (const tk of scene.tokens ?? []) {
      if (!tk.actor || tk.hidden) continue;
      const spot = besideCube({ x: b.x, y: b.y }, (Number(b.size) || 10) * foot, tokenCenter(tk), (Number(tk.width) || 1) * size, 5, foot);
      if (spot.near || spot.inside) near.push(tk);
      if (spot.inside) inside.push(tk);
    }
    (async () => {
      const owner = await fromUuid(b.ownerUuid).catch(() => null);
      if (!owner || !near.length) return;
      for (const tk of inside) await tk.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Reversal.InGlass"), img: "icons/svg/hazard.svg", origin: b.itemUuid, transfer: false, disabled: false, duration: { rounds: 1 }, flags: { [ID]: { technique: "Black Box", nextD20: { mode: "disadvantage", kinds: ["save"] } } } })]);
      await owner.setFlag(ID, "glassShards", { scene: scene.id, tokens: near.map((tk) => tk.id), extra: (Number(b.weakenings) || 0) * Math.max(0, ceMod(owner)), at: Date.now() });
    })().catch((err) => reportError("glass box", err));
  });
  const shattering = (activity) => /shatter/i.test(activity?.name ?? "") && baseName(activity.item) === "Glass Box" ? flags(actorOf(activity)).glassShards : null;
  /** Called by the button of the card, before the activity is used. */
  const shards = async (activity) => { const rule = shattering(activity); if (rule && rule.scene === canvas?.scene?.id) { BROKEN.set(actorOf(activity).uuid, Number(rule.extra) || 0); await aim(rule.tokens); } };
  Hooks.on("dnd5e.preRollDamageV2", quiet("glass box", (config) => {
    const actor = shattering(config?.subject) ? actorOf(config.subject) : null, extra = actor && BROKEN.get(actor.uuid);
    if (extra && config.rolls?.[0]) { BROKEN.delete(actor.uuid); (config.rolls[0].parts ??= []).push(String(extra)); }
  }));

  /* ---- Judgeman: «they gain a -1 penalty to their CE save DC» ---- */
  Hooks.on("dnd5e.preActivityConsumption", quiet("judgeman", (activity) => {
    const n = activity?.save?.dc && flags(activity.item).technique ? live(actorOf(activity), (f) => f.punishDC).reduce((sum, e) => sum + Number(flags(e).punishDC), 0) : 0;
    if (n) activity.save.dc.value = (Number(activity.save.dc.value) || 0) - n;
  }));
  return { shards };
}
