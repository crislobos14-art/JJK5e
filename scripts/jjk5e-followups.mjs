/**
 * JJK5e — feats that add a step to another feature (3.49): Parfait Singulier and 1000 Needles, the blue lotus that opens, the
 * trait of the cursed energy, 2000 IQ, Awakening, the shield of Shield Master and the claw that grabs. jjk5e.js calls
 * connectFollowups once.
 *
 * On an item, flags.jjk5e:
 *   offers       { item, activities, key, per: "creature" | "nail", effect, damage?: "score" }   asked when that activity of
 *                another item is used: 1 CE for each; whoever fails its save gets `effect`
 *   lotus        activityId                 the activity of the petals, used when its bearer takes damage
 *   traitPick    activityId                 chooses which of its effects is on, and the element
 *   readTechnique { [activityId]: "check" | "advantage" }   Arcana with Intelligence 22 against the DC of the target
 *   awakens      activityId                 the DC 25 check of Awakening
 * On an effect, flags.jjk5e: lotus true (it opens with the next damage).
 * On an actor: offered { [key]: { targets, at } }, traitElement (the element of the Elemental trait).
 */
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";
import { isCopy } from "./jjk5e-base.mjs";
/** Arcana as if Intelligence were 22: the ability of the skill leaves and +6 takes its place. Pure. */
export const asGenius = (total, mod) => total - mod + 6;
/** Awakening: what the check and the d100 say. Pure. */
export const awakenResult = (total, hundred) => ({ wakes: total >= 25, burns: total < 15, technique: total >= 25 && hundred >= 99 });

export function connectFollowups(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, viaTech, GM_EXTRA, TECH_ACTIONS, liveWard, baseName, ceMod, ceAbility, ceDC, checkBonus, actorToken, feetBetween, spendCE, poolValueOf, deciders, aim, damageTypes } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);

  /* ---- a feat that asks for a little more when another feature is used ---- */
  const offerFor = (activity) => (activity?.id ? [...(actorOf(activity)?.items ?? [])].find((i) => { const r = flags(i).offers; return r && r.activities.includes(activity.id) && r.item === baseName(activity.item); }) : null) ?? null;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), feat = offerFor(activity), rule = feat && flags(feat).offers, list = rule ? marks().filter((tk) => tk.actor.uuid !== actor.uuid) : [];
    if (!list.length || usage?.jjkOffer || !actor?.isOwner) return;
    const each = rule.per === "creature", cap = each ? Math.min(list.length, Math.max(0, ceMod(actor))) : 20, have = () => Math.floor(Number(poolValueOf(actor)) || 0);
    if (!(cap > 0)) return;
    const real = actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id);
    const count = (form) => (each ? checked(form, "victim").length : Number(form.querySelector('[name="nails"]')?.value) || 0);
    askInk({ title: feat.name, width: 460, action: t("Follow.Add"), icon: "fas fa-plus", cancel: t("Follow.Without"),
      content: each ? inkGroup(t("Follow.Who"), list.map((tk) => inkCard({ name: "victim", value: tk.uuid, label: tk.name, figure: t("Seance.Cost", { n: 1 }) })).join(""), { max: cap }) : inkGroup(t("Follow.Needles"), inkStepper({ name: "nails", label: t("Follow.Nails"), value: 1, min: 1, max: cap, less: t("Ink.Less", { name: t("Follow.Nails") }), more: t("Ink.More", { name: t("Follow.Nails") }) }), { wide: true }),
      check: (form) => { const n = count(form); return !n ? { blocked: true, text: t("Follow.PickOne") } : n > have() ? { blocked: true, text: t("Seance.Short", { n, have: have() }) } : { text: t("Follow.Costs", { n }) }; },
      read: (form) => ({ n: count(form), targets: each ? checked(form, "victim") : list.map((tk) => tk.uuid) }) })
      .then(async (extra) => {
        if (extra) await actor.setFlag(ID, `offered.${rule.key}`, { targets: extra.targets, at: Number(game.time?.worldTime) || 0, turn: turnOf() });
        else if (flags(actor).offered?.[rule.key]) await actor.unsetFlag(ID, `offered.${rule.key}`);
        const done = await real?.use({ ...usage, workflow: undefined, jjkOffer: true }, {}, {});
        if (!extra) return;
        // Nothing is charged for a use that was cancelled.
        if (!done) { await actor.unsetFlag(ID, `offered.${rule.key}`); return; }
        await spendCE(actor, extra.n, feat.name);
        if (rule.damage === "score") await viaTech("offerDamage", { actorUuid: actor.uuid, itemUuid: feat.uuid, targets: extra.targets });
      }).catch((err) => reportError("follow-up", err));
    return false;
  }, { priority: -89, label: "follow-up" });
  const turnOf = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : null);
  /** Whether that creature was chosen for the extra of this use. */
  const offered = (actor, key, targetUuid) => { const mark = flags(actor).offered?.[key]; return !!mark && mark.turn === turnOf() && (Number(game.time?.worldTime) || 0) - Number(mark.at) < 6 && mark.targets.some((uuid) => { try { const doc = fromUuidSync(uuid); return (doc?.actor ?? doc)?.uuid === targetUuid; } catch { return false; } }); };
  GM_EXTRA.offerDamage = async ({ actorUuid, itemUuid, targets = [] }) => {
    const item = await fromUuid(itemUuid).catch(() => null), actor = item?.actor, rule = flags(item).offers;
    if (rule?.damage !== "score" || actor?.uuid !== actorUuid) return false;
    const n = Number(actor.system?.abilities?.[ceAbility(actor)]?.value) || 10, names = [];
    for (const uuid of targets.slice(0, Math.max(0, ceMod(actor)))) {
      const token = await fromUuid(uuid).catch(() => null);
      if (!token?.actor || !offered(actor, rule.key, token.actor.uuid)) continue;
      await token.actor.applyDamage([{ value: n, type: "necrotic" }]);
      names.push(esc(token.name));
    }
    if (names.length) await chat(actor, `<p><strong>${esc(item.name)}</strong>: ${t("Follow.Extra", { n, names: names.join(", ") })}</p>`);
    return !!names.length;
  };
  TECH_ACTIONS.add("offerDamage");

  /* ---- Cursed Lotus: «The next time you take damage, the lotus explodes» ---- */
  onHook("dnd5e.applyDamage", async (actor, amount, options) => {
    // This hook only runs where the damage is applied: the GM, or a player with their own character.
    if (!actor?.isOwner || !(Number(amount) > 0) || options?.midiUndo) return;
    const lotus = live(actor, (f) => f.lotus === true)[0];
    if (lotus) await lotus.setFlag(ID, "lotus", "open");
  });
  onHook("updateActiveEffect", async (effect, changes) => {
    const actor = effect.parent;
    if (changes?.flags?.[ID]?.lotus !== "open" || actor?.documentName !== "Actor" || deciders(actor)[0] !== game.user?.id) return;
    const item = [...actor.items].find((i) => flags(i).lotus), petals = item?.system?.activities?.get?.(flags(item).lotus), me = docOf(actorToken(actor));
    await effect.delete();
    const near = [...(me?.parent?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk) && tk.id !== me.id && tk.disposition !== me.disposition && Number(tk.actor.system?.attributes?.hp?.value) > 0 && feetBetween(me, tk) <= 10);
    if (!petals || !near.length) return;
    await aim(near.map((tk) => tk.id));
    await petals.use({ jjkLotus: true }, { configure: false }, {});
  });

  /* ---- Cursed Energy Trait: one of the three ---- */
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), item = actor?.items?.get?.(activity?.item?.id);
    if (!item?.isOwner || flags(item).traitPick !== activity.id) return;
    const traits = [...item.effects].filter((e) => flags(e).ceTrait), now = traits.find((e) => !e.disabled) ?? traits[0], types = Object.entries(damageTypes()).filter(([key]) => !["radiant", "necrotic"].includes(key));
    const picked = await askInk({ title: item.name, width: 460, action: t("Follow.TakeTrait"), icon: "fas fa-check", cancel: t("Common.Cancel"),
      content: inkGroup(t("Follow.Trait"), traits.map((e) => inkCard({ type: "radio", name: "trait", value: flags(e).ceTrait, label: t(`Follow.${flags(e).ceTrait}`), note: t(`Follow.Note.${flags(e).ceTrait}`), checked: e === now })).join(""), { wide: true }) + inkGroup(t("Follow.Element"), types.map(([key, label], i) => inkCard({ type: "radio", name: "element", value: key, label, checked: flags(actor).traitElement ? flags(actor).traitElement === key : !i })).join(""), { key: "element", when: "trait=elemental" }),
      check: (form) => { const elemental = checked(form, "trait")[0] === "elemental", group = form.querySelector('[data-group="element"]'); if (group) group.hidden = !elemental; return { text: t("Follow.TraitHint") }; },
      read: (form) => ({ trait: checked(form, "trait")[0], element: checked(form, "element")[0] }) });
    if (!picked?.trait) return;
    await item.updateEmbeddedDocuments("ActiveEffect", traits.map((e) => ({ _id: e.id, disabled: flags(e).ceTrait !== picked.trait })));
    if (picked.trait === "elemental" && picked.element) await actor.setFlag(ID, "traitElement", picked.element);
  });

  /* ---- 2000 IQ and Awakening: a check whose DC only the GM's client reads ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = activity?.id ? flags(activity.item) : {};
    if ((rule.readTechnique?.[activity?.id] || rule.awakens === activity?.id) && activity?.id && marks().length !== 1) return refuse("Contest.One");
  }, { priority: -91, label: "one creature" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id ? flags(activity.item) : {}, token = marks()[0];
    if (!actor?.isOwner || !token) return;
    if (rule.readTechnique?.[activity.id]) await viaTech("readTechnique", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: token.uuid });
    else if (rule.awakens === activity.id) await viaTech("awaken", { actorUuid: actor.uuid, activityUuid: activity.uuid, tokenUuid: token.uuid });
  });
  GM_EXTRA.readTechnique = async ({ actorUuid, activityUuid, tokenUuid }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), rule = activity?.id && flags(activity.item).readTechnique?.[activity.id], token = await fromUuid(tokenUuid).catch(() => null);
    if (!rule || actor?.uuid !== actorUuid || !token?.actor) return false;
    const arcana = actor.system?.skills?.arc ?? {}, bonus = asGenius(Number(arcana.total) || 0, Number(actor.system?.abilities?.[arcana.ability ?? "int"]?.mod) || 0);
    const roll = await new Roll(`${rule === "advantage" ? "2d20kh" : "1d20"} + ${bonus}`).evaluate(), won = roll.total >= ceDC(token.actor);
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(won ? "Follow.Reads" : "Follow.NoReads", { n: roll.total, name: esc(token.name) })}</p>`, { rolls: [roll] });
    return won;
  };
  TECH_ACTIONS.add("readTechnique");
  GM_EXTRA.awaken = async ({ actorUuid, activityUuid, tokenUuid }) => {
    const activity = await fromUuid(activityUuid).catch(() => null), actor = actorOf(activity), token = await fromUuid(tokenUuid).catch(() => null);
    if (!activity || flags(activity.item).awakens !== activity.id || actor?.uuid !== actorUuid || !token?.actor) return false;
    const roll = await new Roll(`1d20 + ${checkBonus(actor)}`).evaluate(), hundred = roll.total >= 25 ? await new Roll("1d100").evaluate() : null, days = hundred ? await new Roll("1d4 + 4").evaluate() : null, out = awakenResult(roll.total, hundred?.total ?? 0);
    const lines = [t(out.wakes ? "Follow.Wakes" : "Follow.Sleeps", { n: roll.total, name: esc(token.name), days: days?.total ?? 0 })];
    if (out.wakes) lines.push(t(out.technique ? "Follow.HasTechnique" : "Follow.NoTechnique", { n: hundred.total }));
    if (out.burns) {
      // «the target takes your Transfiguration damage»
      const source = [...actor.items].find((i) => baseName(i) === "Transfiguration" && flags(i).technique === "Idle Transfiguration"), hurt = [...(source?.system?.activities?.values?.() ?? [])].find((a) => a.type === "save"), rolls = await hurt?.rollDamage?.({}, { configure: false }, { create: false }), sum = [rolls].flat().filter(Boolean).reduce((n, r) => n + (Number(r.total) || 0), 0);
      if (sum) { await token.actor.applyDamage([{ value: sum, type: "necrotic" }]); lines.push(t("Follow.Burns", { name: esc(token.name), n: sum })); }
    }
    await chat(actor, `<div class="jjk5e-card"><p><strong>${esc(activity.item.name)}</strong></p>${lines.map((line) => `<p>${line}</p>`).join("")}</div>`, { rolls: [roll, hundred, days].filter(Boolean) });
    return out.wakes;
  };
  TECH_ACTIONS.add("awaken");

  /* ---- Shield Master: «you can add your shield's AC bonus to any Dexterity saving throw […] that targets only you» ---- */
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("shield master", (config, _dialog, message) => {
    const actor = config?.subject, roll = config?.rolls?.[0];
    if (config?.ability !== "dex" || !roll || !actor?.items || !d.hasFeatureNamed(actor, "Shield Master") || actor.statuses?.has?.("incapacitated")) return;
    const shield = [...actor.items].find((i) => i.type === "equipment" && i.system?.equipped && i.system.type?.value === "shield"), bonus = (Number(shield?.system?.armor?.value) || 0) + (Number(shield?.system?.armor?.magicalBonus) || 0), targets = d.cardTargets(config, message);
    if (bonus > 0 && targets?.length === 1 && targets[0] === actor.uuid) (roll.parts ??= []).push(`${bonus}[${shield.name}]`);
  }));

  return { offered };
}
