/**
 * JJK5e — feats that sharpen another feature (3.48): elemental riders, GG True Warstaff, Wing King Improvement, Cursed
 * Imbuement, Best Friend, Reinforced Vermin, Piercing Burst, Ley Line Extension and the lethargy of stopped time.
 * jjk5e.js calls connectMastery once.
 *
 * On an effect, flags.jjk5e:
 *   rider          { fire, pushes, ignores }   fire: damage added to the cursed energy of its origin; ignores: a damage type
 *   noReaction     true                        no reactions while it lasts
 *   ggStaff        true                        the strike of G Warstaff: one die more, 15 ft, critical range +1, two seconds on a critical
 *   bestFriend     { by }                      on the ally
 *   reinforced     { size, width, height }     a swarm one size larger, with what it had before
 *   leyLink        { by }                      it rests while the ally is over 30 ft away or at another height
 *   afterTime      id of the item's effect that follows when this one ends
 *   noActions      true                        neither actions nor bonus actions
 *   imbued         { item }                    that weapon deals necrotic damage
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { flanks } from "./jjk5e-minions.mjs";
import { SIZES } from "./jjk5e-contests.mjs";
import { moreDice } from "./jjk5e-advanced.mjs";
import { inFeet, isCopy } from "./jjk5e-base.mjs";

/**
 * The creatures a shot goes through, nearest first. Everything in feet from the shooter: `target` is a point,
 * `others` are { id, x, y, half }; `half` is half the side of the creature. Pure.
 */
export function inPath(target, others, range, limit) {
  const far = Math.hypot(target.x, target.y);
  if (!(far > 0)) return [];
  const u = { x: target.x / far, y: target.y / far };
  return others.map((o) => ({ id: o.id, along: o.x * u.x + o.y * u.y, off: Math.abs(o.x * u.y - o.y * u.x), half: o.half }))
    .filter((o) => o.along > 0 && o.along <= range && o.off < o.half).sort((a, b) => a.along - b.along).slice(0, Math.max(0, limit)).map((o) => o.id);
}

export function connectMastery(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, fxChanges, ceMod, ceAbility, ceDC, liveWard, hasFeatureNamed, actorToken, feetBetween, tokenCenter, baseName, originActor, isRawCE, updateActivity, summonTokens, tokenSize } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor), prof = (actor) => Number(actor?.system?.attributes?.prof) || 0;
  const itemNamed = (actor, name) => [...(actor?.items ?? [])].find((i) => baseName(i) === name && i.type === "feat") ?? null;
  const cursed = (activity) => !!flags(activity?.item).technique || isRawCE(activity?.item, activity?.id);
  const effectOf = (item, id, extra = {}) => { const e = item?.effects?.get?.(id); if (!e) return null; const { _id, ...data } = e.toObject(); return fxData({ ...data, transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), ...extra } } }); };

  /* ---- elemental riders of Cursed Energy Trait Mastery ---- */
  Hooks.on("preCreateActiveEffect", quiet("rider", (effect) => {
    const target = effect?.parent, rule = flags(effect).rider, by = rule && target?.documentName === "Actor" ? originActor(effect) : null;
    // «These effects stack up to your proficiency bonus.»
    if (by && live(target, (f, e) => f.rider && e.name === effect.name && originActor(e)?.uuid === by.uuid).length >= prof(by)) return false;
  }));
  Hooks.on("dnd5e.preCalculateDamage", quiet("rider", (actor, damages, options) => {
    if (!Array.isArray(damages) || options?.isHealing) return;
    const activity = options?.originatingMessage?.getAssociatedActivity?.(), by = actorOf(activity), rows = by ? live(actor, (f, e) => f.rider && originActor(e)?.uuid === by.uuid) : [];
    if (!rows.length || !damages.some((x) => Number(x.value) > 0 && !/healing|temphp|maximum/.test(x.type))) return;
    const fire = cursed(activity) ? rows.reduce((n, e) => n + (Number(flags(e).rider.fire) || 0), 0) : 0, types = rows.map((e) => flags(e).rider.ignores).filter(Boolean);
    if (fire) damages.push({ value: fire, type: "fire", properties: new Set() });
    if (types.length && options.ignore !== true) {
      options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {};
      if (options.ignore.resistance !== true) options.ignore.resistance = new Set([...(options.ignore.resistance instanceof Set ? options.ignore.resistance : []), ...types]);
    }
  }));
  onHook("createActiveEffect", async (effect) => {
    const target = effect?.parent, rule = flags(effect).rider;
    if (!isActiveGM() || target?.documentName !== "Actor") return;
    if (flags(effect).noReaction && game.combat?.started) await midiReaction(target);
    if (!rule?.pushes) return;
    const by = originActor(effect), item = await fromUuid(effect.origin).catch(() => null), activity = item?.system?.activities?.get?.(Object.keys(flags(item).forcedMove ?? {})[0]), token = docOf(actorToken(target));
    if (by && activity && token) await GM_EXTRA.forcedMove({ actorUuid: by.uuid, activityUuid: activity.uuid, results: [{ uuid: token.uuid, failed: true }] });
    await target.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
  });
  const midiReaction = (actor) => (game.modules.get("midi-qol")?.active ? actor.setFlag("midi-qol", "actions.reaction", true).catch(() => null) : null);
  Hooks.on("updateCombat", (combat, changes) => {
    // Midi-QOL gives the reaction back at the start of each turn: it is taken again after that.
    const actor = isActiveGM() && combat?.started && ("turn" in (changes ?? {}) || "round" in (changes ?? {})) ? combat.combatant?.actor : null;
    if (live(actor, (f) => f.rider && f.noReaction).length) setTimeout(() => midiReaction(actor), 400);
  });

  /* ---- GG True Warstaff ---- */
  const STRIKE = "ZZWjjnXYDzLGYzpe", gg = (activity) => (activity?.id === STRIKE && live(actorOf(activity), (f) => f.ggStaff).length ? actorOf(activity) : null);
  onHook("dnd5e.preUseActivity", (activity) => { const actor = gg(activity); if (actor) updateActivity(actor, activity, { "range.value": "15", "range.units": "ft", "range.override": true }); }, { priority: -20, label: "gg warstaff" });
  Hooks.on("dnd5e.preRollAttackV2", quiet("gg warstaff", (config) => { if (gg(config?.subject)) for (const roll of config.rolls ?? []) roll.options = { ...(roll.options ?? {}), criticalSuccess: (Number(roll.options?.criticalSuccess) || 20) - 1 }; }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("gg warstaff", (config) => { const roll = config?.rolls?.[0]; if (roll?.parts?.length && gg(config.subject)) roll.parts = [moreDice(roll.parts[0], 1), ...roll.parts.slice(1)]; }));
  const CRITICAL = new Map();
  Hooks.on("dnd5e.rollAttackV2", quiet("gg critical", (rolls, data) => {
    const actor = gg(data?.subject), roll = [rolls].flat()[0];
    if (!actor?.isOwner) return;
    const was = CRITICAL.get(actor.uuid);
    CRITICAL.set(actor.uuid, roll?.isCritical ? stamp() : null);
    if (roll?.isCritical) actor.setFlag(ID, "twoSeconds", stamp()).catch((err) => reportError("gg critical", err));
    else if (was || flags(actor).twoSeconds) actor.unsetFlag(ID, "twoSeconds").catch((err) => reportError("gg critical", err));
  }));
  // «When you score a critical hit against a creature, you gain 2 seconds instead of 1.»
  onHook("createActiveEffect", async (effect) => {
    const target = effect?.parent, by = flags(effect).mangaPanel && !flags(effect).secondPanel && isActiveGM() && target?.documentName === "Actor" ? originActor(effect) : null;
    if (!by || !flags(by).twoSeconds || flags(by).twoSeconds !== stamp()) return;
    await by.unsetFlag(ID, "twoSeconds");
    const { _id, ...data } = effect.toObject();
    await target.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), secondPanel: true } } })]);
  });

  /* ---- Wing King Improvement: evasion, and a Rot technique as a bonus action ---- */
  const WINGS = "xJ0az6DjMDaOX5hi";
  Hooks.on("preCreateActiveEffect", quiet("wing king", (effect) => {
    const actor = effect?.parent;
    if (actor?.documentName !== "Actor" || effect.name !== "Wing King" || !itemNamed(actor, "Wing King Improvement")) return;
    const data = effect.toObject(), rows = data.system?.changes?.length ? data.system.changes : data.changes ?? [];
    if (!rows.some((c) => c.key === "flags.midi-qol.superSaver.dex")) effect.updateSource(fxChanges([...rows.map(({ key, mode, value, priority, type }) => ({ key, mode: mode ?? ({ add: 2, override: 5, multiply: 1, custom: 0 }[type] ?? 0), value, priority })), { key: "flags.midi-qol.superSaver.dex", mode: 0, value: "1", priority: 20 }]));
  }));
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity); if (activity?.id === WINGS && actor?.isOwner) await actor.setFlag(ID, "rotBonus", stamp()); });
  const rotBonus = (activity) => { const actor = actorOf(activity); return flags(activity?.item).technique === "Rot" && baseName(activity.item) === "Rot Techniques" && flags(actor).rotBonus === stamp() ? actor : null; };
  const ROT = new Set();
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = rotBonus(activity);
    if (!actor || activity.activation?.type !== "action") return;
    ROT.add(`${actor.uuid}|${activity.id}`);
    updateActivity(actor, activity, { "activation.type": "special", "activation.override": true });
  }, { priority: -85, label: "wing king" });
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity); if (activity?.id && ROT.delete(`${actor?.uuid}|${activity.id}`) && actor?.isOwner) await actor.unsetFlag(ID, "rotBonus"); });

  /* ---- Cursed Imbuement: a natural 1, and the object it charges ---- */
  onHook("dnd5e.rollAttackV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), item = activity?.item, roll = [rolls].flat()[0], die = roll?.d20?.total ?? roll?.dice?.find?.((x) => x.faces === 20)?.total;
    if (Number(die) !== 1 || item?.type !== "weapon" || !actor?.isOwner || flags(item).technique || activity.ability !== ceAbility(actor) || !hasFeatureNamed(actor, "Cursed Imbuement")) return;
    const unarmed = activity.attack?.type?.classification === "unarmed";
    // Curse Enhanced Body gives unarmed strikes the same modifier with no risk.
    if (unarmed && hasFeatureNamed(actor, "Curse Enhanced Body")) return;
    const check = await new Roll(`1d20 + ${ceMod(actor)}`).evaluate(), dc = ceDC(actor), failed = check.total < dc;
    if (failed && unarmed) await actor.applyDamage([{ value: 1, type: "necrotic" }]);
    else if (failed) await item.update({ "system.equipped": false, [`flags.${ID}.shattered`]: true });
    await chat(actor, `<p><strong>Cursed Imbuement</strong>: ${t(failed ? (unarmed ? "Mastery.Burned" : "Mastery.Shattered") : "Mastery.Held", { item: esc(item.name), total: check.total, dc })}</p>`, { rolls: [check] });
  });
  // Equipping it again says that it has been repaired.
  onHook("updateItem", async (item, changes, _options, userId) => { if (userId === game.user?.id && flags(item).shattered && changes?.system?.equipped === true) await item.unsetFlag(ID, "shattered"); });
  const IMBUE = "9oDXUcz09THGyoVb", AIMING = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (activity?.type !== "attack" || !flags(activity.item).shattered || usage?.jjkImbue) return;
    return refuse("Mastery.Broken", { item: activity.item.name, name: actor?.name ?? "" });
  }, { priority: -98, label: "shattered weapon" });
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), weapons = activity?.id === IMBUE && actor?.isOwner && !usage?.jjkImbue ? [...actor.items].filter((i) => i.type === "weapon" && (!flags(i).technique || flags(i).conjured) && !flags(i).shattered) : null;
    if (!weapons) return;
    // Without a weapon it is another kind of object: the table keeps it.
    if (!weapons.length || AIMING.has(actor.uuid)) return weapons.length ? false : undefined;
    AIMING.add(actor.uuid);
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    askInk({ title: activity.item.name, width: 440, action: t("Mastery.Imbue"), icon: "fas fa-droplet", cancel: t("Common.Cancel"), content: inkGroup(t("Mastery.Object"), [...weapons.map((i, n) => inkCard({ type: "radio", name: "weapon", value: i.id, label: i.name, note: i.system?.equipped ? t("Mastery.Equipped") : "", checked: !n })), inkCard({ type: "radio", name: "weapon", value: "", label: t("Mastery.OtherObject"), note: t("Mastery.OtherNote") })].join("")),
      check: () => ({ text: t("Mastery.ImbueHint") }), read: (form) => ({ id: [...form.querySelectorAll('input[name="weapon"]')].find((x) => x.checked)?.value ?? "" }) })
      .then((made) => (made ? original?.use({ ...usage, workflow: undefined, jjkImbue: made }, { configure: false }, {}) : null)).catch((err) => reportError("imbue", err)).finally(() => AIMING.delete(actor.uuid));
    return false;
  }, { priority: -91, label: "imbue" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), weapon = activity?.id === IMBUE && actor?.isOwner && usage?.jjkImbue?.id ? actor.items.get(usage.jjkImbue.id) : null;
    if (weapon) await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `Cursed Imbuement: ${weapon.name}`, img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: { rounds: 10, seconds: 60 }, flags: { [ID]: { imbued: { item: weapon.id } } } })]);
  });
  Hooks.on("dnd5e.preRollDamageV2", quiet("imbued weapon", (config) => {
    const activity = config?.subject, actor = actorOf(activity);
    if (activity?.type !== "attack" || !activity.item?.id || !live(actor, (f) => f.imbued?.item === activity.item.id).length) return;
    const roll = config.rolls?.[0];
    if (roll) roll.options = { ...(roll.options ?? {}), type: "necrotic", types: ["necrotic"] };
  }));

  /* ---- Maximum: Best Friend ---- */
  const friendOf = (actor, tokens) => tokens.find((tk) => live(tk.actor, (f) => f.bestFriend?.by === actor?.uuid).length) ?? null;
  onHook("dnd5e.preUseActivity", (activity) => {
    const mine = docOf(actorToken(actorOf(activity))), list = targets();
    if (activity?.id && flags(activity.item).befriend === activity.id && (list.length !== 1 || list[0].actor.uuid === actorOf(activity).uuid || Number(list[0].disposition) !== Number(mine?.disposition))) return refuse("Mastery.OneAlly");
  }, { priority: -91, label: "best friend" });
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity), [token] = activity?.id && flags(activity.item).befriend === activity.id && actor?.isOwner ? targets() : []; if (token) await viaTech("befriend", { actorUuid: actor.uuid, itemId: activity.item.id, tokenUuid: token.uuid }); });
  GM_EXTRA.befriend = async ({ actorUuid, itemId, tokenUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), token = await fromUuid(tokenUuid).catch(() => null);
    if (!token?.actor || !flags(item).befriend) return false;
    for (const tk of token.parent?.tokens ?? []) { const old = live(tk.actor, (f) => f.bestFriend?.by === actor.uuid).map((e) => e.id); if (old.length) await tk.actor.deleteEmbeddedDocuments("ActiveEffect", old); }
    await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Mastery.Friend", { name: actor.name }), img: item.img, origin: item.uuid, transfer: false, disabled: false, flags: { [ID]: { bestFriend: { by: actor.uuid } } } })]);
    return true;
  };
  TECH_ACTIONS.add("befriend");
  onHook("deleteCombat", async (combat) => { if (isActiveGM()) for (const c of combat?.combatants ?? []) { const ids = live(c.actor, (f) => f.bestFriend).map((e) => e.id); if (ids.length) await c.actor.deleteEmbeddedDocuments("ActiveEffect", ids); } });
  /** «Swapping your Best Friend has no cost.» */
  const freeSwap = (actor, activity) => !!(activity?.id && flags(activity.item).tokenSwap?.[activity.id] && itemNamed(actor, "Maximum: Best Friend") && friendOf(actor, targets()));
  /** The critical range of the attack after a swap of the friend with an ally that an enemy had in reach. */
  const friendCritical = (actor, swaps, wasInMelee) => (swaps.some((pair) => { const friend = friendOf(actor, pair), other = friend && pair.find((tk) => tk.id !== friend.id); return other && Number(other.disposition) === Number(friend.disposition) && wasInMelee(other); }) ? 3 : 0);
  // Midi-QOL spends the advantage of the swap before the attack is rolled: the range is read ahead of that.
  const WIDE = new Map();
  Hooks.on("midi-qol.preAttackRoll", quiet("best friend", (workflow) => { const n = Number(flags(workflow?.actor).applauseAdvantage?.crit) || 0; if (n) WIDE.set(workflow.actor.uuid, n); else WIDE.delete(workflow?.actor?.uuid); }));
  Hooks.on("dnd5e.preRollAttackV2", quiet("best friend", (config) => { const actor = actorOf(config?.subject), n = WIDE.get(actor?.uuid) ?? (Number(flags(actor).applauseAdvantage?.crit) || 0); WIDE.delete(actor?.uuid); if (n) for (const roll of config.rolls ?? []) roll.options = { ...(roll.options ?? {}), criticalSuccess: (Number(roll.options?.criticalSuccess) || 20) - n }; }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("best friend flank", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0], [target, ...more] = targets(), mine = docOf(actorToken(actor));
    if (!roll || !target || more.length || !mine || activity?.type !== "attack" || activity.attack?.type?.value === "ranged" || feetBetween(mine, target) > 5) return;
    const all = [...(target.parent?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && Number(tk.actor.system?.attributes?.hp?.value) > 0), size = Number(target.parent?.grid?.size) || 100, at = (tk) => { const c = tokenCenter(tk); return { x: c.x / size, y: c.y / size }; };
    const across = (tk) => tk && tk.id !== mine.id && feetBetween(tk, target) <= 5 && flanks(at(mine), at(tk), at(target));
    const owners = live(actor, (f) => f.bestFriend).map((e) => all.find((tk) => tk.actor.uuid === flags(e).bestFriend.by)), friend = itemNamed(actor, "Maximum: Best Friend") ? friendOf(actor, all) : null;
    const bonus = across(friend) ? prof(actor) : Math.max(0, ...owners.filter(across).map((tk) => prof(tk.actor)));
    if (bonus) (roll.parts ??= []).push(String(bonus));
  }));

  /* ---- Reinforced Vermin ---- */
  const swarmOf = (actor) => { const [token, ...more] = targets(); return token && !more.length && summonTokens(actor).some((tk) => tk.id === token.id) && /swarm/i.test(token.actor.name) ? token : null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!activity?.id || flags(activity.item).reinforce !== activity.id) return;
    const token = swarmOf(actorOf(activity));
    if (!token) return refuse("Mastery.OneSwarm");
    if (live(token.actor, (f) => f.reinforced).length) return refuse("Mastery.Reinforced", { name: token.name });
  }, { priority: -91, label: "reinforced vermin" });
  onHook("dnd5e.postUseActivity", async (activity) => { const actor = actorOf(activity), token = activity?.id && flags(activity.item).reinforce === activity.id && actor?.isOwner ? swarmOf(actor) : null; if (token) await viaTech("reinforce", { actorUuid: actor.uuid, itemId: activity.item.id, tokenUuid: token.uuid }); });
  GM_EXTRA.reinforce = async ({ actorUuid, itemId, tokenUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), token = await fromUuid(tokenUuid).catch(() => null), swarm = token?.actor;
    if (!swarm || !flags(item).reinforce || !summonTokens(actor).some((tk) => tk.id === token.id) || live(swarm, (f) => f.reinforced).length) return false;
    const was = { size: swarm.system.traits?.size ?? "med", width: Number(token.width) || 1, height: Number(token.height) || 1 }, next = SIZES[Math.min(SIZES.length - 1, Math.max(0, SIZES.indexOf(was.size)) + 1)], side = tokenSize(next);
    await swarm.createEmbeddedDocuments("ActiveEffect", [fxData({ name: item.name, img: item.img, origin: item.uuid, transfer: false, disabled: false, duration: { rounds: 10, seconds: 60 }, flags: { [ID]: { reinforced: { ...was, token: token.uuid } } } })]);
    await swarm.update({ "system.traits.size": next });
    await token.update({ width: side, height: side });
    return true;
  };
  TECH_ACTIONS.add("reinforce");
  Hooks.on("dnd5e.preRollDamageV2", quiet("reinforced vermin", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0], name = String(activity?.item?.name ?? "");
    // «an additional 2 damage dice on a successful Bites attack (only +1 if bloodied)»
    if (roll?.parts?.length && /^Bites/.test(name) && live(actor, (f) => f.reinforced).length) roll.parts = [moreDice(roll.parts[0], /bloodied/i.test(name) ? 1 : 2), ...roll.parts.slice(1)];
  }));

  /* ---- Piercing Burst: whoever is in the path of the shot ---- */
  const SHOT = new Map();
  Hooks.on("dnd5e.preRollAttackV2", quiet("piercing burst", (config) => {
    const activity = config?.subject, actor = actorOf(activity), [target, ...more] = targets(), mine = docOf(actorToken(actor));
    SHOT.delete(actor?.uuid);
    if (!actor?.isOwner || !target || more.length || !mine || activity.attack?.type?.value !== "ranged" || !itemNamed(actor, "Piercing Burst") || !live(actor, (f, e) => e.name === "Piercing shot").length) return;
    const scene = target.parent, deck = inFeet(Number(scene?.grid?.distance) || 5, scene), foot = (Number(scene?.grid?.size) || 100) / deck, a = tokenCenter(mine), at = (tk) => { const c = tokenCenter(tk); return { x: (c.x - a.x) / foot, y: (c.y - a.y) / foot }; };
    const range = Math.max(Number(activity.range?.value) || 0, Number(activity.range?.long) || 0, feetBetween(mine, target)), rows = [...scene.tokens].filter((tk) => !isCopy(tk) && tk.id !== mine.id && tk.id !== target.id && tk.actor && !tk.hidden && Number(tk.disposition) !== Number(mine.disposition) && Number(tk.actor.system?.attributes?.hp?.value) > 0);
    const ids = inPath(at(target), rows.map((tk) => ({ id: tk.id, ...at(tk), half: (Number(tk.width) || 1) * deck / 2 })), range, prof(actor));
    if (ids.length) SHOT.set(actor.uuid, { activity: activity.id, item: activity.item.id, tokens: ids.map((id) => scene.tokens.get(id)), hit: null, stamp: stamp() });
  }));
  onHook("dnd5e.rollAttackV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), shot = SHOT.get(actor?.uuid), roll = [rolls].flat()[0];
    if (!shot || shot.activity !== activity.id || shot.item !== activity.item?.id || !roll) return;
    shot.hit = shot.tokens.filter((tk) => !roll.isFumble && (roll.isCritical || roll.total >= Number(tk.actor.system?.attributes?.ac?.value)));
    await chat(actor, `<p><strong>Piercing Burst</strong>: ${shot.hit.length ? t("Mastery.Through", { names: esc(shot.hit.map((tk) => tk.name).join(", ")) }) : t("Mastery.ThroughNone")}</p>`);
  });
  onHook("dnd5e.rollDamageV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), shot = SHOT.get(actor?.uuid), list = [rolls].flat().filter(Boolean);
    if (!shot?.hit?.length || shot.activity !== activity.id || shot.item !== activity.item?.id || shot.stamp !== stamp() || !list.length) return;
    SHOT.delete(actor.uuid);
    await viaTech("pierce", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokens: shot.hit.map((tk) => tk.uuid), damages: list.map((r) => ({ value: Number(r.total) || 0, type: r.options?.type ?? "piercing" })) });
  });
  GM_EXTRA.pierce = async ({ actorUuid, activityUuid, tokens = [], damages = [] }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), activity = await fromUuid(activityUuid).catch(() => null);
    if (!itemNamed(actor, "Piercing Burst") || actorOf(activity)?.uuid !== actorUuid || !damages.every((x) => Number.isFinite(x.value) && x.value >= 0)) return false;
    for (const uuid of tokens.slice(0, prof(actor))) await (await fromUuid(uuid).catch(() => null))?.actor?.applyDamage(damages.map((x) => ({ ...x })));
    return true;
  };
  TECH_ACTIONS.add("pierce");

  /* ---- Ley Line Extension: it rests while the ally is far or off the ground ---- */
  async function syncLey(scene) {
    if (!isActiveGM()) return;
    for (const token of scene?.tokens ?? []) for (const effect of [...(token.actor?.effects ?? [])].filter((e) => flags(e).leyLink)) {
      const by = originActor(effect), source = [...scene.tokens].find((tk) => tk.actor?.uuid === by?.uuid);
      if (!by || !live(by, (f, e) => /^Ley Line( —|$)/.test(e.name)).length) { await token.actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]); continue; }
      const out = !source || feetBetween(source, token) > 30 || (Number(source.elevation) || 0) !== (Number(token.elevation) || 0);
      if (effect.disabled !== out) await effect.update({ disabled: out });
    }
  }
  onHook("updateToken", (token, changes) => (["x", "y", "elevation"].some((key) => key in (changes ?? {})) ? syncLey(token.parent) : null));
  onHook("deleteActiveEffect", (effect) => (/^Ley Line( —|$)/.test(effect?.name ?? "") && effect.parent?.documentName === "Actor" ? syncLey(docOf(actorToken(effect.parent))?.parent) : null));

  /* ---- stopped time ends: speed 0 and no actions ---- */
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, id = flags(effect).afterTime;
    if (!id || options?.jjkRewind || !isActiveGM() || actor?.documentName !== "Actor") return;
    const item = await fromUuid(effect.origin).catch(() => null), data = item?.actor?.uuid === actor.uuid ? effectOf(item, id) : null;
    if (data && !live(actor, (_f, e) => e.name === data.name).length) await actor.createEmbeddedDocuments("ActiveEffect", [data]);
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const effect = ["action", "bonus"].includes(activity?.activation?.type) ? live(actorOf(activity), (f) => f.noActions)[0] : null;
    if (effect) return refuse("Mastery.NoActions", { name: effect.name });
  }, { priority: -98, label: "lethargy" });

  return { freeSwap, friendCritical, stopsReaction: (actor) => live(actor, (f) => f.noReaction).length > 0 };
}
