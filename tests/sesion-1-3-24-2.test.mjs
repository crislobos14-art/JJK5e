import assert from "node:assert/strict";
import test from "node:test";
import * as C from "../scripts/jjk5e-character-tools.mjs";

// Midi-QOL 14.7 (MidiActivityMixin.otherActivity): an attack with no otherActivityId pairs with the only activity of its
// item that is a possible "other activity" and has midiProperties.otherActivityCompatible (default true).
function midiPairs(item, attackId) {
  const attack = item.system.activities[attackId];
  if (attack.otherActivityId === "none") return null;
  const others = Object.values(item.system.activities).filter((a) => a !== attack && ["damage", "save", "heal", "utility"].includes(a.type)
    && (a.midiProperties?.otherActivityCompatible ?? true));
  return others.length === 1 ? others[0] : null;
}

test("3.24.2 · Midi-QOL ya no tira Cursed Strike solo en cada ataque con arma", () => {
  const act = C.cursedStrikeActivity({ number: 1, denomination: 8 }, "Cursed Strike (1d8)");
  assert.equal(act.midiProperties.otherActivityCompatible, false);
  assert.equal(act.otherActivityId, "none");
  const katana = { system: { activities: { atk: { type: "attack" }, [C.CURSED_STRIKE_ACTIVITY]: act } } };
  assert.equal(midiPairs(katana, "atk"), null, "el ataque no arrastra Cursed Strike");
  const before = { system: { activities: { atk: { type: "attack" }, cs: { ...act, midiProperties: undefined } } } };
  assert.equal(midiPairs(before, "atk")?._id, C.CURSED_STRIKE_ACTIVITY, "así fallaba antes");
});

test("3.24.2 · al entrar en una escena se quitan las marcas de muerte del módulo de quien tiene PG", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  const hook = src.slice(src.indexOf('Hooks.on("canvasReady", (cv) => {\n  if (!isActiveGM() || !cv?.scene) return;\n  const scene = cv.scene;\n  setTimeout(() => {\n    if (canvas?.scene !== scene) return;\n    const seen'));
  assert.ok(hook.length > 0, "hay un canvasReady que revisa los tokens de la escena");
  assert.match(hook.slice(0, 700), /staleDownedEffects\(actor\)/);
  assert.match(src, /autoDownedWhy: \{ hpBefore: prev \?\? null/);
});

test("3.24.2 · el Inspector avisa de una marca de muerte del módulo con PG, también en PNJ sin rasgos de JJK5e", async () => {
  globalThis.Hooks ??= { once() {}, on() {} };
  globalThis.game ??= { i18n: { lang: "es" } };
  const ins = await import("../scripts/jjk-inspector.mjs");
  const npc = { id: "NNNNNNNNNNNNNNNN", name: "Bandido", flags: {}, items: [], system: { attributes: { hp: { value: 7 } } },
    effects: [{ name: "Muerto", statuses: new Set(["dead"]), flags: { jjk5e: { autoDowned: true } } }] };
  assert.deepEqual(ins.inspectWorld({ actors: [npc] }).map((f) => f.kind), ["stale-downed"]);
  npc.system.attributes.hp.value = 0;
  assert.deepEqual(ins.inspectWorld({ actors: [npc] }), []);
});

test("3.24.2 · Perfect Form: golpe desarmado con FUE en sus tres etapas", async () => {
  const fs = await import("node:fs");
  const feats = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-feats.json", import.meta.url), "utf8")).documents;
  const dice = {};
  for (const tier of ["Dormant", "Stirring", "Awakened"]) {
    const d = feats.find((x) => x.name === `Perfect Form (${tier})`);
    const atk = Object.values(d.system.activities).find((a) => a.type === "attack");
    assert.equal(atk.attack.ability, "str", tier);
    assert.equal(atk.attack.type.classification, "unarmed", tier);
    assert.equal(atk.damage.parts[0].bonus, "@mod", tier);
    dice[tier] = `${atk.damage.parts[0].number}d${atk.damage.parts[0].denomination}`;
    assert.equal(d.flags.jjk5e.automation, tier === "Dormant" ? "automated" : "partial", tier);   // 3.53: Dormant is complete; the others leave the limits of Chanting to the table
  }
  assert.deepEqual(dice, { Dormant: "1d8", Stirring: "1d12", Awakened: "2d8" });
});

test("3.24.2 · las alas de Alteration suman +2 a la CA a 15 pies de altura o más (4,5 m)", async () => {
  const fs = await import("node:fs");
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  const { heightFeet } = await import("../scripts/jjk5e-base.mjs"), metres = (elevation) => ({ elevation, parent: { grid: { units: "m", distance: 1.5 } } });
  const body = src.slice(src.indexOf("function wingsAloft("), src.indexOf("async function syncWingsAC("));
  const wingsAloft = new Function(`${body}; return wingsAloft;`)();
  assert.deepEqual([wingsAloft(0), wingsAloft(10), wingsAloft(15), wingsAloft(30), wingsAloft(heightFeet(metres(4))), wingsAloft(heightFeet(metres(4.5)))], [false, false, true, true, false, true]);
  assert.match(src, /changes: \[\{ key: "system\.attributes\.ac\.bonus", mode: 2, value: "\+2" \}\]/);
  assert.match(src, /Hooks\.on\("updateToken", \(token, changes\) => \{ if \("elevation" in \(changes \?\? \{\}\) && token\.actor\) syncWingsAC\(token\.actor\); \}\);/);
});
