/**
 * What the module uses of Foundry and Calendaria besides actors (3.61): roll tables that draw, macros that run and a calendar with notes.
 * installWorldDocuments runs with every world. installCalendaria is asked for: it marks Calendaria as active, as its 1.5 answers.
 */
import vm from "node:vm";

export function installWorldDocuments(env) {
  const { context: ctx, game } = env, id = () => ctx.foundry.utils.randomID(), copy = (x) => structuredClone(x), Base = game.items.constructor;
  game.macros ??= new Base();
  game.tables ??= new Base();
  const listed = (rows) => new Base(rows.map((r) => [r.id, r]));
  class WorldDocument {
    constructor(data = {}) { const { _id, ...rest } = copy(data); Object.assign(this, rest); Object.defineProperty(this, "id", { value: _id ?? id(), enumerable: true }); this._id = this.id; this.flags ??= {}; }
    get documentName() { return this.constructor.documentName; }
    get uuid() { return this.pack ? `Compendium.${this.pack}.${this.documentName}.${this.id}` : `${this.documentName}.${this.id}`; }
    get isOwner() { return game.user.isGM || Number(this.ownership?.[game.user.id] ?? this.ownership?.default ?? 0) >= 3 || this.author === game.user.id; }
    getFlag(scope, key) { return this.flags?.[scope]?.[key]; }
    toObject() { const { pack: _pack, ...rest } = this; return copy({ ...rest, ...(this.results ? { results: [...this.results].map(({ id: _i, ...r }) => r) } : {}) }); }
    async update(changes = {}) { ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(copy(changes))); return this; }
    async delete() { this.constructor.shelf().delete(this.id); return this; }
    static async create(data, options) { const [doc] = await this.createDocuments([data], options); return doc; }
    static async createDocuments(list = [], { keepId = false } = {}) { return list.map((data) => { const { _id, ...rest } = copy(data), doc = new this({ ...rest, ...(keepId ? { _id } : {}), author: game.user.id }); this.shelf().set(doc.id, doc); return doc; }); }
    static async deleteDocuments(ids = []) { return ids.map((key) => { const doc = this.shelf().get(key); this.shelf().delete(key); return doc; }).filter(Boolean); }
  }
  class RollTable extends WorldDocument {
    static documentName = "RollTable";
    static shelf() { return game.tables; }
    constructor(data) { super(data); this.results = listed([...(data.results ?? [])].map((r) => ({ ...copy(r), id: r._id ?? id() }))); }
    /** As Foundry: the rows whose range holds the total, that were not drawn before. */
    getResultsForRoll(total) { return [...this.results].filter((r) => !r.drawn && Number.isInteger(r.range?.[0]) && total >= r.range[0] && total <= r.range[1]); }
    async roll({ roll } = {}) { const made = roll ?? await new ctx.Roll(this.formula).evaluate(); return { roll: made, results: this.getResultsForRoll(made.total) }; }
    async draw({ roll, displayChat = true } = {}) {
      const out = await this.roll({ roll });
      if (this.replacement === false && !this.pack) for (const r of out.results) r.drawn = true;
      if (displayChat && out.results.length) await ctx.ChatMessage.create({ flavor: `Draws from ${this.name}`, content: out.results.map((r) => `<p>${r.name ?? r.description ?? r.text ?? ""}</p>`).join(""), rolls: [out.roll] });
      return out;
    }
  }
  class Macro extends WorldDocument {
    static documentName = "Macro";
    static shelf() { return game.macros; }
    /** A script macro is an asynchronous function with these names, run in the page. */
    async execute(scope = {}) {
      if (this.type !== "script") return ctx.ChatMessage.create({ content: this.command });
      const run = vm.runInContext(`(async function (speaker, actor, token, character, scope) { ${this.command}\n})`, ctx), actor = scope.actor ?? game.user.character ?? null;
      return run.call(this, { alias: actor?.name }, actor, scope.token ?? null, game.user.character ?? null, scope);
    }
  }
  Object.assign(ctx, { RollTable, Macro });
  if (ctx.foundry.documents) Object.assign(ctx.foundry.documents, { RollTable, Macro });
  if (ctx.CONFIG) { ctx.CONFIG.RollTable = { ...(ctx.CONFIG.RollTable ?? {}), documentClass: RollTable }; ctx.CONFIG.Macro = { ...(ctx.CONFIG.Macro ?? {}), documentClass: Macro }; }
  // Foundry keeps the definition of every registered setting in game.settings.settings.
  if (!game.settings.settings) {
    const defined = new Map(), register = game.settings.register;
    game.settings.settings = defined;
    game.settings.register = function (scope, key, data) { defined.set(`${scope}.${key}`, { ...data, namespace: scope, key, id: `${scope}.${key}` }); return register.call(this, scope, key, data); };
  }
  // Whoever is at the keyboard: the emulator changes game.user when the client is the player's.
  const hotbar = (user) => { user.hotbar ??= {}; user.assignHotbarMacro = async (macro, slot) => { const n = Number(slot); if (!Number.isInteger(n) || n < 1 || n > 50) throw new Error("Invalid Hotbar slot requested"); if (macro) user.hotbar[n] = macro.id; else delete user.hotbar[n]; return user; }; };
  return { RollTable, Macro, hotbar };
}

const MONTHS = [["January", 31], ["February", 28], ["March", 31], ["April", 30], ["May", 31], ["June", 30], ["July", 31], ["August", 31], ["September", 30], ["October", 31], ["November", 30], ["December", 31]], DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SLOTS = ["hudDate", "miniCalHeader", "bigCalHeader", "bigCalWeekHeader", "bigCalYearHeader", "bigCalYearLabel", "timekeeperDate", "chatTimestamp", "noteViewerDate", "cinematicDate"];
/** The part of Calendaria 1.5 that the module calls. Dates are 1-based outside and 0-based inside, as there. */
export function installCalendaria(env) {
  const { context: ctx, game } = env, shelf = new Map(), notes = new Map(), copy = (x) => structuredClone(x), key = "calendaria";
  const calendar = (data) => ({ ...copy(data), id: data.metadata?.id ?? data.id, toObject() { const { toObject: _t, ...rest } = this; return copy(rest); } });
  shelf.set("gregorian", calendar({ name: "Gregorian", metadata: { id: "gregorian" }, dateFormats: { short: "D MMM", long: "D MMMM, YYYY" }, years: { yearZero: 0 },
    months: { values: Object.fromEntries(MONTHS.map(([name, days], i) => [`m${i}`, { name, abbreviation: name.slice(0, 3), ordinal: i + 1, days }])) }, days: { values: Object.fromEntries(DAYS.map((name, i) => [`d${i}`, { name, abbreviation: name.slice(0, 3), ordinal: i + 1 }])) } }));
  let active = "gregorian", now = { year: 2026, month: 1, day: 1, hour: 8, minute: 0, second: 0 };
  game.modules.set(key, { id: key, active: true, title: "Calendaria", version: "1.5.0" });
  game.settings.register(key, "displayFormats", { scope: "world", type: Object, default: Object.fromEntries(SLOTS.map((slot) => [slot, { gm: "long", player: "long" }])) });
  const page = (note) => note && { id: note.id, name: note.name, calendarId: note.calendarId, flagData: { ...copy(note.data), startDate: { year: note.data.startDate.year, month: note.data.startDate.month + 1, day: note.data.startDate.dayOfMonth + 1 } } };
  const CalendarManager = {
    async createCustomCalendar(id, definition) { const own = id.startsWith("custom-") ? id : `custom-${id}`; if (shelf.has(own)) return null; const made = calendar({ ...copy(definition), metadata: { ...definition.metadata, id: own, isCustom: true } }); shelf.set(own, made); return made; },
    async updateCustomCalendar(id, changes) { if (!shelf.has(id) || !id.startsWith("custom-")) return null; const made = calendar(changes); shelf.set(id, made); return made; },
    async deleteCustomCalendar(id) { return id.startsWith("custom-") && shelf.delete(id); }
  };
  const NoteManager = { async updateNote(id, { noteData } = {}) { const note = notes.get(id); if (!note) return null; Object.assign(note.data, copy(noteData)); return page(note); } };
  const api = {
    getCalendar: (id) => shelf.get(id) ?? null, getActiveCalendar: () => shelf.get(active) ?? null,
    async setActiveCalendar(id, { useCalendarDefaults = false } = {}) { if (!shelf.has(id) || !game.user.isGM) return false; active = id; if (useCalendarDefaults) await game.settings.set(key, "displayFormats", Object.fromEntries(SLOTS.map((slot) => [slot, { gm: "calendarDefault", player: "calendarDefault" }]))); return true; },
    getCurrentDateTime: () => ({ ...now }), async setDateTime(date) { if (game.user.isGM) now = { ...now, ...copy(date) }; return game.time?.worldTime ?? 0; },
    getAllNotes: () => [...notes.values()].map(page), getNote: (id) => page(notes.get(id)) ?? null,
    async createNote({ name, startDate, allDay = true, visibility = "visible", icon, color }) { const note = { id: ctx.foundry.utils.randomID(), name, calendarId: active, data: { allDay, visibility, icon, color, startDate: { year: startDate.year, month: (startDate.month ?? 1) - 1, dayOfMonth: (startDate.day ?? 1) - 1, hour: 0, minute: 0 } } }; notes.set(note.id, note); return page(note); }
  };
  ctx.CALENDARIA = { api, managers: { CalendarManager, NoteManager } };
  return { ready: () => env.Hooks.callAll("calendaria.ready", ctx.CALENDARIA), api, shelf, notes };
}
