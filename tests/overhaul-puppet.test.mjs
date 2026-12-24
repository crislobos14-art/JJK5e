// Cursed Technique Overhaul — Puppet Manipulation (feat "Puppet Armor").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;

test("Puppet Armor grants +2 AC to the wearer", () => {
  // Since 3.47 the effect is built from the puppet that is worn; its +2 AC is checked in emulator-3-47.
  const pa = feats.find((d) => d._id === "iYhKMrlnDLL145nM");
  assert.ok(pa.system.activities[pa.flags.jjk5e.puppetArmor]);
  assert.deepEqual(pa.effects.map((e) => e.name).filter((n) => /Puppet Armor/.test(n)), [], "no second +2 AC on the item");
});
