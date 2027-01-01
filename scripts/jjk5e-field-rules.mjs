/**
 * JJK5e — areas that change the attacks and the saves made in them (3.69): Gravity System. The area itself, how long it stays and who leaves it
 * belong to jjk5e-zones.mjs; jjk5e.js calls connectFieldRules once.
 *
 * On a rule of flags.jjk5e.zones:
 *   ranged 2                                  a ranged attack made inside, or whose projectile enters, fails when its total is under so many times the
 *                                             cursed energy DC of whoever made the area
 *   spares { saves: ["dex", "con"], except }  the damage of an activity with one of those saves is lower for whoever is inside, except those types.
 *                                             The manual says «your damage die»: the world setting rulingGravity says which ("gm" | "dice" | "die")
 * On a damage card, flags.jjk5e.spared = [{ n, inside: [actor uuids] }]: what was rolled for each area. With Midi-QOL it stays with the workflow.
 */
import { insideArea } from "./jjk5e-places.mjs";
import { rowAt } from "./jjk5e-gravity.mjs";
import { cardTarget, isProp } from "./jjk5e-base.mjs";

/** Whether the way from one point to another goes through an area. `step`: how far apart the points that are looked at. Pure. */
export function wayThrough(area, from, to, step, pxPerFoot = 1, square = 5 * pxPerFoot) {
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / Math.max(1, step)));
  return Array.from({ length: n + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n })).some((p) => insideArea(area, p, pxPerFoot, square));
}
/** Takes up to `n` from the damage of a list, except some types. Changes the values, and returns how much it took. Pure otherwise. */
export function spareDamage(damages, n, except = []) {
  let left = Math.max(0, Number(n) || 0);
  for (const x of damages) {
    if (!(left > 0) || !(Number(x.value) > 0) || except.includes(x.type) || ["healing", "temphp", "maximum"].includes(x.type)) continue;
    const cut = Math.min(left, Number(x.value));
    x.value = Number(x.value) - cut;
    left -= cut;
  }
  return Math.max(0, Number(n) || 0) - left;
}
/** The dice of the reduction: all of them, one, or none while nobody has decided. Pure. */
export const spareDice = (row, how) => (how === "dice" ? row || null : how === "die" ? String(row ?? "").match(/d\d+/)?.[0]?.replace(/^/, "1") ?? null : null);

export function connectFieldRules(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, reportError, isActiveGM, setting, midiActive, zones, actorToken, tokenCenter, ftToPx, ceDC, levelOf, surelyHits } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token, actorOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const list = (set) => [...(set?.documents ?? set ?? [])].map(docOf).filter((tk) => tk?.actor);
  const fields = (scene, key) => (scene ? zones().zonesOn(scene).filter((z) => z.rule[key]) : []);

  /* ---- ranged attacks ---- */
  const isShot = (activity, roll) => activity?.type === "attack" && (/^thrown/.test(roll?.options?.attackMode ?? "") || (activity.attack?.type?.value || (/R$/.test(String(activity.item?.system?.type?.value ?? "")) ? "ranged" : "melee")) === "ranged");
  /** The area that stops a shot, with what it needed; null when it goes through. */
  function stops(activity, token, roll, total = Number(roll?.total)) {
    const me = docOf(actorToken(actorOf(activity))), scene = me?.parent;
    if (!me || !token || token.parent?.id !== scene?.id || !Number.isFinite(total) || !isShot(activity, roll) || surelyHits(actorOf(activity), activity, token)) return null;
    for (const zone of fields(scene, "ranged")) {
      const need = zone.rule.ranged * ceDC(zone.caster), px = ftToPx(scene, 1), size = Number(scene.grid?.size) || 100;
      if (total < need && ([me, token].some((tk) => zones().within(zone.area, tk)) || wayThrough(zone.area.toObject?.() ?? zone.area, tokenCenter(me), tokenCenter(token), size / 4, px, size))) return { item: zone.item, need, total };
    }
    return null;
  }
  const tell = (activity, rows) => (rows.length ? chat(actorOf(activity), `<p><i class="fas fa-arrow-down-long" inert></i> ${t("Field.Falls", { item: esc(rows[0].why.item.name), names: esc(rows.map((r) => r.token.name).join(", ")), total: rows[0].why.total, need: rows[0].why.need })}</p>`) : null);
  Hooks.on("midi-qol.hitsChecked", async (workflow) => {
    try {
      const activity = workflow?.activity, roll = workflow?.attackRoll, rows = list(workflow?.hitTargets).concat(list(workflow?.hitTargetsEC)).map((token) => ({ token, why: stops(activity, token, roll, Number(workflow.attackTotal ?? roll?.total)) })).filter((r) => r.why);
      for (const key of ["hitTargets", "hitTargetsEC"]) if (typeof workflow?.[key]?.delete === "function") for (const tk of [...(workflow[key].documents ?? workflow[key])]) if (rows.some((r) => r.token.uuid === docOf(tk).uuid)) workflow[key].delete(tk);
      await tell(activity, rows);
    } catch (err) { reportError("field shot", err); }
  });
  onHook("dnd5e.rollAttackV2", async (rolls, data) => {
    const activity = data?.subject, [roll] = [rolls].flat();
    if (!midiActive() && actorOf(activity)?.isOwner) await tell(activity, list(game.user?.targets).map((token) => ({ token, why: stops(activity, token, roll) })).filter((r) => r.why));
  });

  /* ---- the damage of a Dexterity or Constitution save ---- */
  const ROLLED = new Map();
  let warned = false;
  /** One roll for each area that holds any of these tokens: [{ n, except, inside }]. */
  async function measure(scene, abilities, tokens) {
    const out = [];
    for (const zone of fields(scene, "spares")) {
      const rule = zone.rule.spares;
      if (!abilities.length || !abilities.every((a) => rule.saves.includes(a)) || !tokens.some((tk) => zones().within(zone.area, tk))) continue;
      const how = setting("rulingGravity"), dice = spareDice(rowAt(Object.values(flags(zone.item).dmgScale ?? {})[0], levelOf(zone.caster)), how);
      if (!dice) {
        // Once in each session: the table does not have to remember that it is the one that decides.
        if (how === "gm" && !warned) { warned = true; await chat(zone.caster, `<p>${t("Field.Undecided", { item: esc(zone.item.name) })}</p>`, { whisper: [...(game.users ?? [])].filter((u) => u.isGM).map((u) => u.id) }); }
        continue;
      }
      const roll = await new Roll(dice).evaluate(), inside = [...scene.tokens].filter((tk) => tk.actor && !isProp(tk) && zones().within(zone.area, tk)).map((tk) => tk.actor.uuid);
      await chat(zone.caster, `<p>${t("Field.Spares", { item: esc(zone.item.name), n: roll.total })}</p>`, { rolls: [roll] });
      out.push({ n: roll.total, except: rule.except ?? [], inside });
    }
    return out;
  }
  const saveOf = (activity) => (activity?.type === "save" && activity.damage?.parts?.length ? [...(activity.save?.ability ?? [])] : []);
  Hooks.on("midi-qol.postCheckSaves", async (workflow) => {
    try {
      const tokens = list(workflow?.targets), key = workflow?.itemCardUuid, found = key && saveOf(workflow.activity).length && tokens.length ? await measure(tokens[0].parent, saveOf(workflow.activity), tokens) : [];
      if (!found.length) return;
      ROLLED.set(key, found);
      if (ROLLED.size > 50) ROLLED.delete(ROLLED.keys().next().value);
    } catch (err) { reportError("field save", err); }
  });
  // Without Midi-QOL the active GM rolls it when the damage card appears, and the card keeps it for whoever applies the damage.
  onHook("createChatMessage", async (message) => {
    if (!isActiveGM() || midiActive() || message?.type !== "damage" || flags(message).spared) return;
    const activity = message.getAssociatedActivity?.(), abilities = saveOf(activity), scene = abilities.length ? docOf(actorToken(actorOf(activity)))?.parent : null;
    if (!scene) return;
    const aimed = new Set([...(message.system?.targets ?? [])].map(cardTarget).filter(Boolean)), all = [...scene.tokens].filter((tk) => tk.actor && !isProp(tk)), found = await measure(scene, abilities, aimed.size ? all.filter((tk) => aimed.has(tk.actor.uuid) || aimed.has(tk.uuid)) : all.filter((tk) => tk.actor.uuid !== actorOf(activity)?.uuid));
    if (found.length) await message.setFlag(ID, "spared", found);
  });
  /** Midi-QOL calculates each part of a hit on its own: what one part leaves is for the next. */
  const LEFT = new Map();
  Hooks.on("dnd5e.calculateDamage", quiet("field save", (actor, damages, options) => {
    if (!Array.isArray(damages) || options?.only === "healing") return;
    const card = options?.originatingMessage, rows = (flags(card).spared ?? ROLLED.get(card?.uuid ?? options?.midi?.itemCardUuid) ?? []).filter((r) => r.inside.includes(actor.uuid));
    if (!rows.length) return;
    const key = `${card?.uuid}|${actor.uuid}`, left = LEFT.get(key) ?? rows.map((r) => r.n), cut = rows.map((r, i) => spareDamage(damages, left[i], r.except));
    if (!LEFT.has(key)) queueMicrotask(() => LEFT.delete(key));
    LEFT.set(key, left.map((n, i) => n - cut[i]));
    if (Number.isFinite(damages.amount)) damages.amount = Math.trunc(damages.amount - cut.reduce((a, b) => a + b, 0));
  }));

  return {
    stops,
    /** For the saves that an area of the module asks for by itself. Changes the values of that damage. */
    spare: async (token, ability, damages) => { for (const r of await measure(token.parent, [ability], [token])) spareDamage(damages, r.n, r.except); }
  };
}
