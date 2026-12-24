// 3.7: auditoría de técnicas, dotes y RCT.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const root = new URL("..", import.meta.url);
const docs = pack => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents;
const find = (pack, name) => docs(pack).find(d => d.name === name);

test("3.7 · sin conexiones rotas ni rasgos inertes sin declarar (técnicas incluidas)", () => {
  assert.match(execFileSync("python3", ["tools/audit-wiring.py", "--check"], { cwd: root, encoding: "utf8" }), /^0 problem\(s\)/m);
  assert.match(execFileSync("python3", ["tools/audit-inert.py", "--check"], { cwd: root, encoding: "utf8" }), / 0 without a declaration/);
});

test("3.7 · Shining Stars duplica las estrellas de Love Rendezvous", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk-technique-trackers.mjs", import.meta.url), "utf8");
  assert.match(src, /max: \(s, a\) => \(hasItem\(a, \/\^Shining Stars\$\/i\) \? 2 : 1\) \* s\.ceMod/);
});

test("3.7 · RCT: Understanding y Mastered tienen daño radiante que gasta el contador", () => {
  const out = find("feats", "Reverse Cursed Technique Output").system.activities.MXBNujw1pfWIe1iH;
  for (const [name, per] of [["Reverse Technique Understanding", "10"], ["Mastered Reverse Technique", "20"]]) {
    const item = find("class-features", name);
    const id = item.flags.jjk5e.rctOutput;
    const act = item.system.activities[id];
    assert.equal(act.type, "damage", name);
    assert.deepEqual(act.damage.parts[0].types, ["radiant"]);
    assert.equal(act.damage.parts[0].bonus, per);
    assert.equal(act.damage.parts[0].scaling.formula, per);
    assert.equal(item.flags.jjk5e.automation, "automated");
    assert.deepEqual(act.consumption, out.consumption);
  }
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /const isRCTOutput = activity =>/);
  assert.equal((src.match(/isRCTOutput\(activity\)/g) ?? []).length, 4);
});

test("3.7 · Reverse Scale bloquea la curación; Resounding Voice, Predictable Strikes y Auspicious Beasts' Realm", () => {
  const mortal = find("techniques", "Reverse Scale").effects.find(e => e.name === "Mortal");
  assert.ok(mortal.changes.some(c => c.key === "flags.jjk5e.noHealing"));
  assert.match(fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8"), /if \(!actor\?\.flags\?\.jjk5e\?\.noHealing/);
  const voice = find("techniques", "Resounding Voice");
  const cone = Object.values(voice.system.activities)[0];
  assert.equal(cone.target.template.type, "cone");
  assert.equal(cone.target.template.size, "35");
  assert.equal(voice.flags.jjk5e.ceCosts[cone._id], 3);
  // 3.51: the module makes the hit critical, only with G Warstaff and only against somebody seen 3 seconds ahead.
  assert.equal(find("techniques", "Predictable Strikes").flags.jjk5e.foreseenCritical, 3);
  const realm = find("techniques", "Domain Expansion: Auspicious Beasts’ Realm");
  // 3.51: the effect stands on the caster while it is inside, and leaves with the domain.
  assert.deepEqual(realm.flags.jjk5e.domainRules.self, ["XCy124g3vaSq3hrM"]);
  assert.equal(find("techniques", "Prograde").effects.filter(e => e.name === "Certain Victory").length, 1);
});
