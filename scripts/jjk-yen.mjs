/**
 * JJK5e — Japanese yen instead of D&D coins (3.25).
 *
 * dnd5e keeps its five currency fields (pp, gp, ep, sp, cp); this only renames them and sets their value:
 *   cp = ¥1 coin · sp = ¥10 coin · ep = ¥100 coin · gp = ¥1,000 note · pp = ¥10,000 note.
 * Stored amounts never change. With "Currency Manager (DnD5e)" active, that module owns the conversion (its Custom
 * profile is set to these values once, on the GM's request) and JJK5e only changes names and icons.
 */
const ID = "jjk5e";
const CM = "dnd-5e-currency-manager";
const ICONS = `modules/${ID}/icons/currency`;
const tr = (en, es) => (globalThis.game?.i18n?.lang ?? "en").startsWith("es") ? es : en;

/** Yen value of one unit of each dnd5e currency field. */
export const YEN = Object.freeze({ cp: 1, sp: 10, ep: 100, gp: 1000, pp: 10000 });

/** dnd5e conversion (units per 1 gp) for each field. */
export function yenConversion() {
  return Object.fromEntries(Object.entries(YEN).map(([k, v]) => [k, YEN.gp / v]));
}

export function yenLabels(lang = "en") {
  const es = String(lang).startsWith("es");
  return {
    cp: { label: es ? "Moneda de 1 yen" : "1-yen coin", abbreviation: "¥1", icon: `${ICONS}/yen-1.svg` },
    sp: { label: es ? "Moneda de 10 yenes" : "10-yen coin", abbreviation: "¥10", icon: `${ICONS}/yen-10.svg` },
    ep: { label: es ? "Moneda de 100 yenes" : "100-yen coin", abbreviation: "¥100", icon: `${ICONS}/yen-100.svg` },
    gp: { label: es ? "Billete de 1.000 yenes" : "1,000-yen note", abbreviation: "¥1k", icon: `${ICONS}/yen-1000.svg` },
    pp: { label: es ? "Billete de 10.000 yenes" : "10,000-yen note", abbreviation: "¥10k", icon: `${ICONS}/yen-10000.svg` }
  };
}

/** Currency Manager configuration for the yen (its Custom profile, all five denominations on). */
export function currencyManagerYen(normalize = true) {
  return { profile: "custom", automaticNormalization: normalize !== false,
    currencies: Object.fromEntries(Object.entries(YEN).map(([k, v]) => [k, { enabled: true, baseValue: v }])) };
}

/** Total in yen of a dnd5e currency object ({ pp, gp, ep, sp, cp }). */
export function toYen(currency = {}) {
  return Object.entries(YEN).reduce((sum, [k, v]) => sum + (Number(currency?.[k]) || 0) * v, 0);
}

/** Renames (and, without Currency Manager, revalues) CONFIG.DND5E.currencies in place. */
export function applyYen(currencies, { lang = "en", conversion = true } = {}) {
  if (!currencies) return false;
  const labels = yenLabels(lang), rates = yenConversion();
  for (const key of Object.keys(YEN)) {
    const entry = currencies[key];
    if (!entry) continue;
    const patch = { ...labels[key], ...(conversion ? { conversion: rates[key] } : {}) };
    try { Object.assign(entry, patch); }
    catch { currencies[key] = { ...entry, ...patch }; } // a frozen entry is replaced, like Currency Manager does
  }
  return true;
}

const cmActive = () => !!game.modules?.get?.(CM)?.active;
const enabled = () => { try { return game.settings.get(ID, "yenCurrency") !== false; } catch { return false; } };

Hooks.once("init", () => {
  if (game.system?.id !== "dnd5e") return;
  game.settings.register(ID, "yenCurrency", {
    name: tr("Japanese yen instead of D&D coins", "Yenes japoneses en lugar de monedas de D&D"),
    hint: tr("Coins become ¥1, ¥10 and ¥100 coins and ¥1,000 and ¥10,000 notes. Stored amounts do not change. With Currency Manager (DnD5e), JJK5e sets its Custom profile to the yen values. Reload after changing it.",
      "Las monedas pasan a ser monedas de ¥1, ¥10 y ¥100 y billetes de ¥1.000 y ¥10.000. Las cantidades guardadas no cambian. Con Currency Manager (DnD5e), JJK5e pone su perfil Custom con los valores del yen. Recarga después de cambiarlo."),
    scope: "world", config: true, type: Boolean, default: true, requiresReload: true
  });
});

Hooks.once("setup", () => {
  if (game.system?.id !== "dnd5e" || !enabled()) return;
  applyYen(CONFIG.DND5E?.currencies, { lang: game.i18n.lang, conversion: !cmActive() });
});

Hooks.once("ready", async () => {
  if (game.system?.id !== "dnd5e" || !enabled() || !cmActive() || !game.user?.isGM) return;
  // Only the first active GM writes the world setting.
  const gm = game.users?.filter?.((u) => u.isGM && u.active).sort((a, b) => a.id.localeCompare(b.id))[0];
  if (gm && gm.id !== game.user.id) return;
  let current = null;
  try { current = game.settings.get(CM, "configuration"); } catch { return; }
  const want = currencyManagerYen(current?.automaticNormalization);
  const same = Object.entries(want.currencies).every(([k, v]) => current?.currencies?.[k]?.enabled === true && Number(current?.currencies?.[k]?.baseValue) === v);
  if (same) return;
  try {
    await game.settings.set(CM, "configuration", want);
    ui.notifications?.info(tr("Currency Manager now uses the yen (¥1 to ¥10,000).", "Currency Manager ya usa el yen (¥1 a ¥10.000)."));
  } catch (err) { console.warn(`${ID} | yen in Currency Manager`, err); }
});

Hooks.once("ready", () => {
  const api = game.modules?.get?.(ID)?.api;
  if (api) api.yen = { YEN, toYen, yenLabels, currencyManagerYen };
});
