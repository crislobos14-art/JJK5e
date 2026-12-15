/**
 * Sheet Tailor: Character Sheet Editor (formerly Freeform Sheets, module id "freeform-sheets").
 *
 * The Freeform Sheet draws its pages from a system adapter. JJK registers an adapter that extends Sheet Tailor's own
 * D&D 5e adapter, so every dnd5e page, roll and item list stays as it is, and adds:
 * - "Jujutsu Kaisen" rolls (open the JJK panel, spend or regain 1 CE, short-rest CE, Maximum Output, binding vows,
 *   summons), usable on any roll button of a layout;
 * - the Cursed Energy paths in the Data path suggestions (the actor resource JJK mirrors the CE pool into).
 * Technique items keep using dnd5e's item.use(), so CE payment, scaling and the JJK hooks run as on the native sheet.
 * If Sheet Tailor's file layout changes and its D&D 5e adapter can't be loaded, JJK registers nothing and the Freeform
 * Sheet keeps working with its own adapter.
 */
const ID = "jjk5e";
const SHEET_TAILOR = "freeform-sheets";
const DND5E_ADAPTER = `../../${SHEET_TAILOR}/scripts/foundry/dnd5e-adapter.mjs`;

const tr = (key, fallback) => {
  const k = `JJK5E.SheetTailor.${key}`;
  const text = globalThis.game?.i18n?.localize?.(k);
  return text && text !== k ? text : fallback;
};

/** The JJK roll keys this adapter adds (pure; exported for tests). */
export const JJK_ACTIONS = Object.freeze(["panel", "ce-spend", "ce-regain", "ce-rest", "max-output", "vows", "summons"]);

/** The Cursed Energy data paths for an actor (pure): the actor resource JJK mirrors the pool into. */
export function cePaths(slot, label = "Cursed Energy") {
  if (!slot) return [];
  return [
    { path: `system.resources.${slot}.value`, label },
    { path: `system.resources.${slot}.max`, label: `${label} (max)` }
  ];
}

/** Is this application the Freeform Sheet? (JJK keeps its native-sheet strips out of it.) */
export function isFreeformSheet(app) {
  const cls = globalThis.game?.modules?.get?.(SHEET_TAILOR)?.api?.sheetClass;
  if (typeof cls==="function" && cls.prototype && app instanceof cls) return true;
  const el = typeof HTMLElement !== "undefined" && app?.element instanceof HTMLElement ? app.element : app?.element?.[0];
  return !!el?.classList?.contains?.("ffs-sheet");
}

/** Builds the JJK adapter on top of Sheet Tailor's D&D 5e adapter class. */
export function makeAdapter(Base) {
  return class JJKSheetTailorAdapter extends Base {
    id = "jjk5e-dnd5e";

    get label() {
      return `${super.label} + Jujutsu Kaisen`;
    }

    #api() {
      return globalThis.game?.modules?.get?.(ID)?.api ?? null;
    }

    #pool(actor) {
      try { return this.#api()?.findPool?.(actor) ?? null; } catch { return null; }
    }

    actorPaths(actor) {
      let slot = null;
      try { slot = game.settings.get(ID, "ceResource"); } catch { slot = null; }
      const jjk = actor?.type === "character" && slot && slot !== "none" && this.#pool(actor) ? cePaths(slot, tr("CE", "Cursed Energy")) : [];
      const base = super.actorPaths(actor);
      const known = new Set(jjk.map((p) => p.path));
      return [...jjk, ...base.filter((p) => !known.has(p.path))];
    }

    actionGroups(actor) {
      const groups = super.actionGroups(actor);
      if (!this.#pool(actor)) return groups;
      const entries = JJK_ACTIONS.map((k) => this.describeAction(actor, `jjk:${k}`)).filter(Boolean)
        .map((info, i) => ({ key: `jjk:${JJK_ACTIONS[i]}`, label: info.label, detail: info.badge }));
      return [{ id: "jjk5e", label: "Jujutsu Kaisen", entries }, ...groups];
    }

    describeAction(actor, key) {
      const [kind, ref] = String(key ?? "").split(":");
      if (kind !== "jjk") return super.describeAction(actor, key);
      const api = this.#api();
      const pool = this.#pool(actor);
      const ce = pool ? `${api?.poolValue?.(pool) ?? "?"}/${api?.poolMax?.(pool) ?? "?"}` : "";
      const labels = {
        panel: [tr("Panel", "JJK panel"), ce],
        "ce-spend": [tr("Spend", "Spend 1 CE"), ce],
        "ce-regain": [tr("Regain", "Regain 1 CE"), ce],
        "ce-rest": [tr("Rest", "Short rest: recover CE"), ""],
        "max-output": [tr("MaxOutput", "Maximum Output"), ""],
        vows: [tr("Vows", "Binding vows"), ""],
        summons: [tr("Summons", "Summons"), ""]
      };
      const entry = labels[ref];
      return entry ? { label: entry[0], badge: entry[1], available: !!pool } : null;
    }

    async runAction(actor, key, event) {
      const [kind, ref] = String(key ?? "").split(":");
      if (kind !== "jjk") return super.runAction(actor, key, event);
      const api = this.#api();
      if (!api || !actor) return null;
      switch (ref) {
        case "panel": return api.openPanel?.(actor) ?? null;
        case "ce-spend": return api.spendCE?.(actor, 1, tr("CE", "Cursed Energy")) ?? null;
        case "ce-regain": return api.regainCE?.(actor, 1) ?? null;
        case "ce-rest": return api.shortRestCE?.(actor) ?? null;
        case "max-output": return api.maximumOutput?.(actor) ?? null;
        case "vows": return api.openVows?.(actor) ?? null;
        case "summons": return api.openSummons?.(actor) ?? null;
        default: return null;
      }
    }
  };
}

if (globalThis.Hooks) {
  Hooks.once("freeformSheets.init", (api) => {
    if (globalThis.game?.system?.id !== "dnd5e" || typeof api?.registerAdapter !== "function") return;
    import(DND5E_ADAPTER)
      .then((mod) => {
        if (typeof mod?.Dnd5eAdapter !== "function") throw new Error("Dnd5eAdapter not exported");
        api.registerAdapter(new (makeAdapter(mod.Dnd5eAdapter))());
      })
      .catch((err) => console.warn(`${ID} | Sheet Tailor: the D&D 5e adapter could not be extended, JJK rolls are not added`, err));
  });
}
