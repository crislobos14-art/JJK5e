// Auditoría global de técnicas — lote 1 (V.6: Storm Creation, Fa Jin, Soul Alteration, Curse Restoration).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const techs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
const byName = (list, n) => list.find((d) => d.name === n);

test("Storm Creation: the CE-mod damage bonus goes to the caster only, not to creatures in the storm", () => {
  const d = byName(techs, "Storm Creation");
  const caster = d.effects.find((e) => e.name === "Storm Creation (caster)");
  const [aid, act] = Object.entries(d.system.activities)[0];
  assert.ok(!act.effects.some((r) => r._id === caster._id));
  assert.deepEqual(d.flags.jjk5e.selfEffects[aid], [caster._id]);
});

test("Storm Creation grants the caster effect on use", async () => {
  const env = createEnv();
  await env.boot();
  const d = byName(techs, "Storm Creation");
  const a = env.addActor({ type: "npc", name: "Stormer", items: [{ name: d.name, type: "feat", flags: d.flags, effects: d.effects }] });
  const item = [...a.items].find((i) => i.name === "Storm Creation");
  const [aid] = Object.keys(d.system.activities);
  env.Hooks.callAll("dnd5e.postUseActivity", { id: aid, item, actor: a }, {}, {});
  await env.settle();
  assert.equal(a.effects.filter((e) => e.name === "Storm Creation (caster)").length, 1);
});

test("Store and Release: unused Jin charges are lost on a long rest", () => {
  assert.equal(byName(techs, "Store and Release").system.uses.recovery.find((r) => r.period === "lr").type, "loseAll");
});

test("Instantaneous Movement gains and spends Jin charges", async () => {
  const env = createEnv();
  await env.boot();
  const sr = byName(techs, "Store and Release");
  const im = byName(techs, "Instantaneous Movement");
  const a = env.addActor({ type: "npc", name: "Jin", items: [
    { name: sr.name, type: "feat", flags: sr.flags, system: { uses: { max: 5, spent: 5 } } },
    { name: im.name, type: "feat", flags: im.flags }
  ] });
  const store = () => [...a.items].find((i) => i.name === "Store and Release");
  const item = [...a.items].find((i) => i.name === "Instantaneous Movement");
  const use = async (id, scaling = 0) => {
    const cfg = { scaling };
    // Other gates may refuse this bare mock activity: the Jin hook records its delta only when it allows the use.
    env.Hooks.call("dnd5e.preActivityConsumption", { id, item, actor: a }, cfg, {});
    if (cfg.jjk5eJinDelta) env.Hooks.callAll("dnd5e.postUseActivity", { id, item, actor: a }, cfg, {});
    await env.settle();
    return cfg.jjk5eJinDelta;
  };
  assert.equal(await use("aQlY9v16dDN0jPM5"), undefined, "no charges to spend");
  await use("cbOplIjiLd2Rj3Iu");
  assert.equal(store().system.uses.spent, 4);
  await use("cbOplIjiLd2Rj3Iu");
  await use("uYNLpYVeMNEcRGOe", 1);
  assert.equal(store().system.uses.spent, 5);
});

test("Soul Alteration charges 1 CE per step and heals 10 per CE from 11th", () => {
  const d = byName(feats, "Soul Alteration");
  assert.deepEqual(Object.keys(d.flags.jjk5e.ceSteps).sort(), ["4TlcXjYSMnEVpSam", "sZQ9cxbXdyslRPl6"]);
  assert.equal(d.flags.jjk5e.activityLevel.sZQ9cxbXdyslRPl6, 11);
  for (const a of Object.values(d.system.activities).filter((x) => x.type === "heal")) assert.match(a.healing.scaling.formula, /floor\(min\(@details\.level, 11\) \/ 11\)/);
});

test("Curse Restoration heals 10 per CE from 11th", () => {
  for (const a of Object.values(byName(feats, "Curse Restoration").system.activities)) {
    assert.equal(a.healing.bonus, a.healing.scaling.formula);
    assert.match(a.healing.bonus, /11/);
  }
});
