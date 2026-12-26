/**
 * JJK5e — what the companion of a Shikigami User becomes, the blow that they strike together, and the swarms that hold and carry (3.60).
 * jjk5e.js calls connectCompanions once.
 *
 * On an item, flags.jjk5e:
 *   companionForm { activity, size, weapon: activityId, points? }   its companion takes that size or becomes a weapon; `points` are shared among its scores, up to 20
 *   coordinated   { activity }                                      the companion is told to move and attack
 *   bugTravel     { activity, feet, beside }                        a link between two Large swarms
 * What was chosen is kept on the item: formChoice { way: "size" | "weapon", points: { str: 2 … } }. In a contest (jjk5e-contests.mjs), pulls: true
 * offers to bring whoever was grappled into the swarm that holds it.
 */
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";
import { SIZES } from "./jjk5e-contests.mjs";

const FORM_SCORES = ["str", "dex", "con", "int", "wis", "cha"];
/** The size and the points that a summoner has chosen for the companion: { size, points }. The largest size stays. Pure. */
export function companionShape(items) {
  let size = null;
  const points = {};
  for (const item of items ?? []) {
    const f = item?.flags?.jjk5e ?? {}, made = f.formChoice;
    if (!f.companionForm || !made) continue;
    if (made.way === "size" && SIZES.indexOf(f.companionForm.size) > SIZES.indexOf(size)) size = f.companionForm.size;
    if (f.companionForm.points) for (const key of FORM_SCORES) if (Number(made.points?.[key]) > 0) points[key] = (points[key] ?? 0) + Number(made.points[key]);
  }
  return { size, points };
}
/** The scores of the companion with its points, never over 20 because of them. Only the ones that change. Pure. */
export function shapedScores(base, points) {
  return Object.fromEntries(FORM_SCORES.filter((key) => Number(points?.[key]) > 0 && Number.isFinite(Number(base?.[key]?.value ?? NaN))).map((key) => { const n = Number(base[key].value); return [key, Math.max(n, Math.min(20, n + Number(points[key])))]; }));
}

export function connectCompanions(d) {
  const { MODULE_ID: ID, t, esc, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, actorToken, feetBetween, tokenCenter, places, offer, runners, summonTokens, summonDoc, tokenSize } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null, num = (form, name) => Number(form.querySelector(`input[name="${name}"]`)?.value) || 0;
  const NAME = "Shikigami Companion", isCompanion = (actor) => flags(actor).summonerClass === "shikigami-user", home = (actor) => docOf(actorToken(actor));
  const companions = (actor) => summonTokens(actor).filter((tk) => isCompanion(tk.actor) && Number(tk.actor.system?.attributes?.hp?.value) > 0);

  /* ---- Shikigami Improvement and Advanced Shikigami ---- */
  const formOf = (activity) => (activity?.id ? flags(activity.item).companionForm ?? null : null);
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = formOf(activity), item = rule && actorOf(activity)?.items?.get?.(activity.item.id), made = flags(item).formChoice;
    if (rule?.weapon === activity?.id && made?.way === "size") return refuse("Ally.NotWeapon", { name: item.name });
  }, { priority: -92, label: "companion form" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = formOf(activity), actor = actorOf(activity), item = rule?.activity === activity?.id && actor?.isOwner ? actor.items.get(activity.item.id) : null;
    if (!item) return;
    const source = await summonDoc({ name: NAME }), scores = (source ?? companions(actor)[0]?.actor)?.toObject?.().system?.abilities ?? {}, had = flags(item).formChoice ?? { way: "size", points: {} };
    const label = (key) => { const a = CONFIG.DND5E?.abilities?.[key]; return a?.label ?? key.toUpperCase(); }, read = (form) => ({ way: checked(form, "way") ?? "size", points: rule.points ? Object.fromEntries(FORM_SCORES.map((key) => [key, num(form, key)]).filter(([, n]) => n > 0)) : {} });
    const sum = (points) => Object.values(points).reduce((n, x) => n + x, 0), room = (key) => Math.max(0, Math.min(rule.points, 20 - (Number(scores[key]?.value) || 10)));
    const made = await askInk({ title: item.name, width: 460, icon: "fas fa-paw", action: t("Common.OK"), cancel: t("Common.Cancel"), read,
      content: inkGroup(t("Ally.Becomes"), ["size", "weapon"].map((key) => inkCard({ type: "radio", name: "way", value: key, label: t(`Ally.${key}`, { size: t(`Ally.Size.${rule.size}`) }), note: t(`Ally.Note.${key}`), checked: had.way === key })).join(""), { wide: true })
        + (rule.points ? inkGroup(t("Ally.Points", { n: rule.points }), FORM_SCORES.map((key) => inkStepper({ name: key, label: label(key), value: Math.min(room(key), Number(had.points?.[key]) || 0), max: room(key), base: Number(scores[key]?.value) || 10, less: t("Ink.Less", { name: label(key) }), more: t("Ink.More", { name: label(key) }) })).join(""), { wide: true }) : ""),
      ...(rule.points ? { check: (form) => { const n = sum(read(form).points); return { blocked: n !== rule.points, text: t("Ally.PointsLeft", { n, max: rule.points }) }; } } : {}) });
    if (!made) return;
    // Written whole: a score that no longer has points must not keep the old ones.
    await item.update({ [`flags.${ID}.formChoice`]: { way: made.way, points: Object.fromEntries((rule.points ? FORM_SCORES : []).map((key) => [key, made.points[key] ?? 0])) } });
    if (companions(actor).length) await viaTech("companionForm", { actorUuid: actor.uuid });
  });
  GM_EXTRA.companionForm = async ({ actorUuid }) => {
    const actor = get(actorUuid), shape = companionShape(actor?.items);
    if (!isActiveGM() || !actor) return false;
    for (const token of companions(actor)) {
      const base = (token.baseActor ?? game.actors?.get?.(token.actorId))?.toObject?.().system, size = shape.size ?? base?.traits?.size ?? "sm", scores = shapedScores(base?.abilities, shape.points);
      await token.actor.update({ "system.traits.size": size, ...Object.fromEntries(FORM_SCORES.filter((key) => base?.abilities?.[key]).map((key) => [`system.abilities.${key}.value`, scores[key] ?? Number(base.abilities[key].value)])) });
      if (Number(token.width) !== tokenSize(size)) await token.update({ width: tokenSize(size), height: tokenSize(size) });
    }
    return true;
  };
  TECH_ACTIONS.add("companionForm");
  /** What the token of a companion takes when it is summoned: jjk5e.js writes it with the rest of what it inherits. */
  function inherit(target, creature, summoner) {
    if (!isCompanion(creature)) return null;
    const shape = companionShape(summoner?.items), scores = shapedScores(creature._source?.system?.abilities ?? creature.system?.abilities, shape.points);
    for (const [key, value] of Object.entries(scores)) target[`system.abilities.${key}.value`] = value;
    if (!shape.size) return null;
    target["system.traits.size"] = shape.size;
    return tokenSize(shape.size);
  }

  /* ---- Coordinated Blow: «as part of the attack action, you can command your companion to move and attack a creature within range» ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).coordinated?.activity !== activity.id || !actor?.isOwner) return;
    const list = companions(actor), aimed = docOf([...(game.user?.targets ?? [])].find((tk) => docOf(tk)?.actor && !list.some((x) => x.id === docOf(tk).id)));
    if (!list.length) return void refuse("Ally.NoCompanion");
    for (const token of list) await offer(token.actor, null, { against: aimed?.uuid ?? null, swing: { n: 1 }, label: t("Ally.Strike"), text: t("Ally.Commanded", { name: esc(token.name) }) });
  });

  /* ---- Vermin Techniques ---- */
  const swarms = (actor) => summonTokens(actor).filter((tk) => /Swarm/.test(tk.name) && !tk.hidden && Number(tk.actor?.system?.attributes?.hp?.value) > 0);
  /** Grasping Hand: «the creature is grappled and can be pulled into the Insect Swarm». */
  const pulled = (actor, item, swarm, token) => (swarm && token && swarm.id !== token.id ? offer(actor, null, { against: token.uuid, run: { name: "swarmPull", swarm: swarm.uuid }, label: t("Ally.Pull"), text: t("Ally.CanPull", { name: esc(token.name), item: esc(item.name) }) }) : null);
  runners.swarmPull = (actor, { swarm }, token) => viaTech("swarmPull", { actorUuid: actor.uuid, swarmUuid: swarm, tokenUuid: token.uuid });
  GM_EXTRA.swarmPull = async ({ actorUuid, swarmUuid, tokenUuid }) => {
    const actor = get(actorUuid), swarm = get(swarmUuid), token = get(tokenUuid);
    if (!isActiveGM() || !swarms(actor).some((tk) => tk.uuid === swarmUuid) || token?.parent !== swarm.parent || ![...(token.actor?.effects ?? [])].some((e) => flags(e).contestBy === actorUuid)) return refuse("Opening.Gone");
    const to = places().landing(token, tokenCenter(swarm));
    if (places().problem(token, to, { taken: true })) return refuse("Opening.Gone");
    await token.update({ x: to.x, y: to.y }, { jjk5eForcedMove: true, animate: false });
    return true;
  };
  TECH_ACTIONS.add("swarmPull");

  /** Large or larger: the size of its sheet, or the one of its token when several swarms have joined. */
  const isLarge = (tk) => SIZES.indexOf(tk.actor?.system?.traits?.size) >= SIZES.indexOf("lg") || Number(tk.width) >= 2;
  const links = (actor, rule) => { const all = swarms(actor).filter(isLarge), near = all.filter((tk) => feetBetween(home(actor), tk) <= rule.feet); return { all, near }; };
  const ASKED = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = flags(activity?.item).bugTravel;
    if (!activity?.id || rule?.activity !== activity.id || usage?.jjkBugs || !actor?.isOwner) return;
    const { all, near } = links(actor, rule);
    if (!near.length) return refuse("Ally.NoNear", { n: rule.feet });
    if (all.length < 2) return refuse("Ally.NoFar");
    if (ASKED.has(actor.uuid)) return false;
    ASKED.add(actor.uuid);
    const { workflow: _old, ...rest } = usage ?? {}, again = (made) => (made ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkBugs: made }, { configure: false }, {}) : null), row = (name, list) => list.map((tk, i) => inkCard({ type: "radio", name, value: tk.uuid, label: tk.name, figure: t("Rescue.Feet", { n: Math.round(feetBetween(home(actor), tk)) }), checked: !i })).join("");
    const read = (form) => ({ from: checked(form, "from"), to: checked(form, "to") }), far = all.filter((tk) => tk.id !== near[0].id);
    Promise.resolve(near.length === 1 && far.length === 1 ? { from: near[0].uuid, to: far[0].uuid } : askInk({ title: activity.item.name, width: 440, icon: "fas fa-bug", action: t("Ally.Link"), cancel: t("Common.Cancel"), read,
      content: inkGroup(t("Ally.From"), row("from", near)) + inkGroup(t("Ally.To"), row("to", [...far, near[0]])), check: (form) => { const x = read(form); return x.from === x.to ? { blocked: true, text: t("Ally.Two") } : { text: "" }; } }))
      .then(again).catch((err) => reportError("bug travel", err)).finally(() => ASKED.delete(actor.uuid));
    return false;
  }, { priority: -91, label: "bug travel" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), made = usage?.jjkBugs;
    if (!made || flags(activity?.item).bugTravel?.activity !== activity.id || !actor?.isOwner) return;
    await offer(actor, null, { against: actor.uuid, run: { name: "bugTravel", item: activity.item.id, ...made }, label: t("Ally.Cross"), text: t("Ally.Linked", { from: esc(get(made.from)?.name ?? ""), to: esc(get(made.to)?.name ?? "") }) });
  });
  // «You can spend 5 ft of movement to walk into the space of the Insect Swarm within 5 ft, reappearing within 5 ft of the destination.»
  runners.bugTravel = async (actor, { item: id, from, to }) => {
    const rule = flags(actor.items.get(id)).bugTravel, own = home(actor), list = links(actor, rule ?? { feet: 0 }).all, first = list.find((tk) => tk.uuid === from), last = list.find((tk) => tk.uuid === to), size = Number(last?.parent?.grid?.size) || 100;
    if (!rule || !own || !first || !last) return refuse("Ally.LinkGone");
    if (feetBetween(own, first) > rule.beside) return refuse("Ally.WalkFirst", { name: first.name });
    const c = tokenCenter(last), reach = ((Number(last.width) || 1) + (Number(own.width) || 1)) * size / 2, spot = await places().pick(own, { feet: Infinity, title: actor.items.get(id).name, label: t("Ally.ChooseSpot", { name: last.name }), test: (p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) <= reach + 1 });
    return spot ? !!await own.update({ x: spot.x, y: spot.y }, { animate: false, teleport: true }) : false;
  };
  return { inherit, pulled, companions };
}
