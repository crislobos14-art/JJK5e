#!/usr/bin/env node
/**
 * Every innate technique with its whole kit, as a table plays it. Complements audit.mjs, which uses each activity alone:
 *   node tools/emulator/kits.mjs [--levels 1,3,6,11,18] [--user gm|player] [--no-midi] [--technique "Heart Catch"] [--buttons]
 *
 *  - scene with tokens, dialogs answered with their main button, active effects applied to the data;
 *  - a started combat: one activity per turn, then 12 more rounds, the end of the combat and a long rest;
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

const report = { used: 0, clicked: 0, errors: [], values: new Set(), ce: [], never: [] };
const UNRESOLVED = /JJK[A-Z]{3}|undefined|NaN|\[object/;

function kitOf(technique, level) {
  return docs.filter((d) => {
    const f = d.flags?.jjk5e;
    return f?.technique === technique && (Number(f.level) || 0) <= level && (!f.reversal || (level >= 6 && level >= (Number(f.reversalLevel) || 1)));
  }).map((d) => structuredClone(d));
}

async function play(technique, level) {
  const w = await createWorld({ profile: "v14", midi, user });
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
  report.never.push(...pending.values());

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

for (const level of levels) for (const technique of techniques) await play(technique, level);

const failed = report.errors.length + report.values.size + report.ce.length;
console.log(`${techniques.length} technique(s) · level ${levels.join(", ")} · Midi ${midi ? "on" : "off"} · ${user}`);
console.log(`${report.used} uses in combat${buttons ? `, ${report.clicked} card buttons` : ""} · ${report.errors.length} error(s) · ${report.values.size} unresolved value(s) · ${report.ce.length} CE out of range`);
for (const [title, list] of [["Errors", report.errors], ["Unresolved values", [...report.values]], ["CE", report.ce], [`Never used (${report.never.length})`, report.never]]) {
  if (list.length) console.log(`\n${title}\n${list.map((x) => `- ${x}`).join("\n")}`);
}
process.exit(failed ? 1 : 0);
