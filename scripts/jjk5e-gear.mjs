/**
 * JJK5e — cursed tools and cursed items that act by themselves (3.50). jjk5e.js calls connectGear once.
 *
 * On an item, flags.jjk5e:
 *   armorImbue   { types? }                          whoever gets it chooses which of their armors it is
 *   ropeCharge   { effect }                          Black Rope: while `effect` is on its bearer, each hit applies the item's `noCE` effect and wears it out
 *   onHitCritical { effect?, drain?: "1d4" }         what a critical hit with it does: an effect on the target, or cursed energy taken into its uses
 *   exorcise     30                                  a cursed spirit that is hit rolls a Constitution save against it, or is exorcised
 *   thirdOfSlash activityId                          Dragon Bone: a third of the slashing of the last hit goes to the next attack or damage
 *   releases     activityId                          frees whoever carries an effect of this item
 *   opensVows    activityId                          opens the binding vows of its user
 *   parry        activityId                          adds the 1d6 it rolls to the AC against that attack
 *   honorable    activityId                          Honorable Death
 *   zipLimb      activityId                          holds a severed limb while its effect lasts
 *   jar          { seal, open, ability, dc, cr: 5, max: 2, auto: 1, feet: 5 }   Poison Jar
 *   restsFor     { [activityId]: { seconds, group?, places?, takes? } }   once used, it waits
 *   unfold       { throw, back, seconds }            Staff of the Python
 *   cutsBarrier  { activity, feet: 5 }               opens a hole in a weak barrier
 * On an effect, flags.jjk5e: slashThird { item, n, to }; zipped "rarm"; longer { item, feet }; sealedIn { item }; returnsAs { hp }.
 */
import { cameFrom } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
/** What the Poison Jar does with a cursed spirit of that CR: "auto" fails, "immune" succeeds, "save" rolls, "full" does not fit. Pure. */
export const jarVerdict = (cr, held, { cr: room = 5, max = 2, auto = 1 } = {}) => (cr > max ? "immune" : held + cr > room ? "full" : cr < auto ? "auto" : "save");
/** How many places of a group still rest. `marks`: world times when each one is ready. Pure. */
export const restingPlaces = (marks, now) => (marks ?? []).filter((at) => Number(at) > now);
/** Days, hours or minutes left, in the biggest whole unit. Pure. */
export function waitText(seconds) {
  const s = Math.max(1, Math.ceil(seconds));
  return s >= 86400 ? { unit: "days", n: Math.ceil(s / 86400) } : s >= 3600 ? { unit: "hours", n: Math.ceil(s / 3600) } : { unit: "minutes", n: Math.ceil(s / 60) };
}
/** The data that a cursed armor writes on the armor chosen for it. Pure. */
export function imbuedArmorUpdate(armor, source) {
  const flags = source.flags?.jjk5e ?? {}, kept = {};
  for (const key of ["ceCosts", "ceSteps", "damageReaction", "selfEffects"]) if (flags[key]) kept[key] = { ...(armor.flags?.jjk5e?.[key] ?? {}), ...flags[key] };
  return { name: `${armor.name} · ${source.name}`, "system.properties": [...new Set([...(armor.system.properties ?? []), "mgc"])],
    ...(source.system?.attunement ? { "system.attunement": source.system.attunement } : {}),
    "system.activities": { ...(armor.system.activities ?? {}), ...(source.system?.activities ?? {}) },
    "flags.jjk5e": { ...(armor.flags?.jjk5e ?? {}), ...kept, armorImbued: source.name, originalName: armor.name } };
}

export function connectGear(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, damageSource, originItem, actorToken, feetBetween, spendCE, poolValueOf, isSpirit, summons, activeEntries, limbs, setLimb, openVows, cursedUponDeath, midiActive } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.allApplicableEffects?.() ?? actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const now = () => Number(game.time?.worldTime) || 0, owned = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id) ?? null;
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const picked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;
  const cards = (name, rows) => rows.map(([value, label, note], i) => inkCard({ type: "radio", name, value, label, note, checked: !i })).join("");
  const own = (effect, id) => [...(effect?.effects ?? [])].find((e) => e.id === id || e._id === id)?.toObject?.() ?? null;
  const place = async (target, item, id, extra = {}) => {
    const data = own(item, id);
    if (!data) return null;
    delete data._id; Object.assign(data, { origin: item.uuid, transfer: false, disabled: false }); data.flags = foundry.utils.mergeObject(data.flags ?? {}, { [ID]: extra }, { inplace: false });
    const old = [...target.effects].filter((e) => e.name === data.name && cameFrom(e, item.uuid)).map((e) => e.id);
    if (old.length) await target.deleteEmbeddedDocuments("ActiveEffect", old);
    return (await target.createEmbeddedDocuments("ActiveEffect", [data]))[0] ?? null;
  };
  const critical = (options) => options?.midi?.isCritical === true || !!options?.originatingMessage?.rolls?.some?.((r) => r.isCritical === true || r.options?.isCritical === true);

  /* ---- a cursed armor is one of your armors ---- */
  onHook("createItem", async (item, _options, userId) => {
    const rule = flags(item).armorImbue, actor = item?.actor;
    if (!rule || userId !== game.user?.id || !actor?.isOwner) return;
    const types = rule.types ?? ["light", "medium", "heavy"], list = [...actor.items].filter((i) => i.type === "equipment" && types.includes(i.system?.type?.value) && !flags(i).armorImbued);
    if (!list.length) { ui.notifications.info(t("Gear.NoArmor", { name: item.name })); return; }
    const id = await askInk({ title: item.name, width: 420, action: t("Gear.Imbue"), icon: "fas fa-shield-halved", cancel: t("Gear.Later"), content: inkGroup(t("Gear.WhichArmor"), cards("armor", list.map((i) => [i.id, i.name, i.system.equipped ? t("Gear.Worn") : ""]))), read: (form) => picked(form, "armor") });
    const armor = list.find((i) => i.id === id);
    if (!armor || !actor.items.has(item.id)) return;
    const effects = [...item.effects].map((e) => ({ ...e.toObject(), origin: armor.uuid })).map((e) => (e.transfer !== false ? { ...e, disabled: false, name: item.name } : e));
    await armor.createEmbeddedDocuments("ActiveEffect", effects, { keepId: true });
    await armor.update(imbuedArmorUpdate(armor.toObject(), item.toObject()));
    await item.delete();
    ui.notifications.info(t("Gear.Ready", { name: armor.name }));
  });
  // «Any critical hit against you becomes a normal hit»: Midi reads its own flag; without it, the damage is rolled plain.
  Hooks.on("dnd5e.preRollDamageV2", quiet("no critical", (config) => {
    const list = marks();
    if (midiActive() || list.length !== 1 || config?.subject?.type !== "attack" || !(list[0].actor.flags?.["midi-qol"]?.grants?.noCritical?.all)) return;
    config.isCritical = false;
    for (const roll of config.rolls ?? []) if (roll.options) roll.options.isCritical = false;
  }));

  /* ---- what happens when the weapon hits ---- */
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!target?.isOwner || !(Number(amount) > 0) || options?.midiUndo) return;
    const { actor, item } = damageSource(options), f = flags(item);
    if (!actor || !item || actor.uuid === target.uuid) return;
    const charged = f.ropeCharge && live(actor, (_f, e) => cameFrom(e, item.uuid) && e.name === f.ropeCharge).length, crit = f.onHitCritical && critical(options);
    if (charged || crit || (f.exorcise && isSpirit(target))) await viaTech("gearHit", { actorUuid: target.uuid, itemUuid: item.uuid, crit: !!crit });
  });
  GM_EXTRA.gearHit = async ({ actorUuid, itemUuid, crit }) => {
    const target = await fromUuid(actorUuid).catch(() => null), item = await fromUuid(itemUuid).catch(() => null), actor = item?.actor, f = flags(item);
    if (!isActiveGM() || !target || !actor) return false;
    if (f.ropeCharge && live(actor, (_f, e) => cameFrom(e, item.uuid) && e.name === f.ropeCharge).length) {
      const off = [...item.effects].find((e) => flags(e).noCE), spent = (Number(item.system.uses?.spent) || 0) + 1;
      if (off) await place(target, item, off.id);
      if (spent >= 5) { await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Burnt")}</p>`); await item.delete(); return true; }
      await item.update({ "system.uses.spent": spent });
      await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Worn5", { name: esc(target.name), n: spent })}</p>`);
    }
    if (crit && f.onHitCritical?.effect) await place(target, item, f.onHitCritical.effect);
    if (crit && f.onHitCritical?.drain) {
      const room = Number(item.system.uses?.spent) || 0, roll = await new Roll(f.onHitCritical.drain).evaluate(), n = Math.min(room, roll.total, Math.floor(Number(poolValueOf(target)) || 0));
      if (n > 0 && (await spendCE(target, n, item.name)) !== false) { await item.update({ "system.uses.spent": room - n }); await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Drained", { name: esc(target.name), n })}</p>`, { rolls: [roll] }); }
    }
    if (f.exorcise && isSpirit(target) && Number(target.system?.attributes?.hp?.value) > 0) {
      const dc = Number(f.exorcise), rolls = await target.rollSavingThrow?.({ ability: "con", target: dc }, { configure: false }), total = Number([rolls].flat()[0]?.total);
      if (!Number.isFinite(total)) return false;
      if (total < dc) { await target.update({ "system.attributes.hp.value": 0 }); await target.toggleStatusEffect?.("dead", { active: true, overlay: true }); }
      await chat(target, `<p><strong>${esc(item.name)}</strong>: ${t(total < dc ? "Gear.Exorcised" : "Gear.Endures", { name: esc(target.name), n: total, dc })}</p>`);
    }
    return true;
  };
  TECH_ACTIONS.add("gearHit");

  /* ---- Dragon Bone: «a bonus to an attack or damage roll […] equal to 1/3 of the slashing damage dealt by your last attack» ---- */
  const slash = (actor, item) => live(actor, (f) => f.slashThird?.item === item?.id)[0] ?? null;
  Hooks.on("dnd5e.rollDamageV2", quiet("dragon bone", (rolls, data) => {
    const activity = data?.subject, item = owned(activity);
    if (!item?.isOwner || !flags(item).thirdOfSlash || activity.type !== "attack") return;
    const list = (Array.isArray(rolls) ? rolls : [rolls]).filter((r) => (r?.options?.type ?? "slashing") === "slashing"), extra = list.reduce((sum, r) => sum + (Number(r.options?.jjkThird) || 0), 0);
    // «Not including bonus damage from this weapon's ability».
    Promise.resolve(item.setFlag(ID, "lastSlash", Math.max(0, list.reduce((sum, r) => sum + Number(r.total || 0), 0) - extra))).catch((err) => reportError("dragon bone", err));
  }));
  const THIRD = { attack: "dnd5e.preRollAttackV2", damage: "dnd5e.preRollDamageV2" };
  for (const [to, hook] of Object.entries(THIRD)) Hooks.on(hook, quiet("dragon bone", (config) => {
    const activity = config?.subject, actor = actorOf(activity), effect = activity?.type === "attack" ? slash(actor, activity.item) : null, n = effect && flags(effect).slashThird;
    if (!n || n.to !== to || !config.rolls?.[0]) return;
    (config.rolls[0].parts ??= []).push(String(n.n));
    if (to === "damage") (config.rolls[0].options ??= {}).jjkThird = n.n;
    Promise.resolve(effect.delete()).catch((err) => reportError("dragon bone", err));
  }));

  /* ---- before anything is paid ---- */
  const again = (activity, usage, extra) => owned(activity)?.system?.activities?.get?.(activity.id)?.use({ ...usage, workflow: undefined, ...extra }, { configure: false }, {});
  const ask = (activity, usage, key, options) => { askInk({ title: activity.item.name, width: 420, cancel: t("Common.Cancel"), ...options }).then((value) => (value === null ? null : again(activity, usage, { [key]: value }))).catch((err) => reportError("cursed tool", err)); return false; };
  const entries = (actor, item) => activeEntries(summons.readRegistry(actor)).filter((e) => e.itemId === item.id);
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), item = owned(activity), f = flags(item), id = activity?.id;
    if (!item || !id || !actor?.isOwner) return;
    const rest = f.restsFor?.[id], wait = rest ? restingPlaces(f.resting?.[rest.group ?? id], now()) : [];
    if (rest && wait.length + (rest.takes ?? 1) > (rest.places ?? 1)) { const left = waitText(Math.min(...wait) - now()); return refuse("Gear.Resting", { name: item.name, time: t(`Gear.${left.unit}`, { n: left.n }) }); }
    if (f.thirdOfSlash === id) {
      const n = Math.floor((Number(f.lastSlash) || 0) / 3);
      if (!(n > 0)) return refuse("Gear.NoSlash", { name: item.name });
      if (!usage?.jjkThird) return ask(activity, usage, "jjkThird", { action: t("Gear.Sharpen"), icon: "fas fa-bone", content: inkGroup(t("Gear.Where", { n }), cards("to", [["attack", t("Gear.ToAttack")], ["damage", t("Gear.ToDamage")]])), read: (form) => picked(form, "to") });
    }
    if (f.zipLimb === id && !usage?.jjkLimb) {
      const lost = limbs.filter((l) => flags(actor).limbs?.[l.key] === "lost" && !["torso", "head"].includes(l.key));
      if (!lost.length) return refuse("Gear.NoLimb", { name: actor.name });
      return ask(activity, usage, "jjkLimb", { action: t("Gear.Zip"), icon: "fas fa-link", content: inkGroup(t("Gear.WhichLimb"), cards("limb", lost.map((l) => [l.key, t(`Limb.${l.key}`)]))), read: (form) => picked(form, "limb") });
    }
    if (f.honorable === id && !usage?.jjkSure) return ask(activity, usage, "jjkSure", { risky: true, action: t("Gear.Die"), icon: "fas fa-skull", content: `<p>${t("Gear.DieAsk", { name: esc(actor.name) })}</p>`, read: () => true });
    if (f.jar?.seal === id) {
      const list = marks(), target = list[0], me = docOf(actorToken(actor));
      if (list.length !== 1) return refuse("Contest.One");
      if (!isSpirit(target.actor)) return refuse("Gear.NotSpirit", { name: target.name });
      if (me && feetBetween(me, target) > (f.jar.feet ?? 5)) return refuse("Contest.Far", { name: target.name });
      if (jarVerdict(Number(target.actor.system?.details?.cr) || 0, (f.sealed ?? []).reduce((sum, x) => sum + Number(x.cr), 0), f.jar) === "full") return refuse("Gear.JarFull");
    }
    if (f.jar?.open === id && !(f.sealed ?? []).length) return refuse("Gear.JarEmpty");
    if (f.unfold?.back === id && !entries(actor, item).length) return refuse("Gear.NoSnake");
    if (f.cutsBarrier?.activity === id) { const me = docOf(actorToken(actor)); if (!me || !d.weakBarrier(me, f.cutsBarrier.feet)) return refuse("Gear.NoBarrier"); }
  }, { priority: -92, label: "cursed tool" });

  /* ---- after the use ---- */
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), item = owned(activity), f = flags(item), id = activity?.id;
    if (!item || !id || !actor?.isOwner) return;
    const rest = f.restsFor?.[id], called = f.parry === id ? d.eventOf?.(activity) : null;
    if (rest) { const key = rest.group ?? id; await item.setFlag(ID, `resting.${key}`, [...restingPlaces(f.resting?.[key], now()), ...Array(rest.takes ?? 1).fill(now() + rest.seconds)]); }
    if (f.opensVows === id) openVows(actor);
    if (f.releases === id) await viaTech("gearRelease", { actorUuid: actor.uuid, itemUuid: item.uuid });
    if (f.thirdOfSlash === id && usage?.jjkThird) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: item.name, img: item.img, origin: item.uuid, transfer: false, duration: { rounds: 1 }, flags: { [ID]: { slashThird: { item: item.id, n: Math.floor((Number(f.lastSlash) || 0) / 3), to: usage.jjkThird } } } })]);
    if (f.parry === id) {
      const roll = await new Roll("1d6").evaluate();
      // Against an attack that is already rolled, that roll is judged again; otherwise the bonus waits for it.
      if (!(called && await d.raised?.(activity, called, roll.total))) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${item.name} +${roll.total}`, img: item.img, origin: item.uuid, transfer: false, duration: { rounds: 1 }, changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: `+${roll.total}`, priority: 20 }], flags: { dae: { specialDuration: ["isAttacked"] } } })]);
      await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Parry", { n: roll.total, ac: Number(actor.system?.attributes?.ac?.value) || 0 })}</p>`, { rolls: [roll] });
    }
    if (f.zipLimb === id && usage?.jjkLimb) {
      // Reattached for a while: when the zipper goes, the limb is lost for the same reason as before.
      const limb = String(usage.jjkLimb), was = flags(actor).limbCauses?.[limb] ?? null;
      await setLimb(actor, limb, "ok");
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${item.name}: ${t(`Limb.${limb}`)}`, img: item.img, origin: item.uuid, transfer: false, flags: { [ID]: { zipped: limb, zippedCause: was } } })]);
    }
    if (f.honorable === id && usage?.jjkSure) await viaTech("honorableDeath", { actorUuid: actor.uuid, itemUuid: item.uuid });
    if (f.jar?.seal === id && marks()[0]) await viaTech("jarSeal", { actorUuid: actor.uuid, itemUuid: item.uuid, tokenUuid: marks()[0].uuid });
    if (f.jar?.open === id) await viaTech("jarOpen", { actorUuid: actor.uuid, itemUuid: item.uuid });
    if (f.unfold?.back === id) { for (const e of entries(actor, item)) await summons.dismiss(actor, e.id); await item.setFlag(ID, `resting.${f.unfold.throw}`, [now() + f.unfold.seconds]); }
    if (f.cutsBarrier?.activity === id) await d.cutBarrier(actor, docOf(actorToken(actor)), item, f.cutsBarrier.feet);
  });
  // The undo of a use deletes with jjkRewind: what the end of the effect would bring never happens.
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, limb = flags(effect).zipped;
    if (limb && !options?.jjkRewind && isActiveGM() && actor?.documentName === "Actor") await setLimb(actor, limb, "lost", flags(effect).zippedCause ?? null);
  });
  const onScene = (actor) => [...(docOf(actorToken(actor))?.parent?.tokens ?? canvas?.scene?.tokens ?? [])];
  GM_EXTRA.gearRelease = async ({ itemUuid, actorUuid }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = await fromUuid(actorUuid).catch(() => null);
    if (!isActiveGM() || !item || item.actor?.uuid !== actor?.uuid) return false;
    for (const tk of onScene(actor)) { const ids = [...(tk.actor?.effects ?? [])].filter((e) => cameFrom(e, item.uuid)).map((e) => e.id); if (ids.length && tk.actor.uuid !== actor.uuid) await tk.actor.deleteEmbeddedDocuments("ActiveEffect", ids); }
    return true;
  };

  /* ---- Honorable Death: «You die without any saving throws and after 5 rounds […] you return as a Vengeful Cursed Spirit» ---- */
  GM_EXTRA.honorableDeath = async ({ itemUuid, actorUuid }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = await fromUuid(actorUuid).catch(() => null);
    if (!isActiveGM() || !item || item.actor?.uuid !== actor?.uuid) return false;
    const hp = actor.system.attributes.hp, back = Math.max(Number(hp.value) || 0, Math.floor((Number(hp.max) || 0) / 2));
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: "Honorable Death", img: item.img, origin: item.uuid, transfer: false, duration: game.combat?.started ? { rounds: 5 } : { seconds: 600 }, flags: { [ID]: { returnsAs: { hp: back } } } })]);
    await actor.update({ "system.attributes.hp.value": 0 });
    await actor.toggleStatusEffect?.("dead", { active: true, overlay: true });
    return true;
  };
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, back = flags(effect).returnsAs;
    if (!back || options?.jjkRewind || !isActiveGM() || actor?.documentName !== "Actor") return;
    await actor.toggleStatusEffect?.("dead", { active: false });
    await actor.update({ "system.attributes.hp.value": back.hp });
    await chat(actor, `<p><strong>Honorable Death</strong>: ${t("Gear.Returns", { name: esc(actor.name), n: back.hp })}</p>`);
    // The change into a cursed spirit rewrites the sheet: the GM confirms it in its own window.
    if (actor.type === "character") await cursedUponDeath(actor);
  });

  /* ---- Poison Jar ---- */
  GM_EXTRA.jarSeal = async ({ itemUuid, actorUuid, tokenUuid }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = await fromUuid(actorUuid).catch(() => null), token = await fromUuid(tokenUuid).catch(() => null), target = token?.actor, f = flags(item);
    if (!isActiveGM() || !f.jar || item.actor?.uuid !== actor?.uuid || !isSpirit(target)) return false;
    const cr = Number(target.system?.details?.cr) || 0, held = f.sealed ?? [], verdict = jarVerdict(cr, held.reduce((sum, x) => sum + Number(x.cr), 0), f.jar);
    let total = null;
    if (verdict === "save") total = Number([await target.rollSavingThrow?.({ ability: f.jar.ability, target: f.jar.dc }, { configure: false })].flat()[0]?.total);
    const sealed = verdict === "auto" || (verdict === "save" && Number.isFinite(total) && total < f.jar.dc);
    // The token is hidden, never deleted: opening the jar brings it back.
    if (sealed) { await item.setFlag(ID, "sealed", [...held, { token: token.uuid, name: token.name, cr }]); await token.update({ hidden: true }); }
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t(sealed ? "Gear.Sealed" : verdict === "immune" ? "Gear.TooStrong" : "Gear.Resists", { name: esc(token.name), n: total ?? "—", cr: held.reduce((sum, x) => sum + Number(x.cr), cr) })}</p>`);
    return sealed;
  };
  GM_EXTRA.jarOpen = async ({ itemUuid, actorUuid }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = await fromUuid(actorUuid).catch(() => null), me = docOf(actorToken(actor)), held = flags(item).sealed ?? [];
    if (!isActiveGM() || item?.actor?.uuid !== actor?.uuid || !held.length) return false;
    for (const x of held) { const tk = await fromUuid(x.token).catch(() => null); if (tk) await tk.update({ hidden: false, ...(me && me.parent?.id === tk.parent?.id ? { x: me.x, y: me.y } : {}) }, { teleport: true, animate: false, jjkPush: true }); }
    await item.unsetFlag(ID, "sealed");
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Released", { names: esc(held.map((x) => x.name).join(", ")) })}</p>`);
    return true;
  };
  for (const key of ["gearRelease", "honorableDeath", "jarSeal", "jarOpen"]) TECH_ACTIONS.add(key);

  /* ---- Staff of the Python: «If the snake is reduced to 0 Hit Points, it dies […] the staff then shatters» ---- */
  onHook("jjk5e.summonEnded", async (summoner, entry) => {
    const item = entry?.state === "destroyed" && isActiveGM() ? summoner?.items?.get?.(entry.itemId) : null;
    if (!item || !flags(item).unfold) return;
    await chat(summoner, `<p><strong>${esc(item.name)}</strong>: ${t("Gear.Shattered")}</p>`);
    await item.delete();
  });

  /* ---- Chain of 1000 Miles: +60 ft while its effect lasts ---- */
  const stretch = async (effect, sign) => {
    const rule = flags(effect).longer, actor = effect?.parent, item = rule && actor?.documentName === "Actor" ? originItem(effect) : null;
    if (!item || !actor.isOwner || !isActiveGM()) return;
    const range = item.system.range ?? {}; await item.update({ "system.range.reach": Math.max(5, (Number(range.reach) || 5) + sign * rule.feet), ...(Number(range.value) ? { "system.range.value": Math.max(5, Number(range.value) + sign * rule.feet) } : {}) });
  };
  onHook("createActiveEffect", (effect) => stretch(effect, 1));
  onHook("deleteActiveEffect", (effect) => stretch(effect, -1));
}
