// One Foundry hook per event, explicit order, Foundry's false/error semantics.
import test from "node:test";
import assert from "node:assert/strict";
import { createEnv } from "./harness/foundry-mock.mjs";

function fakeHooks() {
  const map = new Map();
  return { map, on(name, fn) { map.set(name, [...(map.get(name) ?? []), fn]); },
    call(name, ...args) { for (const fn of map.get(name) ?? []) if (fn(...args) === false) return false; return true; } };
}
const bus = await import("../scripts/jjk5e-hook-bus.mjs");

test("handlers share one registration and run by priority, then registration order", () => {
  globalThis.Hooks = fakeHooks();
  const order = [];
  bus.onHook("x", () => order.push("a"));
  bus.onHook("x", () => order.push("gate"), { priority: bus.HOOK_PRIORITY.gate });
  bus.onHook("x", () => order.push("b"));
  bus.onHook("x", () => order.push("late"), { priority: bus.HOOK_PRIORITY.late });
  assert.equal(globalThis.Hooks.map.get("x").length, 1);
  globalThis.Hooks.call("x");
  assert.deepEqual(order, ["gate", "a", "b", "late"]);
});

test("false stops the rest; an error does not stop the others and is rethrown after them", () => {
  globalThis.Hooks = fakeHooks();
  const ran = [];
  bus.onHook("y", () => { ran.push(1); throw new Error("boom"); });
  bus.onHook("y", () => { ran.push(2); });
  assert.throws(() => globalThis.Hooks.call("y"), /boom/);
  assert.deepEqual(ran, [1, 2]);
  globalThis.Hooks = fakeHooks();
  const after = [];
  bus.onHook("z", () => false);
  bus.onHook("z", () => { after.push(1); });
  assert.equal(globalThis.Hooks.call("z"), false);
  assert.deepEqual(after, []);
});

test("in the module the use gate is the first preUseActivity handler", async () => {
  const env = createEnv();
  await env.boot();
  const order = env.jjk.hookOrder("dnd5e.preUseActivity");
  assert.ok(order.length > 10, `${order.length} handlers`);
  assert.equal(order[0].label, "use gate");
  assert.equal(env.jjk.hookOrder("updateActor").length > 10, true);
});
