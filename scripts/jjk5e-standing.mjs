/**
 * JJK5e — what a domain does for as long as it is open (3.51): effects that stand on its caster, its allies or everyone else inside,
 * attacks that cannot miss in it, movement and actions that it punishes, senses it inverts, charges it never runs out of, and what
 * falls when it ends. jjk5e.js calls connectStanding once; jjk5e-advanced.mjs keeps initiative 20 and the turns.
 *
 * On the item of the domain, flags.jjk5e.domainRules = {
 *   self, others, foes, allies   ids of its effects: they arrive with the domain or on entering it, and leave with it or on going out
 *   sure    { attacks?, allies?, summons?, level? }   every attack of the caster, the techniques of its allies, or its summons, cannot miss inside
 *   steps   { dice, type, feet }      damage for every `feet` that somebody else moves in it
 *   acts    { dice, type }            damage when somebody else moves or takes an action, a bonus action or a reaction
 *   sky     { dice, type, feet }      damage once per turn to whoever teleports or flies higher than `feet`; it comes down
 *   falls   { damage, type }          damage to the hostile creatures without a flying speed when it ends
 *   senses  { activity, effects }     that activity rolls a d4 for each creature it aims at: one effect for each number
 *   full    name of an item of the caster whose uses do not run out inside
 *   reach   true: the attacks and saves of its technique aim at every creature inside, without a template
 *   count   { activity, name, die }   as many dice as summons with that name are inside
 *   modes   { [activityId]: rules }   what the domain does after that activity, until another of them is used
 *   joke    { activity, boo }         Persuasion against the Insight of everyone inside; whoever rolls lower suffers `boo`
 * }
 * On an effect: standing { by, opening, id }; endsWithDomain true: it goes away with the domain of its caster; senseLost true: a Cursed Energy check at the end of each turn brings it back.
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
/** "2d10" for each of `n` steps. Pure. */
export const stepDice = (dice, n) => String(dice).replace(/^(\d+)d/, (_m, k) => `${Number(k) * n}d`);
/** Whole steps in what was moved before and now, and the feet left over. Pure. */
export function wholeSteps(left, feet, each) { const all = (Number(left) || 0) + feet, n = Math.floor((all + 1e-6) / each); return { n, left: Math.max(0, all - n * each) }; }
/** Which of the four lists of a domain reach a creature: `side` is whether it stands with the caster. Pure. */
export const standingFor = (rules, { self = false, ally = false } = {}) => (self ? rules.self ?? [] : [...(rules.others ?? []), ...(ally ? rules.allies ?? [] : rules.foes ?? [])]);

export function connectStanding(d) {
  const { MODULE_ID: ID, t, esc, chat, setting, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, baseName, getDomain, domainOpen, insideDomain, domainWard, sureHitBlocked, isBarrier, actorToken, tokenCenter, squareFeet, docClass, ceDC, checkBonus, summonerOf, originActor, levelOf, aim, updateActivity } = d;
  const docOf = (token) => token?.document ?? token, flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const tokensOf = (scene) => [...(scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk)), alive = (tk) => Number(tk.actor?.system?.attributes?.hp?.value ?? 1) > 0;
  const itemOf = (caster) => { const uuid = getDomain(caster)?.domainItemUuid; return uuid ? [...(caster.items ?? [])].find((i) => i.uuid === uuid) ?? null : null; };
  /** The rules of an open domain, with those of the effect chosen for this opening (Mandala of Dependant Origination). */
  const rulesOf = (caster) => {
    const s = getDomain(caster), rules = s?.open && !s.incomplete && domainOpen(caster) ? flags(itemOf(caster)).domainRules ?? null : null, chosen = rules?.modes && flags(caster).domainMode;
    return chosen?.opening === s?.openingId && rules?.modes?.[chosen.id] ? { ...rules, ...rules.modes[chosen.id] } : rules;
  };
  const inside = (caster, token) => insideDomain(getDomain(caster), token), side = (tk) => Number(docOf(tk)?.disposition);
  /** Whether what the domain does reaches that creature: inside it, alive and without a ward against domains. */
  const reached = (caster, tk) => alive(tk) && inside(caster, tk) && !domainWard(tk) && !isBarrier(tk) && !sureHitBlocked(caster);
  const casters = (scene) => [...new Map(tokensOf(scene).map((tk) => [tk.actor.uuid, tk.actor])).values()].filter(rulesOf);
  const stamp = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor((Number(game.time?.worldTime) || 0) / 6)}`);
  const once = (() => { const seen = new Set(); return (key) => { if (seen.has(key)) return false; seen.add(key); if (seen.size > 800) seen.delete(seen.values().next().value); return true; }; })();
  async function harm(caster, target, dice, type, label) {
    const roll = await new Roll(String(dice)).evaluate();
    await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: caster }), flavor: `<strong>${esc(label)}</strong>: ${esc(target.name)}` });
    await target.applyDamage([{ value: roll.total, type, properties: new Set(["mgc"]) }]);
  }

  /* ---- effects that stand while the domain is open ---- */
  const LAST = new Map(), QUEUE = new Map();
  async function drop(actor, test) {
    const ids = [...(actor?.effects ?? [])].filter((e) => flags(e).standing && test(flags(e).standing)).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  }
  /** Puts on each creature what it should have now, and takes away what it should not. */
  async function sync(caster) {
    const state = getDomain(caster), rules = rulesOf(caster), item = rules && itemOf(caster), before = LAST.get(caster.uuid);
    const scene = game.scenes?.get?.(state?.sceneId ?? before?.sceneId) ?? canvas?.scene;
    if (!rules) {
      if (before?.rules.falls && !state?.open) await fall(caster, before);
      LAST.delete(caster.uuid);
      for (const actor of new Map([...(game.actors ?? []), ...tokensOf(scene).map((tk) => tk.actor)].map((a) => [a.uuid, a])).values()) await drop(actor, (s) => s.by === caster.uuid);
      return;
    }
    const mine = side(actorToken(caster)), rows = new Map();
    for (const tk of tokensOf(scene)) {
      const self = tk.actor.uuid === caster.uuid, ok = self ? inside(caster, tk) : reached(caster, tk);
      if (!rows.has(tk.actor.uuid) || ok) rows.set(tk.actor.uuid, { actor: tk.actor, ids: ok ? standingFor(rules, { self, ally: side(tk) === mine }) : [] });
    }
    LAST.set(caster.uuid, { sceneId: state.sceneId, rules, name: item.name, falling: rules.falls ? tokensOf(scene).filter((tk) => side(tk) !== mine && reached(caster, tk)).map((tk) => tk.uuid) : [] });
    for (const { actor, ids } of rows.values()) {
      await drop(actor, (s) => s.by === caster.uuid && (s.opening !== state.openingId || (s.id !== "keep" && !ids.includes(s.id))));
      const has = new Set([...(actor.effects ?? [])].map((e) => flags(e).standing).filter((s) => s?.by === caster.uuid).map((s) => s.id));
      const data = ids.filter((id) => !has.has(id)).map((id) => [...item.effects].find((e) => e.id === id)?.toObject()).filter(Boolean).map(({ _id, duration: _time, ...e }) =>
        fxData({ ...e, transfer: false, disabled: false, origin: item.uuid, flags: { ...(e.flags ?? {}), [ID]: { ...(e.flags?.[ID] ?? {}), standing: { by: caster.uuid, opening: state.openingId, id: _id } } } }));
      if (data.length) await actor.createEmbeddedDocuments("ActiveEffect", data);
    }
    await refill(caster, rules);
  }
  const later = (caster) => {
    if (!caster || !isActiveGM()) return null;
    const job = (QUEUE.get(caster.uuid) ?? Promise.resolve()).then(() => sync(caster)).catch((err) => reportError("standing domain", err));
    QUEUE.set(caster.uuid, job);
    return job;
  };
  Hooks.on("preCreateActiveEffect", quiet("standing domain", (effect) => {
    const caster = flags(effect).endsWithDomain && effect.parent?.documentName === "Actor" ? originActor(effect) : null, opening = getDomain(caster)?.openingId;
    if (opening) effect.updateSource({ [`flags.${ID}.standing`]: { by: caster.uuid, opening, id: "keep" } });
  }));
  onHook("updateActor", (actor, changes) => { if (changes?.flags?.[ID] && ["domainState", "-=domainState", "domainMode"].some((key) => key in changes.flags[ID])) later(actor); });
  /** What a domain left behind when it closed with no GM connected, or when its caster was deleted. */
  async function sweep() {
    for (const actor of new Map([...(game.actors ?? []), ...tokensOf(canvas?.scene).map((tk) => tk.actor)].map((a) => [a.uuid, a])).values()) await drop(actor, ({ by, opening }) => {
      let caster = null;
      try { caster = fromUuidSync(by); } catch { /* it is in no world or scene now */ }
      const state = getDomain(caster?.actor ?? caster);
      return !(state?.open && state.openingId === opening);
    });
  }
  onHook("canvasReady", async () => {
    if (!isActiveGM()) return;
    await sweep();
    for (const caster of casters(canvas?.scene)) later(caster);
  });
  onHook("createToken", (doc) => { for (const caster of casters(doc.parent)) later(caster); });
  onHook("deleteToken", (doc) => { for (const caster of casters(doc.parent)) if (caster.uuid !== doc.actor?.uuid) later(caster); });
  // A ward raised or lost inside the domain (Simple Domain, Falling Blossom Emotion…) changes who it reaches.
  for (const hook of ["createActiveEffect", "deleteActiveEffect"]) onHook(hook, (effect) => {
    const f = flags(effect);
    if (isActiveGM() && effect?.parent?.documentName === "Actor" && !f.standing && (f.freedom || /domain|blossom|wicker/i.test(String(f.kind ?? "")))) for (const caster of casters(canvas?.scene)) later(caster);
  });

  /* ---- Heaven's Gate: «Once the domain is over, they take the maximum amount of falling damage» ---- */
  async function fall(caster, before) {
    const { damage, type } = before.rules.falls;
    for (const uuid of before.falling) {
      const actor = (await fromUuid(uuid).catch(() => null))?.actor;
      if (!actor || !(Number(actor.system?.attributes?.hp?.value) > 0) || Number(actor.system?.attributes?.movement?.fly) > 0) continue;
      await actor.applyDamage([{ value: damage, type, properties: new Set() }]);
      await chat(caster, `<p>${t("Standing.Falls", { domain: esc(before.name), name: esc(actor.name), n: damage })}</p>`);
    }
  }

  /* ---- attacks and saves that the domain of somebody else, or of the caster, makes sure ---- */
  function sure(actor, activity, target) {
    const token = actor && docOf(actorToken(actor)), aimed = docOf(target);
    if (!setting("domainSureHit") || !token || !aimed?.actor) return false;
    return casters(token.parent).some((caster) => {
      const rule = rulesOf(caster).sure, own = caster.uuid === actor.uuid;
      if (!rule || (rule.level && levelOf(caster) < rule.level) || sureHitBlocked(caster) || !inside(caster, aimed) || domainWard(aimed) || isBarrier(aimed) || !inside(caster, token)) return false;
      return (own && !!rule.attacks && activity?.type === "attack") || (!own && !!rule.allies && side(token) === side(actorToken(caster)) && !!flags(activity?.item).technique)
        || (!own && !!rule.summons && activity?.type === "attack" && summonerOf(token) === caster.uuid);
    });
  }

  /* ---- movement and actions ---- */
  const PLACE = new Map(), LEFT = new Map();
  const remember = (doc) => { if (doc?.uuid) PLACE.set(doc.uuid, { ...tokenCenter(doc), up: Number(doc.elevation) || 0 }); };
  Hooks.on("canvasReady", () => { PLACE.clear(); for (const tk of tokensOf(canvas?.scene)) remember(tk); });
  Hooks.on("createToken", remember);
  Hooks.on("deleteToken", (doc) => { PLACE.delete(doc.uuid); });
  Hooks.on("preUpdateToken", (doc, changes) => { if (["x", "y", "elevation"].some((k) => k in changes)) remember(doc); });
  onHook("updateToken", async (doc, changes, options) => {
    // Every GM remembers the place, so that whoever is the active one knows where it was.
    if (!game.user?.isGM || !["x", "y", "elevation", "disposition", "width", "height"].some((k) => k in (changes ?? {}))) return;
    const from = PLACE.get(doc.uuid), to = { ...tokenCenter(doc), up: Number(doc.elevation) || 0 };
    PLACE.set(doc.uuid, to);
    if (!isActiveGM() || !doc.actor) return;
    const list = casters(doc.parent), scale = (Number(squareFeet(doc.parent)) || 5) / (Number(doc.parent?.grid?.size) || 100);
    const blink = !!options?.teleport || ["blink", "teleport", "displace"].includes(doc.movement?.action ?? options?.movement?.[doc.id]?.action), feet = from ? Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) * scale : 0;
    for (const caster of list) {
      later(caster);
      const rules = rulesOf(caster), state = getDomain(caster);
      if (caster.uuid === doc.actor.uuid || !from || !reached(caster, doc) || !insideDomain(state, { ...tokenAt(doc, from) })) continue;
      if (rules.steps && feet > 0 && !blink) {
        const key = `${state.openingId}|${doc.uuid}`, was = LEFT.get(key), run = wholeSteps(was?.at === stamp() ? was.left : 0, feet, rules.steps.feet);
        LEFT.set(key, { at: stamp(), left: run.left });
        if (run.n) await harm(caster, doc.actor, stepDice(rules.steps.dice, run.n), rules.steps.type, itemOf(caster).name);
      }
      if (rules.acts && feet > 0) await punish(caster, doc, "move");
      if (rules.sky && ((blink && feet > 0) || to.up > rules.sky.feet) && once(`sky:${state.openingId}:${stamp()}:${doc.uuid}`)) {
        await harm(caster, doc.actor, rules.sky.dice, rules.sky.type, itemOf(caster).name);
        if (to.up > rules.sky.feet) await doc.update({ elevation: 0 }, { jjk5eForcedMove: true });
      }
    }
  });
  /** The same token where it stood before: only its place is read from it. */
  const tokenAt = (doc, center) => { const size = Number(doc.parent?.grid?.size) || 100; return { parent: doc.parent, level: doc.level, width: doc.width, height: doc.height, x: center.x - (Number(doc.width) || 1) * size / 2, y: center.y - (Number(doc.height) || 1) * size / 2 }; };
  async function punish(caster, token, what) {
    const rules = rulesOf(caster), state = getDomain(caster);
    if (!rules?.acts || caster.uuid === token.actor.uuid || !reached(caster, token) || !once(`acts:${state.openingId}:${stamp()}:${token.uuid}:${what}`)) return false;
    await harm(caster, token.actor, rules.acts.dice, rules.acts.type, itemOf(caster).name);
    return true;
  }
  GM_EXTRA.domainActs = async ({ actorUuid, what }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), token = docOf(actorToken(actor));
    if (!token || !["action", "bonus", "reaction"].includes(what)) return false;
    for (const caster of casters(token.parent)) await punish(caster, token, what);
    return true;
  };
  TECH_ACTIONS.add("domainActs");
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), token = docOf(actorToken(actor)), what = activity?.activation?.type;
    if (!token || !["action", "bonus", "reaction"].includes(what) || !casters(token.parent).some((c) => rulesOf(c).acts && c.uuid !== actor.uuid)) return;
    await viaTech("domainActs", { actorUuid: actor.uuid, what });
  });

  /* ---- Hall of Divine Bagua: «you have unlimited Jin charges» ---- */
  async function refill(caster, rules = rulesOf(caster)) {
    const item = rules?.full && [...caster.items].find((i) => baseName(i) === rules.full);
    if (item && Number(item.system?.uses?.spent) > 0 && inside(caster, actorToken(caster))) await item.update({ "system.uses.spent": 0 });
  }
  onHook("updateItem", (item, changes) => {
    if (isActiveGM() && item.parent?.documentName === "Actor" && foundry.utils.hasProperty(changes ?? {}, "system.uses.spent") && rulesOf(item.parent)?.full === baseName(item)) return refill(item.parent);
  });

  /* ---- activities of the domain that need the creatures inside ---- */
  const crowd = (caster) => tokensOf(game.scenes?.get?.(getDomain(caster)?.sceneId)).filter((tk) => tk.actor.uuid !== caster.uuid && reached(caster, tk));
  const summonsIn = (caster, name) => tokensOf(game.scenes?.get?.(getDomain(caster)?.sceneId)).filter((tk) => alive(tk) && inside(caster, tk) && summonerOf(tk) === caster.uuid && baseName(tk.actor).includes(name)).length;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const caster = actorOf(activity), rules = caster?.isOwner ? rulesOf(caster) : null;
    if (!rules) return;
    if (rules.count?.activity && rules.count.activity === activity.id && !summonsIn(caster, rules.count.name)) { ui.notifications.warn(t("Standing.NoSummons", { name: rules.count.name })); return false; }
    everyone(activity, usage);
  }, { priority: -40, label: "standing domain" });
  /** «Any Disaster Storms technique you use within your domain targets all creatures within your domain.» */
  function everyone(activity, usage) {
    const caster = actorOf(activity), rules = caster?.isOwner ? rulesOf(caster) : null, item = rules?.reach && itemOf(caster);
    if (!item || activity.item.id === item.id || flags(activity.item).technique !== flags(item).technique || !["attack", "save"].includes(activity.type) || !inside(caster, actorToken(caster))) return;
    const list = crowd(caster), remembered = usage?.midiOptions?.workflowOptions;
    aim(list.map((tk) => tk.id));
    updateActivity(caster, activity, { "target.template.type": "", "target.affects.type": "creature", "target.affects.count": "", "range.units": "any", "range.override": true, "target.override": true });
    if (usage && usage.create !== false) usage.create = { ...(usage.create ?? {}), measuredTemplate: false };
    if (remembered?.preSelectedTargetUuids) remembered.preSelectedTargetUuids = list.map((tk) => tk.uuid);
    usage?.workflow?.setTargets?.(new Set(list.map((tk) => tk.object ?? tk)));
  }
  // Midi-QOL picks its targets before dnd5e's hook.
  Hooks.on("midi-qol.preTargeting", quiet("standing domain", ({ activity, config } = {}) => { if (activity?.item) everyone(activity, config); }));
  Hooks.on("dnd5e.preRollDamageV2", quiet("standing domain", (config) => {
    const activity = config?.subject, caster = actorOf(activity), rule = rulesOf(caster)?.count;
    if (rule?.activity && rule.activity === activity?.id && config.rolls?.[0]) config.rolls[0].parts = [`${Math.max(1, summonsIn(caster, rule.name))}${rule.die}`];
  }));
  GM_EXTRA.domainSenses = async ({ actorUuid, tokens = [] }) => {
    const caster = await fromUuid(actorUuid).catch(() => null), rule = rulesOf(caster)?.senses, item = rule && itemOf(caster), rows = [];
    if (!rule) return false;
    for (const tk of crowd(caster).filter((x) => tokens.includes(x.id))) {
      const n = (await new Roll("1d4").evaluate()).total, source = [...item.effects].find((e) => e.id === rule.effects[n - 1]);
      if (!source || [...tk.actor.effects].some((e) => liveWard(e) && flags(e).senseLost && e.name === source.name)) continue;
      const { _id, ...data } = source.toObject();
      await tk.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: item.uuid, flags: { ...(data.flags ?? {}), [ID]: { ...(data.flags?.[ID] ?? {}), standing: { by: caster.uuid, opening: getDomain(caster).openingId, id: "keep" } } } })]);
      rows.push(`${esc(tk.name)} (${n}): ${esc(source.name)}`);
    }
    if (rows.length) await chat(caster, `<p>${rows.join("<br>")}</p>`);
    return true;
  };
  TECH_ACTIONS.add("domainSenses");
  GM_EXTRA.domainJoke = async ({ actorUuid, total }) => {
    const caster = await fromUuid(actorUuid).catch(() => null), rule = rulesOf(caster)?.joke, boo = rule && itemOf(caster)?.system?.activities?.get?.(rule.boo), out = [];
    if (!boo || !Number.isFinite(Number(total))) return false;
    for (const tk of crowd(caster)) {
      const rolls = await tk.actor.rollSkill({ skill: "ins", target: Number(total) }, { configure: false }, {}), mine = Number([rolls].flat()[0]?.total);
      if (!(mine >= Number(total))) out.push(tk);
    }
    if (!out.length) return true;
    await aim(out.map((tk) => tk.id));
    await boo.use({}, { configure: false }, {});
    return true;
  };
  TECH_ACTIONS.add("domainJoke");
  onHook("dnd5e.postUseActivity", async (activity) => {
    const caster = actorOf(activity), rules = caster?.isOwner ? rulesOf(caster) : null;
    if (rules?.senses?.activity && rules.senses.activity === activity?.id) await viaTech("domainSenses", { actorUuid: caster.uuid, tokens: [...(game.user?.targets ?? [])].map((tk) => tk.id) });
    if (rules?.modes?.[activity?.id]) await caster.setFlag(ID, "domainMode", { opening: getDomain(caster).openingId, id: activity.id });
    if (rules?.joke?.activity && rules.joke.activity === activity?.id) {
      const rolls = await caster.rollSkill({ skill: "per" }, { configure: false }, {}), total = Number([rolls].flat()[0]?.total);
      if (Number.isFinite(total)) await viaTech("domainJoke", { actorUuid: caster.uuid, total });
    }
  });
  // «A creature can make a Cursed Energy check at the end of their turn to regain their lost sense.»
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat), who = step.forward ? step.before?.actor : null;
    for (const effect of [...(who?.effects ?? [])].filter((e) => flags(e).senseLost && liveWard(e))) {
      const caster = await fromUuid(flags(effect).standing?.by ?? "").catch(() => null), dc = caster ? ceDC(caster) : 10, roll = await new Roll(`1d20 + ${checkBonus(who)}`).evaluate();
      await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: who }), flavor: `<strong>${esc(effect.name)}</strong>: ${t("Standing.SenseCheck", { dc })}` });
      if (roll.total >= dc) await effect.delete();
    }
  });

  return { sure, sync, rulesOf };
}
