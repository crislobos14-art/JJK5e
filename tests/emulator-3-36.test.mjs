// 3.36: domains from opening to burnout, clashes of two and three, defences that end, and the receipt of a healing, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await w.settle(); return r; };
    /** A character with a whole innate technique, an adjacent enemy, a scene and answered dialogs. */
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, items: [...extra, ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 9000 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const other = (name = "Third") => { const x = addTarget(w, { name, hp: 9000 }); w.foundryExtra.placeToken(x, { x: 1000, y: 1100, disposition: -1 }); return x; };
    const changes = (a, name) => Object.fromEntries([...a.effects].filter(e => e.name === name).flatMap(e => [...(e.system?.changes?.length ? e.system.changes : e.changes ?? [])]).map(c => [c.key, String(c.value)]));
    const names = a => [...a.effects].map(e => e.name);
    const seconds = d => Number(d?.value) * ({ seconds: 1, rounds: 6, minutes: 60 }[d?.units] ?? 0) || Number(d?.seconds) || Number(d?.rounds) * 6;
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}

const SCENE = `const scene = (a, e) => { w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); if (e) { w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.target(e); } w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); };
  /** Formulas of every damage roll made while fn runs. */
  const formulas = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollDamageV2", c => { out.push(c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? [...(r.options?.types ?? [])][0]])); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return out; };`;


const DOMAINS = `const S = w.foundryExtra.scene, J = w.game.modules.get("jjk5e").api, D = w.context.foundry.applications.api.DialogV2;
const st = who => { const d = who.flags.jjk5e.domainState ?? {}; return { open: !!d.open, role: d.clash?.role ?? null, done: d.clash ? !!d.clash.resolved : null, burnt: names(who).includes("Technique Burnout"), regions: S.regions.size }; };
const dom = who => { const it = who.items.find(i => i.flags.jjk5e?.domainActivity); return [...it.system.activities.values()].find(x => x.id === it.flags.jjk5e.domainActivity); };
const mk = (tech, x, disp, ref) => { const p = addCharacter(w, { level: 18, ce: 500, items: ["Reverse Cursed Technique", ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === tech)], flags: { jjk5e: { technique: tech, refinement: ref } } }); p.name = tech; w.foundryExtra.placeToken(p, { x, y: 1000, disposition: disp, name: tech }); return p; };
const ready = () => { w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); for (const k of ["wait", "prompt", "confirm"]) { const o = D[k]; D[k] = async c => /reaction/i.test(c.window?.title ?? "") ? false : o(c); } };
const turnOf = async (c, who) => { for (let i = 0; i < 8 && w.game.combat.combatant.actor !== who; i++) await c.next(); };
const clear = () => { S.tokens.clear(); S.regions.clear?.(); }, down = async (x, s) => { await x.update({ "system.attributes.hp.value": 0 }); await x.toggleStatusEffect?.(s, { active: true }); await w.settle(); };`;

test("Equal refinement: two and three domains hold each other; 100 points above wins at once", { skip }, () => {
  const out = run(DOMAINS + `const a = mk("Eight Heads", 1000, 1, 300), b = mk("Shrine", 1300, -1, 300), d = mk("Star Rage", 1600, 0, 300); ready(); const c = await w.startCombat(a, b, d), rows = [];
    for (const x of [a, b, d]) { await turnOf(c, x); await use(dom(x)); rows.push([st(a), st(b), st(d)].map(s => [s.open, s.role])); } for (let i = 0; i < 6; i++) await c.next(); await w.settle(); rows.push([st(a), st(b), st(d)].map(s => [s.open, s.role]));
    for (const x of [a, b, d]) await J.closeDomain(x); await w.settle(); await c.end(); clear();
    const s = mk("Eight Heads", 1000, 1, 400), l = mk("Shrine", 1300, -1, 300); ready(); const k = await w.startCombat(s, l); await turnOf(k, s); await use(dom(s)); await turnOf(k, l); await use(dom(l)); return { rows, crush: [st(s), st(l)] };`);
  assert.deepEqual(out.rows[1], [[true, "equal"], [true, "equal"], [false, null]]); assert.deepEqual(out.rows[2], Array(3).fill([true, "equal"])); assert.deepEqual(out.rows[3], out.rows[2]);
  assert.deepEqual([out.crush[0].open, out.crush[0].role, out.crush[1].open, out.crush[1].burnt], [true, "winner", false, true]);
});

test("Twenty points above: the loser shrinks 15 ft a round for eight rounds, also in a combat with no scene", { skip }, () => {
  const out = run(DOMAINS + `const a = mk("Eight Heads", 1000, 1, 520), b = mk("Shrine", 1300, -1, 500); ready(); const c = await w.startCombat(a, b); for (const x of [a, b]) { await turnOf(c, x); await use(dom(x)); }
    const start = b.flags.jjk5e.domainState.clash.rounds, rows = []; for (let i = 0; i < 30 && st(b).open; i++) { const r = w.game.combat.round; await c.next(); await w.settle(); if (w.game.combat.round !== r) rows.push([b.flags.jjk5e.domainState?.radius ?? null, st(b).open, st(a).open]); }
    return { start, rows, a: st(a), b: st(b) };`);
  assert.equal(out.start, 8); assert.equal(out.rows.length, 8); assert.deepEqual(out.rows.slice(0, 7).map(r => r[0]), [160, 145, 130, 115, 100, 85, 70]);
  assert.deepEqual([out.a.open, out.b.open, out.b.burnt], [true, false, true]);
});

test("0.2 second expansion costs half and ends with its turn; a fallen user, a broken barrier and the reload leave no loose domain", { skip }, () => {
  const out = run(DOMAINS + `const o = {}; { const a = mk("Eight Heads", 1000, 1, 400), b = mk("Shrine", 1300, -1, 0); ready(); await a.setFlag("jjk5e", "quickDomain", true); const c = await w.startCombat(a, b); await turnOf(c, a); const before = ceOf(a).value; await use(dom(a)); o.quick = [before - ceOf(a).value, st(a).open]; await c.next(); await w.settle(); o.after = st(a); await c.end(); clear(); }
    { const a = mk("Eight Heads", 1000, 1, 300); ready(); await use(dom(a)); await down(a, "unconscious"); await a.toggleStatusEffect("dead", { active: true }); await w.settle(); o.dead = [st(a).open, [...w.game.messages].filter(m => /data-jjk5e-close-domain/.test(m.content ?? "")).length]; await J.closeDomain(a); await w.settle(); o.gone = st(a); clear(); }
    { const a = mk("Eight Heads", 1000, 1, 300); ready(); await use(dom(a)); await J.damageBarrier(a, 9999); await w.settle(); o.broken = st(a); clear(); }
    { const a = mk("Eight Heads", 1000, 1, 300); ready(); await use(dom(a)); w.Hooks.callAll("canvasReady", w.context.canvas); w.Hooks.callAll("ready"); await w.settle(); o.reload = st(a); await J.closeDomain(a); await w.settle(); const once = a.system.attributes.exhaustion; await J.closeDomain(a); await w.settle(); o.once = [once, a.system.attributes.exhaustion, names(a).filter(n => n === "Technique Burnout").length, S.regions.size]; }
    return o;`);
  assert.deepEqual(out.quick, [10, true]); assert.deepEqual([out.after.open, out.after.burnt], [false, true]);
  assert.deepEqual(out.dead, [true, 2], "the GM decides, with a button for each fall");
  for (const row of [out.gone, out.broken]) assert.deepEqual([row.open, row.burnt, row.regions], [false, true, 0]);
  assert.equal(out.reload.open, true); assert.deepEqual(out.once, [2, 2, 1, 0]);
});

test("A defence only stops the sure hit while it lasts", { skip }, () => {
  const out = run(DOMAINS + `const a = mk("Hair Manipulation", 1000, 1, 300), b = mk("Fa Jin", 1100, -1, 0); ready(); await use(dom(a)); b.system.attributes.ac = { value: 99 }; const attack = act(a, "Scorpion Hair", "Scorpion stinger"); const hits = [];
    w.Hooks.on("midi-qol.RollComplete", wf => { if (wf.activity.id === attack.id) hits.push([...(wf.hitTargets?.documents ?? wf.hitTargets ?? [])].length); }); w.foundryExtra.target(b); await use(attack);
    const [ward] = await b.createEmbeddedDocuments("ActiveEffect", [{ name: "Falling Blossom Emotion", img: "x", flags: { jjk5e: { kind: "fallingBlossomDefense" } } }]); await use(attack); await ward.delete(); await use(attack); return hits;`);
  assert.deepEqual(out, [1, 0, 1]);
});

test("The receipt of a healing names healer, target, hit points, cost and pool", { skip }, () => {
  const out = run(SCENE + `const s = docs("classes").find(d => d.name === "Support Specialist"); s.system.levels = 11; const [a, e] = kit("Fa Jin", [s, "Reverse Cursed Technique", "Reverse Technique Understanding"], { level: 11 }), friend = addCharacter(w, { items: [] }); a.name = "Medic"; friend.name = "Friend"; w.foundryExtra.placeToken(friend, { x: 1000, y: 1100, disposition: 1, name: "Friend" });
    await w.game.modules.get("jjk5e").api.applyScaling(a); await w.settle(); const pool = a.items.find(i => i.name.includes("Healing Pool")), touch = pool.system.activities.get("BGwzqb2aPck3yZ7U"); const text = () => [...w.game.messages].map(m => String(m.content)).filter(x => /Medic heals/.test(x)).map(x => x.replace(/<[^>]+>/g, ""));
    a.system.attributes.hp.value = 10; await use(touch); friend.system.attributes.hp.value = 10; w.foundryExtra.target(friend); await use(touch); return { text: text(), hp: [a.system.attributes.hp.value, friend.system.attributes.hp.value] };`);
  assert.match(out.text[0] ?? "", /^Medic heals itself: \+\d+ HP · 1 CE · .*Pool.*: \d+ of \d+ left$/); assert.ok(out.text.some(x => /^Medic heals Friend: \+\d+ HP · 1 CE/.test(x)), JSON.stringify(out));
});
