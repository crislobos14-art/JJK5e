/**
 * JJK5e — small rules of feats and techniques that end with one roll, read a weapon or shape a refined domain (3.45).
 * jjk5e.js calls connectExtras once and hands over its helpers.
 *
 * On an effect, flags.jjk5e:
 *   nextD20      { mode?: "advantage" | "disadvantage", formula?: "1d6" or "JJKSTEPS" (the CE paid), fixed?: 10, sure?: true (the attack hits), kinds?: ["attack" | "check" | "save"], physical?: true (only STR, DEX and CON without RCT) }  spent with the next d20
 *   nextDamage   { formula, type }   added to the next damage roll of its bearer and spent with it
 *   originAttack 1                   attacks of whoever applied it get that much against its bearer
 *   refined      "dice" | "speed" | "output" | "technique"   the benefits of Refined Domain, only inside one's own domain
 *   steps        true                the CE steps that were paid, written when the effect appears
 *   megaphone    true                written as its hit points, twice the CE score of its bearer; cursed words wear it out
 *   undoSummons  true                its bearer loses its summons
 *   veil         true                −1 to every roll for every 10% of corruption
 * On an item, flags.jjk5e:
 *   weaponDamage { [activityId]: { mode: "slash" | "add" | "only", type?, kind?: "melee" | "ranged" | "slashing", effect?: name, range?: true (how far that weapon reaches), magic?: true (its bonus counts for the attack roll too) } }
 *   hitDieCE     [activityId]        spends a hit die of the sheet and gives back the CE modifier
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { moreDice } from "./jjk5e-advanced.mjs";
export const FASTER = Object.freeze({ action: "bonus", bonus: "reaction", reaction: "special" });
/** Hours that have passed whole, and the seconds that wait for the next one. Pure. */
export function wholeHours(waiting, seconds) {
  const total = Math.max(0, Number(waiting) || 0) + Math.max(0, Number(seconds) || 0);
  return { hours: Math.floor(total / 3600), left: total % 3600 };
}
/** The dice of Cursed Energy Slash: the weapon's own damage and as many of its dice as the CE modifier. Pure. */
export function slashDice(base, mod) {
  const faces = /(\d*)d(\d+)/.exec(String(base ?? ""))?.[2];
  return faces ? `${Math.max(1, Number(mod) || 0)}d${faces}` : null;
}

export function connectExtras(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, hasFeatureNamed, liveWard, originActor, baseName, ceMod, jjkRollData, spendCE, activityCost, ownDomain, corruptionOf, packItem, poolRoom } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {};
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && test(flags(e), e) && liveWard(e));
  const rollerOf = (config) => (config?.subject?.documentName === "Actor" ? config.subject : actorOf(config?.subject) ?? null);
  const spend = (actor, effects) => { if (effects.length) viaTech("spendExtras", { actorUuid: actor.uuid, ids: effects.map((e) => e.id) })?.catch?.((err) => reportError("one-roll effect", err)); };
  GM_EXTRA.spendExtras = async ({ actorUuid, ids = [] }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), mine = [...(actor?.effects ?? [])].filter((e) => ids.includes(e.id) && (flags(e).nextD20 || flags(e).nextDamage)).map((e) => e.id);
    if (mine.length) await actor.deleteEmbeddedDocuments("ActiveEffect", mine);
    return !!mine.length;
  };
  TECH_ACTIONS.add("spendExtras");
  // Paid steps are fixed when the effect appears.
  Hooks.on("preCreateActiveEffect", quiet("steps", (effect) => { if (flags(effect).steps === true && effect.parent?.documentName === "Actor") effect.updateSource({ [`flags.${ID}.steps`]: Math.max(1, d.steps(effect)) }); }));
  Hooks.on("preCreateActiveEffect", quiet("megaphone", (effect) => {
    if (flags(effect).megaphone !== true || effect.parent?.documentName !== "Actor") return;
    const hp = 2 * (Number(effect.parent.system?.abilities?.[d.ceAbility(effect.parent)]?.value) || 10);
    effect.updateSource({ name: `Megaphone (${hp})`, [`flags.${ID}.megaphone`]: hp });
  }));
  /** The dice of an effect placed on somebody else count with the proficiency of whoever placed it. */
  Hooks.on("preCreateActiveEffect", quiet("one-roll effect", (effect) => {
    const formula = flags(effect).nextDamage?.formula;
    if (effect.parent?.documentName === "Actor" && flags(effect).nextD20?.formula === "JJKSTEPS") effect.updateSource({ [`flags.${ID}.nextD20.formula`]: String(Math.max(1, d.steps(effect))) });
    if (effect.parent?.documentName === "Actor" && /JJKORIGINPROF/.test(String(formula))) effect.updateSource({ [`flags.${ID}.nextDamage.formula`]: formula.replaceAll("JJKORIGINPROF", String(Number(originActor(effect)?.system?.attributes?.prof) || 2)) });
  }));

  /* ---- the next d20 ---- */
  const SEEN = new WeakSet(), USED = new WeakMap(), SURE = new Set();
  const cannotMiss = (actor, activity) => SURE.has(actor?.uuid) || (flags(activity?.item).cannotMiss ?? []).includes?.(activity?.id);
  const pre = (kind) => quiet("next d20", (config) => {
    const actor = rollerOf(config), roll = config?.rolls?.[0];
    if (!actor?.effects || !roll || SEEN.has(config)) return;
    SEEN.add(config);
    const rows = live(actor, (f) => f.nextD20 && (!f.nextD20.kinds || f.nextD20.kinds.includes(kind)) && (!f.nextD20.physical || ["str", "dex", "con"].includes(config.ability) || hasFeatureNamed(actor, "Reverse Cursed Technique")));
    for (const e of rows) {
      const { mode, formula, fixed } = flags(e).nextD20;
      if (mode === "advantage" || mode === "disadvantage") config[mode] = true;
      if (formula) (roll.parts ??= []).push(String(formula));
      if (fixed) for (const r of config.rolls) r.options = { ...(r.options ?? {}), minimum: fixed, maximum: fixed };
    }
    if (rows.length) USED.set(actor, rows); else USED.delete(actor);
    if (kind !== "attack") return;
    // Midi-QOL asks whether the attack hits after the roll, when its effect has already been spent.
    if (rows.some((e) => flags(e).nextD20.sure)) SURE.add(actor.uuid); else SURE.delete(actor.uuid);
    if (SURE.has(actor.uuid) && !d.midiActive()) (roll.parts ??= []).push(`99[${t("Domain.SureHitShort")}]`);
    const targets = [...(game.user?.targets ?? [])], n = targets.length === 1 ? live(targets[0].actor, (f, e) => f.originAttack && originActor(e)?.uuid === actor.uuid).reduce((sum, e) => sum + Number(flags(e).originAttack), 0) : 0;
    if (n) (roll.parts ??= []).push(String(n));
  });
  for (const [name, kind] of [["Attack", "attack"], ["SavingThrow", "save"], ["Concentration", "save"], ["AbilityCheck", "check"], ["Skill", "check"], ["ToolCheck", "check"]]) Hooks.on(`dnd5e.preRoll${name}V2`, pre(kind));
  for (const name of ["rollAttackV2", "rollSavingThrow", "rollAbilityCheck", "rollSkill", "rollToolCheck", "rollConcentration"]) Hooks.on(`dnd5e.${name}`, quiet("next d20", (rolls, data) => {
    const actor = rollerOf(data), rows = USED.get(actor);
    if (!rolls?.length || !rows) return;
    USED.delete(actor);
    spend(actor, rows);
  }));

  /* ---- Veil of the Faceless God: −1 to every roll for every 10% ---- */
  const veil = (actor) => (live(actor, (f) => f.veil).length ? Math.floor(corruptionOf(actor) / 10) : 0);

  /* ---- damage: the next roll, the weapon in hand and the refined domain ---- */
  // 3.68: a technique that uses the weapon it makes (the Regalia) reads that one, whatever else is in hand.
  const weaponsOf = (actor, rule) => { const made = [...(actor?.items ?? [])].filter((i) => i.type === "weapon" && rule.technique && flags(i).conjuredTechnique === rule.technique); return made.length ? made : heldWeapons(actor, rule); };
  const heldWeapons = (actor, rule) => [...(actor?.items ?? [])].filter((i) => i.type === "weapon" && i.system?.equipped !== false && (() => {
    const base = i.system?.damage?.base ?? {}, ranged = /R$/.test(String(i.system?.type?.value ?? "")), thrown = i.system?.properties?.has?.("thr") ?? [...(i.system?.properties ?? [])].includes("thr");
    if (!(base.denomination || base.custom?.enabled)) return false;
    return rule.kind === "slashing" ? [...(base.types ?? [])].includes("slashing") : rule.kind === "ranged" ? ranged || thrown : rule.kind === "melee" ? !ranged : true;
  })());
  const baseDice = (item) => { const b = item.system.damage.base; return b.custom?.enabled ? b.custom.formula : `${b.number || 1}d${b.denomination}${b.bonus ? ` + ${b.bonus}` : ""}`; };
  const WEAPON = new Map(), ASKING = new Set();
  const ruleOf = (activity) => { const own = flags(activity?.item), rule = own.weaponDamage?.[activity?.id]; return rule ? { ...rule, technique: own.technique } : undefined; };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rule = ruleOf(activity), actor = actorOf(activity);
    if (!rule || usage?.jjkHeld || !actor?.isOwner) return;
    const rows = weaponsOf(actor, rule), key = `${actor.uuid}|${activity.id}`;
    WEAPON.delete(key);
    // "only" keeps the damage written on the activity when no weapon is equipped (a Regalia that is not an item).
    if (!rows.length) { if (rule.mode === "only") return; ui.notifications.warn(t("Extra.NoWeapon")); return false; }
    if (rows.length === 1) { WEAPON.set(key, rows[0].id); return; }
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    if (!original || ASKING.has(key)) return false;
    ASKING.add(key);
    (async () => {
      const id = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
        content: `<label class="jjk-pick"><span>${t("Adv.Weapon")}</span><select name="weapon">${rows.map((w) => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join("")}</select></label>`,
        ok: { label: t("Common.OK"), callback: (_e, button) => button.form.elements.weapon.value } });
      if (!rows.some((w) => w.id === id)) return;
      WEAPON.set(key, id);
      const { workflow: _old, ...rest } = usage ?? {};
      await original.use({ ...rest, jjkHeld: true }, {}, {});
    })().catch((err) => reportError("weapon", err)).finally(() => ASKING.delete(key));
    return false;
  }, { priority: -55, label: "weapon damage" });
  const heldOf = (activity, rule) => { const actor = actorOf(activity), rows = weaponsOf(actor, rule); return rows.find((w) => w.id === WEAPON.get(`${actor?.uuid}|${activity.id}`)) ?? rows[0] ?? null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = ruleOf(activity), range = rule?.range ? heldOf(activity, rule)?.system?.range : null;
    if (Number(range?.value) > 0) d.updateOutputActivity(actorOf(activity), activity, { "range.value": String(range.value), "range.long": range.long ? String(range.long) : "", "range.units": range.units || "ft", "range.override": true });
  }, { priority: -56, label: "weapon range" });
  Hooks.on("dnd5e.preRollAttackV2", quiet("weapon bonus", (config) => {
    const rule = ruleOf(config?.subject), magic = rule?.magic ? Number(heldOf(config.subject, rule)?.system?.magicalBonus) || 0 : 0;
    if (magic && config.rolls?.[0]) (config.rolls[0].parts ??= []).push(String(magic));
  }));
  const TURNED = new WeakSet(), PAID = new WeakMap();
  Hooks.on("dnd5e.preRollDamageV2", quiet("extra damage", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!actor || !Array.isArray(rolls) || !rolls.length || TURNED.has(config)) return;
    TURNED.add(config);
    const rule = ruleOf(activity);
    if (rule) {
      const rows = weaponsOf(actor, rule), weapon = rows.find((w) => w.id === WEAPON.get(`${actor.uuid}|${activity.id}`)) ?? rows[0];
      if (weapon) {
        const own = [...weapon.system.activities?.values?.() ?? []].find((a) => a.type === "attack"), ability = own?.ability || (rule.kind === "ranged" ? "dex" : "str"), mod = Number(actor.system?.abilities?.[ability]?.mod) || 0, magic = Number(weapon.system.magicalBonus) || 0;
        const types = rule.type ? [rule.type] : [...(weapon.system.damage.base.types ?? [])], normal = { parts: [baseDice(weapon), String(rule.spell ? ceMod(actor) : mod), ...(magic ? [String(magic)] : [])], data: actor.getRollData?.() ?? {}, options: { type: types[0], types } };
        if (rule.mode === "only") config.rolls = [normal];
        else {
          if (rule.mode === "slash") { const dice = slashDice(baseDice(weapon), ceMod(actor)); if (dice) rolls[0].parts = [dice]; }
          config.rolls = [...rolls, normal];
        }
      }
    }
    if (activity.type !== "heal") {
      const rows = live(actor, (f) => f.nextDamage);
      for (const e of rows) config.rolls.push({ parts: [String(flags(e).nextDamage.formula)], data: actor.getRollData?.() ?? {}, options: { type: flags(e).nextDamage.type, types: [flags(e).nextDamage.type] } });
      if (rows.length) PAID.set(actor, rows); else PAID.delete(actor);
      const mod = Math.max(0, ceMod(actor)), pulse = d.initiativePulse(activity), chosen = actor.getFlag?.(ID, "refinedTechnique") === activity.item?.id;
      if (mod && ((pulse && refined(actor, "dice")) || (chosen && refined(actor, "technique")))) config.rolls[0].parts = (config.rolls[0].parts ?? []).map((p, i) => (i ? p : moreDice(p, mod)));
    }
  }));

  // Spent when the dice are rolled: closing the damage window keeps the effect.
  Hooks.on("dnd5e.rollDamageV2", quiet("extra damage", (rolls, data) => {
    const actor = rollerOf(data), rows = PAID.get(actor);
    if (!rolls?.length || !rows) return;
    PAID.delete(actor);
    spend(actor, rows);
  }));

  /* ---- Refined Domain: each benefit is an effect of the feat that its owner turns on ---- */
  const refined = (actor, kind) => ownDomain(actor) && [...(actor?.items ?? [])].some((i) => baseName(i) === "Refined Domain" && [...(i.effects ?? [])].some((e) => flags(e).refined === kind && !e.disabled));
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!flags(activity?.item).technique || flags(activity.item).domainActivity === activity.id || !activity.updateSource) return;
    const changes = {}, max = activity.consumption?.scaling;
    // «Your innate technique features action costs reduced by one while your domain is active.»
    if (refined(actor, "speed") && FASTER[activity.activation?.type]) Object.assign(changes, { "activation.type": FASTER[activity.activation.type], "activation.override": true });
    // «When a feature lets you spend up to a certain amount of cursed energy, that maximum amount is doubled.»
    if (refined(actor, "output") && max?.allowed && max.max && flags(activity.item).ceSteps?.[activity.id]) changes["consumption.scaling.max"] = `2 * (${max.max})`;
    if (Object.keys(changes).length) d.updateOutputActivity(actor, activity, changes);
  }, { priority: -80, label: "refined domain" });
  const REFINED_PICK = "RefinedTechPick1";
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== REFINED_PICK || !actor?.isOwner) return;
    const rows = [...actor.items].filter((i) => flags(i).technique && !flags(i).domain && [...(i.system?.activities?.values?.() ?? [])].some((a) => a.damage?.parts?.length));
    if (!rows.length) return;
    const id = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: `<label class="jjk-pick"><span>${t("Extra.Technique")}</span><select name="id">${rows.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join("")}</select></label>`, ok: { label: t("Common.OK"), callback: (_e, button) => button.form.elements.id.value } });
    if (rows.some((i) => i.id === id)) { await actor.setFlag(ID, "refinedTechnique", id); ui.notifications.info(t("Extra.Refined", { name: actor.items.get(id).name })); }
  });

  /* ---- Opportunistic Blow: the enemy rolls its cursed energy check before the reaction is spent ---- */
  const BLOW = "6myPwHvhmbp9J5bi", CHECKING = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), target = [...(game.user?.targets ?? [])][0]?.actor;
    if (activity?.id !== BLOW || usage?.jjkNoticed || !actor?.isOwner || !target) return;
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    if (!original || CHECKING.has(actor.uuid)) return false;
    CHECKING.add(actor.uuid);
    (async () => {
      const dc = Number(jjkRollData(actor).cedc) || 10, roll = await new Roll(`1d20 + ${ceMod(target)}`).evaluate();
      await roll.toMessage?.({ speaker: ChatMessage.getSpeaker?.({ actor: target }), flavor: t("Extra.Noticed", { name: esc(target.name), dc }) });
      if (roll.total >= dc) return ui.notifications.info(t("Extra.NotDistracted", { name: target.name }));
      const { workflow: _old, ...rest } = usage ?? {};
      await original.use({ ...rest, jjkNoticed: true }, {}, {});
    })().catch((err) => reportError("opportunistic blow", err)).finally(() => CHECKING.delete(actor.uuid));
    return false;
  }, { priority: -90, label: "opportunistic blow" });

  /* ---- Hollow Purple: what was prepared is spent when it is released ---- */
  const PURPLE = new Set(["EXI2n1xQ1b4mh8fm"]);
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), ready = PURPLE.has(activity?.id) ? live(actor, (f) => f.purpleReady).map((e) => e.id) : [];
    if (ready.length && actor.isOwner) await actor.deleteEmbeddedDocuments("ActiveEffect", ready);
  });

  /* ---- Heavenly Pacts: Overgeneration and Healing Incompatibility ---- */
  const OVER = "Heavenly Pact: Overgeneration", NO_HEALING = "Heavenly Pact: Healing Incompatibility";
  let clock = null;
  onHook("updateWorldTime", async (now) => {
    const passed = clock === null ? 0 : Math.max(0, Number(now) - clock);
    clock = Number(now);
    if (!isActiveGM() || !passed) return;
    for (const actor of game.actors ?? []) {
      if (!hasFeatureNamed(actor, OVER)) continue;
      // «You regain 1 CE every hour you do not have the incapacitated condition.»
      const out = ["incapacitated", "unconscious", "paralyzed", "petrified", "stunned", "dead"].some((s) => actor.statuses?.has?.(s)), { hours, left } = wholeHours(actor.getFlag(ID, "overHours"), out ? 0 : passed);
      if (left !== (Number(actor.getFlag(ID, "overHours")) || 0)) await actor.setFlag(ID, "overHours", left);
      const n = Math.min(hours, poolRoom(actor));
      if (n > 0) await spendCE(actor, -n, OVER);
    }
  });
  Hooks.once("ready", () => { clock = Number(game.time?.worldTime) || 0; });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!(flags(activity?.item).hitDieCE ?? []).includes?.(activity.id) || !actor?.isOwner) return;
    const n = Math.min(Math.max(0, ceMod(actor)), poolRoom(actor));
    if (n) await spendCE(actor, -n, activity.item.name);
  });
  /** «Any attempt to heal you causes the cursed energy to be wasted and you take necrotic damage equal to the CE spent.» */
  // healingProhibited has already taken the healing away: what is left to add is the damage.
  Hooks.on("dnd5e.calculateDamage", quiet("healing incompatibility", (actor, damages, options) => {
    if (!Array.isArray(damages) || options?.midiUndo || options?.jjk5eReaction || !hasFeatureNamed(actor, NO_HEALING) || !damages.some((x) => x.type === "healing")) return;
    const activity = options?.originatingMessage?.getAssociatedActivity?.(), item = activity?.item, name = baseName(item);
    if (!activity || !(flags(item).technique || /Reverse Cursed|Reverse Technique|Healing Pool/i.test(name ?? ""))) return;
    const steps = Number(options.originatingMessage.flags?.dnd5e?.scaling ?? options.originatingMessage.system?.scaling) || 0, cost = Math.max(0, Math.floor((Number(activityCost(activity)) || 0) + steps * (Number(flags(item).ceSteps?.[activity.id]) || 0)));
    for (const x of damages) if (x.type === "healing") Object.assign(x, { value: cost, type: "necrotic" });
    if (Number.isFinite(damages.amount)) damages.amount = damages.reduce((sum, x) => sum + (["temphp", "maximum"].includes(x.type) ? 0 : Number(x.value) || 0), 0);
  }));
  /** «When you expend a hit die to regain hit points, you gain twice the amount.» */
  Hooks.on("dnd5e.preRollHitDieV2", quiet("sturdiness", (config) => {
    const actor = rollerOf(config), roll = config?.rolls?.[0];
    if (roll?.parts?.length && hasFeatureNamed(actor, NO_HEALING)) roll.parts = [`2 * (${roll.parts.join(" + ")})`];
  }));

  /* ---- Festering Life Sword: a weapon of the sheet becomes the cursed tool until a long rest ---- */
  const FESTER = "wHZGMpzazgQpVQVa";
  async function restore(actor) {
    const made = [...(actor?.items ?? [])].filter((i) => flags(i).transformedFrom);
    for (const item of made) { const old = actor.items.get(flags(item).transformedFrom); if (old) await old.update({ "system.equipped": true, "flags.jjk5e.transformed": false }); }
    if (made.length) await actor.deleteEmbeddedDocuments("Item", made.map((i) => i.id));
  }
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== FESTER || !actor?.isOwner) return;
    await restore(actor);
    const rows = [...actor.items].filter((i) => i.type === "weapon" && i.system?.equipped);
    if (!rows.length) return ui.notifications.warn(t("Extra.NoWeapon"));
    const id = rows.length === 1 ? rows[0].id : await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: `<label class="jjk-pick"><span>${t("Adv.Weapon")}</span><select name="weapon">${rows.map((w) => `<option value="${esc(w.id)}">${esc(w.name)}</option>`).join("")}</select></label>`, ok: { label: t("Common.OK"), callback: (_e, button) => button.form.elements.weapon.value } });
    const old = actor.items.get(id), tool = old && await packItem("jjk5e-equipment", "Festering Life Sword");
    if (!tool) return;
    const { _id, ...data } = tool.toObject();
    data.system = { ...data.system, equipped: true, proficient: 1 };
    data.flags = { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), transformedFrom: old.id } };
    await actor.createEmbeddedDocuments("Item", [data]);
    await old.update({ "system.equipped": false, "flags.jjk5e.transformed": true });
    await chat(actor, `<p>${t("Extra.Festered", { name: esc(old.name) })}</p>`);
  });
  onHook("dnd5e.restCompleted", async (actor, result) => { if ((result?.longRest || result?.type === "long") && actor?.isOwner) await restore(actor); });
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value") || Number(actor.system?.attributes?.hp?.value) > 0) return;
    if (actor.statuses?.has?.("dead")) await restore(actor);
  });

  /* ---- Cursed Shield: how much cursed energy comes, the save against it and what is gained ---- */
  const SHIELD = "qWHnHecd13R6ExwJ";
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id !== SHIELD || !actor?.isOwner) return;
    const ev = d.eventOf?.(activity) ?? null;
    const n = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: `<label>${t("Extra.Incoming")} <input type="number" name="n" min="1" max="100" step="1" value="${Math.min(100, Math.max(1, Math.round(ev?.ce ?? 1)))}"></label>`, ok: { label: t("Common.OK"), callback: (_e, button) => Number(button.form.elements.n.value) } });
    if (!Number.isInteger(n) || n < 1 || n > 100) return;
    const dc = 10 + Math.floor(n / 2), rolls = await actor.rollSavingThrow({ ability: "con", target: dc }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
    if (!Number.isFinite(total)) return;
    const back = total >= dc ? Math.min(n, poolRoom(actor)) : 0;
    if (back) await spendCE(actor, -back, activity.item.name);
    await chat(actor, `<p>${t(total >= dc ? "Extra.Absorbed" : "Extra.NotAbsorbed", { name: esc(actor.name), n: back, dc })}</p>`);
    if (ev) await d.negated?.(activity, ev, total >= dc);
  });

  /* ---- Eye Drops: half the damage to the eyes, and a save to stay at 1 ---- */
  const DROPS = "n5KWHTsynSVi18hB";
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), trackers = game.modules.get(ID)?.api?.trackers;
    if (activity?.id !== DROPS || !actor?.isOwner || !trackers?.hurtEyes) return;
    const n = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: `<label>${t("Extra.EyeDamage")} <input type="number" name="n" min="1" max="500" step="1" value="1"></label>`, ok: { label: t("Common.OK"), callback: (_e, button) => Number(button.form.elements.n.value) } });
    if (!Number.isInteger(n) || n < 1 || n > 500) return;
    await strainEyes(actor, n);
  });
  // «Any HP you regain affects your eyes as well», unless they are at 0.
  onHook("dnd5e.applyDamage", async (actor, amount, options) => {
    if (!actor?.isOwner || !(Number(amount) < 0) || options?.midiUndo || ![...(actor?.items ?? [])].some((i) => baseName(i) === "Immobilizing Eyes")) return;
    const eyes = await game.modules.get(ID)?.api?.trackers?.hurtEyes?.(actor, 0, false);
    if (eyes?.before > 0) await eyes.write(eyes.before - Math.trunc(Number(amount)));
  });
  /** «Your eyes take 1 damage for every 1 a creature rolls above your save DC»: halved with Eye Drops; at 0, blinded. */
  async function strainEyes(actor, n) {
    const trackers = game.modules.get(ID)?.api?.trackers, item = [...(actor?.items ?? [])].find((i) => i.system?.activities?.get?.(DROPS));
    if (!(n > 0) || !trackers?.hurtEyes) return false;
    const eyes = await trackers.hurtEyes(actor, n, !!item), uses = item?.system?.uses, left = (Number(uses?.max) || 0) - (Number(uses?.spent) || 0);
    let end = Math.max(0, eyes.before - eyes.taken);
    if (!(eyes.before > 0)) return false;
    if (item && eyes.zero && left > 0) {
      await item.update({ "system.uses.spent": (Number(uses.spent) || 0) + 1 });
      let saved = hasFeatureNamed(actor, "Reverse Cursed Technique");
      if (!saved) { const rolls = await actor.rollSavingThrow({ ability: "con", target: 20 }, { configure: false }, {}); saved = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total) >= 20; }
      if (saved) end = 1;
    }
    await eyes.write(end);
    await chat(actor, `<p>${t("Extra.Eyes", { name: esc(actor.name), n: eyes.taken, left: end })}</p>`);
    if (end > 0) return true;
    const gaze = [...actor.items].find((i) => baseName(i) === "Immobilizing Eyes"), blind = [...(gaze?.effects ?? [])].find((e) => e.statuses?.has?.("blinded"));
    if (blind && ![...actor.effects].some((e) => e.name === blind.name)) { const { _id, ...data } = blind.toObject(); await actor.createEmbeddedDocuments("ActiveEffect", [d.fxData({ ...data, transfer: false, disabled: false, origin: gaze.uuid })]); }
    return true;
  }

  /* ---- Inauspicious Beast Banishment: a failed save undoes what that creature had summoned ---- */
  onHook("createActiveEffect", async (effect) => {
    const summoner = effect?.parent;
    if (!isActiveGM() || !flags(effect).undoSummons || summoner?.documentName !== "Actor") return;
    const names = [];
    for (const scene of game.scenes ?? []) {
      const mine = [...(scene.tokens ?? [])].filter((tk) => d.summonerUuid(tk) === summoner.uuid);
      names.push(...mine.map((tk) => tk.name));
      if (mine.length) await scene.deleteEmbeddedDocuments("Token", mine.map((tk) => tk.id));
    }
    if (names.length) await chat(summoner, `<p>${t("Extra.Undone", { names: esc(names.join(", ")) })}</p>`);
  });

  /* ---- Luck of the Draw: 2d20 CE and 1d4 minutes ---- */
  const LUCK = "mzyA3bqRWQ2H0szs", LUCKY = new Map(), LUCK_COST = new Map();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (activity?.id !== LUCK || usage?.jjkLuck || !actor?.isOwner) return;
    const original = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    if (!original || LUCKY.has(actor.uuid)) return false;
    LUCKY.set(actor.uuid, null);
    (async () => {
      // «If you expand your domain as a reaction to another Domain Expansion, you can choose to spend 20 CE or to roll 2d20.»
      const fixed = d.answersDomain(actor, activity) ? await askInk({ title: activity.item.name, width: 420, action: t("Common.OK"), cancel: t("Common.Cancel"),
        content: inkGroup(t("Extra.LuckAsk"), [["20", t("Extra.LuckPay")], ["roll", t("Extra.LuckRoll")]].map(([value, label], i) => inkCard({ type: "radio", name: "cost", value, label, checked: !i })).join("")),
        read: (form) => [...form.querySelectorAll('input[name="cost"]')].find((x) => x.checked)?.value ?? null }) : "roll";
      if (!fixed) return void LUCKY.delete(actor.uuid);
      const cost = await new Roll(fixed === "20" ? "20" : "2d20").evaluate(), have = d.poolOf(actor);
      if (fixed !== "20") await cost.toMessage?.({ speaker: ChatMessage.getSpeaker?.({ actor }), flavor: t("Extra.LuckCost") });
      LUCKY.delete(actor.uuid);
      if (have < Math.max(20, cost.total)) return ui.notifications.warn(t("Extra.LuckShort", { n: cost.total, have }));
      const { workflow: _old, ...rest } = usage ?? {};
      LUCK_COST.set(actor.uuid, { cost: cost.total, item: original.item.uuid });
      await original.use({ ...rest, jjkLuck: true }, {}, {});
    })().catch((err) => { LUCKY.delete(actor.uuid); reportError("luck of the draw", err); });
    return false;
  }, { priority: -95, label: "luck of the draw" });
  // The rest is paid when the domain opens: a cancelled expansion costs nothing more.
  onHook("createActiveEffect", async (effect) => {
    const actor = effect?.parent, pending = LUCK_COST.get(actor?.uuid);
    if (!pending || !flags(effect).domainOpen) return;
    LUCK_COST.delete(actor.uuid);
    if (flags(effect).domainItemUuid !== pending.item) return;
    const { cost } = pending;
    if (cost !== 20) await spendCE(actor, cost - 20, effect.name);
    if (flags(effect).quick) return;
    const time = await new Roll("1d4").evaluate();
    await time.toMessage?.({ speaker: ChatMessage.getSpeaker?.({ actor }), flavor: t("Extra.LuckTime") });
    await effect.update({ duration: d.minutes(effect, time.total) });
  });

  /* ---- Sunshine: + CE modifier against whoever is inside the sunny aura ---- */
  const RAY = "vvg0y1Ga9QXl6bXU";
  Hooks.on("dnd5e.preRollDamageV2", quiet("sunshine", (config) => {
    const activity = config?.subject, actor = actorOf(activity), targets = [...(game.user?.targets ?? [])], token = targets.length === 1 ? targets[0].document ?? targets[0] : null, sun = activity?.id === RAY && live(actor, (_f, e) => e.name === "Sunny Day").at(-1);
    if (!sun || !token || !config.rolls?.[0]) return;
    const radius = 20 + 5 * Math.max(0, (Number(flags(sun).steps) || 1) - 1);
    if (d.near(actor, token, radius)) (config.rolls[0].parts ??= []).push(String(Math.max(0, ceMod(actor))));
  }));

  /* ---- Pain Breaker: Pain Killer also ends a condition and stabilizes ---- */
  onHook("createActiveEffect", async (effect) => {
    const patient = effect?.parent, healer = patient?.documentName === "Actor" && flags(effect).stopsDamageOverTime ? originActor(effect) : null;
    if (!healer?.isOwner || !d.decides(healer) || !hasFeatureNamed(healer, "Pain Breaker")) return;
    const rows = [...new Set([...patient.effects].filter((e) => e.id !== effect.id && !e.transfer && !e.disabled).flatMap((e) => [...(e.statuses ?? [])]))].filter((s) => CONFIG.DND5E?.conditionTypes?.[s] && !["exhaustion", "dead", "unconscious"].includes(s));
    const pick = rows.length ? await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: "Pain Breaker" }, position: { width: 420 }, rejectClose: false,
      content: `<label class="jjk-pick"><span>${t("Extra.Condition")}</span><select name="c">${rows.map((s) => { const l = CONFIG.DND5E.conditionTypes[s]; return `<option value="${esc(s)}">${esc(game.i18n?.localize?.(l.name ?? l.label ?? s) ?? s)}</option>`; }).join("")}</select></label>`, ok: { label: t("Common.OK"), callback: (_e, button) => button.form.elements.c.value } }) : null;
    await viaTech("painBreaker", { actorUuid: healer.uuid, patientUuid: patient.uuid, effectId: effect.id, status: rows.includes(pick) ? pick : null });
  });
  GM_EXTRA.painBreaker = async ({ actorUuid, patientUuid, effectId, status }) => {
    const healer = await fromUuid(actorUuid).catch(() => null), patient = await fromUuid(patientUuid).catch(() => null), effect = patient?.effects?.get?.(effectId);
    if (!hasFeatureNamed(healer, "Pain Breaker") || originActor(effect)?.uuid !== actorUuid) return false;
    if (status) { const ids = [...patient.effects].filter((e) => !e.transfer && e.statuses?.has?.(status)).map((e) => e.id); if (ids.length) await patient.deleteEmbeddedDocuments("ActiveEffect", ids); }
    if (Number(patient.system?.attributes?.hp?.value) <= 0 && patient.type === "character") await patient.update({ "system.attributes.death.success": 3, "system.attributes.death.failure": 0 });
    return true;
  };
  TECH_ACTIONS.add("painBreaker");

  /** Break the Strong: the damage of the effect against the threshold of the one who saves (with Midi-QOL, which rolls it first). */
  const strongEdge = (saver, damage) => {
    if (!(damage > 0) || !hasFeatureNamed(saver, "Break the Strong") || !live(saver, (_f, e) => ["Inverse", "Inverse (quick)"].includes(e.name)).length) return null;
    const limit = d.threshold(saver);
    return damage > limit ? "advantage" : damage < limit ? "disadvantage" : null;
  };
  return { veil, refined, cannotMiss, strongEdge, strainEyes };
}
