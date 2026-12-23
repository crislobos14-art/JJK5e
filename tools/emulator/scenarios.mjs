#!/usr/bin/env node
/**
 * Activities that need a state first (an open domain, a creature at 0 HP, a stored Miracle…), each in its own fresh world.
 * kits.mjs lists them as "Never used"; here every one gets what its text asks for and has to work.
 *
 *   node tools/emulator/scenarios.mjs [--only "Miracle"] [--user player] [--no-midi] [--verbose]
 *
 * Exit code 1 when an activity still does nothing, or something threw.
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
const argv = process.argv.slice(2), opt = (n, d) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : d);
const read = (pack) => JSON.parse(fs.readFileSync(path.join(ROOT, `data/jjk5e-${pack}.json`), "utf8")).documents;
const docs = read("techniques"), creatures = read("shikigami"), verbose = argv.includes("--verbose");
const only = opt("only", null), user = opt("user", "gm"), midi = !argv.includes("--no-midi");
const rejected = [];
process.on("unhandledRejection", (e) => rejected.push(e?.stack ?? String(e)));

/** [technique, level, item, activity (start of its name), steps before it: [item, activity] or a function, target] */
const { SCENARIOS } = await import("./scenarios-list.mjs");

async function play([technique, level, item, activity, steps = [], target = "enemy"]) {
  const w = await createWorld({ profile: "v14", midi, user, gmClient: user === "player" });
  const kit = docs.filter((d) => { const f = d.flags?.jjk5e; return f?.technique === technique && (Number(f.level) || 0) <= level && (!f.reversal || level >= Math.max(6, Number(f.reversalLevel) || 1)); }).map((d) => structuredClone(d));
  const actor = addCharacter(w, { name: "Tester", level, ce: 500, items: [...(level >= 6 ? ["Reverse Cursed Technique", "Cursed Technique Reversal"] : []), ...kit], flags: { jjk5e: { technique } } });
  const enemy = addTarget(w, { name: "Enemy", hp: 90000 }), ally = addTarget(w, { name: "Ally", hp: 100 }), foe2 = addTarget(w, { name: "Second", hp: 9000 });
  const place = w.foundryExtra.placeToken;
  place(actor, { x: 1000, y: 1000, disposition: 1 }); place(enemy, { x: 1100, y: 1000, disposition: -1 }); place(ally, { x: 1000, y: 1100, disposition: 1 }); place(foe2, { x: 1100, y: 1100, disposition: -1 });
  for (const d of creatures) w.addActor(structuredClone(d));
  w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
  await w.api.applyScaling(actor); await w.settle();
  const combat = await w.startCombat(actor, enemy);
  const c = { w, actor, enemy, ally, foe2, combat, place, creatures, extra: w.foundryExtra,
    creature: (match) => { const src = creatures.find((d) => match(d)); const a = w.addActor({ ...structuredClone(src), _id: undefined }); place(a, { x: 900, y: 1000, disposition: -1 }); return a; },
    async round(n = 1) { for (let i = 0; i < n * 2; i++) await combat.next(); await w.settle(); },
    aim(t) { const list = [t].flat().map((x) => ({ enemy, ally, foe2, self: actor, spirit: c.spirit })[x] ?? x); w.foundryExtra.target(...list); },
    find(i, a) { const it = [...actor.items].find((x) => x.name.toLowerCase().startsWith(i.toLowerCase())); if (!it) throw new Error(`no item ${i}`);
      const act = [...it.system.activities.values()].find((x) => x.name.toLowerCase().startsWith(a.toLowerCase())); if (!act) throw new Error(`no activity ${a} in ${it.name}: ${[...it.system.activities.values()].map((x) => x.name).join(" | ")}`); return act; },
    async use(i, a, t = "enemy") { this.aim(t); const r = await this.find(i, a).use({}, { configure: false }, {}); await w.settle(); return r; } };
  const names = (x) => [...x.effects].map((e) => e.name), notes = [];
  const flush = () => notes.push(...w.notes.splice(0).map((n) => n[1]));
  let ok = false, why = "";
  try {
    for (const step of steps) { if (typeof step === "function") await step(c); else await c.use(...step); flush(); if (verbose) console.log(`   · ${typeof step === "function" ? "setup" : step.slice(0, 2).join(" → ")}: ${notes.splice(0).join(" / ")}`); }
    notes.length = 0;
    const snap = () => ({ ce: ceOf(actor).value, me: names(actor), it: names(enemy), friend: names(ally), more: [actor, enemy, ally].map((x) => `${x.system.attributes.exhaustion ?? 0}/${x.system.attributes.hp.temp ?? 0}`).join(" "), chat: w.chat.length, hp: [enemy, ally, foe2, actor].map((x) => x.system.attributes.hp.value).join(), tokens: w.foundryExtra.scene.tokens.size });
    const before = snap(), r = await c.use(item, activity, target), after = snap(); flush();
    ok = Boolean(r) || JSON.stringify(before) !== JSON.stringify(after);
    why = `CE ${after.ce - before.ce} · yo +[${after.me.filter((n) => !before.me.includes(n))}] −[${before.me.filter((n) => !after.me.includes(n))}] · enemigo +[${after.it.filter((n) => !before.it.includes(n))}]${after.friend.join() !== before.friend.join() ? ` · aliado +[${after.friend.filter((n) => !before.friend.includes(n))}]` : ""}${after.more !== before.more ? ` · agot./temp ${before.more} → ${after.more}` : ""} · PG ${before.hp} → ${after.hp}${after.tokens !== before.tokens ? ` · tokens ${before.tokens} → ${after.tokens}` : ""}${notes.length ? ` · avisos: ${notes.join(" / ").slice(0, 300)}` : ""}\n     chat: ${w.chat.slice(before.chat).map((m) => String(m.content ?? m.flavor ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean).join(" ¦ ").slice(0, 420)}`;
    await c.round(1);
  } catch (e) { why = `ERROR ${e.stack?.split("\n").slice(0, 4).join(" ⏎ ")}`; }
  const errors = [...w.errors.splice(0), ...rejected.splice(0)].map((e) => String(e?.stack ?? e).slice(0, 400));
  w.dispose?.();
  return { ok: ok && !errors.length, line: `${technique} (${level}) · ${item} → ${activity}\n     ${why}${errors.length ? `\n     ERROR ${errors.join("\n     ")}` : ""}` };
}

let failed = 0, total = 0;
for (const s of SCENARIOS) { if ((only && s[0] !== only) || (s[6]?.midi && !midi)) continue; total++; const r = await play(s); if (!r.ok) failed++; console.log(`${r.ok ? "ok  " : "FAIL"} ${r.line}`); }
console.log(`\n${total} scenario(s) · ${failed} failed · Midi ${midi ? "on" : "off"} · ${user}`);
process.exit(failed ? 1 : 0);
