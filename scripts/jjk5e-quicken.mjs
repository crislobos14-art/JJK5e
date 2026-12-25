/**
 * JJK5e — features that change what an action costs or how many attacks it holds (3.53): Swift Techniques, the three stages of Perfect Form,
 * One In A Billion, and the class die of Combat Prowess and its sisters. jjk5e.js calls connectQuicken once.
 *
 * On an item, flags.jjk5e:
 *   techniqueSteps  ["full", "action", "bonus", "reaction"]   techniques that cost one of these cost one step less
 *   swift           { free: activityId }                      techniques with an action can be a bonus action; that activity frees the next one, once per round
 *   quickReceipts   18                                       «materialize receipts as an action or bonus action», and from that level as a free action
 *   freeFeature     activityId                                the next feature that costs cursed energy costs none and counts as its highest
 *   extraMelee      n                                         more attacks in the Attack action
 *   bodySize        1                                         its bearer is one size larger while it has it
 *   grappleAdvantage true                                     rolls twice to grapple and to resist it
 *   classDie        { class, weapons: "melee" | "light" | "martial", finesse?: false }   that class's die replaces a smaller weapon die
 *   bonusStrike     activityId                                the bonus action makes the unarmed strike
 * On an actor, flags.jjk5e: billion { item, activity, scaling }, swiftRound.
 */
import { SIZES } from "./jjk5e-contests.mjs";
/** One step less, among the steps that a feature can lower. Null when it lowers none. Pure. */
export function lowered(kind, steps = []) {
  return steps.includes(kind) ? { full: "action", action: "bonus", bonus: "reaction", reaction: "special" }[kind] ?? null : null;
}
/** «increase by one dice tier up to d12 (d4<d8<d10<d12)»: the first dice of a formula, so many tiers higher. Pure. */
export const raisedDie = (part, tiers) => String(part).replace(/(\d*)d(\d+)/, (all, n, faces) => { let f = Number(faces); for (let i = 0; i < tiers && f < 12; i++) f = f < 8 ? 8 : f + 2; return `${n}d${f}`; });
/** The part with the class die when it is better than its own dice; the same part otherwise. Pure. */
export function withClassDie(part, die) {
  const own = String(part ?? "").match(/^(\d*)d(\d+)/), n = Number(die?.number) || 1, faces = Number(die?.faces) || 0;
  if (!own || !faces || n * (faces + 1) <= (Number(own[1]) || 1) * (Number(own[2]) + 1)) return part;
  return String(part).replace(/^\d*d\d+/, `${n}d${faces}`);
}
const LIGHT_BASES = new Set(["shortsword"]);

export function connectQuicken(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, liveWard, activityCost, stepLimit, slots, recreation, characterLevel, fullTurn, quickened, updateActivity, queueCE, swing } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const having = (actor, key) => [...(actor?.items ?? [])].filter((i) => flags(i)[key]);
  const round = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);

  /* ---- techniques that cost less of the turn ---- */
  const FREED = new WeakSet();
  const kindOf = (activity) => (fullTurn(activity) ? "full" : activity.activation?.type);
  /** Quick Spender: { ask: ways } while there is a choice, { only: way } with one left; null when the action is all there is. */
  function receiptPace(activity) {
    const actor = actorOf(activity), rule = recreation(activity) && kindOf(activity) === "action" ? having(actor, "quickReceipts")[0] : null;
    if (!rule || !game.combat?.started) return null;
    const left = slots(actor);
    // The receipts of the same action go on (Splurge).
    if (left.receipts) return null;
    const ways = [left.action && "action", left.bonus && "bonus", characterLevel(actor) >= flags(rule).quickReceipts && "free"].filter(Boolean);
    return ways.length > 1 ? { ask: ways } : ways.length && ways[0] !== "action" ? { only: ways[0] } : null;
  }
  /** The use gate calls it first of all: the turn is charged with the step that is left. */
  function ease(activity, usage) {
    const actor = actorOf(activity);
    if (!actor || !flags(activity?.item).technique || !activity.updateSource) return;
    const kind = kindOf(activity), free = [...(actor.effects ?? [])].find((e) => liveWard(e) && flags(e).swiftFree), left = slots(actor);
    if (!["full", "action", "bonus", "reaction"].includes(kind)) return;
    if (free) { FREED.add(activity); quickened(activity); updateActivity(actor, activity, { "activation.type": "special", "activation.override": true }); return; }
    const steps = [...new Set(having(actor, "techniqueSteps").flatMap((i) => flags(i).techniqueSteps))];
    let to = lowered(kind, steps);
    // «any cursed technique you know that normally costs an action can now be used as a bonus action»: it can, so only while there is one.
    if (!to && kind === "action" && having(actor, "swift").length) to = "bonus";
    const pace = usage?.jjkPace ?? receiptPace(activity)?.only;
    if (pace === "bonus") to = "bonus";
    if (pace === "free") { quickened(activity); updateActivity(actor, activity, { "activation.type": "special", "activation.override": true }); return; }
    // What the step would need is spent already: the technique keeps its own cost.
    if (!to || (to === "bonus" && !left.bonus) || (to === "reaction" && !left.reaction)) return;
    if (kind === "full") quickened(activity);
    updateActivity(actor, activity, { "activation.type": to, "activation.override": true });
  }
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).swift;
    if (rule?.free === activity?.id && rule && flags(actor).swiftRound === round()) return refuse("Limit.Spent", { item: activity.item.name });
  }, { priority: -91, label: "swift techniques" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).swift;
    if (!actor?.isOwner) return;
    if (rule?.free === activity.id) return void await actor.setFlag(ID, "swiftRound", round());
    const spent = FREED.has(activity) ? [...actor.effects].filter((e) => flags(e).swiftFree).map((e) => e.id) : [];
    if (spent.length) await actor.deleteEmbeddedDocuments("ActiveEffect", spent);
  });

  /* ---- One In A Billion: «The cost of that feature is lowered to 0 […] it counts as if you used the maximum required» ---- */
  const isFree = (actor, activity, usage) => { const b = flags(actor).billion; return !!b && b.item === activity?.item?.id && b.activity === activity?.id && Number(usage?.scaling ?? 0) === Number(b.scaling); };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), mark = flags(actor).billion;
    if (!mark?.ready || !actor?.isOwner || usage?.jjkBillion || having(actor, "freeFeature").some((i) => i.id === activity.item.id)) return;
    const real = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id), steps = Number(flags(activity.item).ceSteps?.[activity.id]) || 0;
    if (!real || !(activityCost(real, actor) > 0 || steps)) return;
    const scaling = steps ? Math.max(0, stepLimit(actor, real) ?? Number(usage?.scaling) ?? 0) : 0;
    (async () => {
      await actor.setFlag(ID, "billion", { ready: true, item: activity.item.id, activity: activity.id, scaling });
      const { workflow: _old, ...rest } = usage ?? {}, done = await real.use({ ...rest, scaling, jjkBillion: true }, { configure: false }, {});
      if (!done) await actor.setFlag(ID, "billion", { ready: true, item: null, activity: null, scaling: 0 });
    })().catch((err) => reportError("one in a billion", err));
    return false;
  }, { priority: -97, label: "one in a billion" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity);
    if (!actor?.isOwner) return;
    if (activity.id && flags(activity.item).freeFeature === activity.id) { await actor.setFlag(ID, "billion", { ready: true, item: null, activity: null, scaling: 0 }); await chat(actor, `<p>${t("Quicken.Billion")}</p>`); }
    else if (usage?.jjkBillion) queueCE(actor, () => actor.unsetFlag(ID, "billion")).catch((err) => reportError("one in a billion", err));
  }, { priority: 95, label: "one in a billion" });

  /* ---- a body one size larger ---- */
  const ownsUpdate = (userId) => userId === game.user?.id;
  async function resize(actor, by) {
    const at = SIZES.indexOf(actor.system?.traits?.size), size = SIZES[at + by];
    if (at < 0 || !size) return;
    const squares = CONFIG.DND5E?.actorSizes?.[size]?.token ?? [0.5, 1, 1, 2, 3, 4][at + by], look = { width: squares, height: squares };
    await actor.update({ "system.traits.size": size, "prototypeToken.width": squares, "prototypeToken.height": squares });
    for (const tk of actor.getActiveTokens?.(false, true) ?? []) if (tk.isOwner !== false) await tk.update(look);
  }
  // The tiers of Perfect Form share one size; each Size Increase adds its own («with stacking benefits»).
  const others = (item) => [...item.actor.items].some((i) => i.id !== item.id && flags(i).bodySize && !flags(i).repeat);
  Hooks.on("createItem", quiet("body size", (item, _options, userId) => { if (ownsUpdate(userId) && item.actor && flags(item).bodySize && (flags(item).repeat || !others(item))) resize(item.actor, 1).catch((err) => reportError("body size", err)); }));
  Hooks.on("deleteItem", quiet("body size", (item, _options, userId) => { const actor = item.actor ?? item.parent; if (ownsUpdate(userId) && actor?.documentName === "Actor" && flags(item).bodySize && (flags(item).repeat || !having(actor, "bodySize").some((i) => !flags(i).repeat))) resize(actor, -1).catch((err) => reportError("body size", err)); }));

  /* ---- «You can roll a d6 in place of the normal damage of your unarmed strike or […] weapon» ---- */
  const fits = (item, rule) => {
    const kind = String(item.system?.type?.value ?? ""), has = (key) => item.system?.properties?.has?.(key) ?? [...(item.system?.properties ?? [])].includes(key);
    if (rule.weapons === "martial") return /^martial/.test(kind);
    if (!/M$/.test(kind) && kind !== "improv") return false;
    if (has("two")) return false;
    return rule.weapons !== "light" || LIGHT_BASES.has(item.system?.type?.baseItem) || (/^simple/.test(kind) && !has("hvy"));
  };
  const SEEN = new WeakSet();
  Hooks.on("dnd5e.preRollDamageV2", quiet("class die", (config) => {
    const activity = config?.subject, item = activity?.item, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (activity?.type !== "attack" || item?.type !== "weapon" || flags(item).basicStrike || !roll?.parts?.length || SEEN.has(config)) return;
    SEEN.add(config);
    for (const { flags: f } of having(actor, "classDie")) {
      const rule = f[ID].classDie, die = actor.system?.scale?.[rule.class]?.die;
      // «You can not use the finesse property of a weapon while using it as a Warrior weapon»
      if (!die || !fits(item, rule) || (rule.finesse === false && (config.ability ?? activity.ability) === "dex")) continue;
      roll.parts[0] = withClassDie(roll.parts[0], die);
    }
  }));
  // Size Increase: the unarmed strikes and the natural weapons of its bearer.
  const RAISED = new WeakSet();
  Hooks.on("dnd5e.preRollDamageV2", quiet("size die", (config) => {
    const activity = config?.subject, item = activity?.item, roll = config?.rolls?.[0], tiers = having(actorOf(activity), "strikeTier").length;
    if (!tiers || activity?.type !== "attack" || !roll?.parts?.length || RAISED.has(config)) return;
    if (!(activity.attack?.type?.classification === "unarmed" || item?.type === "weapon" && (item.system?.type?.value === "natural" || flags(item).basicStrike) || flags(item).naturalWeapon)) return;
    RAISED.add(config);
    const at = roll.parts.findIndex((p) => /\dd\d|^d\d/.test(String(p)));
    if (at >= 0) roll.parts[at] = raisedDie(roll.parts[at], tiers);
  }));
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), target = activity?.id && flags(activity.item).bonusStrike === activity.id && actor?.isOwner ? docOf([...(game.user?.targets ?? [])][0]) : null;
    if (target?.actor) await swing(actor, target, { n: Number(flags(activity.item).strikes) || 1, ...(flags(activity.item).anyStrike ? { melee: true } : { unarmed: true }) });
  });
  return { ease, receiptPace, isFree, extraMelee: (actor) => Math.max(0, ...having(actor, "extraMelee").map((i) => Number(flags(i).extraMelee) || 0)), gripsTwice: (actor) => having(actor, "grappleAdvantage").length > 0, esc };
}
