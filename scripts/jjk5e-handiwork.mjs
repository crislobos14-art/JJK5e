/**
 * JJK5e — uses that still ended at the table (3.61): the first act that Requiem of Retrograde undoes, a dove that quiets a charm, the range that a
 * Heavenly Pact gives, the third eye of a worshipper of Kalyan, the workshop of cursed corpses and the bound Vengeful Spirit
 * of a Cursed Lover. jjk5e.js calls connectHandiwork once.
 *
 * On an item, flags.jjk5e:
 *   suppresses   activityId                    quiets what charms or frightens the target, or lets it resume
 *   farReach     activityId                    chooses the techniques that a Heavenly Pact takes farther (30 ft for each limitation)
 *   mourns       feet                          its owner is told when a curse dies so near
 *   workshop     activityId                    cost, time and capacity of a cursed core and of its body
 *   thirdOf      true                          Expert Maker: a third of the cost or of the time
 *   boundLove    activityId                    brings the Vengeful Spirit that is bound to its owner
 *   vengefulLove { grudge, killed }            critical range for a minute: of that spirit against whoever made it use Grudge, of its owner against its killer
 *   boundLoveAC  true                          that spirit adds the proficiency bonus of its owner to its AC
 *   nullifies    true                          cursed energy does not defend from this weapon (read by Infinity and by the reactions)
 * On an effect: reversesFirst, suppressed (the uuid of who quiets it).
 */
import { askInk, inkCard, inkGroup, inkPick } from "./jjk5e-ink-forms.mjs";
import { isCopy } from "./jjk5e-base.mjs";

/** V.6, Cursed Corpse Creation: [size, level, cost of the core, CE that it holds, cost of the body, minutes of work, CE for each active day]. */
export const CORPSES = Object.freeze([["tiny", 1, 5000, 10, 1000, 30, 1], ["sm", 1, 30000, 25, 10000, 180, 1], ["med", 3, 100000, 50, 50000, 1440, 5], ["lg", 6, 250000, 75, 75000, 4320, 5],
  ["huge", 11, 500000, 100, 100000, 12960, 10], ["grg", 18, 1000000, 150, 150000, 38880, 20]].map(([size, level, core, holds, body, minutes, daily]) => Object.freeze({ size, level, core, holds, body, minutes, daily })));
/** What it takes to make those pieces. `third`: "cost" or "time" with Expert Maker. The core is made during a long rest. Null above the level. Pure. */
export function corpseWork(size, { core = false, body = false, level = 1, third = null } = {}) {
  const row = CORPSES.find((x) => x.size === size);
  if (!row || level < row.level || !(core || body)) return null;
  const share = (n, what) => (third === what ? Math.ceil(n / 3) : n);
  return { cost: share((core ? row.core : 0) + (body ? row.body : 0), "cost"), minutes: body ? share(row.minutes, "time") : 0, rest: core, holds: core ? row.holds : 0, daily: row.daily };
}
export function connectHandiwork(d) {
  const { MODULE_ID: ID, t, esc, chat, privateTo, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, characterLevel, actorToken, feetBetween, isSpirit, waste, updateActivity, limits, fmtMoney, purseOf, pay, setting, place, baseName } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);
  const owned = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id) ?? null, targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor && !isCopy(tk));
  const is = (activity, key) => !!activity?.id && flags(activity.item)[key] === activity.id;
  /** A window before the use, that goes on with the answer in usage[key]. */
  const ASKING = new Set();
  function before(key, applies, ask) {
    onHook("dnd5e.preUseActivity", (activity, usage) => {
      const actor = actorOf(activity);
      if (!activity?.id || usage?.[key] !== undefined || !actor?.isOwner || !applies(activity)) return undefined;
      if (ASKING.has(actor.uuid)) return false;
      ASKING.add(actor.uuid);
      const { workflow: _old, ...rest } = usage ?? {};
      Promise.resolve(ask(activity, actor)).then((value) => (value === null || value === undefined ? null : owned(activity)?.system?.activities?.get?.(activity.id)?.use({ ...rest, [key]: value }, { configure: false }, {}))).catch((err) => reportError(key, err)).finally(() => ASKING.delete(actor.uuid));
      return false;
    }, { priority: -91, label: key });
  }
  const after = (key, run) => onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity); if (is(activity, key) && actor?.isOwner) await run(actor, activity, usage); });
  const tech = (name, run) => { GM_EXTRA[name] = run; TECH_ACTIONS.add(name); };

  /* ---- Requiem of Retrograde: «the first thing that creature does on their turn is automatically reversed […] and the movement or action is wasted» ---- */
  const reversed = (actor) => live(actor, (f) => f.reversesFirst)[0] ?? null, onTurn = (actor) => !!game.combat?.started && game.combat.combatant?.actor?.uuid === actor?.uuid;
  const SPOT = new Map(), remember = (doc) => { if (doc?.uuid) SPOT.set(doc.uuid, { x: doc.x, y: doc.y, elevation: doc.elevation }); };
  Hooks.on("canvasReady", () => { SPOT.clear(); for (const tk of canvas?.scene?.tokens ?? []) remember(tk); });
  Hooks.on("createToken", remember);
  Hooks.on("preUpdateToken", (doc, changes) => { if (["x", "y", "elevation"].some((k) => k in (changes ?? {}))) remember(doc); });
  onHook("updateToken", async (doc, changes, options) => {
    if (!game.user?.isGM || !["x", "y", "elevation"].some((k) => k in (changes ?? {}))) return;
    const from = SPOT.get(doc.uuid), actor = doc.actor;
    remember(doc);
    const effect = isActiveGM() && from && !options?.jjk5eRewind && !options?.teleport && !isCopy(doc) && onTurn(actor) ? reversed(actor) : null;
    if (!effect || (from.x === doc.x && from.y === doc.y && from.elevation === doc.elevation)) return;
    // The mark goes first: the way back is not a second movement.
    await effect.delete();
    await doc.update(from, { animate: false, teleport: true, jjk5eRewind: true });
    await chat(actor, `<p>${t("Hand.MoveWasted", { name: esc(doc.name) })}</p>`);
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), effect = ["action", "bonus"].includes(activity?.activation?.type) && actor?.isOwner && onTurn(actor) ? reversed(actor) : null;
    if (!effect) return undefined;
    waste(activity);
    Promise.resolve(effect.delete()).then(() => chat(actor, `<p>${t("Hand.ActWasted", { name: esc(actor.name), act: esc(activity.item.name) })}</p>`)).catch((err) => reportError("first act", err));
    return false;
  }, { priority: 90, label: "first act reversed" });

  /* ---- White Bird Manipulation: «a Dove can suppress an effect causing a creature within range to be Charmed or Frightened» ---- */
  const quiets = (e) => ["charmed", "frightened"].some((s) => e.statuses?.has?.(s) ?? [...(e.statuses ?? [])].includes(s));
  onHook("dnd5e.preUseActivity", (activity) => {
    if (!is(activity, "suppresses")) return undefined;
    const target = targets()[0]?.actor;
    return target && [...target.effects].some((e) => quiets(e) && (!e.disabled || flags(e).suppressed)) ? undefined : refuse("Hand.NothingToQuiet");
  }, { priority: -91, label: "dove" });
  after("suppresses", async (actor) => { const token = targets()[0]; if (token) await viaTech("quietEffects", { actorUuid: actor.uuid, targetUuid: token.actor.uuid }); });
  tech("quietEffects", async ({ actorUuid, targetUuid }) => {
    const target = get(targetUuid), actor = get(actorUuid), all = [...(target?.effects ?? [])].filter(quiets), quiet = all.filter((e) => flags(e).suppressed), loud = all.filter((e) => !e.disabled);
    if (!actor || !(quiet.length || loud.length) || ![...actor.items].some((i) => flags(i).suppresses)) return false;
    // Quiet ones resume; with none, what is active goes quiet. Their time runs in both cases.
    await target.updateEmbeddedDocuments("ActiveEffect", quiet.length ? quiet.map((e) => ({ _id: e.id, disabled: false, [`flags.${ID}.suppressed`]: null })) : loud.map((e) => ({ _id: e.id, disabled: true, [`flags.${ID}.suppressed`]: actor.uuid })));
    await chat(actor, `<p>${t(quiet.length ? "Hand.Resumes" : "Hand.Quiet", { name: esc(target.name), what: (quiet.length ? quiet : loud).map((e) => esc(e.name)).join(", ") })}</p>`);
    return true;
  });

  /* ---- Heavenly Pact: «for every Physical Limitation you choose you gain a +30 ft bonus to range for one of your cursed techniques» ---- */
  const reaches = (actor) => [...(actor?.items ?? [])].filter((i) => i.type !== "class" && flags(i).technique && !flags(i).techniqueRoot && [...(i.system?.activities?.values?.() ?? [])].some((a) => a.range?.units === "ft" && Number(a.range?.value) > 0));
  const limitsOf = (item) => limits(flags(item).chosen ?? {}, item.actor);
  before("jjkReach", (activity) => is(activity, "farReach"), async (activity, actor) => {
    const item = owned(activity), n = limitsOf(item), list = reaches(actor), had = flags(item).farPicks ?? [];
    if (!n) return void refuse("Hand.NoLimits");
    if (!list.length) return void refuse("Hand.NoReach");
    const picks = (form) => Array.from({ length: n }, (_x, i) => form.querySelector(`[name="reach-${i}"]`)?.value).filter(Boolean);
    return askInk({ title: item.name, width: 480, icon: "fas fa-arrows-left-right", action: t("Common.OK"), cancel: t("Common.Cancel"), read: picks,
      content: inkGroup(t("Hand.Reach"), Array.from({ length: n }, (_x, i) => inkPick(`reach-${i}`, t("Hand.ReachPick", { n: i + 1 }), [["", "—"], ...list.map((x) => [x.id, x.name])], had[i] ?? "")).join(""), { wide: true }),
      check: (form) => ({ text: t("Hand.ReachLeft", { n: picks(form).length, max: n }) }) });
  });
  after("farReach", async (actor, activity, usage) => {
    if (!Array.isArray(usage?.jjkReach)) return;
    const item = owned(activity), names = usage.jjkReach.map((id) => actor.items.get(id)?.name).filter(Boolean), count = (name) => names.filter((x) => x === name).length;
    await item.setFlag(ID, "farPicks", usage.jjkReach);
    await chat(actor, `<p><strong>${esc(item.name)}</strong></p><ul>${[...new Set(names)].map((name) => `<li>${esc(name)}: +${30 * count(name)} ft</li>`).join("")}</ul>`, privateTo(actor));
  });
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), item = activity?.item, n = Number(activity?.range?.value);
    if (!item?.id || !flags(item).technique || activity.range?.units !== "ft" || !(n > 0) || usage?.jjkFar) return;
    const pact = [...(actor?.items ?? [])].find((i) => flags(i).farPicks?.length), more = pact ? flags(pact).farPicks.slice(0, limitsOf(pact)).filter((id) => id === item.id).length : 0;
    if (!more) return;
    if (usage) usage.jjkFar = 30 * more;
    updateActivity(actor, activity, { "range.value": String(n + 30 * more), "range.override": true });
  }, { priority: -58, label: "heavenly reach" });

  /* ---- Worshipper of Kalyan: «when a curse dies within 1 mile of you, your third eye weeps, alerting you to its death» ---- */
  const FALLEN = new Set();
  onHook("updateActor", async (actor, changes) => {
    const hp = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
    if (hp === undefined || !isActiveGM()) return;
    if (Number(hp) > 0) return void FALLEN.delete(actor.uuid);
    if (FALLEN.has(actor.uuid) || !isSpirit(actor)) return;
    FALLEN.add(actor.uuid);
    const dead = docOf(actorToken(actor)), near = dead ? [...(dead.parent?.tokens ?? [])].filter((tk) => tk.actor && tk.actor.uuid !== actor.uuid && !isCopy(tk) && Number(tk.actor.system?.attributes?.hp?.value) > 0) : [];
    for (const bearer of new Map(near.map((tk) => [tk.actor.uuid, tk])).values()) {
      const rule = Math.max(0, ...[...bearer.actor.items].map((i) => Number(flags(i).mourns) || 0));
      if (rule && feetBetween(bearer, dead) <= rule) await chat(bearer.actor, `<p>${t("Hand.EyeWeeps", { name: esc(bearer.name) })}</p>`, privateTo(bearer.actor));
    }
  });

  /* ---- Cursed Corpse Creation: what a core and a body cost ---- */
  const hours = (minutes) => (minutes % 60 ? t("Hand.Minutes", { n: minutes }) : t("Hand.Hours", { n: minutes / 60 })), sizeName = (size) => { const x = CONFIG.DND5E?.actorSizes?.[size]; return game.i18n?.localize?.(x?.label ?? String(x ?? size)) ?? size; };
  before("jjkCorpse", (activity) => is(activity, "workshop"), async (activity, actor) => {
    const level = characterLevel(actor), expert = [...actor.items].some((i) => flags(i).thirdOf), rows = CORPSES.filter((x) => x.level <= level);
    const read = (form) => { const parts = checked(form, "part"), size = checked(form, "size")[0]; return { size, core: parts.includes("core"), body: parts.includes("body"), third: expert ? checked(form, "third")[0] ?? null : null, pay: checked(form, "pay").length > 0 }; };
    const work = (x) => corpseWork(x.size, { ...x, level }), purse = purseOf(actor);
    return askInk({ title: activity.item.name, width: 560, icon: "fas fa-hammer", action: t("Hand.Make"), cancel: t("Common.Cancel"), read,
      content: inkGroup(t("Hand.Size"), rows.map((x, i) => inkCard({ type: "radio", name: "size", value: x.size, label: sizeName(x.size), note: t("Hand.Daily", { n: x.daily }), checked: !i })).join(""))
        + inkGroup(t("Hand.Pieces"), inkCard({ name: "part", value: "core", label: t("Hand.Core"), note: t("Hand.CoreNote"), checked: true }) + inkCard({ name: "part", value: "body", label: t("Hand.Body"), checked: true }))
        + (expert ? inkGroup(t("Hand.Expert"), ["cost", "time"].map((x, i) => inkCard({ type: "radio", name: "third", value: x, label: t(`Hand.Third.${x}`), checked: !i })).join("")) : "")
        + (purse === null ? "" : inkGroup(t("Hand.Money"), inkCard({ name: "pay", value: "on", label: t("Hand.PayNow"), note: t("Hand.Purse", { n: fmtMoney(purse) }) }), { wide: true })),
      check: (form) => { const x = read(form), out = work(x); return !out ? { blocked: true, text: t("Hand.OnePiece") } : x.pay && out.cost > purse ? { blocked: true, text: t("Hand.Short", { n: fmtMoney(out.cost - purse) }) } : { text: [fmtMoney(out.cost), out.minutes ? hours(out.minutes) : "", out.rest ? t("Hand.LongRest") : "", out.holds ? t("Hand.Holds", { n: out.holds }) : ""].filter(Boolean).join(" · ") }; } });
  });
  after("workshop", async (actor, activity, usage) => {
    const x = usage?.jjkCorpse, out = x && corpseWork(x.size, { ...x, level: characterLevel(actor) });
    if (!out) return;
    const paid = !!x.pay && await pay(actor, out.cost, activity.item.name);
    if (x.pay && !paid) return void refuse("Hand.Short", { n: fmtMoney(Math.max(0, out.cost - (purseOf(actor) ?? 0))) });
    const lines = [`${t(paid ? "Hand.Paid" : "Hand.Costs")}: ${fmtMoney(out.cost)}`, out.minutes ? `${t("Hand.Time")}: ${hours(out.minutes)}` : "", out.rest ? t("Hand.LongRest") : "", out.holds ? t("Hand.Holds", { n: out.holds }) : "", t("Hand.Daily", { n: out.daily })].filter(Boolean);
    await chat(actor, `<p><strong>${t("Hand.Made", { size: esc(sizeName(x.size)), what: t(x.core && x.body ? "Hand.Both" : x.core ? "Hand.Core" : "Hand.Body") })}</strong></p><ul>${lines.map((line) => `<li>${line}</li>`).join("")}</ul>`);
  });

  /* ---- Cursed Lover: «You can summon them to your side as an action for 3 cursed energy» ---- */
  const vengeful = (a) => { const type = a.system?.details?.type ?? {}; return /vengeful spirit|esp[ií]ritu vengativo/i.test(`${a.name} ${type.custom ?? ""} ${type.subtype ?? ""}`); };
  const loves = () => [...(game.actors ?? [])].filter((a) => a.type === "npc" && (a.testUserPermission?.(game.user, "LIMITED") ?? true) && vengeful(a)), there = (actor, bound) => [...(game.scenes ?? [])].flatMap((scene) => [...(scene.tokens ?? [])]).find((tk) => tk.actorId === bound && flags(tk).boundTo === actor.uuid && Number(tk.actor?.system?.attributes?.hp?.value) > 0);
  before("jjkLove", (activity) => is(activity, "boundLove"), async (activity, actor) => {
    const item = owned(activity), bound = flags(item).bound, rests = Number(flags(item).loveLost) || 0;
    if (rests > 0) return void refuse("Hand.LoveLost", { n: rests });
    if (!setting("enableSummoning")) return void refuse("Transfig.SummonOff");
    if (bound && game.actors.get(bound)) return there(actor, bound) ? void refuse("Hand.LoveHere") : bound;
    const aimed = targets()[0]?.actor, list = [...new Map([aimed && isSpirit(aimed) && game.actors.get(aimed.id), ...loves()].filter(Boolean).map((a) => [a.id, a])).values()];
    if (!list.length) return void refuse("Hand.NoLove");
    return askInk({ title: item.name, width: 460, icon: "fas fa-heart", action: t("Hand.Bind"), cancel: t("Common.Cancel"), content: inkGroup(t("Hand.WhoLoves"), list.map((a, i) => inkCard({ type: "radio", name: "love", value: a.id, label: a.name, figure: t("Hand.HP", { n: Number(a.system?.attributes?.hp?.max) || 0 }), checked: !i })).join("")), read: (form) => checked(form, "love")[0] ?? null });
  });
  after("boundLove", async (actor, activity, usage) => { if (usage?.jjkLove) await viaTech("bringLove", { actorUuid: actor.uuid, itemId: activity.item.id, id: usage.jjkLove }); });
  tech("bringLove", async ({ actorUuid, itemId, id }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), spirit = game.actors.get(id), scene = docOf(actorToken(actor))?.parent;
    if (!flags(item).boundLove || !spirit || !isSpirit(spirit) || !scene || Number(flags(item).loveLost) > 0 || there(actor, id)) return false;
    const old = new Set([...scene.tokens].map((tk) => tk.id));
    if (await place({ actorUuid, name: spirit.name, count: 1, sceneId: scene.id, sourceUuid: spirit.uuid, itemUuid: item.uuid, activityId: flags(item).boundLove }) !== true) return false;
    if (flags(item).bound !== id) await item.setFlag(ID, "bound", id);
    const token = [...scene.tokens].find((tk) => !old.has(tk.id) && tk.actorId === id), prof = Number(actor.system?.attributes?.prof) || 0;
    if (!token) return true;
    await token.setFlag(ID, "boundTo", actor.uuid);
    // «Your Vengeful Spirit adds your proficiency bonus to its AC.»
    if (prof && [...actor.items].some((i) => flags(i).boundLoveAC)) await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Hand.Union", { n: prof }), img: item.img, origin: item.uuid, transfer: false, disabled: false, changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: `+${prof}`, priority: 20 }], flags: { [ID]: { mutualUnion: true } } })]);
    return true;
  });
  // «If the Vengeful Spirit is killed, you are unable to summon them until you complete 1d4 long rests.»
  onHook("updateActor", async (spirit, changes, options) => {
    const hp = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value"), token = hp !== undefined && !(Number(hp) > 0) && isActiveGM() ? tokenOf(spirit) : null;
    if (!get(flags(token).boundTo)) return;
    DOWNED.set(spirit.uuid, options?.jjkBy ?? null);
    // With Grudge left it may stay at 1 hit point: it is not killed until that is answered.
    if (!d.canStand(spirit)) await loveDies(spirit);
  });
  Hooks.on("jjk5e.stayedDown", (spirit) => { const token = tokenOf(spirit); if (flags(token).boundTo) viaTech("loveDies", { actorUuid: flags(token).boundTo, tokenUuid: token.uuid }).catch((err) => reportError("vengeful love", err)); });
  tech("loveDies", async ({ actorUuid, tokenUuid }) => {
    const token = get(tokenUuid);
    if (!token?.actor || flags(token).boundTo !== actorUuid || Number(token.actor.system?.attributes?.hp?.value) > 0) return false;
    await loveDies(token.actor);
    return true;
  });
  /* ---- Vengeful Love: «+1 to critical range for 1 minute against the creature that made it use that feature», and «+2» against its killer ---- */
  const DOWNED = new Map(), tokenOf = (spirit) => docOf(spirit?.token ?? actorToken(spirit));
  async function resent(bearer, owner, spirit, key) {
    const item = [...(owner?.items ?? [])].find((i) => flags(i).vengefulLove), n = Number(flags(item).vengefulLove?.[key]) || 0, foe = get(DOWNED.get(spirit.uuid));
    if (!item || !bearer || !(n > 0) || foe?.uuid === bearer.uuid) return;
    if (!foe) return void await chat(owner, `<p>${t("Hand.LoveWho", { item: esc(item.name), name: esc(bearer.name), n })}</p>`);
    await bearer.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Hand.LoveCrit", { n, name: foe.name }), img: item.img, origin: item.uuid, transfer: false, disabled: false, duration: { seconds: 60 }, changes: [], flags: { [ID]: { critAgainst: { uuid: foe.uuid, n } } } })]);
    await chat(owner, `<p>${t("Hand.LoveHates", { bearer: esc(bearer.name), name: esc(foe.name), n })}</p>`);
  }
  onHook("dnd5e.postUseActivity", async (activity) => {
    const spirit = actorOf(activity), token = baseName(activity?.item) === "Grudge" && spirit?.isOwner ? tokenOf(spirit) : null;
    if (flags(token).boundTo) await viaTech("loveGrudge", { actorUuid: flags(token).boundTo, tokenUuid: token.uuid });
  });
  tech("loveGrudge", async ({ actorUuid, tokenUuid }) => {
    const token = get(tokenUuid);
    if (!token?.actor || flags(token).boundTo !== actorUuid) return false;
    await resent(token.actor, get(actorUuid), token.actor, "grudge");
    return true;
  });
  /** Two clients can say it of the same fall. */
  const DYING = new Set();
  async function loveDies(spirit) {
    const token = tokenOf(spirit), actor = get(flags(token).boundTo), item = [...(actor?.items ?? [])].find((i) => flags(i).bound === token?.actorId);
    if (!item || Number(flags(item).loveLost) > 0 || DYING.has(item.uuid)) return;
    DYING.add(item.uuid);
    const roll = await new Roll("1d4").evaluate();
    await item.setFlag(ID, "loveLost", roll.total).finally(() => DYING.delete(item.uuid));
    await chat(actor, `<p>${t("Hand.LoveFalls", { name: esc(spirit.name), n: roll.total })}</p>`, { rolls: [roll] });
    await resent(actor, actor, spirit, "killed");
  }
  onHook("dnd5e.restCompleted", async (actor, result) => {
    const item = actor?.isOwner && (result?.longRest || result?.type === "long") ? [...actor.items].find((i) => Number(flags(i).loveLost) > 0) : null;
    if (item) await item.setFlag(ID, "loveLost", flags(item).loveLost - 1);
  });
}
