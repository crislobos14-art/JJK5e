/**
 * JJK5e — where the areas go (3.70 and 3.71). dnd5e 6 places cones, lines and walls loose at the pointer, always to the right, and only the wheel
 * turns them. Those that come from whoever uses them start here at the edge of their token and turn towards the pointer; the others stay where
 * they are while Alt is held, and turn towards it. jjk5e.js calls connectAim once.
 *
 * Flags read on items:
 *   aimFrom { activityId: "self" | "elsewhere" | { areas: activityId } }   it starts from its user although its range does not say so, or the other
 *                                                  way round: from a tool, a trap…; or from the area of another activity that is nearest to the
 *                                                  pointer (a volcano), which goes away with it. Without it, the range «Self» decides, except for a wall
 *   apart [activityId]                             each area that it places is a region of its own: dnd5e joins in one all the loose ones of a use
 *   followChoice [activityId]                      «you choose if the fog follows you or not»: asked when the area appears
 */
import { centredShape } from "./jjk5e-base.mjs";
import { askInk } from "./jjk5e-ink-forms.mjs";
const DEGREES = 180 / Math.PI;

/** Where a ray from the centre of a box goes out of it. `angle` in degrees. Pure. */
export function edgeOf({ x, y, width, height }, angle) {
  const cos = Math.cos(angle / DEGREES), sin = Math.sin(angle / DEGREES), far = Math.min(Math.abs(cos) > 1e-9 ? width / 2 / Math.abs(cos) : Infinity, Math.abs(sin) > 1e-9 ? height / 2 / Math.abs(sin) : Infinity);
  return { x: x + width / 2 + cos * far, y: y + height / 2 + sin * far };
}
/** The origin and the rotation of an area that starts from a box towards the pointer. `step`: the degrees that it jumps, 0 for none. Pure. */
export function aimedFrom(box, pointer, step = 0) {
  const raw = Math.atan2(pointer.y - (box.y + box.height / 2), pointer.x - (box.x + box.width / 2)) * DEGREES, rotation = ((step > 0 ? Math.round(raw / step) * step : raw) + 360) % 360;
  return { ...edgeOf(box, rotation), rotation };
}

/** The box nearest to a point. Pure. */
export const nearestBox = (boxes, at) => boxes.reduce((best, box) => { const far = Math.hypot(at.x - box.x - box.width / 2, at.y - box.y - box.height / 2); return !best || far < best.far ? { box, far } : best; }, null)?.box ?? null;
/** The other end of a cone or a line on the map, null for the rest. Pure. */
export function farEnd(area) {
  const s = [...(area?.shapes ?? [])][0], far = Number(s?.type === "cone" ? s.radius : s?.type === "line" ? s.length : NaN), angle = (Number(s?.rotation) || 0) / DEGREES;
  return Number.isFinite(far) ? { x: s.x + Math.cos(angle) * far, y: s.y + Math.sin(angle) * far } : null;
}

export function connectAim(d) {
  const { MODULE_ID: ID, t, esc, reportError, setting, actorToken, onHook, isActiveGM, viaTech, GM_EXTRA, TECH_ACTIONS } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const LONG = ["cone", "line", "ray"], told = new Set();
  const shapeOf = (activity) => CONFIG.DND5E?.areaTargetTypes?.[activity?.target?.template?.type]?.template;
  const origin = (activity) => flags(activity.item).aimFrom?.[activity.id] ?? (activity.range?.units === "self" && activity.target?.template?.type !== "wall" ? "self" : "elsewhere");
  /** Each of the areas that another activity of the same item has on the scene. */
  const areaBoxes = (activity, id) => { const uuid = activity.item.system?.activities?.get?.(id)?.uuid, size = Number(canvas.scene.grid?.size) || 100;
    return !uuid ? [] : [...(canvas.scene.regions ?? [])].filter((a) => a.flags?.dnd5e?.activity === uuid).flatMap((a) => [...a.shapes]).map((s) => centredShape(s, size)).filter((s) => Number.isFinite(s.x)).map((s) => { const r = Number(s.radius) || size / 2; return { x: s.x - r, y: s.y - r, width: 2 * r, height: 2 * r }; }); };
  const hint = (key) => { if (!told.has(key)) { told.add(key); ui.notifications.info(t(key)); } };

  Hooks.on("dnd5e.preCreateMeasuredTemplate", (activity, config) => {
    try {
      if (!config || !activity?.item?.flags?.[ID] || !LONG.includes(shapeOf(activity)) || !setting("aimAreas")) return;
      const from = origin(activity), token = docOf(activity.getUsageToken?.() ?? actorToken(activity.actor ?? activity.item.actor)), size = Number(token?.parent?.grid?.size) || 100;
      const boxes = from?.areas ? areaBoxes(activity, from.areas) : from === "self" && token && token.parent?.id === canvas?.scene?.id ? [{ x: token.x, y: token.y, width: (Number(token.width) || 1) * size, height: (Number(token.height) || 1) * size }] : [];
      config.jjkAim = { boxes };
      hint(!boxes.length ? "Aim.Wheel" : boxes.length > 1 ? "Aim.Nearest" : "Aim.Pointer");
    } catch (err) { reportError("aim", err); }
  });

  /** Gives Foundry's own placement where the area goes each time the pointer moves. Shift, which turns off the snap of Foundry, also turns off the steps. */
  async function place(wrapped, config) {
    const boxes = config?.jjkAim?.boxes, layer = canvas?.regions;
    if (!boxes || typeof layer?.placeRegions !== "function") return wrapped();
    const before = layer.placeRegions, own = Object.hasOwn(layer, "placeRegions");
    let held = null;
    const onMove = ({ shape, position, snap, event }) => {
      if (!LONG.includes(shape?.type)) return undefined;
      // Alt keeps the start where it is: of the areas to choose from, or of one that goes anywhere.
      const alt = !!(event?.altKey ?? event?.nativeEvent?.altKey);
      if (!boxes.length && !alt) return undefined;
      const box = !boxes.length ? { x: shape.x, y: shape.y, width: 0, height: 0 } : alt && held ? held : nearestBox(boxes, position), at = aimedFrom(box, position, snap === false ? 0 : 5);
      held = box;
      shape.move({ x: at.x, y: at.y }, { snap: false });
      shape.rotate(at.rotation - (Number(shape.rotation) || 0));
      return false;
    };
    layer.placeRegions = (data, options = {}) => before.call(layer, data, { ...options, onMove: (args) => onMove(args) ?? options.onMove?.(args) });
    try { return await wrapped(); } finally { if (own) layer.placeRegions = before; else delete layer.placeRegions; }
  }
  Hooks.once("ready", () => {
    const proto = globalThis.dnd5e?.canvas?.TemplatePlacement?.prototype ?? game.dnd5e?.canvas?.TemplatePlacement?.prototype;
    if (typeof proto?._place !== "function") return;
    // Midi-QOL wraps the same method as MIXED. A WRAPPER goes outside it: its live targeting stays, and the aim of this module is the one that counts.
    if (globalThis.libWrapper?.register) globalThis.libWrapper.register(ID, "game.dnd5e.canvas.TemplatePlacement.prototype._place", function (wrapped, ...args) { return place(() => wrapped(...args), this.config); }, "WRAPPER");
    else { const plain = proto._place; proto._place = function (...args) { return place(() => plain.apply(this, args), this.config); }; }
  });

  // dnd5e joins every loose area of a use in one region. Two orbs of Supernova are two explosions, and two volcanoes are two places.
  Hooks.on("dnd5e.createMeasuredTemplate", (activity, regions) => {
    try {
      if (Array.isArray(regions) && flags(activity?.item).apart?.includes?.(activity.id)) regions.splice(0, regions.length, ...regions.flatMap((region) => region.shapes.map((shape) => ({ ...foundry.utils.deepClone(region), shapes: [shape] }))));
    } catch (err) { reportError("aim", err); }
  });

  /* ---- «you choose if the fog follows you or not as part of the action to create it» ---- */
  const useOf = (area) => { try { return fromUuidSync(area?.flags?.dnd5e?.activity ?? ""); } catch { return null; } };
  onHook("createRegion", async (area, _options, userId) => {
    if (userId !== game.user?.id || !area?.flags?.dnd5e?.activity) return;
    const activity = useOf(area), from = activity && flags(activity.item).aimFrom?.[activity.id]?.areas;
    if (from) await viaTech("areaSpent", { areaUuid: area.uuid, actorUuid: (activity.actor ?? activity.item.actor).uuid });
    if (!flags(activity?.item).followChoice?.includes?.(activity.id)) return;
    const follows = await askInk({ title: activity.item.name, width: 420, icon: "fas fa-shoe-prints", action: t("Aim.Follows"), cancel: t("Aim.Stays"), content: `<p>${t("Aim.Ask", { item: esc(activity.item.name) })}</p>`, read: () => true });
    await viaTech("areaFollows", { areaUuid: area.uuid, actorUuid: (activity.actor ?? activity.item.actor).uuid, follows: !!follows });
  });
  GM_EXTRA.areaFollows = async ({ areaUuid, actorUuid, follows }) => {
    const area = await fromUuid(areaUuid).catch(() => null), activity = useOf(area), actor = activity?.actor ?? activity?.item?.actor;
    if (!isActiveGM() || actor?.uuid !== actorUuid || !flags(activity.item).followChoice?.includes?.(activity.id)) return false;
    const token = follows ? docOf(actorToken(actor)) : null;
    await area.update({ "attachment.token": token?.parent?.id === area.parent?.id ? token.id : null });
    return true;
  };
  /** «As the volcanoes erupt and disappear»: the one that the line comes from. */
  GM_EXTRA.areaSpent = async ({ areaUuid, actorUuid }) => {
    const area = await fromUuid(areaUuid).catch(() => null), activity = useOf(area), actor = activity?.actor ?? activity?.item?.actor, id = flags(activity?.item).aimFrom?.[activity?.id]?.areas, line = [...(area?.shapes ?? [])][0];
    if (!isActiveGM() || actor?.uuid !== actorUuid || !id || !line) return false;
    const uuid = activity.item.system.activities.get(id)?.uuid, size = Number(area.parent.grid?.size) || 100;
    const spent = [...area.parent.regions].find((a) => a.flags?.dnd5e?.activity === uuid && a.shapes.length === 1 && [...a.shapes].some((s) => { const at = centredShape(s, size); return Math.hypot(at.x - line.x, at.y - line.y) <= 1.5 * (Number(at.radius) || size / 2) + 1; }));
    if (spent) await spent.delete();
    return !!spent;
  };
  for (const name of ["areaFollows", "areaSpent"]) TECH_ACTIONS.add(name);
}
