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

test("Clan Sorcerer scans techniques once per render, bounds cold reads and cancels stale work", async () => {
  const env = createEnv();
  await env.boot();
  env.context.HTMLElement = class {};
  env.context.document = { createElement: () => ({ remove() {} }) };
  const options = feats.filter(d => d.flags?.jjk5e?.forTechniques?.length);
  const rows = options.map((d,i) => ({dataset:{uuid:String(i)},style:{display:"flex"},querySelector:()=>null}));
  let scans=0, active=0, peak=0, calls=0;
  const actor={items:[],getFlag:()=>{scans++;return "Dark and Light";}};
  const root={querySelectorAll:()=>rows,querySelector:()=>null,prepend(){}};
  env.context.fromUuid=async id=>{
    calls++;
    peak=Math.max(peak,++active);
    await Promise.resolve();
    active--;
    return options[Number(id)];
  };
  const render=()=>env.jjk.filterItemChoiceFlow({advancement:{type:"ItemChoice",actor}},[root]);
  await Promise.all([render(),render()]);
  assert.equal(calls,options.length);
  assert.ok(peak>1 && peak<=8);
  assert.equal(scans,1);
  for (const [i,d] of options.entries()) {
    assert.equal(rows[i].style.display,d.flags.jjk5e.forTechniques.includes("Dark and Light")?"flex":"none",d.name);
  }
  await render();
  assert.equal(scans,2);
  assert.equal(calls,options.length);
});

test("Feat list snapshot matches live checks and does not persist across character edits", async () => {
  const env = createEnv();
  await env.boot();
  const api=env.jjk;
  const actor=env.addActor({name:"Test",type:"character",items:[roots.find(d=>d.flags.jjk5e.techniqueRoot==="Dark and Light")]});
  const snapshot=api.featSelectionContext(actor);
  for (const feat of feats) {
    assert.equal(api.featFitsTechnique(actor,feat,snapshot.techniques),api.featFitsTechnique(actor,feat),feat.name);
    assert.equal(api.featFit(actor,feat,snapshot),api.featFit(actor,feat),feat.name);
    assert.deepEqual([...api.missingPrereqs(actor,feat,snapshot)],[...api.missingPrereqs(actor,feat)],feat.name);
  }
  await actor.setFlag("jjk5e","technique","Blood Manipulation");
  assert.ok(!snapshot.techniques.has("blood manipulation"));
  assert.ok(api.featSelectionContext(actor).techniques.has("blood manipulation"));
});

test("Clan Sorcerer reads the feat index once and falls back only for missing tags",async()=>{
  const env=createEnv();
  await env.boot();
  env.context.HTMLElement=class {};
  env.context.document={createElement:()=>({remove(){}})};
  const pack="jjk5e.jjk5e-feats";
  const pool=feats.filter(f=>f.flags?.jjk5e?.forTechniques?.length);
  const index=new Map(pool.map(f=>[f._id,{flags:{jjk5e:{forTechniques:f.flags.jjk5e.forTechniques}}}]));
  let reads=0;
  const fetched=[];
  env.game.packs.set(pack,{getIndex:async opts=>{
    assert.equal(opts.fields[0],"flags.jjk5e.forTechniques");
    reads++;return index;
  }});
  env.context.fromUuid=async uuid=>{fetched.push(uuid);return pool.find(f=>uuid.endsWith(f._id));};
  const rows=pool.map(f=>({dataset:{uuid:"Compendium."+pack+".Item."+f._id},style:{display:"grid"},querySelector:()=>null}));
  const root={querySelectorAll:()=>rows,querySelector:()=>null,prepend(){}};
  const actor={items:[],getFlag:()=>"Dark and Light"};
  const render=()=>env.jjk.filterItemChoiceFlow({advancement:{type:"ItemChoice",actor}},[root]);
  await render();
  assert.equal(reads,1);
  assert.equal(fetched.length,0);
  const before=rows.map(r=>r.style.display);
  assert.equal(before.filter(v=>v==="grid").length,pool.filter(f=>f.flags.jjk5e.forTechniques.includes("Dark and Light")).length);
  index.set(pool[0]._id,{});
  await render();
  assert.deepEqual(fetched,[rows[0].dataset.uuid]);
  assert.deepEqual(rows.map(r=>r.style.display),before);
});
