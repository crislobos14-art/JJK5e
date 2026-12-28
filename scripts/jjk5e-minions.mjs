/**
 * JJK5e — creatures and bodies that a technique makes, wears or changes (3.47): puppets, clones, cursed corpses, and how
 * long a destroyed summon takes to come back. jjk5e.js calls connectMinions once.
 *
 * On an item, flags.jjk5e:
 *   puppetBuild  { [activityId]: { minor: 2, lesser: 0, advanced: 0, absolute: 0 } }   traits of the puppet that this summon imbues
 *   puppetArmor  activityId                      wearing a puppet
 *   summonWait   { seconds, each, unconscious }  a destroyed one cannot be called for that long; `each`: it takes one place of the
 *                                                limit instead; `unconscious`: they leave when their summoner falls
 *   summonEndsWithDomain true                    it leaves when its summoner's domain closes
 *   summonNotWith { names: [item], until: 18 }   not while a summon of those items is out, before that level
 *   resizeSummon activityId                      a new size for the summon of this item
 *   prized / mutate  activityId                  Prized Creation, and a rolled mutation, on the targeted cursed corpse
 * On an effect: hourlyCE n (CE its bearer regains every hour), worn { token } (the puppet that is being worn).
 */
import { askInk, inkCard, inkGroup, inkPick, inkStepper } from "./jjk5e-ink-forms.mjs";
export const PUPPET_SCORES = { str: 15, con: 14, dex: 13 };
const TIER = /\((Minor|Lesser|Advanced|Absolute)\)$/;
/** The traits of a puppet sheet by tier. Pure. */
export const puppetTraits = (items) => [...(items ?? [])].map((i) => ({ name: i.name, tier: TIER.exec(i.name)?.[1]?.toLowerCase() ?? null })).filter((x) => x.tier);
/** Whether a build is allowed: every point spent, whole and not negative, and no more traits of a tier than the summon gives. Pure. */
export function puppetReady({ points, traits }, { cemod, allowed, known }) {
  const list = Object.keys(PUPPET_SCORES).map((key) => Number(points?.[key]) || 0), tiers = new Map(known.map((x) => [x.name, x.tier]));
  if (list.some((n) => !Number.isInteger(n) || n < 0) || list.reduce((a, b) => a + b, 0) !== Math.max(0, cemod)) return "points";
  if (new Set(traits).size !== traits.length || traits.some((name) => !tiers.has(name))) return "traits";
  return ["minor", "lesser", "advanced", "absolute"].some((tier) => traits.filter((name) => tiers.get(name) === tier).length > (Number(allowed?.[tier]) || 0)) ? "traits" : null;
}
/** Hit points: as many hit dice as its maker has levels, at their average, each with its Constitution. Pure. */
export const puppetHP = ({ level, die, con }) => Math.max(1, level * (die / 2 + 1 + Math.floor((con - 10) / 2)));

/** Two creatures flank a third when the line between them goes through it: opposite sides or corners. Points in squares. Pure. */
export function flanks(a, b, target) {
  const u = [a.x - target.x, a.y - target.y], v = [b.x - target.x, b.y - target.y], long = Math.hypot(...u) * Math.hypot(...v);
  return long > 0 && (u[0] * v[0] + u[1] * v[1]) / long < -0.85;
}

const STEPS = [4, 6, 8, 10, 12];
/** One tier more for a damage die: d10 < d12 < 2d8, as in the feature. Pure over { number, denomination }. */
export function nextDie({ number, denomination }) {
  const n = Number(number) || 1, at = STEPS.indexOf(Number(denomination));
  if (at < 0) return { number, denomination };
  return at === STEPS.length - 1 ? { number: 2 * n, denomination: 8 } : { number: n, denomination: STEPS[at + 1] };
}

/** The twelve mutations of V.6. `ask`: what its owner chooses. Pure data. */
export const MUTATIONS = {
  1: { key: "quick", changes: [["system.attributes.movement.walk", 2, "20"]] },
  2: { key: "adaptive", ask: "move" },
  3: { key: "skills", ask: "skills" },
  4: { key: "frame", changes: [["system.attributes.ac.bonus", 2, "+3"]] },
  5: { key: "weapons", changes: [["system.traits.weaponProf.value", 2, "sim"], ["system.traits.weaponProf.value", 2, "mar"]] },
  6: { key: "tough" }, 7: { key: "capacity" }, 8: { key: "energy" }, 9: { key: "ability", ask: "ability" }, 10: { key: "autonomy" }, 11: { key: "cores" }, 12: { key: "generation" },
};
/** The changes of one mutation once its choices are made. Pure. */
export function mutationChanges(n, { level = 1, picks = {} } = {}) {
  const row = MUTATIONS[n];
  if (!row) return [];
  if (row.key === "adaptive") return [[`system.attributes.movement.${picks.move === "swim" ? "swim" : "climb"}`, 4, "30"]];
  if (row.key === "skills") return picks.save ? [[`system.abilities.${picks.save}.proficient`, 5, "1"]] : [picks.skillA, picks.skillB].filter((x, i, all) => x && all.indexOf(x) === i).map((x) => [`system.skills.${x}.value`, 4, "1"]);
  if (row.key === "tough") return [["system.attributes.hp.max", 2, String(2 * level)]];
  if (row.key === "ability") return picks.ability ? [[`system.abilities.${picks.ability}.value`, 2, "4"], [`system.abilities.${picks.ability}.max`, 2, "4"]] : [];
  return row.changes ?? [];
}

export function connectMinions(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, ceMod, characterLevel, actorToken, feetBetween, tokenCenter, hasFeatureNamed, summons, activeEntries, isCombatClone, liveWard } = d;
  const actorOf = (activity) => activity?.actor ?? activity?.item?.actor, flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const warn = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const ask = (options) => askInk({ cancel: t("Common.Cancel"), ...options });
  const abilities = () => Object.entries(CONFIG.DND5E?.abilities ?? {}).map(([key, x]) => [key, x.label ?? key]);
  const targetOf = () => { const list = [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor); return list.length === 1 ? list[0] : null; };
  /** Asks before anything is paid. `open` answers what the second use carries, or null to leave it. */
  const BUSY = new Set();
  const before = (label, test, open) => onHook("dnd5e.preUseActivity", (activity, usage) => {
    const actor = actorOf(activity), rule = activity?.id && test(activity);
    if (!rule || usage?.jjkMinion || !actor?.isOwner) return;
    const key = `${actor.uuid}|${activity.id}`;
    if (BUSY.has(key)) return false;
    BUSY.add(key);
    Promise.resolve().then(() => open(actor, activity, rule)).then((made) => {
      BUSY.delete(key);
      if (!made) return null;
      const { workflow: _old, ...rest } = usage ?? {};
      return actor.items.get(activity.item.id)?.system?.activities?.get?.(activity.id)?.use({ ...rest, jjkMinion: made }, { configure: false }, {});
    }).catch((err) => { BUSY.delete(key); reportError(label, err); });
    return false;
  }, { priority: -91, label });

  /* ---- puppets: points and traits are chosen before the CE is paid ---- */
  before("puppet", (activity) => flags(activity.item).puppetBuild?.[activity.id], async (actor, activity, allowed) => {
    const profile = [...(activity.profiles ?? [])][0], source = profile && await d.summonDoc(profile), known = puppetTraits(source?.items), cemod = Math.max(0, ceMod(actor)), last = actor.getFlag(ID, "puppetLast")?.[activity.id];
    if (!known.length) return { plain: true };
    const start = last && Object.values(last.points ?? {}).reduce((n, x) => n + x, 0) === cemod ? last.points : { str: cemod, dex: 0, con: 0 };
    const label = (key) => CONFIG.DND5E?.abilities?.[key]?.label ?? key, plain = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/@\w+\[[^\]]*\]\{([^}]*)\}/g, "$1").replace(/\s+/g, " ").trim(), text = (name) => { const all = plain([...(source?.items ?? [])].find((i) => i.name === name)?.system?.description?.value); return all.length > 130 ? `${all.slice(0, 127).trimEnd()}…` : all; };
    const read = (form) => ({ points: Object.fromEntries(["str", "dex", "con"].map((key) => [key, Number(form.elements[key].value) || 0])), traits: [...form.querySelectorAll('input[name="trait"]:checked')].map((x) => x.value) });
    const points = ["str", "dex", "con"].map((name) => inkStepper({ name, label: label(name), value: start[name] ?? 0, max: cemod, base: PUPPET_SCORES[name], less: t("Ink.Less", { name: label(name) }), more: t("Ink.More", { name: label(name) }) })).join("");
    const groups = Object.entries(allowed).filter(([, n]) => n > 0).map(([tier, n]) => inkGroup(t(`Minion.Tier.${tier}`), known.filter((x) => x.tier === tier).map((x) => inkCard({ name: "trait", value: x.name, label: x.name.replace(TIER, "").trim(), note: text(x.name), checked: !!last?.traits?.includes(x.name) })).join(""), { max: n })).join("");
    const out = await ask({ title: activity.item.name, width: 560, action: t("Minion.Create"), icon: "fas fa-puzzle-piece", content: inkGroup(t("Minion.Scores"), points, { wide: true }) + groups, read,
      check: (form) => { const left = cemod - Object.values(read(form).points).reduce((n, x) => n + x, 0); return left ? { blocked: true, text: t(left > 0 ? "Minion.Left" : "Minion.Over", { n: Math.abs(left) }) } : { text: t("Minion.Ready", { n: read(form).traits.length }) }; } });
    if (!out) return null;
    const why = puppetReady(out, { cemod, allowed, known });
    if (why) { warn(why === "points" ? "Minion.PointsWrong" : "Minion.TraitsWrong", { n: cemod }); return null; }
    // Minor Magic: one cantrip and one spell of 1st level. Major Magic: one of 2nd and one of 3rd too.
    const levels = out.traits.some((x) => x.startsWith("Major Magic")) ? [0, 1, 2, 3] : out.traits.some((x) => x.startsWith("Minor Magic")) ? [0, 1] : [];
    if (levels.length) {
      const kept = last?.spells?.length === levels.length ? (await Promise.all(last.spells.map((uuid) => fromUuid(uuid).catch(() => null)))).filter(Boolean) : [];
      if (kept.length === levels.length && await d.confirm(activity.item.name, `<p>${t("Minion.KeepSpells", { names: esc(kept.map((x) => x.name).join(", ")) })}</p>`)) out.spells = last.spells;
      else { out.spells = []; for (const level of levels) { const [spell] = await d.pickSpells({ n: 1, min: level, max: level, hint: t("Arcana.PuppetPick", { name: activity.item.name, level }) }) ?? []; if (spell) out.spells.push(spell.uuid); } }
    }
    await actor.setFlag(ID, "puppetLast", { ...(actor.getFlag(ID, "puppetLast") ?? {}), [activity.id]: out });
    return out;
  });
  const SQUARES = { lg: 2, grg: 4 };
  Hooks.on("jjk5e.summoned", (actor, entry) => {
    const item = actor?.items?.get?.(entry?.itemId), plan = flags(item).puppetBuild?.[entry?.activityId] && actor.getFlag(ID, "puppetLast")?.[entry.activityId];
    if (plan && isActiveGM()) return buildPuppet(actor, entry, plan).catch((err) => reportError("puppet", err));
  });
  async function buildPuppet(actor, entry, plan) {
    const token = await fromUuid(entry.tokenUuid).catch(() => null), puppet = token?.actor;
    if (!puppet || flags(puppet).puppetBuilt) return;
    const chosen = new Set(plan.traits), has = (name) => [...chosen].some((x) => x.startsWith(name)), items = [...puppet.items], scores = Object.fromEntries(Object.entries(PUPPET_SCORES).map(([key, n]) => [key, n + (Number(plan.points?.[key]) || 0)]));
    const effects = items.filter((i) => chosen.has(i.name)).flatMap((i) => [...i.effects].filter((e) => e.disabled).map((e) => [i, e]));
    for (const [, effect] of effects) await effect.update({ disabled: false });
    // «Improved Reach»: five feet more for its melee weapons. The better strikes replace the unarmed strike.
    const better = has("High Caliber Striker") ? "High Caliber Striker" : has("Stronger Strikes") ? "Stronger Strikes" : null;
    if (has("Improved Reach")) await puppet.updateEmbeddedDocuments("Item", items.filter((i) => i.type === "weapon").map((i) => ({ _id: i.id, "system.range.reach": (Number(i.system?.range?.reach) || 5) + 5 })));
    const gone = items.filter((i) => (TIER.test(i.name) && !chosen.has(i.name)) || (better && ["Unarmed Strike", "Stronger Strikes (Minor)"].includes(i.name) && !i.name.startsWith(better))).map((i) => i.id);
    if (gone.length) await puppet.deleteEmbeddedDocuments("Item", gone);
    const hp = puppetHP({ level: characterLevel(actor), die: has("Mech") ? 12 : Number(flags(puppet).puppetDie) || 4, con: scores.con });
    await puppet.update({ ...Object.fromEntries(Object.entries(scores).map(([key, n]) => [`system.abilities.${key}.value`, n])), "system.attributes.hp.max": hp, "system.attributes.hp.value": hp, [`flags.${ID}.puppetBuilt`]: true });
    // «Can only use each spell once before they must take a long rest»; Major Magic «casts the three spells at 3rd level».
    const spells = (await Promise.all((plan.spells ?? []).map((uuid) => fromUuid(uuid).catch(() => null)))).filter(Boolean);
    if (spells.length) await puppet.createEmbeddedDocuments("Item", spells.map((x) => d.spellFor(x.toObject(), { uses: 1, castAt: has("Major Magic") ? 3 : null, from: "puppet" })));
    const size = has("Mech") ? "grg" : has("Colossus") ? "lg" : null;
    if (size) await token.update({ width: SQUARES[size], height: SQUARES[size] });
    await chat(actor, `<p>${t("Minion.Built", { name: esc(token.name), traits: esc([...chosen].map((x) => x.replace(TIER, "").trim()).join(", ") || "—"), hp })}</p>`);
  }

  /* ---- Puppet Armor: its hit points, physical scores and traits, while it is worn ---- */
  const wornBy = (actor) => [...(actor?.effects ?? [])].filter((e) => flags(e).worn);
  const puppetNear = (actor) => { const token = targetOf(), entry = token && activeEntries(summons.readRegistry(actor)).find((e) => e.tokenUuid === token.uuid); return entry && flags(token.actor).puppetDie && feetBetween(actorToken(actor), token) <= 5 && Number(token.actor.system.attributes.hp.value) > 0 ? token : null; };
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).puppetArmor !== activity.id || !actor) return;
    if (wornBy(actor).length) return warn("Minion.Wearing");
    if (!puppetNear(actor)) return warn("Minion.NoPuppet");
  }, { priority: -91, label: "puppet armor" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const actor = actorOf(activity), token = activity?.id && flags(activity.item).puppetArmor === activity.id && actor?.isOwner ? puppetNear(actor) : null;
    if (token) await viaTech("wearPuppet", { actorUuid: actor.uuid, tokenUuid: token.uuid, itemId: activity.item.id });
  });
  GM_EXTRA.wearPuppet = async ({ actorUuid, tokenUuid, itemId }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), token = await fromUuid(tokenUuid).catch(() => null), puppet = token?.actor, item = actor?.items?.get(itemId);
    if (!puppet || !item || !flags(puppet).puppetDie || !activeEntries(summons.readRegistry(actor)).some((e) => e.tokenUuid === tokenUuid) || wornBy(actor).length) return false;
    const traits = [...puppet.items].filter((i) => TIER.test(i.name) && i.type === "feat").flatMap((i) => [...i.effects].filter((e) => !e.disabled)).flatMap((e) => { const data = e.toObject(); return data.system?.changes ?? data.changes ?? []; })
      .filter((c) => !/traits\.size/.test(c.key)).map((c) => ({ key: c.key, type: c.type, mode: c.mode ?? 2, value: String(c.value).replaceAll("@flags.jjk5e.summonerCEMod", String(ceMod(actor))), priority: 25 }));
    const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ name: t("Minion.Worn", { name: token.name }), img: item.img, origin: item.uuid, transfer: false, disabled: false,
      changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "+2", priority: 20 }, ...["str", "dex", "con"].map((key) => ({ key: `system.abilities.${key}.value`, mode: 5, value: String(puppet.system.abilities[key].value), priority: 20 })), ...traits], flags: { [ID]: { technique: "Puppet Manipulation", worn: { token: token.uuid } } } })]);
    if (!effect) return false;
    const hp = Number(puppet.system.attributes.hp.value) || 0;
    if (hp > (Number(actor.system.attributes.hp.temp) || 0)) await actor.update({ "system.attributes.hp.temp": hp });
    await token.update({ hidden: true });
    await chat(actor, `<p>${t("Minion.WornNow", { name: esc(token.name), hp })}</p>`);
    return true;
  };
  TECH_ACTIONS.add("wearPuppet");
  onHook("deleteActiveEffect", async (effect) => {
    const worn = flags(effect).worn, actor = effect?.parent;
    if (!worn || !isActiveGM() || actor?.documentName !== "Actor") return;
    const token = await fromUuid(worn.token).catch(() => null), at = docOf(actorToken(actor)), left = Math.max(0, Number(actor.system.attributes.hp.temp) || 0);
    if (left) await actor.update({ "system.attributes.hp.temp": 0 });
    if (!token) return;
    const spot = at && at.parent === token.parent ? d.freeSpot(at) : null;
    await token.actor?.update({ "system.attributes.hp.value": Math.min(left, Number(token.actor.system.attributes.hp.max) || left) });
    await token.update({ hidden: false, ...(spot ? { x: spot.x, y: spot.y } : {}) });
  });

  /* ---- clones ---- */
  const clones = (actor, scene) => [...(scene?.tokens ?? [])].filter((tk) => isCombatClone(tk.flags?.[ID]) && flags(tk).cloneOrigin === actor?.uuid && Number(tk.actor?.system?.attributes?.hp?.value) > 0);
  onHook("dnd5e.preUseActivity", (activity) => { if (activity?.id === d.SWAP && !d.chosenClone(d.creatorOf(actorOf(activity)) ?? actorOf(activity))) return warn("Clone.ChooseClone"); }, { priority: -91, label: "four is a party" });
  /** «Summon a clone, which shoves you 5 feet and takes the damage in your place»: it appears where you were. */
  GM_EXTRA.expendable = async ({ actorUuid, damage }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), body = docOf(actorToken(actor)), scene = body?.parent, had = new Set(clones(actor, scene).map((tk) => tk.id));
    if (!scene || !(await d.makeClone(actor, scene, body))) return false;
    const clone = clones(actor, scene).find((tk) => !had.has(tk.id));
    if (!clone) return false;
    const a = { x: body.x, y: body.y }, b = { x: clone.x, y: clone.y };
    await scene.updateEmbeddedDocuments("Token", [{ _id: body.id, ...b }, { _id: clone.id, ...a }], { animate: false, teleport: true });
    const hp = Number(clone.actor.system.attributes.hp.value) || 0;
    await clone.actor.update({ "system.attributes.hp.value": Math.max(0, hp - Math.max(0, Math.floor(Number(damage) || 0))) });
    return true;
  };
  TECH_ACTIONS.add("expendable");
  const expendable = (actor) => (game.users?.activeGM && d.roomForClone(actor) ? { after: (back) => viaTech("expendable", { actorUuid: actor.uuid, damage: back }) } : null);
  /** Unstoppable Legion: the clone across the target makes it a flank. */
  Hooks.on("dnd5e.preRollDamageV2", quiet("flanking clone", (config) => {
    const activity = config?.subject, actor = actorOf(activity), roll = config?.rolls?.[0], target = targetOf();
    if (!roll || !target || activity?.type !== "attack" || activity.attack?.type?.value === "ranged") return;
    const owner = d.creatorOf(actor) ?? actor, mine = docOf(actorToken(actor));
    if (!mine || !hasFeatureNamed(owner, "Unstoppable Legion") || feetBetween(mine, target) > 5) return;
    const size = Number(target.parent?.grid?.size) || 100, at = (tk) => { const c = tokenCenter(tk); return { x: c.x / size, y: c.y / size }; };
    const others = [...clones(owner, target.parent), ...(owner === actor ? [] : [docOf(actorToken(owner))])].filter((tk) => tk && tk.id !== mine.id);
    if (others.some((tk) => feetBetween(tk, target) <= 5 && flanks(at(mine), at(tk), at(target)))) (roll.parts ??= []).push(String(Number(owner.system?.attributes?.prof) || 0));
  }));

  /* ---- a destroyed summon, one that needs its summoner awake, one that excludes another ---- */
  const now = () => Number(game.time?.worldTime) || 0;
  const recent = (actor, itemId, seconds) => Object.values(summons.readRegistry(actor).entries).filter((e) => e.itemId === itemId && e.state === "destroyed" && now() - Number(e.endedAt ?? -Infinity) < seconds && Date.now() - Number(e.ended ?? 0) < seconds * 1000);
  const waits = (activity, wanted = 1) => {
    const actor = actorOf(activity), item = activity?.item, rule = flags(item).summonWait, not = flags(item).summonNotWith;
    if (activity?.type !== "summon" || !actor) return;
    if (not && characterLevel(actor) < (not.until ?? 21)) {
      const ids = new Set([...actor.items].filter((i) => not.names.includes(d.baseName(i))).map((i) => i.id)), other = activeEntries(summons.readRegistry(actor)).find((e) => ids.has(e.itemId));
      if (other) return warn("Minion.NotWith", { name: other.name });
    }
    if (!rule) return;
    const gone = recent(actor, item.id, rule.seconds), limit = Number(d.summonRules(item, activity).limit) || 0, out = activeEntries(summons.readRegistry(actor)).filter((e) => e.itemId === item.id).length;
    if (gone.length && (!rule.each || out + gone.length + wanted > limit)) return warn("Minion.Wait", { name: gone[0].name, n: Math.ceil(Math.max(...gone.map((e) => rule.seconds - (now() - Number(e.endedAt)))) / 6) });
  };
  onHook("dnd5e.preUseActivity", (activity) => waits(activity), { priority: -96, label: "summon wait" });
  Hooks.on("dnd5e.preActivityConsumption", (activity, usage) => (activity?.profiles?.some?.((p) => String(p.count ?? "").includes("@scaling")) ? waits(activity, 1 + (Number(usage?.scaling) || 0)) : undefined));
  const fainted = async (actor) => {
    if (!isActiveGM() || actor?.documentName !== "Actor") return;
    for (const e of activeEntries(summons.readRegistry(actor))) if (flags(actor.items?.get?.(e.itemId)).summonWait?.unconscious) await summons.dismiss(actor, e.id);
  };
  onHook("createActiveEffect", (effect) => ([...(effect?.statuses ?? [])].includes("unconscious") ? fainted(effect.parent) : undefined));
  onHook("updateActor", (actor, changes) => (Number(foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value") ?? 1) <= 0 ? fainted(actor) : undefined));

  /* ---- a summon that exists only inside its summoner's domain (Ama ga Fuchi) ---- */
  onHook("updateActor", async (actor, changes) => {
    const mine = changes?.flags?.[ID];
    if (!isActiveGM() || !mine || !("domainState" in mine || "-=domainState" in mine) || actor.flags?.[ID]?.domainState?.open) return;
    for (const e of activeEntries(summons.readRegistry(actor))) if (flags(actor.items?.get?.(e.itemId)).summonEndsWithDomain) await summons.dismiss(actor, e.id);
  });

  /* ---- Lunar Jellyfish: its size ---- */
  const sizes = { tiny: 0.5, sm: 1, med: 1, lg: 2 };
  const jelly = (actor, item) => activeEntries(summons.readRegistry(actor)).find((e) => e.itemId === item.id);
  before("resize summon", (activity) => flags(activity.item).resizeSummon === activity.id, async (actor, activity) => {
    if (!jelly(actor, activity.item)) { warn("Minion.NoSummon"); return null; }
    const size = await ask({ title: activity.item.name, width: 400, action: t("Minion.Resize"), content: inkGroup(t("Shadow.Size"), Object.keys(sizes).map((key, i) => inkCard({ type: "radio", name: "size", value: key, label: CONFIG.DND5E?.actorSizes?.[key]?.label ?? key, checked: !i })).join("")), read: (form) => [...form.querySelectorAll('input[name="size"]')].find((x) => x.checked)?.value ?? null });
    return size ? { size } : null;
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity); if (usage?.jjkMinion?.size && actor?.isOwner) await viaTech("resizeSummon", { actorUuid: actor.uuid, itemId: activity.item.id, size: usage.jjkMinion.size }); });
  GM_EXTRA.resizeSummon = async ({ actorUuid, itemId, size }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), entry = item && jelly(actor, item), token = entry && await fromUuid(entry.tokenUuid).catch(() => null);
    if (!token?.actor || !Object.hasOwn(sizes, size)) return false;
    await token.actor.update({ "system.traits.size": size });
    await token.update({ width: sizes[size], height: sizes[size] });
    return true;
  };
  TECH_ACTIONS.add("resizeSummon");

  /* ---- cursed corpses: mutations and the favourite ---- */
  const mutationName = (n) => t(`Minion.Mutation.${MUTATIONS[n].key}`), held = (corpse) => new Set([...(corpse?.effects ?? [])].flatMap((e) => (flags(e).mutation ? [Number(flags(e).mutation)] : [])));
  const corpseOf = () => { const token = targetOf(); return token && d.poolOf(token.actor) ? token.actor : null; };
  /** What a mutation leaves to its owner. */
  async function choices(title, list) {
    const asks = new Set(list.map((n) => MUTATIONS[n].ask).filter(Boolean));
    if (!asks.size) return {};
    const skills = Object.entries(CONFIG.DND5E?.skills ?? {}).map(([key, x]) => [key, x.label ?? key]);
    const same = (form) => asks.has("skills") && !form.elements.save.value && form.elements.skillA.value === form.elements.skillB.value;
    return ask({ title, action: t("Minion.Apply"), check: (form) => (same(form) ? { blocked: true, text: t("Minion.OtherSkill") } : { text: t("Minion.ReadyMutation") }), content: [asks.has("move") ? inkGroup(mutationName(2), [["climb", t("Minion.Climb")], ["swim", t("Minion.Swim")]].map(([value, label], i) => inkCard({ type: "radio", name: "move", value, label, checked: !i })).join("")) : "",
      asks.has("skills") ? inkGroup(mutationName(3), `${inkPick("save", t("Minion.Save"), [["", t("Minion.TwoSkills")], ...abilities()])}${inkPick("skillA", t("Minion.Skill"), skills)}${inkPick("skillB", t("Minion.Skill"), skills, skills[1]?.[0])}`, { wide: true }) : "",
      asks.has("ability") ? inkPick("ability", mutationName(9), abilities()) : ""].join(""), read: (form) => Object.fromEntries(["move", "save", "skillA", "skillB", "ability"].map((key) => [key, (key === "move" ? [...form.querySelectorAll('input[name="move"]')].find((x) => x.checked) : form.elements[key])?.value ?? null])) });
  }
  before("prized creation", (activity) => flags(activity.item).prized === activity.id, async (actor, activity) => {
    const corpse = corpseOf();
    if (!corpse) { warn("Minion.NoCorpse"); return null; }
    if ([...corpse.effects].some((e) => flags(e).prized)) { warn("Minion.AlreadyPrized", { name: corpse.name }); return null; }
    const had = held(corpse), free = Object.keys(MUTATIONS).map(Number).filter((n) => !had.has(n));
    const need = Math.min(3, free.length), read = (form) => ({ two: [form.elements.a.value, form.elements.b.value], list: [...form.querySelectorAll('input[name="mutation"]:checked')].map((x) => Number(x.value)) });
    const out = await ask({ title: activity.item.name, width: 520, action: t("Minion.Improve", { name: corpse.name }), icon: "fas fa-star", read, content: inkPick("a", t("Minion.FirstAbility"), abilities()) + inkPick("b", t("Minion.SecondAbility"), abilities(), abilities()[1]?.[0]) + inkGroup(t("Minion.Mutations"), free.map((n) => inkCard({ name: "mutation", value: n, label: mutationName(n) })).join(""), { max: need }),
      check: (form) => { const { two, list } = read(form); return two[0] === two[1] ? { blocked: true, text: t("Minion.OtherAbility") } : list.length < need ? { blocked: true, text: t("Minion.MoreMutations", { n: need - list.length }) } : { text: t("Minion.PrizedReady", { name: corpse.name }) }; } });
    if (!out) return null;
    if (out.two[0] === out.two[1] || out.list.length !== Math.min(3, free.length)) { warn("Minion.PrizedWrong"); return null; }
    const picks = await choices(activity.item.name, out.list);
    return picks ? { corpse: corpse.uuid, prized: out.two, list: out.list, picks } : null;
  });
  onHook("dnd5e.postUseActivity", async (activity, usage) => { const actor = actorOf(activity), plan = usage?.jjkMinion; if (plan?.corpse && actor?.isOwner) await viaTech("mutateCorpse", { actorUuid: actor.uuid, itemId: activity.item.id, targetUuid: plan.corpse, prized: plan.prized, list: plan.list, picks: plan.picks }); });
  /** A rolled mutation goes to the targeted corpse; one that it already has is rolled again. */
  onHook("dnd5e.rollFormulaV2", async (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity);
    if (!activity?.id || flags(activity.item).mutate !== activity.id || !actor?.isOwner) return;
    const n = Number([rolls].flat()[0]?.total), corpse = corpseOf();
    if (!MUTATIONS[n]) return;
    if (!corpse) return warn("Minion.NoCorpse");
    if (held(corpse).has(n)) return ui.notifications.info(t("Minion.RollAgain", { name: mutationName(n) }));
    const picks = await choices(activity.item.name, [n]);
    if (picks) await viaTech("mutateCorpse", { actorUuid: actor.uuid, itemId: activity.item.id, targetUuid: corpse.uuid, list: [n], picks });
  });
  GM_EXTRA.mutateCorpse = async ({ actorUuid, itemId, targetUuid, prized = null, list = [], picks = {} }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), corpse = await fromUuid(targetUuid).catch(() => null), item = actor?.items?.get(itemId);
    if (!corpse || !(flags(item).prized || flags(item).mutate) || !d.poolOf(corpse) || (prized && [...corpse.effects].some((e) => flags(e).prized))) return false;
    const had = held(corpse), add = [...new Set(list.map(Number))].filter((n) => MUTATIONS[n] && !had.has(n)).slice(0, 3), level = characterLevel(actor), rows = [];
    const effect = (name, changes, own) => fxData({ name, img: item.img, origin: item.uuid, transfer: false, disabled: false, changes: changes.map(([key, mode, value]) => ({ key, mode, value, priority: 20 })), flags: { [ID]: { technique: "Cursed Corpse Creation", ...own } } });
    if (prized) rows.push(effect(item.name, [...new Set(prized)].slice(0, 2).flatMap((key) => [[`system.abilities.${key}.value`, 2, "4"], [`system.abilities.${key}.max`, 2, "4"]]), { prized: true }));
    for (const n of add) rows.push(effect(t("Minion.MutationOf", { name: mutationName(n) }), mutationChanges(n, { level, picks }), { mutation: n, ...(n === 12 ? { hourlyCE: 1 } : {}) }));
    if (rows.length) await corpse.createEmbeddedDocuments("ActiveEffect", rows);
    if (add.includes(6)) await corpse.update({ "system.attributes.hp.value": (Number(corpse.system.attributes.hp.value) || 0) + 2 * level });
    const pool = d.poolOf(corpse);
    if (add.includes(7) && pool.system?.uses) await pool.update({ "system.uses.max": /^\d+$/.test(String(pool.system.uses.max)) ? String(Number(pool.system.uses.max) + 30) : `${pool.system.uses.max} + 30` });
    const cores = add.includes(11) ? await new Roll("1d4").evaluate() : null;
    if (prized) {
      const updates = [...corpse.items].filter((i) => i.type === "weapon" && i.system?.damage?.base?.denomination).map((i) => { const die = nextDie(i.system.damage.base); return { _id: i.id, "system.damage.base.number": die.number, "system.damage.base.denomination": die.denomination }; });
      if (updates.length) await corpse.updateEmbeddedDocuments("Item", updates);
    }
    await chat(actor, `<p>${t("Minion.Mutated", { name: esc(corpse.name), list: esc(add.map((n) => (n === 11 ? `${mutationName(n)} (+${cores.total})` : mutationName(n))).join(", ") || "—") })}</p>`, cores ? { rolls: [cores] } : {});
    return true;
  };
  TECH_ACTIONS.add("mutateCorpse");
  let clock = null;
  Hooks.once("ready", () => { clock = now(); });
  onHook("updateWorldTime", async (time) => {
    const passed = clock === null ? 0 : Math.max(0, Number(time) - clock);
    clock = Number(time);
    if (!isActiveGM() || !passed) return;
    const actors = new Map([...(game.actors ?? []), ...[...(game.scenes ?? [])].flatMap((s) => [...(s.tokens ?? [])].filter((tk) => tk.actor && !tk.actorLink).map((tk) => tk.actor))].map((a) => [a.uuid, a]));
    for (const actor of actors.values()) {
      const n = [...(actor.effects ?? [])].reduce((sum, e) => sum + (liveWard(e) ? Number(flags(e).hourlyCE) || 0 : 0), 0);
      if (!n) continue;
      const total = (Number(actor.getFlag(ID, "coreSeconds")) || 0) + passed, hours = Math.floor(total / 3600), back = Math.min(hours * n, d.poolRoom(actor));
      await actor.setFlag(ID, "coreSeconds", total % 3600);
      if (back > 0) await d.spendCE(actor, -back, t("Minion.Mutation.generation"));
    }
  });

  return { expendable, waits, buildPuppet, held };
}
