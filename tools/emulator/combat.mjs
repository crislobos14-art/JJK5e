#!/usr/bin/env node
/**
 * Emulator 2.0 (3.40): ten-round combats with seeds. Complements audit.mjs (every activity alone) and kits.mjs (every
 * technique's kit in order) with mixed parties, a normal use of the turn, and the things that go wrong at a table.
 *
 *   node tools/emulator/combat.mjs [--runs N] [--seed 1] [--repeat 5] [--only 12] [--json out.json]
 *
 * Plan. Two heroes per combat. Every pair technique × class, technique × level and class × level appears at least once
 * (all pairs, not every triple). Every feat, class feature within reach, background trait and piece of equipment is on a
 * hero at least once. Midi on/off, GM/player and the optional rules alternate.
 * A combat: action, bonus and reaction by turn, foes hit back, one hero drops to 0 HP and is healed, one use is cancelled
 * in its dialog, a player disconnects and returns, an open domain is broken, Cursed Energy runs out, Black Flash, a long rest.
 * After every turn: no error, no value left as NaN or undefined, HP and CE inside their limits, no runaway effects.
 * --repeat N plays the first N combats again and compares the final state: the same seed gives the same combat.
 *
 * Exit code 1 when something failed. It is not Foundry: see README.md, "Qué emula y qué no".
 */
import vm from "node:vm";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

if (typeof vm.SourceTextModule !== "function") {
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const { createWorld, addCharacter, addTarget, ceOf, ROOT } = await import("./world.mjs");
const argv = process.argv.slice(2), opt = (name, fallback) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : fallback);
const SEED = Number(opt("seed", 1)), REPEAT = Number(opt("repeat", 5)), ONLY = opt("only", null), LEVELS = [1, 5, 6, 8, 10, 11, 15, 17, 20], ROUNDS = 10;

/* ---- seeds ---- */
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pickFrom = (rng, list) => list[Math.floor(rng() * list.length)];

/* ---- compendium ---- */
const docs = (pack) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/jjk5e-${pack}.json`), "utf8")).documents;
const TECH = docs("techniques"), FEATS = docs("feats"), FEATURES = docs("class-features"), GEAR = docs("equipment"), ORIGINS = [...docs("backgrounds"), ...docs("races")].filter((d) => d.type !== "background" && d.type !== "race"), CREATURES = docs("shikigami");
const CLASSES = docs("classes").filter((d) => d.type === "class"), SUBCLASSES = docs("classes").filter((d) => d.type === "subclass");
const techniques = [...new Set(TECH.map((d) => d.flags?.jjk5e?.technique).filter(Boolean))].sort(), featureById = new Map(FEATURES.map((d) => [d._id, d]));
/** A class with its subclass, as one choice: [name, docs at a level]. */
const paths = [...CLASSES.map((cls) => ({ name: cls.name, cls, sub: null })), ...SUBCLASSES.map((sub) => ({ name: sub.name, sub, cls: CLASSES.find((c) => c.system.identifier === sub.system.classIdentifier) ?? CLASSES[0] }))];
const granted = (doc, level) => Object.values(doc?.system?.advancement ?? {}).filter((a) => a.type === "ItemGrant" && (Number(a.level) || 0) <= level).flatMap((a) => (a.configuration?.items ?? []).map((row) => featureById.get(String(row.uuid ?? row).split(".").pop()))).filter(Boolean);

/* ---- the plan: all pairs ---- */
export function allPairs(first, second, third) {
  // Every (first, second) once; the third value walks so that (first, third) and (second, third) are complete too.
  const rows = [];
  first.forEach((a, i) => second.forEach((b, j) => rows.push([a, b, third[(i + j) % third.length]])));
  const have = new Set(rows.flatMap(([a, b, c]) => [`1|${a}|${c}`, `2|${b}|${c}`]));
  for (const a of first) for (const c of third) if (!have.has(`1|${a}|${c}`)) { rows.push([a, second[rows.length % second.length], c]); have.add(`1|${a}|${c}`); }
  for (const b of second) for (const c of third) if (!have.has(`2|${b}|${c}`)) rows.push([first[rows.length % first.length], b, c]);
  return rows;
}
const heroes = allPairs(techniques, paths.map((p) => p.name), LEVELS), order = heroes.map((row, i) => [mulberry(SEED * 7919 + i)(), row]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const teams = []; for (let i = 0; i < order.length; i += 2) teams.push([order[i], order[i + 1] ?? order[0]]);
const total = Math.min(teams.length, Number(opt("runs", teams.length)));
/** Extras dealt like cards, so each of them is on somebody: feats of the technique first, then everything else in turn. */
const dealt = { feat: 0, gear: 0, origin: 0, feature: 0 }, loose = FEATURES.filter((d) => !paths.some((p) => granted(p.cls, 20).includes(d) || granted(p.sub, 20).includes(d)));
const deal = (key, pool, n) => Array.from({ length: n }, () => pool[dealt[key]++ % pool.length]);
const plan = teams.map((team, index) => ({ index, midi: index % 3 !== 0, user: index % 4 === 1 ? "player" : "gm", optional: index % 2 === 1,
  heroes: team.map(([technique, pathName, level]) => ({ technique, path: pathName, level, extra: [...FEATS.filter((d) => d.flags?.jjk5e?.forTechniques?.includes(technique)), ...deal("feat", FEATS, 2), ...deal("gear", GEAR, 2), ...deal("origin", ORIGINS, 1), ...(loose.length ? deal("feature", loose, 1) : [])] })) }));

const report = { combats: 0, turns: 0, uses: 0, refused: 0, why: {}, kinds: {}, errors: [], values: new Set(), limits: [], leftovers: [], seen: { techniques: new Set(), paths: new Set(), levels: new Set(), docs: new Set(), used: new Set() }, events: { down: 0, cancelled: 0, disconnected: 0, domains: 0, broken: 0, empty: 0, reactions: 0, summons: 0, blackFlash: 0, healed: 0 } };
const rejected = []; process.on("unhandledRejection", (e) => rejected.push(e?.stack ?? String(e)));
const bad = (value) => typeof value === "number" && !Number.isFinite(value) || typeof value === "string" && /\bNaN\b|undefined|\[object/.test(value);
function badValues(data, at = "", out = [], depth = 0) {
  if (depth > 7 || data == null) return out;
  if (typeof data !== "object") { if (bad(data)) out.push(at); return out; }
  for (const [key, value] of Object.entries(data)) if (!/^(description|_|parent|item|actor|document|prototypeToken)/.test(key) && typeof value !== "function") badValues(value, `${at}.${key}`, out, depth + 1);
  return out;
}

async function play(run, { quiet = false } = {}) {
  const rng = mulberry(SEED * 1000003 + run.index), hostRandom = Math.random; Math.random = rng;
  const optional = run.optional ? { blackFlash: true, zoneAdvantage: true, blackFlashDamage: true } : {};
  const w = await createWorld({ profile: "v14", midi: run.midi, user: run.user, randomDice: true, settings: optional }), context = w.context ?? w.ctx;
  if (context?.Math) context.Math.random = rng;
  const team = run.heroes.map((h, i) => {
    const p = paths.find((x) => x.name === h.path), cls = structuredClone(p.cls); cls.system.levels = h.level;
    const kit = TECH.filter((d) => { const f = d.flags?.jjk5e; return f?.techniqueRoot === h.technique || f?.technique === h.technique && (Number(f.level) || 0) <= h.level && (!f.reversal || (h.level >= 6 && h.level >= (Number(f.reversalLevel) || 1))); });
    const items = [cls, ...(p.sub ? [p.sub] : []), ...granted(p.cls, h.level), ...granted(p.sub, h.level), ...kit, ...h.extra, ...(h.level >= 6 ? ["Reverse Cursed Technique", "Cursed Technique Reversal"] : [])];
    const seen = new Set(), list = items.map((d) => (typeof d === "string" ? d : structuredClone(d))).filter((d) => { const key = d._id ?? d; if (seen.has(key)) return false; seen.add(key); return true; });
    const actor = addCharacter(w, { name: `Hero ${i + 1}`, level: h.level, ce: Math.max(6, 4 * h.level), items: list, flags: { jjk5e: { technique: h.technique } } });
    actor.system.attributes.hp.value = actor.system.attributes.hp.max = 8 + 8 * h.level;
    w.foundryExtra.placeToken(actor, { x: 1000 + 100 * i, y: 1000 });
    if (!quiet) { report.seen.techniques.add(h.technique); report.seen.paths.add(h.path); report.seen.levels.add(h.level); for (const d of list) if (d._id) report.seen.docs.add(d._id); }
    return actor;
  });
  const foes = [0, 1].map((i) => { const foe = addTarget(w, { name: `Foe ${i + 1}`, hp: 400 }); w.foundryExtra.placeToken(foe, { x: 1100 + 100 * i, y: 1100, disposition: -1 }); return foe; });
  for (const d of CREATURES) w.addActor(structuredClone(d));
  // Eight creatures come from dnd5e's own monsters pack, which the emulator does not have: a stand-in takes their place.
  const find = context.fromUuid, stand = [...w.game.actors].at(-1); context.fromUuid = async (uuid, ...rest) => (await find(uuid, ...rest)) ?? (/^Compendium\.dnd5e\.monsters\./.test(uuid ?? "") ? stand : null);
  w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
  for (const actor of team) await w.api.applyScaling?.(actor);
  await w.settle();
  const J = w.game.modules.get("jjk5e").api, id = `#${run.index} ${run.heroes.map((h) => `${h.technique}/${h.path} ${h.level}`).join(" + ")}${run.midi ? " midi" : ""} ${run.user}`;
  let where = "start";
  const note = (list, text) => { if (!quiet && list.length < 400) list.push(`${id} · ${where}: ${text}`); };
  const check = () => {
    for (const e of [...w.errors.splice(0), ...rejected.splice(0)]) note(report.errors, String(e?.stack ?? e).split("\n").slice(0, 3).join(" ⏎ ").slice(0, 420));
    for (const actor of [...team, ...foes]) {
      const hp = actor.system.attributes.hp, ce = ceOf(actor);
      if (!(hp.value >= 0 && hp.value <= Math.max(Number(hp.effectiveMax ?? hp.max) || 0, Number(hp.max) || 0))) note(report.limits, `${actor.name} HP ${hp.value}/${hp.max}`);
      if (ce && !(ce.value >= -1e-9 && ce.value <= ce.max)) note(report.limits, `${actor.name} CE ${ce.value}/${ce.max}`);
      if ([...actor.effects].length > 60) note(report.limits, `${actor.name} has ${[...actor.effects].length} effects`);
      if (!quiet) for (const at of [...badValues(actor.flags?.jjk5e, "flags"), ...badValues(actor.system?.attributes?.hp, "hp"), ...[...actor.effects].flatMap((e) => [...e.changes ?? [], ...e.system?.changes ?? []].filter((c) => bad(String(c.value))).map((c) => `${e.name}.${c.key}`))]) report.values.add(`${where} · ${actor.name}${at}`);
    }
  };
  const openDomain = (actor) => !!actor.flags?.jjk5e?.domainState?.open;
  const usable = (actor, test) => [...actor.items].filter((i) => i.type !== "class" && i.type !== "subclass").flatMap((item) => [...item.system.activities?.values?.() ?? []].map((activity) => ({ item, activity }))).filter(({ activity }) => typeof activity.use === "function" && test(String(activity.activation?.type ?? ""), activity));
  const use = async (actor, row, targets, usage = {}) => {
    if (!row) return false;
    where = `round ${w.game.combat?.round ?? 0} · ${actor.name} · ${row.item.name} → ${row.activity.name || row.activity.type}`;
    w.foundryExtra.target(...targets);
    const cards = w.chat.length, notes = w.notes.length;
    let result = null;
    try { result = await row.activity.use(usage, { configure: false }, {}); await w.settle(); } catch (e) { note(report.errors, String(e?.stack ?? e).split("\n").slice(0, 3).join(" ⏎ ")); }
    if (!quiet) { if (result || w.chat.length > cards) { report.uses++; report.kinds[row.activity.type] = (report.kinds[row.activity.type] ?? 0) + 1; report.seen.used.add(row.item._id ?? row.item.name); if (row.activity.type === "summon") report.events.summons++; if (openDomain(actor) && row.item.flags?.jjk5e?.domainActivity === row.activity.id) report.events.domains++; } else { report.refused++; const why = String(w.notes.slice(notes).map((n) => n[1]).join(' / ') || 'the same notice as before (the module groups them)').replace(/\d+/g, 'n').slice(0, 90); report.why[why] = (report.why[why] ?? 0) + 1; } }
    check();
    return !!result;
  };
  // The mock's Hooks.off does nothing: one handler with a switch closes the dialog of a single use.
  let cancelling = false; w.Hooks.on("dnd5e.activityConsumption", () => (cancelling ? false : undefined));
  const combat = await w.startCombat(...team, ...foes);
  for (let round = 1; round <= ROUNDS; round++) for (let turn = 0; turn < team.length + foes.length; turn++) {
    const actor = w.game.combat.combatant?.actor;
    if (!quiet) report.turns++;
    if (team.includes(actor)) {
      const ally = team.find((x) => x !== actor), alive = Number(actor.system.attributes.hp.value) > 0;
      if (!alive) { where = `round ${round} · ${actor.name} healed`; await actor.applyDamage?.([{ value: 10, type: "healing" }]).catch?.(() => null); if (!(actor.system.attributes.hp.value > 0)) await actor.update({ "system.attributes.hp.value": 10 }); if (!quiet) report.events.healed++; await w.settle(); check(); }
      const hostile = (activity) => !["heal", "summon"].includes(activity.type) && !["self", "ally"].includes(activity.target?.affects?.type);
      const actions = usable(actor, (type) => type === "action"), bonus = usable(actor, (type) => type === "bonus"), other = usable(actor, (type) => ["special", "minute", ""].includes(type));
      // A player tries something else when an ability is refused: up to five ideas for the action and three for the bonus action.
      const opening = [5, 6].includes(round) && !openDomain(actor) ? usable(actor, () => true).find(({ item, activity }) => item.flags?.jjk5e?.domainActivity === activity.id) : null;
      if (!(opening && await use(actor, opening, [foes[0]]))) for (let n = 0; n < 5; n++) { const row = pickFrom(rng, actions); if (!row || await use(actor, row, hostile(row.activity) ? [pickFrom(rng, foes)] : [rng() < 0.5 ? actor : ally])) break; }
      for (let n = 0; n < 3; n++) { const row = pickFrom(rng, bonus); if (!row || await use(actor, row, hostile(row.activity) ? [pickFrom(rng, foes)] : [actor])) break; }
      if (rng() < 0.35) { const free = pickFrom(rng, other); if (free) await use(actor, free, [pickFrom(rng, foes)]); }
      if (round === 4 && actor === team[0]) {
        // Cancelled in the dialog: nothing may be paid.
        const row = actions.find(({ item, activity }) => Number(item.flags?.jjk5e?.ceCosts?.[activity.id]) > 0), before = ceOf(actor)?.value;
        if (row) { where = `round ${round} · cancelled · ${row.item.name}`; cancelling = true; try { await row.activity.use({}, { configure: false }, {}); await w.settle(); } catch (e) { note(report.errors, String(e?.stack ?? e).slice(0, 300)); } cancelling = false; if (!quiet) report.events.cancelled++; if (ceOf(actor)?.value < before) note(report.limits, `a cancelled use spent ${before - ceOf(actor).value} CE`); check(); }
      }
      if (round === 9) { const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool); where = `round ${round} · ${actor.name} without CE`; await pool.update({ "system.uses.spent": Number(pool.system.uses.max) }); await w.settle(); if (!quiet) report.events.empty++; check(); }
      if (round === 10) { const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 0 }); await w.settle(); }
      if (round === 7 && openDomain(actor)) { where = `round ${round} · barrier broken`; await J.closeDomain(actor); await w.settle(); if (!quiet) report.events.broken++; check(); }
    } else if (actor) {
      const victim = pickFrom(rng, team);
      where = `round ${round} · ${actor.name} hits ${victim.name}`;
      const lethal = round === 5 && actor === foes[0];
      try { await victim.applyDamage?.([{ value: lethal ? 9999 : 1 + Math.floor(rng() * (3 + victim.system.details.level)), type: "bludgeoning" }]); await w.settle(); } catch (e) { note(report.errors, String(e?.stack ?? e).slice(0, 300)); }
      if (lethal && !quiet) report.events.down++;
      check();
      const reaction = pickFrom(rng, usable(victim, (type) => type.startsWith("reaction"))); if (reaction && victim.system.attributes.hp.value > 0 && await use(victim, reaction, [actor]) && !quiet) report.events.reactions++;
      if (round === 2 && actor === foes[1]) { where = "a player disconnects and returns"; for (const online of [false, true]) { w.Hooks.callAll("userConnected", { id: "p9", active: online, isGM: false }, online); await w.settle(); } if (!quiet) report.events.disconnected++; check(); }
    }
    where = `end of turn ${turn + 1} of round ${round}`; await combat.next(); await w.settle(); check();
  }
  where = "end of combat"; await combat.end(); await w.settle(); check();
  where = "long rest"; await w.game.time.advance(28800); for (const actor of team) await actor.longRest({ dialog: false, chat: false }); await w.settle(); check();
  for (const actor of team) { const pool = actor.items.find((i) => i.flags?.jjk5e?.cePool); if (J.cePending?.(pool)) note(report.leftovers, `${actor.name}: a CE transaction is still open`); if (openDomain(actor)) note(report.leftovers, `${actor.name}: domain still open after a long rest`); }
  if (!quiet) { report.combats++; for (const actor of team) report.events.blackFlash += Number(actor.getFlag("jjk5e", "sessionStats")?.bf) || 0; }
  const strip = (actor) => [actor.system.attributes.hp.value, ceOf(actor)?.value, [...actor.effects].map((e) => e.name).sort(), w.chat.length];
  const digest = crypto.createHash("sha256").update(JSON.stringify([...team, ...foes].map(strip))).digest("hex").slice(0, 16);
  w.dispose?.(); Math.random = hostRandom;
  return digest;
}

const started = Date.now(), digests = [];
for (const run of plan.slice(0, total)) { if (ONLY != null && run.index !== Number(ONLY)) continue; digests.push([run, await play(run)]); if (digests.length % 25 === 0) process.stderr.write(`[combat ${Math.round((Date.now() - started) / 1000)}s] ${digests.length}/${total} · ${report.errors.length} errors\n`); }
const different = []; for (const [run, digest] of digests.slice(0, REPEAT)) if (await play(run, { quiet: true }) !== digest) different.push(run.index);

const totals = { techniques: techniques.length, paths: paths.length, levels: LEVELS.length, feats: FEATS.length, features: FEATURES.length, gear: GEAR.length, origins: ORIGINS.length };
const has = (pool) => pool.filter((d) => report.seen.docs.has(d._id)).length;
const summary = { seed: SEED, combats: report.combats, turns: report.turns, uses: report.uses, refused: report.refused, why: Object.fromEntries(Object.entries(report.why).sort((a, b) => b[1] - a[1]).slice(0, 14)), kinds: report.kinds, events: report.events,
  coverage: { techniques: `${report.seen.techniques.size}/${totals.techniques}`, classesAndSubclasses: `${report.seen.paths.size}/${totals.paths}`, levels: `${report.seen.levels.size}/${totals.levels}`, techniqueItems: `${has(TECH)}/${TECH.length}`, feats: `${has(FEATS)}/${totals.feats}`, classFeatures: `${has(FEATURES)}/${totals.features}`, equipment: `${has(GEAR)}/${totals.gear}`, originTraits: `${has(ORIGINS)}/${totals.origins}`, itemsUsed: report.seen.used.size },
  repeated: { played: Math.min(REPEAT, digests.length), different }, errors: report.errors.length, unresolved: report.values.size, limits: report.limits.length, leftovers: report.leftovers.length, seconds: Math.round((Date.now() - started) / 1000) };
console.log(JSON.stringify(summary, null, 2));
const group = (rows) => { const out = new Map(); for (const row of rows) { const key = row.replace(/^#\d+ .*? (?:gm|player) · /, "").replace(/round \d+|turn \d+|Hero \d|Foe \d/g, "·").replace(/\d+(\.\d+)?/g, "n").slice(0, 260); out.set(key, [...(out.get(key) ?? []), row]); } return [...out.values()].sort((a, b) => b.length - a.length); };
for (const [title, rows] of [["Errors", report.errors], ["Unresolved values", [...report.values]], ["Outside limits", report.limits], ["Leftovers", report.leftovers]]) if (rows.length) console.log(`\n${title}\n${group(rows).slice(0, 40).map((same) => `- ×${same.length} ${same[0]}`).join("\n")}`);
if (opt("json", null)) fs.writeFileSync(opt("json"), JSON.stringify({ ...summary, errorList: report.errors, limitList: report.limits, leftoverList: report.leftovers, valueList: [...report.values] }, null, 1));
process.exit(report.errors.length || report.values.size || report.limits.length || report.leftovers.length || different.length ? 1 : 0);
