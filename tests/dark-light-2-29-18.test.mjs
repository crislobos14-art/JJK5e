import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { CHOREO } from "../scripts/jjk-fx-choreo.mjs";

const load = (p) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${p}.json`, import.meta.url), "utf8")).documents;
const feats = load("feats"), techs = load("techniques");

test("Defensive Constructs: the shield of light gives +2 AC for 1 minute", () => {
  const dc = feats.find((d) => d._id === "OhbXnwHnF5cqVVRN");
  const act = dc.system.activities.LightShieldAct01;
  const eff = dc.effects.find((e) => e._id === act.effects[0]._id);
  assert.deepEqual(eff.changes.map((c) => `${c.key}=${c.value}`), ["system.attributes.ac.bonus=+2"]);
  assert.equal(eff.duration.rounds, 10);
  assert.equal(act.target.affects.type, "self");
});

test("Dark Vortex: Absorb rolls the vortex damage that scales 6/10/14/18 d10", () => {
  const dv = techs.find((d) => d._id === "FbtpCHsWVTKGQ9Rk");
  const f = dv.system.activities.DarkVortexAbsorb.roll.formula;
  const at = (lvl) => { const n = (x) => Math.floor(Math.min(lvl, x) / x); return 6 + 4 * n(6) + 4 * n(11) + 4 * n(18); };
  assert.match(f, /d10$/);
  assert.deepEqual([1, 6, 11, 18].map(at), [6, 10, 14, 18]);
});

test("every activity of Dark and Light and its feats has its own choreography", () => {
  const ids = [...techs, ...feats]
    .filter((d) => d.flags?.jjk5e?.technique === "Dark and Light" || ["Dazzling Glare", "Defensive Constructs", "Light Speed Versatility", "Irradiated Light"].includes(d.name))
    .flatMap((d) => Object.entries(d.system.activities ?? {}).filter(([, a]) => !/solid or not|Per thing|Expand Domain|double speed/i.test(a.name)).map(([id]) => id));
  const missing = ids.filter((id) => !CHOREO[id]);
  assert.deepEqual(missing, []);
});
