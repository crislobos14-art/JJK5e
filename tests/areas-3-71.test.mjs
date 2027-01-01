// 3.71: where the areas of every technique go. The general check of the cone of Rain of Light, on all the others.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";

const all = ["techniques", "feats", "class-features", "equipment"].flatMap((file) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${file}.json`, import.meta.url))).documents)
  .flatMap((item) => Object.entries(item.system?.activities ?? {}).filter(([, a]) => a.target?.template?.type).map(([id, a]) => ({ item: item.name, id, a, template: a.target.template, units: a.range?.units, flags: item.flags?.jjk5e ?? {} })));

test("An area at a point of the map is a sphere; only what surrounds a creature is an emanation, which dnd5e ties to its token", () => {
  // dnd5e 6 places «radius» as an emanation: over a token it stays tied to it, and it is measured from its edge.
  const around = [...new Set(all.filter((x) => x.template.type === "radius" && x.units !== "self" && !x.template.stationary).map((x) => x.item))].sort();
  assert.deepEqual(around, ["Army of the Dictator", "Drill Hair", "Glass Box", "Hair Pin", "Light Manipulation", "Maximum: Bites the Dust", "Maximum: Brutal Bombardment", "Mythical Beast Amber Release", "Power of Words", "Pseudo-Domain Constitution", "Teleport"]);
});

test("The ground that changes stays where it is, and a technique that is used anywhere is not tied to its user", () => {
  const find = (item, id) => all.find((x) => x.item === item && x.id === id);
  for (const item of ["Areal Transmute", "Collapse", "Hellscape", "Illusive Terrain", "Curtain", "Barrier Technique"]) assert.ok(all.filter((x) => x.item === item && x.template.type === "radius").every((x) => x.template.stationary), item);
  assert.deepEqual([find("Impasto Canvas", "QPAVOztx1gMeUXal")].map((x) => [x.units, x.template.type])[0], ["any", "sphere"]);
  assert.equal(find("Malevolent Cursed Energy", "Qow7wShO8KXFuFPm").units, "self");
});

test("What makes several places an area for each", () => {
  for (const [item, id] of [["Erupting Volcanoes", "3Z7NwylVtsjnbOEp"], ["Excavation", "iekatqZz8ODvkP4j"], ["Mass Disintegration", "5rKgXD7CCIyON09Q"], ["Supernova", "SupernovaCondens"]]) assert.equal(all.find((x) => x.item === item && x.id === id).template.count, "max(1, @scaling)", item);
});

const HELP = `const gm = (f) => (w.asGM ?? ((x) => x()))(f), scene = w.foundryExtra.scene, actOf = (a, name, id) => a.items.find((i) => i.name === name).system.activities.get(id), put = async (activity, ...shapes) => { const made = await scene.createEmbeddedDocuments("Region", [{ shapes, flags: { dnd5e: { activity: activity.uuid } } }]); await calm(6); return made[0]; };
  `;
const play = (body, midi, player) => run(HELP + body, midi, player);

test("Two orbs are two explosions, and two volcanoes are two places", { skip }, () => {
  const out = play(`const [a] = kit("Blood Manipulation", ["Supernova"], { level: 11 }), rows = (id, n) => Array.from({ length: n }, (_, i) => ({ type: "circle", x: 200 * i, y: 0, radius: 200 })), res = [];
    for (const id of ["SupernovaCondens", "KDgjTQgWMXvfGu2A"]) { const data = [{ name: "x", shapes: rows(id, 3) }]; w.Hooks.call("dnd5e.createMeasuredTemplate", actOf(a, "Supernova", id), data); res.push([data.length, data.map((r) => r.shapes.length)]); } return res;`, false, false);
  assert.deepEqual(out, [[3, [1, 1, 1]], [1, [3]]]);
});

test("A volcano that erupts goes away, and the others stay", { skip }, () => {
  for (const player of [false, true]) {
    const out = play(`const [a] = kit("Disaster Flames", undefined, { level: 11 }), make = actOf(a, "Erupting Volcanoes", "3Z7NwylVtsjnbOEp"), erupt = actOf(a, "Erupting Volcanoes", "AuEcnTkTPSeA0KJa"), circle = (x) => ({ type: "circle", x, y: 550, radius: 50 });
      await put(make, circle(550)); await put(make, circle(1550)); await put(erupt, { type: "line", x: 1600, y: 550, length: 600, width: 100, rotation: 0 }); return [...scene.regions].map((r) => r.shapes[0].x);`, false, player);
    assert.deepEqual(out, [550, 1600], String(player));
  }
});

test("The fog asks if it follows its user, and stays or goes with the token", { skip }, () => {
  for (const player of [false, true]) {
    const out = play(`const [a] = kit("Starlight Symphony", undefined, { level: 5 }), fog = actOf(a, "Cursed Fog", "B59JyS0jgQ8whyQG"), token = [...scene.tokens].find((x) => x.actor?.uuid === a.uuid), res = [];
      for (const answer of [true, null]) { w.context.foundry.applications.api.DialogV2.wait = async () => answer; const area = await put(fog, { type: "emanation", radius: 200, base: { type: "token", x: token.x, y: token.y, width: 1, height: 1 } }); await calm(10); const at = area.attachment?.token; res.push((at?.id ?? at ?? null) === token.id); } return res;`, false, player);
    assert.deepEqual(out, [true, false], String(player));
  }
});

test("A Glass Box rises where its area was placed, and that area goes away", { skip }, () => {
  for (const [midi, player] of [[true, false], [true, true], [false, false], [false, true]]) {
    const out = play(`const [a, e] = kit("Black Box", undefined, { level: 5 }), cast = actOf(a, "Glass Box", "wzFfstEZv4KfN2ty"); await put(cast, { type: "rectangle", x: 1400, y: 900, width: 200, height: 200, rotation: 0 });
      await use(cast); await calm(20); const made = Object.values(scene.flags?.jjk5e?.barriers?.entries ?? {}).at(-1); return [made?.kind, made?.x, made?.y, [...scene.regions].filter((r) => r.flags?.dnd5e?.activity === cast.uuid).length];`, midi, player);
    assert.deepEqual(out, ["glassBox", 1500, 1000, 0], `Midi ${midi}, player ${player}`);
  }
});
