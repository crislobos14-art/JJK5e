/**
 * JJK5e — animations of techniques and domains with Sequencer and JB2A. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkAnimations at the end of its own file and hands over what these functions share with the rest.
 */
import { bodies, baseName, MODULE_ID } from "./jjk5e-base.mjs";
import { ANIM_THEMES, ANIM_RULES, damageKind, animPath, lightHex, domainVisualSize } from "./jjk5e-anim-data.mjs";
import { farEnd } from "./jjk5e-aim.mjs";
import { aaCustomized, aaShouldDefer } from "./jjk5e-compat.mjs";
import { tokenLevelId, tokenCenter, getDomain } from "./jjk5e-domain-field.mjs";

let midiActive, reportError, setting;
export function linkAnimations(d) { ({ midiActive, reportError, setting } = d); }

const DAMAGE_THEME = { fire: "fire", cold: "cold", lightning: "lightning", thunder: "sound", psychic: "mind",
  necrotic: "curse", radiant: "star", force: "void", acid: "nature", poison: "nature", healing: "heal" };

export const ANIM = { blackFlash: "jb2a.impact.005.orange", blackFlash2: "jb2a.static_electricity.03.blue",
  domain: "jb2a.darkness.black", domainAura: "jb2a.template_circle.aura.01.loop.large.bluepurple",
  summon: "jb2a.smoke.puff.ring.01.white", teleport: "jb2a.misty_step.01.blue", weapon: "jb2a.melee_generic.slash.01.orange" };

export function animOn() {
  return setting("animations") && game.modules.get("sequencer")?.active && typeof Sequence !== "undefined";
}

function animOverrides() {
  try { return JSON.parse(setting("animOverrides") || "{}"); } catch { return {}; }
}

export function itemTheme(item, activity) {
  const custom = item?.flags?.jjk5e?.animTheme;
  if (custom && ANIM_THEMES[custom]) return custom;
  const tech = item?.flags?.jjk5e?.technique ?? "";
  const text = `${tech} ${baseName(item)} ${item?.name ?? ""}`;
  for (const [theme, re] of ANIM_RULES) if (re.test(text)) return theme;
  const dmg = damageKind(activity);
  if (dmg && DAMAGE_THEME[dmg]) return DAMAGE_THEME[dmg];
  const desc = String(item?.system?.description?.value ?? "").slice(0, 600);
  for (const [theme, re] of ANIM_RULES) if (re.test(desc)) return theme;
  return item?.type === "weapon" ? "physical" : "ce";
}

function themeFile(theme, slot, item) {
  const o = animOverrides();
  const per = item?.flags?.jjk5e?.anim?.[slot];
  const chain = [per, o[`${theme}.${slot}`], o[slot], ANIM_THEMES[theme]?.[slot],
    ANIM_THEMES.ce[slot]].filter(Boolean);
  for (const f of chain) { const p = animPath(f); if (p) return p; }
  return null;
}

/** Automated Animations will animate this item: its own flags, or a Global Automatic Recognition match by name. */
export function aaHandles(item, activity = null) {
  if (!game.modules.get("autoanimations")?.active || !item) return false;
  if (aaShouldDefer({ item, activity, enabled: setting("jjkAnimationsFirst") !== false })) return false;
  // Automated Animations' order (findAnimation.js): an activity or item turned off there plays nothing from AA.
  const actFlags = activity?.flags?.autoanimations;
  if (actFlags?.killAnim || actFlags?.isEnabled === false) return false;
  if (aaCustomized(actFlags)) return true;
  const flags = item.flags?.autoanimations;
  if (flags?.killAnim || flags?.isEnabled === false) return false;
  if (aaCustomized(flags) || (flags?.isEnabled && flags?.isCustomized)) return true;
  try {
    if (game.settings.get("autoanimations", "disableAutoRec")) return !!flags?.isEnabled;
    const rinse = (n) => String(n ?? "").replace(/\s+/g, "").toLowerCase();
    const menus = ["melee", "range", "ontoken", "templatefx", "aura", "preset"]
      .flatMap((k) => { try { return game.settings.get("autoanimations", `aaAutorec-${k}`) ?? []; } catch { return []; } });
    // AA searches the activity name first, then the item name; empty excluded terms never exclude.
    const matches = (name) => {
      const rinsed = rinse(name);
      return !!rinsed && menus.some((m) => m?.label && (m.advanced?.exactMatch ? m.label === name
        : rinsed.includes(rinse(m.label)) && !(m.advanced?.excludedTerms ?? []).some((x) => rinse(x) && rinsed.includes(rinse(x)))));
    };
    return [activity?.name, item.name].filter(Boolean).some((name) => matches(String(name)));
  } catch { return !!flags?.isEnabled; }
}

export function tokenOf(actor) {
  return bodies(actor)[0] ?? null;
}

/** Light tint from the item's identity seal (same family colour as the sheet), or null. */
function familyTint(item) {
  try {
    if (!setting("animFamilyTint")) return null;
    // The technique's own colour (the same one its ink seal uses), lightened; otherwise the family seal's colour.
    const own = game.modules.get(MODULE_ID)?.api?.fx?.fxFor?.(item)?.color;
    if (own) return lightHex(own);
    const id = game.modules.get(MODULE_ID)?.api?.identityOf?.(item);
    if (!id || !Number.isFinite(id.hue)) return null;
    const h = id.hue / 360, sat = Math.min(0.7, (parseFloat(id.sat) || 50) / 100), l = 0.78;
    const f = (n) => { const k = (n + h * 12) % 12, a = sat * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
  } catch { return null; }
}
function playAt(file, target, { scale = 1, gridSize = null, tint = null } = {}) {
  if (!file || !target) return;
  const seq = new Sequence().effect().file(file).atLocation(target);
  if (gridSize) seq.size(gridSize, { gridUnits: true });
  else seq.scaleToObject(scale);
  if (tint && typeof seq.tint === "function") seq.tint(tint);
  const level = tokenLevelId(target);
  if (level) seq.onLevels?.(level);
  seq.play();
}

function playDomainVisual(file, scene, point, { gridUnits, name, duration, opacity, anchor }) {
  const size = domainVisualSize(scene, point, gridUnits);
  if (!file || size < 1) return;
  try {
    const { x, y, elevation, levelId } = point;
    const effect = new Sequence().effect().file(file);
    if (canvas?.scene?.id === scene.id) effect.atLocation({ x, y });
    else {
      // Sequencer takes the target scene from a source UUID. Use an offset to preserve the recorded center.
      if (!anchor?.uuid) return;
      const center = tokenCenter(anchor);
      effect.atLocation(anchor.uuid, { offset: { x: x - center.x, y: y - center.y } });
    }
    effect.size(size).name(name).belowTokens().opacity(opacity).duration(duration).fadeOut(400);
    if (Number.isFinite(elevation)) effect.elevation?.(elevation, { absolute: true });
    if (levelId) effect.onLevels?.(levelId);
    Promise.resolve(effect.play()).catch(err => reportError("domain animation", err));
  } catch (err) { reportError("domain animation", err); }
}

export function animateDomainOpening(actor, state, token) {
  const scene = game.scenes?.get(state.sceneId);
  if (!animOn() || !scene || !token || token.hidden) return;
  const item = state.domainItemUuid && actor.items.find(i => i.uuid === state.domainItemUuid);
  if (item && aaHandles(item, item.system?.activities?.get?.(item.flags?.jjk5e?.domainActivity))) return;
  const point = { x: state.x, y: state.y, elevation: token.elevation, levelId: state.levelId };
  const id = state.openingId;
  playDomainVisual(animPath(ANIM.domain), scene, point, { gridUnits: 3, name: `jjk5e-domain-burst-${id}`, duration: 2000, opacity: 0.48, anchor: token });
  playDomainVisual(themeFile(itemTheme(item), "area", item), scene, point, { gridUnits: 4, name: `jjk5e-domain-area-${id}`, duration: 1600, opacity: 0.72, anchor: token });
  // The native Region represents any sustained area. The cinematic layers all end automatically.
  playDomainVisual(animPath(ANIM.domainAura), scene, point, { gridUnits: 5, name: `jjk5e-domain-${id}`, duration: 2200, opacity: 0.42, anchor: token });
}

export function animateDomainClash(scene, actors) {
  if (!animOn() || !scene || !actors.length) return;
  const animate = game.modules.get(MODULE_ID)?.api?.fx?.animateDomainClash;
  if (animate) return animate(scene, actors);
  const states = actors.map(getDomain);
  // A table-visible animation must not reveal a concealed combatant.
  const tokens = states.map(state => scene.tokens?.find(t => t.uuid === state?.tokenUuid));
  if (tokens.some(token => !token || token.hidden)) return;
  const point = { x: states.reduce((total, state) => total + state.x, 0) / states.length,
    y: states.reduce((total, state) => total + state.y, 0) / states.length,
    elevation: tokens[0].elevation, levelId: states[0].levelId };
  playDomainVisual(animPath(ANIM.blackFlash2), scene, point, {
    gridUnits: 3, name: "jjk5e-domain-clash", duration: 1400, opacity: 0.72, anchor: tokens[0]
  });
}

function playBetween(file, source, target, missed = false, tint = null) {
  if (!file || !source || !target) return;
  // Self-targeted or stacked tokens: Sequencer cannot stretch over 0 px (it posts an error), so play on the target.
  const a = source.center ?? source.object?.center ?? source, b = target.center ?? target.object?.center ?? target;
  const same = source === target || (Number.isFinite(a?.x) && Number.isFinite(b?.x) && Math.hypot(a.x - b.x, a.y - b.y) < 1);
  const seq = same ? new Sequence().effect().file(file).atLocation(target).missed(missed)
    : new Sequence().effect().file(file).atLocation(source).stretchTo(target).missed(missed);
  if (tint && typeof seq.tint === "function") seq.tint(tint);
  const level = tokenLevelId(source);
  if (level) seq.onLevels?.(level);
  seq.play();
}

/** Play the animation for an attack against one target (hit or miss already known). */
export function animateHit(item, activity, source, target, missed) {
  const theme = itemTheme(item, activity);
  const melee = (activity?.attack?.type?.value ?? "melee") === "melee";
  if (item.type === "weapon" && !item.flags?.jjk5e?.technique) {
    if (melee) return playBetween(animPath(ANIM.weapon), source, target, missed);
    return playBetween(themeFile("gun", "proj", item), source, target, missed);
  }
  if (melee) {
    const file = themeFile(theme, "melee", item) ?? themeFile(theme, "impact", item);
    if (!missed) playAt(file, target, { scale: 1.6 });
    return;
  }
  if (ANIM_THEMES[theme]?.targetOnly) { if (!missed) playAt(themeFile(theme, "impact", item), target, { scale: 1.6 }); return; }
  playBetween(themeFile(theme, "proj", item), source, target, missed);
  if (!missed) setTimeout(() => playAt(themeFile(theme, "impact", item), target, { scale: 1.3 }), 650);
}

export function animateAttack(rolls, subject) {
  if (!animOn() || midiActive()) return;
  const activity = subject?.activity ?? subject;
  const item = activity?.item;
  if (!item?.flags?.jjk5e || aaHandles(item, activity) || ownFXOnly(item, activity)) return;
  const source = tokenOf(item.actor);
  const roll = Array.isArray(rolls) ? rolls[0] : rolls;
  if (!source) return;
  for (const target of game.user.targets) {
    const ac = Number(target.actor?.system?.attributes?.ac?.value);
    const missed = !!roll && !roll.isCritical && Number.isFinite(ac) && roll.total < ac;
    animateHit(item, activity, source, target, missed);
  }
}

/** "Only the module's ink effects": jjk-fx.mjs draws technique items, so the JB2A layer stays out of the way. */
export const ownFXOnly = (item, activity = null) => {
  // Activities with their own choreography (jjk-fx-choreo.mjs) are drawn by jjk-fx.mjs only.
  try { if (activity && game.modules.get(MODULE_ID)?.api?.fx?.hasChoreo?.(item, activity)) return true; } catch { /* */ }
  return !!item?.flags?.jjk5e?.technique && (() => { try { return game.settings.get(MODULE_ID, "techniqueFX") === "own"; } catch { return false; } })();
};

export function animateActivity(activity, targets = null) {
  if (!animOn() || !activity || activity.type === "attack") return;
  targets ??= [...(game.user.targets ?? [])];
  const item = activity.item;
  if (!item?.flags?.jjk5e || aaHandles(item, activity) || ownFXOnly(item, activity)) return;
  const source = tokenOf(item.actor);
  if (!source) return;
  const theme = itemTheme(item, activity);
  const tint = familyTint(item);
  const tmpl = activity.target?.template ?? {};
  const name = baseName(item).toLowerCase();
  const domainActivity = item.flags.jjk5e.domainActivity;
  if (domainActivity ? domainActivity === activity.id : name.startsWith("domain expansion")) return;
  if (activity.type === "summon") return playAt(themeFile("shadow", "summon", item) ?? animPath(ANIM.summon), source, { scale: 2.5 });
  if (/teleport|blink|swap|boogie/.test(name)) return playAt(animPath(ANIM.teleport), source, { scale: 1.5 });
  if (activity.type === "heal") {
    for (const tk of targets.length ? targets : [source]) playAt(themeFile("heal", "impact", item), tk, { scale: 1.5 });
    return;
  }
  if (activity.type === "save" || activity.type === "damage") {
    const size = Number(tmpl.size) || 0;
    const dist = canvas?.scene?.grid?.distance || 5;
    if (tmpl.type === "cone" || tmpl.type === "line") {
      const slot = tmpl.type === "cone" ? "cone" : "line";
      // Towards where the area was aimed; without one on the map, towards the first target.
      const placed = [...((source.document ?? source).parent?.regions ?? [])].filter((a) => a.flags?.dnd5e?.activity === activity.uuid).at(-1), tgt = farEnd(placed) ?? targets[0];
      if (tgt) playBetween(themeFile(theme, slot, item) ?? themeFile(theme, "proj", item), source, tgt, false, tint);
    } else if (tmpl.type) {
      const at = activity.range?.units === "self" || !targets.length ? source : targets[0];
      playAt(themeFile(theme, "area", item), at, size ? { gridSize: (size * 2) / dist, tint } : { scale: 3, tint });
    } else if (activity.range?.units && activity.range.units !== "self" && activity.range.units !== "touch") {
      for (const tk of targets) playBetween(themeFile(theme, "proj", item), source, tk, false, tint);
    }
    for (const tk of targets) setTimeout(() => playAt(themeFile(theme, "impact", item), tk, { scale: 1.4, tint }), 600);
    return;
  }
  if (activity.type === "utility" || activity.type === "enchant") {
    if (targets.length && activity.range?.units !== "self") {
      for (const tk of targets) playAt(themeFile(theme, "impact", item), tk, { scale: 1.4, tint });
    } else playAt(themeFile(theme, "buff", item), source, { scale: 1.8, tint });
  }
}

export function endDomainAnimation(actor, openingId, sceneId) {
  if (!globalThis.Sequencer?.EffectManager || !actor) return;
  // Include the names used by pre-1.97 saves to clean up legacy persistent effects.
  const names = [`jjk5e-domain-${actor.id}`, `jjk5e-domain-burst-${actor.id}`];
  if (openingId) names.push(`jjk5e-domain-${openingId}`, `jjk5e-domain-burst-${openingId}`, `jjk5e-domain-area-${openingId}`);
  for (const name of names) {
    try { Promise.resolve(Sequencer.EffectManager.endEffects({ name, ...(sceneId && { sceneId }) })).catch(err => reportError("domain animation", err)); }
    catch (err) { reportError("domain animation", err); }
  }
}

export function animateBlackFlash(actor) {
  if (!animOn()) return;
  const source = tokenOf(actor);
  const target = [...game.user.targets][0] ?? source;
  playAt(animPath(ANIM.blackFlash), target, { scale: 2.5 });
  playAt(animPath(ANIM.blackFlash2), target, { scale: 2 });
}
