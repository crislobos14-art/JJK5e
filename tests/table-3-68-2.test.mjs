// 3.68.2: a table as it is. The enemies are not the player's, each token has its own creature, and the dice of Foundry read only arithmetic.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { run, skip } from "./harness/scene.mjs";

test("No formula of the compendium uses an operator that Foundry's dice do not have", () => {
  const bad = [], dir = new URL("../data/", import.meta.url);
  const walk = (value, path, doc) => {
    if (value && typeof value === "object") for (const [key, inner] of Object.entries(value)) walk(inner, [...path, key], doc);
    else if (typeof value === "string" && /^(formula|bonus|max|value|custom)$/.test(path.at(-1)) && !path.some((k) => /description|biography|flags|unidentified|chat/.test(k)) && /@|\dd\d/.test(value)) {
      // An over-time effect is a list «key=value»: only its amounts are formulas.
      const formulas = /(^|,)\s*turn=/.test(value) ? [...value.matchAll(/(?:damageRoll|saveDC)=([^,]*(?:\([^)]*\)[^,]*)*)/g)].map((m) => m[1]) : [value];
      for (const formula of formulas) if (/\|\||&&|[?<>=]/.test(formula)) bad.push(`${doc}: ${path.join(".")} = ${formula}`);
    }
  };
  for (const file of fs.readdirSync(dir).filter((f) => /^jjk5e-.*\.json$/.test(f))) for (const doc of JSON.parse(fs.readFileSync(new URL(file, dir))).documents) walk(doc, [], doc.name);
  assert.deepEqual(bad, []);
});

test("Triple Core: Defensive Form and Offensive Form count the current cursed energy", { skip }, () => {
  for (const midi of [true, false]) {
    const out = run(`const [a, e] = kit("Triple Core", undefined, { level: 11, ce: 20 }), form = act(a, "First Core", "Defensive Form"), offense = act(a, "Core Reversal", "Offensive Form");
      await use(form); await calm(12); if (!${midi}) { const [roll] = [await form.rollDamage({}, { configure: false }, {})].flat(); await a.applyDamage([{ value: roll.total, type: "temphp" }]); } const res = { ce: ceOf(a).value, temp: a.system.attributes.hp.temp };
      await use(offense); await calm(12); const bonus = [...a.effects].flatMap((x) => (x.system?.changes?.length ? x.system.changes : x.changes)).find((c) => c.key === "system.bonuses.mwak.damage")?.value;
      res.bonus = (await new w.context.Roll("0 " + bonus, a.getRollData()).evaluate()).total; res.left = ceOf(a).value; return res;`, midi, false);
    assert.equal(out.temp, 2 * out.ce, `Midi ${midi}`);
    assert.equal(out.bonus, 2 * out.left, `Midi ${midi}`);
  }
});

test("The emulator refuses what Foundry refuses: a player's client writing on somebody else's creature", { skip }, () => {
  const out = run(`const [a, e] = kit(null, ["Cursed Strike"], { level: 5 }), { runInContext } = await import("node:vm"), asModule = runInContext("(async (doc) => doc.update({ name: 'Mine' }))", w.context, { filename: "/modules/jjk5e/scripts/any.mjs" });
    const attempt = async (doc) => { try { await asModule(doc); return "written"; } catch (err) { return /lacks permission/.test(err.message) ? "refused" : err.message; } };
    return { owner: [a.isOwner, e.isOwner, a.items.find((i) => i.name === "Cursed Strike").isOwner], own: await attempt(a), other: await attempt(e), gm: await w.asGM(() => attempt(e)) };`, true, true);
  assert.deepEqual(out, { owner: [true, false, true], own: "written", other: "refused", gm: "written" });
});

test("A technique does the same to an enemy of the GM, from a player's client and on an unlinked token", { skip }, () => {
  const scene = (unlinked) => `const out = {}; for (const [name, technique, start] of [["Stone Arms", null, ""], ["Lapse Blue", "Limitless", ""], ["Maximum: Paralyzing Gaze", null, ""], ["Black Rope", null, "Charge"]]) {
      const doc = [...docs("techniques"), ...docs("feats"), ...docs("equipment")].find((d) => d.name === name), [a, target] = kit(doc.flags?.jjk5e?.technique ?? technique, [structuredClone(doc)], { level: 11 }); let e = target;
      if (${unlinked}) { await tokenOf(target).delete(); e = w.foundryExtra.placeToken(target, { x: 1100, y: 1000, disposition: -1, actorLink: false }).document.actor; w.foundryExtra.target(e); }
      dice(2, 2, 2, 2); const it = a.items.find((i) => i.name === name); await use([...it.system.activities.values()].find((x) => x.name.startsWith(start) && (start || x.duration?.concentration || name === "Black Rope"))); await calm(16); await later(600000);
      out[name] = { hp: hp(e), on: names(e).sort(), token: e.isToken, values: [...e.effects].flatMap((x) => (x.system?.changes?.length ? x.system.changes : x.changes ?? []).map((c) => c.key + "=" + c.value)).sort(), own: names(a).sort(), ce: ceOf(a).value }; } return out;`;
  const strip = (out) => Object.fromEntries(Object.entries(out).map(([k, { token, ...rest }]) => [k, rest])), gm = run(scene(false), true, false);
  assert.ok(gm["Stone Arms"].on.includes("Restrained (Stone Arms)") && gm["Lapse Blue"].on.length);
  for (const [player, unlinked] of [[true, false], [false, true], [true, true]]) {
    const out = run(scene(unlinked), true, player);
    assert.equal(out["Stone Arms"].token, unlinked);
    assert.deepEqual(strip(out), strip(gm), `player ${player}, unlinked ${unlinked}`);
  }
});

test("A player who falls on an enemy shares the damage with it: the GM's client writes on the enemy", { skip }, () => {
  for (const [player, unlinked] of [[false, false], [true, false], [true, true]]) {
    const out = run(`const [a, target] = kit(null, [], { level: 5 }); let e = target; if (${unlinked}) { await tokenOf(target).delete(); e = w.foundryExtra.placeToken(target, { x: 1100, y: 1000, actorLink: false }).document.actor; w.foundryExtra.target(e); }
      const was = [hp(a), hp(e)]; dice(4, 4, 4, 1); await api.fallDamage(a, 30); await calm(12); return { lost: [was[0] - hp(a), was[1] - hp(e)], prone: [a, e].map((x) => [...x.statuses].includes("prone")) };`, true, player);
    assert.deepEqual(out, { lost: [6, 6], prone: [true, true] }, `player ${player}, unlinked ${unlinked}`);
  }
});
