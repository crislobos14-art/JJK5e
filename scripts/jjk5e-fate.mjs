/**
 * JJK5e — Fate (3.43): the threads between creatures. V.6: the caster binds two creatures (1 + proficiency with Web of Fate) and
 * each Fate counts only while they are within 30 ft of each other. jjk5e.js calls connectFate once and hands over its helpers.
 *
 * On an effect, flags.jjk5e:
 *   fate          "bonds" | "promised" | "mirrored" | "magnetic" | "shared" | "suffering" | "destined"
 *   fateLink      { id, others: [actor uuid], mode?: "advantage" | "disadvantage" }, written when it is applied
 *   mirror        20 | 1 on a Mirrored thread: what the next d20 of its bearer will show
 *   fatePenalty   5: subtracted from the next d20 of its bearer. fateBonus "prof": added to its next saving throw
 *   destinedFoe   the caster of Road of Karma cannot miss its bearer
 *   freedom       no disadvantage and no fate points against its bearer
 * On the caster, flags.jjk5e.fateLink = { id, members, mode: { promised, destined }, share: { trait, type } }: its last binding.
 */
import { turnStep } from "./jjk5e-base.mjs";
export const FATE_BIND = "y0xkFff9ta46MTeq", FATE_PULL = "USf5hohC6x77pG3F", UNLUCKY = "LBVlO7eNrfULztpx", DESTINED_PICK = "DestinedOnePick1";
const TOGGLED = new Set(["bonds", "shared"]), TOUCH = new Set(["magnetic", "suffering", "destined"]);

/** Whether a creature can be bound to these ones. Pure. Returns "" or the reason. */
export function bindProblem({ count, limit, far = [], hollow = [] }) {
  if (count > limit) return "TooMany";
  if (hollow.length) return "Hollow";
  return far.length ? "Far" : "";
}
/** Linked Suffering: half stays with whoever was hurt and the rest is dealt among the others. Pure. */
export function splitSuffering(amount, others) {
  const total = Math.max(0, Math.floor(Number(amount) || 0)), n = Math.max(0, Math.floor(Number(others) || 0));
  if (!total || !n) return { keep: total, shares: [] };
  const keep = Math.floor(total / 2), rest = total - keep;
  return { keep, shares: Array.from({ length: n }, (_, i) => Math.floor(rest / n) + (i < rest % n ? 1 : 0)) };
}
/** The damages of dnd5e, scaled down so that they add up to `keep`. Healing is not touched. Pure. */
export function keepDamages(damages, keep, healing) {
  const hurt = damages.filter((d) => !healing.has(d.type) && Number(d.value) > 0), total = hurt.reduce((n, d) => n + Number(d.value), 0);
  let left = keep;
  hurt.forEach((d, i) => { const value = i === hurt.length - 1 ? left : Math.floor(Number(d.value) * keep / total); d.value = value; left -= value; });
  // dnd5e applies the sum it made before the hook, not the list.
  if (Number.isFinite(damages.amount)) damages.amount = Math.trunc(damages.amount - total + keep);
  return total;
}
/** What the natural d20 of one makes of the other's next one. Pure. */
export const mirrored = (natural) => (natural === 20 ? 1 : natural === 1 ? 20 : null);

export function connectFate(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, hasFeatureNamed, liveWard, actorToken, tokenWithinFeet, tokenCenter, originItem, originActor,
    updateOutputActivity, isHeavenlyOnly, domainCovers, fxData, healing } = d;
  const docOf = (token) => token?.document ?? token;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const originalOf = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id)?.system?.activities?.get?.(activity.id) ?? activity;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const from = (uuid) => { try { const doc = fromUuidSync(uuid); return doc?.documentName === "Token" ? doc.actor : doc; } catch { return null; } };
  const tokenOf = (actor) => actor?.token?.object ?? actor?.token ?? actorToken(actor);
  const flags = (effect) => effect?.flags?.[ID] ?? {};
  const effectsOf = (actor, test) => [...(actor?.effects ?? [])].filter((e) => !e.transfer && test(flags(e)) && liveWard(e));
  const free = (actor) => effectsOf(actor, (f) => f.freedom).length > 0;

  /* ---- who is on the other end of a thread, right now ---- */
  const holds = (actor, id, kind) => [...(actor?.effects ?? [])].some((e) => flags(e).fate === kind && flags(e).fateLink?.id === id && (TOGGLED.has(kind) || liveWard(e)));
  function linkedTo(effect) {
    const { fate, fateLink } = flags(effect), mine = tokenOf(effect.parent);
    if (!fateLink?.others || !mine) return [];
    return fateLink.others.map(from).filter((other) => other && holds(other, fateLink.id, fate) && tokenOf(other) && tokenWithinFeet(mine, tokenOf(other), 30));
  }
  const threads = (actor, kind) => effectsOf(actor, (f) => f.fate === kind && f.fateLink);
  /** Advantage or disadvantage these two have against each other through a Fate ("promised": attacks, "destined": saves). */
  function versus(actor, other, kind) {
    if (!actor || !other || actor === other) return null;
    return threads(actor, kind).find((e) => linkedTo(e).some((x) => x.uuid === other.uuid))?.flags[ID].fateLink.mode ?? null;
  }

  /* ---- binding: how many, how near, and the choices of each Fate, before anything is paid ---- */
  const ASKING = new Set();
  const TRAITS = { dr: "Resistance", di: "Immunity", dv: "Vulnerability", ci: "Condition" };
  const hasTrait = (actor, { trait, type }) => [...(actor?.system?.traits?.[trait]?.value ?? [])].includes(type);
  async function choices(activity, kinds) {
    const label = (row) => row?.label ?? row, sorted = (rows) => Object.entries(rows ?? {}).map(([k, v]) => [k, String(label(v))]).sort((a, b) => a[1].localeCompare(b[1]));
    const options = (rows) => rows.map(([k, v]) => `<option value="${esc(k)}">${esc(game.i18n?.localize?.(v) ?? v)}</option>`).join("");
    const mode = (name) => `<label class="jjk-pick"><span>${t(`Fate.${name}`)}</span><select name="${name}">${options([["advantage", t("Fate.Advantage")], ["disadvantage", t("Fate.Disadvantage")]])}</select></label>`;
    const asks = [...["promised", "destined"].filter((k) => kinds.includes(k)).map(mode),
      ...(kinds.includes("shared") ? [`<label class="jjk-pick"><span>${t("Fate.shared")}</span><select name="trait">${options(Object.entries(TRAITS).map(([k, v]) => [k, t(`Fate.${v}`)]))}</select></label>
        <label class="jjk-pick"><span>${t("Fate.Type")}</span><select name="type"><optgroup label="${esc(t("Fate.Damage"))}">${options(sorted(CONFIG.DND5E?.damageTypes))}</optgroup><optgroup label="${esc(t("Fate.Conditions"))}">${options(sorted(CONFIG.DND5E?.conditionTypes))}</optgroup></select></label>`] : [])];
    if (!asks.length) return {};
    return foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: activity.item.name }, position: { width: 420 }, rejectClose: false,
      content: asks.join(""), ok: { label: t("Fate.Bind"), callback: (_event, button) => { const f = button.form.elements; return { promised: f.promised?.value, destined: f.destined?.value, trait: f.trait?.value, type: f.type?.value }; } } });
  }
  async function bind(activity, usage) {
    const actor = actorOf(activity), original = originalOf(activity);
    if (ASKING.has(original.uuid)) return;
    ASKING.add(original.uuid);
    try {
      const kinds = usage.jjkEffects.map((id) => flags(original.item.effects?.get?.(id)).fate);
      const tokens = [...new Set([...(game.user?.targets ?? [])].map(docOf))].filter((tk) => tk?.actor), members = [...new Map(tokens.map((tk) => [tk.actor.uuid, tk.actor])).values()];
      let link = null;
      if (members.length >= 2) {
        const pick = await choices(original, kinds);
        if (!pick) return;
        const share = pick.trait ? { trait: pick.trait, type: pick.type } : null;
        if (share && !members.some((m) => hasTrait(m, share))) return ui.notifications.warn(t("Fate.NobodyHas"));
        link = { id: foundry.utils.randomID(), members: members.map((m) => m.uuid), mode: { promised: pick.promised ?? null, destined: pick.destined ?? null }, share };
        const mine = tokenOf(actor);
        if (kinds.some((k) => TOUCH.has(k)) && mine && tokens.some((tk) => tk.actor.uuid !== actor.uuid && !tokenWithinFeet(mine, tk, 5) && !domainCovers(actor, tk))) ui.notifications.info(t("Fate.Touch"));
      } else ui.notifications.info(t("Fate.NeedTwo"));
      await actor.setFlag(ID, "fateLink", link ?? { id: null, members: [] });
      const { workflow: _old, ...rest } = usage;
      return await original.use({ ...rest, jjkFate: true }, { configure: false }, {});
    } finally { ASKING.delete(original.uuid); }
  }
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity);
    if (activity?.id !== FATE_BIND || !actor?.isOwner || usage?.jjkFate) return;
    const limit = hasFeatureNamed(actor, "Web of Fate") ? 1 + (Number(actor.system?.attributes?.prof) || 2) : 2;
    const tokens = [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor), mine = tokenOf(actor);
    const far = mine ? tokens.filter((tk) => tk.actor.uuid !== actor.uuid && !tokenWithinFeet(mine, tk, 30) && !domainCovers(actor, tk)) : [];
    const hollow = tokens.filter((tk) => isHeavenlyOnly(tk.actor) || free(tk.actor)), problem = bindProblem({ count: tokens.length, limit, far, hollow });
    if (problem) { ui.notifications.warn(t(`Fate.${problem}`, { n: limit, names: (hollow.length ? hollow : far).map((tk) => tk.name).join(", ") })); return false; }
  }, { priority: 40, label: "fate targets" });
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    if (activity?.id !== FATE_BIND || !actorOf(activity)?.isOwner || usage?.jjkFate) return;
    if (!Array.isArray(usage?.jjkEffects)) return;
    bind(activity, usage).catch((err) => reportError("fate", err));
    return false;
  }, { priority: -60, label: "fate binding" });
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    if (activity?.id === FATE_BIND && usage?.jjkFate && hasFeatureNamed(actorOf(activity), "Web of Fate") && activity.updateSource)
      updateOutputActivity(actorOf(activity), activity, { "target.affects.count": String(1 + (Number(actorOf(activity).system?.attributes?.prof) || 2)) });
  }, { priority: 80, label: "web of fate" });

  /* ---- each applied thread knows its other ends; Shared Strengths brings what the others have ---- */
  Hooks.on("preCreateActiveEffect", quiet("fate thread", (effect) => {
    const { fate, fateLink, fatePenalty } = flags(effect), bearer = effect.parent;
    if (bearer?.documentName !== "Actor") return;
    if (fatePenalty && (free(bearer) || effectsOf(bearer, (f) => f.fatePenalty).length)) { ui.notifications.warn(t(free(bearer) ? "Fate.Free" : "Fate.NoStack", { name: bearer.name })); return false; }
    if (typeof fate !== "string" || fateLink) return;
    const link = originActor(effect)?.getFlag?.(ID, "fateLink");
    if (!link?.id || !link.members?.includes(bearer.uuid)) return;
    effect.updateSource({ [`flags.${ID}.fateLink`]: { id: link.id, others: link.members.filter((uuid) => uuid !== bearer.uuid), ...(link.mode?.[fate] ? { mode: link.mode[fate] } : {}) } });
    if (fate === "shared" && link.share && !hasTrait(bearer, link.share)) {
      const { changes = [], system } = fxData({ changes: [{ key: `system.traits.${link.share.trait}.value`, mode: 2, value: link.share.type, priority: 20 }] });
      effect.updateSource(system ? { "system.changes": system.changes } : { changes });
    }
  }));

  /* ---- Bonds and Shared Strengths pause while the ends are more than 30 ft apart (active GM) ---- */
  async function refresh() {
    if (!isActiveGM()) return;
    for (const token of canvas?.scene?.tokens ?? game.scenes?.active?.tokens ?? []) for (const effect of [...(token.actor?.effects ?? [])]) {
      const { fate, fateLink } = flags(effect);
      if (!TOGGLED.has(fate) || !fateLink || effect.duration?.expired) continue;
      const away = !linkedTo(effect).length;
      if (!!effect.disabled !== away) await effect.update({ disabled: away });
    }
  }
  let waiting = null;
  const later = () => { if (isActiveGM()) waiting ??= Promise.resolve().then(() => { waiting = null; return refresh(); }).catch((err) => reportError("fate distance", err)); return waiting; };
  onHook("updateToken", (_token, changes) => (["x", "y", "elevation", "level"].some((k) => k in (changes ?? {})) ? later() : undefined));
  onHook("deleteToken", () => later());
  onHook("createActiveEffect", (effect) => (TOGGLED.has(flags(effect).fate) ? later() : undefined));
  onHook("deleteActiveEffect", (effect) => (TOGGLED.has(flags(effect).fate) ? later() : undefined));

  /* ---- the next d20: Mirrored, a fate point, Destined One, and Freedom ---- */
  const SEEN = new WeakSet(), DONE = new WeakSet(), FORCED = new WeakMap();
  const rollerOf = (config) => (config?.subject?.documentName === "Actor" ? config.subject : actorOf(config?.subject) ?? config?.subject?.actor ?? null);
  const pre = (save) => quiet("fate roll", (config) => {
    const actor = rollerOf(config), roll = config?.rolls?.[0];
    if (!actor?.effects || SEEN.has(config)) return;
    SEEN.add(config);
    if (free(actor)) config.disadvantage = false;
    if (!roll) return;
    const spent = [], mirror = threads(actor, "mirrored").find((e) => flags(e).mirror), penalty = effectsOf(actor, (f) => f.fatePenalty)[0], bonus = save ? effectsOf(actor, (f) => f.fateBonus)[0] : null;
    for (const r of mirror ? config.rolls : []) { r.options ??= {}; if (flags(mirror).mirror === 20) r.options.minimum = 20; else r.options.maximum = 1; }
    if (mirror) spent.push(mirror);
    if (penalty) { (roll.parts ??= []).push(`-${Number(flags(penalty).fatePenalty)}`); spent.push(penalty); }
    if (bonus) { (roll.parts ??= []).push(String(Number(actor.system?.attributes?.prof) || 2)); spent.push(bonus); }
    if (spent.length) FORCED.set(actor, spent); else FORCED.delete(actor);
  });
  for (const name of ["Attack", "SavingThrow", "AbilityCheck", "Skill", "ToolCheck", "Concentration"]) Hooks.on(`dnd5e.preRoll${name}V2`, pre(["SavingThrow", "Concentration"].includes(name)));
  /** Spent once the roll exists: closing the dialog keeps it. */
  const post = quiet("fate roll", (rolls, data) => {
    const actor = rollerOf(data), spent = FORCED.get(actor) ?? [];
    // Concentration is also a saving throw: the same roll arrives twice.
    if (!actor || !rolls?.length || DONE.has(rolls)) return;
    DONE.add(rolls);
    FORCED.delete(actor);
    if (spent.length) viaTech("fateSpend", { actorUuid: actor.uuid, ids: spent.map((e) => e.id) })?.catch?.((err) => reportError("fate roll", err));
    if (spent.some((e) => flags(e).mirror) || !game.combat?.started || game.combat.combatant?.actor?.uuid !== actor.uuid) return;
    const value = mirrored([...(rolls[0].d20 ?? rolls[0].dice?.[0])?.results ?? []].find((r) => r.active !== false)?.result);
    if (value && threads(actor, "mirrored").some((e) => linkedTo(e).length)) viaTech("fateMirror", { actorUuid: actor.uuid, value })?.catch?.((err) => reportError("mirrored fate", err));
  });
  for (const name of ["rollAttackV2", "rollSavingThrow", "rollAbilityCheck", "rollSkill", "rollToolCheck", "rollConcentration"]) Hooks.on(`dnd5e.${name}`, post);
  GM_EXTRA.fateSpend = async ({ actorUuid, ids = [] }) => {
    const actor = from(actorUuid);
    for (const effect of [...(actor?.effects ?? [])].filter((e) => ids.includes(e.id))) {
      if (flags(effect).mirror) await effect.unsetFlag(ID, "mirror");
      else if (flags(effect).fatePenalty || flags(effect).fateBonus) await effect.delete();
    }
    return !!actor;
  };
  GM_EXTRA.fateMirror = async ({ actorUuid, value }) => {
    const actor = from(actorUuid);
    if (!actor || ![1, 20].includes(value)) return false;
    for (const thread of threads(actor, "mirrored")) for (const other of linkedTo(thread)) {
      const end = threads(other, "mirrored").find((e) => flags(e).fateLink.id === flags(thread).fateLink.id);
      if (!end) continue;
      await end.setFlag(ID, "mirror", value);
      await chat(other, `<p>${t("Fate.Mirror", { name: esc(other.name), n: value })}</p>`);
    }
    return true;
  };

  /* ---- Linked Suffering: the hurt one takes half and the other end the rest ---- */
  // Midi calculates on the client of whoever attacks and the GM's applies a copy of the options: the shares have to travel on them.
  const FIRST = new Map();
  Hooks.on("dnd5e.calculateDamage", quiet("linked suffering", (actor, damages, options) => {
    if (!options || !Array.isArray(damages) || options.jjkFateShare || options.midiUndo || options.only === "healing") return;
    const others = [...new Map(threads(actor, "suffering").flatMap(linkedTo).map((a) => [a.uuid, a])).values()];
    const total = damages.reduce((n, x) => n + (healing.has(x.type) ? 0 : Math.max(0, Number(x.value) || 0)), 0), { keep, shares } = splitSuffering(total, others.length);
    // One calculation per category: Midi keeps the options of the first one only.
    const part = damages.find((x) => x.midiCategory)?.midiCategory, key = `${options.midi?.itemCardUuid}|${actor.uuid}`, more = !!part && part !== "defaultDamage" && !damages.some((x) => x.midiCategory === "defaultDamage");
    const kept = (more && FIRST.get(key)) || options, rows = (kept.jjkFateRows ?? []).filter((r) => r.of !== actor.uuid || kept !== options);
    if (options.midi?.itemCardUuid && !more) { FIRST.set(key, options); if (FIRST.size > 40) FIRST.delete(FIRST.keys().next().value); }
    if (shares.length && total > 0) { keepDamages(damages, keep, healing); rows.push(...others.map((a, i) => ({ of: actor.uuid, uuid: a.uuid, amount: shares[i] })).filter((r) => r.amount)); }
    if (rows.length) kept.jjkFateRows = rows;
    else delete kept.jjkFateRows;
  }));
  Hooks.on("dnd5e.applyDamage", quiet("linked suffering", (actor, _amount, options) => {
    const rows = (options?.jjkFateRows ?? []).filter((r) => r.of === actor.uuid).map(({ uuid, amount }) => ({ uuid, amount }));
    if (!rows.length || options.midiUndo) return;
    options.jjkFateRows = options.jjkFateRows.filter((r) => r.of !== actor.uuid);
    viaTech("fateShare", { actorUuid: actor.uuid, rows })?.catch?.((err) => reportError("linked suffering", err));
  }));
  GM_EXTRA.fateShare = async ({ actorUuid, rows = [] }) => {
    const actor = from(actorUuid), ends = new Set(threads(actor, "suffering").flatMap((e) => flags(e).fateLink.others));
    for (const { uuid, amount } of rows) {
      const other = ends.has(uuid) ? from(uuid) : null, n = Math.floor(Number(amount));
      if (!other || !(n > 0)) continue;
      // It was already reduced by whoever was hurt; the other end takes it as it comes.
      await other.applyDamage([{ value: n, type: "none", properties: new Set() }], { ignore: true, jjkFateShare: true, jjk5eReaction: true });
      await chat(other, `<p>${t("Fate.Suffers", { name: esc(other.name), from: esc(actor.name), n })}</p>`);
    }
    return true;
  };
  for (const action of ["fateSpend", "fateMirror", "fateShare"]) TECH_ACTIONS.add(action);

  /* ---- Magnetic: at the start of a turn the ends come 10 ft closer; within 5 ft they tangle ---- */
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    const actor = combat.combatant?.actor, token = docOf(tokenOf(actor)), key = [combat.id, combat.round, combat.turn].join(":");
    for (const thread of threads(actor, "magnetic")) for (const other of linkedTo(thread)) {
      const end = docOf(tokenOf(other)), item = originItem(thread), pull = item?.system?.activities?.get?.(FATE_PULL);
      if (!pull || !end || tokenWithinFeet(token, end, 5)) continue;
      await GM_EXTRA.forcedMove({ actorUuid: item.actor.uuid, activityUuid: pull.uuid, results: [{ uuid: token.uuid, failed: true }], center: tokenCenter(end), centerSize: Number(end.width) || 1, key: `fate:${thread.id}:${other.uuid}:${key}` });
      if (!tokenWithinFeet(token, end, 5)) continue;
      const tangle = [...(item.effects ?? [])].find((e) => flags(e).fateTangle);
      for (const who of tangle ? [actor, other] : []) {
        if (effectsOf(who, (f) => f.fateTangle).length) continue;
        const { _id, ...data } = tangle.toObject();
        await who.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]);
      }
    }
  });

  /* ---- a wound to the soul cuts the threads of whoever takes it, at both ends ---- */
  const cut = async (effect, before = 0) => {
    const actor = effect?.parent, wound = Number(flags(effect).soulDamage) || 0;
    if (!isActiveGM() || actor?.documentName !== "Actor" || !(wound > before)) return;
    await cutThreads(actor);
  };
  /** 3.65: an attack that reaches the soul cuts them too, with or without Soul Damage. */
  async function cutThreads(actor) {
    const mine = [...actor.effects].filter((e) => typeof flags(e).fate === "string"), ids = new Set(mine.map((e) => flags(e).fateLink?.id).filter(Boolean));
    if (!mine.length) return false;
    const ends = new Map([[actor.uuid, actor], ...mine.flatMap((e) => (flags(e).fateLink?.others ?? []).map(from).filter(Boolean).map((a) => [a.uuid, a]))]);
    for (const who of ends.values()) {
      const gone = [...who.effects].filter((e) => typeof flags(e).fate === "string" && (who === actor || ids.has(flags(e).fateLink?.id))).map((e) => e.id);
      if (gone.length) await who.deleteEmbeddedDocuments("ActiveEffect", gone);
    }
    await chat(actor, `<p>${t("Fate.Cut", { name: esc(actor.name) })}</p>`);
    return true;
  }
  onHook("createActiveEffect", (effect) => (flags(effect).soulDamage ? cut(effect) : undefined));
  const WOUNDS = new WeakMap();
  Hooks.on("preUpdateActiveEffect", (effect) => { if (flags(effect).soulDamage) WOUNDS.set(effect, Number(flags(effect).soulDamage)); });
  onHook("updateActiveEffect", (effect, changes) => (foundry.utils.hasProperty(changes ?? {}, `flags.${ID}.soulDamage`) ? cut(effect, WOUNDS.get(effect) ?? 0) : undefined));

  /* ---- Strong Destiny: only under one of your Fates; twice the dice during Fate Control ---- */
  const mineOn = (actor, target) => [...(target?.effects ?? [])].some((e) => flags(e).fate && liveWard(e) && originActor(e)?.uuid === actor.uuid);
  onHook("dnd5e.preUseActivity", (activity) => {
    if (activity?.id !== UNLUCKY) return;
    const targets = [...(game.user?.targets ?? [])].map((tk) => tk.actor).filter(Boolean);
    if (targets.length && targets.every((x) => mineOn(actorOf(activity), x))) return;
    ui.notifications.warn(t("Fate.NeedFate"));
    return false;
  });
  Hooks.on("dnd5e.preRollDamageV2", quiet("fate control", (config) => {
    const activity = config?.subject, part = config?.rolls?.[0]?.parts;
    if (activity?.id === UNLUCKY && Array.isArray(part) && effectsOf(actorOf(activity), (f) => f.fateControl).length) config.rolls[0].parts = part.map((p) => String(p).replace(/^\((.+)\)d8/, "(2 * ($1))d8"));
  }));

  /* ---- Road of Karma has one Destined Foe at a time; Destined One is one creature ---- */
  onHook("createActiveEffect", async (effect) => {
    if (!isActiveGM() || !flags(effect).destinedFoe) return;
    const caster = originActor(effect);
    for (const token of canvas?.scene?.tokens ?? []) for (const old of [...(token.actor?.effects ?? [])])
      if (old.id !== effect.id && flags(old).destinedFoe && originActor(old)?.uuid === caster?.uuid) await old.delete();
  });
  const foeOf = (actor, target) => effectsOf(target, (f) => f.destinedFoe).some((e) => originActor(e)?.uuid === actor?.uuid);
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), target = [...(game.user?.targets ?? [])][0]?.actor;
    if (activity?.id !== DESTINED_PICK || !actor?.isOwner) return;
    if (!target || target.uuid === actor.uuid) return ui.notifications.warn(t("Fate.PickOne"));
    await actor.setFlag(ID, "destinedOne", target.uuid);
    await chat(actor, `<p>${t("Fate.DestinedOne", { name: esc(target.name) })}</p>`);
  });
  const nearDestined = (actor) => { const one = from(actor?.getFlag?.(ID, "destinedOne") ?? ""), a = one && tokenOf(actor), b = one && tokenOf(one); return !!(a && b && tokenWithinFeet(a, b, 30)); };
  return { versus, foeOf, nearDestined, linkedTo, refresh, cutThreads };
}
