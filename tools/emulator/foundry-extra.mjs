/**
 * Foundry pieces the advancement and Midi layers need: the module's compendiums read from data/*.json (index,
 * getDocument, fromUuid of "Compendium.jjk5e.<pack>.<Type>.<id>"), game.items.fromCompendium, and a scene with
 * tokens (TokenDocument + Token placeable) so actors can be targeted. No canvas is drawn: `canvas` stays null.
 */
import fs from "node:fs";
import path from "node:path";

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
    getAssociatedActivity() { const f = this.flags?.dnd5e?.activity; return f ? this.getAssociatedItem()?.system.activities?.get?.(f.id) ?? null : null; }
    getAssociatedItem() { const uuid = this.flags?.dnd5e?.item?.uuid; return uuid ? ctx.fromUuidSync(uuid) : null; }
    getAssociatedActor() { return this.getAssociatedItem()?.actor ?? null; }
    async delete() { game.messages.delete(this.id); env.Hooks.callAll("deleteChatMessage", this, {}, game.user.id); return this; }
    toObject() { const o = { ...this }; delete o.author; return structuredCloneSafe(o); }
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
  ctx.fromUuid = async (uuid, o) => { const m = message(uuid); return m !== undefined ? m : fromUuidPrev(uuid, o); };
  ctx.fromUuidSync = (uuid, o) => { const m = message(uuid); return m !== undefined ? m : fromUuidSyncPrev(uuid, o); };

  /* -------------------------------------------- scene and tokens */

  let tokenN = 0;
  const scene = { id: "emuScene00000001", _id: "emuScene00000001", name: "Emulator", uuid: "Scene.emuScene00000001", active: true,
    grid: { size: 100, distance: 5, units: "ft" }, dimensions: { size: 100, distance: 5 }, tokens: new Collection(), regions: new Collection(),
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
      async delete() { coll.delete(id); env.Hooks.callAll(`delete${type}`, this, {}, game.user.id); return this; } };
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
    constructor({ actor, x = 0, y = 0, disposition = 1, name }) {
      this._id = `emuToken${String(++tokenN).padStart(8, "0")}`;
      Object.assign(this, { actorId: actor.id, actorLink: true, x, y, width: 1, height: 1, elevation: 0, disposition, hidden: false, name: name ?? actor.name, flags: {} });
      Object.defineProperty(this, "_actor", { value: actor, enumerable: false });
      this.object = new Token(this);
    }
    get id() { return this._id; }
    get documentName() { return "Token"; }
    get parent() { return scene; }
    get uuid() { return `${scene.uuid}.Token.${this.id}`; }
    get actor() { return this._actor; }
    get isOwner() { return true; }
    get texture() { return { src: this.actor?.img ?? "" }; }
    getFlag(s, k) { return this.flags?.[s]?.[k]; }
    async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; return this; }
    async update(changes = {}) { Object.assign(this, ctx.foundry.utils.expandObject(changes)); env.Hooks.callAll("updateToken", this, changes, {}, game.user.id); return this; }
    async delete() { scene.tokens.delete(this.id); env.Hooks.callAll("deleteToken", this, {}, game.user.id); return this; }
    toObject() { const o = { ...this }; delete o.object; return structuredClone(o); }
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
  game.user.updateTokenTargets = (ids = []) => {
    game.user.targets.clear();
    for (const id of ids) { const t = scene.tokens.get(id); if (t) game.user.targets.add(t.object); }
  };

  /** Put `actor` on the emulator scene. Returns its Token placeable (token.document is the TokenDocument). */
  function placeToken(actor, options = {}) {
    const doc = new TokenDocument({ actor, ...options });
    scene.tokens.set(doc.id, doc);
    env.Hooks.callAll("createToken", doc, {}, game.user.id);
    return doc.object;
  }
  /** Target these actors' tokens as the current user (placing tokens when they have none). */
  function target(...actors) {
    game.user.targets.clear();
    for (const a of actors.flat()) (a.getActiveTokens()[0] ?? placeToken(a)).setTarget(true, { releaseOthers: false });
  }
  return { scene, placeToken, target, TokenDocument, Token, EmuPack };
}

function collectionOf(game) {
  // The harness's Collection class, read from an existing collection.
  return { Collection: game.actors.constructor };
}
