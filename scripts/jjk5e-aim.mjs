/**
 * JJK5e — aiming the cones and the lines (3.70). dnd5e 6 places them loose at the pointer, always to the right, and only the wheel turns them.
 * Those that come from whoever uses them start here at the edge of their token and turn towards the pointer. jjk5e.js calls connectAim once.
 *
 * Flag read on items:
 *   aimFrom { activityId: "self" | "elsewhere" }   it starts from its user although its range does not say so, or the other way round: from a tool,
 *                                                  a trap… Without it, the range «Self» decides
 */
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

export function connectAim(d) {
  const { MODULE_ID: ID, t, reportError, setting, actorToken } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, docOf = (token) => token?.document ?? token;
  const LONG = ["cone", "line", "ray"], told = new Set();
  const shapeOf = (activity) => CONFIG.DND5E?.areaTargetTypes?.[activity?.target?.template?.type]?.template;
  const startsFromUser = (activity) => (flags(activity.item).aimFrom?.[activity.id] ?? (activity.range?.units === "self" ? "self" : "elsewhere")) === "self";
  const hint = (key) => { if (!told.has(key)) { told.add(key); ui.notifications.info(t(key)); } };

  Hooks.on("dnd5e.preCreateMeasuredTemplate", (activity, config) => {
    try {
      if (!config || !activity?.item?.flags?.[ID] || !LONG.includes(shapeOf(activity)) || !setting("aimAreas")) return;
      const token = docOf(activity.getUsageToken?.() ?? actorToken(activity.actor ?? activity.item.actor));
      if (!startsFromUser(activity) || !token || token.parent?.id !== canvas?.scene?.id) return void hint("Aim.Wheel");
      const size = Number(token.parent.grid?.size) || 100;
      config.jjkAim = { x: token.x, y: token.y, width: (Number(token.width) || 1) * size, height: (Number(token.height) || 1) * size };
      hint("Aim.Pointer");
    } catch (err) { reportError("aim", err); }
  });

  /** Gives Foundry's own placement where the area goes each time the pointer moves. Shift, which turns off the snap of Foundry, also turns off the steps. */
  async function place(wrapped, config) {
    const box = config?.jjkAim, layer = canvas?.regions;
    if (!box || typeof layer?.placeRegions !== "function") return wrapped();
    const before = layer.placeRegions, own = Object.hasOwn(layer, "placeRegions");
    const onMove = ({ shape, position, snap }) => {
      if (!LONG.includes(shape?.type)) return undefined;
      const at = aimedFrom(box, position, snap === false ? 0 : 5);
      shape.move({ x: at.x, y: at.y }, { snap: false });
      shape.rotate(at.rotation - (Number(shape.rotation) || 0));
      return false;
    };
    layer.placeRegions = (data, options = {}) => before.call(layer, data, { ...options, onMove });
    try { return await wrapped(); } finally { if (own) layer.placeRegions = before; else delete layer.placeRegions; }
  }
  Hooks.once("ready", () => {
    const proto = globalThis.dnd5e?.canvas?.TemplatePlacement?.prototype ?? game.dnd5e?.canvas?.TemplatePlacement?.prototype;
    if (typeof proto?._place !== "function") return;
    // Midi-QOL wraps the same method as MIXED. A WRAPPER goes outside it: its live targeting stays, and the aim of this module is the one that counts.
    if (globalThis.libWrapper?.register) globalThis.libWrapper.register(ID, "game.dnd5e.canvas.TemplatePlacement.prototype._place", function (wrapped, ...args) { return place(() => wrapped(...args), this.config); }, "WRAPPER");
    else { const plain = proto._place; proto._place = function (...args) { return place(() => plain.apply(this, args), this.config); }; }
  });
}
