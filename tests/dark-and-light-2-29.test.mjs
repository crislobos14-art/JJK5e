// 2.29: Light Beam on the Light Construct and Irradiated Light shown in the Spells tab.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { featShownAsSpell, featAsSpell } from "../scripts/jjk5e-technique-passives.mjs";

const read = (dir, prefix) => JSON.parse(fs.readFileSync(`src/packs/${dir}/${fs.readdirSync(`src/packs/${dir}`).find((f) => f.startsWith(prefix))}`, "utf8"));

test("Light Construct offers Light Beam from Hyperspeed (6th level, 1 CE, advantage)", () => {
  const lc = read("jjk5e-techniques", "light-constructs_");
  const id = "LightBeamAct0001";
  const a = lc.system.activities[id];
  assert.match(id, /^[A-Za-z0-9]{16}$/);
  assert.equal(a.type, "attack");
  assert.equal(a.attack.type.value, "ranged");
  assert.equal(a.range.value, "60");
  const f = lc.flags.jjk5e;
  assert.equal(f.ceCosts[id], 1);
  assert.ok(f.attackAdvantage.includes(id));
  assert.equal(f.activityFeature[id], "Hyperspeed");
  assert.equal(f.activityMinLevel[id], 6);
});

test("Irradiated Light becomes an Innate Technique spell with the same id, activity, effect and CE cost", () => {
  const feat = read("jjk5e-feats", "irradiated-light_");
  assert.equal(featShownAsSpell(feat), true);
  assert.equal(featShownAsSpell({ ...feat, type: "spell" }), false);
  const s = featAsSpell(feat);
  assert.equal(s.type, "spell");
  assert.equal(s._id, feat._id);
  assert.equal(s.system.method, "technique");
  assert.equal(s.system.level, 2);
  assert.deepEqual(Object.keys(s.system.activities), Object.keys(feat.system.activities));
  assert.equal(s.effects.length, feat.effects.length);
  assert.equal(s.flags.jjk5e.techniqueFeat, true);
  assert.equal(s.flags.jjk5e.technique, "Dark and Light");
  assert.equal(s.flags.jjk5e.ceCosts.W7hC5ELSyxOqFha5, 1);
  assert.equal(s.flags.jjk5e.asSpell, undefined);
  assert.equal(featShownAsSpell({ type: "feat", name: "Other", flags: {} }), false);
});
