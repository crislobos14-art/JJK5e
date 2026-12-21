// Animated domain floor, clash geometry and Sequencer integration.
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
  assert.equal(layers[1].size, 1400 * 0.98, "the animated rim stays just inside the barrier");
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
  const [a, b] = [{ x: 0, y: 0, radius: 45 }, { x: 600, y: 0, radius: 5 }];
  assert.deepEqual(fx.clashPoint([a, b], 20), { x: 550, y: 0 }, "the strike falls in both radii");
  assert.deepEqual(fx.clashPoint([b, a], 20), { x: 550, y: 0 });
});

test("backdrop opacity is configurable and clamped", () => {
  assert.equal(fx.backdropDrawing(region, "t.webp", 0.35).fillAlpha, 0.35);
  assert.equal(fx.backdropDrawing(region, "t.webp", 4).fillAlpha, 1);
  assert.equal(fx.backdropDrawing(region, "t.webp").fillAlpha, 0.86, "old default when no value is given");
});

function visualFixture() {
  const scene = { id: "s", dimensions: { sceneRect: { x: 100, y: 100, width: 800, height: 600 } },
    grid: { size: 100, distance: 5 }, regions: new Map(), tokens: [] };
  const plays = [], ended = [];
  game.user = { id: "gm", isGM: true };
  game.modules = { get: (name) => name === "sequencer" ? { active: true } : null };
  game.settings = { get: () => { throw new Error("unset"); } };
  globalThis.canvas = { scene, level: { id: "roof" } };
  globalThis.Sequencer = { EffectManager: { endEffects: (filter) => ended.push(filter) } };
  globalThis.Sequence = class {
    sections = [];
    wait(delay) { this.sections.push({ delay }); }
    effect() {
      const section = {};
      this.sections.push(section);
      return new Proxy({}, { get: (_target, method, proxy) => (...args) => { section[method] = args; return proxy; } });
    }
    play() { plays.push(this.sections); }
  };
  return { scene, plays, ended };
}

test("the floor is masked to the true polygon, follows all region levels and ends on the original scene", async () => {
  const { scene, plays, ended } = visualFixture();
  const zone = { ...region, uuid: "Scene.s.Region.R1", parent: scene, levels: ["roof", "second"],
    shapes: [{ type: "polygon", points: [100, 100, 700, 100, 900, 600, 100, 700] }] };
  scene.regions.set(zone.id, zone);
  await fx.syncDomainFloor(zone);
  assert.equal(plays[0].length, 2, "a clipped barrier has no wall ring on the map (2.34)");
  for (const layer of plays[0]) {
    assert.deepEqual(layer.mask, [zone]);
    assert.deepEqual(layer.tieToDocuments, [zone]);
    assert.deepEqual(layer.onLevels, [zone.levels]);
    assert.ok(layer.belowTokens && layer.persist);
  }
  globalThis.canvas = { scene: { id: "other" } };
  scene.regions.delete(zone.id);
  await fx.syncDomainFloor(zone, true);
  assert.equal(plays.length, 1);
  assert.deepEqual(ended.slice(-3).filter((e) => plays[0].some((l) => l.name[0] === e.name)), plays[0].map((layer) => ({ name: layer.name[0], sceneId: scene.id })));
});

test("a clash builds two bounded surges and a short shared impact without revealing hidden casters", () => {
  const { scene, plays } = visualFixture();
  const makeCaster = (uuid, tech, x) => {
    const token = { uuid: `Scene.s.Token.${uuid}`, x: x - 50, y: 350, elevation: 25 };
    scene.tokens.push(token);
    const state = { open: true, x, y: 400, radius: 45, sceneId: scene.id, tokenUuid: token.uuid, levelId: "roof" };
    return { uuid, getFlag: (_namespace, key) => key === "technique" ? tech : state };
  };
  const a = makeCaster("a", "Ten Shadows", 150);
  const b = makeCaster("b", "Limitless", 750);
  fx.animateDomainClash(scene, [a, b]);
  assert.equal(plays.length, 1);
  const [left, right, pause, impact, wave, rivalRing] = plays[0];
  assert.notDeepEqual(left.tint, right.tint, "each technique contributes its own palette");
  assert.deepEqual(left.moveTowards[0], { x: 450, y: 400 });
  assert.equal(pause.delay, 640);
  assert.deepEqual(impact.atLocation[0], left.moveTowards[0]);
  assert.ok([left, right, impact, wave, rivalRing].every((layer) => layer.belowTokens && !layer.persist && layer.onLevels[0] === "roof"));
  const px = left.atLocation[0].x;
  assert.ok(px - left.size[0] / 2 >= 100, "the foreground surge fits the map edge");
  assert.ok(pause.delay + wave.duration[0] < 2000, "the entire scene effect ends quickly");
  scene.tokens[1].hidden = true;
  fx.animateDomainClash(scene, [a, b]);
  assert.equal(plays.length, 1);
});

test("both actors report the clash but listeners hear one impact on the relevant level", async (t) => {
  const { scene } = visualFixture();
  const sounds = [];
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.foundry = { audio: { AudioHelper: { play: ({ src }) => { sounds.push(src); return Promise.resolve(null); } } } };
  const actors = new Map(), states = new Map();
  for (const uuid of ["first", "second"]) {
    const token = { uuid: `Scene.s.Token.${uuid}` };
    scene.tokens.push(token);
    states.set(uuid, { sceneId: scene.id, open: true, tokenUuid: token.uuid, levelId: "roof", openingId: `opening-${uuid}` });
    const actor = { uuid, getFlag: (_ns, key) => key === "domainState" ? states.get(uuid) : null };
    actors.set(uuid, actor);
    fx.onActorUpdate(actor, { flags: { jjk5e: { domainState: {} } } });
  }
  globalThis.fromUuidSync = (uuid) => actors.get(uuid);
  const updateClash = (id, secondHidden = false) => {
    scene.tokens[1].hidden = secondHidden;
    for (const [uuid, state] of states) {
      state.clash = id ? { id, with: [uuid === "first" ? "second" : "first"] } : null;
      fx.onActorUpdate(actors.get(uuid), { flags: { jjk5e: { domainState: {} } } });
    }
  };
  updateClash("hidden", true);
  t.mock.timers.tick(640);
  assert.equal(sounds.filter((src) => src.endsWith("domain-clash.ogg")).length, 0);
  updateClash(null);
  globalThis.canvas.level.id = "basement";
  updateClash("other-level");
  t.mock.timers.tick(640);
  assert.equal(sounds.filter((src) => src.endsWith("domain-clash.ogg")).length, 0);
  updateClash(null);
  globalThis.canvas.level.id = "roof";
  updateClash("visible");
  assert.equal(sounds.filter((src) => src.endsWith("domain-clash.ogg")).length, 0, "impact audio is delayed");
  t.mock.timers.tick(640);
  assert.equal(sounds.filter((src) => src.endsWith("domain-clash.ogg")).length, 1);
});

test("sweep removes an orphan floor and pre-2.29.4 cracks on their own scene", async () => {
  const { scene, ended } = visualFixture();
  scene.regions.set("kept", {});
  const names = [fx.floorName("lost", "core"), "jjk5e-domain-clash-legacy", fx.floorName("kept", "wall"), "other-module-effect"];
  globalThis.Sequencer.EffectManager.getEffects = (filter) => {
    assert.equal(filter.sceneId, scene.id);
    // Sequencer returns the viewed scene's effects whatever sceneId is asked: another scene's lost floor stays.
    return [...names.map((name) => ({ data: { name, sceneId: scene.id } })), { data: { name: fx.floorName("lost", "wave"), sceneId: "viewed" } }];
  };
  await fx.sweepBackdrops([scene]);
  assert.deepEqual(ended, names.slice(0, 2).map((name) => ({ sceneId: scene.id, name })));
});

test("closing during playback or a partial Sequencer failure cleans only that zone's layers", async t => {
  t.mock.method(console, "warn", () => {});
  for (const failed of [false, true]) {
    const { scene, ended } = visualFixture();
    const zone = { ...region, parent: scene, uuid: "Scene.s.Region.R1" };
    scene.regions.set(zone.id, zone);
    globalThis.Sequence.prototype.play = async () => {
      ended.length = 0;
      if (failed) throw new Error("media interrupted");
      scene.regions.delete(zone.id);
    };
    await fx.syncDomainFloor(zone);
    assert.deepEqual(ended, ["core", "wall", "wave"].map(layer => ({
      name: fx.floorName(zone.id, layer), sceneId: scene.id
    })));
  }
});

test("closing a domain interrupts a blocked persistent sequence and cleans media arriving after deletion",async()=>{
  const {scene,ended}=visualFixture();
  const zone={...region,parent:scene,uuid:"Scene.s.Region.R1"};
  scene.regions.set(zone.id,zone);
  let start,finish;
  const ready=new Promise(r=>{start=r;});
  globalThis.Sequence.prototype.play=()=>new Promise(r=>{finish=r;start();});
  const opening=fx.syncDomainFloor(zone);
  await ready;
  scene.regions.delete(zone.id);
  ended.length=0;
  let timer;
  try {
    await Promise.race([Promise.all([opening,fx.syncDomainFloor(zone,true)]),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("blocked close")),500);})]);
    assert.deepEqual(ended.map(e=>e.name),["core","wall","wave"].map(layer=>fx.floorName(zone.id,layer)));
  } finally {clearTimeout(timer);finish();}
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(ended.length,6);
  assert.ok(ended.every(e=>e.sceneId===scene.id));
});

test("reopening a clipped scene with the right two layers does not restart the domain",async()=>{
  const {scene,plays,ended}=visualFixture();
  const zone={...region,parent:scene,shapes:[{type:"polygon",points:[0,0,500,0,200,600]}]};
  scene.regions.set(zone.id,zone);
  globalThis.Sequencer.EffectManager.getEffects=({name})=>name.endsWith("-wall")?[]:[{}];
  await fx.syncDomainFloor(zone,false,{keep:true});
  assert.equal(plays.length+ended.length,0);
});

test("Sequencer: async collections from the current scene keep existing layers",async()=>{
  const {scene,plays,ended}=visualFixture();
  const zone={...region,parent:scene};
  scene.regions.set(zone.id,zone);
  globalThis.Sequencer.EffectManager.getEffects=async()=>new Set([{data:{sceneId:scene.id}}]);
  await fx.syncDomainFloor(zone,false,{keep:true});
  assert.equal(plays.length+ended.length,0);
});
