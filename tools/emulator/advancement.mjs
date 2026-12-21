/**
 * dnd5e 6 advancement for the emulator: Item#advancement, class levels, @scale/@classes roll data, HP from the
 * HitPoints advancement, and AdvancementManager (forLevelChange, forNewItem, forDeletedItem) following dnd5e 6.1.2:
 * steps built per level on a clone of the actor, flows rendered (render<Flow> hooks fire with a DOM the module can
 * decorate), choices applied, then dnd5e.preAdvancementManagerComplete → bulk update → dnd5e.advancementManagerComplete.
 *
 * Supported advancement types: HitPoints, ItemGrant, ItemChoice, AbilityScoreImprovement (ASI or feat), Trait,
 * Subclass, ScaleValue, Size. Choices come from `world.advancementChoices` (see choose()), else a sensible default:
 * HP average (max at 1st level of the original class), the first N options, +2 to the highest ability under its cap,
 * the first subclass of the class. Granted items do not open advancement of their own (dnd5e adds those as extra steps).
 */
const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v instanceof Set ? [...v] : v)));
const advList = (sys) => { const a = sys?.advancement; return !a ? [] : Array.isArray(a) ? a : Object.values(a); };

export function installAdvancement(env, extra) {
  const { context: ctx, game, Hooks, Actor, Item } = env;
  const randomID = () => ctx.foundry.utils.randomID();
  const AppV2 = ctx.foundry.applications.api.ApplicationV2;
  env.advancementChoices = {};

  /* -------------------------------------------- advancement documents */

  class Advancement {
    static typeName = "Advancement";
    constructor(data, item) {
      Object.assign(this, plain(data));
      this.configuration ??= {};
      this.value ??= {};
      Object.defineProperty(this, "item", { value: item, enumerable: false, writable: true });
    }
    get id() { return this._id; }
    get actor() { return this.item?.actor ?? this.item?.parent ?? null; }
    get uuid() { return `${this.item?.uuid}.Advancement.${this.id}`; }
    get levels() { return this.level !== undefined ? [num(this.level)] : []; }
    get isEpicBoon() { return false; }
    get appliesToClass() {
      const item = this.item, actor = item?.actor ?? item?.parent;
      const cls = item?.type === "class" ? item : item?.type === "subclass" ? item.class : null;
      if (!cls || !this.classRestriction) return true;
      const original = actor?.system?.details?.originalClass === cls.id || (!actor?.system?.details?.originalClass);
      return this.classRestriction === "primary" ? original : !original;
    }
    /** Persist changes on the owning item, as Advancement#update does. */
    async update(updates = {}) {
      const data = ctx.foundry.utils.mergeObject(plain(this), ctx.foundry.utils.expandObject(updates), { inplace: false });
      Object.assign(this, data);
      return this.item.update({ [`system.advancement.${this.id}`]: data });
    }
    // Clone-side mutations (no hooks), overridden per type.
    apply() {} reverse() {}
  }
  const store = (adv) => { // write this.value back into the clone item's source
    const sys = adv.item.system;
    const list = sys.advancement;
    const src = Array.isArray(list) ? list.find((a) => a._id === adv.id) : list?.[adv.id];
    if (src) src.value = plain(adv.value);
  };
  const ability = (actor, k) => actor.system.abilities[k] ??= { value: 10 };

  class HitPointsAdvancement extends Advancement {
    static typeName = "HitPoints";
    get levels() { return Array.from({ length: 20 }, (_, i) => i + 1); }
    get hitDieValue() { return num(String(this.item.system.hd?.denomination ?? this.item.system.hitDice ?? "d8").replace("d", ""), 8); }
    apply(level, choice) {
      const first = level === 1 && this.item.actor?.system?.details?.originalClass === this.item.id;
      this.value[level] = choice?.hp ?? (first ? "max" : "avg");
      this.#hp(this.valueFor(level));
    }
    reverse(level) { this.#hp(-this.valueFor(level)); delete this.value[level]; }
    /** dnd5e raises (or lowers) current HP with the level's HP and Con modifier. */
    #hp(delta) {
      const a = this.item.actor, hp = a?.system?.attributes?.hp;
      if (!hp) return;
      const con = num(a.system.abilities?.con?.mod) * Math.sign(delta);
      hp.value = Math.max(0, num(hp.value) + delta + con);
    }
    /** HP this advancement gives at a class level (Con not included). */
    valueFor(level) {
      const v = this.value[level], d = this.hitDieValue;
      return v === "max" ? d : v === "avg" ? d / 2 + 1 : num(v);
    }
    total() { return Object.keys(this.value).reduce((a, l) => a + this.valueFor(l), 0); }
  }

  function grantItems(adv, actor, uuids) {
    const added = {};
    for (const uuid of uuids) {
      const doc = ctx.fromUuidSync(uuid);
      if (!doc) { env.notes.push(["warn", `Advancement: ${uuid} not found`]); continue; }
      const data = game.items.fromCompendium(doc);
      data._id = randomID();
      ctx.foundry.utils.setProperty(data, "flags.dnd5e.sourceId", uuid);
      ctx.foundry.utils.setProperty(data, "flags.dnd5e.advancementOrigin", `${adv.item.id}.${adv.id}`);
      const item = new Item(data, actor);
      actor.items.set(item.id, item);
      item.prepare?.();
      added[item.id] = uuid;
    }
    return added;
  }
  const removeItems = (actor, ids) => { for (const id of ids) actor.items.delete(id); };

  class ItemGrantAdvancement extends Advancement {
    static typeName = "ItemGrant";
    apply(level, choice) {
      const items = (this.configuration.items ?? []).filter((i) => !i.optional || choice?.optional?.includes?.(i.uuid) || choice?.optional === true);
      this.value.added = grantItems(this, this.item.actor, items.map((i) => i.uuid));
    }
    reverse() { removeItems(this.item.actor, Object.keys(this.value.added ?? {})); this.value.added = {}; }
  }

  class ItemChoiceAdvancement extends Advancement {
    static typeName = "ItemChoice";
    get levels() { return Object.keys(this.configuration.choices ?? {}).map(Number); }
    options() { return (this.configuration.pool ?? []).map((p) => p.uuid); }
    apply(level, choice) {
      const count = num(this.configuration.choices?.[level]?.count);
      if (!count) return;
      const owned = new Set([...this.item.actor.items].map((i) => i.flags?.dnd5e?.sourceId).filter(Boolean));
      const picks = (Array.isArray(choice) ? choice : choice?.items) ?? this.options().filter((u) => !owned.has(u)).slice(0, count);
      this.value.added ??= {};
      this.value.added[level] = grantItems(this, this.item.actor, picks.slice(0, count));
    }
    reverse(level) { removeItems(this.item.actor, Object.keys(this.value.added?.[level] ?? {})); if (this.value.added) delete this.value.added[level]; }
  }

  class AbilityScoreImprovementAdvancement extends Advancement {
    static typeName = "AbilityScoreImprovement";
    apply(level, choice) {
      const actor = this.item.actor, cfg = this.configuration, max = num(cfg.max, 20);
      const assignments = {};
      for (const [k, v] of Object.entries(cfg.fixed ?? {})) if (num(v)) assignments[k] = num(v);
      if (choice?.type === "feat" && choice.feat) {
        this.value = { type: "feat", feat: grantItems(this, actor, [choice.feat]) };
      } else if (num(cfg.points)) {
        let points = num(cfg.points);
        const cap = num(cfg.cap, points), locked = new Set(cfg.locked ?? []);
        const wanted = choice?.assignments ?? null;
        if (wanted) Object.assign(assignments, wanted);
        else {
          const order = Object.keys(actor.system.abilities).filter((k) => !locked.has(k))
            .sort((a, b) => num(ability(actor, b).value) - num(ability(actor, a).value));
          for (const k of order) {
            if (!points) break;
            const room = Math.min(cap, max - num(ability(actor, k).value) - num(assignments[k]), points);
            if (room > 0) { assignments[k] = num(assignments[k]) + room; points -= room; }
          }
        }
        this.value = { type: "asi", assignments };
      } else this.value = { type: "asi", assignments };
      for (const [k, v] of Object.entries(this.value.assignments ?? {})) ability(actor, k).value = Math.min(max, num(ability(actor, k).value) + num(v));
    }
    reverse() {
      const actor = this.item.actor;
      for (const [k, v] of Object.entries(this.value.assignments ?? {})) ability(actor, k).value = num(ability(actor, k).value) - num(v);
      if (this.value.feat) removeItems(actor, Object.keys(this.value.feat));
      this.value = {};
    }
  }

  const TRAIT = {
    saves: (a, k, on) => { ability(a, k).proficient = on ? 1 : 0; },
    skills: (a, k, on) => { ((a.system.skills ??= {})[k] ??= {}).value = on ? 1 : 0; },
    tool: (a, k, on) => { ((a.system.tools ??= {})[k] ??= {}).value = on ? 1 : 0; }
  };
  function trait(actor, key, on) {
    const [kind, ...rest] = key.split(":"), id = rest.at(-1);
    if (TRAIT[kind]) return TRAIT[kind](actor, id, on);
    const field = { armor: "armorProf", weapon: "weaponProf", languages: "languages", dr: "dr", di: "di", dv: "dv", ci: "ci", dm: "dm" }[kind];
    if (!field) return;
    const t = (actor.system.traits ??= {})[field] ??= { value: [] };
    const set = new Set(Array.isArray(t.value) ? t.value : [...(t.value ?? [])]);
    if (on) set.add(id); else set.delete(id);
    t.value = [...set];
  }
  class TraitAdvancement extends Advancement {
    static typeName = "Trait";
    apply(level, choice) {
      const actor = this.item.actor, chosen = [];
      for (const g of this.configuration.grants ?? []) { trait(actor, g, true); chosen.push(g); }
      for (const c of this.configuration.choices ?? []) {
        const pool = (c.pool ?? []).flatMap((p) => (p.endsWith(":*") && p.startsWith("skills") ? Object.keys(ctx.CONFIG.DND5E.skills).map((s) => `skills:${s}`) : [p]));
        const picks = (choice?.chosen ?? pool.filter((p) => !chosen.includes(p))).slice(0, num(c.count, 1));
        for (const p of picks) { trait(actor, p, true); chosen.push(p); }
      }
      this.value = { chosen };
    }
    reverse() { for (const k of this.value.chosen ?? []) trait(this.item.actor, k, false); this.value = {}; }
  }

  class SubclassAdvancement extends Advancement {
    static typeName = "Subclass";
    apply(level, choice) {
      const ident = this.item.system.identifier;
      let uuid = choice?.uuid ?? choice;
      if (typeof uuid !== "string") {
        for (const pack of game.packs.values()) {
          if (pack.documentName !== "Item") continue;
          pack._load?.();
          const hit = [...pack.index.values()].find((e) => e.type === "subclass" && e.system?.classIdentifier === ident);
          if (hit) { uuid = hit.uuid; break; }
        }
      }
      if (!uuid) return;
      const added = grantItems(this, this.item.actor, [uuid]);
      const id = Object.keys(added)[0];
      this.value = { document: id, uuid };
    }
    reverse() { if (this.value.document) removeItems(this.item.actor, [this.value.document]); this.value = {}; }
  }
  class ScaleValueAdvancement extends Advancement {
    static typeName = "ScaleValue";
    get levels() { return Object.keys(this.configuration.scale ?? {}).map(Number); }
    get identifier() { return this.configuration.identifier ?? ""; }
    valueAt(level) {
      let v = null;
      for (const [l, s] of Object.entries(this.configuration.scale ?? {})) if (num(l) <= level) v = s;
      if (!v) return null;
      if (this.configuration.type === "dice") {
        const n = v.number || 1, formula = `${n}d${v.faces}`;
        return { number: n, faces: v.faces, die: `d${v.faces}`, formula, toString() { return formula; } };
      }
      return v.value ?? v;
    }
    get levelsAffected() { return []; }
    apply() {} reverse() {}
  }
  class SizeAdvancement extends Advancement {
    static typeName = "Size";
    get levels() { return [0]; }
    apply(level, choice) { const size = choice?.size ?? this.configuration.sizes?.[0]; if (size) (this.item.actor.system.traits ??= {}).size = size; this.value = { size }; }
    reverse() { this.value = {}; }
  }
  const TYPES = { HitPoints: HitPointsAdvancement, ItemGrant: ItemGrantAdvancement, ItemChoice: ItemChoiceAdvancement,
    AbilityScoreImprovement: AbilityScoreImprovementAdvancement, Trait: TraitAdvancement, Subclass: SubclassAdvancement,
    ScaleValue: ScaleValueAdvancement, Size: SizeAdvancement };
  ctx.CONFIG.DND5E.advancementTypes = Object.fromEntries(Object.entries(TYPES).map(([k, c]) => [k, { documentClass: c }]));
  ctx.dnd5e.documents.advancement = Object.fromEntries(Object.values(TYPES).map((c) => [c.name, c]));

  /* -------------------------------------------- items and actors */

  Object.defineProperty(Item.prototype, "advancement", { configurable: true, get() {
    const out = { byId: {}, byLevel: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [i, []])), byType: {}, needingConfiguration: [] };
    for (const data of advList(this.system)) {
      const Cls = TYPES[data.type] ?? Advancement;
      const adv = new Cls(data, this);
      out.byId[adv.id] = adv;
      (out.byType[data.type] ??= []).push(adv);
      for (const l of adv.levels) (out.byLevel[l] ??= []).push(adv);
    }
    return out;
  } });
  Object.defineProperty(Item.prototype, "subclass", { configurable: true, get() {
    if (this.type !== "class") return null;
    return [...(this.actor?.items ?? [])].find((i) => i.type === "subclass" && i.system?.classIdentifier === this.system?.identifier) ?? null;
  } });
  Object.defineProperty(Item.prototype, "class", { configurable: true, get() {
    if (this.type !== "subclass") return null;
    return [...(this.actor?.items ?? [])].find((i) => i.type === "class" && i.system?.identifier === this.system?.classIdentifier) ?? null;
  } });
  Object.defineProperty(Item.prototype, "isEmbedded", { configurable: true, get() { return !!this.parent; } });

  const prepare = Actor.prototype.prepare;
  Actor.prototype.prepare = function () {
    const classes = [...(this.items ?? [])].filter((i) => i.type === "class");
    if (classes.length) this.system.details = { ...(this.system.details ?? {}), level: classes.reduce((a, c) => a + num(c.system.levels), 0) };
    // dnd5e derives max HP from the HitPoints advancement + Con × level, before HP is clamped to it.
    const fromAdv = this.type === "character" ? classes.reduce((a, c) => a + (c.advancement.byType.HitPoints?.[0]?.total() ?? 0), 0) : 0;
    if (fromAdv) {
      const con = Math.floor((num(this.system.abilities?.con?.value, 10) - 10) / 2);
      const hp = (this.system.attributes ??= {}).hp ??= {};
      hp.max = fromAdv + con * num(this.system.details.level);
      if (hp.value === undefined || hp.value === null) hp.value = hp.max;
    }
    prepare.call(this);
  };
  Object.defineProperty(Actor.prototype, "classes", { configurable: true, get() {
    return Object.fromEntries([...this.items].filter((i) => i.type === "class").map((i) => [i.system.identifier, i]));
  } });
  const rollData = Actor.prototype.getRollData;
  Actor.prototype.getRollData = function () {
    const d = rollData.call(this);
    d.classes = {}; d.scale = {};
    for (const cls of [...this.items].filter((i) => i.type === "class")) {
      const lvl = num(cls.system.levels), id = cls.system.identifier;
      d.classes[id] = { levels: lvl, hitDice: cls.system.hd?.denomination };
      for (const src of [cls, cls.subclass].filter(Boolean)) {
        const sid = src.system.identifier;
        d.scale[sid] ??= {};
        for (const adv of src.advancement.byType.ScaleValue ?? []) d.scale[sid][adv.identifier] = adv.valueAt(lvl);
      }
    }
    return d;
  };

  /* -------------------------------------------- flows and manager */

  class Application5e extends AppV2 {}
  class AdvancementFlow extends Application5e {
    constructor({ document, level } = {}) { super({ document, level }); this.document = document; this.level = level; }
    get advancement() { return this.document; }
    get item() { return this.document?.item; }
    get actor() { return this.document?.actor; }
  }
  class AbilityScoreImprovementFlow extends AdvancementFlow {}
  class ItemGrantFlow extends AdvancementFlow {}
  class ItemChoiceFlow extends ItemGrantFlow {}
  class TraitFlow extends AdvancementFlow {}
  class SubclassFlow extends AdvancementFlow {}
  class HitPointsFlow extends AdvancementFlow {}
  class ScaleValueFlow extends AdvancementFlow {}
  class SizeFlow extends AdvancementFlow {}
  const FLOWS = { HitPoints: HitPointsFlow, ItemGrant: ItemGrantFlow, ItemChoice: ItemChoiceFlow, AbilityScoreImprovement: AbilityScoreImprovementFlow,
    Trait: TraitFlow, Subclass: SubclassFlow, ScaleValue: ScaleValueFlow, Size: SizeFlow };

  function flowElement(flow) {
    const adv = flow.advancement, doc = env.context.document;
    const el = doc.createElement("section");
    el.className = `application advancement flow ${adv.type.toLowerCase()}-flow`;
    const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    let body = "";
    if (adv.type === "AbilityScoreImprovement") {
      body = `<label><input type="radio" name="asi-selected" value="asi" checked> ASI</label><label><input type="radio" name="asi-selected" value="feat"> Feat</label>
        <div class="ability-scores">${Object.entries(flow.actor?.system?.abilities ?? {}).map(([k, a]) => `<div class="ability-score" data-ability="${k}"><input type="number" name="${k}" value="${a.value}"></div>`).join("")}</div>
        <div class="feat-section"><div class="drop-target"></div></div>`;
    } else if (adv.type === "ItemChoice" || adv.type === "ItemGrant") {
      const uuids = adv.type === "ItemChoice" ? adv.options() : (adv.configuration.items ?? []).map((i) => i.uuid);
      body = `<ol class="items unlist">${uuids.map((u) => `<li class="item" data-uuid="${u}"><label><input type="checkbox" name="${u}"> ${esc(ctx.fromUuidSync(u)?.name ?? u)}</label></li>`).join("")}</ol>`;
    }
    el.innerHTML = `<form class="standard-form"><h3>${esc(adv.title ?? adv.type)}</h3>${body}</form>`;
    return el;
  }

  class AdvancementManager extends Application5e {
    static flowsForLevel(item, level) {
      return (item?.advancement?.byLevel[level] ?? []).filter((a) => a.appliesToClass).map((a) => new (FLOWS[a.type] ?? AdvancementFlow)({ document: a, level }));
    }
    static currentLevel(item, actor) {
      return num(item.system.levels ?? item.class?.system?.levels ?? actor.system.details.level);
    }
    constructor(actor, options = {}) {
      super(options);
      this.actor = actor;
      // The clone: same ids, no hooks; dnd5e's own manager works the same way.
      this.clone = new Actor(structuredClone(actor.toObject()));
      for (const i of actor.items) { const c = new Item(i.toObject(), this.clone); this.clone.items.set(c.id, c); }
      for (const i of this.clone.items) i.prepare?.();
      this.clone.prepare();
      this.steps = [];
      this.options = options;
      this.choices = { ...(env.advancementChoices ?? {}), ...(options.choices ?? {}) };
      this.flowsRendered = [];
    }
    get id() { return `advancement-manager-${this.actor.id}`; }
    get step() { return this.steps[this._stepIndex ?? 0] ?? null; }
    static forLevelChange(actor, classId, levelDelta, options = {}) {
      const manager = new this(actor, options);
      const cls = manager.clone.items.get(classId);
      return cls ? manager.createLevelChangeSteps(cls, levelDelta) : manager;
    }
    static forNewItem(actor, itemData, options = {}) {
      const manager = new this(actor, options);
      const data = structuredClone(itemData);
      data._id = randomID();
      if (data.type === "class") {
        const target = num(itemData.system?.levels, 1);
        data.system.levels = 0;
        if (!manager.clone.system.details.originalClass) manager.clone.system.details.originalClass = data._id;
        const item = new Item(data, manager.clone);
        manager.clone.items.set(item.id, item);
        return manager.createLevelChangeSteps(item, target);
      }
      const item = new Item(data, manager.clone);
      manager.clone.items.set(item.id, item);
      for (let l = 0; l <= this.currentLevel(item, manager.clone); l++) for (const flow of this.flowsForLevel(item, l)) manager.steps.push({ type: "forward", flow });
      return manager;
    }
    static forDeletedItem(actor, itemId, options = {}) {
      const manager = new this(actor, options);
      const item = manager.clone.items.get(itemId);
      if (!item) return manager;
      for (let l = this.currentLevel(item, manager.clone); l >= 0; l--) for (const flow of this.flowsForLevel(item, l).reverse()) manager.steps.push({ type: "reverse", flow, automatic: true });
      manager.steps.push({ type: "delete", item, automatic: true });
      return manager;
    }
    createLevelChangeSteps(classItem, levelDelta) {
      const C = this.constructor;
      const race = [...this.clone.items].find((i) => i.type === "race") ?? null;
      const push = (flows, data) => this.steps.push(...flows.map((flow) => ({ flow, ...data })));
      const others = (charLevel) => [...this.clone.items].filter((i) => !["class", "subclass", "race"].includes(i.type)).flatMap((i) => C.flowsForLevel(i, charLevel));
      const base = num(this.clone.system.details.level);
      for (let off = 1; off <= levelDelta; off++) {
        const classLevel = num(classItem.system.levels) + off, charLevel = base + off;
        const data = { type: "forward", class: { item: classItem, level: classLevel }, level: charLevel };
        push(C.flowsForLevel(race, charLevel), data);
        push(C.flowsForLevel(classItem, classLevel), data);
        push(C.flowsForLevel(classItem.subclass, classLevel), data);
        push(others(charLevel), data);
      }
      for (let off = 0; off > levelDelta; off--) {
        const classLevel = num(classItem.system.levels) + off, charLevel = base + off;
        const data = { type: "reverse", class: { item: classItem, level: classLevel }, automatic: true, level: charLevel };
        push(others(charLevel).reverse(), data);
        push(C.flowsForLevel(classItem.subclass, classLevel).reverse(), data);
        push(C.flowsForLevel(classItem, classLevel).reverse(), data);
        push(C.flowsForLevel(race, charLevel).reverse(), data);
        if (classLevel === 1) this.steps.push({ type: "delete", item: classItem, automatic: true });
      }
      this.steps.push({ type: "forward", automatic: true, class: { item: classItem, level: num(classItem.system.levels) + levelDelta }, level: base + levelDelta });
      return this;
    }
    choiceFor(adv) {
      const c = this.choices;
      return c[adv.id] ?? c[`${adv.item?.name}:${adv.title}`] ?? c[adv.title] ?? c[adv.type] ?? null;
    }
    async renderFlow(flow) {
      const element = flowElement(flow);
      ctx.document.body.append(element);
      Object.assign(flow, { element, rendered: true });
      const names = [];
      for (let c = flow.constructor; c && c.name; c = Object.getPrototypeOf(c)) {
        names.push(`render${c.name}`);
        try { Hooks.callAll(`render${c.name}`, flow, element, {}, { isFirstRender: true }); } catch (e) { env.errors.push(e); }
        if (c.name === "ApplicationV2") break;
      }
      await env.settle();
      this.flowsRendered.push({ type: flow.advancement.type, title: flow.advancement.title, level: flow.level, html: element.innerHTML, hooks: names });
      element.remove();
    }
    /** Runs every step without a dialog (choices from world.advancementChoices), then completes. */
    async render() {
      if (Hooks.call("dnd5e.preAdvancementManagerRender", this) === false) return this;
      this.rendered = true;
      try { Hooks.callAll("renderAdvancementManager", this, ctx.document.createElement("div"), {}, {}); } catch (e) { env.errors.push(e); }
      for (let i = 0; i < this.steps.length; i++) {
        this._stepIndex = i;
        const step = this.steps[i];
        // Read the advancement fresh from the clone (an earlier step may have changed its value), as dnd5e does.
        if (step.flow?.advancement) {
          const live = this.clone.items.get(step.flow.advancement.item?.id)?.advancement.byId[step.flow.advancement.id];
          if (live) step.flow.document = live;
        }
        const adv = step.flow?.advancement;
        if (step.class && !step.flow) { step.class.item.system.levels = step.class.level; continue; }
        if (step.type === "delete") { this.clone.items.delete((step.item ?? step.flow?.item)?.id); continue; }
        if (!adv) continue;
        if (step.class) step.class.item.system.levels = step.type === "forward" ? step.class.level : step.class.level;
        if (step.type === "forward" && !step.automatic && ["AbilityScoreImprovement", "ItemChoice", "ItemGrant", "Subclass", "Trait"].includes(adv.type)) await this.renderFlow(step.flow);
        if (step.type === "forward" || step.type === "restore") adv.apply(step.flow.level, this.choiceFor(adv));
        else if (step.type === "reverse") adv.reverse(step.flow.level);
        store(adv);
        if (step.class && step.type === "reverse") step.class.item.system.levels = step.class.level - 1;
        for (const it of this.clone.items) it.prepare?.();
        this.clone.prepare();
      }
      await this.complete();
      return this;
    }
    async complete() {
      const updates = this.clone.toObject();
      const items = [...this.clone.items].map((i) => i.toObject());
      delete updates.items; delete updates.effects;
      const toCreate = [], toUpdate = [];
      const toDelete = [...this.actor.items].map((i) => i.id);
      for (const item of items) {
        const live = this.actor.items.get(item._id);
        if (!live) toCreate.push(item);
        else {
          toDelete.splice(toDelete.indexOf(item._id), 1);
          if (JSON.stringify(live.toObject()) !== JSON.stringify(item)) toUpdate.push(item);
        }
      }
      if (Hooks.call("dnd5e.preAdvancementManagerComplete", this, updates, toCreate, toUpdate, toDelete) === false) return this.close();
      // dnd5e: performBulkUpdate with diff: false, recursive: false — the clone's data replaces, it is not merged.
      const replace = (v) => ctx.foundry.data.operators.ForcedReplacement.create(v);
      const opts = { isAdvancement: true, diff: false, recursive: false };
      // Items first: the actor's derived HP max comes from them (dnd5e does all of it in one atomic bulk update).
      if (toDelete.length) await this.actor.deleteEmbeddedDocuments("Item", toDelete, opts);
      if (toCreate.length) await this.actor.createEmbeddedDocuments("Item", toCreate, { ...opts, keepId: true });
      if (toUpdate.length) await this.actor.updateEmbeddedDocuments("Item", toUpdate.map((i) => ({ _id: i._id, system: replace(i.system), flags: replace(i.flags ?? {}), name: i.name })), opts);
      await this.actor.update({ system: replace(updates.system), flags: replace(updates.flags ?? {}) }, opts);
      this.actor.prepare();
      Object.assign(this, { result: { created: toCreate.map((i) => i.name), deleted: toDelete, updated: toUpdate.map((i) => i.name) } });
      Hooks.callAll("dnd5e.advancementManagerComplete", this);
      await env.settle();
      return this.close();
    }
    async close() { this.rendered = false; Hooks.callAll("closeAdvancementManager", this); return this; }
  }
  ctx.dnd5e.applications.advancement = { AdvancementManager, AdvancementFlow, AbilityScoreImprovementFlow, ItemChoiceFlow, ItemGrantFlow };

  /** Set the choices used by the next advancement runs (by advancement id, "Item:Title", title or type). */
  env.choose = (map) => Object.assign(env.advancementChoices, map);
  return { AdvancementManager, TYPES, FLOWS };
}
