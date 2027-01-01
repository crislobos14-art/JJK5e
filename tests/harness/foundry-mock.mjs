/**
 * Minimal in-memory Foundry VTT + dnd5e mock to run scripts/jjk5e.js in Node.
 * Covers what the JJK rules use: documents with flags, embedded items/effects, hooks,
 * settings, Roll (scripted dice), ChatMessage, combat round hooks.
 * It is NOT a Foundry emulator: it checks the module's own logic and data flow.
 */
import { PARTS } from "./source.mjs";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as rules from "../../scripts/jjk5e-rules.mjs";
import * as namesEs from "../../scripts/jjk-technique-names-es.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);
const deepClone = (v) => (v === undefined ? v : structuredClone(v));
/** What toObject answers: data, without the methods and the documents that a test hangs on it. */
const dataOf = (v) => (typeof v?.toObject === "function" ? undefined : Array.isArray(v) ? v.map(dataOf) : Object.prototype.toString.call(v) === "[object Map]" ? new Map([...Map.prototype.entries.call(v)].map(([k, x]) => [k, dataOf(x)])) : isObj(v) && ["Object", undefined].includes(v.constructor?.name) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x !== "function").map(([k, x]) => [k, dataOf(x)])) : deepClone(v));
function getProperty(o, k) { return String(k).split(".").reduce((a, p) => (a == null ? undefined : a[p]), o); }
function setProperty(o, k, v) {
  const parts = String(k).split(".");
  let cur = o;
  for (const p of parts.slice(0, -1)) { if (!isObj(cur[p])) cur[p] = {}; cur = cur[p]; }
  cur[parts.at(-1)] = v;
  return true;
}
function expandObject(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj ?? {})) setProperty(out, k, isObj(v) ? expandObject(v) : v);
  return out;
}
function mergeInto(target, src) {
  for (const [k, v] of Object.entries(src ?? {})) {
    if (k.startsWith("-=")) { delete target[k.slice(2)]; continue; }
    if (v?.__forced) { target[k] = deepClone(v.value); continue; }
    if (isObj(v) && isObj(target[k])) mergeInto(target[k], v);
    else target[k] = isObj(v) ? mergeInto({}, v) : deepClone(v);
  }
  return target;
}
function mergeObject(a, b, { inplace = true } = {}) {
  const t = inplace ? a : deepClone(a);
  return mergeInto(t, expandObject(b));
}
let idn = 0;
const randomID = () => `id${(++idn).toString().padStart(14, "0")}`;

class Collection extends Map {
  [Symbol.iterator]() { return this.values(); }
  get contents() { return [...this.values()]; }
  find(fn) { for (const v of this.values()) if (fn(v)) return v; return undefined; }
  filter(fn) { return [...this.values()].filter(fn); }
  some(fn) { return [...this.values()].some(fn); }
  map(fn) { return [...this.values()].map(fn); }
  reduce(fn, init) { return [...this.values()].reduce(fn, init); }
  get size() { return super.size; }
}
/** A scene of the tests is a plain object: like Foundry's, it can hold embedded documents unless the test brings its own way. */
class Scenes extends Collection {
  set(id, scene) {
    if (scene && typeof scene === "object" && !scene.createEmbeddedDocuments) Object.defineProperty(scene, "createEmbeddedDocuments", { configurable: true, writable: true, enumerable: false, value: async (type, rows) => {
      const key = `${type.toLowerCase()}s`, made = rows.map((row) => ({ ...deepClone(row), id: row._id ?? randomID(), parent: scene }));
      if (!scene[key]) Object.defineProperty(scene, key, { configurable: true, writable: true, enumerable: false, value: [] });
      const store = scene[key];
      for (const doc of made) {
        doc.update = async (changes) => mergeInto(doc, expandObject(changes));
        doc.delete = async () => { if (typeof store.delete === "function") store.delete(doc.id); else if (store.includes(doc)) store.splice(store.indexOf(doc), 1); return doc; };
        if (typeof store.set === "function") store.set(doc.id, doc); else store.push?.(doc);
      }
      return made;
    } });
    return super.set(id, scene);
  }
}

// `load: false` builds the world without running scripts/jjk5e.js (tools/emulator loads every esmodule itself).
/**
 * Errors that the module caught and wrote to the console. A file that makes one on purpose says so with `expectErrors(/text/)`; any
 * other one fails the file, even when every assertion passed.
 */
const CAUGHT = [], EXPECTED = [];
export const expectErrors = (...patterns) => { EXPECTED.push(...patterns); };
function watch() {
  const row = { errors: [] };
  CAUGHT.push(row);
  const keep = (args) => { if (/^jjk5e \|/.test(String(args[0] ?? "")) && args.some((a) => a && typeof a === "object" && "stack" in a)) row.errors.push(args.map((a) => a?.stack ?? String(a)).join(" ")); };
  const eye = { ...console, log: (...a) => { keep(a); console.log(...a); }, error: (...a) => { keep(a); console.error(...a); }, warn: (...a) => { keep(a); console.warn(...a); } };
  return { eye, caught: row.errors };
}
globalThis.process?.on?.("exit", () => {
  const surprises = CAUGHT.flatMap((row) => row.errors.filter((text) => !EXPECTED.some((p) => p.test(text))));
  if (!surprises.length) return;
  console.error(`${surprises.length} error(s) that the module caught and no test expected:\n${surprises.map((x) => x.split("\n").slice(0, 4).join("\n")).join("\n")}`);
  process.exitCode = 1;
});

export function createEnv({ settings: overrides = {}, load = true } = {}) {
  const hooks = new Map();
  const Hooks = {
    on(name, fn) { if (!hooks.has(name)) hooks.set(name, []); hooks.get(name).push(fn); return fn; },
    once(name, fn) { const one = (...args) => { Hooks.off(name, one); return fn(...args); }; one.once = fn; return Hooks.on(name, one); },
    // Whoever is called right now sees the list as it was, as in Foundry.
    off(name, id) { hooks.set(name, (hooks.get(name) ?? []).filter((fn) => fn !== id && fn.once !== id)); },
    callAll(name, ...args) { for (const fn of hooks.get(name) ?? []) fn(...args); return true; },
    call(name, ...args) { for (const fn of hooks.get(name) ?? []) if (fn(...args) === false) return false; return true; },
    async run(name, ...args) { for (const fn of hooks.get(name) ?? []) { try { await fn(...args); } catch (e) { env.errors.push(e); } } }
  };
  const pending = new Set();
  const track = (p) => { if (p?.then) { pending.add(p); p.finally(() => pending.delete(p)); } return p; };
  const fire = (name, ...args) => { for (const fn of hooks.get(name) ?? []) { try { track(fn(...args)); } catch (e) { env.errors.push(e); } } };

  const chat = [];
  const dice = [];
  const notes = [];
  const prompts = []; // scripted answers for DialogV2.prompt/confirm/wait, in order
  const user = { id: "gm", isGM: true, isSelf: true, active: true, name: "GM", targets: new Set(), character: null };

  class Doc {
    static documentName = "Doc";
    constructor(data = {}, parent = null) {
      Object.assign(this, deepClone(data));
      this._id ??= randomID();
      this.flags ??= {};
      this.parent = parent;
    }
    get id() { return this._id; }
    get documentName() { return this.constructor.documentName; }
    get uuid() { return this.parent ? `${this.parent.uuid}.${this.documentName}.${this.id}` : `${this.documentName}.${this.id}`; }
    get isOwner() { return true; }
    get collection() { return this.parent ? this.parent[this.constructor.metadata.collection] : (this.documentName === "Actor" ? game.actors : undefined); }
    static get metadata() { return { collection: this.documentName === "Item" ? "items" : "effects" }; }
    getFlag(s, k) { return getProperty(this.flags, `${s}.${k}`); }
    setFlag(s, k, v) { return this.update({ [`flags.${s}.${k}`]: v }); }
    // As Foundry: a nested key deletes only its last part.
    unsetFlag(s, k) { const parts = k.split("."), last = parts.pop(); return this.update({ [["flags", s, ...parts, `-=${last}`].join(".")]: null }); }
    toObject() {
      const o = {};
      for (const [k, v] of Object.entries(this)) if (k !== "parent" && !(v instanceof Collection) && typeof v !== "function" && !k.startsWith("_jjk")) o[k] = dataOf(v);
      if (this.effects instanceof Collection) o.effects = this.effects.map((e) => e.toObject());
      return o;
    }
    async update(changes = {}, options = {}) {
      const exp = expandObject(changes);
      if (Hooks.call(`preUpdate${this.documentName}`, this, exp, options, user.id) === false) return this;
      mergeInto(this, exp);
      this.prepare?.();
      // As Foundry: the actor or item that carries an effect is prepared again when the effect changes.
      if (this.documentName === "ActiveEffect") this.parent?.prepare?.();
      await fire(`update${this.documentName}`, this, exp, options, user.id);
      return this;
    }
    async delete(options = {}) {
      const coll = this.collection;
      if (coll && !coll.has(this.id)) throw new Error(`${this.id} does not exist`);
      coll?.delete(this.id);
      this.parent?.prepare?.();
      await fire(`delete${this.documentName}`, this, options, user.id);
      return this;
    }
  }

  class ActiveEffect extends Doc {
    static documentName = "ActiveEffect";
    constructor(data, parent) { super({ name: "Effect", disabled: false, changes: [], statuses: [], duration: {}, ...data }, parent); }
    get transfer() { return this._transfer ?? false; }
    set transfer(v) { this._transfer = v; }
    toObject() { const { _transfer, ...o } = super.toObject(); return { ...o, transfer: _transfer ?? false }; }
  }

  class EmbeddedOwner extends Doc {
    async createEmbeddedDocuments(type, list = [], options = {}) {
      const Cls = type === "Item" ? Item : ActiveEffect;
      const coll = type === "Item" ? this.items : this.effects;
      const out = [];
      for (const d of list) {
        const data = deepClone(d);
        if (!options.keepId) delete data._id;
        const doc = new Cls(data, this);
        coll.set(doc.id, doc);
        out.push(doc);
      }
      this.prepare?.();
      for (const doc of out) await fire(`create${type}`, doc, options, user.id);
      return out;
    }
    async deleteEmbeddedDocuments(type, ids = [], options = {}) {
      const coll = type === "Item" ? this.items : this.effects;
      const out = [];
      for (const id of ids) { const d = coll.get(id); if (d) { coll.delete(id); out.push(d); } }
      this.prepare?.();
      for (const d of out) await fire(`delete${type}`, d, options, user.id);
      return out;
    }
    async updateEmbeddedDocuments(type, updates = [], options = {}) {
      const coll = type === "Item" ? this.items : this.effects;
      const out = [];
      for (const u of updates) { const d = coll.get(u._id); if (d) { const rest = { ...u }; delete rest._id; await d.update(rest, options); out.push(d); } }
      return out;
    }
  }

  class Item extends EmbeddedOwner {
    static documentName = "Item";
    constructor(data, parent) {
      const effects = data?.effects ?? [];
      super({ type: "feat", system: {}, ...data, effects: undefined }, parent);
      delete this.effects;
      this.effects = new Collection();
      for (const e of effects) { const d = new ActiveEffect(e, this); d.transfer = e.transfer ?? false; this.effects.set(d.id, d); }
      this.system.activities ??= {};
    }
    get actor() { return this.parent; }
  }

  // World Items directory (game.items) with the static create/delete used by the module.
  Item.createDocuments = async (list = [], options = {}) => list.map((d) => {
    const data = deepClone(d);
    if (!options.keepId) delete data._id;
    const doc = new Item(data, null);
    game.items.set(doc.id, doc);
    return doc;
  });
  Item.deleteDocuments = async (ids = []) => ids.map((id) => { const d = game.items.get(id); game.items.delete(id); return d; });
  const Folder = { create: async (data) => { const f = { id: randomID(), ...data }; game.folders.set(f.id, f); return f; } };

  class Actor extends EmbeddedOwner {
    static async deleteDocuments(ids) {
      return Promise.all(ids.map(id => game.actors.get(id).delete()));
    }
    static documentName = "Actor";
    constructor(data = {}) {
      const items = data.items ?? [], effects = data.effects instanceof Collection ? [] : data.effects ?? [];
      super({ type: "character", name: "Actor", ...data, items: undefined, effects: undefined });
      this.items = new Collection();
      this.effects = new Collection();
      this.system = mergeObject({
        abilities: Object.fromEntries(["str", "dex", "con", "int", "wis", "cha"].map((k) => [k, { value: 10, mod: 0 }])),
        attributes: { hp: { value: 50, max: 50, temp: 0 }, exhaustion: 0, prof: 2, ac: { value: 15 } },
        details: { level: 5 }
      }, data.system ?? {}, { inplace: false });
      for (const i of items) { const d = new Item(i, this); this.items.set(d.id, d); }
      for (const e of effects) { const d = new ActiveEffect(e, this); this.effects.set(d.id, d); }
      this.prepare();
    }
    prepare() {
      for (const a of Object.values(this.system.abilities)) a.mod = Math.floor((Number(a.value) - 10) / 2);
    }
    get isToken() { return false; }
    getActiveTokens() { return []; }
    getRollData() { return { ...deepClone(this.system), flags: deepClone(this.flags) }; }
    *allApplicableEffects() { yield* this.effects; for (const i of this.items) yield* i.effects; }
  }

  /**
   * Scripted dice. Evaluates sums of dice terms (NdM, with kh/kl/khN/klN), flat numbers, parentheses and
   * * / floor ceil round min max; [flavor] tags are ignored. Each die takes the next scripted value (env.dice), else
   * the die's average rounded up. A formula it cannot read falls back to the dice only (the old behaviour).
   */
  class Roll {
    constructor(formula, data = {}) { this.formula = String(formula ?? ""); this.data = data; this.terms = []; this.options = {}; }
    async evaluate() { return this.evaluateSync(); }
    evaluateSync() {
      const results = [];
      const groups = [];
      // env.randomDice (tools/emulator): unscripted dice roll at random instead of taking the average.
      const take = (faces) => (dice.length ? dice.shift() : env.randomDice ? 1 + Math.floor(Math.random() * faces) : Math.ceil(faces / 2));
      const expr = this.formula.replace(/\[[^\]]*\]/g, "").replace(/@([\w.-]*\w)/g, (_, k) => String(Number(getProperty(this.data, k)) || 0));
      let parsed;
      try {
        let pos = 0;
        const peek = () => expr.slice(pos).match(/^\s*/)[0].length + pos;
        const eat = (re) => { const at = peek(); const m = expr.slice(at).match(re); if (!m) return null; pos = at + m[0].length; return m; };
        const fns = { floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, min: Math.min, max: Math.max };
        const primary = () => {
          const group = () => { const v = sum(); if (!eat(/^\)/)) throw Error("paren"); return v; };
          // Foundry's ParentheticalTerm: «(2 + 3)d8» and «4d(6 + 2)» roll like «5d8» and «4d8».
          const pool = (n, m) => {
            const rolled = Array.from({ length: Math.max(0, Math.floor(n)) }, () => ({ result: take(m), active: true }));
            groups.push({ faces: m, number: rolled.length, results: rolled, get total() { return rolled.filter((r) => r.active).reduce((a, r) => a + r.result, 0); } });
            results.push(...rolled);
            return rolled.reduce((a, r) => a + r.result, 0);
          };
          if (eat(/^\(/)) { const v = group(); if (!eat(/^d(?=[\d(])/i)) return v; return pool(v, eat(/^\(/) ? group() : Number(eat(/^\d+/)[0])); }
          const open = eat(/^(\d*)d\(/i);
          if (open) return pool(Number(open[1] || 1), group());
          let m = eat(/^(floor|ceil|round|abs|min|max)\(/);
          if (m) { const args = [sum()]; while (eat(/^,/)) args.push(sum()); if (!eat(/^\)/)) throw Error("fn"); return fns[m[1]](...args); }
          m = eat(/^(\d*)d(\d+)(?:r<=(\d+))?(k[hl]\d*)?(?:min(\d+))?(?:max(\d+))?/i);
          if (m) { const [low] = m.splice(3, 1); m.low = Number(low) || 0; }
          if (m) {
            const n = Number(m[1] || 1), faces = Number(m[2]);
            // r<=N: a die at N or under rolls once more and keeps the second result.
            const one = () => { const v = take(faces); return v <= m.low ? take(faces) : v; };
            const rolled = Array.from({ length: n }, () => ({ result: Math.min(Number(m[5]) || Infinity, Math.max(Number(m[4]) || 0, one())), active: true }));
            if (m[3]) {
              const keep = Number(m[3].slice(2)) || 1, low = /kl/i.test(m[3]);
              const order = [...rolled].sort((a, b) => (low ? a.result - b.result : b.result - a.result));
              order.slice(keep).forEach((r) => { r.active = false; r.discarded = true; });
            }
            groups.push({ faces, number: n, results: rolled, get total() { return rolled.filter((r) => r.active).reduce((a, r) => a + r.result, 0); } });
            results.push(...rolled);
            return rolled.filter((r) => r.active).reduce((a, r) => a + r.result, 0);
          }
          m = eat(/^\d+(?:\.\d+)?/);
          if (m) return Number(m[0]);
          if (eat(/^-/)) return -primary();
          if (eat(/^\+/)) return primary();
          throw Error("token");
        };
        const product = () => { let v = primary(); for (;;) { if (eat(/^\*/)) v *= primary(); else if (eat(/^\//)) v /= primary(); else return v; } };
        const sum = () => { let v = product(); for (;;) { if (eat(/^\+/)) v += product(); else if (eat(/^-/)) v -= product(); else return v; } };
        const v = sum();
        if (peek() !== expr.length) throw Error("trailing");
        parsed = v;
      } catch { parsed = null; }
      // Foundry's dice only know + - * / % and functions: «||», «?» or a word in a formula is an error of the roll (tools/emulator).
      if (parsed === null && env.strictRolls && expr.trim()) throw new Error(`Unresolved formula "${this.formula}"`);
      if (parsed === null) {
        // Unreadable formula: dice only, as before.
        const m = /(\d*)d(\d+)/.exec(this.formula);
        const n = m ? Number(m[1] || 1) : 0, faces = m ? Number(m[2]) : 20;
        results.length = 0; groups.length = 0;
        const rolled = Array.from({ length: n }, () => ({ result: take(faces), active: true }));
        results.push(...rolled);
        groups.push({ faces, number: n, results: rolled, get total() { return rolled.reduce((a, r) => a + r.result, 0); } });
        parsed = rolled.reduce((a, r) => a + r.result, 0) + (m ? 0 : Number(this.formula) || 0);
      }
      this.dice = groups.length ? groups : [{ results: [], total: 0 }];
      this.total = parsed;
      this._evaluated = true;
      return this;
    }
    get isCritical() { const d = this.dice?.[0]; return d?.faces === 20 && d.results.some((r) => r.active && r.result === 20); }
    get isFumble() { const d = this.dice?.[0]; return d?.faces === 20 && d.results.some((r) => r.active && r.result === 1); }
    async toMessage(data) { chat.push({ roll: this, ...data }); return data; }
  }
  const ChatMessage = { create: async (d) => { chat.push(d); return d; }, getSpeaker: ({ actor } = {}) => ({ alias: actor?.name }), getSpeakerActor: (speaker) => game.actors?.get?.(speaker?.actor) ?? null };

  const settingsStore = new Map();
  const settings = {
    register(mod, key, cfg) { if (settingsStore.has(`${mod}.${key}`)) return;
      const boot = { importedVersion: env.jjk?.DATA_VERSION, lastSeenVersion: "test", creatureVersion: Infinity };
      settingsStore.set(`${mod}.${key}`, overrides[key] ?? boot[key] ?? cfg.default); },
    registerMenu() {},
    get(mod, key) { return settingsStore.get(`${mod}.${key}`); },
    async set(mod, key, v) { settingsStore.set(`${mod}.${key}`, v); return v; }
  };

  const actors = new Collection();
  const moduleEntry = { id: "jjk5e", active: true, version: "test", api: null };
  const game = {
    system: { id: "dnd5e", version: "5.3.3" },
    release: { generation: 13 },
    user, users: Object.assign(new Collection([[user.id, user]]), { activeGM: user }),
    settings, actors, scenes: new Scenes(), combats: new Collection(), packs: new Collection(), items: new Collection(), folders: new Collection(),
    i18n: { lang: "en", has: () => false, localize: (k) => k, format: (k) => k },
    modules: new Map([["jjk5e", moduleEntry], ["midi-qol", { id: "midi-qol", active: true }], ["dae", { id: "dae", active: true }]]),
    combat: null, socket: { on() {}, emit() {} }, keybindings: { register() {} }
  };
  const ui = { notifications: { info: (m) => notes.push(["info", m]), warn: (m) => notes.push(["warn", m]), error: (m) => notes.push(["error", m]) } };
  const foundry = {
    utils: { getProperty, setProperty, hasProperty: (o, k) => getProperty(o, k) !== undefined, deepClone, mergeObject, expandObject, randomID, debounce: (fn) => fn,
      isNewerVersion: (a, b) => String(a) > String(b), escapeHTML: (s) => String(s), flattenObject: (o) => o },
    data: { operators: { ForcedReplacement: { create: (value) => ({ __forced: true, value }) } } },
    applications: { api: { ApplicationV2: class { constructor(o = {}) { this.options = o; } render() { this.rendered = true; return this; } close() {} bringToFront() {} }, HandlebarsApplicationMixin: (B) => B,
      DialogV2: { confirm: async () => (prompts.length ? prompts.shift() : true), prompt: async () => (prompts.length ? prompts.shift() : null),
        wait: async () => (prompts.length ? prompts.shift() : null) } } },
    documents: {}
  };
  const CONFIG = { queries: {}, Folder: { documentClass: null }, ActiveEffect: { documentClass: ActiveEffect }, Item: { documentClass: Item },
    Actor: { documentClass: Actor }, ChatMessage: { documentClass: ChatMessage }, statusEffects: [], DND5E: {} };

  const { eye, caught } = watch();
  const context = {
    console: eye, setTimeout: (fn) => { track(Promise.resolve().then(fn)); return 0; }, clearTimeout() {}, setInterval() { return 0; }, clearInterval() {},
    structuredClone, Hooks, game, ui, foundry, CONFIG, Roll, ChatMessage, Actor, Item, ActiveEffect,
    canvas: null, document: { createElement: () => ({ addEventListener() {}, classList: { add() {} } }), querySelector: () => null },
    fromUuid: async (u) => findByUuid(u), fromUuidSync: (u) => findByUuid(u),
    dnd5e: { utils: { simplifyBonus: (f, d) => {
      const text = String(f).replace(/@([\w.]+)/g, (_, p) => getProperty(d, p) ?? 0);
      if (Number.isFinite(Number(text))) return Number(text);
      // Plain arithmetic with floor/ceil/min/max, like the deterministic formulas dnd5e simplifies.
      if (!/^[\d\s+\-*/().,]*(?:(?:floor|ceil|min|max)[\d\s+\-*/().,]*)*$/.test(text)) return 0;
      try { return Number(Function("floor", "ceil", "min", "max", `return (${text});`)(Math.floor, Math.ceil, Math.min, Math.max)) || 0; }
      catch { return 0; }
    } } },
    fetch: async () => ({ ok: false }), CONST: {}, Dialog: class {}, FormApplication: class {}, Application: class {}
  };
  CONFIG.Folder.documentClass = Folder;
  Actor.create = async (data) => { const a = new Actor(deepClone(data)); actors.set(a.id, a); return a; };
  game.packs.set("jjk5e.jjk5e-techniques", { getIndex: async () => [], getDocument: async () => null });
  context.globalThis = context;
  function findByUuid(u) {
    for (const a of actors) {
      if (a.uuid === u) return a;
      for (const e of a.effects ?? []) if (e.uuid === u) return e;
      for (const i of a.items) {
        if (i.uuid === u) return i;
        for (const e of i.effects ?? []) if (e.uuid === u) return e;
      }
    }
    for (const i of game.items ?? []) if (i.uuid === u) return i;
    for (const scene of game.scenes) for (const token of scene.tokens ?? []) if (token.uuid === u) return token;
    return null;
  }

  const env = { caught, context, game, Hooks, hooks, chat, dice, notes, prompts, errors: [], Actor, Item, ActiveEffect, fire,
    /** `inside`: called from work that a hook may itself be waiting for, so it does not wait for that hook for ever. */
    async settle(inside = false) {
      const tick = () => new Promise((r) => setImmediate(r)), some = async () => { for (let n = 0; n < 20; n++) await tick(); };
      // Hooks that do not return their promise still finish within a few macrotasks.
      for (let i = 0; i < 30; i++) { const all = Promise.allSettled([...pending]); await (inside === true ? Promise.race([all, some()]) : all); await tick(); }
    },
    addActor(data) { const a = new Actor(data); actors.set(a.id, a); return a; },
    async combatRound(round, combat = {}) {
      const doc = { round, combatants: [], ...combat };
      if (doc.id && !game.combats.get(doc.id)) game.combats.set(doc.id, doc);   // a live combat, as in game.combats
      await fire("updateCombat", doc, { round }, {}, user.id); await env.settle();
    },
  };

  context.__rules = rules;
  context.__namesEs = namesEs;
  context.__expose = (o) => { env.jjk = o; };
  vm.createContext(context);
  if (load) (moduleScript ??= compileModule()).runInContext(context);
  env.boot = async () => { for (const h of ["init", "setup", "ready"]) await Hooks.run(h); await env.settle(); };
  return env;
}


// Compile source once per Node process. Actors, settings, hooks and module closures stay in each world's own realm.
let moduleScript;
/** Rules that only a part of jjk5e.js uses (tests/harness/source.mjs). */
const PART_RULES = PARTS.map((file) => /^import \{([^}]+)\} from "\.\/jjk5e-rules\.mjs";$/m.exec(fs.readFileSync(path.join(ROOT, "scripts", file), "utf8"))?.[1] ?? "");
function compileModule() {
  let src = fs.readFileSync(path.join(ROOT, "scripts/jjk5e.js"), "utf8");
  const main = src;
  src = src.replace(/^import \{([^}]+)\} from "\.\/jjk5e-rules\.mjs";\r?$/m, (_, names) => `const {${[...new Set([names, ...PART_RULES].join(",").split(",").map((n) => n.trim()).filter(Boolean))].join(", ")}} = __rules;`);
  src = src.replace(/^import \{([^}]+)\} from "\.\/jjk-technique-names-es\.mjs";\r?$/m, (_, names) => `const {${names}} = __namesEs;`);
  src = src.replace(/^import (?:\{[^}]+\} from )?"(\.\/jjk5e-(?:hook-bus|turns|anim-data|vow-data|trial-rules|roll-rules|health-rules|ce-engine|creativity|inspiration|mindsets|domain-lifecycle|integrations|summon-engine|vow-engine|breakthrough-engine|barrier-engine|technique-passives|insect-storage|generators|chaos|character-tools|compat|transfiguration|clone-rules|hard-rules|bg3-bridge|technique-notes|notify|body|love-hands|save-edges|feat-rules|feat-wiring|infinity|ritual|blood-bags|technique-rules|table-rules|table-wiring|limit-rules|limit-wiring|output-wiring|output-engine|operations|payoffs|props|rescues|stars|companions|lastcalls|handiwork|sheet-wiring|save-margins|fate|advanced|extras|shadows|vengeful|uzumaki|space-light|minions|damage-rules|seance|outcomes|contests|mastery|centipede|finishers|ink-forms|shade|gravity|reversals|followups|energy-trait|picks|conjured|semi-tools|soul|inversion|grit|gear|encore|standing|details|retired|rewind|cards|leftovers|renew|feat-gain|feat-choices|feat-steps|reactions|moments-data|places|zones|field-rules|aim|arcana|oddities|minds|shadow-realm|corrections|openings|circuits|quicken|crafts|creator|table-tools|updates|animations|vow-desk|domain-field|domain-space|domain-desk|managers|transfigured|shadows-trials|clash-offer|content-tables|corruption|spirits|rulings|base|rct-lookup|areas|feat-fit|technique-numbers)\.mjs)";\r?$/gm,
    (_, file) => fs.readFileSync(path.join(ROOT, "scripts", file), "utf8").replace(/^import \{[^}]+\} from "(\.\/jjk5e-[\w-]+\.mjs)";\n/gm, (_line, inner) =>
      // A module used only by another module comes in with it; the ones jjk5e.js also imports are already there.
      (main.includes(`"${inner}";`) ? "" : `${fs.readFileSync(path.join(ROOT, "scripts", inner), "utf8")}\n`)).replace(/^export /gm, "")
      // Everything shares one scope here: what jjk5e.js hands over to its parts is already in sight.
      .replace(/^let [\w$, ]+;\nfunction (link\w+)\(d\) \{ \(\{[^}]*\} = d\); \}$/gm, "function $1() {}"));
  const names = [...src.matchAll(/^(?:async )?function (\w+)|^const (\w+) =/gm)].map((m) => m[1] ?? m[2]);
  for (const [, binding] of src.matchAll(/^const \{\s*([\w,\s]+)\} = create(?:CEEngine|Integrations|DomainLifecycle)\(/gm)) {
    names.push(...binding.split(",").map(name => name.trim()).filter(Boolean));
  }
  src += `\n;__expose({${names.join(",")}});`;
  return new vm.Script(src,{filename:"jjk5e.js"});
}
