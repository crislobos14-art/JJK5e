// Cursed Technique Overhaul — Rockstar (V.6 "Maximum: Epic Solo"; feat "Emotional Melodies").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const load = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/${pack}.json`, import.meta.url), "utf8")).documents;

test("Epic Solo: 2d10 base, +2d10 per extra CE up to half the proficiency bonus", () => {
  const es = load("jjk5e-techniques").find((d) => d._id === "2KYLeuvZfdjkOvzV");
  assert.equal(es.system.activities.tgeBW16oNUq6SVid.consumption.scaling.max, "1 + floor(@prof / 2)");
  for (const c of es.effects[0].changes) assert.match(c.value, /\(2 \* JJKSCALING\)d10/);
});

test("Emotional Melodies: saves at the start of the turn; Sad Vibes sets speed to 0", () => {
  const em = load("jjk5e-feats").find((d) => d._id === "YyVEPkLupYDJZxgh");
  for (const e of em.effects) for (const c of e.changes.filter((x) => x.key === "flags.midi-qol.OverTime")) assert.match(c.value, /turn=start/);
  const sad = em.effects.find((e) => e.name.startsWith("Prone (Emotional"));
  assert.ok(sad.changes.some((c) => c.key === "system.attributes.movement.all" && c.mode === 1 && c.value === "0"));
});
