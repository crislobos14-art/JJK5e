// 3.34: Blood Bags, Blood Production, shared uses and Technique Storage, used in the emulator. Skipped without jsdom.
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


const NEED = `const ce = who => ceOf(who).value, hp = who => who.system.attributes.hp.value, api = w.game.modules.get("jjk5e").api, prompts = value => { w.context.foundry.applications.api.DialogV2.prompt = async () => value; };`;

test("A long rest fills one dated bag for $100, the bag pays the blood cost and spoils after five days", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Blood Manipulation", [], { level: 6, hp: 60, abilities: { con: 14 } }); await a.update({ "system.currency.gp": 5 });
    const bags = () => Object.values(api.bloodBags.read(a)).map(b => b.hp), slice = act(a, "Blood Techniques", "Slicing"); await a.setFlag("jjk5e", "bloodKnownV6", ["LQwCsS5mLRIqnXs9", "pyzvctFBrnf7glUx", "F4wHJtXWhPY2U4aV", "PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq"]);
    prompts(3); await a.longRest({ dialog: false, chat: false }); await w.settle(); const filled = [bags(), hp(a), a.system.currency.gp, a.flags.jjk5e.techTrackers.bags.value];
    await a.setFlag("jjk5e", "payBloodBags", true); await use(slice); const paid = [bags(), hp(a)];
    await w.game.time.advance(5 * 86400); await w.settle(); const spoiled = [bags(), a.flags.jjk5e.techTrackers.bags.value]; await use(slice); return { filled, paid, spoiled, body: hp(a) };`);
  assert.deepEqual(out.filled, [[3], 147, 4, 3]); assert.deepEqual(out.paid, [[2], 147]); assert.deepEqual(out.spoiled, [[], 0]); assert.equal(out.body, 146);
});

test("Blood Production pays before the bags, also for Rot", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async (technique, item, name) => { const [a, e] = kit(technique, [docs("feats").find(d => d.name === "Blood Production" && d.flags.jjk5e.forTechniques.includes(technique))], { level: 11, hp: 60 }), p = [...a.items.find(i => i.name === "Blood Production").system.activities.values()][0];
      if (technique === "Blood Manipulation") await a.setFlag("jjk5e", "bloodKnownV6", ["LQwCsS5mLRIqnXs9", "pyzvctFBrnf7glUx", "F4wHJtXWhPY2U4aV", "PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq", "r1ByqvEfwSQ6F5Cy", "fGNq4PZAPtSUfT4N"]);
      await a.setFlag("jjk5e", "techTrackers", { bags: { value: 4 } }); await use(p); await use(act(a, item, name)); return [hp(a), Object.values(api.bloodBags.read(a)).map(b => [b.made, b.hp])]; };
    return [await go("Blood Manipulation", "Blood Techniques", "Blood Meteorite"), await go("Rot", "Rot Techniques", "Corrosive Wave")];`);
  assert.deepEqual(out, [[150, [["old", 4], ["production", 7]]], [150, [["old", 4], ["production", 5]]]]);
});

test("Contagious Luck spends Great Luck and is refused without it", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Pachinko Fever", ["Contagious Luck"], { level: 6 }), luck = a.items.find(i => i.name === "Great Luck"), give = act(a, "Contagious Luck", "Give"); let uses = 0; w.Hooks.on("dnd5e.postUseActivity", x => { if (x.id === give.id) uses++; });
    await use(give); const spent = luck.system.uses.spent; await use(give); return { spent, uses, again: luck.system.uses.spent, fx: names(e) };`);
  assert.deepEqual([out.spent, out.uses, out.again], [1, 1, 1]); assert.ok(out.fx.some(n => /Great Luck/.test(n)));
});

test("Crimson Rain knocks prone only with Convergence", { skip }, () => {
  const out = run(SCENE + NEED + `const go = async level => { const [a, e] = kit("Blood Manipulation", [], { level }); if (level < 6) await a.deleteEmbeddedDocuments("Item", a.items.filter(i => i.name === "Convergence").map(i => i.id)); await a.setFlag("jjk5e", "bloodKnownV6", ["LQwCsS5mLRIqnXs9", "pyzvctFBrnf7glUx", "F4wHJtXWhPY2U4aV", "PmibjlGyLJHcNUUJ", "mTfa2oqNcRd1A2Rq"].slice(0, level < 6 ? 3 : 5));
      const rain = act(a, "Blood Techniques", "Crimson Rain (3"); Object.assign(rain.save.dc, { calculation: "", formula: "99" }); await use(rain); return names(e); }; return [await go(3), await go(6)];`);
  assert.ok(!out[0].some(n => /Prone/.test(n)), String(out[0])); assert.ok(out[1].some(n => /Prone/.test(n)), String(out[1]));
});
