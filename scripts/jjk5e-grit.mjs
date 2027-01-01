/**
 * JJK5e — class features and techniques that act when somebody is hurt (3.49): Lock In, the Strength of Focus, Coup de Grace,
 * Sorcerer Hunter against concentration, and the swarm worn as a cloak. jjk5e.js calls connectGrit once.
 *
 * On an item, flags.jjk5e: standing { activity, effect } (asked at 0 hit points: 1 instead; `effect` must be active); lastBlow
 *   { formula, own } (temporary hit points for whoever reduces a creature to 0; own: only with this weapon); mundaneResistance;
 *   lockIn, coupDeGrace, insectCloak = activityId; huntsFocus true (Sorcerer Hunter).
 * On an effect, flags.jjk5e: strengthDamage "formula" (added to the melee damage that uses Strength); cloak { token }.
 * On an actor: coup { target, at }, hunted (when somebody with Sorcerer Hunter hurt it).
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { heightFeet } from "./jjk5e-base.mjs";
const GRIT_BPS = new Set(["bludgeoning", "piercing", "slashing"]);
/** «Each time you use this feature after the first, the DC increases by 5». Pure. */
export const lockInDC = (used) => 10 + 5 * Math.max(0, used);

export function connectGrit(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, deciders, damageSource, actorToken, feetBetween, activeGroups, endGroup } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.allApplicableEffects?.() ?? actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const withFlag = (actor, key) => [...(actor?.items ?? [])].find((i) => flags(i)[key]) ?? null;
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };

  /* ---- Focus: «You add your proficiency bonus to Strength based melee damage rolls» ---- */
  Hooks.on("dnd5e.preRollDamageV2", quiet("strength damage", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0];
    if (activity?.type !== "attack" || !roll || activity.attack?.type?.value !== "melee" || activity.ability !== "str") return;
    for (const e of live(actor, (f) => f.strengthDamage)) (roll.parts ??= []).push(String(flags(e).strengthDamage));
  }));

  /* ---- What keeps you standing: Inevitable Triumph, Grudge, Cling to Life, Squall… and Lock In: «If you drop to 0 hit points while you're focused and don't die outright» ---- */
  const dropped = new Set();
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    const next = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value");
    if (next === undefined || Number(next) > 0 || !(Number(actor.system?.attributes?.hp?.value) > 0) ) return;
    options.jjkDown = activeGroups(actor).includes("focus") ? "focus" : "down";
  });
  /** What can keep somebody on its feet at 0 hit points: Lock In while focused, and the features with `standing`. */
  const waysToStand = (actor, focused) => [...(actor?.items ?? [])].flatMap((item) => {
    const f = flags(item), id = f.standing?.activity ?? (focused ? f.lockIn : null), activity = id ? item.system?.activities?.get?.(id) : null;
    if (!activity || f.standing?.effect && !live(actor, (_f, e) => e.name === f.standing.effect).length) return [];
    if (f.standing && Number(item.system.uses?.max) > 0 && !(Number(item.system.uses.value) > 0)) return [];
    return [{ id: item.id, item, activity, save: f.lockIn === id }];
  });
  onHook("updateActor", async (actor, _changes, options) => {
    if (!options?.jjkDown || deciders(actor)[0] !== game.user?.id || dropped.has(actor.uuid)) return;
    const focused = options.jjkDown === "focus", ways = actor.statuses?.has?.("dead") ? [] : waysToStand(actor, focused);
    if (!ways.length) {
      Hooks.callAll("jjk5e.stayedDown", actor);
      return focused ? endGroup(actor, "focus") : undefined;
    }
    dropped.add(actor.uuid);
    try {
      const says = (id) => { const way = ways.find((x) => x.id === id); return t(way?.save ? "Grit.DC" : "Grit.Sure", { dc: lockInDC(Number(way?.item.system.uses?.spent) || 0) }); }, chosen = (form) => [...form.querySelectorAll('input[name="way"]')].find((x) => x.checked)?.value ?? ways[0].id;
      const id = await askInk({ title: ways.length > 1 ? t("Grit.Title") : ways[0].item.name, width: 420, action: t("Grit.Hold"), icon: "fas fa-fire", cancel: t("Grit.Fall"),
        content: `<p>${t("Grit.Ask", { name: esc(actor.name) })}</p>${ways.length > 1 ? inkGroup(t("Grit.With"), ways.map((x, n) => inkCard({ type: "radio", name: "way", value: x.id, label: x.item.name, checked: !n })).join("")) : ""}`,
        check: (form) => ({ text: says(chosen(form)) }), read: chosen });
      const way = ways.find((x) => x.id === id);
      if (way) await way.activity.use({}, { configure: false }, {});
    } finally {
      // The save is rolled after the use; whoever falls unconscious loses the focus.
      setTimeout(() => { dropped.delete(actor.uuid); if (!(Number(actor.system?.attributes?.hp?.value) > 0)) Hooks.callAll("jjk5e.stayedDown", actor); if (focused && !(Number(actor.system?.attributes?.hp?.value) > 0)) Promise.resolve(endGroup(actor, "focus")).catch((err) => reportError("focus", err)); }, 1500);
    }
  });
  onHook("createActiveEffect", async (effect) => {
    const actor = effect.parent;
    if (actor?.documentName !== "Actor" || !effect.statuses?.has?.("unconscious") || deciders(actor)[0] !== game.user?.id || dropped.has(actor.uuid) || !(Number(actor.system?.attributes?.hp?.value) > 0)) return;
    if (activeGroups(actor).includes("focus")) await endGroup(actor, "focus");
  });
  const USED = new WeakMap();
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), own = flags(activity?.item), item = activity?.id && [own.lockIn, own.standing?.activity].includes(activity.id) ? actor?.items?.get?.(activity.item.id) : null;
    if (!item) return;
    if (Number(actor.system?.attributes?.hp?.value) > 0) return refuse("Grit.NotDown", { name: actor.name });
    USED.set(actor, Number(item.system.uses?.spent) || 0);
  }, { priority: -91, label: "lock in" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (activity?.id && flags(activity.item).standing?.activity === activity.id && actor?.isOwner) {
      await actor.update({ "system.attributes.hp.value": 1 });
      return chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t("Grit.Stands", { name: esc(actor.name) })}</p>`);
    }
    if (!activity?.id || flags(activity.item).lockIn !== activity.id || !actor?.isOwner) return;
    const dc = lockInDC(USED.get(actor) ?? 0), rolls = await actor.rollSavingThrow?.({ ability: "con", target: dc }, { configure: false }), total = Number([rolls].flat()[0]?.total);
    if (!Number.isFinite(total)) return;
    if (total >= dc) await actor.update({ "system.attributes.hp.value": 1 });
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(total >= dc ? "Grit.Holds" : "Grit.Falls", { name: esc(actor.name), n: total, dc })}</p>`);
  });

  /* ---- Coup de Grace: «a Constitution saving throw equal to the damage taken or die instantly» ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), list = marks(), me = docOf(actorToken(actor));
    if (!activity?.id || flags(activity.item).coupDeGrace !== activity.id) return;
    if (list.length !== 1 || list[0].actor.uuid === actor?.uuid) return refuse("Contest.One");
    if (!["unconscious", "dead"].some((s) => list[0].actor.statuses?.has?.(s)) && Number(list[0].actor.system?.attributes?.hp?.value) > 0) return refuse("Grit.Awake", { name: list[0].name });
    if (me && feetBetween(me, list[0]) > 5) return refuse("Contest.Far", { name: list[0].name });
  }, { priority: -91, label: "coup de grace" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), token = marks()[0];
    if (activity?.id && flags(activity.item).coupDeGrace === activity.id && actor?.isOwner && token) await actor.setFlag(ID, "coup", { target: token.actor.uuid, at: stamp() });
  });
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    const { actor, item } = damageSource(options), coup = flags(actor).coup;
    if (!target?.isOwner || !(Number(amount) > 0) || options?.midiUndo || !coup || coup.target !== target.uuid || coup.at !== stamp() || !item) return;
    await viaTech("coupDeGrace", { actorUuid: target.uuid, byUuid: actor.uuid, damage: Math.floor(Number(amount)) });
  });
  GM_EXTRA.coupDeGrace = async ({ actorUuid, byUuid, damage }) => {
    const target = await fromUuid(actorUuid).catch(() => null), actor = await fromUuid(byUuid).catch(() => null), coup = flags(actor).coup;
    if (!isActiveGM() || !target || coup?.target !== target.uuid || coup.at !== stamp() || !(Number(damage) > 0)) return false;
    await actor.unsetFlag(ID, "coup");
    const dc = Number(damage), rolls = await target.rollSavingThrow?.({ ability: "con", target: dc }, { configure: false }), total = Number([rolls].flat()[0]?.total);
    if (!Number.isFinite(total)) return false;
    const dies = total < dc;
    if (dies) { await target.update({ "system.attributes.hp.value": 0, ...(target.type === "character" ? { "system.attributes.death.failure": 3 } : {}) }); await target.toggleStatusEffect?.("dead", { active: true, overlay: true }); }
    await chat(target, `<p><strong>Coup de Grace</strong>: ${t(dies ? "Grit.Dies" : "Grit.Survives", { name: esc(target.name), n: total, dc })}</p>`);
    return dies;
  };
  TECH_ACTIONS.add("coupDeGrace");

  /* ---- «Whenever you reduce a creature to 0 hit points you gain temporary hit points» (You Lost to a Monkey, Blood Spear) ---- */
  const BEFORE = new Map();
  Hooks.on("dnd5e.preApplyDamage", quiet("last blow", (target) => { if (target?.uuid) BEFORE.set(target.uuid, Number(target.system?.attributes?.hp?.value) || 0); }));
  onHook("dnd5e.applyDamage", async (target, amount, options) => {
    if (!target?.isOwner || !(Number(amount) > 0) || options?.midiUndo || !(BEFORE.get(target.uuid) > 0) || Number(target.system?.attributes?.hp?.value) > 0) return;
    BEFORE.delete(target.uuid);
    const { actor, item } = damageSource(options);
    if (actor && actor.uuid !== target.uuid && spoils(actor, item).length) await viaTech("lastBlow", { actorUuid: target.uuid, byUuid: actor.uuid, itemId: item?.id ?? null });
  });
  const spoils = (actor, item) => [...(actor?.items ?? [])].filter((i) => { const k = flags(i).lastBlow; return k && (!k.own || i.id === item?.id); });
  GM_EXTRA.lastBlow = async ({ actorUuid, byUuid, itemId }) => {
    const target = await fromUuid(actorUuid).catch(() => null), actor = await fromUuid(byUuid).catch(() => null);
    if (!isActiveGM() || !target || !actor || Number(target.system?.attributes?.hp?.value) > 0) return false;
    let best = 0, from = null;
    // Temporary hit points do not add up: the highest stays.
    for (const i of spoils(actor, actor.items.get?.(itemId) ?? null)) { const n = Number((await new Roll(String(flags(i).lastBlow.formula), actor.getRollData?.() ?? {}).evaluate()).total) || 0; if (n > best) { best = n; from = i; } }
    if (!from) return false;
    if (best > (Number(actor.system.attributes.hp.temp) || 0)) await actor.update({ "system.attributes.hp.temp": best });
    await chat(actor, `<p><strong>${esc(from.name)}</strong>: ${t("Grit.LastBlow", { name: esc(actor.name), n: best })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("lastBlow");

  /* ---- God of War: «you gain resistance to all non-magical damage». Its bludgeoning, piercing and slashing are immunities. ---- */
  Hooks.on("dnd5e.preCalculateDamage", quiet("mundane damage", (actor, damages, options) => {
    if (!Array.isArray(damages) || !withFlag(actor, "mundaneResistance")) return;
    const { item } = damageSource(options), props = item?.system?.properties;
    // Only what is surely not magical: a weapon without the magical property. The rest of the sources are for the GM.
    if (item?.type !== "weapon" || (props?.has?.("mgc") ?? [...(props ?? [])].includes("mgc")) || Number(item.system?.magicalBonus) > 0) return;
    const dr = actor.system?.traits?.dr?.value, held = (type) => dr?.has?.(type) ?? [...(dr ?? [])].includes(type);
    for (const row of damages) if (Number(row.value) > 0 && !GRIT_BPS.has(row.type) && !["healing", "temphp"].includes(row.type) && !held(row.type) && !(row.properties?.has?.("mgc"))) row.value = Math.floor(row.value / 2);
  }));

  /* ---- Sorcerer Hunter: «that creature has disadvantage on the saving throw it makes to maintain its concentration» ---- */
  Hooks.on("dnd5e.preApplyDamage", quiet("sorcerer hunter", (target, amount, updates, options) => {
    if (!(Number(amount) > 0) || !updates || !target?.statuses?.has?.("concentrating") && !target?.concentration?.effects?.size) return;
    // Written with the damage itself, so the save that follows already finds it.
    if (withFlag(damageSource(options).actor, "huntsFocus")) updates[`flags.${ID}.hunted`] = stamp();
  }));
  Hooks.on("dnd5e.preRollConcentrationV2", quiet("sorcerer hunter", (config) => { if (flags(config?.subject).hunted === stamp()) config.disadvantage = true; }));

  /* ---- Insect Cloak: «you can treat the Swarm's hit points as temporary hit points for yourself» ---- */
  const together = (a, b) => a && b && a.parent === b.parent && feetBetween(a, b) < 5 && Math.abs(heightFeet(a) - heightFeet(b)) < 5 && a.x < b.x + b.width * a.parent.grid.size && b.x < a.x + a.width * a.parent.grid.size && a.y < b.y + b.height * a.parent.grid.size && b.y < a.y + a.height * a.parent.grid.size;
  const swarms = (actor) => { const me = docOf(actorToken(actor)); return d.summonTokens(actor).filter((tk) => /Swarm/.test(tk.name) && Number(tk.actor?.system?.attributes?.hp?.value) > 0 && together(me, tk)); };
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.id && flags(activity.item).insectCloak === activity.id && !swarms(actorOf(activity)).length) return refuse("Grit.NoSwarm"); }, { priority: -91, label: "insect cloak" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).insectCloak !== activity.id || !actor?.isOwner) return;
    const list = swarms(actor), id = list.length < 2 ? list[0]?.id : await askInk({ title: activity.item.name, width: 400, action: t("Grit.Wear"), icon: "fas fa-bug", cancel: t("Common.Cancel"), content: inkGroup(t("Grit.Which"), list.map((tk, i) => inkCard({ type: "radio", name: "swarm", value: tk.id, label: tk.name, figure: `${tk.actor.system.attributes.hp.value}`, checked: !i })).join("")), read: (form) => [...form.querySelectorAll('input[name="swarm"]')].find((x) => x.checked)?.value ?? null });
    const token = list.find((tk) => tk.id === id);
    if (!token) return;
    await actor.deleteEmbeddedDocuments("ActiveEffect", live(actor, (f) => f.cloak).map((e) => e.id));
    await actor.update({ "system.attributes.hp.temp": Number(token.actor.system.attributes.hp.value) });
    await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: "Insect Cloak", img: activity.item.img, origin: activity.item.uuid, transfer: false, disabled: false, flags: { [ID]: { cloak: { token: token.uuid }, technique: "Disaster Vermin" } } })]);
  });
  const cloaked = (actor) => live(actor, (f) => f.cloak)[0] ?? null;
  onHook("updateActor", async (actor, changes) => {
    const temp = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.temp"), cloak = temp !== undefined && isActiveGM() ? cloaked(actor) : null, swarm = cloak && (await fromUuid(flags(cloak).cloak.token).catch(() => null))?.actor;
    if (!swarm) return;
    // What the cloak loses, the swarm loses.
    if (Number(temp) < Number(swarm.system.attributes.hp.value)) await swarm.update({ "system.attributes.hp.value": Math.max(0, Number(temp) || 0) });
    if (!(Number(temp) > 0)) await cloak.delete();
  });
  onHook("updateToken", async (token, changes) => {
    if (!isActiveGM() || !("x" in (changes ?? {}) || "y" in (changes ?? {}) || "elevation" in (changes ?? {}))) return;
    const wearers = [...(token.parent?.tokens ?? [])].filter((tk) => tk.actor && cloaked(tk.actor) && (tk.id === token.id || flags(cloaked(tk.actor)).cloak.token === token.uuid));
    for (const tk of wearers) {
      const effect = cloaked(tk.actor), swarm = await fromUuid(flags(effect).cloak.token).catch(() => null);
      if (swarm && together(tk, swarm)) continue;
      await effect.delete();
      await tk.actor.update({ "system.attributes.hp.temp": 0 });
    }
  });
  /** Whether something can still keep it on its feet at 0 hit points: then nobody has killed it yet. */
  return { canStand: (actor) => !actor?.statuses?.has?.("dead") && waysToStand(actor, false).length > 0 };
}
