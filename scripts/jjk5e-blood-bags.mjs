/**
 * JJK5e — each Blood Bag on its own (3.34). V.6, Blood Manipulation and Rot: during a long rest, $100 and hit points up to the
 * proficiency bonus fill one bag; you keep as many as your Constitution modifier; out of the fridge a bag lasts five days.
 * Blood Production adds 10 hit points of blood that are not a bag and do not expire.
 *
 * flags.jjk5e.bloodBags.<id> = { hp, at, warm, since, fridge, made }
 *   at      world time when it was filled; null when nobody knows (blood counted before 3.34)
 *   warm    seconds already spent out of the fridge; since: world time from which it is warming, null in the fridge or unknown
 * The old counter (techTrackers.bags.value) stays as the total of the bags, so older tables and macros keep working.
 */
export const BAG_LIFE = 5 * 86400;
const bloodHP = (n) => Math.max(0, Math.floor(Number(n) || 0));
export const warmth = (bag, now) => bloodHP(bag.warm) + (Number.isFinite(bag.since) && !bag.fridge ? Math.max(0, now - bag.since) : 0);
/** Seconds left out of the fridge; null when the bag cannot expire or its date is unknown. */
export const bagLeft = (bag, now) => (bag.made === "production" || !Number.isFinite(bag.at) ? null : Math.max(0, BAG_LIFE - warmth(bag, now)));
export const bagSpoiled = (bag, now) => bagLeft(bag, now) === 0;
export const bagsTotal = (bags, only) => Object.values(bags).filter((b) => !only || only(b)).reduce((n, b) => n + bloodHP(b.hp), 0);
export const isBag = (bag) => bag.made !== "production";

/** Blood is taken from what is lost first: production, then the bag nearest to its end, then the undated one. */
export function drainBags(bags, hp, now) {
  const rank = ([, b]) => (isBag(b) ? bagLeft(b, now) ?? Infinity : -1), out = { ...bags };
  let need = bloodHP(hp);
  for (const [id, bag] of Object.entries(bags).sort((a, b) => rank(a) - rank(b))) {
    if (!need) break;
    const take = Math.min(need, bloodHP(bag.hp));
    need -= take;
    if (take < bloodHP(bag.hp)) out[id] = { ...bag, hp: bloodHP(bag.hp) - take }; else delete out[id];
  }
  return need ? null : out;
}
/** The bags as they are: spoiled ones out, and the old counter obeyed when somebody changed it by hand. */
export function readBags(stored, total, now) {
  let bags = Object.fromEntries(Object.entries(stored ?? {}).filter(([, b]) => b && bloodHP(b.hp) > 0));
  const spoiled = Object.entries(bags).filter(([, b]) => bagSpoiled(b, now)).map(([id, b]) => ({ id, ...b })), counted = total === undefined || total === null ? null : bloodHP(total), sum = bagsTotal(bags, isBag);
  if (counted !== null && counted < sum) bags = { ...Object.fromEntries(Object.entries(bags).filter(([, b]) => !isBag(b))), ...drainBags(Object.fromEntries(Object.entries(bags).filter(([, b]) => isBag(b))), sum - counted, now) };
  if (counted !== null && counted > sum) bags = { ...bags, old: { ...(bags.old ?? { at: null, warm: 0, since: null, fridge: false, made: "old" }), hp: bloodHP(bags.old?.hp) + counted - sum } };
  for (const { id } of spoiled) delete bags[id];
  return { bags, spoiled };
}
/** One more bag. `room`: how many bags the Constitution modifier allows. */
export function fillBag(bags, id, hp, { room, most, now }) {
  const amount = Math.min(bloodHP(hp), bloodHP(most));
  return !amount || Object.values(bags).filter(isBag).length >= room ? null : { ...bags, [id]: { hp: amount, at: now, warm: 0, since: now, fridge: false, made: "rest" } };
}
/** In or out of the fridge: the time out of it stops and goes on. An undated bag starts to count when the GM says so. */
export function chillBag(bag, fridge, now) {
  return { ...bag, warm: warmth(bag, now), fridge, since: fridge || !Number.isFinite(bag.at) ? null : now };
}
export const dateBag = (bag, now) => ({ ...bag, at: now, warm: 0, since: bag.fridge ? null : now });

/** $100 out of a purse where the gold piece is $100. Null when it does not reach. */
export function hundredDollars({ pp = 0, gp = 0, ep = 0, sp = 0, cp = 0 } = {}) {
  if (bloodHP(gp) >= 1) return { gp: bloodHP(gp) - 1 };
  if (bloodHP(pp) >= 1) return { pp: bloodHP(pp) - 1, gp: 9 };
  const small = bloodHP(ep) * 50 + bloodHP(sp) * 10 + bloodHP(cp);
  if (small < 100) return null;
  const left = small - 100;
  return { ep: 0, sp: Math.floor(left / 10), cp: left % 10 };
}

export function connectBloodBags(d) {
  const { MODULE_ID: ID, t, chat, onHook, reportError, isActiveGM, hasFeatureNamed, privateTo, priceOf } = d;
  const now = () => Number(game.time?.worldTime) || 0;
  const TECHNIQUES = ["Blood Manipulation", "Rot"], PRODUCTION = ["lvRnwmx0gSDEZnIc", "NkpGTrgGejeOvWax"];
  const keeps = (actor) => hasFeatureNamed(actor, "Blood Constructs") || hasFeatureNamed(actor, "Rotten Blood");
  const read = (actor) => readBags(actor?.getFlag?.(ID, "bloodBags"), actor?.getFlag?.(ID, "techTrackers")?.bags?.value, now());
  const room = (actor) => Math.max(0, Number(actor?.system?.abilities?.con?.mod) || 0), most = (actor) => Number(actor?.system?.attributes?.prof) || 0;
  /** What to write so the stored bags become `next`. */
  function changes(actor, next) {
    const stored = actor.getFlag(ID, "bloodBags") ?? {}, out = { "flags.jjk5e.techTrackers.bags.value": bagsTotal(next, isBag) };
    for (const id of Object.keys(stored)) if (!next[id]) out[`flags.jjk5e.bloodBags.-=${id}`] = null;
    for (const [id, bag] of Object.entries(next)) if (JSON.stringify(stored[id]) !== JSON.stringify(bag)) out[`flags.jjk5e.bloodBags.${id}`] = bag;
    return out;
  }
  const save = (actor, next, extra = {}) => actor.update({ ...changes(actor, next), ...extra });

  /** Part of the native update that pays hit points: all from blood or all from the body, never a mix nobody chose. */
  function pay(actor, update) {
    if (!update) return false;
    const key = "system.attributes.hp.value", flat = key in update, hp = actor.system?.attributes?.hp?.value, next = flat ? update[key] : update.system?.attributes?.hp?.value;
    const { bags } = read(actor), cost = hp - next;
    if (![hp, next, cost].every(Number.isSafeInteger) || next < 0 || cost <= 0) return false;
    const left = drainBags(bags, cost, now());
    if (!left) return false;
    if (flat) update[key] = hp; else update.system.attributes.hp.value = hp;
    // Only the counter when there is no bag with a name yet: the next read makes the old bag.
    Object.assign(update, actor.getFlag(ID, "bloodBags") ? changes(actor, left) : { "flags.jjk5e.techTrackers.bags.value": bagsTotal(left, isBag) });
    return true;
  }
  Hooks.on("dnd5e.activityConsumption", (activity, _usage, _message, updates) => {
    if (!TECHNIQUES.includes(activity?.item?.flags?.[ID]?.technique)) return;
    const actor = activity.actor ?? activity.item.actor;
    if (!actor?.getFlag?.(ID, "payBloodBags") || !Array.from(activity.consumption?.targets ?? []).some((x) => x.type === "attribute" && x.target === "attributes.hp.value")) return;
    pay(actor, updates?.actor);
  });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = activity?.actor ?? activity?.item?.actor;
    if (!PRODUCTION.includes(activity?.id) || !actor?.isOwner) return;
    const { bags } = read(actor);
    await save(actor, { ...bags, [foundry.utils.randomID()]: { hp: 10, at: now(), warm: 0, since: null, fridge: false, made: "production" } }, { "flags.jjk5e.payBloodBags": true });
    ui.notifications.info(t("Blood.Produced"));
  });

  /** Fill one bag: hit points and $100, which is one gold piece at the price of every other item. */
  async function fill(actor, hp) {
    const { bags } = read(actor), next = fillBag(bags, foundry.utils.randomID(), hp, { room: room(actor), most: most(actor), now: now() }), life = Number(actor.system?.attributes?.hp?.value) || 0;
    if (!next || !actor.isOwner) { ui.notifications.warn(t("Blood.NoRoom", { n: room(actor) })); return false; }
    const amount = Math.min(bloodHP(hp), most(actor)), price = priceOf(actor);
    if (life <= amount || !price) { ui.notifications.warn(t(life <= amount ? "Blood.NoHP" : "Blood.NoMoney")); return false; }
    await save(actor, next, { "system.attributes.hp.value": life - amount, ...price });
    await chat(actor, `<p><strong>${t("Blood.Title")}</strong>: ${t("Blood.Filled", { hp: amount })}</p>`, privateTo(actor));
    return true;
  }
  onHook("dnd5e.restCompleted", async (actor, result, config) => {
    if (!(result?.longRest ?? config?.type === "long") || !actor?.isOwner || !keeps(actor) || Object.values(read(actor).bags).filter(isBag).length >= room(actor)) return;
    const n = await d.promptField(t("Blood.Title"), `<p>${t("Blood.FillAsk", { n: most(actor) })}</p><input type="number" name="hp" min="0" max="${most(actor)}" step="1" value="0">`, "hp", true);
    if (Number.isInteger(n) && n > 0) await fill(actor, n);
  });

  /* ---- the list ---- */
  const time = (bag) => { const left = bagLeft(bag, now()); return bag.made === "production" ? t("Blood.Production") : left === null ? t("Blood.Undated") : t("Blood.Left", { d: Math.floor(left / 86400), h: Math.floor((left % 86400) / 3600) }); };
  async function open(actor) {
    if (!actor?.isOwner) return false;
    const { bags } = read(actor), rows = Object.entries(bags);
    const answer = await foundry.applications.api.DialogV2.wait({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: `${t("Blood.Title")} · ${actor.name}` }, position: { width: 460 }, rejectClose: false,
      content: `<p>${t("Blood.Count", { n: rows.filter(([, b]) => isBag(b)).length, max: room(actor), hp: bagsTotal(bags) })}</p>${rows.length ? rows.map(([id, b]) => `<fieldset><legend>${b.hp} ${t("Blood.HP")}</legend><p>${time(b)}${b.fridge ? ` · ${t("Blood.Cold")}` : ""}</p>
        ${isBag(b) ? `<label class="jjk-check"><input type="checkbox" name="cold-${id}"${b.fridge ? " checked" : ""}> ${t("Blood.Fridge")}</label>` : ""}${bagLeft(b, now()) === null && isBag(b) ? `<label class="jjk-check"><input type="checkbox" name="date-${id}"> ${t("Blood.StartNow")}</label>` : ""}
        <label class="jjk-check"><input type="checkbox" name="drop-${id}"> ${t("Blood.Discard")}</label></fieldset>`).join("") : `<p>${t("Blood.None")}</p>`}`,
      buttons: [{ action: "save", label: t("Blood.Save"), icon: "fas fa-check", default: true, callback: (_event, button) => Object.fromEntries(rows.map(([id]) => [id, Object.fromEntries(["cold", "date", "drop"].map((k) => [k, !!button.form?.elements?.[`${k}-${id}`]?.checked]))])) }] });
    if (!answer || typeof answer !== "object") return false;
    const next = {};
    for (const [id, bag] of Object.entries(read(actor).bags)) {
      const pick = answer[id];
      if (pick?.drop) continue;
      let row = pick?.date ? dateBag(bag, now()) : bag;
      if (pick && isBag(bag) && pick.cold !== !!bag.fridge) row = chillBag(row, pick.cold, now());
      next[id] = row;
    }
    await save(actor, next);
    return true;
  }

  /** The active GM throws away what spoiled when time passes. */
  onHook("updateWorldTime", async () => {
    if (!isActiveGM()) return;
    for (const actor of game.actors ?? []) {
      const { bags, spoiled } = actor.getFlag?.(ID, "bloodBags") ? read(actor) : { spoiled: [] };
      if (!spoiled.length) continue;
      try { await save(actor, bags); await chat(actor, `<p><strong>${t("Blood.Title")}</strong>: ${t("Blood.Spoiled", { n: spoiled.length, hp: spoiled.reduce((n, b) => n + b.hp, 0) })}</p>`, privateTo(actor)); }
      catch (err) { reportError("blood bags", err); }
    }
  });
  return { open, fill, read: (actor) => read(actor).bags, pay };
}
