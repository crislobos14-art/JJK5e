/**
 * Sealed Ink 2.0 — compact JJK status for the actor sheet.
 *
 * Presentation only. Every value is read from the module API or from the actor's own documents; nothing is computed
 * here that a rules engine also computes, and nothing is written. A chip appears only when it says something the native
 * sheet does not (native HP, AC, class and level stay where dnd5e shows them; the CE meter is already in the sidebar).
 */
const ID = "jjk5e";
const L = (key, data) => {
  const i18n = globalThis.game?.i18n;
  const full = `JJK5E.SealedInk2.Status.${key}`;
  return data ? i18n?.format?.(full, data) ?? full : i18n?.localize?.(full) ?? full;
};

const activeEffects = (actor) => Array.from(actor?.effects ?? []).filter((e) => !e.disabled && !e.isSuppressed &&
  e.duration?.expired !== true && (e.duration?.remaining == null || e.duration.remaining > 0));

/** The Reverse Cursed Technique healing pool, when the actor has it. */
function rctPool(actor) {
  const item = Array.from(actor?.items ?? []).find((i) =>
    /Reverse Cursed Technique \(Healing Pool\)/i.test(i.flags?.[ID]?.originalName ?? i.name));
  const uses = item?.system?.uses;
  const max = Number(uses?.max);
  if (!item || !(max > 0)) return null;
  const left = Math.max(0, max - (Number(uses.spent) || 0));
  return { left, max };
}

/**
 * Chips for the summary, in reading order. Each: { key, icon, label, value, detail, tone }.
 * `icon` is a Font Awesome class; `tone` is one of neutral, ce, rct, danger, domain, grade, warning (colour plus icon
 * plus text, never colour alone).
 */
export function statusChips(actor, api = globalThis.game?.modules?.get?.(ID)?.api) {
  if (!actor) return [];
  const chips = [];
  const flags = actor.flags?.[ID] ?? {};
  if (actor.type === "character" && typeof api?.careerSummary === "function") {
    const career = api.careerSummary(actor);
    chips.push({ key: "grade", icon: "fa-solid fa-award", tone: "grade", label: L("Grade"),
      value: career.label + (career.semi ? ` · ${L("Semi")}` : ""), detail: L("GradeDetail") });
  }
  if (flags.technique) chips.push({ key: "technique", icon: "fa-solid fa-hand-sparkles", tone: "ce", label: L("Technique"),
    value: String(flags.technique), detail: L("TechniqueDetail") });
  const meter = api?.ceMeterState?.(actor);
  if (meter?.pending) chips.push({ key: "pending", icon: "fa-solid fa-hourglass-half", tone: "warning", label: L("Pending"),
    value: L("PendingValue"), detail: L("PendingDetail") });
  else if (meter?.reserved > 0) chips.push({ key: "reserved", icon: "fa-solid fa-lock", tone: "ce", label: L("Reserved"),
    value: `${meter.reserved} / ${meter.value}`, detail: L("ReservedDetail") });
  const rct = rctPool(actor);
  if (rct) chips.push({ key: "rct", icon: "fa-solid fa-heart-pulse", tone: "rct", label: L("RCT"),
    value: `${rct.left} / ${rct.max}`, detail: L("RCTDetail") });
  const output = Number(flags.reducedOutput) || 0;
  if (output > 0) chips.push({ key: "output", icon: "fa-solid fa-gauge-simple-low", tone: "warning", label: L("Output"),
    value: L("OutputValue", { level: output }), detail: api?.outputStatus?.(actor) || L("OutputDetail") });
  const effects = activeEffects(actor);
  const kind = (k) => effects.filter((e) => e.flags?.[ID]?.kind === k || e.flags?.[ID]?.[k]);
  const zone = kind("zone").reduce((n, e) => Math.max(n, Number(e.flags?.[ID]?.zone) || 1), 0);
  if (zone > 0) chips.push({ key: "zone", icon: "fa-solid fa-bolt", tone: "ce", label: L("Zone"),
    value: `×${zone}`, detail: L("ZoneDetail") });
  if (kind("burnout").length) chips.push({ key: "burnout", icon: "fa-solid fa-fire-flame-curved", tone: "danger",
    label: L("Burnout"), value: L("BurnoutValue"), detail: L("BurnoutDetail") });
  if (effects.some((e) => e.flags?.[ID]?.kind === "domain" || e.flags?.[ID]?.domainOpen))
    chips.push({ key: "domain", icon: "fa-solid fa-dharmachakra", tone: "domain", label: L("Domain"),
      value: L("DomainValue"), detail: L("DomainDetail") });
  return chips;
}

/** Build the strip. One list, no buttons: it is a read-out, the controls stay in the sheet and the JJK panel. */
export function renderStatusStrip(actor, api, doc = globalThis.document) {
  const chips = statusChips(actor, api);
  if (!chips.length || !doc) return null;
  const list = doc.createElement("ul");
  list.className = "jjk-si-status";
  list.setAttribute("aria-label", L("Label"));
  for (const chip of chips) {
    const li = doc.createElement("li");
    li.className = "jjk-si-chip";
    li.dataset.key = chip.key;
    li.dataset.tone = chip.tone;
    const text = `${chip.label}: ${chip.value}. ${chip.detail}`;
    li.dataset.tooltip = text;
    li.setAttribute("aria-label", text);
    const icon = doc.createElement("i");
    icon.className = chip.icon;
    icon.setAttribute("aria-hidden", "true");
    const label = doc.createElement("span");
    label.className = "jjk-si-chip-label";
    label.textContent = chip.label;
    const value = doc.createElement("strong");
    value.textContent = chip.value;
    li.append(icon, label, value);
    list.append(li);
  }
  return list;
}
