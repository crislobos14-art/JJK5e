// 3.33: Dark and Light, Limitless and Ten Shadows, used in the emulator. Skipped without jsdom.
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


const NEED = `const ce = who => ceOf(who).value, hp = who => who.system.attributes.hp.value, answer = value => { const D = w.context.foundry.applications.api.DialogV2; D.prompt = async () => value; D.wait = async () => value; }, d6 = value => { const R = w.context.Roll; };`;

test("Warrior 8 with two attacks, Charisma 20 and Irradiated Light: the construct takes two attacks of one action", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Dark and Light", ["Immense Cursed Energy", "Genius", "Irradiated Light"], { level: 8, abilities: { cha: 20, wis: 10 }, flags: { jjk5e: { technique: "Dark and Light", ceAbility: "cha" } } });
    await a.createEmbeddedDocuments("Item", [{ name: "Extra Attack", type: "feat", flags: {}, system: {} }]); a.flags.jjk5e.extraAttacks = 1;
    const form = act(a, "Light Constructs", "Form a bar"), hit = act(a, "Light Constructs", "Light Construct strike"), beam = act(a, "Light Constructs", "Light Beam"), c = await w.startCombat(a, e), s = [ce(a)], turn = () => { const x = a.flags.jjk5e.turnState ?? {}; return [!!x.action, !!x.bonus, x.attacks ?? 0, x.actionsSpent ?? 0]; };
    await use(form); s.push(ce(a)); const formed = turn(), rolls = await formulas(() => use(hit)), first = turn(); await use(beam); s.push(ce(a)); const second = turn(); await use(act(a, "Irradiated Light", "After")); s.push(ce(a));
    return { s, formed, first, second, rolls, poisoned: names(e) };`);
  assert.deepEqual(out.formed, [false, true, 0, 0]); assert.deepEqual(out.first, [true, true, 1, 1]);
  assert.ok(out.second[2] === 2 && out.second[3] === 1 || out.second[2] === 1 && out.second[3] === 2, JSON.stringify(out.second));
  assert.equal(out.s[0] - out.s[1], 2); assert.equal(out.s[1] - out.s[2], 1); assert.equal(out.s[2] - out.s[3], 1); assert.match(JSON.stringify(out.rolls), /2d8/); assert.ok(out.poisoned.includes("Irradiated Light"));
});

test("Hyperspeed offers its teleport after a melee hit, and not before level 6", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async level => { const [a, e] = kit("Dark and Light", [], { level }), asked = []; const D = w.context.foundry.applications.api.DialogV2, tk = a.getActiveTokens?.()[0]?.document ?? [...w.foundryExtra.scene.tokens].find(x => x.actor === a);
      D.wait = async o => { asked.push(o.window?.title); return { dir: "w", feet: 10 }; }; const from = tk.x; const hit = act(a, "Light Constructs", "Light Construct strike"); hit.attack.bonus = "50"; await use(act(a, "Light Constructs", "Form a bar")); asked.length = 0; await use(hit); await w.settle(); return [asked.length, tk.x - from]; };
    return [await go(3), await go(6)];`);
  assert.deepEqual(out, [[0, 0], [1, -200]]);
});

test("Light Speed: a save for each thing passed through, 20 damage each, 10 with Light Speed Versatility", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async extra => { const [a, e] = kit("Dark and Light", extra, { level: 11, hp: 400, abilities: { con: 1 } }); a.system.abilities.con.save = { value: -50 }; answer(3); const before = hp(a); await use(act(a, "Maximum: Light Speed", "Action")); return before - hp(a); };
    return [await go([]), await go(["Light Speed Versatility"])];`);
  assert.deepEqual(out, [60, 30]);
});

test("Infinity rolls against attacks and saves, stops them at 4, 3 and 2, and lets Domain Amplification through", { skip }, () => {
  const out = run(SCENE + NEED + `const seen = [], go = async (level, faces, opts = {}) => { const [a, e] = kit("Limitless", [], { level }); const [foe] = kit("Eight Heads", [], { level: 11 }); w.foundryExtra.placeToken(foe, { x: 1100, y: 1000, disposition: -1 });
      await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Infinity", img: "x", duration: {} }]); if (opts.amplified) await foe.createEmbeddedDocuments("ActiveEffect", [{ name: "Domain Amplification", img: "x", flags: { jjk5e: { kind: "domainAmplification" } } }]);
      const [item] = await foe.createEmbeddedDocuments("Item", [{ name: "Blade", type: "weapon", system: { equipped: true, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { bonus: "90", ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]);
      const R = w.context.Roll, evaluate = R.prototype.evaluate; R.prototype.evaluate = async function (...x) { const r = await evaluate.apply(this, x); if (/^1d6$/.test(this.formula)) { seen.push(level); Object.defineProperty(this, "total", { value: faces, configurable: true }); } return r; };
      w.foundryExtra.target(a); const before = hp(a); try { await use([...item.system.activities.values()][0]); } finally { R.prototype.evaluate = evaluate; } return before - hp(a) > 0; };
    return { hit: [await go(1, 3), await go(1, 4), await go(6, 2), await go(6, 3), await go(11, 1), await go(11, 2), await go(11, 6, { amplified: true })], rolls: seen.length };`);
  assert.deepEqual(out.hit, [true, false, true, false, true, false, true]); assert.equal(out.rolls, 6);
});

test("Ritual of Ten Shadows: the module says who took part and the GM tames the shikigami, never alone", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async (helped, distance) => { const [a] = kit("Ten Shadows", [], { level: 3 }), friend = addCharacter(w, { items: [] }); w.foundryExtra.scene.tokens.clear(); friend.name = "Friend"; w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(friend, { x: 1000 + distance * 20, y: 1000, name: "Friend" });
      const nue = addTarget(w, { name: "Nue", hp: 20 }); w.foundryExtra.placeToken(nue, { x: 1100, y: 1000, disposition: -1, name: "Nue", flags: { jjk5e: { tenShadowsRitual: true, summon: { summonerUuid: a.uuid } } } }); await w.settle();
      const blade = async who => { const [i] = await who.createEmbeddedDocuments("Item", [{ name: "Blade", type: "weapon", system: { equipped: true, damage: { base: { number: 2, denomination: 8, types: ["slashing"] } }, activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { bonus: "90", ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]); return [...i.system.activities.values()][0]; };
      w.foundryExtra.target(nue); if (helped) await use(await blade(friend)); const mine = await blade(a); for (let i = 0; i < 4 && hp(nue) > 0; i++) await use(mine); await w.settle();
      const cards = [...w.game.messages].filter(m => m.flags?.jjk5e?.ritual && m.flags.jjk5e.ritual.actor === a.uuid); return [cards.length, /alone/.test(cards[0]?.content ?? ""), /Friend: hurt it/.test(cards[0]?.content ?? ""), a.flags.jjk5e.techTrackers?.shadows?.list?.Nue ?? "untamed"]; };
    return { alone: await go(false, 200), helped: await go(true, 200), near: await go(false, 20) };`);
  assert.deepEqual(out.alone, [1, true, false, "untamed"]); assert.deepEqual(out.helped.slice(0, 3), [1, false, true]); assert.deepEqual(out.near.slice(0, 2), [1, false]);
});
