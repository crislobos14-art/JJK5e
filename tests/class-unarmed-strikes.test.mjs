import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const read = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const all = read("data/jjk5e-class-features.json").documents;

const strikes = [
  ["heavenly-restriction", "y4xIe0N1toUfG6a1", "natural"],
  ["juggernaut", "67IqA84lEM8lXupE", "simpleM"],
  ["scout", "Yy62dZtJZ2whinnL", "natural"],
  ["shikigami-user", "Hu1TwgpAXh0QI9qC", "natural"],
  ["warrior", "ZUp11lbvSeXVpTPm", "simpleM"]
];

test("class strikes let Foundry select the permitted attack ability and use it in damage", () => {
  for (const [slug, id, weaponType] of strikes) {
    const item = read(`src/packs/jjk5e-class-features/unarmed-strike-${slug}_${id}.json`);
    const fallback = all.find(entry => entry._id === id);
    assert.deepEqual(fallback.system, item.system, item.name);
    assert.equal(fallback.flags.jjk5e.rev, item.flags.jjk5e.rev, item.name);

    const { system } = item;
    const [strike] = Object.values(system.activities);
    assert.equal(system.type.value, weaponType, item.name);
    assert.equal(system.proficient, 1, item.name);
    assert.deepEqual(strike.attack.type, { value: "melee", classification: "unarmed" }, item.name);
    assert.ok(!strike.attack.ability, item.name);
    assert.equal(strike.damage.includeBase, true, item.name);
    assert.deepEqual(system.damage.base.custom, { enabled: true, formula: `@scale.${slug}.die + @mod` }, item.name);
  }
});

test("Midi damage keeps the chosen attack ability, including a lower Strength modifier", async () => {
  const env = createEnv();
  await env.boot();
  const item = all.find(entry => entry._id === "Yy62dZtJZ2whinnL");
  const raw = Object.values(item.system.activities)[0];
  const activity = { ...raw, id: raw._id, item };
  const workflow = { attackRoll: { options: { ability: "str" } } };
  const damage = {};
  await env.Hooks.run("midi-qol.preDamageRoll", workflow, activity, damage);
  assert.equal(damage.ability, "str");
  const unrelated = {};
  await env.Hooks.run("midi-qol.preDamageRoll", workflow, { ...activity, id: "unrelated" }, unrelated);
  assert.deepEqual(unrelated, {});
  assert.deepEqual(env.errors, []);
});
