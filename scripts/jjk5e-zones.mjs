/**
 * JJK5e — areas that stay and hurt, creatures in the air, and what a use does to objects (3.55). jjk5e.js calls connectZones once.
 *
 * On an item, flags.jjk5e:
 *   zones      { [activityId]: { when: ["enter" | "start" | "path"], roll: activityId, who?: "others" | "foes", while?: effect name, minutes?, ground?, high?: [from, to], ignores?, offers? } }
 *              the area of that use keeps hurting: whoever goes into it, starts its turn in it, or (path) for each square walked, gets the
 *              damage and the save of `roll`. It lasts while its user has that effect, or so many minutes, and then the area goes. `offers`: the
 *              name of a runner of jjk5e-openings.mjs: nobody is hurt by going in, its user is offered to set it off, and it goes off when its time ends
 *              `until`: "casterStart", the area goes at the start of its user's next turn; `holds`: [effect names] that end for whoever leaves it;
 *              `ranged` and `spares`: what it does to the attacks and saves made inside (jjk5e-field-rules.mjs). `when` may be empty
 *   groundOnly [activityId]                          nobody in the air is reached by it
 *   objects    { [activityId]: "max" | "double" | "maxOutput" }   says what objects and structures take (the most, twice, or the most only at
 *              Maximum Output); a vehicle or a thing of jjk5e-props.mjs takes it by itself
 *   objectsBy  { strikes: "double", techniques: "max" }   the same for the unarmed strikes and melee weapon attacks of whoever has that item, and
 *              for its techniques. Both rules can meet on one roll
 * On an effect:
 *   endsOnLanding true     it ends when the token of its bearer comes down to the ground
 *   endsIncapacitated true it ends when its bearer cannot act
 *   slowFall 60            its bearer comes down that many feet at the end of each of its turns
 */
import { feetPerUnit, heightFeet, isCopy, isProp, turnStep } from "./jjk5e-base.mjs";
import { insideArea } from "./jjk5e-places.mjs";
import { highest, lineOf } from "./jjk5e-space-light.mjs";

/** The points of a token that count as inside an area: the centre of each square it fills. Pure. */
export function filledSquares(token, size) {
  const w = Math.max(1, Math.round(Number(token.width) || 1)), h = Math.max(1, Math.round(Number(token.height) || 1));
  return Array.from({ length: w * h }, (_, i) => ({ x: token.x + ((i % w) + 0.5) * size * ((Number(token.width) || 1) / w), y: token.y + (Math.floor(i / w) + 0.5) * size * ((Number(token.height) || 1) / h) }));
}
/** Places between two positions, one for each square, the last one included and the first one not. Pure. */
export function wayBetween(from, to, size) {
  const n = Math.max(1, Math.round(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) / size));
  return Array.from({ length: n }, (_, i) => ({ x: from.x + ((to.x - from.x) * (i + 1)) / n, y: from.y + ((to.y - from.y) * (i + 1)) / n }));
}

/** Whether the next turn of somebody has started since `born` { round, turn }. `seat`: its place in the order of turns. Pure. */
export function turnCameBack(born, combat, seat) {
  const round = Number(born.turn) >= seat ? Number(born.round) + 1 : Number(born.round);
  return Number(combat.round) > round || (Number(combat.round) === round && Number(combat.turn) >= seat);
}

export function connectZones(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, liveWard, actorToken, ftToPx, originItem, ceDC, rollData, docClass, areasOf, damageSource, maximumOutput, feetBetween, offer } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const now = () => Number(game.time?.worldTime) || 0, here = () => [...(canvas?.scene?.tokens ?? [])].filter((tk) => tk.actor && !isCopy(tk));
  const once = (() => { const seen = new Set(); return (key) => { if (seen.has(key)) return false; seen.add(key); if (seen.size > 800) seen.delete(seen.values().next().value); return true; }; })();
  const turnKey = () => (game.combat?.started ? `${game.combat.id}:${game.combat.round}:${game.combat.turn}` : `t:${Math.floor(now() / 6)}`);

  /* ---- areas that stay ---- */
  /** The living zones of a scene: [{ caster, item, rule, activity, area }]. */
  function zonesOn(scene) {
    const out = [];
    for (const area of [...(scene?.regions ?? []), ...(scene?.templates ?? [])]) {
      const uuid = area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin;
      if (typeof uuid !== "string" || !uuid.includes(".Activity.")) continue;
      let activity = null;
      try { activity = fromUuidSync(uuid); } catch { continue; }
      const item = activity?.item, rule = flags(item).zones?.[activity?.id], caster = item?.actor;
      if (rule && caster && !over(caster, area, rule)) out.push({ caster, item, rule, activity: item.system.activities.get(flags(area).zoneRoll ?? rule.roll) ?? activity, area });
    }
    return out;
  }
  const bornAt = (area) => Number(flags(area).zoneAt);
  /** The start of its user's next turn; with no turns, the 6 seconds of a round. */
  function past(caster, area) {
    const born = flags(area).zoneTurn, combat = born && game.combats?.get?.(born.combat), seat = combat?.started ? [...(combat.turns ?? [])].findIndex((c) => c.actor?.uuid === caster.uuid) : -1;
    return seat >= 0 ? turnCameBack(born, combat, seat) : Number.isFinite(bornAt(area)) && now() >= bornAt(area) + 6;
  }
  const over = (caster, area, rule) => (rule.until === "casterStart" && past(caster, area)) || (rule.while && ![...caster.effects].some((e) => liveWard(e) && e.name === rule.while)) || (rule.minutes && Number.isFinite(bornAt(area)) && now() >= bornAt(area) + 60 * rule.minutes);
  for (const kind of ["Region", "MeasuredTemplate"]) Hooks.on(`preCreate${kind}`, quiet("zone", (area) => {
    const uuid = area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin;
    let activity = null;
    try { activity = typeof uuid === "string" ? fromUuidSync(uuid) : null; } catch { return; }
    if (flags(activity?.item).zones?.[activity?.id]) area.updateSource({ [`flags.${ID}.zoneAt`]: now(), ...(game.combat?.started ? { [`flags.${ID}.zoneTurn`]: { combat: game.combat.id, round: game.combat.round, turn: game.combat.turn } } : {}) });
  }));
  /** The damage and the save of an activity on one creature. Its user makes no save against its own area. */
  async function strike({ caster, item, activity, rule }, token, times = 1) {
    // The Aether cut in two hurts half as much: 10d4 for each piece.
    const cut = times === 0.5;
    const parts = [...(activity.damage?.parts ?? [])], data = { ...rollData(caster), scaling: 1 }, target = token.actor;
    let saved = null;
    if (activity.type === "save") {
      const dc = ceDC(caster), rolls = await target.rollSavingThrow({ ability: [...(activity.save?.ability ?? ["con"])][0], target: dc }, { configure: false }, {}), total = Number([rolls].flat()[0]?.total);
      if (!Number.isFinite(total)) return;
      saved = total >= dc;
    }
    const share = !saved ? 1 : activity.damage?.onSave === "half" ? 0.5 : 0, rolls = [];
    for (const p of parts) {
      const formula = p.custom?.enabled ? p.custom.formula : [`${cut ? Math.max(1, Math.floor((p.number || 1) / 2)) : (p.number || 1) * times}d${p.denomination}`, p.bonus].filter(Boolean).join(" + ");
      rolls.push([await new Roll(String(formula), data).evaluate(), [...(p.types ?? [])][0] ?? "none"]);
    }
    for (const [roll, type] of rolls) await roll.toMessage?.({ speaker: docClass("ChatMessage").getSpeaker?.({ actor: caster }), flavor: `<strong>${esc(item.name)}</strong>: ${esc(token.name)} (${esc(type)})${saved === null ? "" : ` · ${t(saved ? "Detail.Saved" : "Detail.Failed")}`}` });
    // What a failed save leaves behind (prone…), as in a use of that activity.
    if (rule.offers && saved === false) for (const row of activity.effects ?? []) { const data = item.effects?.get?.(row._id)?.toObject?.(); if (data && ![...target.effects].some((e) => e.name === data.name)) { delete data._id; await target.createEmbeddedDocuments("ActiveEffect", [d.fxData({ ...data, transfer: false, disabled: false, origin: item.uuid })]); } }
    if (!share) return;
    const list = rolls.map(([roll, type]) => ({ value: Math.floor(roll.total * share), type, properties: new Set(["mgc"]) }));
    if (saved !== null) await d.fields()?.spare(token, [...(activity.save?.ability ?? ["con"])][0], list);
    // «Ignores immunity and resistances»: the amount goes in as it is.
    if (rule.ignores) await target.applyDamage(list, { ignore: true, jjk5eZone: true }); else await target.applyDamage(list, { jjk5eZone: true });
  }
  const reached = (zone, token) => {
    const mine = zone.caster.uuid === token.actor?.uuid, side = Number(docOf(actorToken(zone.caster))?.disposition);
    return !mine && !isProp(token) && !isCopy(token) && Number(token.actor?.system?.attributes?.hp?.value) > 0 && !(zone.rule.who === "foes" && Number(token.disposition) === side) && !(zone.rule.ground && Number(token.elevation) > 0)
      && !(zone.rule.high && (heightFeet(token) < zone.rule.high[0] || heightFeet(token) > zone.rule.high[1]));
  };
  const within = (area, token, at = token) => { const scene = token.parent, size = Number(scene.grid?.size) || 100, raw = area.toObject?.() ?? area, px = ftToPx(scene, 1); return filledSquares({ x: at.x, y: at.y, width: token.width, height: token.height }, size).some((p) => insideArea(raw, p, px, size)); };
  const SPOT = new Map(), remember = (doc) => { if (doc?.uuid) SPOT.set(doc.uuid, { x: doc.x, y: doc.y }); };
  Hooks.on("canvasReady", () => { SPOT.clear(); for (const tk of here()) remember(tk); });
  Hooks.on("createToken", remember);
  Hooks.on("deleteToken", (doc) => SPOT.delete(doc.uuid));
  Hooks.on("preUpdateToken", (doc, changes) => { if ("x" in changes || "y" in changes) remember(doc); });
  onHook("updateToken", async (doc, changes, options) => {
    if (!game.user?.isGM || !("x" in (changes ?? {}) || "y" in (changes ?? {}))) return;
    const before = SPOT.get(doc.uuid);
    remember(doc);
    if (!isActiveGM() || !before || !doc.actor || isProp(doc)) return;
    const waiting = new Map();
    const size = Number(doc.parent?.grid?.size) || 100, jump = !!options?.teleport || options?.animate === false;
    for (const zone of zonesOn(doc.parent)) {
      // «Or until they leave the area»
      const held = zone.rule.holds && within(zone.area, doc, before) && !within(zone.area, doc) ? [...doc.actor.effects].filter((e) => zone.rule.holds.includes(e.name) && originItem(e)?.uuid === zone.item.uuid).map((e) => e.id) : [];
      if (held.length) await doc.actor.deleteEmbeddedDocuments("ActiveEffect", held);
      const when = [zone.rule.when].flat();
      if (!reached(zone, doc) || !(when.includes("enter") || when.includes("path"))) continue;
      const inside = within(zone.area, doc, before), way = (jump ? [{ x: doc.x, y: doc.y }] : wayBetween(before, doc, size)).filter((at) => within(zone.area, doc, at));
      if (zone.rule.offers) { if (!inside && way.length) waiting.set(zone.caster, [...(waiting.get(zone.caster) ?? []), zone]); }
      else if (when.includes("path") && way.length && !jump) await strike(zone, doc, way.length);
      else if (when.includes("enter") && !inside && way.length && once(`zone:${zone.area.uuid}:${doc.uuid}:${turnKey()}`)) await strike(zone, doc);
    }
    // «Manually as a reaction to a creature entering the range»: one card for all that it has just entered. Not for its user's own side.
    for (const [caster, list] of waiting) if (Number(doc.disposition) !== Number(docOf(actorToken(caster))?.disposition)) await offer(caster, null, { against: doc.uuid, run: { name: list[0].rule.offers, areas: list.map((z) => z.area.uuid) }, label: t("Prop.Explode"), text: t("Prop.Enters", { name: esc(doc.name), item: esc(list[0].item.name) }) });
  });
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {})) || !turnStep(combat).forward) return;
    await sweep();
    const token = docOf(combat.combatant?.token);
    if (token?.actor) for (const zone of zonesOn(token.parent)) if (!zone.rule.offers && [zone.rule.when].flat().includes("start") && reached(zone, token) && within(zone.area, token) && once(`zone:${zone.area.uuid}:${token.uuid}:${turnKey()}`)) await strike(zone, token);
  });
  /** The creatures of an area, whoever they are; without `but` its user counts too. */
  const bodiesIn = (area, but = null) => [...(area.parent?.tokens ?? [])].filter((tk) => tk.actor && !isProp(tk) && !isCopy(tk) && tk.actor.uuid !== but?.uuid && Number(tk.actor.system?.attributes?.hp?.value) > 0 && within(area, tk));
  async function burst(zone) { for (const token of bodiesIn(zone.area)) await strike(zone, token); }
  /** Once per turn for each creature and area, whatever the way it touched it. */
  const firstTime = (area, token) => once(`zone:${area}:${docOf(token).uuid}:${turnKey()}`);
  /** A zone whose time or whose effect ended leaves the map. */
  async function sweep() {
    if (!isActiveGM()) return;
    for (const scene of game.scenes ?? []) for (const area of [...(scene.regions ?? []), ...(scene.templates ?? [])]) {
      if (!Number.isFinite(bornAt(area))) continue;
      let activity = null;
      try { activity = fromUuidSync(area.flags?.dnd5e?.activity ?? area.flags?.dnd5e?.origin ?? ""); } catch { continue; }
      const rule = flags(activity?.item).zones?.[activity?.id], caster = actorOf(activity);
      if (!rule || !caster || !over(caster, area, rule)) continue;
      if (rule.offers) await burst({ caster, item: activity.item, rule, activity: activity.item.system.activities.get(rule.roll) ?? activity, area });
      await area.delete();
    }
  }
  onHook("updateWorldTime", sweep);
  // The area is placed before the effect arrives: only an effect that was there and ends takes the area with it.
  onHook("deleteActiveEffect", async (effect) => { if (isActiveGM() && effect?.parent?.documentName === "Actor" && [...(effect.parent.items ?? [])].some((i) => Object.values(flags(i).zones ?? {}).some((r) => r.while === effect.name))) await sweep(); });

  const DOWN = ["incapacitated", "unconscious", "stunned", "paralyzed", "petrified", "dead"];
  const drop = async (actor) => { const ids = [...(actor?.effects ?? [])].filter((e) => flags(e).endsIncapacitated).map((e) => e.id); if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids); };
  onHook("createActiveEffect", async (effect) => { if (isActiveGM() && effect?.parent?.documentName === "Actor" && [...(effect.statuses ?? [])].some((s) => DOWN.includes(s))) await drop(effect.parent); });
  onHook("updateActor", async (actor, changes) => { if (isActiveGM() && Number(foundry.utils.getProperty(changes ?? {}, "system.attributes.hp.value")) <= 0) await drop(actor); });

  /* ---- creatures in the air ---- */
  const airborne = (actor) => Number(docOf(actorToken(actor))?.elevation) > 0;
  const grounded = (item, activityId) => (flags(item).groundOnly ?? []).includes?.(activityId);
  Hooks.on("dnd5e.preCalculateDamage", quiet("ground only", (actor, damages, options) => {
    const source = damageSource(options), activity = options?.originatingMessage?.getAssociatedActivity?.() ?? (() => { try { return fromUuidSync(options?.midi?.activityUuid ?? ""); } catch { return null; } })();
    if (!source.item || !grounded(source.item, activity?.id) || !airborne(actor) || !Array.isArray(damages)) return;
    for (const x of damages) x.value = 0;
  }));
  Hooks.on("preCreateActiveEffect", quiet("ground only", (effect) => {
    const actor = effect?.parent, item = actor?.documentName === "Actor" ? originItem(effect) : null, list = flags(item).groundOnly;
    if (!list?.length || !airborne(actor)) return;
    if (list.some((id) => [...(item.system?.activities?.get?.(id)?.effects ?? [])].some((x) => item.effects.get(x._id)?.name === effect.name))) return false;
  }));
  onHook("updateToken", async (doc, changes) => {
    if (!isActiveGM() || !("elevation" in (changes ?? {})) || Number(doc.elevation) > 0) return;
    const ids = [...(doc.actor?.effects ?? [])].filter((e) => flags(e).endsOnLanding).map((e) => e.id);
    if (ids.length) await doc.actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });
  onHook("updateCombat", async (combat, changes) => {
    if (!isActiveGM() || !combat?.started || !("turn" in (changes ?? {}) || "round" in (changes ?? {}))) return;
    const step = turnStep(combat), token = docOf(step.before?.token), rate = token?.actor && Math.max(0, ...[...token.actor.effects].filter((e) => liveWard(e)).map((e) => Number(flags(e).slowFall) || 0));
    if (rate > 0 && Number(token.elevation) > 0) await token.update({ elevation: Math.max(0, Number(token.elevation) - rate / feetPerUnit(token.parent)) });
  });

  /* ---- objects and structures ---- */
  const objectRule = (activity) => { const rule = activity?.id && flags(activity.item).objects?.[activity.id]; return rule === "maxOutput" ? (maximumOutput(activity) ? "max" : null) : ["max", "double"].includes(rule) ? rule : null; };
  /** «Your unarmed strikes or melee weapon attacks», with what a feature adds to them. A thrown weapon is a ranged attack. */
  const isStrike = (activity, item, rolls) => ["attack", "damage"].includes(activity.type) && !rolls.some((roll) => /^thrown/.test(roll?.options?.attackMode ?? "")) &&
    (activity.item?.id === item.id || activity.attack?.type?.classification === "unarmed" || (activity.item?.type === "weapon" && (activity.attack?.type?.value ? activity.attack.type.value === "melee" : !/R$/.test(String(activity.item.system?.type?.value ?? "")))));
  /** What objects take from a use: its own rule, and the one of a feature of its user. */
  function objectRules(activity, rolls = []) {
    const own = objectRule(activity), out = new Set(own ? [own] : []);
    for (const item of activity ? actorOf(activity)?.items ?? [] : []) {
      const by = flags(item).objectsBy, rule = by && (isStrike(activity, item, rolls) ? by.strikes : flags(activity.item).technique || activity.item?.type === "spell" ? by.techniques : null);
      if (rule) out.add(rule);
    }
    return { own, max: out.has("max"), double: out.has("double") };
  }
  const worth = (rolls, { max, double }) => rolls.reduce((n, roll) => n + (double ? 2 : 1) * (max ? highest(roll) : Number(roll.total) || 0), 0);
  const isObject = (actor) => actor?.type === "vehicle" || isProp(docOf(actor?.token));
  Hooks.on("dnd5e.rollDamageV2", quiet("objects", (rolls, data) => {
    const activity = data?.subject, actor = actorOf(activity), list = [rolls].flat().filter(Boolean);
    if (!activity || activity.type === "heal" || !list.length || !actor?.isOwner) return;
    const rule = objectRules(activity, list);
    // What a feature does to objects is only said when nothing is targeted: a thing of the map takes it by itself, and a creature does not.
    if (!(rule.max || rule.double) || (!rule.own && game.user?.targets?.size)) return;
    chat(actor, `<p><i class="fas fa-cube" inert></i> ${t(rule.max && rule.double ? "Zone.ObjectsBoth" : rule.double ? "Zone.ObjectsDouble" : "Zone.ObjectsMax", { name: esc(activity.item.name), n: worth(list, rule) })}</p>`).catch((err) => reportError("objects", err));
  }));
  Hooks.on("dnd5e.preCalculateDamage", quiet("objects", (actor, damages, options) => {
    if (!isObject(actor) || !Array.isArray(damages)) return;
    const card = options?.originatingMessage, rule = objectRules(card?.getAssociatedActivity?.(), [...(card?.rolls ?? [])]);
    if (!rule.max && !rule.double) return;
    // Midi-QOL keeps every roll of the use on one card, the attack and the saves too: a part of the damage is the roll with its type and its total.
    const rolls = [...(card?.rolls ?? [])].filter((roll) => { const type = roll?.options?.type; return type === undefined ? !options.midi : type in (CONFIG.DND5E?.damageTypes ?? {}); });
    damages.forEach((x, i) => {
      if (!(Number(x.value) > 0)) return;
      const same = (roll) => roll && (roll.options?.type ?? x.type) === x.type, is = (share) => rolls.findIndex((roll) => same(roll) && Math.floor(Number(roll.total) * share) === Math.floor(Number(x.value)));
      // Midi-QOL may have taken the half of a save already.
      const whole = same(rolls[i]) && !options.midi ? i : is(1), at = whole >= 0 ? whole : is(0.5), share = whole >= 0 ? 1 : 0.5;
      x.value = (rule.double ? 2 : 1) * (at < 0 ? Number(x.value) : share * (rule.max ? highest(rolls[at]) : Number(rolls[at].total) || 0));
      if (at >= 0) rolls[at] = null;
    });
  }));

  /** What the last line of an activity went through: creatures besides its user, and walls. Null without a line on the map. */
  function crossed(activity) {
    const scene = canvas?.scene, area = areasOf(scene, new Set([activity?.uuid])).at(-1), line = area && lineOf(area.toObject?.() ?? area, ftToPx(scene, 1)), user = actorOf(activity);
    if (!line) return null;
    const creatures = [...scene.tokens].filter((tk) => tk.actor && !isCopy(tk) && tk.actor.uuid !== user?.uuid && within(area, tk)).length, hit = CONFIG?.Canvas?.polygonBackends?.move?.testCollision?.({ x: line.x, y: line.y }, { x: line.x + line.dx * line.length, y: line.y + line.dy * line.length }, { type: "move", mode: "all" });
    return { creatures, walls: Array.isArray(hit) ? hit.length : 0 };
  }

  /* ---- what holds only near its user ---- */
  /** flags.jjk5e.leash = { [effect name]: feet } on an item: that effect ends when its bearer is farther than that from the user. */
  onHook("updateToken", async (doc, changes) => {
    if (!isActiveGM() || !("x" in (changes ?? {}) || "y" in (changes ?? {})) || !doc.actor) return;
    for (const token of doc.parent?.tokens ?? []) {
      const ids = [...(token.actor?.effects ?? [])].filter((e) => { const item = originItem(e), feet = Number(flags(item).leash?.[e.name]), home = feet > 0 && docOf(actorToken(item.actor)); return home && home.parent?.id === token.parent?.id && (home.id === doc.id || token.id === doc.id) && feetBetween(home, token) > feet; }).map((e) => e.id);
      if (ids.length) await token.actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    }
  });

  return { zonesOn, strike, sweep, within, crossed, bodiesIn, firstTime };
}
