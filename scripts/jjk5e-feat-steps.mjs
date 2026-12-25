/**
 * JJK5e — feats that change how a technique is used (3.56): Pachinko Manifest, Musical Climax, Disassembly, Hands of Madness,
 * Minimum: Uzumaki and Blessing of Fortune. They reuse the technique they belong to. jjk5e.js calls connectFeatSteps once.
 *
 * On a feat, flags.jjk5e:
 *   buildUp    { activity, on: [ids of the technique] }        each action adds 2 dice to the next of those uses
 *   splits     { activity }                                    the dice of that attack can be shared among several
 *   hands      { right, left, both, start, save }              Hands of Madness, by activity id
 *   condenses  { start, release: [ids] }                       two stored spirits become the dice of the attack
 *   deathSave  activityId                                      a failed death save counts as a natural 20
 *   renews     activityId                                      its owner gets the reaction back (Combat IQ)
 * On an actor: freeSlash { activity }: the other cuts of a split attack cost nothing.
 */
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";

/** `total` dice in `cuts` groups as even as possible, the larger ones first. Pure. */
export function shareDice(total, cuts) { const n = Math.max(1, Math.min(cuts, total)); return Array.from({ length: n }, (_, i) => Math.floor(total / n) + (i < total % n ? 1 : 0)); }
/** The dice of the first term of a formula, plus some more. Pure. */
export function grownDice(part, extra) {
  const text = String(part).trim();
  let end = 0;
  if (text[0] === "(") for (let depth = 0; end < text.length; end++) { if (text[end] === "(") depth++; else if (text[end] === ")" && !--depth) { end++; break; } }
  else end = text.match(/^\d*/)[0].length;
  return /^d\d/.test(text.slice(end)) ? `(${text.slice(0, end) || 1} + ${extra})${text.slice(end)}` : part;
}
/** What two condensed spirits give: a die for each point of CR, at least one. Pure. */
export const condensedDice = (crs) => Math.max(1, Math.floor(crs.reduce((n, x) => n + (Number(x) || 0), 0)));

export function connectFeatSteps(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, baseName, ceMod, hasFeatureNamed, updateActivity, corruptionOf, spirits, extract, midiActive } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  /** The activity that this damage comes from: from its card, or from what Midi-QOL says while it only previews. */
  const damageSource = (options) => { const own = options?.originatingMessage?.getAssociatedActivity?.(); if (own) return own; try { return options?.midi?.activityUuid ? fromUuidSync(options.midi.activityUuid) : null; } catch { return null; } };
  const later = (label, promise) => { Promise.resolve(promise).catch((err) => reportError(label, err)); };
  const live = (actor, key) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && liveWard(e) && flags(e)[key] !== undefined);
  const having = (actor, key) => [...(actor?.items ?? [])].find((i) => flags(i)[key]);
  const original = (activity) => actorOf(activity)?.items?.get?.(activity.item?.id)?.system?.activities?.get?.(activity.id) ?? activity;
  const again = (activity, usage, extra) => { const { workflow: _old, ...rest } = usage ?? {}; return original(activity).use({ ...rest, ...extra }, { configure: false }, {}); };
  const targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const warn = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);

  /* ---- Pachinko Manifest: «you add your Cursed Energy modifier to the damage rolls», and 30 ft outside the domain ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!d.pachinko(activity?.id) || d.domainOpen(actorOf(activity)) || !hasFeatureNamed(actorOf(activity), "Pachinko Manifest")) return;
    updateActivity(actorOf(activity), activity, { "range.value": "30", "range.units": "ft" });
  }, { priority: -70, label: "pachinko manifest" });

  /* ---- Musical Climax ---- */
  const BUILT = new Map();
  // The count lives on the concentration itself: when it breaks, what was built up is lost.
  const focus = (actor, item) => [...(actor?.effects ?? [])].find((e) => !e.transfer && liveWard(e) && (e.statuses?.has?.("concentrating") || e.system?.type === "concentrating") && String(e.origin ?? "").startsWith(item.uuid)) ?? null;
  const buildOf = (actor) => { const item = having(actor, "buildUp"), effect = item && focus(actor, item), n = Number(flags(effect).climax) || 0; return n ? { item, effect, n } : null; };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), item = having(actor, "buildUp"), rule = flags(item).buildUp;
    if (!rule || !actor.isOwner) return;
    const now = buildOf(actor);
    if (activity.id === rule.activity) {
      if (now && now.n >= Math.max(1, ceMod(actor))) return warn("Steps.MustRelease", { name: item.name });
      // The concentration of the first action goes on: another one would end it.
      if (now && usage) usage.concentration = { ...(usage.concentration ?? {}), begin: false };
      return;
    }
    BUILT.delete(activity.uuid);
    if (!now || !rule.on.includes(activity.id)) return;
    BUILT.set(original(activity).uuid, { n: now.n, at: Date.now(), effect: now.effect.id });
    updateActivity(actor, activity, { "activation.type": "reaction", "activation.override": true });
  }, { priority: -72, label: "musical climax" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), item = having(actor, "buildUp"), rule = flags(item).buildUp;
    if (!rule || !actor.isOwner) return;
    if (activity.id === rule.activity) {
      const now = buildOf(actor), effect = now?.effect ?? focus(actor, item), n = (now?.n ?? 0) + 1;
      if (effect) await effect.update({ [`flags.${ID}.climax`]: n });
      return chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Steps.Built", { n, dice: 2 * n })}</p>`);
    }
    const built = BUILT.get(original(activity).uuid);
    if (built && rule.on.includes(activity.id)) { const effect = actor.effects.get(built.effect); if (effect) { await actor.endConcentration?.(item); if (actor.effects.get(built.effect)) await effect.delete(); } }
  }, { priority: 88, label: "musical climax" });

  /* ---- Disassembly ---- */
  const CUT = new Map(), free = (actor, activity) => !!activity?.id && flags(actor).freeSlash?.activity === activity.id;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = flags(having(actor, "splits")).splits, extra = Number(usage?.scaling) || 0;
    if (!rule || rule.activity !== activity?.id || !actor.isOwner || usage?.jjkCut) return;
    CUT.delete(original(activity).uuid);
    // «When you spend more than 1 CE»: with 1 there is nothing to share.
    if (extra < 1 || usage?.jjkWhole) return;
    const dice = Math.max(1, Number(d.diceOf(activity)) || 1) + extra, title = having(actor, "splits").name;
    later("split attack", (async () => {
      const cuts = await askInk({ title, width: 420, action: t("Steps.Cut"), icon: "fas fa-scissors", cancel: t("Common.Cancel"), content: inkGroup(t("Steps.Cuts"), inkStepper({ name: "cuts", label: t("Steps.HowMany"), value: 1, min: 1, max: dice, less: t("Ink.Less", { name: t("Steps.HowMany") }), more: t("Ink.More", { name: t("Steps.HowMany") }) }), { wide: true }),
        check: (form) => ({ text: t("Steps.Shares", { list: shareDice(dice, Number(form.querySelector('[name="cuts"]')?.value) || 1).map((n) => `${n}d12`).join(" · ") }) }), read: (form) => Number(form.querySelector('[name="cuts"]')?.value) || 1 });
      if (cuts === null) return;
      if (cuts < 2) return again(activity, usage, { jjkWhole: true });
      const shares = shareDice(dice, cuts), uuid = original(activity).uuid;
      CUT.set(uuid, shares[0]);
      if (!await again(activity, usage, { jjkCut: 1 })) return;
      await actor.setFlag(ID, "freeSlash", { activity: activity.id });
      try { for (const [i, n] of shares.slice(1).entries()) { CUT.set(uuid, n); if (!await again(activity, usage, { jjkCut: i + 2, consume: { action: false } })) break; } } finally { await actor.unsetFlag(ID, "freeSlash"); }
    })());
    return false;
  }, { priority: -88, label: "split attack" });

  /* ---- the damage of all of them ---- */
  const SEEN = new WeakSet(), PIERCE = new Map();
  Hooks.on("dnd5e.preRollDamageV2", quiet("feat dice", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (!activity || !actor || !roll?.parts?.length || SEEN.has(config)) return;
    SEEN.add(config);
    const uuid = original(activity).uuid, cut = CUT.get(uuid), built = BUILT.get(uuid), condensed = releases(activity) ? ORB.get(uuid) : null;
    if (d.pachinko(activity.id) && hasFeatureNamed(actor, "Pachinko Manifest") && ceMod(actor) > 0) roll.parts.push(String(ceMod(actor)));
    if (cut) roll.parts[0] = String(roll.parts[0]).replace(/^.*d(\d+)/, `${cut}d$1`);
    if (built && Date.now() - built.at < 600000) { roll.parts[0] = grownDice(roll.parts[0], 2 * built.n); PIERCE.set(uuid, { types: null }); }
    else if (!releases(activity)) PIERCE.delete(uuid);
    if (condensed) { roll.parts[0] = `${condensed}d12`; PIERCE.set(uuid, { downgrade: true }); }
  }));
  // «ignore resistances»; and for Uzumaki «this ignores resistance and treats immunity like resistance».
  Hooks.on("dnd5e.preCalculateDamage", quiet("feat dice", (target, damages, options) => {
    const activity = options && damageSource(options), rule = activity && PIERCE.get(original(activity).uuid);
    if (!rule || !Array.isArray(damages) || options.ignore === true) return;
    const types = damages.map((x) => x.type), more = (set, list) => (set === true ? true : new Set([...(set ?? []), ...list]));
    // In dnd5e a downgraded type drops its resistance and turns its immunity into one: exactly what Uzumaki says.
    if (rule.downgrade) options.downgrade = more(options.downgrade, types);
    else { options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {}; options.ignore.resistance = more(options.ignore.resistance, types); }
  }));

  /* ---- Minimum: Uzumaki ---- */
  const ORB = new Map();
  const releases = (activity) => !!activity?.id && !!flags(activity.item).condenses?.release?.includes(activity.id);
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = flags(activity?.item).condenses;
    if (!rule || !actor?.isOwner) return;
    const item = actor.items.get(activity.item.id);
    if (releases(activity) && !flags(item).condensed) return warn("Steps.NothingCondensed", { name: item.name });
    if (releases(activity)) ORB.set(original(activity).uuid, flags(item).condensed.dice);
    if (activity.id !== rule.start || usage?.jjkSpirits) return;
    const rows = spirits.available(actor);
    if (rows.length < 2) return warn("Steps.TwoSpirits");
    later("minimum uzumaki", (async () => {
      const ids = await askInk({ title: item.name, width: 460, action: t("Steps.Condense"), icon: "fas fa-hurricane", cancel: t("Common.Cancel"), content: inkGroup(t("Steps.Spirits"), rows.map((r) => inkCard({ name: "spirit", value: r.id, label: r.name, figure: `CR ${r.cr}` })).join(""), { max: 2, wide: true }),
        check: (form) => { const on = checked(form, "spirit"); return { blocked: on.length !== 2, text: on.length === 2 ? t("Steps.Condensed", { n: condensedDice(on.map((id) => rows.find((r) => r.id === id)?.cr)) }) : t("Steps.TwoSpirits") }; }, read: (form) => checked(form, "spirit") });
      if (ids?.length === 2) await again(activity, usage, { jjkSpirits: ids });
    })());
    return false;
  }, { priority: -86, label: "minimum uzumaki" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), item = actor?.items?.get?.(activity?.item?.id), rule = flags(item).condenses;
    if (!rule || !actor.isOwner) return;
    if (activity.id === rule.start && usage?.jjkSpirits) {
      const rows = spirits.available(actor).filter((r) => usage.jjkSpirits.includes(r.id));
      if (rows.length !== 2) return warn("Steps.TwoSpirits");
      const dice = condensedDice(rows.map((r) => r.cr));
      // What is taken from them is chosen before they are gone, as in Maximum: Uzumaki.
      await extract(actor, rows.map((r) => game.actors.get(r.id)).filter(Boolean));
      if (!await viaTech("releaseSpirits", { actorUuid: actor.uuid, ids: rows.map((r) => r.id) })) return;
      await item.setFlag(ID, "condensed", { dice, names: rows.map((r) => r.name) });
      await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${esc(rows.map((r) => r.name).join(" + "))}. ${t("Steps.Condensed", { n: dice })}</p>`);
    } else if (releases(activity) && flags(item).condensed) await item.unsetFlag(ID, "condensed");
  }, { priority: 87, label: "minimum uzumaki" });

  /* ---- Hands of Madness ---- */
  const handsOf = (activity) => { const rule = flags(activity?.item).hands; return rule && activity.id ? { rule, side: activity.id === rule.right ? "right" : activity.id === rule.left ? "left" : null } : null; };
  const worn = (actor) => live(actor, "madHands").flatMap((e) => flags(e).madHands);
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), hand = handsOf(activity);
    if (!hand || !actor?.isOwner) return;
    if (hand.side && !worn(actor).includes(hand.side)) return warn(`Steps.No.${hand.side}`);
    if (activity.id !== hand.rule.start || usage?.jjkHand) return;
    later("hands of madness", askInk({ title: activity.item.name, width: 420, action: t("Steps.Summon"), icon: "fas fa-hand", cancel: t("Common.Cancel"), content: inkGroup(t("Steps.Which"), ["right", "left"].map((side, i) => inkCard({ type: "radio", name: "hand", value: side, label: t(`Steps.Hand.${side}`), note: t(`Steps.HandNote.${side}`), checked: !i })).join(""), { wide: true }),
      read: (form) => checked(form, "hand")[0] ?? null }).then((side) => (side ? again(activity, usage, { jjkHand: side }) : null)));
    return false;
  }, { priority: -85, label: "hands of madness" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), hand = handsOf(activity);
    if (!hand || !actor?.isOwner || !(usage?.jjkHand || activity.id === hand.rule.both)) return;
    const sides = activity.id === hand.rule.both ? ["right", "left"] : [usage.jjkHand];
    await actor.deleteEmbeddedDocuments("ActiveEffect", live(actor, "madHands").map((e) => e.id));
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: sides.map((s) => t(`Steps.Hand.${s}`)).join(" + "), img: activity.item.img, origin: activity.item.uuid, transfer: false, duration: { rounds: 100, seconds: 600 }, flags: { [ID]: { madHands: sides, technique: "Faceless God" } } })]);
  });
  Hooks.on("dnd5e.preRollAttackV2", quiet("feat advantage", (config) => {
    const activity = config?.subject, hand = handsOf(activity), aim = targets();
    if (!activity || aim.length !== 1) return;
    // «Attacks with the right hand have advantage on targets with 50% or more corruption».
    if (hand?.side === "right" && corruptionOf(aim[0].actor) >= 50) config.advantage = true;
    // «It can't be seen by the creature unless its passive Perception is 25 or higher».
    if (releases(activity) && (Number(aim[0].actor.system?.skills?.prc?.passive) || 0) < 25) config.advantage = true;
  }));
  const struck = (activity, token) => {
    const hand = handsOf(activity), actor = actorOf(activity);
    if (!hand?.side || !actor?.isOwner || !token?.actor) return;
    later("hands of madness", viaTech("madHand", { actorUuid: actor.uuid, activityUuid: original(activity).uuid, tokenUuid: token.uuid, stamp: stamp() }));
    const save = hand.side === "left" && activity.item.system.activities.get(hand.rule.save);
    if (save) later("hands of madness", (async () => { await d.aim([token.id]); await original(save).use({}, { configure: false }, {}); })());
  };
  Hooks.on("midi-qol.RollComplete", (workflow) => { if (!workflow?.aborted) for (const tk of [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])].map(docOf)) struck(workflow.activity, tk); });
  const DONE = new Map();
  Hooks.on("dnd5e.applyDamage", (target, amount, options) => {
    if (midiActive() || !(Number(amount) > 0) || !options) return;
    const activity = damageSource(options), key = `${options.originatingMessage?.id}:${target.uuid}`;
    if (!handsOf(activity)?.side || DONE.has(key)) return;
    DONE.set(key, true); if (DONE.size > 100) DONE.delete(DONE.keys().next().value);
    struck(activity, docOf(d.actorToken(target)));
  });
  // Once per turn, whichever hand hits.
  GM_EXTRA.madHand = async ({ actorUuid, activityUuid, tokenUuid, stamp: at }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), token = await fromUuid(tokenUuid).catch(() => null);
    if (!handsOf(activity)?.side || actor?.uuid !== actorUuid || !token?.actor || flags(actor).madHandAt === String(at)) return false;
    await actor.setFlag(ID, "madHandAt", String(at));
    await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: activity.item.name, img: activity.item.img, origin: activity.item.uuid, transfer: false, flags: { [ID]: { mentalCorruption: 5 } } })]);
    return true;
  };

  /* ---- Blessing of Fortune: «The roll is now considered a natural 20» ---- */
  const dying = (actor) => Number(actor?.system?.attributes?.hp?.value) <= 0 && Number(actor?.system?.attributes?.death?.failure) > 0;
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).deathSave !== activity.id) return;
    const one = targets()[0]?.actor ?? actor;
    if (!dying(one)) return warn("Steps.NoFailure", { name: one?.name ?? "" });
    const luck = [...actor.items].find((i) => baseName(i) === "Little Miracles");
    if (!(Number(luck?.system?.uses?.value ?? (Number(luck?.system?.uses?.max) || 0) - (Number(luck?.system?.uses?.spent) || 0)) > 0)) return warn("Steps.NoMiracle");
  }, { priority: -84, label: "blessing of fortune" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).deathSave !== activity.id || !actor?.isOwner) return;
    const token = targets()[0], one = token?.actor ?? actor, luck = [...actor.items].find((i) => baseName(i) === "Little Miracles");
    await luck?.update({ "system.uses.spent": (Number(luck.system.uses.spent) || 0) + 1 });
    await viaTech("fortune", { actorUuid: actor.uuid, activityUuid: activity.uuid, targetUuid: token?.uuid ?? one.uuid });
  });
  GM_EXTRA.fortune = async ({ actorUuid, activityUuid, targetUuid }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), doc = await fromUuid(targetUuid).catch(() => null), one = doc?.actor ?? doc;
    if (actorOf(activity)?.uuid !== actorUuid || flags(activity.item).deathSave !== activity.id || !dying(one)) return false;
    await one.update({ "system.attributes.death.success": 0, "system.attributes.death.failure": 0, "system.attributes.hp.value": 1 });
    await chat(actorOf(activity), `<p><strong>${esc(activity.item.name)}</strong>: ${t("Steps.Natural20", { name: esc(one.name) })}</p>`);
    return true;
  };
  /* ---- Combat IQ: «You can spend 1 CE to gain an additional reaction each round» ---- */
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.id && flags(activity.item).renews === activity.id && game.combat?.started && !d.reactionSpent(actorOf(activity))) return warn("Steps.HaveReaction"); }, { priority: -83, label: "one more reaction" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    if (!activity?.id || flags(activity.item).renews !== activity.id || !actorOf(activity)?.isOwner) return;
    await d.clearReaction(actorOf(activity));
    ui.notifications.info(t("Steps.Renewed", { name: actorOf(activity).name }));
  }, { priority: 86, label: "one more reaction" });
  for (const action of ["madHand", "fortune"]) TECH_ACTIONS.add(action);
  return { free };
}
