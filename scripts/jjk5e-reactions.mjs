/**
 * JJK5e — the reaction engine (3.57). It names what happens in the combat, finds who can answer it and offers only that, once, in one
 * card for each creature and moment, with a window that gathers the cards of its user. What a reaction changes goes through the same
 * corrections as a repeated roll (jjk5e-corrections.mjs), so the undo of a use knows it. jjk5e.js calls connectReactions once.
 *
 * What answers what is in jjk5e-moments-data.mjs. The active GM decides who is offered something, because only that client can read every
 * creature; without a GM the client that made the roll does it for its own. There is no timer: an offer lasts until the next turn of its
 * owner begins, its use is taken back, or its owner can no longer do it.
 *
 * On the card: flags.jjk5e.moment = { root, actor, kind, cycle, options: { [activityId]: event }, ignored? }.
 * Hooks.callAll("jjk5e.moment", { kind, … }) says every moment to the macros of the table, with uuids and never with numbers of the sheet.
 */
import { cameFrom, isProp } from "./jjk5e-base.mjs";
import { MOMENTS } from "./jjk5e-moments-data.mjs";
import { askInk, inkPick } from "./jjk5e-ink-forms.mjs";
import { traitFits } from "./jjk5e-energy-trait.mjs";

/** What disadvantage (−1) or advantage (+1) does to a d20 that is already on the table. `dice`: its d20s in the order they fell. Pure. */
export function tilted({ dice = [], advantage = false, disadvantage = false, natural = null }, side, fresh) {
  const adv = advantage || side > 0, dis = disadvantage || side < 0, was = Math.sign(Number(advantage) - Number(disadvantage)), now = Math.sign(Number(adv) - Number(dis));
  if (natural === null || was === now) return natural;
  // One cancels the other: the first die is the only one.
  if (now === 0) return dice[0] ?? natural;
  return now > 0 ? Math.max(natural, fresh) : Math.min(natural, fresh);
}
/** The words of a row: everything that the moment has to be like. Pure. */
export function rowLimits(rule) {
  return [rule.melee && "melee", rule.ranged && "ranged", rule.weapon && "weapon", rule.technique && "technique", rule.sure && "sure", rule.sees && "sees", rule.dodging && "dodging", rule.domain && "domain", rule.stands && "stands", rule.feet && ["feet", { n: rule.feet }]].filter(Boolean);
}

/** The name of an activity without what the card says apart («Reaction (2 CE): …»), or "" when nothing else is left. Pure. */
export function shortName(label, item) {
  const text = String(label ?? "").replace(/^(reaction|reacción)(\s*\([^)]*\))?\s*([:·—–-]\s*|(?=\+\s)|$)/i, "").replace(/\s*\((?:\d+|\d+\+|[X\d ]+) (?:CE|EM)\)/gi, "").trim();
  return text === item ? "" : text;
}

export function connectReactions(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, setting, deciders, actorToken, tokenDocs, feetBetween, liveWard, baseName, originActor, cards, rewind } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor ?? null, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const activitiesOf = (item) => [...(item?.system?.activities?.values?.() ?? Object.values(item?.system?.activities ?? {}))];
  const live = (actor, test) => [...(actor?.effects ?? [])].find((e) => liveWard(e) && test(e)) ?? null;
  const mine = () => new Set([...tokenDocs()].map((tk) => tk.actor).filter(Boolean)), tokenOf = (actor) => docOf(actorToken(actor));

  /* ---- what each creature could answer: read once, until its items change ---- */
  const KNOWN = new WeakMap();
  function answersOf(actor) {
    let rows = KNOWN.get(actor);
    if (!rows) { rows = [...(actor.items ?? [])].flatMap((item) => activitiesOf(item).filter((a) => MOMENTS[a.id]?.on && traitFits(item, a.id)).map((activity) => ({ id: activity.id, item: item.id, rule: MOMENTS[activity.id] }))); KNOWN.set(actor, rows); }
    return rows;
  }
  for (const name of ["createItem", "updateItem", "deleteItem"]) Hooks.on(name, (item) => { const actor = item?.actor ?? item?.parent; if (actor?.documentName === "Actor") KNOWN.delete(actor); });
  Hooks.on("updateActiveEffect", (effect) => { const actor = effect?.parent?.documentName === "Item" ? effect.parent.actor : null; if (actor) KNOWN.delete(actor); });
  const wants = (kind) => [...mine()].some((a) => answersOf(a).some((r) => r.rule.on.includes(kind)));
  /** Whether somebody can change a roll: jjk5e-table-wiring.mjs keeps the last ones only then. */
  const wantsRolls = (actor) => answersOf(actor).some((r) => r.rule.then || r.rule.adds || r.rule.on.some((k) => ["hit", "missed", "saved"].includes(k)));

  /* ---- who can answer it ---- */
  const hostile = (a, b) => { const x = Number(tokenOf(a)?.disposition), y = Number(tokenOf(b)?.disposition); return Number.isFinite(x) && Number.isFinite(y) && x !== y && (x === -1 || y === -1); };
  const summonedBy = (actor) => { const token = tokenOf(actor); return flags(token).summon?.summonerUuid ?? flags(token).summonedBy ?? flags(actor).summonedBy ?? null; };
  const starts = (names, effect) => names.some((n) => effect.name?.startsWith(n));
  function relation(rule, me, source, subject, ev) {
    const own = subject === me, roller = ["hit", "missed"].includes(ev.kind) ? source : ev.kind === "saved" ? subject : null;
    switch (rule.who ?? "self") {
      case "self": return own;
      case "other": return !own && (rule.foe ? hostile(me, subject) : !!rule.being || !!rule.marked || ev.kind === "down" || !hostile(me, subject));
      case "any": return own || !hostile(me, subject);
      case "roll": return roller === me || (!!rule.orHit && ev.kind === "hit" && own);
      case "ally": return !!roller && (roller === me || !hostile(me, roller));
      case "mount": return !own && [...(subject.effects ?? [])].some((e) => flags(e).riddenBy === me.uuid);
      case "own": return ev.kind === "missed" ? source === me : own;
      case "roller": return !!roller && roller !== me && hostile(me, roller);
      case "killer": return source === me && !own;
      case "puppet": return summonedBy(subject) === me.uuid;
      case "spirit": return summonedBy(subject) === me.uuid && /vengeful spirit/i.test(`${subject.name} ${flags(tokenOf(subject)).summon?.technique ?? ""}`);
      default: return false;
    }
  }
  const OPTIONAL = { shield: (actor) => [...actor.items].some((i) => i.system?.equipped && i.system?.type?.value === "shield"), guard: (actor) => [...actor.items].some((i) => i.system?.equipped && (i.type === "weapon" && !flags(i).basicStrike && i.system?.type?.value !== "natural" || i.system?.type?.value === "shield")),
    fin: (actor) => [...actor.items].some((i) => i.type === "weapon" && i.system?.equipped && (i.system.properties?.has?.("fin") ?? [...(i.system.properties ?? [])].includes("fin"))) };
  const powered = (activity) => !!flags(activity?.item).technique || Number(flags(activity?.item).ceCosts?.[activity?.id]) > 0;
  /** Why that creature cannot answer that moment with that activity; null when it can. */
  function refusal(actor, activity, rule, ev) {
    const me = tokenOf(actor), source = get(ev.source), subject = get(ev.subject), rolls = ev.kind === "saved" ? subject : source, there = tokenOf(rule.to === "subject" ? subject : rule.to === "roller" || rule.who === "roller" ? rolls : source), hp = Number(actor.system?.attributes?.hp?.value);
    if (!subject || !relation(rule, actor, source, subject, ev)) return "who";
    if (hp <= 0 || d.incapacitated(actor)) return "down";
    if (game.combat?.started && spends(actor, activity, rule) && d.reactionSpent(actor) && !(d.extraLeft(actor, activity) > 0)) return "reactionUsed";
    if (rule.ok !== undefined && ev.kind === "saved" && !!ev.ok !== rule.ok) return "result";
    if (rule.melee && ev.range !== "melee" || rule.ranged && ev.range !== "ranged" || rule.weapon && !ev.weapon || rule.technique && !ev.technique || rule.attack && !ev.attack || rule.sure && ev.kind !== "domain" && !ev.sure) return "moment";
    if (rule.ammo && ev.ammo !== activity.item.id) return "moment";
    // «All magic and cursed energy-related features are deactivated against this weapon.»
    if (powered(activity) && source !== actor && ["aimed", "hit", "missed", "hurt"].includes(ev.kind) && flags(get(ev.item)).nullifies) return "moment";
    if (rule.types && !ev.types?.some((x) => rule.types.includes(x)) || rule.shape && !rule.shape.includes(ev.shape) || rule.ability && !rule.ability.includes(ev.ability) || rule.saved && !(ev.saved?.ability === rule.saved && ev.saved.ok)) return "moment";
    if (rule.being && !(rule.being === "spirit" ? d.isSpirit(subject) : d.isSpirit(subject) || !!summonedBy(subject) || /cursed corpse|shikigami/i.test(subject.system?.details?.type?.subtype ?? ""))) return "who";
    if (rule.marked && !live(rule.who === "roller" ? rolls : subject, (e) => (e.name?.startsWith(rule.marked) || flags(e).technique === rule.marked) && originActor(e)?.uuid === actor.uuid)) return "marked";
    if (rule.stars && !d.stars()?.wrongAim(actor, source, ev.activity)) return "marked";
    if (rule.notWith && [...subject.items].some((i) => baseName(i) === rule.notWith)) return "who";
    if (rule.tool && !live(get(ev.item), (e) => flags(e).imbuedTool)) return "moment";
    if (rule.until && d.levelOf(actor) > rule.until) return "level";
    if (rule.during && !live(actor, (e) => starts(rule.during, e))) return "effect";
    if (rule.dodging && !d.dodging(actor)) return "dodging";
    if (rule.domain && !d.domainOpen(actor)) return "domain";
    // A defence that already stands gives nothing more; a barrier with no hit points left can be raised again.
    if (rule.ward && live(actor, (e) => flags(e).kind === rule.ward && flags(e).hp !== 0)) return "ward";
    if (rule.wields && !OPTIONAL[rule.wields]?.(actor)) return "wields";
    if (rule.stored && !flags(actor).storedDie) return "effect";
    if (rule.stored && flags(actor).storedDie.target && get(flags(actor).storedDie.target)?.actor !== get(ev.roll?.actor) && flags(actor).storedDie.target !== ev.roll?.actor) return "who";
    if (rule.feet && there && !(feetBetween(me, there) <= rule.feet)) return "range";
    if (rule.sees && there !== me && (there?.hidden || actor.statuses?.has?.("blinded"))) return "sees";
    if (activity.canUse === false) return "uses";
    const max = Number(activity.item.system?.uses?.max) || 0, needs = [...(activity.consumption?.targets ?? [])].some((x) => x.type === "itemUses" && !x.target);
    if (needs && max > 0 && !(max - (Number(activity.item.system.uses.spent) || 0) > 0)) return "uses";
    return blocked(actor, activity);
  }
  const spends = (_actor, activity, rule) => rule.costs !== "nothing" && String(activity.activation?.type ?? "").startsWith("reaction");
  /** What stops that use now, whatever the moment is: energy, burnout, limits, Miracles… */
  const blocked = (actor, activity) => { const q = d.preflight(actor, activity); return q && !q.allowed ? q.reason : d.trackerWhy(actor, activity) ? "tracker" : null; };
  /** Every option of a creature for that moment: { [activityId]: event }. */
  const optionsFor = (actor, ev) => Object.fromEntries(answersOf(actor).filter((r) => r.rule.on.includes(ev.kind)).map((r) => [r, actor.items.get(r.item)?.system?.activities?.get?.(r.id)])
    .filter(([r, activity]) => activity && !refusal(actor, activity, r.rule, ev)).map(([r, activity]) => [r.id, { ...ev, uuid: activity.uuid }]));

  /* ---- the card ---- */
  const cycleOf = (actor) => d.reactionStamp(actor) ?? null;
  const nameOf = (uuid) => { const actor = get(uuid), token = tokenOf(actor); return token?.hidden ? t("Moment.Somebody") : token?.name ?? actor?.name ?? t("Moment.Somebody"); };
  const titleOf = (ev, me) => t(`Moment.On.${ev.kind}${ev.kind === "saved" ? (ev.ok ? "Yes" : "No") : ""}${ev.subject === me && ["aimed", "hit", "missed", "hurt"].includes(ev.kind) ? "You" : ""}`, { source: esc(nameOf(ev.source)), subject: esc(nameOf(ev.subject)), n: ev.loss ? ev.loss.hp + ev.loss.temp : 0 });
  const says = (rule) => { const then = rule.then ?? {}, f = then.fails; return Object.entries(f ?? then).map(([k, v]) => t(`Moment.Does.${k}${k === "less" && ["half", "all"].includes(v) ? `.${v}` : k === "less" ? ".roll" : ""}`, { n: esc(["string", "number"].includes(typeof v) ? String(v) : "") })).map((x) => (f ? t("Moment.IfFails", { text: x }) : x)); };
  const armorGiven = (activity) => { const n = d.armorOf(activity, actorOf(activity)); return n > 0 ? [t("Moment.Does.armor", { n })] : []; };
  const lasting = (activity) => { const e = (activity.effects ?? []).map((x) => activity.item.effects?.get?.(x._id)).find(Boolean), u = e?.duration ?? {}; if (!e) return "";
    const n = Number(u.value ?? u.rounds ?? u.seconds) || 0, unit = u.units ?? (u.rounds ? "rounds" : u.seconds ? "seconds" : "");
    return n && ["rounds", "turns", "minutes", "hours", "seconds"].includes(unit) ? t(`Moment.Lasts.${unit}`, { n }) : ""; };
  const picture = (item) => `<img src="${esc(item.img ?? "icons/svg/mystery-man.svg")}" alt="">`;
  /** One option. The button is the same one whether it is drawn in the chat or in the window. */
  function rowHTML({ item, name, cost, kind, does, target, lasts, limits, button, uuid }) {
    const facts = [item.flags?.[ID]?.technique ?? (item.flags?.[ID]?.forTechniques ?? [])[0], t(`Moment.Pays.${kind}`), cost ? t("Moment.Cost", { n: cost }) : null, target ? t("Moment.Target", { name: esc(target) }) : null, lasts ? esc(lasts) : null].filter(Boolean);
    return `<li class="jjk-moment-row">${picture(item)}<div class="jjk-moment-text"><b>${esc(name)}</b><small>${facts.join(" · ")}</small>${does.length ? `<p>${does.join(" ")}</p>` : ""}${limits.length ? `<small class="jjk-moment-limits">${limits.join(" · ")}</small>` : ""}<small class="jjk-moment-state" data-jjk5e-state="${esc(uuid)}" role="status"></small></div>
      <div class="jjk-moment-do">${button}<button type="button" class="jjk-moment-more" data-jjk5e-more="${esc(item.uuid)}" aria-label="${esc(t("Moment.More", { name: item.name }))}" data-tooltip="${esc(t("Moment.More", { name: item.name }))}"><i class="fas fa-book-open" inert></i></button></div></li>`;
  }
  function optionRow(actor, id, ev) {
    const rule = MOMENTS[id], activity = get(ev.uuid), item = activity?.item;
    if (!item) return "";
    const q = d.preflight(actor, activity), aim = rule.aim === "source" ? ev.source : rule.aim === "roller" ? ev.roll?.actor : ev.subject;
    return rowHTML({ item, uuid: ev.uuid, name: [item.name, shortName(d.activityLabel(activity), item.name)].filter(Boolean).join(" — "), cost: q?.cost ?? 0, kind: spends(actor, activity, rule) ? "reaction" : "free",
      does: [...says(rule), ...(rule.adds && ev.kind !== "aimed" ? [t("Moment.Does.adds")] : armorGiven(activity))], target: rule.aim && aim !== actor.uuid ? nameOf(aim) : null, lasts: lasting(activity), limits: rowLimits(rule).map((x) => (Array.isArray(x) ? t(`Moment.Limit.${x[0]}`, x[1]) : t(`Moment.Limit.${x}`))),
      button: `<button type="button" data-jjk5e-react="${esc(id)}"><i class="fas fa-bolt" inert></i> ${t("Moment.Use")}</button>` });
  }
  function body(actor, moment, extra = "") {
    const list = Object.entries(moment.options), first = moment.title ?? titleOf(list[0]?.[1] ?? moment, actor.uuid);
    return `<section class="jjk-moment"><header><i class="fas fa-bolt" inert></i><b>${esc(tokenOf(actor)?.name ?? actor.name)}</b><span>${first}</span></header><ul>${extra}${list.map(([id, ev]) => optionRow(actor, id, ev)).join("")}</ul>
      <footer><span class="jjk-moment-left" data-jjk5e-left="${esc(actor.uuid)}"></span><button type="button" data-jjk5e-ignore><i class="fas fa-times" inert></i> ${t("Moment.Ignore")}</button></footer></section>`;
  }
  const forUsers = (actor) => [...new Set([...[...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id), ...deciders(actor)])];

  /* ---- the moments, one after another ---- */
  const ROOTS = new Map(), CHAIN = { last: Promise.resolve() };
  const rootOf = (key) => { if (!ROOTS.has(key)) { ROOTS.set(key, { at: Date.now(), cards: new Map() }); for (const k of ROOTS.keys()) if (ROOTS.size > 60) ROOTS.delete(k); else break; } return ROOTS.get(key); };
  const on = () => { try { return setting("reactionOffers") !== false; } catch { return true; } };
  async function post(actor, key, options, extra) {
    const root = rootOf(key), known = root.cards.get(actor.uuid), message = known && game.messages?.get?.(known), had = message ? flags(message).moment : null;
    if (!extra && !Object.keys(options).length) return null;
    if (had && !extra && !had.ignored) {
      const more = Object.entries(options).filter(([id]) => !had.options[id]), changed = Object.entries(options).filter(([id, ev]) => had.options[id] && ev.roll && !had.options[id].roll);
      if (!more.length && !changed.length) return message;
      const moment = { ...had, options: { ...had.options, ...Object.fromEntries([...more, ...changed]) } };
      return message.update({ content: body(actor, moment), [`flags.${ID}.moment`]: moment });
    }
    const first = Object.values(options)[0], moment = { root: key, actor: actor.uuid, kind: first?.kind ?? "hurt", cycle: cycleOf(actor), options, ...(extra ? { title: extra.title, from: extra.from } : {}) };
    const made = await chat(actor, body(actor, moment, extra?.rows ?? ""), { whisper: forUsers(actor), flags: { [ID]: { moment, ...(extra?.flags ?? {}) } } });
    if (made?.id && !extra) root.cards.set(actor.uuid, made.id);
    return made;
  }
  /** `ev`: { kind, source, subject, root, … } with uuids. Tells everybody who can answer. */
  async function tell(ev) {
    Hooks.callAll("jjk5e.moment", { kind: ev.kind, source: ev.source, subject: ev.subject, activity: ev.activity ?? null, root: ev.root, ...(ev.kind === "hit" ? { critical: !!ev.crit } : {}), ...(ev.kind === "saved" ? { ok: !!ev.ok } : {}) });
    // An object with hit points is not a creature: nobody protects it with a reaction.
    if (!on() || isProp(tokenOf(get(ev.subject)))) return [];
    const out = [];
    for (const actor of mine()) {
      if (!answersOf(actor).some((r) => r.rule.on.includes(ev.kind)) || !actor.isOwner) continue;
      const options = quiet("reactions", optionsFor)(actor, ev) ?? {}, rows = Object.entries(options);
      if (!rows.length) continue;
      if (setting("reactionGroup") === false) for (const [id, one] of rows) out.push(await post(actor, `${ev.root}|${id}`, { [id]: one })); else out.push(await post(actor, ev.root, options));
    }
    return out.filter(Boolean);
  }
  /** Runs where every creature can be read: the active GM. Moments are told in order, so that a card is never made twice. */
  const inOrder = (fn) => { const next = CHAIN.last.catch(() => null).then(fn); CHAIN.last = next.catch(() => null); return next; };
  GM_EXTRA.moment = async ({ actorUuid, events = [] }) => {
    const known = get(actorUuid);
    if (known?.documentName !== "Actor") return false;
    // Who asks only tells what that creature does or suffers.
    const rows = events.filter((ev) => ev && [ev.source, ev.subject].includes(actorUuid)).slice(0, 40);
    return inOrder(async () => { for (const ev of rows) { if (ev.kind === "saved") { await saveKnown(ev); await saveAnswered(ev); } await (ev.kind === "hurt" ? hurt(ev) : ev.kind === "saving" ? tell(savedAlready(ev)) : tell(ev.by ? { ...ev, root: rolledRoot(ev) } : ev)); } return true; });
  };
  TECH_ACTIONS.add("moment");
  function raise(actor, events) {
    if (!actor?.uuid || !events.length) return null;
    const send = isActiveGM() || !game.users?.activeGM ? GM_EXTRA.moment({ actorUuid: actor.uuid, events }) : viaTech("moment", { actorUuid: actor.uuid, events });
    return Promise.resolve(send).catch((err) => reportError("reactions", err));
  }

  /* ---- what happens ---- */
  const isTechnique = (activity) => !!flags(activity?.item).technique, energyOf = (activity) => Number(flags(activity?.item).ceCosts?.[activity?.id]) || 0;
  const rangeOf = (activity) => activity?.attack?.type?.value || (/R$/.test(String(activity?.item?.system?.type?.value ?? "")) ? "ranged" : "melee");
  const about = (activity) => ({ source: actorOf(activity)?.uuid ?? null, activity: activity?.uuid ?? null, item: activity?.item?.uuid ?? null, technique: isTechnique(activity) || energyOf(activity) > 0, ce: energyOf(activity), attack: activity?.type === "attack",
    ...(activity?.type === "attack" ? { range: rangeOf(activity), weapon: activity.attack?.type?.classification !== "spell" } : {}), ...(activity?.target?.template?.type ? { shape: activity.target.template.type } : {}) });
  const targetsNow = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const cardOf = (results) => results?.message?.id ?? results?.id ?? null;
  onHook("dnd5e.postUseActivity", (activity, _usage, results) => {
    const actor = actorOf(activity);
    if (!actor?.isOwner) return;
    const info = about(activity), root = cardOf(results) ?? `${activity.uuid}|${Date.now()}`, events = [];
    for (const tk of targetsNow()) {
      if (tk.actor.uuid === actor.uuid && activity.type !== "save") continue;
      const kind = activity.type === "attack" ? "aimed" : activity.type === "save" ? "saving" : null;
      if (kind) events.push({ ...info, kind, subject: tk.actor.uuid, root, sure: d.sureAgainst(actor, activity, tk), ...(kind === "saving" ? { ability: [...(activity.save?.ability ?? [])][0] ?? null } : {}) });
    }
    if (info.ce > 0 || info.technique) events.push({ ...info, kind: "energy", subject: actor.uuid, root: `${root}|energy` });
    const asked = events.filter((ev) => wants(ev.kind));
    if (asked.length) raise(actor, asked);
  }, { priority: 60, label: "reactions" });
  onHook("dnd5e.rollAttackV2", (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), [roll] = [rolls].flat(), targets = targetsNow();
    if (!actor?.isOwner || !roll || !targets.length || !(wants("hit") || wants("missed") || wants("aimed"))) return;
    const info = about(activity), kept = d.atOf(roll), natural = roll.dice?.find?.((x) => x.faces === 20)?.total ?? null, threshold = Number(roll.options?.criticalSuccess) || 20;
    const events = targets.filter((tk) => tk.actor.uuid !== actor.uuid).map((tk) => {
      const ac = Number(tk.actor.system?.attributes?.ac?.value), hit = !d.stopped(activity, tk, roll) && (roll.isCritical || natural === 20 || (natural !== 1 && !(Number(roll.total) < ac)));
      return { ...info, kind: hit ? "hit" : "missed", crit: !!roll.isCritical || natural >= threshold, subject: tk.actor.uuid, root: null, ammo: roll.options?.ammunition || null, sure: d.sureAgainst(actor, activity, tk), roll: { actor: actor.uuid, type: "attack", at: kept } };
    });
    if (events.some((ev) => ev.kind === "missed")) lastPiece(actor, data.ammoUpdate);
    // The first roll of an attack belongs to the card that declared it; the GM knows which one.
    raise(actor, events.flatMap((ev) => [{ ...ev, kind: "aimed" }, ev]).map((ev) => ({ ...ev, root: `roll|${actor.uuid}|${kept}`, by: activity.id })));
  }, { priority: 60, label: "reactions" });
  /** The last piece of an ammunition that answers its own miss: dnd5e would throw it away before anybody can answer. It goes when the turn does. */
  function lastPiece(actor, update) {
    const item = update?.destroy && game.combat?.started ? actor.items?.get?.(update.id) : null;
    if (!item || !activitiesOf(item).some((a) => MOMENTS[a.id]?.ammo)) return;
    update.destroy = false;
    item.setFlag(ID, "fired", true).catch((err) => reportError("last piece", err));
  }
  const spentPieces = (combat) => {
    if (!isActiveGM()) return;
    for (const actor of new Set([...(combat?.combatants ?? [])].map((c) => c.actor).filter(Boolean))) {
      const ids = [...actor.items].filter((i) => flags(i).fired && !(Number(i.system?.quantity) > 0)).map((i) => i.id);
      if (ids.length) actor.deleteEmbeddedDocuments("Item", ids).catch((err) => reportError("last piece", err));
    }
  };
  onHook("updateCombat", (combat, changes) => (changes?.turn !== undefined || changes?.round !== undefined ? spentPieces(combat) : undefined), { priority: 90, label: "last piece" });
  onHook("deleteCombat", spentPieces, { priority: 90, label: "last piece" });
  const rolledRoot = (ev) => { const record = ev.roll && ev.by ? rewind.useOfRoll({ type: ev.roll.type, at: ev.roll.at, activity: ev.by }, ev.roll.actor) : null; return record ? rewind.cards(record)[0]?.id ?? ev.root : ev.root; };

  const ASKED = new WeakMap(), SAVED = new Map();
  Hooks.on("dnd5e.preRollSavingThrowV2", quiet("reactions", (config, _dialog, message) => { if (config?.subject) ASKED.set(config.subject, d.saveActivity(config, message)?.uuid ?? null); }));
  onHook("dnd5e.rollSavingThrow", (rolls, data) => {
    const actor = data?.subject, [roll] = [rolls].flat(), dc = Number(roll?.options?.target), activity = get(ASKED.get(actor));
    ASKED.delete(actor);
    if (!actor?.isOwner || actor.documentName !== "Actor" || !roll || !(dc > 0)) return;
    const ok = Number(roll.total) >= dc, kept = d.atOf(roll);
    SAVED.set(actor.uuid, { ability: data.ability, ok, activity: activity?.uuid ?? null });
    const focus = data.ability === "con" && !activity && !ok && !!actor.concentration?.effects?.size, ev = { ...(activity ? about(activity) : { source: null }), kind: "saved", ok, ability: data.ability, subject: actor.uuid, roll: { actor: actor.uuid, type: "save", at: kept }, root: `save|${actor.uuid}|${kept}` };
    raise(actor, [ev, ...(focus ? [{ ...ev, kind: "focus", root: `${ev.root}|focus` }] : [])].filter((x) => wants(x.kind) || wants("saving") || MOMENTS[activity?.id]?.then?.fails));
  }, { priority: 60, label: "reactions" });

  /** What `dnd5e.applyDamage` says, once for each creature and hit. */
  function damaged(actor, amount, options, loss) {
    const activity = d.sourceActivity(options), from = options?.originatingMessage?.id ?? options?.origin?.id ?? "", saved = SAVED.get(actor.uuid);
    const ev = { ...(activity ? about(activity) : { source: d.damageSource(options).actor?.uuid ?? null }), kind: "hurt", subject: actor.uuid, amount: Math.floor(Number(amount) || 0), loss: { hp: Math.floor(loss?.hp ?? amount), temp: Math.floor(loss?.temp ?? 0) }, types: options?.jjk5eDamageTypes ?? [], soul: options?.jjk5eSoul ?? null, pierces: !!options?.jjk5ePierces, card: from,
      saved: saved && activity && saved.activity === activity.uuid ? { ability: saved.ability, ok: saved.ok } : null, before: options?.jjk5eBefore ?? null, clash: options?.jjk5eClash ?? null, at: Date.now(), root: `hurt|${from}|${actor.uuid}|${foundry.utils.randomID?.() ?? Date.now()}` };
    return raise(actor, [ev]);
  }
  /** GM: the card of whoever was hurt has its reductions, its healing and what answers the hit; the others get their own. */
  async function hurt(ev) {
    const actor = get(ev.subject), rows = actor ? d.damageRows(actor, ev).filter((x) => !(flags(get(ev.item)).nullifies && powered(x.activity))) : [], made = rows.map((r) => rowHTML({ item: r.item, uuid: r.activity?.uuid ?? "", name: r.name, cost: r.cost ?? 0, kind: r.free ? "free" : "reaction", does: r.does ?? [], target: null, lasts: null, limits: r.limits ?? [], button: r.button }));
    Hooks.callAll("jjk5e.moment", { kind: "hurt", source: ev.source, subject: ev.subject, activity: ev.activity ?? null, root: ev.root });
    const mineToo = on() && actor ? quiet("reactions", optionsFor)(actor, ev) ?? {} : {};
    if (made.length || Object.keys(mineToo).length) await post(actor, ev.root, mineToo, { rows: made.join(""), title: t("DamageReaction.Prompt", { name: esc(actor.name), n: ev.amount }), from: ev.card, flags: { damageOffer: { damage: ev.loss.hp + ev.loss.temp, types: ev.types, soul: ev.soul ?? null, at: ev.at, before: ev.before, clash: ev.clash } } });
    if (!on()) return;
    for (const other of mine()) if (other !== actor && answersOf(other).some((r) => r.rule.on.includes("hurt"))) { const options = quiet("reactions", optionsFor)(other, ev) ?? {}; if (Object.keys(options).length) await post(other, ev.root, options); }
  }

  onHook("updateActor", async (actor, changes, options) => {
    if (!isActiveGM() || options?.jjkRewind) return;
    if (foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value")) {
      if (Number(actor.system?.attributes?.hp?.value) > 0) { DOWN.delete(actor.uuid); return; }
      if (DOWN.has(actor.uuid)) return;
      DOWN.add(actor.uuid);
      const by = options?.jjkBy ? { source: options.jjkBy, at: Date.now() } : LASTHIT.get(actor.uuid);
      if (wants("down")) await inOrder(() => tell({ kind: "down", source: by && Date.now() - by.at < 5000 ? by.source : null, subject: actor.uuid, root: `down|${actor.uuid}|${Date.now()}` }));
    }
  });
  // What nothing of the module answers is only said: a macro of the table can listen to it.
  const announce = (kind, actor, extra = {}) => { if (actor?.uuid) Hooks.callAll("jjk5e.moment", { kind, source: actor.uuid, subject: actor.uuid, activity: null, root: null, ...extra }); };
  Hooks.on("dnd5e.applyDamage", quiet("reactions", (actor, amount) => { if (Number(amount) < 0) announce("healed", actor); }));
  Hooks.on("combatTurnChange", quiet("reactions", (combat, prior) => { announce("turnEnd", combat?.combatants?.get?.(prior?.combatantId)?.actor); }));
  const DOWN = new Set(), LASTHIT = new Map();
  Hooks.on("dnd5e.preApplyDamage", quiet("reactions", (actor, amount, _updates, options) => { if (Number(amount) > 0) LASTHIT.set(actor.uuid, { source: d.damageSource(options).actor?.uuid ?? null, at: Date.now() }); }));
  // Who hit last is known where the damage is applied: it travels with the update to the client of the active GM.
  Hooks.on("preUpdateActor", quiet("reactions", (actor, changes, options) => {
    const next = foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value"), by = next !== undefined && !(Number(next) > 0) ? LASTHIT.get(actor.uuid) : null;
    if (options && by && Date.now() - by.at < 5000) options.jjkBy = by.source;
  }));
  /** Whether a token was next to that place: the squares between the edges of both. */
  const beside = (me, doc, from) => { const size = Number(doc.parent?.grid?.size) || 100, gap = (a, long, b, wide) => Math.max(b - (a + long * size), a - (b + wide * size)); return Math.max(gap(from.x, doc.width ?? 1, me.x, me.width ?? 1), gap(from.y, doc.height ?? 1, me.y, me.height ?? 1)) < size / 2; };
  const PLACE = new Map(), spot = (doc) => { if (doc?.uuid) PLACE.set(doc.uuid, { x: doc.x, y: doc.y }); };
  Hooks.on("canvasReady", () => { PLACE.clear(); });
  Hooks.on("preUpdateToken", (doc, changes) => { if ("x" in changes || "y" in changes) spot(doc); });
  onHook("updateToken", async (doc, changes, options) => {
    if (!isActiveGM() || !doc.actor || isProp(doc) || options?.isUndo || options?.jjkRewind || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const jump = !!options?.teleport || ["blink", "teleport", "displace"].includes(doc.movement?.action), kind = jump ? "teleport" : options?.jjk5eForcedMove ? "pushed" : "near", from = PLACE.get(doc.uuid);
    Hooks.callAll("jjk5e.moment", { kind: jump ? "teleport" : options?.jjk5eForcedMove ? "pushed" : "moved", source: doc.actor.uuid, subject: doc.actor.uuid, activity: null, root: null });
    if (kind === "pushed" || !wants(kind) || (kind === "near" && !from)) return;
    const was = (actor) => { const me = tokenOf(actor); return !!me && beside(me, doc, from); };
    if (kind === "near" && ![...mine()].some((a) => a !== doc.actor && answersOf(a).some((r) => r.rule.on.includes("near")) && !was(a))) return;
    await inOrder(() => tell({ kind, source: doc.actor.uuid, subject: doc.actor.uuid, root: `${kind}|${doc.uuid}|${Date.now()}` }));
  });
  Hooks.on("updateCombat", (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const actor = combat.combatant?.actor;
    if (actor) inOrder(() => tell({ kind: "turn", source: actor.uuid, subject: actor.uuid, root: `turn|${combat.id}|${combat.round}|${combat.turn}` })).catch((err) => reportError("reactions", err));
  });
  /* A domain opens: whoever sees it can raise a defence. */
  const OPENED = new Set();
  onHook("updateActor", async (actor, changes) => {
    const state = changes?.flags?.[ID]?.domainState, caster = tokenOf(actor);
    if (!isActiveGM() || !state?.openingId || OPENED.has(state.openingId) || !d.domainOpen(actor)) return;
    OPENED.add(state.openingId);
    Hooks.callAll("jjk5e.moment", { kind: "domain", source: actor.uuid, subject: actor.uuid, activity: null, root: state.openingId });
    if (!on() || caster?.hidden || !wants("domain")) return;
    await inOrder(async () => {
      for (const other of mine()) if (other !== actor && hostile(actor, other) && answersOf(other).some((r) => r.rule.on.includes("domain"))) await post(other, `domain|${state.openingId}`, optionsFor(other, { kind: "domain", source: actor.uuid, subject: other.uuid, activity: null, item: null, technique: true, root: `domain|${state.openingId}` }));
    });
  });
  for (const [name, kind] of [["jjk5e.summoned", "summoned"], ["jjk5e.summonEnded", "destroyed"]]) Hooks.on(name, (actor) => { Hooks.callAll("jjk5e.moment", { kind, source: actor?.uuid ?? null, subject: actor?.uuid ?? null, activity: null, root: null }); });

  /* ---- answering ---- */
  const ANSWER = new Map(), PENDING = new Map(), MADE = new Map();
  const open = (message) => { const m = flags(message).moment; return !!m && !m.ignored && (m.cycle === null || m.cycle === undefined || m.cycle === cycleOf(get(m.actor))) && !cards.undone(m.from) && !Object.values(m.options).some((ev) => (ev.card && cards.undone(ev.card)) || cards.undone(ev.root)); };
  /** The damage of that hit is no longer there: another reaction turned the attack into a miss, or its use was taken back. */
  const healed = (ev) => { const record = ev?.kind === "hurt" && ev.card ? rewind.record(ev.card) : null; return !!record && !(rewind.dealtTo(record, ev.subject, ev.at - 1500) > 0); };
  /** The same for the card of a hit, whose reductions are not options of this module's table. */
  const hitGone = (message) => { const m = flags(message).moment, offer = flags(message).damageOffer; return !!m && !!offer && healed({ kind: "hurt", card: m.from, subject: m.actor, at: offer.at }); };
  /** Why an option of a card cannot be used now; null when it can. */
  function stale(message, id, claimed = false) {
    const m = flags(message).moment, actor = get(m?.actor), ev = m?.options?.[id], activity = get(ev?.uuid);
    if (!claimed && cards.done(message, `react-${id}`)) return "used";
    if (!activity || !open(message) || healed(ev)) return "gone";
    if (MOMENTS[id].before && ev.roll) return "late";
    // The moment itself has already happened: only what its owner can still do is asked again.
    if (Number(actor.system?.attributes?.hp?.value) <= 0 || d.incapacitated(actor)) return "down";
    if (game.combat?.started && spends(actor, activity, MOMENTS[id]) && d.reactionSpent(actor) && !(d.extraLeft(actor, activity) > 0)) return "reactionUsed";
    return blocked(actor, activity);
  }
  const latest = (actor, id) => [...(game.messages ?? [])].slice(-60).reverse().find((m) => flags(m).moment?.actor === actor.uuid && flags(m).moment.options[id] && open(m) && !cards.done(m, `react-${id}`)) ?? null;
  async function answer(message, id) {
    const m = flags(message).moment, actor = get(m?.actor), ev = m?.options?.[id], activity = get(ev?.uuid), rule = MOMENTS[id];
    if (!actor?.isOwner || !activity) return false;
    const why = stale(message, id, true);
    if (why) { ui.notifications.warn(t("Moment.No", { why: whyText(why, actor, activity) })); return false; }
    const aim = rule.aim === "source" ? ev.source : rule.aim === "roller" ? ev.roll?.actor : rule.aim === "subject" ? ev.subject : null, token = aim ? tokenOf(get(aim)) : null;
    if (token) await d.aim([token.id]);
    let done = false;
    const wait = new Promise((resolve) => ANSWER.set(`${actor.uuid}|${id}`, { ev, message: message.id, at: Date.now(), resolve: (x) => { done = true; resolve(x); } }));
    try {
      const steps = rule.loss ? Math.max(0, ev.loss.hp + ev.loss.temp - 1) : 0, used = await activity.use(steps ? { scaling: steps } : {}, steps ? { configure: false } : {}, {});
      // A use that asks something first starts again by itself: it is this one that counts.
      if (!used && !done) { await Promise.race([wait, new Promise((r) => setTimeout(r, 60))]); if (!done) return ANSWER.has(`${actor.uuid}|${id}`) ? "later" : false; }
      return true;
    } finally { if (done) ANSWER.delete(`${actor.uuid}|${id}`); }
  }
  const whyText = (why, actor, activity) => { const own = ["who", "moment", "result", "marked", "used", "gone", "late", "down", "range", "sees", "wields", "dodging", "ward", "reactionUsed"]; return why === "tracker" ? d.trackerWhy(actor, activity) || t("Moment.Why.other") : own.includes(why) ? t(`Moment.Why.${why}`) : d.explain(d.preflight(actor, activity) ?? {}, null) || t("Moment.Why.other"); };
  /** What the last answer of a creature refers to, for the corrections and for the shield that reads the energy that comes. */
  const eventOf = (activity) => { const actor = actorOf(activity), held = ANSWER.get(`${actor?.uuid}|${activity?.id}`); return held?.ev ?? flags(actor && latest(actor, activity.id)).moment?.options?.[activity.id] ?? null; };
  const eventFor = (actor, id) => ANSWER.get(`${actor?.uuid}|${id}`)?.ev ?? null;

  const evaluate = async (formula, actor) => new Roll(String(formula), { ...(actor.getRollData?.() ?? {}), jjk: d.rollData(actor) }).evaluate();
  onHook("dnd5e.postUseActivity", async (activity, _usage, results) => {
    const actor = actorOf(activity), rule = MOMENTS[activity?.id];
    if (!rule?.on || !actor?.isOwner) return;
    const key = `${actor.uuid}|${activity.id}`, held = ANSWER.get(key), message = held ? game.messages?.get?.(held.message) : latest(actor, activity.id), ev = held?.ev ?? flags(message).moment?.options?.[activity.id];
    if (!ev) return;
    held?.resolve?.(true);
    // Used from the sheet: the card has nothing left to offer.
    if (!held && message) await viaTech("claimCard", { actorUuid: actor.uuid, messageId: message.id, key: `react-${activity.id}` });
    try { await after(actor, activity, rule, ev, cardOf(results)); } finally { ANSWER.delete(key); refresh(); }
  }, { priority: 70, label: "reaction answered" });
  async function after(actor, activity, rule, ev, card) {
    const then = rule.then ?? {};
    if (then.fails) await viaTech("awaitSave", { actorUuid: actor.uuid, activityUuid: activity.uuid, ev });
    if (then.worse || then.better || then.miss || then.win || then.fail) await change(actor, activity, ev, then);
    if (then.add || (then.ac && then.ac !== "parry")) {
      const roll = await evaluate(then.ac ?? then.add, actor);
      if (roll.dice?.length) await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${roll.total}</p>`, { rolls: [roll] });
      if (then.ac) await armor(actor, activity, ev, Math.max(0, roll.total)); else await viaTech("changeRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, then: { add: roll.total } });
    }
    if (rule.adds && ev.kind !== "aimed") {
      const roll = await evaluate(rule.adds, actor);
      await viaTech("forgetRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, targetUuid: null });
      if (ev.roll) await viaTech("changeRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, then: { add: roll.total } });
      else await actor.createEmbeddedDocuments("ActiveEffect", [d.fxData({ name: `${activity.item.name} +${roll.total}`, img: activity.item.img, origin: actor.uuid, transfer: false, duration: { rounds: 1 }, flags: { [ID]: { nextD20: { formula: String(roll.total), kinds: ["save"] } } } })]);
    }
    if (then.next && ev.roll) await viaTech("nextIsThis", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev });
    if (then.less) await lessen(actor, activity, ev, then.less);
    if (then.swing && ev.source) await d.swing(actor, tokenOf(get(ev.source)), { n: 1, melee: true });
    if (then.redirect) await viaTech("redirectRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, ev });
    if (then.again && ev.subject) await again(actor, activity, ev, then.again);
    if (then.beats || then.catches) BEATS.set(actor.uuid, { ev, item: activity.item.uuid, activity: activity.uuid, id: activity.id });
    if (card) await viaTech("answered", { actorUuid: actor.uuid, cardId: card, to: { root: ev.root, kind: ev.kind, source: ev.source, subject: ev.subject } });
  }
  /** The attack that missed, made again against somebody that near its target. */
  async function again(actor, activity, ev, feet) {
    const missed = tokenOf(get(ev.subject)), near = missed ? tokenDocs().filter((tk) => tk.actor && tk.actor !== actor && !tk.hidden && (tk === missed || feetBetween(missed, tk) <= feet)) : [];
    if (!near.length) return null;
    const id = near.length === 1 ? near[0].id : await askInk({ title: activity.item.name, width: 420, action: t("Opening.Attack"), icon: "fas fa-crosshairs", cancel: t("Common.Cancel"),
      content: inkPick("who", t("Moment.Again", { n: feet }), near.map((tk) => [tk.id, tk.name]), near.find((tk) => tk !== missed && hostile(actor, tk.actor))?.id ?? missed.id), read: (form) => form.elements.who.value });
    const token = near.find((tk) => tk.id === id);
    return token ? d.swing(actor, token, { n: 1, with: ev.activity, ammo: activity.item.id }) : null;
  }
  const lateRoll = (ev) => { const roll = ev?.roll ? flags(get(ev.roll.actor)).lastRolls?.attack : null; return roll && roll.at === ev.roll.at ? { ...roll, actor: ev.roll.actor } : null; };
  /** Judges the attack again with that much more Armor Class; false when it has not been rolled. */
  const raised = async (activity, ev, n) => { const roll = lateRoll(ev); return roll ? (await d.settle(activity.item, roll, { total: roll.total, natural: roll.crit ? 20 : roll.natural, raised: { target: actorOf(activity).uuid, bonus: n } })) || true : false; };
  /**
   * Cursed Shield: «If the effect was a cursed energy attack roll or forced a saving throw, the effect is negated»; «If you fail, […] the attack
   * automatically hits. If the effect forces a saving throw you automatically fail». Of a melee weapon attack only its features go: the GM does it.
   */
  const negated = (activity, ev, ok) => (ev.weapon && ev.range === "melee" && ok ? null : change(actorOf(activity), activity, ev, ev.roll?.type === "save" ? (ok ? { win: true } : { fail: true }) : ok ? { miss: true } : { hit: true }));
  /** Armor Class that a die gives against the attack that is answered: the roll is judged again, or the bonus waits for it. */
  async function armor(actor, activity, ev, n) {
    if (await raised(activity, ev, n)) return true;
    return actor.createEmbeddedDocuments("ActiveEffect", [d.fxData({ name: `${activity.item.name} +${n}`, img: activity.item.img, origin: activity.item.uuid, transfer: false, duration: { rounds: 1 }, changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: `+${n}`, priority: 20 }], flags: { dae: { specialDuration: ["isAttacked"] } } })]);
  }
  /** The use of the reaction remembers what it answered: its undo and its card can say it. */
  GM_EXTRA.answered = async ({ actorUuid, cardId, to }) => { const message = game.messages?.get?.(cardId); return flags(message).use?.actor === actorUuid || message?.speaker?.actor === get(actorUuid)?.id ? !!await message.update({ [`flags.${ID}.answers`]: { root: String(to?.root ?? ""), kind: String(to?.kind ?? ""), source: to?.source ?? null, subject: to?.subject ?? null } }) : false; };
  const change = (actor, activity, ev, then) => (ev.roll ? viaTech("changeRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, then }) : null);
  /* The rolls of the last moments, as every creature kept them: an answer can come after another roll of the same creature. */
  const KEPT = new Map();
  onHook("updateActor", (actor, changes) => {
    if (!game.user?.isGM) return;
    for (const [type, roll] of Object.entries(changes?.flags?.[ID]?.lastRolls ?? {})) { const whole = flags(actor).lastRolls?.[type]; if (roll && whole?.at) { KEPT.set(`${actor.uuid}|${type}|${whole.at}`, foundry.utils.deepClone(whole)); if (KEPT.size > 80) KEPT.delete(KEPT.keys().next().value); } }
  }, { priority: 90, label: "kept rolls" });
  GM_EXTRA.changeRoll = async (payload) => {
    const ev = payload?.ev, roller = get(ev?.roll?.actor), type = ev?.roll?.type, now = flags(roller).lastRolls?.[type], old = roller && now?.at !== ev.roll.at ? KEPT.get(`${roller.uuid}|${type}|${ev.roll.at}`) : null, key = `flags.${ID}.lastRolls.${type}`;
    if (!isActiveGM()) return false;
    if (!old) return changeRoll(payload);
    await roller.update({ [key]: old }, { jjkRewind: true });
    try { return await changeRoll(payload); } finally { if (now) await roller.update({ [key]: now }, { jjkRewind: true }); }
  };
  /** GM: the roll that a reaction answers has another result. */
  async function changeRoll({ actorUuid, itemUuid, id, ev, then }) {
    const item = get(itemUuid), roller = get(ev?.roll?.actor), roll = flags(roller).lastRolls?.[ev?.roll?.type], rule = MOMENTS[id], may = rule?.then?.catches ? { miss: 1 } : rule?.then?.negate ? { win: 1, fail: 1, miss: 1, hit: 1 } : rule?.then?.next || rule?.adds ? { add: 1, better: 1, worse: 1 } : rule?.then?.fails ?? rule?.then ?? {};
    if (!isActiveGM() || item?.actor?.uuid !== actorUuid || !item.system?.activities?.get?.(id) || !roll || roll.at !== ev.roll.at || !Object.keys(then).every((k) => k in may)) { if (roll && ev?.roll) await chat(item?.actor, `<p>${t("Moment.Late", { name: esc(item?.name ?? "") })}</p>`, { whisper: [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id) }); return false; }
    let { total, natural } = roll, extra = {};
    if (then.worse || then.better) {
      const die = await new Roll("1d20").evaluate(), now = tilted({ dice: roll.d20s ?? [], advantage: roll.advantage, disadvantage: roll.disadvantage, natural }, then.better ? 1 : -1, die.total);
      if (now === natural) { await chat(roller, `<p><strong>${esc(item.name)}</strong>: ${t("Moment.SameDie", { name: esc(nameOf(roller.uuid)) })}</p>`); extra = null; }
      else { await chat(roller, `<p><strong>${esc(item.name)}</strong>: ${t(then.better ? "Moment.Better" : "Moment.Worse", { name: esc(nameOf(roller.uuid)), n: now })}</p>`, { rolls: [die] }); total += now - natural; natural = now; }
      await roller.update({ [`flags.${ID}.lastRolls.${ev.roll.type}`]: { ...roll, advantage: roll.advantage || !!then.better, disadvantage: roll.disadvantage || !!then.worse } }, { jjkRewind: true });
      if (!extra) return true;
    }
    if (then.add) total += Number(then.add) || 0;
    if (then.miss || then.fail) { total = -99; natural = then.miss ? 1 : natural; }
    if (then.win || then.hit) total = 99;
    await d.settleRoll({ actorUuid, itemUuid, rollerUuid: roller.uuid, type: ev.roll.type, at: ev.roll.at, total, natural });
    if (rule.once) await forget(item, [roller, get(ev.subject)]);
    return true;
  }
  /** GM: the effect that a reaction leaves for the next roll belongs to the one that is already on the table. */
  const AWAITED = new Map();
  GM_EXTRA.nextIsThis = async ({ actorUuid, itemUuid, id, ev }) => {
    const item = get(itemUuid), roller = get(ev?.roll?.actor), has = () => [...(roller?.effects ?? [])].find((e) => cameFrom(e, itemUuid) && flags(e).nextD20);
    if (!isActiveGM() || item?.actor?.uuid !== actorUuid || !MOMENTS[id]?.then?.next || !roller) return false;
    const effect = has(), rule = effect && flags(effect).nextD20;
    // Midi-QOL applies it when its workflow ends: it is taken as soon as it is there.
    if (!effect) { AWAITED.set(itemUuid, { actorUuid, itemUuid, id, ev }); return true; }
    AWAITED.delete(itemUuid);
    await effect.delete({ jjkRewind: true });
    const roll = rule.formula ? await evaluate(rule.formula, item.actor) : null;
    if (roll) await chat(item.actor, `<p><strong>${esc(item.name)}</strong>: ${roll.total >= 0 ? "+" : ""}${roll.total}</p>`, { rolls: [roll] });
    return GM_EXTRA.changeRoll({ actorUuid, itemUuid, id, ev, then: { ...(roll ? { add: roll.total } : {}), ...(rule.mode === "advantage" ? { better: true } : rule.mode === "disadvantage" ? { worse: true } : {}) } });
  };
  TECH_ACTIONS.add("nextIsThis");
  /* «On this attack»: it is already made, so an effect that waits for it has nothing left to do, whether it came before or comes now. */
  const FORGET = new Map(), ROLL_ONLY = /disadvantage\.attack|grants\.|\.fail\.|attributes\.ac\.bonus/;
  const forThisRoll = (effect, itemUuid) => cameFrom(effect, itemUuid) && !effect.transfer && !flags(effect).condition && (!!flags(effect).nextD20 || [...(effect.system?.changes ?? []), ...(effect.changes ?? [])].some((c) => ROLL_ONLY.test(c.key)));
  async function forget(item, actors) {
    FORGET.set(item.uuid, Date.now());
    for (const actor of new Set(actors.filter(Boolean))) { const ids = [...actor.effects].filter((e) => forThisRoll(e, item.uuid)).map((e) => e.id); if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids, { jjkRewind: true }); }
  }
  GM_EXTRA.forgetRoll = async ({ actorUuid, itemUuid, targetUuid }) => { const item = get(itemUuid); if (item?.actor?.uuid !== actorUuid || !activitiesOf(item).some((a) => MOMENTS[a.id]?.once || MOMENTS[a.id]?.adds)) return false; await forget(item, [item.actor, get(targetUuid)]); return true; };
  TECH_ACTIONS.add("forgetRoll");
  const forgets = (activity, target) => (MOMENTS[activity?.id]?.once ? viaTech("forgetRoll", { actorUuid: actorOf(activity).uuid, itemUuid: activity.item.uuid, targetUuid: target?.uuid ?? null }) : null);
  onHook("createActiveEffect", async (effect) => {
    if (!isActiveGM() || effect.parent?.documentName !== "Actor") return;
    for (const [uuid, payload] of AWAITED) if (cameFrom(effect, uuid) && flags(effect).nextD20 && effect.parent.uuid === payload.ev.roll.actor) { AWAITED.delete(uuid); await GM_EXTRA.nextIsThis(payload); return; }
    for (const [uuid, at] of FORGET) if (Date.now() - at > 5000) FORGET.delete(uuid); else if (forThisRoll(effect, uuid)) { await effect.delete({ jjkRewind: true }); return; }
  });
  onHook("dnd5e.preUseActivity", (activity) => { FORGET.delete(activity?.item?.uuid); AWAITED.delete(activity?.item?.uuid); }, { priority: 95, label: "reaction effects" });
  /** Damage that does not happen: hit points first and then the temporary ones, never more than that hit took. */
  async function lessen(actor, activity, ev, what) {
    const lost = ev.loss.hp + ev.loss.temp, roll = await evaluate(what === "half" ? String(Math.ceil(lost / 2)) : what === "all" ? String(lost) : what, actor);
    if (roll.dice?.length) await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${roll.total}</p>`, { rolls: [roll] });
    return viaTech("lessDamage", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, n: Math.max(0, Math.floor(roll.total)) });
  }
  const LESSENED = new Map();
  GM_EXTRA.lessDamage = async ({ actorUuid, itemUuid, id, ev, n }) => {
    const item = get(itemUuid), target = get(ev?.subject), lost = (Number(ev?.loss?.hp) || 0) + (Number(ev?.loss?.temp) || 0);
    if (!isActiveGM() || item?.actor?.uuid !== actorUuid || !item.system?.activities?.get?.(id) || !target || !(n > 0)) return false;
    // Several creatures can answer the same hit: together they never give back more than it took.
    const left = Math.max(0, lost - (LESSENED.get(ev.root) ?? 0)), back = Math.min(left, Math.floor(n));
    if (!back) return false;
    LESSENED.set(ev.root, (LESSENED.get(ev.root) ?? 0) + back);
    const hp = target.system.attributes.hp, toHP = Math.min(back, ev.loss.hp), record = ev.card ? rewind.record(ev.card) : null, dealt = record ? rewind.dealtTo(record, target.uuid, ev.at - 1500) : 0;
    if (record && dealt >= back) await rewind.settle(record, target.uuid, ev.at - 1500, { loss: dealt - back, keep: () => true, by: itemUuid });
    else await target.update({ "system.attributes.hp.value": Math.min((Number(hp.effectiveMax) || Number(hp.max) || 0), (Number(hp.value) || 0) + toHP), ...(back > toHP ? { "system.attributes.hp.temp": (Number(hp.temp) || 0) + back - toHP } : {}) }, { jjk5eReaction: true });
    await chat(item.actor, `<p><strong>${esc(item.name)}</strong>: ${t("Moment.Less", { name: esc(nameOf(target.uuid)), n: back })}</p>`);
    return true;
  };
  for (const name of ["changeRoll", "lessDamage", "answered"]) TECH_ACTIONS.add(name);
  /* «make a melee attack roll against the damage roll. If your roll is higher, the damage is nullified» */
  const BEATS = new Map();
  onHook("dnd5e.rollAttackV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), held = BEATS.get(actor?.uuid), [roll] = [rolls].flat();
    const then = MOMENTS[activity?.id]?.then;
    if (!roll || !(then?.beats || then?.catches)) return;
    const ev = held?.id === activity.id ? held.ev : eventFor(actor, activity.id) ?? flags(latest(actor, activity.id)).moment?.options?.[activity.id];
    BEATS.delete(actor.uuid);
    if (!ev || !actor.isOwner) return;
    // «If your attack roll is equal or higher, you catch the weapon»: against the roll of the attack.
    if (then.catches) {
      const theirs = Number(flags(get(ev.roll?.actor)).lastRolls?.[ev.roll?.type]?.total), caught = Number(roll.total) >= theirs;
      if (!Number.isFinite(theirs)) return;
      await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(caught ? "Moment.Caught" : "Moment.NotCaught", { n: roll.total, attack: theirs })}</p>`);
      if (caught) await viaTech("changeRoll", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, then: { miss: true } });
      return;
    }
    const won = Number(roll.total) > ev.amount;
    await chat(actor, `<p><strong>${esc(activity.item.name)}</strong>: ${t(won ? "Moment.Beats" : "Moment.NotBeats", { n: roll.total, damage: ev.amount })}</p>`);
    if (won) await viaTech("lessDamage", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, id: activity.id, ev, n: ev.loss.hp + ev.loss.temp });
  });
  /* «On a failure, …»: the save that a reaction asks for can come before or after its use has ended. */
  GM_EXTRA.awaitSave = async ({ actorUuid, activityUuid, ev }) => {
    const activity = get(activityUuid), then = MOMENTS[activity?.id]?.then?.fails, known = MADE.get(activityUuid);
    if (!isActiveGM() || actorOf(activity)?.uuid !== actorUuid || !then || !ev?.roll) return false;
    MADE.delete(activityUuid);
    if (known && known.subject === ev.source && Date.now() - known.at < 60000) return known.ok ? true : GM_EXTRA.changeRoll({ actorUuid, itemUuid: activity.item.uuid, id: activity.id, ev, then });
    PENDING.set(activityUuid, { ev, then, actor: actorUuid });
    return true;
  };
  TECH_ACTIONS.add("awaitSave");
  /** Midi-QOL rolls the saves inside the use: the card that announces one can come after it. */
  const savedAlready = (ev) => { const key = `${ev.activity}|${ev.subject}`, known = EARLY.get(key); EARLY.delete(key); return known && Date.now() - known.at < 30000 ? { ...ev, roll: known.roll, ok: known.ok } : ev; };
  /** The save that a card announced is made: its options now know which roll it is. */
  const EARLY = new Map();
  async function saveKnown(ev) {
    if (ev.activity) EARLY.set(`${ev.activity}|${ev.subject}`, { roll: ev.roll, ok: ev.ok, at: Date.now() });
    for (const root of ROOTS.values()) for (const id of root.cards.values()) {
      const message = game.messages?.get?.(id), m = flags(message).moment, late = Object.entries(m?.options ?? {}).filter(([, x]) => x.kind === "saving" && !x.roll && x.activity === ev.activity && x.subject === ev.subject);
      if (late.length && ev.activity) EARLY.delete(`${ev.activity}|${ev.subject}`);
      if (late.length && ev.activity) await message.update({ [`flags.${ID}.moment`]: { ...m, options: { ...m.options, ...Object.fromEntries(late.map(([key, x]) => [key, { ...x, roll: ev.roll, ok: ev.ok }])) } } });
    }
  }
  async function saveAnswered({ activity: uuid, subject, ok }) {
    const row = PENDING.get(uuid), activity = get(uuid);
    if (!MOMENTS[activity?.id]?.then?.fails) return;
    if (!row || row.ev.source !== subject) return void MADE.set(uuid, { subject, ok, at: Date.now() });
    PENDING.delete(uuid);
    if (!ok) await GM_EXTRA.changeRoll({ actorUuid: row.actor, itemUuid: activity.item.uuid, id: activity.id, ev: row.ev, then: row.then });
  }

  /* ---- the buttons, in the chat and in the window ---- */
  function bind(message, html) {
    const m = flags(message).moment;
    if (!m || !html?.querySelectorAll) return;
    const actor = get(m.actor), paint = () => {
      for (const b of html.querySelectorAll("[data-jjk5e-react]")) {
        const id = b.dataset.jjk5eReact, why = actor?.isOwner ? stale(message, id) : "gone", state = b.closest("li")?.querySelector?.("[data-jjk5e-state]");
        b.disabled = !!why;
        if (state) state.textContent = why ? whyText(why, actor, get(m.options[id]?.uuid)) : "";
      }
      const left = html.querySelector("[data-jjk5e-left]"), skip = html.querySelector("[data-jjk5e-ignore]");
      if (left && actor?.isOwner) left.textContent = d.leftText(actor);
      if (skip) skip.disabled = !!m.ignored || !open(message);
    };
    paint();
    for (const b of html.querySelectorAll("[data-jjk5e-react]")) b.addEventListener("click", (event) => {
      event.preventDefault();
      if (b.disabled) return;
      b.disabled = true;
      cards.once(message, `react-${b.dataset.jjk5eReact}`, actor, () => answer(message, b.dataset.jjk5eReact)).then(() => { paint(); refresh(); }).catch((err) => { paint(); reportError("reaction", err); });
    });
    for (const b of html.querySelectorAll("[data-jjk5e-more]")) b.addEventListener("click", (event) => { event.preventDefault(); get(b.dataset.jjk5eMore)?.sheet?.render?.(true); });
    html.querySelector("[data-jjk5e-ignore]")?.addEventListener("click", (event) => { event.preventDefault(); viaTech("ignoreMoment", { actorUuid: m.actor, messageId: message.id }).then?.(() => refresh())?.catch?.((err) => reportError("reaction", err)); });
  }
  GM_EXTRA.ignoreMoment = async ({ actorUuid, messageId }) => { const message = game.messages?.get?.(messageId); return flags(message).moment?.actor === actorUuid ? !!await message.update({ [`flags.${ID}.moment.ignored`]: true }) : false; };
  TECH_ACTIONS.add("ignoreMoment");
  const client = (key) => { try { return setting(key) !== false; } catch { return true; } };
  Hooks.on("renderChatMessageHTML", quiet("reactions", (message, html) => {
    if (!flags(message).moment && !flags(message).opening) return;
    bind(message, html);
    // With the window on, whoever prefers a clean chat can hide the cards; never both.
    html.classList?.toggle?.("jjk-moment-cue", client("reactionCue") && usable(message) && forMe(message));
    html.classList?.toggle?.("jjk-moment-away", !client("reactionCards") && client("reactionWindow"));
  }));

  /* ---- the window: every open moment of this user, in one place ---- */
  let WINDOW = null, app = null, waiting = null;
  const forMe = (message) => { const actor = get(flags(message).moment?.actor ?? flags(message).opening?.actor); return !!actor?.isOwner && (deciders(actor)[0] ?? null) === game.user?.id; };
  const usable = (message) => d.openings.waiting(message) || open(message) && (Object.keys(flags(message).moment.options).some((id) => !stale(message, id)) || (!!flags(message).damageOffer && !cards.done(message, "damage") && !hitGone(message) && !d.reactionSpent(get(flags(message).moment.actor))));
  const pending = () => [...(game.messages ?? [])].slice(-60).filter((m) => (flags(m).moment || flags(m).opening) && forMe(m) && usable(m)).reverse();
  function windowClass() {
    const Base = globalThis.foundry?.applications?.api?.ApplicationV2;
    if (WINDOW || !Base) return WINDOW;
    WINDOW = class JJKReactionWindow extends Base {
      static DEFAULT_OPTIONS = { id: "jjk5e-reactions", classes: ["jjk5e-ui", "jjk5e-dialog", "jjk-moment-window"], window: { icon: "fas fa-bolt", resizable: true }, position: { width: 440, height: "auto" } };
      get title() { return t("Moment.Window"); }
      setPosition(position) { const out = super.setPosition?.(position) ?? position; if (this.ready && client("reactionPlace")) d.rememberWindow("reactions", out); return out; }
      _onFirstRender(context, options) { super._onFirstRender?.(context, options); this.ready = true; }
      async _renderHTML() { const box = document.createElement("div"); box.className = "jjk-moment-list"; for (const m of pending()) { const one = document.createElement("div"); one.dataset.message = m.id; one.innerHTML = m.content; bind(m, one); d.bindDamage(m, one); d.openings.bind(m, one); box.append(one); } if (!box.children.length) { const p = document.createElement("p"); p.className = "jjk-moment-none"; p.textContent = t("Moment.None"); box.append(p); } return box; }
      _replaceHTML(result, content) { content.replaceChildren(result); }
      _onClose(options) { super._onClose?.(options); if (app === this) app = null; }
    };
    return WINDOW;
  }
  function showWindow() {
    const Kind = windowClass();
    if (!Kind) return null;
    const place = client("reactionPlace") ? d.windowPlace("reactions") : null;
    app ??= new Kind(place ? { position: { width: 440, height: "auto", ...place } } : {});
    return app.render({ force: true });
  }
  /** The window follows what is left; nobody is told twice of the same thing. */
  function refresh() {
    clearTimeout(waiting);
    waiting = setTimeout(quiet("reactions", () => {
      if (!app) return;
      if (pending().length) Promise.resolve(app.render()).catch((err) => reportError("reactions", err)); else app.close?.();
    }), 80);
  }
  Hooks.on("createChatMessage", quiet("reactions", (message) => { if ((flags(message).moment || flags(message).opening) && forMe(message) && client("reactionWindow") && usable(message)) Promise.resolve(showWindow()).catch((err) => reportError("reactions", err)); }));
  for (const name of ["updateChatMessage", "deleteChatMessage", "updateCombat", "updateActor"]) Hooks.on(name, (doc) => { if (app && (name !== "updateActor" || doc?.isOwner)) refresh(); });

  /** Midi-QOL asks for reactions by itself, after any hit: whatever has its moment here is not asked there again. */
  const handled = (activity) => (on() && !!MOMENTS[activity?.id]) || (setting("damageReactions") !== false && !!activity?.id && flags(activity.item).damageReaction?.activity === activity.id);
  return { damaged, handled, hitGone, wantsRolls, eventFor, eventOf, raised, negated, forgets, pending, show: showWindow, tell, rolledRoot, change, refusal: (actor, activity, ev) => refusal(actor, activity, MOMENTS[activity.id], ev), optionsFor, answersOf };
}
