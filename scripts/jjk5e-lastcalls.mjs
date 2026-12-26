/**
 * JJK5e — the last things that a use left to the table (3.60): the body of a devoured creature, the rounds of a ritual, a surprise that a focus
 * breaks, the maneuvers of Martial Adept, the extra legs of a dash, the benefit of Refined Domain and the costume of Bestial Seance.
 * jjk5e.js calls connectLastCalls once.
 *
 * On an item, flags.jjk5e:
 *   wearsDevoured { activity, blocks: [activityIds] }     its user takes the form of a creature they have devoured; what is in `blocks` waits meanwhile
 *   ritualRounds  { effect: name, rounds }                that effect of its owner lasts so many rounds, and says when it is over
 *   breaksSurprise true                                   its owner acts normally in their first turn if they begin it with their focus
 *   maneuvers     { activity }                            two maneuvers written by the player, with their DC
 *   legsDash      { activity, feet }                      with a Dash, so many feet of walking speed for each additional leg
 *   oneOf         { activity, effects: [effectIds] }      chooses which of the effects of the item is on
 *   turnsOn       { [activityId]: effectId }              that effect of the item for a minute
 * On an effect: devouredForm { hands }, costume (hit points left), ritualFrom.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { turnStep } from "./jjk5e-base.mjs";
import { bodyChanges, beastChanges } from "./jjk5e-seance.mjs";

/** What it costs to become a creature: twice its CR or level, 1 at least. Pure. */
export const formCost = (rank) => Math.max(1, Math.floor(2 * (Number(rank) || 0)));
/** The statistics that a devoured creature gives: scores, armor class, speeds, senses, size and defences. Pure over the source data of its sheet. */
export function formChanges(system, ac) {
  const speeds = system?.attributes?.movement?.speeds && typeof system.attributes.movement.speeds === "object" ? system.attributes.movement.speeds : system?.attributes?.movement ?? {}, list = (x) => [...(x?.value ?? x ?? [])];
  const body = bodyChanges(system).map(([key, mode, value]) => (/\.abilities\.(str|dex|con)\.value$/.test(key) ? [key, 5, value] : [key, mode, value]));
  return [...body, ...["walk", "burrow", "climb", "fly", "swim"].map((key) => [`system.attributes.movement.${key}`, 5, String(Number(speeds[key]) || 0)]), ...beastChanges(system).filter(([key]) => /senses/.test(key)),
    ...(Number(ac) > 0 ? [["system.attributes.ac.calc", 5, "flat"], ["system.attributes.ac.flat", 5, String(ac)]] : []), ...(system?.traits?.size ? [["system.traits.size", 5, system.traits.size]] : []),
    ...["dr", "di", "dv", "ci"].flatMap((trait) => list(system?.traits?.[trait]).map((type) => [`system.traits.${trait}.value`, 2, String(type)]))];
}

export function connectLastCalls(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, characterLevel, ceMod, actorToken, tokenSize, offer, limbsOf, updateActivity, ceDC } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;
  const owned = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id) ?? null;
  /** Asks before the CE is paid, and uses the same activity again with the answer in usage[key]. */
  const ASKING = new Set();
  function before(key, applies, ask) {
    onHook("dnd5e.preUseActivity", (activity, usage) => {
      const actor = actorOf(activity);
      if (!activity?.id || usage?.[key] !== undefined || !actor?.isOwner || !applies(activity)) return undefined;
      if (ASKING.has(actor.uuid)) return false;
      ASKING.add(actor.uuid);
      const { workflow: _old, ...rest } = usage ?? {};
      Promise.resolve(ask(activity, actor)).then((made) => (made ? owned(activity)?.system?.activities?.get?.(activity.id)?.use({ ...rest, ...(made.usage ?? {}), [key]: made.value }, { configure: false }, {}) : null)).catch((err) => reportError(key, err)).finally(() => ASKING.delete(actor.uuid));
      return false;
    }, { priority: -91, label: key });
  }

  /* ---- Maximum: Body of the Devourer ---- */
  const rank = (actor) => (actor?.type === "character" ? characterLevel(actor) : Number(actor?.system?.details?.cr) || 0), worn = (actor) => live(actor, (f) => f.devouredForm)[0] ?? null;
  /** The creatures that somebody has devoured and are still in the world, and the dead one that they target. */
  function devouredBy(actor) {
    const out = new Map();
    for (const m of actor.getFlag(ID, "devourMemory") ?? []) { const doc = get(m.source) ?? get(m.base), body = doc?.actor ?? doc; if (body?.documentName === "Actor" && body.uuid !== actor.uuid) out.set(m.from ?? body.name, body); }
    for (const tk of game.user?.targets ?? []) { const body = docOf(tk).actor; if (body && body.uuid !== actor.uuid && Number(body.system?.attributes?.hp?.value) <= 0 && !out.has(body.name)) out.set(body.name, body); }
    return [...out].map(([name, body]) => ({ name, body, cost: formCost(rank(body)), hp: Number(body.system?.attributes?.hp?.max) || 0 })).filter((x) => x.hp > 0);
  }
  before("jjkForm", (activity) => flags(activity.item).wearsDevoured?.activity === activity.id, async (activity, actor) => {
    const list = devouredBy(actor), have = d.poolValueOf(actor), base = Number(flags(activity.item).ceCosts?.[activity.id]) || 0;
    if (!list.length) return void refuse("Last.NobodyDevoured");
    const made = await askInk({ title: activity.item.name, width: 460, icon: "fas fa-dragon", action: t("Last.Become"), cancel: t("Common.Cancel"),
      content: inkGroup(t("Last.Which"), list.map((x, i) => inkCard({ type: "radio", name: "form", value: i, label: x.name, note: t("Last.FormHP", { n: x.hp }), figure: t("Seance.Cost", { n: x.cost }), checked: !i })).join("")) + inkGroup(t("Last.Anatomy"), inkCard({ name: "hands", value: "on", label: t("Last.Hands"), note: t("Last.HandsNote") }), { wide: true }),
      check: (form) => { const x = list[Number(checked(form, "form"))]; return !x ? { blocked: true, text: "" } : x.cost > have ? { blocked: true, text: t("Seance.Short", { n: x.cost, have }) } : { text: t("Last.FormTime", { n: Math.max(1, characterLevel(actor) + ceMod(actor)) }) }; }, read: (form) => ({ i: Number(checked(form, "form")), hands: checked(form, "hands") === "on" }) });
    const x = made && list[made.i];
    return x ? { value: { body: x.body.uuid, name: x.name, cost: x.cost, hands: made.hands }, usage: { scaling: Math.max(0, x.cost - base) } } : null;
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity), x = usage?.jjkForm; if (x && flags(activity?.item).wearsDevoured?.activity === activity.id && actor?.isOwner) await viaTech("wearDevoured", { actorUuid: actor.uuid, itemId: activity.item.id, body: x.body, name: x.name, hands: !!x.hands }); });
  GM_EXTRA.wearDevoured = async ({ actorUuid, itemId, body: uuid, name, hands }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), body = get(uuid), hp = Number(body?.system?.attributes?.hp?.max) || 0;
    const eaten = [...(actor?.getFlag?.(ID, "devourMemory") ?? [])].some((m) => [get(m.source), get(m.base)].some((x) => x && (x.actor ?? x).uuid === uuid));
    if (!isActiveGM() || !flags(item).wearsDevoured || !(hp > 0) || !(eaten || Number(body.system.attributes.hp.value) <= 0)) return false;
    const old = worn(actor), token = docOf(actorToken(actor)), source = body.toObject().system, rounds = 10 * Math.max(1, characterLevel(actor) + ceMod(actor));
    if (old) await old.delete();
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Last.FormOf", { name: String(name ?? body.name).slice(0, 80) }), img: item.img, origin: item.uuid, transfer: false, disabled: false, duration: { rounds, seconds: 6 * rounds },
      changes: formChanges(source, body.system.attributes?.ac?.value).map(([key, mode, value]) => ({ key, mode, value, priority: 50 })), flags: { [ID]: { technique: "Voracity", devouredForm: { hands: !!hands, width: Number(token?.width) || 1, height: Number(token?.height) || 1 } } } })]);
    if (!effect) return false;
    const items = [...body.items].filter((i) => ["feat", "weapon"].includes(i.type) && !flags(i).cePool && !flags(i).formOf).map((i) => { const { _id, ...data } = i.toObject(); return { ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), formOf: effect.id } } }; });
    if (items.length) await actor.createEmbeddedDocuments("Item", items);
    await actor.update({ "system.attributes.hp.temp": hp });
    const size = tokenSize(source.traits?.size);
    if (token && source.traits?.size && Number(token.width) !== size) await token.update({ width: size, height: size });
    await chat(actor, `<p>${t("Last.Became", { name: esc(actor.name), body: esc(name ?? body.name), hp, n: rounds / 10 })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("wearDevoured");
  // «The technique ends early if you have no Temporary Hit Points from this technique left.»
  onHook("updateActor", async (actor, changes) => {
    const temp = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.temp"), form = temp !== undefined && !(Number(temp) > 0) && isActiveGM() ? worn(actor) : null;
    if (form) await form.delete();
  });
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent, form = flags(effect).devouredForm;
    if (!form || !isActiveGM() || actor?.documentName !== "Actor") return;
    const items = [...actor.items].filter((i) => flags(i).formOf === effect.id).map((i) => i.id), token = docOf(actorToken(actor));
    if (items.length) await actor.deleteEmbeddedDocuments("Item", items);
    if (Number(actor.system.attributes.hp.temp) > 0) await actor.update({ "system.attributes.hp.temp": 0 });
    if (token && Number(token.width) !== form.width) await token.update({ width: form.width, height: form.height });
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), form = activity?.item ? worn(actor) : null, item = activity?.item;
    if (!form || flags(item).formOf || flags(item).wearsDevoured) return;
    if ([...actor.items].some((i) => flags(i).wearsDevoured?.blocks?.includes(activity.id))) return refuse("Last.NotNow", { name: form.name });
    if (flags(item).technique && !flags(form).devouredForm.hands) return refuse("Last.NoHands", { name: form.name });
  }, { priority: -97, label: "devoured form" });

  /* ---- Perfect Ritual: «the time to complete your Ritual is decreased to 3 rounds» ---- */
  const now = () => ({ time: Number(game.time?.worldTime) || 0, combat: game.combat?.started ? game.combat.id : null, round: Number(game.combat?.round) || 0 });
  const RITUAL = "Resurrection ritual", roundsPast = (from) => { const x = now(); return from?.combat && from.combat === x.combat ? x.round - from.round : Math.floor((x.time - (from?.time ?? x.time)) / 6); };
  Hooks.on("preCreateActiveEffect", quiet("ritual", (effect) => {
    const actor = effect.parent?.documentName === "Actor" ? effect.parent : null;
    if (!actor || effect.name !== RITUAL) return;
    const rule = [...actor.items].map((i) => flags(i).ritualRounds).find((x) => x?.effect === effect.name), rounds = rule?.rounds ?? 10;
    effect.updateSource({ ...(rule ? { duration: Number(game.release?.generation) >= 14 ? { value: rounds, units: "rounds" } : { rounds, seconds: 6 * rounds } } : {}), [`flags.${ID}.ritualFrom`]: { ...now(), rounds } });
  }));
  /** The ritual is over: its owner is offered the Seance that it was for. */
  async function ritualDone(actor, effect) {
    if (flags(effect).ritualTold) return;
    const seance = [...actor.items].find((i) => flags(i).seanceStart), activity = seance?.system?.activities?.get?.(flags(seance).seanceStart);
    if (activity) await offer(actor, activity, { against: docOf(actorToken(actor))?.uuid ?? null, text: t("Last.RitualDone") });
  }
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const actor = combat.combatant?.actor, ritual = [...(actor?.effects ?? [])].find((e) => flags(e).ritualFrom && !e.disabled);
    if (ritual && !flags(ritual).ritualTold && roundsPast(flags(ritual).ritualFrom) >= flags(ritual).ritualFrom.rounds) { await ritualDone(actor, ritual); if (actor.effects.get(ritual.id)) await ritual.update({ [`flags.${ID}.ritualTold`]: true }); }
    /* ---- Honed Instincts ---- */
    if (actor && Number(combat.round) === 1 && surprised(actor) && instinct(actor)) { const focus = focusOf(actor); if (focus) await offer(actor, focus, { against: docOf(actorToken(actor))?.uuid ?? null, text: t("Last.Surprised") }); }
  });
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent, from = flags(effect).ritualFrom;
    if (from && isActiveGM() && actor?.documentName === "Actor" && !flags(effect).ritualTold && roundsPast(from) >= from.rounds) await ritualDone(actor, effect);
  });

  /* ---- Honed Instincts: «you can act normally on your first turn, but only if you enter your focus before doing anything else on that turn» ---- */
  const surprised = (actor) => !!actor?.statuses?.has?.("surprised"), down = (actor) => ["incapacitated", "unconscious", "stunned", "paralyzed", "petrified", "dead"].some((s) => actor?.statuses?.has?.(s));
  const instinct = (actor) => !down(actor) && [...(actor?.items ?? [])].some((i) => flags(i).breaksSurprise);
  const focusOf = (actor) => { for (const i of actor.items) for (const [id, group] of Object.entries(flags(i).activatesGroup ?? {})) if (group === "focus") return i.system?.activities?.get?.(id) ?? null; return null; };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).activatesGroup?.[activity.id] !== "focus" || !actor?.isOwner || !surprised(actor) || !instinct(actor)) return;
    if (game.combat?.started && (Number(game.combat.round) !== 1 || game.combat.combatant?.actor?.uuid !== actor.uuid)) return;
    await actor.toggleStatusEffect?.("surprised", { active: false });
    await chat(actor, `<p>${t("Last.ActsNormally", { name: esc(actor.name) })}</p>`);
  });

  /* ---- Martial Adept: the maneuvers are of the Battle Master, whose text is not in the manuals of the module ---- */
  const maneuverDC = (actor) => 8 + (Number(actor.system?.attributes?.prof) || 0) + Math.max(Number(actor.system?.abilities?.str?.mod) || 0, Number(actor.system?.abilities?.dex?.mod) || 0);
  before("jjkManeuver", (activity) => flags(activity.item).maneuvers?.activity === activity.id, async (activity, actor) => {
    const item = owned(activity), had = flags(item).knownManeuvers ?? [], field = (n) => `<label class="jjk-ink-pick"><span>${esc(t("Last.Maneuver", { n }))}</span><input type="text" name="m${n}" maxlength="60" value="${esc(had[n - 1] ?? "")}"></label>`, text = (form, n) => form.querySelector(`input[name="m${n}"]`)?.value.trim() ?? "";
    if (item.system?.uses?.max && !(Number(item.system.uses.value ?? 1) > 0)) return { value: null };
    const made = await askInk({ title: item.name, width: 440, icon: "fas fa-khanda", action: t("Last.UseManeuver"), cancel: t("Common.Cancel"), content: `${inkGroup(t("Last.WhichManeuver"), [1, 2].map((n) => inkCard({ type: "radio", name: "one", value: n, label: had[n - 1] || t("Last.Maneuver", { n }), checked: n === 1 })).join(""))}${inkGroup(t("Last.YourManeuvers"), field(1) + field(2), { wide: true })}`,
      check: (form) => (text(form, checked(form, "one")) ? { text: t("Last.ManeuverDC", { n: maneuverDC(actor) }) } : { blocked: true, text: t("Last.NameIt") }), read: (form) => ({ one: text(form, checked(form, "one")), names: [text(form, 1), text(form, 2)] }) });
    if (!made) return null;
    if (made.names.join("|") !== had.join("|")) await item.setFlag(ID, "knownManeuvers", made.names);
    return { value: made.one };
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity); if (usage?.jjkManeuver && flags(activity?.item).maneuvers?.activity === activity.id && actor?.isOwner) await chat(actor, `<p><strong>${esc(usage.jjkManeuver)}</strong>: ${t("Last.ManeuverDC", { n: maneuverDC(actor) })}</p>`); });

  /* ---- Additional Limbs: «your walking speed increases by 5 ft per additional leg you have when you take the dash action» ---- */
  onHook("dnd5e.preUseActivity", (activity) => (activity?.id && flags(activity.item).legsDash?.activity === activity.id && !(limbsOf(actorOf(activity)).legs > 0) ? refuse("Last.NoLegs") : undefined), { priority: -91, label: "extra legs" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = flags(activity?.item).legsDash, legs = rule?.activity === activity?.id && rule && actor?.isOwner ? Number(limbsOf(actor).legs) || 0 : 0;
    if (!legs) return;
    const old = live(actor, (f) => f.legsDashing).map((e) => e.id), feet = rule.feet * legs;
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Last.Dash", { n: feet }), img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: { rounds: 1, seconds: 6 }, changes: [{ key: "system.attributes.movement.walk", mode: 2, value: String(feet), priority: 20 }], flags: { dae: { specialDuration: ["turnEnd"] }, [ID]: { legsDashing: true } } })]);
  });

  /* ---- one effect of several, and an effect for a minute ---- */
  before("jjkOne", (activity) => flags(activity.item).oneOf?.activity === activity.id, async (activity) => {
    const item = owned(activity), list = flags(item).oneOf.effects.map((id) => item.effects.get(id)).filter(Boolean), short = (e) => e.name.replace(/^[^:]+:\s*/, ""), on = list.find((e) => !e.disabled);
    const id = await askInk({ title: item.name, width: 440, icon: "fas fa-circle-notch", action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Last.Benefit"), list.map((e, i) => inkCard({ type: "radio", name: "one", value: e.id, label: short(e), checked: on ? on === e : !i })).join("")), read: (form) => checked(form, "one") });
    return id ? { value: id } : null;
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), item = actor?.isOwner ? owned(activity) : null, rule = flags(item).oneOf, turned = item && flags(item).turnsOn?.[activity?.id];
    if (rule?.activity === activity?.id && rule && usage?.jjkOne) await item.updateEmbeddedDocuments("ActiveEffect", rule.effects.filter((id) => item.effects.get(id)).map((id) => ({ _id: id, disabled: id !== usage.jjkOne })));
    const source = turned ? item.effects.get(turned) : null;
    if (!source || live(actor, (f) => f.turnedOn === source.id).length) return;
    const { _id, ...data } = source.toObject();
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, name: data.name.replace(/ \(toggle\)$/, ""), transfer: false, disabled: false, origin: item.uuid, duration: { rounds: 10, seconds: 60 }, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), turnedOn: source.id } } })]);
  });

  /* ---- Flash Regress: «if you spend more than 1 CE, you gain a +1 bonus to the DC per Cursed Energy spent» ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), flash = activity?.type === "save" && flags(activity.item).regress ? live(actor, (f) => f.flashRegress)[0] : null, n = Number(flags(flash).steps) || 0;
    if (n > 1) updateActivity(actor, activity, { "save.dc.calculation": "", "save.dc.formula": String(ceDC(actor) + n) });
  });

  /* ---- Bestial Seance: «if it takes an amount of damage (other than psychic) equal to 3 x your level, it becomes unusable» ---- */
  const costumeOf = (actor) => live(actor, (f) => Number(f.costume) > 0)[0] ?? null;
  Hooks.on("dnd5e.calculateDamage", quiet("costume", (actor, damages, options) => { if (options && Array.isArray(damages) && costumeOf(actor)) options.jjkCostume = Math.floor(damages.reduce((n, x) => n + (["healing", "temphp", "psychic"].includes(x.type) ? 0 : Math.max(0, Number(x.value) || 0)), 0)); }));
  onHook("dnd5e.applyDamage", async (actor, _amount, options) => {
    const hit = Number(options?.jjkCostume) || 0, effect = hit > 0 && actor?.isOwner ? costumeOf(actor) : null;
    if (!effect) return;
    const left = Number(flags(effect).costume) - hit;
    if (left > 0) return void await effect.update({ [`flags.${ID}.costume`]: left });
    await effect.delete();
    await chat(actor, `<p>${t("Last.Costume", { name: esc(actor.name) })}</p>`);
  });
  return { devouredBy, worn, maneuverDC };
}
