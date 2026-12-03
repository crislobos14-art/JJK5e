// 2.29: animated domain floor and clash geometry (pure helpers of jjk-fx.mjs).
import assert from "node:assert/strict";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game ??= { i18n: { lang: "en" }, settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => null }, user: { id: "u", isGM: false } };
const fx = await import("../scripts/jjk-fx.mjs");

const region = { id: "R1", shapes: [{ type: "circle", x: 1000, y: 800, radius: 700 }], flags: { jjk5e: { domain: "Actor.a", openingId: "o" } } };

test("floor layers cover the zone under the tokens, tinted by technique", () => {
  const layers = fx.domainFloorLayers(region, { color: "#123456", shape: "vortex" });
  assert.deepEqual(layers.map((l) => l.layer), ["core", "wall", "wave"]);
  assert.ok(layers.every((l) => l.at.x === 1000 && l.at.y === 800 && l.color === "#123456"));
  assert.equal(layers[1].size, 1400 * 1.04, "the wall sits on the barrier edge");
  assert.match(layers[0].file, /vortex\.webm$/);
  assert.equal(fx.floorName("R1", "core"), "jjk5e-domain-floor-R1-core");
  assert.deepEqual(fx.domainFloorLayers({ shapes: [] }), []);
});

test("clipped polygons use their bounding circle", () => {
  const c = fx.zoneCircle({ shapes: [{ type: "polygon", points: [0, 0, 400, 0, 400, 200, 0, 200] }] });
  assert.deepEqual(c, { x: 200, y: 100, r: 200 });
});

test("clash meets at the midpoint; the name is stable whatever the order", () => {
  const g = fx.clashGeometry({ x: 0, y: 0, color: "#111111" }, { x: 600, y: 800 });
  assert.deepEqual(g.mid, { x: 300, y: 400 });
  assert.equal(g.dist, 1000);
  assert.equal(g.b.color, "#c41e3a");
  assert.equal(fx.clashName(["Actor.b", "Actor.a"]), fx.clashName(["Actor.a", "Actor.b"]));
  assert.equal(fx.clashGeometry({ x: 0 }, { x: 1, y: 1 }), null);
});

test("backdrop opacity is configurable and clamped", () => {
  assert.equal(fx.backdropDrawing(region, "t.webp", 0.35).fillAlpha, 0.35);
  assert.equal(fx.backdropDrawing(region, "t.webp", 4).fillAlpha, 1);
  assert.equal(fx.backdropDrawing(region, "t.webp").fillAlpha, 0.86, "old default when no value is given");
});
