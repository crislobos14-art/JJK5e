/**
 * JJK5e — a chat button that works once (3.54), whoever clicks it and however many times: a double click, the player and the GM at the same
 * moment, or the same card after a reload. jjk5e.js calls connectCards once.
 *
 * The active GM decides who comes first and writes it on the message: flags.jjk5e.claimed = { [key]: true }. The claim is free again when the
 * action did not happen (cancelled, no energy).
 */
export const cardKey = (key) => String(key ?? "button").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);

export function connectCards({ MODULE_ID: ID, t, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS }) {
  const flags = (doc) => doc?.flags?.[ID] ?? {}, get = (id) => game.messages?.get?.(id) ?? null, HELD = new Set();
  const done = (message, key) => !!flags(message).claimed?.[cardKey(key)];
  GM_EXTRA.claimCard = async ({ actorUuid, messageId, key: raw, free = false }) => {
    const message = get(messageId), key = cardKey(raw), held = `${messageId}|${key}`;
    if (!message || !actorUuid || (free ? !HELD.has(held) && !done(message, key) : HELD.has(held) || done(message, key))) return false;
    if (free) HELD.delete(held); else HELD.add(held);
    await message.update({ [`flags.${ID}.claimed.${key}`]: !free });
    return true;
  };
  TECH_ACTIONS.add("claimCard");
  /** Runs `fn` for the first one who asks. `fn` says false when nothing happened, and the button is good again. */
  async function once(message, key, actor, fn) {
    const say = () => { ui.notifications?.warn?.(t("Card.Used")); return false; };
    if (!message?.id || !get(message.id)) return fn();
    if (done(message, key)) return say();
    const ask = { actorUuid: actor?.uuid, messageId: message.id, key };
    // Without a GM connected there is nobody to ask: the button works as it always did.
    const ruled = isActiveGM() || !!game.users?.activeGM;
    if (ruled && await viaTech("claimCard", ask) !== true) return say();
    let out = false;
    try { out = await fn(); return out; } finally { if (ruled && !out) await viaTech("claimCard", { ...ask, free: true }); }
  }
  /** A card of damage or of an attack whose use the GM took back. */
  const undone = (id) => {
    const card = id && get(id), from = card && (flags(card).use ? card : card.getOriginatingMessage?.() ?? get(card.flags?.dnd5e?.originatingMessage));
    return !!flags(from ?? card).undone;
  };
  return { once, done, undone };
}
