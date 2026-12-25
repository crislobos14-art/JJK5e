/**
 * Every activity that costs cursed energy, used with exactly its price, with one point less, twice at the same time and with its window cancelled.
 * Prints the totals and one line for each use that paid twice, went below 0 or changed something without being used.
 *   node --experimental-vm-modules --no-warnings tools/emulator/transactions.mjs 0-60 [techniques|feats|class-features] [midi|nomidi]
 * This is the repository's emulator, not Foundry.
 */
import fs from "node:fs";
import { createWorld, addCharacter, addTarget, ceOf } from "./world.mjs";
const docs = p => JSON.parse(fs.readFileSync(new URL(`../../data/jjk5e-${p}.json`, import.meta.url))).documents.filter(d => d.system);
const [range, pack = "techniques", midi = "midi"] = process.argv.slice(2), [from, to] = range.split("-").map(Number);
const T = docs(pack), TT = docs("techniques"), items = T.filter(d => Object.keys(d.system.activities ?? {}).length && d.flags?.jjk5e?.ceCosts).slice(from, to);
const out = []; const n = { total: 0, used: 0, exact: 0, lack: 0, dbl: 0, cancel: 0, asked: 0 };
for (const doc of items) {
  const root = doc.flags.jjk5e.technique ?? doc.flags.jjk5e.forTechniques?.[0] ?? null; const kitDocs = root ? TT.filter(d => d.flags?.jjk5e?.technique === root) : [];
  const w = await createWorld({ profile: "v14", midi: midi === "midi" }); for (const x of docs("shikigami")) w.addActor({ ...structuredClone(x), folder: { name: "JJK Shikigami" } });
  { const vm = await import("node:vm"); vm.runInContext("globalThis.__sh=0;{const n=Date.now;Date.now=()=>n()+globalThis.__sh;}", w.context); }
  const calm = async (k = 10) => { for (let i = 0; i < k; i++) await w.settle(); }; const D = w.context.foundry.applications.api.DialogV2;
  const fresh = async (spent) => { for (const k of [...w.foundryExtra.scene.tokens]) w.foundryExtra.scene.tokens.delete(k.id); for (const x of [...w.game.actors]) if (/^(Tester|Enemy)/.test(x.name)) w.game.actors.delete(x.id);
    const a = addCharacter(w, { ce: 300, items: ["Reverse Cursed Technique", "Cursed Technique Reversal", ...kitDocs, ...(kitDocs.some(k => k._id === doc._id) ? [] : [doc])], system: { attributes: { prof: 6, spellcasting: "wis", hp: { value: 150, max: 150 }, inspiration: true } }, flags: { jjk5e: { technique: root } } }), e = addTarget(w, { name: "Enemy", hp: 900, ac: 13 });
    w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
    const item = a.items.find(i => i.name === doc.name); if (item?.flags?.jjk5e?.domainActivity && item.flags.jjk5e.domainActivity !== cur) { await item.system.activities.get(item.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); await calm(); }
    if (spent !== undefined) { const pool = a.items.find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 300 - spent, "flags.jjk5e.fractionalSpent": 0 }); await calm(3); }
    w.context.__sh += 6000; return [a, e, item?.system.activities.get(cur)]; };
  const snap = (a, e) => ({ ce: ceOf(a).value, hpA: a.system.attributes.hp.value, hpE: e.system.attributes.hp.value, tmp: a.system.attributes.hp.temp, fxA: [...a.effects].map(x => x.name).sort().join("|"), fxE: [...e.effects].map(x => x.name).sort().join("|"), uses: [...a.items].map(i => i.flags?.jjk5e?.cePool ? "" : Number(i.system.uses?.spent) || 0).join(""), trk: JSON.stringify(a.flags.jjk5e?.techTrackers ?? null), tk: [...w.foundryExtra.scene.tokens].length });
  const same = (x, y) => Object.keys(x).filter(k => x[k] !== y[k]).map(k => `${k}: ${x[k]} → ${y[k]}`.slice(0, 160));
  const go = async (act) => { try { return !!await act.use({}, { configure: false }, {}); } catch (err) { return "ERR " + err.message; } };
  let cur;
  for (const id of Object.keys(doc.system.activities)) {
    cur = id; const label = `${doc.name}/${doc.system.activities[id].name}`; n.total++; w.errors.length = 0;
    try {
      let [a, e, act] = await fresh(); if (!act) continue;
      const b0 = snap(a, e), ok = await go(act); await calm(); const b1 = snap(a, e), cost = Math.round((b0.ce - b1.ce) * 1000) / 1000;
      if (ok !== true && !(cost > 0)) { if (same(b0,b1).length) out.push([label, "rejected with changes", ok, same(b0, b1)]); continue; } const good = ok === true;
      n.used++;
      if (cost > 0) {
        [a, e, act] = await fresh(cost); const okx = await go(act); await calm(); const x1 = snap(a, e); if ((good && okx !== true) || Math.abs(x1.ce) > 0.001) out.push([label, "exact", cost, okx, x1.ce]); else n.exact++;
        if (cost >= 1) { [a, e, act] = await fresh(Math.max(0, cost - 1)); const y0 = snap(a, e), oky = await go(act); await calm(); const y1 = snap(a, e), d = same(y0, y1); if (oky === true ? y1.ce < 0 || !d.some(z => z.startsWith("ce")) && d.length : d.length) out.push([label, "lacking", cost, oky, d]); else n.lack++; }
        [a, e, act] = await fresh(); const z0 = snap(a, e); const two = await Promise.all([go(act), go(act)]); await calm(14); const z1 = snap(a, e), paid = Math.round((z0.ce - z1.ce) * 1000) / 1000, wins = two.filter(x => x === true).length; if (Math.abs(paid - cost) > 0.01 || wins > 1) out.push([label, "double", cost, paid, two]); else n.dbl++;
      }
      [a, e, act] = await fresh(); let asked = 0; for (const k of ["confirm", "prompt", "wait"]) D[k] = async (o) => { asked++; if (process.env.WHO) console.log(label, k, o?.window?.title); return k === "confirm" ? false : null; };
      const c0 = snap(a, e), okc = await go(act); await calm(); const c1 = snap(a, e), dc = same(c0, c1); if (asked) { n.asked++; if (okc !== true && dc.length) out.push([label, "cancel", okc, dc]); else n.cancel++; }
      if (w.errors.length) out.push([label, "errors", w.errors.map(x => String(x?.stack ?? x).slice(0, 250)).slice(0, 2)]);
    } catch (err) { out.push([label, "CRASH", err.message]); }
  }
  w.dispose?.();
}
console.log(JSON.stringify(n)); for (const o of out) console.log(JSON.stringify(o)); process.exit(0);
