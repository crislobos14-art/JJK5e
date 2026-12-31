/**
 * midi-lite: Midi-QOL 14.7's workflow, rebuilt for the emulator from its source (MIT, github.com/tposney/midi-qol).
 *
 * When Midi is active, every activity type is replaced by a Midi subclass whose use() follows MidiActivityMixin#use:
 * preTargeting/preTargetingV2 → targets → preItemRoll/preItemRollV2 → dnd5e use() (the module's dnd5e hooks run
 * with usage.workflow set) → Workflow#performState(Start). The workflow walks Midi's states and fires, like Midi:
 *  - midi-qol.pre<State> / midi-qol.post<State> around every transition (cancellable; also ".<item uuid>",
 *    ".<activity uuid>", ".<workflow id>" and the "midi-qol.premades." copies);
 *  - targetingComplete, preAttackRoll, preAttackRollConfig, preCheckHits, hitsChecked, AttackRollComplete,
 *    preDamageRoll, DamageRollComplete, preCheckSaves, preTargetSave, postCheckSaves, preTargetDamageApplication,
 *    RollComplete, and preAbort / postCleanup through the generic pre/post hooks.
 * Attack, hit check against AC, damage (critical doubles dice), saves with half damage on a success, damage calculated once and applied
 * from a copy of its options, with dnd5e's hooks and without calculating again (as Midi 14 does), damageList entries, and the action/reaction flags API.
 *
 * Settings (MidiQOL.configSettings()) default to a full-automation table; change them in world.midiConfig.
 * Its effect flags follow the names that Midi 14.7 registers (midi-qol.ts, FLAGS.md): advantage and disadvantage of each roll, grants.*,
 * critical.all, superSaver, magicResistance and the damage reduction that DAE writes to traits.dm.midi with the sign changed. A name that Midi
 * does not read changes nothing here either. The special durations end where Midi ends them: 1Attack, 1Hit, 1Spell, isAttacked, isDamaged (only
 * when hit points go down), isSave, isCheck and isSkill.
 * Not emulated: OnUse/DamageBonus macros, templates and AoE targeting, reactions prompting, concentration checks, conditions in the value of a
 * flag, fail.* and success.*, Midi's chat card layout.
 */
export function installMidi(env) {
  const { context: ctx, game } = env;
  const midiOn = () => !!game.modules.get("midi-qol")?.active;
  const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const { TokenDocument, Token } = ctx;

  env.midiConfig = { autoRollAttack: true, autoFastForward: "all", autoCheckHit: "all", autoRollDamage: "onHit", autoCheckSaves: "allShow",
    autoApplyDamage: "yesCard", allowUseMacro: false, enforceReactions: "all", enforceBonusActions: "all", savesBeforeDamage: false,
    singleDamageCalculation: true, undoWorkflow: false, doReactions: "none" };
  env.workflows = [];
  game.modules.get("midi-qol").version ??= "14.7.4";
  game.modules.get("midi-qol").title ??= "Midi QOL (emulated)";

  /* -------------------------------------------- hooks as Midi calls them */

  async function asyncHooksCall(hook, ...args) {
    const list = env.hooks.get(hook);
    if (!list) return undefined;
    for (const fn of [...list]) {
      let r;
      const prev = env.__midiAsyncHook;
      env.__midiAsyncHook = hook;   // lets tools/emulator/audit.mjs tell Midi's awaited calls from others
      try { const p = fn(...args); env.__midiAsyncHook = prev; r = await p; } catch (e) { env.__midiAsyncHook = prev; env.errors.push(e); r = true; }
      if (r === false) return false;
    }
    return true;
  }
  async function asyncHooksCallAll(hook, ...args) {
    for (const fn of [...(env.hooks.get(hook) ?? [])]) { try { await fn(...args); } catch (e) { env.errors.push(e); } }
    return true;
  }
  async function callActivityHooks(activity, hook, ...args) {
    const scopes = [activity.item?.uuid, activity.uuid].filter(Boolean);
    for (const h of [hook, hook.replace("midi-qol.", "midi-qol.premades.")]) {
      if (await asyncHooksCall(h, ...args) === false) return false;
      for (const s of scopes) if (await asyncHooksCall(`${h}.${s}`, ...args) === false) return false;
    }
    return true;
  }

  /* -------------------------------------------- token sets (Midi 14.7: documents stored, Tokens iterated) */

  const toDocument = (m) => (!m ? undefined : m instanceof TokenDocument ? m : m instanceof Token ? m.document
    : typeof m === "string" ? ctx.fromUuidSync(m) : m.document instanceof TokenDocument ? m.document : undefined);
  const setValues = Set.prototype.values;
  class TokenDocumentSet extends Set {
    constructor(members) { super(); for (const m of members ?? []) this.add(m); }
    add(m) { const d = toDocument(m); if (d) super.add(d); return this; }
    delete(m) { const d = toDocument(m); return !!d && super.delete(d); }
    has(m) { const d = toDocument(m); return !!d && super.has(d); }
    get count() { return super.size; }
    get size() { return this.tokens.length; }
    get documents() { return [...setValues.call(this)]; }
    get tokens() { return this.documents.map((d) => d.object).filter(Boolean); }
    get uuids() { return this.documents.map((d) => d.uuid); }
    *values() { yield* this.tokens; }
    keys() { return this.values(); }
    *entries() { for (const t of this.values()) yield [t, t]; }
    [Symbol.iterator]() { return this.values(); }
    forEach(cb, thisArg) { for (const t of this.values()) cb.call(thisArg, t, t, this); }
  }

  /* -------------------------------------------- effect flags and special durations */

  const appliedTo = (actor) => (actor ? [...actor.allApplicableEffects()].filter((e) => !e.disabled && !e.isSuppressed && !e.duration?.expired) : []);
  const changesOf = (e) => (e.system?.changes?.length ? e.system.changes : e.changes ?? []);
  const evaluated = (text, actor) => num(ctx.dnd5e.utils.simplifyBonus(String(text), actor?.getRollData?.() ?? {}));
  /** «1», «true» or a formula that is not 0; a condition in words counts as on (its evaluation is not emulated). */
  const isOn = (v, actor) => { const text = String(v ?? "").trim(); return !!text && !/^(0|false)$/i.test(text) && (/^(1|true)$/i.test(text) || !/^[\d\s+\-*/().,@\w]*$/.test(text) || evaluated(text, actor) !== 0); };
  /** The flags on a creature, without «flags.midi-qol.». */
  function flagsOf(actor) {
    const out = new Set();
    for (const e of appliedTo(actor)) for (const c of changesOf(e)) if (c.key?.startsWith("flags.midi-qol.") && isOn(c.value, actor)) out.add(c.key.slice(15));
    return out;
  }
  /** Midi reads these names (patching.ts, Hooks.ts); any other name is left alone, as Midi does. */
  function edgeOf(config) {
    const names = config.hookNames ?? [], actor = config.subject?.documentName === "Actor" ? config.subject : config.subject?.actor;
    const own = flagsOf(actor), out = { advantage: false, disadvantage: false }, ability = config.ability, workflow = config.workflow ?? env.workflows.find((w) => w.id === config.midiOptions?.workflowId);
    const attack = names.includes("attack") ? config.subject?.actionType ?? null : null;
    for (const mode of ["advantage", "disadvantage"]) {
      const read = [`${mode}.all`];
      if (names.includes("attack")) read.push(`${mode}.attack.all`, `${mode}.attack.${attack}`, `${mode}.attack.${config.subject?.ability}`);
      else read.push(`${mode}.ability.all`);
      if (names.includes("SavingThrow")) read.push(`${mode}.save.all`, `${mode}.save.${ability}`);
      if (names.includes("AbilityCheck") || names.includes("abilityCheck")) read.push(`${mode}.check.all`, `${mode}.check.${ability}`);
      if (names.includes("skill")) read.push(`${mode}.skill.all`, `${mode}.skill.${config.skill}`);
      if (names.includes("concentration")) read.push(`${mode}.concentration`);
      out[mode] = read.some((k) => own.has(k));
      if (names.includes("attack")) for (const doc of workflow?.targets?.documents ?? []) {
        const theirs = flagsOf(doc.actor);
        if ([`grants.${mode}.attack.all`, `grants.${mode}.attack.${attack}`].some((k) => theirs.has(k))) out[mode] = true;
      }
    }
    // A magical save: a spell or an item with the Magical property (Workflow#checkSaves).
    const item = workflow?.item;
    if (names.includes("SavingThrow") && item && (item.type === "spell" || item.system?.properties?.has?.("mgc")) && [`magicResistance.all`, `magicResistance.${ability}`].some((k) => own.has(k))) out.advantage = true;
    if (names.includes("SavingThrow") && workflow?.actor && flagsOf(workflow.actor).has("grants.disadvantage.save.all")) out.disadvantage = true;
    if (own.has("noDisadvantage.all")) out.disadvantage = false;
    return out;
  }
  ctx.Hooks.on("dnd5e.preRollD20TestV2", (config) => {
    if (!midiOn()) return;
    const edge = edgeOf(config);
    if (edge.advantage) config.advantage = true;
    if (edge.disadvantage) config.disadvantage = true;
  });
  const specialOf = (e) => (Array.isArray(e.flags?.dae?.specialDuration) ? e.flags.dae.specialDuration : []);
  async function endSpecial(actor, names) {
    const gone = [...(actor?.effects ?? [])].filter((e) => !e.disabled && specialOf(e).some((s) => names.includes(s))).map((e) => e.id);
    if (gone.length) await asGM(() => actor.deleteEmbeddedDocuments("ActiveEffect", gone), actor);
  }
  /** expireRollEffect (utils.ts): after the roll, whoever rolled. */
  for (const [hook, name] of [["rollSavingThrow", "isSave"], ["rollAbilityCheck", "isCheck"], ["rollSkill", "isSkill"]])
    ctx.Hooks.on(`dnd5e.${hook}`, (rolls, data) => { if (midiOn() && rolls?.length) { const id = data?.ability ?? data?.skill; endSpecial(data?.subject, [name, `${name}.${id}`]).catch((err) => env.errors.push(err)); } });
  /** flags.midi-qol.DR.all, that DAE maps to system.traits.dm.midi.all with a minus: taken off what is left after dnd5e's own calculation. */
  function reduce(actor, list) {
    let cut = 0;
    for (const e of appliedTo(actor)) for (const c of changesOf(e)) if (c.key === "flags.midi-qol.DR.all") cut += evaluated(c.value, actor);
    const left = list.reduce((n, d) => n + (["healing", "temphp", "maximum"].includes(d.type) ? 0 : num(d.value)), 0);
    return cut > 0 && left > 0 ? [...list, { type: "none", value: -Math.min(cut, left), active: { DR: true } }] : list;
  }

  /* -------------------------------------------- workflow */

  const STATES = ["Start", "AoETargetConfirmation", "ValidateRoll", "PreambleComplete", "WaitForAttackRoll", "AttackRollComplete",
    "WaitForDamageRoll", "DamageRollComplete", "WaitForSaves", "SavesComplete", "AllRollsComplete", "ApplyDynamicEffects",
    "RollFinished", "Cleanup", "Completed", "Abort", "Cancel", "Suspend"];
  const byUuid = new Map();

  /** On the GM's client when there is one; only for a creature of somebody else when `actor` is given. */
  const asGM = (fn, actor = null) => (env.asGM && !(actor && env.permissions?.mine(actor)) ? env.asGM(fn) : fn());

  /** What Midi asks dnd5e to calculate, on the client of whoever attacks. */
  const calculate = (actor, damages, options) => actor.calculateDamage(damages.map((d) => ({ ...d, properties: d.properties instanceof Set ? d.properties : new Set(d.properties ?? []) })), options) || [];
  /** hpChangeFromDetail: the hit points come from the values of the list. */
  function hpFromDetail(list, hp) {
    let amount = 0, temp = 0;
    for (const d of list) { if (d.type === "temphp") temp += Math.abs(num(d.value)); else if (d.type === "healing") amount -= Math.abs(num(d.value)); else amount += num(d.value); }
    amount = Math.trunc(amount);
    const top = Math.max(num(hp.effectiveMax ?? hp.max), 0), oldHP = Math.min(num(hp.value), top), oldTempHP = num(hp.temp), tempDamage = amount > 0 ? Math.min(oldTempHP, amount) : 0;
    return { amount, temp, oldHP, oldTempHP, tempDamage, hpDamage: Math.max(-(top - oldHP), Math.min(amount - tempDamage, oldHP)) };
  }
  /**
   * createReverseDamageCard (GMAction.ts): the GM gets the list as JSON, does not calculate it again, and fires dnd5e's hooks with the card on
   * the options, not enumerable.
   */
  async function applyDetail(actor, entry, card = null) {
    const plain = (key, value) => (value instanceof Set ? { __set: [...value] } : value), options = JSON.parse(JSON.stringify(entry.options, plain), (_k, value) => (value?.__set ? new Set(value.__set) : value));
    const hp = actor.system.attributes.hp, { amount, temp, tempDamage, hpDamage, oldHP, oldTempHP } = hpFromDetail(entry.calculatedDamages, hp);
    const updates = { "system.attributes.hp.temp": Math.max(oldTempHP - tempDamage, temp), "system.attributes.hp.value": oldHP - hpDamage };
    Object.defineProperty(options, "midiUndo", { value: false, enumerable: false, configurable: true, writable: true });
    if (card) for (const key of ["origin", "originatingMessage"]) Object.defineProperty(options, key, { value: card, enumerable: false, configurable: true, writable: true });
    if (ctx.Hooks.call("dnd5e.preApplyDamage", actor, amount, updates, options) === false) return;
    await actor.update(updates, { ...options, ...(entry.updateOptions ?? {}) });
    ctx.Hooks.callAll("dnd5e.applyDamage", actor, amount, options);
  }

  class Workflow {
    setTargets(targets) { this.targets = new TokenDocumentSet([...targets].map((x) => x.document ?? x)); }
    static get workflows() { return env.workflows; }
    static workflowFor(ref) { const key = ref?.uuid ?? ref; return byUuid.get(key) ?? env.workflows.find((w) => w.itemCardUuid === key || w.id === key); }
    static getWorkflow(id) { return this.workflowFor(id); }
    static setUse(activity, workflow) { byUuid.set(activity.uuid, workflow); }
    static addWorkflow(w) { if (!env.workflows.includes(w)) env.workflows.push(w); }
    static removeWorkflow(id) { const i = env.workflows.findIndex((w) => w.id === id); if (i >= 0) env.workflows.splice(i, 1); }

    constructor(actor, activity, speaker, targets, options = {}) {
      Object.assign(this, { actor, activity, item: activity?.item, speaker, workflowType: "Workflow", workflowName: `${activity?.item?.name} — ${activity?.name}`,
        id: ctx.foundry.utils.randomID(), workflowOptions: options.workflowOptions ?? {}, rollOptions: {}, aborted: false, readOnly: false,
        suspended: false, outcome: undefined, stateTransitionCount: 0, maxTransitionCount: 250, damageOnly: false, attackRollCount: 0, damageRollCount: 0,
        damageRolls: [], damageList: [], damageDetail: [], rawDamageDetail: [], targetDamage: {}, effectsAlreadyExpired: [],
        advantage: false, disadvantage: false, isCritical: false, isFumble: false, advReminderAttackAdvAttribution: new Set(),
        attackRollModifierTracker: { advantageMode: 0, addAttribution() {}, attributions: {} } });
      this.token = actor?.getActiveTokens?.()[0] ?? null;
      this.targets = new TokenDocumentSet(targets ?? []);
      this.hitTargets = new TokenDocumentSet(); this.hitTargetsEC = new TokenDocumentSet();
      this.saves = new TokenDocumentSet(); this.failedSaves = new TokenDocumentSet(); this.superSavers = new TokenDocumentSet();
      this.semiSuperSavers = new TokenDocumentSet(); this.criticalSaves = new TokenDocumentSet(); this.fumbleSaves = new TokenDocumentSet();
      for (const s of STATES) this[`WorkflowState_${s}`] = Workflow.prototype[`WorkflowState_${s}`] ?? (async () => this.WorkflowState_Suspend);
      this.currentAction = this.WorkflowState_NoAction = async () => this.WorkflowState_Suspend;
      Object.defineProperty(this.WorkflowState_NoAction, "name", { value: "WorkflowState_NoAction" });
      this.log = [];
    }
    get uuid() { return this.id; }
    get saveActivity() { return this.activity?.save ? this.activity : null; }
    get hasSave() { return !!this.activity?.save?.ability?.size || (Array.isArray(this.activity?.save?.ability) && this.activity.save.ability.length > 0); }
    get hasDamage() { return !!(this.activity?.damage?.parts?.length || this.activity?.healing ||
      (this.activity?.damage?.includeBase && Number(this.item?.system?.damage?.base?.denomination) > 0)); }
    get damageTotal() { return this.damageRolls.reduce((a, r) => a + num(r.total), 0); }
    get damageRoll() { return this.damageRolls[0]; }
    get attackTotal() { return this.attackRoll?.total; }
    get diceRoll() { return this.attackRoll?.dice?.[0]?.results?.find((r) => r.active)?.result; }
    get defaultDamageType() { return this.damageRolls[0]?.options?.type ?? "none"; }
    nameForState(s) { return Workflow.nameForState(s); }
    static nameForState(s) { return s === undefined ? "undefined" : String(s.name ?? "").replace(/^WorkflowState_/, ""); }
    async callMacros() { return []; }
    async triggerTargetMacros() { return []; }
    async callMidiHooks(...names) {
      for (const h of names) {
        this.log.push(h);
        await asyncHooksCallAll(h, this);
        if (this.item) await asyncHooksCallAll(`${h}.${this.item.uuid}`, this);
        if (this.activity) await asyncHooksCallAll(`${h}.${this.activity.uuid}`, this);
      }
    }
    async callCancellableHooks(hook) {
      this.log.push(hook);
      for (const h of [hook, hook.replace("midi-qol.", "midi-qol.premades.")]) {
        if (await asyncHooksCall(h, this) === false) return false;
        for (const s of [this.item?.uuid, this.activity?.uuid, this.id].filter(Boolean)) if (await asyncHooksCall(`${h}.${s}`, this) === false) return false;
      }
      return true;
    }
    callHooksForAction(prePost, action) { return this.callCancellableHooks(`midi-qol.${prePost}${this.nameForState(action)}`); }

    /** Workflow#performState: post<old> and pre<new> hooks around each transition; false cancels (→ RollFinished). */
    async performState(newState) {
      let aborting = this.aborted;
      while (this.stateTransitionCount < this.maxTransitionCount) {
        this.stateTransitionCount += 1;
        aborting ||= this.aborted || newState === this.WorkflowState_Abort;
        if (this.currentAction !== newState) {
          if (!aborting || this.currentAction === this.WorkflowState_Completed) {
            if (await this.callHooksForAction("post", this.currentAction) === false && !aborting) {
              (this.cancelledBy ??= []).push(`midi-qol.post${this.nameForState(this.currentAction)}`);
              this.outcome ??= "cancelled";
              newState = this.aborted ? this.WorkflowState_Abort : this.WorkflowState_RollFinished;
            }
          }
          if (await this.callHooksForAction("pre", newState) === false && !aborting) {
            (this.cancelledBy ??= []).push(`midi-qol.pre${this.nameForState(newState)}`);
            this.outcome ??= "cancelled";
            newState = this.aborted ? this.WorkflowState_Abort : this.WorkflowState_RollFinished;
            continue;
          }
          this.currentAction = newState;
        }
        const next = await this.currentAction.call(this);
        if (next === this.WorkflowState_Suspend) { this.suspended = true; break; }
        newState = next;
      }
      // Midi records this as an error (TroubleShooter) when a hook keeps cancelling the same transition.
      if (this.stateTransitionCount >= this.maxTransitionCount)
        env.errors.push(new Error(`performState | ${this.workflowName} Workflow ${this.id} exceeded ${this.maxTransitionCount} iterations`));
      await env.settle(true);
    }

    /** expireMyEffects (utils.ts): 1Attack and 1Hit only with an attack, 1Spell only when the item is a spell; each once per workflow. */
    async expireMine(names) {
      const due = names.filter((n) => !this.effectsAlreadyExpired.includes(n) && (n === "1Spell" ? this.item?.type === "spell" : this.activity?.type === "attack"));
      this.effectsAlreadyExpired.push(...names);
      if (due.length) await endSpecial(this.actor, due.flatMap((n) => [n, `${n}:${this.activity?.actionType}`]));
    }
    async WorkflowState_Start() { return this.WorkflowState_AoETargetConfirmation; }
    async WorkflowState_AoETargetConfirmation() { return this.WorkflowState_ValidateRoll; }
    async WorkflowState_ValidateRoll() { return this.aborted ? this.WorkflowState_Abort : this.WorkflowState_PreambleComplete; }
    async WorkflowState_PreambleComplete() {
      if (await this.callCancellableHooks("midi-qol.targetingComplete") === false) return this.WorkflowState_Abort;
      return this.WorkflowState_WaitForAttackRoll;
    }
    async WorkflowState_WaitForAttackRoll() {
      if (this.activity?.type !== "attack") return this.WorkflowState_WaitForDamageRoll;
      if (!env.midiConfig.autoRollAttack) return this.WorkflowState_Suspend;
      const rolls = await this.activity.rollAttack({ workflow: this, midiOptions: {} }, { configure: false }, { create: false });
      if (!rolls?.length) { this.outcome ??= "cancelled"; return this.WorkflowState_RollFinished; }
      this.attackRoll = rolls[0];
      this.isCritical = !!this.attackRoll.isCritical;
      this.isFumble = this.diceRoll === 1;
      return this.WorkflowState_AttackRollComplete;
    }
    async WorkflowState_AttackRollComplete() {
      await this.callMidiHooks("midi-qol.preCheckHits");
      if (this.aborted) return this.WorkflowState_Abort;
      if (env.midiConfig.autoCheckHit !== "none") {
        this.hitTargets = new TokenDocumentSet();
        for (const d of this.targets.documents) {
          const ac = num(d.actor?.system?.attributes?.ac?.value, 10);
          if (this.isCritical || (!this.isFumble && num(this.attackTotal) >= ac)) this.hitTargets.add(d);
        }
        if (this.hitTargets.count && !this.isFumble) {
          const own = flagsOf(this.actor), theirs = this.hitTargets.documents.map((d) => flagsOf(d.actor));
          if (own.has("critical.all") || own.has(`critical.${this.activity.actionType}`) || theirs.length === 1 && theirs[0].has("grants.critical.all")) this.isCritical = true;
          if (theirs.length === 1 && theirs[0].has("grants.noCritical.all")) this.isCritical = false;
        }
        await this.callMidiHooks("midi-qol.hitsChecked");
        if (this.aborted) return this.WorkflowState_Abort;
      }
      for (const d of this.targets.documents) await endSpecial(d.actor, ["isAttacked"]);
      await this.callMidiHooks("midi-qol.AttackRollComplete");
      if (this.aborted) return this.WorkflowState_Abort;
      if (this.targets.count && !this.hitTargets.count && env.midiConfig.autoRollDamage !== "always") return this.WorkflowState_ApplyDynamicEffects;
      return this.WorkflowState_WaitForDamageRoll;
    }
    async WorkflowState_WaitForDamageRoll() {
      if (!this.hasDamage) return this.WorkflowState_WaitForSaves;
      if (env.midiConfig.autoRollDamage === "none") return this.WorkflowState_Suspend;
      if (this.activity.type === "attack" && env.midiConfig.autoRollDamage === "onHit" && !this.hitTargets.count && this.targets.count) return this.WorkflowState_WaitForSaves;
      const rolls = await this.activity.rollDamage({ workflow: this, midiOptions: {}, isCritical: this.isCritical }, { configure: false }, { create: false });
      if (!rolls) { this.outcome ??= "cancelled"; return this.WorkflowState_RollFinished; }
      this.damageRolls = rolls;
      this.damageDetail = this.rawDamageDetail = rolls.map((r) => ({ value: r.total, type: r.options?.type || "none" }));
      this.damageRollCount += 1;
      return this.WorkflowState_DamageRollComplete;
    }
    async WorkflowState_DamageRollComplete() {
      await this.callMidiHooks("midi-qol.DamageRollComplete");
      if (!this.aborted) await this.expireMine([...(this.hitTargets.count ? ["1Hit"] : []), "1Attack", "1Spell"]);
      return this.aborted ? this.WorkflowState_Abort : this.WorkflowState_WaitForSaves;
    }
    async WorkflowState_WaitForSaves() {
      if (this.damageOnly) return this.WorkflowState_AllRollsComplete;
      if (this.activity?.type !== "attack" && this.activity?.target?.affects?.type !== "self") this.hitTargets = new TokenDocumentSet(this.targets);
      this.failedSaves = new TokenDocumentSet(this.hitTargets);
      if (!this.hasSave) return this.WorkflowState_SavesComplete;
      if (env.midiConfig.autoCheckSaves === "none") { this.outcome = "manualSaves"; return this.WorkflowState_RollFinished; }
      await this.callMidiHooks("midi-qol.preCheckSaves");
      if (this.aborted) return this.WorkflowState_Abort;
      const dc = this.activity.save.dc.value;
      const ability = [...(this.activity.save.ability ?? [])][0];
      for (const doc of this.hitTargets.documents) {
        const details = { advantage: false, disadvantage: false, isFriendly: false, isMagicSave: false, DC: dc, ability };
        await asyncHooksCallAll("midi-qol.preTargetSave", doc, this, details);
        // rollAbility (GMAction.ts) and doD20Roll (patching.ts): the roll knows its workflow through `midiOptions`, and only on the client that has
        // it. What it always says is the card, in `system.origin`, with the sources of the activity.
        const far = !!env.asGM && !env.permissions?.mine(doc.actor), message = { create: false, data: { system: { ...this.activity.messageSources, origin: this.itemCardId } } };
        const midiOptions = { workflowId: this.id, itemCardUuid: this.itemCardUuid, saveActivityUuid: this.activity.uuid, target: dc, advantage: details.advantage, disadvantage: details.disadvantage, workflowOptions: this.workflowOptions,
          recomputeAdvantage: true, ...(far ? {} : { workflow: this }) };
        const [roll] = (await asGM(() => doc.actor.rollSavingThrow({ ability, target: dc, advantage: details.advantage, disadvantage: details.disadvantage, midiOptions }, { configure: false }, message), doc.actor)) ?? [];
        if (!roll) continue;
        if (roll.total >= dc) { this.saves.add(doc); this.failedSaves.delete(doc); }
        if (roll.d20?.results?.find((r) => r.active)?.result === 20) this.criticalSaves.add(doc);
        (this.saveRolls ??= []).push(roll);
        // Workflow#addSaveDisplayData: the total is a text, and "∞" when it is not finite.
        (this.saveDisplayData ??= []).push({ target: doc, id: doc.id, rollTotal: Number.isFinite(roll.total) ? String(roll.total) : "∞" });
      }
      await this.callMidiHooks("midi-qol.postCheckSaves");
      return this.aborted ? this.WorkflowState_Abort : this.WorkflowState_SavesComplete;
    }
    async WorkflowState_SavesComplete() { await this.expireMine(["1Spell"]); return this.WorkflowState_AllRollsComplete; }
    async WorkflowState_AllRollsComplete() {
      if (!this.damageDetail.length || env.midiConfig.autoApplyDamage === "none") return this.WorkflowState_ApplyDynamicEffects;
      const healing = this.activity.type === "heal";
      const targets = healing ? (this.targets.count ? this.targets.documents : this.token ? [this.token.document] : [])
        : this.activity.type === "attack" ? this.hitTargets.documents : this.hitTargets.documents;
      const onSave = this.activity.damage?.onSave ?? "half";
      this.damageList = [];
      // The card of a use keeps every roll of it (Workflow#chatRolls): the attack is there before the damage.
      if (this.itemCard) this.itemCard.rolls = [this.attackRoll, ...this.damageRolls].filter(Boolean);
      for (const doc of targets) {
        const actor = doc.actor;
        const saved = this.saves.has(doc);
        if (saved && onSave === "none") continue;
        const factor = saved && onSave === "half" ? 0.5 : 1;
        const damages = this.damageDetail.map((d) => ({ ...d, value: Math.floor(d.value * factor) }));
        // processDamageRoll (utils.ts): the options of the calculation name the card and its user, and neither the item nor the activity.
        const options = { invertHealing: true, multiplier: 1, ignore: Object.fromEntries(["immunity", "resistance", "vulnerability", "modification", "absorption"].map((k) => [k, new Set()])),
          midi: { isCritical: this.isCritical, isFumble: this.isFumble, isHit: true, saved, save: saved, itemType: this.item?.type, sourceActorUuid: this.actor?.uuid, itemCardUuid: this.itemCardUuid ?? this.itemCard?.uuid, targetUuid: doc.uuid } };
        const calculated = reduce(actor, calculate(actor, damages, options));
        const { amount: total, hpDamage, tempDamage, oldHP, oldTempHP } = hpFromDetail(calculated, actor.system.attributes.hp);
        const entry = { actorId: actor.id, actorUuid: actor.uuid, tokenId: doc.id, tokenUuid: doc.uuid, targetUuid: doc.uuid, isHit: true, wasHit: true,
          damages, calculatedDamages: calculated, options, updateOptions: {}, oldHP, newHP: oldHP - hpDamage,
          oldTempHP, newTempHP: oldTempHP - tempDamage, tempDamage, hpDamage, totalDamage: total, details: [] };
        Object.defineProperties(entry, { damageDetail: { get() { return this.calculatedDamages; } }, rawDamageDetail: { get() { return this.damages; } },
          calcDamageOptions: { get() { return this.options; } } });
        this.damageList.push(entry);
        (this.targetDamage[doc.uuid] ??= []).push(entry);
        await asyncHooksCallAll("midi-qol.preTargetDamageApplication", doc.object ?? doc, { item: this.item, workflow: this, damageItem: entry, ditem: entry });
        await asGM(() => applyDetail(actor, entry, this.itemCard));
        // callDamageHooksAndMacros: only when the hit points or the temporary ones went down.
        if (hpDamage > 0 || tempDamage > 0) await endSpecial(actor, ["isDamaged"]);
        entry.newHP = actor.system.attributes.hp.value;
        entry.newTempHP = actor.system.attributes.hp.temp;
      }
      return this.WorkflowState_ApplyDynamicEffects;
    }
    async WorkflowState_ApplyDynamicEffects() {
      // Before this activity gives its own effects, so an effect is never used up by the use that brings it.
      await this.expireMine(["1Spell", ...(this.attackRoll ? ["1Attack", ...(this.hitTargets.count ? ["1Hit"] : [])] : [])]);
      const effects = (this.activity.effects ?? []).map((e) => this.item.effects?.get?.(e._id)).filter(Boolean);
      const to = this.activity.type === "attack" ? this.hitTargets.documents : this.failedSaves.count ? this.failedSaves.documents
        : this.hasSave ? [] : this.activity.target?.affects?.type === "self" ? [this.token?.document].filter(Boolean) : this.targets.documents;
      for (const doc of to) for (const e of effects) {
        const data = e.toObject(); delete data._id;
        // Midi's effectsApplicationData and DAE's recordOrigin: the source is the caster's concentration, else the activity (never the item).
        const held = [...(this.actor?.concentration?.effects ?? [])].find((x) => x.flags?.dnd5e?.item?.id === this.item.id)?.uuid ?? null;
        data.origin = held ?? this.activity.uuid; data.transfer = false;
        data.system = { ...data.system, origin: { activity: this.activity.uuid, item: null, effect: held, behavior: null, actor: null, message: this.itemCardUuid ?? null } };
        if (held) data.flags = { ...data.flags, dnd5e: { ...data.flags?.dnd5e, dependentOn: held } };
        // DAE keeps every copy unless the effect says how it stacks (lib/stackingPolicy.ts).
        if (data.flags?.dae?.stackable === "noneName") { const old = [...doc.actor.effects].filter((x) => x.origin === data.origin && x.name === data.name).map((x) => x.id); if (old.length) await doc.actor.deleteEmbeddedDocuments("ActiveEffect", old, { existing: "effect-stacking" }); }
        await asGM(() => doc.actor.createEmbeddedDocuments("ActiveEffect", [data], { midi: { workflowId: this.id } }));
      }
      this.effectTargets = new TokenDocumentSet(to);
      return this.WorkflowState_RollFinished;
    }
    async WorkflowState_RollFinished() {
      if (!this.damageOnly) await this.callMidiHooks("midi-qol.postActiveEffects");
      await this.callMidiHooks("midi-qol.RollComplete");
      return this.WorkflowState_Cleanup;
    }
    async WorkflowState_Cleanup() { return this.WorkflowState_Completed; }
    async WorkflowState_Completed() {
      this.outcome ??= "completed";
      // Midi runs triggered activities (midiProperties.triggeredActivityId) and follow-ups only here. Recorded, not run.
      const id = this.activity?.midiProperties?.triggeredActivityId;
      if (id && !this.aborted) { this.triggered = this.item?.system?.activities?.get?.(id)?.name ?? id; this.log.push(`triggeredActivity: ${this.triggered}`); }
      return this.WorkflowState_Suspend;
    }
    async WorkflowState_Abort() { this.aborted = true; this.outcome = "aborted"; return this.WorkflowState_Cleanup; }
    async WorkflowState_Cancel() { return this.WorkflowState_Abort; }
    async WorkflowState_Suspend() { return this.WorkflowState_Suspend; }
  }
  for (const s of [...STATES, "NoAction"]) {
    const fn = Workflow.prototype[`WorkflowState_${s}`];
    if (fn) Object.defineProperty(fn, "name", { value: `WorkflowState_${s}` });
  }

  // As Midi does per use: the workflow follows the copy dnd5e works with, so its range and target checks see it.
  env.Hooks.on("dnd5e.preUseActivity", (act, cfg) => { if (cfg?.workflow instanceof Workflow) { cfg.workflow.activity = act; cfg.workflow.item = act.item; } });

  /* -------------------------------------------- Midi activities */

  for (const cfg of Object.values(ctx.CONFIG.DND5E.activityTypes)) {
    const Base = cfg.documentClass;
    const Midi = ({ [`Midi${Base.name}`]: class extends Base {
      async use(usage = {}, dialog = {}, message = {}) {
        if (!midiOn()) return super.use(usage, dialog, message);
        // Midi runs its checks and hooks on its own clone; dnd5e then clones that clone.
        return this.item.clone().system.activities.get(this.id).midiUse(usage, dialog, message);
      }
      async midiUse(usage, dialog, message) {
        usage = { ...usage, midiOptions: { ...(usage.midiOptions ?? {}) } };
        const workflow = usage.workflow ?? new Workflow(this.actor, this, { actor: this.actor?.id }, game.user.targets ?? [], { workflowOptions: usage.midiOptions.workflowOptions });
        usage.workflow = workflow;
        Workflow.setUse(this, workflow);
        if (await callActivityHooks(this, "midi-qol.preTargeting", { activity: this, token: workflow.token, config: usage, dialog, message }) === false
          || await callActivityHooks(this, "midi-qol.preTargetingV2", { workflow, usage, dialog, message }) === false) return false;
        if (this.target?.affects?.type === "self" && workflow.token) workflow.targets = new TokenDocumentSet([workflow.token]);
        if (await callActivityHooks(this, "midi-qol.preItemRoll", { activity: this, token: workflow.token, config: usage, dialog, message }) === false
          || await callActivityHooks(this, "midi-qol.preItemRollV2", { workflow, usage, dialog, message }) === false || workflow.aborted) {
          workflow.aborted = true;
          await workflow.performState(workflow.WorkflowState_Abort);
          return false;
        }
        // Midi classifies the bonus action here, before dnd5e's hooks, from the activity as it stands (preChatChecks).
        workflow.itemUsesBonusAction = this.activation?.type === "bonus";
        const results = await super.use(usage, dialog, foundry().utils.mergeObject(message, { data: { flags: { "midi-qol": { messageType: "attack", workflowId: workflow.id } } } }, { inplace: false }));
        if (!results) { Workflow.removeWorkflow(workflow.id); return false; }
        workflow.itemCardUuid = results.message?.uuid ?? `ChatMessage.${workflow.id}`;
        workflow.itemCardId = workflow.itemCardUuid.split(".").at(-1);
        workflow.itemCard = results.message;
        Workflow.addWorkflow(workflow);
        workflow.itemUseComplete = true;
        if (this.activation?.type === "reaction" && this.actor && !hasUsedReaction(this.actor)) await setReactionUsed(this.actor);
        if (workflow.itemUsesBonusAction && this.actor && !hasUsedBonusAction(this.actor)) await setBonusActionUsed(this.actor);
        await workflow.performState(workflow.WorkflowState_Start);
        results.workflow = workflow;
        return results;
      }
      async rollAttack(config = {}, dialog = {}, message = {}) {
        const workflow = config.workflow;
        if (midiOn() && workflow) {
          if (await callActivityHooks(this, "midi-qol.preAttackRoll", workflow) === false) return false;
          if (await callActivityHooks(this, "midi-qol.preAttackRollConfig", workflow) === false) return false;
          config = { ...config, advantage: config.advantage || workflow.advantage, disadvantage: config.disadvantage || workflow.disadvantage };
          workflow.attackRollCount += 1;
        }
        return super.rollAttack(config, dialog, message);
      }
      async rollDamage(config = {}, dialog = {}, message = {}) {
        if (midiOn() && config.workflow && await callActivityHooks(this, "midi-qol.preDamageRoll", config.workflow, this, config, dialog, message) === false) return undefined;
        return super.rollDamage(config, dialog, message);
      }
    } })[`Midi${Base.name}`];
    cfg.documentClass = Midi;
  }
  function foundry() { return ctx.foundry; }

  /* -------------------------------------------- API */

  const FLAG = "midi-qol";
  const actions = (a) => a?.getFlag?.(FLAG, "actions") ?? {};
  async function setActionUsed(a) { await a.setFlag(FLAG, "actions", { ...actions(a), action: true }); }
  async function removeActionUsed(a) { await a.setFlag(FLAG, "actions", { ...actions(a), action: false }); }
  async function setBonusActionUsed(a) { await a.setFlag(FLAG, "actions", { ...actions(a), bonusActionsUsed: num(actions(a).bonusActionsUsed) + 1, bonus: true }); }
  async function removeBonusActionUsed(a) { await a.setFlag(FLAG, "actions", { ...actions(a), bonusActionsUsed: 0, bonus: false }); }
  async function setReactionUsed(a, active = true) {
    await a.setFlag(FLAG, "actions", { ...actions(a), reactionsUsed: active ? num(actions(a).reactionsUsed) + 1 : 0, reaction: active });
  }
  async function removeReactionUsed(a) { await a.setFlag(FLAG, "actions", { ...actions(a), reactionsUsed: 0, reaction: false }); }
  const hasUsedAction = (a) => actions(a).action;
  const hasUsedReaction = (a) => num(actions(a).reactionsUsed) >= num(actions(a).reactionsMax, 1);
  const hasUsedBonusAction = (a) => num(actions(a).bonusActionsUsed) >= num(actions(a).bonusActionsMax, 1);
  // The "used" markers last until the actor's next turn starts (processTurnOverTime + DAE's turnStart) or the combat ends.
  const refresh = async (a) => { if (a?.getFlag?.(FLAG, "actions")) await a.setFlag(FLAG, "actions", { ...actions(a), action: false, bonusActionsUsed: 0, bonus: false, reactionsUsed: 0, reaction: false }); };
  ctx.Hooks.on("combatTurnChange", (combat) => refresh(combat.combatant?.actor));
  ctx.Hooks.on("deleteCombat", async (combat) => { for (const c of combat.combatants ?? []) await refresh(c.actor); });

  async function applyTokenDamage(damageDetail, totalDamage, targets, item, saves, options = {}) {
    const list = [];
    for (const t of targets ?? []) {
      const doc = toDocument(t);
      const actor = doc?.actor ?? t?.actor;
      if (!actor) continue;
      const oldHP = actor.system.attributes.hp.value;
      const calc = { invertHealing: true, multiplier: 1, midi: { isHit: true, saved: false, itemType: item?.type, sourceActorUuid: item?.actor?.uuid, targetUuid: doc?.uuid ?? "" } };
      await asGM(() => applyDetail(actor, { options: calc, calculatedDamages: calculate(actor, damageDetail, calc), updateOptions: options?.updateOptions ?? {} }));
      list.push({ actorUuid: actor.uuid, tokenUuid: doc?.uuid, oldHP, newHP: actor.system.attributes.hp.value, totalDamage });
    }
    return list;
  }
  async function createEffects({ actorUuid, effects = [], options = {} } = {}) {
    const actor = await ctx.fromUuid(actorUuid);
    return actor ? asGM(() => actor.createEmbeddedDocuments("ActiveEffect", effects, options)) : [];
  }

  ctx.MidiQOL = { Workflow, TokenDocumentSet, workflowClass: Workflow, configSettings: () => env.midiConfig,
    setActionUsed, removeActionUsed, setBonusActionUsed, removeBonusActionUsed, setReactionUsed, removeReactionUsed,
    hasUsedAction, hasUsedReaction, hasUsedBonusAction, applyTokenDamage, createEffects, asyncHooksCall, asyncHooksCallAll,
    completeActivityUse: async (activity, config = {}, dialog = {}, message = {}) => activity.use(config, dialog, message),
    getConcentrationEffect: (actor) => [...actor.effects].find((e) => [...(e.statuses ?? [])].includes("concentrating")),
    tokenForActor: (actor) => actor?.getActiveTokens?.()[0] ?? null, emulated: true };
  // Midi's world settings, read by game.settings.get("midi-qol", "ConfigSettings").
  const get = game.settings.get.bind(game.settings);
  game.settings.get = (mod, key) => (mod === "midi-qol" && key === "ConfigSettings" ? env.midiConfig : get(mod, key));
  return { Workflow, TokenDocumentSet };
}
