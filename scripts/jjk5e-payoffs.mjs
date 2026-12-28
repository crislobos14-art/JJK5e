/**
 * JJK5e — what was left of the traits whose button only spent energy (3.57): Chanting, blows that nothing resists, cursed tools that are
 * sealed, worn down or broken, receipts, the insect egg, the walk back of Regression. jjk5e.js calls connectPayoffs once.
 *
 * On an item, flags.jjk5e:
 *   chant         activityId                      Chanting: asks which activity is recited, and boosts its next use
 *   sealsTool     activityId                      its save is for one cursed tool of the target: −2 for each grade under Special
 *   dusts         { [activityId]: 1-5 }           each touch takes 1 from a cursed tool, up to that grade; at −3 it crumbles
 *   breaksWeapon  activityId                      a failed save breaks the weapon of the attack that it answers, or a limb when it was an unarmed strike
 *   egg           { lay, birth }                  the egg costs 1 less for each creature devoured; `birth` is offered when its owner dies
 *   writesReceipt { [activityId]: size key }      asks the name of the object and leaves its receipt on the sheet
 *   burnsReceipt  { [activityId]: size key }      asks which receipt of that size is burnt, if there is one
 *   dissolves     activityId                      a CE check to destroy a magical item or a cursed tool, whose energy comes back
 *   regress       { [activityId]: 0 | 1 }         back to where its user began this turn, or the one before
 *   spares        activityId                      the area that its user has just saved against hurts nobody
 *   swapScores    activityId                      two of Strength, Dexterity and Constitution change places for a minute
 *   turnsDamage   { activity, types }             the next damage of one of those types becomes another
 *   bankrupts     activityId                      Joint Bankruptcy: the table says who got a Jackpot inside the domain
 *   entropy       activityId                      Entropy: one of its three benefits for Cosmic Genesis
 *   coated        { effect, save }                the first hit with that weapon while the effect lasts offers the save, and ends it
 * On an effect, flags.jjk5e:
 *   unblockable   1 | 2                           the next melee hit ignores resistances, or counts as a vulnerability; 2: an immunity is a resistance
 *   sealsTools    "Improved Extinguishment"       the cursed tools of its bearer do nothing meanwhile, if its caster has that feature
 *   sealsOne      true                            only the tool that was chosen, and its attunement breaks
 *   unarmedDice   { formula, type }               added to the unarmed strikes of its bearer
 *   meleeReach    { technique, item, feet }       longer reach for the melee attacks of that item
 *   turnsInto     damage type                     written by turnsDamage
 */
import { askInk, inkGroup, inkCard, inkPick, inkStepper, inkTable } from "./jjk5e-ink-forms.mjs";
import { pachinkoEvent, pachinkoMultiplier, jackpotTriple } from "./jjk5e-technique-passives.mjs";

const TOOL_GRADES = { "4th Grade": 1, "3rd Grade": 2, "Grade 3": 2, "2nd Grade": 3, "1st Grade": 4, "Special Grade": 5 };
/** 1 (4th) to 5 (Special); 0 when it is not a graded cursed tool. Pure. */
export const toolGrade = (item) => (["weapon", "equipment", "tool"].includes(item?.type) ? TOOL_GRADES[item.flags?.jjk5e?.grade] ?? 0 : 0);
const RARITY = { common: 1, uncommon: 2, rare: 3, veryRare: 4, legendary: 5 };
/** V.6, Deconstruction: 1 for a common item or a 4th grade tool, to 5 for a legendary one or a special grade; its DC is five times that. 0 when it is not magical. Pure. */
export const magicRank = (item) => toolGrade(item) || (["weapon", "equipment", "tool", "consumable", "loot", "container"].includes(item?.type) ? RARITY[item.system?.rarity] ?? 0 : 0);
/** «double the damage dice»: every die of a part, written (2d6) or computed ((@mod)d6). Pure. */
export function doubledDice(part) {
  const text = String(part);
  let out = "", from = 0;
  for (const found of text.matchAll(/d(?=\d)/g)) {
    const at = found.index, digits = /\d*$/.exec(text.slice(from, at))[0];
    let start = at - digits.length;
    if (!digits && text[at - 1] === ")") { let open = 0; for (start = at - 1; start >= from; start--) { if (text[start] === ")") open++; else if (text[start] === "(" && !--open) break; } }
    else if (/\w/.test(text[start - 1] ?? "")) continue;
    out += `${text.slice(from, start)}${digits || start === at ? 2 * (Number(digits) || 1) : `(2 * ${text.slice(start, at)})`}d`;
    from = at + 1;
  }
  return out + text.slice(from);
}
/** How a damage type meets those blows: "ignore" its resistance, "double" it, "soften" an immunity, or nothing. Pure. */
export function blowAgainst({ resists = false, immune = false, vulnerable = false }, level = 1) {
  if (immune) return level > 1 ? "soften" : null;
  return resists ? "ignore" : vulnerable ? null : "double";
}
/** What is left of a tool after those touches: { bonus, gone }. Its own bonus goes first. Pure. */
export const wornTool = (bonus, touches) => ({ bonus: (Number(bonus) || 0) - touches, gone: (Number(bonus) || 0) - touches <= -3 });

export function connectPayoffs(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, baseName, actorToken, updateActivity, offer, hasFeatureNamed, ceMod, ceDC, characterLevel, originItem, originActor } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const later = (label, job) => Promise.resolve(job).catch((err) => reportError(label, err));
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const targets = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const own = (activity, key) => (activity?.id && flags(activity.item)[key] === activity.id ? actorOf(activity) : null);
  const row = (activity, key) => (activity?.id ? flags(activity.item)[key]?.[activity.id] : undefined);
  const isMelee = (activity) => activity?.type === "attack" && (activity.attack?.type?.value ?? "melee") === "melee";
  const isUnarmed = (activity) => activity?.attack?.type?.classification === "unarmed" || /^(unarmed strike|golpe sin armas)$/i.test(baseName(activity?.item));
  const ask = (activity, options) => askInk({ title: activity.item.name, action: t("Common.OK"), cancel: t("Common.Cancel"), ...options });
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null;
  const pickOne = (activity, title, rows, extra = {}) => ask(activity, { content: inkGroup(title, rows.map((r, i) => inkCard({ type: "radio", name: "one", checked: !i, ...r })).join("")), read: (form) => checked(form, "one"), ...extra });
  /** A window before the use: the use waits, and goes on with the answer in usage[key]. */
  const ASKED = new Set();
  function before(key, applies, question, done = () => undefined) {
    onHook("dnd5e.preUseActivity", (activity, usage) => {
      const actor = actorOf(activity);
      if (!applies(activity) || !actor?.isOwner) return undefined;
      if (usage?.[key] !== undefined) return done(activity, usage[key], usage);
      if (ASKED.has(activity.uuid)) return false;
      ASKED.add(activity.uuid);
      const { workflow: _old, ...rest } = usage ?? {};
      later(key, (async () => {
        try { const answer = await question(activity, actor); if (answer !== null && answer !== undefined && answer !== "") await actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, [key]: answer }, {}, {}); } finally { ASKED.delete(activity.uuid); }
      })());
      return false;
    }, { priority: -89, label: key });
  }

  /* ---- Chanting ---- */
  const CHANTED = new Map();
  const chantOf = (actor) => flags(actor).chanting ?? null;
  const chanting = (actor) => (chantOf(actor) && !chantOf(actor).released ? live(actor, (f) => f.chantMark)[0] ?? null : null);
  const recited = (activity) => { const c = chantOf(actorOf(activity)); return !!c && c.item === activity?.item?.id && c.activity === activity?.id; };
  const dealsDamage = (activity) => (activity?.damage?.parts?.length ?? 0) > 0;
  before("jjkChant", (activity) => !!own(activity, "chant"), async (activity, actor) => {
    const rows = [...actor.items].filter((i) => flags(i).technique && !flags(i).domainActivity).flatMap((i) => [...(i.system?.activities ?? [])].map((a) => a?.[1] ?? a)
      .filter((a) => a?.id && !/^reaction/.test(a.activation?.type ?? "") && (d.activityCost(a, actor) > 0 || ["attack", "save"].includes(a.type))).map((a) => [`${i.id}.${a.id}`, `${i.name} — ${d.activityLabel?.(a) ?? a.name ?? i.name}`]));
    if (!rows.length) return void refuse("Payoff.NoTechnique");
    return ask(activity, { width: 520, content: `${inkPick("what", t("Payoff.Recite"), rows)}${inkGroup(t("Payoff.NoDamage"), ["range", "targets", "duration"].map((key, i) => inkCard({ type: "radio", name: "one", value: key, label: t(`Payoff.Chant.${key}`, { n: Math.max(1, ceMod(actor)) }), checked: !i })).join(""))}`,
      read: (form) => ({ what: form.querySelector('select[name="what"]').value, option: checked(form, "one") }) });
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = own(activity, "chant"), said = usage?.jjkChant;
    if (!actor?.isOwner || !said) return;
    const [item, id] = said.what.split("."), real = actor.items.get(item)?.system?.activities?.get?.(id);
    if (!real) return;
    await actor.setFlag(ID, "chanting", { item, activity: id, option: said.option, cost: d.activityCost(real, actor), round: game.combat?.round ?? null, released: false });
    await chat(actor, `<p>${t("Payoff.Recited", { name: esc(real.item.name) })}</p>`);
  });
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (!actor?.isOwner) return undefined;
    CHANTED.delete(actor.uuid);
    if (chantOf(actor)?.released) later("chanting", actor.unsetFlag(ID, "chanting"));
    if (!chanting(actor)) return undefined;
    if (d.maximumMode(activity, usage) || (activity.id && flags(activity.item).domainActivity === activity.id)) return refuse("Payoff.ChantLimit");
    if (!recited(activity)) return undefined;
    const said = chantOf(actor), change = {};
    CHANTED.set(actor.uuid, { item: activity.item.id, activity: activity.id, option: said.option, at: Date.now(), attack: true, damage: true });
    if (!dealsDamage(activity)) {
      const feet = Number(activity.range?.value), count = Number(activity.target?.affects?.count);
      if (said.option === "range" && feet > 0) change["range.value"] = 2 * feet;
      if (said.option === "targets" && count > 0) change["target.affects.count"] = String(count + Math.max(0, ceMod(actor)));
    }
    if (Object.keys(change).length) updateActivity(actor, activity, change);
    return undefined;
  }, { priority: -60, label: "chanting" });
  // A technique with its own concentration ends the chanting's before the use is over: the GM has to know by then that nothing was wasted.
  Hooks.on("dnd5e.activityConsumption", quiet("chanting", (activity) => {
    const actor = actorOf(activity);
    if (actor?.isOwner && nowOf(activity) && chantOf(actor) && !chantOf(actor).released) later("chanting", actor.setFlag(ID, "chanting", { ...chantOf(actor), released: true }));
  }));
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), now = CHANTED.get(actor?.uuid);
    if (!actor?.isOwner || !now || now.done || now.activity !== activity.id || now.item !== activity.item.id) return;
    now.done = true;
    await actor.setFlag(ID, "chanting", { ...chantOf(actor), released: true });
    const chant = live(actor, (f) => f.chantMark), focus = [...actor.effects].filter((e) => e.statuses?.has?.("concentrating") && chantFocus(e));
    if (focus.length || chant.length) await actor.deleteEmbeddedDocuments("ActiveEffect", [...new Set([...focus, ...chant].map((e) => e.id))].filter((id) => actor.effects.get(id)));
  }, { priority: 80, label: "chanting" });
  const chantFocus = (effect) => { const from = effect.flags?.dnd5e?.item, item = from && (effect.parent?.items?.get?.(from.id ?? "") ?? get(from.uuid)) || get(effect.origin); return !!(flags(item?.item ?? item).chant || from?.data?.flags?.[ID]?.chant); };
  const nowOf = (activity) => { const c = CHANTED.get(actorOf(activity)?.uuid); return c && c.item === activity?.item?.id && c.activity === activity?.id && Date.now() - c.at < 180000 ? c : null; };
  /** «If you lose concentration, the cursed energy spent on the technique is wasted». */
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, said = actor?.documentName === "Actor" ? chantOf(actor) : null;
    if (!said || !isActiveGM() || options?.jjkRewind || !effect.statuses?.has?.("concentrating") || !chantFocus(effect) || said.released) return;
    await actor.unsetFlag(ID, "chanting");
    if (game.combat?.started && game.combat.round > (said.round ?? 0) + 1) return;
    if (said.cost > 0) await d.spendCE(actor, said.cost, effect.name);
    await chat(actor, `<p>${t("Payoff.Wasted", { n: said.cost })}</p>`);
  });
  Hooks.on("midi-qol.preAttackRollConfig", quiet("chanting", (workflow) => { if (nowOf(workflow?.activity)?.attack) workflow.advantage = true; }));
  Hooks.on("dnd5e.preRollAttackV2", quiet("chanting", (config) => { const now = nowOf(config?.subject); if (now?.attack) config.advantage = true; }));
  Hooks.on("dnd5e.rollAttackV2", quiet("chanting", (_rolls, data) => { const now = nowOf(data?.subject); if (now) now.attack = false; }));
  Hooks.on("preCreateActiveEffect", quiet("chanting", (effect) => {
    const item = originItem(effect), now = CHANTED.get(item?.actor?.uuid);
    if (!now || now.option !== "duration" || now.item !== item.id || Date.now() - now.at > 60000 || dealsDamage(item.system?.activities?.get?.(now.activity)) || flags(effect).chantMark) return;
    const was = effect.toObject().duration ?? {}, longer = Object.fromEntries(["value", "rounds", "turns", "seconds"].filter((key) => Number(was[key]) > 0).map((key) => [`duration.${key}`, 2 * Number(was[key])]));
    if (Object.keys(longer).length) effect.updateSource(longer);
  }));

  /* ---- damage: Chanting, Unblockable Blows, the poison on a blade, the types that change ---- */
  const USED = new Set();
  Hooks.on("dnd5e.preRollDamageV2", quiet("payoff damage", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls ?? [], now = nowOf(activity);
    if (!actor || !rolls.length) return;
    if (now?.damage) { now.damage = false; for (const roll of rolls) roll.parts = (roll.parts ?? []).map(doubledDice); }
    const worn = Number(flags(activity.item).toolWorn) || 0;
    if (worn && activity.type === "attack") (rolls[0].parts ??= []).push(`-${worn}`);
    if (activity.type === "attack" && isUnarmed(activity)) for (const e of live(actor, (f) => f.unarmedDice)) { const { formula, type } = flags(e).unarmedDice; rolls.push({ parts: [formula], options: { type, types: [type] } }); }
    const turned = live(actor, (f) => f.turnsInto)[0], types = turned && (flags(turned).from ?? []);
    if (!turned) return;
    let hit = false;
    for (const roll of rolls) { const type = roll.options?.type ?? roll.options?.types?.[0]; if (types.includes(type)) { hit = true; roll.options = { ...roll.options, type: flags(turned).turnsInto, types: [flags(turned).turnsInto] }; } }
    if (hit) later("damage type", turned.delete());
  }));
  Hooks.on("dnd5e.preRollAttackV2", quiet("worn tool", (config) => { const worn = Number(flags(config?.subject?.item).toolWorn) || 0; if (worn && config.rolls?.[0]) (config.rolls[0].parts ??= []).push(`-${worn}`); }));
  const sourceOf = (options) => d.sourceActivity(options);
  Hooks.on("dnd5e.preCalculateDamage", quiet("payoff resistance", (actor, damages, options) => {
    if (!Array.isArray(damages) || !options) return;
    const activity = sourceOf(options), user = actorOf(activity), now = nowOf(activity);
    if (!user) return;
    const soften = (types) => { if (options.downgrade !== true) options.downgrade = new Set([...(options.downgrade instanceof Set ? options.downgrade : []), ...types]); };
    // «only the first gains the benefits»: the damage of the first card.
    if (now && (!now.card || now.card === options.originatingMessage?.id)) { now.card ??= options.originatingMessage?.id; soften(damages.map((x) => x.type)); }
    const blow = isMelee(activity) ? live(user, (f) => f.unblockable).sort((a, b) => flags(b).unblockable - flags(a).unblockable)[0] : null;
    if (!blow) return;
    const traits = actor.system?.traits ?? {}, has = (key, type) => ["all", type].some((x) => new Set(traits[key]?.value ?? []).has(x)) && !blessed(traits[key], damages.find((x) => x.type === type));
    const soft = [];
    for (const x of damages) {
      if (!(x.value > 0)) continue;
      const way = blowAgainst({ resists: has("dr", x.type), immune: has("di", x.type), vulnerable: has("dv", x.type) }, flags(blow).unblockable);
      if (way === "double") x.value *= 2; else if (way) soft.push(x.type);
    }
    // A downgraded type drops its resistance, and its immunity becomes one.
    if (soft.length) soften(soft);
    for (const e of live(user, (f) => f.unblockable)) USED.add(e.uuid);
  }));
  /** A magical hit passes the resistances that only stop what is not. */
  const blessed = (trait, damage) => [...(trait?.bypasses ?? [])].some((p) => damage?.properties?.has?.(p)) && CONFIG.DND5E?.damageTypes?.[damage.type]?.isPhysical;
  const done = (user) => { const ids = live(user, (f) => f.unblockable).filter((e) => USED.delete(e.uuid)).map((e) => e.id); if (ids.length) later("unblockable", viaTech("payoffSpent", { actorUuid: user.uuid, ids })); };
  GM_EXTRA.payoffSpent = async ({ actorUuid, ids = [] }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), gone = live(actor, (f) => f.unblockable || f.coats).filter((e) => ids.includes(e.id)).map((e) => e.id);
    if (gone.length) await actor.deleteEmbeddedDocuments("ActiveEffect", gone);
    return gone.length > 0;
  };
  TECH_ACTIONS.add("payoffSpent");
  async function strikes(activity, target) {
    const user = actorOf(activity);
    if (!user) return;
    done(user);
    const coat = flags(activity.item).coated, on = coat && activity.type === "attack" ? user.effects?.find?.((e) => liveWard(e) && flags(e).coats && originItem(e)?.id === activity.item.id) : null, save = on && activity.item.system.activities.get(coat.save);
    if (!save) return;
    await viaTech("payoffSpent", { actorUuid: user.uuid, ids: [on.id] });
    await offer(user, save, { against: target.uuid, text: t("Payoff.Coated", { name: esc(target.name), item: esc(activity.item.name) }) });
  }
  // An immunity leaves 0 damage, and it was a hit all the same.
  onHook("dnd5e.applyDamage", async (target, amount, options) => { if (!d.midiActive() && Number(amount) >= 0 && options && !options.midiUndo) { const activity = sourceOf(options); if (activity && actorOf(activity)?.isOwner) await strikes(activity, target); } });
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    const hit = [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])].map(docOf)[0];
    if (!workflow?.aborted && hit?.actor && workflow.activity?.type === "attack") later("payoff hit", strikes(workflow.activity, hit.actor));
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), feet = isMelee(activity) ? live(actor, (f) => f.meleeReach && (!f.meleeReach.item || f.meleeReach.item === baseName(activity.item)) && (!f.meleeReach.technique || f.meleeReach.technique === flags(activity.item).technique)).reduce((n, e) => n + flags(e).meleeReach.feet, 0) : 0;
    if (feet && activity.updateSource) updateActivity(actor, activity, { "range.value": String((Number(activity.range?.value) || Number(activity.range?.reach) || 5) + feet), "range.units": "ft", "range.override": true });
  }, { priority: -58, label: "longer reach" });

  /* ---- cursed tools that are sealed, worn down or broken ---- */
  const toolsOf = (actor, most = 5) => [...(actor?.items ?? [])].filter((i) => toolGrade(i) && toolGrade(i) <= most && !flags(i).sealedTool && (Number(i.system.quantity ?? 1) || 0) > 0);
  const gradeName = (item) => t(`Payoff.Grade.${toolGrade(item)}`);
  const askTool = (activity, actor, list, note = () => "") => (list.length ? pickOne(activity, t("Payoff.WhichTool", { name: actor.name }), list.map((i) => ({ value: i.uuid, label: i.name, note: note(i), figure: gradeName(i) }))) : (refuse("Payoff.NoTool", { name: actor.name }), null));
  async function seal(item, effect, breaks) {
    const sys = item.system, was = { effect: effect.uuid, magic: sys.magicalBonus ?? null, attuned: !!sys.attuned, mgc: new Set(sys.properties ?? []).has("mgc"), off: [...(item.effects ?? [])].filter((e) => e.transfer && !e.disabled).map((e) => e.id), breaks };
    await item.update({ [`flags.${ID}.sealedTool`]: was, ...(was.magic ? { "system.magicalBonus": null } : {}), ...(breaks && was.attuned ? { "system.attuned": false } : {}), ...(was.mgc ? { "system.properties": [...sys.properties].filter((p) => p !== "mgc") } : {}) }, { jjkSeal: true });
    if (was.off.length) await item.updateEmbeddedDocuments("ActiveEffect", was.off.map((_id) => ({ _id, disabled: true })));
  }
  async function unseal(item, undone = false) {
    const was = flags(item).sealedTool;
    if (!was) return;
    await item.update({ [`flags.${ID}.-=sealedTool`]: null, ...(was.magic ? { "system.magicalBonus": was.magic } : {}), ...(undone && was.breaks && was.attuned ? { "system.attuned": true } : {}), ...(was.mgc ? { "system.properties": [...new Set([...(item.system.properties ?? []), "mgc"])] } : {}) }, { jjkSeal: true });
    const off = (was.off ?? []).filter((id) => item.effects.get(id));
    if (off.length) await item.updateEmbeddedDocuments("ActiveEffect", off.map((_id) => ({ _id, disabled: false })));
  }
  onHook("createActiveEffect", async (effect) => {
    const actor = effect?.parent, f = flags(effect);
    if (!isActiveGM() || actor?.documentName !== "Actor" || !(f.sealsTools || f.sealsOne || f.breaksOne)) return;
    const caster = originActor(effect), pick = flags(caster).toolPick, mine = pick?.target === actor.uuid ? actor.items.get(pick.item) : null;
    if (f.sealsTools && !hasFeatureNamed(caster, f.sealsTools)) return;
    const list = f.sealsTools ? toolsOf(actor) : mine ? [mine] : [];
    if (f.breaksOne) { if (mine && flags(mine).basicStrike) await breakLimb(actor, caster, effect, pick.with); else if (mine) await crumble(mine, caster, originItem(effect)?.uuid); return; }
    for (const item of list) if (!flags(item).sealedTool) await seal(item, effect, !!f.sealsOne);
    if (list.length) await chat(actor, `<p>${t("Payoff.Sealed", { name: esc(actor.name), list: esc(list.map((i) => i.name).join(", ")) })}</p>`);
  });
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent, f = flags(effect);
    if (!isActiveGM() || actor?.documentName !== "Actor" || !(f.sealsTools || f.sealsOne)) return;
    for (const item of [...actor.items]) if (flags(item).sealedTool?.effect === effect.uuid) await unseal(item, !!options?.jjkRewind);
  });
  // A sealed tool is an ordinary weapon or armor: it still hits, and nothing else of it works.
  onHook("dnd5e.preUseActivity", (activity) => (flags(activity?.item).sealedTool && !(activity.item.type === "weapon" && activity.type === "attack" && !Number(flags(activity.item).ceCosts?.[activity.id])) ? refuse("Payoff.IsSealed", { item: activity.item.name }) : undefined), { priority: -92, label: "sealed tool", anyUse: true });
  Hooks.on("preUpdateItem", quiet("sealed tool", (item, changes, options) => { if (flags(item).sealedTool && !options?.jjkSeal && foundry.utils.getProperty(changes ?? {}, "system.attuned")) { foundry.utils.setProperty(changes, "system.attuned", false); refuse("Payoff.IsSealed", { item: item.name }); } }));
  /** The user says which tool; its grade makes the save harder. */
  before("jjkTool", (activity) => !!own(activity, "sealsTool"), async (activity) => {
    const token = targets()[0];
    if (!token) return void refuse("Payoff.NoTarget");
    return askTool(activity, token.actor, toolsOf(token.actor).filter((i) => i.system.equipped !== false), (i) => t("Payoff.Penalty", { n: 2 * (5 - toolGrade(i)) }));
  }, (activity, uuid) => {
    const item = get(uuid), actor = actorOf(activity);
    if (!item) return refuse("Payoff.NoTarget");
    later("tool", actor.setFlag(ID, "toolPick", { target: item.actor.uuid, item: item.id }));
    // −2 to the save for each grade is the same as +2 to the DC against that one creature.
    updateActivity(actor, activity, { "save.dc.calculation": "", "save.dc.formula": String(ceDC(actor) + 2 * (5 - toolGrade(item))) });
    return undefined;
  });
  async function crumble(item, by, cause) {
    await item.update({ "system.quantity": 0, "system.equipped": false, ...(item.system.attuned ? { "system.attuned": false } : {}), [`flags.${ID}.toolGone`]: true },
      { jjkSeal: true, jjkCause: cause, jjkWas: { "system.quantity": item.system.quantity ?? 1, "system.equipped": item.system.equipped ?? true, "system.attuned": !!item.system.attuned, [`flags.${ID}.toolGone`]: false } });
    await chat(by ?? item.actor, `<p>${t("Payoff.Gone", { item: esc(item.name), name: esc(item.actor.name) })}</p>`);
  }
  onHook("dnd5e.preUseActivity", (activity) => (flags(activity?.item).toolGone && Number(activity.item.system.quantity) === 0 ? refuse("Payoff.IsGone", { item: activity.item.name }) : undefined), { priority: -92, label: "broken tool" });
  before("jjkDust", (activity) => row(activity, "dusts") !== undefined, async (activity) => {
    const token = targets()[0];
    if (!token) return void refuse("Payoff.NoTarget");
    return askTool(activity, token.actor, toolsOf(token.actor, row(activity, "dusts")), (i) => t("Payoff.Now", { n: wornTool(i.system.magicalBonus, Number(flags(i).toolWorn) || 0).bonus }));
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity); if (usage?.jjkDust && row(activity, "dusts") !== undefined && actor?.isOwner) await viaTech("wearTool", { actorUuid: actor.uuid, itemId: activity.item.id, activityId: activity.id, toolUuid: usage.jjkDust }); });
  GM_EXTRA.wearTool = async ({ actorUuid, itemId, activityId, toolUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), tool = await fromUuid(toolUuid).catch(() => null), most = flags(actor?.items?.get?.(itemId)).dusts?.[activityId];
    if (most === undefined || !toolGrade(tool) || toolGrade(tool) > most || !tool.actor) return false;
    const touches = (Number(flags(tool).toolWorn) || 0) + 1, left = wornTool(tool.system.magicalBonus, touches), armor = tool.type === "equipment" && Number(tool.system.armor?.value) > 0;
    await tool.update({ [`flags.${ID}.toolWorn`]: touches, ...(armor ? { "system.armor.value": Math.max(0, tool.system.armor.value - 1) } : {}) },
      { jjkCause: actor.items.get(itemId).uuid, jjkWas: { [`flags.${ID}.toolWorn`]: touches - 1, ...(armor ? { "system.armor.value": tool.system.armor.value } : {}) } });
    if (left.gone) await crumble(tool, actor, actor.items.get(itemId).uuid); else await chat(actor, `<p>${t("Payoff.Worn", { item: esc(tool.name), name: esc(tool.actor.name), n: left.bonus > 0 ? `+${left.bonus}` : left.bonus })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("wearTool");

  /* ---- Deconstruction: «10 cursed energy in the attempt of destroying a magical or cursed energy-filled object upon succeeding on a CE check» ---- */
  const loose = (value) => Number(/^loose:([1-5])$/.exec(String(value))?.[1]) || 0;
  before("jjkDissolve", (activity) => flags(activity?.item).dissolves === activity?.id && !!activity?.id, async (activity, actor) => {
    const holder = targets()[0]?.actor ?? actor, list = [...holder.items].filter((i) => magicRank(i) && !flags(i).sealedTool && (Number(i.system.quantity ?? 1) || 0) > 0 && i.id !== activity.item.id), dc = (n) => t("Payoff.DissolveDC", { dc: 5 * n });
    return pickOne(activity, t("Payoff.Dissolve", { name: holder.name }), [...list.map((i) => ({ value: i.uuid, label: i.name, note: dc(magicRank(i)), figure: t(`Payoff.Grade.${magicRank(i)}`) })),
      ...[1, 2, 3, 4, 5].map((n) => ({ value: `loose:${n}`, label: t("Payoff.Loose"), note: dc(n), figure: t(`Payoff.Grade.${n}`) }))]);
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity); if (usage?.jjkDissolve && flags(activity?.item).dissolves === activity.id && actor?.isOwner) await viaTech("dissolveTool", { actorUuid: actor.uuid, itemId: activity.item.id, what: usage.jjkDissolve }); });
  GM_EXTRA.dissolveTool = async ({ actorUuid, itemId, what }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), tool = loose(what) ? null : await fromUuid(what).catch(() => null), rank = loose(what) || magicRank(tool);
    if (!flags(actor?.items?.get?.(itemId)).dissolves || !rank || (!loose(what) && !tool?.actor)) return false;
    const roll = await new Roll(`1d20 + ${d.checkBonus(actor)}`).evaluate(), won = roll.total >= 5 * rank, gain = won && (loose(what) || toolGrade(tool)) ? 5 * rank : 0;
    await chat(actor, `<p>${t(won ? "Payoff.Dissolved" : "Payoff.Resisted", { name: esc(tool?.name ?? t("Payoff.Loose")), n: roll.total, dc: 5 * rank })}</p>${gain ? `<p>${t(loose(what) ? "Payoff.LooseGain" : "Payoff.DissolveGain", { n: gain })}</p>` : ""}`, { rolls: [roll] });
    if (won && tool) { await crumble(tool, actor, actor.items.get(itemId).uuid); if (gain) await d.spendCE(actor, -gain, t("Payoff.DissolveGain", { n: gain })); }
    return true;
  };
  TECH_ACTIONS.add("dissolveTool");
  /**
   * Weapon Breaker against an unarmed strike: «it is treated as a limb damaging effect using the Limb Damage table. Roll critical damage with your
   * weapon. If you deal the required damage, you break the limb. Either way, the target takes no damage and this feature cannot remove a limb».
   */
  async function breakLimb(target, caster, effect, weaponId) {
    const weapon = caster?.items?.get?.(weaponId), attack = [...(weapon?.system?.activities ?? [])].find((a) => a.type === "attack"), item = originItem(effect);
    await target.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
    const rolls = await attack?.rollDamage?.({ isCritical: true }, { configure: false }, { create: false });
    if (!rolls?.length) return void await chat(caster, `<p>${t("Payoff.NoCritical", { name: esc(target.name) })}</p>`);
    const die = await new Roll("1d6").evaluate(), limb = d.limbs.find((l) => l.roll === die.total) ?? d.limbs[0], total = rolls.reduce((n, r) => n + (Number(r.total) || 0), 0), needs = d.limbThreshold(target, limb), state = flags(target).limbs?.[limb.key] ?? "ok", breaks = needs > 0 && total >= needs && state === "ok";
    if (breaks) await d.setLimb(target, limb.key, "broken", { cause: "physical", source: item?.name ?? effect.name, item: item?.uuid ?? null });
    await chat(caster, `<p><strong>${esc(item?.name ?? effect.name)}</strong>: ${t(breaks ? "Payoff.LimbBroken" : "Payoff.LimbHolds", { name: esc(target.name), limb: t(`Limb.${limb.key}`), n: total, needs })}</p>`, { rolls: [die, ...rolls] });
  }
  /** Weapon Breaker: the weapon of the attack that it answers; a cursed tool needs one of its grade in the hand of who breaks it. */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = own(activity, "breaksWeapon");
    if (!actor?.isOwner) return undefined;
    const weapon = get(d.eventOf(activity)?.activity)?.item, held = [...actor.items].filter((i) => i.type === "weapon" && i.system.equipped && !flags(i).basicStrike && [...(i.system.activities ?? [])].some((a) => a.type === "attack")), best = Math.max(0, ...[...actor.items].filter((i) => i.type === "weapon" && i.system.equipped).map(toolGrade));
    if (weapon?.type !== "weapon" || !weapon.actor) { later("tool", actor.unsetFlag(ID, "toolPick")); return undefined; }
    if (toolGrade(weapon) > best) return refuse("Payoff.TooGood", { item: weapon.name });
    // The best tool in hand: the one whose critical damage a limb takes.
    later("tool", actor.setFlag(ID, "toolPick", { target: weapon.actor.uuid, item: weapon.id, with: held.sort((a, b) => toolGrade(b) - toolGrade(a))[0]?.id ?? null }));
    return undefined;
  }, { priority: -57, label: "weapon breaker" });

  /* ---- receipts ---- */
  // Quick Spender: «as an action, bonus action or free action on your turn».
  before("jjkPace", (activity) => !!d.receiptPace(activity)?.ask, (activity) => pickOne(activity, t("Payoff.Pace"), d.receiptPace(activity).ask.map((way) => ({ value: way, label: t(`Payoff.Way.${way}`) }))));
  const sizeName = (key) => { const s = CONFIG.DND5E?.actorSizes?.[key]; return s?.label ? game.i18n?.localize?.(s.label) ?? s.label : key; };
  before("jjkReceipt", (activity) => row(activity, "writesReceipt") !== undefined, (activity) => ask(activity, { content: `<label class="jjk-ink-pick"><span>${esc(t("Payoff.What"))}</span><input type="text" name="what" maxlength="80" autofocus></label><p>${esc(t("Payoff.NotThese"))}</p>`,
    check: (form) => (form.querySelector('input[name="what"]').value.trim() ? { text: sizeName(row(activity, "writesReceipt")) } : { blocked: true, text: t("Payoff.NeedsName") }), read: (form) => form.querySelector('input[name="what"]').value.trim() }));
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), size = row(activity, "writesReceipt");
    if (!size || !actor?.isOwner || !usage?.jjkReceipt) return;
    await actor.createEmbeddedDocuments("Item", [{ name: t("Payoff.Receipt", { name: usage.jjkReceipt, size: sizeName(size) }), type: "loot", img: activity.item.img, system: { quantity: 1 }, flags: { [ID]: { receipt: { size, name: usage.jjkReceipt } } } }], { jjkCause: activity.item.uuid });
    await chat(actor, `<p>${t("Payoff.Turned", { name: esc(usage.jjkReceipt) })}</p>`);
  });
  const receipts = (actor, size) => [...(actor?.items ?? [])].filter((i) => flags(i).receipt?.size === size && Number(i.system.quantity ?? 1) > 0);
  before("jjkBurn", (activity) => { const size = row(activity, "burnsReceipt"); return !!size && receipts(actorOf(activity), size).length > 0; }, (activity, actor) => pickOne(activity, t("Payoff.WhichReceipt"),
    [...receipts(actor, row(activity, "burnsReceipt")).map((i) => ({ value: i.id, label: i.name, figure: `×${Number(i.system.quantity ?? 1)}` })), { value: "-", label: t("Payoff.OtherReceipt"), note: t("Payoff.OtherNote") }]));
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), paper = usage?.jjkBurn && actor?.isOwner ? actor.items.get(usage.jjkBurn) : null;
    if (!paper || !flags(paper).receipt) return;
    if (Number(paper.system.quantity) > 1) await paper.update({ "system.quantity": Number(paper.system.quantity) - 1 }, { jjkCause: activity.item.uuid, jjkWas: { "system.quantity": Number(paper.system.quantity) } }); else await paper.delete({ jjkCause: activity.item.uuid });
  });

  /* ---- Parthenogenesis ---- */
  const eggOf = (actor) => live(actor, (f) => f.insectEgg)[0] ?? null;
  before("jjkDevoured", (activity) => !!activity?.id && flags(activity.item).egg?.lay === activity.id, (activity) => ask(activity, { content: inkGroup(t("Payoff.Egg"), inkStepper({ name: "n", label: t("Payoff.Devoured"), value: 0, max: 7, less: t("Ink.Less", { name: t("Payoff.Devoured") }), more: t("Ink.More", { name: t("Payoff.Devoured") }) }), { wide: true }),
    check: (form) => ({ text: t("Payoff.EggCost", { n: Math.max(1, 8 - (Number(form.querySelector('input[name="n"]').value) || 0)) }) }), read: (form) => Number(form.querySelector('input[name="n"]').value) || 0 }));
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).egg;
    if (!rule || !actor?.isOwner) return;
    if (rule.lay === activity.id) {
      const ac = ceDC(actor), hp = 2 * characterLevel(actor), old = eggOf(actor);
      if (old) await old.delete();
      await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Payoff.EggName", { ac, hp }), img: activity.item.img, origin: activity.item.uuid, transfer: false, duration: { rounds: 600, seconds: 3600 }, flags: { [ID]: { insectEgg: { ac, hp }, technique: "Disaster Vermin" } } })]);
      await chat(actor, `<p>${t("Payoff.EggLaid", { ac, hp })}</p>`);
    }
    if (rule.birth === activity.id) await viaTech("eggBirth", { actorUuid: actor.uuid });
  });
  onHook("dnd5e.preUseActivity", (activity) => { const rule = activity?.id && flags(activity.item).egg, actor = actorOf(activity); return rule?.birth === activity?.id && rule && !(eggOf(actor) && isDead(actor)) ? refuse("Payoff.NoEgg") : undefined; }, { priority: -91, label: "insect egg" });
  const isDead = (actor) => Number(actor?.system?.attributes?.hp?.value) <= 0 && (actor.type !== "character" || Number(actor.system.attributes.death?.failure) >= 3 || !!actor.statuses?.has?.("dead"));
  /** Alive again in another body: that share of its hit points, and nothing of what it wore. */
  async function rise(actor, effectIds, share) {
    const gone = [...actor.effects].filter((e) => !e.transfer && ["dead", "unconscious"].some((s) => e.statuses?.has?.(s))).map((e) => e.id), gear = [...actor.items].filter((i) => ["weapon", "equipment"].includes(i.type) && i.system.equipped && i.system.type?.value !== "natural").map((i) => i.id);
    await actor.deleteEmbeddedDocuments("ActiveEffect", [...new Set([...gone, ...effectIds])]);
    await actor.update({ "system.attributes.hp.value": Math.floor((Number(actor.system.attributes.hp.max) || 0) * share), ...(actor.type === "character" ? { "system.attributes.death.success": 0, "system.attributes.death.failure": 0 } : {}) });
    if (gear.length) await actor.updateEmbeddedDocuments("Item", gear.map((_id) => ({ _id, "system.equipped": false })));
  }
  GM_EXTRA.eggBirth = async ({ actorUuid }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), egg = eggOf(actor);
    if (!egg || !isDead(actor)) return false;
    await rise(actor, [egg.id], 0.5);
    await chat(actor, `<p>${t("Payoff.Born", { name: esc(actor.name) })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("eggBirth");
  const BORN = new Set();
  const died = async (actor) => {
    const egg = isActiveGM() && eggOf(actor), item = egg && isDead(actor) && !BORN.has(egg.uuid) ? [...actor.items].find((i) => flags(i).egg) : null, birth = item?.system.activities.get(flags(item).egg.birth);
    if (!birth) return;
    BORN.add(egg.uuid);
    await offer(actor, birth, { against: actor.uuid, text: t("Payoff.Hatches") });
  };
  onHook("updateActor", async (actor, changes) => { if (foundry.utils.hasProperty(changes ?? {}, "system.attributes")) await died(actor); });
  onHook("createActiveEffect", async (effect) => { if (effect?.parent?.documentName === "Actor" && effect.statuses?.has?.("dead")) await died(effect.parent); });

  /* ---- Regression ---- */
  const walksBack = (actor) => [...(actor?.items ?? [])].some((i) => flags(i).regress);
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const token = docOf(combat.combatant?.token), actor = combat.combatant?.actor;
    if (!token || !walksBack(actor)) return;
    const here = { x: token.x, y: token.y, elevation: Number(token.elevation) || 0, combat: combat.id, round: combat.round };
    await token.update({ [`flags.${ID}.turnStarts`]: [here, ...(flags(token).turnStarts ?? []).filter((p) => p.combat === combat.id && p.round < combat.round)].slice(0, 2) });
  });
  const startOf = (activity) => { const token = docOf(actorToken(actorOf(activity))); return { token, place: (flags(token).turnStarts ?? []).filter((p) => p.combat === game.combat?.id)[row(activity, "regress")] ?? null }; };
  onHook("dnd5e.preUseActivity", (activity) => (row(activity, "regress") !== undefined && game.combat?.started && !startOf(activity).place ? refuse("Payoff.NoStart") : undefined), { priority: -59, label: "regression" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    if (row(activity, "regress") === undefined || !actorOf(activity)?.isOwner) return;
    const { token, place } = startOf(activity);
    if (token && place) await token.update({ x: place.x, y: place.y, elevation: place.elevation });
  });

  /* ---- Sky Shape Improvement ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = own(activity, "spares"), ev = actor?.isOwner ? d.eventOf(activity) : null;
    if (ev) await viaTech("spareAll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, card: ev.card ?? null, roll: ev.roll ?? null });
  });
  GM_EXTRA.spareAll = async ({ actorUuid, itemUuid, card, roll }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = await fromUuid(itemUuid).catch(() => null);
    if (!flags(item).spares || item.actor?.uuid !== actorUuid) return false;
    const record = (card && d.rewind.record(card)) || (roll && d.rewind.useOfRoll({ type: "save", at: roll.at }, actorUuid));
    const names = [];
    if (record) for (const uuid of d.rewind.hurtBy(record, 0)) { await d.rewind.settle(record, uuid, 0, { by: itemUuid }); names.push(get(uuid)?.name); }
    await chat(actor, `<p>${t(names.length ? "Payoff.Spared" : "Payoff.SpareNone", { list: esc(names.filter(Boolean).join(", ")) })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("spareAll");

  /* ---- Additional Formulae ---- */
  const scoreName = (key) => { const label = CONFIG.DND5E?.abilities?.[key]?.label ?? key; return game.i18n?.localize?.(label) ?? label; };
  before("jjkSwap", (activity) => !!own(activity, "swapScores"), (activity, actor) => pickOne(activity, t("Payoff.Swap"), [["str", "dex"], ["str", "con"], ["dex", "con"]].map(([a, b]) => ({ value: `${a}.${b}`, label: `${scoreName(a)} ↔ ${scoreName(b)}`, figure: `${actor.system.abilities[a].value} ↔ ${actor.system.abilities[b].value}` }))));
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = own(activity, "swapScores");
    if (!actor?.isOwner || !usage?.jjkSwap) return;
    const [a, b] = usage.jjkSwap.split("."), old = live(actor, (f) => f.swappedScores).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    const score = (key) => Number(actor.system.abilities[key].value) || 10, change = (key, value) => ({ key: `system.abilities.${key}.value`, mode: 5, value: String(value), priority: 50 });
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `${scoreName(a)} ↔ ${scoreName(b)}`, img: activity.item.img, origin: activity.item.uuid, transfer: false, changes: [change(a, score(b)), change(b, score(a))], duration: { rounds: 10, seconds: 60 }, flags: { [ID]: { swappedScores: true } } })]);
  });
  const typeName = (key) => { const label = CONFIG.DND5E?.damageTypes?.[key]?.label ?? key; return game.i18n?.localize?.(label) ?? label; };
  before("jjkType", (activity) => !!activity?.id && flags(activity.item).turnsDamage?.activity === activity.id, (activity) => pickOne(activity, t("Payoff.Element"), flags(activity.item).turnsDamage.types.map((key) => ({ value: key, label: typeName(key) }))));
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).turnsDamage;
    if (!rule || rule.activity !== activity.id || !actor?.isOwner || !usage?.jjkType) return;
    const old = live(actor, (f) => f.turnsInto).map((e) => e.id);
    if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Payoff.Turns", { type: typeName(usage.jjkType) }), img: activity.item.img, origin: activity.item.uuid, transfer: false, duration: { rounds: 1 }, flags: { [ID]: { turnsInto: usage.jjkType, from: rule.types } } })]);
  });

  /* ---- Entropy ---- */
  before("jjkEntropy", (activity) => !!own(activity, "entropy"), (activity, actor) => {
    const world = live(actor, (f) => f.cosmicGenesisDuration)[0], had = flags(world).entropy ?? {};
    if (!world) return void refuse("Payoff.NoWorld");
    return ask(activity, { content: `${inkGroup(t("Payoff.Entropy"), [["range", 30 + 10 * (had.range || 0) < 120, `${30 + 10 * (had.range || 0)} → ${Math.min(120, 40 + 10 * (had.range || 0))}`], ["rule", (had.rules?.length ?? 0) < 3, `${had.rules?.length ?? 0}/3`], ["round", true, "+1"]].map(([key, ok, figure]) => inkCard({ type: "radio", name: "one", value: key, label: t(`Payoff.World.${key}`), figure, disabled: !ok })).join(""))}<div data-when="one=rule"><label class="jjk-ink-pick"><span>${esc(t("Payoff.MinorRule"))}</span><input type="text" name="text" maxlength="160"></label></div>`,
      check: (form) => (checked(form, "one") ? { text: "" } : { blocked: true, text: t("Payoff.ChooseOne") }), read: (form) => ({ what: checked(form, "one"), text: form.querySelector('input[name="text"]').value.trim() }) });
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = own(activity, "entropy"), said = usage?.jjkEntropy, world = live(actor, (f) => f.cosmicGenesisDuration)[0];
    if (!actor?.isOwner || !said || !world) return;
    const had = flags(world).entropy ?? {}, now = { range: (had.range || 0) + (said.what === "range" ? 1 : 0), rules: [...(had.rules ?? []), ...(said.what === "rule" ? [said.text || t("Payoff.World.rule")] : [])] }, time = world.toObject().duration ?? {};
    const longer = said.what !== "round" ? {} : Number(time.value) > 0 ? { "duration.value": Number(time.value) + (time.units === "seconds" ? 6 : 1) } : { ...(Number(time.rounds) ? { "duration.rounds": Number(time.rounds) + 1 } : {}), ...(Number(time.seconds) ? { "duration.seconds": Number(time.seconds) + 6 } : {}) };
    await world.update({ [`flags.${ID}.entropy`]: now, ...longer });
    await chat(actor, `<p>${t(`Payoff.Said.${said.what}`, { feet: 30 + 10 * now.range, text: esc(now.rules.at(-1) ?? ""), n: now.rules.length })}</p>`);
  });

  /* ---- Joint Bankruptcy ---- */
  before("jjkBankrupt", (activity) => !!own(activity, "bankrupts"), async (activity, actor) => {
    const list = d.insideOwnDomain(actor);
    if (!list) return void refuse("Payoff.NoDomain");
    if (!list.length) return void refuse("Payoff.Nobody");
    const states = [["3", t("Payoff.Rolls")], ["1", t("Payoff.Jackpot")], ["2", t("Payoff.Bankrupt")], ["0", t("Payoff.Out")]], step = t("Payoff.Expectation");
    return ask(activity, { width: 560, content: `<p>${esc(t("Payoff.EachRolls"))}</p>${inkTable(t("Payoff.Creature"), states, list.map((tk) => ({ key: tk.id, label: tk.name, state: Number(tk.actor.system?.attributes?.hp?.value) > 0 ? 3 : 0 })))}${inkGroup(t("Payoff.EachBet"), inkStepper({ name: "bonus", label: step, value: 0, max: 19, less: t("Ink.Less", { name: step }), more: t("Ink.More", { name: step }) }), { wide: true })}`, read: (form) => ({ ...Object.fromEntries(list.map((tk) => [tk.id, Number(checked(form, tk.id)) || 0])), bonus: Number(form.querySelector('input[name="bonus"]')?.value) || 0 }) });
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = own(activity, "bankrupts"); if (actor?.isOwner && usage?.jjkBankrupt) await viaTech("bankrupt", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, results: usage.jjkBankrupt }); });
  /** One creature plays: the event, the multiplier and its Jackpot dice, with the rules of Idle Death Gamble. */
  async function gamble(bonus) {
    const bet = await new Roll(`1d20 + ${bonus}`).evaluate(), event = pachinkoEvent(bet.total), end = await new Roll(`1d20 + ${bonus}`).evaluate(), x = pachinkoMultiplier(end.total), rolls = [bet, end];
    let won = x.rainbow, last = null;
    for (let i = 0; !won && i <= x.multiplier; i++) { const dice = await new Roll(`3d${event.die}`).evaluate(); rolls.push(dice); last = dice.dice[0].results.map((r) => r.result); won = jackpotTriple(last); }
    return { won, rolls, text: x.rainbow ? t("Payoff.Rainbow") : t("Payoff.Played", { die: event.die, n: rolls.length - 2, last: (last ?? []).join("-") }) };
  }
  GM_EXTRA.bankrupt = async ({ actorUuid, itemUuid, results = {} }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = await fromUuid(itemUuid).catch(() => null), list = flags(item).bankrupts && item.actor?.uuid === actorUuid ? d.insideOwnDomain(actor) : null, lines = [], rolls = [], bonus = Math.max(0, Math.min(19, Math.floor(Number(results.bonus) || 0)));
    for (const tk of list ?? []) {
      let how = Number(results[tk.id]) || 0, played = null;
      const value = d.energyOf(tk.actor);
      if (!how) continue;
      if (how === 3) { played = await gamble(bonus); rolls.push(...played.rolls); how = played.won ? 1 : 2; }
      if (value !== null) await d.setCE(tk.actor, how === 1 ? value + 10 : 0);
      if (how === 2) await tk.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Finish.NoRegainName"), img: item.img, origin: itemUuid, transfer: false, duration: { rounds: 10, seconds: 60 }, flags: { [ID]: { noRegain: true } } })]);
      lines.push(`${t(how === 1 ? "Payoff.Won" : "Payoff.Lost", { name: esc(tk.name) })}${played ? ` <small>${played.text}</small>` : ""}`);
    }
    if (lines.length) await chat(actor, `<ul>${lines.map((x) => `<li>${x}</li>`).join("")}</ul>`, rolls.length ? { rolls } : {});
    return lines.length > 0;
  };
  TECH_ACTIONS.add("bankrupt");

  /* ---- Long Lasting Medicine ---- */
  Hooks.on("preCreateActiveEffect", quiet("long medicine", (effect) => {
    if (!flags(effect).stopsDamageOverTime || effect.parent?.documentName !== "Actor" || !hasFeatureNamed(originActor(effect), "Long Lasting Medicine")) return;
    effect.updateSource({ duration: Number(game.release?.generation) >= 14 ? { value: 86400, units: "seconds" } : { seconds: 86400 }, [`flags.${ID}.stabilizes`]: true });
  }));

  return {
    isDead, rise, crumble,
    /** Parthenogenesis: what its cost loses for the creatures devoured. */
    lessCost: (activity, usage) => (usage?.jjkForm?.cost === 1 && flags(activity?.item).wearsDevoured?.activity === activity?.id ? 1 : activity?.id && flags(activity.item).egg?.lay === activity.id ? Math.min(7, Math.max(0, Number(usage?.jjkDevoured) || 0)) : 0),
    /** The save of a chanted technique is made at disadvantage. Every client reads it from the sheet of its user. */
    chanted: (source, item, activityId) => { const c = chantOf(source); return !!c && !!activityId && c.item === item?.id && c.activity === activityId && (c.released || live(source, (f) => f.chantMark).length > 0); }
  };
}
