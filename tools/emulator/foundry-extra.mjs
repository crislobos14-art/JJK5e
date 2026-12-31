/**
 * Foundry pieces the advancement and Midi layers need: the module's compendiums read from data/*.json (index,
 * getDocument, fromUuid of "Compendium.jjk5e.<pack>.<Type>.<id>"), game.items.fromCompendium, and a scene with
 * tokens (TokenDocument + Token placeable) so actors can be targeted. Nothing is drawn. `canvas` stays null until
 * openCanvas(), which adds what the module reads from it: grid distances, placeables, targets and token creation.
 */
import fs from "node:fs";
import path from "node:path";


const METRES = globalThis.process?.env?.JJK_GRID === "m";
export function installFoundryExtra(env, { ROOT, MANIFEST }) {
  const { context: ctx, game, Actor, Item } = env;
  const { Collection } = collectionOf(game);

  /* -------------------------------------------- compendiums */

  class EmuPack {
    constructor(meta) {
      this.metadata = { ...meta, id: `${MANIFEST.id}.${meta.name}`, packageName: MANIFEST.id, packageType: "module" };
      this.collection = this.metadata.id;
      this.documentName = meta.type;
      this.title = meta.label;
      this.locked = true;
      this.index = new Collection();
      this.folders = new Collection();
      this._docs = null;
    }
    get file() { return path.join(ROOT, "data", `${this.metadata.name}.json`); }
    _load() {
      if (this._docs) return this._docs;
      this._docs = new Map();
      if (!fs.existsSync(this.file)) return this._docs;
      const raw = JSON.parse(fs.readFileSync(this.file, "utf8"));
      for (const data of raw.documents ?? raw) this._docs.set(data._id, data);
      for (const data of this._docs.values()) this.index.set(data._id, { _id: data._id, name: data.name, type: data.type, img: data.img,
        uuid: `Compendium.${this.collection}.${this.documentName}.${data._id}`, system: data.system, flags: data.flags, folder: data.folder });
      return this._docs;
    }
    async getIndex() { this._load(); return this.index; }
    getUuid(id) { return `Compendium.${this.collection}.${this.documentName}.${id}`; }
    get(id) { return this.getDocumentSync(id); }
    getDocumentSync(id) {
      const data = this._load().get(id);
      if (!data) return null;
      const pack = this, uuid = this.getUuid(id);
      let doc;
      if (this.documentName === "Item") doc = new Item(structuredClone(data), null);
      else if (this.documentName === "Actor") doc = new Actor(structuredClone(data));
      else if (env.documents?.[this.documentName]) { doc = new env.documents[this.documentName](structuredClone(data)); doc.pack = pack.collection; return doc; }
      else doc = { ...structuredClone(data), id: data._id, documentName: this.documentName, toObject() { const o = { ...this }; delete o.pack; return structuredClone(o); } };
      Object.defineProperty(doc, "uuid", { value: uuid, configurable: true });
      Object.defineProperty(doc, "pack", { value: pack.collection, configurable: true });
      Object.defineProperty(doc, "compendium", { value: pack, configurable: true });
      doc.prepare?.();
      return doc;
    }
    async getDocument(id) { return this.getDocumentSync(id); }
    async getDocuments(query = {}) {
      const ids = query._id?.$in ?? [...this._load().keys()];
      return ids.map((id) => this.getDocumentSync(id)).filter(Boolean);
    }
    get contents() { return [...this._load().keys()].map((id) => this.getDocumentSync(id)); }
    get size() { return this._load().size; }
    configure() {} render() {}
  }
  /** A compendium of the world: empty until documents are created with `{ pack }`. */
  class WorldPack extends EmuPack {
    constructor(meta) { super(meta); this.metadata = { ...meta, id: `world.${meta.name}`, packageName: "world", packageType: "world" }; this.collection = this.metadata.id; this.locked = false; this._docs = new Map(); }
    put(list, { keepId = false } = {}) {
      if (this.locked) throw new Error(`You may not create documents in the locked compendium "${this.collection}"`);
      return list.map((data) => { const _id = keepId && data._id ? data._id : ctx.foundry.utils.randomID(), row = { ...structuredClone(data), _id };
        this._docs.set(_id, row); this.index.set(_id, { _id, name: row.name, type: row.type, img: row.img, uuid: this.getUuid(_id), system: row.system, flags: row.flags, folder: row.folder }); return row; });
    }
    drop(ids) { for (const id of ids) { this._docs.delete(id); this.index.delete(id); } return ids; }
    async configure(o = {}) { if ("locked" in o) this.locked = o.locked; }
    async setFolder(folder) { this.folder = folder; }
  }
  /** `{ pack }` in createDocuments and deleteDocuments writes in that compendium, as in Foundry. */
  function intoPacks(Cls, folders = false) {
    const create = Cls.createDocuments, drop = Cls.deleteDocuments;
    Cls.createDocuments = async (list = [], options = {}) => { const pack = options.pack && game.packs.get(options.pack);
      if (!pack) return create ? create.call(Cls, list, options) : Promise.all(list.map((data) => Cls.create(data)));
      if (!folders) return pack.put(list, options);
      return list.map((data) => { const row = { ...structuredClone(data), id: data._id }; pack.folders.set(row.id, row); return row; }); };
    Cls.deleteDocuments = async (ids = [], options = {}) => { const pack = options.pack && game.packs.get(options.pack); if (!pack) return drop?.call(Cls, ids, options); if (folders) for (const id of ids) pack.folders.delete(id); else pack.drop(ids); return ids; };
    return Cls;
  }
  ctx.CompendiumCollection = { createCompendium: async (meta) => { const pack = new WorldPack(meta); game.packs.set(pack.collection, pack); return pack; } };
  for (const type of ["Item", "RollTable", "Macro", "JournalEntry"]) { const known = ctx.CONFIG?.[type]?.documentClass ?? ctx[type]; const Cls = intoPacks(known ?? { documentName: type }); if (!known) ctx.CONFIG[type] = { ...(ctx.CONFIG[type] ?? {}), documentClass: Cls }; }
  intoPacks(ctx.CONFIG.Folder.documentClass, true);

  game.packs.clear?.();
  for (const meta of MANIFEST.packs) game.packs.set(`${MANIFEST.id}.${meta.name}`, new EmuPack(meta));

  const COMPENDIUM = /^Compendium\.([^.]+)\.([^.]+)\.(\w+)\.([^.]+)((?:\.\w+\.[^.]+)*)$/;
  function fromCompendium(uuid) {
    const m = COMPENDIUM.exec(String(uuid));
    if (!m) return undefined;
    const pack = game.packs.get(`${m[1]}.${m[2]}`);
    let doc = pack?.getDocumentSync(m[4]) ?? null;
    // Embedded parts (".Item.<id>", ".ActiveEffect.<id>") inside a compendium document.
    for (const [, type, id] of (m[5] ?? "").matchAll(/\.(\w+)\.([^.]+)/g)) {
      const coll = type === "Item" ? doc?.items : type === "ActiveEffect" ? doc?.effects : null;
      doc = coll?.get?.(id) ?? null;
    }
    return doc;
  }
  const baseFromUuid = ctx.fromUuid, baseFromUuidSync = ctx.fromUuidSync;
  ctx.fromUuid = async (uuid, options) => { const c = fromCompendium(uuid); return c !== undefined ? c : baseFromUuid(uuid, options); };
  ctx.fromUuidSync = (uuid, options) => { const c = fromCompendium(uuid); return c !== undefined ? c : baseFromUuidSync(uuid, options); };
  ctx.foundry.utils.parseUuid ??= (uuid) => { const m = COMPENDIUM.exec(String(uuid)); return m ? { collection: game.packs.get(`${m[1]}.${m[2]}`), id: m[4], type: m[3] } : { id: String(uuid).split(".").at(-1) }; };

  game.items.fromCompendium = (doc, { keepId = false, clearFolder = true } = {}) => {
    const data = doc.toObject ? doc.toObject() : structuredClone(doc);
    if (!keepId) delete data._id;
    if (clearFolder) delete data.folder;
    data._stats = { ...(data._stats ?? {}), compendiumSource: doc.uuid };
    return data;
  };
  game.actors.fromCompendium = game.items.fromCompendium;

  /* -------------------------------------------- chat messages as documents */

  game.messages ??= new Collection();
  let msgN = 0;
  const ChatMessage = ctx.ChatMessage;
  class EmuChatMessage {
    constructor(data) {
      Object.assign(this, structuredCloneSafe(data));
      this._id = `emuMsg${String(++msgN).padStart(10, "0")}`;
      this.flags ??= {};
      this.author = game.user; this.timestamp = Date.now();
      // RollMessageData: `system.origin` is a ForeignDocumentField, so what is an id in the data is the message itself once it exists.
      const from = this.system?.origin;
      if (typeof from === "string") Object.defineProperty(this.system, "origin", { get: () => game.messages.get(from) ?? null, enumerable: true, configurable: true });
    }
    get id() { return this._id; }
    get uuid() { return `ChatMessage.${this.id}`; }
    get documentName() { return "ChatMessage"; }
    get isOwner() { return true; }
    get isAuthor() { return true; }
    get visible() { return true; }
    get rolls() { return this._rolls ?? (this.roll ? [this.roll] : []); }
    set rolls(v) { this._rolls = v; }
    getFlag(s, k) { return ctx.foundry.utils.getProperty(this.flags, `${s}.${k}`); }
    async setFlag(s, k, v) { return this.update({ [`flags.${s}.${k}`]: v }); }
    async unsetFlag(s, k) { const o = this.flags?.[s]; if (o) delete o[k]; return this; }
    async update(changes = {}) {
      ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(changes));
      env.Hooks.callAll("updateChatMessage", this, changes, {}, game.user.id);
      return this;
    }
    // dnd5e ChatMessage5e: the documents a card came from.
    getAssociatedActivity() { const f = this.system?.activity ?? this.flags?.dnd5e?.activity; return f?.id ? this.getAssociatedItem()?.system.activities?.get?.(f.id) ?? null : null; }
    getAssociatedItem() { const uuid = this.system?.item?.uuid ?? this.flags?.dnd5e?.item?.uuid; return uuid ? ctx.fromUuidSync(uuid) : null; }
    getOriginatingMessage() { return this.system?.origin ?? game.messages.get(this.flags?.dnd5e?.originatingMessage) ?? this; }
    getAssociatedActor() { return this.getAssociatedItem()?.actor ?? null; }
    async delete() { game.messages.delete(this.id); env.Hooks.callAll("deleteChatMessage", this, {}, game.user.id); return this; }
    toObject() { const o = { ...this }; delete o.author; if (o.system) o.system = { ...o.system, ...(o.system.origin?.id ? { origin: o.system.origin.id } : {}) }; return structuredCloneSafe(o); }
  }
  function structuredCloneSafe(o) {
    const out = {};
    for (const [k, v] of Object.entries(o ?? {})) { try { out[k] = structuredClone(v); } catch { out[k] = v; } }
    return out;
  }
  ChatMessage.create = async (data = {}, options = {}) => {
    if (env.Hooks.call("preCreateChatMessage", data, options, game.user.id) === false) return undefined;
    const msg = new EmuChatMessage(data);
    game.messages.set(msg.id, msg);
    env.chat.push(msg);
    env.Hooks.callAll("createChatMessage", msg, options, game.user.id);
    return msg;
  };
  ChatMessage.implementation = ChatMessage;
  const fromUuidPrev = ctx.fromUuid, fromUuidSyncPrev = ctx.fromUuidSync;
  const message = (uuid) => (/^ChatMessage\.([^.]+)$/.exec(String(uuid)) ? game.messages.get(String(uuid).split(".")[1]) ?? null : undefined);
  // dnd5e activities are pseudo-documents: <item uuid>.Activity.<id> resolves through their item.
  const activityOf = (item, uuid) => { const id = /\.Activity\.([^.]+)$/.exec(String(uuid ?? ""))?.[1]; return id ? item?.system?.activities?.get?.(id) ?? null : undefined; };
  const parentUuid = (uuid) => String(uuid ?? "").replace(/\.Activity\.[^.]+$/, "");
  ctx.fromUuid = async (uuid, o) => { const m = message(uuid); return m !== undefined ? m : parentUuid(uuid) !== uuid && uuid ? activityOf(await ctx.fromUuid(parentUuid(uuid), o), uuid) : fromUuidPrev(uuid, o); };
  ctx.fromUuidSync = (uuid, o) => { const m = message(uuid); return m !== undefined ? m : parentUuid(uuid) !== uuid && uuid ? activityOf(ctx.fromUuidSync(parentUuid(uuid), o), uuid) : fromUuidSyncPrev(uuid, o); };

  /* -------------------------------------------- scene and tokens */

  let tokenN = 0;
  const scene = { id: "emuScene00000001", _id: "emuScene00000001", name: "Emulator", uuid: "Scene.emuScene00000001", active: true,
    // JJK_GRID=m: the same squares on a map in metres (1.5 m each). A rule of the manual must not notice.
    grid: METRES ? { size: 100, distance: 1.5, units: "m" } : { size: 100, distance: 5, units: "ft" }, dimensions: { size: 100, distance: METRES ? 1.5 : 5 }, tokens: new Collection(), regions: new Collection(),
    templates: new Collection(), getFlag() { return undefined; } };
  // Scene document methods the module calls (barriers, domains): updates and embedded documents are stored, not drawn.
  let embN = 0;
  const embedded = { Token: "tokens", Region: "regions", MeasuredTemplate: "templates", Drawing: "drawings", Tile: "tiles", AmbientLight: "lights", Note: "notes", Wall: "walls" };
  scene.drawings = new Collection(); scene.tiles = new Collection(); scene.lights = new Collection(); scene.notes = new Collection(); scene.walls = new Collection();
  scene.flags = {};
  scene.getFlag = (s, k) => scene.flags?.[s]?.[k];
  scene.setFlag = async (s, k, v) => { (scene.flags[s] ??= {})[k] = v; return scene; };
  scene.unsetFlag = async (s, k) => { delete scene.flags?.[s]?.[k]; return scene; };
  scene.update = async (changes = {}) => { ctx.foundry.utils.mergeObject(scene, ctx.foundry.utils.expandObject(changes)); env.Hooks.callAll("updateScene", scene, changes, {}, game.user.id); return scene; };
  scene.createEmbeddedDocuments = async (type, list = []) => list.map((data) => {
    const coll = scene[embedded[type] ?? "drawings"];
    const id = data._id ?? `emu${type.slice(0, 4)}${String(++embN).padStart(8, "0")}`.slice(0, 16);
    const doc = { ...structuredClone(data), _id: id, id, documentName: type, parent: scene, uuid: `${scene.uuid}.${type}.${id}`, flags: data.flags ?? {},
      getFlag(s, k) { return this.flags?.[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; return this; },
      async update(c) { ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(c)); return this; },
      updateSource(c) { ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(c)); return c; },
      toObject() { const { parent: _p, ...data } = this; return JSON.parse(JSON.stringify(data)); },
      async delete() { coll.delete(id); env.Hooks.callAll(`delete${type}`, this, {}, game.user.id); return this; } };
    if (type !== "Token") env.Hooks.call(`preCreate${type}`, doc, data, {}, game.user.id);
    coll.set(id, doc);
    env.Hooks.callAll(`create${type}`, doc, {}, game.user.id);
    return doc;
  });
  scene.deleteEmbeddedDocuments = async (type, ids = []) => ids.map((id) => { const coll = scene[embedded[type] ?? "drawings"]; const d = coll.get(id); coll.delete(id); return d; }).filter(Boolean);
  scene.updateEmbeddedDocuments = async (type, updates = []) => Promise.all(updates.map((u) => scene[embedded[type] ?? "drawings"].get(u._id)?.update(u)));
  game.scenes.set(scene.id, scene);
  Object.defineProperty(game.scenes, "active", { value: scene, configurable: true });
  Object.defineProperty(game.scenes, "viewed", { value: scene, configurable: true });

  class TokenDocument {
    static documentName = "Token";
    constructor({ actor, x = 0, y = 0, disposition = 1, name, ...rest }) {
      this._id = `emuToken${String(++tokenN).padStart(8, "0")}`;
      Object.assign(this, { actorId: actor.id, actorLink: true, x, y, width: 1, height: 1, elevation: 0, disposition, hidden: false, name: name ?? actor.name, flags: {},
        baseActor: game.actors.get(actor.id) ?? actor });
      for (const k of ["width", "height", "elevation", "hidden", "flags", "actorLink"]) if (rest[k] !== undefined) this[k] = structuredClone(rest[k]);
      Object.defineProperty(this, "_actor", { value: actor, enumerable: false, configurable: true });
      this.object = new Token(this);
    }
    get id() { return this._id; }
    get documentName() { return "Token"; }
    /** DataModel#updateSource: what a preCreateToken handler changes before the token exists. */
    updateSource(c) { ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(c)); return c; }
    get parent() { return scene; }
    get uuid() { return `${scene.uuid}.Token.${this.id}`; }
    get actor() { return this._actor; }
    get isOwner() { return true; }
    get texture() { return { src: this.actor?.img ?? "" }; }
    getFlag(s, k) { return this.flags?.[s]?.[k]; }
    async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; return this; }
    async update(changes = {}, options = {}) { if (env.Hooks.call?.("preUpdateToken", this, changes, options, game.user.id) === false) return undefined; const { flags, ...rest } = ctx.foundry.utils.expandObject(changes); Object.assign(this, rest); if (flags) ctx.foundry.utils.mergeObject(this.flags ??= {}, flags); env.Hooks.callAll("updateToken", this, changes, options, game.user.id); return this; }
    async delete() { scene.tokens.delete(this.id); env.Hooks.callAll("deleteToken", this, {}, game.user.id); return this; }
    toObject() { const o = { ...this }; delete o.object; delete o.baseActor; return structuredClone(o); }
  }
  class Token {
    constructor(document) { Object.defineProperty(this, "document", { value: document, enumerable: false }); }
    get id() { return this.document.id; }
    get name() { return this.document.name; }
    get actor() { return this.document.actor; }
    get x() { return this.document.x; }
    get y() { return this.document.y; }
    get w() { return 100 * this.document.width; }
    get h() { return 100 * this.document.height; }
    get center() { return { x: this.x + this.w / 2, y: this.y + this.h / 2 }; }
    get isOwner() { return true; }
    get controlled() { return false; }
    get destroyed() { return false; }
    get visible() { return true; }
    get scene() { return scene; }
    get targeted() { return new Set([...game.users.values()].filter((u) => u.targets?.has?.(this))); }
    get isTargeted() { return !!game.user.targets?.has?.(this); }
    setTarget(targeted = true, { user = game.user, releaseOthers = true } = {}) {
      user.targets ??= new Set();
      if (releaseOthers && targeted) user.targets.clear();
      if (targeted) user.targets.add(this); else user.targets.delete(this);
      env.Hooks.callAll("targetToken", user, this, targeted);
    }
  }
  ctx.TokenDocument = TokenDocument;
  ctx.Token = Token;
  ctx.foundry.canvas = { ...(ctx.foundry.canvas ?? {}), placeables: { Token } };
  ctx.foundry.documents = { ...(ctx.foundry.documents ?? {}), TokenDocument, BaseToken: TokenDocument };
  ctx.CONFIG.Token = { documentClass: TokenDocument, objectClass: Token };

  Actor.prototype.getActiveTokens = function (linked = false, document = false) {
    const mine = [...scene.tokens.values()].filter((t) => t.actor === this);
    return document ? mine : mine.map((t) => t.object);
  };
  Object.defineProperty(Actor.prototype, "token", { configurable: true, get() { return null; } });
  game.user.targets ??= new Set();
  // Foundry 14 has it on the token layer only: a call to game.user.updateTokenTargets must fail here as it does there.
  const setTargets = (ids = []) => {
    game.user.targets.clear();
    for (const id of ids) { const t = scene.tokens.get(id); if (t) game.user.targets.add(t.object); }
  };

  /** Put `actor` on the emulator scene. Returns its Token placeable (token.document is the TokenDocument). */
  function placeToken(actor, options = {}) {
    const doc = new TokenDocument({ actor, ...options });
    // actorLink: false: each token has a creature of its own, as the enemies of a table. `token.actor` is that creature.
    if (options.actorLink === false) Object.defineProperty(doc, "_actor", { value: syntheticActor(actor, options.delta, doc), enumerable: false, configurable: true });
    scene.tokens.set(doc.id, doc);
    env.Hooks.callAll("createToken", doc, {}, game.user.id);
    return doc.object;
  }
  /** Target these actors' tokens as the current user (placing tokens when they have none). */
  function target(...actors) {
    game.user.targets.clear();
    for (const a of actors.flat()) (a.getActiveTokens()[0] ?? placeToken(a)).setTarget(true, { releaseOthers: false });
  }

  /* -------------------------------------------- canvas (opt-in) */

  // As Foundry: the source of an actor carries its items.
  const actorSource = Actor.prototype.toObject;
  Actor.prototype.toObject = function (...args) {
    const o = actorSource.apply(this, args);
    if (!Array.isArray(o.items) && this.items) o.items = [...this.items].map((i) => i.toObject());
    return o;
  };
  Object.defineProperty(Actor.prototype, "isToken", { configurable: true, get() { return !!this.token; } });
  /** The synthetic actor of an unlinked token: the base actor's data with the token's delta on top. */
  function syntheticActor(base, delta = {}, token) {
    const data = base.toObject();
    // The scores without what its effects add: the copy has those effects too, and they would count twice.
    data.system = { ...data.system, abilities: structuredClone(base._source?.system?.abilities ?? data.system.abilities) };
    data.items = [...base.items].map((i) => i.toObject());
    data.effects = [];
    const changes = ctx.foundry.utils.expandObject(structuredClone(delta));
    for (const change of changes.items ?? []) {
      const item = data.items.find((i) => i._id === change._id);
      if (change._tombstone) data.items = data.items.filter((i) => i._id !== change._id);
      else if (item) ctx.foundry.utils.mergeObject(item, ctx.foundry.utils.expandObject(change)); else data.items.push(change);
    }
    const effects = [...[...base.effects].map((e) => e.toObject()), ...(changes.effects ?? [])];
    delete changes.items; delete changes.effects;
    const actor = new Actor(ctx.foundry.utils.mergeObject(data, changes));
    Object.defineProperty(actor, "token", { value: token, configurable: true });
    Object.defineProperty(actor, "uuid", { get: () => `${token.uuid}.Actor.${actor.id}`, configurable: true });
    for (const e of effects) { const doc = new ctx.ActiveEffect(e, actor); actor.effects.set(doc.id, doc); }
    actor.prepare();
    return actor;
  }
  // World creatures: `keepId` keeps the id of the source, as in Foundry; two documents cannot share one.
  Actor.createDocuments = async (list = [], { keepId = false, ...options } = {}) => (options.pack ? game.packs.get(options.pack).put(list, { keepId }) : list.map((data) => {
    if (keepId && game.actors.get(data._id)) throw new Error(`An Actor with the id ${data._id} already exists`);
    const actor = env.addActor({ ...structuredClone(data), _id: keepId ? data._id : ctx.foundry.utils.randomID(), folder: game.folders.get(data.folder) ?? null });
    env.Hooks.callAll("createActor", actor, options, game.user.id);
    return actor;
  }));
  /** An actor gives its token whether or not a canvas is open. */
  Actor.prototype.getTokenDocument = async function (extra = {}) {
    const proto = structuredClone(this.prototypeToken ?? {});
    return { toObject: () => ctx.foundry.utils.mergeObject({ ...proto, name: proto.name ?? this.name, actorId: this.id }, structuredClone(extra)) };
  };
  function openCanvas() {
    const fromUuidBase = ctx.fromUuid, fromUuidSyncBase = ctx.fromUuidSync;
    // As Foundry: the areas of a scene answer by their uuid too.
    const area = (uuid) => (/\.(Region|MeasuredTemplate)\.[^.]+$/.test(String(uuid)) ? [...(scene.regions ?? []), ...(scene.templates ?? [])].find((r) => r.uuid === uuid) : undefined);
    const synthetic = (uuid) => { const found = area(uuid); if (found) return found; for (const t of scene.tokens.values()) { const a = t.actor; if (!a?.isToken) continue;
      if (a.uuid === uuid) return a;
      for (const d of [...a.items, ...a.effects, ...[...a.items].flatMap((i) => [...i.effects])]) if (d.uuid === uuid) return d; } };
    ctx.fromUuid = async (uuid, o) => synthetic(uuid) ?? fromUuidBase(uuid, o);
    ctx.fromUuidSync = (uuid, o) => synthetic(uuid) ?? fromUuidSyncBase(uuid, o);
    game.actors.importFromCompendium = async (pack, id, updates = {}) => {
      const data = structuredClone(pack._load().get(id));
      const actor = env.addActor({ ...data, ...updates, _id: ctx.foundry.utils.randomID(), folder: game.folders.get(updates.folder) ?? null });
      env.Hooks.callAll("createActor", actor, {}, game.user.id);
      return actor;
    };
    const createOther = scene.createEmbeddedDocuments, deleteOther = scene.deleteEmbeddedDocuments;
    scene.createEmbeddedDocuments = async (type, list = [], options = {}) => {
      if (type !== "Token") return createOther(type, list, options);
      return list.map((data) => {
        const base = game.actors.get(data.actorId);
        if (!base) throw new Error(`Token without a world actor: ${data.name ?? data.actorId}`);
        const doc = new TokenDocument({ actor: base, ...data });
        if (!data.actorLink) Object.defineProperty(doc, "_actor", { value: syntheticActor(base, data.delta, doc), enumerable: false });
        scene.tokens.set(doc.id, doc);
        env.Hooks.callAll("createToken", doc, options, game.user.id);
        return doc;
      });
    };
    scene.deleteEmbeddedDocuments = async (type, ids = [], options = {}) => {
      if (type !== "Token") return deleteOther(type, ids, options);
      return ids.map((id) => { const d = scene.tokens.get(id); if (d) { scene.tokens.delete(id); env.Hooks.callAll("deleteToken", d, options, game.user.id); } return d; }).filter(Boolean);
    };
    const { size, distance } = scene.grid;
    Object.assign(scene.dimensions, { width: 10000, height: 10000, sceneRect: { x: 0, y: 0, width: 10000, height: 10000 }, distancePixels: size / distance });
    scene.grid.type ??= 1;
    const placeables = () => [...scene.tokens.values()].map((t) => t.object);
    ctx.canvas = {
      ready: true, scene, dimensions: scene.dimensions,
      grid: { type: 1, size, distance, units: scene.grid.units,
        // 5e grid: a diagonal costs the same as a straight step.
        measurePath: (points) => ({ distance: points.slice(1).reduce((sum, p, i) =>
          sum + Math.max(Math.abs(p.x - points[i].x), Math.abs(p.y - points[i].y)) / size * distance, 0) }) },
      tokens: { get placeables() { return placeables(); }, controlled: [], get: (id) => scene.tokens.get(id)?.object ?? null,
        setTargets },
      stage: { scale: { x: 1 }, pivot: { x: 0, y: 0 } }, interface: { addChild() {} }, animatePan: async () => {}
    };
    return ctx.canvas;
  }

  /**
   * Answer every DialogV2 as a player who accepts it: the content becomes a real form, empty choices take their first
   * option, and the main button's own callback reads it. `pick(form, options)` can change the answers first.
   * Returns the log of dialogs: { kind, title, answer }.
   */
  function autoDialogs({ pick = () => {} } = {}) {
    const { DialogV2 } = ctx.foundry.applications.api, seen = [];
    const dialog = (options) => {
      const doc = ctx.document, root = doc.createElement("dialog"), form = doc.createElement("form");
      if (typeof options.content === "string") form.innerHTML = options.content; else if (options.content) form.append(options.content);
      root.append(form);
      doc.body.append(root);
      options.render?.({ target: { element: root } }, { element: root, close: async () => {} });
      const groups = new Set();
      for (const el of form.querySelectorAll("input, select")) {
        if (el.type === "radio" && !groups.has(el.name)) { groups.add(el.name);
          if (!form.querySelector(`input[type=radio][name="${el.name}"]:checked`)) el.checked = true; }
        if (el.type === "number" && el.value === "") el.value = el.min || "1";
      }
      const boxes = [...form.querySelectorAll("input[type=checkbox]:not(:disabled)")];
      if (boxes.length && !boxes.some((b) => b.checked)) boxes[0].checked = true;
      pick(form, options);
      return { root, form };
    };
    const press = async (kind, options, button) => {
      const { root, form } = dialog(options);
      const target = ctx.document.createElement("button");
      target.dataset.action = button?.action ?? "ok";
      form.append(target);
      // As DialogV2: a callback reads the form, a button without one answers with its action.
      const answer = button?.callback ? await button.callback({ target, currentTarget: target, preventDefault() {} }, Object.assign(target, {}), { element: root }) : button?.action ?? true;
      root.remove();
      seen.push({ kind, title: options.window?.title ?? "", answer });
      return answer;
    };
    DialogV2.confirm = (options = {}) => press("confirm", options, options.yes?.callback ? options.yes : { action: true });
    DialogV2.prompt = (options = {}) => press("prompt", options, options.ok ?? { action: "ok" });
    DialogV2.wait = (options = {}) => { const list = options.buttons ?? []; return press("wait", options, list.find((b) => b.default) ?? list[0]); };
    return seen;
  }
  return { scene, placeToken, target, openCanvas, autoDialogs, TokenDocument, Token, EmuPack };
}

function collectionOf(game) {
  // The harness's Collection class, read from an existing collection.
  return { Collection: game.actors.constructor };
}
