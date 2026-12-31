// 3.26: summoned creatures of the manual, allies as targets of healing, saves by their cause and new equipment, used in the
// emulator. Skipped when jsdom is not installed, as in the Release job; "Validate JJK V6" installs it.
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

for (const midi of [true, false]) for (const [cr, dice] of [[12, "2d20kh"], [8, "1d20"], [2, "2d20kl"]])
  test(`Malevolent Cursed Energy from level 10 against CR ${cr} (Midi ${midi ? "on" : "off"})`, { skip }, () => {
    const out = run(`const a = addCharacter(w, { ce: 500, level: 10, items: ["Malevolent Cursed Energy"] }), e = addTarget(w, { name: "Enemy", hp: 9000 });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      e.system.details.cr = ${cr};
      const rows = [], roll = e.rollSavingThrow;
      e.rollSavingThrow = async function (...args) { const r = await roll.apply(this, args); rows.push(r?.[0]?.formula); return r; };
      await use(act(a, "Malevolent Cursed Energy", "Release"));
      if (!${midi}) {
        // The save button of the card: dnd5e writes the card in the origin of the roll.
        const card = [...w.game.messages].filter(m => m.type === "usage" && m.system?.activity).at(-1);
        await e.rollSavingThrow({ ability: "wis", target: 15 }, { configure: false }, { data: { system: { origin: card.id } } });
      }
      return rows;`, midi);
    assert.equal(out.length, 1);
    assert.ok(out[0].startsWith(dice), out[0]);
  });

test("Round Deer heals itself, not the enemy selected", { skip }, () => {
  const out = run(`const d = docs("shikigami").find(x => x.name === "Round Deer"), deer = w.addActor(structuredClone(d)), e = addTarget(w, { name: "Enemy", hp: 900 });
    w.foundryExtra.placeToken(deer, { x: 1000, y: 1000, disposition: 1 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
    w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
    deer.system.attributes.hp.value = 20; e.system.attributes.hp.value = 100;
    const rows = [];
    for (const i of deer.items) for (const x of i.system.activities?.values?.() ?? []) if (x.type === "heal") { await use(x); rows.push(x.name); }
    return { rows: rows.length, own: deer.system.attributes.hp.value > 20, enemy: e.system.attributes.hp.value };`);
  assert.ok(out.rows > 0);
  assert.deepEqual([out.own, out.enemy], [true, 100]);
});

test("Moon Dregs appear on the map with the hit points and proficiency of their summoner", { skip }, () => {
  const out = run(`for (const d of docs("shikigami")) w.addActor(structuredClone(d));
    const a = addCharacter(w, { ce: 100, level: 12, items: ["Lunar Jellyfish"] });
    w.foundryExtra.placeToken(a, { x: 1000, y: 1000, disposition: 1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
    const before = w.foundryExtra.scene.tokens.size, x = [...a.items.find(i => i.name === "Lunar Jellyfish").system.activities.values()].find(y => y.type === "summon");
    await use(x);
    const made = [...w.foundryExtra.scene.tokens.values()].slice(before);
    return made.map(k => [k.actor.name, k.actor.system.attributes.hp.max]);`);
  assert.deepEqual(out, [["Moon Dregs", 120]]);
});

test("Eternal Peach raises the maximum cursed energy for good", { skip }, () => {
  const out = run(`const a = addCharacter(w, { ce: 100, level: 10, items: ["Eternal Peach"] });
    const api = w.game.modules.get("jjk5e").api; w.foundryExtra.autoDialogs();
    await api.applyScaling(a); await w.settle(); const before = ceOf(a).max;
    const x = act(a, "Eternal Peach", "Eat the peach: 6"); await use(x); await api.applyScaling(a); await w.settle();
    return ceOf(a).max - before;`);
  assert.equal(out, 3);
});
