/**
 * JJK5e — features whose text says «choose N of these» (3.63). They ask when they are gained and again when the level gives one
 * more, and the sheet keeps only what was chosen. jjk5e.js calls connectPicks once. Cursed Energy Trait has its own file
 * (jjk5e-energy-trait.mjs) because its Mastery and its boon follow it.
 *
 * On an item, flags.jjk5e.picks:
 *   activity   activityId                  opens the window again
 *   count      [[level, n], …]             how many, by character level
 *   options    [{ id, acts, fx, flags, damage: { [activityId]: type } }]   what each one has: activities, effects and other flags of
 *              the item; `damage` leaves one damage type on an activity
 *   bonus      { [feature name]: n }       another feature that gives more of the same options
 *   within     feature name                only among the options chosen on that other feature
 *   mirror     flag of the actor           where a technique already kept the ids of the activities that its owner knows
 * What was chosen: chosen { options: [id] }. The names are in lang, JJK5E.Pick.Option.<id>.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

const optionsOf = (item) => item?.flags?.jjk5e?.picks?.options ?? [];
/** How many options that level gives. Pure. */
export const pickCount = (picks, level) => (picks?.count ?? []).reduce((n, [from, many]) => (level >= from ? many : n), 0);
/**
 * The options of an item (a document or its data): the ones that were chosen or, on a sheet from before, those whose effect its
 * owner had on. Null while nobody has chosen. Pure.
 */
export function chosenOptions(item) {
  const picks = item?.flags?.jjk5e?.picks, kept = item?.flags?.jjk5e?.chosen?.options;
  if (!picks) return null;
  if (Array.isArray(kept)) return kept;
  const known = picks.mirror && item.actor?.flags?.jjk5e?.[picks.mirror];
  if (known?.length) return optionsOf(item).filter((o) => known.includes(o.acts[0])).map((o) => o.id);
  const on = new Set([...(item.effects ?? [])].filter((e) => !e.disabled).map((e) => e._id ?? e.id)), ids = optionsOf(item).filter((o) => (o.fx ?? []).some((id) => on.has(id))).map((o) => o.id);
  return ids.length && ids.length <= Math.max(...picks.count.map(([, n]) => n)) ? ids : null;
}
/** The data of an item with only those options. What two options share stays while one of them does. Changes `data`. */
export function onlyOptions(data, ids) {
  const list = optionsOf(data), kept = list.filter((o) => ids.includes(o.id)), gone = list.filter((o) => !ids.includes(o.id)), acts = data.system?.activities ?? {};
  const all = (from, key) => new Set(from.flatMap((o) => o[key] ?? [])), refs = (from) => new Set(from.flatMap((a) => (a?.effects ?? []).map((e) => e._id)));
  const keepActs = all(kept, "acts"), dropActs = [...all(gone, "acts")].filter((id) => !keepActs.has(id) && acts[id]), lost = refs(dropActs.map((id) => acts[id]));
  for (const id of dropActs) delete acts[id];
  const used = refs(Object.values(acts)), keepFx = all(kept, "fx"), dropFx = all(gone, "fx");
  data.effects = (data.effects ?? []).filter((e) => keepFx.has(e._id) || !(dropFx.has(e._id) || (lost.has(e._id) && !used.has(e._id))));
  const keepFlags = all(kept, "flags");
  for (const key of all(gone, "flags")) if (!keepFlags.has(key)) delete data.flags.jjk5e[key];
  for (const o of kept) for (const [id, type] of Object.entries(o.damage ?? {})) for (const part of acts[id]?.damage?.parts ?? []) part.types = [type];
  return data;
}

export function connectPicks(d) {
  const { MODULE_ID: ID, t, onHook, reportError, isActiveGM, baseName, characterLevel, shippedItem, updateItemAutomation, engineActors } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, quiet = (label, fn) => async (...args) => { try { return await fn(...args); } catch (err) { reportError(label, err); } };
  const family = (actor) => [...(actor?.items ?? [])].filter((i) => flags(i).picks), named = (actor, name) => [...(actor?.items ?? [])].filter((i) => baseName(i) === name);
  const label = (id) => t(`Pick.Option.${id}`);
  /** Other copies of the same feature: «you must choose a different option each time». */
  const copies = (item) => family(item.actor).filter((i) => i.id !== item.id && baseName(i) === baseName(item) && optionsOf(i)[0]?.id === optionsOf(item)[0]?.id);

  /** What its owner can choose now, and how many. */
  function room(item) {
    const picks = flags(item).picks, actor = item.actor, taken = new Set(copies(item).flatMap((i) => chosenOptions(i) ?? []));
    const inside = picks.within ? new Set(named(actor, picks.within).flatMap((i) => chosenOptions(i) ?? optionsOf(i).map((o) => o.id))) : null;
    const free = picks.options.map((o) => o.id).filter((id) => !taken.has(id) && (!inside || inside.has(id)));
    const n = pickCount(picks, characterLevel(actor)) + Object.entries(picks.bonus ?? {}).reduce((sum, [name, more]) => sum + (named(actor, name).length ? more : 0), 0);
    return { free, n: Math.min(n, free.length) };
  }
  /** Whether there is something left to choose. A creature of the GM has whatever its sheet says. */
  const lacks = (item) => item?.actor?.type === "character" && (chosenOptions(item)?.length ?? 0) < room(item).n;

  /** Leaves only those options on the sheet. The others are read again from the compendium when they are chosen. */
  async function settle(item, ids) {
    await item.update({ [`flags.${ID}.chosen`]: { ...(flags(item).chosen ?? {}), options: ids } });
    const fresh = await shippedItem(item), fx = new Set(optionsOf(item).filter((o) => ids.includes(o.id)).flatMap((o) => o.fx ?? []));
    if (fresh) await updateItemAutomation(item, { ...fresh, name: item.name, img: item.img }, { inPlaceOnly: true });
    const change = [...item.effects].filter((e) => e.transfer && (fx.has(e.id) ? e.disabled : !fresh && !e.disabled && optionsOf(item).some((o) => o.fx?.includes(e.id)))).map((e) => ({ _id: e.id, disabled: !e.disabled }));
    if (change.length) await item.updateEmbeddedDocuments("ActiveEffect", change, { jjkPick: true });
    const { mirror } = flags(item).picks, acts = optionsOf(item).filter((o) => ids.includes(o.id)).map((o) => o.acts?.[0]);
    if (mirror && JSON.stringify(flags(item.actor)[mirror]) !== JSON.stringify(acts)) await item.actor.setFlag(ID, mirror, acts);
    // What depends on it may have an option that is no longer there.
    for (const other of family(item.actor)) if (flags(other).picks.within === baseName(item) && chosenOptions(other)?.some((id) => !ids.includes(id))) await settle(other, chosenOptions(other).filter((id) => ids.includes(id)));
  }

  const WAITING = new Set();
  let line = Promise.resolve();
  /** One window at a time: a new character can gain several of these at once. */
  function ask(item) {
    if (!item?.isOwner || WAITING.has(item.uuid)) return Promise.resolve(null);
    WAITING.add(item.uuid);
    const run = async () => {
      try { return item.actor?.items?.get?.(item.id) ? await choose(item) : null; } catch (err) { reportError("choose options", err); return null; } finally { WAITING.delete(item.uuid); }
    };
    return (line = line.then(run));
  }
  async function choose(item) {
    const { free, n } = room(item), had = (chosenOptions(item) ?? []).filter((id) => free.includes(id)), gm = !!game.user?.isGM;
    if (!n) { ui.notifications.info(t("Pick.None", { name: item.name })); return null; }
    const read = (form) => [...form.querySelectorAll('input[name="option"]')].filter((x) => x.checked).map((x) => x.value);
    const ids = await askInk({ title: item.name, width: 460, action: t("Pick.Take"), cancel: t("Common.Cancel"), read,
      content: inkGroup(t("Pick.Title", { n }), free.map((id, i) => inkCard({ type: n === 1 && !gm ? "radio" : "checkbox", name: "option", value: id, label: label(id), checked: had.includes(id) || (n === 1 && !gm && !had.length && !i) })).join(""), { wide: true, max: gm ? 0 : n }),
      // Only the GM can give more than the text does.
      check: (form) => { const now = read(form).length; return { blocked: !now || (now > n && !gm), text: t(now > n ? "Pick.Over" : now < n ? "Pick.Left" : "Pick.Ready", { n: Math.abs(n - now), max: n }) }; } });
    if (!ids?.length || (ids.length > n && !gm)) { if (lacks(item)) ui.notifications.warn(t("Pick.Waits", { names: `${item.actor.name}: ${item.name}` })); return null; }
    await settle(item, ids);
    return ids;
  }

  onHook("dnd5e.postUseActivity", quiet("choose options", (activity) => { const item = activity?.item?.actor?.items?.get?.(activity.item.id); if (activity?.id && item?.isOwner && flags(item).picks?.activity === activity.id) return ask(item); }), { label: "choose options" });
  Hooks.on("createItem", quiet("choose options", async (item, options, userId) => {
    const actor = item?.actor;
    if (userId !== game.user?.id || actor?.type !== "character" || options?.jjk5eSync) return;
    // The feature itself, or one that gives more options of another.
    for (const one of family(actor)) if ((one.id === item.id || flags(one).picks.bonus?.[baseName(item)]) && lacks(one)) await ask(one);
  }));
  Hooks.on("updateItem", (item, changes, _options, userId) => {
    if (userId !== game.user?.id || item?.type !== "class" || changes?.system?.levels === undefined || item.actor?.type !== "character") return;
    // The actor reads its new level right after this hook.
    setTimeout(quiet("choose options", async () => { for (const one of family(item.actor)) if (lacks(one)) await ask(one); }), 50);
  });
  // Turning on by hand the effect of the only option there is to choose is choosing it.
  Hooks.on("updateActiveEffect", quiet("choose options", (effect, changes, options, userId) => {
    const item = effect?.parent, option = item?.documentName === "Item" && item.actor?.type === "character" && changes?.disabled === false && optionsOf(item).find((o) => o.fx?.includes(effect.id));
    if (userId !== game.user?.id || !option || options?.jjkPick || flags(item).chosen?.options || room(item).n !== 1 || !room(item).free.includes(option.id)) return;
    return settle(item, [option.id]);
  }));
  // Blood Techniques are also chosen on their first use, in a window of their own.
  Hooks.on("updateActor", quiet("choose options", async (actor, changes, _options, userId) => {
    if (userId !== game.user?.id || actor?.type !== "character") return;
    for (const item of family(actor)) {
      const { mirror } = flags(item).picks, known = mirror && changes?.flags?.[ID]?.[mirror];
      if (!known?.length || WAITING.has(item.uuid)) continue;
      const ids = optionsOf(item).filter((o) => known.includes(o.acts[0])).map((o) => o.id);
      if (JSON.stringify([...ids].sort()) !== JSON.stringify([...(flags(item).chosen?.options ?? [])].sort())) await settle(item, ids);
    }
  }));
  /** Characters from before that never chose: the player is asked, and the GM is told. */
  async function waiting() {
    const mine = game.user?.character;
    if (mine) for (const item of family(mine)) if (lacks(item)) await ask(item);
    if (mine || !isActiveGM()) return null;
    const names = engineActors().filter((a) => a.type === "character").map((a) => [a.name, family(a).filter(lacks).map((i) => i.name)]).filter(([, list]) => list.length).map(([name, list]) => `${name} (${list.join(", ")})`);
    if (names.length) ui.notifications.info(t("Pick.Waits", { names: names.join("; ") }));
    return names;
  }
  // After the update of the compendium items, which starts four seconds after loading, and after the trait.
  Hooks.once("ready", () => setTimeout(quiet("choose options", async () => { await d.before?.(); await waiting(); }), 9000));
  return { ask, room, settle, waiting };
}
