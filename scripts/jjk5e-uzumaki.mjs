/**
 * JJK5e — Maximum: Uzumaki (3.46): the actions taken from the cursed spirits that it kills. V.6: each action costs CE when it is
 * extracted and can be used once. The copy keeps the numbers of the spirit. On that item, flags.jjk5e.extracted = { from, cost }.
 */
export const EXTRACT_COST = Object.freeze({ bonus: 3, action: 4, reaction: 5, legendary: 10 });
/** A formula of the spirit written with its own numbers. Pure. */
export function ownNumbers(formula, { mod = 0, prof = 0, abilities = {} } = {}) {
  return String(formula ?? "").replace(/@abilities\.([a-z]{3})\.mod/g, (_m, key) => String(Number(abilities[key]?.mod) || 0)).replace(/@prof\b/g, String(prof)).replace(/@mod\b/g, String(mod));
}
/** The activity as somebody else will use it: attack bonus, DC and damage of the spirit already worked out. `about`: { mod, prof, abilities, magic, dc, base }. Pure. */
export function carriedActivity(source, about) {
  const a = JSON.parse(JSON.stringify(source)), fix = (f) => ownNumbers(f, about), part = (p) => ({ ...p, bonus: p.bonus ? fix(p.bonus) : p.bonus, custom: { ...(p.custom ?? {}), formula: fix(p.custom?.formula) } });
  if (a.type === "attack") a.attack = { ...a.attack, flat: true, bonus: [String((about.mod ?? 0) + (about.prof ?? 0) + (about.magic ?? 0)), a.attack?.bonus && fix(a.attack.bonus)].filter(Boolean).join(" + ") };
  if (a.type === "save" && Number.isFinite(about.dc)) a.save = { ...a.save, dc: { calculation: "", formula: String(about.dc) } };
  if (a.damage) {
    const own = a.damage.includeBase && about.base ? [{ number: null, denomination: null, bonus: "", types: about.base.types, custom: { enabled: true, formula: `${about.base.formula}${about.mod ? ` + ${about.mod}` : ""}` }, scaling: {} }] : [];
    a.damage = { ...a.damage, includeBase: false, parts: [...own, ...(a.damage.parts ?? []).map(part)] };
  }
  if (a.healing) a.healing = part(a.healing);
  if (a.activation?.type === "legendary") a.activation = { ...a.activation, type: "special", condition: "Legendary action: at the end of another creature's turn", override: true };
  a.consumption = { targets: [{ type: "itemUses", target: "", value: "1", scaling: { mode: "", formula: "" } }], scaling: { allowed: false, max: "" }, spellSlot: false };
  a.uses = { max: "", spent: 0, recovery: [] };
  return a;
}

export function connectUzumaki(d) {
  const { MODULE_ID: ID, t, esc, chat, onHook, spendCE, poolOf } = d, flags = (doc) => doc?.flags?.[ID] ?? {};
  /** Everything that can be taken from these spirits: [{ key, name, from, cost, kind, item, activity, spirit }]. */
  const offer = (spirits) => spirits.flatMap((spirit) => [...(spirit.items ?? [])].filter((i) => !flags(i).cePool).flatMap((item) => [...(item.system?.activities?.values?.() ?? [])].filter((a) => EXTRACT_COST[a.activation?.type])
    .map((activity) => ({ key: `${spirit.id}.${item.id}.${activity.id}`, name: activity.name && activity.name !== item.name ? `${item.name}: ${activity.name}` : item.name, from: spirit.name, kind: activity.activation.type, cost: EXTRACT_COST[activity.activation.type], item, activity, spirit }))));
  function carried(row) {
    const { item, activity, spirit } = row, data = item.toObject(), sys = spirit.system, base = data.system.damage?.base ?? {}, melee = activity.attack?.type?.value !== "ranged";
    const ability = activity.ability || activity.attack?.ability || (melee ? "str" : "dex"), about = { mod: Number(sys.abilities?.[ability]?.mod) || 0, prof: Number(sys.attributes?.prof) || 0, abilities: sys.abilities ?? {}, magic: Number(data.system.magicalBonus) || 0, dc: Number(activity.save?.dc?.value),
      base: base.custom?.enabled ? { formula: base.custom.formula, types: base.types ?? [] } : base.denomination ? { formula: `${base.number || 1}d${base.denomination}${base.bonus ? ` + ${base.bonus}` : ""}`, types: base.types ?? [] } : null };
    const source = data.system.activities[activity.id] ?? activity.toObject?.();
    return { name: `${item.name} (${spirit.name})`, type: "feat", img: item.img, effects: data.effects ?? [],
      system: { description: data.system.description ?? { value: "" }, uses: { max: "1", spent: 0, recovery: [] }, activities: { [activity.id]: { ...carriedActivity(source, about), _id: activity.id } } }, flags: { [ID]: { extracted: { from: spirit.name, cost: row.cost } } } };
  }
  /** Asked once the cone is out and before the spirits die. Leaving the window extracts nothing. */
  async function extract(actor, spirits) {
    const rows = offer(spirits), have = poolOf(actor);
    if (!rows.length || have < Math.min(...rows.map((r) => r.cost))) return [];
    const keys = await foundry.applications.api.DialogV2.prompt({ classes: ["jjk5e-ui", "jjk5e-dialog"], window: { resizable: true, title: t("Uzumaki.Title") }, position: { width: 460 }, rejectClose: false,
      content: `<p>${t("Uzumaki.Hint", { n: have })}</p>${rows.map((r) => `<label class="jjk-check"><input type="checkbox" name="extract" value="${esc(r.key)}"> ${esc(r.name)} · ${esc(r.from)} · ${t(`Uzumaki.${r.kind}`)} · ${r.cost} ${t("Adv.CE")}</label>`).join("")}`,
      ok: { label: t("Uzumaki.Take"), callback: (_e, button) => [...button.form.querySelectorAll('input[name="extract"]:checked')].map((x) => x.value) } });
    const chosen = rows.filter((r) => keys?.includes(r.key)), cost = chosen.reduce((n, r) => n + r.cost, 0);
    if (!chosen.length) return [];
    if (cost > poolOf(actor)) { ui.notifications.warn(t("Uzumaki.Short", { n: cost })); return extract(actor, spirits); }
    if (await spendCE(actor, cost, t("Uzumaki.Title")) === false) return [];
    let made = [];
    try { made = await actor.createEmbeddedDocuments("Item", chosen.map(carried)); }
    finally { if (made.length !== chosen.length) await spendCE(actor, -chosen.slice(made.length).reduce((n, r) => n + r.cost, 0), t("Uzumaki.Title")); }
    await chat(actor, `<p>${t("Uzumaki.Taken", { names: esc(made.map((i) => i.name).join(", ")), n: cost })}</p>`);
    return made;
  }
  // The used ones leave the sheet with the next long rest; until then their chat cards still work.
  onHook("dnd5e.restCompleted", async (actor, result) => {
    if (!(result?.longRest || result?.type === "long") || !actor?.isOwner) return;
    const ids = [...actor.items].filter((i) => flags(i).extracted && Number(i.system?.uses?.spent) > 0).map((i) => i.id);
    if (ids.length) await actor.deleteEmbeddedDocuments("Item", ids);
  });
  return { offer, extract, carried };
}
