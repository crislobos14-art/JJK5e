import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { createEnv } from "./harness/foundry-mock.mjs";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const techniques = read("../data/jjk5e-techniques.json");
const feats = read("../data/jjk5e-feats.json");
const features = read("../data/jjk5e-class-features.json");
const isCyC = doc => /^Creeps and Curses/i.test(doc.system?.source?.book ?? "");

function hasFolder(pack, entry, pattern) {
  const folders = new Map(pack.folders.map(folder => [folder._id, folder]));
  const visited = new Set();
  for (let id = entry.folder; id && !visited.has(id); ) {
    visited.add(id);
    const folder = folders.get(id);
    if (!folder) break;
    if (pattern.test(folder.name)) return true;
    id = folder.folder;
  }
  return false;
}

test("Reversals, CyC feats and RCT features point to their named compendium folders", () => {
  for (const pack of [techniques, feats, features]) {
    const path = `../src/packs/${pack.name}/`;
    const source = readdirSync(new URL(path, import.meta.url))
      .filter(name => name.endsWith(".json")).map(name => read(path + name));
    const folders = new Map(source.map(doc => [doc._id, doc]));
    for (const folder of pack.folders) {
      assert.equal(folders.get(folder._id)?.name, folder.name);
      assert.equal(folders.get(folder._id)?.folder, folder.folder, folder.name);
    }
    for (const doc of pack.documents) assert.equal(folders.get(doc._id)?.folder, doc.folder, doc.name);
  }
  const reversals = techniques.documents.filter(doc => doc.flags?.jjk5e?.reversal);
  for (const doc of reversals) assert.ok(hasFolder(techniques, doc, /Cursed Technique Reversals/), doc.name);
  const supplementary = reversals.filter(doc => hasFolder(techniques, doc, /Creeps and Curses/));
  assert.equal(supplementary.length, 5);
  for (const doc of feats.documents.filter(isCyC)) assert.ok(hasFolder(feats, doc, /Creeps and Curses/), doc.name);
  for (const doc of feats.documents.filter(doc => doc.system?.type?.subtype === "jjkRCT")) {
    assert.ok(hasFolder(feats, doc, /Reverse Cursed Technique \(RCT\) Feats/), doc.name);
  }
  const rctFeatures = features.documents.filter(doc => /^Reverse Cursed Technique(?: \(Healing Pool\))?$/.test(doc.name));
  assert.equal(rctFeatures.length, 2);
  for (const doc of rctFeatures) assert.ok(hasFolder(features, doc, /Reverse Cursed Technique \(RCT\)/), doc.name);
});

test("the CyC index covers the canonical items in every section exactly once", () => {
  const paths = [
    [techniques, "CcTechniqueFld01"],
    [techniques, "CcReversalFold01"],
    [feats, "qkaD9DR0W1Kb83P0"],
    [read("../data/jjk5e-equipment.json"), "9CctwW5fRxiomRXP"]
  ];
  const expected = new Set();
  for (const [pack, folderId] of paths) {
    const section = pack.folders.find(folder => folder._id === folderId);
    assert.ok(section, folderId);
    const folders = new Set([folderId, ...pack.folders.filter(folder => folder.folder === folderId).map(folder => folder._id)]);
    for (const doc of pack.documents.filter(doc => folders.has(doc.folder))) {
      expected.add(`Compendium.jjk5e.${pack.name}.Item.${doc._id}`);
    }
  }
  const catalog = "../src/packs/jjk5e-cyc/";
  const documents = readdirSync(new URL(catalog, import.meta.url))
    .filter(name => name.endsWith(".json")).map(name => read(catalog + name));
  const folders = new Set(documents.filter(doc => doc.type === "JournalEntry").map(doc => doc._id));
  assert.equal(folders.size, paths.length);
  const usedFolders = new Set();
  const links = [];
  for (const doc of documents.filter(doc => doc.pages)) {
    assert.ok(folders.has(doc.folder), doc.name);
    usedFolders.add(doc.folder);
    for (const page of doc.pages) {
      for (const match of page.text.content.matchAll(/@UUID\[([^\]]+)\]/g)) links.push(match[1]);
    }
  }
  assert.deepEqual(usedFolders, folders);
  assert.equal(links.length, expected.size);
  assert.deepEqual(new Set(links), expected);
  assert.equal(techniques.documents.filter(doc => doc.flags?.jjk5e?.techniqueRoot &&
    hasFolder(techniques, doc, /Creeps and Curses/)).length, 2);
});

function compendium(id, docs) {
  return {
    getIndex: async () => docs,
    getDocuments: async () => docs.map(doc => ({ ...doc, uuid: `Compendium.${id}.Item.${doc._id}` })),
    getDocument: async key => {
      const doc = docs.find(entry => entry._id === key);
      return doc ? { ...doc, uuid: `Compendium.${id}.Item.${key}`, toObject: () => structuredClone(doc) } : null;
    }
  };
}

test("dropping an innate technique syncs the right spells once, even with an incomplete translation", async () => {
  const env = createEnv();
  await env.boot();
  await env.game.settings.set("jjk5e", "dataLanguage", "es");
  const name = "Vengeful Spirit Manipulation";
  const root = techniques.documents.find(doc => doc.flags?.jjk5e?.techniqueRoot === name);
  const entries = techniques.documents.filter(doc => doc.flags?.jjk5e?.technique === name);
  const partial = entries.find(doc => doc.name === "Partial Manifestation");
  const translated = { ...partial, name: "Manifestación parcial", flags: {
    jjk5e: { ...partial.flags.jjk5e, originalName: partial.name }
  } };
  env.game.packs.set("world.jjk5e-techniques", compendium("world.jjk5e-techniques", [translated]));
  env.game.packs.set("jjk5e.jjk5e-techniques", compendium("jjk5e.jjk5e-techniques", entries));
  const actor = env.addActor({ system: { details: { level: 3 } } });
  await actor.createEmbeddedDocuments("Item", [root]);
  await env.settle();
  assert.equal(actor.getFlag("jjk5e", "technique"), name);
  assert.deepEqual(actor.items.filter(item => item.type === "spell").map(item => [item.name, item.system.method]),
    [["Manifestación parcial", "technique"], ["Vengeful Spirit Manifestation", "technique"]]);
  assert.ok(!actor.items.some(item => item.flags?.jjk5e?.reversal));
  assert.equal(await env.jjk.syncCharacterTechniques(actor), 0);
  const existing = env.addActor({ items: [root], system: { details: { level: 1 } } });
  assert.equal(await env.jjk.syncCharacterTechniques(existing), 1);
  assert.equal(existing.getFlag("jjk5e", "technique"), name);
  assert.equal(existing.items.find(item => item.type === "spell").name, translated.name);
  assert.equal(env.errors.length, 0);
});

test("the level-up picker includes RCT requirements and CyC options from the fallback compendium", async () => {
  const env = createEnv();
  await env.boot();
  await env.game.settings.set("jjk5e", "dataLanguage", "es");
  const rct = feats.documents.filter(doc => doc.system?.type?.subtype === "jjkRCT");
  const cyc = feats.documents.find(doc => doc.name === "Six Eyes (Dormant)" && isCyC(doc));
  env.game.packs.set("world.jjk5e-feats", compendium("world.jjk5e-feats", [rct[0]]));
  env.game.packs.set("jjk5e.jjk5e-feats", compendium("jjk5e.jjk5e-feats", [...rct, cyc]));
  const actor = env.addActor({ system: { details: { level: 4 } } });
  const docs = await env.jjk.jjkFeatDocs();
  assert.equal(docs.length, 4);
  assert.match(docs[0].uuid, /^Compendium.world\./);
  const locked = env.jjk.lockedSupplementFeats(actor, docs, new Set());
  assert.equal(locked.length, 3);
  assert.ok(locked.every(row => /Reverse Cursed Technique/.test(row.reason)));
  const html = env.jjk.featGroupsHTML(actor, docs.filter(isCyC), locked);
  assert.match(html, /RCTGroup"><option [^>]*disabled/);
  assert.match(html, /CyCGroup"><option [^>]*>Six Eyes \(Dormant\)/);
  await actor.createEmbeddedDocuments("Item", [{ name: "Reverse Cursed Technique", type: "feat" }]);
  assert.equal(env.jjk.lockedSupplementFeats(actor, docs, new Set()).length, 0);
  assert.match(env.jjk.featGroupsHTML(actor, docs), /RCTGroup"><option [^>]*>Cursed Technique Reversal/);
});
