// 3.70: a cone or a line that comes from its user starts at the edge of the token and turns towards the pointer.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { aimedFrom, connectAim, edgeOf } from "../scripts/jjk5e-aim.mjs";

const BOX = { x: 1000, y: 1000, width: 100, height: 100 };
const near = (a, b) => assert.ok(Object.keys(b).every((k) => Math.abs(a[k] - b[k]) < 1e-6), JSON.stringify([a, b]));
/** A shape of Foundry 14, with the two methods that its documentation gives. */
class Shape { constructor(data) { Object.assign(this, data); } move(at) { this.x = at.x; this.y = at.y; } rotate(angle) { this.rotation += angle; } }

/** The placement of dnd5e 6: it asks Foundry to place the area and returns what was placed. `pointer`: where the mouse goes, in order. */
function table({ midi = false, lib = true, on = true, scene = "scene1" } = {}) {
  const hooks = {}, said = [], log = [];
  const regions = Object.create({ async placeRegions(data, options) {
    const shape = new Shape({ x: 0, y: 0, rotation: 0, ...data[0].shapes[0] });
    for (const [x, y, snap = true] of table.pointer) { if (options.onMove?.({ shape, position: { x, y }, snap }) !== false) shape.move({ x, y }); options.onChange?.({ shape }); }
    return [{ ...shape }];
  } });
  class TemplatePlacement { constructor(config) { this.config = config; } async _place() { return canvas.regions.placeRegions(this.config.shapes.map((s) => ({ shapes: [s] })), { attachToToken: false }); } }
  const proto = TemplatePlacement.prototype, plain = proto._place;
  // Midi-QOL 14.7.5, with «Constrain Template Placement» off: the area stays at the pointer, and it targets as it moves.
  const withMidi = async function (wrapped) { const before = canvas.regions.placeRegions, own = Object.hasOwn(canvas.regions, "placeRegions"); canvas.regions.placeRegions = (data, options = {}) => before.call(canvas.regions, data, { ...options, onMove: ({ shape, position }) => { shape.move(position); return false; }, onChange: () => log.push("targets") });
    try { return await wrapped(); } finally { if (own) canvas.regions.placeRegions = before; else delete canvas.regions.placeRegions; } };
  const inner = midi ? function () { return withMidi.call(this, () => plain.call(this)); } : plain;
  proto._place = inner;
  Object.assign(globalThis, {
    canvas: { regions, scene: { id: scene } }, game: { dnd5e: { canvas: { TemplatePlacement } } }, dnd5e: undefined, ui: { notifications: { info: (x) => said.push(x) } },
    CONFIG: { DND5E: { areaTargetTypes: { cone: { template: "cone" }, line: { template: "ray" }, radius: { template: "emanation" }, cube: { template: "rect" } } } },
    Hooks: { on: (name, fn) => { (hooks[name] ??= []).push(fn); }, once: (name, fn) => { (hooks[name] ??= []).push(fn); } },
    libWrapper: lib ? { register: (_id, _path, fn) => { const was = proto._place; proto._place = function (...args) { return fn.call(this, was.bind(this), ...args); }; } } : undefined
  });
  connectAim({ MODULE_ID: "jjk5e", t: (key) => key, reportError: (label, err) => { throw err; }, setting: () => on, actorToken: () => ({ x: 1000, y: 1000, width: 1, height: 1, parent: { id: "scene1", grid: { size: 100 } } }) });
  for (const fn of hooks.ready) fn();
  return { said, log, async use(activity, ...pointer) {
    table.pointer = pointer;
    const config = { shapes: [{ type: globalThis.CONFIG.DND5E.areaTargetTypes[activity.target.template.type].template }] };
    for (const fn of hooks["dnd5e.preCreateMeasuredTemplate"]) fn(activity, config);
    const [shape] = await new TemplatePlacement(config)._place();
    return { x: shape.x, y: shape.y, rotation: ((shape.rotation % 360) + 360) % 360 };
  } };
}
const activity = (type, units = "self", jjk = {}) => ({ id: "act1", range: { units }, target: { template: { type } }, actor: {}, item: { flags: { jjk5e: jjk } } });

test("The edge of the token and the angle towards the pointer", () => {
  near(edgeOf(BOX, 0), { x: 1100, y: 1050 });
  near(edgeOf(BOX, 90), { x: 1050, y: 1100 });
  near(edgeOf(BOX, 45), { x: 1100, y: 1100 });
  near(edgeOf({ ...BOX, width: 200 }, 180), { x: 1000, y: 1050 });
  near(aimedFrom(BOX, { x: 1050, y: 300 }), { x: 1050, y: 1000, rotation: 270 });
  assert.equal(aimedFrom(BOX, { x: 1550, y: 1090 }, 5).rotation, 5);
  assert.equal(aimedFrom(BOX, { x: 1550, y: 1049 }, 5).rotation, 0);
  assert.equal(aimedFrom(BOX, { x: 1050, y: 1050 }).rotation, 0);
});

test("A cone follows the pointer around its user: to the front, to the right, behind", async () => {
  for (const options of [{}, { midi: true }, { lib: false }]) {
    const w = table(options), name = JSON.stringify(options), cone = activity("cone");
    for (const [pointer, at] of [[[1050, 100], { x: 1050, y: 1000, rotation: 270 }], [[1900, 1050], { x: 1100, y: 1050, rotation: 0 }], [[1050, 1900], { x: 1050, y: 1100, rotation: 90 }], [[100, 1050], { x: 1000, y: 1050, rotation: 180 }]]) near(await w.use(cone, [1900, 1900], pointer), at);
    near(await w.use(activity("line"), [1550, 1550]), { x: 1100, y: 1100, rotation: 45 });
    assert.deepEqual(w.said, ["Aim.Pointer"], name);
    assert.equal(w.log.length > 0, !!options.midi, name);
    assert.equal(Object.hasOwn(canvas.regions, "placeRegions"), false, name);
  }
});

test("Shift turns it freely, and without it the angle goes in steps of 5 degrees", async () => {
  const w = table();
  assert.equal((await w.use(activity("cone"), [1550, 1110])).rotation, 5);
  assert.ok(Math.abs((await w.use(activity("cone"), [1550, 1110, false])).rotation - 6.843) < 0.01);
});

test("What does not come from its user stays at the pointer: other ranges, other shapes, other modules, another scene, and the setting off", async () => {
  const free = { x: 1550, y: 1550, rotation: 0 };
  near(await table().use(activity("line", "ft"), [1550, 1550]), free);
  near(await table().use(activity("line", "self", { aimFrom: { act1: "elsewhere" } }), [1550, 1550]), free);
  near(await table().use(activity("cube"), [1550, 1550]), free);
  near(await table().use({ ...activity("cone"), item: { flags: {} } }, [1550, 1550]), free);
  near(await table({ scene: "other" }).use(activity("cone"), [1550, 1550]), free);
  near(await table({ on: false }).use(activity("cone"), [1550, 1550]), free);
  near(await table().use(activity("line", "spec", { aimFrom: { act1: "self" } }), [1550, 1550]), { x: 1100, y: 1100, rotation: 45 });
  const w = table(); await w.use(activity("line", "ft"), [0, 0]); assert.deepEqual(w.said, ["Aim.Wheel"]);
});

test("Every cone of the module starts at its user, and each line says where it starts", () => {
  const loose = [];
  for (const file of ["techniques", "feats"]) for (const item of JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${file}.json`, import.meta.url))).documents) for (const [id, a] of Object.entries(item.system?.activities ?? {})) {
    const aim = item.flags?.jjk5e?.aimFrom?.[id];
    if (["cone", "line"].includes(a.target?.template?.type) && (aim ?? (a.range?.units === "self" ? "self" : "elsewhere")) !== "self") loose.push(item.name);
  }
  assert.deepEqual(loose.sort(), ["Air Shatter", "Contractual Control", "Erupting Volcanoes", "Impasto Canvas", "Maximum: Love Train", "Wind Scythe"]);
});
