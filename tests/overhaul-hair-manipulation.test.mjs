// Cursed Technique Overhaul — Hair Manipulation (V.6 "Drill Hair", "Hair Spray"; feat "Mega-Drill").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const load = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/${pack}.json`, import.meta.url), "utf8")).documents;
const techs = load("jjk5e-techniques"), feats = load("jjk5e-feats");

test("Drill shot stays 1d6 at every level; only the explosion scales", () => {
  const scale = techs.find((d) => d._id === "SB8gb2EXYIofLXBl").flags.jjk5e.dmgScale;
  assert.equal(scale.BiUJjyUJ5oqD5tRp, undefined);
  assert.deepEqual(scale["1QKHOQ1KZ49cbcxr"].at(-1), [18, "10d6"]);
});

test("Mega-Drill: 80-ft line, half on a save, 6d10/8d10/10d10", () => {
  const mega = feats.find((d) => d._id === "WJuvxOie34S5KYgj");
  const a = mega.system.activities.UE65tqQSh7vdAcpJ;
  assert.equal(a.target.template.type, "line");
  assert.equal(a.target.template.size, "80");
  assert.equal(a.damage.onSave, "half");
  assert.deepEqual(mega.flags.jjk5e.dmgScale.UE65tqQSh7vdAcpJ, [[1, "6d10"], [6, "8d10"], [11, "10d10"]]);
});

test("Hair Spray adds 5 ft to hair melee techniques", async () => {
  const env = createEnv();
  await env.boot();
  const a = env.addActor({ type: "npc", name: "Hair", items: [
    { name: "Cursed Energy", type: "feat", system: { uses: { max: "30", spent: 0 } }, flags: { jjk5e: { cePool: true } } },
    { name: "Hair Spray", type: "feat", flags: { jjk5e: { technique: "Hair Manipulation" } } }] });
  const sting = { id: "x", type: "attack", actor: a, attack: { type: { value: "melee" } }, range: { value: "10" },
    item: { name: "Scorpion Hair", flags: { jjk5e: { technique: "Hair Manipulation" } } },
    updateSource(c) { this.range.value = c["range.value"]; } };
  env.Hooks.call("dnd5e.preUseActivity", sting, {}, {}, {});
  assert.equal(sting.range.value, "15");
});
