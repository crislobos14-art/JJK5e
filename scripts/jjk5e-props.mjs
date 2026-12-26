/**
 * JJK5e — things on the map with their own armor class and hit points, and what each technique does with them (3.59): the Regalia
 * that hovers, the cubes of Aether, the wall of flesh, structures of ink, the way out of a painting, the rope that holds
 * somebody and the projectiles that stay in the air. Also the orbs of Supernova, which are areas and not things. jjk5e.js calls connectProps once.
 *
 * A thing is an unlinked token of one NPC for each kind, with flags.jjk5e.prop = { kind, owner, item, until?, area?, target?, small?, fallen? }.
 * It has no turn, no cursed energy and no reactions, and it is never a creature for the module. At 0 hit points it breaks.
 *
 * On an item, flags.jjk5e:
 *   hover    { start, strike?, line?, effect, of? }        the Regalia; `of`: the feature whose effect that activity gives
 *   aether   { cube, move, split, jump, push, small }      the cubes: `push` is their save and `small` the damage of half a cube
 *   orbs     { condense, burst }                           orbs that wait, and what each one does when it explodes
 *   humans   { wall, moveWall, weapon, spikes, imprint, reaches: [activityIds] }   what transfigured humans are spent on
 *   painting { exit, structure }                           Impasto Canvas
 *   rope     { bind, release, ac, hp, every }              its hit points come back one for each `every` seconds
 * On an effect: imprinted (uuid of whoever left the energy in that soul).
 */
import { askInk, inkCard, inkGroup, inkStepper, inkPick } from "./jjk5e-ink-forms.mjs";
import { isProp } from "./jjk5e-base.mjs";
import { lineOf } from "./jjk5e-space-light.mjs";

/** Armor class and hit points of each kind of thing. `x`: { mod, prof, dc, pool, cr, hp }. Pure. */
export const PROP_STATS = {
  regalia: (x) => ({ ac: 12 + x.mod + x.prof, hp: x.pool }),
  aether: () => ({ ac: 1, hp: 100 }),
  wall: (x) => ({ ac: x.dc, hp: Math.max(1, Math.floor(5 * x.cr)) }),
  structure: (x) => ({ ac: x.dc, hp: 5 * x.prof }),
  rope: (x) => ({ ac: 20, hp: x.hp ?? 20 }),
  projectile: (x) => ({ ac: x.dc, hp: 1 }),
  exit: () => ({ ac: 10, hp: 1 })
};
/** A thing that nobody can hurt. */
const UNHURT = new Set(["exit"]);
/** The bonus of a Human Weapon: +1 for each 5 of challenge rating, up to +4. Pure. */
export const humanWeaponBonus = (cr) => Math.max(0, Math.min(4, Math.floor((Number(cr) || 0) / 5)));
/** The hit points of something that heals `1` every so many seconds; nothing comes back at 0. Pure. */
export const mended = (hp, max, since, now, every) => (hp > 0 ? Math.min(max, hp + Math.max(0, Math.floor((now - since) / every))) : 0);
/** A point that many pixels from `from` towards `to`, never past it. Pure. */
export function towards(from, to, most) {
  const far = Math.hypot(to.x - from.x, to.y - from.y), k = far > 0 ? Math.min(1, most / far) : 0;
  return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, arrived: far <= most };
}
/** The middle of an area on the map: a Region or a template. Pure. */
export function areaCentre(area, pxPerFoot = 20) {
  const s = area?.shapes ? [...area.shapes][0] : area;
  if (!s) return null;
  if (s.type === "polygon") { const p = s.points ?? [], n = p.length / 2; return n ? { x: p.filter((_v, i) => !(i % 2)).reduce((a, b) => a + b, 0) / n, y: p.filter((_v, i) => i % 2).reduce((a, b) => a + b, 0) / n } : null; }
  const a = ((Number(s.rotation ?? 0)) * Math.PI) / 180;
  if (s.type === "rectangle") { const w = Number(s.width) / 2, h = Number(s.height) / 2; return { x: s.x + w * Math.cos(a) - h * Math.sin(a), y: s.y + w * Math.sin(a) + h * Math.cos(a) }; }
  if (s.t === "rect") { const far = (Number(s.distance) || 0) * pxPerFoot / 2, d = ((Number(s.direction) || 0) * Math.PI) / 180; return { x: s.x + far * Math.cos(d), y: s.y + far * Math.sin(d) }; }
  return { x: Number(s.x), y: Number(s.y) };
}

export function connectProps(d) {
  const { MODULE_ID: ID, ICONS, t, esc, chat, onHook, reportError, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS, fxData, liveWard, ceMod, ceDC, actorToken, tokenCenter, squareFeet, ftToPx, feetBetween, docClass, updateActivity, places, zones, offer, runners, sourceActivity, originItem, stamp } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, actorOf = (activity) => activity?.actor ?? activity?.item?.actor, docOf = (token) => token?.document ?? token;
  const get = (uuid) => { try { return uuid ? fromUuidSync(uuid) : null; } catch { return null; } };
  const quiet = (label, fn) => (...args) => { try { return fn(...args); } catch (err) { reportError(label, err); } };
  const refuse = (key, data) => { ui.notifications.warn(t(key, data)); return false; };
  const now = () => Number(game.time?.worldTime) || 0, marks = () => [...(game.user?.targets ?? [])].map(docOf).filter((tk) => tk?.actor);
  const owned = (activity) => actorOf(activity)?.items?.get?.(activity?.item?.id) ?? null, mineOf = (activity) => (actorOf(activity)?.isOwner ? owned(activity) : null);
  const propOf = (token) => flags(docOf(token)).prop ?? null, prof = (actor) => Number(actor?.system?.attributes?.prof) || 2;
  const home = (actor) => docOf(actorToken(actor));
  const poolItem = (actor) => [...(actor?.items ?? [])].find((i) => flags(i).damageReaction?.pool) ?? null;
  /** Five times the level (Divine Protection), also for a sheet that does not have that feature. */
  const poolLeft = (actor) => { const item = poolItem(actor), u = item?.system?.uses; if (!item) return 5 * (Number(actor?.system?.details?.level) || 1); return Math.max(0, (Number(u?.max) || 0) - (Number(u?.spent) || 0)); };
  /** The things of somebody on a scene, the ones of one kind if it is given. */
  const propsOf = (actor, kind, scene = home(actor)?.parent ?? canvas?.scene) => [...(scene?.tokens ?? [])].filter((tk) => { const p = propOf(tk); return p && p.owner === actor?.uuid && (!kind || p.kind === kind); });
  const picked = (form, name) => [...form.querySelectorAll(`input[name="${name}"]`)].filter((x) => x.checked).map((x) => x.value);
  const num = (form, name) => Number(form.querySelector(`input[name="${name}"]`)?.value) || 0;
  const step = (name, label, more) => inkStepper({ name, label, less: t("Ink.Less", { name: label }), more: t("Ink.More", { name: label }), ...more });
  /** Uses the same activity again with an answer. */
  const again = (activity, usage, extra) => { const { workflow: _old, ...rest } = usage ?? {}; return owned(activity)?.system?.activities?.get?.(activity.id)?.use({ ...rest, ...extra }, { configure: false }, {}); };

  /* ---- what the active GM does: only for the owner of the feature, and with the numbers of the manual ---- */
  const BASES = new Map(), FOLDER = "JJK: Objects";
  const folderOf = async () => [...(game.folders ?? [])].find((f) => f.type === "Actor" && f.name === FOLDER) ?? (typeof docClass("Folder")?.create === "function" ? docClass("Folder").create({ name: FOLDER, type: "Actor" }) : null);
  /** The NPC behind every thing of a kind: made once for the world, and kept. */
  async function baseOf(kind) {
    const old = [...(game.actors ?? [])].find((a) => flags(a).propBase === kind);
    if (old) return old;
    if (!BASES.has(kind)) BASES.set(kind, folderOf().then((folder) => docClass("Actor").create({ folder: folder?.id ?? null, name: t(`Prop.${kind}`), type: "npc", img: `${ICONS}/${IMAGES[kind]}`, ownership: { default: 0 },
      system: { attributes: { hp: { value: 1, max: 1 }, ac: { calc: "flat", flat: 10 } }, details: { type: { value: "custom", custom: t("Prop.Object") } } },
      prototypeToken: { name: t(`Prop.${kind}`), actorLink: false, disposition: 0, displayName: 30, displayBars: 30, bar1: { attribute: "attributes.hp" }, sight: { enabled: false }, texture: { src: `${ICONS}/${IMAGES[kind]}` } },
      flags: { [ID]: { propBase: kind } } })).finally(() => BASES.delete(kind)));
    return BASES.get(kind);
  }
  const IMAGES = { regalia: "tokens/thing-regalia.svg", aether: "tokens/thing-aether.svg", wall: "tokens/thing-wall.svg", structure: "tokens/thing-structure.svg", rope: "items/cursed-rope.svg", projectile: "tokens/thing-projectile.svg", exit: "tokens/thing-exit.svg" };
  const RULES = { regalia: "hover", aether: "aether", wall: "humans", structure: "painting", exit: "painting", rope: "rope", projectile: "floats" };
  async function make({ actor, item, kind, scene, x, y, w = 1, h = 1, name, data = {}, stats = {} }) {
    const { ac, hp } = PROP_STATS[kind]({ mod: ceMod(actor), prof: prof(actor), dc: ceDC(actor), pool: poolLeft(actor), cr: Number(data.cr) || 0, ...stats });
    if (!(hp > 0)) return null;
    const base = await baseOf(kind), side = home(actor);
    if (!base || !scene) return null;
    const doc = await base.getTokenDocument({ name: name ?? t(`Prop.${kind}`), actorLink: false, x, y, width: w, height: h, elevation: Number(side?.elevation) || 0, disposition: 0, ...(side?.levels?.size ? { levels: [...side.levels] } : {}), flags: { [ID]: { prop: { kind, owner: actor.uuid, item: item.uuid, ...data } } },
      delta: { system: { attributes: { hp: { value: hp, max: hp, temp: 0, tempmax: 0 }, ac: { calc: "flat", flat: ac } } } } }, { parent: scene });
    const { _id, ...raw } = doc.toObject(), [token] = await scene.createEmbeddedDocuments("Token", [raw], { dnd5e: { autoRollNPCHP: "no" } });
    return token ?? null;
  }
  GM_EXTRA.propPlace = async ({ actorUuid, itemId, kind, sceneId, x, y, w = 1, h = 1, data = {}, name }) => {
    const actor = await fromUuid(actorUuid).catch(() => null), item = actor?.items?.get(itemId), scene = game.scenes?.get?.(sceneId);
    if (!isActiveGM() || !RULES[kind] || !flags(item)[RULES[kind]] || !scene || ![x, y].every(Number.isFinite) || !(w > 0 && w <= 12 && h > 0 && h <= 12)) return false;
    // One at a time: the new one takes the place of the old one.
    if (["regalia", "wall", "exit"].includes(kind)) await drop(propsOf(actor, kind, scene));
    const { cr, until } = data;
    const token = await make({ actor, item, kind, scene, x, y, w, h, name, data: { ...(Number.isFinite(cr) ? { cr } : {}), ...(Number.isFinite(until) ? { until } : {}) } });
    return token ? { uuid: token.uuid } : false;
  };
  const drop = async (tokens) => { const rows = [...tokens].filter((tk) => tk?.parent?.tokens?.get?.(tk.id)); for (const scene of new Set(rows.map((tk) => tk.parent))) await scene.deleteEmbeddedDocuments("Token", rows.filter((tk) => tk.parent === scene).map((tk) => tk.id)); };
  const mine = (actorUuid, tokenUuid, kinds) => { const token = get(tokenUuid), p = propOf(token); return isActiveGM() && p && p.owner === actorUuid && (!kinds || kinds.includes(p.kind)) ? token : null; };
  GM_EXTRA.propMove = async ({ actorUuid, tokenUuid, x, y }) => {
    const token = mine(actorUuid, tokenUuid);
    if (!token || ![x, y].every(Number.isFinite)) return false;
    const by = { x: x - token.x, y: y - token.y }, area = get(propOf(token).area);
    await token.update({ x, y });
    if (area) await area.update(area.shapes ? { shapes: [...area.shapes].map((s) => shifted(s.toObject?.() ?? { ...s }, by)) } : { x: area.x + by.x, y: area.y + by.y });
    return true;
  };
  const shifted = (s, by) => ({ ...s, ...(Number.isFinite(s.x) ? { x: s.x + by.x, y: s.y + by.y } : {}), ...(s.points ? { points: s.points.map((v, i) => v + (i % 2 ? by.y : by.x)) } : {}) });
  GM_EXTRA.propDrop = async ({ actorUuid, tokenUuid }) => { const token = mine(actorUuid, tokenUuid); if (!token) return false; await drop([token]); return true; };
  for (const name of ["propPlace", "propMove", "propDrop", "aetherSplit", "aetherPushed", "aetherJump", "orbsGone", "humanWeapon"]) TECH_ACTIONS.add(name);

  /* ---- hit points: at 0 it breaks, and it is never a creature that falls ---- */
  const BREAKING = new Set(), hpPath = "system.attributes.hp.value";
  const thing = (actor) => { const token = docOf(actor?.token); return isProp(token) ? token : null; };
  Hooks.on("preUpdateActor", quiet("things", (actor, changes) => {
    const token = thing(actor), next = token && (changes?.[hpPath] ?? foundry.utils.getProperty(changes ?? {}, hpPath));
    if (!token || next === undefined || Number(next) > 0) return undefined;
    broken(token).catch((err) => reportError("things", err));
    return false;
  }));
  Hooks.on("dnd5e.preCalculateDamage", quiet("things", (actor, damages) => {
    const token = thing(actor), p = propOf(token);
    if (!p || !Array.isArray(damages)) return;
    // «In your domain it has immunity to all damage»: the Regalia inside the domain of its owner.
    if (UNHURT.has(p.kind) || p.kind === "regalia" && d.insideOwnDomain(get(p.owner))?.some((tk) => tk.id === token.id)) for (const x of damages) x.value = 0;
  }));
  async function broken(token) {
    if (!game.user?.isGM || BREAKING.has(token.uuid)) return;
    BREAKING.add(token.uuid);
    try {
      const p = propOf(token), owner = get(p.owner), area = get(p.area);
      // The active GM takes the area away with it; another GM that applies the blow only breaks the thing.
      await drop([token]);
      if (area && get(area.uuid) && !isActiveGM()) await area.delete();
      if (p.kind === "projectile") await d.projectileSpent(get(p.item));
      if (p.kind === "rope") await ropeBroken(get(p.item));
      if (p.kind === "regalia" && owner) {
        const pool = poolItem(owner), gone = [...owner.effects].filter((e) => isHover(e) || e.name === "Regalia").map((e) => e.id);
        if (pool) await pool.update({ "system.uses.spent": Number(pool.system.uses.max) || 0 });
        if (gone.length) await owner.deleteEmbeddedDocuments("ActiveEffect", gone);
      }
      if (owner) await chat(owner, `<p><i class="fas fa-burst" inert></i> ${t("Prop.Broken", { name: esc(token.name) })}</p>`);
    } finally { BREAKING.delete(token.uuid); }
  }
  // The Regalia's hit points while it hovers are its pool: both are the same number.
  onHook("updateActor", async (actor, changes) => {
    const token = isActiveGM() && foundry.utils.hasProperty(changes ?? {}, hpPath) ? thing(actor) : null, p = propOf(token);
    // Another module may write the hit points without asking first.
    if (p && !(Number(actor.system.attributes.hp.value) > 0)) return broken(token);
    if (p?.kind === "regalia") { const pool = poolItem(get(p.owner)); if (pool) await pool.update({ "system.uses.spent": Math.max(0, (Number(pool.system.uses.max) || 0) - (Number(actor.system.attributes.hp.value) || 0)) }); }
    if (p?.kind === "rope") await get(p.item)?.update({ [`flags.${ID}.ropeHP`]: { hp: Number(actor.system.attributes.hp.value) || 0, at: now() } });
  });
  // An object has no conditions and no blessings: only creatures do.
  Hooks.on("preCreateActiveEffect", (effect) => (effect?.parent?.documentName === "Actor" && thing(effect.parent) ? false : undefined));
  /** What has a time ends with it. */
  async function sweep() {
    if (!isActiveGM()) return;
    for (const scene of game.scenes ?? []) for (const token of [...scene.tokens].filter((tk) => { const p = propOf(tk); return p && Number.isFinite(p.until) && now() >= p.until; })) {
      const p = propOf(token);
      await drop([token]);
      if (p.kind === "projectile") { await d.projectileSpent(get(p.item)); const owner = get(p.owner); if (owner) await chat(owner, `<p>${t("Prop.Falls", { name: esc(token.name) })}</p>`); }
    }
  }
  onHook("updateWorldTime", sweep);
  // An area that leaves the map takes its thing with it.
  for (const kind of ["Region", "MeasuredTemplate"]) onHook(`delete${kind}`, async (area) => { if (isActiveGM()) await drop([...(area.parent?.tokens ?? [])].filter((tk) => propOf(tk)?.area === area.uuid)); });

  // And the other way round: a cube that the GM takes from the map hurts nobody any more.
  onHook("deleteToken", async (token) => { const area = isActiveGM() ? get(propOf(token)?.area) : null; if (area) await area.delete(); });

  /** Where a thing of that size goes, as near of a token as `feet`. */
  async function spot(from, { w = 1, h = 1, feet, name, label, test, taken = false }) {
    const scene = from.parent, foot = squareFeet(scene), side = Math.max(Number(from.width) || 1, Number(from.height) || 1), size = Number(scene.grid?.size) || 100, at = tokenCenter(from);
    return places().pick({ parent: scene, id: null, name, x: at.x - w * size / 2, y: at.y - h * size / 2, width: w, height: h, elevation: from.elevation }, { feet: feet + ((Math.max(w, h) + side) / 2 - 1) * foot, label, title: name, test, taken });
  }
  /** The first free square around a token: for what is already paid and has to be somewhere. */
  function beside(token) {
    const at = tokenCenter(token), size = Number(token.parent.grid?.size) || 100, w = (Number(token.width) || 1) * size, h = (Number(token.height) || 1) * size, ghost = { parent: token.parent, id: null, name: "", x: at.x - size / 2, y: at.y - size / 2, width: 1, height: 1, elevation: token.elevation };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const to = places().landing(ghost, { x: at.x + dx * (w + size) / 2, y: at.y + dy * (h + size) / 2 }); if (!places().problem(ghost, to)) return to; }
    return { x: token.x, y: token.y };
  }
  async function put(activity, kind, options = {}) {
    const actor = actorOf(activity), token = home(actor), name = t(`Prop.${kind}`);
    if (!token?.parent) { refuse("Prop.NoToken"); return null; }
    const to = await spot(token, { feet: 5, name, label: t("Prop.Where", { name }), ...options }) ?? (options.always ? beside(token) : null);
    if (!to) return null;
    return viaTech("propPlace", { actorUuid: actor.uuid, itemId: options.item ?? activity.item.id, kind, sceneId: token.parent.id, x: to.x, y: to.y, w: options.w ?? 1, h: options.h ?? 1, data: options.data ?? {} });
  }
  /** Moves one of its user's things; false when nobody chose a place. */
  async function shift(activity, token, options) {
    const to = await places().pick(token, { label: t("Prop.Move", { name: token.name, feet: options.feet }), title: activity.item.name, ...options });
    return to && await viaTech("propMove", { actorUuid: actorOf(activity).uuid, tokenUuid: token.uuid, x: to.x, y: to.y }) ? to : null;
  }
  const oneOf = async (activity, tokens, title) => (tokens.length < 2 ? tokens[0] ?? null : get(await askInk({ title: activity.item.name, action: t("Common.OK"), cancel: t("Common.Cancel"),
    content: inkGroup(title, tokens.map((tk, i) => inkCard({ type: "radio", name: "prop", value: tk.uuid, label: `${tk.name} ${i + 1}`, note: t("Prop.Stats", { hp: Number(tk.actor?.system?.attributes?.hp?.value) || 0, feet: Math.round(feetBetween(home(actorOf(activity)), tk)) }), checked: !i })).join("")), read: (form) => picked(form, "prop")[0] ?? null })));

  /* ---- Soul Bound Treasure ---- */
  const hoverRule = (activity) => (activity?.id ? flags(activity.item).hover ?? null : null);
  const isHover = (effect) => [...(effect?.parent?.items ?? [])].some((i) => flags(i).hover?.effect === effect.name);
  const hoverItem = (actor) => [...(actor?.items ?? [])].find((i) => flags(i).hover?.strike) ?? null;
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rule = hoverRule(activity), actor = actorOf(activity), item = rule && mineOf(activity);
    if (!item) return undefined;
    if (activity.id === rule.start) return poolLeft(actor) > 0 ? undefined : refuse("Prop.NoPool");
    if (activity.id !== rule.strike && activity.id !== rule.line) return undefined;
    const tokens = propsOf(actor, "regalia").filter((tk) => !propOf(tk).fallen);
    // Without its token on the map the table says where it is, as before.
    if (!tokens.length) return undefined;
    if (d.insideOwnDomain(actor) && game.combat?.started && flags(actor).regaliaFree !== stamp()) { updateActivity(actor, activity, { "activation.type": "special", "activation.override": true }); usage.jjkRegaliaFree = true; }
    if (activity.id === rule.line) return undefined;
    updateActivity(actor, activity, { "range.units": "any", "range.value": null, "range.long": null, "range.override": true });
    if (usage?.jjkRegalia || usage?.consume?.action === false) return undefined;
    const target = marks()[0];
    if (!target) return refuse("Prop.NoTarget");
    const half = (tk) => (Math.max(Number(tk.width) || 1, Number(tk.height) || 1) * (Number(tk.parent.grid?.size) || 100)) / 2, there = tokenCenter(target), limit = half(target) + half(tokens[0]) + 1;
    const near = (c) => Math.max(Math.abs(c.x - there.x), Math.abs(c.y - there.y)) <= limit;
    shift(activity, tokens[0], { feet: 100, test: near, label: t("Prop.Command", { name: target.name }) }).then((to) => (to || near(tokenCenter(tokens[0])) ? again(activity, usage, { jjkRegalia: true }) : refuse("Prop.OutOfReach", { name: target.name }))).catch((err) => reportError("regalia", err));
    return false;
  }, { priority: -57, label: "regalia" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const rule = hoverRule(activity), actor = actorOf(activity), item = rule && mineOf(activity);
    if (!item) return;
    if (usage?.jjkRegaliaFree) await actor.setFlag(ID, "regaliaFree", stamp());
    if (activity.id === rule.start) {
      const source = hoverItem(actor);
      if (rule.of && source) {
        const data = [...source.effects].find((e) => e.name === flags(source).hover.effect)?.toObject();
        const old = [...actor.effects].filter((e) => !e.transfer && e.name === flags(source).hover.effect).map((e) => e.id);
        if (old.length) await actor.deleteEmbeddedDocuments("ActiveEffect", old, { jjkRegaliaKept: true });
        if (data) { delete data._id; await actor.createEmbeddedDocuments("ActiveEffect", [fxData({ ...data, transfer: false, disabled: false, origin: source.uuid })]); }
      }
      await put(activity, "regalia", { item: source?.id ?? item.id, always: true });
    }
    const token = propsOf(actor, "regalia").find((tk) => !propOf(tk).fallen);
    if (token && activity.id === rule.line) {
      const area = places().areasOf(token.parent, new Set([activity.uuid])).at(-1), line = area && lineOf(area.toObject?.() ?? area, ftToPx(token.parent, 1));
      if (line) { const to = places().landing(token, { x: line.x + line.dx * line.length, y: line.y + line.dy * line.length }); await viaTech("propMove", { actorUuid: actor.uuid, tokenUuid: token.uuid, x: to.x, y: to.y }); }
    }
    const more = token && activity.id === rule.strike && usage?.consume?.action !== false ? d.extraAttacks(actor) : 0, target = more > 0 ? marks()[0] : null;
    if (target) await offer(actor, null, { against: target.uuid, swing: { n: more, with: activity.item.system.activities.get(activity.id)?.uuid ?? activity.uuid }, text: t("Prop.MoreAttacks", { n: more }) });
  });
  // «After the minute is up, the Soul Regalia moves 100 ft towards you. If unable to, it falls to the ground.»
  onHook("deleteActiveEffect", async (effect, options) => {
    const actor = effect?.parent;
    if (!isActiveGM() || options?.jjkRegaliaKept || actor?.documentName !== "Actor" || !isHover(effect)) return;
    for (const token of propsOf(actor, "regalia").filter((tk) => !propOf(tk).fallen && !BREAKING.has(tk.uuid))) {
      const own = home(actor), to = own?.parent?.id === token.parent.id ? towards(tokenCenter(token), tokenCenter(own), ftToPx(token.parent, 100)) : null;
      if (!to || to.arrived) { await drop([token]); await chat(actor, `<p>${t("Prop.Returns", { name: esc(token.name) })}</p>`); continue; }
      const at = places().landing(token, to);
      await token.update({ x: at.x, y: at.y, [`flags.${ID}.prop.fallen`]: true });
      await chat(actor, `<p>${t("Prop.OnGround", { name: esc(token.name) })}</p>`);
    }
  });

  /* ---- Transmute Aether ---- */
  const aetherRule = (activity) => (activity?.id ? flags(activity.item).aether ?? null : null);
  const areaUse = (area) => { const uuid = area?.flags?.dnd5e?.activity ?? area?.flags?.dnd5e?.origin; return typeof uuid === "string" ? get(uuid) : null; };
  for (const kind of ["Region", "MeasuredTemplate"]) onHook(`create${kind}`, async (area) => {
    const activity = areaUse(area), rule = aetherRule(activity), actor = actorOf(activity);
    if (!isActiveGM() || !rule || rule.cube !== activity.id || !actor || flags(area).aetherHalf) return;
    await cubeAt(area, actor, activity.item, {});
  });
  async function cubeAt(area, actor, item, data, stats) {
    const centre = areaCentre(area.toObject?.() ?? area, ftToPx(area.parent, 1)), size = Number(area.parent?.grid?.size) || 100;
    return centre && make({ actor, item, kind: "aether", scene: area.parent, x: Math.round((centre.x - size / 2) / size) * size, y: Math.round((centre.y - size / 2) / size) * size, data: { area: area.uuid, ...data }, stats });
  }
  onHook("dnd5e.preUseActivity", (activity) => {
    const rule = aetherRule(activity), actor = actorOf(activity);
    if (!rule || !mineOf(activity) || ![rule.move, rule.split, rule.jump].includes(activity.id)) return undefined;
    const cubes = propsOf(actor, "aether"), own = home(actor);
    if (!cubes.length) return refuse("Prop.NoAether");
    if (activity.id === rule.jump) return cubes.length < 2 || !cubes.some((tk) => feetBetween(own, tk) <= 5) ? refuse("Prop.NoJump") : undefined;
    if (!cubes.some((tk) => feetBetween(own, tk) <= 100)) return refuse("Prop.AetherFar");
    return activity.id === rule.split && !cubes.some((tk) => !propOf(tk).small && feetBetween(own, tk) <= 100) ? refuse("Prop.NoSplit") : undefined;
  }, { priority: -57, label: "aether" });
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = aetherRule(activity), actor = actorOf(activity);
    if (!rule || !mineOf(activity)) return;
    const own = home(actor), cubes = propsOf(actor, "aether"), near = cubes.filter((tk) => feetBetween(own, tk) <= 100);
    if (activity.id === rule.move) {
      const cube = await oneOf(activity, near, t("Prop.WhichCube")), to = cube && await shift(activity, cube, { feet: 30, taken: true });
      if (to) await viaTech("aetherPushed", { actorUuid: actor.uuid, itemId: activity.item.id, tokenUuid: cube.uuid });
    }
    if (activity.id === rule.split) {
      const cube = await oneOf(activity, near.filter((tk) => !propOf(tk).small), t("Prop.WhichCube")), to = cube && await places().pick(cube, { feet: 30, label: t("Prop.Where", { name: cube.name }), title: activity.item.name });
      if (to) await viaTech("aetherSplit", { actorUuid: actor.uuid, itemId: activity.item.id, tokenUuid: cube.uuid, x: to.x, y: to.y });
    }
    if (activity.id === rule.jump) {
      const out = await oneOf(activity, cubes.filter((tk) => !(feetBetween(own, tk) <= 5) || cubes.length === 2 && tk !== cubes.find((c) => feetBetween(own, c) <= 5)), t("Prop.WhichCube"));
      const to = out && await places().pick(own, { test: (c) => Math.max(Math.abs(c.x - tokenCenter(out).x), Math.abs(c.y - tokenCenter(out).y)) <= ftToPx(own.parent, 5) + 1, label: t("Prop.Jump"), title: activity.item.name, taken: false });
      if (to) await own.update({ x: to.x, y: to.y }, { animate: false, teleport: true });
    }
  });
  const zoneOf = (area, activityId) => { const use = areaUse(area), item = use?.item; return item ? { caster: item.actor, item, rule: { ignores: true, ...(flags(item).zones?.[use.id] ?? {}) }, activity: item.system.activities.get(activityId), area } : null; };
  /** «If the Aether enters another creature's space, it must make a Dexterity saving throw or take 20d4 necrotic damage.» */
  GM_EXTRA.aetherPushed = async ({ actorUuid, itemId, tokenUuid }) => {
    const token = mine(actorUuid, tokenUuid, ["aether"]), item = get(actorUuid)?.items?.get(itemId), rule = flags(item).aether, area = get(propOf(token)?.area), zone = rule && area && zoneOf(area, rule.push);
    if (!zone?.activity) return false;
    for (const body of zones().bodiesIn(zone.area, zone.caster)) await zones().strike(zone, body, propOf(token).small ? 0.5 : 1);
    return true;
  };
  GM_EXTRA.aetherSplit = async ({ actorUuid, itemId, tokenUuid, x, y }) => {
    const token = mine(actorUuid, tokenUuid, ["aether"]), actor = get(actorUuid), item = actor?.items?.get(itemId), rule = flags(item).aether, area = get(propOf(token)?.area);
    if (!rule || !area || propOf(token).small || ![x, y].every(Number.isFinite)) return false;
    const by = { x: x - token.x, y: y - token.y }, { _id, ...data } = area.toObject(), kind = area.shapes ? "Region" : "MeasuredTemplate", hp = token.actor.system.attributes.hp, half = { zoneRoll: rule.small, aetherHalf: true };
    const [other] = await area.parent.createEmbeddedDocuments(kind, [{ ...data, ...(data.shapes ? { shapes: data.shapes.map((s) => shifted(s, by)) } : { x: data.x + by.x, y: data.y + by.y }), flags: foundry.utils.mergeObject(data.flags ?? {}, { [ID]: half }, { inplace: false }) }]);
    if (!other) return false;
    await area.update({ [`flags.${ID}.zoneRoll`]: rule.small, [`flags.${ID}.aetherHalf`]: true });
    await token.update({ [`flags.${ID}.prop.small`]: true });
    const second = await cubeAt(other, actor, item, { small: true });
    if (second && hp.value < hp.max) await second.actor.update({ [hpPath]: hp.value });
    return true;
  };
  // «Hits the Aether with a melee attack within 5 ft of it»: whoever did it takes the damage, once per turn.
  onHook("dnd5e.applyDamage", async (actor, _amount, options) => {
    const token = thing(actor), p = propOf(token);
    if (!isActiveGM() || p?.kind !== "aether" || options?.jjk5eZone) return;
    const activity = sourceActivity(options), foe = home(actorOf(activity)), item = get(p.item), rule = flags(item).aether;
    if (!rule || activity?.type !== "attack" || (activity.attack?.type?.value || "melee") !== "melee" || !foe || foe.actor?.uuid === p.owner || !(feetBetween(foe, token) <= 5) || !zones().firstTime(p.area, foe)) return;
    const strike = item.system.activities.get(p.small ? rule.small : rule.touch);
    if (strike) await zones().strike({ caster: item.actor, item, rule: { ignores: true }, activity: strike }, foe);
  });

  /* ---- Supernova ---- */
  const orbRule = (activity) => (activity?.id ? flags(activity.item).orbs ?? null : null), FRESH = new Map();
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rule = orbRule(activity), actor = actorOf(activity);
    if (!rule || !mineOf(activity)) return undefined;
    if (activity.id === rule.burst && usage?.jjkOrb) updateActivity(actor, activity, { "consumption.targets": [], "range.units": "any", "range.value": null, "range.override": true, ...(usage.jjkOrb.free ? { "activation.type": "special", "activation.override": true } : {}) });
    return undefined;
  }, { priority: -86, label: "supernova" });
  // The areas are drawn one by one, before or after the use ends (Midi-QOL): one card for all the orbs of that moment, read when it is pressed.
  for (const kind of ["Region", "MeasuredTemplate"]) onHook(`create${kind}`, async (area) => {
    const activity = areaUse(area), actor = actorOf(activity), key = `${stamp() ?? "free"}:${now()}`;
    if (!isActiveGM() || orbRule(activity)?.condense !== activity?.id || !actor || FRESH.get(actor.uuid) === key) return;
    FRESH.set(actor.uuid, key);
    await offer(actor, null, { against: actor.uuid, run: { name: "orbs", since: now(), free: true }, label: t("Prop.ExplodeNow"), text: t("Prop.Orbs") });
  });
  /** Each orb is its own save. With the card of a reaction only the first one spends it. */
  runners.orbs = async (actor, { areas, since, free }) => {
    const item = [...actor.items].find((i) => flags(i).orbs), burst = item?.system.activities.get(flags(item).orbs.burst), list = areas ? areas.map(get).filter(Boolean) : zones().zonesOn(home(actor)?.parent).filter((z) => z.caster.uuid === actor.uuid && z.rule.offers && flags(z.area).zoneAt === since).map((z) => z.area);
    if (!burst || !list.length) return refuse("Prop.NoOrbs");
    let done = 0;
    for (const area of list) {
      const bodies = zones().bodiesIn(area);
      if (bodies.length) {
        await d.aim(bodies.map((tk) => tk.id));
        if (!await burst.use({ jjkOrb: { area: area.uuid, free: free || done > 0 }, create: { measuredTemplate: false } }, { configure: false }, {})) break;
      }
      done++;
      await viaTech("orbsGone", { actorUuid: actor.uuid, areas: [area.uuid] });
    }
    return done > 0;
  };
  GM_EXTRA.orbsGone = async ({ actorUuid, areas }) => { FRESH.delete(actorUuid); for (const uuid of areas ?? []) { const area = get(uuid), use = areaUse(area); if (actorOf(use)?.uuid === actorUuid && orbRule(use)?.condense === use.id) await area.delete(); } return true; };
  /** The orb was paid when it was made. */
  const prepaid = (activity, usage) => { const area = usage?.jjkOrb && orbRule(activity)?.burst === activity.id ? get(usage.jjkOrb.area) : null; return !!area && actorOf(areaUse(area))?.uuid === actorOf(activity)?.uuid; };

  /* ---- Transfiguration Adept ---- */
  const humanRule = (activity) => (activity?.id ? flags(activity.item).humans ?? null : null);
  const crOf = (row) => Number(game.actors?.get?.(row.id)?.system?.details?.cr) || 0;
  const reserve = (actor) => d.humans(actor).map((r) => ({ ...r, cr: crOf(r) }));
  /** Which creatures are spent. Without a reserve on record, how many and their challenge rating are written by hand. */
  function askHumans(activity, { max, one = false, extra = "", also = () => ({}), says }) {
    const rows = reserve(actorOf(activity)), read = (form) => {
      const ids = rows.length ? picked(form, "human") : [], n = rows.length ? ids.length : one ? 1 : num(form, "n"), cr = rows.length ? rows.filter((r) => ids.includes(r.id)).reduce((s, r) => s + r.cr, 0) : num(form, "cr");
      return { ids, n, cr, ...also(form) };
    };
    return askInk({ title: activity.item.name, width: 460, icon: "fas fa-people-group", action: t("Common.OK"), cancel: t("Common.Cancel"), read,
      content: (rows.length ? inkGroup(t("Prop.Humans"), rows.map((r, i) => inkCard({ type: one ? "radio" : "checkbox", name: "human", value: r.id, label: r.name, figure: t("Prop.CR", { n: r.cr }), checked: !i })).join(""), one ? {} : { max })
        : inkGroup(t("Prop.HumansByHand"), (one ? "" : step("n", t("Prop.HowMany"), { value: 1, min: 1, max })) + step("cr", t("Prop.CombinedCR"), { value: 1, max: 60 }), { wide: true })) + extra,
      check: (form) => { const x = read(form); return x.n > 0 ? { text: says(x) } : { blocked: true, text: t("Prop.PickHuman") }; } });
  }
  const spend = async (actor, ids) => { for (const id of ids) await viaTech("releaseTransfigured", { actorUuid: actor.uuid, id }); };
  onHook("dnd5e.preUseActivity", (activity, usage) => {
    const rule = humanRule(activity), actor = actorOf(activity);
    if (!rule || !mineOf(activity)) return undefined;
    if (activity.id === rule.moveWall) return propsOf(actor, "wall").length ? undefined : refuse("Prop.NoWall");
    if (![rule.wall, rule.weapon].includes(activity.id) || usage?.jjkHumans) return undefined;
    const wall = activity.id === rule.wall, bases = wall ? [] : d.weaponRows();
    // Without the weapons of the system the use goes on and the table makes the object.
    if (!wall && !bases.length) return undefined;
    askHumans(activity, { max: prof(actor), one: !wall, also: (form) => (wall ? { flat: picked(form, "way")[0] !== "tall" } : { base: form.querySelector('select[name="base"]')?.value }),
      extra: wall ? inkGroup(t("Prop.Way"), ["wide", "tall"].map((key, i) => inkCard({ type: "radio", name: "way", value: key, label: t(`Prop.Way${key}`), checked: !i })).join("")) : inkPick("base", t("Prop.Shape"), bases.map((b) => [b.id, b.name])),
      says: (x) => (wall ? t("Prop.WallSays", { feet: 5 * x.n, ac: ceDC(actor), hp: PROP_STATS.wall({ dc: 0, cr: x.cr }).hp }) : t("Prop.WeaponSays", { n: humanWeaponBonus(x.cr) })) })
      .then((x) => (x ? again(activity, usage, { jjkHumans: x }) : null)).catch((err) => reportError("humans", err));
    return false;
  }, { priority: -90, label: "transfigured humans" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const rule = humanRule(activity), actor = actorOf(activity), x = usage?.jjkHumans;
    if (!rule || !mineOf(activity)) return;
    if (activity.id === rule.wall && x) { const [w, h] = x.flat ? [x.n, 1] : [1, x.n]; if (await put(activity, "wall", { w, h, data: { cr: x.cr } })) await spend(actor, x.ids); }
    if (activity.id === rule.moveWall) await shift(activity, propsOf(actor, "wall")[0], { feet: 5 });
    if (activity.id === rule.weapon && x && await viaTech("humanWeapon", { actorUuid: actor.uuid, itemId: activity.item.id, base: x.base, cr: x.cr })) await spend(actor, x.ids);
    if (activity.id === rule.spikes && reserve(actor).length) {
      const n = Math.min(prof(actor), 1 + (Number(usage?.scaling) || 0)), out = await askHumans(activity, { max: n, says: (y) => t("Prop.SpikesSay", { n: y.n, max: n }) });
      if (out) await spend(actor, out.ids);
    }
  });
  GM_EXTRA.humanWeapon = async ({ actorUuid, itemId, base, cr }) => {
    const actor = get(actorUuid), item = actor?.items?.get(itemId), row = d.weaponRows().find((b) => b.id === base);
    if (!flags(item).humans || !row) return false;
    const source = await fromUuid(row.uuid).catch(() => null);
    if (!source) return false;
    const { _id, ...data } = source.toObject(), bonus = humanWeaponBonus(cr), props = [...new Set([...(data.system.properties ?? []), ...(bonus ? ["mgc"] : [])])];
    await actor.createEmbeddedDocuments("Item", [foundry.utils.mergeObject(data, { name: t("Prop.HumanWeapon", { name: source.name, n: bonus ? ` +${bonus}` : "" }), system: { equipped: true, quantity: 1, properties: props, ...(bonus ? { magicalBonus: bonus } : {}) }, flags: { [ID]: { humanWeapon: true, technique: null } } })], { jjkCause: item.uuid });
    await chat(actor, `<p>${t("Prop.WeaponMade", { name: esc(source.name), n: bonus })}</p>`);
    return true;
  };
  // «You can instead imprint a small, latent amount of cursed energy upon their souls, allowing you to transfigure them from large distances.»
  onHook("dnd5e.preUseActivity", (activity) => {
    const actor = actorOf(activity), adept = activity?.id && actor?.isOwner && [...(actor.items ?? [])].find((i) => flags(i).humans?.reaches?.includes(activity.id)), list = adept ? marks() : [];
    if (list.length && list.every((tk) => [...tk.actor.effects].some((e) => liveWard(e) && flags(e).imprinted === actor.uuid))) updateActivity(actor, activity, { "range.units": "any", "range.value": null, "range.override": true });
  }, { priority: -53, label: "remote transfiguration" });
  Hooks.on("preCreateActiveEffect", quiet("imprint", (effect) => {
    const item = flags(effect).imprint ? originItem(effect) : null, actor = item?.actor;
    if (!actor) return undefined;
    if ([...(effect.parent?.effects ?? [])].some((e) => flags(e).imprinted === actor.uuid)) return false;
    effect.updateSource({ [`flags.${ID}.imprinted`]: actor.uuid });
    return undefined;
  }));

  /* ---- Impasto Canvas ---- */
  const paintRule = (activity) => (activity?.id ? flags(activity.item).painting ?? null : null);
  onHook("dnd5e.postUseActivity", async (activity) => {
    const rule = paintRule(activity), actor = actorOf(activity);
    if (!rule || !mineOf(activity)) return;
    if (activity.id === rule.exit) {
      const old = propsOf(actor, "exit")[0];
      if (old) await shift(activity, old, { feet: 80 }); else await put(activity, "exit", { feet: 1200, label: t("Prop.FirstExit") });
    }
    if (activity.id !== rule.structure) return;
    if (!home(actor)?.parent) return void refuse("Prop.NoToken");
    const n = await askInk({ title: activity.item.name, width: 420, icon: "fas fa-cubes", action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Prop.Structure"), step("n", t("Prop.Sections"), { value: 1, min: 1, max: 36 }), { wide: true }),
      check: () => ({ text: t("Prop.SectionSays", { ac: ceDC(actor), hp: 5 * prof(actor) }) }), read: (form) => num(form, "n") });
    let first = null;
    // «The structure must fit entirely within a 30 ft cube.»
    for (let i = 0; i < (n ?? 0); i++) {
      const test = first ? (c) => Math.max(Math.abs(c.x - first.x), Math.abs(c.y - first.y)) <= ftToPx(home(actor).parent, 25) + 1 : undefined, to = await spot(home(actor), { feet: 1200, name: t("Prop.structure"), label: t("Prop.Section", { n: i + 1, max: n }), test });
      if (!to) break;
      first ??= to.centre;
      await viaTech("propPlace", { actorUuid: actor.uuid, itemId: activity.item.id, kind: "structure", sceneId: home(actor).parent.id, x: to.x, y: to.y });
    }
  });
  // «Exit Painting … allows a creature to exit the painting, reappearing in the space they disappeared.»
  onHook("updateToken", async (doc, changes) => {
    if (!isActiveGM() || !("x" in (changes ?? {}) || "y" in (changes ?? {})) || !doc.actor || isProp(doc)) return;
    for (const door of [...(doc.parent?.tokens ?? [])].filter((tk) => propOf(tk)?.kind === "exit")) {
      const c = tokenCenter(door), size = Number(doc.parent.grid?.size) || 100, on = c.x > doc.x && c.x < doc.x + (Number(doc.width) || 1) * size && c.y > doc.y && c.y < doc.y + (Number(doc.height) || 1) * size, owner = get(propOf(door).owner);
      const ids = on ? [...doc.actor.effects].filter((e) => e.name === "Inside a painting" && originItem(e)?.actor?.uuid === owner?.uuid).map((e) => e.id) : [];
      if (!ids.length) continue;
      await doc.actor.deleteEmbeddedDocuments("ActiveEffect", ids);
      await chat(owner, `<p>${t("Prop.GoesOut", { name: esc(doc.name) })}</p>`);
    }
  });

  /* ---- Cursed Rope ---- */
  const ropeRule = (item) => flags(item).rope ?? null;
  const ropeHP = (item) => { const r = ropeRule(item), at = flags(item).ropeHP; return at ? mended(Number(at.hp) || 0, r.hp, Number(at.at) || 0, now(), r.every) : r.hp; };
  const held = (item) => [...new Map([...(canvas?.scene?.tokens ?? [])].filter((tk) => tk.actor).map((tk) => [tk.actor.uuid, tk])).values()].flatMap((tk) => [...tk.actor.effects].filter((e) => originItem(e)?.uuid === item.uuid).map((e) => [tk, e]));
  onHook("dnd5e.preUseActivity", (activity) => { const rule = ropeRule(activity?.item); return rule && activity.id === rule.bind && !(ropeHP(activity.item) > 0) ? refuse("Prop.RopeGone") : undefined; }, { priority: -57, label: "rope" });
  onHook("createActiveEffect", async (effect) => {
    const body = effect?.parent, item = isActiveGM() && body?.documentName === "Actor" ? originItem(effect) : null, rule = ropeRule(item), token = rule && item.actor ? home(body) : null;
    if (!token?.parent || body.uuid === item.actor.uuid) return;
    await drop(propsOf(item.actor, "rope", token.parent));
    const size = Number(token.parent.grid?.size) || 100;
    await make({ actor: item.actor, item, kind: "rope", scene: token.parent, x: token.x + (Number(token.width) || 1) * size - size / 2, y: token.y, w: 0.5, h: 0.5, name: item.name, data: { target: body.uuid }, stats: { hp: ropeHP(item) } });
  });
  onHook("deleteActiveEffect", async (effect) => { const item = isActiveGM() && effect?.parent?.documentName === "Actor" ? originItem(effect) : null; if (ropeRule(item) && item.actor) await drop([...(game.scenes ?? [])].flatMap((s) => propsOf(item.actor, "rope", s)).filter((tk) => !BREAKING.has(tk.uuid))); });
  async function ropeBroken(item) {
    if (!item) return;
    for (const [tk, e] of held(item)) await tk.actor.deleteEmbeddedDocuments("ActiveEffect", [e.id]);
    await item.update({ [`flags.${ID}.ropeHP`]: { hp: 0, at: now() }, "system.quantity": 0, "system.equipped": false });
  }

  /* ---- Cursed Projectiles: one more thing in the air for each miss ---- */
  /** A piece beside whoever it missed, for that many rounds. GM only. */
  async function float(item, target, rounds) {
    const token = docOf(target), size = Number(token?.parent?.grid?.size) || 100, n = propsOf(item.actor, "projectile", token?.parent).length;
    if (!isActiveGM() || !token?.parent) return null;
    return make({ actor: item.actor, item, kind: "projectile", scene: token.parent, x: token.x + (n % 3) * (size / 3), y: token.y - size / 2, w: 0.5, h: 0.5, data: { until: now() + 6 * rounds } });
  }

  return { propsOf, propOf, float, drop, prepaid, sweep, ropeHP };
}
