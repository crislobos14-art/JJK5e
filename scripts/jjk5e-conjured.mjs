/**
 * JJK5e — weapons made of cursed energy as items (3.64, 3.68). jjk5e.js calls connectConjured once.
 *
 * «You mold killing intent into a bar of light in a free hand. This weapon lasts for 1 minute»: while the effect of the bar is on, its owner has
 * the weapon in the inventory, equipped; when the effect goes, so does the weapon. The feature says how, in flags.jjk5e.conjures:
 *   effect   id of its effect that is the weapon
 *   strike   id of the attack that becomes the weapon's own; without dice in `weapon` it takes the ones of that attack
 *   also     ids of other activities that are made with it (Light Beam)
 *   weapon   { name, system }   type, dice, range and properties
 *   forms    [{ id, name, strike, system }]   shapes of the text: the three of the Judge's Gavel
 *   pick     { kinds: ["simpleM", …], needs? }   any weapon of the V.6 list of those kinds; `needs`: the feature that allows it
 *   bonus    [[level, n], …]    to attack and damage with it
 *   perTier  n                  a damage tier more for each n of cursed energy paid (Blood Edge)
 *   ability  "own" | ["str"]    only the abilities of the weapon | the cursed energy one or these; without it, that one, Dexterity or Strength
 *   magical  true               counts as magical; grade: "4th Grade" when the text gives it one
 * On that item or another one, reforms { item, activity, kinds? }: the use that changes the shape of what is already in the hand.
 * What its owner chose stays in chosen.form. The weapon carries flags.jjk5e.conjured = id of the feature and conjuredAs = its name. Its attacks
 * keep the ids they have on the feature, so costs, animations and follow-ups are the same from both places.
 */
import { askInk, inkCard, inkGroup, inkPick } from "./jjk5e-ink-forms.mjs";
import { nextDie } from "./jjk5e-minions.mjs";
import { stillRuns } from "./jjk5e-turns.mjs";
const ID = "jjk5e";
const flags = (doc) => doc?.flags?.[ID] ?? {};
/** Flags of the feature that speak of one activity: the weapon takes the rows of the ones it has. */
const BY_ACTIVITY = ["ceCosts", "activityFeature", "activityMinLevel", "hitStep"];

/** The best of the abilities a finesse weapon may use, and the cursed energy one («you can use your CE modifier»). Pure. */
export const bestAbility = (abilities = {}, ce = "wis", others = ["dex", "str"]) => [ce, ...others].reduce((best, key) => ((Number(abilities[key]?.mod) || 0) > (Number(abilities[best]?.mod) || 0) ? key : best), ce);

const cloneData = (x) => JSON.parse(JSON.stringify(x));
/** The bonus of a level in a table [[level, n], …]. Pure. */
export const bonusAt = (table, level) => (table ?? []).reduce((n, [from, value]) => (level >= from ? value : n), 0);
/** The dice of a base damage some tiers higher: d8 < d10 < d12 < 2d8. Pure. */
export function raisedDice(base, tiers = 0) {
  let out = { number: Number(base?.number) || 1, denomination: Number(base?.denomination) || 0 };
  for (let i = 0; i < tiers && out.denomination; i++) out = nextDie(out);
  return { ...base, ...out };
}

/** The shape of the V.6 list as a weapon of cursed energy: its attacks only, and no ammunition («it creates its own»). */
function listed(form) {
  const data = cloneData(form.data), sys = data.system, attacks = Object.values(sys.activities ?? {}).filter((a) => a.type === "attack");
  for (const a of attacks) a.consumption = { targets: [], scaling: { allowed: false, max: "" }, spellSlot: false };
  return { type: data.type, img: data.img, attacks, system: { type: sys.type, ...(sys.armor ? { armor: sys.armor } : { damage: sys.damage, range: sys.range }), properties: (sys.properties ?? []).filter((p) => !["amm", "rel", "lod"].includes(p)) } };
}
/**
 * Item data of the weapon that a feature conjures. Pure on the plain data of the feature. `form`: a shape of the feature ({ id, strike, system }) or
 * a weapon of the list ({ id, name, data }). `tiers`: damage tiers above its own.
 */
// A weapon of the list has conjuredTechnique but no technique: hitting with it is not using one.
export function weaponData(feature, { ability = "", ownerId = feature?._id, level = 1, form = null, tiers = 0 } = {}) {
  const own = feature?.flags?.[ID] ?? {}, rule = own.conjures, acts = feature.system.activities ?? {}, from = form?.data ? listed(form) : null, mine = { ...rule, ...(form && !form.data ? form : {}) };
  const strike = from ? null : cloneData(acts[mine.strike]), others = (rule.also ?? []).filter((id) => acts[id]).map((id) => cloneData(acts[id])), kept = [...(from ? from.attacks : [strike]), ...others], part = strike?.damage?.parts?.[0];
  if (strike) Object.assign(strike, { name: "", range: { override: false }, damage: { ...strike.damage, includeBase: true, parts: [] }, // A feature has no proficiency of its own, so its attack may add it; a weapon has it.
    attack: { ...strike.attack, bonus: strike.attack.bonus === "@prof" ? "" : strike.attack.bonus, ability: rule.ability === "own" ? "" : ability } });
  const wanted = new Set(kept.flatMap((a) => (a.effects ?? []).map((e) => e._id))), ids = kept.map((a) => a._id), bonus = bonusAt(rule.bonus, level);
  const rows = Object.fromEntries(BY_ACTIVITY.filter((key) => own[key]).map((key) => [key, Object.fromEntries(Object.entries(own[key]).filter(([id]) => ids.includes(id)))]).filter(([, row]) => Object.keys(row).length));
  const system = from ? from.system : cloneData({ ...rule.weapon?.system, ...form?.system });
  if (system.damage || part) {
    const base = system.damage?.base ?? { number: part.number, denomination: part.denomination, bonus: "", types: part.types };
    system.damage = { ...system.damage, base: raisedDice(base, tiers), ...(system.damage?.versatile?.denomination ? { versatile: raisedDice(system.damage.versatile, tiers) } : {}) };
  }
  if (rule.magical || bonus) system.properties = [...new Set([...(system.properties ?? []), "mgc"])];
  if (bonus && system.armor) system.armor = { ...system.armor, magicalBonus: String(bonus) };
  else if (bonus) system.magicalBonus = String(bonus);
  const name = rule.weapon?.name ?? feature.name;
  return { name: form ? `${name}: ${form.name}` : name, type: from?.type ?? "weapon", img: feature.img,
    system: { description: { value: feature.system.description?.value ?? "" }, quantity: 1, weight: { value: 0, units: "lb" }, equipped: true, identified: true, proficient: 1, ...system, activities: Object.fromEntries(kept.map((a) => [a._id, a])) },
    effects: (feature.effects ?? []).filter((e) => wanted.has(e._id)).map(cloneData),
    flags: { [ID]: { conjured: ownerId, conjuredAs: own.originalName ?? feature.name, conjuredKey: [form?.id ?? "", system.damage?.base?.number ?? "", system.damage?.base?.denomination ?? "", bonus].join("|"), conjuredTechnique: own.technique, ...(from ? {} : { technique: own.technique }), ...(rule.grade ? { grade: rule.grade } : {}), ...(own.reversal ? { reversal: true } : {}), ...rows,
      ...(own.attackAdvantage ? { attackAdvantage: own.attackAdvantage.filter((id) => ids.includes(id)) } : {}) } } };
}

export function connectConjured({ t, esc, chat, onHook, reportError, isActiveGM, liveWard, originItem, ceAbility, engineActors, baseName, characterLevel, hasFeatureNamed, originScaling, convergenceCharges, equipment, refuse }) {
  const conjurers = (actor) => [...(actor?.items ?? [])].filter((i) => flags(i).conjures);
  const sourceOf = (item) => [...(item.effects ?? [])].find((e) => (e.id ?? e._id) === flags(item).conjures.effect);
  const isBar = (effect, item) => !!effect && !effect.transfer && effect.name === sourceOf(item)?.name && [undefined, null, item.id].includes(originItem(effect)?.id);
  const featureOf = (effect) => (effect?.parent?.documentName === "Actor" ? conjurers(effect.parent).find((i) => isBar(effect, i)) : null);
  const barsOf = (actor, item) => [...(actor.effects ?? [])].filter((e) => liveWard(e) && isBar(e, item)), barOf = (actor, item) => barsOf(actor, item)[0];

  /* ---- the shape: what the feature, the V.6 list and its owner say ---- */
  let list = [];
  /** The weapons and shields of V.6 without a grade, read once from the compendium of the module. */
  const loading = () => (list.length ? Promise.resolve(list) : equipment().then((docs) => {
    list = docs.filter((d) => !flags(d).grade && !(d.system?.properties ?? []).includes("mgc") && (d.type === "weapon" ? /^(simple|martial)[MR]$/.test(d.system?.type?.value) : d.type === "equipment" && d.system?.type?.value === "shield"))
      .map((d) => ({ id: d._id, name: d.name, kind: d.system.type.value, data: d })).sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }));
  const ownForms = (item) => flags(item).conjures?.forms ?? [];
  const formsOf = (item, kinds = null) => {
    const pick = flags(item).conjures?.pick, allowed = kinds ?? (pick && (!pick.needs || hasFeatureNamed(item.actor, pick.needs)) ? pick.kinds : []);
    return [...ownForms(item), ...list.filter((row) => allowed.includes(row.kind))];
  };
  /** The one chosen, wherever it comes from; without a choice, the first that the feature gives. */
  const formOf = (item) => { const id = flags(item).chosen?.form; return [...ownForms(item), ...list].find((f) => f.id === id) ?? formsOf(item)[0] ?? null; };
  const reads = (form) => {
    const sys = form.data?.system ?? form.system, base = sys?.damage?.base;
    return [base ? `${base.number || 1}d${base.denomination} ${(base.types ?? []).map((x) => CONFIG.DND5E?.damageTypes?.[x]?.label ?? x).join(", ")}` : t("Conjured.Shield"), ...(sys?.properties ?? []).filter((p) => !["amm", "rel", "lod"].includes(p)).map((p) => CONFIG.DND5E?.itemProperties?.[p]?.label ?? p)].join(" · ");
  };
  const wantedData = (item, effect) => {
    const rule = flags(item).conjures, actor = item.actor, tiers = rule.perTier ? Math.floor(originScaling(effect) / rule.perTier) + (Number(flags(item).chosen?.extra) || 0) : 0;
    return weaponData(item.toObject(), { ownerId: item.id, ability: bestAbility(actor.system.abilities, ceAbility(actor), Array.isArray(rule.ability) ? rule.ability : undefined), level: characterLevel(actor), form: rule.forms || rule.pick ? formOf(item) : null, tiers });
  };

  /** One client does it: the GM, or whoever made the change when there is none. */
  const mine = (userId) => (game.users?.activeGM ? isActiveGM() : userId === game.user?.id);

  const lines = new Map();
  /** The inventory of the actor as its effects say. One at a time for each actor, so two changes never make two weapons. */
  function sync(actor) {
    const next = (lines.get(actor.uuid) ?? Promise.resolve()).then(async () => {
      if (!actor.isOwner) return;
      if (conjurers(actor).some((i) => flags(i).conjures.pick)) await loading();
      const held = [...actor.items].filter((i) => flags(i).conjured), features = conjurers(actor), gone = [], make = [], old = [];
      for (const weapon of held) { const item = features.find((i) => i.id === flags(weapon).conjured); if (!item || !barOf(actor, item) || held.find((w) => flags(w).conjured === item.id) !== weapon) gone.push(weapon.id); }
      for (const item of features) {
        const bar = barOf(actor, item), weapon = held.find((w) => flags(w).conjured === item.id), data = bar && wantedData(item, bar);
        // Before 3.68 the effect of the Regalia gave its bonus to every melee weapon.
        if (bar && flags(item).conjures.bonus) for (const e of barsOf(actor, item)) if (changesOf(e).some((c) => BONUSES.test(c.key))) old.push(e);
        if (!data) continue;
        if (!weapon) make.push(data);
        else if ((flags(item).conjures.forms || flags(item).conjures.pick || flags(item).conjures.bonus) && flags(weapon).conjuredKey !== flags(data).conjuredKey) {
          // The same weapon in another shape: its id and what enhances it stay.
          gone.push(weapon.id);
          const extra = weapon.toObject().effects.filter((e) => e.type === "enchantment" || flags(e).enhancedWeapon);
          make.push({ ...data, _id: weapon.id, effects: [...data.effects, ...(data.type === weapon.type ? extra : [])], system: { ...data.system, equipped: weapon.system.equipped !== false } });
        }
      }
      if (old.length) await actor.updateEmbeddedDocuments("ActiveEffect", old.map((e) => ({ _id: e.id, ...(e.system?.changes ? { "system.changes": [] } : { changes: [] }) })));
      if (gone.length) await actor.deleteEmbeddedDocuments("Item", gone, { jjkConjured: true });
      for (const data of make) await actor.createEmbeddedDocuments("Item", [data], { jjkConjured: true, jjk5eSkipPrereq: true, keepId: !!data._id });
    }).catch((err) => reportError("conjured weapon", err));
    lines.set(actor.uuid, next);
    return next;
  }
  const BONUSES = /^system\.(bonuses\.[mr]wak|rolls\.(attack|damage)\.[mr]wak)\b/, changesOf = (e) => (e.system?.changes?.length ? e.system.changes : e.changes ?? []);

  /* ---- choosing it, before the use is paid ---- */
  const ASKING = new Set(), mineItem = (activity) => { const actor = activity?.actor ?? activity?.item?.actor; return actor?.isOwner ? actor.items?.get?.(activity.item.id) ?? null : null; };
  const makes = (activity, item) => !!flags(item).conjures && (activity.effects ?? []).some((e) => (e._id ?? e.id) === flags(item).conjures.effect);
  function window_(item, rows, action) {
    const now = formOf(item)?.id, chosen = rows.some((r) => r.id === now) ? now : rows[0].id, few = rows.length <= 4, value = (form) => (few ? [...form.querySelectorAll('input[name="form"]')].find((x) => x.checked)?.value : form.querySelector('select[name="form"]')?.value);
    return askInk({ title: item.name, width: 460, icon: "fas fa-khanda", action, cancel: t("Common.Cancel"), read: value,
      content: few ? inkGroup(t("Conjured.Shape"), rows.map((r) => inkCard({ type: "radio", name: "form", value: r.id, label: r.name, note: reads(r), checked: r.id === chosen })).join(""), { wide: true }) : inkPick("form", t("Conjured.Shape"), rows.map((r) => [r.id, r.name]), chosen),
      check: (form) => { const row = rows.find((r) => r.id === value(form)); return row ? { text: `${row.name}: ${reads(row)}` } : { blocked: true, text: t("Conjured.PickOne") }; } });
  }
  onHook("dnd5e.preUseActivity", (activity, usage, dialog) => {
    const item = mineItem(activity), re = item && flags(item).reforms?.activity === activity.id ? flags(item).reforms : null;
    if (!item || !(re || makes(activity, item))) return undefined;
    const actor = item.actor, target = re ? conjurers(actor).find((i) => baseName(i) === re.item) : item, rule = flags(target).conjures;
    if (re && (!target || !barOf(actor, target))) return refuse(t("Conjured.NotNow", { name: re.item }));
    if (rule.perTier && !re && usage && !usage.jjk5eConverged) {
      // «If used with Convergence, it only gains the benefit of the damage tier increase»: the charge goes when the use is paid.
      const n = convergenceCharges(actor);
      if (n) Object.assign(usage, { jjk5eConverged: n, jjk5eConvergenceStamp: actor.getFlag(ID, "convergence")?.at });
    }
    if (!(rule.forms || rule.pick) || usage?.jjkForm) return undefined;
    const key = `${actor.uuid}|${activity.id}`;
    if (ASKING.has(key)) return false;
    ASKING.add(key);
    (async () => {
      if (rule.pick || re?.kinds) await loading();
      const rows = formsOf(target, re?.kinds ?? null), form = rows.length > 1 ? await window_(target, rows, t(re ? "Conjured.Reshape" : "Conjured.Form")) : rows[0]?.id ?? "none";
      if (!form) return;
      if (!re) await target.update({ [`flags.${ID}.chosen.form`]: form, [`flags.${ID}.chosen.extra`]: Number(usage?.jjk5eConverged) || 0 });
      await item.system.activities.get?.(activity.id)?.use({ ...usage, workflow: undefined, jjkForm: form }, dialog && "configure" in dialog ? { configure: dialog.configure } : {}, {});
    })().catch((err) => reportError("shape of a weapon", err)).finally(() => ASKING.delete(key));
    return false;
  }, { priority: -93, label: "shape of a weapon" });
  onHook("dnd5e.postUseActivity", async (activity, usage) => {
    const item = mineItem(activity), re = flags(item).reforms;
    if (!item || re?.activity !== activity.id || !usage?.jjkForm) return;
    const target = conjurers(item.actor).find((i) => baseName(i) === re.item);
    if (!target) return;
    await target.update({ [`flags.${ID}.chosen.form`]: usage.jjkForm });
    await sync(item.actor);
  });

  /** Why the weapon went, when its time was up: ten rounds, or a world clock that moved on its own. */
  function ended(effect) {
    const spent = !stillRuns(effect.duration);
    if (!spent) return null;
    // Only the ones of one minute say how it went by: the claws last an hour and the Regalia several.
    if (Number(effect.duration?.value ?? effect.duration?.rounds) !== 10) return t("Conjured.Ended", { name: esc(effect.name) });
    const seconds = Math.max(0, (Number(game.time?.worldTime) || 0) - (Number(effect.start?.time ?? effect.duration?.startTime) || 0)), start = effect.start ?? {};
    const same = game.combat?.started && (start.combat?.id ?? start.combat) === game.combat.id, rounds = same ? game.combat.round - (Number(start.round) || 0) : null;
    return rounds !== null && seconds < 6 * (rounds + 1) ? t("Conjured.Rounds", { name: esc(effect.name), rounds }) : t("Conjured.Clock", { name: esc(effect.name), seconds });
  }

  for (const hook of ["createActiveEffect", "updateActiveEffect"]) onHook(hook, (effect, ...rest) => (mine(rest.at(-1)) && featureOf(effect) ? sync(effect.parent) : undefined));
  onHook("deleteActiveEffect", async (effect, _options, userId) => {
    const feature = mine(userId) && featureOf(effect), why = feature && ended(effect);
    if (!feature) return;
    await sync(effect.parent);
    if (why && !barOf(effect.parent, feature)) await chat(effect.parent, `<p>${why}</p>`);
  });
  // The feature changed while its weapon was out: a level more, or another feature that improves it.
  onHook("updateItem", (item, changes, _options, userId) => { if (mine(userId) && flags(item).conjures && item.actor && changes?.system && barOf(item.actor, item)) return sync(item.actor); return undefined; });
  // Throwing it away from the inventory ends the technique.
  onHook("deleteItem", async (item, options, userId) => {
    const actor = item?.actor, feature = flags(item).conjured && actor?.items?.get?.(flags(item).conjured);
    if (!feature || options?.jjkConjured || options?.jjkRewind || userId !== game.user?.id) return;
    // Formed again before its minute ended, there may be two effects for the one bar.
    const ids = barsOf(actor, feature).map((e) => e.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("ActiveEffect", ids);
  });
  // What was left by a session that closed in the middle of a fight, and a bar that was already on when the module was updated.
  Hooks.once("ready", () => setTimeout(() => { if (isActiveGM()) for (const actor of engineActors()) if ([...actor.items].some((i) => flags(i).conjured || flags(i).conjures)) sync(actor); }, 4000));
  return { sync };
}
