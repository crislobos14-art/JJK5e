/**
 * JJK5e — connects to Foundry the rules of techniques and feats that only need the result of a use (3.33 to 3.35).
 * jjk5e.js calls connectFeats once and hands over its helpers. Everything is declared on the item, by activity id:
 *   hitStep        { feet, feature, level }          a short teleport offered after a hit
 *   selfSaves      { ability, damage, type, with }    the user saves once per thing it passes through; `with`: { feature: damage }
 *   maxOutputFail  "con" | "spirit"                   at Maximum Output, creatures whose score is under the user's CE score fail, or cursed spirits do
 *   maxOutputHarder { within: 5 }                     at Maximum Output, creatures that near save with disadvantage
 *   limbFail       { maximum, within }                failed saves roll the limb table (only at Maximum Output, only that near); `any`: the head and the torso too, `times`: so many rolls)
 *   tempPerFail    5                                  temporary hit points for each creature that fails
 *   spendsUse      "Great Luck"                       it also spends a use of that feature, and needs one
 *   extendEffect   { names, seconds, rounds, add? }   it changes how long a named effect of the user lasts
 *   weaponStrike   { straight: "+5" }                the attack is made with the equipped melee weapon; `straight`: damage after 10 ft in a line
 *   quarry         { crit, die }                      its target is the user's quarry for a minute: critical range and weapon dice against it only
 *   healsHitDice   true                               the healing adds the target's hit dice, once per creature until it rests
 * On an item: turnBonus { to: [activity ids], formula, type? } adds damage to the first of those uses each turn; `weapon`: "effect" instead of `to` for any weapon while that effect is on; with `conjured`, only for the weapon that this item makes.
 * And on an effect: critAgainst { uuid, n } (the critical range of its bearer's attacks is n better against that creature only; it adds up), needsFeature "Convergence" (applied only when its user has that feature), whileEffect [names] (a passive that needs another effect), drainCE n (its bearer steals cursed energy),
 * punish "effect name" (who attacks its bearer gets that effect of the same item; it adds up), punishTechnique "effect name" (the same for a technique without an attack roll), whileCentipede true.
 */
import { strikeParts, tearing, waitsForEffect, duels } from "./jjk5e-feat-rules.mjs";
import { inFeet } from "./jjk5e-base.mjs";

/** Things that nobody bumps into: the way out of a painting, a rope, an arrow in the air. */
const THIN_THINGS = new Set(["exit", "rope", "projectile"]);
/** Whether a visible token at about the same height already stands where this one would be centred. */
export function spaceTaken(scene, token, center, tokenCenter, foot = 5) {
  const size = Number(scene.grid?.size) || 100, w = Number(token.width) || 1, h = Number(token.height) || 1;
  return [...scene.tokens].some((o) => {
    if (o.id === token.id || o.hidden || THIN_THINGS.has(o.flags?.jjk5e?.prop?.kind) || Math.abs(inFeet((Number(o.elevation) || 0) - (Number(token.elevation) || 0), scene)) >= foot) return false;
    const m = tokenCenter(o);
    return Math.abs(m.x - center.x) / size < (w + (Number(o.width) || 1)) / 2 - 0.01 && Math.abs(m.y - center.y) / size < (h + (Number(o.height) || 1)) / 2 - 0.01;
  });
}

export function connectFeats(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, midiActive, viaTech, GM_EXTRA, TECH_ACTIONS, hasFeatureNamed, liveWard, actorToken, squareFeet, tokenCenter, tokenDistance,
    characterLevel, baseName, ceAbility, jjkRollData, rollLimb, spendCE, poolValueOf, docClass, promptField, safeFormula } = d;
  const docOf = (token) => token?.document ?? token;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const flagOf = (activity, key) => activity?.item?.flags?.[ID]?.[key]?.[activity?.id];
  const originalOf = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id)?.system?.activities?.get?.(activity.id) ?? activity;
  const targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const dialog = (title, content, buttons, extra = []) => foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog", ...extra], window: { resizable: true, title }, position: { width: 420 }, rejectClose: false, content, buttons });
  const again = (activity, usage, message, extra) => { const { workflow: _old, ...rest } = usage ?? {}; return originalOf(activity).use({ ...rest, ...extra }, { configure: false }, message ?? {}); };
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };

  /* ---- the last use of each activity: was it at Maximum Output? ---- */
  const MAXED = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => { const uuid = originalOf(activity).uuid; if (usage?.jjk5eMaximum) MAXED.add(uuid); else MAXED.delete(uuid); }, { priority: 90, label: "maximum output riders" });
  const atMaximum = (activity) => MAXED.has(originalOf(activity).uuid);

  /* ---- maxOutputFail ---- */
  const failsAtMaximum = (activity, saver) => {
    const key = flagOf(activity, "maxOutputFail"), user = actorOf(activity);
    if (key === "spirit") return atMaximum(activity) && d.isSpirit(saver);
    return !!key && atMaximum(activity) && (Number(saver?.system?.abilities?.[key]?.value) || 0) < (Number(user?.system?.abilities?.[ceAbility(user)]?.value) || 0);
  };
  Hooks.on("midi-qol.preTargetSave", quiet("maximum output", (target, workflow, details) => {
    const harder = details && flagOf(workflow?.activity, "maxOutputHarder");
    if (harder && atMaximum(workflow.activity) && tokenDistance(actorToken(actorOf(workflow.activity)), target?.object ?? target) <= harder.within) {
      details.disadvantage = true;
      for (const choice of [details, ...Object.values(details.advantageByChoice ?? {})]) { choice.hasDisadvantage = true; (choice.modifierTracker ?? choice.tracker)?.addAttribution?.("DIS", "jjk5e.maximum", t("Output.Max")); }
    }
    if (!details || !failsAtMaximum(workflow?.activity, target?.actor ?? target?.document?.actor)) return;
    for (const choice of [details, ...Object.values(details.advantageByChoice ?? {})]) {
      const tracker = choice.modifierTracker ?? choice.tracker;
      (tracker?.modifiers ?? tracker)?.fail?.("jjk5e.maximum", t("Output.Max"));
    }
  }));

  /* ---- who failed: Midi-QOL's workflow on the user's client, the save cards on the active GM's without it ---- */
  const wants = (activity) => ["limbFail", "tempPerFail"].some((key) => flagOf(activity, key) !== undefined);
  async function savesDone(activity, results) {
    const user = actorOf(activity), failed = results.filter((r) => r.failed).map((r) => r.token), limb = flagOf(activity, "limbFail"), temp = Number(flagOf(activity, "tempPerFail")) || 0;
    const maximum = !limb?.maximum || (typeof limb.maximum === "string" ? MAXED.has(`${originalOf(activity).item?.uuid}.Activity.${limb.maximum}`) : atMaximum(activity));
    if (limb && maximum) for (const token of failed) {
      const near = !limb.within || tokenDistance(actorToken(user), token.object ?? token) <= limb.within;
      if (near) for (let i = 0; i < (Number(limb.times) || 1); i++) await rollLimb(token.actor, { limitToLimbs: !limb.any, bare: true });
    }
    if (temp && failed.length && user.isOwner) {
      const total = temp * failed.length;
      if (total > (Number(user.system?.attributes?.hp?.temp) || 0)) await user.update({ "system.attributes.hp.temp": total });
      await chat(user, `<p><strong>${esc(activity.item.name)}</strong>: ${t("Feat.TempPerFail", { n: total, failed: failed.length })}</p>`);
    }
  }
  Hooks.on("midi-qol.postCheckSaves", (workflow) => {
    const activity = workflow?.activity;
    if (!wants(activity) || !actorOf(activity)?.isOwner) return;
    const failed = [...(workflow.failedSaves?.documents ?? workflow.failedSaves ?? [])].map(docOf).filter((tk) => tk?.actor);
    savesDone(activity, failed.map((token) => ({ token, failed: true }))).catch((err) => reportError("failed saves", err));
  });
  Hooks.on("createChatMessage", async (message) => {
    if (!isActiveGM() || midiActive() || message?.type !== "save") return;
    const roll = message.rolls?.[0], dc = Number(roll?.options?.target), uuid = message.system?.activity?.uuid;
    if (!uuid || !Number.isFinite(dc) || roll.total >= dc) return;
    try {
      const activity = await fromUuid(uuid), token = docOf(actorToken(docClass("ChatMessage").getSpeakerActor?.(message.speaker)));
      // One card at a time: the temporary hit points of several creatures are added up by Midi-QOL only.
      if (activity && token && flagOf(activity, "limbFail")) await savesDone(activity, [{ token, failed: true }]);
    } catch (err) { reportError("failed saves", err); }
  });

  /* ---- selfSaves: Light Speed tears the body that uses it ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = flagOf(activity, "selfSaves"), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    const seen = d.crossed?.(activity) ?? null;
    const count = await promptField(activity.item.name, `<p>${t("Feat.PassedAsk")}</p>${seen ? `<p>${t("Zone.Crossed", { creatures: seen.creatures, walls: seen.walls })}</p>` : ""}<input type="number" name="n" min="0" max="50" step="1" value="${seen ? Math.min(50, seen.creatures + seen.walls) : targets().length}">`, "n", true);
    if (!Number.isInteger(count) || count <= 0) return;
    const save = actor.system?.abilities?.[rule.ability]?.save, mod = Number(save?.value ?? save) || 0, dc = Number(jjkRollData(actor).cedc) || 0;
    const rolls = []; for (let i = 0; i < Math.min(50, count); i++) rolls.push(await new Roll(`1d20 + ${mod}`).evaluate());
    const each = Object.entries(rule.with ?? {}).find(([name]) => hasFeatureNamed(actor, name))?.[1] ?? rule.damage, done = tearing(rolls.map((r) => r.total), dc, each);
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t("Feat.Passed", { n: rolls.length, dc, failed: done.failed, damage: done.damage })}</p>`, { rolls });
    if (done.damage) await actor.applyDamage([{ value: done.damage, type: rule.type }]);
  });

  /* ---- hitStep: Hyperspeed ---- */
  const COMPASS = { nw: [-1, -1], n: [0, -1], ne: [1, -1], w: [-1, 0], e: [1, 0], sw: [-1, 1], s: [0, 1], se: [1, 1] };
  async function offerStep(activity, feet) {
    const token = docOf(actorToken(actorOf(activity))), scene = token?.parent;
    if (!token?.isOwner || !scene) return;
    const foot = Number(squareFeet(scene)) || 5, size = Number(scene.grid?.size) || 100, steps = Array.from({ length: Math.floor(feet / foot) }, (_, i) => (i + 1) * foot).reverse();
    const answer = await dialog(activity.item.name, `<p>${t("Feat.StepAsk", { feet })}</p><label>${t("Limit.Feet")} <select name="feet">${steps.map((n) => `<option value="${n}">${n}</option>`).join("")}</select></label>`,
      Object.entries(COMPASS).map(([dir]) => ({ action: dir, label: t(`Limit.Compass.${dir}`), icon: `fas fa-arrow-up jjk-dir-${dir}`, callback: (_event, button) => ({ dir, feet: Number(button.form?.querySelector?.('[name="feet"]')?.value) || steps[0] }) })), ["jjk-compass"]);
    const [dx, dy] = COMPASS[answer?.dir ?? answer] ?? [];
    if (dx === undefined) return;
    const by = Math.min(feet, Number(answer.feet) || feet) / foot * size, to = { x: token.x + dx * by, y: token.y + dy * by }, w = Number(token.width) || 1, h = Number(token.height) || 1;
    const center = { x: to.x + w * size / 2, y: to.y + h * size / 2 };
    const taken = spaceTaken(scene, token, center, tokenCenter, foot);
    const seen = !token.object?.checkCollision?.(center, { origin: tokenCenter(token), type: "sight", mode: "any" });
    if (taken || !seen) return ui.notifications.warn(t("Feat.StepBlocked"));
    await token.update(to, { animate: false, teleport: true });
  }
  const stepRule = (activity) => { const rule = flagOf(activity, "hitStep"), actor = actorOf(activity);
    return rule && actor?.isOwner && hasFeatureNamed(actor, rule.feature) && characterLevel(actor) >= (rule.level ?? 1) ? rule : null; };
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    const rule = stepRule(workflow?.activity), hits = [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])].map(docOf);
    // Only a melee hit: the same weapon can be thrown.
    if (!rule || workflow.aborted || !hits.some((tk) => tokenDistance(actorToken(actorOf(workflow.activity)), tk.object ?? tk) <= (rule.reach ?? 5) + 0.01)) return;
    offerStep(workflow.activity, rule.feet).catch((err) => reportError("teleport", err));
  });

  /* ---- spendsUse: Contagious Luck spends Great Luck ---- */
  const sourceUse = (activity) => { const name = flagOf(activity, "spendsUse"), item = name && [...(actorOf(activity)?.items ?? [])].find((i) => baseName(i) === name && i.system?.uses?.max); return { name, item }; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const { name, item } = sourceUse(activity);
    if (!name || (item && Number(item.system.uses.value ?? (Number(item.system.uses.max) || 0) - (Number(item.system.uses.spent) || 0)) > 0)) return;
    ui.notifications.warn(t("Feat.NoUses", { name }));
    return false;
  }, { priority: -60, label: "shared uses" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const { item } = sourceUse(activity);
    if (item?.isOwner) await item.update({ "system.uses.spent": (Number(item.system.uses.spent) || 0) + 1 });
  });

  /* ---- extendEffect: Lasting Laughs, Shrine of The Gods ---- */
  const mine = (actor, names) => [...(actor?.effects ?? [])].filter((e) => names.includes(e.name) && liveWard(e));
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = flagOf(activity, "extendEffect");
    if (!rule || mine(actorOf(activity), rule.names).length) return;
    ui.notifications.warn(t("Feat.NeedsEffect", { name: rule.names[0] }));
    return false;
  }, { priority: -60, label: "longer effects" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = flagOf(activity, "extendEffect"), actor = actorOf(activity);
    if (!rule || !actor?.isOwner) return;
    const data = { ...(actor.getRollData?.() ?? {}), jjk: jjkRollData(actor) }, roll = rule.rounds ? await new Roll(safeFormula(rule.rounds, data), data).evaluate() : null;
    const seconds = roll ? roll.total * 6 : rule.seconds;
    // `add`: one more stretch after what it already lasts.
    const had = (effect) => (rule.add ? Number(effect.duration?.seconds ?? (effect.duration?.units === "seconds" ? effect.duration.value : 0)) || 60 : 0);
    for (const effect of mine(actor, rule.names)) await effect.update({ duration: { ...(Number(game.release?.generation) >= 14 ? { value: had(effect) + seconds, units: "seconds" } : { seconds: had(effect) + seconds }) } });
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t("Feat.Extended", { name: esc(rule.names[0]), n: roll ? roll.total : seconds / 60, unit: t(roll ? "Feat.Rounds" : "Feat.Minutes") })}</p>`, roll ? { rolls: [roll] } : {});
  });

  /* ---- weaponStrike: the attack of a feat uses the weapon in hand ---- */
  const HELD = new Map(), STRAIGHT = new Map();
  const melee = (actor) => [...(actor?.items ?? [])].filter((i) => i.type === "weapon" && i.system?.equipped && !/R$/.test(String(i.system?.type?.value ?? "")));
  const attackOf = (weapon) => [...(weapon?.system?.activities?.values?.() ?? weapon?.system?.activities ?? [])].find((a) => a?.type === "attack");
  function heldWeapon(activity) {
    const actor = actorOf(activity), weapons = melee(actor), weapon = weapons.find((w) => w.id === HELD.get(originalOf(activity).uuid)) ?? weapons[0];
    if (!weapon) return null;
    const attack = attackOf(weapon), ability = attack?.ability || weapon.system?.ability || "str", base = weapon.system?.damage?.base ?? {}, magic = Number(weapon.system?.magicalBonus) || 0;
    return { weapon, mod: Number(actor.system?.abilities?.[ability]?.mod) || 0, magic, types: [...(base.types ?? [])],
      base: base.custom?.enabled ? base.custom.formula : base.number && base.denomination ? `${base.number}d${base.denomination}${base.bonus ? ` + ${base.bonus}` : ""}` : base.formula ?? "" };
  }
  onHook("dnd5e.preUseActivity", (activity, usage, _dialog, message) => {
    if (flagOf(activity, "weaponStrike") === undefined || usage?.jjkWeapon) return;
    const weapons = melee(actorOf(activity)), straight = flagOf(activity, "weaponStrike").straight, uuid = originalOf(activity).uuid;
    STRAIGHT.delete(uuid);
    if (weapons.length < 2) HELD.delete(uuid);
    if (weapons.length < 2 && !straight) return;
    (async () => {
      const id = weapons.length < 2 ? weapons[0]?.id ?? "none" : await dialog(activity.item.name, `<p>${t("Feat.WhichWeapon")}</p>`, weapons.slice(0, 8).map((w) => ({ action: w.id, label: esc(w.name), icon: "fas fa-khanda" })));
      if (id !== "none" && !weapons.some((w) => w.id === id)) return;
      if (straight) {
        const moved = await dialog(activity.item.name, `<p>${t("Feat.StraightAsk")}</p>`, [{ action: "yes", label: t("Common.Yes"), icon: "fas fa-check", default: true }, { action: "no", label: t("Common.No"), icon: "fas fa-xmark" }]);
        if (moved !== "yes" && moved !== "no") return;
        if (moved === "yes") STRAIGHT.set(uuid, straight);
      }
      HELD.set(uuid, id);
      await again(activity, usage, message, { jjkWeapon: id });
    })().catch((err) => reportError("weapon", err));
    return false;
  }, { priority: -60, label: "weapon in hand" });
  Hooks.on("dnd5e.preRollAttackV2", quiet("weapon", (config) => {
    const held = flagOf(config?.subject, "weaponStrike") !== undefined && heldWeapon(config.subject), roll = config?.rolls?.[0];
    if (!held || !roll) return;
    roll.data = { ...(roll.data ?? {}), mod: held.mod };
    if (held.magic) roll.parts = [...(roll.parts ?? []), String(held.magic)];
  }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("weapon", (config) => {
    const held = flagOf(config?.subject, "weaponStrike") !== undefined && heldWeapon(config.subject), roll = config?.rolls?.[0];
    if (!held) return;
    const extra = STRAIGHT.get(originalOf(config.subject).uuid);
    if (extra) held.magic += Number(extra);
    if (!roll) config.rolls = [{ parts: strikeParts(held), data: actorOf(config.subject).getRollData?.() ?? {}, options: { type: held.types[0], types: held.types } }];
    else { roll.parts = strikeParts(held, roll.parts ?? []); if (held.types.length) roll.options = { ...(roll.options ?? {}), type: held.types[0], types: held.types }; }
  }));

  /* ---- quarry: Bloodlust ---- */
  const quarry = (actor, uuids) => { const mark = actor?.getFlag?.(ID, "quarry"); return mark && mark.until > (Number(game.time?.worldTime) || 0) && uuids.length === 1 && uuids[0] === mark.uuid ? mark : null; };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = flagOf(activity, "quarry"), actor = actorOf(activity), [target] = targets();
    if (!rule || !actor?.isOwner) return;
    if (!target) return ui.notifications.warn(t("Feat.QuarryTarget"));
    await actor.setFlag(ID, "quarry", { uuid: target.actor.uuid, until: (Number(game.time?.worldTime) || 0) + 60, crit: rule.crit, die: rule.die, name: activity.item.name });
    ui.notifications.info(t("Feat.Quarry", { name: target.name }));
  });
  const aimed = (activity) => activity?.item?.type === "weapon" && quarry(actorOf(activity), targets().map((tk) => tk.actor.uuid));
  Hooks.on("dnd5e.preRollAttackV2", quiet("quarry", (config) => {
    const mark = aimed(config?.subject), roll = config?.rolls?.[0];
    if (mark && roll) roll.options = { ...(roll.options ?? {}), criticalSuccess: Math.max(2, (Number(roll.options?.criticalSuccess) || 20) - mark.crit) };
  }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("quarry", (config) => {
    const mark = config?.subject?.type === "attack" && aimed(config.subject), roll = config?.rolls?.[0], at = (roll?.parts ?? []).findIndex((part) => /\d*d\d+/.test(String(part)));
    if (mark && at >= 0) roll.parts = roll.parts.map((part, i) => (i === at ? `${part} + ${mark.die}d${/d(\d+)/.exec(String(part))[1]}` : part));
  }));

  /* ---- critAgainst: Vengeful Love ---- */
  Hooks.on("dnd5e.preRollAttackV2", quiet("critical range", (config) => {
    const actor = actorOf(config?.subject), roll = config?.rolls?.[0], aims = targets().map((tk) => tk.actor.uuid);
    if (!actor || !roll || aims.length !== 1) return;
    const n = [...(actor.effects ?? [])].filter((e) => liveWard(e) && e.flags?.[ID]?.critAgainst?.uuid === aims[0]).reduce((sum, e) => sum + (Number(e.flags[ID].critAgainst.n) || 0), 0);
    if (n > 0) roll.options = { ...(roll.options ?? {}), criticalSuccess: Math.max(2, (Number(roll.options?.criticalSuccess) || 20) - n) };
  }));

  /* ---- turnBonus: Split Ends ---- */
  const BONUS = new Map();
  Hooks.on("dnd5e.preRollDamageV2", quiet("turn bonus", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (!actor || !roll) return;
    for (const item of actor.items ?? []) {
      const rule = item.flags?.[ID]?.turnBonus;
      // `weapon`: any attack with a weapon while that effect is on, instead of a list of activities.
      if (!(rule?.weapon ? activity.type === "attack" && activity.item?.type === "weapon" && [...(actor.effects ?? [])].some((e) => liveWard(e) && !e.transfer && e.name === rule.weapon) && (!rule.conjured || activity.item.flags?.[ID]?.conjured === item.id) : rule?.to?.includes?.(activity.id))) continue;
      const key = `${actor.uuid}|${item.id}`, turn = game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : null;
      if (turn && BONUS.get(key) === turn) continue;
      if (turn) BONUS.set(key, turn);
      if (rule.type) config.rolls.push({ parts: [rule.formula], data: actor.getRollData?.() ?? {}, options: { type: rule.type, types: [rule.type] } });
      else roll.parts = [...(roll.parts ?? []), rule.formula];
    }
  }));

  /* ---- healsHitDice: Healer ---- */
  const healed = (target) => target?.getFlag?.(ID, "healerUsed") === true;
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!flagOf(activity, "healsHitDice") || !targets().some((tk) => healed(tk.actor))) return;
    ui.notifications.warn(t("Feat.HealedOnce"));
    return false;
  }, { priority: -60, label: "healer" });
  Hooks.on("dnd5e.preRollDamageV2", quiet("healer", (config) => {
    const hd = flagOf(config?.subject, "healsHitDice") && targets()[0]?.actor?.system?.attributes?.hd, n = Number(hd?.max ?? hd?.formula?.match?.(/^\d+/)?.[0] ?? targets()[0]?.actor?.system?.details?.level) || 0, roll = config?.rolls?.[0];
    if (hd && roll && n > 0) roll.parts = [...(roll.parts ?? []), String(n)];
  }));
  onHook("dnd5e.postUseActivity", async (activity) => {
    if (!flagOf(activity, "healsHitDice")) return;
    for (const tk of targets()) await viaTech("healerUsed", { actorUuid: actorOf(activity).uuid, targetUuid: tk.uuid, itemId: activity.item.id });
  });
  GM_EXTRA.healerUsed = async ({ actorUuid, targetUuid, itemId }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = (await fromUuid(targetUuid).catch(() => null))?.actor;
    if (!isActiveGM() || !target || !Object.keys(actor?.items?.get?.(itemId)?.flags?.[ID]?.healsHitDice ?? {}).length) return false;
    await target.setFlag(ID, "healerUsed", true);
    return true;
  };
  TECH_ACTIONS.add("healerUsed");
  onHook("dnd5e.restCompleted", async (actor) => { if (actor?.isOwner && healed(actor)) await actor.unsetFlag(ID, "healerUsed"); });

  /* ---- punish: Judgeman Release ---- */
  const punishers = (actor) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && liveWard(e) && e.flags?.[ID]?.punish);
  Hooks.on("dnd5e.rollAttackV2", (rolls, data) => {
    const attacker = actorOf(data?.subject);
    if (!attacker?.isOwner) return;
    for (const tk of targets()) if (tk.actor.uuid !== attacker.uuid && punishers(tk.actor).length) Promise.resolve(viaTech("punish", { actorUuid: attacker.uuid, targetUuid: tk.uuid })).catch((err) => reportError("penalty", err));
  });
  // «If a creature targets you with a cursed technique that is not an attack roll»
  onHook("dnd5e.postUseActivity", async (activity) => {
    const caster = actorOf(activity);
    if (!caster?.isOwner || !activity.id || activity.type === "attack" || !activity.item?.flags?.[ID]?.technique) return;
    for (const tk of targets()) if (tk.actor.uuid !== caster.uuid && punishers(tk.actor).some((e) => e.flags[ID].punishTechnique)) await viaTech("punish", { actorUuid: caster.uuid, targetUuid: tk.uuid, technique: true });
  });
  GM_EXTRA.punish = async ({ actorUuid, targetUuid, technique = false }) => {
    const attacker = await fromUuid(actorUuid).catch(() => null), target = (await fromUuid(targetUuid).catch(() => null))?.actor;
    if (!isActiveGM() || !attacker || !target) return false;
    for (const ward of punishers(target)) {
      const item = d.originItem(ward), source = [...(item?.effects ?? [])].find((e) => e.name === ward.flags[ID][technique ? "punishTechnique" : "punish"]);
      if (!source) continue;
      const { _id, ...effect } = source.toObject(), left = Number(ward.duration?.remaining);
      await attacker.createEmbeddedDocuments("ActiveEffect", [{ ...effect, transfer: false, disabled: false, origin: item.uuid, flags: { ...effect.flags, [ID]: { ...effect.flags?.[ID], punishedBy: ward.uuid } } }], { jjk5eLeft: left });
    }
    return true;
  };
  TECH_ACTIONS.add("punish");
  // The penalties last until Judgeman disappears.
  onHook("deleteActiveEffect", async (ward) => {
    if (!isActiveGM() || !ward?.flags?.[ID]?.punish) return;
    const actors = new Set([...(game.actors ?? []), ...[...(canvas?.scene?.tokens ?? [])].map((tk) => tk.actor)].filter(Boolean));
    for (const actor of actors) for (const e of [...actor.effects].filter((x) => x.flags?.[ID]?.punishedBy === ward.uuid)) await e.delete();
  });

  /* ---- drainCE: Sapping Roots ---- */
  const drains = (actor) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && liveWard(e) && Number(e.flags?.[ID]?.drainCE) > 0);
  Hooks.on("dnd5e.applyDamage", quiet("drain", (target, amount, options) => {
    if (!(Number(amount) > 0) || options?.midiUndo) return;
    const origin = options?.originatingMessage ?? options?.origin, activity = origin?.getAssociatedActivity?.(), attacker = activity?.actor ?? activity?.item?.actor ?? origin?.getAssociatedActor?.();
    if (!attacker || attacker.uuid === target.uuid || !drains(attacker).length) return;
    const strike = activity?.type === "attack" && activity.attack?.type?.value === "melee", technique = !!activity?.item?.flags?.[ID]?.technique;
    if (strike || technique) Promise.resolve(viaTech("drainCE", { actorUuid: attacker.uuid, targetUuid: target.uuid })).catch((err) => reportError("drain", err));
  }));
  GM_EXTRA.drainCE = async ({ actorUuid, targetUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = await fromUuid(targetUuid).catch(() => null), found = target?.actor ?? target;
    const n = drains(actor).reduce((sum, e) => Math.max(sum, Number(e.flags[ID].drainCE)), 0), left = Math.floor(Number(poolValueOf(found)) || 0), taken = Math.min(n, left);
    if (!isActiveGM() || !(taken > 0)) return false;
    if (!(await spendCE(found, taken, drains(actor)[0].name))) return false;
    await spendCE(actor, -taken, drains(actor)[0].name);
    return true;
  };
  TECH_ACTIONS.add("drainCE");

  /* ---- needsFeature ---- */
  Hooks.on("preCreateActiveEffect", (effect) => {
    const need = effect.flags?.[ID]?.needsFeature, user = need && effect.parent?.documentName === "Actor" ? d.originActor(effect) : null;
    if (user && !hasFeatureNamed(user, need)) return false;
  });

  /* ---- whileEffect and duel: passives that turn themselves on ---- */
  const SYNC = new Map();
  async function syncPassives(actor) {
    const rows = [...(actor.items ?? [])].flatMap((item) => [...(item.effects ?? [])].filter((e) => e.transfer !== false && (e.flags?.[ID]?.whileEffect || e.flags?.[ID]?.requiresDuel || e.flags?.[ID]?.whileCentipede)));
    if (!rows.length) return;
    const active = new Set([...(actor.effects ?? [])].filter((e) => !e.transfer && liveWard(e)).map((e) => e.name));
    const held = [...(actor.items ?? [])].filter((i) => i.type === "weapon" && i.system?.equipped).map((i) => ({ properties: i.system.properties, melee: !/R$/.test(String(i.system.type?.value ?? "")) }));
    for (const effect of rows) {
      const f = effect.flags[ID], off = f.whileEffect ? waitsForEffect(f.whileEffect, active) : f.whileCentipede ? !d.hasCentipede(actor) : !duels(held);
      if (effect.disabled !== off) await effect.update({ disabled: off });
    }
  }
  const queue = (actor) => {
    if (actor?.documentName !== "Actor" || !(isActiveGM() || (actor.isOwner && !game.users?.activeGM))) return;
    const run = (SYNC.get(actor.uuid) ?? Promise.resolve()).then(() => syncPassives(actor)).catch((err) => reportError("passives", err)).finally(() => { if (SYNC.get(actor.uuid) === run) SYNC.delete(actor.uuid); });
    SYNC.set(actor.uuid, run);
    return run;
  };
  for (const hook of ["createActiveEffect", "updateActiveEffect", "deleteActiveEffect"]) Hooks.on(hook, (effect) => { if (effect?.parent?.documentName === "Actor") queue(effect.parent); });
  for (const hook of ["createItem", "deleteItem"]) Hooks.on(hook, (item) => { if (item?.parent?.documentName === "Actor") queue(item.parent); });
  Hooks.on("updateItem", (item, changes) => { if (item?.parent?.documentName === "Actor" && item.type === "weapon" && foundry.utils.hasProperty(changes ?? {}, "system.equipped")) queue(item.parent); });

  for (const hook of ["jjk5e.summoned", "jjk5e.summonEnded"]) Hooks.on(hook, (summoner) => { queue(summoner); });

  return { syncPassives, offerStep, heldWeapon, atMaximum };
}
