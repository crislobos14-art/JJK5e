// 2.29.5: Pachinko Fever tracks expectation, adds it to the bet and multiplier, detects a jackpot; stretchTo guard.
import assert from "node:assert/strict";
import { mainSource } from "./harness/source.mjs";
import fs from "node:fs";
import test from "node:test";
import { pachinkoBonus, pachinkoAdd, jackpotTriple } from "../scripts/jjk5e-technique-passives.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

test("expectation: +10/+25/+50 %, capped at 190 %; +1 per 10 % up to +19; triples win", () => {
  assert.equal(pachinkoAdd(0, "TXwXx9fXzICCIwJX"), 10);
  assert.equal(pachinkoAdd(10, "2YBYxZ5VY36SuFOh"), 35);
  assert.equal(pachinkoAdd(180, "9tZPXV2hWCQnKAV3"), 190);
  assert.equal(pachinkoAdd(40, "other"), 40);
  assert.equal(pachinkoBonus(35), 3);
  assert.equal(pachinkoBonus(500), 19);
  assert.equal(jackpotTriple([4, 4, 4]), true);
  assert.equal(jackpotTriple([4, 4, 5]), false);
  assert.equal(jackpotTriple([4, 4]), false);
});

test("bet roll: the old manual scaling is dropped and the tracked bonus added", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const hakari = env.addActor({ type: "character", name: "Hakari" });
  await hakari.setFlag("jjk5e", "techTrackers", { expectation: { value: 75 } });
  const subject = { id: "XqirC5HlyduiZnUJ", actor: hakari, item: { flags: { jjk5e: { technique: "Pachinko Fever" } } } };
  const config = { subject, rolls: [{ parts: ["1d20 + @scaling - 1"] }] };
  J.pachinkoPreRoll(config);
  assert.deepEqual(config.rolls[0].parts, ["1d20", "7"]);
  await J.pachinkoAfterRoll([{ total: 12, dice: [{ results: [{ result: 5 }] }] }], { ...subject, id: "lCJvMV7ilsXNpeYs" });
  assert.equal(hakari.getFlag("jjk5e", "techTrackers").expectation.value, 0, "the multiplier spends the expectation");
  // 2.31.0: the multiplier now rolls the jackpot dice itself; clear any jackpot before checking the floor.
  for (const e of [...hakari.effects].filter((x) => x.flags?.jjk5e?.jackpot)) await e.delete();
  const changes = { "system.attributes.hp.value": -4 };
  J.jackpotFloor(hakari, changes, {});
  assert.equal(changes["system.attributes.hp.value"], -4, "no jackpot, no floor");
});

test("pack: the bet and multiplier no longer ask for a manual scaling", () => {
  const dir = "src/packs/jjk5e-techniques";
  const d = JSON.parse(fs.readFileSync(`${dir}/${fs.readdirSync(dir).find((f) => f.startsWith("domain-expansion-idle-death-gamble_"))}`, "utf8"));
  for (const id of ["XqirC5HlyduiZnUJ", "lCJvMV7ilsXNpeYs"]) {
    assert.equal(d.system.activities[id].roll.formula, "1d20");
    assert.equal(d.system.activities[id].consumption.scaling.allowed, false);
  }
  const src = mainSource();
  assert.match(src.slice(src.indexOf("function playBetween"), src.indexOf("function animateHit")), /Math\.hypot\(a\.x - b\.x, a\.y - b\.y\) < 1/);
});
