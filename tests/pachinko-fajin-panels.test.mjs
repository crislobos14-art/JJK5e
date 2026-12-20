import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.Hooks ??= { once() {}, on() {} };
globalThis.game = {
  i18n: { lang: "es" }, user: { id: "p1", isGM: false },
  users: [{ id: "p1", isGM: false, active: true }], combat: null, time: { worldTime: 0 },
  settings: { get: () => { throw new Error("unset"); } },
  modules: { get: () => ({ active: false, api: {} }) }
};
globalThis.foundry = { utils: { hasProperty: () => false } };
const pp = await import("../scripts/jjk5e-technique-passives.mjs");
const tt = await import("../scripts/jjk-technique-trackers.mjs");

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);
const activities = (ids, used = []) => new Map(ids.map((id) => [id, { id, use: async () => { used.push(id); } }]));
function actorWith(technique, items, flags = {}) {
  const store = { technique, ceAbility: "wis", techTrackers: {}, ...flags };
  const actor = {
    id: "a1", name: "Hakari", isOwner: true, effects: [], items,
    flags: { jjk5e: store }, system: { details: { level: 6 }, attributes: { prof: 3, hp: { max: 50 } }, abilities: { wis: { mod: 3 } } },
    getFlag: (_ns, k) => store[k], testUserPermission: () => true,
    update: async (u) => { for (const [k, v] of Object.entries(u)) if (k.startsWith("flags.jjk5e.techTrackers.")) store.techTrackers[k.split(".").pop()] = v; }
  };
  for (const item of items) item.parent = actor;
  return actor;
}

test("1 · the bet odds follow the V.6 event table and add up to 100 %", () => {
  const base = pp.pachinkoEventOdds(0);
  assert.deepEqual(base.map((r) => r.key), ["transport", "seat", "squeeze", "lastTrain"]);
  [0.45, 0.25, 0.2, 0.1].forEach((p, i) => close(base[i].chance, p));
  for (const bonus of [0, 5, 10, 19]) for (const keep of [1, 2, 3]) close(pp.pachinkoEventOdds(bonus, keep).reduce((s, r) => s + r.chance, 0), 1);
  close(pp.pachinkoEventOdds(19)[3].chance, 1);
  assert.ok(pp.pachinkoEventOdds(0, 2)[3].chance > base[3].chance, "advantage favours Last Train");
});

test("2 · multiplier odds and jackpot chance (triples on 3dN, re-rolled up to the multiplier)", () => {
  const m = pp.pachinkoMultiplierOdds(0);
  assert.deepEqual(m.map((r) => r.range), ["1–12", "13–15", "16–17", "18–19", "20+"]);
  [0.6, 0.15, 0.1, 0.1, 0.05].forEach((p, i) => close(m[i].chance, p));
  close(pp.pachinkoMultiplierOdds(19)[4].chance, 1);
  close(pp.jackpotChance(6, 0), 1 / 36);
  close(pp.jackpotChance(6, 3), 1 - (35 / 36) ** 4);
  close(pp.pachinkoJackpotOdds(6, 19), 1, "Rainbow is a sure jackpot");
  assert.ok(pp.pachinkoJackpotOdds(6, 0) > pp.pachinkoJackpotOdds(12, 0));
});

test("3 · the event countdown: combat rounds, then world time", () => {
  const event = { rounds: 3, combat: "c1", round: 2, turn: 1, time: 0 };
  assert.equal(tt.pachinkoRoundsLeft(event, { id: "c1", started: true, round: 3, turn: 0 }), 2);
  assert.equal(tt.pachinkoRoundsLeft(event, { id: "c1", started: true, round: 5, turn: 0 }), 1);
  assert.equal(tt.pachinkoRoundsLeft(event, { id: "c1", started: true, round: 5, turn: 1 }), 0);
  assert.equal(tt.pachinkoRoundsLeft({ rounds: 2, time: 0 }, null, 6), 1);
  assert.equal(tt.pachinkoRoundsLeft({ rounds: 2, time: 0 }, null, 12), 0);
  assert.equal(tt.pachinkoRoundsLeft(null), null);
});

const GAMBLE_IDS = ["kspW9PPSA9yKZuyu", "TXwXx9fXzICCIwJX", "2YBYxZ5VY36SuFOh", "9tZPXV2hWCQnKAV3", "XqirC5HlyduiZnUJ", "lCJvMV7ilsXNpeYs"];
const gamble = (spent, used) => ({ name: "Domain Expansion: Idle Death Gamble",
  flags: { jjk5e: { technique: "Pachinko Fever", domainActivity: "kspW9PPSA9yKZuyu", freeDomainUses: true } },
  system: { uses: { max: 1, spent }, activities: activities(GAMBLE_IDS, used) } });

test("4 · Pachinko table: expectation, odds, free expansion and play buttons in the panel", async () => {
  const used = [];
  const actor = actorWith("Pachinko Fever", [gamble(0, used)], { techTrackers: { expectation: { value: 70 } } });
  const html = tt.panelSection(actor);
  assert.match(html, /Bonificador \+7: 1 por cada 10 % de expectativa/, "the bonus rule lives in the info tip");
  assert.match(html, /Transport Gate/);
  assert.match(html, /Last Train/);
  assert.match(html, /Arcoíris: jackpot automático/);
  assert.match(html, /Dominio · gratis \(1\)<\/button>/);
  assert.match(html, /<b>1<\/b> dominio gratis/, "the free domain shows as a chip");
  assert.match(html, /data-op="window"/);
  assert.match(html, /Apostar: d20 \+ 7<\/button>/);
  assert.match(html, /data-arg="lCJvMV7ilsXNpeYs"\s+disabled/, "the multiplier waits for an event");
  assert.equal(tt.freeExpansionsLeft(actor), 1);
  assert.equal(await tt.act(actor, { tracker: "expectation", op: "use", arg: "XqirC5HlyduiZnUJ" }), true);
  assert.deepEqual(used, ["XqirC5HlyduiZnUJ"]);
  assert.equal(await tt.act(actor, { tracker: "expectation", op: "use", arg: "nope" }), false);
});

test("5 · Pachinko table during an event: highlighted row, countdown, bet locked; spent expansion costs 20 CE", () => {
  const actor = actorWith("Pachinko Fever", [gamble(1)], { techTrackers: { expectation: { value: 40 } },
    pachinkoEvent: { key: "seat", die: 10, rounds: 4, time: 0 } });
  const html = tt.panelSection(actor);
  assert.match(html, /Evento: Seat Argument · dados del jackpot 3d10/);
  assert.match(html, /quedan 4 asalto\(s\)/);
  assert.match(html.replace(/ data-label="[^"]*"/g, "").replace(/<\/?div>/g, ""), /<tr class="on"><td>10–14<\/td>/);
  assert.match(html, /data-arg="XqirC5HlyduiZnUJ"\s+disabled/);
  assert.match(html, /Dominio · 20 EM<\/button>/);
  assert.equal(tt.freeExpansionsLeft(actor), 0);
});

test("6 · Fa Jin reads and writes the Store and Release uses the techniques spend; its table lists the blasts", async () => {
  const sr = { name: "Store and Release", flags: { jjk5e: { technique: "Fa Jin" } },
    system: { uses: { max: 9, spent: 5 }, activities: activities(["7Q6eriB8SlAkXxjM", "KFjbrbzT5i4VEov2"]) },
    update: async (u) => { sr.system.uses.spent = u["system.uses.spent"]; } };
  const fist = { name: "Fist of Explosive Power", flags: { jjk5e: { technique: "Fa Jin" } }, system: { activities: activities(["fZFMhutSZEES7qco", "5bGgr3ZlxuYKmqhs"]) } };
  const actor = actorWith("Fa Jin", [sr, fist]);
  const def = tt.trackersFor(actor).find((d) => d.id === "jin");
  assert.equal(tt.readState(actor, def).value, 4);
  assert.equal(tt.readState(actor, def).max, 9);
  await tt.act(actor, { tracker: "jin", op: "inc" });
  assert.equal(sr.system.uses.spent, 4, "a charge gained shows on the item");
  const html = tt.panelSection(actor);
  assert.equal(tt.readState(actor, def).value, 5, "the tracker shows the charges; the panel no longer repeats them");
  assert.match(html, /10d6/);
  assert.match(html, /10d10/);
  assert.match(html, /Puño: cono<\/button>/);
  assert.match(html, /cono, salvación de CON, derribado al fallar/);
  assert.match(html, /\+2 al ataque por carga, hasta 3\./);
  assert.doesNotMatch(html, /data-arg="cbOplIjiLd2Rj3Iu"/, "Instantaneous Movement is not owned");
  assert.doesNotMatch(html, /Ganar 1<\/button>/);
  const flagOnly = actorWith("Fa Jin", []);
  assert.equal(tt.readState(flagOnly, tt.trackersFor(flagOnly)[0]).max, 9, "without the item the flag counter still works");
});

test("7 · Idle Death Gamble pack: free expansion on the domain activity, entries in play order", () => {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, "src/packs/jjk5e-techniques/domain-expansion-idle-death-gamble_JgbhHu3Xdg6y4dKN.json"), "utf8"));
  assert.equal(doc.flags.jjk5e.freeDomainUses, true);
  assert.equal(doc.flags.jjk5e.domainActivity, "kspW9PPSA9yKZuyu");
  assert.equal(doc.system.uses.max, "1");
  assert.ok(!doc.system.activities.wvrmw4fvEn5EbuDC, "the dead Free expansion entry is gone");
  const ordered = Object.values(doc.system.activities).sort((a, b) => a.sort - b.sort).map((a) => a.name);
  assert.match(ordered[0], /^Expand Domain \(free once per long rest, then 20 CE\)$/);
  assert.match(ordered[1], /^Attack: Green Balls/);
  assert.match(ordered[5], /^Bet: event roll/);
  assert.match(ordered.at(-1), /^JACKPOT/);
  assert.match(doc.system.activities.XqirC5HlyduiZnUJ.description.chatFlavor, /1-9 Transport Gate \(3d12\).*19\+ Last Train \(3d6\)/);
  assert.match(doc.system.activities.lCJvMV7ilsXNpeYs.description.chatFlavor, /20\+ Rainbow/);
  const agg = JSON.parse(fs.readFileSync(path.join(ROOT, "data/jjk5e-techniques.json"), "utf8")).documents.find((d) => d._id === doc._id);
  assert.equal(agg.flags.jjk5e.freeDomainUses, true);
});

test("8 · the pop-up setting is registered with both languages", () => {
  const src = fs.readFileSync(path.join(ROOT, "scripts/jjk5e.js"), "utf8");
  assert.match(src, /register\(MODULE_ID, "techTrackerPopup"/);
  for (const lang of ["en", "es"]) {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, `lang/${lang}.json`), "utf8"));
    assert.ok(j.JJK5E.Settings.techTrackerPopup.Name && j.JJK5E.Settings.techTrackerPopup.Hint, lang);
  }
});
