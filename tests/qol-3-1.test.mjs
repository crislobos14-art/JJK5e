// 3.1: avisos agrupados, nombres de la guía sin el coste repetido y acciones automáticas.
import test from "node:test";
import assert from "node:assert/strict";
import { createNotifier, jjkUI } from "../scripts/jjk5e-notify.mjs";
import { guideName, guideAuto } from "../scripts/jjk-technique-preview.mjs";

function sink() {
  const shown = [], updates = [];
  let n = 0;
  const notifications = {
    info: (m, o) => (shown.push(["info", m, o]), { id: ++n }),
    warn: (m, o) => (shown.push(["warn", m, o]), { id: ++n }),
    error: (m, o) => (shown.push(["error", m, o]), { id: ++n }),
    update: (note, data) => updates.push([note.id, data.message]),
    clear: () => "cleared"
  };
  return { notifications, shown, updates };
}

test("3.1 · el mismo aviso en la ventana se cuenta en la notificación visible", () => {
  const s = sink();
  let time = 0;
  const notify = createNotifier(() => s.notifications, { windowMs: 4000, now: () => time });
  notify.warn("Sin EM");
  time = 1000; notify.warn("Sin EM");
  time = 2000; notify.warn("Sin EM");
  assert.equal(s.shown.length, 1);
  assert.deepEqual(s.updates, [[1, "Sin EM (×2)"], [1, "Sin EM (×3)"]]);
});

test("3.1 · avisos distintos, de otro tipo, permanentes o pasada la ventana se muestran siempre", () => {
  const s = sink();
  let time = 0;
  const notify = createNotifier(() => s.notifications, { windowMs: 4000, now: () => time });
  notify.warn("A"); notify.warn("B"); notify.info("A"); notify.warn("A", { permanent: true });
  time = 4001; notify.warn("A");
  assert.deepEqual(s.shown.map(([l, m]) => l + ":" + m), ["warn:A", "warn:B", "info:A", "warn:A", "warn:A"]);
});

test("3.1 · cada repetición alarga la ventana mientras sigue la ráfaga", () => {
  const s = sink();
  let time = 0;
  const notify = createNotifier(() => s.notifications, { windowMs: 4000, now: () => time });
  for (time = 0; time <= 12000; time += 3000) notify.warn("Ráfaga");
  assert.equal(s.shown.length, 1);
});

test("3.1 · sin update en Foundry el aviso repetido no se vuelve a abrir y no falla", () => {
  const s = sink();
  delete s.notifications.update;
  const notify = createNotifier(() => s.notifications, { now: () => 0 });
  notify.error("X"); notify.error("X");
  assert.equal(s.shown.length, 1);
});

test("3.1 · jjkUI deja el resto de ui intacto y lee ui en cada acceso", () => {
  const root = {};
  const ui = jjkUI(root, { now: () => 0 });
  assert.equal(ui.notifications, undefined);
  const s = sink();
  root.ui = { notifications: s.notifications, chat: "chat" };
  assert.equal(ui.chat, "chat");
  assert.equal(ui.notifications.clear(), "cleared");
  ui.notifications.warn("Y"); ui.notifications?.warn?.("Y");
  assert.equal(s.shown.length, 1);
});

test("3.1 · el nombre de la guía no repite el coste de la etiqueta", () => {
  assert.equal(guideName("Invocar a Gama (1 EM)", true), "Invocar a Gama");
  assert.equal(guideName("Crimson Binding (1 EM, 1 PG)", true), "Crimson Binding (1 PG)");
  assert.equal(guideName("Atrapar en tu sombra (2 EM): objetivo dentro de tu dominio", true), "Atrapar en tu sombra: objetivo dentro de tu dominio");
  assert.equal(guideName("Destello de sombra (6 EM, nivel 11)", true), "Destello de sombra (nivel 11)");
  assert.equal(guideName("Summon Gama (1 CE)", true), "Summon Gama");
  assert.equal(guideName("Quick Convergence (1+ EM)", true), "Quick Convergence");
  // Sin etiqueta de coste el nombre conserva el coste; lo que no es coste se conserva siempre.
  assert.equal(guideName("Invocar a Gama (1 EM)", false), "Invocar a Gama (1 EM)");
  assert.equal(guideName("Blood Edge (gratis, EM hasta tu modificador)", true), "Blood Edge (gratis, EM hasta tu modificador)");
});

test("3.1 · las acciones automáticas se reconocen y su nota sale del nombre", () => {
  assert.equal(guideAuto("Event length: d10 rounds (rolled for you)"), true);
  assert.equal(guideAuto("JACKPOT: 4 rounds of immortality (applied for you)"), true);
  assert.equal(guideAuto("Golden Train Door hit: STR save or restrained (automatic)"), true);
  assert.equal(guideAuto("Summon Gama (1 CE)"), false);
  assert.equal(guideName("Duración del evento: d10 asaltos (se tira por ti)"), "Duración del evento: d10 asaltos");
  assert.equal(guideName("Dados del jackpot 3d8: Tight Squeeze (se tiran por ti)"), "Dados del jackpot 3d8: Tight Squeeze");
  assert.equal(guideName("Juicio (automático): pruebas + Persuasión enfrentada"), "Juicio: pruebas + Persuasión enfrentada");
});

import fs from "node:fs";
test("3.1 · Deshacer EM: botón con texto en el chat, en la barra de EM de la ficha y textos en ambos idiomas", () => {
  const src = fs.readFileSync(new URL("../scripts/jjk5e.js", import.meta.url), "utf8");
  assert.match(src, /data-jjk5e-ce-undo=[\s\S]{0,200}t\("Tools\.UndoShort"\)/);
  assert.match(src, /data-jjk-ce="undo" data-undo-id=/);
  assert.match(src, /undo: \(\) => undoLastCE\(actor, b\.dataset\.undoId\)/);
  for (const lang of ["en", "es"]) {
    const tools = JSON.parse(fs.readFileSync(new URL(`../lang/${lang}.json`, import.meta.url), "utf8")).JJK5E.Tools;
    for (const key of ["UndoShort", "UndoHint", "UndoTip"]) assert.ok(tools[key], lang + " " + key);
    assert.match(tools.UndoTip, /\{label\}.*\{sign\}\{amount\}/);
  }
});
