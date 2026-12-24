#!/usr/bin/env node
/**
 * JJK5e audit on the emulator. Runs the module through every path the emulator reaches and writes a report:
 *   node tools/emulator/audit.mjs [--quick] [--out tools/emulator/out/audit.md]
 *
 * Passes:
 *  1. boot matrix (Foundry 14/13 × Midi on/off × GM/player)
 *  2. every activity of every compendium item, Midi off/on × GM/player: errors, warnings, CE spent vs the cost the
 *     activity name declares, CE with Midi vs without, chat cards through the module's renderChatMessageHTML hooks
 *  3. Midi workflows: whether they reach Completed and launch triggered activities (midiProperties.triggeredActivityId)
 *  4. hook returns: who cancels which hook (file:line), async "gates" on hooks that only a synchronous false cancels
 *  5. i18n: JJK5E.* keys the module asks for that lang/en.json or lang/es.json lack
 *  6. classes 1 → 20 → 1 through the module's level-up/down, rests, sheet render, a short combat
 *
 * --quick runs one pack and skips the player passes. With little memory, run it in two halves: --only=activities and --only=classes.
 */
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (typeof vm.SourceTextModule !== "function") {
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const fs = await import("node:fs");
const path = await import("node:path");
const { createWorld, addCharacter, addTarget, useActivity, ceOf, PROFILES, ROOT, MANIFEST } = await import("./world.mjs");
const { renderSheet } = await import("./sheet.mjs");

const argv = process.argv.slice(2);
const QUICK = argv.includes("--quick"), ONLY = argv.find((a) => a.startsWith("--only="))?.slice(7) ?? null;
const OUT = argv.includes("--out") ? argv[argv.indexOf("--out") + 1] : path.join(ROOT, "tools/emulator/out/audit.md");
const t0 = Date.now();
const log = (m) => process.stderr.write(`[audit ${((Date.now() - t0) / 1000).toFixed(0)}s] ${m}\n`);
const first = (e) => String(e?.stack ?? e).split("\n")[0];
const siteOf = (stack) => {
  for (const line of String(stack).split("\n").slice(1)) {
    const m = /\/((?:scripts)\/[\w.-]+):(\d+)/.exec(line);
    if (m && !/jjk5e-hook-bus\.mjs/.test(m[1])) return `${m[1]}:${m[2]}`;
  }
  return "?";
};
const norm = (s) => String(s).replace(/performState \| .*? Workflow \S+/, "performState | <actividad> Workflow <id>").replace(/\b[a-zA-Z0-9]{16}\b/g, "<id>").replace(/\d+/g, "N").slice(0, 220);

/* ---------------------------------------------------------------- instrumentation */

const hookRec = { syncCancel: new Map(), midiCancel: new Map(), asyncOnSync: new Map(), asyncFalseIgnored: new Map() };
const bump = (map, key, extra) => { const v = map.get(key) ?? { count: 0, ...extra }; v.count++; map.set(key, v); };
const i18nMiss = { en: new Map(), es: new Map() };

/** Bus registrations get their site from the onHook call; Foundry registrations from Hooks.on. */
const busTransform = (rel, src) => {
  if (rel !== path.join("scripts", "jjk5e-hook-bus.mjs")) return src;
  return src
    .replace("export function onHook(event, fn, { priority = HOOK_PRIORITY.normal, label = \"\" } = {}) {",
      "export function onHook(event, fn, { priority = HOOK_PRIORITY.normal, label = \"\" } = {}) {\n  globalThis.__auditReg?.(event, fn, new Error().stack);")
    .replace("try { result = fn(...args); }", "try { result = fn(...args); globalThis.__auditResult?.(event, fn, result); }");
};

function instrument(env) {
  const H = env.Hooks, sites = new WeakMap();
  let syncDepth = new Map();
  const isSync = (name) => (syncDepth.get(name) ?? 0) > 0;
  const midiAsync = () => env.__midiAsyncHook;
  const observe = (name, fn, result) => {
    const site = sites.get(fn) ?? "?";
    if (result === false) bump(midiAsync() === name ? hookRec.midiCancel : hookRec.syncCancel, `${name} ← ${site}`, { hook: name, site });
    else if (result && typeof result.then === "function") {
      const sync = isSync(name);
      if (sync) bump(hookRec.asyncOnSync, `${name} ← ${site}`, { hook: name, site });
      const viaMidi = midiAsync() === name;
      result.then((v) => {
        if (v !== false) return;
        if (viaMidi) bump(hookRec.midiCancel, `${name} ← ${site}`, { hook: name, site, async: true });
        else if (sync) bump(hookRec.asyncFalseIgnored, `${name} ← ${site}`, { hook: name, site });
      }, () => {});
    }
  };
  env.context.__auditReg = (event, fn, stack) => sites.set(fn, siteOf(stack));
  env.context.__auditResult = (event, fn, result) => observe(event, fn, result);
  const on = H.on;
  H.on = (name, fn) => {
    const site = siteOf(new Error().stack);
    if (site === "?") return on(name, fn);               // the bus's own registration: its handlers are seen one by one
    sites.set(fn, site);
    const wrapped = function (...args) { const r = fn.apply(this, args); observe(name, fn, r); return r; };
    return on(name, wrapped);
  };
  H.once = H.on;
  const call = H.call;
  H.call = (name, ...args) => {
    syncDepth.set(name, (syncDepth.get(name) ?? 0) + 1);
    try { return call(name, ...args); } finally { syncDepth.set(name, syncDepth.get(name) - 1); }
  };
}
function watchI18n(world) {
  const map = i18nMiss[world.game.i18n.lang] ?? i18nMiss.en;
  const has = world.game.i18n.has;
  world.game.i18n.has = (k) => { const ok = has(k); if (!ok && /^JJK5E\./.test(k)) bump(map, k, { site: siteOf(new Error().stack) }); return ok; };
}
async function makeWorld(o = {}) {
  const w = await createWorld({ ...o, onEnv: instrument, transform: (rel, src) => (o.transform ? o.transform(rel, busTransform(rel, src)) : busTransform(rel, src)) });
  watchI18n(w);
  return w;
}

/* ---------------------------------------------------------------- 1. boot */

const report = { boot: [], sweeps: [], levels: [], rests: [], sheets: [], combat: [] };
log("boot matrix");
for (const profile of Object.keys(PROFILES)) for (const midi of [true, false]) for (const user of ["gm", "player"]) {
  const w = await makeWorld({ profile, midi, user });
  report.boot.push({ profile, midi, user, healthy: w.healthy, problems: [...w.report.flatMap((r) => [r.error, ...r.log.map((l) => `${l.level}: ${l.text}`)]), ...w.lifecycle.flatMap((l) => [...l.errors, ...l.log.map((x) => `${x.level}: ${x.text}`)])].filter(Boolean).map(first) });
  w.dispose();
}

/* ---------------------------------------------------------------- 2–3. activities */

const PACKS = QUICK ? ["jjk5e-feats"] : MANIFEST.packs.filter((p) => p.type === "Item").map((p) => p.name);
const docsOf = (pack) => { const f = path.join(ROOT, "data", `${pack}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")).documents : []; };
const declaredCost = (name) => { const m = /\((\d+)\s*CE\b/.exec(name ?? ""); return m ? Number(m[1]) : null; };

async function sweep(name, o) {
  log(`activities: ${name}`);
  const s = { name, options: { midi: o.midi, user: o.user, lang: o.lang ?? "en", fix: !!o.transform }, total: 0, cancelled: 0, used: 0,
    errors: new Map(), notes: new Map(), cost: [], chatErrors: new Map(), ce: new Map(), triggerLost: [], triggerRun: 0, incomplete: 0 };
  let w = null, served = 0;
  for (const pack of PACKS) for (const doc of docsOf(pack)) {
    const acts = Object.values(doc.system?.activities ?? {});
    if (!acts.length) continue;
    if (!w || served >= 15) { w?.dispose(); w = await makeWorld(o); served = 0; }
    served++;
    for (const a of acts) {
      const actor = addCharacter(w, { items: [structuredClone(doc)] });
      const target = addTarget(w);
      s.total++;
      let r;
      try { r = await useActivity(w, actor, doc.name, null, { roll: true, target, pick: a._id }); }
      catch (e) { r = { errors: [e?.stack ?? String(e)], notifications: [], chat: [] }; }
      if (r.cancelled) s.cancelled++; else s.used++;
      const where = `${doc.name} → ${a.name}`;
      for (const e of r.errors ?? []) bump(s.errors, norm(first(e)), { example: where });
      for (const [lvl, msg] of r.notifications ?? []) if (lvl !== "info") bump(s.notes, `${lvl}: ${norm(msg)}`, { example: where });
      if (r.workflow) {
        if (!r.workflow.completed) s.incomplete++;
        if (r.workflow.wantsTrigger && !r.workflow.triggered) s.triggerLost.push(where);
        if (r.workflow.triggered) s.triggerRun++;
      }
      const delta = r.ceBefore && r.ceAfter ? r.ceBefore.value - r.ceAfter.value : 0;
      s.ce.set(`${doc._id}.${a._id}`, { where, delta, cancelled: !!r.cancelled });
      const declared = declaredCost(a.name);
      if (!r.cancelled && declared !== null && delta !== declared && !/\d+\s*\+\s*CE|\+\s*CE|per|each|x\s*CE/i.test(a.name)) s.cost.push({ where, declared, spent: delta });
      // Chat cards through the module's render hooks (Sealed Ink, identity, card buttons).
      for (const m of w.chat.slice(-12)) {
        const li = w.document.createElement("li");
        li.className = "chat-message message";
        li.innerHTML = `<div class="message-content">${m.content ?? ""}</div>`;
        try { w.Hooks.callAll("renderChatMessageHTML", m, li, {}); } catch (e) { bump(s.chatErrors, norm(first(e)), { example: where }); }
      }
      await w.settle();
      w.game.actors.delete(actor.id); w.game.actors.delete(target.id);
      for (const t of [...(w.foundryExtra?.scene.tokens.values() ?? [])]) w.foundryExtra.scene.tokens.delete(t.id);
      w.chat.length = 0; w.notes.length = 0; w.errors.length = 0; w.log.length = 0;
    }
  }
  w?.dispose();
  report.sweeps.push(s);
  return s;
}

// A candidate fix can be tried without editing files: sweep(name, { midi: true, transform: (rel, src) => newSrc }).
const NONE = { name: "—", options: {}, total: 0, used: 0, cancelled: 0, errors: new Map(), notes: new Map(), chatErrors: new Map(), cost: [], ce: new Map(), triggerLost: [], triggerRun: 0, incomplete: 0 };
const base = ONLY === "classes" ? NONE : await sweep("Midi off · GM", { midi: false });
const midi = ONLY === "classes" ? NONE : await sweep("Midi on · GM", { midi: true });
if (!QUICK && ONLY !== "classes") {
  await sweep("Midi off · player (GM online)", { midi: false, user: "player" });
  await sweep("Midi on · player (GM online)", { midi: true, user: "player" });
  await sweep("Midi off · GM · español", { midi: false, lang: "es" });
}
// CE with Midi vs without (same activity, same tester).
const ceDiff = [];
for (const [k, v] of base.ce) { const m = midi.ce.get(k); if (m && !v.cancelled && !m.cancelled && m.delta !== v.delta) ceDiff.push({ where: v.where, nomidi: v.delta, midi: m.delta }); }

/* ---------------------------------------------------------------- 6. classes, rests, sheets, combat */

const CLASSES = docsOf("jjk5e-classes").filter((d) => d.type === "class");
for (const cls of ONLY === "activities" ? [] : QUICK ? CLASSES.slice(0, 2) : CLASSES) {
  log(`class ${cls.name}: 1 → 20 → 1, rests, sheet, combat`);
  const w = await makeWorld({ midi: false });
  const errs = () => [...w.errors.map((e) => e?.stack ?? String(e)), ...w.log.filter((l) => l.level === "error").map((l) => l.text)];
  const actor = w.addActor({ name: `${cls.name} recruit`, type: "character", system: { abilities: { str: { value: 15 }, dex: { value: 14 }, con: { value: 14 },
    int: { value: 10 }, wis: { value: 13 }, cha: { value: 12 } }, attributes: { hp: { value: null, max: null } }, details: { level: 0, xp: { value: 0 } } } });
  w.foundryExtra.placeToken(actor);
  const { AdvancementManager } = w.context.dnd5e.applications.advancement;
  const data = w.game.items.fromCompendium(w.context.fromUuidSync(`Compendium.jjk5e.jjk5e-classes.Item.${cls._id}`));
  data.system.levels = 1;
  const issues = [];
  const pool = () => actor.items.find((i) => i.flags?.jjk5e?.cePool);
  const state = () => ({ level: actor.system.details.level, hp: actor.system.attributes.hp.value, hpMax: actor.system.attributes.hp.max,
    ce: pool() ? ceOf(actor).max : null, items: [...actor.items].map((i) => i.name).sort() });
  try { await AdvancementManager.forNewItem(actor, data).render(true); } catch (e) { issues.push(`add class: ${first(e)}`); }
  await w.settle();
  const atOne = state(), path1 = [atOne];
  for (let l = 1; l < 20; l++) {
    try { await w.api.levelUp(actor); } catch (e) { issues.push(`levelUp ${l}: ${first(e)}`); break; }
    await w.settle();
    const s = state();
    if (s.level !== l + 1) { issues.push(`levelUp ${l} → level is ${s.level}`); break; }
    const prev = path1.at(-1);
    if (s.hpMax <= prev.hpMax) issues.push(`level ${s.level}: HP max ${prev.hpMax} → ${s.hpMax}`);
    if (s.ce !== null && prev.ce !== null && s.ce < prev.ce) issues.push(`level ${s.level}: CE max ${prev.ce} → ${s.ce}`);
    path1.push(s);
  }
  const top = state();
  // Rests at 20.
  const restOut = { class: cls.name, issues: [] };
  if (pool()) await pool().update({ "system.uses.spent": Math.floor(ceOf(actor).max / 2) });
  await actor.update({ "system.attributes.hp.value": Math.floor(top.hpMax / 2) });
  try { await actor.shortRest({ dialog: false }); await w.settle(); } catch (e) { restOut.issues.push(`short rest: ${first(e)}`); }
  try { await actor.longRest({ dialog: false }); await w.settle(); } catch (e) { restOut.issues.push(`long rest: ${first(e)}`); }
  if (actor.system.attributes.hp.value !== actor.system.attributes.hp.max) restOut.issues.push(`long rest: HP ${actor.system.attributes.hp.value}/${actor.system.attributes.hp.max}`);
  if (pool() && ceOf(actor).value !== ceOf(actor).max) restOut.issues.push(`long rest: CE ${ceOf(actor).value}/${ceOf(actor).max}`);
  report.rests.push(restOut);
  // Sheet at 20.
  try { const r = await renderSheet(w, actor, { tab: "jjk" }); r.element.remove(); report.sheets.push({ class: cls.name, errors: r.errors.map(first), jjkTab: /jjk-actor-workspace/.test(r.element.outerHTML) }); }
  catch (e) { report.sheets.push({ class: cls.name, errors: [first(e)], jjkTab: false }); }
  // A short combat: every action/bonus activity of the character's items, one per round.
  const combatErrs = [];
  const dummy = addTarget(w, { name: "Curse" });
  const combat = { id: "emuCombat0000001", started: true, round: 1, turn: 0, combatants: [{ id: "c1", actor, token: actor.getActiveTokens()[0] }, { id: "c2", actor: dummy }] };
  combat.combatant = combat.combatants[0];
  w.game.combats.set(combat.id, combat);
  w.game.combat = combat;
  const usable = [...actor.items].flatMap((i) => [...(i.system.activities?.values?.() ?? [])].filter((a) => ["action", "bonus"].includes(a.activation?.type)).map((a) => [i.name, a.name])).slice(0, 8);
  let round = 1;
  for (const [item, act] of usable) {
    const before = w.errors.length + w.log.length;
    try { await useActivity(w, actor, item, act, { roll: true, target: dummy }); } catch (e) { combatErrs.push(`${item} → ${act}: ${first(e)}`); }
    try { combat.round = ++round; await w.combatRound(round, combat); } catch (e) { combatErrs.push(`round ${round}: ${first(e)}`); }
    if (w.errors.length + w.log.length > before) combatErrs.push(...[...w.errors, ...w.log.filter((l) => l.level === "error").map((l) => l.text)].slice(0).map((e) => `${item} → ${act}: ${first(e)}`));
    w.errors.length = 0; w.log.length = 0;
  }
  w.game.combat = null;
  report.combat.push({ class: cls.name, uses: usable.length, rounds: round, errors: [...new Set(combatErrs)] });
  // Back down to 1.
  for (let l = 20; l > 1; l--) {
    try { await w.api.levelDown(actor); } catch (e) { issues.push(`levelDown ${l}: ${first(e)}`); break; }
    await w.settle();
    if (actor.system.details.level !== l - 1) { issues.push(`levelDown from ${l} → level is ${actor.system.details.level}`); break; }
  }
  const back = state();
  const lost = atOne.items.filter((n) => !back.items.includes(n)), extra = back.items.filter((n) => !atOne.items.includes(n));
  if (lost.length || extra.length) issues.push(`1 → 20 → 1 items differ: missing [${lost.join(", ")}] extra [${extra.join(", ")}]`);
  if (back.hpMax !== atOne.hpMax) issues.push(`1 → 20 → 1 HP max ${atOne.hpMax} → ${back.hpMax}`);
  if (back.ce !== atOne.ce) issues.push(`1 → 20 → 1 CE max ${atOne.ce} → ${back.ce}`);
  report.levels.push({ class: cls.name, at1: { hp: atOne.hpMax, ce: atOne.ce, items: atOne.items.length }, at20: { hp: top.hpMax, ce: top.ce, items: top.items.length, level: top.level },
    issues, errors: [...new Set(errs().map(first))] });
  w.dispose();
}

/* ---------------------------------------------------------------- report */

const md = [];
const top = (map, n = 30) => [...map].sort((a, b) => b[1].count - a[1].count).slice(0, n);
md.push(`# Auditoría JJK5e en el emulador`, "", `Módulo ${MANIFEST.version} · Foundry ${PROFILES.v14.foundry} · dnd5e ${PROFILES.v14.dnd5e} · Midi-QOL 14.7.4 (emulado) · ${new Date().toISOString().slice(0, 16)} · ${((Date.now() - t0) / 1000).toFixed(0)} s${QUICK ? " · --quick" : ""}`, "");
md.push("## 1. Arranque", "", "| Perfil | Midi | Usuario | Resultado |", "|---|---|---|---|");
for (const b of report.boot) md.push(`| ${b.profile} | ${b.midi ? "sí" : "no"} | ${b.user} | ${b.healthy ? "OK" : b.problems.slice(0, 2).join("<br>")} |`);
md.push("", "## 2. Actividades", "", "| Pasada | Actividades | Usadas | Canceladas por el módulo | Errores (tipos) | Avisos (tipos) | Errores al renderizar chat |", "|---|---|---|---|---|---|---|");
for (const s of report.sweeps) md.push(`| ${s.name} | ${s.total} | ${s.used} | ${s.cancelled} | ${[...s.errors.values()].reduce((a, v) => a + v.count, 0)} (${s.errors.size}) | ${[...s.notes.values()].reduce((a, v) => a + v.count, 0)} (${s.notes.size}) | ${s.chatErrors.size} |`);
md.push("", "### Workflows de Midi", "", "| Pasada | Sin llegar a Completed | Actividades encadenadas (triggeredActivityId) lanzadas | No lanzadas |", "|---|---|---|---|");
for (const s of report.sweeps.filter((x) => x.options.midi)) md.push(`| ${s.name} | ${s.incomplete} | ${s.triggerRun} | ${s.triggerLost.length} |`);
const lost = report.sweeps.find((x) => x.name === "Midi on · GM")?.triggerLost ?? [];
if (lost.length) md.push("", "No lanzadas (Midi on · GM): " + lost.join(" · "));
for (const s of report.sweeps) {
  if (!s.errors.size && !s.chatErrors.size) continue;
  md.push("", `### Errores · ${s.name}`, "");
  for (const [k, v] of top(s.errors)) md.push(`- ×${v.count} \`${k}\` — p. ej. ${v.example}`);
  for (const [k, v] of top(s.chatErrors)) md.push(`- chat ×${v.count} \`${k}\` — p. ej. ${v.example}`);
}
md.push("", "### Avisos al usar (Midi off · GM)", "");
for (const [k, v] of top(base.notes, 40)) md.push(`- ×${v.count} ${k} — p. ej. ${v.example}`);
md.push("", "### Coste de EM: el nombre dice N y se gasta otra cantidad (Midi off · GM)", "");
if (!base.cost.length) md.push("Ninguno.");
for (const c of base.cost.slice(0, 60)) md.push(`- ${c.where}: declara ${c.declared}, gasta ${c.spent}`);
if (base.cost.length > 60) md.push(`- … ${base.cost.length - 60} más`);
md.push("", "### EM distinta con Midi y sin Midi", "");
if (!ceDiff.length) md.push("Ninguna.");
for (const c of ceDiff.slice(0, 40)) md.push(`- ${c.where}: sin Midi ${c.nomidi}, con Midi ${c.midi}`);
md.push("", "## 3. Valores que devuelven los hooks", "", "### Cancelan el workflow de Midi (Midi espera la promesa y `false` cancela)", "");
for (const [, v] of top(hookRec.midiCancel)) md.push(`- ×${v.count} \`${v.hook}\` ← \`${v.site}\`${v.async ? " (promesa que resuelve false)" : ""}`);
md.push("", "### Promesa que resuelve `false` en un hook síncrono cancelable (el `false` llega tarde y no cancela nada)", "");
if (!hookRec.asyncFalseIgnored.size) md.push("Ninguno.");
for (const [, v] of top(hookRec.asyncFalseIgnored)) md.push(`- ×${v.count} \`${v.hook}\` ← \`${v.site}\``);
md.push("", "### Handlers asíncronos en hooks síncronos cancelables (no pueden cancelar; revisar si alguno lo pretende)", "");
for (const [, v] of top(hookRec.asyncOnSync, 40)) md.push(`- ×${v.count} \`${v.hook}\` ← \`${v.site}\``);
md.push("", "### Cancelaciones síncronas (puertas del módulo; informativo)", "");
for (const [, v] of top(hookRec.syncCancel, 40)) md.push(`- ×${v.count} \`${v.hook}\` ← \`${v.site}\``);
md.push("", "## 4. Traducciones que faltan (claves que el módulo pide y no existen)", "");
for (const lang of ["en", "es"]) {
  md.push(`### ${lang}`, "");
  if (!i18nMiss[lang].size) md.push("Ninguna.");
  for (const [k, v] of top(i18nMiss[lang], 60)) md.push(`- \`${k}\` ×${v.count} ← \`${v.site}\``);
  md.push("");
}
md.push("## 5. Clases 1 → 20 → 1", "", "| Clase | Nv 1 (PG/EM/objetos) | Nv 20 (PG/EM/objetos) | Problemas | Errores |", "|---|---|---|---|---|");
for (const l of report.levels) md.push(`| ${l.class} | ${l.at1.hp}/${l.at1.ce}/${l.at1.items} | ${l.at20.hp}/${l.at20.ce}/${l.at20.items} | ${l.issues.join("<br>") || "—"} | ${l.errors.slice(0, 3).join("<br>") || "—"} |`);
md.push("", "## 6. Descansos, ficha y combate (nivel 20)", "", "| Clase | Descansos | Ficha | Combate |", "|---|---|---|---|");
for (const l of report.levels) {
  const r = report.rests.find((x) => x.class === l.class), sh = report.sheets.find((x) => x.class === l.class), c = report.combat.find((x) => x.class === l.class);
  md.push(`| ${l.class} | ${r?.issues.join("<br>") || "OK"} | ${sh?.errors.length ? sh.errors.slice(0, 2).join("<br>") : sh?.jjkTab ? "OK" : "sin pestaña JJK"} | ${c?.errors.length ? c.errors.slice(0, 3).join("<br>") : `OK (${c?.uses} usos, ${c?.rounds} rondas)`} |`);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, md.join("\n") + "\n");
fs.writeFileSync(OUT.replace(/\.md$/, ".json"), JSON.stringify({ report, hookRec: Object.fromEntries(Object.entries(hookRec).map(([k, m]) => [k, [...m]])),
  i18nMiss: { en: [...i18nMiss.en], es: [...i18nMiss.es] }, ceDiff,
  sweeps: report.sweeps.map((s) => ({ ...s, errors: [...s.errors], notes: [...s.notes], chatErrors: [...s.chatErrors], ce: undefined })) }, null, 1));
log(`report: ${OUT}`);
