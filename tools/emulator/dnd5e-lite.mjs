/**
 * dnd5e-lite: the parts of the D&D 5e system (6.x) that JJK5e calls, rebuilt for the emulator.
 *
 * Covered, with the hooks dnd5e 6 fires and in its order:
 *  - CONFIG.DND5E (abilities, skills, damage types, conditions, activity types, sizes, schools, properties, ...);
 *  - activities as an ActivityCollection of per-type classes, with use() → consume() → usage card → postUseActivity,
 *    rollAttack(), rollDamage(), rollHealing(), save DC and attack bonus as dnd5e computes them;
 *  - actor derived data (ability mods, saves, skills, proficiency, spell DC, AC, HP), statuses;
 *  - Actor: applyDamage/calculateDamage (resistances, immunities, vulnerabilities, temp HP, healing),
 *    rollSavingThrow, rollAbilityCheck, rollSkill, rollConcentration, rollDeathSave, shortRest/longRest
 *    (use recovery), toggleStatusEffect, beginConcentrating/endConcentration;
 *  - a minimal libWrapper, which Midi-QOL requires at a real table and the module uses for CE adapters.
 *
 * Not covered: sheets and advancement apps, measured templates, placing summons with the mouse, spell slots, hit dice,
 * enchantments, Midi-QOL's own workflow. Rules follow the 2024 PHB where dnd5e 6 does.
 */

/* ---------------------------------------------------------------- CONFIG.DND5E */

const lab = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? { label: v } : v]));

export const DND5E = {
  abilities: {
    str: { label: "Strength", abbreviation: "str", type: "physical" }, dex: { label: "Dexterity", abbreviation: "dex", type: "physical" },
    con: { label: "Constitution", abbreviation: "con", type: "physical" }, int: { label: "Intelligence", abbreviation: "int", type: "mental" },
    wis: { label: "Wisdom", abbreviation: "wis", type: "mental" }, cha: { label: "Charisma", abbreviation: "cha", type: "mental" }
  },
  skills: {
    acr: { label: "Acrobatics", ability: "dex" }, ani: { label: "Animal Handling", ability: "wis" }, arc: { label: "Arcana", ability: "int" },
    ath: { label: "Athletics", ability: "str" }, dec: { label: "Deception", ability: "cha" }, his: { label: "History", ability: "int" },
    ins: { label: "Insight", ability: "wis" }, itm: { label: "Intimidation", ability: "cha" }, inv: { label: "Investigation", ability: "int" },
    med: { label: "Medicine", ability: "wis" }, nat: { label: "Nature", ability: "int" }, prc: { label: "Perception", ability: "wis" },
    prf: { label: "Performance", ability: "cha" }, per: { label: "Persuasion", ability: "cha" }, rel: { label: "Religion", ability: "int" },
    slt: { label: "Sleight of Hand", ability: "dex" }, ste: { label: "Stealth", ability: "dex" }, sur: { label: "Survival", ability: "wis" }
  },
  damageTypes: lab({ acid: "Acid", bludgeoning: { label: "Bludgeoning", isPhysical: true }, cold: "Cold", fire: "Fire", force: "Force",
    lightning: "Lightning", necrotic: "Necrotic", piercing: { label: "Piercing", isPhysical: true }, poison: "Poison", psychic: "Psychic",
    radiant: "Radiant", slashing: { label: "Slashing", isPhysical: true }, thunder: "Thunder" }),
  healingTypes: lab({ healing: "Healing", temphp: "Temporary Hit Points" }),
  conditionTypes: lab({ blinded: "Blinded", charmed: "Charmed", deafened: "Deafened", exhaustion: { label: "Exhaustion", levels: 6 },
    frightened: "Frightened", grappled: "Grappled", incapacitated: "Incapacitated", invisible: "Invisible", paralyzed: "Paralyzed",
    petrified: "Petrified", poisoned: "Poisoned", prone: "Prone", restrained: "Restrained", stunned: "Stunned", unconscious: "Unconscious" }),
  statusEffects: lab({ bleeding: "Bleeding", burning: "Burning", concentrating: "Concentrating", cursed: "Cursed", dead: "Dead",
    flying: "Flying", hovering: "Hovering", marked: "Marked", silenced: "Silenced", sleeping: "Sleeping", surprised: "Surprised",
    transformed: "Transformed", ethereal: "Ethereal", burrowing: "Burrowing" }),
  activityActivationTypes: lab({ action: { label: "Action", group: "standard" }, bonus: { label: "Bonus Action", group: "standard" },
    reaction: { label: "Reaction", group: "standard" }, minute: "Minute", hour: "Hour", day: "Day", legendary: "Legendary Action",
    mythic: "Mythic Action", lair: "Lair Action", crew: "Crew Action", special: "Special", "": "None" }),
  actorSizes: {
    tiny: { label: "Tiny", abbreviation: "T", hitDie: 4, token: 0.5 }, sm: { label: "Small", abbreviation: "S", hitDie: 6, token: 1 },
    med: { label: "Medium", abbreviation: "M", hitDie: 8, token: 1 }, lg: { label: "Large", abbreviation: "L", hitDie: 10, token: 2 },
    huge: { label: "Huge", abbreviation: "H", hitDie: 12, token: 3 }, grg: { label: "Gargantuan", abbreviation: "G", hitDie: 20, token: 4 }
  },
  movementTypes: lab({ walk: "Walk", burrow: "Burrow", climb: "Climb", fly: "Fly", swim: "Swim" }),
  spellSchools: lab({ abj: "Abjuration", con: "Conjuration", div: "Divination", enc: "Enchantment", evo: "Evocation", ill: "Illusion",
    nec: "Necromancy", trs: "Transmutation" }),
  spellcasting: { spell: { label: "Spellcasting", order: 0 }, pact: { label: "Pact Magic", order: 10 }, innate: { label: "Innate", order: 20 },
    atwill: { label: "At-Will", order: 30 }, ritual: { label: "Ritual", order: 40 } },
  itemProperties: lab({ ada: "Adamantine", amm: "Ammunition", fin: "Finesse", fir: "Firearm", foc: "Focus", hvy: "Heavy", lgt: "Light",
    lod: "Loading", mgc: "Magical", rch: "Reach", rel: "Reload", ret: "Returning", sil: "Silvered", spc: "Special", thr: "Thrown",
    two: "Two-Handed", ver: "Versatile", concentration: "Concentration", material: "Material", ritual: "Ritual", somatic: "Somatic",
    vocal: "Verbal" }),
  featureTypes: {
    background: { label: "Background Feature" }, class: { label: "Class Feature", subtypes: {} }, monster: { label: "Monster Feature" },
    race: { label: "Species Feature" }, enchantment: { label: "Enchantment" },
    feat: { label: "Feat", subtypes: { general: "General", origin: "Origin", fightingStyle: "Fighting Style", epicBoon: "Epic Boon" } },
    supernaturalGift: { label: "Supernatural Gift" }
  },
  CHARACTER_EXP_LEVELS: [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000,
    195000, 225000, 265000, 305000, 355000],
  CHARACTER: { defaultImg: "systems/dnd5e/tokens/heroes/MonkStaff.webp" },
  restTypes: { short: { label: "Short Rest", recoverPeriods: ["sr"] }, long: { label: "Long Rest", recoverPeriods: ["lr", "sr"] } },
  limitedUsePeriods: lab({ sr: "Short Rest", lr: "Long Rest", day: "Day", dawn: "Dawn", dusk: "Dusk", turn: "Turn", round: "Round", recharge: "Recharge" })
};

/* ---------------------------------------------------------------- helpers */

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const asSet = (v) => new Set(v instanceof Set ? v : Array.isArray(v) ? v : v?.value ? asSet(v.value) : []);
const getPath = (o, p) => p.split(".").reduce((a, s) => a?.[s], o);
const HEALING = new Set(["healing", "temphp"]);
/** JSON-safe copy: Sets become arrays, getters and non-enumerable links are dropped. */
const plain = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v instanceof Set ? [...v] : v)));

/** Install dnd5e-lite into an emulator world built by createEnv(). */
export function installDnd5e(env) {
  const { context: ctx, game, Hooks, Actor, Item } = env;
  const { Roll, ChatMessage } = ctx;
  // dnd5e's simplifyBonus: @paths may contain hyphens (@scale.juggernaut.cursed-energy), as in Roll.replaceFormulaData.
  ctx.dnd5e.utils.simplifyBonus = (f, data = {}) => {
    if (f === "" || f == null) return 0;
    if (Number.isFinite(Number(f))) return Number(f);
    const text = String(f).replace(/@([a-z.0-9_-]+)/gi, (_, p) => { const v = getPath(data, p); return Number.isFinite(Number(v)) ? String(Number(v)) : "0"; });
    if (!/^[\d\s+\-*/().,]*(?:(?:floor|ceil|round|abs|min|max)[\d\s+\-*/().,]*)*$/.test(text)) return 0;
    try { return Number(Function("floor", "ceil", "round", "abs", "min", "max", `return (${text});`)(Math.floor, Math.ceil, Math.round, Math.abs, Math.min, Math.max)) || 0; }
    catch { return 0; }
  };
  const simplify = (f, data) => (f === "" || f == null ? 0 : ctx.dnd5e.utils.simplifyBonus(String(f), data));

  // Foundry's flattenObject (the harness's returns its input unchanged).
  ctx.foundry.utils.flattenObject = function flatten(obj, depth = 0) {
    const out = {};
    for (const [k, v] of Object.entries(obj ?? {})) {
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Set) && Object.keys(v).length && depth < 100 && !v.__forced) {
        for (const [k2, v2] of Object.entries(flatten(v, depth + 1))) out[`${k}.${k2}`] = v2;
      } else out[k] = v;
    }
    return out;
  };
  CONFIG().DND5E = structuredClone(DND5E);
  CONFIG().statusEffects = [...Object.entries(DND5E.conditionTypes), ...Object.entries(DND5E.statusEffects)]
    .map(([id, c]) => ({ id, _id: `dnd5e${id}`.padEnd(16, "0").slice(0, 16), name: c.label, img: `systems/dnd5e/icons/svg/statuses/${id}.svg` }));
  function CONFIG() { return ctx.CONFIG; }

  /* -------------------------------------------- dice */

  /** dnd5e BasicRoll.buildConfigure: each hook name is called twice, plain and with V2. */
  const preRoll = (name, ...args) => Hooks.call(`dnd5e.preRoll${name}`, ...args) !== false && Hooks.call(`dnd5e.preRoll${name}V2`, ...args) !== false;
  async function d20(bonus, { advantage = false, disadvantage = false, elvenAccuracy = false, target, data = {}, flavor, minimum, maximum } = {}) {
    const range = `${minimum ? `min${minimum}` : ""}${maximum ? `max${maximum}` : ""}`; // D20Roll#applyRange
    const die = advantage && !disadvantage ? (elvenAccuracy ? "3d20kh" : "2d20kh") : disadvantage && !advantage ? "2d20kl" : "1d20";
    const roll = new Roll(`${die}${range} + ${bonus}`, data);
    await roll.evaluate();
    roll.options = { target, flavor, advantage, disadvantage };
    Object.defineProperties(roll, {
      isSuccess: { get() { return target === undefined ? undefined : this.total >= target; }, configurable: true },
      isFailure: { get() { return target === undefined ? undefined : this.total < target; }, configurable: true },
      d20: { get() { return this.dice[0]; }, configurable: true }
    });
    return roll;
  }
  async function toChat(roll, actor, flavor, create = true, more = {}) {
    if (create !== false) await ChatMessage.create({ content: `<div class="dice-roll"><div class="dice-formula">${roll.formula}</div><h4 class="dice-total">${roll.total}</h4></div>`,
      flavor, speaker: ChatMessage.getSpeaker({ actor }), rolls: [roll], roll, type: "check", system: {}, ...more });
  }

  /** Twice as many dice in every die term: «2d6» is «4d6» and «(@prof + 1)d10» is «(2 * (@prof + 1))d10». */
  function doubled(formula) {
    let out = "", rest = formula;
    for (let m; (m = /(\d*)d(\d+)/.exec(rest)); rest = rest.slice(m.index + m[0].length)) {
      out += rest.slice(0, m.index);
      if (m[1] || !out.endsWith(")")) { out += `${2 * (Number(m[1]) || 1)}d${m[2]}`; continue; }
      let at = out.length - 1, depth = 0;
      for (; at >= 0; at--) { if (out[at] === ")") depth++; else if (out[at] === "(" && !--depth) break; }
      while (/[a-z]/i.test(out[at - 1] ?? "")) at--;
      out = `${out.slice(0, at)}(2 * ${out.slice(at)})d${m[2]}`;
    }
    return out + rest;
  }

  ctx.CONFIG.Dice ??= {};
  /** dnd5e DamageRoll, as the module builds it: new DamageRoll(formula, data, { type, isCritical }). Criticals double the dice. */
  ctx.CONFIG.Dice.DamageRoll ??= class DamageRoll extends Roll {
    constructor(formula, data = {}, options = {}) {
      super(options.isCritical ? doubled(String(formula)) : formula, data);
      this.options = { ...options };
    }
    get isCritical() { return !!this.options.isCritical; }
    static async build(config = {}, _dialog = {}, message = {}) {
      const rolls = [];
      for (const r of config.rolls ?? []) {
        const roll = new this(r.parts.join(" + "), r.data ?? {}, { ...r.options, isCritical: config.isCritical });
        rolls.push(await roll.evaluate() ?? roll);
      }
      if (message.create !== false) await ChatMessage.create({ rolls, ...(message.data ?? {}) });
      return rolls;
    }
  };

  /* -------------------------------------------- activities */

  class Activity {
    static metadata = { type: "base" };
    constructor(data, item) {
      Object.assign(this, plain(data));
      this._id ??= data.id;
      Object.defineProperty(this, "item", { value: item, enumerable: false, writable: true });
      this.uses ??= {};
      this.consumption ??= { targets: [], scaling: { allowed: false } };
      this.consumption.targets ??= [];
      this.effects ??= [];
    }
    get id() { return this._id; }
    get actor() { return this.item?.actor ?? null; }
    get parent() { return this.item?.system; }
    get uuid() { return `${this.item?.uuid}.Activity.${this.id}`; }
    get relativeUUID() { return `.Item.${this.item?.id}.Activity.${this.id}`; }
    get isSpell() { return this.item?.type === "spell"; }
/** dnd5e 6 Activity#messageSources and TargetsField.getDescriptors: what a card says of its use is in its `system`, not in flags. */
    get messageSources() { return { activity: { type: this.type, id: this.id, uuid: this.uuid, name: this.name, img: this.img }, item: { type: this.item?.type, id: this.item?.id, uuid: this.item?.uuid, name: this.item?.name, img: this.item?.img } }; }
    get messageSystem() { return { ...this.messageSources, targets: [...(game.user?.targets ?? [])].map((t) => t.document ?? t).filter((t) => t.actor).map((t) => ({ actor: t.actor.uuid, token: t.uuid, name: t.name, ac: t.actor.system?.attributes?.ac?.value ?? null })) }; }
    get ability() {
      if (this.save?.dc?.calculation && DND5E.abilities[this.save.dc.calculation]) return this.save.dc.calculation;
      if (this.attack?.ability && DND5E.abilities[this.attack.ability]) return this.attack.ability;
      if (this.isSpell || this.save?.dc?.calculation === "spellcasting" || this.attack?.ability === "spellcasting") return spellAbility(this.actor, this.item);
      const fin = asSet(this.item?.system?.properties).has("fin"), a = this.actor?.system?.abilities;
      if (this.item?.type === "weapon" && fin && a) return num(a.dex?.mod) > num(a.str?.mod) ? "dex" : "str";
      return this.item?.type === "weapon" && /^r/.test(this.item?.system?.type?.value ?? "") ? "dex" : "str";
    }
    getRollData() {
      const data = this.actor?.getRollData?.() ?? {};
      data.item = { ...(this.item?.system ?? {}), level: num(this.item?.system?.level) };
      data.activity = { uses: { ...this.uses } };
      // dnd5e's Scaling: @scaling is the number of steps counting the first, @scaling.increase the steps above it.
      const increase = num(this.item?.flags?.dnd5e?.scaling);
      data.scaling = { increase, value: 1 + increase, valueOf: () => 1 + increase, toString: () => String(1 + increase) };
      data.mod = num(this.actor?.system?.abilities?.[this.ability]?.mod);
      return data;
    }
    /** dnd5e 6 Activity#use(usage, dialog, message). */
    async use(usage = {}, dialog = {}, message = {}) {
      if (!this.item?.isOwner) return undefined;
      return this.item.clone().system.activities.get(this.id).runUse(usage, dialog, message);
    }
    /** The rest of Activity#use, on the clone dnd5e makes: a hook that changes it never reaches the sheet. */
    async runUse(usage, dialog, message) {
      // Live objects (a Midi workflow, an event) are kept by reference: the merge clones plain data only.
      const { workflow, event, ...rest } = usage;
      const usageConfig = ctx.foundry.utils.mergeObject({ create: {}, concentration: { begin: !!this.duration?.concentration },
        consume: { resources: true, spellSlot: true }, scaling: 0 }, rest, { inplace: false });
      usageConfig.event = event ?? null;
      if (workflow) usageConfig.workflow = workflow;
      const dialogConfig = { configure: false, ...dialog };
      const messageConfig = ctx.foundry.utils.mergeObject({ create: true, data: { type: "usage", system: { ...this.messageSystem, scaling: 0 } },
        hasConsumption: this.consumption.targets.length > 0 }, message, { inplace: false });
      if (workflow) messageConfig.workflow ??= undefined;
      if (Hooks.call("dnd5e.preUseActivity", this, usageConfig, dialogConfig, messageConfig) === false) return undefined;
      // _prepareUsageScaling: the item copy remembers the scaling and its damage and healing rolls read it.
      if (num(usageConfig.scaling)) ctx.foundry.utils.setProperty(this.item, "flags.dnd5e.scaling", num(usageConfig.scaling));
      // Activity#_prepareUsageScaling also writes it on the card, where the GM reads what was paid.
      if (num(usageConfig.scaling)) ctx.foundry.utils.setProperty(messageConfig, "data.system.scaling", num(usageConfig.scaling));
      const updates = await this.consume(usageConfig, messageConfig);
      if (updates === false) return undefined;
      const results = { effects: [], templates: [], updates, message: null };
      if (usageConfig.concentration?.begin && this.actor) {
        const held = await this.actor.beginConcentrating(this, { "flags.dnd5e.scaling": usageConfig.scaling });
        if (held) { results.effects.push(held); ctx.foundry.utils.setProperty(messageConfig, "data.system.concentration", held.id); }
      }
      if (Hooks.call("dnd5e.preCreateUsageMessage", this, messageConfig) !== false && messageConfig.create !== false) {
        results.message = await ChatMessage.create(ctx.foundry.utils.mergeObject({
          content: usageCard(this), speaker: ChatMessage.getSpeaker({ actor: this.actor }) }, messageConfig.data ?? {}, { inplace: false }));
        Hooks.callAll("dnd5e.postCreateUsageMessage", this, results.message);
      }
      await this._finalizeUsage?.(usageConfig, results);
      Hooks.callAll("dnd5e.postUseActivity", this, usageConfig, results);
      return results;
    }
    /** dnd5e 6 Activity#consume(usage, message): resolves consumption targets into actor, item and activity updates. */
    async consume(usageConfig = {}, messageConfig = {}) {
      if (Hooks.call("dnd5e.preActivityConsumption", this, usageConfig, messageConfig) === false) return false;
      const updates = { activity: {}, actor: {}, create: [], delete: [], item: [], rolls: [] };
      if (usageConfig.consume?.resources !== false) {
        const scale = num(usageConfig.scaling);
        for (const t of this.consumption.targets) {
          const amount = num(simplify(t.value || 1, this.getRollData())) + num(simplify(t.scaling?.formula || 0, this.getRollData())) * scale;
          if (t.type === "activityUses" || (t.type === "itemUses" && !t.target)) {
            const self = t.type === "activityUses";
            const uses = self ? this.uses : this.item.system.uses ?? {};
            const max = num(simplify(uses.max, this.getRollData()));
            if (max && num(uses.spent) + amount > max) return failure(this, `${this.item.name}: no uses left`);
            if (self) updates.activity["uses.spent"] = num(uses.spent) + amount;
            else updates.item.push({ _id: this.item.id, "system.uses.spent": num(uses.spent) + amount });
          } else if (t.type === "itemUses") {
            const other = this.actor?.items.get(t.target) ?? this.actor?.items.find((i) => i.uuid === t.target || i.system?.identifier === t.target);
            if (!other) return failure(this, `${this.item.name}: missing item ${t.target}`);
            const max = num(simplify(other.system.uses?.max, this.getRollData()));
            if (max && num(other.system.uses?.spent) + amount > max) return failure(this, `${other.name}: no uses left`);
            updates.item.push({ _id: other.id, "system.uses.spent": num(other.system.uses?.spent) + amount });
          } else if (t.type === "attribute" && this.actor) {
            const cur = num(getPath(this.actor.system, t.target));
            if (cur - amount < 0) return failure(this, `${this.item.name}: not enough ${t.target}`);
            updates.actor[`system.${t.target}`] = cur - amount;
          }
        }
      }
      if (Hooks.call("dnd5e.activityConsumption", this, usageConfig, messageConfig, updates) === false) return false;
      // _mergeActivityUpdates: activity changes become changes of its item.
      if (Object.keys(updates.activity).length) {
        const patch = { _id: this.item.id };
        for (const [k, v] of Object.entries(updates.activity)) patch[`system.activities.${this.id}.${k}`] = v;
        const same = updates.item.find((u) => u._id === this.item.id);
        if (same) Object.assign(same, patch); else updates.item.push(patch);
      }
      // ActorDeltasField.getDeltas: what was consumed, stored on the usage card as message.system.deltas.
      const deltaOf = (doc, changes) => Object.entries(ctx.foundry.utils.flattenObject?.(changes) ?? changes).flatMap(([keyPath, value]) => {
        const cur = keyPath.startsWith("system.activities") ? getPath(doc.system.activities?.get(keyPath.slice(18).split(".")[0]) ?? {}, keyPath.slice(18).split(".").slice(1).join("."))
          : getPath(doc, keyPath);
        const delta = Number(value) - Number(cur);
        return delta && !Number.isNaN(delta) ? [{ keyPath, delta }] : [];
      });
      const consumed = { actor: deltaOf(this.actor, updates.actor), item: {} };
      for (const { _id, ...changes } of updates.item) { const d = deltaOf(this.actor.items.get(_id), changes); if (d.length) consumed.item[_id] = d; }
      if (!consumed.actor.length) delete consumed.actor;
      if (!Object.keys(consumed.item).length) delete consumed.item;
      if (Object.keys(updates.actor).length) await this.actor.update(updates.actor);
      if (updates.item.length) await this.actor.updateEmbeddedDocuments("Item", updates.item);
      Object.assign(this.uses, this.actor.items.get(this.item.id)?.system.activities.get(this.id)?.uses ?? {});
      if (Object.keys(consumed).length) ctx.foundry.utils.setProperty(messageConfig, "data.system.deltas", consumed);
      Hooks.callAll("dnd5e.postActivityConsumption", this, usageConfig, messageConfig, updates);
      return updates;
    }
    /** dnd5e 6 Activity#refund(consumed): what the card says was consumed goes back, on top of later changes. */
    async refund(consumed = {}) {
      const { getProperty } = ctx.foundry.utils, actor = {};
      for (const { keyPath, delta } of consumed.actor ?? []) actor[keyPath] = num(getProperty(this.actor, keyPath)) - delta;
      const items = Object.entries(consumed.item ?? {}).flatMap(([_id, rows]) => {
        const item = this.actor.items.get(_id);
        return item ? [{ _id, ...Object.fromEntries(rows.map(({ keyPath, delta }) => { const [id, ...rest] = keyPath.startsWith("system.activities") ? keyPath.slice(18).split(".") : [];
          return [keyPath, num(id ? getProperty(item.system.activities?.get(id) ?? {}, rest.join(".")) : getProperty(item, keyPath)) - delta]; })) }] : [];
      });
      if (Object.keys(actor).length) await this.actor.update(actor);
      if (items.length) await this.actor.updateEmbeddedDocuments("Item", items);
    }
    /** DataModel#updateSource: dotted or nested changes applied to this activity in place. */
    updateSource(changes = {}) {
      const flat = ctx.foundry.utils.expandObject(changes);
      ctx.foundry.utils.mergeObject(this, flat);
      return changes;
    }
    /** dnd5e Activity#getActionType: mwak, rwak, msak or rsak. */
    get actionType() {
      const type = this.attack?.type ?? {}, classification = type.classification || (this.item?.type === "weapon" ? "weapon" : "spell");
      return this.type === "attack" ? `${type.value === "ranged" ? "r" : "m"}${classification === "spell" ? "s" : "w"}ak` : this.type;
    }
    get damageParts() { return this.damage?.parts ?? []; }
    /** Damage formula of one part, as dnd5e builds it. */
    partFormula(p, scaling = 0) {
      // DamageData#scaledFormula also scales a custom formula: more dice in its first term, and the scaling formula appended.
      if (p.custom?.enabled) {
        const steps = scaling && p.scaling?.mode === "whole" ? scaling : scaling && p.scaling?.mode === "half" ? Math.floor(scaling / 2) : 0, own = String(p.custom.formula || "0");
        return steps ? [own.replace(/^(\d+)d/, (_m, n) => `${Number(n) + num(p.scaling.number) * steps}d`), p.scaling.formula ? `${steps} * (${p.scaling.formula})` : ""].filter(Boolean).join(" + ") : own;
      }
      let n = num(p.number);
      if (scaling && p.scaling?.number) n += num(p.scaling.number) * scaling;
      const dice = n && p.denomination ? `${n}d${p.denomination}` : "";
      // DamageData#scaledFormula: a custom scaling formula is altered by the increase and appended.
      const extra = scaling && p.scaling?.mode === "whole" && p.scaling?.formula ? `${scaling} * (${p.scaling.formula})` : "";
      return [dice, p.bonus, extra].filter((x) => x !== "" && x != null).join(" + ") || "0";
    }
    getDamageConfig(config = {}) {
      const scaling = num(config.scaling ?? this.item?.flags?.dnd5e?.scaling);
      const parts = this.type === "heal" && this.healing ? [this.healing] : this.damageParts;
      const sys = this.item?.system ?? {}, weapon = this.type === "attack" && this.item?.type === "weapon";
      // AttackActivity#_getDamageParts and #_processDamagePart: the weapon's own damage, the modifier and the actor's bonuses.
      const base = weapon && this.damage?.includeBase !== false && (num(sys.damage?.base?.number) || sys.damage?.base?.custom?.enabled || sys.damage?.base?.bonus) ? sys.damage.base : null;
      const extras = (index) => {
        const bonus = index === 0 && this.type === "attack" ? this.actor?.system?.bonuses?.[this.actionType]?.damage : "", out = [];
        if (bonus && !/^0+$/.test(bonus)) out.push(String(bonus).replace(/^\s*\+\s*/, ""));
        if (index !== 0 || !base) return out;
        const natural = this.attack?.type?.classification === "spell" && sys.type?.value === "natural";
        if (/d\d/.test(this.partFormula(base, 0)) && !natural && !/@mod/.test(this.partFormula(base, 0))) out.push("@mod");
        if (num(sys.magicalBonus) && asSet(sys.properties).has("mgc")) out.push(String(num(sys.magicalBonus)));
        return out;
      };
      return { ...config, rolls: [...(base ? [base] : []), ...parts].map((p, index) => ({ parts: [this.partFormula(p, p === base ? 0 : scaling), ...extras(index)], data: this.getRollData(),
        ...(p === base ? { base: true } : {}), options: { type: [...asSet(p.types)][0] ?? (this.type === "heal" ? "healing" : ""), types: [...asSet(p.types)] } })), subject: this, scaling };
    }
    async rollDamage(config = {}, dialog = {}, message = {}) {
      const cfg = this.getDamageConfig(config);
      if (!cfg.rolls.length) return null;
      if (this.type === "heal" && Hooks.call("dnd5e.preRollHealing", cfg, dialog, message) === false) return null;
      if (!preRoll("Damage", cfg, dialog, message)) return null;
      Hooks.callAll("dnd5e.postDamageRollConfiguration", cfg.rolls, cfg, dialog, message);
      const rolls = [];
      // dnd5e default critical: every die term rolls twice as many dice (bonuses are not doubled).
      const isCritical = cfg.isCritical ?? config.isCritical;
      const crit = (f) => (isCritical ? doubled(f) : f);
      for (const r of cfg.rolls) {
        const roll = new Roll(crit(r.parts.join(" + ")), r.data);
        await roll.evaluate();
        roll.options = { ...r.options, critical: !!isCritical };
        rolls.push(roll);
      }
      if (message.create !== false) await ChatMessage.create({ flavor: `${this.item.name} — ${this.type === "heal" ? "Healing" : "Damage"}`,
        content: rolls.map((r) => `<div class="dice-roll"><h4 class="dice-total">${r.total}</h4> ${r.options.type}</div>`).join(""),
        speaker: ChatMessage.getSpeaker({ actor: this.actor }), rolls, roll: rolls[0], type: "damage", system: { ...this.messageSystem, origin: ctx.foundry.utils.getProperty(message, "data.system.origin") ?? null }, flags: message.data?.flags ?? {} });
      Hooks.callAll(this.type === "heal" ? "dnd5e.rollHealing" : "dnd5e.rollDamage", rolls, { subject: this });
      Hooks.callAll("dnd5e.rollDamageV2", rolls, { subject: this });
      return rolls;
    }
    rollHealing(config, dialog, message) { return this.rollDamage(config, dialog, message); }
    get labels() {
      return { activation: DND5E.activityActivationTypes[this.activation?.type]?.label ?? "", save: this.save?.dc ? `DC ${this.save.dc.value}` : "",
        toHit: this.attack ? `${this.attackBonus >= 0 ? "+" : ""}${this.attackBonus}` : "" };
    }
  }

  class AttackActivity extends Activity {
    static metadata = { type: "attack" };
    get attackBonus() {
      const a = this.actor, data = this.getRollData();
      const bonus = num(simplify(this.attack?.bonus, data));
      if (this.attack?.flat) return bonus;
      const all = num(simplify(String(a?.system?.bonuses?.[this.actionType]?.attack ?? "").replace(/^\s*\+\s*/, "") || "0", data));
      const magic = this.item?.type === "weapon" && asSet(this.item.system.properties).has("mgc") ? num(this.item.system.magicalBonus) : 0;
      return num(a?.system?.abilities?.[this.ability]?.mod) + num(a?.system?.attributes?.prof) + bonus + all + magic;
    }
    getAttackData() { return { ability: this.ability, bonus: this.attackBonus, type: this.attack?.type ?? {} }; }
    async rollAttack(config = {}, dialog = {}, message = {}) {
      const cfg = { advantage: false, disadvantage: false, ...config, subject: this };
      cfg.rolls = [{ parts: [String(this.attackBonus)], data: this.getRollData(), options: { criticalSuccess: Number(this.attack?.critical?.threshold) || 20 } }];
      if (cfg.ammunition === undefined) cfg.ammunition = this.item.flags?.dnd5e?.last?.[this.id]?.ammunition;
      if (!preRoll("Attack", cfg, dialog, message)) return null;
      cfg.hookNames = [...(config.hookNames ?? []), "attack", "d20Test"];
      if (Hooks.call("dnd5e.preRollD20TestV2", cfg, dialog, message) === false) return null;
      const [first] = cfg.rolls, threshold = Number(first.options?.criticalSuccess) || 20;
      const roll = await d20(first.parts.join(" + "), { ...cfg, target: config.target, data: first.data, elvenAccuracy: first.options?.elvenAccuracy === true, minimum: first.options?.minimum, maximum: first.options?.maximum });
      Object.defineProperty(roll, "isCritical", { get() { return this.d20?.results?.some((r) => r.active && r.result >= threshold); }, configurable: true });
      await toChat(roll, this.actor, `${this.item.name} — Attack`, message.create, { type: "attack", system: { ...this.messageSystem, origin: ctx.foundry.utils.getProperty(message, "data.system.origin") ?? null } });
      // As dnd5e 6.1: the piece that is fired leaves the quiver after the hooks, which can change that.
      const ammo = cfg.ammunition ? this.actor?.items.get(cfg.ammunition) : null;
      if (ammo) roll.options = { ...(roll.options ?? {}), ammunition: ammo.id };
      const quantity = ammo ? Math.max(0, num(ammo.system.quantity) - 1) : 0, ammoUpdate = ammo ? { id: ammo.id, quantity, destroy: !!ammo.system.uses?.autoDestroy && quantity === 0 } : null;
      Hooks.callAll("dnd5e.rollAttack", [roll], { subject: this, ammoUpdate });
      Hooks.callAll("dnd5e.rollAttackV2", [roll], { subject: this, ammoUpdate });
      if (ammoUpdate?.destroy) await this.actor.deleteEmbeddedDocuments("Item", [ammoUpdate.id]);
      else if (ammoUpdate) await this.actor.updateEmbeddedDocuments("Item", [{ _id: ammoUpdate.id, "system.quantity": ammoUpdate.quantity }]);
      return [roll];
    }
  }
  class SaveActivity extends Activity {
    static metadata = { type: "save" };
    constructor(data, item) {
      super(data, item);
      this.save ??= {};
      this.save.ability = asSet(this.save.ability);
      this.save.dc ??= { calculation: "spellcasting", formula: "" };
      const self = this;
      Object.defineProperty(this.save.dc, "value", { get() { return saveDC(self); }, enumerable: false, configurable: true,
        // dnd5e prepares a plain number: whoever changes it changes this copy of the activity.
        set(value) { Object.defineProperty(this, "value", { value, writable: true, enumerable: false, configurable: true }); } });
    }
  }
  /** dnd5e SummonActivity: the same changes per token (AC, HP, proficiency, size, flags) and the same hooks. Needs openCanvas(). */
  class SummonActivity extends Activity {
    static metadata = { type: "summon" };
    get canSummon() { return true; }
    get availableProfiles() { return this.profiles ?? []; }
    async _finalizeUsage(usage, results) {
      if (!ctx.canvas?.scene || usage.create?.summons === false) return;
      results.summoned = await this.placeSummons({ profile: usage.summons?.profile ?? this.profiles?.[0]?._id, ...usage.summons });
    }
    async placeSummons(options) {
      const profile = this.profiles.find((p) => p._id === options.profile), data = this.getRollData();
      if (Hooks.call("dnd5e.preSummon", this, profile, options) === false) return undefined;
      const actor = await ctx.fromUuid(profile.uuid);
      if (!actor) throw new Error(`Summon profile without an actor: ${profile.uuid}`);
      const rollData = { ...data, summon: { ...actor.getRollData(), flags: actor.flags } }, tokens = [];
      const value = (f) => { const v = new Roll(String(f), rollData); v.evaluateSync(); return v.total; };
      const count = profile.count ? value(profile.count) : 1;
      for (let i = 0; i < count; i++) {
        const actorUpdates = { effects: [], items: [] }, tokenUpdates = {};
        const at = actor.system.attributes;
        actorUpdates["flags.dnd5e.summon"] = { mod: data.mod, origin: this.item.uuid, activity: this.id, profile: profile._id };
        const fx = (id, key, mode, v) => actorUpdates.effects.push({ _id: id, name: key, changes: [{ key, mode, value: String(v), priority: 20 }] });
        if (this.match?.proficiency) fx("dnd5eMatchProfic", "system.attributes.prof", 5, num(this.actor.system.attributes.prof));
        if (this.bonuses?.ac && value(this.bonuses.ac)) fx("dnd5eACBonus0000", "system.attributes.ac.bonus", 2, value(this.bonuses.ac));
        const hp = this.bonuses?.hp ? value(this.bonuses.hp) : 0;
        if (hp) { actorUpdates["system.attributes.hp.max"] = num(at.hp.max) + hp; actorUpdates["system.attributes.hp.value"] = num(at.hp.value) + hp; }
        const size = [...(this.creatureSizes ?? [])][0];
        if (size) actorUpdates["system.traits.size"] = size;
        const config = { actor, placement: { x: 1000 + 100 * i, y: 1200 }, tokenUpdates, actorUpdates };
        if (Hooks.call("dnd5e.preSummonToken", this, profile, config, options) === false) continue;
        const token = (await actor.getTokenDocument({ ...config.placement, ...config.tokenUpdates })).toObject();
        token.delta = config.actorUpdates;
        Hooks.callAll("dnd5e.summonToken", this, profile, token, options);
        tokens.push(token);
      }
      const made = await ctx.canvas.scene.createEmbeddedDocuments("Token", tokens, {});
      Hooks.callAll("dnd5e.postSummon", this, profile, made, options);
      return made;
    }
  }
  const named = (type, Base = Activity) => ({ [type]: class extends Base { static metadata = { type }; } })[type];
  const classes = { attack: AttackActivity, save: SaveActivity, damage: named("damage"), heal: named("heal"), utility: named("utility"),
    check: named("check"), summon: SummonActivity, cast: named("cast"), enchant: named("enchant"), forward: named("forward"),
    order: named("order"), transform: named("transform") };
  CONFIG().DND5E.activityTypes = Object.fromEntries(Object.entries(classes).map(([k, cls]) => [k, { documentClass: cls, label: k[0].toUpperCase() + k.slice(1) }]));

  function saveDC(act) {
    const dc = act.save?.dc ?? {}, a = act.actor;
    if (!a) return 8;
    if (dc.calculation === "" || dc.calculation == null) return num(simplify(dc.formula, act.getRollData()), 8);
    const ab = dc.calculation === "spellcasting" ? spellAbility(a, act.item) : dc.calculation;
    return 8 + num(a.system.attributes?.prof) + num(a.system.abilities?.[ab]?.mod);
  }
  function spellAbility(actor, item) {
    return item?.system?.ability || actor?.system?.attributes?.spellcasting || "int";
  }
  function failure(act, msg) { ctx.ui.notifications.warn(msg); return false; }
  function usageCard(act) {
    const dc = act.save?.dc ? `<p class="save">${[...act.save.ability].map((k) => DND5E.abilities[k]?.label ?? k).join("/")} save DC ${act.save.dc.value}</p>` : "";
    const hit = act.type === "attack" ? `<p class="attack">To hit ${act.labels.toHit}</p>` : "";
    return `<div class="dnd5e2 chat-card activation-card" data-activity-uuid="${act.uuid}"><section class="card-header"><strong>${act.item.name}</strong> — ${act.name ?? act.type}</section>${hit}${dc}</div>`;
  }

  class ActivityCollection extends Map {
    [Symbol.iterator]() { return this.values(); }
    get contents() { return [...this.values()]; }
    getByType(type) { return this.contents.filter((a) => a.type === type); }
    find(fn) { return this.contents.find(fn); }
    filter(fn) { return this.contents.filter(fn); }
    some(fn) { return this.contents.some(fn); }
    map(fn) { return this.contents.map(fn); }
    toObject() {
      return Object.fromEntries(this.contents.map((a) => {
        const o = plain(a);
        if (o.uses && Object.hasOwn(a.uses ?? {}, "_formula")) { o.uses.max = a.uses._formula; delete o.uses.value; }
        return [a.id, o];
      }));
    }
  }
  ctx.dnd5e.dataModels = { activity: Object.fromEntries(Object.entries(classes).map(([k, c]) => [`${k[0].toUpperCase()}${k.slice(1)}ActivityData`, c])) };
  ctx.dnd5e.documents = { activity: classes, Actor5e: Actor, Item5e: Item };
  ctx.dnd5e.applications = { actor: {}, advancement: {} };
  ctx.dnd5e.config = CONFIG().DND5E;
  game.dnd5e = ctx.dnd5e;

  /** Plain activity data (and leftovers of a dotted update) → ActivityCollection of Activity instances. */
  function syncActivities(item) {
    const sys = item.system ??= {};
    const src = sys.activities;
    let coll = src instanceof ActivityCollection ? src : null;
    const entries = coll ? Object.entries(coll) : Object.entries(src ?? {});
    if (!coll) coll = new ActivityCollection();
    for (const [id, data] of entries) {
      if (coll === src) delete coll[id];
      if (id.startsWith("-=")) { coll.delete(id.slice(2)); continue; }
      const prev = coll.get(id);
      const merged = prev ? ctx.foundry.utils.mergeObject(plain(prev), plain(data), { inplace: false }) : { ...plain(data), _id: data._id ?? id };
      const Cls = ctx.CONFIG.DND5E.activityTypes?.[merged.type]?.documentClass ?? classes[merged.type] ?? Activity;
      coll.set(id, new Cls(merged, item));
    }
    sys.activities = coll;
  }

  /* -------------------------------------------- items */

  const baseItemToObject = Item.prototype.toObject;
  /** Enchantments (dnd5e EnchantmentData): their changes apply to the item's prepared data and its activities, never to its source. */
  const enchanted = new WeakMap();
  const { getProperty: readPath, setProperty: writePath } = ctx.foundry.utils;
  function disenchant(item) {
    for (const { doc, key, before, after } of [...enchanted.get(item) ?? []].reverse()) if (readPath(doc, key) === after) writePath(doc, key, before);
    enchanted.delete(item);
  }
  function enchant(item) {
    disenchant(item);
    const log = [], data = item.actor?.getRollData?.() ?? {};
    for (const e of item.effects ?? []) {
      if (e.type !== "enchantment" || !e.transfer || e.disabled || e.duration?.expired) continue; // EnchantmentData#isApplied asks for transfer
      for (const c of e.changes?.length ? e.changes : e.system?.changes ?? []) {
        const inActivity = /^activities\[([^\]]+)\]\.(.+)$/.exec(c.key);
        const docs = inActivity ? [...item.system.activities ?? []].filter((a) => a.type === inActivity[1]) : [item], key = inActivity?.[2] ?? c.key;
        for (const doc of docs) {
          const now = readPath(doc, key), after = changed(now, c, data, /\.bonus$/.test(key));
          if (after === undefined) continue;
          log.push({ doc, key, before: now, after }); writePath(doc, key, after);
        }
      }
    }
    if (log.length) enchanted.set(item, log);
  }
  const FX_MODES = { 0: "custom", 1: "multiply", 2: "add", 3: "downgrade", 4: "upgrade", 5: "override" };
  /** New value of one change, or undefined when it has nothing to do. Sets and lists gain (or replace) their entry. */
  function changed(now, c, data, formula = false) {
    const mode = c.type ?? FX_MODES[c.mode] ?? "add", raw = String(c.value);
    if (now instanceof Set || Array.isArray(now)) {
      const list = mode === "override" ? [] : [...now], entries = raw.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
      const next = [...new Set([...list, ...entries])];
      return now instanceof Set ? new Set(next) : next;
    }
    if (now && typeof now === "object") return undefined;
    if (formula) return mode === "override" ? raw : [now, raw].filter((x) => x !== "" && x != null).join(" ").replace(/^\s*\+\s*/, "");
    const n = /^[\s\d@+*/().-]*$|@/.test(raw) ? simplify(raw.replace(/^\s*\+/, ""), data) : NaN;
    if (mode === "override" || mode === "custom") return Number.isFinite(n) && raw.trim() !== "" ? n : raw;
    if (!Number.isFinite(n)) return undefined;
    return mode === "multiply" ? num(now) * n : mode === "upgrade" ? Math.max(num(now), n) : mode === "downgrade" ? Math.min(num(now), n) : num(now) + n;
  }
  /** dnd5e 6 prepares uses.max from its formula (kept here as a hidden copy) and derives uses.value. */
  function prepareUses(uses, data) {
    if (!uses || typeof uses !== "object") return;
    const hidden = (k, v) => Object.defineProperty(uses, k, { value: v, writable: true, enumerable: false, configurable: true });
    // An update that wrote uses.max (anything but the number prepared last time) replaces the formula.
    if (!Object.hasOwn(uses, "_formula") || uses.max !== uses._prepared) hidden("_formula", uses.max);
    const f = uses._formula;
    uses.max = f === "" || f == null ? "" : Number.isFinite(Number(f)) ? Number(f) : num(simplify(f, data));
    hidden("_prepared", uses.max);
    uses.spent = num(uses.spent);
    uses.value = uses.max === "" ? null : Math.max(0, uses.max - uses.spent);
  }
  Item.prototype.prepare = function () {
    syncActivities(this);
    enchant(this);
    const data = this.actor?.getRollData?.() ?? {};
    prepareUses(this.system.uses, data);
    for (const a of this.system.activities ?? []) prepareUses(a.uses, data);
  };
  Item.prototype.toObject = function () {
    const worn = enchanted.has(this);
    disenchant(this);
    try { return itemSource.call(this); } finally { if (worn) enchant(this); }
  };
  const itemSource = function () {
    const acts = this.system?.activities;
    const o = baseItemToObject.call(this);
    if (acts instanceof ActivityCollection) o.system.activities = acts.toObject();
    // Source data, as dnd5e serializes it: the uses formula, not the prepared number.
    const uses = this.system?.uses;
    if (uses && Object.hasOwn(uses, "_formula") && o.system?.uses) { o.system.uses.max = uses._formula; delete o.system.uses.value; }
    return o;
  };
  /** Document#clone({}, {keepId: true}): same ids and parent, its own data. dnd5e and Midi use an activity on such a copy. */
  Item.prototype.clone = function (changes = {}) {
    const copy = new Item(ctx.foundry.utils.mergeObject(this.toObject(), changes), this.parent);
    const uses = this.system.uses;
    copy.prepare();
    if (uses?._formula !== undefined && copy.system.uses) copy.system.uses.spent = uses.spent;
    return copy;
  };
  /** DataModel#updateSource on a document: dotted paths, activities included, without hooks. */
  const Doc = Object.getPrototypeOf(Object.getPrototypeOf(Item)); // the base every document, effects included, extends
  Doc.prototype.updateSource ??= function (changes = {}) {
    for (const [path, value] of Object.entries(changes)) {
      const act = this.system?.activities?.get && /^system\.activities\.([^.]+)\.(.+)$/.exec(path);
      const target = act ? this.system.activities.get(act[1]) : this;
      // An object merges into the one that is there, with what it derives (duration.remaining).
      if (path === "duration" && target?.documentName === "ActiveEffect" && target.duration && value) Object.assign(target.duration, value);
      else if (target) ctx.foundry.utils.setProperty(target, act ? act[2] : path, value);
      // Foundry v14 keeps the changes of an effect only in system.changes: the list of the old shape does not survive beside it.
      if (path === "system.changes" && target?.documentName === "ActiveEffect" && Array.isArray(target.changes)) target.changes = [];
    }
    return changes;
  };
  Item.prototype.use = async function (config = {}, dialog = {}, message = {}) {
    const act = this.system.activities?.contents?.[0];
    return act ? act.use(config, dialog, message) : undefined;
  };
  Object.defineProperty(Item.prototype, "isActive", { get() { return !!this.system?.activities?.size; }, configurable: true });

  /* -------------------------------------------- creation */

  game.time ??= { worldTime: 0, async advance(seconds) {
    this.worldTime += seconds;
    env.fire("updateWorldTime", this.worldTime, seconds, {}, game.user.id);
    // Foundry 14, in combat: the time that passes only counts; the effect ends when its event arrives (turnEvent below).
    if (v14() && game.combat?.started) { await turnEvent("updateWorldTime"); }
    // ActiveEffect5e#_onUpdate: out of combat an expired effect is deleted; in combat it stays, inactive.
    for (const actor of new Set([...game.actors, ...[...game.scenes].flatMap((sc) => [...sc.tokens.values()].map((t) => t.actor))].filter(Boolean))) {
      const over = [...actor.effects ?? []].filter((e) => e.duration?.expired && !e.flags?.dnd5e?.dependentOn);
      // One that was given more time can run out again.
      for (const e of actor.effects ?? []) if (e._emuExpired && !e.duration?.expired) e._emuExpired = false;
      if (over.length && !(game.combat?.combatants ?? []).some((c) => c.actor === actor)) await actor.deleteEmbeddedDocuments("ActiveEffect", over.map((e) => e.id));
      else if (over.length) {
        actor.prepare?.();
        // Core marks it once (DAE's default action); it is dnd5e that deletes it when combat ends.
        for (const e of over) if (!e._emuExpired) { e._emuExpired = true; await env.fire("updateActiveEffect", e, { duration: { expired: true } }, {}, game.user.id); }
      }
    }
    return this.worldTime;
  } };
  const SECONDS = { seconds: 1, rounds: 6, minutes: 60, hours: 3600, days: 86400 };
  const v14 = () => Number(game.release?.generation) >= 14;
  const lasts = (d) => (d?.value === null ? 0 : SECONDS[d?.units] ? num(d.value) * SECONDS[d.units] : num(d?.seconds) || num(d?.rounds) * 6) || null;
  /**
   * When an effect ends in Foundry 14 (client/documents/active-effect, dnd5e 6 module/documents/active-effect.mjs and DAE 14.6
   * src/module/patching.ts): its duration has passed AND its expiry event arrives. Rounds are counted by the round of the combat,
   * «turnStart» and «turnEnd» wait for the turn of whoever was acting when it began, and dnd5e adds the turns of the bearer
   * (targetStart, targetEnd) and of the source (sourceStart, sourceEnd), which never fire on the turn when it began.
   */
  const PSEUDO = new Set(["sourceStart", "sourceEnd", "targetStart", "targetEnd"]);
  const OLD_SPECIAL = { turnStart: "targetStart", turnEnd: "targetEnd", turnStartSource: "sourceStart", turnEndSource: "sourceEnd" };
  const fights = (actor) => !!game.combat?.started && (game.combat.combatants ?? []).some((c) => c.actor === actor);
  const lengthOf = (d) => (d?.value === null ? null : d?.value !== undefined && d.units ? { value: num(d.value), units: d.units } : num(d?.rounds) ? { value: num(d.rounds), units: "rounds" } : num(d?.seconds) ? { value: num(d.seconds), units: "seconds" } : null);
  function sourceActor(effect) {
    const o = effect.system?.origin ?? {};
    for (const uuid of [o.actor, o.item, o.activity, effect.origin]) {
      let doc = null; try { doc = uuid ? ctx.fromUuidSync(uuid) : null; } catch { doc = null; }
      if (doc) return doc.documentName === "Actor" ? doc : doc.actor ?? doc.item?.actor ?? null;
    }
    return null;
  }
  /** What is left at the round `round`, in the unit of the effect. */
  function leftAt(effect, round) {
    const length = lengthOf(effect.duration), start = effect.start ?? {};
    if (!length) return Infinity;
    const passed = (game.time.worldTime - num(start.time)) / 6;
    if (length.units === "rounds" && start.combat && start.combat === game.combat?.id) return length.value - (round - start.round) - Math.max(0, Math.floor(passed) - (game.combat.round - start.round));
    return length.value - (passed * 6) / (SECONDS[length.units] ?? 6);
  }
  function isExpiryEvent(effect, event, { round, turn, combatantId } = {}) {
    const expiry = effect.duration?.expiry ?? null, start = effect.start ?? {}, combat = game.combat;
    if (!expiry) return true;
    if (!PSEUDO.has(expiry)) return event === expiry && (!start.combatant || start.combatant === combatantId);
    if (event !== (expiry.endsWith("Start") ? "turnStart" : "turnEnd")) return false;
    if (!start.combat) return true;
    if (start.combat !== combat?.id) return false;
    const whose = expiry.startsWith("target") ? effect.parent : sourceActor(effect), own = combat.combatants.find((c) => c.actor === whose);
    if (!own) return start.round < round;
    return own.id === combatantId && (start.round !== round || start.turn !== turn);
  }
  async function turnEvent(event, context = {}) {
    for (const actor of new Set((game.combat?.combatants ?? []).map((c) => c.actor).filter(Boolean))) for (const e of [...actor.effects ?? []]) {
      if (e.transfer || e.duration?.expired || (lengthOf(e.duration) ? leftAt(e, context.round ?? game.combat.round) > 0 : !e.duration?.expiry) || !isExpiryEvent(e, event, context)) continue;
      e._over = true;
      actor.prepare?.();
      await env.fire("updateActiveEffect", e, { duration: { expired: true } }, { "expiry-reason": event }, game.user.id);
    }
  }
  /** Foundry 14: an effect knows when it started, how long remains, and that it has expired. */
  function trackDuration(effect) {
    const d = effect.duration ??= {};
    effect.start ??= { time: game.time.worldTime, combat: game.combat?.id ?? null, combatant: game.combat?.combatant?.id ?? null, round: game.combat?.round ?? null, turn: game.combat?.turn ?? null };
    d.startTime ??= game.time.worldTime;
    const left = () => { const total = lasts(d); return total ? total - (game.time.worldTime - (effect.start?.time ?? d.startTime)) : null; };
    const inFight = () => v14() && fights(effect.parent);
    Object.defineProperties(d, {
      remaining: { get: () => (inFight() ? leftAt(effect, game.combat.round) : left() ?? Infinity), configurable: true, enumerable: false },
      secondsRemaining: { get: () => { const l = inFight() ? leftAt(effect, game.combat.round) : null; return l === null ? left() ?? Infinity : l * (SECONDS[lengthOf(d)?.units] ?? 1); }, configurable: true, enumerable: false },
      // Out of combat any time that passes is the event of an effect that waits for a turn.
      expired: { get: () => (inFight() ? !!effect._over : (left() ?? (v14() && d.expiry && game.time.worldTime > (effect.start?.time ?? 0) ? 0 : 1)) <= 0), set(v) { effect._over = !!v; }, configurable: true, enumerable: false }
    });
  }
  /**
   * A started combat between actors with tokens, in turn order. next() ends the current turn: it moves the clock 6 s per
   * round and fires the hooks Foundry fires (combatTurn or combatRound, updateCombat, combatTurnChange).
   */
  env.startCombat = async (...actors) => {
    const combatants = actors.map((actor, i) => { const token = actor.getActiveTokens(false, true)[0];
      return { id: `emuCombatant${String(i).padStart(4, "0")}`, actor, actorId: actor.id, token, tokenId: token?.id, initiative: 20 - i, isOwner: true, isDefeated: false }; });
    const combat = { id: "emuCombat0000001", started: true, active: true, round: 1, turn: 0, flags: {}, combatants, turns: combatants, combatant: combatants[0],
      previous: { round: 0, turn: null }, current: { round: 1, turn: 0 }, getFlag(s, k) { return this.flags[s]?.[k]; }, async setFlag(s, k, v) { (this.flags[s] ??= {})[k] = v; return this; },
      async unsetFlag(s, k) { delete this.flags[s]?.[k]; return this; }, async update(c) { ctx.foundry.utils.mergeObject(this, ctx.foundry.utils.expandObject(c)); return this; } };
    const fire = async (name, ...args) => { env.fire(name, ...args); await env.settle(); };
    game.combats.set(combat.id, combat);
    game.combat = combat;
    combat.next = async () => {
      combat.previous = { round: combat.round, turn: combat.turn, combatantId: combat.combatant.id };
      const wraps = combat.turn + 1 >= combatants.length, change = { round: combat.round + Number(wraps), turn: wraps ? 0 : combat.turn + 1 };
      Object.assign(combat, change, { combatant: combatants[change.turn], current: { ...change, combatantId: combatants[change.turn].id } });
      await fire(wraps ? "combatRound" : "combatTurn", combat, change, { direction: 1 });
      await fire("updateCombat", combat, change, { direction: 1 }, game.user.id);
      await fire("combatTurnChange", combat, combat.previous, combat.current);
      if (wraps) await game.time.advance(6);
      if (v14()) {
        await turnEvent("turnEnd", combat.previous);
        await turnEvent("turnStart", combat.current);
      }
      await env.settle();
    };
    /** The GM steps back one turn, and a new initiative that moves whoever acts to another place of the order. */
    combat.back = async () => {
      combat.previous = { round: combat.round, turn: combat.turn, combatantId: combat.combatant.id };
      const wraps = combat.turn === 0, change = { round: combat.round - Number(wraps), turn: wraps ? combatants.length - 1 : combat.turn - 1 };
      Object.assign(combat, change, { combatant: combatants[change.turn], current: { ...change, combatantId: combatants[change.turn].id } });
      await fire("updateCombat", combat, change, { direction: -1 }, game.user.id);
      await env.settle();
    };
    combat.reorder = async () => {
      combat.previous = { round: combat.round, turn: combat.turn, combatantId: combat.combatant.id };
      combatants.push(combatants.shift());
      const change = { turn: combatants.indexOf(combat.combatant) };
      Object.assign(combat, change, { current: { round: combat.round, ...change, combatantId: combat.combatant.id } });
      await fire("updateCombat", combat, change, {}, game.user.id);
    };
    combat.end = async () => {
      // Combat5e#_onExit: what already ran out goes, and what waited for a turn of this combat.
      if (v14()) for (const { actor } of combatants) { const ids = [...actor.effects ?? []].filter((e) => !e.transfer && (e.duration?.expired || PSEUDO.has(e.duration?.expiry) && (!e.start?.combat || e.start.combat === combat.id))).map((e) => e.id); if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids); }
      game.combats.delete(combat.id); game.combat = null; await fire("deleteCombat", combat, {}, game.user.id); };
    await fire("combatStart", combat, { round: 1, turn: 0 });
    // Combat#startCombat updates the round and the turn: every client hears it.
    await fire("updateCombat", combat, { round: 1, turn: 0 }, {}, game.user.id);
    return combat;
  };

  /** Document.create: preCreate<Type> sees the document before it exists, may change it with updateSource, or cancel it. */
  const Owner = Object.getPrototypeOf(Item);
  Owner.prototype.createEmbeddedDocuments = async function (type, list = [], options = {}) {
    const Cls = type === "Item" ? Item : ctx.ActiveEffect, coll = type === "Item" ? this.items : this.effects, out = [];
    for (const source of list) {
      const data = plain(source?.toObject?.() ?? source);
      if (!options.keepId) delete data._id;
      const doc = new Cls(ctx.foundry.utils.expandObject(data), this);
      if (type === "ActiveEffect") {
        doc.statuses = asSet(doc.statuses); trackDuration(doc);
        if (v14() && this.documentName === "Actor") {
          // ActiveEffect5e#_preCreate, and then the hook of DAE that turns its old special durations into events and keeps the rounds.
          const length = lengthOf(doc.duration), old = doc.flags?.dae?.specialDuration;
          if (length) Object.assign(doc.duration, length);
          if (length && game.combat?.started && !doc.duration.expiry && length.units !== "turns") doc.duration.expiry = "turnStart";
          const first = game.modules.get("dae")?.active && Array.isArray(old) ? old.find((s) => OLD_SPECIAL[s]) : null;
          if (first && (!doc.duration.expiry || length && doc.duration.expiry === "turnStart")) { doc.duration.expiry = OLD_SPECIAL[first]; doc.flags.dae.specialDuration = old.filter((s) => s !== first); }
        }
      }
      if (Hooks.call(`preCreate${type}`, doc, data, options, game.user.id) === false) continue;
      coll.set(doc.id, doc);
      out.push(doc);
    }
    this.prepare?.();
    // Not awaited, as Hooks.callAll: a handler may wait for work this very creation is part of.
    for (const doc of out) env.fire(`create${type}`, doc, options, game.user.id);
    return out;
  };

  /* -------------------------------------------- actors */

  /**
   * Active effects change the prepared data, as Actor#applyActiveEffects does. The emulator keeps one copy of the data,
   * so each preparation first puts back what the last one changed (unless an update has written it since).
   */
  const applied = new WeakMap();
  function applyEffects(actor) {
    const { getProperty, setProperty } = ctx.foundry.utils;
    for (const [key, { before, after }] of applied.get(actor) ?? []) if (getProperty(actor, key) === after) setProperty(actor, key, before);
    const overlay = new Map();
    applied.set(actor, overlay);
    const effects = [...actor.effects ?? [], ...[...actor.items ?? []].flatMap((i) => [...i.effects ?? []].filter((e) => e.transfer))].filter((e) => !e.disabled && !e.isSuppressed && !e.duration?.expired);
    // In v14 the changes live in `system`: what an update wrote there counts over the list of the old shape.
    for (const e of effects) for (const c of e.system?.changes?.length ? e.system.changes : e.changes ?? []) {
      if (!/^(?:flags|system)\./.test(c.key) || /JJK[A-Z]/.test(String(c.value))) continue;
      const now = getProperty(actor, c.key) ?? (/^system\.traits\.\w+\.value$/.test(c.key) ? [] : undefined);
      const next = c.key.startsWith("system.bonuses.") ? [now, c.value].filter(Boolean).join(" ") : changed(now, c, actor.getRollData());
      if (next === undefined) continue;
      overlay.set(c.key, { before: overlay.has(c.key) ? overlay.get(c.key).before : now, after: next });
      setProperty(actor, c.key, next);
    }
  }
  /** The scores as they were written, without what effects add: what `_source` holds in Foundry. */
  Object.defineProperty(Actor.prototype, "_source", { configurable: true, get() {
    const abilities = Object.fromEntries(Object.entries(this.system?.abilities ?? {}).map(([k, x]) => [k, { ...x }]));
    for (const [key, { before, after }] of applied.get(this) ?? []) { const m = /^system\.abilities\.(\w+)\.value$/.exec(key); if (m && abilities[m[1]]?.value === after) abilities[m[1]].value = before; }
    return { system: { ...this.system, abilities } };
  } });
  const armor = new WeakMap();
  const basePrepare = Actor.prototype.prepare;
  Actor.prototype.prepare = function () {
    if (this.items) applyEffects(this);
    basePrepare.call(this);
    const s = this.system, attr = s.attributes ??= {};
    const lvl = num(s.details?.level, 1);
    if (this.type === "character") attr.prof = Math.floor((lvl + 7) / 4);
    else if (s.details?.cr !== undefined) attr.prof = Math.max(2, Math.floor((num(s.details.cr) + 7) / 4));
    // dnd5e works out the proficiency bonus before the effects: an effect that replaces it (match proficiency of a summon) wins.
    for (const e of this.effects ?? []) if (!e.disabled) for (const c of e.system?.changes?.length ? e.system.changes : e.changes ?? []) if (c.key === "system.attributes.prof" && (c.type === "override" || Number(c.mode) === 5)) attr.prof = num(c.value, attr.prof);
    for (const [k, a] of Object.entries(s.abilities ??= {})) {
      a.value = num(a.value, 10);
      a.mod = Math.floor((a.value - 10) / 2);
      a.proficient = num(a.proficient);
      a.save = { value: a.mod + a.proficient * num(attr.prof) + num(s.bonuses?.abilities?.save) };
      a.dc = 8 + a.mod + num(attr.prof);
      if (!DND5E.abilities[k]) continue;
    }
    s.skills ??= {};
    for (const [k, def] of Object.entries(DND5E.skills)) {
      const sk = s.skills[k] ??= {};
      sk.ability ||= def.ability;
      sk.value = num(sk.value);
      sk.mod = num(s.abilities[sk.ability]?.mod);
      sk.total = sk.mod + Math.floor(sk.value * num(attr.prof));
      sk.passive = 10 + sk.total;
    }
    attr.hp ??= { value: 10, max: 10, temp: 0 };
    attr.hp.temp = num(attr.hp.temp);
    attr.hp.tempmax = num(attr.hp.tempmax);
    attr.hp.effectiveMax = num(attr.hp.max) + attr.hp.tempmax;
    // No clamp here: dnd5e clamps HP in derived data only, and this emulator keeps one copy (source = derived).
    // applyDamage, rests and updates keep HP within bounds as dnd5e does.
    attr.hp.value = num(attr.hp.value);
    attr.ac ??= {};
    // Armor Class: what the sheet had, plus the bonus and floor that effects add. A value written later is the new base.
    const seen = armor.get(attr.ac), base = seen && attr.ac.value === seen.total ? seen.base : ["flat", "natural"].includes(attr.ac.calc) && num(attr.ac.flat, 0) ? num(attr.ac.flat) : attr.ac.value ?? num(attr.ac.flat, 10 + num(s.abilities.dex?.mod));
    attr.ac.value = Math.max(num(base) + num(simplify(String(attr.ac.bonus || 0).replace(/^\s*\+/, ""), this.getRollData())), num(attr.ac.min));
    armor.set(attr.ac, { base: num(base), total: attr.ac.value });
    attr.exhaustion = num(attr.exhaustion);
    attr.death ??= { success: 0, failure: 0 };
    attr.movement ??= { walk: 30, units: "ft" };
    attr.senses ??= { ranges: {}, units: "ft" };
    attr.senses.ranges ??= {};
    attr.inspiration ??= false;
    const sc = attr.spellcasting || (this.type === "character" ? "" : "int");
    attr.spell = { ...(attr.spell ?? {}), abilityLabel: sc, mod: num(s.abilities[sc]?.mod), dc: 8 + num(attr.prof) + num(s.abilities[sc]?.mod) + num(s.bonuses?.spell?.dc) };
    attr.concentration ??= { ability: "con", limit: 1 };
    s.traits ??= {};
    for (const t of ["di", "dr", "dv", "ci"]) s.traits[t] ??= { value: [] };
    for (const i of this.items ?? []) i.prepare();
  };
  // Foundry: item effects apply to their actor only when transfer is true (the harness yields them all).
  Actor.prototype.allApplicableEffects = function* () {
    yield* this.effects;
    for (const i of this.items) for (const e of i.effects ?? []) if (e.transfer) yield e;
  };
  Object.defineProperty(Actor.prototype, "statuses", { configurable: true, get() {
    const out = new Set();
    for (const e of this.allApplicableEffects()) if (!e.disabled) for (const id of e.statuses ?? []) out.add(id);
    return out;
  } });
  Object.defineProperty(Actor.prototype, "concentration", { configurable: true, get() {
    const effects = new Set([...this.effects].filter((e) => [...(e.statuses ?? [])].includes("concentrating")));
    return { effects, items: new Set() };
  } });
  const baseRollData = Actor.prototype.getRollData;
  Actor.prototype.getRollData = function () {
    const d = baseRollData.call(this);
    d.prof = num(this.system.attributes?.prof);
    d.attributes = { ...d.attributes, prof: d.prof };
    d.details = { ...d.details, level: num(this.system.details?.level) };
    return d;
  };

  const D20_NAMES = { save: ["SavingThrow"], check: ["AbilityCheck"], skill: ["skill", "abilityCheck"], concentration: ["concentration", "SavingThrow"] };
  async function savingRoll(actor, kind, bonus, config, dialog, message, flavor) {
    const pre = { "save": "dnd5e.preRollSavingThrow", "check": "dnd5e.preRollAbilityCheck", "skill": "dnd5e.preRollSkill",
      "concentration": "dnd5e.preRollConcentration", "death": "dnd5e.preRollDeathSave" }[kind];
    const [asked] = config?.rolls ?? [];
    // As dnd5e: the first roll carries the parts and options that the hooks can change.
    const cfg = { ...config, subject: actor, rolls: [{ ...asked, parts: [String(bonus), ...(asked?.parts ?? [])], data: actor.getRollData(), options: { ...asked?.options } }] };
    if (Hooks.call(pre, cfg, dialog, message) === false) return null;
    // dnd5e calls each name twice, plain and with V2.
    if (Hooks.call(`${pre}V2`, cfg, dialog, message) === false) return null;
    // Then the names that every d20 roll shares (actor.mjs: hookNames), with the ability of a skill filled in.
    if (D20_NAMES[kind]) {
      cfg.hookNames = [...(config?.hookNames ?? []), ...D20_NAMES[kind], "d20Test"];
      if (kind === "skill") cfg.ability ??= actor.system.skills?.[cfg.skill]?.ability;
      if (kind === "concentration") cfg.ability ??= "con";
      if (Hooks.call("dnd5e.preRollD20TestV2", cfg, dialog, message) === false) return null;
    }
    const { parts, options = {} } = cfg.rolls[0];
    const roll = await d20(parts.join(" + "), { ...cfg, data: actor.getRollData(), flavor, minimum: options.minimum, maximum: options.maximum });
    await toChat(roll, actor, flavor, message?.create);
    return [roll];
  }
  Actor.prototype.rollSavingThrow = async function (config = {}, dialog = {}, message = {}) {
    if (typeof config === "string") config = { ability: config };
    const ab = config.ability;
    const rolls = await savingRoll(this, "save", num(this.system.abilities[ab]?.save?.value), config, dialog, message, `${DND5E.abilities[ab]?.label ?? ab} Saving Throw`);
    if (rolls) Hooks.callAll("dnd5e.rollSavingThrow", rolls, { ability: ab, subject: this });
    return rolls;
  };
  Actor.prototype.rollAbilityCheck = async function (config = {}, dialog = {}, message = {}) {
    if (typeof config === "string") config = { ability: config };
    const ab = config.ability;
    const rolls = await savingRoll(this, "check", num(this.system.abilities[ab]?.mod), config, dialog, message, `${DND5E.abilities[ab]?.label ?? ab} Check`);
    if (rolls) Hooks.callAll("dnd5e.rollAbilityCheck", rolls, { ability: ab, subject: this });
    return rolls;
  };
  Actor.prototype.rollSkill = async function (config = {}, dialog = {}, message = {}) {
    if (typeof config === "string") config = { skill: config };
    const sk = this.system.skills[config.skill];
    const rolls = await savingRoll(this, "skill", num(sk?.total), config, dialog, message, `${DND5E.skills[config.skill]?.label ?? config.skill} Check`);
    if (rolls) Hooks.callAll("dnd5e.rollSkill", rolls, { skill: config.skill, subject: this });
    return rolls;
  };
  Actor.prototype.rollConcentration = async function (config = {}, dialog = {}, message = {}) {
    const rolls = await savingRoll(this, "concentration", num(this.system.abilities.con?.save?.value), { target: 10, ...config }, dialog, message, "Concentration");
    if (rolls) Hooks.callAll("dnd5e.rollConcentration", rolls, { subject: this });
    return rolls;
  };
  Actor.prototype.rollDeathSave = async function (config = {}, dialog = {}, message = {}) {
    if (num(this.system.attributes.hp.value) > 0) return null;
    const rolls = await savingRoll(this, "death", 0, { target: 10, ...config }, dialog, message, "Death Saving Throw");
    if (!rolls) return null;
    const r = rolls[0], d = r.dice[0]?.results?.find((x) => x.active)?.result ?? r.total;
    const death = this.system.attributes.death, details = {};
    if (d === 20) { details.updates = { "system.attributes.death.success": 0, "system.attributes.death.failure": 0, "system.attributes.hp.value": 1 }; details.chatString = "DND5E.DeathSaveCriticalSuccess"; }
    else if (r.total >= 10) details.updates = { "system.attributes.death.success": Math.min(3, num(death.success) + 1) };
    else details.updates = { "system.attributes.death.failure": Math.min(3, num(death.failure) + (d === 1 ? 2 : 1)) };
    if (Hooks.call("dnd5e.rollDeathSave", rolls, details) !== false) await this.update(details.updates);
    return rolls;
  };

  /** dnd5e 6 Actor5e#calculateDamage. Returns the adjusted damages, or false when a hook cancelled. */
  Actor.prototype.calculateDamage = function (damages, options = {}) {
    if (Hooks.call("dnd5e.preCalculateDamage", this, damages, options) === false) return false;
    const traits = this.system.traits ?? {};
    const di = asSet(traits.di), dr = asSet(traits.dr), dv = asSet(traits.dv);
    const mult = num(options.multiplier, 1);
    for (const d of damages) {
      d.active ??= {};
      let m = HEALING.has(d.type) ? 1 : mult;
      // As Actor5e##changeIsIgnored: `ignore` can be true or say which types of each kind, and a downgraded type turns immunity
      // into resistance and drops a plain resistance.
      const all = options.ignore === true, down = options.downgrade === true || !!options.downgrade?.has?.(d.type) || !!options.downgrade?.has?.("ALL");
      const ignored = (kind) => all || options.ignore?.[kind] === true || !!options.ignore?.[kind]?.has?.(d.type) || !!options.ignore?.[kind]?.has?.("ALL");
      if (!HEALING.has(d.type)) {
        const immune = di.has(d.type) && !ignored("immunity");
        if (immune && !down) { m = 0; d.active.immunity = true; }
        else {
          if ((immune && down) || (dr.has(d.type) && !ignored("resistance") && !down)) { m *= 0.5; d.active.resistance = true; }
          if (dv.has(d.type) && !ignored("vulnerability")) { m *= 2; d.active.vulnerability = true; }
        }
      }
      d.active.multiplier = m;
      d.value = Math.floor(num(d.value) * m);
    }
    // dnd5e adds the list up before this hook: whoever changes a value there has to change the sum too.
    damages.temp = damages.reduce((n, d) => n + (d.type === "temphp" ? num(d.value) : 0), 0);
    damages.amount = damages.reduce((n, d) => n + (d.type === "temphp" ? 0 : d.type === "healing" ? -num(d.value) : num(d.value)), 0);
    Hooks.callAll("dnd5e.calculateDamage", this, damages, options);
    return damages;
  };
  /** dnd5e 6 Actor5e#applyDamage(damages, options). Positive = damage, healing types heal. */
  Actor.prototype.applyDamage = async function (damages, options = {}) {
    const hp = this.system.attributes.hp;
    if (Number.isFinite(Number(damages))) {
      damages = [{ value: Math.abs(Number(damages)), type: Number(damages) < 0 ? "healing" : "none", properties: new Set() }];
    }
    damages = this.calculateDamage(damages.map((d) => ({ ...d, properties: asSet(d.properties) })), options);
    if (!damages) return this;
    const { amount, temp } = damages;
    const deltaTemp = amount > 0 ? Math.min(num(hp.temp), amount) : 0;
    // The derived HP of dnd5e never pass the effective maximum (AttributesFields.prepareHitPoints): damage starts from there.
    const top = Math.max(num(hp.effectiveMax ?? hp.max), 0), from = Math.min(num(hp.value), top);
    const deltaHP = Math.max(-(top - from), Math.min(amount - deltaTemp, from));
    const updates = { "system.attributes.hp.temp": Math.max(num(hp.temp) - deltaTemp, temp), "system.attributes.hp.value": from - deltaHP };
    if (Hooks.call("dnd5e.preApplyDamage", this, amount, updates, options) === false) return this;
    await this.update(updates, { dhp: -deltaHP, damages, ...options });
    Hooks.callAll("dnd5e.applyDamage", this, amount, options);
    return this;
  };
  Actor.prototype.applyTempHP = function (amount = 0) {
    const hp = this.system.attributes.hp;
    return amount > num(hp.temp) ? this.update({ "system.attributes.hp.temp": amount }) : this;
  };
  Actor.prototype.toggleStatusEffect = async function (statusId, { active, overlay = false } = {}) {
    const existing = [...this.effects].filter((e) => [...(e.statuses ?? [])].includes(statusId));
    const want = active ?? !existing.length;
    if (!want) { if (existing.length) await this.deleteEmbeddedDocuments("ActiveEffect", existing.map((e) => e.id)); return false; }
    if (existing.length) return existing[0];
    const def = ctx.CONFIG.statusEffects.find((s) => s.id === statusId) ?? { id: statusId, name: statusId };
    const [effect] = await this.createEmbeddedDocuments("ActiveEffect", [{ name: def.name, img: def.img, statuses: [statusId], flags: { core: { overlay } } }]);
    return effect;
  };
  // Every actor of the emulator belongs to the player: isOwner is always true in the harness.
  Actor.prototype.testUserPermission ??= () => true;
  Actor.prototype.beginConcentrating = async function (activity, effectData = {}) {
    const data = { name: `Concentrating: ${activity?.item?.name ?? ""}`, statuses: ["concentrating"], origin: activity?.item?.uuid, system: { type: "concentrating" },
      duration: { value: activity?.duration?.value, units: `${activity?.duration?.units}s` },
      flags: { dnd5e: { scaling: effectData["flags.dnd5e.scaling"], item: { type: activity?.item?.type, id: activity?.item?.id, uuid: activity?.item?.uuid }, activity: { type: activity?.type, id: activity?.id, uuid: activity?.uuid } } } };
    if (Hooks.call("dnd5e.preBeginConcentrating", this, activity?.item, data, activity) === false) return null;
    const limit = num(this.system.attributes.concentration?.limit, 1);
    const current = [...this.concentration.effects];
    if (current.length >= limit) await this.endConcentration(current[0]);
    const [effect] = await this.createEmbeddedDocuments("ActiveEffect", [data]);
    Hooks.callAll("dnd5e.beginConcentrating", this, activity?.item, effect, activity);
    return effect;
  };
  // ActiveEffect5e#_onDeleteOperation: whatever depends on an effect goes with it.
  Hooks.on("deleteActiveEffect", async (effect) => {
    const uuid = effect.uuid, tokens = [...(ctx.canvas?.scene?.tokens ?? [])].map((t) => t.actor);
    if (uuid) for (const actor of new Set([...(game.actors ?? []), ...tokens].filter((x) => x?.effects))) {
      const ids = [...actor.effects].filter((e) => e.flags?.dnd5e?.dependentOn === uuid).map((e) => e.id);
      if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
    }
  });
  Actor.prototype.endConcentration = async function (target) {
    const all = [...this.concentration.effects];
    const pick = !target ? all : all.filter((e) => e === target || e.id === target?.id || e.flags?.dnd5e?.item?.uuid === target?.uuid);
    const ended = [];
    for (const effect of pick) {
      if (Hooks.call("dnd5e.preEndConcentration", this, effect) === false) continue;
      await this.deleteEmbeddedDocuments("ActiveEffect", [effect.id]);
      Hooks.callAll("dnd5e.endConcentration", this, effect);
      ended.push(effect);
    }
    return ended;
  };

  async function rest(actor, type, config = {}) {
    config = { type, dialog: false, chat: false, newDay: type === "long", ...config };
    if (Hooks.call(type === "long" ? "dnd5e.preLongRest" : "dnd5e.preShortRest", actor, config) === false) return false;
    const periods = new Set(DND5E.restTypes[type].recoverPeriods);
    if (config.newDay) periods.add("day");
    const hp = actor.system.attributes.hp;
    const result = { type, clone: actor, deltas: { hitPoints: 0, hitDice: 0 }, newDay: config.newDay, rolls: [], updateData: {}, updateItems: [] };
    if (type === "long") {
      result.deltas.hitPoints = num(hp.max) - num(hp.value);
      result.updateData["system.attributes.hp.value"] = num(hp.max);
      result.updateData["system.attributes.hp.tempmax"] = 0;
      if (num(actor.system.attributes.exhaustion) > 0) result.updateData["system.attributes.exhaustion"] = num(actor.system.attributes.exhaustion) - 1;
      result.updateData["system.attributes.death.success"] = 0;
      result.updateData["system.attributes.death.failure"] = 0;
    }
    const recovers = (uses) => (Array.isArray(uses?.recovery) ? uses.recovery : []).some((r) => periods.has(r.period))
      || periods.has(uses?.per) || (type === "long" && uses?.recovery === undefined && false);
    for (const item of actor.items) {
      const upd = {};
      if (recovers(item.system.uses) && num(item.system.uses?.spent)) upd["system.uses.spent"] = 0;
      for (const act of item.system.activities ?? []) if (recovers(act.uses) && num(act.uses?.spent)) upd[`system.activities.${act.id}.uses.spent`] = 0;
      if (Object.keys(upd).length) result.updateItems.push({ _id: item.id, ...upd });
    }
    if (Hooks.call("dnd5e.preRestCompleted", actor, result, config) === false) return result;
    if (Object.keys(result.updateData).length) await actor.update(result.updateData, { isRest: true });
    if (result.updateItems.length) await actor.updateEmbeddedDocuments("Item", result.updateItems, { isRest: true });
    Hooks.callAll("dnd5e.restCompleted", actor, result, config);
    return result;
  }
  Actor.prototype.shortRest = function (config) { return rest(this, "short", config); };
  Actor.prototype.longRest = function (config) { return rest(this, "long", config); };

  /* -------------------------------------------- sheets (classes only; tools/emulator/sheet.mjs renders them) */

  const AppV2 = ctx.foundry.applications.api.ApplicationV2;
  class DocumentSheetV2 extends AppV2 {
    constructor(options = {}) { super(options); this.document = options.document; this.tabGroups = { primary: options.tab ?? "details" }; }
    get actor() { return this.document; }
    get id() { return `${this.constructor.name}-${this.document?.id}`; }
    get isEditable() { return true; }
  }
  class ActorSheetV2 extends DocumentSheetV2 {}
  class BaseActorSheet extends ActorSheetV2 {
    static PARTS = { header: {}, sidebar: {}, tabs: {},
      ...Object.fromEntries(["details", "inventory", "features", "spells", "effects", "biography"].map((t) => [t, { container: { classes: ["tab-body"], id: "tabs" } }])) };
  }
  class CharacterActorSheet extends BaseActorSheet {
    static TABS = ["details", "inventory", "features", "spells", "effects", "biography"].map((tab) => ({ tab, label: `DND5E.Tab${tab[0].toUpperCase()}${tab.slice(1)}` }));
  }
  class NPCActorSheet extends BaseActorSheet {
    static TABS = ["features", "inventory", "spells", "effects", "biography"].map((tab) => ({ tab, label: tab }));
  }
  ctx.dnd5e.applications.actor = { BaseActorSheet, CharacterActorSheet, NPCActorSheet };
  ctx.foundry.applications.api.DocumentSheetV2 = DocumentSheetV2;
  ctx.foundry.applications.sheets = { ActorSheetV2 };
  ctx.CONFIG.Actor.sheetClasses = { character: { "dnd5e.CharacterActorSheet": { id: "dnd5e.CharacterActorSheet", cls: CharacterActorSheet, default: true } },
    npc: { "dnd5e.NPCActorSheet": { id: "dnd5e.NPCActorSheet", cls: NPCActorSheet, default: true } } };
  ctx.foundry.applications.apps = { ...(ctx.foundry.applications.apps ?? {}), DocumentSheetConfig: {
    registerSheet(doc, scope, cls, { types = [], makeDefault = false, label } = {}) {
      for (const t of types) (ctx.CONFIG.Actor.sheetClasses[t] ??= {})[`${scope}.${cls.name}`] = { id: `${scope}.${cls.name}`, cls, default: makeDefault, label };
    },
    unregisterSheet() {}
  } };

  /* -------------------------------------------- libWrapper */

  if (!ctx.libWrapper) {
    const registered = [];
    ctx.libWrapper = {
      version: "1.13.2-emu", registered,
      register(pkg, target, fn, type = "MIXED") {
        const keys = target.split("."), key = keys.pop();
        const owner = keys.reduce((o, k) => o?.[k], ctx);
        if (!owner || typeof owner[key] !== "function") throw new Error(`libWrapper (emulated): ${target} is not a function`);
        const wrapped = owner[key];
        owner[key] = type === "OVERRIDE" ? fn : function (...args) { return fn.call(this, (...a) => wrapped.apply(this, a), ...args); };
        registered.push({ pkg, target, type });
        return registered.length;
      },
      unregister() {}, unregister_all() {}, ignore_conflicts() {}
    };
    game.modules.set("lib-wrapper", { id: "lib-wrapper", active: true, title: "libWrapper (emulated)" });
  }

  // Existing actors (if any) get their derived data and activity collections.
  for (const a of game.actors) a.prepare();
  return { classes, ActivityCollection, d20, sheets: { DocumentSheetV2, ActorSheetV2, BaseActorSheet, CharacterActorSheet, NPCActorSheet } };
}
