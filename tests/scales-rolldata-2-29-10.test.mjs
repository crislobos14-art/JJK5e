// 2.29.10: Restrained Body ability limit, Unarmored Movement off in armor, @jjk roll data.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

test("Restrained Body: ability limit 25 at 1st level, +1 per level, capped at 40", () => {
  const dir = "src/packs/jjk5e-class-features";
  const d = JSON.parse(fs.readFileSync(`${dir}/${fs.readdirSync(dir).find((f) => f.startsWith("restrained-body_"))}`, "utf8"));
  const lt = d.effects[0].flags.jjk5e.levelTable;
  const at = (lvl) => lt.table.filter(([l]) => l <= lvl).pop()[1];
  assert.deepEqual([at(1), at(2), at(10), at(16), at(20)], [25, 26, 34, 40, 40]);
  assert.deepEqual(lt.keys, ["system.abilities.str.max", "system.abilities.dex.max", "system.abilities.con.max"]);
});

test("Unarmored Movement turns off with armor or a shield and back on without; @jjk roll data", async () => {
  const env = createEnv();
  await env.boot();
  const J = env.jjk;
  const hr = env.addActor({ type: "character", name: "Toji", system: { abilities: { wis: { value: 14 } }, attributes: { prof: 3 } } });
  const [feature] = await hr.createEmbeddedDocuments("Item", [{ name: "Unarmored Movement", type: "feat",
    effects: [{ name: "Unarmored Movement (speed bonus)", disabled: false, flags: { jjk5e: { scaleKey: "heavenly-restriction.unarmored-movement" } } }] }]);
  const [shield] = await hr.createEmbeddedDocuments("Item", [{ name: "Shield", type: "equipment", system: { type: { value: "shield" }, equipped: true } }]);
  await J.syncUnarmoredMovement(hr);
  assert.equal([...feature.effects][0].disabled, true);
  await shield.update({ "system.equipped": false });
  await J.syncUnarmoredMovement(hr);
  assert.equal([...feature.effects][0].disabled, false);
  const rd = J.jjkRollData(hr);
  assert.equal(rd.cemod, 2);
  assert.equal(rd.cedc, 8 + 2 + 3);
  assert.equal(rd.ceattack, 5);
  assert.deepEqual(env.errors, []);
});
