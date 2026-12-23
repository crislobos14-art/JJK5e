// 3.30: uses per turn and round, extra reactions, counters, tool sizes, Shears, pins and the Lapse Blue sphere, used in the
// emulator. Skipped without jsdom.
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


test("Once per turn: the second use is refused before it costs, the next turn allows it and undoing the cost gives it back", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), jin = act(a, "Negative Jin", "Negative Jin"), c = await w.startCombat(a, e), ce = () => ceOf(a).value;
    const start = ce(); await use(jin); const one = ce(); await use(jin); const two = ce();
    await c.next(); await use(jin); const other = ce(); await c.next(); await use(jin); const three = ce();
    await w.game.settings.set("jjk5e", "useLimits", false); await use(jin); const off = ce();
    await w.game.settings.set("jjk5e", "useLimits", true); await c.next(); await use(jin); await w.game.modules.get("jjk5e").api.undoLastCE(a); await w.settle(); const undone = ce(); await use(jin); const redone = ce(); await use(jin); const blocked = ce(); await c.end();
    return { undone, redone, blocked, start, one, two, other, three, off };`);
  assert.equal(out.one, out.start - 2); assert.equal(out.two, out.one);
  assert.equal(out.other, out.two - 2); assert.equal(out.three, out.other - 2); assert.equal(out.off, out.three - 2);
  assert.equal(out.undone, out.off); assert.equal(out.redone, out.off - 2); assert.equal(out.blocked, out.redone);
});

test("Martial Prowess shares one use per round between its options; Evening Moon counts each creature", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Divergent Fist", [], { level: 6 }), item = "Martial Prowess", c = await w.startCombat(a, e), used = [];
    w.Hooks.on("dnd5e.postUseActivity", x => { used.push(x.name.slice(0, 12)); });
    await use(act(a, item, "Manji")); await use(act(a, item, "Weave")); await c.next(); await use(act(a, item, "Weave")); await c.next(); await use(act(a, item, "Weave")); await c.end();
    const prowess = used.splice(0);
    const [b, f] = kit("New Shadow Style", [], { level: 6 }), g = other(), draw = act(b, "Evening Moon Sword Drawing", "Interception");
    await b.createEmbeddedDocuments("ActiveEffect", [{ name: "Simple Domain" }]);
    const d = await w.startCombat(b, f, g); used.length = 0;
    w.foundryExtra.target(f); await use(draw); await use(draw); w.foundryExtra.target(g); await use(draw); await use(draw); await d.end();
    return { prowess, draws: used.length };`);
  assert.deepEqual(out.prowess, ["Manji Kick (", "Weave (Dodge"]); assert.equal(out.draws, 2);
});

for (const midi of [true, false]) test(`Boogie Down: two Boogie reactions leave the ordinary one free (${midi ? "Midi" : "dnd5e"})`, { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Boogie Woogie", ["Boogie Down"], { level: 6 }), re = act(a, "Boogie", "Reaction"), c = await w.startCombat(e, a); let n = 0; const types = [];
    w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === re.id) { n++; types.push(x.activation.type); } });
    for (let i = 0; i < 4; i++) await use(re); const round = n; await c.next(); await use(re); await c.end();
    return { round, n, types, stored: re.activation.type };`, midi);
  assert.equal(out.round, 3); assert.deepEqual(out.types.slice(0, 3), ["special", "special", "reaction"]); assert.equal(out.n, 4); assert.equal(out.stored, "reaction");
});

test("Crows and doves, the Nyoi Staff and the doses of poison keep their own count", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Black Bird Manipulation", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11, abilities: { wis: 18 } });
    const value = (who, id) => who.flags.jjk5e.techTrackers?.[id]?.value ?? null, at = () => [value(a, "crows"), value(a, "doves")], birds = [];
    await use(act(a, "Cursed Crows", "Imbue")); birds.push(at());
    await use(act(a, "White Bird Manipulation", "Turn crows"), { scaling: 1 }); birds.push(at());
    await use(act(a, "White Bird Manipulation", "Turn crows"), { scaling: 3 }); birds.push(at());
    await use(act(a, "White Bird Manipulation", "Sacrifice")); birds.push(at());
    await use(act(a, "Bird Strike", "Action")); birds.push(at());
    const staff = docs("equipment").find(d => d.name === "Nyoi Staff"), [b, f] = kit("Mythical Beast Amber", [staff], { level: 11 });
    const bolt = act(b, "Nyoi Staff", "Lightning bolt"); let none = 0; const id = w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === bolt.id) none++; }); await use(bolt); const empty = none;
    await use(act(b, "Nyoi Staff", "Positive")); await use(act(b, "Nyoi Staff", "Positive")); const charges = value(b, "staff"), rolled = await formulas(() => use(bolt)), left = value(b, "staff");
    const p = addCharacter(w, { level: 5, items: ["Poisoner"] }); w.foundryExtra.placeToken(p, { x: 1000, y: 1000 }); const item = p.items.find(i => i.name === "Poisoner"), doses = () => item.system.uses.value;
    const zero = doses(); await use(act(p, "Poisoner", "Make")); const full = doses(); await use(act(p, "Poisoner", "Bonus")); return { birds, empty, charges, rolled, left, zero, full, coat: doses() };`);
  assert.deepEqual(out.birds, [[4, null], [2, 2], [2, 2], [2, 1], [1, 1]]);
  assert.equal(out.empty, 0); assert.equal(out.charges, 2); assert.deepEqual(out.rolled[0][0], ["2d12", "lightning"]); assert.equal(out.left, 0);
  assert.equal(out.zero, 0); assert.equal(out.full, 3); assert.equal(out.coat, 2);
});

test("Tool guard asks for the size once; Faster Throws takes the action that is left; Black Seance reads the dead's hit points", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Tool Manipulation", [], { level: 11 }); let asked = 0;
    const tool = await a.createEmbeddedDocuments("Item", [{ name: "Axe", type: "weapon", system: { damage: { base: { number: 1, denomination: 6, types: ["slashing"] } }, activities: {} } }]);
    await use(act(a, "Guided Control", "Imbue"), { scaling: 1 });
    w.foundryExtra.autoDialogs({ pick: f => { const s = f.querySelector("select[name=size]"); if (s) { asked++; s.value = "lg"; } } });
    const heals = []; w.Hooks.on("dnd5e.preRollDamageV2", c => { if (c.subject.type === "heal") heals.push(c.rolls[0].parts.join(" + ")); });
    await use(act(a, "Combat Tool Improvement", "Tool guard (reaction)")); await use(act(a, "Combat Tool Improvement", "Tool guard: reduce"));
    const reduce = heals.splice(0), ac = changes(a, "Tool guard")["system.attributes.ac.bonus"];
    const [b, f] = kit("Explosive Flesh", [], { level: 6, hp: 400 }), hand = act(b, "Self-Destruction", "Throw Medium"), c = await w.startCombat(b, f), kinds = [];
    w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === hand.id) kinds.push(x.activation.type); });
    await use(hand); await use(hand); await c.end();
    const [s, dead] = kit("Seance", [], { level: 11 }); dead.system.attributes.hp.max = 77; w.foundryExtra.target(dead); await use(act(s, "Seance", "Seance (full")); await use(act(s, "Maximum: Black Seance", "Overload"));
    return { asked, ac, reduce, kinds, seance: heals, guard: a.flags.jjk5e.toolGuard };`);
  assert.equal(out.asked, 1); assert.deepEqual(out.guard, { ac: 5, formula: "3d8 + 2" }); assert.equal(out.ac, "+5"); assert.deepEqual(out.reduce, ["3d8 + 2"]);
  assert.deepEqual(out.kinds, ["action", "bonus"]); assert.equal(out.seance.at(-1), "77");
});

test("Shears of Three Fates: three failures kill, three successes free the target and make it immune", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Fate", ["Maximum: Shears of Three Fates"], { level: 18 }), snip = act(a, "Maximum: Shears of Three Fates", "Action"), third = other();
    const on = x => names(x).filter(n => /thread|Shears/.test(n)); const c = await w.startCombat(a, e, third);
    w.foundryExtra.target(e); await use(snip); w.foundryExtra.target(third); await use(snip); const cut = [on(e), on(third)];
    w.dice.push(5); await c.next(); w.dice.push(15); await c.next(); await c.next();
    const mid = [...e.effects].find(x => x.flags.jjk5e?.shears)?.flags.jjk5e.shearsCount, ex = e.system.attributes.exhaustion;
    w.dice.push(1); await c.next(); w.dice.push(12); await c.next(); await c.next(); await c.next(); w.dice.push(10); await c.next();
    w.foundryExtra.target(third); await use(snip); await c.end();
    return { cut, mid, ex, exhaustion: e.system.attributes.exhaustion, hp: e.system.attributes.hp.value, dead: e.statuses.has("dead"), free: on(third), alive: third.system.attributes.hp.value > 0 };`);
  assert.deepEqual(out.cut, [["Severed thread of fate"], ["Severed thread of fate"]]);
  assert.deepEqual(out.mid, { success: 0, failure: 1 }); assert.equal(out.ex, 1); assert.equal(out.exhaustion, 3); assert.equal(out.hp, 0); assert.equal(out.dead, true);
  assert.deepEqual(out.free, ["Immune to Shears of Three Fates"]); assert.equal(out.alive, true);
});

test("Durable, Sharpshooter, Gunner and the pin of Grappler", { skip }, () => {
  const out = run(SCENE + `const a = addCharacter(w, { level: 8, items: ["Durable", "Sharpshooter", "Gunner", docs("feats").find(d => d.name === "Grappler")], abilities: { con: 16 } }), e = addTarget(w, { name: "Enemy", hp: 90 }); scene(a, e);
    const die = { subject: a, rolls: [{ parts: ["max(0, 1d8 + @abilities.con.mod)"] }] }; w.Hooks.callAll("dnd5e.preRollHitDieV2", die);
    const pin = act(a, "Grappler", "Action"); await use(pin); const loose = names(e);
    await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Grappled", statuses: ["grappled"], origin: a.uuid }]);
    w.dice.push(1, 20); await use(pin); const lost = e.statuses.has("restrained"); w.dice.push(20, 1); await use(pin); const won = [a.statuses.has("restrained"), e.statuses.has("restrained")];
    await [...e.effects].find(x => x.name === "Grappled").delete(); await w.settle();
    const midi = a.flags["midi-qol"] ?? {};
    return { die: die.rolls[0].parts, con: a.system.abilities.con.mod, loose, lost, won, after: [a.statuses.has("restrained"), e.statuses.has("restrained")], midi: [midi.sharpShooter, midi.ignoreNearbyFoes] };`);
  assert.deepEqual(out.die, [`max(${2 * out.con}, max(0, 1d8 + @abilities.con.mod))`]); assert.deepEqual(out.loose, []);
  assert.equal(out.lost, false); assert.deepEqual(out.won, [true, true]); assert.deepEqual(out.after, [false, false]);
  assert.ok(out.midi.every(Boolean), JSON.stringify(out.midi));
});

test("Lifeblood heals with the next Rot technique; Evening Moon rolls the die of the weapon; the sphere moves with who is stuck", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Rot", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 11, hp: 200 }); e.system.attributes.hp.value = 100;
    await use(act(a, "Lifeblood", "Lifeblood: your next")); const armed = names(a).includes("Lifeblood"), healed = await formulas(() => use(act(a, "Rot Techniques", "Corrosive Wave"))), hp = e.system.attributes.hp.value;
    const again = await formulas(() => use(act(a, "Rot Techniques", "Corrosive Wave"))), armedAfter = names(a).includes("Lifeblood");
    const [b, f] = kit("New Shadow Style", [], { level: 6 });
    const [sword] = await b.createEmbeddedDocuments("Item", [{ name: "Greatsword", type: "weapon", system: { equipped: true, damage: { base: { number: 1, denomination: 10, types: ["piercing"] } }, activities: { emuAttack0000001: { _id: "emuAttack0000001", type: "attack", attack: { ability: "str", type: { value: "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } } } }]);
    await use([...sword.system.activities.values()][0]); const moon = await formulas(() => use(act(b, "Evening Moon Sword Drawing", "On hit: +1 weapon"), { scaling: 1 }));
    const [g, h] = kit("Limitless", [], { level: 11 }), blue = act(g, "Lapse Blue", "Lapse Blue: Maximum"), move = act(g, "Lapse Blue", "Maximum Output: move"), tk = h.getActiveTokens(false, true)[0];
    const [region] = await w.game.scenes.active.createEmbeddedDocuments("Region", [{ shapes: [{ type: "circle", x: 1250, y: 1050 }], flags: { dnd5e: { activity: blue.uuid } } }]);
    await g.createEmbeddedDocuments("ActiveEffect", [{ name: "Concentrating", statuses: ["concentrating"], origin: g.items.find(i => i.name === "Lapse Blue").uuid }]);
    await h.createEmbeddedDocuments("ActiveEffect", [{ name: "Grappled", statuses: ["grappled"], origin: g.items.find(i => i.name === "Lapse Blue").uuid }]);
    const from = [tk.x, tk.y]; w.context.foundry.applications.api.DialogV2.wait = async o => ({ dir: "se", feet: 30 }); await use(move);
    return { armed, armedAfter, healed, hp, again, moon, moved: [tk.x - from[0], tk.y - from[1]], shape: [region.shapes[0].x, region.shapes[0].y] };`);
  assert.equal(out.armed, true); assert.equal(out.armedAfter, false); assert.equal(out.healed[0][0][1], "healing"); assert.ok(out.hp > 100, String(out.hp)); assert.equal(out.again[0][0][1], "acid");
  assert.match(out.moon[0][0][0], /d10/); assert.equal(out.moon[0][0][1], "piercing");
  assert.deepEqual(out.moved, [600, 600]); assert.deepEqual(out.shape, [1850, 1650]);
});
