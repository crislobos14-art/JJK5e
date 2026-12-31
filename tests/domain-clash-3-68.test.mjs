// 3.68: the two domains of a clash share the ground, a clash goes on by the clock of the world, and the inside of a domain can be a separate space.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";
import { clashFront, clashGround, clashing } from "../scripts/jjk-clash-front.mjs";
import { wallInside } from "../scripts/jjk5e-domain-space.mjs";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game ??= { i18n: { lang: "en" }, settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => null }, user: { id: "u", isGM: false } };
const fx = await import("../scripts/jjk-fx.mjs");

const RECT = { x: 0, y: 0, width: 4000, height: 3000 }, near = (a, b, by = 0.02) => assert.ok(Math.abs(a - b) <= by * b, `${a} ~ ${b}`);
const area = (p) => { let sum = 0; for (let i = 0; i + 3 < p.length; i += 2) sum += p[i] * p[i + 3] - p[i + 2] * p[i + 1]; return Math.abs(sum) / 2; };
const side = (x, y, role, lost = 0, extra = {}) => ({ open: true, sceneId: "s", x, y, radius: 120 - lost, openingRadius: 120, clash: { role, resolved: false }, ...extra });

test("Each domain keeps its side of the front, and the loser's ground is its own shrinking circle", () => {
  const at = (lost) => { const a = side(1900, 1500, "winner"), b = side(2100, 1500, "loser", lost); return clashGround(a, b, clashFront(a, b), { rect: RECT, perFoot: 10 }); }, circle = (feet) => Math.PI * (feet * 10) ** 2;
  assert.deepEqual(clashFront(side(1900, 1500), side(2100, 1500)), { x: 2000, y: 1500, nx: 1, ny: 0 });
  // At first half of the ground each; then the loser's circle closes and the other domain fills what it leaves.
  const start = at(0); near(area(start.inner), circle(120) / 2 + 100 * 2400, 0.03); near(area(start.inner) + area(start.outer), circle(120) + 200 * 2390, 0.03);
  for (const lost of [15, 60, 90]) { const g = at(lost); assert.ok(area(g.inner) < area(start.inner)); near(area(g.outer), circle(120) - area(g.inner), lost < 20 ? 0.12 : 0.02); }
  const far = side(3500, 1500, "loser", 100), a = side(1900, 1500, "winner"), enclave = clashGround(a, far, clashFront(a, far), { rect: RECT, perFoot: 10 });
  near(area(enclave.inner), circle(20)); near(area(enclave.outer), circle(120));
  for (const g of [start, enclave]) for (const p of [g.inner, g.outer]) { assert.deepEqual(p.slice(0, 2), p.slice(-2), "closed"); assert.ok(p.every((v, i) => Number.isInteger(v) && v >= 0 && v <= (i % 2 ? RECT.height : RECT.width)), "inside the map"); }
  // The same place: one side each all the same. A picture cannot be cut askew.
  assert.deepEqual(clashFront(side(5, 5), side(5, 5)), { x: 5, y: 5, nx: 1, ny: 0 }); assert.deepEqual(clashFront(side(0, 0), side(100, -300), { square: true }), { x: 50, y: -150, nx: 0, ny: -1 });
});

test("Only two domains that clash with each other share the picture", () => {
  const pair = (over = {}, other = {}) => [side(0, 0, "winner", 0, { clash: { role: "winner", with: "b", resolved: false }, ...over }), side(9, 9, "loser", 0, { clash: { role: "loser", with: "a", resolved: false }, ...other })];
  assert.equal(clashing(...pair(), "a", "b"), true);
  for (const [over, other] of [[{ open: false }], [{ sceneId: "t" }], [{ levelId: "up" }], [{ clash: null }], [{ clash: { with: "c" } }], [{}, { clash: { with: "a", resolved: true } }], [{ clash: { with: ["b"], multi: true } }]]) assert.equal(clashing(...pair(over, other), "a", "b"), false);
});

/** A scene that keeps drawings and tiles, with two open domains. */
function board({ picture = null } = {}) {
  let made = 0; const store = { Drawing: [], Tile: [] }, states = {}, flags = {};
  const scene = { id: "s", grid: { size: 100, distance: 5 }, dimensions: { sceneRect: RECT }, tokens: [], regions: new Map(), get drawings() { return store.Drawing; }, get tiles() { return store.Tile; },
    createEmbeddedDocuments: async (type, rows) => rows.map((r) => { const d = { ...structuredClone(r), id: `${type}${++made}` }; store[type].push(d); return d; }),
    updateEmbeddedDocuments: async (type, rows) => { for (const { _id, ...r } of rows) Object.assign(store[type].find((d) => d.id === _id), structuredClone(r)); },
    deleteEmbeddedDocuments: async (type, ids) => { store[type] = store[type].filter((d) => !ids.includes(d.id)); } };
  scene.regions[Symbol.iterator] = function () { return this.values(); };
  const actors = Object.fromEntries(["a", "b"].map((uuid) => [uuid, { uuid, items: [], getFlag: (_ns, key) => (key === "domainState" ? states[uuid] : flags[uuid]?.[key]) }]));
  for (const [uuid, x] of [["a", 1500], ["b", 2300]]) { states[uuid] = { open: true, sceneId: "s", x, y: 1500, radius: 50, openingRadius: 50 }; scene.regions.set(`R${uuid}`, { id: `R${uuid}`, documentName: "Region", parent: scene, shapes: [{ type: "circle", x, y: 1500, radius: 1000 }], flags: { jjk5e: { domain: uuid } } }); }
  if (picture) flags[picture] = { domainBackdrop: "own", domainPicture: { src: "worlds/x/sky.webp", alpha: 1 } };
  Object.assign(game, { user: { id: "gm", isGM: true }, users: { activeGM: { id: "gm", isSelf: true } }, scenes: [scene], modules: { get: () => null }, settings: { get: () => { throw new Error("unset"); } } });
  globalThis.fromUuidSync = (uuid) => actors[uuid] ?? null;
  const redraw = (...who) => Promise.all(who.map((x) => fx.syncClashPicture(actors[x])));
  return { scene, states, redraw, of: (uuid) => [...store.Drawing, ...store.Tile].filter((d) => d.flags.jjk5e.domain === uuid), fronts: () => store.Drawing.filter((d) => d.flags.jjk5e.clashFront) };
}
test("The backdrops are cut when the clash begins, follow the loser each round and are whole again when it ends", async () => {
  const { states, redraw, of, fronts } = board();
  Object.assign(states.a, { clash: { with: "b", role: "winner", resolved: false } }); Object.assign(states.b, { clash: { with: "a", role: "loser", resolved: false } });
  await redraw("a", "b");
  assert.deepEqual([of("a").length, of("b").length, fronts().length], [1, 1, 1], "one drawing each and one front, however many times it is asked");
  assert.deepEqual([of("a")[0].shape.type, of("b")[0].shape.type, fronts()[0].flags.jjk5e.clashFront], ["p", "p", "a|b"]);
  assert.equal(of("b")[0].sort > of("a")[0].sort, true);
  const before = of("b")[0].shape.width; states.b.radius = 35; await redraw("b");
  assert.deepEqual([of("b")[0].shape.width < before, of("b").length, fronts().length], [true, 1, 1]);
  const id = of("a")[0].id; delete states.b.open; states.a.clash.resolved = true; await redraw("a", "b");
  assert.deepEqual([of("a").map((d) => [d.id, d.shape.type, d.shape.width]), fronts().length], [[[id, "e", 2000]], 0]);
});
test("A picture of the table stays whole under the other domain, or shows only what its own still holds", async () => {
  for (const [picture, whole] of [["a", true], ["b", false]]) {
    const { states, redraw, of } = board({ picture });
    Object.assign(states.a, { clash: { with: "b", role: "winner", resolved: false } }); Object.assign(states.b, { radius: 20, clash: { with: "a", role: "loser", resolved: false } });
    await redraw("a", "b");
    const [tile] = of(picture);
    assert.deepEqual([of(picture).length, tile.texture.src, tile.width], [1, "worlds/x/sky.webp", whole ? 2000 : 800]);
    states.a.open = states.b.open = false; await redraw("a", "b");
  }
});

test("Outside a combat the clock of the world moves the clash; in one, its rounds do", { skip }, () => {
  for (const [midi, player] of [[true, false], [false, true]]) {
    const out = run(`const res = {}, st = (x) => x.flags.jjk5e.domainState, open = async (x) => { const i = x.items.find((k) => k.flags.jjk5e?.domainActivity); await use(i.system.activities.get(i.flags.jjk5e.domainActivity)); await calm(12); }, clock = async (s) => { await w.game.time.advance(s); await calm(12); };
      const caster = (name, x, refinement) => { const a = addCharacter(w, { name, level: 18, ce: 200, hp: 200, items: docs("techniques").filter((d) => d.flags?.jjk5e?.technique === "Shrine"), flags: { jjk5e: { technique: "Shrine", refinement } } }); w.foundryExtra.placeToken(a, { x, y: 1000, disposition: refinement > 50 ? 1 : -1 }); return a; };
      const [a, b] = [caster("Strong", 1000, 75), caster("Weak", 1300, 5)]; w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); await open(a); await open(b); const see = () => [st(b)?.clash?.role ?? null, st(b)?.clash?.rounds ?? null, st(b)?.radius ?? null];
      res.start = see(); await clock(5); res.five = see(); await clock(1); res.six = see(); const c = await w.startCombat(a, b); const now = see(); await clock(12); res.fight = JSON.stringify(see()) === JSON.stringify(now); await c.delete?.(); w.game.combats?.delete?.(c.id); if (w.game.combat) w.game.combat = null; await calm(); await clock(6); res.after = see(); await clock(12); res.end = [!!st(b)?.open, !!st(a)?.open, a.flags.jjk5e.refinement > 75]; return res;`, midi, player);
    assert.deepEqual(out.start, ["loser", 3, 175]); assert.deepEqual([out.five, out.six, out.fight], [["loser", 3, 175], ["loser", 2, 160], true]); assert.equal(out.after[1] < 2, true); assert.deepEqual(out.end, [false, true, true]);
  }
});

test("With the setting on, the walls inside a domain are gone while it is open and come back as they were", { skip }, () => {
  assert.deepEqual([[0, 0, 5, 5], [0, 0, 50, 0], [40, 40, 50, 50]].map((c) => wallInside(c, [{ x: 0, y: 0, r: 10 }])), [true, false, false]);
  for (const on of [true, false]) {
    const out = run(`const res = {}, scene = w.foundryExtra.scene, [a] = kit("Shrine", [], { level: 18 }); await w.game.settings.set("jjk5e", "domainSpace", ${on});
      const [door, crossing] = await scene.createEmbeddedDocuments("Wall", [{ c: [1000, 900, 1400, 900], move: 20, sight: 20, light: 20, sound: 20, door: 1, ds: 2 }, { c: [1000, 900, 90000, 900], move: 20, sight: 10, light: 20, sound: 0, door: 0, ds: 0 }]), see = (x) => ["move", "sight", "light", "sound", "door", "ds"].map((k) => scene.walls.get(x.id)[k]);
      const i = a.items.find((k) => k.flags.jjk5e?.domainActivity); await use(i.system.activities.get(i.flags.jjk5e.domainActivity)); await calm(12); res.open = [see(door), see(crossing)]; await api.closeDomain?.(a) ?? await api.domainClosed(a); await calm(12); res.closed = [see(door), see(crossing), !!a.flags.jjk5e.domainState?.open]; return res;`, true, false);
    assert.deepEqual(out, { open: [on ? [0, 0, 0, 0, 0, 0] : [20, 20, 20, 20, 1, 2], [20, 10, 20, 0, 0, 0]], closed: [[20, 20, 20, 20, 1, 2], [20, 10, 20, 0, 0, 0], false] });
  }
});
