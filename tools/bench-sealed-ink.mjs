#!/usr/bin/env node
/**
 * Sealed Ink 2.0 — Node benchmark of the code the sheet runs on each render (no browser, no Foundry canvas).
 *
 * Measures wall time of the pure parts: building the technique rows of an actor with many activities, the engine's
 * availability check per activity, the status chips and the ordering. It does NOT measure DOM layout, painting, FPS or
 * memory in Foundry; those need a live client (see docs/SEALED-INK-2.0-PERFORMANCE.md).
 *
 * Usage: node tools/bench-sealed-ink.mjs [repoRoot]   (repoRoot defaults to this checkout; pass another worktree to
 * compare two versions with the same script).
 */
import { readFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import path from "node:path";
import { performance } from "node:perf_hooks";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(new URL(import.meta.url).pathname), ".."));
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const { createEnv } = await load("tests/harness/foundry-mock.mjs");
const { combatRows } = await load("scripts/sealed-ink-combat.mjs");
const { techniqueShortcuts } = await load("scripts/jjk-spellbook.mjs");
const status = existsSync(path.join(root, "scripts/sealed-ink-status.mjs")) ? await load("scripts/sealed-ink-status.mjs") : null;
const book2 = existsSync(path.join(root, "scripts/sealed-ink-spellbook2.mjs")) ? await load("scripts/sealed-ink-spellbook2.mjs") : null;

const data = JSON.parse(readFileSync(path.join(root, "data/jjk5e-techniques.json"), "utf8")).documents;
const env = createEnv({ settings: { autoSpendCE: true } });
await env.boot();
globalThis.game = env.game;
const spells = data.filter((i) => i.type === "spell" && i.system?.activities && Object.keys(i.system.activities).length).slice(0, 80);
const actor = env.addActor({ type: "character", system: { details: { level: 20 } }, flags: { jjk5e: { technique: "Limitless" } },
  items: [{ type: "feat", name: "Cursed Energy", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "40", spent: 10 } } },
    ...spells.map((s) => structuredClone(s))] });
for (const item of actor.items) for (const [id, act] of Object.entries(item.system.activities ?? {})) Object.assign(act, { id, actor, item, use() {} });
const api = env.game.modules.get("jjk5e").api;
const activityCount = actor.items.reduce((n, i) => n + Object.keys(i.system.activities ?? {}).length, 0);

function bench(name, fn, runs = 30) {
  fn(); // warm-up
  const times = [];
  for (let i = 0; i < runs; i++) { const t = performance.now(); fn(); times.push(performance.now() - t); }
  times.sort((a, b) => a - b);
  return { name, runs, median_ms: +times[Math.floor(runs / 2)].toFixed(3), p90_ms: +times[Math.floor(runs * 0.9)].toFixed(3) };
}

const results = [
  bench(`combatRows (${activityCount} activities)`, () => combatRows(actor, api, null)),
  bench("techniqueShortcuts (spell tab rows)", () => techniqueShortcuts(actor, api, actor.items)),
];
const rows = combatRows(actor, api, null);
if (status) results.push(bench("statusChips", () => status.statusChips(actor, api), 200));
if (book2) for (const mode of ["level", "name", "cost", "custom"])
  results.push(bench(`sortRows ${mode} (${rows.length} rows)`, () => book2.sortRows(rows, mode, { favorites: new Set() }), 200));
console.log(JSON.stringify({ root, node: process.version, items: actor.items.length, activities: activityCount, results }, null, 1));
