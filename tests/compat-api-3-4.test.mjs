// 3.4: contrato de API con los módulos requeridos (comprobado contra su código en las versiones del manifiesto).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { moduleApiProbe, MODULE_API_CONTRACT } from "../scripts/jjk5e-compat.mjs";

const f = () => {};
function fullRoot() {
  return {
    MidiQOL: { setActionUsed: f, setBonusActionUsed: f, setReactionUsed: f, hasUsedAction: f, hasUsedReaction: f, Workflow: { workflowFor: f },
      removeReactionUsed: f, createEffects: f, applyTokenDamage: f, configSettings: {} },
    Sequencer: { EffectManager: { getEffects: f, endEffects: f }, Database: { entryExists: f } },
    TokenMagic: { hasFilterId: f, addUpdateFilters: f, deleteFilters: f },
    FXMASTER: { api: { effects: { play: f, stop: f, filters: { stop: f } } } },
    CALENDARIA: { api: Object.fromEntries(["getActiveCalendar", "getCalendar", "setActiveCalendar", "getCurrentDateTime", "setDateTime",
      "timestampToDate", "getAllNotes", "getNote", "createNote", "updateNote", "deleteNote"].map(k => [k, f])) },
    ui: { BG3HUD_APP: {} }
  };
}
const all = () => true;

test("3.4 · con las API actuales todo está presente", () => {
  const result = moduleApiProbe(fullRoot(), all);
  assert.equal(result.length, MODULE_API_CONTRACT.length);
  assert.ok(result.every(r => r.ok && !r.missing.length), JSON.stringify(result));
});

test("3.4 · una función renombrada o un dato que falta se informan por ruta", () => {
  const root = fullRoot();
  delete root.MidiQOL.setReactionUsed;
  root.Sequencer.Database.entryExists = "no es función";
  delete root.ui.BG3HUD_APP;
  const byId = Object.fromEntries(moduleApiProbe(root, all).map(r => [r.id, r]));
  assert.deepEqual(byId["midi-qol"].missing, ["MidiQOL.setReactionUsed"]);
  assert.deepEqual(byId.sequencer.missing, ["Sequencer.Database.entryExists"]);
  assert.deepEqual(byId["bg3-hud-core"].missing, ["ui.BG3HUD_APP"]);
  assert.equal(byId.tokenmagic.ok, true);
});

test("3.4 · los módulos inactivos no se comprueban y el espacio global vacío no falla", () => {
  assert.deepEqual(moduleApiProbe(fullRoot(), id => id === "fxmaster").map(r => r.id), ["fxmaster"]);
  const empty = moduleApiProbe({}, all);
  assert.ok(empty.every(r => !r.ok && r.missing.length));
});

test("3.4 · el contrato cubre lo que jjk5e.js llama y el diagnóstico lo muestra", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  for (const name of ["setActionUsed", "setBonusActionUsed", "setReactionUsed", "hasUsedAction", "hasUsedReaction"])
    assert.match(src, new RegExp("MidiQOL\\?\\." + name), name);
  assert.match(src, /TokenMagic\.addUpdateFilters/);
  assert.match(src, /apis:moduleApiProbe\(globalThis,id=>!!game\.modules\.get\(id\)\?\.active\)/);
  assert.match(src, /API de módulos que usa JJK/);
  const ids = JSON.parse(fs.readFileSync(new URL("../module.json", import.meta.url), "utf8")).relationships.requires.map(r => r.id);
  for (const entry of MODULE_API_CONTRACT) assert.ok(ids.includes(entry.id), entry.id + " es requerido");
});
