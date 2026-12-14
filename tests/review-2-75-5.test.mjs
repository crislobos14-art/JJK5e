// Fixes from the 2.75.4 review: Haste lethargy position fallback, native damage updates with extra keys,
// and Calendaria notes returned in either date shape.
import test from "node:test";
import assert from "node:assert/strict";
import { recovering } from "../scripts/jjk5e-inspiration.mjs";
import { installTokyo } from "../scripts/jjk-table.mjs";

test("lethargy keeps the recorded position when the caster's combatant was removed", () => {
  const actor = { uuid: "Actor.a" };
  const window = { combat: "c1", round: 2, position: 1 };
  const combat = { id: "c1", started: true, round: 2, turn: 0, turns: [{ actor: { uuid: "Actor.other" } }] };
  assert.equal(recovering(window, combat, actor, 0), true, "before the recorded turn");
  assert.equal(recovering(window, { ...combat, turn: 2 }, actor, 0), false, "after it");
  assert.equal(recovering(window, { ...combat, turns: [{ actor }, { actor: { uuid: "x" } }] }, actor, 0), true);
});

test("a Tokyo note stored with a zero-based month and dayOfMonth is recognised, not recreated", async () => {
  const values = (n) => Array.from({ length: n }, (_, i) => ({ ordinal: i + 1, name: "x" }));
  const calendar = { metadata: { id: "custom-jjk-tokyo" }, months: { values: values(12) }, days: { values: values(7) } };
  const stored = (id, name, month, day) => ({ id, name, calendarId: "custom-jjk-tokyo",
    flagData: { allDay: true, visibility: "secret", startDate: { year: 2027, month: month - 1, dayOfMonth: day - 1 } } });
  const notes = [stored("n2", "Segundo incidente de Shibuya", 2, 3), stored("n4", "Inicio de la historia", 4, 3)];
  let state = { started: true, month2: "lost", month4: "lost" };
  const ns = { managers: { CalendarManager: { updateCustomCalendar: async (id, data) => Object.assign(calendar, data) } },
    api: { getCalendar: () => calendar, getActiveCalendar: () => calendar, getNote: () => null, getAllNotes: () => notes,
      setActiveCalendar: () => true, createNote: () => assert.fail("no duplicate page"), setDateTime: () => assert.fail("no rewind") } };
  assert.equal(await installTokyo(ns, state, (v) => { state = v; }), true);
  assert.equal(state.month2, "n2");
  assert.equal(state.month4, "n4");
});
