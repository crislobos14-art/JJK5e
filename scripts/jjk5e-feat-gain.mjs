/**
 * JJK5e — what happens when a feat is taken or taken away (3.56). jjk5e.js calls connectFeatGain once.
 *
 * On a feat, flags.jjk5e:
 *   repeat     { }                      it can be taken more than once: «This feat can be taken more than once»
 *              { every: 3 }             once for every 3 levels
 *              { max: 4 }               up to four times
 *              { step: 2 }              each time it costs 2 more Profane Points
 *   gives      { subtypes: [...], activity }          its owner takes one feat of those kinds, a different one each time
 *              { feat: "Increased Affinity" }         it comes with that feat
 *              { subclass: "identifier", activity }   chooses the subclass of that class, when dnd5e has not asked for it already
 *   replaces   "Cursed Energy Affinity"               that feature cannot be used while its owner has this one
 * On an effect, capAt { n: 1, max: 20 }: it raises a score by n, never over that maximum.
 *   raisesUses { item: "Little Miracles", by: "…" }    the maximum of the uses of that feature grows by that formula
 * On what another feat gave: fromFeat <id of that feat>. It leaves with it.
 */

import { askInk, inkCard, inkGroup } from "./jjk5e-ink-forms.mjs";

/** What is wrong with taking one more copy, or null. `rule` is null for a feat that can be taken once. Pure. */
export function repeatProblem(rule, owned, level) {
  if (!(owned > 0) && !rule?.every) return null;
  if (!rule) return ["Gain.Owned", {}];
  if (rule.max && owned >= rule.max) return ["Gain.Max", { n: rule.max }];
  if (rule.every && owned >= Math.floor(level / rule.every)) return ["Gain.Every", { n: rule.every, have: owned }];
  return null;
}
/** What the copy number `owned + 1` costs. Pure. */
export const copyCost = (cost, rule, owned) => cost + (Number(rule?.step) || 0) * owned;
/** What a list of { name, cost, step } has cost in all, with what each repeated copy adds. Pure. */
export function spentOn(rows) {
  const seen = new Map(); let sum = 0;
  for (const { name, cost, step } of rows) { const n = seen.get(name) ?? 0; sum += cost + (Number(step) || 0) * n; seen.set(name, n + 1); }
  return sum;
}

/**
 * «Increase your score by 1, to a maximum of 20»: how much each of these increases gives to a score. Pure.
 * `base` is the score on the sheet, without effects; `rows` are the increases, in order.
 */
export function cappedShares(base, rows, cap = 20) {
  let room = Math.max(0, cap - base);
  return rows.map((n) => { const give = Math.min(n, room); room -= give; return give; });
}

export function connectFeatGain(d) {
  const { MODULE_ID: ID, t, onHook, reportError, baseName, normName, characterLevel, pickFeat, grantByName } = d;
  const flags = (doc) => doc?.flags?.[ID] ?? {}, isFeat = (item) => item?.type === "feat" && item.system?.type?.value === "feat";
  const quiet = (label, fn) => async (...args) => { try { return await fn(...args); } catch (err) { reportError(label, err); } };
  const pp = (item) => Number(flags(item).profaneCost) || 0;
  /** The other copies of a feat. Two techniques can have a feat of the same name: those are not copies. */
  const copies = (actor, item) => [...(actor?.items ?? [])].filter((i) => i.id !== item.id && isFeat(i) && normName(baseName(i)) === normName(baseName(item)) && String(flags(i).forTechniques ?? "") === String(flags(item).forTechniques ?? ""));

  /** The reasons not to take it that have to do with what its owner already has. */
  function problems(actor, item) {
    if (!isFeat(item)) return [];
    const wrong = repeatProblem(flags(item).repeat ?? (item.system?.prerequisites?.repeatable ? {} : null), copies(actor, item).length, characterLevel(actor));
    return wrong ? [t(...wrong)] : [];
  }
  const spent = (actor) => spentOn([...actor.items].filter(pp).map((i) => ({ name: normName(baseName(i)), cost: pp(i), step: flags(i).repeat?.step })));
  const price = (actor, item) => copyCost(pp(item), flags(item).repeat, copies(actor, item).length);

  /** Marks what a feat has just given. */
  const own = async (item, from) => { if (item && from && !flags(item).fromFeat) await item.setFlag(ID, "fromFeat", from.id); return item; };
  const givenBy = (actor, item) => [...(actor?.items ?? [])].filter((i) => flags(i).fromFeat === item.id);

  const BUSY = new Set();
  async function give(actor, item) {
    const rule = flags(item).gives, key = `${actor.uuid}.${item.id}`;
    if (!rule || BUSY.has(key) || !actor.isOwner) return false;
    if (rule.subclass) return pickSubclass(actor, item, rule.subclass);
    const had = givenBy(actor, item)[0];
    if (had) { ui.notifications.info(t("Gain.Has", { name: item.name, feat: had.name })); return false; }
    BUSY.add(key);
    try {
      if (rule.feat) return !!(await own(await grantByName(actor, "jjk5e-feats", rule.feat), item));
      const before = new Set([...actor.items].map((i) => i.id));
      if (!(await pickFeat(actor, item.name, { subtypes: rule.subtypes }))) return false;
      const fresh = [...actor.items].find((i) => !before.has(i.id) && isFeat(i) && rule.subtypes.includes(i.system?.type?.subtype));
      await own(fresh, item);
      return !!fresh;
    } finally { BUSY.delete(key); }
  }

  /** Ideal: dnd5e asks for it at 3rd level; this is for whoever closed that window or was made by hand. */
  async function pickSubclass(actor, item, identifier) {
    const base = [...actor.items].find((i) => i.type === "class" && i.system?.identifier === identifier), had = [...actor.items].find((i) => i.type === "subclass" && i.system?.classIdentifier === identifier);
    if (!base) { ui.notifications.warn(t("Gain.NoClass", { name: item.name })); return false; }
    if (had) { ui.notifications.info(t("Gain.HasSubclass", { name: item.name, one: had.name })); return false; }
    const docs = [...(await d.pack("jjk5e-classes")?.getDocuments?.() ?? [])].filter((x) => x.type === "subclass" && x.system?.classIdentifier === identifier).sort((a, b) => a.name.localeCompare(b.name));
    const id = docs.length ? await askInk({ title: item.name, width: 420, icon: "fas fa-scale-unbalanced", action: t("Common.OK"), cancel: t("Common.Cancel"), content: inkGroup(t("Gain.Choose"), docs.map((x, i) => inkCard({ type: "radio", name: "one", value: x.id, label: x.name, checked: !i })).join("")), read: (form) => [...form.querySelectorAll('input[name="one"]')].find((x) => x.checked)?.value ?? null }) : null;
    const doc = docs.find((x) => x.id === id);
    return doc ? !!await d.add(actor, doc) : false;
  }

  const mine = (item, userId) => userId === game.user?.id && item?.actor?.documentName === "Actor";
  Hooks.on("createItem", quiet("feat gives", (item, options, userId) => { if (mine(item, userId) && flags(item).gives && !flags(item).gives.subclass && item.actor.type === "character" && !options?.jjk5eSync) return give(item.actor, item); }));
  onHook("dnd5e.postUseActivity", quiet("feat gives", (activity) => { const item = activity?.item, actor = activity?.actor ?? item?.actor; if (activity?.id && flags(item).gives?.activity === activity.id && actor?.isOwner) return give(actor, actor.items.get(item.id) ?? item); }), { priority: 90, label: "feat gives" });

  /* ---- what leaves with it ---- */
  Hooks.on("deleteItem", quiet("feat removed", async (item, options, userId) => {
    const actor = item?.parent;
    if (userId !== game.user?.id || actor?.documentName !== "Actor" || !actor.isOwner || options?.jjk5eKeepGiven) return;
    // What the feat had put on its owner ends with it, also its weariness: nothing of a feat that is gone stays on the sheet.
    if (isFeat(item)) { const mine = [...actor.effects].filter((e) => !e.transfer && (e.origin === item.uuid || String(e.origin ?? "").startsWith(`${item.uuid}.`))); if (mine.length) await actor.deleteEmbeddedDocuments("ActiveEffect", mine.map((e) => e.id)); }
    const given = givenBy(actor, item), out = [], kept = [];
    for (const one of given) (/^Reverse Cursed Technique/.test(baseName(one)) && d.keepsRCT(actor) ? kept : out).push(one);
    // The container of a Cursed Inventory leaves only when nothing is inside.
    for (const box of (flags(item).bodyStore && ![...actor.items].some((i) => i.id !== item.id && flags(i).bodyStore) ? [...actor.items].filter((i) => flags(i).bodyStoreOf) : [])) ([...actor.items].some((i) => i.system?.container === box.id) ? kept : out).push(box);
    for (const one of kept) if (flags(one).fromFeat) await one.unsetFlag(ID, "fromFeat");
    if (out.length) await actor.deleteEmbeddedDocuments("Item", [...new Set(out.map((i) => i.id))].filter((id) => actor.items.get(id)));
    // Without the feats of the pact, the reversals that they opened close too. The ones that the GM gave by hand stay.
    const shut = flags(item).heavenlyPact && given.length ? [...actor.items].filter((i) => flags(i).reversal && !d.reversalOpen(actor, i)) : [];
    if (shut.length) { await actor.deleteEmbeddedDocuments("Item", shut.map((i) => i.id)); out.push(...shut); }
    if (out.length || kept.length) ui.notifications.info(t(kept.length ? "Gain.GoneKept" : "Gain.Gone", { name: item.name, list: out.map((i) => i.name).join(", ") || "—", kept: kept.map((i) => i.name).join(", ") }));
  }));

  /* ---- a feature that another one replaces ---- */
  onHook("dnd5e.preUseActivity", (activity) => {
    const item = activity?.item, actor = activity?.actor ?? item?.actor, by = item && [...(actor?.items ?? [])].find((i) => flags(i).replaces && flags(i).replaces === baseName(item));
    if (!by) return;
    ui.notifications.warn(t("Gain.Replaced", { name: item.name, by: by.name }));
    return false;
  }, { priority: 95, label: "replaced feature" });

  /** Keeps the increases of the feats under their maximum: on the sheet a feat never takes a score over 20. */
  async function capScores(actor) {
    const rows = new Map();
    for (const item of [...actor.items]) for (const effect of item.effects ?? []) {
      const rule = flags(effect).capAt, one = rule && d.changesOf(effect).find((c) => /^system\.abilities\.\w+\.value$/.test(c.key));
      if (one) (rows.get(one.key) ?? rows.set(one.key, []).get(one.key)).push({ effect, rule });
    }
    for (const [key, list] of rows) {
      const base = Number(foundry.utils.getProperty(actor._source ?? {}, key) ?? actor.toObject?.().system?.abilities?.[key.split(".")[2]]?.value) || 10;
      const give = cappedShares(base, list.map((x) => x.rule.n), Math.min(...list.map((x) => x.rule.max)));
      for (const [i, { effect }] of list.entries()) if (Number(d.changesOf(effect).find((c) => c.key === key)?.value) !== give[i]) await effect.update(d.fxChanges(d.changesOf(effect).map((c) => (c.key === key ? { ...c, value: String(give[i]) } : c))));
    }
  }

  /** «You can now store an additional number of Miracles equal to your CE modifier»: the uses of the other feature, and back. */
  async function raiseUses(actor) {
    const rules = [...actor.items].map((i) => flags(i).raisesUses).filter(Boolean);
    for (const item of [...actor.items]) {
      const more = rules.filter((r) => r.item === baseName(item)).map((r) => r.by), had = flags(item).usesBase;
      if (!more.length && had === undefined) continue;
      const now = String(item._source?.system?.uses?.max ?? item.system?.uses?.max ?? "");
      const base = had ?? now, want = more.length ? [base, ...more].join(" + ") : base;
      if (want !== now) await item.update({ "system.uses.max": want, [`flags.${ID}.usesBase`]: more.length ? base : undefined });
      if (!more.length && had !== undefined) await item.unsetFlag(ID, "usesBase");
    }
  }
  Hooks.on("deleteItem", quiet("feat uses", (item, _options, userId) => { if (userId === game.user?.id && item?.parent?.isOwner && flags(item).raisesUses) return raiseUses(item.parent); }));
  Hooks.on("updateActor", quiet("feat scores", (actor, changes, _options, userId) => { if (userId === game.user?.id && actor.isOwner && changes?.system?.abilities) return capScores(actor); }));

  Hooks.on("createItem", quiet("feat scores", (item, _options, userId) => { if (mine(item, userId) && [...(item.effects ?? [])].some((e) => flags(e).capAt)) return capScores(item.actor); }));

  return { problems, capScores, raiseUses, spent, price, own, give, givenBy, copies };
}
