// Auditoría global de técnicas — lote 4: dnd5e usa consumption.scaling.max como VALOR de escalado (1 + EM extra).
import test from "node:test";
import assert from "node:assert/strict";
import { glassWeakeningCap } from "../scripts/jjk5e-barrier-engine.mjs";
import fs from "node:fs";

const all = ["techniques", "feats"].flatMap((p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url), "utf8")).documents);
const max = (name, id) => all.find((d) => d.name === name).system.activities[id].consumption.scaling.max;

test("scaling caps let the dialog reach the manual's total CE", () => {
  const cases = [
    ["Lapse Blue", "0XCLedJf9yzGwtvr", "max(1, @jjk.cemod)"],
    ["Lapse Blue", "5B8fy04xt5snjVur", "max(1, @jjk.cemod - 4)"],
    ["Offensive Infinity", "080Ss5xCYIYFDac7", "max(1, @jjk.cemod)"],
    ["Offensive Infinity", "hmDEOeOosWC6PZ1p", "max(1, @jjk.cemod)"],
    ["Reversal Red", "douy3a4rcRjk6FVc", "max(1, @jjk.cemod)"],
    ["Domain Expansion: Chimera Shadow Garden", "sRX9BbTTQJ3Dyvq3", "max(1, @jjk.cemod)"],
    ["Repelling Forces", "4OrVIBcE4ixwcXL0", "3"],
    ["Maximum: Brutal Bombardment", "hEA4OYlwEM5hHr1X", "1 + max(@abilities.wis.mod, @abilities.cha.mod)"],
    ["Sunny Day", "OM31HL66a1JtFZY2", "1 + 2 * @prof"],
    ["Replay Sorcery", "y5TidkWt2wHekPJS", "max(@abilities.wis.mod, @abilities.cha.mod)"],
    ["Earthen Insect Trance", "fF1W1iUfbBN0i5bR", "2"],
    ["Liquid Metal", "QAL2FXDt3LBc2P1d", "4"],
    ["Rock Burst", "jvkk6ead1wg8O3b8", "1 + floor(@prof / 2)"],
    ["Cursed Painting", "jTp8GXWnG9RHFgGl", "1 + max(@abilities.wis.mod, @abilities.cha.mod)"]
  ];
  for (const [name, id, want] of cases) assert.equal(max(name, id), want, name);
  // Black Box: up to 2 × mod extra CE at 2 CE per weakening. Since 3.49 only the window of the Glass Box asks for them, so no
  // button of the reversal can charge them a second time (engines-2-23-1 checks the cost and the numbers).
  assert.deepEqual([glassWeakeningCap(4), glassWeakeningCap(-1)], [4, 0]);
  assert.deepEqual(Object.keys(all.find((d) => d.name === "Glass Weakening").system.activities), []);
});

test("Rock Burst's reaction is free; extra CE adds the dice", () => {
  assert.equal(all.find((d) => d.name === "Rock Burst").flags.jjk5e.ceCosts.jvkk6ead1wg8O3b8, 0);
});
