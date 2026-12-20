import assert from "node:assert/strict";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false }, users: [], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } }, modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const pn = await import("../scripts/jjk-technique-panels.mjs");
const tt = await import("../scripts/jjk-technique-trackers.mjs");

const activities = (list) => new Map(list.map(([id, name = id, type = "action"]) =>
  [id, { id, name, type, sort: 0, activation: { type: "action" }, consumption: { targets: [] }, use: async () => ({}) }]));
const item = (name, technique, acts = []) => ({ name, flags: { jjk5e: { technique } }, system: { activities: activities(acts), uses: {} },
  getFlag: () => undefined });
const blood = (known, prefs) => {
  const bt = item("Blood Techniques", "Blood Manipulation", [["pyzvctFBrnf7glUx"], ["LQwCsS5mLRIqnXs9"], ["fGNq4PZAPtSUfT4N"],
    ["F4wHJtXWhPY2U4aV"], ["PmibjlGyLJHcNUUJ"], ["mTfa2oqNcRd1A2Rq"], ["r1ByqvEfwSQ6F5Cy"]]);
  const flags = { technique: "Blood Manipulation", bloodKnownV6: known };
  return { name: "A", isOwner: true, items: [bt], effects: [], statuses: new Set(),
    system: { details: { level: 6 }, attributes: { prof: 3 }, abilities: { con: { mod: 2 } } },
    getFlag: (_s, k) => flags[k], flags: { jjk5e: flags } };
};

test("1 · reference tables are folded details that remember their state per table", () => {
  assert.equal(tt.isOpen({}, "ref:Blood Manipulation:x"), false, "ref tables start closed");
  assert.equal(tt.isOpen({ open: { "ref:Blood Manipulation:x": true } }, "ref:Blood Manipulation:x"), true);
  assert.equal(tt.isOpen({}, "panel"), true, "the technique table itself stays open");
  assert.equal(tt.isOpen({}, "guide"), false);
  assert.equal(tt.isOpen({}, "anything-else"), true, "other folds keep opening by default");
});

test("2 · table() folds by default, opens from the view prefs and keeps a flat variant", () => {
  const closed = pn.table("Tabla", ["A", "B"], [{ cells: ["1", "2"] }]);
  assert.match(closed, /^<details class="jjk-tt-ref"\s*>/);
  assert.match(closed, /<summary data-action="techTracker" data-tracker="view" data-op="fold" data-arg="ref:[^"]*Tabla\|A\|B"/);
  assert.match(closed, /<span class="jjk-tt-count">1<\/span>/);
  const key = closed.match(/data-arg="([^"]+)"/)[1];
  pn.setViewReader(() => ({ open: { [key]: true } }));
  assert.match(pn.table("Tabla", ["A", "B"], [{ cells: ["1", "2"] }]), /^<details class="jjk-tt-ref" open>/);
  pn.setViewReader(tt.viewPrefs);
  const flat = pn.table("Tabla", ["A", "B"], [{ cells: ["1", "2"] }], false, { flat: true });
  assert.doesNotMatch(flat, /<details/);
  assert.match(flat, /<caption>Tabla<\/caption>/);
  assert.equal(pn.refOpen("ref:missing"), false);
});

test("3 · Blood: one button per known technique, unknown ones grouped under 'Aprender', HP rule in a tip", () => {
  const html = pn.techniquePanel(blood(["LQwCsS5mLRIqnXs9", "F4wHJtXWhPY2U4aV"]));
  const learn = html.indexOf("Aprender una técnica (eliges 3)");
  assert.ok(learn > 0, "the learn section exists while choices remain");
  const before = html.slice(0, learn), after = html.slice(learn);
  for (const id of ["LQwCsS5mLRIqnXs9", "F4wHJtXWhPY2U4aV"]) assert.match(before, new RegExp(`data-arg="${id}"`), "known techniques come first");
  for (const id of ["pyzvctFBrnf7glUx", "PmibjlGyLJHcNUUJ"]) {
    assert.doesNotMatch(before, new RegExp(`data-op="use" data-arg="${id}"`));
    assert.match(after, new RegExp(`data-op="use" data-arg="${id}"`));
  }
  assert.match(html, /class="jjk-tt-info"><summary aria-label="Cada técnica de sangre cuesta PG/);
  assert.match(html, /<span class="jjk-tt-info-text">Cada técnica de sangre cuesta PG/, "the rule also opens with a tap");
  assert.match(html, /data-tooltip="1 EM · 1 PG · Acción · 60 pies/, "cost and effect move to the hint");
  const all = pn.techniquePanel(blood(["pyzvctFBrnf7glUx", "LQwCsS5mLRIqnXs9", "fGNq4PZAPtSUfT4N", "F4wHJtXWhPY2U4aV", "PmibjlGyLJHcNUUJ"]));
  assert.doesNotMatch(all, /Aprender una técnica/, "no learn section once every choice is spent");
});

test("4 · every use button of a folded panel still reaches its activity", async () => {
  const a = blood(["LQwCsS5mLRIqnXs9"]);
  const used = [];
  for (const it of a.items) for (const act of it.system.activities.values()) act.use = async () => { used.push(act.id); return {}; };
  const html = pn.techniquePanel(a);
  const btns = [...html.matchAll(/data-tracker="([^"]+)" data-op="use" data-arg="([^"]+)"/g)].map((m) => [m[1], m[2]]);
  assert.ok(btns.length >= 3);
  const ids = btns.map(([, id]) => id);
  for (const [tracker, arg] of btns) assert.equal(await tt.act(a, { tracker, op: "use", arg }), true, arg);
  assert.deepEqual(used, ids);
});
