// 3.65: the abilities of Soul Awareness are features that do something.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";
import { SOUL_ROWS, soulNames, studyDC, pastTemp } from "../scripts/jjk5e-soul.mjs";

const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url))).documents.filter((d) => d.flags?.jjk5e?.soulLevel);
const HELP = `const own = (x) => [...x.items].filter(i => i.flags?.jjk5e?.soulLevel).map(i => i.name), ce = (x) => ceOf(x).value, usesOf = (x, n) => x.items.find(i => i.name === n).system.uses.spent;
  let c; const lap = async () => { for (let i = 0; i < 2; i++) { await c.next(); await calm(4); } };
  /** An attack that hits: Midi-QOL applies its damage; without it, the damage of its card is applied by hand. */
  const strike = async (MIDI, activity, target, d20 = 15, value = 9) => { dice(d20, 5, 5, 5); if (MIDI) await use(activity); else await target.applyDamage([{ value, type: "slashing" }], { originatingMessage: { getAssociatedActivity: () => activity, rolls: [] } }); await calm(14); };`;
const MODES = [[true, false], [true, true], [false, false]];

test("The compendium has one feature for each level of Soul Awareness, and level 9 takes the place of 4", () => {
  assert.deepEqual(feats.map((d) => [d.name, d.flags.jjk5e.soulLevel.from, d.flags.jjk5e.soulLevel.until]).sort((a, b) => a[1] - b[1]), SOUL_ROWS.map((r) => [r.name, r.from, r.until]));
  assert.ok(soulNames(SOUL_ROWS, 8).includes("Soul Harming")); assert.ok(!soulNames(SOUL_ROWS, 9).includes("Soul Harming")); assert.equal(soulNames(SOUL_ROWS, 0).length, 0); assert.equal(soulNames(SOUL_ROWS, 10).length, 9);
  assert.deepEqual(feats.filter((d) => d.flags.jjk5e.damageReaction).map((d) => d.flags.jjk5e.damageReaction.choose.max), ["@jjk.cemod", "@jjk.cemod"], "up to the CE modifier, whichever ability gives it");
  assert.deepEqual([5, 6, 10].map(studyDC), [25, 23, 15]);
  assert.deepEqual(pastTemp({ value: 50, temp: 20 }, { value: 50, temp: 11 }), { value: 41, temp: 20 }); assert.deepEqual(pastTemp({ value: 5, temp: 20 }, { value: 5, temp: 0 }), { value: 0, temp: 20 });
});

test("Setting the level gives the features it has and takes away the rest", { skip }, () => {
  const out = run(`${HELP} const [a] = kit("Shrine", [], { level: 10 }), res = []; for (const n of [4, 9, 2, 0]) { await api.setSoulAwareness(a, n); await calm(10); res.push(own(a).length, own(a).includes("Soul Harming")); } await Promise.all([5, 6, 6].map(n => api.setSoulAwareness(a, n))); await calm(20); res.push(own(a).length); return res;`);
  assert.deepEqual(out, [4, true, 8, false, 2, false, 0, false, 6]);
});

test("Soul Harming ignores resistances on a melee hit, and only a hit spends 5 CE and a use", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const M = ${midi}, [a, e] = kit("Shrine", [], { level: 10 }), res = {}; await api.setSoulAwareness(a, 4); await calm(10); const sword = await arm(a, "Blade"); c = await w.startCombat(a, e); e.system.traits.dr.value = new Set(["slashing"]); const hurt = async (n) => { const h = hp(e), q = ce(a); await strike(M, sword, e, n, 10); return [h - hp(e), q - ce(a)]; };
      const plain = await hurt(15); await lap(); await use(act(a, "Soul Harming", "On your")); await calm(6); res.ready = names(a).includes("Soul Harming");
      if (M) { const ac = e.system.attributes.ac.value; e.system.attributes.ac.value = 40; res.miss = await hurt(2); e.system.attributes.ac.value = ac; } const full = await hurt(15); res.more = full[0] >= 2 * plain[0]; res.cost = [plain[1], full[1], usesOf(a, "Soul Harming"), names(a).includes("Soul Harming")]; const next = await hurt(15); res.once = next[0] === plain[0]; return res;`, midi, player);
    assert.deepEqual(out, { ready: true, ...(midi ? { miss: [0, 0] } : {}), more: true, cost: [0, 5, 1, false], once: true }, `${midi} ${player}`);
  }
});

test("Greater Soul Harming passes an immunity and the temporary hit points", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const M = ${midi}, [a, e] = kit("Shrine", [], { level: 10 }), res = {}; await api.setSoulAwareness(a, 9); await calm(10); const sword = await arm(a, "Blade"); c = await w.startCombat(a, e); e.system.traits.di.value = new Set(["slashing"]); e.system.attributes.hp.temp = 20; const st = () => [900 - hp(e) > 0, e.system.attributes.hp.temp, 500 - ce(a)];
      await strike(M, sword, e); res.immune = st(); await lap(); await use(act(a, "Greater Soul Harming", "On your")); await calm(6); await strike(M, sword, e); res.great = st(); return res;`, midi, player);
    assert.deepEqual(out, { immune: [false, 20, 0], great: [true, 20, 5] }, `${midi} ${player}`);
  }
});

test("Soul Guard gives back hit points and the maximum, only against Soul Damage", { skip }, () => {
  for (const midi of [true, false]) {
    const out = run(`${HELP} const M = ${midi}, [a, e] = kit("Shrine", [], { level: 10 }), res = {}; await api.setSoulAwareness(a, 8); await calm(10); const [k] = await e.createEmbeddedDocuments("Item", [docs("equipment").find(d => d.name === "Soul Split Katana")]); c = await w.startCombat(e, a); w.foundryExtra.target(a);
      w.foundryExtra.autoDialogs({ pick: f => { const n = f.querySelector('[name="n"]'); if (n) n.value = "1"; } }); const st = () => [a.system.attributes.hp.max - hp(a), -a.system.attributes.hp.tempmax || 0], offers = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? ""));
      await strike(M, [...k.system.activities.values()][0], a, 19, 12); const before = st(), card = offers().at(-1), box = w.context.document.createElement("div"); box.innerHTML = card.content; w.Hooks.callAll("renderChatMessageHTML", card, box); res.same = before[0] === before[1] && before[0] > 0;
      const q = ce(a); box.querySelector('[data-item="' + a.items.find(i => i.name === "Lesser Soul Guard").id + '"]').click(); await calm(25); const after = st(); res.back = [before[0] - after[0], before[1] - after[1], q - ce(a), usesOf(a, "Lesser Soul Guard"), usesOf(a, "Greater Soul Guard")];
      const n = offers().length; await a.applyDamage([{ value: 6, type: "slashing" }], {}); await calm(12); res.other = offers().length - n; res.direct = !!(await use(act(a, "Greater Soul Guard", ""))); return res;`, midi);
    assert.deepEqual(out, { same: true, back: [5, 5, 1, 1, 0], other: 0, direct: false }, String(midi));
  }
});

test("An attack that reaches the soul cuts the threads of Fate: with Minor Soul Perception ready, or always from level 6", { skip }, () => {
  for (const [midi, player] of MODES) {
    const out = run(`${HELP} const M = ${midi}, [a, e] = kit("Shrine", [], { level: 10 }), res = []; await api.setSoulAwareness(a, 1); await calm(10); const sword = await arm(a, "Blade"); c = await w.startCombat(a, e); const thread = () => e.createEmbeddedDocuments("ActiveEffect", [{ name: "Fate", flags: { jjk5e: { fate: "shared", fateLink: { id: "x", others: [] } } } }]);
      await thread(); await strike(M, sword, e); res.push(names(e).length); await lap(); await use(act(a, "Minor Soul Perception", "The next")); await calm(6); await strike(M, sword, e); res.push(names(e).length, usesOf(a, "Minor Soul Perception"), names(a).includes("Minor Soul Perception"));
      await api.setSoulAwareness(a, 6); await calm(10); await thread(); await lap(); await strike(M, sword, e); res.push(names(e).length); return res;`, midi, player);
    assert.deepEqual(out, [1, 0, 1, false, 0], `${midi} ${player}`);
  }
});

test("Soul Knowledge rolls against its DC and waits a month after a failure; Soul Anchoring adds 4 to one save", { skip }, () => {
  const out = run(`${HELP} const [a] = kit("Shrine", [], { level: 10 }), res = {}; await api.setSoulAwareness(a, 7); await calm(10); dice(1); await use(act(a, "Soul Knowledge", "Arcana")); await calm(8); res.failed = /DC 21/.test([...w.game.messages].at(-1).content); const n = [...w.game.messages].length; await use(act(a, "Soul Knowledge", "Arcana")); await calm(6); res.waits = [...w.game.messages].length === n;
    await w.game.time.advance(31 * 86400); await calm(4); dice(20); await a.unsetFlag("jjk5e", "none"); a.system.skills.arc.total = 10; await use(act(a, "Soul Knowledge", "Arcana")); await calm(8); res.tried = [...w.game.messages].length > n;
    const save = async () => { const r = await a.rollSavingThrow({ ability: "cha" }); await calm(5); return (Array.isArray(r) ? r[0] : r).formula.split("+").length; }; const base = await save(); await use(act(a, "Soul Anchoring", "+4")); await calm(5); res.save = [await save() - base, await save() - base]; return res;`, true, true);
  assert.deepEqual(out, { failed: true, waits: true, tried: true, save: [1, 0] });
});
