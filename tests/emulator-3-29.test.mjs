// 3.29: pushes, pulls, rerolls and difficult terrain, used in the emulator. Skipped without jsdom.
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


test("Reversal Red launches 20 ft per 2 CE, stops at a wall and offers the crash to the GM", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Limitless", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 6 }), tk = e.getActiveTokens(false, true)[0], red = act(a, "Reversal Red", "Action (2+ CE)");
    const shoot = async (total, scaling) => { await tk.update({ x: 1100, y: 1000 }); w.foundryExtra.target(e); e.system.abilities.str.value = total; e.prepare(); await use(red, { scaling }); return tk.x; };
    const fail = await shoot(1, 1), success = await shoot(80, 1);
    tk.object.checkCollision = (to) => to.x > 1400; const wall = await shoot(1, 1);
    const card = w.chat.filter(m => m.flags?.jjk5e?.crash && Object.keys(m.flags.jjk5e.crash).length).at(-1);
    await w.game.settings.set("jjk5e", "forcedMovement", false); const off = await shoot(1, 1);
    return { fail, success, wall, off, crash: Object.values(card?.flags.jjk5e.crash ?? {})[0], button: /data-jjk5e-crash/.test(card?.content ?? "") };`);
  assert.equal(out.fail, 1900); assert.equal(out.success, 1500);
  assert.equal(out.wall, 1300); assert.deepEqual(out.crash, { formula: "3d6", prone: true }); assert.equal(out.button, true);
  assert.equal(out.off, 1100);
});

test("Lapse Blue drags to its centre; Water ball pushes on a hit", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Limitless", [], { level: 6 }), tk = e.getActiveTokens(false, true)[0], blue = act(a, "Lapse Blue", "Lapse Blue (1+ CE)");
    await tk.update({ x: 1500, y: 1000 });
    w.game.scenes.active.createEmbeddedDocuments("Region", [{ shapes: [{ type: "circle", x: 1250, y: 1050 }], flags: { dnd5e: { activity: blue.uuid } } }]);
    w.dice.push(1); await use(blue, { scaling: 2 }); const pulled = tk.x;
    const [b, f] = kit("Disaster Tides", [], { level: 11 }), tf = f.getActiveTokens(false, true)[0];
    w.dice.push(20); await use(act(b, "Flash Flood", "Water ball")); return { pulled, pushed: tf.x };`);
  assert.equal(out.pulled, 1200); assert.equal(out.pushed, 2700);
});

test("Reversion repeats the last roll with its bonus; Certain Defeat forbids it; Enhanced stops at the proficiency bonus", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Retrograde", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 6 });
    const again = () => w.chat.filter(m => m.rolls?.length && /repeats its/.test(m.content ?? "")), said = () => again().length;
    await a.rollSavingThrow({ ability: "dex", target: 15 }); await w.settle(); const kept = a.flags.jjk5e.lastRolls.save;
    const ce = ceOf(a).value; await use(act(a, "Reversion", "Reversion (1 CE)")); const one = said(), paid = ce - ceOf(a).value, rolled = again().at(-1)?.rolls[0].formula;
    await use(act(a, "Enhanced Reversion", "Reroll with advantage")); 
    for (let i = 0; i < 4; i++) await use(act(a, "Enhanced Reversion", "Reversion without"));
    const made = again().map(m => m.rolls[0].formula), many = said() - one;
    await a.createEmbeddedDocuments("ActiveEffect", [{ name: "Certain Defeat", flags: { jjk5e: { certainDefeat: true } } }]);
    const before = said(); await use(act(a, "Reversion", "Reversion (1 CE)"));
    return { kept: [kept.type, kept.dc], one, paid, rolled, many, prof: a.system.attributes.prof, formulas: made, blocked: said() - before };`);
  assert.equal(out.kept[0], "save");
  assert.equal(out.one, 1); assert.equal(out.paid, 1);
  assert.match(out.rolled, /\+ 3$/);
  assert.equal(out.many, out.prof);
  assert.match(out.formulas[1], /^2d20kh/); assert.doesNotMatch(out.formulas[2], /2d20kh/);
  assert.equal(out.blocked, 0);
});

test("Certain Victory rolls three dice; low damage dice repeat; Stillbirth Colony shuts the body down", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Disaster Vermin", ["Reverse Cursed Technique", "Cursed Technique Reversal"], { level: 6 });
    await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Certain Victory", flags: { jjk5e: { certainVictory: true } } }]);
    let options; const id = w.Hooks.on("dnd5e.preRollSavingThrowV2", c => { options = [c.disadvantage, c.rolls?.[0]?.options?.elvenAccuracy]; });
    await e.rollSavingThrow({ ability: "dex", target: 10, disadvantage: true, rolls: [{ options: {} }] }); w.Hooks.off?.("dnd5e.preRollSavingThrowV2", id);
    const seen = options; await e.createEmbeddedDocuments("ActiveEffect", [{ name: "Stillbirth Colony", flags: { jjk5e: { rejectHealing: true, rejectDC: 18 } } }]);
    e.system.attributes.hp.value = 10; w.dice.push(1); await e.applyDamage([{ value: 5, type: "healing" }]); await w.settle(); await w.settle();
    const down = [...e.effects].some(x => x.flags.jjk5e?.shutdown);
    const [b] = kit("Dark Claw", ["Cutting Edge"], { level: 6 }); const rolls = await formulas(() => act(b, "Claw", "Claw strike").rollDamage({}, { configure: false }, {}));
    return { options: seen, down, rolls };`);
  assert.deepEqual(out.options, [false, true]);
  assert.equal(out.down, true);
  assert.match(out.rolls[0][0][0], /r<=2/);
});

test("Every push, pull and difficult area points at an activity that exists", async () => {
  const { readFileSync } = await import("node:fs");
  let moves = 0, areas = 0;
  for (const pack of ["techniques", "feats", "class-features"]) for (const doc of JSON.parse(readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url))).documents) {
    const activities = doc.system.activities ?? {}, specs = doc.flags?.jjk5e?.forcedMove ?? {};
    for (const [id, spec] of Object.entries(specs)) {
      moves++;
      assert.ok(activities[id], `${doc.name}: ${id}`);
      assert.ok(spec.feet > 0 || spec.toEnd > 0, doc.name);
      // Since 3.48 a won contest and the rider of force ask for the push themselves.
      const asked = !!doc.flags.jjk5e.contest?.[id] || (doc.effects ?? []).some((e) => e.flags?.jjk5e?.rider?.pushes);
      assert.equal(activities[id].type, asked ? "utility" : spec.onHit ? "attack" : spec.onUse ? "utility" : "save", `${doc.name}: ${id}`);
      if (spec.stepsFrom) assert.ok(activities[spec.stepsFrom], doc.name);
    }
    for (const a of Object.values(activities)) for (const b of a.behaviors ?? []) { areas++; assert.equal(b.type, "difficultTerrain"); assert.ok(a.target?.template?.type, `${doc.name}: ${a.name}`); }
  }
  assert.ok(moves >= 25 && areas >= 10, `${moves} ${areas}`);
});
