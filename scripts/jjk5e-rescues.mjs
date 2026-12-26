/**
 * JJK5e — uses that only left a mark, and now have their result (3.59): the escape with a companion, the mount and its rider, a sundered item,
 * the second body of Maximum: Backup, and the Living Prison against what wants its body. jjk5e.js calls connectRescues once.
 *
 * On an item, flags.jjk5e:
 *   escapes  { activity, ally: 1 }                 after that reaction its user and one of their summons move, as far as the summon walks
 *   mounts   [activityIds]                         mounting: the targeted creature is the mount
 *   backup   { activity }                          a body is ready: whoever prepared it wakes up in it after dying
 *   prison   { [activityId]: "consume" | "resist" }   proficiency + Constitution against a DC that the table says
 *   sunder   activityId                            chooses the item and makes the melee attack that hits it
 * On an effect: riddenBy uuid (the mount: its owner is not the rider), backupBody { scene, x, y }.
 */
import { askInk, inkCard, inkGroup, inkPick, inkStepper } from "./jjk5e-ink-forms.mjs";
import { isProp } from "./jjk5e-base.mjs";

/** What is left of an item that was hit: { lost, left, broken, gone }. V.6, Sunder: at half or less it is broken; under 0 it may be destroyed. Pure. */
export function sundered({ damage, hardness = 0, hp, max, spare = false }) {
  const lost = Math.max(0, Math.floor(Number(damage) || 0) - Math.max(0, Number(hardness) || 0)), rest = Math.max(0, (Number(hp) || 0) - lost), gone = lost > 0 && rest <= 0 && !spare;
  const left = rest <= 0 && lost > 0 && spare ? 1 : rest;
  return { lost, left, gone, broken: !gone && lost > 0 && left <= (Number(max) || 0) / 2 };
}
/** How far a creature moves in a turn with its best speed, in feet. Pure. */
export const bestSpeed = (actor) => Math.max(0, ...["walk", "fly", "swim", "climb", "burrow"].map((key) => Number(actor?.system?.attributes?.movement?.speeds?.[key] ?? actor?.system?.attributes?.movement?.[key]) || 0));

export function connectRescues(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, actorToken, feetBetween, places, summonTokens, offer, runners, swing, aim, payoffs, saveActivity, damageSource, midiActive, reactionSpent, spendReaction } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor && !isProp(tk)), home = (actor) => docOf(actorToken(actor));
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].find((x) => x.checked)?.value ?? null, num = (form, name) => Number(form.querySelector(`input[name="${name}"]`)?.value) || 0;
  const step = (name, label, more) => inkStepper({ name, label, less: t("Ink.Less", { name: label }), more: t("Ink.More", { name: label }), ...more });
  const DOWN = ["incapacitated", "unconscious", "stunned", "paralyzed", "petrified", "dead"], isDown = (actor) => DOWN.some((s) => actor?.statuses?.has?.(s)) || Number(actor?.system?.attributes?.hp?.value) <= 0;

  /* ---- Swift Escape: «you are moved to an unoccupied space that you can see within your companion's movement speed, where you reappear with the shikigami» ---- */
  async function escape(actor, item) {
    const rule = flags(item).escapes, own = home(actor), list = rule ? summonTokens(actor).filter((tk) => Number(tk.actor?.system?.attributes?.hp?.value) > 0) : [];
    if (!rule || !own?.parent) return false;
    if (!list.length) { refuse("Rescue.NoCompanion", { name: item.name }); return false; }
    const id = list.length === 1 ? list[0].id : await askInk({ title: item.name, action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Rescue.WhoCarries"), list.map((tk, i) => inkCard({ type: "radio", name: "ally", value: tk.id, label: tk.name, figure: t("Rescue.Feet", { n: bestSpeed(tk.actor) }), checked: !i })).join("")), read: (form) => checked(form, "ally") });
    const ally = list.find((tk) => tk.id === id), feet = bestSpeed(ally?.actor), to = ally && feet > 0 ? await places().pick(own, { feet, title: item.name }) : null;
    return to ? !!await viaTech("escapeMove", { actorUuid: actor.uuid, itemId: item.id, ally: ally.uuid, x: to.x, y: to.y }) : false;
  }
  GM_EXTRA.escapeMove = async ({ actorUuid, itemId, ally: uuid, x, y }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), own = home(actor), ally = get(uuid), feet = bestSpeed(ally?.actor);
    if (!flags(item).escapes || !own?.parent || ally?.parent !== own.parent || !summonTokens(actor).some((tk) => tk.id === ally.id) || ![x, y].every(Number.isFinite)) return false;
    const size = Number(own.parent.grid?.size) || 100, w = (Number(own.width) || 1) * size, h = (Number(own.height) || 1) * size, to = places().landing(own, { x: x + w / 2, y: y + h / 2 });
    if (places().problem(own, to, { feet })) return false;
    await own.update({ x: to.x, y: to.y }, { animate: false, teleport: true });
    // The companion beside them: the first free space around.
    const aw = (Number(ally.width) || 1) * size, ah = (Number(ally.height) || 1) * size, ring = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    for (const [dx, dy] of ring) {
      const beside = places().landing(ally, { x: to.centre.x + dx * (w + aw) / 2, y: to.centre.y + dy * (h + ah) / 2 });
      if (places().problem(ally, beside)) continue;
      await ally.update({ x: beside.x, y: beside.y }, { animate: false, teleport: true });
      break;
    }
    return true;
  };
  TECH_ACTIONS.add("escapeMove");

  /* ---- Mounted Combatant ---- */
  const riding = (actor) => [...(actor?.effects ?? [])].find((e) => liveWard(e) && flags(e).mountedSize) ?? null;
  const ridden = (uuid) => [...(canvas?.scene?.tokens ?? [])].filter((tk) => tk.actor).flatMap((tk) => [...tk.actor.effects].filter((e) => flags(e).riddenBy === uuid).map((e) => ({ token: tk, effect: e })));
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || !flags(activity.item).mounts?.includes(activity.id) || !actor?.isOwner) return;
    const mount = marks().find((tk) => tk.actor.uuid !== actor.uuid && feetBetween(home(actor), tk) <= 5);
    if (mount) await viaTech("mountUp", { actorUuid: actor.uuid, itemId: activity.item.id, mount: mount.uuid }); else ui.notifications.info(t("Rescue.NoMount"));
  });
  GM_EXTRA.mountUp = async ({ actorUuid, itemId, mount }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), body = get(mount)?.actor;
    if (!flags(item).mounts || !body || body.uuid === actorUuid) return false;
    for (const { token, effect } of ridden(actorUuid)) await token.actor.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
    await body.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Rescue.Mount", { name: actor.name }), img: item.img, origin: item.uuid, transfer: false, disabled: isDown(actor), changes: [{ key: "flags.midi-qol.superSaver.dex", mode: 0, value: "1", priority: 20 }], flags: { [ID]: { riddenBy: actorUuid } } })]);
    return true;
  };
  TECH_ACTIONS.add("mountUp");
  // It lasts while its rider is mounted, and rests while its rider cannot act.
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!isActiveGM() || actor?.documentName !== "Actor") return;
    if (flags(effect).mountedSize && !riding(actor)) for (const { token, effect: e } of ridden(actor.uuid)) await token.actor.deleteEmbeddedDocuments("ActiveEffect", [e.id]);
    await rest(actor, effect);
  });
  const rest = async (actor, effect) => { if ([...(effect.statuses ?? [])].some((s) => DOWN.includes(s))) for (const { effect: e } of ridden(actor.uuid)) if (!!e.disabled !== isDown(actor)) await e.update({ disabled: isDown(actor) }); };
  onHook("createActiveEffect", async (effect) => { if (isActiveGM() && effect?.parent?.documentName === "Actor") await rest(effect.parent, effect); });

  /* ---- Maximum: Backup, as the Clone spell: «the original's soul transfers to the clone […] none of the original's equipment» ---- */
  const bodyOf = (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).backupBody) ?? null, WOKEN = new Set();
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).backup?.activity !== activity.id || !actor?.isOwner) return;
    // The body that is targeted, or the place where it is prepared.
    const corpse = marks().find((tk) => tk.actor.uuid !== actor.uuid && Number(tk.actor.system?.attributes?.hp?.value) <= 0), at = corpse ?? home(actor), old = bodyOf(actor);
    if (old) await old.delete();
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Rescue.BackupReady"), img: activity.item.img, origin: activity.item.uuid, transfer: false, flags: { [ID]: { backupBody: at?.parent ? { scene: at.parent.id, x: at.x, y: at.y, token: corpse?.id ?? null } : {} } } })]);
    await chat(actor, `<p>${t(corpse ? "Rescue.BackupBody" : "Rescue.BackupHere", { name: esc(corpse?.name ?? "") })}</p>`);
  });
  const died = async (actor) => {
    const effect = isActiveGM() && actor ? bodyOf(actor) : null;
    if (!effect || WOKEN.has(effect.uuid) || !payoffs().isDead(actor)) return;
    WOKEN.add(effect.uuid);
    await offer(actor, null, { against: actor.uuid, run: { name: "backup", effect: effect.uuid }, label: t("Rescue.Wake"), text: t("Rescue.Dies") });
  };
  onHook("updateActor", async (actor, changes) => { if (foundry.utils.hasProperty(changes ?? {}, "system.attributes")) await died(actor); });
  onHook("createActiveEffect", async (effect) => { if (effect?.parent?.documentName === "Actor" && effect.statuses?.has?.("dead")) await died(effect.parent); });
  runners.backup = (actor, { effect }) => viaTech("backupWake", { actorUuid: actor.uuid, effectUuid: effect });
  GM_EXTRA.backupWake = async ({ actorUuid, effectUuid }) => {
    const actor = get(actorUuid), effect = get(effectUuid), at = flags(effect).backupBody, own = home(actor);
    if (!at || effect.parent?.uuid !== actorUuid || !payoffs().isDead(actor)) return refuse("Rescue.NotDead");
    await payoffs().rise(actor, [effect.id], 1);
    const scene = game.scenes?.get?.(at.scene), here = own?.parent && scene?.id === own.parent.id;
    if (here && Number.isFinite(at.x)) await own.update({ x: at.x, y: at.y }, { animate: false, teleport: true });
    const corpse = at.token && scene?.tokens?.get?.(at.token);
    // The body that wakes up is no longer lying there: its token goes, and its sheet stays.
    if (corpse && Number(corpse.actor?.system?.attributes?.hp?.value) <= 0) await corpse.delete();
    await chat(actor, `<p>${t(here ? "Rescue.Woke" : "Rescue.WokeAway", { name: esc(actor.name), scene: esc(scene?.name ?? "") })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("backupWake");

  /* ---- Living Prison ---- */
  const jailer = (actor) => { const items = [...(actor?.items ?? [])], n = (Number(actor?.system?.attributes?.prof) || 0) + (Number(actor?.system?.abilities?.con?.mod) || 0); return { n, resists: items.some((i) => Object.values(flags(i).prison ?? {}).includes("resist")) }; };
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), kind = activity?.id && flags(activity.item).prison?.[activity.id];
    if (!kind || !actor?.isOwner) return;
    const { n } = jailer(actor), abilities = Object.entries(CONFIG.DND5E?.abilities ?? {}).slice(0, 6).map(([key, x]) => [key, x.label ?? key.toUpperCase()]);
    // The manual names neither the roll nor its DC: they are the ones of whatever is swallowed or takes over the body.
    const x = await askInk({ title: activity.item.name, width: 440, icon: "fas fa-dice-d20", action: t("Rescue.Roll"), cancel: t("Common.Cancel"),
      content: inkGroup(t("Rescue.Which"), ["save", "check"].map((key, i) => inkCard({ type: "radio", name: "roll", value: key, label: t(`Rescue.${key}`), checked: !i })).join("")) + inkPick("ability", t("Rescue.Ability"), abilities, "con") + inkGroup(t("Rescue.Asked"), step("dc", t("Rescue.DC"), { value: 15, min: 1, max: 40 })),
      check: (form) => ({ text: t(kind === "consume" ? "Rescue.Lower" : "Rescue.Bonus", { n, dc: num(form, "dc") - n }) }), read: (form) => ({ save: checked(form, "roll") !== "check", ability: form.querySelector('select[name="ability"]').value, dc: num(form, "dc") }) });
    if (!x) return;
    const target = x.dc - n, roll = [await (x.save ? actor.rollSavingThrow({ ability: x.ability, target }, { configure: false }, {}) : actor.rollAbilityCheck({ ability: x.ability, target }, { configure: false }, {}))].flat()[0], total = Number(roll?.total);
    if (!Number.isFinite(total)) return;
    const ok = total >= target;
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(`Rescue.${kind}${ok ? "Yes" : "No"}`, { total: kind === "consume" ? total : total + n, dc: kind === "consume" ? target : x.dc })}</p>`);
  });
  // What the module itself plays: a mind that takes another body.
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("living prison", (config, _dialog, message) => {
    const actor = config?.subject, jail = jailer(actor), activity = jail.resists && jail.n > 0 ? saveActivity(config, message) : null;
    if (activity && flags(activity.item).possess?.take === activity.id && config.rolls?.[0]) (config.rolls[0].parts ??= []).push(String(jail.n));
  }));

  /* ---- Sunder ---- */
  const worn = (actor) => [...(actor?.items ?? [])].filter((i) => ["weapon", "equipment", "tool", "container"].includes(i.type) && i.system?.equipped !== false && !flags(i).basicStrike && i.system?.type?.value !== "natural" && Number(i.system?.quantity ?? 1) > 0);
  async function sunder(activity) {
    const actor = actorOf(activity), token = marks()[0], own = home(actor);
    if (!token) return refuse("Rescue.NoTarget");
    const items = worn(token.actor);
    if (!items.length) return refuse("Rescue.NothingWorn", { name: token.name });
    const x = await askInk({ title: activity.item.name, width: 460, icon: "fas fa-hammer", action: t("Opening.Attack"), cancel: t("Common.Cancel"),
      content: inkGroup(t("Rescue.WhichItem", { name: token.name }), items.map((i, n) => inkCard({ type: "radio", name: "item", value: i.id, label: i.name, note: flags(i).objectHP ? t("Rescue.ItemHP", flags(i).objectHP) : "", checked: !n })).join("")) + inkGroup(t("Rescue.IfGone"), ["destroy", "spare"].map((key, n) => inkCard({ type: "radio", name: "end", value: key, label: t(`Rescue.${key}`), checked: !n })).join("")),
      read: (form) => ({ item: checked(form, "item"), spare: checked(form, "end") === "spare" }) });
    if (!x?.item) return false;
    // «Attempting to sunder an item provokes an attack of opportunity from the target.»
    if (own && !isDown(token.actor) && !(game.combat?.started && reactionSpent(token.actor))) await offer(token.actor, null, { against: own.uuid, run: { name: "opportunity" }, label: t("Rescue.Opportunity"), text: t("Rescue.Provokes", { name: esc(own.name) }) });
    BLOWS.delete(actor.uuid);
    await actor.setFlag(ID, "sunder", { target: token.actor.uuid, item: x.item, spare: x.spare, at: Date.now() });
    await aim([token.id]);
    return swing(actor, token, { n: 1, melee: true, paid: true });
  }
  runners.opportunity = async (actor, _run, token) => {
    if (game.combat?.started && reactionSpent(actor)) return refuse("Moment.No", { why: t("Moment.Why.reactionUsed") });
    if (!await swing(actor, token, { n: 1, melee: true })) return false;
    if (game.combat?.started) await spendReaction(actor);
    return true;
  };
  const pending = (attacker, target) => { const s = flags(attacker).sunder; return s && s.target === target?.uuid && Date.now() - s.at < 120000 ? s : null; };
  const isBlow = (activity) => activity?.type === "attack" && (activity.attack?.type?.value || (/R$/.test(String(activity.item?.system?.type?.value ?? "")) ? "ranged" : "melee")) === "melee";
  // It is for that one blow: another attack with the first one missed is an ordinary attack.
  const BLOWS = new Set();
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!flags(actor).sunder || !isBlow(activity) || !actor.isOwner) return;
    if (!BLOWS.has(actor.uuid)) { BLOWS.add(actor.uuid); return; }
    BLOWS.delete(actor.uuid);
    actor.unsetFlag(ID, "sunder").catch((err) => reportError("sunder", err));
  }, { priority: 40, label: "sunder" });
  // The blow is for the item: the creature takes nothing, and what it would have taken goes to the item.
  Hooks.on("dnd5e.preCalculateDamage", quiet("sunder", (target, damages, options) => {
    const { actor } = damageSource(options), s = actor && Array.isArray(damages) ? pending(actor, target) : null;
    if (!s || !isBlow(d.sourceActivity(options))) return;
    options.jjkSunder = { by: actor.uuid, n: Math.floor(damages.reduce((sum, x) => sum + (["healing", "temphp"].includes(x.type) ? 0 : Number(x.value) || 0), 0)) };
    for (const x of damages) x.value = 0;
  }));
  onHook("dnd5e.applyDamage", async (target, _amount, options) => { const hit = options?.jjkSunder; if (hit && !midiActive() && target.isOwner) await viaTech("sunderHit", { actorUuid: hit.by, damage: hit.n }); });
  Hooks.on("midi-qol.RollComplete", (workflow) => {
    const attacker = workflow?.actor, target = [...(workflow?.hitTargets?.documents ?? workflow?.hitTargets ?? [])].map(docOf)[0], s = attacker?.isOwner && !workflow.aborted && isBlow(workflow.activity) ? flags(attacker).sunder : null;
    if (!s) return;
    const damage = [...(workflow.damageRolls?.length ? workflow.damageRolls : [workflow.damageRoll].filter(Boolean))].reduce((n, r) => n + (Number(r.total) || 0), 0);
    Promise.resolve(target?.actor && pending(attacker, target.actor) ? viaTech("sunderHit", { actorUuid: attacker.uuid, damage }) : attacker.unsetFlag(ID, "sunder")).catch((err) => reportError("sunder", err));
  });
  /** GM: how hard that item is, and what it still holds. The manual gives no table: the numbers are the GM's, kept on the item. */
  GM_EXTRA.sunderHit = async ({ actorUuid, damage }) => {
    const actor = get(actorUuid), s = flags(actor).sunder, item = get(s?.target)?.items?.get?.(s.item), amount = Math.max(0, Math.floor(Number(damage) || 0));
    if (!isActiveGM() || !item) return false;
    await actor.unsetFlag(ID, "sunder");
    const was = flags(item).objectHP ?? { value: Number(item.system.hp?.value) || Number(item.system.hp?.max) || 10, max: Number(item.system.hp?.max) || 10, hardness: Number(item.system.hp?.dt) || 0 };
    const read = (form) => ({ hardness: num(form, "hardness"), value: Math.min(num(form, "hp"), num(form, "max")), max: num(form, "max") }), result = (x) => sundered({ damage: amount, hardness: x.hardness, hp: x.value, max: x.max, spare: s.spare });
    // Not awaited by whoever attacks: the GM can take their time.
    askInk({ title: t("Rescue.SunderTitle", { item: item.name }), width: 460, icon: "fas fa-hammer", action: t("Common.OK"), cancel: t("Common.Cancel"),
      content: inkGroup(t("Rescue.TheItem", { n: amount }), step("hardness", t("Rescue.Hardness"), { value: was.hardness, max: 99 }) + step("hp", t("Rescue.HP"), { value: was.value, min: 1, max: 999 }) + step("max", t("Rescue.MaxHP"), { value: was.max, min: 1, max: 999 }), { wide: true }),
      check: (form) => { const out = result(read(form)); return { text: t(out.gone ? "Rescue.WillBreak" : out.broken ? "Rescue.WillBeBroken" : "Rescue.WillHold", { n: out.lost, left: out.left }) }; }, read })
      .then((x) => (x ? settleItem(actor, item, x, result(x)) : null)).catch((err) => reportError("sunder", err));
    return true;
  };
  TECH_ACTIONS.add("sunderHit");
  async function settleItem(actor, item, x, out) {
    const cause = [...actor.items].find((i) => flags(i).optAction === "sunder")?.uuid, armor = item.type === "equipment" && Number(item.system.armor?.value) > 0, fresh = out.broken && !flags(item).sundered, was = { [`flags.${ID}.objectHP`]: flags(item).objectHP ?? null };
    // «It gains the broken condition (becomes -3 item)»: what wears a tool down already counts for its attacks, its damage and its armor.
    const change = { [`flags.${ID}.objectHP`]: { value: out.left, max: x.max, hardness: x.hardness }, ...(fresh ? { [`flags.${ID}.sundered`]: true, [`flags.${ID}.toolWorn`]: (Number(flags(item).toolWorn) || 0) + 3, ...(armor ? { "system.armor.value": Math.max(0, item.system.armor.value - 3) } : {}) } : {}) };
    if (fresh) Object.assign(was, { [`flags.${ID}.sundered`]: false, [`flags.${ID}.toolWorn`]: Number(flags(item).toolWorn) || 0, ...(armor ? { "system.armor.value": item.system.armor.value } : {}) });
    await item.update(change, { jjkCause: cause, jjkWas: was });
    if (out.gone) return payoffs().crumble(item, actor, cause);
    await chat(actor, `<p>${t(fresh ? "Rescue.Broken" : "Rescue.Damaged", { item: esc(item.name), name: esc(item.actor.name), n: out.lost, left: out.left, max: x.max })}</p>`);
    return true;
  }
  return { escape, sunder, sunderResult: sundered, mountOf: (actor) => ridden(actor?.uuid)[0]?.token ?? null };
}
