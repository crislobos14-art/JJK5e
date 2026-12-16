import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";

const read = file => JSON.parse(readFileSync(new URL("../" + file, import.meta.url), "utf8"));
const packs = new Map(read("data/manifest.json").map(entry => [entry.name, read(entry.file)]));
const docs = name => packs.get("jjk5e-" + name).documents;
const feats = docs("feats");
const roots = docs("techniques").filter(d => d.flags?.jjk5e?.techniqueRoot);
const byName = name => feats.find(d => d.name === name);

test("Imported documents and folders exist in the distributed packs and all grants resolve", () => {
  for (const entry of read("data/manifest.json")) {
    const pack = packs.get(entry.name);
    assert.equal(pack.documents.length, entry.count, entry.name);
    const dir = "src/packs/" + entry.name + "/";
    const source = new Set(readdirSync(new URL("../" + dir, import.meta.url))
      .filter(f => f.endsWith(".json")).map(f => read(dir + f)._id));
    const folders = new Set(pack.folders.map(f => f._id));
    for (const doc of [...pack.documents, ...pack.folders]) {
      assert.ok(source.has(doc._id), entry.name + ": " + doc.name);
      if (doc.folder) assert.ok(folders.has(doc.folder), doc.name);
      for (const step of Object.values(doc.system?.advancement ?? {})) {
        for (const opt of [...step.configuration?.items ?? [], ...step.configuration?.pool ?? []]) {
          if (!opt.uuid?.startsWith("Compendium.jjk5e.")) continue;
          const [, , packName, , id] = opt.uuid.split(".");
          const target = packs.get(packName)?.documents.find(d => d._id === id);
          assert.ok(target, doc.name + " " + opt.uuid);
          if (step.configuration.type) assert.equal(target.type, step.configuration.type, target.name);
        }
      }
    }
  }
});

test("Roll tables cover every face once and point to existing documents", () => {
  for (const table of docs("tables")) {
    const die = /^1d(\d+)$/.exec(table.formula);
    if (die) for (let n = 1; n <= Number(die[1]); n++) {
      assert.equal(table.results.filter(r => r.range[0] <= n && n <= r.range[1]).length, 1, table.name + " " + n);
    }
    for (const r of table.results) {
      if (!r.documentUuid?.startsWith("Compendium.jjk5e.")) continue;
      const [, , name, , id] = r.documentUuid.split(".");
      assert.ok(packs.get(name)?.documents.some(d => d._id === id), r.name);
    }
  }
});

test("Clan Sorcerer offers compatible feats for every root before the actor flag exists", async () => {
  const env = createEnv();
  await env.boot();
  const bg = docs("backgrounds").find(d => d.name === "Clan Sorcerer");
  const pool = Object.values(bg.system.advancement).find(a => a.title.startsWith("Innate Technique")).configuration.pool;
  const options = pool.map(o => feats.find(d => o.uuid.endsWith("." + d._id)));
  for (const root of roots) {
    const actor = { items:[root], getFlag:()=>undefined };
    const name = root.flags.jjk5e.techniqueRoot;
    const available = options.filter(d => env.jjk.featFitsTechnique(actor, d));
    assert.ok(available.length, name);
    assert.ok(available.every(d => d.flags.jjk5e.forTechniques.includes(name)), name);
    if (name === "Blood Manipulation") assert.equal(env.jjk.missingPrereqs(actor, byName("Blood Production")).length, 0);
    if (name === "Dark and Light") assert.ok(available.includes(byName("Irradiated Light")));
  }
});

test("Choice rows recover from failed reads and a change of technique without losing their layout", async () => {
  const env = createEnv();
  await env.boot();
  env.context.HTMLElement = class {};
  let calls = 0;
  env.context.fromUuid = async () => { if (!calls++) throw Error("temporary"); return byName("Irradiated Light"); };
  const row = { style:{display:"flex"}, dataset:{uuid:"test"}, querySelector:()=>null };
  let note;
  env.context.document = {createElement:()=>({remove:()=>{note=null;}})};
  const root = {querySelectorAll:()=>[row], querySelector:s=>s === ".jjk5e-choice-note" ? note : null, prepend:n=>{note=n;}};
  const actor = {items:[],getFlag:()=>undefined};
  const render = () => env.jjk.filterItemChoiceFlow({advancement:{type:"ItemChoice",actor}}, [root]);
  await render();
  assert.equal(row.style.display,"flex");
  await render();
  assert.equal(row.style.display,"none");
  actor.items.push(roots.find(d=>d.flags.jjk5e.techniqueRoot === "Dark and Light"));
  await render();
  assert.equal(row.style.display,"flex");
  assert.ok(!note);
  assert.equal(calls,2);
});
