// Sealed Ink tables and tabs (v1.77): career window markup and module-document detection.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

test("career window renders accessible tabs and a bounded reputation ledger", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk; env.game.user.isGM = true;
  const a = env.addActor({ name: "Yuji", flags: { jjk5e: { career: { grade: 3, recs: [], history: [], rep: { tokyo: 5, kamo: -5 },
    missions: [{ id: "m1", title: "Shibuya", status: "active", reward: 1, journal: "JournalEntry.x" }] } } } });
  const C = J.makeCareerClass(); const app = new C({}); app.actor = a;
  for (const tab of ["grade", "missions", "rep"]) {
    app.tab = tab;
    const html = await app._renderHTML();
    assert.match(html, /role="tablist"/);
    assert.equal((html.match(/role="tab"/g) ?? []).length, 3);
    assert.match(html, new RegExp(`data-tab="${tab}" aria-selected="true"`));
  }
  app.tab = "missions";
  const missions = await app._renderHTML();
  assert.match(missions, /<li data-id="[^"]*" class="active"><button type="button" class="jjk-mission-open" data-action="open" data-uuid="JournalEntry.x"/,
    "the journal opens from a real button, so Pass/Fail inside the row stay reachable by keyboard");
  assert.doesNotMatch(missions, /role="button"[^>]*>(?:(?!<\/li>).)*data-action="pass"/s);
  app.tab = "rep";
  const rep = await app._renderHTML();
  assert.match(rep, /data-f="tokyo" data-d="1" disabled/, "max reputation disables +");
  assert.match(rep, /data-f="kamo" data-d="-1" disabled/, "min reputation disables −");
  assert.match(rep, /<tr class="pos" data-f="tokyo">/);
});

test("module documents are detected through pack, source or flags", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  assert.equal(J.isModuleDoc({ pack: "jjk5e.jjk5e-rules" }), true);
  assert.equal(J.isModuleDoc({ _stats: { compendiumSource: "Compendium.jjk5e.jjk5e-tables.RollTable.x" } }), true);
  assert.equal(J.isModuleDoc({ parent: { flags: { jjk5e: { technique: "x" } } } }), true);
  assert.equal(J.isModuleDoc({ pack: "dnd5e.rules", flags: {} }), false);
});

test("the GM can approve an exceptional promotion while ordinary promotion requires trials", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const actor = env.addActor({ flags: { jjk5e: { career: { grade: 3, rep: { tokyo: 3 } } } } });
  const Career = J.makeCareerClass(); const app = new Career({}); app.actor = actor;
  assert.match(await app._renderHTML(), /data-action="overrideGrade"/);
  assert.equal(await J.promote(actor), false);
  env.game.user.isGM = false;
  assert.doesNotMatch(await app._renderHTML(), /data-action="overrideGrade"/);
  assert.equal(await J.overridePromotion(actor), false);
  env.game.user.isGM = true;
  env.context.foundry.applications.api.DialogV2.confirm = async () => false;
  assert.equal(await J.overridePromotion(actor), false);
  env.context.foundry.applications.api.DialogV2.confirm = async () => true;
  assert.equal(await J.overridePromotion(actor), true);
  const career = J.getCareer(actor);
  assert.equal(career.grade, "2");
  assert.equal(career.rep.tokyo, 3);
  assert.match(career.history[0].text, /Career.OverridePromoted/);
});

test("world reputation groups keep separate scores on each actor and restore them after removal", async () => {
  const env = createEnv(); await env.boot(); const J = env.jjk;
  const first = env.addActor({}), second = env.addActor({});
  assert.equal(await J.addReputationGroup("  Comité   <Sur>  "), true);
  assert.equal(await J.addReputationGroup("comité <sur>"), false);
  const { id } = J.reputationGroups().find(group => group.name === "Comité <Sur>");
  assert.equal(await J.setReputation(first, id, 4), true);
  assert.equal(await J.setReputation(second, id, -2), true);
  const Career = J.makeCareerClass(); const app = new Career({}); app.actor = first; app.tab = "rep";
  assert.match(await app._renderHTML(), /Comité &lt;Sur&gt;/);
  assert.equal(await J.removeReputationGroup(id), true);
  assert.doesNotMatch(await app._renderHTML(), /Comité/);
  assert.equal(await J.setReputation(first, id, 1), false);
  env.game.user.isGM = false;
  assert.equal(await J.addReputationGroup("Otro grupo"), false);
  assert.equal(await J.removeReputationGroup("tokyo"), false);
  assert.doesNotMatch(await app._renderHTML(), /data-action="(?:addRepGroup|removeRepGroup)"/);
  env.game.user.isGM = true;
  assert.equal(await J.addReputationGroup("Comité <Sur>"), true);
  assert.equal(J.reputationGroups().find(group => group.id === id).archived, undefined);
  assert.equal(J.getCareer(first).rep[id], 4);
  assert.equal(J.getCareer(second).rep[id], -2);
});
