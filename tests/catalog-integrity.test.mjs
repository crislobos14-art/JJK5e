// Compare every Item import path and check references that the spell-only audit cannot cover.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const json = file => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));
const packs = json("module.json").packs.filter(p => p.type === "Item");
const profiles = new Set(json("data/jjk5e-shikigami.json").documents.map(d => d._id));
// Figurines and staffs summon creatures of the system's own SRD compendium; each id was checked in dnd5e 6.1.2.
const SRD_MONSTERS = new Set([
  "Compendium.dnd5e.monsters.Actor.LPdX5YLlwci0NDZx",
  "Compendium.dnd5e.monsters.Actor.VVXly3ue0i3YgGrB",
  "Compendium.dnd5e.monsters.Actor.YTpL2c3NO4sOn2UA",
  "Compendium.dnd5e.monsters.Actor.ZW39DE2zI3TXVYC9",
  "Compendium.dnd5e.monsters.Actor.h052EIIUmRwJum65",
  "Compendium.dnd5e.monsters.Actor.hjhERRzafCiFFVLA",
  "Compendium.dnd5e.monsters.Actor.jLPhaBnMtAbB5dp1",
  "Compendium.dnd5e.monsters.Actor.rLl22hYeAH3ljhdI"]);
const activityMaps = ["ceCosts", "ceSteps", "activityLevel", "activityMinLevel", "activityFeature", "ceRegain",
  "selfBuffs", "summons", "tokenSwap", "dmgScale", "feedAdvantage"];
const effects = doc => (doc.effects ?? []).map(({ _key, _stats, ...data }) => data);

for (const { name } of packs) test("Catalog parity and activity links / " + name, t => {
  const src = "src/packs/" + name;
  const docs = json("data/" + name + ".json").documents;
  const records = new Map();
  for (const file of fs.readdirSync(path.join(root, src)).filter(f => f.endsWith(".json"))) {
    const d = json(src + "/" + file);
    if (!d._key?.startsWith("!items!")) continue;
    assert.ok(!records.has(d._id), file);
    records.set(d._id, d);
  }
  assert.equal(records.size, docs.length);
  let count = 0;
  for (const item of docs) {
    const id = item._id, source = records.get(id);
    assert.ok(source, id);
    records.delete(id);
    for (const key of ["name", "type", "system", "flags", "img"]) assert.deepEqual(item[key], source[key], id + " " + key);
    assert.deepEqual(effects(item), effects(source), id);
    const f = item.flags.jjk5e, system = item.system;
    if (item.img?.startsWith("modules/jjk5e/")) assert.ok(fs.existsSync(path.join(root, item.img.slice("modules/jjk5e/".length))), id);
    if (f.priceUSD) {
      assert.equal(system.price.denomination, "gp", id);
      assert.equal(Math.round(system.price.value * 100), Number(f.priceUSD.replace(/[$,]/g, "")), id);
    }
    const acts = system.activities ?? {};
    for (const key of activityMaps) for (const ref of Object.keys(f[key] ?? {})) {
      assert.ok(Object.hasOwn(acts, ref), id + " " + key + " " + ref);
      if (["ceCosts", "ceSteps", "activityLevel", "activityMinLevel"].includes(key)) {
        const n = Number(f[key][ref]);
        assert.ok(Number.isFinite(n) && n >= 0, id + " " + key);
      }
    }
    for (const key of ["domainActivity", "detectorRefill"]) if (f[key]) assert.ok(acts[f[key]], id);
    for (const [aid, a] of Object.entries(acts)) {
      count++;
      assert.match(aid, /^[A-Za-z0-9]{16}$/, id);
      assert.equal(a._id, aid);
      for (const ref of a.effects ?? []) assert.ok(item.effects?.some(e => e._id === ref._id), id + " " + aid);
      if (a.type === "save") assert.ok(a.save?.ability?.length, id);
      if (a.type === "summon") {
        assert.ok(a.profiles?.length, id);
        for (const p of a.profiles) assert.ok(SRD_MONSTERS.has(p.uuid) || profiles.has(p.uuid?.split(".").at(-1)), id + " " + p.uuid);
      }
    }
  }
  assert.equal(records.size, 0);
  t.diagnostic(docs.length + " documents / " + count + " activities");
});

test("Every technique belongs to one unique root and every root has content", () => {
  const flags = json("data/jjk5e-techniques.json").documents.map(i => i.flags.jjk5e);
  const roots = flags.map(f => f.techniqueRoot).filter(Boolean);
  assert.ok(roots.length > 0);
  assert.equal(new Set(roots).size, roots.length);
  assert.deepEqual(new Set(roots), new Set(flags.map(f => f.technique).filter(Boolean)));
});
