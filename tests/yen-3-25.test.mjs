import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

globalThis.Hooks ??= { once() {}, on() {} };
const Y = await import("../scripts/jjk-yen.mjs");

test("3.25 · cada moneda de dnd5e vale lo que su moneda o billete de yen", () => {
  assert.deepEqual(Y.YEN, { cp: 1, sp: 10, ep: 100, gp: 1000, pp: 10000 });
  assert.deepEqual(Y.yenConversion(), { cp: 1000, sp: 100, ep: 10, gp: 1, pp: 0.1 });
  assert.equal(Y.toYen({ pp: 1, gp: 2, ep: 3, sp: 4, cp: 5 }), 10000 + 2000 + 300 + 40 + 5);
});

test("3.25 · renombra las monedas de CONFIG.DND5E.currencies y conserva sus otros datos", () => {
  const currencies = { pp: { label: "DND5E.CurrencyPP", conversion: 0.1 }, gp: { label: "DND5E.CurrencyGP", conversion: 1 },
    ep: { label: "DND5E.CurrencyEP", conversion: 2 }, sp: { label: "DND5E.CurrencySP", conversion: 10 }, cp: { label: "DND5E.CurrencyCP", conversion: 100, extra: 7 } };
  Y.applyYen(currencies, { lang: "es" });
  assert.equal(currencies.gp.label, "Billete de 1.000 yenes");
  assert.equal(currencies.cp.abbreviation, "¥1");
  assert.equal(currencies.cp.extra, 7);
  assert.deepEqual(Object.fromEntries(Object.entries(currencies).map(([k, v]) => [k, v.conversion])), { pp: 0.1, gp: 1, ep: 10, sp: 100, cp: 1000 });
  for (const v of Object.values(currencies)) assert.ok(fs.existsSync(new URL(`../${v.icon.replace("modules/jjk5e/", "")}`, import.meta.url)), v.icon);
});

test("3.25 · con Currency Manager solo cambia nombres e iconos; la conversión es suya", () => {
  const currencies = { gp: { label: "x", conversion: 1 }, ep: { label: "y", conversion: 2 } };
  Object.freeze(currencies.ep);
  Y.applyYen(currencies, { lang: "en", conversion: false });
  assert.equal(currencies.gp.conversion, 1);
  assert.equal(currencies.ep.conversion, 2, "una entrada congelada se sustituye sin perder su conversión");
  assert.equal(currencies.ep.label, "100-yen coin");
});

test("3.25 · el perfil Custom de Currency Manager con yenes cumple sus reglas", () => {
  const config = Y.currencyManagerYen(true);
  assert.equal(config.profile, "custom");
  const keys = ["cp", "sp", "ep", "gp", "pp"];
  // Currency Manager 0.0.3 CurrencyEngine.validateConfiguration: every base value a positive safe integer, one enabled.
  for (const k of keys) assert.ok(Number.isSafeInteger(config.currencies[k].baseValue) && config.currencies[k].baseValue > 0, k);
  assert.ok(keys.some((k) => config.currencies[k].enabled));
  assert.deepEqual(keys.map((k) => config.currencies[k].baseValue), [1, 10, 100, 1000, 10000]);
  // Its dnd5e sync: conversion = gp base value / base value — the same rates JJK5e uses without it.
  assert.deepEqual(Object.fromEntries(keys.map((k) => [k, 1000 / config.currencies[k].baseValue])), Y.yenConversion());
});

test("3.25 · el módulo carga jjk-yen.mjs y el ajuste se puede desactivar", () => {
  const manifest = JSON.parse(fs.readFileSync(new URL("../module.json", import.meta.url)));
  assert.ok(manifest.esmodules.includes("scripts/jjk-yen.mjs"));
  const src = fs.readFileSync(new URL("../scripts/jjk-yen.mjs", import.meta.url), "utf8");
  assert.match(src, /register\(ID, "yenCurrency", \{[^]*scope: "world", config: true, type: Boolean, default: true, requiresReload: true/);
});

test("3.25 · Heart Catch: Handy y Hand Shield alcanzan hasta donde llegan las manos", () => {
  const docs = JSON.parse(fs.readFileSync(new URL("../data/jjk5e-techniques.json", import.meta.url), "utf8")).documents;
  const act = (name, id) => docs.find((d) => d.name === name).system.activities[id];
  // V.6: the hands stay within 30 ft from 3rd level (Handy); Hand Shield guards a creature within 5 ft of the hands.
  assert.deepEqual(act("Handy", "ZFV8r0xzxQdNPza1").range, { value: "30", units: "ft", override: true });
  for (const id of ["t53HbueGk1VDDjdT", "handShieldHalfAc"]) assert.equal(act("Hand Shield", id).range.value, "35");
});
