/**
 * JJK5e — Limitless and Dark and Light (3.46): the Blue that stays and pulls, the Purple made from it, the practice of the Six
 * Eyes, the flare nobody blind to light suffers, the light of a construct and the end of an aura. jjk5e.js calls
 * connectSpaceLight once.
 *
 * On an item, flags.jjk5e:
 *   blueStays      { activity, grappled, restrained }   the Blue at Maximum Output, and its effects for whoever starts a turn in it
 *   needsBlue      [activityId]                         it needs one of the user's Blues on the scene, and its area goes there
 *   practice       activityId                           Six Eyes: a success towards optimizing Infinity
 *   needsBlindable [activityId]                         useless against a creature that cannot be blinded
 *   lineMove       [activityId]                         the user goes to the end of its line
 *   dispelsDark    { activityId: feet }                 magical darkness that reaches so close to the user ends
 *   magicDarkness  [activityId]                         its area is magical darkness (as is that of the spell Darkness)
 * On an effect, flags.jjk5e.tokenLight = { bright, dim }: the tokens of its bearer shine while it lasts.
 */
import { cameFrom, centredShape, movedShape, turnStep } from "./jjk5e-base.mjs";
import { spaceTaken } from "./jjk5e-feat-wiring.mjs";

export const MONTH = 30 * 24 * 3600, PRACTICE = 12;
/** One success a month at most; twelve and Infinity costs nothing. Pure. */
export const practiceWait = (last, now) => (Number.isFinite(last) ? Math.max(0, Math.ceil((last + MONTH - now) / 86400)) : 0);
/** The highest total of a roll that has already been made. Pure over { total, dice: [{ number, faces, total }] }. */
export const highest = (roll) => (Number(roll?.total) || 0) + (roll?.dice ?? []).reduce((n, die) => n + (Number(die.number) || 0) * (Number(die.faces) || 0) - (Number(die.total) || 0), 0);
/** Centre and reach, in feet, of an area of the scene: a Foundry 14 region or a measured template. Pure. */
export function areaOf(area, pxPerFoot) {
  const shape = centredShape(area?.shapes?.[0] ?? area, Number(area?.parent?.grid?.size) || 100), x = Number(shape?.x), y = Number(shape?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const px = Number(shape.radius ?? shape.radiusX);
  return { x, y, feet: Number.isFinite(px) && pxPerFoot > 0 ? Math.round(px / pxPerFoot) : Number(area.distance ?? shape.distance) || 0 };
}
/** The two ends of a line of the scene, in pixels: a Foundry 14 region or a measured template. Null for anything else. Pure. */
export function lineOf(area, pxPerFoot) {
  const shape = area?.shapes?.[0] ?? area, length = area?.shapes?.length ? Number(shape.length) : Number(shape?.distance) * pxPerFoot, angle = Number(shape?.rotation ?? shape?.direction) * Math.PI / 180, x = Number(shape?.x), y = Number(shape?.y);
  if ((shape?.type ?? shape?.t) !== "line" && shape?.t !== "ray") return null;
  return [x, y, length, angle].every(Number.isFinite) && length > 0 ? { x, y, length, dx: Math.cos(angle), dy: Math.sin(angle) } : null;
}
/** The points where a token of `size` pixels can stop on a line, from its end back to its start. Pure. */
export const stopsOf = (line, size) => Array.from({ length: Math.max(0, Math.floor(line.length / size)) }, (_, i) => line.length - size * (i + 0.5)).map((far) => ({ x: line.x + line.dx * far, y: line.y + line.dy * far }));

export function connectSpaceLight(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, GM_EXTRA, fxData, jjkRollData, characterLevel, tokenCenter, pxPerFoot, concentrating, infinityStops, spellTargets, originItem } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const areasOf = (scene, uuid) => [...(scene?.regions ?? []), ...(scene?.templates ?? [])].filter((a) => a.flags?.dnd5e?.activity === uuid || a.flags?.dnd5e?.origin === uuid);
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };

  /* ---- Lapse Blue at Maximum Output: «a creature that starts their turn in range must make the saving throw» ---- */
  const DONE = new Set();
  const once = (key) => { if (DONE.has(key)) return false; DONE.add(key); if (DONE.size > 300) DONE.delete(DONE.values().next().value); return true; };
  const bluesOn = (scene) => [...new Map([...(scene?.tokens ?? [])].filter((tk) => tk.actor).map((tk) => [tk.actor.uuid, tk.actor])).values()].flatMap((caster) => [...(caster.items ?? [])].filter((i) => flags(i).blueStays && concentrating(caster, i)).map((item) => {
    const rule = flags(item).blueStays, activity = item.system?.activities?.get?.(rule.activity), area = activity && areasOf(scene, activity.uuid).at(-1), at = area && areaOf(area, pxPerFoot(scene));
    return at ? { caster, item, rule, activity, at } : null;
  }).filter(Boolean));
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const token = docOf(combat.combatant?.token), victim = token?.actor, scene = token?.parent;
    if (!victim || !(Number(victim.system?.attributes?.hp?.value) > 0)) return;
    for (const { caster, item, rule, activity, at } of bluesOn(scene)) {
      const c = tokenCenter(token), far = Math.hypot(c.x - at.x, c.y - at.y) / pxPerFoot(scene);
      if (caster.uuid === victim.uuid || far > at.feet || !once(`${combat.id}:${combat.round}:${combat.turn}:${item.uuid}`)) continue;
      if (await infinityStops?.(victim, item.name)) continue;
      const dc = Number(jjkRollData(caster).cedc) || 10, rolls = await victim.rollSavingThrow({ ability: "str", target: dc }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
      if (!Number.isFinite(total)) continue;
      // Five feet of reach for each CE spent: the size of the area says how many dice it has.
      const roll = await new Roll(`${2 + Math.max(1, Math.round(at.feet / 5))}d8`).evaluate(), failed = total < dc, worst = total <= dc - 5 && characterLevel(caster) >= 11;
      const amount = worst ? highest(roll) : failed ? roll.total : Math.floor(roll.total / 2);
      await chat(caster, `<p><strong>${esc(item.name)}</strong>: ${t(failed ? "Space.BluePulls" : "Space.BlueHeld", { name: esc(token.name), n: amount })}</p>`, { rolls: [roll] });
      await victim.applyDamage([{ value: amount, type: "force" }]);
      if (!failed) continue;
      const wanted = [rule.grappled, ...(worst ? [rule.restrained] : [])].map((id) => item.effects.get(id)).filter((e) => e && ![...victim.effects].some((x) => cameFrom(x, item.uuid) && x.name === e.name));
      if (wanted.length) await victim.createEmbeddedDocuments("ActiveEffect", wanted.map((e) => { const { _id, ...data } = e.toObject(); return fxData({ ...data, transfer: false, disabled: false, origin: item.uuid }); }));
      await GM_EXTRA.forcedMove?.({ actorUuid: caster.uuid, activityUuid: activity.uuid, results: [{ uuid: token.uuid, failed: true }], center: { x: at.x, y: at.y } });
    }
  });

  /* ---- Delayed Purple: made where a Blue is ---- */
  const blueOf = (actor, scene = canvas?.scene) => { const item = [...(actor?.items ?? [])].find((i) => flags(i).lapseBlue), rule = flags(item).lapseBlue; return rule ? [rule.cast, rule.maximum].flatMap((id) => areasOf(scene, item.system?.activities?.get?.(id)?.uuid)).at(-1) ?? null : null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    if ((flags(activity?.item).needsBlue ?? []).includes?.(activity.id) && !blueOf(actorOf(activity))) return refuse("Space.NoBlue");
    // «If it is within range»: as far as the cone of the Red goes.
    const red = activity?.id && flags(activity.item).blueWithin, blue = red && areaOf(blueOf(actorOf(activity)), 1), me = blue && docOf(d.actorToken(actorOf(activity)));
    if (me && Math.hypot(blue.x - tokenCenter(me).x, blue.y - tokenCenter(me).y) / pxPerFoot(me.parent) > red.feet + (characterLevel(actorOf(activity)) >= red.level ? red.more : 0) + 2.5) return refuse("Space.BlueFar");
  }, { priority: -85, label: "delayed purple" });
  const centreOnBlue = quiet("delayed purple", (area) => {
    let activity = null;
    try { activity = fromUuidSync(area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin ?? ""); } catch { return; }
    if (!(flags(activity?.item).needsBlue ?? []).includes?.(activity?.id)) return;
    const at = areaOf(blueOf(actorOf(activity), area.parent ?? canvas?.scene), 1);
    if (at) area.updateSource(area.shapes?.length ? { shapes: area.toObject().shapes.map((s) => { const own = centredShape(s, Number(area.parent?.grid?.size) || 100); return s.type === "emanation" ? movedShape(s, { x: at.x - own.x, y: at.y - own.y }) : { ...s, x: at.x, y: at.y }; }) } : { x: at.x, y: at.y });
  });
  for (const name of ["preCreateRegion", "preCreateMeasuredTemplate"]) Hooks.on(name, centreOnBlue);

  /* ---- Six Eyes: «once per month during a long rest, you can make a DC 20 Arcana check» ---- */
  const now = () => Number(game.time?.worldTime) || 0;
  const optimized = (actor) => Number(actor?.getFlag?.(ID, "infinityPractice")?.n) >= PRACTICE;
  const isInfinity = (activity) => flags(activity?.item).technique === "Limitless" && (flags(activity.item).originalName ?? activity.item.name) === "Infinity";
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (activity?.id && flags(activity.item).practice === activity.id) {
      const wait = practiceWait(actor?.getFlag?.(ID, "infinityPractice")?.at, now());
      return optimized(actor) ? refuse("Space.Optimized") : wait ? refuse("Space.Wait", { n: wait }) : !d.hasRCT(actor) ? refuse("Space.NeedsRCT") : undefined;
    }
    // «You no longer need to spend reactions or cursed energy to nullify attacks using Infinity.»
    if (isInfinity(activity) && activity.activation?.type === "reaction" && optimized(actor)) d.updateOutputActivity(actor, activity, { "activation.type": "special", "activation.override": true });
  }, { priority: -85, label: "infinity practice" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).practice !== activity.id || !actor?.isOwner) return;
    const rolls = await actor.rollSkill({ skill: "arc", target: 20 }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
    if (!Number.isFinite(total)) return;
    const n = Math.min(PRACTICE, (Number(actor.getFlag(ID, "infinityPractice")?.n) || 0) + Number(total >= 20));
    await actor.setFlag(ID, "infinityPractice", { n, at: now() });
    await chat(actor, `<p>${t(n >= PRACTICE ? "Space.OptimizedNow" : total >= 20 ? "Space.Practised" : "Space.NotPractised", { n, of: PRACTICE })}</p>`);
  });

  /* ---- Unlimited Void: the save of each minute, and Greater Restoration ---- */
  onHook("updateWorldTime", async () => {
    if (!isActiveGM()) return;
    const actors = new Map([...(game.scenes ?? [])].flatMap((s) => [...(s.tokens ?? [])]).filter((tk) => tk.actor).map((tk) => [tk.actor.uuid, tk.actor]));
    for (const actor of actors.values()) for (const effect of [...(actor.effects ?? [])]) {
      const rule = flags(effect).unlimitedVoidSave;
      if (!Number.isFinite(rule?.next) || rule.next > now()) continue;
      const item = originItem(effect), sleep = [...(item?.effects ?? [])].find((e) => [...(e.statuses ?? [])].includes("unconscious"));
      const out = await d.minuteSave(effect), asleep = [...actor.effects].filter((e) => sleep && e.name === sleep.name);
      if (out === true && asleep.length) await actor.deleteEmbeddedDocuments("ActiveEffect", asleep.map((e) => e.id));
      // «Fall unconscious for 1 minute»: another failed save, another minute.
      else if (out === "retry" && sleep) {
        if (asleep.length) await actor.deleteEmbeddedDocuments("ActiveEffect", asleep.map((e) => e.id));
        const { _id, ...data } = sleep.toObject();
        await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: effect.origin })]);
      }
    }
  });
  GM_EXTRA.voidRestored = async ({ targetUuid }) => {
    const target = await fromUuid(targetUuid).catch(() => null), ids = [...(target?.effects ?? [])].filter((e) => flags(e).unlimitedVoidSave || /^Unlimited Void/.test(e.name)).map((e) => e.id);
    if (!ids.length) return false;
    await target.deleteEmbeddedDocuments("ActiveEffect", ids);
    await chat(target, `<p>${t("Space.Restored", { name: esc(target.name) })}</p>`);
    return true;
  };
  d.TECH_ACTIONS.add("voidRestored");
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), item = activity?.item;
    if (item?.type !== "spell" || !actor?.isOwner || !(item.system?.identifier === "greater-restoration" || /^greater restoration$/i.test(item.name))) return;
    for (const token of spellTargets()) if ([...(token.actor?.effects ?? [])].some((e) => flags(e).unlimitedVoidSave)) await d.viaTech("voidRestored", { actorUuid: actor.uuid, targetUuid: token.actor.uuid });
  });

  /* ---- Dazzling Glare: «an attacker that can't be blinded is immune» ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!(flags(activity?.item).needsBlindable ?? []).includes?.(activity.id)) return;
    const safe = spellTargets().find((tk) => tk.actor?.system?.traits?.ci?.value?.has?.("blinded"));
    if (safe) return refuse("Space.NotBlindable", { name: safe.name });
  }, { priority: -85, label: "dazzling glare" });

  /* ---- Light Speed: «you instantaneously move in a 5 ft wide line» ---- */
  // The area can be placed after the use has ended, so the move waits for it and not for the use.
  const travel = async (area, _options, userId) => {
    if (userId !== game.user?.id) return;
    let activity = null;
    try { activity = fromUuidSync(area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin ?? ""); } catch { return; }
    const actor = actorOf(activity);
    if (!(flags(activity?.item).lineMove ?? []).includes?.(activity?.id) || !actor?.isOwner) return;
    const token = docOf(d.actorToken(actor)), scene = area.parent;
    if (!token || token.parent?.id !== scene?.id) return;
    const line = token && area && lineOf(area.toObject?.() ?? area, pxPerFoot(scene));
    if (!line || !token.isOwner) return ui.notifications.info(t("Space.MoveByHand"));
    const size = Number(scene.grid?.size) || 100, w = (Number(token.width) || 1) * size, h = (Number(token.height) || 1) * size, map = scene.dimensions?.sceneRect ?? { x: 0, y: 0, width: Number(scene.dimensions?.width ?? scene.width) || Infinity, height: Number(scene.dimensions?.height ?? scene.height) || Infinity };
    for (const at of stopsOf(line, size)) {
      const raw = { x: at.x - w / 2, y: at.y - h / 2 }, to = token.getSnappedPosition?.(raw) ?? { x: Math.round(raw.x / size) * size, y: Math.round(raw.y / size) * size }, centre = { x: to.x + w / 2, y: to.y + h / 2 };
      if (centre.x < map.x || centre.y < map.y || centre.x > map.x + map.width || centre.y > map.y + map.height || spaceTaken(scene, token, centre, tokenCenter)) continue;
      // Foundry 14 can tie an area to its token: the line stays where it was drawn.
      if (area.attachment?.token) await area.update({ "attachment.token": null });
      return token.update({ x: to.x, y: to.y }, { animate: false, teleport: true });
    }
    ui.notifications.info(t("Space.MoveByHand"));
  };
  for (const name of ["createRegion", "createMeasuredTemplate"]) onHook(name, travel);

  /* ---- Dark of Dawn: «any magical darkness within 30 feet of you is dispelled» ---- */
  const isDarkness = (activity) => { const item = activity?.item; return !!item && ((flags(item).magicDarkness ?? []).includes?.(activity.id) || (item.type === "spell" && (item.system?.identifier === "darkness" || /^(darkness|oscuridad)$/i.test(item.name)))); };
  GM_EXTRA.dispelDarkness = async ({ actorUuid, sceneId, feet }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), token = docOf(d.actorToken(actor)), scene = game.scenes?.get?.(sceneId) ?? token?.parent;
    if (!token || token.parent?.id !== scene?.id || !(feet > 0)) return false;
    const c = tokenCenter(token), gone = [];
    for (const area of [...(scene.regions ?? []), ...(scene.templates ?? [])]) {
      let source = null;
      try { source = fromUuidSync(area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin ?? ""); } catch { continue; }
      const at = isDarkness(source) && areaOf(area, pxPerFoot(scene));
      if (at && Math.hypot(at.x - c.x, at.y - c.y) / pxPerFoot(scene) - at.feet <= feet) gone.push({ area, source });
    }
    for (const { area, source } of gone) {
      const caster = actorOf(source), held = [...(caster?.effects ?? [])].filter((e) => [...(e.statuses ?? [])].includes("concentrating") && (String(e.origin ?? "").startsWith(source.item.uuid) || e.flags?.dnd5e?.item?.id === source.item.id)).map((e) => e.id);
      if (held.length) await caster.deleteEmbeddedDocuments("ActiveEffect", held);
      // Ending the concentration may have taken the area with it.
      if ((scene.regions?.get?.(area.id) ?? scene.templates?.get?.(area.id)) === area) await area.delete();
    }
    if (gone.length) await chat(actor, `<p>${t("Space.DarknessGone", { n: gone.length })}</p>`);
    return gone.length > 0;
  };
  d.TECH_ACTIONS.add("dispelDarkness");
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), feet = Number(flags(activity?.item).dispelsDark?.[activity?.id]) || 0;
    if (feet && actor?.isOwner) await d.viaTech("dispelDarkness", { actorUuid: actor.uuid, sceneId: docOf(d.actorToken(actor))?.parent?.id, feet });
  });

  /* ---- light on the token while an effect lasts ---- */
  const shine = async (actor) => {
    const rows = [...(actor?.effects ?? [])].filter((e) => !e.disabled && flags(e).tokenLight), want = rows.at(-1) ? flags(rows.at(-1)).tokenLight : null;
    for (const tk of actor?.getActiveTokens?.() ?? []) {
      const token = docOf(tk), kept = flags(token).lightBefore;
      if (want && !kept) await token.update({ light: { bright: Number(want.bright) || 0, dim: Number(want.dim) || 0, color: want.color ?? null }, [`flags.${ID}.lightBefore`]: { bright: Number(token.light?.bright) || 0, dim: Number(token.light?.dim) || 0, color: token.light?.color?.toString?.() ?? token.light?.color ?? null } });
      else if (!want && kept) await token.update({ light: { bright: kept.bright, dim: kept.dim, color: kept.color }, [`flags.${ID}.lightBefore`]: null });
    }
  };
  for (const name of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) onHook(name, async (effect) => { const actor = effect?.parent; if (flags(effect).tokenLight && actor?.documentName === "Actor" && (isActiveGM() || (!game.users?.activeGM && actor.isOwner))) await shine(actor); });

  /* ---- an aura whose effect ran out without being deleted ---- */
  let sweeping = null;
  const sweep = () => {
    if (!isActiveGM() || sweeping) return;
    sweeping = setTimeout(() => { sweeping = null; try { for (const tk of canvas?.tokens?.placeables ?? []) if (tk.actor && d.hasAura(docOf(tk))) d.syncAuras(tk.actor); } catch (err) { reportError("token auras", err); } }, 250);
  };
  for (const name of ["canvasReady", "updateCombat", "deleteCombat", "updateWorldTime"]) Hooks.on(name, sweep);

  return { optimized, isInfinity, blueOf, bluesOn, sweep };
}
