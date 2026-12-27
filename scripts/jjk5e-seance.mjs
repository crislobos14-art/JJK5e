/**
 * JJK5e — Seance (3.47): whom the dead comes into, what it brings, the CE and the save of each turn, and its end.
 * jjk5e.js calls connectSeance once.
 *
 * On an item, flags.jjk5e.seanceStart = activityId.
 * On the effect of the vessel, flags.jjk5e.seance = { by, dead, name, physical, soul, dc, domain, keeps }; what it brought has
 * flags.jjk5e.seanced = the id of that effect, and leaves with it.
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
import { askInk, inkCard, inkGroup, inkPick } from "./jjk5e-ink-forms.mjs";
/** The highest level or CR that can be called: one over the caster's, or the proficiency bonus over it after the ritual. Pure. */
export const seanceLimit = (level, prof, ritual) => level + (ritual ? prof : 1);
/** How many features of a technique the soul gives. Pure. */
export const soulRoom = (blessed, overload) => (overload ? 99 : blessed ? 2 : 1);
/** Temporary hit points of the body. Pure. */
export const bodyTemp = ({ level, prof, blessed, overload, hp }) => (overload ? Math.max(0, Math.floor(hp || 0)) : prof + (blessed ? level : 0));
/** The save against the dead: 8 + its proficiency + its Charisma, less the CE modifier with Perfect Ritual. Pure. */
export const soulDC = ({ prof, cha, perfect }) => Math.max(1, 8 + prof + cha - (perfect || 0));
/** What the body changes: three scores and what it is proficient in. Pure over the source data of its sheet. */
export function bodyChanges(system) {
  const abilities = system?.abilities ?? {}, list = (x) => [...(x?.value ?? x ?? [])], rows = ["str", "dex", "con"].filter((key) => Number(abilities[key]?.value) > 0).map((key) => [`system.abilities.${key}.value`, 5, String(abilities[key].value)]);
  for (const [key, a] of Object.entries(abilities)) if (Number(a?.proficient) >= 1) rows.push([`system.abilities.${key}.proficient`, 4, "1"]);
  for (const [key, s] of Object.entries(system?.skills ?? {})) if (Number(s?.value) > 0) rows.push([`system.skills.${key}.value`, 4, String(s.value)]);
  for (const trait of ["weaponProf", "armorProf", "languages"]) for (const x of list(system?.traits?.[trait])) rows.push([`system.traits.${trait}.value`, 2, String(x)]);
  return rows;
}
/** A beast also gives its speeds and senses. Pure. */
export function beastChanges(system) {
  const m = system?.attributes?.movement ?? {}, speeds = m.speeds && typeof m.speeds === "object" ? m.speeds : m, s = system?.attributes?.senses ?? {}, senses = s.ranges ?? s;
  return [...["walk", "burrow", "climb", "fly", "swim"].filter((key) => Number(speeds[key]) > 0).map((key) => [`system.attributes.movement.${key}`, 4, String(speeds[key])]),
    ...["darkvision", "blindsight", "tremorsense", "truesight"].filter((key) => Number(senses[key]) > 0).map((key) => [`system.attributes.senses.${s.ranges ? "ranges." : ""}${key}`, 4, String(senses[key])])];
}

export function connectSeance(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, hasFeatureNamed, characterLevel, ceMod, actorToken, feetBetween, spendCE, poolValueOf, inOwnDomain } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const seanceOf = (actor) => [...(actor?.effects ?? [])].find((e) => flags(e).seance && liveWard(e)) ?? null;
  const rank = (actor) => (actor?.type === "character" ? characterLevel(actor) : Number(actor?.system?.details?.cr) || 0), kind = (actor) => (actor?.type === "character" ? "humanoid" : String(actor?.system?.details?.type?.value ?? "").toLowerCase());
  const prof = (actor) => Number(actor?.system?.attributes?.prof) || 0;
  const techniquesOf = (dead) => [...(dead?.items ?? [])].filter((i) => flags(i).technique && !flags(i).cePool && !flags(i).seanced);
  const canBeCalled = (actor, dead, ritual) => {
    if (!dead || Number(dead.system?.attributes?.hp?.value) > 0) return false;
    if (kind(dead) === "beast") return hasFeatureNamed(actor, "Bestial Seance") && rank(dead) <= prof(actor);
    return ["humanoid", ""].includes(kind(dead)) && rank(dead) <= seanceLimit(characterLevel(actor), prof(actor), ritual);
  };
  const ritualDone = (actor) => hasFeatureNamed(actor, "Ritual of Resurrection");

  /* ---- everything is asked before the CE is paid ---- */
  const BUSY = new Set();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).seanceStart !== activity.id || usage?.jjkSeance || !actor?.isOwner) return;
    if (BUSY.has(actor.uuid)) return false;
    BUSY.add(actor.uuid);
    plan(actor, activity).then((made) => {
      BUSY.delete(actor.uuid);
      const { workflow: _old, ...rest } = usage ?? {};
      return made ? actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, scaling: Number(made.physical) + Number(!!made.soul) - 1, jjkSeance: made }, { configure: false }, {}) : null;
    }).catch((err) => { BUSY.delete(actor.uuid); reportError("seance", err); });
    return false;
  }, { priority: -91, label: "seance" });
  async function plan(actor, activity) {
    const mine = docOf(actorToken(actor)), scene = mine?.parent, tokens = [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk)), aimed = new Set([...(game.user?.targets ?? [])].map((tk) => docOf(tk).id));
    const dead = tokens.filter((tk) => canBeCalled(actor, tk.actor, ritualDone(actor))).sort((a, b) => Number(aimed.has(b.id)) - Number(aimed.has(a.id)));
    const reach = ritualDone(actor) ? 30 : 15, vessels = [{ id: "", name: actor.name }, ...tokens.filter((tk) => tk.actor.uuid !== actor.uuid && Number(tk.disposition) === Number(mine?.disposition) && Number(tk.actor.system?.attributes?.hp?.value) > 0 && feetBetween(mine, tk) <= reach)];
    const over = hasFeatureNamed(actor, "Maximum: Black Seance") && ritualDone(actor), blessed = hasFeatureNamed(actor, "Blessing of the Grateful Dead"), level = characterLevel(actor);
    // Whoever is not on the scene is described by the creature the user targets, or by the table.
    const model = [...(game.user?.targets ?? [])].map((tk) => docOf(tk).actor).find((x) => x && x !== actor), known = model ? 8 + prof(model) + (Number(model.system.abilities?.cha?.mod) || 0) : actor.getFlag(ID, "seanceDC") ?? "";
    const read = (form) => ({ dead: form.elements.dead.value, vessel: form.elements.vessel.value, physical: form.elements.physical.checked, soul: form.elements.soul.checked, ritual: !!form.elements.ritual?.checked, overload: form.elements.ritual?.checked ? [...form.querySelectorAll('input[name="overload"]')].find((x) => x.checked)?.value ?? "" : "", dc: Number(form.elements.dc.value) });
    const tokenOf = (made) => (made.dead ? scene.tokens.get(made.dead) : null), vesselOf = (made) => (made.vessel ? scene.tokens.get(made.vessel)?.actor : actor), price = (made) => 2 * (Number(made.physical) + Number(made.soul)) + (made.overload ? 5 : 0);
    /** Why it cannot start yet, or null. */
    const fault = (made) => {
      const token = tokenOf(made), vessel = vesselOf(made);
      if (!made.physical && !made.soul) return ["Seance.Nothing"];
      if (seanceOf(vessel)) return ["Seance.Busy", { name: vessel.name }];
      if (token && !canBeCalled(actor, token.actor, made.ritual)) return ["Seance.TooStrong", { n: seanceLimit(level, prof(actor), made.ritual) }];
      if (token && kind(token.actor) === "beast" && (made.soul || vessel !== actor)) return ["Seance.Beast"];
      if (made.vessel && !made.ritual && feetBetween(mine, scene.tokens.get(made.vessel)) > 15) return ["Seance.Far"];
      if (made.overload && (!made[made.overload] || !token)) return ["Seance.OverloadNeeds"];
      if (poolValueOf(actor) < price(made)) return ["Seance.Short", { n: price(made), have: poolValueOf(actor) }];
      if (made.soul && !token && (!Number.isInteger(made.dc) || made.dc < 1)) return ["Seance.NoDC"];
      return null;
    };
    const first = await askInk({ title: activity.item.name, width: 500, action: t("Seance.Start"), icon: "fas fa-ghost", cancel: t("Common.Cancel"), read,
      content: inkPick("dead", t("Seance.Dead"), [...dead.map((tk) => [tk.id, t("Seance.Ranked", { name: tk.name, n: rank(tk.actor) })]), ["", t("Seance.Other")]]) + inkPick("vessel", t("Seance.Vessel"), vessels.map((x) => [x.id, x.name]))
        + inkGroup(t("Seance.Brings"), inkCard({ name: "physical", value: "on", label: t("Seance.Physical"), note: t("Seance.PhysicalNote", { n: bodyTemp({ level, prof: prof(actor), blessed }) }), figure: t("Seance.Cost", { n: 2 }), checked: true }) + inkCard({ name: "soul", value: "on", label: t("Seance.Soul"), note: t("Seance.SoulNote", { n: soulRoom(blessed) }), figure: t("Seance.Cost", { n: 2 }) }), { wide: true })
        + `<div data-part="dc" hidden><label class="jjk-ink-pick"><span>${esc(t("Seance.AskDC"))}</span><input type="number" name="dc" min="1" max="40" step="1" value="${known}"></label></div>`
        + (ritualDone(actor) ? inkGroup("Ritual of Resurrection", inkCard({ name: "ritual", value: "on", label: t("Seance.Ritual"), note: t("Seance.RitualNote", { n: seanceLimit(level, prof(actor), true) }) }), { wide: true }) : "")
        + (over ? inkGroup(t("Seance.Overload"), [["", t("Seance.None"), ""], ["physical", t("Seance.OverBody"), t("Seance.Cost", { n: 5 })], ["soul", t("Seance.OverSoul"), t("Seance.Cost", { n: 5 })]].map(([value, label, figure], i) => inkCard({ type: "radio", name: "overload", value, label, figure, checked: !i })).join(""), { key: "overload", wide: true }) : ""),
      check: (form) => {
        const made = read(form), wrong = fault(made), group = form.querySelector('[data-group="overload"]'), part = form.querySelector('[data-part="dc"]');
        if (group) group.hidden = !made.ritual;
        if (part) part.hidden = !made.soul || !!made.dead;
        return wrong ? { blocked: true, text: t(...wrong) } : { text: t("Seance.Price", { n: price(made), left: poolValueOf(actor) - price(made) }) };
      } });
    if (!first) return null;
    const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return null; }, wrong = fault(first), token = tokenOf(first), vessel = vesselOf(first);
    if (wrong) return refuse(...wrong);
    const dc = first.soul && !token ? first.dc : null;
    let features = [];
    if (first.soul && token) {
      const rows = techniquesOf(token.actor).filter((i) => first.overload !== "soul" || !flags(i).domainActivity), room = soulRoom(blessed, first.overload === "soul"), most = Math.min(room, rows.length);
      if (first.overload === "soul") features = rows.map((i) => i.id);
      else if (rows.length) {
        const marked = (form) => [...form.querySelectorAll('input[name="feature"]:checked')].map((x) => x.value);
        features = await askInk({ title: activity.item.name, width: 460, action: t("Seance.Take"), icon: "fas fa-ghost", cancel: t("Common.Cancel"), read: marked,
          content: inkGroup(t("Seance.Features", { name: token.name }), rows.map((i) => inkCard({ name: "feature", value: i.id, label: i.name })).join(""), { max: most }), check: (form) => (marked(form).length ? { text: t("Seance.TakeReady") } : { blocked: true, text: t("Seance.TakeOne") }) });
        if (!features) return null;
        if (features.length > room) return refuse("Seance.TooMany", { n: room });
      }
    }
    return { dead: token?.actor.uuid ?? null, vessel: vessel.uuid, physical: first.physical, soul: first.soul, overload: first.overload, ritual: first.ritual, features, dc, hp: Number((token ? null : model)?.system.attributes?.hp?.max) || null };
  }
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), made = usage?.jjkSeance;
    if (!made || !actor?.isOwner) return;
    if (made.overload && await spendCE(actor, 5, "Maximum: Black Seance") === false) made.overload = "";
    await viaTech("seance", { actorUuid: actor.uuid, itemId: activity.item.id, plan: made });
  });

  GM_EXTRA.seance = async ({ actorUuid, itemId, plan: made }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), vessel = await fromUuid(made?.vessel).catch(() => null), dead = made?.dead ? await fromUuid(made.dead).catch(() => null) : null;
    if (!vessel || !flags(item).seanceStart || seanceOf(vessel) || (dead && !canBeCalled(actor, dead, made.ritual))) return false;
    const blessed = hasFeatureNamed(actor, "Blessing of the Grateful Dead"), beast = kind(dead) === "beast", source = dead?.toObject().system, name = dead?.name ?? t("Seance.Unknown");
    const changes = made.physical && dead ? [...bodyChanges(source), ...(beast ? beastChanges(source) : [])] : [];
    const dc = dead ? soulDC({ prof: prof(dead), cha: Number(dead.system.abilities?.cha?.mod) || 0, perfect: hasFeatureNamed(actor, "Perfect Ritual") ? ceMod(actor) : 0 }) : Number(made.dc) > 0 ? Math.max(1, Number(made.dc) - (hasFeatureNamed(actor, "Perfect Ritual") ? Math.max(0, ceMod(actor)) : 0)) : null;
    const [effect] = await vessel.createEmbeddedDocuments("ActiveEffect", [fxData({ name: `Seance: ${name}`, img: item.img, origin: item.uuid, transfer: false, disabled: false, changes: changes.map(([key, mode, value]) => ({ key, mode, value, priority: 20 })),
      flags: { [ID]: { technique: "Seance", seance: { by: actor.uuid, dead: dead?.uuid ?? null, name, physical: !!made.physical, soul: !!made.soul, dc, domain: inOwnDomain(actor), keeps: !!made.soul && blessed }, ...(beast ? { costume: 3 * characterLevel(actor) } : {}) } } })]);
    if (!effect) return false;
    // The save activity and the overload activity of the technique still read these.
    await actor.update({ [`flags.${ID}.seanceDC`]: dc, [`flags.${ID}.seanceHP`]: Number(dead?.system?.attributes?.hp?.max ?? made.hp) || null });
    const copy = (i) => { const { _id, ...data } = i.toObject(); return { ...data, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), seanced: effect.id } } }; };
    const chosen = new Set(made.features ?? []), items = !dead ? [] : [...dead.items].filter((i) => !flags(i).cePool && (made.soul && chosen.has(i.id) && flags(i).technique ? true
      : made.physical && !flags(i).technique && (i.type === "feat" || (i.type === "weapon" && (beast || i.system?.type?.value === "natural")))));
    if (items.length) await vessel.createEmbeddedDocuments("Item", items.map(copy));
    const temp = made.physical ? bodyTemp({ level: characterLevel(actor), prof: prof(actor), blessed, overload: made.overload === "physical", hp: Number(dead?.system?.attributes?.hp?.max) }) : 0;
    if (temp > (Number(vessel.system.attributes.hp.temp) || 0)) await vessel.update({ "system.attributes.hp.temp": temp });
    if (beast) await chat(actor, `<p>${t("Seance.CostumeNeeded", { name: esc(name), cost: Math.round(200 * rank(dead)), hp: 3 * characterLevel(actor) })}</p>`);
    await chat(actor, `<p>${t("Seance.Begun", { vessel: esc(vessel.name), name: esc(name), n: items.length, temp })}</p>${made.soul && dc ? `<p>${t("Seance.EachTurn", { dc })}</p>` : ""}`);
    return true;
  };
  TECH_ACTIONS.add("seance");

  /* ---- each turn of the vessel ---- */
  const DONE = new Set();
  onHook("updateCombat", async (combat, changes) => {
    const vessel = combat?.combatant?.actor, effect = seanceOf(vessel);
    if (!effect || !isActiveGM() || !combat.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const key = `${effect.id}:${combat.id}:${combat.round}`, s = flags(effect).seance, by = await fromUuid(s.by).catch(() => null);
    if (DONE.has(key)) return;
    DONE.add(key);
    // Inside its own domain a seance asks for nothing.
    if (by && inOwnDomain(by)) return;
    const payer = poolValueOf(vessel) >= 1 ? vessel : by && by.uuid !== vessel.uuid && poolValueOf(by) >= 1 ? by : null;
    if (payer) await spendCE(payer, 1, effect.name);
    else if (by && hasFeatureNamed(by, "Cling to Life") && Number(vessel.system.attributes.hp.value) > 5) {
      const hp = vessel.system.attributes.hp;
      await vessel.update({ "system.attributes.hp.value": hp.value - 5, "system.attributes.hp.tempmax": (Number(hp.tempmax) || 0) - 5, [`flags.${ID}.clingLoss`]: (Number(flags(vessel).clingLoss) || 0) + 5 });
      await chat(vessel, `<p>${t("Seance.Clings", { name: esc(s.name) })}</p>`);
    } else {
      await vessel.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
      return chat(vessel, `<p>${t("Seance.NoCE", { name: esc(s.name) })}</p>`);
    }
    const held = [...vessel.effects].some((e) => flags(e).possessedBy === effect.id);
    if (!s.soul || !s.dc || held) return;
    const rolls = await vessel.rollSavingThrow({ ability: "cha", target: s.dc }, { configure: false }, {}), total = Number((Array.isArray(rolls) ? rolls[0] : rolls)?.total);
    if (!Number.isFinite(total) || total >= s.dc) return;
    // «The dead humanoid takes control until the target's cursed energy runs out»: it ends with the seance.
    await vessel.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Seance.Possessed", { name: s.name }), img: effect.img, origin: effect.origin, transfer: false, disabled: false, flags: { [ID]: { technique: "Seance", possessedBy: effect.id } } })]);
    await chat(vessel, `<p>${t("Seance.TakesOver", { name: esc(s.name), vessel: esc(vessel.name) })}</p>`);
  });
  onHook("deleteActiveEffect", async (effect) => {
    const actor = effect?.parent;
    if (!flags(effect).seance || !isActiveGM() || actor?.documentName !== "Actor") return;
    const items = [...actor.items].filter((i) => flags(i).seanced === effect.id).map((i) => i.id), more = [...actor.effects].filter((e) => flags(e).possessedBy === effect.id).map((e) => e.id);
    if (items.length) await actor.deleteEmbeddedDocuments("Item", items);
    if (more.length) await actor.deleteEmbeddedDocuments("ActiveEffect", more);
  });
  onHook("updateActor", async (actor, changes) => {
    // A seance of the domain leaves with it.
    if (!isActiveGM() || !changes?.flags?.[ID] || !("domainState" in changes.flags[ID] || "-=domainState" in changes.flags[ID]) || inOwnDomain(actor)) return;
    for (const tk of [...(game.scenes ?? [])].flatMap((s) => [...(s.tokens ?? [])])) { const e = seanceOf(tk.actor); if (e && flags(e).seance.domain && flags(e).seance.by === actor.uuid) await tk.actor.deleteEmbeddedDocuments("ActiveEffect", [e.id]); }
  });
  onHook("dnd5e.restCompleted", async (actor, result) => {
    const lost = Number(flags(actor).clingLoss) || 0;
    if (!lost || !actor.isOwner || !(result?.longRest || result?.type === "long")) return;
    // dnd5e gives the whole maximum back on a long rest: only 15 of it returns.
    const back = Math.min(15, lost), has = Number(actor.system.attributes.hp.tempmax) || 0;
    await actor.update({ "system.attributes.hp.tempmax": has <= -lost ? has + back : has - (lost - back), [`flags.${ID}.clingLoss`]: lost - back });
  });

  /* ---- «You lose access to your Innate Technique features while affected by this technique» ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), effect = seanceOf(actor), item = activity?.item;
    if (!effect || !flags(item).technique || flags(item).technique === "Seance" || flags(item).seanced || flags(effect).seance.keeps) return;
    ui.notifications.warn(t("Seance.NoTechnique"));
    return false;
  }, { priority: -97, label: "seance technique" });

  return { seanceOf };
}
