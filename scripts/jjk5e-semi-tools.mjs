/**
 * JJK5e — semi-cursed tools (3.68; V.6, «Semi Cursed Tools»). jjk5e.js calls connectSemiTools once.
 *
 * «Conventional weapons can become semi-cursed tools over time if the user constantly imbues it with their cursed energy.» The weapon keeps the count
 * in flags.jjk5e.semi { ce, days, day, fed, grade }: the cursed energy spent with it (Cursed Strike and Cursed Imbuement), the days that it was
 * used in combat under Cursed Enhancement, the last of them, when it last got energy and the best grade it reached. Its grade is an effect of the
 * weapon, so a higher bonus counts instead of adding up, as with Cursed Enhancement.
 */
import { askInk, inkCard, inkGroup, inkStepper } from "./jjk5e-ink-forms.mjs";

/** V.6, the table of the grades: cursed energy, days and bonus. */
export const SEMI_GRADES = Object.freeze([{ grade: 4, ce: 50, days: 50, bonus: 0 }, { grade: 3, ce: 100, days: 100, bonus: 1 }, { grade: 2, ce: 200, days: 150, bonus: 2 }, { grade: 1, ce: 300, days: 300, bonus: 3 }]);
const WEEK = 604800;
/** What each grade asks. «Tool Makers can use either method at half the cost (rounded up).» Pure. */
export const semiNeeds = (row, maker = false) => ({ ce: maker ? Math.ceil(row.ce / 2) : row.ce, days: maker ? Math.ceil(row.days / 2) : row.days });
/** The grade that a count reaches: 4 to 1, or 0 for none. Either way is enough. Pure. */
export const semiGrade = (count = {}, maker = false) => SEMI_GRADES.reduce((best, row) => { const need = semiNeeds(row, maker); return (Number(count.ce) || 0) >= need.ce || (Number(count.days) || 0) >= need.days ? row.grade : best; }, 0);
/** «Reduce their effect by one grade if not imbued with cursed energy at least once a week + 1 week per grade above 4th.» Pure. */
export function semiEffective(grade, fed, now) {
  if (!grade) return 0;
  const hungry = Number.isFinite(Number(fed)) && Number(now) - Number(fed) > WEEK * (1 + 4 - grade);
  return hungry ? (grade === 4 ? 0 : grade + 1) : grade;
}
/** 3.68.1: dnd5e 6 applies an enchantment only with `transfer`, and the ones that the module made before did nothing. How many it repairs. */
export async function reviveEnchantments(actors) {
  let n = 0;
  for (const actor of actors) for (const item of actor.items ?? []) {
    const dead = [...(item.effects ?? [])].filter((e) => e.type === "enchantment" && !e.transfer && ["enhancedWeapon", "imbuedTool", "semiTool"].some((key) => e.flags?.jjk5e?.[key]));
    if (dead.length) await item.updateEmbeddedDocuments("ActiveEffect", dead.map((e) => ({ _id: e.id, transfer: true })));
    n += dead.length;
  }
  return n;
}
/** Only a conventional weapon: not a cursed tool, not magical, not natural and not made by a technique. Pure on the data of the item. */
export function conventional(item) {
  const own = item?.flags?.jjk5e ?? {}, type = item?.system?.type?.value;
  return item?.type === "weapon" && /^(simple|martial)[MR]$/.test(type ?? "") && !["conjured", "grade", "weaponImbued", "basicStrike", "humanWeapon", "constructed"].some((key) => own[key]) && !Number(item.system.magicalBonus) && ![...(item.system.properties ?? [])].includes("mgc");
}

export function connectSemiTools(d) {
  const { MODULE_ID, t, esc, chat, fxData, onHook, reportError, isActiveGM, liveWard, hasFeatureNamed, spendCE, poolOf, engineActors, spent, lastWeapon, strike } = d;
  const own = (doc) => doc?.flags?.[MODULE_ID] ?? {}, now = () => Number(game.time?.worldTime) || 0, today = () => Math.floor(now() / 86400), userOf = (activity) => activity?.actor ?? activity?.item?.actor;
  const maker = (actor) => hasFeatureNamed(actor, "Tool Maker"), gradeName = (grade) => t("Semi.Grade", { n: grade });
  const fits = (item) => !!item?.actor && conventional(item.toObject());

  const lines = new Map();
  /** The effect of the weapon follows its count. One at a time for each weapon, so two changes never leave two effects. */
  function sync(weapon) {
    const next = (lines.get(weapon.uuid) ?? Promise.resolve()).then(() => settle(weapon)).catch((err) => reportError("semi-cursed tool", err));
    lines.set(weapon.uuid, next);
    return next;
  }
  async function settle(weapon) {
    const semi = own(weapon).semi, grade = semiEffective(semi?.grade ?? 0, semi?.fed, now()), old = [...weapon.effects].filter((e) => own(e).semiTool);
    if (old.length === (grade ? 1 : 0) && (!grade || own(old[0]).semiTool === grade)) return;
    if (old.length) await weapon.deleteEmbeddedDocuments("ActiveEffect", old.map((e) => e.id));
    if (!grade) return;
    const { bonus } = SEMI_GRADES.find((row) => row.grade === grade);
    await weapon.createEmbeddedDocuments("ActiveEffect", [fxData({ name: gradeName(grade), img: weapon.img, type: "enchantment", origin: weapon.actor.uuid, transfer: true, flags: { [MODULE_ID]: { semiTool: grade } },
      changes: [{ key: "system.properties", mode: 2, value: "mgc", priority: 20 }, ...(bonus ? [{ key: "system.magicalBonus", mode: 4, value: String(bonus), priority: 20 }] : [])] })]);
  }
  /** Adds to the count, or writes it (the GM), and says when the weapon goes up a grade. */
  async function feed(weapon, { ce = 0, day = false, set = null, less = false } = {}) {
    if (!fits(weapon) || !weapon.isOwner) return null;
    const was = { ...own(weapon).semi }, next = { ce: Number(was.ce) || 0, days: Number(was.days) || 0, day: was.day ?? null, fed: now(), grade: Number(was.grade) || 0 };
    if (set) Object.assign(next, set); else next.ce += Math.max(0, Math.trunc(ce));
    if (day && next.day !== today()) { next.days += 1; next.day = today(); }
    const reached = semiGrade(next, maker(weapon.actor));
    // A grade that was reached stays, also in the hands of somebody who is not a Tool Maker. Only the GM takes it away.
    next.grade = less ? reached : next.grade && reached ? Math.min(reached, next.grade) : next.grade || reached;
    await weapon.update({ [`flags.${MODULE_ID}.semi`]: next });
    await sync(weapon);
    if (next.grade && next.grade < (Number(was.grade) || 5)) await chat(weapon.actor, `<p><i class="fas fa-khanda"></i> ${t("Semi.Reached", { name: esc(weapon.name), grade: gradeName(next.grade) })}</p>`);
    return next;
  }

  /* ---- what counts by itself ---- */
  onHook("dnd5e.postUseActivity", async (activity, usage, results) => {
    const actor = userOf(activity);
    if (!actor?.isOwner) return;
    const imbued = usage?.jjkImbue?.id ? actor.items.get(usage.jjkImbue.id) : null, struck = strike(activity) ? (activity.item.type === "weapon" ? actor.items.get(activity.item.id) : lastWeapon(actor)) : null, weapon = imbued ?? struck;
    if (weapon && fits(weapon)) await feed(weapon, { ce: spent(activity, usage, results?.message) });
  });
  onHook("dnd5e.rollAttackV2", async (_rolls, data) => {
    const weapon = userOf(data?.subject)?.items?.get?.(data.subject.item?.id);
    if (!game.combat?.started || !weapon?.isOwner || !fits(weapon) || ![...weapon.effects].some((e) => own(e).enhancedWeapon && liveWard(e)) || own(weapon).semi?.day === today()) return;
    await feed(weapon, { day: true });
  });
  // Cursed Enhancement is energy too: it keeps the tool from weakening.
  onHook("createActiveEffect", async (effect, _options, userId) => { const weapon = effect?.parent; if (userId === game.user?.id && own(effect).enhancedWeapon && own(weapon).semi && fits(weapon)) await feed(weapon); });
  // Undoing a use, or changing the count by hand, changes the grade too.
  onHook("updateItem", (weapon, changes, _options, userId) => (userId === game.user?.id && weapon?.type === "weapon" && weapon.actor && changes?.flags?.[MODULE_ID] && (own(weapon).semi || [...weapon.effects].some((e) => own(e).semiTool)) ? sync(weapon) : undefined));
  // Weeks without energy, and the first energy after them.
  const review = () => { if (isActiveGM()) for (const actor of engineActors()) for (const weapon of actor.items) if (own(weapon).semi?.grade) sync(weapon); };
  Hooks.on("updateWorldTime", (_time, delta) => { if (Math.abs(Number(delta) || 0) >= 3600) review(); });
  Hooks.once("ready", () => setTimeout(() => (isActiveGM() ? reviveEnchantments(engineActors()) : Promise.resolve()).catch((err) => reportError("enchantments", err)).then(review), 4500));

  /* ---- the window ---- */
  const progress = (weapon) => {
    const semi = own(weapon).semi ?? {}, grade = Number(semi.grade) || 0, acts = semiEffective(grade, semi.fed, now()), next = SEMI_GRADES.find((row) => row.grade === (grade ? grade - 1 : 4)), need = next && semiNeeds(next, maker(weapon.actor));
    return [grade ? (acts === grade ? `${gradeName(grade)}.` : t("Semi.Hungry", { grade: gradeName(grade), now: acts ? gradeName(acts) : t("Semi.Nothing") })) : "", need ? t("Semi.Next", { ce: Number(semi.ce) || 0, needCE: need.ce, days: Number(semi.days) || 0, needDays: need.days, grade: gradeName(next.grade) }) : t("Semi.Top")].filter(Boolean).join(" ");
  };
  async function open(actor) {
    const weapons = [...(actor?.items ?? [])].filter(fits), pool = Math.max(0, Number(poolOf(actor)) || 0), can = hasFeatureNamed(actor, "Cursed Imbuement") && !game.combat?.started && pool > 0, gm = game.user.isGM;
    if (!weapons.length) { ui.notifications.info(t("Semi.None", { name: actor?.name ?? "" })); return null; }
    const pick = (form) => weapons.find((w) => w.id === [...form.querySelectorAll('input[name="weapon"]')].find((x) => x.checked)?.value), num = (form, name) => Math.trunc(Number(form.querySelector(`[name="${name}"]`)?.value) || 0);
    const step = (name, max, min = 0) => inkStepper({ name, label: t(`Semi.${name}`), value: 0, min, max, less: t("Ink.Less", { name: t(`Semi.${name}`) }), more: t("Ink.More", { name: t(`Semi.${name}`) }) });
    const answer = await askInk({ title: t("Semi.Title"), width: 520, icon: "fas fa-khanda", action: t(can || gm ? "Semi.Save" : "Common.OK"), cancel: t("Common.Cancel"),
      content: inkGroup(t("Semi.Weapon"), weapons.map((w, i) => inkCard({ type: "radio", name: "weapon", value: w.id, label: w.name, note: progress(w), checked: !i })).join(""), { wide: true })
        + (can ? inkGroup(t("Semi.ImbueTitle"), step("pour", pool), { wide: true }) : "") + (gm ? inkGroup(t("Semi.GMTitle"), step("addCE", 300, -300) + step("addDays", 300, -300), { wide: true }) : ""),
      read: (form) => ({ id: pick(form)?.id, pour: num(form, "pour"), addCE: num(form, "addCE"), addDays: num(form, "addDays") }),
      check: (form) => { const w = pick(form), n = num(form, "pour"); return { blocked: !w || n < 0 || n > pool, text: n ? t("Semi.Pays", { n, name: w?.name ?? "" }) : can ? t("Semi.ImbueHint") : t("Semi.Hint") }; } });
    const weapon = answer && actor.items.get(answer.id);
    if (!weapon) return null;
    // Each point is one use of Cursed Imbuement on that weapon.
    if (answer.pour > 0 && await spendCE(actor, answer.pour, "Cursed Imbuement") !== false) await feed(weapon, { ce: answer.pour });
    if (gm && (answer.addCE || answer.addDays)) { const semi = own(weapon).semi ?? {}, sum = (key, n) => Math.max(0, (Number(semi[key]) || 0) + n); await feed(weapon, { less: answer.addCE < 0 || answer.addDays < 0, set: { ce: sum("ce", answer.addCE), days: sum("days", answer.addDays) } }); }
    return own(weapon).semi ?? null;
  }
  /** Whether the panel shows it: somebody who can make one, or who already has one. */
  const shows = (actor) => [...(actor?.items ?? [])].some((i) => own(i).semi) || ["Cursed Imbuement", "Cursed Enhancement", "Tool Maker"].some((name) => hasFeatureNamed(actor, name));
  return { open, shows, feed };
}
