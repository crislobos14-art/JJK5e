/**
 * JJK5e — the last steps of some techniques (3.48): the Love Hands that follow their owner, Ignition inside Fire of the
 * Heart, Cleave against a target that failed its save, the severed limb, and the energy that Technique Ignition holds
 * back. jjk5e.js calls connectFinishers once.
 *
 * On an item, flags.jjk5e: needsMelee = activityId (a melee weapon must be equipped); slices = { bonus, reaction } (the
 *   activities of Slicing and Severing that launch Dismantle).
 * On an effect, flags.jjk5e: heart true (the Ignition of the domain),
 *   noRegain true (no cursed energy comes back), immutable true (no limb damage while its temporary hit points last).
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { inFeet } from "./jjk5e-base.mjs";
/** Where a hand goes when it is too far: on the same line, at the limit. Pure; same units for everything. */
export function leash(owner, hand, limit) {
  const dx = hand.x - owner.x, dy = hand.y - owner.y, far = Math.hypot(dx, dy);
  return far <= limit || !(far > 0) ? null : { x: owner.x + dx * limit / far, y: owner.y + dy * limit / far };
}
/** The Ignition effect that a proficiency bonus buys at most. Pure. */
export const bestIgnition = (effects, prof) => effects.map((e) => ({ e, n: Number(/^Ignition \((\d+) CE\)$/.exec(e.name)?.[1]) || 0 })).filter((x) => x.n && x.n <= prof).sort((a, b) => b.n - a.n)[0]?.e ?? null;

export function connectFinishers(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, hasFeatureNamed, actorToken, tokenCenter, baseName, originActor, handTokens, isHand, inOwnDomain, limbs, settleLimb } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const technique = (actor, name, family) => [...(actor?.items ?? [])].find((i) => baseName(i) === name && flags(i).technique === family) ?? null;

  /* ---- «These hands stay within 15 ft of you» (30 with Handy) ---- */
  const reach = (caster) => (hasFeatureNamed(caster, "Handy") ? 30 : 15);
  Hooks.on("preUpdateToken", quiet("love hands", (token, changes, options) => {
    if (options?.jjkLeash || !isHand(token?.actor) || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const caster = fromUuidSync(flags(token).summonedBy ?? ""), body = docOf(actorToken(caster?.actor ?? caster));
    if (!body || body.parent !== token.parent) return;
    const size = Number(token.parent.grid?.size) || 100, foot = size / (inFeet(Number(token.parent.grid?.distance) || 5, token.parent)), a = tokenCenter(body), b = { x: Number(changes.x ?? token.x) + (Number(token.width) || 1) * size / 2, y: Number(changes.y ?? token.y) + (Number(token.height) || 1) * size / 2 };
    // Counted like the ruler of the scene: the longer side, less the two halves of a square.
    if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) / foot > reach(caster?.actor ?? caster) + 0.5) return refuse("Finish.Leash", { n: reach(caster?.actor ?? caster) });
  }));
  onHook("updateToken", async (token, changes) => {
    if (!isActiveGM() || !token?.actor || isHand(token.actor) || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const hands = handTokens(token.actor).filter((tk) => tk.parent === token.parent);
    if (!hands.length) return;
    const size = Number(token.parent.grid?.size) || 100, foot = size / (inFeet(Number(token.parent.grid?.distance) || 5, token.parent)), at = { x: Number(changes.x ?? token.x) + (Number(token.width) || 1) * size / 2, y: Number(changes.y ?? token.y) + (Number(token.height) || 1) * size / 2 }, limit = reach(token.actor), updates = [];
    const taken = new Set([...token.parent.tokens].filter((tk) => !hands.includes(tk)).map((tk) => (tk.id === token.id ? `${Math.round((at.x - size / 2) / size)}|${Math.round((at.y - size / 2) / size)}` : `${Math.round(tk.x / size)}|${Math.round(tk.y / size)}`)));
    for (const hand of hands) {
      const c = tokenCenter(hand), to = leash(at, c, limit * foot);
      if (!to || Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) / foot <= limit + 0.5) { taken.add(`${Math.round(hand.x / size)}|${Math.round(hand.y / size)}`); continue; }
      // The free square closest to that point that is still in reach.
      const home = { x: Math.floor(to.x / size), y: Math.floor(to.y / size) }, spots = [];
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const p = { x: home.x + i, y: home.y + j }, px = (p.x + 0.5) * size, py = (p.y + 0.5) * size; if (!taken.has(`${p.x}|${p.y}`) && Math.max(Math.abs(px - at.x), Math.abs(py - at.y)) / foot <= limit + 0.5) spots.push({ ...p, far: Math.hypot(px - to.x, py - to.y) }); }
      const spot = spots.sort((p, q) => p.far - q.far)[0];
      if (!spot) continue;
      taken.add(`${spot.x}|${spot.y}`);
      updates.push({ _id: hand.id, x: spot.x * size, y: spot.y * size });
    }
    if (updates.length) await token.parent.updateEmbeddedDocuments("Token", updates, { jjkLeash: true });
  });

  /* ---- Fire of the Heart: «as having the maximum cursed energy used for Ignition» ---- */
  async function syncHeart(actor) {
    const ignition = technique(actor, "Ignition", "Blazing Courage"), own = live(actor, (f) => f.heart), on = inOwnDomain(actor) && technique(actor, "Domain Expansion: Fire of the Heart", "Blazing Courage");
    if (on && ignition && !own.length) {
      const best = bestIgnition([...ignition.effects], Number(actor.system?.attributes?.prof) || 0);
      if (!best) return;
      const { _id, duration: _duration, ...data } = best.toObject();
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: ignition.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), heart: true } } })]);
      // Technique Burnout puts out every Ignition when the domain ends; without it, this one goes out here.
    } else if (!on && own.length) await actor.deleteEmbeddedDocuments("ActiveEffect", own.map((e) => e.id));
  }
  onHook("updateActor", (actor, changes) => (isActiveGM() && changes?.flags?.[ID] && ("domainState" in changes.flags[ID] || "-=domainState" in changes.flags[ID]) ? syncHeart(actor) : null));

  /* ---- a melee weapon in hand ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id && flags(activity.item).needsMelee === activity.id && ![...(actorOf(activity)?.items ?? [])].some((i) => i.type === "weapon" && i.system?.equipped && !/R$/.test(i.system.type?.value ?? ""))) return refuse("Finish.Melee", { item: activity.item.name });
  }, { priority: -91, label: "melee weapon" });

  /* ---- Cleave: what a failed save leaves, and the limb of the 10 CE cut ---- */
  const CLEAVE = "CSZMCFNURLLanC5o", DISMANTLE = "JFolT83oXSYI2EbK";
  Hooks.on("dnd5e.preCalculateDamage", quiet("cleave", (target, damages, options) => {
    const activity = Array.isArray(damages) && !options?.isHealing ? options?.originatingMessage?.getAssociatedActivity?.() : null, user = activity?.id === CLEAVE ? actorOf(activity) : null;
    if (!user || options.ignore === true || !live(target, (_f, e) => e.name === "Cleave-adapted" && originActor(e)?.uuid === user.uuid).length) return;
    const traits = target.system?.traits ?? {}, immune = (type) => [...(traits.di?.value ?? [])].some((x) => x === type || x === "all"), types = damages.map((x) => x.type), add = (key, list) => { options.ignore = options.ignore && typeof options.ignore === "object" ? options.ignore : {}; if (options.ignore[key] !== true) options.ignore[key] = new Set([...(options.ignore[key] instanceof Set ? options.ignore[key] : []), ...list]); };
    add("resistance", types);
    // «it treats immunity as resistance»
    const cut = technique(user, "Slicing and Severing", "Shrine") ? damages.filter((x) => immune(x.type)) : [];
    if (cut.length) { add("immunity", cut.map((x) => x.type)); for (const x of cut) x.value = Math.floor(x.value / 2); }
  }));
  const PAID = new Map();
  onHook("dnd5e.postUseActivity", (activity, usage) => { if (activity?.id === CLEAVE) PAID.set(actorOf(activity)?.uuid, 1 + (Number(usage?.scaling) || 0)); });
  onHook("dnd5e.rollDamageV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), list = [rolls].flat().filter(Boolean), targets = [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
    if (activity?.id !== CLEAVE || !actor?.isOwner || !(PAID.get(actor.uuid) >= 10) || targets.length !== 1 || !list.length || !technique(actor, "Slicing and Severing", "Shrine")) return;
    PAID.delete(actor.uuid);
    const damage = list.reduce((n, r) => n + (Number(r.total) || 0), 0);
    const chosen = (form) => [...form.querySelectorAll('input[name="limb"]')].find((x) => x.checked)?.value ?? "";
    const limb = await askInk({ title: activity.item.name, width: 440, action: t("Finish.Aim"), icon: "fas fa-crosshairs", cancel: t("Finish.NoLimb"), content: inkGroup(t("Finish.Limb", { name: targets[0].name }), limbs.map((l) => inkCard({ type: "radio", name: "limb", value: l.key, label: t(`Limb.${l.key}`) })).join("")),
      check: (form) => (chosen(form) ? { text: t("Finish.LimbHint", { n: damage }) } : { blocked: true, text: t("Finish.PickLimb", { n: damage }) }), read: chosen });
    if (limb) await viaTech("severLimb", { actorUuid: actor.uuid, tokenUuid: targets[0].uuid, limb, damage });
  });
  GM_EXTRA.severLimb = async ({ actorUuid, tokenUuid, limb, damage }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), target = (await fromUuid(tokenUuid).catch(() => null))?.actor;
    if (!technique(actor, "Slicing and Severing", "Shrine") || !target || !limbs.some((l) => l.key === limb) || !(Number(damage) > 0)) return false;
    const done = await settleLimb(target, limb, Number(damage), { cause: "physical", source: "Cleave" });
    await chat(actor, `<p>${t(done ? "Finish.Cut" : "Finish.Holds", { name: esc(target.name), limb: t(`Limb.${limb}`), n: Number(damage) })}</p>`);
    return !!done;
  };
  TECH_ACTIONS.add("severLimb");
  // «You can now use Dismantle as a bonus action or reaction»: the activity spends it and opens Dismantle.
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).slices, item = rule && Object.values(rule).includes(activity.id) && actor?.isOwner ? technique(actor, "Dismantle", "Shrine") : null;
    if (item) await item.system.activities.get(DISMANTLE)?.use({}, {}, {});
  });

  /* ---- Technique Ignition: «They cannot regain cursed energy until the end of their next turn» ---- */
  Hooks.on("preUpdateItem", quiet("no regain", (item, changes) => {
    const actor = item?.actor, next = foundry.utils.getProperty(changes ?? {}, "system.uses.spent");
    if (!flags(item).cePool || next === undefined || !(Number(next) < (Number(item.system.uses?.spent) || 0)) || !live(actor, (f) => f.noRegain).length) return;
    foundry.utils.setProperty(changes, "system.uses.spent", Number(item.system.uses.spent));
    ui.notifications.info(t("Finish.NoRegain", { name: actor.name }));
  }));

  return { immutable: (actor) => Number(actor?.system?.attributes?.hp?.temp) > 0 && live(actor, (f, e) => f.immutable || (e.name === "Immutable" && f.technique === "Cursed Transmutation")).length > 0 };
}
