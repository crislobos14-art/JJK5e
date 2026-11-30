import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const readPack = name => {
  const path = `../src/packs/${name}/`;
  return readdirSync(new URL(path, import.meta.url))
    .filter(file => file.endsWith(".json"))
    .map(file => read(path + file));
};
const itemPacks = ["jjk5e-techniques", "jjk5e-feats", "jjk5e-class-features", "jjk5e-equipment"];
const itemUuid = (pack, doc) => `Compendium.jjk5e.${pack}.Item.${doc._id}`;
const items = new Map(itemPacks.map(name => [
  name, readPack(name).filter(doc => doc._key.startsWith("!items!"))
]));
const allItemUuids = new Set([...items].flatMap(([pack, docs]) => docs.map(doc => itemUuid(pack, doc))));
const manifest = read("../data/manifest.json");
const aggregate = read("../data/jjk5e-tables.json");
const rollTables = readPack("jjk5e-tables");
const tableById = id => aggregate.documents.find(doc => doc._id === id);
const stripKey = ({ _key, ...doc }) => doc;
const itemLinks = html => Array.from(html.matchAll(/@UUID\[(Compendium\.jjk5e\.[^.]+\.Item\.[A-Za-z0-9]{16})\]/g), match => match[1]);

function assertSameItems(actual, expected) {
  assert.equal(actual.length, expected.length);
  assert.deepEqual(new Set(actual), new Set(expected));
}

test("module and imported RollTables agree, with valid references, ranges and weights", () => {
  const sourceDocs = new Map(rollTables.filter(doc => Array.isArray(doc.results)).map(doc => [doc._id, doc]));
  assert.equal(sourceDocs.size, aggregate.documents.length);
  assert.equal(manifest.find(e => e.name === aggregate.name).count, sourceDocs.size);
  const folders = new Map(rollTables.filter(doc => doc._key.startsWith("!folders!")).map(doc => [doc._id, stripKey(doc)]));
  assert.deepEqual(folders, new Map(aggregate.folders.map(doc => [doc._id, doc])));

  for (const table of aggregate.documents) {
    const source = sourceDocs.get(table._id);
    assert.ok(source, table.name);
    assert.deepEqual({ ...stripKey(source), folder: source.folder ?? null, results: source.results.map(stripKey) },
      { ...table, folder: table.folder ?? null }, table.name);
    assert.ok(!table.folder || folders.has(table.folder), table.name);

    const formula = /^1d([1-9][0-9]*)$/.exec(table.formula);
    assert.ok(formula, table.name);
    const faces = new Set();
    const resultIds = new Set();
    for (const result of table.results) {
      const [first, last] = result.range;
      assert.ok(first >= 1 && last <= Number(formula[1]) && first <= last, table.name);
      assert.equal(result.weight, last - first + 1, table.name);
      for (let face = first; face <= last; face++) {
        assert.ok(!faces.has(face), `${table.name}: ${face}`);
        faces.add(face);
      }
      assert.ok(!resultIds.has(result._id), result._id);
      resultIds.add(result._id);
      if (result.type === "document") assert.ok(allItemUuids.has(result.documentUuid), result.documentUuid);
    }
    assert.equal(faces.size, Number(formula[1]), table.name);
  }
});

test("CyC and CT Reversal roll tables reference the right catalog items", () => {
  const cyc = readPack("jjk5e-cyc").filter(doc => doc.pages);
  const catalog = folder => cyc.filter(doc => doc.folder === folder).flatMap(doc => itemLinks(doc.pages[0].text.content));
  const resultUuids = id => tableById(id).results.map(result => result.documentUuid);
  const techniques = items.get("jjk5e-techniques");
  const cycTechniques = new Set(catalog("CyCTechniquesF01"));
  const roots = techniques.filter(doc => doc.flags?.jjk5e?.techniqueRoot)
    .map(doc => itemUuid("jjk5e-techniques", doc)).filter(uuid => cycTechniques.has(uuid));
  assert.equal(roots.length, 2);
  assertSameItems(resultUuids("CyCInnateTable01"), roots);
  assertSameItems(resultUuids("CyCReversalTbl01"), catalog("CyCReversalsF001"));
  assertSameItems(resultUuids("CyCFeatRollTbl01"), catalog("CyCFeatOptions01"));
  const tools = aggregate.documents.filter(doc => doc._id.startsWith("CyCToolRollTbl"));
  const toolCatalog = cyc.filter(doc => doc.folder === "CyCCursedTools01");
  assert.equal(tools.length, toolCatalog.length);
  for (const grade of toolCatalog) {
    const table = tools.find(doc => doc.name === `CyC: Cursed Tools (${grade.name})`);
    assert.ok(table, grade.name);
    assertSameItems(table.results.map(result => result.documentUuid), itemLinks(grade.pages[0].text.content));
  }
  assertSameItems(resultUuids("JjkReversalTbl01"), techniques.filter(doc => doc.flags?.jjk5e?.reversal)
    .map(doc => itemUuid("jjk5e-techniques", doc)));
});

test("CyC and RCT reference sections contain readable tables with valid item links", () => {
  const cyc = readPack("jjk5e-cyc").filter(doc => doc.pages);
  const reference = read("../src/packs/jjk5e-rules/reversals-and-rct_JjkTechniqueRefs.json");
  const rules = read("../data/jjk5e-rules.json");
  const importedReference = rules.documents.find(doc => doc._id === reference._id);
  assert.deepEqual(importedReference, { ...stripKey(reference), pages: reference.pages.map(stripKey) });
  assert.equal(manifest.find(e => e.name === rules.name).count, rules.documents.length);
  for (const page of [...cyc.flatMap(doc => doc.pages), ...reference.pages]) {
    const html = page.text.content;
    assert.match(html, /<table><thead><tr><th scope="col">/);
    const rows = [...html.matchAll(/<tbody>\s*([\s\S]*?)\s*<\/tbody>/g)];
    assert.equal(rows.length, 1, page.name);
    const entries = itemLinks(rows[0][1]);
    assert.ok(entries.length, page.name);
    assert.equal((rows[0][1].match(/<tr>/g) ?? []).length, entries.length, page.name);
    for (const uuid of entries) assert.ok(allItemUuids.has(uuid), uuid);
  }
  const [reversals, features, feats] = reference.pages.map(page => itemLinks(page.text.content));
  assertSameItems(reversals, tableById("JjkReversalTbl01").results.map(result => result.documentUuid));
  assertSameItems(features, items.get("jjk5e-class-features").filter(doc => doc.folder === "RctFeatureFold01")
    .map(doc => itemUuid("jjk5e-class-features", doc)));
  assertSameItems(feats, items.get("jjk5e-feats").filter(doc => doc.system?.type?.subtype === "jjkRCT")
    .map(doc => itemUuid("jjk5e-feats", doc)));
});
