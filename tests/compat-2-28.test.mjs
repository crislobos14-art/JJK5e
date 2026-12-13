// 2.28: D&D5e Animations / Automated Animations, Splatter, Calendaria, Dice So Nice.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createEnv } from "./harness/foundry-mock.mjs";
import * as X from "../scripts/jjk5e-compat.mjs";

test("Automated Animations: JJK items defer unless customized; plain weapons keep their presets", () => {
  const tech = { flags: { jjk5e: { technique: "Cursed Speech", rev: "x" } } };
  assert.equal(X.aaShouldDefer({ item: tech }), true);
  assert.equal(X.aaShouldDefer({ item: tech, enabled: false }), false);
  assert.equal(X.aaShouldDefer({ item: { flags: { ...tech.flags, autoanimations: { isEnabled: true, isCustomized: true, version: 5 } } } }), false);
  assert.equal(X.aaShouldDefer({ item: { flags: { ...tech.flags, autoanimations: { isCustomized: true, version: 5 } } } }), false, "isEnabled defaults to on");
  assert.equal(X.aaShouldDefer({ item: { flags: { ...tech.flags, autoanimations: { isEnabled: true, isCustomized: true, version: 3 } } } }), true,
    "outdated flags are ignored by Automated Animations, so its presets would apply");
  const katana = { flags: { jjk5e: { rawCEActivities: ["jjkCursedStrike1"], ceCosts: {} } } };
  assert.equal(X.aaShouldDefer({ item: katana, activity: { id: "jjkCursedStrike1" } }), true);
  assert.equal(X.aaShouldDefer({ item: katana, activity: { id: "atk" } }), false, "the sword's own attack keeps its preset");
  assert.equal(X.aaShouldDefer({ item: { flags: {} } }), false);
});

test("D&D5e Animations really does catch JJK names (why the rule exists)", () => {
  // A few of the partial labels it ships, as Automated Animations matches them (spaces removed, lower case, includes).
  const labels = ["Curse", "Lash", "Lance", "Bless"];
  const rinse = (n) => n.replace(/\s+/g, "").toLowerCase();
  for (const name of ["Cursed Speech", "Backstory Flashback", "Balance", "Blessed by Black Sparks"]) {
    assert.ok(labels.some((l) => rinse(name).includes(rinse(l))), name);
  }
});

test("Splatter colours", () => {
  assert.equal(X.splatterColor({ actorFlags: { jjk5e: { barrierMarker: {} } } }), X.SPLATTER_COLORS.none);
  assert.equal(X.splatterColor({ actorFlags: { jjk5e: { curse: { grade: "3" } } } }), X.SPLATTER_COLORS.curse);
  assert.equal(X.splatterColor({ itemNames: ["Spiritual Nature"] }), X.SPLATTER_COLORS.curse);
  assert.equal(X.splatterColor({ tokenFlags: { jjk5e: { summonedBy: "Actor.x" } } }), X.SPLATTER_COLORS.shikigami);
  assert.equal(X.splatterColor({ tokenFlags: { splatter: { bloodColor: "#ff0000ff" } }, actorFlags: { jjk5e: { curse: {} } } }), null, "the token's own colour wins");
  assert.equal(X.splatterColor({}), null);
});

test("Calendaria: one clock advance per group rest; vow notes diff", () => {
  assert.equal(X.groupRestOptions(0, "long").advanceTime, undefined, "first rest: default behaviour");
  assert.equal(X.groupRestOptions(1, "long").advanceTime, false);
  assert.equal(X.groupRestOptions(2, "short").newDay, undefined);
  const vows = [{ id: "a", name: "Silence", active: true, duration: { seconds: 3600, since: 100 } },
    { id: "b", name: "Old", active: true, broken: true, duration: { seconds: 60, since: 0 } }, { id: "c", active: true }];
  const ev = X.jjkCalendarEvents({ vows, exhaustion: { expiry: 999 } });
  assert.deepEqual(ev.map((e) => [e.key, e.at]), [["vow:a", 3700], ["mutualVowExhaustion", 999]]);
  const d = X.calendarDiff({ "vow:a": { id: "n1", at: 3700 }, "vow:z": { id: "n2", at: 5 } }, ev);
  assert.deepEqual(d.create.map((e) => e.key), ["mutualVowExhaustion"]);
  assert.deepEqual(d.remove, [{ key: "vow:z", id: "n2" }]);
  const moved = X.calendarDiff({ "vow:a": { id: "n1", at: 10 } }, [ev[0]]);
  assert.deepEqual([moved.create.length, moved.remove.length], [1, 1], "a changed end replaces the note");
});

test("runtime: the AA workflow is stopped for JJK items; group rest advances time once", async () => {
  const env = createEnv();
  await env.boot();
  const data = { item: { flags: { jjk5e: { technique: "X", rev: "1" } } } };
  env.Hooks.call("AutomatedAnimations-WorkflowStart", data, {});
  assert.equal(data.stopWorkflow, true);
  const plain = { item: { flags: {} } };
  env.Hooks.call("AutomatedAnimations-WorkflowStart", plain, {});
  assert.equal(plain.stopWorkflow, undefined);
  env.game.user.isGM = true;
  const opts = [];
  for (const n of ["A", "B", "C"]) {
    const a = env.addActor({ name: n });
    a.hasPlayerOwner = true;
    a.longRest = async (o) => { opts.push(o.advanceTime); return {}; };
  }
  env.prompts.push("long");
  await env.jjk.groupRest();
  assert.deepEqual(opts, [undefined, false, false]);
});

test("runtime: Calendaria notes are created for a timed vow and removed when it ends", async () => {
  const env = createEnv();
  await env.boot();
  env.game.user.isGM = true;
  const created = [], deleted = [];
  env.context.CALENDARIA = { api: {
    timestampToDate: (s) => ({ year: 1, month: 1, day: 1 + Math.floor(s / 86400), hour: 0, minute: 0 }),
    createNote: async (o) => { created.push(o); return { id: `n${created.length}` }; },
    deleteNote: async (id) => { deleted.push(id); } } };
  const actor = env.addActor({ name: "Mahito" });
  await actor.setFlag("jjk5e", "vows", [{ id: "v1", name: "Silence", active: true, duration: { seconds: 86400, since: 0 } }]);
  await env.settle();
  await env.jjk.syncCalendarNotes(actor);
  assert.equal(created.length, 1);
  assert.equal(created[0].openSheet, false);
  assert.deepEqual(actor.getFlag("jjk5e", "calendarNotes"), { "vow:v1": { id: "n1", at: 86400 } });
  await actor.setFlag("jjk5e", "vows", []);
  await env.settle();
  await env.jjk.syncCalendarNotes(actor);
  assert.deepEqual(deleted, ["n1"]);
});

test("Unrelated add-ons remain optional", () => {
  const m = JSON.parse(fs.readFileSync("module.json"));
  const rec = (m.relationships?.recommends ?? []).map((r) => r.id);
  const req = (m.relationships?.requires ?? []).map((r) => r.id);
  for (const id of ["dnd5e-animations", "vision-5e", "dice-so-nice", "combat-tracker-dock", "quench","JB2A_DnD5e"]) {
    assert.ok(rec.includes(id), `${id} recommended`);
    assert.ok(!req.includes(id), `${id} not required`);
  }
});

test("2.28.1: active effects from JJK items defer; others keep Automated Animations", () => {
  const jjkItem = { documentName: "Item", flags: { jjk5e: { technique: "Cursed Buds", rev: "1" } } };
  assert.equal(X.aaShouldDefer({ activeEffect: true, item: { flags: { jjk5e: { kind: "zone" } } } }), true, "a JJK effect");
  assert.equal(X.aaShouldDefer({ activeEffect: true, item: { flags: {}, parent: jjkItem } }), true, "carried by a JJK item");
  assert.equal(X.aaShouldDefer({ activeEffect: true, item: { flags: {} }, originItem: jjkItem }), true, "applied by a JJK item");
  assert.equal(X.aaShouldDefer({ activeEffect: true, item: { flags: {} }, originItem: { flags: {} } }), false, "a Bless spell keeps its preset");
  assert.equal(X.splatterColor({ tokenFlags: { jjk5e: { summon: { id: "x" } } } }), X.SPLATTER_COLORS.shikigami);
});

test("2.28.1: a GM-only vow gets a GM-only (secret) Calendaria note", () => {
  const [e] = X.jjkCalendarEvents({ vows: [{ id: "s", active: true, visibility: "gm", duration: { seconds: 60, since: 0 } }] });
  assert.equal(e.visibility, "secret");
  const [p] = X.jjkCalendarEvents({ vows: [{ id: "p", active: true, visibility: "public", duration: { seconds: 60, since: 0 } }] });
  assert.equal(p.visibility, "visible");
});

test("The table dependencies use verified install URLs and the standalone calendar", () => {
  const m = JSON.parse(fs.readFileSync("module.json"));
  const { requires, recommends, systems } = m.relationships;
  const ids = [...requires, ...recommends].map(d=>d.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(requires.map(d=>d.id).sort(), [
    "autoanimations","beneos-module","bg3-hud-core","bg3-hud-dnd5e","calendaria","dae",
    "fxmaster","midi-qol","sequencer","splatter","tokenmagic"
  ]);
  assert.equal(m.compatibility.minimum,"14.369");
  assert.equal(systems.find(s=>s.id==="dnd5e").compatibility.minimum,"6.1.0");
  for (const dep of requires) {
    assert.equal(dep.type,"module");
    const url = new URL(dep.manifest);
    assert.equal(url.protocol,"https:");
    assert.ok(url.pathname.endsWith("/module.json"));
    assert.ok(dep.compatibility.minimum);
  }
  const calendar = requires.find(d=>d.id==="calendaria");
  assert.equal(calendar.manifest,"https://github.com/Sayshal/Calendaria/releases/download/release-1.1.3/module.json");
  assert.equal(calendar.compatibility.minimum,"1.1.3");
  for (const id of ["enhancedcombathud-dnd5e","token-action-hud-dnd5e","3ds-atlas"]) assert.ok(!ids.includes(id));
});
