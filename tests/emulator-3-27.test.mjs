// 3.27: feats, equipment and traits that the table used to resolve by hand, used in the emulator. Skipped without jsdom.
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

test("Technique Release: the Ignition dice again, and Ignition ends", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Blazing Courage", ["Technique Release"], { level: 11 });
    await use(act(a, "Ignition", "Ignition — 3 CE")); const before = names(a).filter(n => n.startsWith("Ignition")).length;
    const rolls = await formulas(() => act(a, "Technique Release", "On a hit: release Ignition, its").rollDamage({}, { configure: false }, {}));
    return { before, rolls, after: names(a).filter(n => n.startsWith("Ignition")).length };`, false);
  assert.equal(out.before, 1);
  assert.deepEqual(out.rolls, [[["3d10", "fire"]]]);
  assert.equal(out.after, 0);
});

test("Elemental Bomb doubles the cost and the dice of the next explosion; Reduced Harm lowers the hit points lost", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Explosive Flesh", ["Elemental Bomb", "Reduced Harm"], { level: 6 });
    a.system.attributes.hp.max = a.system.attributes.hp.value = 100; a.system.abilities.con.value = 16; a.system.abilities.con.mod = 3;
    await use(act(a, "Elemental Bomb", "Next bomb: add cold"));
    const x = act(a, "Self-Destruction", "Throw Medium"), ce = ceOf(a).value, hp = a.system.attributes.hp.value;
    const spent = []; await use(x); spent.push(ce - ceOf(a).value, hp - a.system.attributes.hp.value);
    const armed = names(a).includes("Elemental Bomb: cold");
    const rolls = armed ? await formulas(() => x.rollDamage({}, { configure: false }, {})) : null;
    return { spent, rolls, left: names(a).includes("Elemental Bomb: cold") };`, false);
  // Medium part: 4 CE and CON × level = 18 HP; Reduced Harm takes 2 × 3 + 6 off.
  assert.deepEqual(out.spent, [8, 6]);
  assert.equal(out.rolls[0].length, 2);
  assert.equal(out.rolls[0][0][0], out.rolls[0][1][0]);
  assert.deepEqual(out.rolls[0].map(r => r[1]), ["force", "cold"]);
  assert.equal(out.left, false);
});

test("Condensed Decay raises the acid dice and refuses more than twice the CE modifier", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Rot", ["Condensed Decay"], { level: 6 });
    a.system.attributes.hp.max = a.system.attributes.hp.value = 100;
    const hp = a.system.attributes.hp.value; await use(act(a, "Condensed Decay", "Spend 4 HP"));
    const spent = hp - a.system.attributes.hp.value;
    const acid = [...a.items].filter(i => i.flags?.jjk5e?.technique === "Rot").flatMap(i => [...(i.system.activities?.values?.() ?? [])]).find(x => (x.damage?.parts ?? []).some(p => [...(p.types ?? [])].includes("acid")));
    const first = await formulas(() => acid.rollDamage({}, { configure: false }, {})), second = await formulas(() => acid.rollDamage({}, { configure: false }, {}));
    return { spent, first: first[0][0][0], second: second[0][0][0] };`, false);
  assert.equal(out.spent, 4);
  const die = s => Number(/d(\d+)/.exec(s)[1]);
  assert.equal(die(out.first), 12);
  assert.ok(die(out.second) < 12);
});

test("Elemental Adept: minimum 2 on its type only", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Blazing Courage", ["Elemental Adept"], { level: 11 });
    const x = act(a, "Maximum: Conflagration", "Action (10 CE)"), roll = () => formulas(() => x.rollDamage({}, { configure: false }, {}));
    const before = await roll(); await a.items.find(i => i.name === "Elemental Adept").setFlag("jjk5e", "elementType", "fire"); const fire = await roll();
    await a.items.find(i => i.name === "Elemental Adept").setFlag("jjk5e", "elementType", "cold");
    return [before, fire, await roll()].map(r => r[0][0][0]);`, false);
  assert.deepEqual(out, ["10d12", "10d12min2", "10d12"]);
});

test("Mounted Combatant: advantage against smaller unmounted creatures only", { skip }, () => {
  const out = run(SCENE + `const a = addCharacter(w, { ce: 50, level: 5, items: ["Mounted Combatant", "Katana"] }), e = addTarget(w, { name: "Enemy", hp: 900 }); scene(a, e);
    const x = [...a.items.find(i => i.name === "Katana").system.activities.values()][0], rows = [];
    const roll = async size => { e.system.traits.size = size; const r = await x.rollAttack({}, { configure: false }, {}); rows.push(r?.[0]?.formula?.slice(0, 5)); };
    await roll("med"); await use(act(a, "Mounted Combatant", "Mount up (Large")); await roll("med"); await roll("lg");
    return rows;`, false);
  assert.ok(!out[0].startsWith("2d20"));
  assert.ok(out[1].startsWith("2d20"));
  assert.ok(!out[2].startsWith("2d20"));
});

test("Bulk Buyer: two receipts cost 2 CE less each", { skip }, () => {
  const out = run(SCENE + `const [a] = kit("Contractual Recreation", ["Bulk Buyer"], { level: 10 });
    const x = act(a, "Recreation", "Object / vehicle receipt — Small"), cost = async () => { const c = ceOf(a).value; await use(x); return c - ceOf(a).value; };
    const full = await cost(); const bulk = docs("feats").find(d => d.name === "Bulk Buyer").effects.find(e => e.name === "Bulk Buyer: 2 receipts");
    await a.createEmbeddedDocuments("ActiveEffect", [bulk]); return [full, await cost()];`, false);
  assert.deepEqual(out, [4, 2]);
});

test("A cursed weapon item turns one owned weapon into its version", { skip }, () => {
  const out = run(SCENE + `const a = addCharacter(w, { ce: 50, level: 5, items: ["Katana", "Dagger"] }); scene(a);
    const D = w.context.foundry.applications.api.DialogV2, pick = [...a.items].find(i => i.name === "Dagger").id; D.prompt = async () => pick;
    const give = async n => { await a.createEmbeddedDocuments("Item", [structuredClone(docs("equipment").find(d => d.name === n))]); await w.settle(); };
    await give("Saturated Weapon");
    const dagger = a.items.get(pick), attack = [...dagger.system.activities.values()].find(x => x.type === "attack");
    return { name: dagger.name, magical: [...dagger.system.properties].includes("mgc"), parts: attack.damage.parts.map(p => [p.number, p.denomination, [...p.types][0]]),
      effects: attack.effects.length, katana: a.items.find(i => i.name === "Katana").system.magicalBonus ?? 0, left: a.items.some(i => i.name === "Saturated Weapon") };`);
  assert.deepEqual(out, { name: "Dagger · Saturated Weapon", magical: true, parts: [[1, 6, "necrotic"]], effects: 1, katana: 0, left: false });
});

test("Sealing Cube adds Reduced Output while the creature is trapped", { skip }, () => {
  const out = run(SCENE + `const [a, e] = kit("Black Box", ["Sealing Cube"], { level: 11 }), cube = a.items.find(i => i.name === "Perfect Cube"), fx = docs("techniques").find(d => d.name === "Perfect Cube").effects[0];
    const level = () => Number(e.flags?.jjk5e?.reducedOutput) || 0;
    const [made] = await e.createEmbeddedDocuments("ActiveEffect", [{ ...fx, origin: cube.uuid }]); await w.settle(); const inside = level();
    await e.deleteEmbeddedDocuments("ActiveEffect", [made.id]); await w.settle(); return [inside, level()];`);
  assert.deepEqual(out, [6, 0]);
});

test("Blessing of Combat: the zone adds 1d4 to attack and damage", { skip }, () => {
  for (const has of [true, false]) {
    const out = run(SCENE + `const [a, e] = kit("Solo Forbidden Zone", ${has ? '["Blessing of Combat"]' : "[]"}, { level: 6 }), zone = a.items.find(i => i.name === "Forbidden Zone");
      const [made] = await e.createEmbeddedDocuments("ActiveEffect", [{ ...docs("techniques").find(d => d.name === "Forbidden Zone").effects[0], origin: zone.uuid }]); await w.settle();
      return changes(e, "Forbidden Zone");`);
    assert.equal(out["system.bonuses.mwak.attack"], has ? "+1d4" : undefined);
    assert.equal(out["system.bonuses.rsak.damage"], has ? "+1d4" : undefined);
    assert.equal(out["flags.midi-qol.advantage.all"], "1");
  }
});

test("Medium Armor Master changes the armor and puts it back", { skip }, () => {
  const out = run(SCENE + `const armor = docs("equipment").find(d => d.system?.type?.value === "medium"), a = addCharacter(w, { ce: 10, level: 5, items: [armor.name] }); scene(a);
    const dex = () => a.items.find(i => i.name === armor.name).system.armor.dex ?? null, rows = [dex()];
    const [feat] = await a.createEmbeddedDocuments("Item", [structuredClone(docs("feats").find(d => d.name === "Medium Armor Master"))]); await w.settle(); rows.push(dex());
    await a.deleteEmbeddedDocuments("Item", [feat.id]); await w.settle(); rows.push(dex()); return rows;`);
  assert.equal(out[1], 3);
  assert.equal(out[2], out[0]);
});

test("Cleansing of Purity reaches the summoned Moon Dregs", { skip }, () => {
  for (const has of [true, false]) {
    const out = run(`for (const d of docs("shikigami")) w.addActor(structuredClone(d));
      const a = addCharacter(w, { ce: 100, level: 12, items: ["Lunar Jellyfish"${has ? ', "Cleansing of Purity"' : ""}] });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000, disposition: 1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs();
      const before = w.foundryExtra.scene.tokens.size, x = [...a.items.find(i => i.name === "Lunar Jellyfish").system.activities.values()].find(y => y.type === "summon");
      await use(x); const token = [...w.foundryExtra.scene.tokens.values()].slice(before)[0];
      const fx = token.actor.items.find(i => i.name === "Defensive Shikigami").effects.find(e => e.name === "Cleansing of Purity");
      return { off: fx.disabled, value: String((fx.system?.changes?.length ? fx.system.changes : fx.changes)[0].value) };`);
    assert.equal(out.off, !has);
    if (has) assert.match(out.value, /^\d+$/);
  }
});
