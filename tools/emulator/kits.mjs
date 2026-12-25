#!/usr/bin/env node
/**
 * Every innate technique with its whole kit, as a table plays it. Complements audit.mjs, which uses each activity alone:
 *   node tools/emulator/kits.mjs [--levels 1,3,6,11,18] [--user gm|player] [--no-midi] [--technique "Heart Catch"] [--buttons]
 *
 *  - scene with tokens, dialogs answered with their main button, active effects applied to the data;
 *  - a started combat: one activity per turn, then 12 more rounds, the end of the combat and a long rest;
 *  - what that order never reached is tried again in combats of its own, each with something it may need (see SCENES);
 *  - reports errors, effects left with unresolved values, CE outside its limits, and activities that never did anything
 *    with the reason the module gave. --buttons also clicks every button of the chat cards.
 *
 * Exit code 1 when something failed. "Never used" is information: most of them need a state this order does not reach.
 */
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (typeof vm.SourceTextModule !== "function") {
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const { createWorld, addCharacter, addTarget, ceOf, ROOT } = await import("./world.mjs");

const argv = process.argv.slice(2);
const opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const levels = String(opt("levels", "18")).split(",").map(Number);
const only = opt("technique", null), user = opt("user", "gm"), midi = !argv.includes("--no-midi"), buttons = argv.includes("--buttons");

const docs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/jjk5e-techniques.json"), "utf8")).documents;
const techniques = [...new Set(docs.map((d) => d.flags?.jjk5e?.technique).filter(Boolean))].filter((t) => !only || t === only);
const creatures = JSON.parse(fs.readFileSync(path.join(ROOT, "data/jjk5e-shikigami.json"), "utf8")).documents;
const rejected = [];
process.on("unhandledRejection", (e) => rejected.push(e?.stack ?? String(e)));

const report = { used: 0, clicked: 0, errors: [], values: new Set(), ce: [], never: [], later: {} };
const missed = [];
const UNRESOLVED = /JJK[A-Z]{3}|undefined|NaN|\[object/;

function kitOf(technique, level) {
  return docs.filter((d) => {
    const f = d.flags?.jjk5e;
    return f?.technique === technique && (Number(f.level) || 0) <= level && (!f.reversal || (level >= 6 && level >= (Number(f.reversalLevel) || 1)));
  }).map((d) => structuredClone(d));
}

/** The module groups equal notices and only updates the first one: here each of them is the answer to one use. */
const everyNotice = (w) => { w.context.ui.notifications.update = (_note, { message } = {}) => w.notes.push(["warn", message]); };
const WEAPON = (id, name, value, reach) => ({ _id: id, name, type: "weapon", system: { equipped: true, quantity: 1, type: { value }, properties: [], range: reach, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "action" }, attack: { ability: "", type: { value: value.endsWith("R") ? "ranged" : "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } });
const named = (actor, test) => [...actor.items].flatMap((i) => [...i.system.activities?.values?.() ?? []].filter((a) => test(i, a)));
/** Things that an ability may need and the plain order does not give. Each one gets a new combat; `s` has the actor, the enemy and an ally. */
const SCENES = {
  "nothing but a weapon in hand": () => {},
  "its domain open": async (s) => { for (const a of named(s.actor, (i, x) => i.flags?.jjk5e?.domainActivity === x.id)) await s.use(a); },
  "an ally as the target": (s) => s.w.foundryExtra.target(s.ally),
  "itself as the target": (s) => s.w.foundryExtra.target(s.actor),
  "everybody as the target": (s) => s.w.foundryExtra.target(s.actor, s.ally, s.enemy),
  "a cursed spirit at 0 hit points": async (s) => { await s.enemy.update({ "system.details.type.value": "fiend", "system.details.cr": 1, "flags.jjk5e.cursedSpirit": true, "system.attributes.hp.value": 0 }); },
  "a held and restrained enemy": async (s) => { for (const c of ["grappled", "restrained"]) await s.enemy.toggleStatusEffect(c, { active: true }); }
};
/** What a few abilities ask for by name: their own state, as a table reaches it. The first pattern that fits «item → activity» prepares it. */
const spiritData = { "system.details.type": { value: "undead", subtype: "Cursed Spirit" }, "system.details.cr": 2, "system.attributes.hp.value": 0 };
/** Somebody else's technique whose DNA the vengeful spirit already has. */
const copyFrom = async (s) => { const donor = addCharacter(s.w, { name: "Donor", level: 18, items: docs.filter((d) => d.flags?.jjk5e?.technique === "Shrine" && !d.flags.jjk5e.reversal).map((d) => structuredClone(d)) }); await s.actor.setFlag("jjk5e", "mimicryDNA", [{ uuid: donor.uuid }]); };
const STATES = [
  [/^Mantle of Resolve → Mantle/, (s) => s.first("Freezing Resolve", "Freezing Resolve — 4")],
  [/^Mantle of Resolve → Ring/, async (s) => { await s.first("Freezing Resolve", "Freezing Resolve — 4"); await s.first("Mantle of Resolve", "Mantle"); await s.round(); }],
  [/^Maximum: Prized Creation/, async (s) => { await s.ally.createEmbeddedDocuments("Item", [WEAPON("kitkitkitfist001", "Fists", "natural", { reach: 5 })]); s.w.foundryExtra.target(s.ally);
    const picks = { a: "str", b: "con", mutation: ["4", "7", "9"], ability: "dex", move: "swim" };
    s.w.foundryExtra.autoDialogs({ pick: (form) => { for (const [name, value] of Object.entries(picks)) { if (Array.isArray(value)) for (const b of form.querySelectorAll(`[name="${name}"]`)) b.checked = value.some((v) => String(b.value).startsWith(v)); else { const x = form.querySelector(`[name="${name}"]`); if (x) x.value = value; } } } }); }],
  [/^Mimicry → Replicate/, (s) => copyFrom(s)],
  [/^Domain Expansion: True Mutual Love → Initiative/, async (s) => { await copyFrom(s); s.w.dice.push(20); await s.first("Mimicry", "Replicate"); s.w.dice.length = 0; await s.round(); await s.domain(); await s.round(); }],
  [/^Cursed Spirit Absorption/, (s) => s.enemy.update(spiritData)],
  [/^Maximum: Uzumaki → Uzumaki \(2/, async (s) => { for (const n of [1, 2]) s.w.addActor({ name: `Ghoul ${n}`, type: "npc", system: { details: { cr: 3 }, attributes: { hp: { value: 30, max: 30 }, prof: 2 } }, flags: { jjk5e: { cursedSpirit: { caster: s.actor.uuid } } } }); s.w.foundryExtra.autoDialogs({ pick: (form) => { for (const b of form.querySelectorAll('[name="s"]')) b.checked = true; } }); }],
  [/→ Executioner's Sword/, async (s) => { await s.domain(); for (let n = 0; n < 12 && !s.actor.flags.jjk5e.burnoutSpared; n++) { s.w.dice.push(20, 20, 20, 1, 1); await s.first("Domain Expansion: Deadly Sentencing", "Trial"); s.w.dice.length = 0; await s.round(); } }],
  [/^Sunshine/, async (s) => { await s.first("Sunny Day", "Action"); await s.round(); }],
  [/^Warstaff → Foresight/, async (s) => { for (let n = 0; n < 5; n++) { await s.first("Warstaff", "Ink"); await s.round(); } }],
  [/^Soul Multiplicity/, (s) => { for (const n of [1, 2, 3]) s.w.addActor({ name: `Transfigured ${n}`, type: "npc", system: { attributes: { hp: { value: 10, max: 10 } } }, flags: { jjk5e: { transfigured: { caster: s.actor.uuid } } } }); }],
  [/^The Fever/, async (s) => { await s.actor.createEmbeddedDocuments("ActiveEffect", [{ name: "Jackpot", flags: { jjk5e: { jackpot: true } } }]); await s.actor.update({ "system.attributes.hp.value": 0 }); }],
  [/→ Momentum strike/, async (s) => { const token = [...s.w.foundryExtra.scene.tokens.values()].find((k) => k.actor?.uuid === s.actor.uuid); await token.update({ x: 600 }); await s.round(); await token.update({ x: 1000 }); }],
  [/→ Zero Virtual Mass/, (s) => s.first("Virtual Mass Decrease", "Virtual Mass Decrease (X", { scaling: 10 })],
  [/→ Shadow Storage: put/, (s) => s.blade.update({ "system.equipped": false, "system.weight": { value: 3, units: "lb" } })],
  [/^Regurgitation/, async (s) => { await s.actor.setFlag("jjk5e", "devourMemory", [{ memory: "m1", group: "sense", name: "Old sense", from: "Ogre", source: "x", changes: [], data: null, hp: 60 }]); s.w.foundryExtra.autoDialogs({ pick: (form) => { const one = form.querySelector('[name="ability"]'); if (one) one.checked = true; } }); }]
];
/** Another combat for one activity: a scene of the list, and then what the rest of its technique leaves behind. */
async function another(technique, level, key) {
  const [itemId, activityId] = key.split(".");
  const label = kitOf(technique, level).filter((d) => d._id === itemId || d.id === itemId).map((d) => `${d.name} → ${d.system.activities[activityId]?.name}`)[0] ?? "";
  for (const [name, prepare] of Object.entries(SCENES)) if (await attempt(prepare, false)) { report.later[name] = (report.later[name] ?? 0) + 1; return true; }
  const own = STATES.find(([test]) => test.test(label));
  if (own && await attempt(own[1], false)) { report.later["the state it asks for"] = (report.later["the state it asks for"] ?? 0) + 1; return true; }
  if (await attempt(() => {}, true)) { report.later["another ability first"] = (report.later["another ability first"] ?? 0) + 1; return true; }
  return false;
  async function attempt(prepare, chain) {
    const w = await createWorld({ profile: "v14", midi, user });
    try {
      everyNotice(w);
      const extra = level >= 6 ? ["Reverse Cursed Technique", "Cursed Technique Reversal"] : [];
      const actor = addCharacter(w, { name: "Tester", level, ce: 500, items: [...extra, ...kitOf(technique, level), WEAPON("kitkitkitblade01", "Blade", "martialM", { reach: 5 }), WEAPON("kitkitkitbow0001", "Bow", "martialR", { value: 150, long: 600 })], flags: { jjk5e: { technique } } });
      const ally = addCharacter(w, { name: "Ally", level, ce: 100 }), enemy = addTarget(w, { name: "Enemy", hp: 90000 });
      w.foundryExtra.placeToken(actor, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(ally, { x: 1000, y: 1100 }); w.foundryExtra.placeToken(enemy, { x: 1100, y: 1000, disposition: -1 });
      for (const d of creatures) w.addActor(structuredClone(d));
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
      await w.api.applyScaling(actor); await w.settle();
      const combat = await w.startCombat(actor, enemy), item = [...actor.items].find((i) => i.id === itemId || i._id === itemId), activity = item?.system.activities.get(activityId);
      if (!activity) return false;
      const state = () => JSON.stringify([ceOf(actor).value, [...actor.effects].map((e) => e.id), [...enemy.effects].map((e) => e.id), w.chat.length, enemy.system.attributes.hp.value, [...w.foundryExtra.scene.tokens.keys()]]);
      const use = async (a, usage = {}) => { try { const done = await a.use(usage, { configure: false }, {}); await w.settle(); return done; } catch (e) { report.errors.push(`${technique} (${level}) · again · ${a.item?.name} → ${a.name}: ${e.stack}`); return null; } };
      const round = async () => { await combat.next(); await combat.next(); };
      const works = async () => { await calm(); w.notes.length = 0; const before = state(); const done = await use(activity); if (!done && w.notes.length) { if (process.env.WHY) console.error(label, "✗", w.notes.map((n) => n[1]).join(" / ").slice(0, 200)); return false; } if (!done) await calm(); if (process.env.WHY) console.error("✓", activity.item.name, "→", activity.name, !!done, done ? "" : state() !== before ? `${before} ⇒ ${state()}` : ""); return !!done || state() !== before; };
      w.foundryExtra.target(enemy);
      const calm = async () => { for (let i = 0; i < 12; i++) await w.settle(); };
      const first = async (name, start, usage) => { for (const a of named(actor, (i, x) => i.name === name && x.name.startsWith(start)).slice(0, 1)) await use(a, usage); await calm(); w.foundryExtra.target(enemy); };
      await prepare({ w, actor, ally, enemy, use, first, round: async () => { await round(); await calm(); }, domain: async () => { await SCENES["its domain open"]({ actor, use }); await calm(); }, blade: [...actor.items].find((i) => i.name === "Blade") });
      if (await works()) return true;
      if (!chain) return false;
      // Its own item first, then the rest of the technique; now with the action spent, now on a new turn.
      const rest = named(actor, (i, a) => i.flags?.jjk5e?.technique === technique && a !== activity).sort((a, b) => (b.item.id === item.id) - (a.item.id === item.id));
      for (const first of rest) { w.foundryExtra.target(enemy); actor.system.attributes.hp.value = 100; if (!await use(first)) continue; w.foundryExtra.target(enemy); if (await works()) return true; await round(); if (await works()) return true; }
      return false;
    } finally { for (const e of w.errors.splice(0)) report.errors.push(`${technique} (${level}) · again: ${String(e?.stack ?? e).slice(0, 500)}`); w.dispose?.(); }
  }
}

async function play(technique, level) {
  const w = await createWorld({ profile: "v14", midi, user });
  everyNotice(w);
  const extra = level >= 6 ? ["Reverse Cursed Technique", "Cursed Technique Reversal"] : [];
  const actor = addCharacter(w, { name: "Tester", level, ce: 500, items: [...extra, ...kitOf(technique, level)], flags: { jjk5e: { technique } } });
  w.foundryExtra.placeToken(actor, { x: 1000, y: 1000 });
  const enemy = addTarget(w, { name: "Enemy", hp: 90000 });
  w.foundryExtra.placeToken(enemy, { x: 1100, y: 1000, disposition: -1 });
  // The module copies its creatures to the world on first load; the summon activities point at those actors.
  for (const d of creatures) w.addActor(structuredClone(d));
  w.foundryExtra.openCanvas();
  w.foundryExtra.autoDialogs();
  await w.api.applyScaling(actor);
  await w.settle();

  let where = "";
  w.Hooks.on("createActiveEffect", (effect) => {
    if (effect.parent?.documentName !== "Actor") return;
    for (const c of [...effect.changes ?? [], ...effect.system?.changes ?? []]) if (UNRESOLVED.test(String(c.value))) report.values.add(`${where} → ${effect.name}: ${c.key} = ${c.value}`);
  });
  const check = () => {
    for (const e of [...w.errors.splice(0), ...rejected.splice(0)]) report.errors.push(`${where}: ${String(e?.stack ?? e).slice(0, 500)}`);
    const { value, max } = ceOf(actor);
    if (!(value >= 0 && value <= max)) report.ce.push(`${where}: ${value}/${max}`);
  };
  const state = () => JSON.stringify([ceOf(actor).value, [...actor.effects].map((e) => e.id), [...enemy.effects].map((e) => e.id), w.chat.length,
    enemy.system.attributes.hp.value, [...w.foundryExtra.scene.tokens.keys()]]);

  const combat = await w.startCombat(actor, enemy);
  const pending = new Map();
  const activities = [...actor.items].filter((i) => i.flags?.jjk5e?.technique === technique).flatMap((i) => [...i.system.activities?.values?.() ?? []].map((a) => [i, a]));
  // Twice: an effect of a later activity can be what an earlier one needed.
  for (let pass = 0; pass < 2; pass++) for (const [item, activity] of activities) {
    const key = `${item.id}.${activity.id}`;
    if (pass && !pending.has(key)) continue;
    where = `${technique} (${level}) · ${item.name} → ${activity.name}`;
    actor.system.attributes.hp.value = 100;
    enemy.system.attributes.hp.value = 90000;
    w.foundryExtra.target(enemy);
    const before = state(), notes = w.notes.length;
    let result = null;
    try { result = await activity.use({}, { configure: false }, {}); await w.settle(); } catch (e) { report.errors.push(`${where}: ${e.stack}`); }
    check();
    if (result || state() !== before) { report.used++; pending.delete(key); }
    else pending.set(key, `${where}: ${w.notes.slice(notes).map((n) => n[1]).join(" / ") || pending.get(key)?.split(": ").slice(1).join(": ") || "no message"}`);
    await combat.next(); await combat.next();
    check();
  }
  if (pending.size) missed.push({ technique, level, pending: Object.fromEntries(pending) });

  if (buttons) for (const message of [...w.chat]) {
    const card = () => {
      const li = w.document.createElement("li");
      li.className = "chat-message message";
      li.dataset.messageId = message.id;
      li.innerHTML = `<div class="message-content">${message.content ?? ""}</div>`;
      w.document.body.append(li);
      w.Hooks.callAll("renderChatMessageHTML", message, li, {});
      return li;
    };
    const count = card().querySelectorAll("button").length;
    for (let n = 0; n < count; n++) {
      const li = card(), button = li.querySelectorAll("button")[n];
      where = `${technique} (${level}) · card button «${button?.textContent.trim().slice(0, 60)}»`;
      if (button && !button.disabled) { w.foundryExtra.target(enemy); button.click(); await w.settle(); report.clicked++; check(); }
      li.remove();
    }
  }
  where = `${technique} (${level}) · 12 rounds, end of combat and long rest`;
  for (let n = 0; n < 24; n++) await combat.next();
  await combat.end();
  await w.game.time.advance(600);
  await actor.longRest({ dialog: false, chat: false });
  await w.settle();
  check();
  w.dispose?.();
}

// A process of its own for each technique: every combat is a whole world, and Node never lets go of its modules.
const again = opt("again", null);
if (again) {
  for (const key of again.split(",")) if (!await another(only, levels[0], key)) report.never.push(key);
  console.log(`AGAIN${JSON.stringify({ never: report.never, later: report.later, errors: report.errors })}`);
  process.exit(0);
}
for (const level of levels) for (const technique of techniques) await play(technique, level);
for (const { technique, level, pending } of missed) {
  const child = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), "--technique", technique, "--levels", String(level), "--user", user, ...(midi ? [] : ["--no-midi"]), "--again", Object.keys(pending).join(",")], { encoding: "utf8", maxBuffer: 1e8 });
  const text = child.stdout?.split("AGAIN")[1];
  if (process.env.WHY) process.stderr.write(child.stderr);
  if (!text) { report.errors.push(`${technique} (${level}) · again: ${String(child.stderr || child.signal).slice(-500)}`); report.never.push(...Object.values(pending)); continue; }
  const found = JSON.parse(text);
  report.errors.push(...found.errors); report.never.push(...found.never.map((key) => pending[key]));
  for (const [name, n] of Object.entries(found.later)) report.later[name] = (report.later[name] ?? 0) + n;
}

const failed = report.errors.length + report.values.size + report.ce.length;
console.log(`${techniques.length} technique(s) · level ${levels.join(", ")} · Midi ${midi ? "on" : "off"} · ${user}`);
console.log(`${report.used} uses in combat${buttons ? `, ${report.clicked} card buttons` : ""} · ${report.errors.length} error(s) · ${report.values.size} unresolved value(s) · ${report.ce.length} CE out of range`);
if (Object.keys(report.later).length) console.log(`Used in a combat of their own: ${Object.entries(report.later).map(([name, n]) => `${n} with ${name}`).join(", ")}`);
for (const [title, list] of [["Errors", report.errors], ["Unresolved values", [...report.values]], ["CE", report.ce], [`Never used (${report.never.length})`, report.never]]) {
  if (list.length) console.log(`\n${title}\n${list.map((x) => `- ${x}`).join("\n")}`);
}
process.exit(failed ? 1 : 0);
