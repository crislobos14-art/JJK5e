/**
 * JJK5e — tools, puppets, corpses, bombs and marks of the feats (3.53). jjk5e.js calls connectCrafts once.
 *
 * On an item, flags.jjk5e:
 *   tactician    activityId                      Cursed Tactician: one more tactic of Corpse Tactics for each cursed energy
 *   bomb         { arm, blast, feet }            Maximum: Bites the Dust: the part is armed now and goes off at the end of the user's next turn
 *   tracking     { marks: [ids], keep, find }    Cursed Tracking: who marks, what keeps it one more day, what finds it
 *   craftTools   activityId                      Tools of the Craft
 *   sentience    { wake, act }                   Maximum: Tsukumogami: the tool that wakes up, and its action of each turn
 *   extraDice    { [activityId]: n }             more dice of the same activity while its user has a Tsukumogami
 *   bodyStore    true                            Cursed Inventory: a container in the body, half the carrying capacity
 *   summonTraits { [activityId]: { … } }         what that summoned creature has over its sheet
 *   orochiHeads  { head, incarnate, release }    Incarnation
 *   cubeReaction true                            Instant Manifestation: the cube appears and loses what it stopped
 * On an actor, flags.jjk5e: orochiHeads n. On an effect: armedPart, tracks, craftTool, tsukumogami, sacrificeOf.
 */
import { isCopy, turnStep } from "./jjk5e-base.mjs";
import { sameDice } from "./jjk5e-details.mjs";
import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

/** How many ends of its user's turn are left until an armed part goes off: armed on one's own turn, that turn does not count. Pure. */
export const fuse = (ownTurn) => (ownTurn ? 2 : 1);
/** Feet at which a mark of Cursed Tracking can be found. Pure. */
export const trackingFeet = (prof) => 300 + 100 * Math.max(0, Number(prof) || 0);
/** The parts of Explosive Flesh and what each one costs. */
export const BODY_PARTS = Object.freeze({ tiny: 1, small: 2, medium: 4, large: 6 });

export function connectCrafts(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, hasFeatureNamed, baseName, ceMod, ceDC, originActor, actorToken, feetBetween, summonTokens, summons, activeEntries, offer, deciders, aim, spendCE, tokenCenter } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const live = (actor, test) => [...(actor?.effects ?? [])].filter((e) => liveWard(e) && test(flags(e), e));
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const checked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);
  const prof = (actor) => Number(actor?.system?.attributes?.prof) || 2, hp = (actor) => Number(actor?.system?.attributes?.hp?.value) || 0;
  const is = (activity, id) => !!id && activity?.id === id;
  const mine = (actor, fields) => actor.createEmbeddedDocuments("ActiveEffect", [fxData({ transfer: false, disabled: false, ...fields })]);
  /** Asks before anything is paid; `open` gives what the second use carries, or null to leave it. */
  const BUSY = new Set();
  const before = (label, test, open) => onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = activity?.id && test(activity);
    if (!rule || usage?.jjkCraft || !actor?.isOwner) return;
    const key = `${actor.uuid}|${activity.id}`;
    if (BUSY.has(key)) return false;
    BUSY.add(key);
    Promise.resolve().then(() => open(actor, activity, usage, rule)).then((made) => {
      BUSY.delete(key);
      if (!made) return null;
      const { workflow: _old, ...rest } = usage ?? {}, { scaling, ...craft } = made;
      return actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, ...(Number.isInteger(scaling) ? { scaling } : {}), jjkCraft: craft }, { configure: false }, {});
    }).catch((err) => { BUSY.delete(key); reportError(label, err); });
    return false;
  }, { priority: -91, label });

  /* ---- Cursed Tactician: «an additional tactics option for each ce spent […] you cannot use the same tactics multiple times on the same cursed corpse» ---- */
  const tacticsOf = (actor) => { const item = [...(actor?.items ?? [])].find((i) => baseName(i) === "Corpse Tactics"); return item ? [...item.effects].map((e) => ({ item, id: e.id, name: e.name.replace(/\s*\([^()]*\)$/, "") })) : []; };
  before("cursed tactician", (activity) => is(activity, flags(activity.item).tactician), async (actor, activity) => {
    const all = [...new Map([...summonTokens(actor), ...marks()].filter((tk) => tk.actor && tk.actor.uuid !== actor.uuid && hp(tk.actor) > 0).map((tk) => [tk.uuid, tk])).values()], tactics = tacticsOf(actor), max = Math.min(prof(actor), Math.max(0, Math.floor(Number(d.poolValueOf?.(actor) ?? prof(actor)))));
    if (!tactics.length || !all.length) return refuse("Craft.NoCorpse") || null;
    const has = (tk, tactic) => live(tk.actor, (_f, e) => e.name.startsWith(tactic.name)).length > 0;
    const picked = await askInk({ title: activity.item.name, width: 560, action: t("Craft.Order"), icon: "fas fa-chess-knight", cancel: t("Common.Cancel"),
      content: all.map((tk) => inkGroup(tk.name, tactics.map((x) => inkCard({ name: "tactic", value: `${tk.uuid}|${x.id}`, label: x.name, disabled: has(tk, x) })).join(""))).join(""),
      check: (form) => { const n = checked(form, "tactic").length; return !n ? { blocked: true, text: t("Craft.PickTactic") } : n > max ? { blocked: true, text: t("Craft.UpTo", { n: max }) } : { text: t("Follow.Costs", { n }) }; },
      read: (form) => checked(form, "tactic") });
    return picked?.length ? { scaling: picked.length - 1, tactics: picked } : null;
  });
  GM_EXTRA.orderCorpses = async ({ actorUuid, itemUuid, rows = [] }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), feat = await fromUuid(itemUuid).catch(() => null), tactics = tacticsOf(actor), names = [];
    if (feat?.actor?.uuid !== actorUuid || !flags(feat).tactician) return false;
    for (const row of [...new Set(rows)].slice(0, prof(actor))) {
      const [uuid, id] = String(row).split("|"), token = await fromUuid(uuid).catch(() => null), tactic = tactics.find((x) => x.id === id), effect = tactic?.item.effects.get(id);
      if (!token?.actor || !effect || live(token.actor, (_f, e) => e.name === effect.name).length) continue;
      const { _id, ...data } = effect.toObject();
      await token.actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: tactic.item.uuid })]);
      names.push(`${esc(token.name)}: ${esc(tactic.name)}`);
    }
    if (names.length) await chat(actor, `<p><strong>${esc(feat.name)}</strong></p><ul>${names.map((x) => `<li>${x}</li>`).join("")}</ul>`);
    return names.length > 0;
  };
  TECH_ACTIONS.add("orderCorpses");

  /* ---- Maximum: Bites the Dust: «It detonates at the end of your next turn» ---- */
  const bombOf = (activity) => { const rule = flags(activity?.item).bomb; return is(activity, rule?.arm) ? rule : null; };
  before("bites the dust", bombOf, async (actor, activity) => {
    const max = Math.ceil(prof(actor) / 2), have = Math.floor(Number(d.poolValueOf?.(actor) ?? 99)), read = (form) => ({ part: checked(form, "part")[0], extra: Number(checked(form, "extra")[0]) || 0 });
    const out = await askInk({ title: activity.item.name, width: 480, action: t("Craft.Arm"), icon: "fas fa-bomb", cancel: t("Common.Cancel"),
      content: inkGroup(t("Craft.Part"), Object.entries(BODY_PARTS).map(([key, n], i) => inkCard({ type: "radio", name: "part", value: key, label: t(`Craft.Parts.${key}`), figure: t("Seance.Cost", { n }), checked: !i })).join("")) + inkGroup(t("Craft.More"), Array.from({ length: max + 1 }, (_, n) => inkCard({ type: "radio", name: "extra", value: String(n), label: `${(n + 1) * Math.max(1, ceMod(actor))}d12`, figure: n ? t("Seance.Cost", { n }) : "", checked: !n })).join("")),
      check: (form) => { const { part, extra } = read(form), n = (BODY_PARTS[part] ?? 1) + extra; return n > have ? { blocked: true, text: t("Seance.Short", { n, have }) } : { text: t("Craft.Place", { n }) }; }, read });
    return out ? { scaling: 0, bomb: { part: out.part in BODY_PARTS ? out.part : "tiny", extra: Math.min(max, Math.max(0, out.extra)) } } : null;
  });
  const ownTurn = (actor) => !!game.combat?.started && game.combat.combatant?.actor?.uuid === actor.uuid;
  async function arm(actor, activity, rule, { part, extra }) {
    const at = marks()[0] ?? docOf(actorToken(actor)), center = at ? tokenCenter(at) : null, rest = BODY_PARTS[part] - 1 + extra;
    if (rest > 0) await spendCE(actor, rest, activity.item.name);
    await mine(actor, { name: t("Craft.Armed"), img: activity.item.img, origin: activity.item.uuid, duration: { rounds: 2 }, flags: { [ID]: { technique: null, armedPart: { blast: rule.blast, extra, feet: rule.feet, scene: at?.parent?.id ?? null, x: center?.x ?? 0, y: center?.y ?? 0, left: fuse(ownTurn(actor)) } } } });
    if (!game.combat?.started) await chat(actor, `<p>${t("Craft.NoCombat")}</p>`);
  }
  onHook("updateCombat", async (combat, changes) => {
    if (!combat.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat), actor = step.forward ? step.before?.actor : null;
    if (!actor || deciders(actor)[0] !== game.user?.id) return;
    for (const effect of live(actor, (f) => f.armedPart)) {
      const bomb = flags(effect).armedPart;
      if (bomb.left > 1) await effect.update({ [`flags.${ID}.armedPart.left`]: bomb.left - 1 });
      else await blow(actor, effect, bomb);
    }
  });
  async function blow(actor, effect, bomb) {
    const item = [...actor.items].find((i) => flags(i).bomb?.blast === bomb.blast), blast = item?.system?.activities?.get?.(bomb.blast), scene = game.scenes?.get?.(bomb.scene) ?? canvas?.scene, feet = bomb.feet + (hasFeatureNamed(actor, "Stronger Explosions") ? 5 : 0), px = (feet / (Number(scene?.grid?.distance) || 5)) * (Number(scene?.grid?.size) || 100);
    await effect.delete();
    if (!blast) return;
    const caught = [...(scene?.tokens ?? [])].filter((tk) => { if (!tk.actor || isCopy(tk) || !(hp(tk.actor) > 0)) return false; const c = tokenCenter(tk), half = (Math.max(Number(tk.width) || 1, Number(tk.height) || 1) * (Number(scene.grid?.size) || 100)) / 2; return Math.hypot(c.x - bomb.x, c.y - bomb.y) - half <= px; });
    await chat(actor, `<p>${t(caught.length ? "Craft.Boom" : "Craft.BoomEmpty", { names: esc(caught.map((tk) => tk.name).join(", ")), feet })}</p>`);
    if (!caught.length) return;
    await aim(caught.map((tk) => tk.id));
    await blast.use({ scaling: bomb.extra, create: { measuredTemplate: false } }, { configure: false }, {});
  }

  /* ---- Cursed Tracking ---- */
  const trackRule = (activity) => { const rule = flags(activity?.item).tracking; return rule && [...rule.marks, rule.keep, rule.find].includes(activity.id) ? rule : null; };
  const trackedBy = (actor) => live(actor, (f) => f.tracks)[0] ?? null, DAY = 86400;
  const near = (actor, uuid) => { const me = docOf(actorToken(actor)), it = [...(me?.parent?.tokens ?? [])].find((tk) => tk.actor?.uuid === uuid); if (!me || !it) return null; const feet = Math.round(feetBetween(me, it)); return feet <= trackingFeet(prof(actor)) ? { me, it, feet } : null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), rule = activity?.id && trackRule(activity);
    if (!rule) return;
    if (rule.marks.includes(activity.id)) { if (marks().filter((tk) => tk.actor.uuid !== actor.uuid).length !== 1) return refuse("Contest.One"); return; }
    const mark = trackedBy(actor);
    if (!mark) return refuse("Craft.NoMark");
    // «You cannot extend your tracking period if they are not within range.»
    if (!near(actor, flags(mark).tracks.uuid)) return refuse("Craft.OutOfRange", { name: flags(mark).tracks.name, feet: trackingFeet(prof(actor)) });
  }, { priority: -91, label: "cursed tracking" });
  async function track(actor, activity, rule) {
    const mark = trackedBy(actor);
    if (rule.marks.includes(activity.id)) {
      const target = marks().find((tk) => tk.actor.uuid !== actor.uuid);
      if (!target) return;
      if (mark) await mark.delete();
      await mine(actor, { name: t("Craft.Tracks", { name: target.name }), img: activity.item.img, origin: activity.item.uuid, duration: { seconds: DAY }, flags: { [ID]: { technique: null, tracks: { uuid: target.actor.uuid, name: target.name } } } });
      const whisper = [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id);
      if (whisper.length) await chat(actor, `<p>${t("Craft.HiddenMark", { name: esc(target.name), dc: ceDC(actor) })}</p>`, { whisper });
    } else if (is(activity, rule.keep)) await mark.update({ duration: fxData({ duration: { seconds: DAY } }).duration, ...(mark.start !== undefined ? { start: { ...(mark.start ?? {}), time: Number(game.time?.worldTime) || 0 } } : {}) });
    else {
      const found = near(actor, flags(mark).tracks.uuid), a = tokenCenter(found.me), b = tokenCenter(found.it), way = t(`Craft.Way.${["e", "se", "s", "sw", "w", "nw", "n", "ne"][(Math.round(Math.atan2(b.y - a.y, b.x - a.x) / (Math.PI / 4)) + 8) % 8]}`);
      await canvas?.ping?.(b);
      await chat(actor, `<p>${t("Craft.Found", { name: esc(flags(mark).tracks.name), feet: found.feet, way })}</p>`, { whisper: [...new Set([game.user.id, ...deciders(actor)])] });
    }
  }

  /* ---- Tools of the Craft: the cursed energy modifier and +1 for each cursed energy, up to that modifier ---- */
  const toolNames = () => CONFIG.DND5E?.tools ?? {}, toolLabel = (key) => { const label = toolNames()[key]?.label ?? key; return game.i18n?.localize?.(label) ?? label; };
  before("tools of the craft", (activity) => is(activity, flags(activity.item).craftTools), async (actor, activity, usage) => {
    const own = [...actor.items].filter((i) => i.type === "tool").map((i) => ({ key: i.system?.type?.baseItem || i.id, label: i.name })), known = Object.keys(actor.system?.tools ?? {}).map((key) => ({ key, label: toolLabel(key) })), list = [...new Map([...known, ...own].map((x) => [x.key, x])).values()];
    if (!list.length) return refuse("Craft.NoTools") || null;
    const id = list.length === 1 ? list[0].key : await askInk({ title: activity.item.name, width: 440, action: t("Craft.Imbue"), icon: "fas fa-toolbox", cancel: t("Common.Cancel"), content: inkGroup(t("Craft.WhichTools"), list.map((x, i) => inkCard({ type: "radio", name: "tool", value: x.key, label: x.label, checked: !i })).join("")), check: () => ({ text: t("Craft.ToolHint") }), read: (form) => checked(form, "tool")[0] ?? null });
    const tool = list.find((x) => x.key === id);
    return tool ? { scaling: Math.max(0, Number(usage?.scaling) || 0), tool } : null;
  });
  Hooks.on("dnd5e.preRollToolV2", quiet("tools of the craft", (config) => {
    const actor = config?.subject?.documentName === "Actor" ? config.subject : actorOf(config?.subject) ?? config?.subject?.actor, roll = config?.rolls?.[0], keys = [config?.tool, config?.item?.id, config?.subject?.id, config?.subject?.system?.type?.baseItem].filter(Boolean), effect = roll ? live(actor, (f) => f.craftTool && keys.includes(f.craftTool.key))[0] : null;
    if (!effect) return;
    const mod = Number(actor.system?.abilities?.[config.ability ?? "dex"]?.mod) || 0, more = Math.max(0, ceMod(actor) - mod) + flags(effect).craftTool.bonus;
    if (more > 0) (roll.parts ??= []).push(String(more));
  }));

  /* ---- Maximum: Tsukumogami ---- */
  const awake = (actor) => live(actor, (f) => f.tsukumogami)[0] ?? null;
  before("tsukumogami", (activity) => is(activity, flags(activity.item).sentience?.wake), async (actor, activity) => {
    const list = [...actor.items].filter((i) => i.type === "weapon" && !flags(i).basicStrike && i.system?.type?.value !== "natural");
    if (!list.length) return refuse("Opening.NoWeapon") || null;
    const id = list.length === 1 ? list[0].id : await askInk({ title: activity.item.name, width: 440, action: t("Craft.Wake"), icon: "fas fa-eye", cancel: t("Common.Cancel"), content: inkGroup(t("Craft.WhichTool"), list.map((i, n) => inkCard({ type: "radio", name: "tool", value: i.id, label: i.name, checked: !n })).join("")), check: () => ({ text: t("Craft.OneTsukumogami") }), read: (form) => checked(form, "tool")[0] ?? null });
    return id ? { tool: id } : null;
  });
  const turnKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : null);
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!is(activity, flags(activity?.item).sentience?.act)) return;
    if (!awake(actor)) return refuse("Craft.Asleep");
    if (turnKey() && !ownTurn(actor)) return refuse("Outcome.NotYourTurn");
    if (turnKey() && flags(actor).sentienceTurn === turnKey()) return refuse("Limit.Spent", { item: activity.item.name });
    if (marks().length !== 1) return refuse("Contest.One");
  }, { priority: -91, label: "tsukumogami" });
  Hooks.on("dnd5e.preRollDamageV2", quiet("tsukumogami", (config) => {
    const activity = config?.subject, actor = actorOf(activity), rolls = config?.rolls;
    if (!rolls?.[0] || !awake(actor)) return;
    const n = [...(actor?.items ?? [])].reduce((sum, i) => Math.max(sum, Number(flags(i).extraDice?.[activity.id]) || 0), 0), dice = n ? sameDice(rolls[0].parts, n) : null;
    if (dice) rolls.push({ parts: [dice], data: actor.getRollData?.() ?? {}, options: { type: rolls[0].options?.type, types: rolls[0].options?.types } });
  }));

  /* ---- what each use leaves ---- */
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const actor = actorOf(activity), craft = usage?.jjkCraft, f = flags(activity?.item);
    if (!actor?.isOwner || !activity.id) return;
    if (craft?.tactics) await viaTech("orderCorpses", { actorUuid: actor.uuid, itemUuid: activity.item.uuid, rows: craft.tactics });
    else if (craft?.bomb && bombOf(activity)) await arm(actor, activity, f.bomb, craft.bomb);
    else if (trackRule(activity)) await track(actor, activity, f.tracking);
    else if (craft?.tool && is(activity, f.craftTools)) {
      const n = 1 + Math.max(0, Number(usage.scaling) || 0), old = live(actor, (x) => x.craftTool?.key === craft.tool.key).map((e) => e.id);
      if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old);
      await mine(actor, { name: t("Craft.ImbuedTools", { name: craft.tool.label, n: Math.min(n, Math.max(1, ceMod(actor))) }), img: activity.item.img, origin: activity.item.uuid, duration: { seconds: 3600 * n }, flags: { [ID]: { technique: null, craftTool: { key: craft.tool.key, bonus: Math.min(n, Math.max(1, ceMod(actor))) } } } });
    } else if (craft?.tool && is(activity, f.sentience?.wake)) {
      const tool = actor.items.get(craft.tool), old = awake(actor);
      if (old) await old.delete();
      if (tool) await mine(actor, { name: t("Craft.Awake", { name: tool.name }), img: tool.img, origin: activity.item.uuid, duration: { seconds: 3600 }, flags: { [ID]: { technique: null, tsukumogami: tool.id } } });
    } else if (is(activity, f.sentience?.act)) {
      if (turnKey()) await actor.setFlag(ID, "sentienceTurn", turnKey());
      const target = marks()[0], blade = [...(actor.items.get(flags(awake(actor)).tsukumogami)?.system?.activities?.values?.() ?? [])].find((a) => a.type === "attack");
      if (target && blade) await blade.use({ consume: { action: false } }, { configure: false }, {});
    } else if (is(activity, f.orochiHeads?.release)) await releaseHead(actor);
  });

  /* ---- Cursed Inventory: «The total weight you can store in your body equals half your carry capacity» ---- */
  const storeOf = (actor) => [...(actor?.items ?? [])].find((i) => i.type === "container" && flags(i).bodyStoreOf) ?? null, room = (actor) => Math.floor((Number(actor.system?.attributes?.encumbrance?.max) || 15 * (Number(actor.system?.abilities?.str?.value) || 10)) / 2);
  Hooks.on("createItem", quiet("cursed inventory", (item, _options, userId) => {
    const actor = item.actor;
    if (userId !== game.user?.id || !actor || !flags(item).bodyStore || storeOf(actor)) return;
    actor.createEmbeddedDocuments("Item", [{ name: t("Craft.Body"), type: "container", img: item.img, system: { description: { value: `<p>${t("Craft.BodyText")}</p>` }, weight: { value: 0 }, equipped: true, capacity: { weight: { value: room(actor) } } }, flags: { [ID]: { bodyStoreOf: item.id } } }]).catch((err) => reportError("cursed inventory", err));
  }));
  Hooks.on("updateActor", quiet("cursed inventory", (actor, changes, _options, userId) => {
    if (userId !== game.user?.id || !("abilities" in (changes?.system ?? {}))) return;
    const box = storeOf(actor);
    if (box && Number(box.system?.capacity?.weight?.value) !== room(actor)) box.update({ "system.capacity.weight.value": room(actor) }).catch((err) => reportError("cursed inventory", err));
  }));

  /* ---- a summoned creature with more than its sheet says ---- */
  Hooks.on("jjk5e.summoned", (actor, entry) => {
    const item = actor?.items?.get?.(entry?.itemId), more = flags(item).summonTraits?.[entry?.activityId];
    if (more && isActiveGM()) return fromUuid(entry.tokenUuid).then((token) => { const own = [...(token?.actor?.system?.traits?.languages?.value ?? [])]; return token?.actor?.update({ ...more.set, ...(more.languages ? { "system.traits.languages.value": [...new Set([...own, ...more.languages])] } : {}) }); }).catch((err) => reportError("summoned traits", err));
  });

  /* ---- Incarnation: «When you use Sacrifice and kill a humanoid, instead of gaining a life, you can summon a Head of Orochi» ---- */
  const headRule = (actor) => { const item = [...(actor?.items ?? [])].find((i) => flags(i).orochiHeads); return item ? { item, rule: flags(item).orochiHeads } : null; };
  const headEntries = (actor, own) => activeEntries(summons.readRegistry(actor)).filter((e) => e.itemId === own.item.id && e.activityId === own.rule.head);
  onHook("updateActor", async (actor, changes) => {
    if (!isActiveGM() || !foundry.utils.hasProperty(changes ?? {}, "system.attributes.hp.value") || hp(actor) > 0 || (actor.system?.details?.type?.value ?? "humanoid") !== "humanoid") return;
    for (const effect of live(actor, (_f, e) => e.name === "Sacrifice barrier")) {
      const master = originActor(effect), own = headRule(master);
      if (!own || flags(effect).sacrificeOf) continue;
      await effect.setFlag(ID, "sacrificeOf", master.uuid);
      const heads = Math.min(8, (Number(flags(master).orochiHeads) || 0) + 1);
      await master.setFlag(ID, "orochiHeads", heads);
      await master.setFlag(ID, "freeHead", true);
      await offer(master, own.item.system.activities.get(own.rule.head), { against: master.uuid, text: t("Craft.Head", { name: esc(actor.name), n: heads }) });
    }
  });
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).orochiHeads;
    if (!rule) return;
    if (is(activity, rule.incarnate) && (Number(flags(actor).orochiHeads) || 0) < 8) return refuse("Craft.Heads", { n: Number(flags(actor).orochiHeads) || 0 });
    if (is(activity, rule.release) && !headEntries(actor, headRule(actor)).length) return refuse("Craft.NoHead");
  }, { priority: -91, label: "incarnation" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), rule = activity?.id && flags(activity.item).orochiHeads;
    if (!rule || !actor?.isOwner || !is(activity, rule.head) || !flags(actor).freeHead) return;
    // The head that a Sacrifice brings costs nothing: what the summon charged goes back.
    await actor.unsetFlag(ID, "freeHead");
    await spendCE(actor, -(Number(flags(activity.item).ceCosts?.[activity.id]) || 0), activity.item.name);
  }, { priority: 98, label: "incarnation" });
  async function releaseHead(actor) { const own = headRule(actor), aimed = marks()[0]?.uuid, list = headEntries(actor, own), entry = list.find((e) => e.tokenUuid === aimed) ?? list[0]; if (entry) await summons.dismiss(actor, entry.id); }

  /* ---- Instant Manifestation: the cube is there, and has lost what it stopped ---- */
  GM_EXTRA.manifestCube = async ({ actorUuid, amount = 0 }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), feat = [...(actor?.items ?? [])].find((i) => flags(i).cubeReaction), cube = [...(actor?.items ?? [])].find((i) => baseName(i) === "Dark Cube"), token = docOf(actorToken(actor));
    if (!isActiveGM() || !feat || !cube || !token?.parent) return false;
    const made = await d.barrierRequest("create", { kind: "darkCube", sceneId: token.parent.id, actorUuid, tokenUuid: token.uuid, itemUuid: cube.uuid, point: tokenCenter(token), extra: 0 });
    if (made?.id && amount > 0) await d.barrierRequest("damage", { sceneId: token.parent.id, barrierId: made.id, amount: Math.floor(Number(amount)), type: "" });
    return !!made?.id;
  };
  TECH_ACTIONS.add("manifestCube");

  const cube = (actor, item, amount) => (flags(item).cubeReaction ? viaTech("manifestCube", { actorUuid: actor.uuid, amount }) : null);
  return { cube };
}
