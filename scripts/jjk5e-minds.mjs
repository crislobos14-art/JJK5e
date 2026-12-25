/**
 * JJK5e — minds that change (3.55): what Mental Corruption does at each turn, and the bodies that a brain wears. jjk5e.js calls connectMinds once.
 *
 * On an item, flags.jjk5e:
 *   facelessActivities { madness, aura, enhancement }   the end of a turn within 60 ft of the user offers the aura, and a melee hit the enhancement
 *   bodyTake  activityId                                the user moves into a corpse: its physical scores, proficiencies, languages and features
 *   skillTheft { activity, rows: [[level, n], …] }      features kept from bodies that the user wore before
 */
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";
import { turnStep } from "./jjk5e-base.mjs";

/** How many features Skill Theft keeps at a level. Pure. */
export const theftLimit = (rows, level) => (rows ?? []).filter(([at]) => level >= at).at(-1)?.[1] ?? 0;
/** What kind of feature an item of a body is: "technique", "energy", "race" or "other"; null for what cannot be taken. Pure. */
export function bodyFeature(item) {
  const f = item?.flags?.jjk5e ?? {};
  if (f.cePool || f.fromBody || f.stolenSkill) return null;
  if (f.technique) return "technique";
  if (item?.type === "race" || item?.system?.type?.value === "race") return "race";
  return item?.type !== "feat" ? null : item.system?.type?.value === "class" ? null : f.rev || f.ceCosts ? "energy" : "other";
}

export function connectMinds(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, actorToken, feetBetween, tokenCenter, offer, levelOf, madness, corruptionOf, paranoia, direction, packFeature } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const faceless = (actor, key) => { for (const item of actor?.items ?? []) { const id = flags(item).facelessActivities?.[key], activity = id && item.system?.activities?.get?.(id); if (activity) return activity; } return null; };

  /* ---- Faceless God ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).facelessActivities?.madness !== activity.id || !actor?.isOwner) return;
    // «You can choose a number of creatures to be immune to this effect when you activate the technique»: the targets of that moment.
    await actor.setFlag(ID, "madnessImmune", [...(game.user?.targets ?? [])].map((tk) => tk.actor?.uuid).filter(Boolean));
  });
  const seen = (from, token) => {
    if (["blinded", "unconscious"].some((s) => from.actor?.statuses?.has?.(s)) || token.hidden) return false;
    return canvas?.scene?.id !== from.parent?.id || !from.object?.checkCollision?.(tokenCenter(token), { origin: tokenCenter(from), type: "sight", mode: "any" });
  };
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat);
    if (!step.forward) return;
    const ended = docOf(step.before?.token);
    if (ended?.actor && Number(ended.actor.system?.attributes?.hp?.value) > 0) for (const token of ended.parent?.tokens ?? []) {
      const caster = token.actor, aura = caster && caster.uuid !== ended.actor.uuid && madness(caster) ? faceless(caster, "aura") : null;
      if (aura && !(flags(caster).madnessImmune ?? []).includes(ended.actor.uuid) && feetBetween(ended, token) <= 60 && seen(ended, token)) await offer(caster, aura, { against: ended.uuid, text: t("Mind.Aura", { name: esc(ended.name), who: esc(caster.name) }) });
    }
    const actor = combat.combatant?.actor, total = actor ? corruptionOf(actor) : { total: 0 };
    if (total.total >= 25) await paranoia(actor);
    if (total.total >= 90 && Number.isInteger(total.recoveryDC)) await direction(actor);
  });
  const HIT = new Set();
  Hooks.on("dnd5e.rollDamageV2", (_rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), melee = activity?.type === "attack" && (activity.attack?.type?.value || (/R$/.test(String(activity.item?.system?.type?.value ?? "")) ? "ranged" : "melee")) === "melee";
    const next = melee && actor?.isOwner && madness(actor) ? faceless(actor, "enhancement") : null, target = next && docOf([...(game.user?.targets ?? [])][0]), key = game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}:${actor.uuid}` : null;
    if (!target?.actor || target.actor.uuid === actor.uuid || (key && HIT.has(key))) return;
    if (key) { HIT.add(key); if (HIT.size > 200) HIT.delete(HIT.values().next().value); }
    offer(actor, next, { against: target.uuid, text: t("Mind.Hit", { name: esc(target.name) }) }).catch(() => null);
  });

  /* ---- Body Manipulation ---- */
  const GROUPS = ["technique", "energy", "race", "other"];
  const groupsOf = (rows, checked) => GROUPS.map((kind) => [kind, rows.filter((x) => x.kind === kind)]).filter(([, list]) => list.length).map(([kind, list]) => inkGroup(t(`Mind.Kind.${kind}`), list.map((x) => inkCard({ name: "feature", value: x.key, label: x.name, note: x.note ?? "", checked: checked(x, kind) })).join(""), { wide: true })).join("");
  const marked = (form) => [...form.querySelectorAll('input[name="feature"]')].filter((b) => b.checked).map((b) => b.value);
  const worn = (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).bodyOf) ?? null;
  const target = () => docOf([...(game.user?.targets ?? [])][0]);
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).bodyTake !== activity.id || !actor) return;
    const body = target()?.actor;
    if (!body || body.uuid === actor.uuid || Number(body.system?.attributes?.hp?.value) > 0) { ui.notifications.warn(t("Mind.NoBody")); return false; }
  }, { priority: -80, label: "body to wear" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), f = flags(activity?.item);
    if (!activity?.id || !actor?.isOwner) return;
    if (f.bodyTake === activity.id) {
      const token = target(), body = token?.actor, rows = [...(body?.items ?? [])].map((i) => ({ key: i.id, name: i.name, kind: bodyFeature(i) })).filter((x) => x.kind);
      if (!body) return;
      const items = rows.length ? await askInk({ title: activity.item.name, width: 520, icon: "fas fa-brain", action: t("Mind.Take"), cancel: t("Common.Cancel"), content: `<p>${t("Mind.TakeText", { name: esc(token.name) })}</p>${groupsOf(rows, (_x, kind) => kind !== "other")}`, read: marked }) : [];
      if (items) await viaTech("wearBody", { actorUuid: actor.uuid, itemId: activity.item.id, bodyUuid: token.uuid, items });
    }
    if (f.skillTheft?.activity === activity.id) {
      const past = [...(flags(actor).bodies ?? [])].filter((b) => b.uuid !== flags(worn(actor)).bodyOf), n = theftLimit(f.skillTheft.rows, levelOf(actor)), had = [...actor.items].filter((i) => flags(i).stolenSkill).map((i) => flags(i).stolenSkill);
      const rows = past.flatMap((b) => (b.features ?? []).filter((x) => x.kind !== "race" && x.kind !== "other").map((x) => ({ key: `${b.uuid}|${x.name}`, name: x.name, note: b.name, kind: x.kind })));
      if (!rows.length || !n) return void ui.notifications.warn(t("Mind.NoPast"));
      const picks = await askInk({ title: activity.item.name, width: 520, icon: "fas fa-brain", action: t("Common.Save"), cancel: t("Common.Cancel"), content: groupsOf(rows, (x) => had.includes(x.key)), read: marked,
        check: (form) => { const k = marked(form).length; return { text: t("Mind.Kept", { n: k, max: n }), blocked: k > n }; } });
      if (!picks) return;
      const gone = [...actor.items].filter((i) => flags(i).stolenSkill && !picks.includes(flags(i).stolenSkill)).map((i) => i.id), add = [];
      for (const key of picks.filter((k) => !had.includes(k))) {
        const [uuid, name] = key.split("|"), body = await fromUuid(uuid).catch(() => null), source = [...((body?.actor ?? body)?.items ?? [])].find((i) => i.name === name) ?? await packFeature(name);
        if (!source) { ui.notifications.warn(t("Mind.Missing", { name })); continue; }
        const { _id, ...data } = source.toObject();
        add.push({ ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), stolenSkill: key } } });
      }
      if (gone.length) await actor.deleteEmbeddedDocuments("Item", gone);
      if (add.length) await actor.createEmbeddedDocuments("Item", add);
      await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${esc(picks.map((k) => k.split("|")[1]).join(", ")) || "—"}</p>`);
    }
  });
  const list = (x) => [...(x instanceof Set ? x : Array.isArray(x) ? x : x ? Object.values(x) : [])];
  GM_EXTRA.wearBody = async ({ actorUuid, itemId, bodyUuid, items }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), token = get(bodyUuid), body = token?.actor;
    if (!flags(item).bodyTake || !body || Number(body.system.attributes.hp.value) > 0) return false;
    const old = worn(actor), sys = body.system;
    if (old) await old.delete();
    const changes = [...["str", "dex", "con"].map((k) => ({ key: `system.abilities.${k}.value`, mode: 5, value: String(sys.abilities[k]?.value ?? 10), priority: 15 })),
      ...Object.entries(sys.skills ?? {}).filter(([, s]) => Number(s.value) > 0).map(([k, s]) => ({ key: `system.skills.${k}.value`, mode: 4, value: String(s.value), priority: 15 })),
      ...["languages", "weaponProf", "armorProf"].flatMap((k) => list(sys.traits?.[k]?.value).map((v) => ({ key: `system.traits.${k}.value`, mode: 2, value: String(v), priority: 15 })))];
    const features = [...body.items].map((i) => ({ id: i.id, name: i.name, kind: bodyFeature(i) })).filter((x) => x.kind), known = flags(actor).bodies ?? [];
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Mind.Body", { name: token.name }), img: body.img ?? item.img, origin: item.uuid, transfer: false, disabled: false, changes, flags: { [ID]: { technique: null, bodyOf: body.uuid } } })]);
    if (!effect) return false;
    const copies = [...body.items].filter((i) => items?.includes(i.id) && bodyFeature(i)).map((i) => { const { _id, ...data } = i.toObject(); return { ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), fromBody: effect.id } } }; });
    if (copies.length) await actor.createEmbeddedDocuments("Item", copies);
    await actor.setFlag(ID, "bodies", [...known.filter((b) => b.uuid !== body.uuid), { uuid: body.uuid, name: token.name, features: features.map(({ name, kind }) => ({ name, kind })) }].slice(-20));
    await chat(actor, `<p>${t("Mind.Worn", { name: esc(token.name), n: copies.length })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("wearBody");
  /** Out of a body, what came with it goes. */
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!isActiveGM() || !flags(effect).bodyOf || actor?.documentName !== "Actor") return;
    const ids = [...actor.items].filter((i) => flags(i).fromBody === effect.id).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  });

  return { worn, live: liveWard, home: actorToken };
}
