/**
 * Every activity of the compendium, used and then undone whole. Prints the totals and one line for each use that does not come back to where it was.
 * "group" takes items one by one (feats, class features) instead of whole techniques.
 *   node --experimental-vm-modules --no-warnings tools/emulator/undo.mjs 0-60 [techniques|feats|class-features] [midi|nomidi] [group]
 * This is the repository's emulator, not Foundry.
 */
import fs from "node:fs";
import vm from "node:vm";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
// Without its flag nothing of the module loads and every use looks like one that left no record.
if (typeof vm.SourceTextModule !== "function") process.exit(spawnSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: "inherit" }).status ?? 1);
const { createWorld, addCharacter, addTarget, ceOf } = await import("./world.mjs");
/** Records that stay after an undo on purpose: dismissed summons, the last rolls. */
const HISTORY = new Set(["f_summonRegistry", "f_lastRolls"]);
const docs = p => JSON.parse(fs.readFileSync(new URL(`../../data/jjk5e-${p}.json`, import.meta.url))).documents.filter(d => d.system);
const T = docs(process.argv[3] ?? "techniques").map(d => { d.__own = d.flags?.jjk5e?.technique; d.flags ??= {}; d.flags.jjk5e ??= {}; return d; }), out = []; const G = process.argv[5] === "group"; const [from, to] = (process.argv[2] ?? "0-99").split("-").map(Number);
const techs = G ? T.filter(d => Object.keys(d.system.activities ?? {}).length).map(d => d.name) : [...new Set(T.map(d => d.flags?.jjk5e?.technique).filter(Boolean))].sort(); const TT = docs("techniques"); let total = 0, used = 0, clean = 0, sureOnly = 0;
for (const tech of techs.slice(from, to)) {
  const own = G ? T.filter(d => d.name === tech).slice(0, 1) : T.filter(d => d.flags?.jjk5e?.technique === tech); const root = G ? (own[0].flags.jjk5e.forTechniques?.[0] ?? own[0].__own ?? "Shrine") : tech; const more = G ? TT.filter(d => d.flags?.jjk5e?.technique === root) : [];
  const w = await createWorld({ profile: "v14", midi: process.argv[4] !== "nomidi" }); for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } });
  { const vm = await import('node:vm'); vm.runInContext('globalThis.__sh=0;{const n=Date.now;Date.now=()=>n()+globalThis.__sh;}', w.context); }
  const calm = async (n = 12) => { for (let i = 0; i < n; i++) await w.settle(); }; const api = w.game.modules.get("jjk5e").api;
  for (const doc of own) for (const id of Object.keys(doc.system.activities ?? {})) {
    total++; for (const k of [...w.foundryExtra.scene.tokens]) w.foundryExtra.scene.tokens.delete(k.id);
    const a = addCharacter(w, { ce: 300, items: ["Reverse Cursed Technique", "Cursed Technique Reversal", ...more, ...own], system: { attributes: { prof: 6, spellcasting: "wis", hp: { value: 150, max: 150 }, inspiration: true } }, flags: { jjk5e: { technique: G ? root : tech } } }), e = addTarget(w, { name: "Enemy", hp: 900 });
    w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
    const item = a.items.find(i => i.name === doc.name), act = item?.system.activities.get(id); if (!act) continue;
    if (item.flags.jjk5e.domainActivity && item.flags.jjk5e.domainActivity !== id) { await item.system.activities.get(item.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); await calm(); }
    const snap = () => ({ ce: ceOf(a).value, hpA: a.system.attributes.hp.value, hpE: e.system.attributes.hp.value, tmp: a.system.attributes.hp.temp, fxA: [...a.effects].map(x => x.name).sort().join("|"), fxE: [...e.effects].map(x => x.name).sort().join("|"), dom: JSON.stringify([!!a.flags.jjk5e?.domainState?.open, a.flags.jjk5e?.domainState?.openingId ?? null, a.flags.jjk5e?.domainState?.hp ?? null]), insp: !!a.system.attributes.inspiration, exh: Number(a.system.attributes.exhaustion) || 0, ...Object.fromEntries(Object.entries(a.flags.jjk5e ?? {}).filter(([k, v]) => !/^(ceNow|sessionStats|ceTemp|refinement|domainState|domainReactionWindow|lastDomainBurnout)$/.test(k)).map(([k, v]) => ["f_" + k, JSON.stringify(v)])), eflags: JSON.stringify({ ...(e.flags.jjk5e ?? {}), lastRolls: undefined }), reg: [...w.foundryExtra.scene.regions.values()].filter(x => x.flags?.jjk5e?.domain).length, cet: JSON.stringify(a.flags.jjk5e?.ceTemp ?? {}), refi: a.flags.jjk5e?.refinement ?? 0, tok: [...w.foundryExtra.scene.tokens].map(k => (k[1]??k).name).sort().join("|"), uses: [...a.items].map(i => i.system.uses?.spent && !i.flags?.jjk5e?.cePool ? i.name + i.system.uses.spent : "").filter(Boolean).join("|") });
    w.context.__sh += 6000; await calm(4); const before = snap(); w.errors.length = 0; const m0 = new Set([...w.game.messages.values()].map(m => m.id)); let err = null;
    try { if (!await act.use({}, { configure: false }, {})) { w.game.actors.delete(a.id); w.game.actors.delete(e.id); continue; } } catch (x) { err = x.message; }
    await calm(); used++; const mid = snap(); const card = [...w.game.messages.values()].filter(m => !m0.has(m.id) && m.flags?.jjk5e?.use && m.flags.jjk5e.use.item === item.uuid)[0]; const lines = card && api.rewind.lines(card.id);
    if (!lines) { out.push({ tech, act: act.name, noRecord: true }); continue; }
    const unsure = lines.filter(l => !l.sure).map(l => l.label + "/" + l.note);
    try { await api.rewind.apply(card.id, lines.map(l => l.key)); await calm(); } catch (x) { err = "undo: " + x.stack.split("\n").slice(0,3).join(" "); }
    const after = snap(), diff = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(k => before[k] !== after[k] && !HISTORY.has(k)).map(k => `${k}: ${before[k]} → ${mid[k]} → ${after[k]}`.slice(0, 220));
    if (!diff.length) clean++; if (!diff.length && !unsure.length) sureOnly++;
    if (diff.length || err || w.errors.length) out.push({ tech, item: doc.name, act: act.name, diff, unsure, err, errors: w.errors.map(x => String(x?.stack ?? x).slice(0, 300)).slice(0, 2) });
    w.game.actors.delete(a.id); w.game.actors.delete(e.id);
  }
  w.dispose?.();
}
console.log(JSON.stringify({ total, used, clean, sureOnly, bad: out.length })); for (const o of out) console.log(JSON.stringify(o)); process.exit(0);
