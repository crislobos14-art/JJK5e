/**
 * JJK5e — what a technique or a feat does after its first roll (3.50): the vibes of Emotional Melodies, the extra turn of Quick
 * Pose, additional limbs, the collisions of Sky Destruction, the explosions of Living Bomb, the shapes of the Regalia, the
 * objects that a technique creates, floating projectiles and the uses of a receipt. jjk5e.js calls connectEncore once.
 *
 * On an item, flags.jjk5e:
 *   vibes        { start, saves: { happy, sad, angry }, on: activityId of the Sound Blast }
 *   borrows      { [activityId]: { item, activity, as, level } }     uses an activity of another item with that activation
 *   endsTurn     { activity, effect }                               that activity ends the extra turn
 *   extraLimbs   activityId                                         asks how many of its copies are arms and legs
 *   collides     activityId                                         each creature takes damage for every other one, by its size
 *   bombs        { [activityId]: { feet, splash, limbs? } }         a failed save explodes: whoever is near saves against `splash`
 *   shapes       { activity, effects: { melee, ranged, shield }, needs }
 *   objects      { [activityId]: "excavation" | "wall" | "arms" | "transmute" }   says the AC and hit points of what appears
 *   floats       { imbue, shoot, attack }                           projectiles: `shoot` sends one, and a miss leaves it in the air as a thing with
 *                                                                   1 hit point (jjk5e-props.mjs); `attack` is each of those again. Spent when they hit
 *   receipts     [activityIds]                                      asks which creation is used and counts its uses
 * On an effect: vibe { key, item }, vibeFrom uuid, extraTurn { at }, limbCount { arms, legs }.
 * On an actor: collide { at, bodies }, bombed { token, activity, at }.
 */
import { cameFrom, isCopy, turnStep } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";
const BODY_SIZES = ["tiny", "sm", "med", "lg", "huge", "grg"];
/** Sky Destruction: twice the CE modifier for each other creature, and once more for each size it has over Tiny. Pure. */
export const collisionDamage = (mod, others) => others.reduce((sum, size) => sum + mod * (2 + Math.max(0, BODY_SIZES.indexOf(size))), 0);
const MATERIALS = { other: [0, 0], wood: [1, 10], earth: [2, 15], stone: [3, 20], metal: [4, 30] };
/** The AC and the hit points of what a technique makes. `kind` as in flags.jjk5e.objects. Pure. */
export function objectStats(kind, { mod = 0, dc = 10, prof = 2, level = 1, hp = 0, ce = 1, material = "other", dense = false, amplified = false } = {}) {
  if (kind === "transmute") {
    const [ac, more] = MATERIALS[material] ?? MATERIALS.other, cubes = Math.max(1, Math.floor(ce / (material === "metal" ? 2 : 1))), base = amplified ? [[18, 60], [11, 45], [6, 30], [3, 20]].find(([n]) => level >= n)?.[1] ?? 15 : 5;
    return { ac: 10 + ac + (amplified ? prof : 0), hp: (base + more) * cubes, cubes };
  }
  const extra = dense && kind !== "excavation" ? 10 : 0;
  if (kind === "excavation") return { ac: dc, hp: (dense ? 10 : 5) * Math.max(1, mod), cubes: Math.max(1, ce) };
  if (kind === "wall") return { ac: dc, hp: 10 * Math.max(1, mod) + extra, cubes: 1 };
  return { ac: 18, hp: hp + extra, cubes: 1 };
}
/** The list of receipts after using one of them. Null when it has nothing left. Pure. */
export function useReceipt(list, name, prof) {
  const rows = (list ?? []).map((r) => ({ ...r })), row = rows.find((r) => r.name === name) ?? (rows.push({ name, left: Math.max(1, prof) }), rows.at(-1));
  if (!(row.left > 0)) return null;
  row.left -= 1;
  return { left: row.left, list: rows.filter((r) => r.left > 0) };
}

export function connectEncore(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, baseName, ceMod, ceDC, levelOf, hasFeatureNamed, actorToken, feetBetween, damageSource, originItem, deciders, aim, saveActivity, activityStatuses, setLimb } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const owned = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id) ?? null, prof = (actor) => Number(actor?.system?.attributes?.prof) || 2;
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor), picked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;
  const cards = (name, rows, now) => rows.map(([value, label, note], i) => inkCard({ type: "radio", name, value, label, note, checked: now ? value === now : !i })).join("");
  const place = async (target, item, id, extra = {}) => {
    const data = [...item.effects].find((e) => e.id === id)?.toObject?.();
    if (!data) return null;
    delete data._id; Object.assign(data, { origin: item.uuid, transfer: false, disabled: false }); data.flags = foundry.utils.mergeObject(data.flags ?? {}, { [ID]: extra }, { inplace: false });
    const old = [...target.effects].filter((e) => e.name === data.name && cameFrom(e, item.uuid)).map((e) => e.id);
    if (old.length) await target.deleteEmbeddedDocuments("ActiveEffect", old);
    return (await target.createEmbeddedDocuments("ActiveEffect", [data]))[0] ?? null;
  };
  /** Asks something and uses the activity again with the answer. */
  const ask = (activity, usage, key, options) => {
    askInk({ title: activity.item.name, width: 440, cancel: t("Common.Cancel"), ...options })
      .then((value) => (value === null ? null : owned(activity)?.system?.activities?.get?.(activity.id)?.use({ ...usage, workflow: undefined, [key]: value }, { configure: false }, {}))).catch((err) => reportError("encore", err));
    return false;
  };
  const VIBES = ["happy", "sad", "angry"], SHAPES = ["melee", "ranged", "shield"];

  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), item = owned(activity), f = flags(item), id = activity?.id;
    if (!item || !id || !actor?.isOwner) return;
    if (f.vibes?.start === id && !usage?.jjkVibe) return ask(activity, usage, "jjkVibe", { action: t("Encore.Start"), icon: "fas fa-music", content: inkGroup(t("Encore.Vibe"), cards("vibe", VIBES.map((key) => [key, t(`Encore.${key}`), t(`Encore.Note.${key}`)])), { wide: true }), read: (form) => picked(form, "vibe") });
    if (f.shapes?.activity === id) {
      if (!live(actor, (_f, e) => e.name === f.shapes.needs).length) return refuse("Encore.NoRegalia", { name: f.shapes.needs });
      if (!usage?.jjkShape) return ask(activity, usage, "jjkShape", { action: t("Encore.Reshape"), icon: "fas fa-khanda", content: inkGroup(t("Encore.Shape"), cards("shape", SHAPES.map((key) => [key, t(`Encore.${key}`), t(`Encore.Note.${key}`)])), { wide: true }), read: (form) => picked(form, "shape") });
    }
    if (f.extraLimbs === id && !usage?.jjkLimbs) {
      const most = Math.min(4, [...actor.items].filter((i) => baseName(i) === baseName(item)).length), had = live(actor, (x) => x.limbCount).map((e) => flags(e).limbCount)[0] ?? { arms: most, legs: 0 }, num = (form, name) => Number(form.querySelector(`[name="${name}"]`)?.value) || 0;
      const step = (name) => inkStepper({ name, label: t(`Encore.${name}`), value: Math.min(most, had[name]), max: most, less: t("Ink.Less", { name: t(`Encore.${name}`) }), more: t("Ink.More", { name: t(`Encore.${name}`) }) });
      return ask(activity, usage, "jjkLimbs", { action: t("Encore.Grow"), icon: "fas fa-hand", content: inkGroup(t("Encore.Limbs", { n: most }), step("arms") + step("legs"), { wide: true }), check: (form) => { const n = num(form, "arms") + num(form, "legs"); return { blocked: n !== most, text: t("Encore.LimbsLeft", { n, max: most }) }; }, read: (form) => ({ arms: num(form, "arms"), legs: num(form, "legs") }) });
    }
    if (f.objects?.[id] === "transmute" && !usage?.jjkMaterial) return ask(activity, usage, "jjkMaterial", { action: t("Encore.Transmute"), icon: "fas fa-cube", content: inkGroup(t("Encore.Material"), cards("material", Object.keys(MATERIALS).map((key) => [key, t(`Encore.Mat.${key}`), key === "metal" ? t("Encore.MetalCost") : ""]))), read: (form) => picked(form, "material") });
    if ([f.floats?.attack, f.floats?.shoot].includes(id) && !(Number(item.system.uses?.value) > 0)) return refuse("Encore.NoProjectiles", { name: item.name });
    // The ones in the air are not in the quiver, and the bonus action is only for the ones in the air.
    const flying = f.floats?.shoot && actorToken(actor) ? d.props().propsOf(actor, "projectile") : null;
    if (flying && f.floats.shoot === id && !(Number(item.system.uses.value) - flying.length > 0)) return refuse("Encore.AllInAir", { name: item.name });
    if (flying && f.floats.attack === id && !flying.length) return refuse("Encore.NoneInAir", { name: item.name });
    const borrow = f.borrows?.[id];
    if (borrow) {
      const source = [...actor.items].find((i) => baseName(i) === borrow.item);
      if (!source) return refuse("Encore.Missing", { name: borrow.item });
      if (levelOf(actor) < (borrow.level ?? 0)) return refuse("Encore.Level", { n: borrow.level });
      const copy = source.clone({ [`system.activities.${borrow.activity}.activation.type`]: borrow.as }, { keepId: true });
      Promise.resolve(copy.system.activities.get(borrow.activity)?.use({ ...usage, workflow: undefined }, {}, {})).catch((err) => reportError("quick pose", err));
      return false;
    }
    const master = f.receipts?.includes(id) ? [...actor.items].find((i) => baseName(i) === "Master of Receipts") : null;
    if (master && !usage?.jjkReceipt) {
      const list = flags(actor).receipts ?? [];
      return ask(activity, usage, "jjkReceipt", { action: t("Encore.UseIt"), icon: "fas fa-receipt", content: (list.length ? inkGroup(t("Encore.Creation"), cards("creation", [...list.map((r) => [r.name, r.name, t("Encore.UsesLeft", { n: r.left })]), ["", t("Encore.NewOne")]])) : "") + inkGroup(t("Encore.NewName"), `<input type="text" name="fresh" maxlength="60" aria-label="${esc(t("Encore.NewName"))}">`, { wide: true, ...(list.length ? { when: "creation=" } : {}) }),
        check: (form) => { const name = picked(form, "creation") || form.querySelector('[name="fresh"]')?.value.trim(); return { blocked: !name, text: name ? "" : t("Encore.NameIt") }; }, read: (form) => (picked(form, "creation") || form.querySelector('[name="fresh"]')?.value.trim() || null) });
    }
  }, { priority: -92, label: "encore" });

  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), item = owned(activity), f = flags(item), id = activity?.id;
    if (!item || !id || !actor?.isOwner) return;
    if (f.vibes?.start === id && usage?.jjkVibe) {
      await endVibe(actor);
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t(`Encore.${usage.jjkVibe}`), img: item.img, origin: item.uuid, transfer: false, duration: { rounds: 10 }, flags: { [ID]: { vibe: { key: usage.jjkVibe, item: item.uuid, on: f.vibes.on }, technique: "Rockstar" } } })]);
    }
    if (f.shapes?.activity === id && usage?.jjkShape) {
      const names = Object.values(f.shapes.effects).map((x) => [...item.effects].find((e) => e.id === x)?.name), old = [...actor.effects].filter((e) => names.includes(e.name) && originItem(e)?.id === item.id).map((e) => e.id);
      if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
      if (f.shapes.effects[usage.jjkShape]) await place(actor, item, f.shapes.effects[usage.jjkShape]);
    }
    if (f.extraLimbs === id && usage?.jjkLimbs) {
      const { arms, legs } = usage.jjkLimbs;
      await actor.deleteEmbeddedDocuments("ActiveEffect", live(actor, (x) => x.limbCount).map((e) => e.id));
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Encore.LimbsName", { arms, legs }), img: item.img, origin: item.uuid, transfer: false, flags: { [ID]: { limbCount: { arms, legs } } } })]);
    }
    if (f.endsTurn?.activity === id) await actor.deleteEmbeddedDocuments("ActiveEffect", live(actor, (x) => x.extraTurn).map((e) => e.id));
    if (f.floats?.imbue === id) await item.update({ "system.uses.spent": 0 });
    // «Each active Cursed Projectile makes another ranged Cursed Energy attack»: one card for the ones that are left.
    const others = f.floats?.attack === id && usage?.consume?.action !== false && actorToken(actor) ? d.props().propsOf(actor, "projectile").length - 1 : 0, foe = others > 0 ? marks()[0] : null;
    if (foe) await d.offer(actor, null, { against: foe.uuid, swing: { n: others, with: item.system.activities.get(id).uuid }, text: t("Encore.MoreInAir", { n: others }) });
    if (f.receipts?.includes(id) && usage?.jjkReceipt) {
      const out = useReceipt(flags(actor).receipts, String(usage.jjkReceipt), prof(actor));
      if (out) { await actor.setFlag(ID, "receipts", out.list); await chat(actor, `<p><strong>${esc(usage.jjkReceipt)}</strong>: ${t(out.left ? "Encore.UsesLeft" : "Encore.Ash", { n: out.left })}</p>`); }
    }
    const kind = f.objects?.[id];
    if (kind) {
      const ce = 1 + (Number(usage?.scaling) || 0), out = objectStats(kind, { mod: ceMod(actor), dc: ceDC(actor), prof: prof(actor), level: levelOf(actor), hp: Number(actor.system?.attributes?.hp?.max) || 0, ce, material: usage?.jjkMaterial, dense: hasFeatureNamed(actor, "Density Manipulation"), amplified: hasFeatureNamed(actor, "Amplified Transmute") });
      await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t(kind === "transmute" ? "Encore.ObjectWhole" : kind === "excavation" ? "Encore.ObjectEach" : "Encore.Object", { ac: out.ac, hp: out.hp, n: out.cubes })}</p>`);
    }
  });

  /* ---- Emotional Melodies: «On a hit with your Sound Blast, the target makes a Charisma saving throw» ---- */
  const endVibe = (actor) => { const ids = live(actor, (x) => x.vibe).map((e) => e.id); return ids.length ? actor.deleteEmbeddedDocuments("ActiveEffect", ids) : null; };
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!isActiveGM() || actor?.documentName !== "Actor") return;
    // It lasts while its user concentrates, and what it did ends with it.
    if ([...(effect.statuses ?? [])].includes("concentrating") && live(actor, (x) => x.vibe).length && !live(actor, (_x, e) => [...(e.statuses ?? [])].includes("concentrating")).length) return endVibe(actor);
    if (!flags(effect).vibe) return;
    const scenes = [...(game.scenes ?? [])], bodies = new Map(scenes.flatMap((s) => [...(s.tokens ?? [])]).filter((tk) => tk.actor).map((tk) => [tk.actor.uuid, tk.actor]));
    for (const who of bodies.values()) { const ids = [...who.effects].filter((e) => flags(e).vibeFrom === actor.uuid).map((e) => e.id); if (ids.length) await who.deleteEmbeddedDocuments("ActiveEffect", ids); }
  });
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!target?.isOwner || !(Number(amount) > 0) || options?.midiUndo) return;
    const { actor, item } = damageSource(options);
    if (!actor || !item || actor.uuid === target.uuid) return;
    const vibe = live(actor, (x) => x.vibe)[0], bomb = flags(item).bombs, activity = options?.originatingMessage?.getAssociatedActivity?.()?.id ?? String(options?.midi?.activityUuid ?? "").split(".").at(-1);
    if (vibe && flags(vibe).vibe.on === activity) await viaTech("vibeSave", { actorUuid: target.uuid, effectUuid: vibe.uuid });
    if (bomb?.[activity]) await viaTech("bombed", { actorUuid: target.uuid, itemUuid: item.uuid, activity });
    const floats = flags(item).floats;
    if (floats && [floats.attack, floats.shoot].includes(activity)) await viaTech("projectileHit", { actorUuid: target.uuid, itemUuid: item.uuid, flying: activity === floats.attack });
  });
  GM_EXTRA.vibeSave = async ({ actorUuid, effectUuid }) => {
    const target = await fromUuid(actorUuid).catch(() => null), vibe = await fromUuid(effectUuid).catch(() => null), rule = flags(vibe).vibe, caster = vibe?.parent, item = rule ? await fromUuid(rule.item).catch(() => null) : null, save = item?.system?.activities?.get?.(flags(item).vibes?.saves?.[rule.key]);
    if (!isActiveGM() || !target || !save) return false;
    if (target.statuses?.has?.("deafened")) { await chat(caster, `<p>${t("Encore.Deaf", { name: esc(target.name) })}</p>`); return false; }
    const dc = ceDC(caster), total = Number([await target.rollSavingThrow?.({ ability: "cha", target: dc }, { configure: false })].flat()[0]?.total);
    if (!Number.isFinite(total)) return false;
    if (total < dc) for (const row of save.effects ?? []) await place(target, item, row._id, { vibeFrom: caster.uuid });
    await chat(caster, `<p><strong>${esc(vibe.name)}</strong>: ${t(total < dc ? "Encore.Moved" : "Encore.Unmoved", { name: esc(target.name), n: total, dc })}</p>`);
    return total < dc;
  };

  /* ---- Quick Pose: the extra turn ends when the turn that it stopped ends ---- */
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    for (const c of combat.combatants ?? []) { const ids = live(c.actor, (x) => x.extraTurn).map((e) => e.id); if (ids.length) await c.actor.deleteEmbeddedDocuments("ActiveEffect", ids); }
  });

  /* ---- Additional Limbs: «+2 bonus on ability checks and saving throws against being knocked prone or moved» ---- */
  const limbsOf = (actor) => live(actor, (x) => x.limbCount).map((e) => flags(e).limbCount)[0] ?? { arms: 0, legs: 0 };
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("additional limbs", (config, _dialog, message) => {
    const legs = limbsOf(config?.subject).legs, activity = legs ? saveActivity(config, message) : null;
    if (activity && config.rolls?.[0] && (activityStatuses(activity).has("prone") || flags(activity.item).forcedMove?.[activity.id])) (config.rolls[0].parts ??= []).push(String(2 * legs));
  }));

  /* ---- Sky Destruction ---- */
  Hooks.on("dnd5e.preRollDamageV2", quiet("sky destruction", (config, _dialog, message) => {
    const activity = config?.subject, actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).collides !== activity.id || !actor?.isOwner) return;
    // Everybody in the area is dragged to the same point: each one hits all the others.
    const hit = (d.cardTargets(config, message) ?? []).map((uuid) => { try { return fromUuidSync(uuid); } catch { return null; } }).filter(Boolean), all = hit.length ? hit : marks().map((tk) => tk.actor);
    Promise.resolve(actor.setFlag(ID, "collide", { at: Date.now(), bodies: all.map((x) => ({ uuid: x.uuid, size: x.system?.traits?.size ?? "med" })) })).catch((err) => reportError("sky destruction", err));
  }));
  Hooks.on("dnd5e.preCalculateDamage", quiet("sky destruction", (target, damages, options) => {
    const { actor, item } = damageSource(options), rule = flags(item).collides ? flags(actor).collide : null, mod = rule ? ceMod(actor) : 0, bodies = rule?.bodies ?? [];
    if (!(mod > 0) || !bodies.some((b) => b.uuid === target.uuid) || !Array.isArray(damages)) return;
    const mine = bodies.findIndex((b) => b.uuid === target.uuid), whole = collisionDamage(mod, bodies.filter((_b, i) => i !== mine).map((b) => b.size));
    // The card rolls one collision, 2 × the modifier: half of it stays half.
    for (const row of damages) if (Number(row.value) > 0) row.value = Math.floor(Number(row.value) * whole / (2 * mod));
  }));

  /* ---- Living Bomb: «causing damage and effects as per your original abilities» ---- */
  GM_EXTRA.bombed = async ({ actorUuid, itemUuid, activity }) => {
    const item = await fromUuid(itemUuid).catch(() => null), target = await fromUuid(actorUuid).catch(() => null), token = docOf(target?.token ?? actorToken(target));
    if (!isActiveGM() || !flags(item).bombs?.[activity] || !token) return false;
    await item.actor.setFlag(ID, "bombed", { token: token.uuid, item: item.id, activity, at: Date.now() });
    return true;
  };
  const projectileSpent = async (item) => { if (item) await item.update({ "system.uses.spent": Math.min(Number(item.system.uses?.max) || 0, (Number(item.system.uses?.spent) || 0) + 1) }); };
  GM_EXTRA.projectileHit = async ({ itemUuid, flying }) => {
    const item = await fromUuid(itemUuid).catch(() => null);
    if (!isActiveGM() || !flags(item).floats) return false;
    if (flying) await d.props().drop(d.props().propsOf(item.actor, "projectile").slice(0, 1));
    await projectileSpent(item);
    return true;
  };
  // «On a miss they will stay in the air floating for a number of rounds equal to your Cursed Energy modifier.»
  onHook("dnd5e.rollAttackV2", async (rolls, data) => {
    const activity = data?.subject, floats = flags(activity?.item).floats, actor = actorOf(activity), roll = [rolls].flat()[0], target = marks()[0];
    if (!floats || floats.shoot !== activity.id || !actor?.isOwner || !target || !roll) return;
    const natural = Number(roll.d20?.total ?? roll.dice?.find?.((x) => x.faces === 20)?.total), ac = Number(target.actor.system?.attributes?.ac?.value) || 10;
    if (natural !== 20 && (natural === 1 || Number(roll.total) < ac)) await viaTech("projectileMissed", { actorUuid: actor.uuid, itemId: activity.item.id, targetUuid: target.uuid });
  });
  GM_EXTRA.projectileMissed = async ({ actorUuid, itemId, targetUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), target = await fromUuid(targetUuid).catch(() => null);
    if (!isActiveGM() || !flags(item).floats || !target) return false;
    const rounds = Math.max(1, ceMod(actor));
    if (!await d.props().float(item, target, rounds)) return false;
    await chat(actor, `<p>${t("Encore.InAir", { item: esc(item.name), n: rounds })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("projectileMissed");
  GM_EXTRA.bombLimb = async ({ actorUuid, tokenUuid, limb }) => { const actor = await fromUuid(actorUuid).catch(() => null), target = (await fromUuid(tokenUuid).catch(() => null))?.actor; if (!isActiveGM() || !target || flags(actor).bombed?.token !== tokenUuid || !["rarm", "larm", "rleg", "lleg"].includes(limb)) return false; await setLimb(target, limb, "lost", { cause: "physical", source: actor?.items?.get?.(flags(actor).bombed?.item)?.name ?? actor.name }); return true; };
  for (const key of ["vibeSave", "bombed", "projectileHit", "bombLimb"]) TECH_ACTIONS.add(key);
  onHook("updateActor", async (actor, changes) => {
    const mark = foundry.utils.getProperty(changes ?? {}, `flags.${ID}.bombed`);
    if (!mark?.at || deciders(actor)[0] !== game.user?.id) return;
    const now = flags(actor).bombed, item = actor.items.get(now.item), rule = flags(item).bombs?.[now.activity], center = await fromUuid(now.token).catch(() => null);
    if (!rule || !center?.parent) return;
    const feet = rule.feet + (hasFeatureNamed(actor, "Stronger Explosions") ? 5 : 0), near = [...center.parent.tokens].filter((tk) => tk.actor && !isCopy(tk) && tk.id !== center.id && !tk.hidden && Number(tk.actor.system?.attributes?.hp?.value) > 0 && feetBetween(center, tk) <= feet), limbs = rule.limbs ? ["rarm", "larm", "rleg", "lleg"].filter((key) => flags(center.actor).limbs?.[key] !== "lost") : [];
    if (!near.length && !limbs.length) return;
    const out = await askInk({ title: item.name, width: 440, action: t("Encore.Explode"), icon: "fas fa-bomb", cancel: t("Encore.NoMore"), content: (limbs.length ? inkGroup(t("Encore.WhichPart", { name: center.name }), cards("limb", limbs.map((key) => [key, t(`Limb.${key}`)]))) : "") + (near.length ? inkGroup(t("Encore.Near", { n: feet }), near.map((tk) => inkCard({ name: "near", value: tk.id, label: tk.name, checked: true })).join("")) : ""), read: (form) => ({ limb: picked(form, "limb"), ids: [...form.querySelectorAll('input[name="near"]')].filter((x) => x.checked).map((x) => x.value) }) });
    if (!out) return;
    if (out.limb) await viaTech("bombLimb", { actorUuid: actor.uuid, tokenUuid: center.uuid, limb: out.limb });
    if (out.ids.length) { await aim(out.ids); await item.system.activities.get(rule.splash)?.use({}, { configure: false }, {}); }
  });

  return { limbsOf, projectileSpent };
}
