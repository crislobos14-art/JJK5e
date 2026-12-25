/**
 * JJK5e — Cursed Circuitry (3.53): what one cursed energy counts as, the extra output, how many circuits there can be, the circuit on a tool,
 * Layered Grid and Maximum: Overclock. jjk5e.js calls connectCircuits once and asks it for `output`, `toolDiscount` and `counts`.
 *
 * On an item, flags.jjk5e:
 *   circuitItem   { [activityId]: { picks, seconds, damage, ac, cost } }   a circuit on a tool; the last three are [[level, value], …]
 *   circuitLayer  activityId        one more circuit for each cursed energy, on whoever already has one of the user's
 *   overclock     activityId        needs a Circuit on the user
 * On an effect, flags.jjk5e: circuit 1 | 3 (what it takes off the base cost), circuitLayer n, circuitTool { item, damage, cost },
 * countsAs 5 (Overclock), overheated true.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

/** Circuits somebody can have at once: 1, 2 at 3rd level, 3 at 6th and 4 at 11th; twice as many with Layered Grid. Pure. */
export const circuitCap = (level, doubled = false) => (level >= 11 ? 4 : level >= 6 ? 3 : level >= 3 ? 2 : 1) * (doubled ? 2 : 1);
/**
 * Extra steps that a feature counts when each cursed energy is worth `per`: «one cursed energy you spend gives the effects of two […]
 * This cannot cause the cursed energy to be higher than your output limit». `spent` is what was paid, `max` the steps the feature allows. Pure.
 */
export function countedSteps({ base, step, steps, spent, per, max = Infinity }) {
  if (!(step > 0) || !(per > 1)) return steps;
  return Math.max(steps, Math.min(max, Math.floor((spent * per - base) / step + 1e-9)));
}
const tier = (rows, level) => (rows ?? []).filter(([from]) => level >= from).at(-1)?.[1] ?? null;

export function connectCircuits(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, hasFeatureNamed, levelOf, originActor, activityCost, stepLimit } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const prof = (actor) => Number(actor?.system?.attributes?.prof) || 2;
  const onSelf = (actor) => live(actor, (f) => f.circuit > 0);

  /* ---- Efficiency and Output ---- */
  const counts = (actor) => (onSelf(actor).length ? Math.max(1, ...live(actor, (f) => f.circuit > 0 || f.countsAs > 1).map((e) => Number(flags(e).countsAs) || Number(flags(e).circuit) + (flags(e).circuit > 1 ? 0 : 1))) : 1);
  /** Cursed energy over what a feature lets you add. */
  const output = (actor) => {
    const best = Math.max(0, ...onSelf(actor).map((e) => flags(e).circuit));
    return best ? (best >= 3 ? prof(actor) : Math.ceil(prof(actor) / 2)) + live(actor, (f) => f.circuitLayer > 0).reduce((n, e) => n + flags(e).circuitLayer, 0) : 0;
  };
  const toolDiscount = (actor, item) => Math.max(0, ...live(actor, (f) => f.circuitTool?.item && f.circuitTool.item === item?.id && f.circuitTool.cost > 0).map((e) => flags(e).circuitTool.cost));
  const SEEN = new WeakSet();
  Hooks.on("dnd5e.preRollDamageV2", quiet("circuit", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!actor || !Array.isArray(rolls) || !rolls.length || SEEN.has(config)) return;
    SEEN.add(config);
    for (const e of live(actor, (f) => f.circuitTool?.damage && f.circuitTool.item === activity.item?.id)) if (activity.type === "attack") rolls.push({ parts: [flags(e).circuitTool.damage], data: actor.getRollData?.() ?? {}, options: { type: "necrotic", types: ["necrotic"] } });
    const per = flags(activity.item).technique === "Cursed Circuitry" ? 1 : counts(actor), step = Number(flags(activity.item).ceSteps?.[activity.id]) || 0;
    if (per < 2 || !step || typeof activity.getDamageConfig !== "function") return;
    const had = Math.max(0, Number(config.scaling ?? activity.item.flags?.dnd5e?.scaling) || 0), base = Number(flags(activity.item).ceCosts?.[activity.id]) || 0;
    const steps = countedSteps({ base, step, steps: had, spent: activityCost(activity, actor) + had * step, per, max: stepLimit(actor, activity) ?? Infinity });
    if (steps === had) return;
    const again = (n) => activity.item.clone({ "flags.dnd5e.scaling": n }, { keepId: true }).system.activities.get(activity.id).getDamageConfig({ scaling: n }).rolls;
    const before = again(had), after = again(steps);
    let changed = false;
    rolls.forEach((roll, i) => {
      const old = before?.[i]?.parts?.[0], next = after?.[i];
      if (!next?.parts?.length || roll.parts?.[0] !== old) return;
      // A formula with @scaling reads it from its data; the others have the number of dice written.
      roll.parts[0] = next.parts[0];
      if (next.data && roll.data) roll.data = { ...roll.data, scaling: next.data.scaling };
      changed = true;
    });
    if (changed) chat(actor, `<p>${t("Circuit.Counts", { name: esc(activity.item.name), n: base + had * step, as: base + steps * step })}</p>`).catch((err) => reportError("circuit", err));
  }));

  /* ---- how many circuits there can be ---- */
  const everyone = () => new Set([...(canvas?.scene?.tokens ?? [])].map((tk) => tk.actor).filter(Boolean));
  const mineOn = (who, actor) => live(who, (f, e) => (f.circuit > 0 || f.circuitTool || f.circuitLayer > 0) && (originActor(e) ?? who).uuid === actor.uuid);
  const sizeOf = (e) => Number(flags(e).circuitLayer) || 1;
  const totalOf = (actor) => { const all = everyone(); all.add(actor); return [...all].flatMap((who) => mineOn(who, actor)).reduce((n, e) => n + sizeOf(e), 0); };
  const capOf = (actor) => circuitCap(levelOf(actor), hasFeatureNamed(actor, "Layered Grid"));
  const makes = (activity) => flags(activity?.item).technique === "Cursed Circuitry" && (activity.effects ?? []).some((x) => flags(activity.item.effects?.get?.(x._id)).circuit > 0);
  const toolRule = (activity) => (activity?.id ? flags(activity.item).circuitItem?.[activity.id] : null) ?? null;
  const holderOf = (activity, actor) => (activity.target?.affects?.type === "self" ? actor : [...(game.user?.targets ?? [])].map((tk) => tk.actor).find(Boolean) ?? actor);
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), layer = activity?.id && flags(activity.item).circuitLayer === activity.id, tool = toolRule(activity);
    if (!actor) return;
    if (activity.id && flags(activity.item).overclock === activity.id && !onSelf(actor).length) return refuse("Circuit.None", { name: actor.name });
    if (!layer && !tool && !makes(activity)) return;
    if (live(actor, (f) => f.overheated).length) return refuse("Circuit.Hot");
    const who = layer ? [...(game.user?.targets ?? [])].map((tk) => tk.actor).find((x) => x && mineOn(x, actor).some((e) => flags(e).circuit > 0)) ?? actor : holderOf(activity, actor), held = tool ? [] : mineOn(who, actor);
    if (layer) {
      if (!held.some((e) => flags(e).circuit > 0)) return refuse("Circuit.None", { name: who.name });
      const n = 1 + Math.max(0, Number(usage?.scaling) || 0);
      if (held.reduce((sum, e) => sum + sizeOf(e), 0) + n > prof(actor)) return refuse("Circuit.TooMany", { n: prof(actor) });
      if (totalOf(actor) + n > capOf(actor)) return refuse("Circuit.Cap", { n: capOf(actor) });
      return;
    }
    // A circuit on somebody who already had one takes its place.
    if (totalOf(actor) - held.filter((e) => flags(e).circuit > 0).length + 1 > capOf(actor)) return refuse("Circuit.Cap", { n: capOf(actor) });
  }, { priority: -91, label: "circuits" });

  const lasting = (actor, seconds) => ({ rounds: hasFeatureNamed(actor, "Circuit Breaker") ? 4800 : Math.round(seconds / 6) });
  async function onTool(activity, actor, rule) {
    const tools = [...actor.items].filter((i) => ["weapon", "equipment"].includes(i.type) && !flags(i).basicStrike && i.system?.type?.value !== "natural"), level = levelOf(actor), room = hasFeatureNamed(actor, "Layered Grid") ? 3 : rule.picks;
    if (!tools.length) return refuse("Circuit.NoTool");
    const damage = tier(rule.damage, level), ac = tier(rule.ac, level), cost = tier(rule.cost, level), checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);
    const picked = await askInk({ title: activity.item.name, width: 480, action: t("Circuit.Apply"), icon: "fas fa-microchip", cancel: t("Common.Cancel"),
      content: inkGroup(t("Circuit.Tool"), tools.map((i, n) => inkCard({ type: "radio", name: "tool", value: i.id, label: i.name, checked: !n })).join("")) + inkGroup(t("Circuit.Enhance"), [["damage", t("Circuit.Damage", { n: damage })], ["ac", t("Circuit.AC", { n: ac })], ["cost", t("Circuit.Cost", { n: cost })]].map(([value, label], n) => inkCard({ name: "gain", value, label, checked: !n })).join(""), { max: room }),
      check: (form) => { const n = checked(form, "gain").length, more = Math.max(0, n - rule.picks); return !n ? { blocked: true, text: t("Circuit.PickOne") } : { text: more ? t("Circuit.Extra", { n: more }) : t("Circuit.Picks", { n: rule.picks }) }; },
      read: (form) => ({ tool: checked(form, "tool")[0], gains: checked(form, "gain") }) });
    const tool = picked && tools.find((i) => i.id === picked.tool);
    if (!tool) return false;
    const has = (key) => picked.gains.includes(key), more = Math.max(0, picked.gains.length - rule.picks);
    if (more && totalOf(actor) + 1 + more > capOf(actor)) return refuse("Circuit.Cap", { n: capOf(actor) });
    if (more && !await d.spendCE(actor, more, "Layered Grid")) return false;
    const old = live(actor, (f) => f.circuitTool?.item === tool.id).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `Circuit: ${tool.name}`, img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, duration: lasting(actor, rule.seconds),
      changes: has("ac") ? [{ key: "system.attributes.ac.bonus", mode: 2, value: `+${ac}`, priority: 20 }] : [], flags: { [ID]: { technique: "Cursed Circuitry", ...(more ? { circuitLayer: 1 + more } : {}), circuitTool: { item: tool.id, damage: has("damage") ? damage : null, cost: has("cost") ? cost : 0 } } } })]);
    return true;
  }
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), tool = toolRule(activity);
    if (!actor?.isOwner) return;
    if (tool) return void await onTool(activity, actor, tool);
    if (activity.id && flags(activity.item).circuitLayer === activity.id) {
      const who = [...(game.user?.targets ?? [])].map((tk) => tk.actor).find((x) => x && mineOn(x, actor).some((e) => flags(e).circuit > 0)) ?? actor;
      await viaTech("layerCircuit", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, targetUuid: who.uuid, n: 1 + Math.max(0, Number(usage?.scaling) || 0) });
    }
  });
  GM_EXTRA.layerCircuit = async ({ actorUuid, itemUuid, targetUuid, n = 1 }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = item?.actor, target = await fromUuid(targetUuid).catch(() => null), base = target && actor ? mineOn(target, actor).find((e) => flags(e).circuit > 0) : null, add = Math.floor(Number(n));
    if (actor?.uuid !== actorUuid || !flags(item).circuitLayer || !base || !(add > 0) || mineOn(target, actor).reduce((sum, e) => sum + sizeOf(e), 0) + add > prof(actor)) return false;
    const left = base.toObject().duration ?? {};
    await target.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Circuit.Layer", { n: add }), img: item.img, origin: item.uuid, transfer: false, disabled: false, duration: { ...left }, flags: { [ID]: { technique: "Cursed Circuitry", circuitLayer: add, circuitOf: base.id } } })]);
    return true;
  };
  /** Only the newest circuit of the same user stays on a creature, whenever its effect arrives (Midi applies it after the use). */
  onHook("createActiveEffect", async (effect, options) => {
    const target = effect?.parent;
    if (!isActiveGM() || target?.documentName !== "Actor" || options?.jjkRewind || !(flags(effect).circuit > 0)) return;
    const item = await fromUuid(effect.origin).catch(() => null), caster = item?.actor;
    const old = caster ? mineOn(target, caster).filter((e) => flags(e).circuit > 0 && e.id !== effect.id).map((e) => e.id) : [];
    if (old.length) await target.deleteEmbeddedDocuments("ActiveEffect", old);
  });
  TECH_ACTIONS.add("layerCircuit");

  /* ---- the end: layers go with their circuit; «Once this minute ends, the circuit automatically ends as your technique becomes overheated» ---- */
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, f = flags(effect);
    if (!isActiveGM() || actor?.documentName !== "Actor" || options?.jjkRewind) return;
    if (f.circuit > 0) {
      const rows = live(actor, (x) => x.circuitOf === effect.id), next = onSelf(actor)[0];
      if (rows.length) await (next ? actor.updateEmbeddedDocuments("ActiveEffect", rows.map((e) => ({ _id: e.id, [`flags.${ID}.circuitOf`]: next.id }))) : actor.deleteEmbeddedDocuments("ActiveEffect", rows.map((e) => e.id)));
    }
    if (!(f.countsAs > 1)) return;
    const ids = live(actor, (x) => x.circuit > 0 || x.circuitTool || x.circuitLayer > 0).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids.filter((id) => actor.effects.get(id)));
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Circuit.Overheated"), img: effect.img, origin: effect.origin, transfer: false, disabled: false, duration: { rounds: 10 }, flags: { [ID]: { technique: null, overheated: true } } })]);
  });
  // «you cannot gain the benefit of a Circuit or apply a new Circuit for 1 minute»
  Hooks.on("preCreateActiveEffect", quiet("circuit", (effect) => { if (effect.parent?.documentName === "Actor" && (flags(effect).circuit > 0 || flags(effect).circuitTool) && live(effect.parent, (f) => f.overheated).length) return false; }));
  return { counts, output, toolDiscount };
}
