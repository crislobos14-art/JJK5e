// 3.45: one-roll effects, weapons behind techniques, Refined Domain and Heavenly Pacts, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { slashDice, wholeHours } from "../scripts/jjk5e-extras.mjs";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true, player = false) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi}${player ? ', user: "player", gmClient: true' : ""} });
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

const HELP = `const calm = async (n = 6) => { for (let i = 0; i < n; i++) await w.settle(); }, hp = x => x.system.attributes.hp.value, tokenOf = x => [...w.foundryExtra.scene.tokens].find(k => k.actor?.uuid === x.uuid);
  const at = async (x, px, py) => { await tokenOf(x).update({ x: px, y: py }); await calm(2); };
  const cards = key => [...w.game.messages].filter(m => m.flags?.jjk5e?.[key]);
  /** Draws a chat card and presses one of its buttons. */
  const press = async (message, selector) => { const box = w.context.document.createElement("div"); box.innerHTML = message.content; w.Hooks.callAll("renderChatMessageHTML", message, box); const b = box.querySelector(selector); b.click(); await calm(10); return b; };
  const expand = async a => { const item = a.items.find(i => i.flags?.jjk5e?.domainActivity); await use(item.system.activities.get(item.flags.jjk5e.domainActivity)); await calm(); return item; };
  const reaction = async (x, value, type = "slashing", item = "") => { const list = () => [...w.game.messages].filter(m => /data-jjk5e-dmgreact/.test(m.content ?? "")), had = list().length; await x.applyDamage([{ value, type }]); await calm(); const card = list().at(-1); if (list().length === had) return null; const before = hp(x); await press(card, "[data-jjk5e-dmgreact]" + (item ? '[data-item="' + x.items.find(i => i.name === item).id + '"]' : "")); return hp(x) - before; };\n`;

test("Pure rules: whole hours and the dice of a slash", () => {
  assert.deepEqual([wholeHours(0, 3600), wholeHours(1800, 1799), wholeHours(1800, 9000), wholeHours(NaN, -5)], [{ hours: 1, left: 0 }, { hours: 0, left: 3599 }, { hours: 3, left: 0 }, { hours: 0, left: 0 }]);
  assert.deepEqual([slashDice("2d6 + 1", 3), slashDice("1d10", 0), slashDice("4", 3)], ["3d6", "1d10", null]);
});

const SWORD = `const blade = (name, value, denomination, types, extra = {}) => ({ name, type: "weapon", system: { equipped: true, type: { value }, properties: [], damage: { base: { number: 1, denomination, types } }, activities: { swingswingswing1: { _id: "swingswingswing1", type: "attack", name: "Swing", activation: { type: "special" }, attack: { type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } }, ...extra } });
  const own = async x => { const [e] = await x.createEmbeddedDocuments("Item", [blade("Blade", "martialM", 8, ["slashing"])]); return e; };
  const rolled = async fn => { let seen = null; const id = w.Hooks.on("dnd5e.preRollDamageV2", c => { queueMicrotask(() => { seen ??= c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? null]); }); }); await fn(); await calm(2); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return seen; };
  const check = async (x, die = 10) => { w.dice.length = 0; w.dice.push(die, die); const [r] = await x.rollAbilityCheck({ ability: "str" }, { configure: false }, {}); await calm(); w.dice.length = 0; return r; };\n`;

test("Tides of Harmony and Calculate Scenario are spent with one roll", { skip }, () => {
  const out = run(HELP + SWORD + `const [a, e] = kit("Vairocana", ["Tides of Harmony", "Clockwork Amulet"], { level: 6 }); await use(act(a, "Tides of Harmony", "Advantage on one roll (limited")); await calm(); const one = (await check(a)).formula, two = (await check(a)).formula;
    const plain = (await check(e)).total; w.foundryExtra.target(e); await use(act(a, "Tides of Harmony", "Reaction")); await calm(); const bent = (await check(e)).formula, back = (await check(e)).total;
    await use(act(a, "Clockwork Amulet", "Take 10")); await own(a); w.dice.push(3); const [hit] = await act(a, "Blade", "Swing").rollAttack({}, { configure: false }, {}); return { one: /2d20kh/.test(one), two: /2d20/.test(two), bent, same: plain === back, ten: hit.d20.results[0].result };`);
  assert.deepEqual([out.one, out.two, out.same, out.ten], [true, false, true, 10]); assert.match(out.bent, /1d6/);
});

test("Cursed Energy Slash, Cursed Wave and X-Axis Shot read the weapon", { skip }, () => {
  const out = run(HELP + SWORD + `const [a] = kit("Regalia", ["Cursed Energy Slash"], { level: 6 }); const slash = act(a, "Cursed Energy Slash", "Slash: 15"); const none = !(await use(slash)); await own(a); const mod = Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod);
    await use(slash); const cut = await rolled(() => slash.rollDamage({}, { configure: false }, {})); const wave = act(a, "Cursed Wave", "Cursed Wave"), blow = await rolled(() => wave.rollDamage({}, { configure: false }, {}));
    const [b] = kit("Schrift X", [], { level: 6 }); await b.createEmbeddedDocuments("Item", [blade("Bow", "martialR", 6, ["piercing"])]); const shot = act(b, "X-Axis Shot", "X-Axis"), arrow = await rolled(() => shot.rollDamage({}, { configure: false }, {})); return { none, cut, blow, arrow, mod };`);
  assert.equal(out.none, true); assert.equal(out.cut[0][0], `${out.mod}d8`); assert.match(out.cut[1][0], /^1d8/); assert.equal(out.cut[1][1], "slashing");
  assert.equal(out.blow.length, 1); assert.equal(out.blow[0][1], "necrotic"); assert.equal(out.arrow.length, 2); assert.equal(out.arrow[1][1], "piercing");
});

test("Rock Squad and Exploding Fighting Spirit", { skip }, () => {
  const out = run(HELP + SWORD + `const [a, e] = kit("Missile Fist", ["Exploding Fighting Spirit"], { level: 6 }); await own(a); const mine = act(a, "Blade", "Swing"), total = async () => { w.foundryExtra.target(e); w.dice.length = 0; w.dice.push(10); const [r] = await mine.rollAttack({}, { configure: false }, {}); return r.total; };
    const base = await total(); const spirit = act(a, "Exploding Fighting Spirit", "On a Missile"); await use(spirit); await calm(); const once = await total(); await use(spirit); await calm(); const twice = await total();
    const [r, ally] = kit("Rockstar", ["Rock Squad"], { level: 11 }); await own(ally); await use(act(r, "Maximum: Epic Solo", "Epic Solo")); await calm(); w.foundryExtra.target(ally); await use(act(r, "Rock Squad", "Ally")); await calm(); const first = await rolled(() => act(ally, "Blade", "Swing").rollDamage({}, { configure: false }, {})); await calm(); const second = await rolled(() => act(ally, "Blade", "Swing").rollDamage({}, { configure: false }, {}));
    return { gain: [once - base, twice - base], first: first.at(-1), n: [first.length, second.length] };`);
  assert.deepEqual(out.gain, [1, 2]); assert.deepEqual(out.first, ["(4)d4", "thunder"]); assert.deepEqual(out.n, [2, 1]);
});

test("Refined Domain: faster actions, doubled limits and more dice, only with the domain open", { skip }, () => {
  // 3.63: the feat gives one of its six benefits, so each one is looked at on a character of its own.
  const one = (key) => run(HELP + SWORD + `const [a, e] = kit("Shrine", ["Refined Domain"], { level: 20 }); const feat = a.items.find(i => i.name === "Refined Domain"); await [...feat.effects].find(x => x.name.includes("${key}")).update({ disabled: false }); await calm(20);
    let seen; w.Hooks.on("dnd5e.preActivityConsumption", x => { seen = { type: x.activation.type, max: String(x.consumption.scaling?.max ?? "") }; }); const cleave = act(a, "Cleave", "Cleave (1"); await use(cleave); const shut = seen; const dom = await expand(a); await use(cleave); const open = seen;
    const pulse = act(a, dom.name, "Initiative 20: max Cleave"), dice = await rolled(() => pulse.rollDamage({}, { configure: false }, {})); return { shut, open, dice, left: [...a.items.get(feat.id).effects].map(x => x.name), mod: Math.max(a.system.abilities.wis.mod, a.system.abilities.cha.mod) };`);
  const fast = one("Lightning"), wide = one("Multiplication"), hard = one("Severe");
  assert.deepEqual([fast.left, wide.left, hard.left].map((x) => x.length), [1, 1, 1]);
  assert.equal(fast.shut.type, "action"); assert.equal(fast.open.type, "bonus"); assert.equal(fast.open.max, fast.shut.max);
  assert.equal(wide.open.type, "action"); assert.equal(wide.open.max, `2 * (${wide.shut.max})`);
  assert.deepEqual([fast.dice[0][0], hard.dice[0][0]], ["(@prof + 10)d10", `(@prof + 10 + ${hard.mod})d10`]);
});

test("Overgeneration and Healing Incompatibility", { skip }, () => {
  const out = run(HELP + SWORD + `const a = addCharacter(w, { ce: 100, level: 8, hp: 100, items: ["Heavenly Pact: Overgeneration"] }); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.openCanvas(); await w.api.spendCE(a, 20, "x"); await calm(); const low = ceOf(a).value; await w.Hooks.run("updateWorldTime", 5400); await calm(); const one = ceOf(a).value - low; await w.Hooks.run("updateWorldTime", 9000); await calm(); const more = ceOf(a).value - low;
    const [h, b] = kit("Regalia", ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)", "Heavenly Pact: Healing Incompatibility"], { level: 8, hp: 100 }); h.system.attributes.hp.value = 50; const natural = hp(h); await h.applyDamage([{ value: 10, type: "healing" }]); await calm(); const potion = hp(h) - natural;
    const heal = [...h.items].flatMap(i => [...(i.system.activities?.values?.() ?? [])]).find(x => x.type === "heal" && /Reverse/.test(x.item.name)); const before = hp(h); await h.applyDamage([{ value: 20, type: "healing" }], { originatingMessage: { getAssociatedActivity: () => heal, flags: {} } }); await calm(); return { one, more, potion, rct: hp(h) - before, name: heal?.item.name };`);
  assert.deepEqual([out.one, out.more, out.potion], [1, 2, 0]); assert.ok(out.rct < 0, JSON.stringify(out));
});

test("Festering Life Sword replaces the weapon and a long rest brings it back", { skip }, () => {
  const out = run(HELP + SWORD + `const [a] = kit("Disaster Vermin", ["Festering Life Sword"], { level: 11 }); const old = await own(a); await use(act(a, "Festering Life Sword", "Bonus")); await calm(10); const made = a.items.find(i => i.flags?.jjk5e?.transformedFrom), during = [!!made, a.items.get(old.id).system.equipped]; await w.Hooks.run("dnd5e.restCompleted", a, { longRest: true }, {}); await calm(); return { during, after: [a.items.some(i => i.flags?.jjk5e?.transformedFrom), a.items.get(old.id).system.equipped] };`);
  assert.deepEqual(out, { during: [true, false], after: [false, true] });
});

test("Opportunistic Blow spends nothing when the enemy passes; Hollow Purple needs preparation and throws to the end", { skip }, () => {
  const out = run(HELP + SWORD + `const [a, e] = kit("Divergent Fist", ["Opportunistic Blow"], { level: 6 }); await own(a); const blow = act(a, "Opportunistic Blow", "Reaction"); let used = 0; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === blow.id) used++; }); w.dice.push(20); await use(blow); await calm(10); const passed = used; w.dice.length = 0; w.dice.push(1); await use(blow); await calm(10); const failed = used; w.dice.length = 0;
    const [g, f] = kit("Limitless", ["Maximum: Hollow Purple", "Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11 }); const purple = act(g, "Maximum: Hollow Purple", "Action (10"); const early = !(await use(purple)); await use(act(g, "Maximum: Hollow Purple", "Action: prepare")); await calm(); w.foundryExtra.target(f); w.dice.push(1); await use(purple); await calm(12);
    return { passed, failed, early, x: tokenOf(f).x, ready: names(g).includes("Hollow Purple prepared"), tired: f.system.attributes.exhaustion };`);
  assert.deepEqual([out.passed, out.failed, out.early, out.ready, out.tired], [0, 1, true, false, 1]); assert.ok(out.x >= 2900, String(out.x));
});

test("Heat Extinguishment, Invert Causality and Cursed Shield", { skip }, () => {
  const out = run(HELP + SWORD + `const res = {}; const [a, e] = kit("Retrograde", [], { level: 11, hp: 200 }); const ce = ceOf(a).value; res.back = await reaction(a, 30, "fire", "Invert Causality"); res.paid = ce - ceOf(a).value; await own(a); e.system.attributes.ac.value = 60; w.foundryExtra.target(e); const was = hp(e); w.dice.push(5); await use(act(a, "Invert Causality", "Strike first")); await calm(10); res.hit = hp(e) < was; w.dice.length = 0;
    const [f] = kit("Disaster Flames", undefined, { level: 6, hp: 200 }); w.dice.push(6, 6, 6, 6, 6, 6); res.fire = await reaction(f, 60, "fire", "Heat Extinguishment"); w.dice.length = 0;
    const [c] = kit("Cursed Cannon", undefined, { level: 6 }); await w.api.spendCE(c, 30, "x"); await calm(); const low = ceOf(c).value; w.foundryExtra.autoDialogs({ pick: form => { const n = form.querySelector('[name="n"]'); if (n) n.value = "8"; } }); const shield = act(c, "Cursed Shield", "Reaction"); w.dice.push(20); await use(shield); await calm(10); res.gain = ceOf(c).value - low; w.dice.length = 0; w.dice.push(1); await use(shield); await calm(10); res.none = ceOf(c).value - low - res.gain; return res;`);
  assert.deepEqual(out, { back: 30, paid: 8, hit: true, fire: 36, gain: 8, none: 0 });
});

test("Banishment removes the summons of whoever fails; Pain Breaker ends a condition", { skip }, () => {
  const out = run(HELP + SWORD + `const [a, e] = kit("Auspicious Beast Summon", undefined, { level: 6 }); const pet = other("Pet"); await tokenOf(pet).update({ "flags.jjk5e.summonedBy": e.uuid }); w.foundryExtra.target(e); w.dice.push(1); await use(act(a, "Inauspicious Beast Banishment", "Banish summons (action")); await calm(12); const gone = !tokenOf(pet); w.dice.length = 0;
    const [p, sick] = kit("Pain Killer", [], { level: 6 }); await sick.createEmbeddedDocuments("ActiveEffect", [{ name: "Blind", statuses: ["blinded"] }, { name: "Poison", statuses: ["poisoned"] }]); w.foundryExtra.target(sick); await use(act(p, "Pain Killer", "Pain Killer")); await calm(12); return { gone, left: ["Blind", "Poison"].filter(n => names(sick).includes(n)).length };`);
  assert.deepEqual(out, { gone: true, left: 1 });
});

test("Luck of the Draw rolls its cost and its minutes; a Miracle makes the next attack hit; Sunshine; Break the Strong", { skip }, () => {
  const out = run(HELP + SWORD + `const res = {}; const [a, e] = kit("Miracle", [], { level: 20 }); const ce = ceOf(a).value; w.dice.push(15, 18, 3); await expand(a); await calm(10); w.dice.length = 0; res.cost = ce - ceOf(a).value; const st = a.flags.jjk5e.domainState; res.open = !!st?.open; const eff = [...a.effects].find(x => x.uuid === st?.openingId); res.time = seconds(eff?.duration);
    await own(a); e.system.attributes.ac.value = 60; const swing = async () => { w.foundryExtra.target(e); const was = hp(e); w.dice.push(5); await use(act(a, "Blade", "Swing")); await calm(10); w.dice.length = 0; return hp(e) < was; }; w.foundryExtra.target(a); await use(act(a, "Domain Expansion: Luck of the Draw", "Initiative 20")); await calm(); await use(act(a, "Domain Expansion: Luck of the Draw", "Spend a Miracle")); await calm(); res.sure = await swing(); res.next = await swing();
    const [s, f] = kit("Disaster Storms", undefined, { level: 6 }); await use(act(s, "Sunny Day", "Action")); await calm(); w.foundryExtra.target(f); const ray = act(s, "Sunshine", "Burning"); const near = await rolled(() => ray.rollDamage({}, { configure: false }, {})); await at(f, 3000, 1000); w.foundryExtra.target(f); const far = await rolled(() => ray.rollDamage({}, { configure: false }, {})); res.sun = near[0][0] !== far[0][0]; return res;`);
  assert.deepEqual(out, { cost: 33, open: true, time: 180, sure: true, next: false, sun: true });
});

test("Megaphone, Eye Drops, Destructive Release, Kirin, Centipede Festival and Levitation System", { skip }, () => {
  const out = run(HELP + SWORD + `const res = {}, api = w.game.modules.get("jjk5e").api.trackers; const [a] = kit("Cursed Speech", ["Megaphone"], { level: 8 }); await use(act(a, "Megaphone", "Action")); await calm(); const cone = () => [...a.effects].find(x => x.name.startsWith("Megaphone"))?.flags.jjk5e.megaphone; const hp0 = cone(), word = [...a.items.find(i => i.name === "Power of Words").system.activities.values()].find(x => api.isCursedWord(x)); await api.onCursedWordPaid(word, 3); await calm(); res.cone = [hp0 === 2 * Math.max(a.system.abilities.wis.value, a.system.abilities.cha.value), hp0 - cone()]; await api.onCursedWordPaid(word, 200); await calm(); res.dust = cone() === undefined; res.cords = a.flags.jjk5e.techTrackers?.vocal?.value ?? "whole";
    const [g] = kit("Paralyzing Gaze", ["Eye Drops"], { level: 8, hp: 90 }); let hurt = "10"; w.foundryExtra.autoDialogs({ pick: form => { const n = form.querySelector('[name="n"]'); if (n) n.value = hurt; } }); const drops = act(g, "Eye Drops", "Your eyes"), eyes = () => g.flags.jjk5e.techTrackers?.eyes?.value; await use(drops); await calm(10); res.eyes = eyes() % 5; hurt = "400"; w.dice.length = 0; w.dice.push(20); await use(drops); await calm(10); res.saved = eyes(); res.spent = g.items.find(i => i.name === "Eye Drops").system.uses.spent; w.dice.length = 0; w.dice.push(1); await use(drops); await calm(10); res.lost = eyes(); w.dice.length = 0;
    const [j, e] = kit("Fa Jin", ["Maximum: Destructive Release"], { level: 8 }); const blast = act(j, "Fist of Explosive Power", "Blunt"), dc = blast.save.dc.value; await use(act(j, "Maximum: Destructive Release", "Bonus Action")); await calm(); let seen = null; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === blast.id) seen = [x.damage.parts[0].number, x.save.dc.formula]; }); await use(blast); await calm(); res.blast = [seen[0], Number(seen[1]) - dc, names(j).includes("Destructive Release")];
    const [k] = kit("Auspicious Beast Summon", undefined, { level: 8 }); await use(act(k, "Auspicious Beast #3: Kirin", "Bonus Action")); await calm(); res.kirin = changes(k, "Kirin: ignores exhaustion");
    const [c, pal] = kit("Centipede Shroud", ["Centipede Festival"], { level: 11 }); await api_spend(c); const ce = ceOf(c).value; w.foundryExtra.target(pal); await use(act(c, "Centipede Festival", "Devour")); await calm(); res.ce = ceOf(c).value - ce;
    const [l, foe] = kit("Antigravity System", ["Levitation System"], { level: 8 }); w.foundryExtra.target(foe); await use(act(l, "Levitation System", "Before")); await calm(); res.lev = names(foe); return res;`.replace("await api_spend(c)", 'await w.api.spendCE(c, 10, "x"); await calm()'));
  assert.deepEqual(out, { cone: [true, 3], dust: true, cords: "whole", eyes: 0, saved: 1, spent: 1, lost: 0, blast: [3, 3, false], kirin: { "system.traits.ci.value": "exhaustion" }, ce: 1, lev: ["Levitation System: disadvantage on the next save"] });
});

test("Break the Strong compares the damage already rolled with the threshold", { skip }, () => {
  const out = run(HELP + SWORD + `const [a] = kit("Inverse", undefined, { level: 11 }); const [m] = [other("Mage")]; const strike = async (n, on) => { let seen = null; const id = w.Hooks.on("midi-qol.preTargetSave", (_t, _w, c) => { seen = [!!c.advantage, !!c.disadvantage]; });
      const [spell] = await m.createEmbeddedDocuments("Item", [{ name: "Blast " + n, type: "feat", system: { activities: { blastblastblast1: { _id: "blastblastblast1", type: "save", name: "Blast", activation: { type: "special" }, target: { affects: { type: "creature", count: "1" } }, save: { ability: ["dex"], dc: { calculation: "", formula: "15" } }, damage: { onSave: "half", parts: [{ custom: { enabled: true, formula: String(n) }, types: ["fire"] }] } } } } }]); w.foundryExtra.target(a); await use([...spell.system.activities.values()][0]); await calm(10); w.Hooks.off?.("midi-qol.preTargetSave", id); return seen; };
    const off = await strike(500); await use([...a.items.find(i => i.name === "Inversion").system.activities.values()][0]); await calm(); return { on: names(a).filter(n => /Inverse/.test(n)).length > 0, off, high: await strike(500), low: await strike(1) };`);
  assert.deepEqual(out, { on: true, off: [false, false], high: [true, false], low: [false, true] });
});
