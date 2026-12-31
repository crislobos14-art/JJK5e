// 3.56: what comes and goes with a feat, its tables of choices, the maximum of 20, repeated feats and the simpler techniques of Creeps and Curses.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";

const docsOf = (pack) => JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents;
const TR = `const ce = x => ceOf(x).value, scene = w.foundryExtra.scene;
  const text = (n = 1) => [...w.game.messages].slice(-n).map(m => (m.content || m.flavor || "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim());
  const feat = (n, t) => structuredClone(docs("feats").find(d => d.name === n && (!t || d.flags.jjk5e.forTechniques?.[0] === t)));
  const add = async (a, ...list) => { const out = await a.createEmbeddedDocuments("Item", list.map(n => typeof n === "string" ? feat(n) : n)); await calm(12); await api.applyScaling(a); await calm(4); a.prepare?.(); return out; };
  const fill = (rows) => w.foundryExtra.autoDialogs({ pick: (form) => { for (const [name, value] of Object.entries(rows)) for (const el of form.querySelectorAll('[name="' + name + '"]')) { if (el.type === "checkbox" || el.type === "radio") el.checked = [].concat(value).map(String).includes(el.value); else el.value = String(value); } } });
  const warns = []; for (const k of ["warn", "info"]) { const old = w.context.ui.notifications[k]; w.context.ui.notifications[k] = (m, ...x) => { warns.push(String(m)); return old?.call(w.context.ui.notifications, m, ...x); }; }`;
const go = (body, midi = true, player = false) => run(`${TR}\n${body}`, midi, player);

test("Pure rules: repeated feats, their cost, the maximum of 20, the tables of the pacts and of a Cursed Womb", async () => {
  const g = await import("../scripts/jjk5e-feat-gain.mjs"), c = await import("../scripts/jjk5e-feat-choices.mjs");
  assert.equal(g.repeatProblem(null, 0, 5), null);
  assert.equal(g.repeatProblem(null, 1, 5)[0], "Gain.Owned");
  assert.equal(g.repeatProblem({}, 7, 5), null);
  assert.equal(g.repeatProblem({ max: 4 }, 4, 20)[0], "Gain.Max");
  assert.deepEqual([[0, 2], [0, 3], [1, 5], [2, 9], [3, 9]].map(([have, level]) => !g.repeatProblem({ every: 3 }, have, level)), [false, true, false, true, false], "level 9 can only have 3");
  assert.deepEqual([0, 1, 2].map((n) => g.copyCost(4, { step: 2 }, n)), [4, 6, 8]);
  assert.equal(g.spentOn([{ name: "size", cost: 4, step: 2 }, { name: "limbs", cost: 3 }, { name: "size", cost: 4, step: 2 }]), 13);
  assert.deepEqual([g.cappedShares(20, [1]), g.cappedShares(19, [1, 1]), g.cappedShares(16, [1, 1]), g.cappedShares(22, [1])], [[0], [1, 0], [1, 1], [0]]);
  assert.deepEqual(c.limitedCE(["mod", "slow"]), { ids: ["mod", "slow"], asi: 4, hp: 1, all: false });
  assert.deepEqual(c.limitedCE(["mod", "none", "sight"]), { ids: ["sight", "none"], asi: 18, hp: 2, all: true }, "without CE the first three do not count");
  assert.deepEqual(c.limitedBody({ con: true, lost: { str: 3, dex: 2 }, limbs: 2, still: true, frail: true }, 4), { ce: 4 + 2 + 10 + 8 + 12, rows: 6, down: 5 });
  assert.equal(c.wombChanges("shell", true, { level: 15 })[1].value, "10 + @prof + 2 * @abilities.con.mod");
  assert.deepEqual(c.wombChanges("body", false, { n: 3 }).map((x) => x.value), ["-3"]);
  assert.deepEqual(c.toolGrades(9).map((x) => [x.grade, x.hours, x.days]), [["4", 72, 9], ["3", 216, 27], ["2", 648, 81]]);
  assert.deepEqual([1, 6, 8, 11, 18, 20].map(c.stationReach), ["hour", "day", "week", "month", "year", "any"]);
});

test("Every feat that the manual lets you take again is offered again", () => {
  const again = /(can be taken|You can (select|choose|take) this (feat|attribute)) (more than once|multiple times)|this feat can be repeated/i;
  const wrong = docsOf("feats").filter((d) => again.test(d.system.description.value) !== !!d.flags.jjk5e.repeat || !!d.flags.jjk5e.repeat !== (d.system.prerequisites?.repeatable === true)).map((d) => d.name);
  assert.deepEqual(wrong, []);
});

test("Immense Cursed Energy and the feats of +1 never go over 20, and count once", { skip }, () => {
  const out = go(`const [a] = kit(null, [], { level: 12 }), s = () => { a.prepare?.(); return [a.system.abilities.wis.value, a.system.abilities.con.value]; }, res = {};
    await a.update({ "system.abilities.wis.value": 19, "system.abilities.cha.value": 10, "system.abilities.con.value": 20 }); await add(a, "Immense Cursed Energy", "Durable"); res.top = s();
    await a.update({ "system.abilities.wis.value": 20, "system.abilities.con.value": 16 }); await calm(10); res.later = s();
    await a.items.find(i => i.name === "Immense Cursed Energy").delete(); await a.update({ "system.abilities.wis.value": 18 }); await calm(); const old = feat("Immense Cursed Energy"); old.system.advancement = { x: { _id: "x", type: "AbilityScoreImprovement", value: { assignments: { wis: 1 } } } }; await add(a, old); res.written = s(); return res;`);
  assert.deepEqual(out, { top: [20, 20], later: [20, 17], written: [18, 17] });
});

test("A feat is taken once, the Profane Points grow with each copy, and the GM is told but can give it", { skip }, () => {
  const player = go(`const [a] = kit(null, [], { level: 12 }), res = {}; await w.game.settings.set("jjk5e", "strictPrereqs", true).catch(() => {});
    await a.update({ "system.traits.size": "med" }); await a.setFlag("jjk5e", "cursedPhysiology", true); await a.createEmbeddedDocuments("Item", [{ name: "Cursed Spirit (Vengeful)", type: "race", system: {} }]); await calm();
    const count = (n) => a.items.filter(i => i.name === n).length;
    await add(a, "Tough"); await add(a, "Tough"); res.once = count("Tough"); res.why = warns.some(x => /already has this feat|ya tiene/.test(x));
    for (let i = 0; i < 3; i++) await add(a, "Size Increase (4 PP)"); res.sizes = count("Size Increase (4 PP)"); res.size = a.system.traits.size; return res;`, true, true);
  assert.deepEqual(player, { once: 1, why: true, sizes: 2, size: "huge" }, "4 + 6 = 10 of 12 points: the third would cost 8");
  const gm = go(`const [a] = kit(null, [], { level: 1 }); await add(a, "Bottomless Cursed Energy"); return [a.items.some(i => i.name === "Bottomless Cursed Energy"), warns.some(x => /Bottomless/.test(x) && /as the GM|como DJ/.test(x))];`);
  assert.deepEqual(gm, [true, true]);
});

test("Reverse Cursed Energy Generation: ineligible feats, and everything it gave leaves with it", { skip }, () => {
  const out = go(`const [a] = kit("Limitless", [], { level: 12 }), list = () => a.items.map(i => i.name).filter(n => n !== "Reversal Red" || a.items.some(i => i.flags.jjk5e?.fromFeat)).sort(), before = list(), res = {};
    const [pact] = await add(a, "Heavenly Pact: Reverse Cursed Energy Generation"); await calm(20); res.gave = ["Reverse Cursed Technique", "Cursed Technique Reversal", "Reverse Cursed Technique Output"].every(n => list().includes(n));
    res.after = null; await pact.delete(); await calm(20); res.same = list().filter(n => !before.includes(n)).concat(before.filter(n => !list().includes(n)));
    const [again] = await add(a, "Heavenly Pact: Reverse Cursed Energy Generation"); await calm(20); await a.setFlag("jjk5e", "rctUnlocked", true); await again.delete(); await calm(20); res.kept = list().includes("Reverse Cursed Technique"); return res;`);
  assert.deepEqual(out, { gave: true, after: null, same: [], kept: true });
});

test("What a feat put on its owner leaves with it", { skip }, () => {
  const out = go(`const [a] = kit("Limitless", [], { level: 12 }), [d] = await add(a, "Defensive Duelist"); await use([...d.system.activities.values()][0]); const on = names(a).some(n => /Defensive Duelist/.test(n)); await d.delete(); await calm(8); return [on, names(a).some(n => /Defensive Duelist/.test(n))];`);
  assert.deepEqual(out, [true, false]);
});

test("The understandings of a cursed spirit give a feat of their kind, and Greater Affinity replaces the old one", { skip }, () => {
  const out = go(`const [a] = kit(null, [], { level: 12 }), res = {}, simple = new Set(["Alert", "Mobile", "Tough"]);
    w.foundryExtra.autoDialogs({ pick: (form) => { const s = form.querySelector('select[name="pick"]'); if (s) s.value = [...s.options].find(o => simple.has(o.textContent.replace(/ [—(].*/, "").trim()))?.value ?? ""; } });
    const [u] = await add(a, "General Understanding (5 PP)"); await calm(20); const got = a.items.find(i => i.flags.jjk5e?.fromFeat === u.id); res.got = simple.has(got?.name);
    await use([...u.system.activities.values()][0]); res.once = a.items.filter(i => i.flags.jjk5e?.fromFeat === u.id).length; await u.delete(); await calm(12); res.gone = !a.items.some(i => simple.has(i.name));
    const affinity = structuredClone(docs("races").find(d => d.name === "Cursed Energy Affinity")); await a.createEmbeddedDocuments("Item", [affinity]); const [g] = await add(a, "Greater Affinity (8 PP)"); await calm(12); const c = ce(a);
    await use(act(a, "Cursed Energy Affinity", "")); res.replaced = [a.items.some(i => i.name === "Increased Affinity"), c - ce(a)]; await g.delete(); await calm(12); await use(act(a, "Cursed Energy Affinity", "")); res.back = [a.items.some(i => i.name === "Increased Affinity"), c - ce(a) > 0]; return res;`);
  assert.deepEqual(out, { got: true, once: 1, gone: true, replaced: [true, 0], back: [false, true] });
});

test("Limited Cursed Energy: points, hit points, CE maximum and what can no longer be used", { skip }, () => {
  const out = go(`const [a] = kit("Limitless", [], { level: 5 }), pool = () => Number(a.items.find(i => i.flags.jjk5e?.cePool).system.uses.max), res = {}, was = [a.system.abilities.str.value, pool()], hpWas = a.system.attributes.hp.max;
    await a.createEmbeddedDocuments("Item", [structuredClone(docs("class-features").find(d => d.name === "Cursed Strike"))]);
    fill({ limit: ["mod", "slow", "basic"], less: 3, "asi-str": 5, "asi-con": 3 }); const [pact] = await add(a, "Heavenly Pact: Limited Cursed Energy"); await calm(12); a.prepare?.();
    const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); res.str = a.system.abilities.str.value - was[0]; res.ce = was[1] - pool() - mod; const c = ce(a); await use(act(a, "Cursed Strike", "Cursed Strike")); res.basic = c - ce(a);
    fill({ limit: ["none"], "asi-str": 14 }); await use(act(a, pact.name, "Choose")); await calm(12); const c2 = ce(a); await use(act(a, "Lapse Blue", "")); res.none = c2 - ce(a); res.one = [...pact.effects].length; await pact.delete(); await calm(12); await api.applyScaling(a); a.prepare?.(); res.back = [a.system.abilities.str.value - was[0], pool() - was[1]]; return res;`);
  assert.deepEqual(out, { str: 5, ce: 3, basic: 0, none: 0, one: 1, back: [0, 0] });
});

test("Limited Physical Potential and the Evolutionary Constraints", { skip }, () => {
  const out = go(`const [a] = kit("Limitless", [], { level: 11 }), pool = () => Number(a.items.find(i => i.flags.jjk5e?.cePool).system.uses.max), was = pool(), dc = a.system.attributes.spell?.dc, str = a.system.abilities.str.value, res = {}; await a.update({ "system.traits.size": "med" });
    fill({ limit: ["still", "frail"], limbs: 1, "lost-str": 4, "lost-dex": 0, "lost-con": 0 }); const [pact] = await add(a, "Heavenly Pact: Limited Physical Potential"); await calm(12); a.prepare?.();
    res.body = [pool() - was, a.system.abilities.str.value - str, Number(a.system.attributes.movement.walk), [...a.system.traits.dv.value].includes("fire"), [...a.system.traits.dv.value].includes("psychic")]; await pact.delete(); await calm(12);
    fill({ shell: 2, body: 1, affinity: 2, asi: 0, ce: 2, slow: 0, sedentary: 2, small: 2, hp: 2, feet: 1 }); const [womb] = await add(a, "Evolutionary Constraint"); await calm(12); a.prepare?.();
    const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); res.womb = [pool() - was - mod, a.system.traits.size, Number(a.system.attributes.movement.fly), a.items.some(i => i.name === "Increased Affinity"), womb.getFlag("jjk5e", "chosen").rows.body];
    await womb.delete(); await calm(12); await api.applyScaling(a); a.prepare?.(); res.back = [pool() - was, a.system.traits.size, a.items.some(i => i.name === "Increased Affinity")]; return res;`);
  assert.deepEqual(out, { body: [27, -4, 0, true, false], womb: [0, "lg", 20, true, 1], back: [0, "med", false] });
});

test("Linguist, Alert, Actor, Tool Maker, Retrograde Station and Closed Circuit", { skip }, () => {
  const out = go(`const [a, e] = kit("Retrograde", [], { level: 8 }), res = {}; w.context.CONFIG.DND5E.languages ??= { standard: { label: "S", selectable: false, children: { common: "Common", elvish: "Elvish", giant: "Giant", orc: "Orc" } } };
    const keys = []; (function walk(o) { for (const [k, x] of Object.entries(o)) { if (x?.children) walk(x.children); if (x?.selectable !== false) keys.push(k); } })(w.context.CONFIG.DND5E.languages); const three = keys.filter(k => !a.system.traits?.languages?.value?.has?.(k)).slice(0, 3);
    fill({ "lang-0": three[0], "lang-1": three[1], "lang-2": three[2] }); const [l] = await add(a, "Linguist"); await calm(12); res.languages = [...l.effects].flatMap(x => (x.system?.changes ?? x.changes)).filter(x => /languages/.test(x.key)).map(x => x.value).join() === three.join();
    await use(act(a, "Linguist", "Write")); res.cipher = text(1)[0].includes("DC " + (a.system.abilities.int.value + a.system.attributes.prof));
    await add(a, "Alert"); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Surprised", statuses: ["surprised"] }]); await calm(); res.surprise = names(a).includes("Surprised"); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Out", statuses: ["unconscious"] }]); await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Surprised", statuses: ["surprised"] }]); await calm(); res.asleep = names(a).includes("Surprised"); await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id));
    await add(a, "Tool Maker", "Retrograde Station", "Actor"); await use(act(a, "Tool Maker", "Grades")); res.tools = /216/.test(text(1)[0]) && !/648/.test(text(1)[0]);
    const c = ce(a); await use(act(a, "Retrograde Station", "Repair")); res.station = [c - ce(a), text(3).some(x => /7 days/.test(x))];
    dice(15, 5); await use(act(a, "Actor", "Mimic")); await calm(10); res.fools = text(2).some(x => /believes it/.test(x)); await use(act(a, "Actor", "Pass")); await calm(); res.disguise = names(a).includes("Passing as someone else"); return res;`);
  assert.deepEqual(out, { languages: true, cipher: true, surprise: false, asleep: true, tools: true, station: [2, true], fools: true, disguise: true });
});

for (const midi of [true, false]) test(`The simpler techniques of Creeps and Curses use the same engines (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const [a, e] = kit(null, [], { level: 6 }), res = {}, kinds = () => [...a.effects].map(x => x.flags.jjk5e?.kind).filter(Boolean);
    await add(a, "Simple Domain (Minor Cursed Technique)", "Falling Blossom Emotion (Major Cursed Technique)", "Infinity (Minor Innate Technique)", "Voracity (Minor Innate Technique)", "Stone Cutting Style");
    let c = ce(a); await use(act(a, "Simple Domain (Minor Cursed Technique)", "Action")); await calm(8); res.simple = [c - ce(a), kinds().includes("simpleDomainBarrier")];
    c = ce(a); await use(act(a, "Falling Blossom Emotion (Major Cursed Technique)", "Action (5")); await calm(8); res.fbe = [c - ce(a), kinds().includes("fallingBlossomDefense")];
    await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].map(x => x.id)); c = ce(a); await use(act(a, "Infinity (Minor Innate Technique)", "Activate")); await calm(); res.infinity = [c - ce(a), names(a).includes("Infinity")];
    const blow = await arm(e), h = hp(a); w.foundryExtra.target(a); dice(18, 4, 8); await use(blow); await calm(10); res.stopped = hp(a) === h; dice(18, 3, 8); await use(blow); await calm(10); res.passed = hp(a) < h;
    await e.update({ "system.attributes.hp.value": 0 }); w.foundryExtra.target(e); const had = a.effects.size; c = ce(a); await use(act(a, "Voracity (Minor Innate Technique)", "Devour")); await calm(12); res.devour = [c - ce(a), a.effects.size > had]; return res;`, midi);
  assert.deepEqual(out.simple, [4, true]);
  assert.deepEqual(out.fbe, [5, true]);
  assert.deepEqual(out.infinity, [1, true]);
  assert.deepEqual(out.devour, [3, true]);
  if (midi) assert.deepEqual([out.stopped, out.passed], [true, true], "a 4 stops it and a 3 does not, even at level 6");
});

test("Pure rules: shared and added dice, condensed spirits, higher dice and extra reactions", async () => {
  const s = await import("../scripts/jjk5e-feat-steps.mjs"), { raisedDie } = await import("../scripts/jjk5e-quicken.mjs"), l = await import("../scripts/jjk5e-limit-rules.mjs");
  assert.deepEqual([s.shareDice(7, 3), s.shareDice(4, 9), s.shareDice(5, 1)], [[3, 2, 2], [1, 1, 1, 1], [5]]);
  assert.deepEqual([s.grownDice("2d10", 4), s.grownDice("(2 + floor(min(@details.level, 6) / 6) + @prof)d10", 2), s.grownDice("5", 2)], ["(2 + 4)d10", "((2 + floor(min(@details.level, 6) / 6) + @prof) + 2)d10", "5"]);
  assert.deepEqual([s.condensedDice([3, 5]), s.condensedDice([0.25, 0.5]), s.condensedDice([0.5, 1.5])], [8, 1, 2]);
  assert.deepEqual([raisedDie("1d4+@mod", 1), raisedDie("1d6", 1), raisedDie("2d8", 2), raisedDie("1d10", 3)], ["1d8+@mod", "1d8", "2d12", "1d12"]);
  const has = (...names) => (n) => names.includes(n), mark = l.extraReactionRule("No9KmbGtcneLQgGi", {}, has("Effective Marking", "Comet Reactions"));
  assert.deepEqual([mark.feature, l.extraReactionsOf(mark, null, 4), l.extraReactionRule("x", {}, has("Effective Marking")), l.extraReactionRule("x", {}, has("Comet Reactions")).pays], ["Effective Marking", 4, null, 1]);
});

for (const midi of [true, false]) test(`Pachinko Manifest, Beginner's Luck and Blessing of Fortune (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const [a, e] = kit("Pachinko Fever", [], { level: 6 }), res = {}, d = "Domain Expansion: Idle Death Gamble", mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod);
    let c = ce(a); res.before = [!!await use(act(a, d, "Attack: Green")), c - ce(a)]; await add(a, "Pachinko Manifest");
    c = ce(a); let h = hp(e); dice(18, 3); await use(act(a, d, "Attack: Green")); await calm(10); res.green = c - ce(a); if (${midi}) res.damage = h - hp(e) - 3 - mod;
    c = ce(a); await use(act(a, d, "Attack: Red")); await calm(8); res.red = c - ce(a); res.expectation = Number(a.getFlag("jjk5e", "techTrackers")?.expectation?.value) || 0;
    await a.createEmbeddedDocuments("Item", [structuredClone(docs("techniques").find(x => x.name === "Little Miracles"))]); await calm(); const max = () => a.toObject().items.find(i => i.name === "Little Miracles").system.uses.max; const [l] = await add(a, "Beginner’s Luck"); res.more = max(); await l.delete(); await calm(12); res.back = max();
    await add(a, "Blessing of Fortune"); await a.items.find(i => i.name === "Little Miracles").update({ "system.uses.max": "6", "system.uses.spent": 0, "system.uses.value": 6 }); await e.update({ "system.attributes.hp.value": 0, "system.attributes.death": { success: 1, failure: 0 } }); c = ce(a); await use(act(a, "Blessing of Fortune", "Turn")); res.alive = [c - ce(a), hp(e)];
    await e.update({ "system.attributes.death.failure": 2 }); await use(act(a, "Blessing of Fortune", "Turn")); await calm(10); res.saved = [c - ce(a), hp(e), e.system.attributes.death.failure, a.items.find(i => i.name === "Little Miracles").system.uses.spent]; return res;`, midi);
  assert.deepEqual(out.before, [false, 0], "without the feat they need the domain");
  assert.deepEqual([out.green, out.red, out.expectation], [0, 2, 0]);
  if (midi) assert.equal(out.damage, 0);
  assert.deepEqual([out.more, out.back], ["6 + max(@abilities.wis.mod, @abilities.cha.mod)", "6"]);
  assert.deepEqual([out.alive, out.saved], [[0, 0], [1, 1, 0, 1]]);
});

test("Musical Climax adds dice and pierces resistance; Disassembly shares the dice and pays once", { skip }, () => {
  const out = go(`const [a, e] = kit("Rockstar", [], { level: 6 }), res = {}, rolls = []; w.Hooks.on("dnd5e.preRollDamageV2", (c) => { rolls.push([...c.rolls[0].parts]); }); await add(a, "Musical Climax"); const up = act(a, "Musical Climax", "Build"), blast = act(a, "Sound Amplification", "Sound Blast (1");
    await use(up); await use(up); res.built = [...a.effects].find(x => x.flags.jjk5e?.climax !== undefined)?.flags.jjk5e.climax; await e.update({ "system.traits.dr.value": ["thunder"] }); const h = hp(e); dice(18, ...Array(20).fill(5)); await use(blast); await calm(10); res.lost = h - hp(e); res.part = rolls.at(-1)?.[0]; res.over = [...a.effects].some(x => x.flags.jjk5e?.climax !== undefined); return res;`);
  assert.equal(out.built, 2);
  assert.match(out.part, /^\(.* \+ 4\)d10$/);
  assert.ok(out.lost >= 35, `7 dice of 5, whole: ${out.lost}`);
  assert.equal(out.over, false);
  const cut = go(`const [a, e] = kit("Shrine", [], { level: 6 }), rolls = []; w.Hooks.on("dnd5e.preRollDamageV2", (c) => { rolls.push(c.rolls[0].parts[0]); }); await add(a, "Disassembly"); fill({ cuts: 3 }); const c = ce(a), h = hp(e); dice(...Array(40).fill(15)); await use(act(a, "Dismantle", "Dismantle"), { scaling: 3 }); await calm(30); return [c - ce(a), rolls, a.getFlag("jjk5e", "freeSlash") ?? null];`);
  assert.deepEqual(cut, [4, ["2d12", "2d12", "1d12"], null], "2 dice at level 6 and 3 more");
});

test("Hands of Madness and Minimum: Uzumaki", { skip }, () => {
  const out = go(`const [a, e] = kit("Faceless God", [], { level: 11 }), res = {}, feat1 = "Hands of Madness", corrupted = () => e.getFlag("jjk5e", "mentalCorruption")?.total ?? 0; await add(a, feat1);
    res.none = !!await use(act(a, feat1, "Right Hand: un")); fill({ hand: "right" }); await use(act(a, feat1, "Summon one")); await calm(8); const c = await w.startCombat(a, e); dice(18, 5, 18, 5); await use(act(a, feat1, "Right Hand: un")); await calm(12); res.first = corrupted(); await use(act(a, feat1, "Right Hand: un")); await calm(12); res.second = corrupted(); res.left = !!await use(act(a, feat1, "Left Hand: un"));
    await c.next(); await c.next(); await calm(8); dice(18, 5); await use(act(a, feat1, "Right Hand: un")); await calm(12); res.next = corrupted(); return res;`);
  assert.deepEqual(out, { none: false, first: 5, second: 5, left: false, next: 10 }, "once per turn, and only the hand that is worn");
  const orb = go(`const [a, e] = kit("Cursed Spirit Manipulation", [], { level: 11 }), res = {}, name = "Minimum: Uzumaki"; await add(a, name); res.empty = !!await use(act(a, name, "Release as an action"));
    for (const [n, cr] of [["Fly", 3], ["Worm", 4], ["Other", 1]]) w.addActor({ name: n, type: "npc", system: { details: { cr }, attributes: { hp: { value: 20, max: 20 }, prof: 2 } }, flags: { jjk5e: { cursedSpirit: { caster: a.uuid } } } });
    w.foundryExtra.autoDialogs({ pick: (form) => { const boxes = [...form.querySelectorAll('[name="spirit"]')]; boxes.forEach((b, i) => { b.checked = i < 2; }); } }); await use(act(a, name, "Condense")); await calm(20); res.dice = a.items.find(i => i.name === name).getFlag("jjk5e", "condensed")?.dice; res.gone = [...w.game.actors].filter(x => x.flags?.jjk5e?.cursedSpirit).length;
    await e.update({ "system.traits.di.value": ["necrotic"] }); const parts = []; w.Hooks.on("dnd5e.preRollDamageV2", (x) => { parts.push(x.rolls[0].parts[0]); }); const h = hp(e); dice(18, 2, ...Array(12).fill(6)); await use(act(a, name, "Release as an action")); await calm(12); res.part = parts.at(-1); res.half = h - hp(e); res.spent = a.items.find(i => i.name === name).getFlag("jjk5e", "condensed") ?? null; return res;`);
  assert.deepEqual([orb.empty, orb.dice, orb.gone, orb.part, orb.spent], [false, 7, 1, "7d12", null]);
  assert.ok(orb.half > 0 && orb.half < 42, `immunity counts as resistance: ${orb.half}`);
});

test("Combat IQ gives the reaction back once a round, Comet Reactions pays for another, and Iceshape adds cold once a turn", { skip }, () => {
  const out = go(`const [a, e] = kit("Love Rendezvous", [], { level: 6 }), res = {}, mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod); await add(a, "Defensive Duelist", "Comet Reactions", "Combat IQ");
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Overclocked", flags: { jjk5e: { technique: "x" } } }]); const c = await w.startCombat(e, a), iq = act(a, "Combat IQ", "One more"), mark = act(a, "Effective Marking", "Mark"); let ce0 = ce(a);
    res.have = !!await use(iq); await use(mark); res.marks = Object.values(a.getFlag("jjk5e", "extraReactions")?.used ?? {}); res.free = ce0 - ce(a); return res;`);
  assert.deepEqual(out, { have: false, marks: [1], free: 0 });
  const ice = go(`const [a, e] = kit("Ice Formation", [], { level: 3 }), rolls = []; await add(a, "Iceshape"); const blow = await arm(a); w.Hooks.on("dnd5e.preRollDamageV2", (c) => { rolls.push(c.rolls.length); }); await use(blow); await use(act(a, "Iceshape", "Ice weapon")); await calm(12); const cold = [...[...a.items].find(i => i.flags?.jjk5e?.conjured).system.activities.values()].find(x => x.type === "attack"), c = await w.startCombat(a, e); dice(...Array(12).fill(18)); await use(blow); await use(cold); await use(cold); await c.next(); await c.next(); await use(cold); return rolls;`);
  assert.deepEqual(ice, [1, 1, 2, 1, 2], "3.68: «an attack made with that weapon», not with another one");
});

test("An old character keeps its choices and its points when the automations are updated", { skip }, () => {
  const out = go(`const [a] = kit("Limitless", [], { level: 6 }), res = {}, wis = a.system.abilities.wis.value; const old = feat("Immense Cursed Energy"); old.system.advancement = { x: { _id: "x", type: "AbilityScoreImprovement", value: { assignments: { wis: 1 } } } }; old.flags.jjk5e.rev = "old"; old.effects = [];
    const pact = feat("Heavenly Pact: Limited Cursed Energy"); fill({ limit: ["mod"], "asi-str": 2 }); const src = (n) => ({ _stats: { compendiumSource: "Compendium.jjk5e.jjk5e-feats.Item." + docs("feats").find(d => d.name === n)._id } });
    await add(a, { ...old, ...src("Immense Cursed Energy") }, { ...pact, ...src(pact.name) }); const item = a.items.find(i => i.name === pact.name), str = a.system.abilities.str.value; await item.update({ "flags.jjk5e.rev": "old" });
    res.first = await api.updateAutomation(a, { prompt: false }); await calm(12); await api.applyScaling(a); a.prepare?.(); res.str = a.system.abilities.str.value - str; res.wis = a.system.abilities.wis.value - wis; res.chosen = item.getFlag("jjk5e", "chosen")?.limits; res.effects = [...item.effects].length; res.second = await api.updateAutomation(a, { prompt: false }); return res;`);
  assert.deepEqual(out, { first: 2, str: 0, wis: 0, chosen: ["mod"], effects: 1, second: 0 });
});

test("Simple Domain takes the damage of an ordinary Midi-QOL attack first", { skip }, () => {
  const out = go(`const [a, e] = kit("Limitless", [], { level: 6 }); await add(a, "Simple Domain"); const blow = await arm(e), left = () => [...a.effects].find(x => x.flags.jjk5e?.kind === "simpleDomainBarrier")?.flags.jjk5e.hp; await use(act(a, "Simple Domain", "Action")); await calm(); const full = left(), h = hp(a); w.foundryExtra.target(a); dice(19, 6); await use(blow); await calm(12); return [full - left(), h - hp(a)];`);
  assert.deepEqual(out, [6, 0]);
});
