// 2.82.0 · audit of the innate techniques and their technique feats against JJK 5e V.6.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const pack = name => JSON.parse(readFileSync(new URL(`../data/jjk5e-${name}.json`, import.meta.url), "utf8")).documents;
const techniques = pack("techniques");
const feats = pack("feats");
const feat = name => {
  const hits = feats.filter(item => item.name === name);
  assert.equal(hits.length, 1, name);
  return hits[0];
};
const CE = "max(@abilities.wis.mod, @abilities.cha.mod)";

test("every innate technique feature and technique feat of the manual exists", () => {
  // 79 techniques of JJK 5e V.6 (plus Dark and Light and Vairocana from other books) and their 249 feats.
  const names = new Set(techniques.map(item => item.flags?.jjk5e?.technique).filter(Boolean));
  assert.ok(names.size >= 81);
  for (const name of ["Wing King Imitation", "Offensive Creations", "Maximum: Overclock", "Centipede Festival", "Flying Nimbus"]) feat(name);
});

test("Circuit and High Performance Circuit on a willing creature are bonus actions", () => {
  for (const [name, id] of [["Circuit", "XKdQmZyISEExLJRY"], ["High Performance Circuit", "8gcSBl1R5Dnp91P7"]]) {
    const item = techniques.find(entry => entry.name === name && entry.flags.jjk5e.technique === "Cursed Circuitry");
    assert.equal(item.system.activities[id].activation.type, "bonus");
    assert.equal(item.flags.jjk5e.ceCosts[id], 5);
  }
});

test("Offensive Creations: Block Strike deals proficiency d4s + CE modifier necrotic; areas have templates", () => {
  const item = feat("Offensive Creations");
  const block = item.system.activities.ChC5AhkO9RUqc50p.damage.parts[0];
  assert.deepEqual(block.types, ["necrotic"]);
  // 3.25.3: a custom formula replaces the whole part, so a separate bonus was never rolled.
  assert.equal(block.custom.formula, `(@prof)d4 + ${CE}`);
  assert.equal(block.bonus, "");
  const crush = item.system.activities["0qPLmN9WDQh8Dh1E"].target.template;
  assert.equal(crush.type, "cylinder");
  assert.equal(crush.height, "30");
  const press = item.system.activities["33kVB9IBtSw0Hv1c"];
  assert.equal(press.range.units, "self");
  assert.deepEqual([press.target.template.type, press.target.template.size, press.target.template.width], ["line", "60", "10"]);
});

test("Wing King Imitation quadruples walking speed, flies at half of it and adds the CE modifier", () => {
  const item = feat("Wing King Imitation");
  const use = item.system.activities.arsz7ETOYgXEqntl;
  const effect = item.effects.find(entry => entry._id === use.effects[0]._id);
  assert.equal(effect.duration.rounds, 10);
  assert.deepEqual(effect.changes.map(change => [change.key, change.mode, change.value]), [
    ["system.attributes.movement.walk", 1, "4"],
    ["system.attributes.movement.fly", 4, "floor(@attributes.movement.walk / 2)"]
  ]);
  assert.equal(item.system.activities.VUfvQg06LTflb0f5.damage.parts[0].bonus, CE);
  assert.equal(item.flags.jjk5e.automation, "automated");
});

test("Maximum: Overclock adds 2d12 necrotic to weapon attacks for 1 minute", () => {
  const item = feat("Maximum: Overclock");
  const [use] = Object.values(item.system.activities);
  assert.equal(use.type, "utility");
  const effect = item.effects.find(entry => entry._id === use.effects[0]._id);
  assert.equal(effect.duration.rounds, 10);
  assert.deepEqual(effect.changes.map(change => change.value), ["+ 2d12[necrotic]", "+ 2d12[necrotic]",
    "max(2 + max(@abilities.wis.mod, @abilities.cha.mod), floor(@jjk.ce / 2))"]);
  assert.match(item.flags.jjk5e.automationNotes, /half your current CE/);
});

test("Maximum: Fog of Exorcism deals (2 x CE modifier)d10 + 6d10 cold", () => {
  const part = feat("Maximum: Fog of Exorcism").system.activities.fMS4oydbBIcANVBR.damage.parts;
  assert.equal(part.length, 1);
  assert.equal(part[0].custom.formula, `(2 * ${CE} + 6)d10`);
  assert.deepEqual(part[0].types, ["cold"]);
});

test("Centipede Festival gives the centipede twice your level in temporary hit points for 1 CE", () => {
  const item = feat("Centipede Festival");
  const use = item.system.activities.OZFMDIZ4RspApuDg;
  assert.equal(use.type, "heal");
  assert.deepEqual(use.healing.types, ["temphp"]);
  assert.equal(use.healing.custom.formula, "2 * @details.level");
  assert.equal(item.flags.jjk5e.ceCosts.OZFMDIZ4RspApuDg, 1);
});

test("Flying Nimbus has a disabled toggle for flight and hover", () => {
  const [effect] = feat("Flying Nimbus").effects;
  assert.equal(effect.transfer, true);
  assert.equal(effect.disabled, true);
  assert.deepEqual(effect.changes.map(change => change.key), ["system.attributes.movement.fly", "system.attributes.movement.hover"]);
});
