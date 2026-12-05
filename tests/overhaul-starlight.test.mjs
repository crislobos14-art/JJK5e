// Cursed Technique Overhaul — Starlight Symphony (V.6 "Cursed Fog", "Inari"; CT Reversals "Dark Fog").
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const byId = (id) => techs.find((d) => d._id === id);

test("Fog radius is 10 ft per scaling value", async () => {
  const env = createEnv();
  await env.boot();
  const cf = byId("rrxmgN9E1kMY4Y6C");
  const a = env.addActor({ type: "npc", name: "Fog" });
  const act = { id: "B59JyS0jgQ8whyQG", actor: a, item: { flags: cf.flags }, target: { template: { type: "radius", size: "10" } },
    updateSource(c) { this.target.template.size = c["target.template.size"]; } };
  env.Hooks.call("dnd5e.preActivityConsumption", act, { scaling: 3 }, {});
  assert.equal(act.target.template.size, "40");
});

test("Dark Fog: 2 CE per 10 ft up to twice the CE mod (four times from 6th); Inari is a full-turn action", () => {
  const f = byId("pAmeUGcvFrhgUKu9").system.activities["3XdxfxM4hf2eM4ct"].consumption.scaling.max;
  const at = (l, m) => Function("floor", "min", "max", "return " + f.replaceAll("@details.level", l).replaceAll("max(@abilities.wis.mod, @abilities.cha.mod)", m))(Math.floor, Math.min, Math.max);
  assert.deepEqual([at(5, 3), at(6, 3)], [3, 6]);
  assert.match(Object.values(byId("orRoUK5XNH9MciAs").system.activities)[0].activation.condition, /^Full-turn/);
});
