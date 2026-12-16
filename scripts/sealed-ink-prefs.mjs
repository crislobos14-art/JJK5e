/**
 * Sealed Ink 2.0 — client visual preferences.
 *
 * Every preference is client-scoped: one player's density or contrast never changes another's screen, and nothing here
 * writes to a world document. The values only set data attributes on <body>, which retune the --jjk-si-* tokens
 * (styles/sealed-ink-tokens.css) and switch a few presentation classes. Game rules never read them.
 */
const ID = "jjk5e";

/** Preference key → allowed values (first is the default). Booleans are listed as [true, false] or [false, true]. */
export const VISUAL_PREFS = Object.freeze({
  sheetDensity: ["normal", "compact", "spacious"],
  sheetTextSize: ["normal", "small", "large"],
  sheetContrast: ["normal", "high"],
  sheetShowCosts: [true, false],
  sheetShowBlocked: [true, false],
  sheetShowPortrait: [true, false],
  sheetShowDescriptions: [false, true],
  sheetSpellView: ["list", "cards"],
  sheetSpellSort: ["level", "name", "cost", "action", "custom"]
});

/** Older keys that are also visual and come back to their defaults with "Reset visual preferences". */
export const LEGACY_VISUAL_KEYS = ["sheetDesign", "sheetMotion",
  ...["character", "npc", "progression", "combat", "editors", "compendia", "tools"].map((k) => "sheetDesign_" + k)];

/** Body attribute for each preference that retunes tokens or presentation. */
const BODY = {
  sheetDensity: "jjkSiDensity", sheetTextSize: "jjkSiText", sheetContrast: "jjkSiContrast",
  sheetShowCosts: "jjkSiCosts", sheetShowBlocked: "jjkSiBlocked", sheetShowPortrait: "jjkSiPortrait",
  sheetShowDescriptions: "jjkSiDescriptions"
};

export function prefDefault(key) { return VISUAL_PREFS[key]?.[0]; }

/** A stored value outside its list (hand-edited or from an older build) falls back to the default. */
export function readPref(key, settings = globalThis.game?.settings) {
  let value;
  try { value = settings?.get?.(ID, key); } catch { value = undefined; }
  return VISUAL_PREFS[key]?.includes(value) ? value : prefDefault(key);
}

/** The motion profile maps onto the token switch: Off stops every module transition. */
function motionAttribute(settings) {
  let motion;
  try { motion = settings?.get?.(ID, "sheetMotion"); } catch { motion = undefined; }
  return motion === "off" ? "off" : "on";
}

/** Write the current preferences onto <body> (pure DOM; safe to call any number of times). */
export function applyVisualPrefs(body = globalThis.document?.body, settings = globalThis.game?.settings) {
  if (!body?.dataset) return null;
  const applied = {};
  for (const [key, attr] of Object.entries(BODY)) {
    const value = readPref(key, settings);
    body.dataset[attr] = String(value);
    applied[key] = value;
  }
  body.dataset.jjkSiMotion = motionAttribute(settings);
  return applied;
}

/** Defaults for every visual key, new and legacy. Favourites, layouts and any game data are left alone. */
export async function resetVisualPrefs(settings = globalThis.game?.settings) {
  const done = [];
  for (const key of [...Object.keys(VISUAL_PREFS), ...LEGACY_VISUAL_KEYS]) {
    const setting = settings?.settings?.get?.(`${ID}.${key}`);
    if (!setting || setting.scope !== "client") continue;
    await settings.set(ID, key, setting.default);
    done.push(key);
  }
  applyVisualPrefs(globalThis.document?.body, settings);
  return done;
}

const L = (key) => `JJK5E.SealedInk2.${key}`;
const CHOICE_LABELS = {
  normal: "Choice.normal", compact: "Choice.compact", spacious: "Choice.spacious", small: "Choice.small", large: "Choice.large",
  high: "Choice.high", list: "Choice.list", cards: "Choice.cards", level: "Choice.level", name: "Choice.name", cost: "Choice.cost",
  action: "Choice.action", custom: "Choice.custom"
};

export function registerVisualPrefs(settings = globalThis.game?.settings) {
  const onChange = () => {
    applyVisualPrefs();
    // Open Sealed Ink sheets redraw their own parts; nothing else needs a full render.
    globalThis.Hooks?.callAll?.("jjk5e.visualPrefsChanged");
  };
  for (const [key, values] of Object.entries(VISUAL_PREFS)) {
    const boolean = typeof values[0] === "boolean";
    settings.register(ID, key, {
      name: L(`${key}.Name`), hint: L(`${key}.Hint`), scope: "client", config: true,
      type: boolean ? Boolean : String, default: values[0],
      ...(boolean ? {} : { choices: Object.fromEntries(values.map((v) => [v, L(CHOICE_LABELS[v])])) }),
      onChange
    });
  }
  settings.registerMenu?.(ID, "resetVisualPrefs", {
    name: L("Reset.Name"), label: L("Reset.Label"), hint: L("Reset.Hint"), icon: "fa-solid fa-rotate-left",
    type: ResetVisualPrefs, restricted: false
  });
}

/** Settings menu entry: confirm, then reset. Not a window of its own. */
export class ResetVisualPrefs {
  async render() {
    const i18n = globalThis.game?.i18n;
    const ok = await globalThis.foundry?.applications?.api?.DialogV2?.confirm?.({
      window: { title: i18n?.localize(L("Reset.Name")) },
      content: `<p>${i18n?.localize(L("Reset.Confirm"))}</p>`,
      rejectClose: false
    });
    if (!ok) return this;
    const keys = await resetVisualPrefs();
    globalThis.ui?.notifications?.info?.(i18n?.format?.(L("Reset.Done"), { count: keys.length }));
    return this;
  }
  close() { return this; }
}

if (globalThis.Hooks) {
  globalThis.Hooks.once("init", () => registerVisualPrefs());
  globalThis.Hooks.once("ready", () => applyVisualPrefs());
  globalThis.Hooks.on("clientSettingChanged", (key) => { if (key === `${ID}.sheetMotion`) applyVisualPrefs(); });
}
