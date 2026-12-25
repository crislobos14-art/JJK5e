/**
 * JJK5e — undo a whole use (3.52): cursed energy, uses, hit points, effects, summons, areas and the domain that it opened.
 * jjk5e.js calls connectRewind once.
 *
 * The active GM keeps a record of the last uses. A change belongs to a use when something names it: the card the damage came from, the item
 * an effect, a summon or an area came from. So does what the module itself paid or spent for that creature right after the card. What changed at the same time without a name is listed apart and stays as it is unless the GM
 * ticks it. Hit points go back by what the use changed, on top of anything that happened later.
 * Players ask the GM: most of what a use changes belongs to somebody else.
 *
 * On a usage card, flags.jjk5e.use = { actor, item, activity }; undone: true once it was taken back.
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

export const REWIND_KEPT = 12, REWIND_NEAR_MS = 20000, REWIND_AT_ONCE_MS = 3000, REWIND_CHAIN_MS = 1000;
const REWIND_HP = ["value", "temp", "tempmax"];
const hpNum = (n) => Number(n) || 0;

/** What an update changed in the hit points, or null. `before` and `after` are { value, temp, tempmax }. Pure. */
export function hpChange(before, after) {
  const out = Object.fromEntries(REWIND_HP.map((k) => [k, hpNum(after?.[k]) - hpNum(before?.[k])]));
  return REWIND_HP.some((k) => out[k]) ? out : null;
}
/** The hit points once that change is taken back, inside their limits. Pure. */
export function hpUndone(now, change, max) {
  const tempmax = hpNum(now?.tempmax) - hpNum(change?.tempmax), top = Math.max(0, hpNum(max) + tempmax);
  return { value: Math.min(top, Math.max(0, hpNum(now?.value) - hpNum(change?.value))), temp: Math.max(0, hpNum(now?.temp) - hpNum(change?.temp)), tempmax };
}
/** Several changes of one creature by the same use are one line. Pure. */
export const hpSum = (a, b) => Object.fromEntries(REWIND_HP.map((k) => [k, hpNum(a?.[k]) + hpNum(b?.[k])]));
/** Hit points after losing `loss` from those of `hp`: temporary ones go first. Pure. */
export function hpAfterLoss(hp, loss) {
  const n = Math.max(0, hpNum(loss)), temp = Math.min(hpNum(hp?.temp), n);
  return { value: Math.max(0, hpNum(hp?.value) - (n - temp)), temp: hpNum(hp?.temp) - temp, tempmax: hpNum(hp?.tempmax) };
}
/** The newest use that an item started, or null. Records are kept newest first. Pure. */
export const useOfItem = (records, itemUuid) => records.find((r) => itemUuid && r.cards.some((c) => c.item === itemUuid)) ?? null;
/** An activity that another one starts by itself (an attack of a bonus action) belongs to the same use. Pure. */
export const useChained = (records, actorUuid, at) => { const r = records[0]; return r?.actor === actorUuid && at - r.at <= REWIND_CHAIN_MS ? r : null; };
/** Losses of maximum hit points that several uses add up in one effect: its flags. */
const REWIND_LOSSES = ["crushTotal", "soulDamage", "soulLastingDamage"];
const lossSum = (a, b) => Object.fromEntries(REWIND_LOSSES.map((k) => [k, hpNum(a?.[k]) + hpNum(b?.[k])]));
/** What changed in those flags, or null. Pure. */
export function lossChange(before, after) {
  const out = Object.fromEntries(REWIND_LOSSES.map((k) => [k, hpNum(after?.[k]) - hpNum(before?.[k])]));
  return REWIND_LOSSES.some((k) => out[k]) ? out : null;
}
/**
 * Marks and counters of the module on an actor that a use does not own: figures of the table, the turn and the limits (their own undo),
 * domains, refinement and lent energy (above), and notes of what was rolled last.
 */
const REWIND_LEAVES = new Set(["domainState", "domainReactionWindow", "domainReactionClaim", "lastDomainBurnout", "burnoutSpared", "burnoutExhaustion", "burnoutRO", "burnoutRecoveries", "domainSuperiority",
  "refinement", "refinementLog", "refinementTrainingDay", "sessionStats", "ceTemp", "ceNow", "ceLedger", "ceHistory", "ceUndo", "lastCESpendTime", "operations", "turnState", "useLimits", "extraReactions", "receipts", "expansionReceipt",
  "lastRolls", "lastScaling", "lastHitDamage", "lastSlash", "lastShot", "gmQueue", "overTimeDone", "pulseDone", "summonRegistry", "fx", "offered", "vows", "vowState", "career", "workHistory", "money", "calendarNotes", "inspectorBackups",
  "paidTurn", "upkeepTurn", "justUsed", "pushes", "reactionCycle252", "pendingBlackFlash", "centipedeHP", "rewind", "autoDownedRider"]);
const plain = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const alike = (a, b) => a === b || (a ?? null) === (b ?? null) || (typeof a === "object" && typeof b === "object" && !!a && !!b && Array.isArray(a) === Array.isArray(b) &&
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => alike(a[k], b[k])));
/**
 * `now` without what changed from `before` to `after`: what nobody touched since goes back, a number that moved on keeps the difference,
 * and what became something else stays. Undefined means that there was nothing; `start` is what a counter shows before it is first written. Pure.
 */
export function takenBack(before, after, now, start) {
  if (alike(before, after) || alike(now, before)) return now;
  if (alike(now, after)) return before;
  if (plain(now) && plain(after) && (before === undefined || before === null || plain(before))) {
    const out = {};
    for (const k of new Set([...Object.keys(now), ...Object.keys(before ?? {})])) { const v = takenBack(before?.[k], after[k], now[k], start?.[k]); if (v !== undefined) out[k] = v; }
    return Object.keys(out).length || before ? out : undefined;
  }
  const from = before ?? start;
  if (Number.isFinite(now) && Number.isFinite(after) && Number.isFinite(from)) return Math.max(0, now - (after - from));
  return now;
}
/** The use that was going on at that moment, or null when too much time has passed. Pure. */
export const useNearby = (records, at) => { const r = records[0]; return r && at - r.at <= REWIND_NEAR_MS ? r : null; };

export function connectRewind(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, originItem, baseName, spendCE, getDomain, domainOpen, summons, ceEntry, takeBackLoss, kindEffect, reopenDomain, takeBackOpening, clashPeers, syncPool, lendCE, endLentCE } = d;
  const STORE = `${ID}.rewind`, flags = (doc) => doc?.flags?.[ID] ?? {}, quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const hpOf = (actor) => { const hp = actor?._source?.system?.attributes?.hp ?? actor?.system?.attributes?.hp; return hp ? { value: hpNum(hp.value), temp: hpNum(hp.temp), tempmax: hpNum(hp.tempmax) } : null; };

  /* ---- the records, on the active GM's client; a reload of the page keeps them ---- */
  let records = null, undoing = 0, saving = null;
  const list = () => {
    if (!records) { try { records = JSON.parse(globalThis.sessionStorage?.getItem(STORE) ?? "[]").filter((r) => r?.id && r.rows && r.cards && game.messages?.get?.(r.id)); } catch { records = []; } }
    return records;
  };
  const keep = () => {
    if (saving) return;
    saving = setTimeout(() => { saving = null; try { globalThis.sessionStorage?.setItem(STORE, JSON.stringify(list())); } catch { /* full or blocked: they last until the page reloads */ } }, 1000);
  };
  const row = (record, key, data) => { record.rows[key] = { ...record.rows[key], ...data }; keep(); };
  /** Changes with a known item whose card is not in the chat yet: dnd5e begins concentration before it creates the card. */
  const EARLY = [];
  const early = (item, key, data) => { EARLY.push({ item, key, data, at: Date.now() }); if (EARLY.length > 40) EARLY.shift(); };
  /** The same moment as the card of that creature: what the module pays and spends while it resolves the use. */
  const atOnce = (record, actor) => record?.actor === actor?.uuid && Date.now() - record.at <= REWIND_AT_ONCE_MS;
  const drop = (key) => { for (const r of list()) if (r.rows[key]) { delete r.rows[key]; keep(); } };
  const recordOf = (id) => list().find((r) => r.cards.some((c) => c.id === id)) ?? null;
  /** The use a card belongs to: its own, or that of the card it answers to (a damage roll). */
  const recordOfCard = (id) => { const card = id && game.messages?.get?.(id); return recordOf(id) ?? recordOf(card?.getOriginatingMessage?.()?.id) ?? recordOf(card?.flags?.dnd5e?.originatingMessage); };
  const involved = (record, actor) => !!actor && (record.actor === actor.uuid || record.targets.includes(actor.uuid) || !!record.rows[`hp:${actor.uuid}`]);
  const listening = () => !undoing && isActiveGM();

  Hooks.on("dnd5e.preCreateUsageMessage", quiet("undo", (activity, message) => {
    const actor = actorOf(activity);
    if (!actor || !activity.item?.uuid || message?.create === false) return;
    foundry.utils.setProperty(message, `data.flags.${ID}.use`, { actor: actor.uuid, item: activity.item.uuid, activity: activity.id, targets: [...(game.user?.targets ?? [])].map((tk) => tk.actor?.uuid).filter(Boolean).slice(0, 40) });
  }));
  Hooks.on("createChatMessage", quiet("undo", (message) => {
    const use = flags(message).use;
    if (!use || !listening()) return;
    const actor = get(use.actor), item = get(use.item), activity = item?.system?.activities?.get?.(use.activity);
    const card = { id: message.id, item: use.item, activity: use.activity }, chained = useChained(list(), use.actor, Date.now());
    if (chained) { chained.cards.push(card); chained.targets.push(...(use.targets ?? [])); }
    else {
      const name = String(activity?.name ?? "").startsWith(baseName(item) || "\u0000") ? activity.name : [baseName(item) || item?.name, activity?.name].filter(Boolean).join(" · ");
      records = [{ id: message.id, actor: use.actor, cards: [card], targets: use.targets ?? [], name, who: actor?.name ?? "", at: Date.now(), rows: {} }, ...list()].slice(0, REWIND_KEPT);
    }
    remember(chained ?? records[0], [use.actor, ...(use.targets ?? [])]);
    keep();
    for (const x of EARLY.splice(0)) if (x.item === use.item && Date.now() - x.at < 10000 && !(x.data.kind === "fx" && !get(x.data.uuid))) {
      // Until its card arrived, the same item used before, or whatever was going on, had taken it.
      drop(x.key);
      row(chained ?? records[0], x.key, x.data);
    }
  }));

  /* ---- marks and counters, inspiration and exhaustion: the GM looks at them when the card appears, and again when they change ---- */
  const WAS = new Map(), looked = (actor) => ({ flags: foundry.utils.deepClone(flags(actor)), inspiration: actor?.system?.attributes?.inspiration, exhaustion: hpNum(actor?.system?.attributes?.exhaustion), start: counters(actor) });
  /** What each counter of its techniques shows, written or not. */
  function counters(actor) { const api = game.modules.get(ID)?.api?.trackers; try { return Object.fromEntries((api?.trackersFor?.(actor) ?? []).map((x) => [x.id, { value: api.readState(actor, x)?.value }])); } catch { return {}; } }
  function remember(record, uuids) {
    const was = WAS.get(record.id) ?? {};
    for (const uuid of uuids) if (!was[uuid]) { const actor = get(uuid); if (actor) was[uuid] = looked(actor); }
    WAS.set(record.id, was);
    for (const id of WAS.keys()) if (!list().some((r) => r.id === id)) WAS.delete(id);
  }
  Hooks.on("updateActor", quiet("undo", (actor, changes, options) => {
    if (options?.jjkRewind || options?.isRest || !listening()) return;
    const at = changes?.system?.attributes ?? {}, keys = [...new Set(Object.keys(changes?.flags?.[ID] ?? {}).map((k) => k.replace(/^[-=]=/, "")))].filter((k) => !REWIND_LEAVES.has(k));
    if (!keys.length && at.inspiration === undefined && at.exhaustion === undefined) return;
    const record = list().find((r) => Date.now() - r.at <= REWIND_NEAR_MS && WAS.get(r.id)?.[actor.uuid]), was = record && WAS.get(record.id)[actor.uuid];
    if (!was) return;
    // Marks written in the moment of the use are its own; what changes later is listed apart, like hit points.
    const now = looked(actor), sure = Date.now() - record.at <= REWIND_AT_ONCE_MS, key = `${sure ? "state" : "state?"}:${actor.uuid}`, had = record.rows[key] ?? {}, copy = (x) => (x === undefined ? null : x);
    const marks = { ...had.marks };
    for (const k of keys) { const before = marks[k] ? marks[k].before : copy(was.flags[k]), after = copy(now.flags[k]); if (alike(before, after)) delete marks[k]; else marks[k] = { before, after, ...(k === "techTrackers" ? { start: marks[k]?.start ?? was.start } : {}) }; }
    // The exhaustion of Technique Burnout goes away with it.
    const tired = (had.tired ?? 0) + (at.exhaustion !== undefined && !now.flags.burnoutExhaustion ? now.exhaustion - was.exhaustion : 0);
    const inspired = at.inspiration === undefined ? had.inspired ?? false : !now.inspiration && (!!was.inspiration || !!had.inspired);
    row(record, key, { kind: "state", uuid: actor.uuid, on: actor.name, marks, inspired, tired, sure });
    WAS.get(record.id)[actor.uuid] = now;
  }));
  // Marks on an item (a figurine that rests, a sealed spirit): whoever writes them says what was there.
  const LEFT_ON_ITEM = new Set(["rev", "lastScaling", "ceCosts", "automation"]);
  Hooks.on("preUpdateItem", quiet("undo", (item, changes, options) => {
    if (item?.parent?.documentName !== "Actor" || !options || options.jjkRewind || options.isRest || isPool(item)) return;
    const keys = Object.keys(changes?.flags?.[ID] ?? {}).map((k) => k.replace(/^[-=]=/, "")).filter((k) => !LEFT_ON_ITEM.has(k));
    if (keys.length) options.jjkMarks = { ...options.jjkMarks, [item.uuid]: Object.fromEntries(keys.map((k) => [k, foundry.utils.deepClone(flags(item)[k]) ?? null])) };
  }));
  Hooks.on("updateItem", quiet("undo", (item, _changes, options) => {
    const said = options?.jjkMarks?.[item?.uuid], actor = item?.parent;
    if (!said || !listening()) return;
    const record = list().find((r) => r.actor === actor.uuid && Date.now() - r.at <= REWIND_NEAR_MS);
    if (!record) return;
    const sure = Date.now() - record.at <= REWIND_AT_ONCE_MS, key = `${sure ? "state" : "state?"}:${item.uuid}`, marks = { ...record.rows[key]?.marks };
    for (const [k, was] of Object.entries(said)) { const before = marks[k] ? marks[k].before : was, after = foundry.utils.deepClone(flags(item)[k]) ?? null; if (alike(before, after)) delete marks[k]; else marks[k] = { before, after }; }
    row(record, key, { kind: "state", uuid: item.uuid, on: item.name, marks, sure });
  }));
  /** The marks that would change if a row of them is taken back: [[key, value or undefined]]. */
  const marksBack = (r) => { const now = flags(get(r.uuid)), of = (x) => (x === null ? undefined : x); return Object.entries(r.marks ?? {}).map(([k, m]) => [k, takenBack(of(m.before), of(m.after), now[k], m.start), now[k]]).filter(([, back, held]) => !alike(back, held)); };

  /* ---- hit points: the client that changes them says from what and because of which card ---- */
  const CARDS = new Map();
  onHook("dnd5e.preApplyDamage", (actor, _amount, updates, options) => {
    const card = options?.originatingMessage?.id ?? options?.origin?.id;
    if (card && actor?.uuid) CARDS.set(actor.uuid, { card, value: updates?.["system.attributes.hp.value"], at: Date.now() });
  }, { priority: 100, label: "undo" });
  Hooks.on("preUpdateActor", quiet("undo", (actor, changes, options) => {
    const hp = changes?.system?.attributes?.hp;
    if (!hp || !options || options.jjkRewind || options.isRest) return;
    const cause = CARDS.get(actor.uuid), mine = cause && Date.now() - cause.at < 5000 && (hp.value === undefined || cause.value === undefined || Number(hp.value) === Number(cause.value));
    if (cause) CARDS.delete(actor.uuid);
    options.jjkHP = { ...options.jjkHP, [actor.uuid]: { before: hpOf(actor), card: mine ? cause.card : null } };
  }));
  Hooks.on("updateActor", quiet("undo", (actor, _changes, options) => {
    const said = options?.jjkHP?.[actor.uuid];
    if (!said || !listening()) return;
    const change = hpChange(said.before, hpOf(actor)), named = recordOfCard(said.card), record = named ?? useNearby(list(), Date.now());
    if (!change || !record) return;
    // What its user loses at that very moment without a card is the price that the module took.
    // Losing maximum hit points because of an effect of this use lowers the current ones without a card.
    const drained = !named && Object.values(record.rows).some((x) => x.lowers && x.sure && x.actor === actor.uuid && Date.now() - x.at < REWIND_AT_ONCE_MS), sure = !!named || drained || (!said.card && atOnce(record, actor)), key = `${sure ? "hp" : "hp?"}:${actor.uuid}`;
    row(record, key, { kind: "hp", uuid: actor.uuid, on: actor.name, change: hpSum(record.rows[key]?.change, change), hits: [...(record.rows[key]?.hits ?? []), { at: Date.now(), change }].slice(-12), sure });
  }));
  // When each creature rolled, by this client's clock: what a use did because of a roll came after it.
  const ROLLED = new Map();
  Hooks.on("updateActor", (actor, changes, options) => {
    if (options?.jjkRewind || !game.user?.isGM) return;
    for (const type of Object.keys(changes?.flags?.[ID]?.lastRolls ?? {})) ROLLED.set(`${actor.uuid}:${type}`, Date.now());
  });

  /* ---- effects ---- */
  /** The item an effect came from; an effect that depends on concentration came from the item that asked for it. */
  const sourceItem = (effect) => {
    const own = originItem(effect) ?? get(flags(effect).cause);
    if (own) return own;
    const origin = get(effect.origin), from = origin?.documentName === "ActiveEffect" ? origin : null;
    if (from?.parent?.documentName === "Item") return from.parent;
    return get((from ?? effect)?.flags?.dnd5e?.item?.uuid) ?? (from ? originItem(from) : null);
  };
  const DOWN = ["dead", "unconscious", "defeated", "incapacitated", "prone"];
  /** What a use added to a loss that several uses share; the rest of that loss stays. */
  const isLoss = (effect) => REWIND_LOSSES.some((k) => hpNum(flags(effect)[k]) > 0);
  function lost(effect, before) {
    const actor = effect.parent, change = lossChange(before, flags(effect)), named = useOfItem(list(), get(flags(effect).cause)?.uuid);
    const record = named ?? useNearby(list(), Date.now()), key = `loss:${effect.uuid}`;
    if (!change || !record || (!named && !involved(record, actor))) return;
    row(record, key, { kind: "loss", uuid: effect.uuid, actor: actor.uuid, on: actor.name, name: effect.name.replace(/\s*\([^()]*\)$/, ""), change: lossSum(record.rows[key]?.change, change), at: Date.now(), lowers: true, sure: !!named || !!record.rows[key]?.sure });
  }
  Hooks.on("preUpdateActiveEffect", quiet("undo", (effect, _changes, options) => {
    if (effect?.parent?.documentName !== "Actor" || !isLoss(effect) || !options || options.jjkRewind || options.isRest) return;
    options.jjkLoss = { ...options.jjkLoss, [effect.uuid]: Object.fromEntries(REWIND_LOSSES.map((k) => [k, hpNum(flags(effect)[k])])) };
  }));
  Hooks.on("updateActiveEffect", quiet("undo", (effect, _changes, options) => { const before = options?.jjkLoss?.[effect?.uuid]; if (before && listening()) lost(effect, before); }));
  Hooks.on("createActiveEffect", quiet("undo", (effect) => {
    const actor = effect?.parent;
    if (!listening() || actor?.documentName !== "Actor") return;
    if (isLoss(effect)) return lost(effect, null);
    const item = sourceItem(effect), known = useOfItem(list(), item?.uuid), named = known && !(list()[0] !== known && Date.now() - known.at > REWIND_NEAR_MS) ? known : null, near = named ?? useNearby(list(), Date.now());
    const data = { kind: "fx", uuid: effect.uuid, actor: actor.uuid, on: actor.name, name: effect.name, at: Date.now(), lowers: [...(effect.changes ?? []), ...(effect.system?.changes ?? [])].some((c) => /attributes\.hp\./.test(c?.key)) };
    if (item && (!known || Date.now() - known.at > 500)) early(item.uuid, `fx:${effect.uuid}`, { ...data, sure: true });
    if (!near || (!named && (item ? item.actor?.uuid !== near.actor : !involved(near, actor)))) return;
    // Falling to 0 hit points brings conditions that name nobody.
    const fell = !named && Number(actor.system?.attributes?.hp?.value) <= 0 && near.rows[`hp:${actor.uuid}`]?.change?.value < 0 && [...(effect.statuses ?? [])].some((s) => DOWN.includes(s));
    const domain = flags(effect).domainOpen || flags(effect).kind === "domain" ? getDomain(actor)?.openingId ?? true : null;
    row(near, `fx:${effect.uuid}`, { ...data, sure: !!named || fell, ...(domain ? { kind: "domain", opening: domain } : {}) });
  }));
  /* ---- a domain that a use closed: it opens again as it was ---- */
  let ending = null;
  Hooks.on("jjk5e.domainEndsBy", (actor, item) => { ending = { actor: actor?.uuid, item: item?.uuid, at: Date.now() }; });
  function shut(actor, effect) {
    const state = getDomain(actor), key = `shut:${effect.uuid}`, had = `fx:${effect.uuid}`, opener = list().find((r) => r.rows[had]);
    const by = ending?.actor === actor.uuid && Date.now() - ending.at < 10000 ? ending.item : null, named = useOfItem(list(), by), near = named ?? useNearby(list(), Date.now());
    ending = null;
    // Opened and closed by the same use, it leaves nothing to give back.
    // The opening of a stronger domain ends this one without aiming at its caster.
    const beaten = [state?.clash?.with ?? []].flat().includes(near?.actor);
    if (!state?.open || state.openingId !== effect.uuid || !near || near === opener || (!named && !beaten && !involved(near, actor))) return;
    row(near, key, { kind: "shut", uuid: effect.uuid, actor: actor.uuid, on: actor.name, name: effect.name, data: effect.toObject(), state: foundry.utils.deepClone(state), burnt: !!kindEffect(actor, "burnout"), lent: {},
      peers: clashPeers(state), opener: opener ? { id: opener.id, row: opener.rows[had] } : null, at: Date.now(), sure: !!named });
  }
  // The energy that the domain lent ends with it.
  Hooks.on("jjk5e.ceLentEnds", quiet("undo", (actor, key, lent) => {
    if (!listening()) return;
    drop(`lent:${actor.uuid}:${key}`);
    const mine = list().flatMap((r) => Object.values(r.rows)).find((x) => x.kind === "shut" && x.actor === actor.uuid && Date.now() - x.at < REWIND_NEAR_MS);
    if (mine) { mine.lent = { ...mine.lent, [key]: lent }; keep(); }
  }));
  Hooks.on("jjk5e.ceLent", quiet("undo", (actor, key, n, cause) => {
    const named = listening() ? useOfItem(list(), cause) : null;
    if (named) row(named, `lent:${actor.uuid}:${key}`, { kind: "lent", uuid: actor.uuid, on: actor.name, held: key, n, sure: true });
  }));
  Hooks.on("jjk5e.burnoutSpared", quiet("undo", (actor, item, opening) => {
    const named = listening() ? useOfItem(list(), item?.uuid) : null;
    if (named) row(named, `spared:${actor.uuid}`, { kind: "spared", uuid: actor.uuid, on: actor.name, opening, sure: true });
  }));
  Hooks.on("deleteActiveEffect", quiet("undo", (effect, options) => {
    const actor = effect?.parent;
    if (!listening() || actor?.documentName !== "Actor" || options?.isRest) return;
    if (flags(effect).domainOpen || flags(effect).kind === "domain") shut(actor, effect);
    if (list().some((r) => r.rows[`fx:${effect.uuid}`])) return drop(`fx:${effect.uuid}`);
    const near = useNearby(list(), Date.now());
    if (!near || !involved(near, actor) || flags(effect).domainOpen || flags(effect).kind === "domain" || flags(effect).standing) return;
    row(near, `gone:${effect.uuid}`, { kind: "gone", uuid: actor.uuid, on: actor.name, name: effect.name, data: effect.toObject(), sure: false });
  }));

  /* ---- summons and areas ---- */
  Hooks.on("createToken", quiet("undo", (token) => {
    if (!listening()) return;
    // A clone names only its creator.
    const f = flags(token), summon = f.summon, maker = f.cloneOrigin ?? f.shadowClone?.origin ?? f.loveHand?.origin ?? f.summonedBy;
    const record = useOfItem(list(), summon?.itemUuid ?? get(token.flags?.dnd5e?.summon?.origin)?.uuid) ?? (maker ? list().find((x) => x.actor === maker && Date.now() - x.at <= REWIND_NEAR_MS) : null);
    if (record) row(record, `tk:${token.uuid}`, { kind: "token", uuid: token.uuid, name: token.name, sure: true, ...(summon?.id ? { by: summon.summonerUuid, summon: summon.id } : {}) });
  }));
  Hooks.on("deleteToken", (token) => { if (listening()) drop(`tk:${token.uuid}`); });
  for (const type of ["Region", "MeasuredTemplate"]) {
    Hooks.on(`create${type}`, quiet("undo", (area) => {
      const dnd = area.flags?.dnd5e ?? {}, from = listening() && [dnd.item, dnd.origin, dnd.activity].map((x) => get(typeof x === "string" ? x : x?.uuid)).find(Boolean), record = from && useOfItem(list(), (from.item ?? from).uuid);
      if (record) row(record, `area:${area.uuid}`, { kind: "area", uuid: area.uuid, name: area.name || record.name, sure: true });
    }));
    Hooks.on(`delete${type}`, (area) => { if (listening()) drop(`area:${area.uuid}`); });
  }

  /* ---- cursed energy, and uses that the module spends or gives back outside the card ---- */
  const isPool = (item) => !!flags(item).cePool, spentOf = (item) => { const n = hpNum(item?.system?.uses?.spent) + (isPool(item) ? hpNum(flags(item).fractionalSpent) : 0); return Math.round(n * 1000) / 1000; };
  Hooks.on("preUpdateItem", quiet("undo", (item, changes, options) => {
    if (item?.parent?.documentName !== "Actor" || changes?.system?.uses?.spent === undefined || !options || options.jjkRewind || options.isRest) return;
    options.jjkSpent = { ...options.jjkSpent, [item.uuid]: spentOf(item) };
  }));
  Hooks.on("updateItem", quiet("undo", (item, changes, options) => {
    const before = options?.jjkSpent?.[item?.uuid], actor = item?.parent;
    if (before === undefined || !listening()) return;
    const amount = Math.round((spentOf(item) - before) * 1000) / 1000, near = list().find((r) => r.actor === actor.uuid && Date.now() - r.at <= REWIND_NEAR_MS), paid = changes?.flags?.[ID]?.ceUndo;
    if (!near || !amount) return;
    const label = String(paid?.label ?? ""), sure = atOnce(near, actor) || (!!label && near.cards.some((c) => label.startsWith(get(c.item)?.name ?? "\u0000")));
    if (!isPool(item)) return row(near, `use:${item.uuid}`, { kind: "use", uuid: item.uuid, name: item.name, amount: hpNum(near.rows[`use:${item.uuid}`]?.amount) + amount, sure });
    // Paid and given back by the same use is one line.
    const key = `ce:${actor.uuid}`, had = near.rows[key];
    row(near, key, { kind: "ce", uuid: actor.uuid, on: actor.name, ids: [...(had?.ids ?? []), ...(paid?.id ? [paid.id] : [])], amount: Math.round((hpNum(had?.amount) + amount) * 1000) / 1000, name: had?.name ?? paid?.label ?? near.name, sure: sure || !!had?.sure });
  }));

  /* ---- the window ---- */
  const signed = (n) => `${n > 0 ? "+" : "−"}${Math.abs(n)}`;
  /** What a card consumed: the items whose uses it spent, and hit points paid as a cost. */
  const spentOn = (actor, deltas) => [...Object.keys(deltas.item ?? {}).map((id) => actor?.items?.get?.(id)?.name), ...(deltas.actor ?? []).map(({ keyPath, delta }) => (keyPath === "system.attributes.hp.value" ? t("Rewind.Paid", { n: signed(-delta) }) : `${keyPath.split(".").slice(-2).join(" ")} ${signed(-delta)}`))].filter(Boolean).join(", ");
  /** One line per change that can still be taken back: { key, sure, label, note }. */
  function lines(record) {
    const out = [], actor = get(record.actor), many = (deltas) => Object.keys(deltas?.item ?? {}).length + (deltas?.actor?.length ?? 0) + (deltas?.created?.length ?? 0) + (deltas?.deleted?.length ?? 0);
    for (const { id } of record.cards) {
      const message = game.messages?.get?.(id), receipt = ceEntry(actor, flags(message).ceReceipt), deltas = message?.system?.deltas;
      if (receipt?.cost > 0 && receipt.state === "committed") out.push({ key: `receipt:${id}`, sure: true, label: `+${receipt.cost} ${t("CE.Short")}`, note: record.who });
      if (many(deltas)) out.push({ key: `uses:${id}`, sure: true, label: t("Rewind.Uses"), note: spentOn(actor, deltas) });
    }
    for (const [key, r] of Object.entries(record.rows)) {
      if (r.kind === "hp") {
        const target = get(r.uuid), now = hpOf(target);
        if (!now) continue;
        // A lowered maximum of this same use comes back first.
        const lowered = Object.values(record.rows).some((x) => x.lowers && x.actor === r.uuid && get(x.uuid));
        const back = hpUndone(now, r.change, lowered ? Infinity : target.system.attributes.hp.max), change = hpChange(now, back);
        if (change) out.push({ key, sure: r.sure, label: r.on, note: REWIND_HP.filter((k) => change[k]).map((k) => t(`Rewind.HP.${k}`, { n: signed(change[k]), from: now[k], to: back[k] })).join(" · ") });
      } else if (r.kind === "domain") {
        const state = getDomain(get(r.actor));
        if (get(r.uuid) && state?.open) out.push({ key, sure: r.sure || record.cards.some((c) => c.item === state.domainItemUuid), label: t("Rewind.Domain", { name: r.name }), note: r.on });
      } else if (r.kind === "shut") {
        const caster = get(r.actor);
        if (caster && !getDomain(caster)?.open && !get(r.uuid)) out.push({ key, sure: r.sure, label: t("Rewind.Reopen", { name: r.name }), note: r.on });
      } else if (r.kind === "lent") {
        if (flags(get(r.uuid)).ceTemp?.[r.held]) out.push({ key, sure: r.sure, label: t("Rewind.Lent", { n: signed(-r.n) }), note: r.on });
      } else if (r.kind === "spared") {
        if (getDomain(get(r.uuid))?.open && flags(get(r.uuid)).burnoutSpared === r.opening) out.push({ key, sure: r.sure, label: t("Rewind.Spared"), note: r.on });
      } else if (r.kind === "loss") {
        const n = r.change.crushTotal + r.change.soulDamage;
        if (get(r.uuid) && (n || r.change.soulLastingDamage)) out.push({ key, sure: r.sure, label: t("Rewind.Loss", { n: signed(n), name: r.name }), note: r.on });
      } else if (r.kind === "state") {
        const holder = get(r.uuid), what = holder && [marksBack(r).length && t("Rewind.Marks"), r.inspired && !holder.system.attributes?.inspiration && t("Rewind.Inspiration"), r.tired && t("Rewind.Exhaustion", { n: signed(-r.tired) })].filter(Boolean);
        if (what?.length) out.push({ key, sure: r.sure, label: what.join(" · "), note: r.on });
      } else if (r.kind === "use") {
        if (r.amount && get(r.uuid)) out.push({ key, sure: r.sure, label: t("Rewind.Uses"), note: `${r.name} ${signed(-r.amount)}` });
      } else if (r.kind === "ce") r.amount && out.push({ key, sure: r.sure, label: `${signed(r.amount)} ${t("CE.Short")}`, note: r.name });
      else if (r.kind === "gone") out.push({ key, sure: r.sure, label: t("Rewind.Gone", { name: r.name }), note: r.on });
      else if (get(r.uuid)) out.push({ key, sure: r.sure, label: t(`Rewind.${{ fx: "Effect", token: "Summon", area: "Area" }[r.kind]}`, { name: r.name }), note: r.on ?? "" });
    }
    return out;
  }
  /** Everything that names the use, with the action, the reaction and the limits of its operation (jjk5e-limit-wiring.mjs). */
  async function apply(record, keys) {
    const options = { jjkRewind: true, midiUndo: true }, actor = get(record.actor), did = lines(record).filter((l) => keys.includes(l.key));
    const picked = keys.map((key) => [key, record.rows[key]]).filter(([, r]) => r), of = (...kinds) => picked.map(([, r]) => r).filter((r) => kinds.includes(r.kind));
    const jobs = [];
    undoing++;
    try {
      // The action, the reaction, the limits and the counters come back with the change of energy (jjk5e-limit-wiring.mjs).
      for (const r of of("ce")) if (await spendCE(get(r.uuid), -r.amount, t("Tools.UndoLabel", { label: r.name }))) for (const id of r.ids) Hooks.callAll("jjk5e.ceUndone", get(r.uuid), id, jobs);
      for (const r of of("use")) { const item = get(r.uuid); if (item) await item.update({ "system.uses.spent": Math.max(0, hpNum(item.system?.uses?.spent) - r.amount) }, options); }
      for (const { id, item, activity } of record.cards) {
        const message = game.messages?.get?.(id), entry = keys.includes(`receipt:${id}`) ? ceEntry(actor, flags(message).ceReceipt) : null, from = get(item)?.system?.activities?.get?.(activity);
        if (entry?.cost > 0) await spendCE(actor, -entry.cost, t("Tools.UndoLabel", { label: record.name }));
        if (actor) Hooks.callAll("jjk5e.ceUndone", actor, `card:${id}`, jobs);
        if (keys.includes(`uses:${id}`) && message?.system?.deltas && from?.refund) { await from.refund(message.system.deltas); await message.update({ "system.deltas": null }); }
      }
      for (const r of of("domain")) {
        const caster = get(r.actor), state = getDomain(caster);
        if (!state?.open || !domainOpen(caster) || (r.opening !== true && state.openingId !== r.opening)) continue;
        // It never opened: closing it leaves no Technique Burnout, and nobody has beaten it.
        await takeBackOpening(caster, state.openingId);
      }
      for (const r of of("shut")) {
        const caster = get(r.actor);
        // The burnout that its closing brought goes first: it would end the domain's own technique.
        if (!r.burnt) await kindEffect(caster, "burnout")?.delete(options);
        if (!await reopenDomain(caster, r.state, r.data, r.peers)) continue;
        if (Object.keys(r.lent).length) await lendCE(caster, r.lent);
        const opener = r.opener && list().find((x) => x.id === r.opener.id);
        if (opener) opener.rows[`fx:${r.uuid}`] = r.opener.row;
      }
      for (const r of of("lent")) await endLentCE(get(r.uuid), r.held);
      for (const r of of("spared")) if (flags(get(r.uuid)).burnoutSpared === r.opening) await get(r.uuid).unsetFlag(ID, "burnoutSpared");
      for (const r of of("loss")) if (get(r.uuid)) await takeBackLoss(get(r.actor), r.change);
      for (const r of of("token")) { const by = get(r.by), ended = by && await summons.dismiss(by, r.summon); if (!ended) await get(r.uuid)?.delete?.(options); }
      for (const r of of("area", "fx")) await get(r.uuid)?.delete?.(options);
      for (const r of of("hp")) {
        const target = get(r.uuid), now = hpOf(target);
        if (!now) continue;
        const back = hpUndone(now, r.change, target.system.attributes.hp.max);
        await target.update({ "system.attributes.hp.value": back.value, "system.attributes.hp.temp": back.temp, ...(r.change.tempmax ? { "system.attributes.hp.tempmax": back.tempmax } : {}) }, options);
        // A repeated roll had taken it from another use: it is that use's again.
        const owed = r.from && list().find((x) => x.id === r.from.id);
        if (owed) owed.rows[r.from.key] = { kind: "hp", uuid: r.uuid, on: r.on, sure: true, ...owed.rows[r.from.key], change: hpSum(owed.rows[r.from.key]?.change, r.from.change), hits: [...(owed.rows[r.from.key]?.hits ?? []), { at: Date.now(), change: r.from.change }] };
      }
      // Counters that the undo of the energy gave back already are not taken twice.
      await Promise.all(jobs);
      for (const r of of("state")) {
        const holder = get(r.uuid);
        if (!holder) continue;
        const at = holder.system.attributes ?? {}, changes = {};
        if (r.inspired && !at.inspiration) changes["system.attributes.inspiration"] = true;
        if (r.tired) changes["system.attributes.exhaustion"] = Math.max(0, hpNum(at.exhaustion) - r.tired);
        if (Object.keys(changes).length) await holder.update(changes, options);
        // Setting a flag joins objects: what has to go is taken off first.
        const back = marksBack(r);
        for (const [k, value, held] of back) { if (held !== undefined) await holder.unsetFlag(ID, k); if (value !== undefined) await holder.setFlag(ID, k, value); }
        if (back.length && holder.documentName === "Actor") await syncPool(holder);
      }
      for (const r of of("gone")) {
        await get(r.uuid)?.createEmbeddedDocuments?.("ActiveEffect", [r.data], { ...options, keepId: true });
        const owed = r.from && list().find((x) => x.id === r.from.id);
        if (owed) owed.rows[r.from.key] = r.from.row;
      }
      records = list().filter((r) => r.id !== record.id);
      keep();
      for (const { id } of record.cards) await game.messages?.get?.(id)?.update({ [`flags.${ID}.undone`]: true });
    } finally { undoing--; }
    await chat(actor, `<p><i class="fas fa-rotate-left" inert></i> <strong>${esc(t("Rewind.Done", { name: record.name }))}</strong></p><ul>${did.map((l) => `<li>${esc([l.label, l.note].filter(Boolean).join(": "))}</li>`).join("")}</ul>`);
    return true;
  }
  /** GM: what the use changed, with what names it ticked. */
  async function open(id) {
    const record = recordOf(id);
    if (!record) { ui.notifications.warn(t("Rewind.None")); return false; }
    const rows = lines(record), group = (sure, title) => { const mine = rows.filter((l) => l.sure === sure); return mine.length ? inkGroup(title, mine.map((l) => inkCard({ name: "undo", value: l.key, label: l.label, note: l.note, checked: sure })).join("")) : ""; };
    const keys = await askInk({ title: t("Rewind.Title", { name: record.name.split(" · ")[0] }), width: 520, action: t("Tools.UndoShort"), icon: "fas fa-rotate-left", cancel: t("Common.Cancel"),
      content: `${group(true, t("Rewind.Sure", { name: record.who }))}${group(false, t("Rewind.Unsure"))}${rows.length ? "" : `<p>${esc(t("Rewind.Empty"))}</p>`}<p class="hint">${esc(t("Rewind.Hint"))}</p>`,
      check: rows.length ? (form) => { const n = form.querySelectorAll('input[name="undo"]:checked').length; return { text: n ? t("Rewind.Count", { n }) : t("Rewind.Pick"), blocked: !n }; } : null,
      read: (form) => [...form.querySelectorAll('input[name="undo"]:checked')].map((i) => i.value) });
    return keys && recordOf(id) ? apply(record, keys) : false;
  }

  /* ---- a roll that is repeated: what its first result did goes back, and whoever repeated it can undo that ---- */
  const hpKey = (record, uuid) => ["hp", "hp?"].map((k) => `${k}:${uuid}`).find((key) => record.rows[key]);
  const rolledAt = (uuid, type, at) => ROLLED.get(`${uuid}:${type}`) ?? at;
  /** The use a roll belongs to: the attack or the damage of that activity, or the newest save that aimed at whoever rolled. */
  function useOfRoll(roll, uuid) {
    const at = rolledAt(uuid, roll.type, roll.at), before = list().filter((r) => r.at <= at + 500);
    if (roll.type !== "save") return before.find((r) => r.actor === uuid && r.cards.some((c) => c.activity === roll.activity)) ?? null;
    return before.find((r) => at - r.at < 180000 && involved(r, get(uuid)) && r.cards.some((c) => get(c.item)?.system?.activities?.get?.(c.activity)?.type === "save")) ?? null;
  }
  /** What a use took from a creature after that roll. */
  const dealtTo = (record, uuid, at) => (record.rows[hpKey(record, uuid)]?.hits ?? []).filter((h) => h.at >= at).reduce((n, h) => n - h.change.value - h.change.temp, 0);
  const hurtBy = (record, at) => [...new Set(Object.values(record.rows).filter((r) => r.kind === "hp" && dealtTo(record, r.uuid, at) > 0).map((r) => r.uuid))];
  /**
   * What a use did to a creature after that roll goes back; then the creature loses `loss`. `keep(name)` says which effects stay.
   * `by` is the item that repeated the roll: undoing its use puts everything back. Returns { hp, effects: [names] }.
   */
  async function settle(record, uuid, at, { loss = 0, keep: stays = () => false, by = null } = {}) {
    const options = { jjkRewind: true, midiUndo: true }, target = get(uuid), found = by && useOfItem(list(), by), mine = found && found !== record ? found : null, out = { hp: 0, effects: [] };
    if (!target) return out;
    undoing++;
    try {
      for (const [key, r] of Object.entries(record.rows)) {
        const effect = r.kind === "fx" && r.sure && r.actor === uuid && r.at >= at && !stays(r.name) ? get(r.uuid) : null;
        if (!effect) continue;
        const data = effect.toObject();
        await effect.delete(options);
        delete record.rows[key];
        if (mine) mine.rows[`gone:${r.uuid}`] = { kind: "gone", uuid, on: r.on, name: r.name, data, sure: true, from: { id: record.id, key, row: r } };
        out.effects.push(r.name);
      }
      const key = hpKey(record, uuid), had = record.rows[key], late = (had?.hits ?? []).filter((h) => h.at >= at);
      if (late.length) {
        const was = hpOf(target), sum = late.map((h) => h.change).reduce(hpSum), back = hpUndone(was, sum, target.system.attributes.hp.max), after = hpAfterLoss(back, loss), change = hpChange(was, after), kept = hpChange(back, after), gone = hpChange(kept, sum);
        if (change) {
          await target.update({ "system.attributes.hp.value": after.value, "system.attributes.hp.temp": after.temp }, options);
          record.rows[key] = { ...had, change: hpSum(had.change, hpChange(sum, kept)), hits: [...had.hits.filter((h) => h.at < at), ...(kept ? [{ at: Date.now(), change: kept }] : [])] };
          if (mine) mine.rows[`hp:${uuid}`] = { kind: "hp", uuid, on: target.name, change: hpSum(mine.rows[`hp:${uuid}`]?.change, change), sure: true, from: { id: record.id, key, change: hpSum(mine.rows[`hp:${uuid}`]?.from?.change, gone) } };
          out.hp = change.value + change.temp;
        }
      }
    } finally { undoing--; }
    keep();
    return out;
  }

  /* ---- who may ask, and from where ---- */
  const RECENT = 30 * 60000;
  const undoable = (message) => !!flags(message).use && !flags(message).undone && Date.now() - Number(message.timestamp ?? Date.now()) < RECENT;
  const mayAsk = (message) => undoable(message) && (game.user.isGM || !!get(flags(message).use.actor)?.isOwner);
  async function ask(id) {
    const message = game.messages?.get?.(id);
    if (!message || !mayAsk(message)) { ui.notifications.warn(t("Rewind.None")); return false; }
    if (isActiveGM()) return open(id);
    const sent = await viaTech("askRewind", { actorUuid: flags(message).use.actor, messageId: id });
    if (sent) ui.notifications.info(t("Rewind.Asked"));
    return !!sent;
  }
  TECH_ACTIONS.add("askRewind");
  GM_EXTRA.askRewind = async ({ actorUuid, messageId, userId }) => {
    const record = recordOf(messageId);
    if (!record || record.actor !== actorUuid) return false;
    await chat(get(actorUuid), `<p>${esc(t("Rewind.Request", { user: game.users?.get?.(userId)?.name ?? record.who, name: record.name }))}</p><button type="button" data-jjk5e-rewind="${esc(messageId)}"><i class="fas fa-rotate-left" inert></i> ${esc(t("Rewind.Review"))}</button>`, { whisper: [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id) });
    return true;
  };
  const go = (id) => ask(id).catch((err) => reportError("undo", err));
  Hooks.on("getChatMessageContextOptions", quiet("undo", (_app, options) => {
    const message = (li) => game.messages?.get?.((li?.dataset ?? li?.[0]?.dataset)?.messageId);
    options.push({ label: t("Rewind.Menu"), icon: "fa-solid fa-rotate-left", visible: (li) => { const m = message(li); return !!m && mayAsk(m); }, onClick: (_event, li) => go(message(li)?.id) });
  }));
  Hooks.on("renderChatMessageHTML", quiet("undo", (message, html) => {
    if (flags(message).undone) html?.classList?.add?.("jjk-undone");
    for (const b of html?.querySelectorAll?.("[data-jjk5e-rewind]") ?? []) b.addEventListener("click", (event) => { event.preventDefault(); go(b.dataset.jjk5eRewind); });
    const place = mayAsk(message) && html?.querySelector?.(".message-metadata");
    if (!place || place.querySelector(".jjk-rewind")) return;
    const b = document.createElement("button");
    b.type = "button"; b.className = "unbutton jjk-rewind"; b.dataset.tooltip = t("Rewind.Menu"); b.setAttribute("aria-label", t("Rewind.Menu"));
    b.innerHTML = '<i class="fas fa-rotate-left" inert></i>';
    b.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); go(message.id); });
    place.prepend(b);
  }));
  /** The newest use of an actor that can be undone, for its undo menu. */
  const lastOf = (actor) => { const r = isActiveGM() ? list().find((x) => x.actor === actor?.uuid) : null; return r ? { id: r.id, name: r.name } : null; };
  return { useOfRoll, rolledAt, dealtTo, hurtBy, settle, cards: (record) => record.cards, ask, lastOf, lines: (id) => { const r = recordOf(id); return r ? lines(r) : null; }, apply: (id, keys) => { const r = recordOf(id); return r ? apply(r, keys) : false; } };
}
