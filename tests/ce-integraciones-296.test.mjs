import test from "node:test";
import assert from "node:assert/strict";
import { createCEEngine } from "../scripts/jjk5e-ce-engine.mjs";
import { createIntegrations } from "../scripts/jjk5e-integrations.mjs";
import { registerBG3Bridge } from "../scripts/jjk5e-bg3-bridge.mjs";

test("EM | dos entradas del mismo uso antes de la reserva solo consumen una vez", async () => {
  const ops = [];
  let count = 0;
  globalThis.foundry = { utils: { randomID: () => String(++count) } };
  globalThis.game = { users: { activeGM: { query: async (_, {operation, payload}) => {
    ops.push(operation);
    return operation === "reserve" ? {id: payload.id, cost: 3} : true;
  } } } };
  const yes = () => true;
  const engine = createCEEngine({ setting: yes, actionGate: yes, validActivityCE: yes,
    isActiveGM: () => false, findPool: () => null, bindNativeWorkflow: yes, maximumModeFor: () => null });
  const activity = { id: "a", actor: { uuid: "Actor.A", isOwner: true },
    item: { id: "i", flags: { jjk5e: { ceCosts: {a: 3} } } } };
  const run = usage => engine.consumeWithCE(async () => { ops.push("native"); return true; }, activity, usage);
  const usage = {};
  const result = await Promise.all([run(usage), run(usage)]);
  assert.deepEqual(ops, ["reserve", "start", "native", "commit"]);
  assert.equal(result.filter(Boolean).length, 1);
  assert.equal(await run({}), true);
  assert.equal(count, 2);
});

test("Midi | una sola vinculación simultánea y reintento si falla el GM", async () => {
  const hooks = new Map();
  globalThis.Hooks = { on(name, cb) { assert.ok(!hooks.has(name)); hooks.set(name, cb); } };
  let links = 0, writes = 0;
  const card = { uuid: "ChatMessage.A", documentName: "ChatMessage", isOwner: true,
    getFlag: () => card.receipt, setFlag: async (_, key, value) => { writes++; card.receipt = value; } };
  globalThis.fromUuid = async () => card;
  const workflow = { activity: {}, itemCardUuid: card.uuid };
  const ctx = { state: "committed", id: "receipt", actorUuid: "Actor.A" };
  const bridge = createIntegrations({ ceUsageKey: () => "a", ceContext: () => ctx,
    ceAuthorityRequest: async () => ++links > 1, reportError: (_, err) => { throw err; } });
  bridge.registerMidiCEBridge();
  hooks.get("midi-qol.preItemRollV2")({ workflow, usage: {} });
  const first = hooks.get("midi-qol.postAwaitItemCard"), last = hooks.get("midi-qol.postCleanup");
  // #309: Midi awaits these state hooks and cancels on `false`; they must return nothing, the link runs on its own.
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  assert.equal(first(workflow), undefined);
  assert.equal(last(workflow), undefined);
  await settle();
  assert.equal(writes, 1);
  assert.equal(links, 1);
  last(workflow);
  await settle();
  assert.equal(links, 2);
  workflow.readOnly = true;
  last(workflow);
  await settle();
  assert.equal(links, 2);
  bridge.registerMidiCEBridge();
});

test("Midi | los hooks de estado no cancelan el workflow sin EM comprometida (#309)", async () => {
  const hooks = new Map();
  globalThis.Hooks = { on(name, cb) { hooks.set(name, cb); } };
  globalThis.fromUuid = async () => null;
  const bridge = createIntegrations({ ceUsageKey: () => "a", ceContext: () => null, ceAuthorityRequest: async () => false,
    reportError: (_, err) => { throw err; } });
  bridge.registerMidiCEBridge();
  for (const name of ["midi-qol.postAwaitItemCard", "midi-qol.postCleanup"]) {
    const result = hooks.get(name)({ activity: {}, itemCardUuid: "ChatMessage.A" });
    assert.notEqual(result, false, name);
    assert.equal(typeof result?.then, "undefined", `${name} returns a promise Midi would await`);
  }
});

test("DAE | delega la expiración y serializa los barridos locales superpuestos", async () => {
  const modules = new Map([["dae", {active:true}]]);
  const effect = { id:"e", flags:{jjk5e:{kind:"zone"}}, duration:{remaining:0} };
  const effects = [effect];
  effects.get = () => effect;
  globalThis.game = { release:{generation:14}, modules, actors:[{effects,items:[]}] };
  let deleted = 0;
  const bridge = createIntegrations({ isActiveGM:()=>true, setting:()=>true, safeDelete:async () => {
    deleted++;
    await Promise.resolve();
    effects.pop();
  } });
  await bridge.expireEffects();
  assert.equal(deleted, 0);
  modules.clear();
  await Promise.all([bridge.expireEffects(), bridge.expireEffects()]);
  assert.equal(deleted, 1);
});

test("BG3 | actualiza la reacción cuando cambia un efecto existente", async () => {
  const hooks = new Map();
  globalThis.Hooks = { on: (k, f) => hooks.set(k,f), once() {} };
  globalThis.game = { modules:new Map([["bg3-hud-dnd5e",{active:true}]]), system:{id:"dnd5e",version:"6.1"} };
  const button = {data:{id:"reaction"}};
  const filters = {actor:{uuid:"Actor.A"},getAllFilterButtons:()=>[button]};
  globalThis.ui = { BG3HUD_APP:{components:{filters}} };
  registerBG3Bridge({enabled:()=>true,turnState:()=>({active:true,reaction:true})});
  hooks.get("updateActiveEffect")({parent:filters.actor});
  await new Promise(resolve=>setTimeout(resolve,160));
  assert.equal(filters.used,button);
});
