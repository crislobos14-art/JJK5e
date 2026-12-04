import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.Hooks ??= { once() {}, on() {} };
const settings = new Map([["animations", true], ["techniqueFX", "auto"]]);
let sequencerActive = true;
globalThis.game = {
  i18n: { lang: "es" },
  settings: { get: (ns, key) => { if (!settings.has(key)) throw new Error("unset"); return settings.get(key); } },
  modules: { get: (id) => (id === "sequencer" ? { active: sequencerActive } : { active: false, api: {} }) },
  users: [{ id: "gm", isGM: true }, { id: "u1", isGM: false }],
  user: { id: "u1", isGM: false }
};
globalThis.foundry = { utils: { hasProperty: () => false } };

// Minimal Sequencer: records every effect and its calls.
const played = [];
class Eff {
  constructor() { this.calls = {}; }
  rec(name, ...args) { this.calls[name] = args; return this; }
}
for (const m of ["file", "atLocation", "stretchTo", "missed", "scaleToObject", "size", "forUsers", "tint", "belowTokens", "onLevels", "delay", "fadeIn", "fadeOut", "playbackRate"]) {
  Eff.prototype[m] = function (...a) { return this.rec(m, ...a); };
}
globalThis.Sequence = class { constructor() { this.effects = []; } effect() { const e = new Eff(); this.effects.push(e); return e; } play() { played.push(this.effects); } };

const fx = await import("../scripts/jjk-fx.mjs");
const choreo = await import("../scripts/jjk-fx-choreo.mjs");
const { FX_TABLE } = await import("../scripts/jjk-fx-table.mjs");

const packActivityIds = () => {
  const ids = new Set();
  for (const f of fs.readdirSync(path.join(ROOT, "data")).filter((n) => n.endsWith(".json"))) {
    const docs = JSON.parse(fs.readFileSync(path.join(ROOT, "data", f), "utf8")).documents ?? [];
    for (const d of docs) for (const id of Object.keys(d.system?.activities ?? {})) ids.add(id);
  }
  return ids;
};

test("the new light shapes exist as files and in the table", () => {
  for (const s of ["beam", "rain", "streak", "flare"]) {
    assert.ok(FX_TABLE.shapes.includes(s), s);
    assert.ok(fs.statSync(path.join(ROOT, "effects", `${s}.webm`)).size > 1000, `${s}.webm`);
  }
});

test("every choreographed activity exists in the packs and every step uses a known shape", () => {
  const ids = packActivityIds();
  for (const [id, c] of Object.entries(choreo.CHOREO)) {
    assert.ok(ids.has(id), `activity ${id} missing from the packs`);
    for (const [moment, steps] of Object.entries(c)) {
      assert.ok(["cast", "hit", "miss", "target", "area"].includes(moment), `${id}: moment ${moment}`);
      for (const s of steps) {
        assert.ok(FX_TABLE.shapes.includes(s.shape), `${id}.${moment}: ${s.shape}`);
        assert.ok(["source", "target", "between", "area"].includes(s.at), `${id}.${moment}: at ${s.at}`);
        if (s.color) assert.match(s.color, /^#[0-9a-f]{6}$/i);
      }
    }
  }
});

test("lookup by activity, uuid or id; unknown activities have none", () => {
  assert.ok(choreo.choreoFor({ id: "LightBeamAct0001" }));
  assert.ok(choreo.choreoFor("Actor.a.Item.b.Activity.LightBeamAct0001"));
  assert.ok(choreo.choreoFor({ uuid: "Item.x.Activity.2gksxrFeEWdqmcnT" }));
  assert.equal(choreo.choreoFor({ id: "nope" }), null);
  assert.equal(choreo.choreoFor({ id: "toString" }), null);
  assert.equal(choreo.choreoFor(null), null);
  assert.ok(choreo.hasMoment("DoKKYxnV31QiXUSk", "area"));
  assert.ok(!choreo.hasMoment("LWbfaI1BvAmLEHo5", "area"));
});

test("light and dark constructs differ only by ink", () => {
  const light = choreo.stepsFor({ id: "LWbfaI1BvAmLEHo5" }, "hit");
  const dark = choreo.stepsFor({ id: "2gksxrFeEWdqmcnT" }, "hit");
  assert.equal(light.length, dark.length);
  assert.equal(light[0].color, choreo.LIGHT);
  assert.equal(dark[0].color, choreo.DARK);
});

test("a beam stretches caster → target, and plays on the target when they overlap", () => {
  played.length = 0;
  const source = { center: { x: 0, y: 0 }, document: { hidden: false } };
  const target = { center: { x: 300, y: 0 } };
  const n = fx.runChoreo(choreo.stepsFor({ id: "LightBeamAct0001" }, "hit"), { source, target });
  assert.equal(n, 3);
  const beam = played[0][0];
  assert.equal(beam.calls.file[0], "modules/jjk5e/effects/beam.webm");
  assert.equal(beam.calls.stretchTo[0], target);
  assert.equal(beam.calls.tint[0], choreo.LIGHT);
  assert.ok(!beam.calls.forUsers, "visible caster: everyone sees it");
  assert.equal(played[0][1].calls.delay[0], 260);

  played.length = 0;
  fx.runChoreo(choreo.stepsFor({ id: "LightBeamAct0001" }, "miss"), { source, target: { center: { x: 0, y: 0 } } });
  assert.ok(!played[0][0].calls.stretchTo, "no 0-px stretch");
});

test("a hidden caster's effects are GM-only; area steps are sized to the zone", () => {
  played.length = 0;
  const source = { center: { x: 0, y: 0 }, document: { hidden: true } };
  fx.runChoreo(choreo.stepsFor("DoKKYxnV31QiXUSk", "area"), { source, area: { x: 500, y: 500, r: 200 } });
  const rain = played[0][0];
  assert.deepEqual(rain.calls.forUsers[0], ["gm"]);
  assert.deepEqual(rain.calls.atLocation[0], { x: 500, y: 500 });
  assert.deepEqual(rain.calls.size[0], { width: 400, height: 400 });
});

test("nothing plays with effects off, animations off or without Sequencer", () => {
  const steps = choreo.stepsFor({ id: "LWbfaI1BvAmLEHo5" }, "hit");
  const args = { source: { center: { x: 0, y: 0 } }, target: { center: { x: 100, y: 0 } } };
  settings.set("techniqueFX", "off");
  assert.equal(fx.runChoreo(steps, args), 0);
  settings.set("techniqueFX", "own"); settings.set("animations", false);
  assert.equal(fx.runChoreo(steps, args), 0);
  settings.set("animations", true); sequencerActive = false;
  assert.equal(fx.runChoreo(steps, args), 0);
  assert.equal(fx.hasChoreo({}, { id: "LWbfaI1BvAmLEHo5" }), false);
  sequencerActive = true; settings.set("techniqueFX", "auto");
  assert.equal(fx.hasChoreo({}, { id: "LWbfaI1BvAmLEHo5" }), true);
  assert.equal(fx.hasChoreo({}, { id: "other" }), false);
});

test("an area remembers the activity that placed it", () => {
  assert.equal(fx.areaOrigin({ flags: { dnd5e: { origin: "Item.x.Activity.DoKKYxnV31QiXUSk" } } }), "Item.x.Activity.DoKKYxnV31QiXUSk");
  assert.equal(fx.areaOrigin({ flags: {} }), null);
  // dnd5e 6 Regions: the activity is in flags.dnd5e.activity and origin is the caster's token.
  assert.equal(fx.areaOrigin({ flags: { dnd5e: { activity: "Actor.a.Item.b.Activity.DoKKYxnV31QiXUSk", origin: "Scene.s.Token.t" } } }), "Actor.a.Item.b.Activity.DoKKYxnV31QiXUSk");
  assert.equal(fx.areaOrigin({ flags: { dnd5e: { origin: "Scene.s.Token.t" } } }), null);
});
