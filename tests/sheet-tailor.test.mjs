// Sheet Tailor (freeform-sheets) integration: JJK rolls and CE paths on its D&D 5e adapter.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { makeAdapter, cePaths, JJK_ACTIONS, isFreeformSheet } from "../scripts/jjk-sheet-tailor.mjs";

class FakeDnd5e {
  id = "dnd5e";
  get label() { return "D&D Fifth Edition"; }
  matches(actor) { return actor?.type === "character"; }
  actorPaths() { return [{ path: "system.attributes.hp.value", label: "HP" }, { path: "system.resources.tertiary.value", label: "old" }]; }
  actionGroups() { return [{ id: "checks", label: "Rolls", entries: [] }]; }
  describeAction(_a, key) { return key === "initiative" ? { label: "Initiative", badge: "+2" } : null; }
  async runAction(_a, key) { return `dnd5e:${key}`; }
}

function withGame(api, fn) {
  const old = globalThis.game;
  globalThis.game = { modules: { get: (id) => (id === "jjk5e" ? { api } : null) }, settings: { get: () => "tertiary" }, i18n: { localize: (k) => k } };
  let out;
  try { out = fn(); } catch (err) { globalThis.game = old; throw err; }
  return out instanceof Promise ? out.finally(() => { globalThis.game = old; }) : (globalThis.game = old, out);
}

test("the JJK adapter keeps dnd5e and adds a Jujutsu Kaisen roll group", async () => {
  const calls = [];
  const api = { findPool: () => ({}), poolValue: () => 7, poolMax: () => 20,
    openPanel: (a) => calls.push(["panel", a.name]), spendCE: (a, n) => calls.push(["spend", n]), regainCE: (a, n) => calls.push(["regain", n]),
    shortRestCE: () => calls.push(["rest"]), maximumOutput: () => calls.push(["max"]), openVows: a => calls.push(["vows",a.name]), openVowManager: () => assert.fail("world manager is GM only"), openSummons: () => calls.push(["summons"]) };
  const Adapter = makeAdapter(FakeDnd5e);
  const a = new Adapter();
  const actor = { name: "Yuji", type: "character" };
  await withGame(api, async () => {
    assert.equal(a.id, "jjk5e-dnd5e");
    assert.ok(a.matches(actor));
    const groups = a.actionGroups(actor);
    assert.equal(groups[0].id, "jjk5e");
    assert.deepEqual(groups[0].entries.map((e) => e.key), JJK_ACTIONS.map((k) => `jjk:${k}`));
    assert.equal(groups[0].entries[0].detail, "7/20");
    assert.equal(groups[1].id, "checks");
    assert.equal(a.describeAction(actor, "initiative").label, "Initiative");
    for (const k of JJK_ACTIONS) await a.runAction(actor, `jjk:${k}`);
    assert.deepEqual(calls.map((c) => c[0]), ["panel", "spend", "regain", "rest", "max", "vows", "summons"]);
    assert.deepEqual(calls[5],["vows","Yuji"]);
    assert.equal(await a.runAction(actor, "initiative"), "dnd5e:initiative");
    const paths = a.actorPaths(actor).map((p) => p.path);
    assert.equal(paths[0], "system.resources.tertiary.value");
    assert.equal(paths.filter((p) => p === "system.resources.tertiary.value").length, 1);
  });
});

test("actors without a CE pool get the plain dnd5e groups", () => {
  const a = new (makeAdapter(FakeDnd5e))();
  withGame({ findPool: () => null }, () => assert.deepEqual(a.actionGroups({ type: "character" }).map((g) => g.id), ["checks"]));
});

test("CE paths and Freeform detection", () => {
  assert.deepEqual(cePaths(null), []);
  assert.equal(cePaths("primary")[1].path, "system.resources.primary.max");
  const old = globalThis.game;
  class Sheet {}
  globalThis.game = { modules: { get: () => ({ api: { sheetClass: Sheet } }) } };
  try { assert.equal(isFreeformSheet(new Sheet()), true); assert.equal(isFreeformSheet({}), false); } finally { globalThis.game = old; }
});

test("module.json loads the integration and recommends Sheet Tailor", () => {
  const m = JSON.parse(fs.readFileSync("module.json"));
  assert.ok(m.esmodules.includes("scripts/jjk-sheet-tailor.mjs"));
  assert.ok(m.relationships.recommends.some((r) => r.id === "freeform-sheets"));
});
