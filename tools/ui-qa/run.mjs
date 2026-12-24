#!/usr/bin/env node
/**
 * UI quality pass in real Chrome (Playwright): overflow, overlap, clipped or off-centre buttons, small targets,
 * unnamed icon buttons, duplicated buttons, table fit, and an error-free click on every visible button.
 *
 *   node tools/ui-qa/build.mjs && node tools/ui-qa/run.mjs [--shots] [--only=character]
 *
 * Needs Playwright and Chrome (PLAYWRIGHT, CHROME env vars override the defaults). Not Foundry: see entry.mjs.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { APPS, inspect } from "./inspect.mjs";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? "/opt/npm-tools/node_modules/playwright");
const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "../..");
const args = process.argv.slice(2);
const shots = args.includes("--shots");
const pick = args.find((a) => a.startsWith("--case="))?.slice(7);
const only = args.find((a) => a.startsWith("--only="))?.slice(7)?.split(",");
const port = 8765 + Math.floor(Math.random() * 200);
// Foundry serves the module at /modules/jjk5e/; its stylesheets use paths relative to that root.
const served = mkdtempSync(path.join(os.tmpdir(), "jjk-uiqa-"));
mkdirSync(path.join(served, "modules"));
symlinkSync(root, path.join(served, "modules", "jjk5e"));
// Foundry ships Font Awesome; the free build stands in for it when present.
try { symlinkSync(process.env.FONTAWESOME ?? "/opt/npm-tools/node_modules/@fortawesome/fontawesome-free", path.join(served, "fa")); } catch {}
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: served, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 700));

export const CASES = [];
for (const s of ["character", "npc"]) for (const tab of ["spells", "features", "inventory", "details"]) for (const w of [420, 560, 800, 1180])
  CASES.push({ s, tab, w, h: 860 });
for (const ws of ["combat", "technique", "progression", "body", "inventory", "vows", "summon", "domain", "effects"]) for (const w of [560, 1120])
  CASES.push({ s: "sc", tab: "jjk", ws, w, h: 860 });
for (const ws of ["combat", "traits", "effects", "summon", "body", "inventory", "domain"]) for (const w of [560, 850])
  CASES.push({ s: "sn", tab: "jjk", ws, w, h: 760 });
for (const w of [320, 420, 560]) CASES.push({ s: "dialogs", tab: "dialogs", w, h: 900, surfaces: true });
for (const w of [280, 300, 420]) CASES.push({ s: "cards", tab: "cards", w, h: 900, surfaces: true });
for (const app of APPS) CASES.push({ s: "app", app, w: 1280, h: 900 });
for (const tab of ["body", "gm", "combat", "domain"]) CASES.push({ s: "app", app: "openPanel", args: tab, w: 1280, h: 900 });
for (const w of [300, 420]) CASES.push({ s: "chat", tab: "chat", w, h: 900 });
for (const w of [380, 640]) CASES.push({ s: "journal", tab: "journal", w, h: 900 });
// English strings have other lengths: the narrow sheet, the workspace and the main panel again in English.
for (const c of [{ s: "character", tab: "spells", w: 420 }, { s: "sc", tab: "jjk", ws: "technique", w: 560 }, { s: "sn", tab: "jjk", ws: "combat", w: 560 }, { s: "app", app: "openPanel", w: 1280 }, { s: "app", app: "openGMDashboard", w: 1280 }])
  CASES.push({ ...c, h: 860, lang: "en" });
for (const prefs of ["jjkSiDensity=compact", "jjkSiText=large", "jjkSiContrast=high", "jjkSiDensity=spacious&pref.jjkSiText=large"])
  CASES.push({ s: "character", tab: "spells", w: 560, h: 860, prefs });

// 3.39: the sheet and the panel at every width of the plan and at 100, 125 and 150 % of interface scale, folds open.
for (const ws of ["combat", "technique"]) for (const w of [360, 480, 600, 768, 1024, 1280, 1920]) for (const zoom of [1, 1.25, 1.5])
  CASES.push({ s: "sc", tab: "jjk", ws, w, h: 900, zoom, open: true });
for (const w of [360, 480, 600, 768, 1024, 1280, 1920]) for (const zoom of [1, 1.25, 1.5]) CASES.push({ s: "app", app: "openPanel", args: "combat", w, h: 900, zoom, open: true });

async function clickAll(page) {
  return page.evaluate(async () => {
    const before = window.QA.errors.length;
    const sig = (b) => (b.dataset.action ?? "") + "|" + (b.getAttribute("aria-label") ?? b.textContent).trim().slice(0, 40) + "|" + (b.closest("[class]")?.className ?? "");
    const tried = new Set();
    let clicked = 0;
    // Re-query after each click: a click may re-render the window. Footer and close buttons go last.
    for (let guard = 0; guard < 80; guard++) {
      const roots = [...new Set([...(window.QA.targets ?? []), ...(globalThis.QA_WINDOWS ?? []).map((w) => w.element)])].filter((e) => e?.isConnected);
      const next = roots.flatMap((t) => [...t.querySelectorAll("button:not([disabled])")])
        .filter((b) => !b.closest(".window-header") && b.getBoundingClientRect().width > 0 && !tried.has(sig(b)))
        .sort((a, b) => Number(!!a.closest(".form-footer, footer")) - Number(!!b.closest(".form-footer, footer")))[0];
      if (!next) break;
      tried.add(sig(next));
      try { next.click(); clicked++; } catch (e) { window.QA.errors.push("click: " + e.message); }
      await new Promise((r) => setTimeout(r, 15));
    }
    await new Promise((r) => setTimeout(r, 150));
    for (const e of globalThis.QA_ERRORS ?? []) if (!window.QA.errors.includes(e)) window.QA.errors.push(e);
    return { clicked, errors: window.QA.errors.slice(before) };
  });
}

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const report = [], shotOf = new Set();
const outDir = path.join(here, "out", "shots");
mkdirSync(outDir, { recursive: true });
try {
  for (const c of CASES.filter((c) => !c.surfaces || existsSync(path.join(here, "out", "surfaces.json"))).filter((c) => (!only || only.includes(c.s)) && (!pick || (pick === "sizes" ? c.open : !c.open)))) {
    const page = await browser.newPage({ viewport: { width: Math.round((c.open && c.app ? c.w : Math.max(c.w + 40, 640)) * (c.app ? 1 : c.zoom ?? 1)), height: Math.round((c.h + 60) * (c.app ? 1 : c.zoom ?? 1)) } });
    const q = new globalThis.URLSearchParams({ s: c.s, tab: c.tab, w: c.w, h: c.h, ...(c.ws ? { ws: c.ws } : {}), ...(c.app ? { app: c.app } : {}), ...(c.args ? { args: c.args } : {}), ...(c.lang ? { lang: c.lang } : {}), ...(c.zoom ? { zoom: c.zoom } : {}), ...(c.open ? { open: 1 } : {}), ...(/^(setup|monitor|inspector)\./.test(c.app ?? "") ? { noactor: 1 } : {}) });
    const url = `http://127.0.0.1:${port}/modules/jjk5e/tools/ui-qa/page.html?${q}${c.prefs ? "&pref." + c.prefs : ""}`;
    await page.goto(url);
    await page.waitForFunction(() => window.QA?.ready === true, null, { timeout: 30000 });
    if (c.open) await page.evaluate(async () => { for (const d of document.querySelectorAll(".jjk-live-fold, .jjk-combat-row:nth-child(-n+3) .jjk-live-preview")) d.open = true; await new Promise((r) => setTimeout(r, 60)); });
    const findings = await page.evaluate(inspect);
    const errors = await page.evaluate(() => window.QA.errors.slice());
    const label = (c.open ? `z${c.zoom}-w${c.w}-` : "") + (["chat", "journal", "cards", "dialogs"].includes(c.s) ? `${c.s}-${c.w}` : c.app ? `app-${c.app}${c.args ? "-" + c.args : ""}` : `${c.s}-${c.tab}${c.ws ? "-" + c.ws : ""}-${c.w}${c.prefs ? "-" + c.prefs.replace(/[^a-z0-9]+/gi, "_") : ""}`);
    if (shots) await (["journal", "cards", "dialogs"].includes(c.s) ? page.screenshot({ path: path.join(outDir, label + ".png"), fullPage: true }) : c.s === "chat" ? page.locator(".chat-sidebar").screenshot({ path: path.join(outDir, label + ".png") }) : c.app ? page.screenshot({ path: path.join(outDir, label + ".png"), fullPage: true }) : page.locator(".application").first().screenshot({ path: path.join(outDir, label + ".png") }));
    const clicks = await clickAll(page);
    // 3.41: the windows and dialogs those buttons opened, checked like the first one.
    await page.evaluate((first) => { const known = new Set(first ? [first] : []); window.QA.targets = [...new Set((globalThis.QA_WINDOWS ?? []).map((w) => w.element))].filter((e) => e?.isConnected && !known.has(e)); for (const e of window.QA.targets) e.style.position = "relative"; }, null);
    const opened = await page.evaluate(() => window.QA.targets.map((e) => e.querySelector(".window-title")?.textContent ?? "?"));
    if (opened.length) for (const f of await page.evaluate(inspect)) if (f.kind !== "no-target") findings.push({ ...f, opened: true });
    if (shots && c.app && opened.length > 1) for (const [i, name] of opened.entries()) { const file = "dlg-" + name.replace(/[^\p{L}\d]+/gu, "_").slice(0, 50) + ".png"; if (!shotOf.has(file)) { shotOf.add(file); await page.evaluate((n) => { window.QA.targets[n].dataset.qaShot = "1"; }, i); await page.locator("[data-qa-shot]").screenshot({ path: path.join(outDir, file), timeout: 5000 }).catch(() => {}); await page.evaluate(() => document.querySelector("[data-qa-shot]")?.removeAttribute("data-qa-shot")); } }
    report.push({ case: label + (c.lang ? "-" + c.lang : ""), findings, errors, clicks, opened });
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
writeFileSync(path.join(here, "out", "report.json"), JSON.stringify(report, null, 1));
const tally = {};
for (const r of report) for (const f of r.findings) tally[f.kind] = (tally[f.kind] ?? 0) + 1;
const errs = report.reduce((n, r) => n + r.errors.length + r.clicks.errors.length, 0);
console.log(JSON.stringify({ cases: report.length, findings: tally, errors: errs }, null, 1));
process.exitCode = Object.keys(tally).length || errs ? 1 : 0;
