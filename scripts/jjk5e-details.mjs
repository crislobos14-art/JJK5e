/**
 * JJK5e — small print of the innate techniques (3.51): what an effect does to somebody else's attacks, auras that hurt or heal by
 * themselves, marks in two steps, temporary cursed energy, ice that goes with its owner, checks to break free, and stolen
 * abilities pushed further. jjk5e.js calls connectDetails once.
 *
 * On an item, flags.jjk5e:
 *   endsOwn          { [activityId]: [names] }        that use ends the effects of the user with those names
 *   tempCEFromDamage { [activityId]: part }           temporary cursed energy: that part of the damage rolled, while the domain is open
 *   losesControl     { activity, off, effect, dc }    a contest that the user loses turns off the effect `off`; a save brings it back
 *   foreseenCritical seconds                          the first hit of each turn with that technique against somebody seen so far ahead is a critical
 *   redirects        { [activityId]: "ranged" }       it rolls the damage of the last attack of that kind of the creature it aims at
 * On an effect:
 *   attackedHarder { dice }          each attack against its bearer deals those dice more
 *   endsWithOrigin [statuses]        it ends when its caster has one of them
 *   withFeature { name, changes }    changes that it brings when its caster has that feature
 *   breaksConcentration level        its bearer loses concentration, from that level of the caster
 *   critMark true | "primed"         a hit of the caster primes it: its next attack has advantage and is a critical, and ends it
 *   decays true                      damage of Rotten Blood at the start of the caster's turn; poison and lost maximum from 6th level
 *   aura { feet, when, who, activity, step?, fail? }   `when`: "enter", and "start" or "end" of the turn of others
 *   breakFree { skills }             its bearer may use an action to roll one of them against the DC of the caster
 *   wrench { skill, strain }           at the end of its turn its bearer rolls that skill: a success ends it, and hurts the eyes of the caster
 *   fades { effect }                 5 ft less speed at the start of each turn of its bearer; at 0, that other effect
 *   boosts { activity, dice }          the next damage of that activity has those dice more
 *   stabilizes true                    its bearer is stable when it drops to 0 hit points
 *   digest "efficiency" | "output" | "speed" | "reinforcement" | "instinct"
 * Change keys that the module adds up itself: flags.jjk5e.fx.techniqueBonus, .extraDice, .tempCE, .extraCE.
 * On an actor: ceTemp { [key]: { n, spent } }.
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
const KEY = "flags.jjk5e.fx.";
/** Statuses that also leave a creature incapacitated. */
const DOWN = { incapacitated: ["incapacitated", "stunned", "paralyzed", "petrified", "unconscious"] };
/** Whether one of the statuses a creature has is one of those that end the effect. Pure. */
export const endsBy = (statuses, wanted) => (wanted ?? []).some((w) => (DOWN[w] ?? [w]).some((s) => statuses.has(s)));
/** What stays spent of a pool when its temporary energy goes away: that energy was spent first. Pure. */
export const spentAfterTemp = (now, { n, spent }) => now - Math.min(n, Math.max(0, now - spent));
/** The dice that an attack adds: `n` more of its own first die. Null without dice. Pure. */
export const sameDice = (parts, n) => { const die = String((parts ?? []).join(" + ")).match(/\d*d(\d+)/)?.[1]; return die && n > 0 ? `${n}d${die}` : null; };
/** One step less: full turn, action, bonus action, reaction. What costs none of them stays as it is. Pure. */
export const quicker = (type, fullTurn = false) => (fullTurn ? "action" : { action: "bonus", bonus: "reaction" }[type] ?? type);

export function connectDetails(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, fxChanges, changesOf, liveWard, baseName, ceDC, levelOf, hasFeatureNamed, actorToken, feetBetween, originActor, originItem, docClass, jjkRollData, updateActivity, findPool, syncPool, loseMaximum, openingOf, stepsOf, secondsOf } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const MODES = ["walk", "fly", "swim", "climb", "burrow"];
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const rollData = (actor) => ({ ...(actor?.getRollData?.() ?? {}), jjk: jjkRollData(actor) });
  const here = () => [...(canvas?.scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk)), hpOf = (actor) => Number(actor?.system?.attributes?.hp?.value) || 0;
  const everyone = () => [...new Map([...(game.actors ?? []), ...here().map((tk) => tk.actor)].map((a) => [a.uuid, a])).values()];
  const number = (formula, actor) => { try { return Math.floor(Number(new Roll(String(formula), rollData(actor)).evaluateSync({ strict: false }).total) || 0); } catch { return 0; } };
  /** The sum of one of the keys of the module over the live effects of an actor. */
  const total = (actor, key) => live(actor, () => true).reduce((sum, e) => sum + changesOf(e).filter((c) => c.key === KEY + key && !/JJK/.test(c.value)).reduce((n, c) => n + number(c.value, actor), 0), 0);
  const activityOf = (options) => options?.originatingMessage?.getAssociatedActivity?.() ?? (() => { try { return fromUuidSync(options?.midi?.activityUuid ?? ""); } catch { return null; } })();
  const marked = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const copy = (item, id, extra = {}) => { const { _id, ...data } = [...item.effects].find((e) => e.id === id)?.toObject() ?? {}; return _id ? fxData({ ...data, transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), ...extra } } }) : null; };
  const once = (() => { const seen = new Set(); return (key) => { if (seen.has(key)) return false; seen.add(key); if (seen.size > 800) seen.delete(seen.values().next().value); return true; }; })();
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);

  /* ---- damage: techniques that hit harder, the die of the attack, and creatures that are held ---- */
  const primed = (actor, target) => live(target, (f, e) => f.critMark === "primed" && originActor(e)?.uuid === actor?.uuid)[0] ?? null;
  const SEEN = new WeakSet();
  Hooks.on("dnd5e.preRollDamageV2", quiet("technique details", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!actor || !Array.isArray(rolls) || !rolls.length || activity.type === "heal" || SEEN.has(config)) return;
    SEEN.add(config);
    const technique = flags(activity.item).technique, bonus = technique ? total(actor, "techniqueBonus") : 0, list = marked();
    if (bonus) (rolls[0].parts ??= []).push(String(bonus));
    for (const effect of live(actor, (f) => !!f.boosts?.activity && f.boosts.activity === activity.id)) { rolls[0].parts.push(flags(effect).boosts.dice); if (effect.isOwner) effect.delete().catch((err) => reportError("technique details", err)); }
    const shot = flags(activity.item).redirects?.[activity.id] ? shotOf(actor, list[0]?.actor) : null, theirs = shot?.getDamageConfig?.({})?.rolls;
    if (theirs?.length) config.rolls = theirs.map((roll) => ({ ...roll, options: { ...(roll.options ?? {}), isCritical: false } }));
    if (activity.type !== "attack") return;
    const more = sameDice(rolls[0].parts, total(actor, "extraDice")), held = list.length ? list.map((tk) => live(tk.actor, (f) => f.attackedHarder?.dice).map((e) => flags(e).attackedHarder.dice)) : [], type = rolls[0].options?.type, types = rolls[0].options?.types;
    if (more) rolls.push({ parts: [more], data: rollData(actor), options: { type, types } });
    // With several targets, only the dice that all of them would take.
    for (const dice of held[0] ?? []) if (held.every((row) => row.includes(dice))) rolls.push({ parts: [dice], data: rollData(actor), options: { type, types } });
    if (list.length === 1 && (primed(actor, list[0].actor) || foreseen(activity, actor, list[0].actor, config))) { config.isCritical = true; for (const roll of rolls) (roll.options ??= {}).isCritical = true; }
  }));

  /** Predictable Strikes: «Once per turn […] against a creature that you can see 3 seconds into the future». A critical is left for a later hit. */
  function foreseen(activity, actor, target, config) {
    const far = [...actor.items].map((i) => (flags(i).technique === flags(activity.item).technique ? Number(flags(i).foreseenCritical) || 0 : 0)).find(Boolean);
    return !!far && !config.isCritical && secondsOf(target, actor) >= far && once(`foreseen:${actor.uuid}:${stamp()}`);
  }
  /* ---- Sky Shape: «redirecting the attack and dealing the attack's damage» ---- */
  // Whoever shoots tells the target, which may belong to somebody else.
  onHook("dnd5e.rollAttackV2", async (_rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), list = actor?.isOwner && activity.attack?.type?.value === "ranged" ? marked().filter((tk) => [...tk.actor.items].some((i) => flags(i).redirects)) : [];
    for (const tk of list) await viaTech("lastShot", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: tk.uuid });
  });
  GM_EXTRA.lastShot = async ({ actorUuid, activityUuid, tokenUuid }) => { const target = (await fromUuid(tokenUuid).catch(() => null))?.actor; return target ? !!(await target.setFlag(ID, "lastShot", { by: actorUuid, activity: activityUuid })) : false; };
  TECH_ACTIONS.add("lastShot");
  const shotOf = (actor, by) => { const row = flags(actor).lastShot; try { return row && row.by === by?.uuid ? fromUuidSync(row.activity) : null; } catch { return null; } };

  /* ---- Dove ward: «reduced to 0 hit points or making death saves, they are instead stabilized» ---- */
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || actor.type !== "character" || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value") || hpOf(actor) > 0 || !live(actor, (f) => f.stabilizes).length) return;
    await actor.update({ "system.attributes.death.success": 3, "system.attributes.death.failure": 0 });
  });

  /* ---- Cursed Mark: the first hit primes it, the second is the critical that ends it ---- */
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!target?.isOwner || !(Number(amount) > 0) || options?.midiUndo) return;
    // Without the activity, the item that dealt the damage says whether it was an attack.
    const activity = activityOf(options), { item, actor } = d.damageSource(options);
    if (!actor || !(activity?.type ? activity.type === "attack" : [...(item?.system?.activities?.values?.() ?? [])].some((a) => a.type === "attack"))) return;
    for (const effect of live(target, (f, e) => f.critMark && originActor(e)?.uuid === actor.uuid)) {
      if (flags(effect).critMark === "primed") await effect.delete();
      else await effect.update({ [`flags.${ID}.critMark`]: "primed", [`flags.${ID}.versusOrigin`]: "grantsAdvantage" });
    }
  });
  GM_EXTRA.endOwn = async ({ actorUuid, names = [] }) => {
    for (const holder of everyone()) {
      const ids = live(holder, (_f, e) => names.includes(e.name) && originActor(e)?.uuid === actorUuid).map((e) => e.id);
      if (ids.length) await holder.deleteEmbeddedDocuments("ActiveEffect", ids);
    }
    return true;
  };
  TECH_ACTIONS.add("endOwn");
  onHook("dnd5e.preUseActivity", (activity) => {
    const names = flags(activity?.item).endsOwn?.[activity?.id], actor = actorOf(activity);
    if (names && actor?.isOwner) viaTech("endOwn", { actorUuid: actor.uuid, names })?.catch?.((err) => reportError("cursed mark", err));
  }, { priority: 90, label: "cursed mark" });

  /* ---- effects that depend on their caster ---- */
  Hooks.on("preCreateActiveEffect", quiet("technique details", (effect) => {
    const f = flags(effect), caster = effect.parent?.documentName === "Actor" ? originActor(effect) : null;
    if (f.withFeature && caster && hasFeatureNamed(caster, f.withFeature.name)) effect.updateSource(fxChanges([...changesOf(effect), ...f.withFeature.changes.map((c) => ({ priority: 20, ...c }))]));
    if (f.digest === "speed") effect.updateSource(fxChanges(MODES.filter((k) => Number(effect.parent.system?.attributes?.movement?.[k]) > 0).map((k) => ({ key: `system.attributes.movement.${k}`, mode: 2, value: `+${5 * stepsOf(effect)}`, priority: 25 }))));
    if (f.decays && caster && levelOf(caster) >= 6) effect.updateSource({ statuses: [...new Set([...(effect.statuses ?? []), "poisoned"])] });
  }));
  onHook("createActiveEffect", async (effect) => {
    if (!isActiveGM()) return;
    const holder = effect.parent, f = flags(effect);
    if (holder?.documentName !== "Actor") return;
    const caster = originActor(effect);
    if (f.breaksConcentration && caster && levelOf(caster) >= f.breaksConcentration && holder.concentration?.effects?.size) await holder.endConcentration?.();
    // «All ice created by your technique will last until […] you are poisoned, incapacitated, or unconscious.»
    if (effect.statuses?.size) for (const other of everyone()) {
      const ids = live(other, (g, e) => g.endsWithOrigin && originActor(e)?.uuid === holder.uuid && endsBy(new Set(effect.statuses), g.endsWithOrigin)).map((e) => e.id);
      if (ids.length) await other.deleteEmbeddedDocuments("ActiveEffect", ids);
    }
  });

  /* ---- temporary cursed energy: it raises the maximum, and what is spent comes out of it first ---- */
  async function grantCE(actor, key, n, cause = null) {
    const pool = n > 0 && findPool(actor), held = flags(actor).ceTemp ?? {};
    if (!pool || held[key]) return false;
    await actor.setFlag(ID, "ceTemp", { ...held, [key]: { n, spent: Number(pool.system.uses?.spent) || 0 } });
    if (key.startsWith("domain_")) Hooks.callAll("jjk5e.ceLent", actor, key, n, cause);
    await syncPool(actor);
    await chat(actor, `<p>${t("Detail.TempCE", { name: esc(actor.name), n })}</p>`);
    return true;
  }
  async function endCE(actor, key) {
    const held = flags(actor).ceTemp ?? {}, row = held[key], pool = row && findPool(actor);
    if (!row) return false;
    const { [key]: _gone, ...rest } = held;
    await actor.unsetFlag(ID, "ceTemp");
    if (Object.keys(rest).length) await actor.setFlag(ID, "ceTemp", rest);
    if (pool) {
      const spent = Number(pool.system.uses?.spent) || 0, left = spentAfterTemp(spent, row), lent = key.startsWith("domain_");
      // The undo of a use that closed the domain lends it again, with what had been spent of it.
      if (lent) Hooks.callAll("jjk5e.ceLentEnds", actor, key, { ...row, back: spent - left });
      await pool.update({ "system.uses.spent": left }, lent ? { jjkRewind: true } : {});
    }
    await syncPool(actor);
    return true;
  }
  /** For the undo of a use: energy that a domain lent, taken away or lent again. */
  async function lendAgain(actor, rows) {
    const pool = findPool(actor), held = flags(actor).ceTemp ?? {}, mine = Object.entries(rows).filter(([key]) => !held[key]);
    if (!pool || !mine.length) return false;
    await actor.setFlag(ID, "ceTemp", { ...held, ...Object.fromEntries(mine.map(([key, { n, spent }]) => [key, { n, spent }])) });
    await syncPool(actor);
    const back = mine.reduce((sum, [, row]) => sum + (Number(row.back) || 0), 0);
    if (back) await pool.update({ "system.uses.spent": (Number(pool.system.uses?.spent) || 0) + back }, { jjkRewind: true });
    await syncPool(actor);
    return true;
  }
  onHook("createActiveEffect", async (effect) => {
    const holder = effect.parent;
    if (!isActiveGM() || holder?.documentName !== "Actor" || originActor(effect)?.uuid === holder.uuid) return;
    const n = changesOf(effect).filter((c) => c.key === `${KEY}tempCE`).reduce((sum, c) => sum + number(c.value, holder), 0);
    if (n > 0) await grantCE(holder, effect.id, n);
  });
  onHook("deleteActiveEffect", async (effect) => { if (isActiveGM() && effect.parent?.documentName === "Actor" && flags(effect.parent).ceTemp?.[effect.id]) await endCE(effect.parent, effect.id); });
  // Energy that was lent and whose effect or domain ended with no GM connected.
  onHook("canvasReady", async () => {
    if (!isActiveGM()) return;
    for (const actor of everyone()) for (const key of Object.keys(flags(actor).ceTemp ?? {})) if (key.startsWith("domain_") ? !openingOf(actor) : ![...actor.effects].some((e) => e.id === key)) await endCE(actor, key);
  });
  GM_EXTRA.tempCE = async ({ actorUuid, n, itemUuid }) => { const actor = await fromUuid(actorUuid).catch(() => null), key = `domain_${stamp().replace(/\W/g, "_")}`; return actor && openingOf(actor) ? grantCE(actor, key, Math.floor(Number(n)), itemUuid ?? null) : false; };
  TECH_ACTIONS.add("tempCE");
  onHook("dnd5e.rollDamageV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), part = flags(activity?.item).tempCEFromDamage?.[activity?.id];
    if (part && actor?.isOwner) await viaTech("tempCE", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, n: Math.floor([rolls].flat().reduce((sum, r) => sum + (Number(r?.total) || 0), 0) * part) });
  });
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || !changes?.flags?.[ID] || !("domainState" in changes.flags[ID] || "-=domainState" in changes.flags[ID]) || openingOf(actor)) return;
    for (const key of Object.keys(flags(actor).ceTemp ?? {}).filter((k) => k.startsWith("domain_"))) await endCE(actor, key);
  });

  /* ---- damage over time that belongs to the turn of the caster: Decay ---- */
  async function rotten(caster) {
    const item = [...(caster?.items ?? [])].find((i) => baseName(i) === "Rotten Blood"), activity = [...(item?.system?.activities?.values?.() ?? [])][0];
    const list = activity ? everyone().flatMap((a) => live(a, (f, e) => f.decays && originActor(e)?.uuid === caster.uuid).slice(0, 1).map((e) => [a, e])) : [];
    if (!list.length || !once(`decay:${caster.uuid}:${stamp()}`)) return;
    const row = Object.values(flags(item).dmgScale ?? {})[0]?.filter(([n]) => n <= levelOf(caster)).at(-1), roll = await new Roll(row?.[1] ?? "1d8").evaluate();
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: caster }), flavor: `<strong>${esc(list[0][1].name)}</strong>: ${list.map(([a]) => esc(a.name)).join(", ")}` });
    for (const [actor] of list) {
      const before = hpOf(actor), scarlet = levelOf(caster) >= 6;
      await actor.applyDamage([{ value: roll.total, type: "acid", properties: new Set(["mgc"]) }], scarlet ? { ignore: { resistance: new Set(["acid"]) }, ...(levelOf(caster) >= 18 ? { downgrade: new Set(["acid"]) } : {}) } : {});
      const lost = before - hpOf(actor);
      if (scarlet && lost > 0) await loseMaximum(actor, lost, list[0][1].name);
    }
  }

  /* ---- auras of an effect: whoever enters, or starts or ends its turn near its bearer ---- */
  const SPOT = new Map();
  const remember = (doc) => { if (doc?.uuid) SPOT.set(doc.uuid, { x: doc.x, y: doc.y, elevation: doc.elevation, width: doc.width, height: doc.height, parent: doc.parent, actor: doc.actor }); };
  /** Feet from a token to a place where another one stood. */
  const feetFrom = (a, b) => {
    const size = Number(a.parent?.grid?.size) || 100, scale = Number(a.parent?.grid?.distance) || 5, mid = (t, axis, side) => t[axis] + (Number(t[side]) || 1) * size / 2;
    const extra = ((Math.max(Number(a.width) || 1, Number(a.height) || 1) - 1) + (Math.max(Number(b.width) || 1, Number(b.height) || 1) - 1)) / 2, unit = /^m/i.test(a.parent?.grid?.units ?? "") ? 0.3048 : 1;
    return Math.max(0, Math.max(Math.abs(mid(a, "x", "width") - mid(b, "x", "width")), Math.abs(mid(a, "y", "height") - mid(b, "y", "height"))) / size - extra) * scale / unit;
  };
  const auras = (token, when) => live(token.actor, (f) => f.aura && [f.aura.when].flat().includes(when));
  const reach = (rule, effect) => rule.feet + (rule.step ? rule.step * Math.max(0, stepsOf(effect) - 1) : 0);
  async function touch(source, effect, token) {
    const rule = flags(effect).aura, item = originItem(effect) ?? [...source.actor.items].find((i) => i.system?.activities?.get?.(rule.activity)), activity = item?.system?.activities?.get?.(rule.activity), foe = Number(token.disposition) !== Number(source.disposition);
    if (!activity || token.uuid === source.uuid || !(hpOf(token.actor) > 0) || (rule.who === "foes" && !foe) || (rule.who === "allies" && foe) || !once(`aura:${effect.uuid}:${token.uuid}:${stamp()}`)) return;
    const caster = source.actor, data = { ...rollData(caster), scaling: 1 };
    const parts = [...(activity.damage?.parts ?? [])].map((p) => ({ formula: p.custom?.enabled ? p.custom.formula : [`${p.number || 1}d${p.denomination}`, p.bonus].filter(Boolean).join(" + "), type: [...(p.types ?? [])][0] }));
    let saved = null;
    if (activity.type === "save") {
      const dc = ceDC(caster), ability = [...(activity.save.ability ?? ["con"])][0], rolls = await token.actor.rollSavingThrow({ ability, target: dc }, { configure: false }, {});
      saved = Number([rolls].flat()[0]?.total) >= dc;
    }
    const share = saved ? (activity.damage?.onSave === "half" ? 0.5 : 0) : 1, rolls = [];
    for (const part of parts) rolls.push([await new Roll(part.formula, data).evaluate(), part.type]);
    for (const [roll, type] of rolls) await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: caster }), flavor: `<strong>${esc(effect.name)}</strong>: ${esc(token.name)} (${esc(type)})${saved === null ? "" : ` · ${t(saved ? "Detail.Saved" : "Detail.Failed")}`}` });
    if (share) await token.actor.applyDamage(rolls.map(([roll, type]) => ({ value: Math.floor(roll.total * share), type, properties: new Set(["mgc"]) })));
    const after = !saved && rule.fail ? copy(item, rule.fail) : null;
    if (after) await token.actor.createEmbeddedDocuments("ActiveEffect", [after]);
  }
  async function around(token, when) {
    for (const source of here()) for (const effect of source.uuid === token.uuid ? [] : auras(source, when)) if (feetBetween(source, token) <= reach(flags(effect).aura, effect)) await touch(source, effect, token);
  }
  Hooks.on("canvasReady", () => { SPOT.clear(); for (const tk of here()) remember(tk); });
  Hooks.on("createToken", remember);
  Hooks.on("preUpdateToken", (doc, changes) => { if (["x", "y", "elevation"].some((k) => k in changes)) remember(doc); });
  onHook("updateToken", async (doc, changes) => {
    // Every GM remembers the place, so that whoever is the active one knows where it was.
    if (!game.user?.isGM || !["x", "y", "elevation"].some((k) => k in (changes ?? {}))) return;
    const before = SPOT.get(doc.uuid);
    remember(doc);
    if (!isActiveGM() || !before || !doc.actor) return;
    for (const source of here()) for (const effect of source.uuid === doc.uuid ? [] : auras(source, "enter")) {
      const feet = reach(flags(effect).aura, effect);
      if (feetFrom(source, before) > feet && feetBetween(source, doc) <= feet) await touch(source, effect, doc);
    }
  });

  /* ---- the turn: auras, Decay, fading away and the way out of a trap ---- */
  async function fade(actor) {
    for (const effect of live(actor, (f) => f.fades && !f.fades.done)) {
      const n = (Number(flags(effect).faded) || 0) + 1, speed = (k) => Number(actor.system?.attributes?.movement?.[k]) || 0;
      const mine = (c) => /^system\.attributes\.movement\.\w+$/.test(c.key), rows = changesOf(effect).filter((c) => !mine(c)), modes = n > 1 ? changesOf(effect).filter(mine).map((c) => c.key.split(".").at(-1)) : MODES.filter((k) => speed(k) > 0);
      // The speed on the sheet already counts the feet taken on the turns before: only the new 5 are missing.
      const left = Math.max(0, ...modes.map((k) => speed(k) - 5));
      await effect.update({ ...fxChanges([...rows, ...modes.map((k) => ({ key: `system.attributes.movement.${k}`, mode: 2, value: String(-5 * n), priority: 30 }))]), [`flags.${ID}.faded`]: n });
      if (left > 0) continue;
      const item = originItem(effect), data = item && copy(item, flags(effect).fades.effect);
      await effect.update({ [`flags.${ID}.fades.done`]: true });
      if (data) await actor.createEmbeddedDocuments("ActiveEffect", [data]);
    }
  }
  const owners = (actor) => game.users.filter((u) => u.isGM || actor.testUserPermission?.(u, "OWNER")).map((u) => u.id);
  async function wayOut(actor) {
    for (const effect of live(actor, (f) => f.breakFree)) await docClass("ChatMessage").create({ whisper: owners(actor), speaker: docClass("ChatMessage").getSpeaker?.({ actor }), flags: { [ID]: { breakFree: effect.uuid } },
      content: `<div class="jjk5e-card"><p>${t("Detail.Trapped", { name: esc(actor.name), effect: esc(effect.name) })}</p><button type="button" data-jjk5e-break-free><i class="fas fa-link-slash"></i> ${t("Detail.BreakFree")}</button></div>` });
  }
  /** Maximum: Paralyzing Gaze: «On a success, your eyes take 2 damage for every 1 they rolled above your Cursed Energy save DC». */
  async function wrench(actor) {
    for (const effect of live(actor, (f) => f.wrench)) {
      const { skill, strain } = flags(effect).wrench, caster = originActor(effect), dc = caster ? ceDC(caster) : 10, rolls = await actor.rollSkill({ skill, target: dc }, { configure: false }, {}), over = Number([rolls].flat()[0]?.total) - dc;
      if (!(over >= 0)) continue;
      await effect.delete();
      if (caster && over) await d.strain(caster, over * strain);
    }
  }
  async function breakFree(uuid) {
    const effect = await fromUuid(uuid).catch(() => null), actor = effect?.parent;
    if (!actor?.isOwner || !liveWard(effect)) return ui.notifications.info(t("Detail.Free"));
    const skills = flags(effect).breakFree.skills, best = skills.reduce((a, b) => ((Number(actor.system?.skills?.[b]?.total) || 0) > (Number(actor.system?.skills?.[a]?.total) || 0) ? b : a)), caster = originActor(effect), dc = caster ? ceDC(caster) : 10;
    const rolls = await actor.rollSkill({ skill: best, target: dc }, { configure: false }, {});
    if (Number([rolls].flat()[0]?.total) >= dc) await effect.delete();
  }
  Hooks.on("renderChatMessageHTML", quiet("break free", (message, html) => {
    const uuid = flags(message).breakFree, button = uuid && html?.querySelector?.("[data-jjk5e-break-free]");
    button?.addEventListener("click", (event) => { event.preventDefault(); button.disabled = true; breakFree(uuid).catch((err) => reportError("break free", err)); });
  }));
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const tokenOf = (c) => c?.token ?? docOf(actorToken(c?.actor)), step = turnStep(combat), before = step.before ? tokenOf(step.before) : null, now = tokenOf(combat.combatant);
    if (!step.forward) return;
    if (before?.actor) { await around(before, "end"); await regain(before.actor); await wrench(before.actor); }
    if (!now?.actor) return;
    await around(now, "start");
    await rotten(now.actor);
    await fade(now.actor);
    await wayOut(now.actor);
  });

  /* ---- Comedy: «If they roll higher, your technique deactivates as you lose confidence in your comedy» ---- */
  GM_EXTRA.loseControl = async ({ actorUuid, itemId }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get?.(itemId), rule = flags(item).losesControl, on = rule && live(actor, (_f, e) => rule.off.includes(e.name));
    if (!on?.length) return false;
    for (const effect of on) await effect.update({ disabled: true });
    const data = copy(item, rule.effect, { stage: { off: on.map((e) => e.id), dc: rule.dc } });
    if (data) await actor.createEmbeddedDocuments("ActiveEffect", [data]);
    return true;
  };
  async function regain(actor) {
    for (const effect of live(actor, (f) => f.stage)) {
      const { dc } = flags(effect).stage, rolls = await actor.rollSavingThrow({ ability: "wis", target: dc }, { configure: false }, {});
      if (!(Number([rolls].flat()[0]?.total) >= dc)) continue;
      await effect.delete();
    }
  }
  // «regain control of your technique and cause it to reactivate as normal»: also when the table removes it.
  onHook("deleteActiveEffect", async (effect) => { if (isActiveGM() && effect.parent?.documentName === "Actor") for (const id of flags(effect).stage?.off ?? []) await effect.parent.effects.get(id)?.update?.({ disabled: false }); });

  /* ---- Digestion: a stolen ability pushed further, once per turn ---- */
  const pushed = (actor, kind) => live(actor, (f) => f.digest === kind)[0] ?? null;
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), step = Number(flags(activity?.item).ceSteps?.[activity?.id]) || 0, cap = activity?.consumption?.scaling?.allowed ? activity.consumption.scaling.max : null;
    if (!actor?.isOwner) return;
    // «If allies can spend additional cursed energy on a feature, they can spend additional cursed energy up to your CE modifier.»
    const more = step && cap ? Math.floor(((flags(activity.item).technique ? total(actor, "extraCE") : 0) + (flags(activity.item).devouredCopy && pushed(actor, "output") ? 2 : 0)) / step) : 0;
    if (more > 0) updateActivity(actor, activity, { "consumption.scaling.max": `(${cap}) + ${more}` });
    if (!flags(activity.item).devouredCopy) return;
    if (pushed(actor, "instinct")) updateActivity(actor, activity, { "activation.type": quicker(activity.activation?.type, d.fullTurn(activity)), "activation.override": true });
  }, { priority: 60, label: "digestion" });
  /** Once the ability is paid for, the benefit it used ends. */
  const paid = async (actor, activity) => {
    if (!actor?.isOwner || !flags(activity?.item).devouredCopy) return;
    const ids = live(actor, (f) => ["efficiency", "output", "instinct"].includes(f.digest)).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  };

  return { paid, endCE, lendAgain, efficient: (actor, item) => !!flags(item).devouredCopy && !!pushed(actor, "efficiency"), loseControl: (actor, item) => viaTech("loseControl", { actorUuid: actor.uuid, itemId: item.id }) };
}
