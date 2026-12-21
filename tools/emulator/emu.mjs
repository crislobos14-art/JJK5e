#!/usr/bin/env node
/**
 * JJK5e emulator CLI. Try the module without opening Foundry.
 *
 *   node tools/emulator/emu.mjs boot                     Load all esmodules (Foundry 14, dnd5e 6.1, Midi on) and report.
 *   node tools/emulator/emu.mjs matrix                   Boot every profile × Midi on/off × GM/player; one line each.
 *   node tools/emulator/emu.mjs list "Antigravity"       Activities of an item from data/*.json.
 *   node tools/emulator/emu.mjs use "Antigravity" [activity] [--also "Item"] [--dice 20,4] [--answers true]
 *                                                        Use one activity on a level-20 tester; show CE, chat, errors.
 *        [--roll] [--target] [--resist fire,cold]       --roll: press the card buttons (attack, damage/healing);
 *                                                        --target: a 100 HP NPC dummy takes the damage.
 *   node tools/emulator/emu.mjs save wis 15 [--also "Item"]   A saving throw of the tester against DC 15.
 *   node tools/emulator/emu.mjs damage 30 fire [--also "Item"] Apply 30 fire damage to the tester (dnd5e applyDamage).
 *   node tools/emulator/emu.mjs rest short|long "Item"   Spend the item's uses, rest, show what recovered.
 *   node tools/emulator/emu.mjs sheet "Antigravity" ["Item" ...] [--native] [--out file.html]
 *                                                        Render the tester's sheet (every tab) through the module's
 *                                                        render hooks into tools/emulator/out/sheet.html.
 *   node tools/emulator/emu.mjs level "Juggernaut" 5 [--technique "Antigravity"] [--down]
 *                                                        New character: the class through dnd5e's AdvancementManager, then
 *                                                        the module's own level-up (api.levelUp) to level 5; --down then
 *                                                        levels down once. Shows HP, CE, items gained and the flows.
 *   node tools/emulator/emu.mjs smoke [--pack jjk5e-techniques] [--roll]
 *                                                        Every activity of every item through activity.use(); lists failures.
 *   node tools/emulator/emu.mjs repl                     Interactive console with the world loaded.
 *
 * Options: --profile v14|v13  --nomidi  --player  --lang es  --with mod1,mod2  --chat [file.html]  --json  --first-run
 *          --random (real random dice; default: each die gives its average)  --no-dnd5e (bare harness, no dnd5e-lite)
 * Exit code 1 when anything threw or logged an error (usable in CI).
 */
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// vm.SourceTextModule needs --experimental-vm-modules: restart with it when missing.
if (typeof vm.SourceTextModule !== "function") {
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}

const { createWorld, addCharacter, addTarget, useActivity, findSource, ceOf, writeChatPreview, PROFILES, ROOT, MANIFEST } = await import("./world.mjs");
const fs = await import("node:fs");
const path = await import("node:path");

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => { const i = argv.indexOf(`--${name}`); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : fallback; };
const many = (name) => argv.flatMap((a, i) => (a === `--${name}` && argv[i + 1] ? [argv[i + 1]] : []));
const VALUE_OPTS = new Set(["profile", "lang", "with", "dice", "answers", "also", "chat", "resist", "pack", "out", "technique", "asi"]);
const positional = argv.filter((a, i) => !a.startsWith("--") && !(argv[i - 1]?.startsWith("--") && VALUE_OPTS.has(argv[i - 1].slice(2))));
const [command = "help", ...rest] = positional;

const worldOptions = () => ({ profile: opt("profile", "v14"), midi: !flag("nomidi"), user: flag("player") ? "player" : "gm", lang: opt("lang", "en"),
  modules: (opt("with", "") || "").split(",").filter(Boolean), firstRun: flag("first-run"), randomDice: flag("random"), dnd5e: !flag("no-dnd5e") });
const label = (o) => `Foundry ${PROFILES[o.profile]?.foundry} · dnd5e ${PROFILES[o.profile]?.dnd5e} · Midi ${o.midi ? "on" : "off"} · ${o.user}`;
const out = (o) => { if (flag("json")) console.log(JSON.stringify(o, null, 2)); };
const first = (s) => String(s).split("\n").slice(0, 2).join(" ⏎ ");

function printBoot(w, o) {
  console.log(`\n${label(o)}`);
  console.log(`${w.modulesLoaded} files loaded (${w.report.length} esmodules from module.json) · API ${w.api ? "ready" : "MISSING"} · ${w.healthy ? "OK" : "PROBLEMS"}`);
  for (const r of w.report) {
    const nHooks = Object.values(r.hooks).reduce((a, n) => a + n, 0);
    const mark = r.error ? "✗" : r.log.some((l) => l.level === "error") ? "!" : "✓";
    console.log(`  ${mark} ${r.module.padEnd(34)} ${String(nHooks).padStart(3)} hooks`);
    if (r.error) console.log(`      ${first(r.error)}`);
    for (const l of r.log) console.log(`      ${l.level}: ${first(l.text)}`);
  }
  for (const l of w.lifecycle) {
    if (!l.errors.length && !l.log.length) continue;
    console.log(`  hook ${l.hook}:`);
    for (const e of l.errors) console.log(`      error: ${first(e)}`);
    for (const x of l.log) console.log(`      ${x.level}: ${first(x.text)}`);
  }
}

async function boot() {
  const o = worldOptions();
  const w = await createWorld(o);
  printBoot(w, o);
  out({ options: o, healthy: w.healthy, report: w.report, lifecycle: w.lifecycle });
  return w.healthy;
}

async function matrix() {
  let ok = true;
  console.log("profile  midi  user    files  result");
  for (const profile of Object.keys(PROFILES)) for (const midi of [true, false]) for (const user of ["gm", "player"]) {
    const w = await createWorld({ profile, midi, user });
    const problems = w.report.filter((r) => r.error || r.log.some((l) => l.level === "error")).length
      + w.lifecycle.reduce((a, l) => a + l.errors.length + l.log.filter((x) => x.level === "error").length, 0);
    ok &&= w.healthy;
    console.log(`${profile.padEnd(8)} ${(midi ? "on" : "off").padEnd(5)} ${user.padEnd(7)} ${String(w.modulesLoaded).padStart(5)}  ${w.healthy ? "OK" : `${problems} problem(s) — run: boot --profile ${profile}${midi ? "" : " --nomidi"}${user === "player" ? " --player" : ""}`}`);
  }
  return ok;
}

function list() {
  const name = rest[0];
  if (!name) { console.error('Usage: list "<item name>"'); return false; }
  const src = findSource(name);
  if (!src) { console.error(`No item "${name}" in data/*.json`); return false; }
  console.log(`${src.doc.name} (${src.doc.type}, ${src.pack})`);
  for (const [id, a] of Object.entries(src.doc.system?.activities ?? {})) console.log(`  · ${a.name ?? id}  [${a.type}]`);
  return true;
}

async function use() {
  const [itemName, activityName] = rest;
  if (!itemName) { console.error('Usage: use "<item>" ["<activity>"]'); return false; }
  const o = worldOptions();
  const w = await createWorld(o);
  if (!w.healthy) { printBoot(w, o); console.log("\nThe world did not boot cleanly; results below may be wrong."); }
  const actor = addCharacter(w, { items: [itemName, ...many("also")] });
  const dice = (opt("dice", "") || "").split(",").filter(Boolean).map(Number);
  const answers = (opt("answers", "") || "").split(",").filter(Boolean).map((a) => (a === "true" ? true : a === "false" ? false : a));
  const resist = (opt("resist", "") || "").split(",").filter(Boolean);
  const target = flag("target") || resist.length ? addTarget(w, { traits: resist.length ? { dr: resist } : {} }) : null;
  const r = await useActivity(w, actor, itemName, activityName, { dice, answers, roll: flag("roll"), target });
  console.log(`\n${label(o)}`);
  console.log(`${r.item} → ${r.activity} [${r.type}]${r.cancelled ? "  — CANCELLED (a JJK gate or dnd5e consumption)" : ""}`);
  if (r.saveDC !== undefined) console.log(`Save DC ${r.saveDC}`);
  if (r.attackBonus !== undefined) console.log(`Attack bonus ${r.attackBonus >= 0 ? "+" : ""}${r.attackBonus}`);
  console.log(`CE ${r.ceBefore?.value}/${r.ceBefore?.max} → ${r.ceAfter?.value}/${r.ceAfter?.max}  (${(r.ceAfter?.value ?? 0) - (r.ceBefore?.value ?? 0)})`);
  for (const x of r.rolls) console.log(`  roll: ${x.formula} = ${x.total}${x.type ? ` ${x.type}` : ""}`);
  if (r.workflow) {
    const w = r.workflow;
    console.log(`Midi workflow: ${w.outcome} (last state ${w.state})`);
    if (w.attack) console.log(`  attack ${w.attack.formula} = ${w.attack.total}${w.attack.critical ? " CRITICAL" : ""}${w.attack.fumble ? " fumble" : ""} → hit: ${w.hit.join(", ") || "none"}`);
    for (const d of w.damage) console.log(`  damage ${d.formula} = ${d.total} ${d.type ?? ""}`);
    if (w.saved.length || w.failed.length) console.log(`  saves: succeeded ${w.saved.join(", ") || "none"} · failed ${w.failed.join(", ") || "none"}`);
    for (const d of w.damageList) console.log(`  applied: HP ${d.oldHP} → ${d.newHP} (${d.total})`);
    console.log(`  ${w.transitions} state transitions · RollComplete fired ${w.rollComplete}×${w.cancelledBy.length ? ` · cancelled by ${w.cancelledBy.join(", ")}` : ""}`);
    const shown = w.hooks.length > 40 ? [...w.hooks.slice(0, 36), `… ${w.hooks.length - 36} more`] : w.hooks;
    console.log(`  hooks: ${shown.join(" → ")}`);
  }
  if (r.targetEffects?.length) console.log(`Effects on ${target.name}: ${r.targetEffects.join(", ")}`);
  if (target) console.log(`${target.name} HP ${r.hpBefore?.value} → ${r.hpAfter?.value}${resist.length ? ` (resists ${resist.join(", ")})` : ""}`);
  if (r.effects.length) console.log(`Effects on actor: ${r.effects.join(", ")}`);
  for (const c of r.chat) console.log(`  chat: ${c.text}${c.roll !== undefined ? `  [roll ${c.roll}]` : ""}`);
  for (const [lvl, msg] of r.notifications) console.log(`  ${lvl}: ${msg}`);
  for (const e of r.errors) console.log(`  ERROR: ${first(e)}`);
  if (argv.includes("--chat")) {
    const file = opt("chat", path.join(ROOT, "tools/emulator/out/chat.html"));
    console.log(`Chat preview: ${writeChatPreview(w, file, { title: `${r.item} — ${r.activity}` })}`);
  }
  out(r);
  return !r.errors.length;
}

async function tester(extra = []) {
  const o = worldOptions();
  const w = await createWorld(o);
  const actor = addCharacter(w, { items: [...extra, ...many("also")] });
  console.log(`\n${label(o)}`);
  return { w, o, actor };
}
function tail(w, mark) {
  for (const c of w.chat.slice(mark).map((m) => String(m.content ?? m.flavor ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())) if (c) console.log(`  chat: ${c.slice(0, 300)}`);
  for (const [lvl, msg] of w.notes) console.log(`  ${lvl}: ${msg}`);
  const errs = [...w.errors.map((e) => e?.stack ?? String(e)), ...w.log.filter((l) => l.level === "error").map((l) => l.text)];
  for (const e of errs) console.log(`  ERROR: ${first(e)}`);
  return !errs.length;
}

async function save() {
  const [ability = "wis", dc = "15"] = rest;
  const { w, actor } = await tester();
  const mark = w.chat.length;
  const rolls = await actor.rollSavingThrow({ ability, target: Number(dc) }, { configure: false });
  await w.settle();
  const r = rolls?.[0];
  console.log(r ? `${ability.toUpperCase()} save ${r.formula} = ${r.total} vs DC ${dc}: ${r.isSuccess ? "success" : "failure"}` : "Cancelled by a hook");
  return tail(w, mark);
}

async function damage() {
  const [amount = "10", type = "none"] = rest;
  const { w, actor } = await tester();
  const hp = () => `${actor.system.attributes.hp.value}/${actor.system.attributes.hp.max} (+${actor.system.attributes.hp.temp} temp)`;
  const before = hp(), mark = w.chat.length;
  await actor.applyDamage([{ value: Number(amount), type }]);
  await w.settle();
  console.log(`${amount} ${type}: HP ${before} → ${hp()}`);
  return tail(w, mark);
}

async function restCmd() {
  const [type = "long", itemName] = rest;
  if (!["short", "long"].includes(type)) { console.error('Usage: rest short|long ["<item>"]'); return false; }
  const { w, actor } = await tester(itemName ? [itemName] : []);
  const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool);
  await pool.update({ "system.uses.spent": 40 });
  const item = itemName ? actor.items.find((i) => i.name.toLowerCase() === itemName.toLowerCase()) : null;
  if (item?.system.uses?.max) await item.update({ "system.uses.spent": 1 });
  await actor.update({ "system.attributes.hp.value": 50 });
  const state = () => `HP ${actor.system.attributes.hp.value}, CE ${ceOf(actor).value}/${ceOf(actor).max}${item?.system.uses?.max ? `, ${item.name} uses spent ${item.system.uses.spent}` : ""}`;
  console.log(`Before ${type} rest: ${state()}`);
  const mark = w.chat.length;
  await actor[type === "long" ? "longRest" : "shortRest"]({ dialog: false });
  await w.settle();
  console.log(`After:  ${state()}`);
  return tail(w, mark);
}

async function level() {
  const [className = "Juggernaut", target = "3"] = rest;
  const o = worldOptions();
  const w = await createWorld(o);
  console.log(`\n${label(o)}`);
  if (!w.advancement) { console.error("Needs dnd5e-lite (drop --no-dnd5e)"); return false; }
  const src = findSource(className);
  if (src?.doc.type !== "class") { console.error(`No class "${className}" in data/jjk5e-classes.json`); return false; }
  const actor = w.addActor({ name: "Recruit", type: "character", system: { abilities: { str: { value: 15 }, dex: { value: 14 }, con: { value: 14 },
    int: { value: 10 }, wis: { value: 13 }, cha: { value: 12 } }, attributes: { hp: { value: null, max: null } }, details: { level: 0, xp: { value: 0 } } } });
  w.foundryExtra.placeToken(actor);
  if (opt("technique")) {
    const tech = findSource(opt("technique"));
    if (!tech) { console.error(`No technique "${opt("technique")}"`); return false; }
    w.choose({ "Innate Technique": [`Compendium.jjk5e.${tech.pack}.Item.${tech.doc._id}`] });
  }
  if (opt("asi")) w.choose({ AbilityScoreImprovement: opt("asi") === "feat" ? { type: "feat", feat: null } : { type: "asi", assignments: Object.fromEntries(opt("asi").split(",").map((p) => [p.split("=")[0], Number(p.split("=")[1])])) } });
  const pool = () => actor.items.find((i) => i.flags?.jjk5e?.cePool);
  const snap = () => ({ level: actor.system.details.level, hp: `${actor.system.attributes.hp.value}/${actor.system.attributes.hp.max}`, prof: actor.system.attributes.prof,
    ce: pool() ? `${ceOf(actor).value}/${ceOf(actor).max}` : "-", items: new Set([...actor.items].map((i) => i.name)) });
  const report = (label2, before, manager) => {
    const after = snap();
    const gained = [...after.items].filter((n) => !before.items.has(n)), lost = [...before.items].filter((n) => !after.items.has(n));
    console.log(`${label2}: level ${before.level ?? 0} → ${after.level} · HP ${after.hp} · prof +${after.prof} · CE ${after.ce}`);
    if (gained.length) console.log(`  + ${gained.join(", ")}`);
    if (lost.length) console.log(`  − ${lost.join(", ")}`);
    for (const f of manager?.flowsRendered ?? []) console.log(`  flow ${f.type} "${f.title}" (lvl ${f.level})${/jjk5e-/.test(f.html) ? " — the module decorated it" : ""}`);
  };
  const errs = () => [...w.errors.map((e) => e?.stack ?? String(e)), ...w.log.filter((l) => l.level === "error").map((l) => l.text)];
  // 1. The class, as dnd5e adds it from a drop on the sheet.
  let before = snap();
  const { AdvancementManager } = w.context.dnd5e.applications.advancement;
  const data = w.game.items.fromCompendium(w.context.fromUuidSync(`Compendium.jjk5e.jjk5e-classes.Item.${src.doc._id}`));
  data.system.levels = 1;
  const m1 = AdvancementManager.forNewItem(actor, data);
  await m1.render(true);
  await w.settle();
  report(`Add ${src.doc.name}`, before, m1);
  // 2. The module's own level-up, once per level.
  const managers = [];
  const hook = w.Hooks.on("dnd5e.advancementManagerComplete", (m) => managers.push(m));
  for (let l = actor.system.details.level; l < Number(target); l++) {
    before = snap();
    await w.api.levelUp(actor);
    await w.settle();
    report("api.levelUp", before, managers.at(-1));
  }
  if (flag("down")) {
    before = snap();
    await w.api.levelDown(actor);
    await w.settle();
    report("api.levelDown", before, managers.at(-1));
  }
  void hook;
  for (const [lvl, msg] of w.notes) console.log(`  ${lvl}: ${msg}`);
  for (const e of errs()) console.log(`  ERROR: ${first(e)}`);
  out({ actor: actor.toObject(), items: [...actor.items].map((i) => i.name) });
  return !errs().length;
}

async function sheet() {
  const { renderSheet, writeSheetPreview } = await import("./sheet.mjs");
  const { w, actor } = await tester(rest);
  const r = await renderSheet(w, actor, { tab: "jjk", sealed: !flag("native") });
  r.element.remove();
  console.log(`Hooks fired: ${r.hooks.join(", ")}`);
  const file = opt("out") ?? path.join(ROOT, "tools/emulator/out/sheet.html");
  const p = await writeSheetPreview(w, actor, file, { sealed: !flag("native") });
  console.log(`Tabs: ${p.tabs.join(", ")}\nSheet preview: ${p.file}`);
  for (const e of p.errors) console.log(`  ERROR: ${first(e)}`);
  return !p.errors.length;
}

async function smoke() {
  const packs = opt("pack") ? [opt("pack")] : MANIFEST.packs.filter((p) => p.type === "Item").map((p) => p.name);
  const o = worldOptions();
  let total = 0, cancelled = 0;
  const failures = [];
  // One world serves 20 items (fresh actor and target per item); a world per activity runs out of memory.
  let w = null, served = 0;
  for (const pack of packs) {
    const file = path.join(ROOT, "data", `${pack}.json`);
    if (!fs.existsSync(file)) continue;
    for (const doc of JSON.parse(fs.readFileSync(file, "utf8")).documents) {
      if (!Object.keys(doc.system?.activities ?? {}).length) continue;
      if (!w || served >= 20) { w?.dispose(); w = await createWorld(o); served = 0; }
      served++;
      for (const a of Object.values(doc.system.activities)) {
        const actor = addCharacter(w, { items: [structuredClone(doc)] });
        const target = flag("roll") || w.midi ? addTarget(w) : null;
        w.game.combat = null;
        total++;
        let r;
        try { r = await useActivity(w, actor, doc.name, null, { roll: flag("roll"), target, pick: a._id }); }
        catch (e) { r = { errors: [e?.stack ?? String(e)] }; }
        if (r.cancelled) cancelled++;
        if (r.errors?.length) failures.push({ pack, item: doc.name, activity: a.name, errors: r.errors.map(first) });
        for (const x of [actor, target]) if (x) { w.game.actors.delete(x.id); for (const t of x.getActiveTokens?.(false, true) ?? []) w.foundryExtra?.scene.tokens.delete(t.id); }
        w.chat.length = 0; w.notes.length = 0;
      }
    }
  }
  w?.dispose();
  console.log(`${label(o)}: ${total} activities, ${cancelled} cancelled by a gate, ${failures.length} with errors`);
  // The same error in many activities is one problem: group by message (ids, names and numbers removed).
  const groups = new Map();
  for (const f of failures) for (const e of f.errors) {
    const key = e.split(" ⏎ ")[0].replace(/\| .*? — .*? Workflow \S+/, "| <activity> Workflow <id>").replace(/\b[a-zA-Z0-9]{16}\b/g, "<id>").replace(/\d+/g, "N");
    const g = groups.get(key) ?? { count: 0, examples: [] };
    g.count++;
    if (g.examples.length < 3) g.examples.push(`${f.item} → ${f.activity}`);
    groups.set(key, g);
  }
  for (const [key, g] of [...groups].sort((a, b) => b[1].count - a[1].count).slice(0, 25))
    console.log(`  ✗ ×${g.count}  ${key}\n      e.g. ${g.examples.join(" · ")}`);
  out({ total, cancelled, failures });
  return !failures.length;
}

async function repl() {
  const o = worldOptions();
  const w = await createWorld(o);
  printBoot(w, o);
  const { start } = await import("node:repl");
  console.log(`
Loaded. In scope:
  world, game, api                      the emulated world, game, game.modules.get("jjk5e").api
  pj = char("Antigravity", "Black Flash") level-20 tester with those items (+200 CE pool)
  await use(pj, "Antigravity", "Fall")  use an activity (name fragment optional); {roll:true, target: dummy()}
  dummy()                               a 100 HP NPC target       await pj.applyDamage([{value:10,type:"fire"}])
  await pj.rollSavingThrow({ability:"wis",target:15})   await pj.longRest()   await pj.toggleStatusEffect("prone")
  ce(pj)                                CE left        world.chat / world.notes / world.errors
  await round(2)                        advance combat to round 2 (fires updateCombat)
  preview()                             write tools/emulator/out/chat.html
`);
  const r = start({ prompt: "jjk> ", useGlobal: false });
  Object.assign(r.context, {
    world: w, game: w.game, api: w.api, ce: ceOf,
    char: (...items) => addCharacter(w, { items }),
    dummy: (o = {}) => addTarget(w, o),
    use: (actor, item, activity, opts) => useActivity(w, actor, item, activity, opts),
    round: (n, combat) => w.combatRound(n, combat),
    preview: (file = path.join(ROOT, "tools/emulator/out/chat.html")) => writeChatPreview(w, file)
  });
  await new Promise((resolve) => r.on("exit", resolve));
  return true;
}

const commands = { boot, matrix, list, use, save, damage, rest: restCmd, level, sheet, smoke, repl };
if (!commands[command]) {
  console.log(String(await import("node:fs").then((fs) => fs.readFileSync(fileURLToPath(import.meta.url), "utf8")))
    .match(/\/\*\*([\s\S]*?)\*\//)[1].replace(/^ \* ?/gm, ""));
  process.exit(command === "help" ? 0 : 1);
}
process.exit((await commands[command]()) ? 0 : 1);
