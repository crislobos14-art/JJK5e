/**
 * JJK5e — spells that a feature teaches, what is offered at the start of a turn, walls and weapons (3.55). jjk5e.js calls connectArcana once.
 *
 * On an item, flags.jjk5e:
 *   learnSpells { activity, n, min?, max, ability?: [two to choose from] }     that activity opens the compendium browser: n spells up to that level, each for as much CE as
 *               its level
 *   turnAsk     [{ activity, while, maxed? }]   at the start of its user's turn a card offers that activity while `while` lasts: "concentration",
 *               or the name of an effect that the user or somebody it affected has. `maxed`: only after that use was at Maximum Output
 *   afterUse    { of: [activityIds], activity, flying? }   after one of those uses a card offers that activity; `flying`: only in the air
 *   ignoresCover [activityIds]                 half and three-quarters cover add nothing to a save against them
 *   needsWall   { [activityId]: feet }          its target must have a wall that near; without one on the map, the user is asked
 *   damageReaction.nullifies  true              damage brought down to 0 takes the effects of that attack away
 *   damageReaction.breaks     true              the melee weapon of that attack is destroyed unless it is Grade 1 or higher: the GM confirms
 */
import { turnStep } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

/** A tool of Grade 1 or higher, by the grade of the module or by its rarity. Pure. */
export const isFirstGrade = (item) => { const grade = String(item?.flags?.jjk5e?.grade ?? ""); return grade ? /^(1|special|especial)/i.test(grade) : ["veryRare", "legendary", "artifact"].includes(item?.system?.rarity); };
/** What a spell needs to be a use of cursed energy: no slot, no scaling, its level in CE. Pure over plain data. */
export function spellForEnergy(data, { cost = null, uses = null, technique = null, from = null, castAt = null } = {}) {
  const { _id, _stats, folder: _folder, sort: _sort, ...rest } = structuredClone(data), level = Number(rest.system?.level) || 0, price = cost === "level" ? level : Number(cost) || 0;
  const activities = Object.fromEntries(Object.entries(rest.system.activities ?? {}).map(([id, a]) => [id, { ...a, consumption: { ...(a.consumption ?? {}), spellSlot: false, scaling: { allowed: false, max: "" }, targets: uses && level > 0 ? [{ type: "itemUses", target: "", value: "1", scaling: { mode: "", formula: "" } }] : [] } }]));
  rest.system = { ...rest.system, activities, method: "technique", prepared: 2, ...(uses && level > 0 ? { uses: { spent: 0, max: String(uses), recovery: [{ period: "lr", type: "recoverAll" }] } } : {}) };
  rest.flags = { ...(rest.flags ?? {}), jjk5e: { ...(rest.flags?.jjk5e ?? {}), ...(technique ? { technique } : {}), learnedFrom: from, ...(castAt && level > 0 && castAt > level ? { castAt } : {}), ...(price > 0 ? { ceCosts: Object.fromEntries(Object.keys(activities).map((id) => [id, price])) } : {}) } };
  return rest;
}

export function connectArcana(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, actorToken, tokenCenter, ftToPx, offer, concentrating, atMaximum, confirm, saveActivity } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };

  /* ---- spells ---- */
  const browser = () => globalThis.dnd5e?.applications?.CompendiumBrowser ?? null;
  /** The chosen spells as documents, or null when nobody chose. */
  async function pickSpells({ n, min = 0, max = 9, hint = "" }) {
    if (typeof browser()?.select !== "function") { ui.notifications.warn(t("Arcana.NoBrowser")); return null; }
    const picked = await browser().select({ hint, selection: { min: n, max: n }, filters: { locked: { documentClass: "Item", types: new Set(["spell"]), additional: { level: { min, max } } } } });
    const list = (await Promise.all([...(picked ?? [])].map((uuid) => fromUuid(uuid).catch(() => null)))).filter((x) => x?.type === "spell" && Number(x.system.level) >= min && Number(x.system.level) <= max);
    return list.length === n ? list : null;
  }
  const learned = (actor, item) => [...(actor?.items ?? [])].filter((i) => flags(i).learnedFrom === item.id);
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = flags(activity?.item).learnSpells;
    if (!rule || rule.activity !== activity.id || !actor?.isOwner) return;
    const item = actor.items.get(activity.item.id), old = learned(actor, item);
    const list = await pickSpells({ n: rule.n, min: rule.min ?? 1, max: rule.max, hint: rule.max === 0 ? t("Arcana.PickCantrip") : t("Arcana.Pick", { n: rule.n, max: rule.max }) });
    if (!list) return;
    // «Your spellcasting ability is Wisdom or Charisma (your choice).»
    const ability = !rule.ability ? null : await askInk({ title: item.name, width: 400, icon: "fas fa-brain", action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Arcana.Ability"), rule.ability.map((key, i) => inkCard({ type: "radio", name: "ability", value: key, label: CONFIG.DND5E?.abilities?.[key]?.label ?? key.toUpperCase(), checked: !i })).join("")), read: (form) => [...form.querySelectorAll('input[name="ability"]')].find((x) => x.checked)?.value ?? null });
    if (rule.ability && !ability) return;
    // Choosing again replaces what this feature taught.
    if (old.length) await actor.deleteEmbeddedDocuments("Item", old.map((i) => i.id));
    await actor.createEmbeddedDocuments("Item", list.map((x) => spellForEnergy(x.toObject(), { cost: "level", technique: flags(item).forTechniques?.[0] ?? null, from: item.id })).map((x) => (ability ? { ...x, system: { ...x.system, ability } } : x)));
    await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Arcana.Learned", { names: esc(list.map((x) => `${x.name}${x.system.level ? ` (${x.system.level} ${t("Adv.CE")})` : ""}`).join(", ")) })}</p>`);
  });
  onHook("deleteItem", async (item, _options, userId) => {
    if (userId !== game.user.id || !flags(item).learnSpells || item.parent?.documentName !== "Actor") return;
    const ids = learned(item.parent, item).map((i) => i.id);
    if (ids.length) await item.parent.deleteEmbeddedDocuments("Item", ids);
  });

  /* ---- offers at the start of a turn ---- */
  const holds = (actor, item, rule) => {
    if (rule.maxed && !atMaximum(item.system.activities.get(rule.maxed) ?? null)) return false;
    if (rule.while === "concentration") return concentrating(actor, item);
    const has = (who) => [...(who?.effects ?? [])].some((e) => liveWard(e) && e.name === rule.while && (who === actor || String(e.origin ?? "").startsWith(item.uuid)));
    return has(actor) || [...(canvas?.scene?.tokens ?? [])].some((tk) => tk.actor && tk.actor !== actor && has(tk.actor));
  };
  const ASKED = new Set();
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const actor = combat.combatant?.actor, stamp = `${combat.id}:${combat.round}:${combat.turn}`;
    if (!actor || !(Number(actor.system?.attributes?.hp?.value) > 0)) return;
    for (const item of actor.items ?? []) for (const rule of flags(item).turnAsk ?? []) {
      const activity = item.system.activities.get(rule.activity), key = `${stamp}:${item.id}:${rule.activity}`;
      if (!activity || ASKED.has(key) || !holds(actor, item, rule)) continue;
      ASKED.add(key);
      if (ASKED.size > 300) ASKED.delete(ASKED.values().next().value);
      const held = rule.while !== "concentration" && [...(canvas?.scene?.tokens ?? [])].find((tk) => tk.actor && tk.actor !== actor && [...tk.actor.effects].some((e) => liveWard(e) && e.name === rule.while && String(e.origin ?? "").startsWith(item.uuid)));
      await offer(actor, activity, { against: held?.uuid ?? actor.uuid, text: t("Arcana.Keep", { name: esc(actor.name), item: esc(item.name) }) });
    }
  });

  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || !actor?.isOwner) return;
    for (const item of actor.items ?? []) {
      const rule = flags(item).afterUse, next = rule?.of?.includes(activity.id) ? item.system.activities.get(rule.activity) : null;
      if (next && (!rule.flying || Number(docOf(actorToken(actor))?.elevation) > 0)) await offer(actor, next, { against: actor.uuid, text: t("Odd.Then", { name: esc(next.name) }) });
    }
  });

  /* ---- cover ---- */
  /** dnd5e adds the cover of whoever saves as a part of its own: +2 and +5 go away, total cover never comes this far. */
  Hooks.on("dnd5e.preRollSavingThrowV2", (config, _dialog, message) => {
    try {
      const activity = saveActivity(config, message);
      if (!activity || !(flags(activity.item).ignoresCover ?? []).includes?.(activity.id)) return;
      for (const roll of config.rolls ?? []) if ((roll.parts ?? []).includes("@cover")) roll.parts = roll.parts.filter((part) => part !== "@cover");
    } catch (err) { reportError("cover", err); }
  });
  /** A spell that is always cast at the same level. */
  onHook("dnd5e.preUseActivity", (activity, usage) => { const at = Number(flags(activity?.item).castAt), level = Number(activity?.item?.system?.level); if (usage && at > level) usage.scaling = at - level; }, { priority: -60, label: "spell level" });

  /* ---- a wall behind the target ---- */
  const wallNear = (token, feet) => {
    const backend = globalThis.CONFIG?.Canvas?.polygonBackends?.move, scene = token.parent;
    if (canvas?.scene?.id !== scene?.id || !backend?.testCollision || !scene.walls?.size) return null;
    const c = tokenCenter(token), reach = ftToPx(scene, feet) + (Math.max(Number(token.width) || 1, Number(token.height) || 1) * (Number(scene.grid?.size) || 100)) / 2;
    return Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).some((a) => backend.testCollision(c, { x: c.x + reach * Math.cos(a), y: c.y + reach * Math.sin(a) }, { type: "move", mode: "any" }));
  };
  const ASKING = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const feet = activity?.id && flags(activity.item).needsWall?.[activity.id], actor = actorOf(activity), token = docOf([...(game.user?.targets ?? [])][0]);
    if (!feet || usage?.jjkWall || !actor?.isOwner || !token?.actor || wallNear(token, feet)) return;
    const key = `${actor.uuid}|${activity.id}`;
    if (ASKING.has(key)) return false;
    ASKING.add(key);
    Promise.resolve(confirm(activity.item.name, `<p>${t("Arcana.Wall", { name: esc(token.name), feet })}</p>`)).then((yes) => {
      ASKING.delete(key);
      const { workflow: _old, ...rest } = usage ?? {};
      return yes ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkWall: true }, { configure: false }, {}) : null;
    }).catch((err) => { ASKING.delete(key); reportError("wall", err); });
    return false;
  }, { priority: -90, label: "wall behind the target" });

  /* ---- damage brought down to nothing, and the weapon that dealt it ---- */
  const isMelee = (activity) => activity?.type === "attack" && activity.item?.type === "weapon" && !flags(activity.item).basicStrike && activity.item.system?.type?.value !== "natural" && (activity.attack?.type?.value || (/R$/.test(String(activity.item.system?.type?.value ?? "")) ? "ranged" : "melee")) === "melee";
  GM_EXTRA.absorbed = async ({ actorUuid, itemId, activityUuid, whole, back, since }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), rule = flags(item).damageReaction, source = get(activityUuid);
    if (!rule || !source?.item) return false;
    if (rule.nullifies && back >= whole) {
      const gone = [...actor.effects].filter((e) => String(e.origin ?? "").startsWith(source.item.uuid) && (e._stats?.createdTime ?? 0) >= since);
      if (gone.length) await actor.deleteEmbeddedDocuments("ActiveEffect", gone.map((e) => e.id));
      await chat(actor, `<p>${t("Arcana.Nullified", { name: esc(source.item.name), effects: gone.length ? ` (${esc(gone.map((e) => e.name).join(", "))})` : "" })}</p>`);
    }
    if (rule.breaks && isMelee(source) && !isFirstGrade(source.item) && !flags(source.item).broken)
      await chat(actor, `<p>${t("Arcana.Breaks", { name: esc(source.item.name), who: esc(source.item.actor?.name ?? "") })}</p><button type="button" data-jjk5e-break><i class="fas fa-hammer" inert></i> ${t("Arcana.Break")}</button>`,
        { whisper: [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id), flags: { [ID]: { breaks: source.item.uuid } } });
    return true;
  };
  TECH_ACTIONS.add("absorbed");
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const b = html?.querySelector?.("[data-jjk5e-break]"), weapon = b && get(flags(message).breaks);
    if (!b) return;
    b.disabled = !game.user.isGM || !weapon || !!flags(weapon).broken;
    b.addEventListener("click", async (event) => {
      event.preventDefault();
      if (b.disabled) return;
      b.disabled = true;
      // It stays on the sheet, broken and out of hand: the GM can mend a mistake.
      try { await weapon.update({ name: t("Arcana.Broken", { name: weapon.name }), "system.equipped": false, [`flags.${ID}.broken`]: true }); } catch (err) { b.disabled = false; reportError("break weapon", err); }
    });
  });
  onHook("dnd5e.preUseActivity", (activity) => { if (flags(activity?.item).broken) { ui.notifications.warn(t("Arcana.IsBroken", { name: activity.item.name })); return false; } }, { priority: -97, label: "broken weapon" });
  /** After a damage reaction gave back `back` of the `whole` damage of that card. */
  async function absorbed(actor, item, { whole, back, from }) {
    const rule = flags(item).damageReaction;
    if (!(rule?.nullifies || rule?.breaks) || !from) return;
    const card = game.messages?.get?.(from), activity = card?.getAssociatedActivity?.();
    if (activity?.uuid) await viaTech("absorbed", { actorUuid: actor.uuid, itemId: item.id, activityUuid: activity.uuid, whole, back, since: (Number(card.timestamp) || Date.now()) - 60000 });
  }

  return { pickSpells, wallNear, absorbed, learned };
}
