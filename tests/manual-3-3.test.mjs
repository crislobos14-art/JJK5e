// 3.3: contraste con JJK 5e V.6 (Maximum y Reduced Output) y Creeps and Curses V.3.1 (Chaos Amplification).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chaosDuration, amplifiedChaosDuration, chaosEffect } from "../scripts/jjk5e-chaos.mjs";
import { reducedDuration, reducedOutputLimits } from "../scripts/jjk5e-rules.mjs";

test("3.3 · Reduced Output nivel 7+: duración −50 % en asaltos enteros, mínimo 1", () => {
  const half = reducedOutputLimits(7).duration;
  assert.equal(half, 0.5);
  assert.deepEqual(reducedDuration(3, "round", half), { value: 1, units: "round" });
  assert.deepEqual(reducedDuration(1, "round", half), { value: 1, units: "round" });
  assert.deepEqual(reducedDuration(1, "minute", half), { value: 5, units: "round" });
  assert.deepEqual(reducedDuration(1, "hour", half), { value: 300, units: "round" });
  assert.equal(reducedDuration(1, "minute", 1), null);
});

test("3.3 · las duraciones de Output del motor redondean hacia abajo", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /Math\.max\(1, Math\.floor\(originalRounds \* output\.duration\)\)/);
  assert.match(src, /Math\.max\(1, Math\.floor\(\(originalRounds \+ Math\.ceil\(originalRounds \/ 2\)\) \* output\.duration\)\)/);
  assert.match(src, /return Math\.max\(1, Math\.floor\(rounds \* actorOutput\(actor\)\.duration\)\);/);
  assert.match(src, /Math\.max\(1, Math\.floor\(10 \* minutes \* actorOutput\(actor\)\.duration\)\)/);
});

test("3.3 · Chaos Amplification: X asaltos suma el modificador; 1 asalto o 1 minuto se duplican", () => {
  assert.deepEqual(chaosDuration(29), { kind: "x" });
  assert.deepEqual(amplifiedChaosDuration(chaosDuration(29), 4), { value: 8, units: "round" });
  assert.deepEqual(amplifiedChaosDuration(chaosDuration(70), 4), { value: 2, units: "round" });
  assert.deepEqual(amplifiedChaosDuration(chaosDuration(75), 4), { value: 2, units: "minute" });
  assert.deepEqual(amplifiedChaosDuration(chaosDuration(1), 4), { value: 2, units: "minute" });
  assert.equal(chaosDuration(2), null, "daño instantáneo sin duración");
  assert.equal(chaosDuration(96), null);
  assert.equal(amplifiedChaosDuration(null, 3), null);
});

test("3.3 · los resultados con daño y duración (5 y 11) permiten elegir uno de los dos", () => {
  for (const n of [5, 11]) {
    assert.match(chaosEffect(n), /Xd\d/);
    assert.deepEqual(chaosDuration(n), { kind: "x" });
  }
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /async function chooseChaosAmplification\(damage, longer, mod\)/);
  assert.match(src, /outputRounds\(actor, amplifiedDuration \? 20 : 10\)/);
  for (const lang of ["en", "es"]) {
    const chaos = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E.Chaos;
    for (const k of ["AmplifyDuration", "AmplifyChoose", "AmplifyDamageButton", "AmplifyDurationButton", "AmplifyNone", "AmplifiedDuration", "Rounds", "Minutes"]) assert.ok(chaos[k], lang + " " + k);
  }
});
