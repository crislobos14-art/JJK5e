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
// chooseTechnique, configureMaximumOutput, openInsectStorage and levelUp need compendium data, an Insect Storage
// summon or dnd5e's AdvancementManager, which this page does not have: they stop at their own guard, by design.
export const APPS = ["openPanel", "chooseCEAbility", "configureCreativity", "openSummons",
  "openVowManager", "openBreakthroughs", "recordManualBreakthroughs", "openGMStart", "openGMDashboard",
  "showIntegrationDiagnostics", "pointBuy", "openVows", "openCareer", "openTransfigReserve", "openSpiritReserve",
  "openDomainHUD", "openBarriers", "openReversals", "openGMGrant", "createCharacterWizard", "openOptionalRules"];
// 3.41: windows that only a menu or a setting opens, and everything the emulator saw (tools/emulator/surfaces.mjs).
APPS.push("toggleMenu", "techniqueBuilder", "generateMission", "fallDamage", "createVow", "customizeShikigami", "setup.openSetup", "setup.openHealth", "inspector.openInspector", "actorInspector.openActorInspector", "monitor.openMonitor", "monitor.openUpgrades");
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

function inspect() {
  const all = [];
  for (const target of window.QA.targets ?? [window.QA.target]) all.push(...inspectOne(target));
  return all;
  function inspectOne(target) {
  const out = [];
  if (!target) return [{ kind: "no-target" }];
  // Module dialogs and windows: everything inside belongs to the module.
  const moduleWindow = (target.matches('[class*="jjk5e-"]') && !target.matches(".sheet")) || target.matches(".chat-sidebar, .journal-sheet");
  const win = target.getBoundingClientRect();
  // Visible: laid out, not hidden, and its centre not scrolled out of a clipping ancestor.
  const clipped = (n, r) => { const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
    for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e); if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const b = e.getBoundingClientRect(); if (x < b.left || x > b.right || y < b.top || y > b.bottom) return true; }
    return false; };
  const visible = (n) => { const r = n.getBoundingClientRect(); const cs = getComputedStyle(n);
    // Visually hidden helpers (1 px, clipped) are for screen readers only.
    if (r.width <= 1 || r.height <= 1 || (cs.clipPath !== "none" && cs.position === "absolute")) return false;
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !n.closest("[hidden]")
      && !n.closest("details:not([open]) > :not(summary)") && !clipped(n, r); };
  // Module markup only: a JJK class on the node or an ancestor below the window root (which Sealed Ink also marks).
  const ours = (n) => { if (moduleWindow && !n.closest(".window-header")) return true; for (let e = n; e && e !== target; e = e.parentElement) if (/(^|\s)jjk/.test(e.className?.baseVal ?? e.className ?? "")) return true; return false; };
  const name = (n) => (n.getAttribute("aria-label") || n.getAttribute("title") || n.textContent || "").trim().replace(/\s+/g, " ");
  const where = (n) => { const parts = []; for (let e = n; e && e !== target && parts.length < 4; e = e.parentElement)
    parts.unshift(e.tagName.toLowerCase() + (e.classList.length ? "." + [...e.classList].slice(0, 2).join(".") : "")); return parts.join(" > "); };
  const nodes = [...target.querySelectorAll("*")].filter((n) => ours(n) && visible(n));
  // Clipped horizontally: wider content than box without a scroll/ellipsis decision.
  for (const n of nodes) {
    const cs = getComputedStyle(n);
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0 && !["auto", "scroll"].includes(cs.overflowX) && cs.textOverflow !== "ellipsis" && !["inline"].includes(cs.display)
      && !["svg", "path", "img", "i"].includes(n.tagName.toLowerCase()))
      out.push({ kind: "overflow", where: where(n), by: n.scrollWidth - n.clientWidth });
    const r = n.getBoundingClientRect();
    if (r.right > win.right + 1 || r.left < win.left - 1) out.push({ kind: "outside-window", where: where(n), px: Math.round(Math.max(r.right - win.right, win.left - r.left)) });
  }
  const buttons = nodes.filter((n) => n.matches("button, [role=button], a.button, select, input:not([type=hidden])"));
  for (const b of buttons) {
    const r = b.getBoundingClientRect();
    if (b.matches("button,[role=button]")) {
      if (!name(b)) out.push({ kind: "unnamed-button", where: where(b) });
      if (b.scrollWidth > b.clientWidth + 1 && getComputedStyle(b).textOverflow !== "ellipsis") out.push({ kind: "button-text-clipped", where: where(b), text: name(b).slice(0, 40) });
      // Window header controls take Foundry core's size; core styles are not loaded here.
      if ((r.height < 23.5 || r.width < 23.5) && !b.matches(".window-header .header-control")) out.push({ kind: "small-target", where: where(b), size: `${Math.round(r.width)}x${Math.round(r.height)}` });
      // Content centring: the union of the child boxes against the button box.
      const range = document.createRange(); range.selectNodeContents(b); const c = range.getBoundingClientRect();
      const cs = getComputedStyle(b);
      const pseudo = ["::before", "::after"].some((p) => !["none", "normal"].includes(getComputedStyle(b, p).content));
      const flex = cs.display.includes("flex") || cs.display.includes("grid");
      const centred = flex ? ["center", "safe center"].includes(cs.justifyContent) : cs.textAlign === "center";
      if (c.width && centred && !pseudo) {
        const dx = Math.abs((c.left + c.right) / 2 - (r.left + r.right) / 2), dy = Math.abs((c.top + c.bottom) / 2 - (r.top + r.bottom) / 2);
        if ((dx > 3 && c.width < r.width - 8) || dy > 3) out.push({ kind: "off-centre", where: where(b), text: name(b).slice(0, 30), dx: Math.round(dx), dy: Math.round(dy) });
      }
    }
  }
  // A word split across two lines inside a button or a figure: readable to a machine, not to a person.
  for (const b of nodes.filter((n) => n.matches("button, strong, small, dt, .jjk-workspace-energy span"))) {
    const walk = document.createTreeWalker(b, 4 /* text nodes */);
    for (let text = walk.nextNode(); text; text = walk.nextNode()) for (const m of text.data.matchAll(/[\p{L}]{4,}/gu)) {
      const range = document.createRange(); range.setStart(text, m.index); range.setEnd(text, m.index + m[0].length);
      const tops = new Set([...range.getClientRects()].filter((r) => r.width > 1).map((r) => Math.round(r.top)));
      if (tops.size > 1) out.push({ kind: "broken-word", where: where(b), text: m[0] });
    }
  }
  // Overlap between interactive controls.
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
    const a = buttons[i].getBoundingClientRect(), b = buttons[j].getBoundingClientRect();
    const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (w > 2 && h > 2 && !buttons[i].contains(buttons[j]) && !buttons[j].contains(buttons[i])) out.push({ kind: "overlap", a: where(buttons[i]), b: where(buttons[j]), area: Math.round(w * h) });
  }
  // Same control twice in one row or toolbar.
  const groups = new Map();
  for (const b of buttons.filter((n) => n.matches("button,[role=button]"))) {
    const scope = b.closest("li, tr, .jjk-technique-shortcut, .jjk-workspace-entry, [class*='-row'], [class*='-entry'], [class*='-card'], [role=toolbar], .jjk-spell-filters, header, nav, section") ?? target;
    const key = name(b) + "|" + (b.dataset.action ?? "");
    const k = groups.get(scope) ?? new Map(); groups.set(scope, k);
    if (k.has(key)) out.push({ kind: "duplicate-button", where: where(b), text: name(b).slice(0, 30) }); else k.set(key, b);
  }
  // Icons: in a group of buttons where most carry an icon, the ones without one stand out.
  const hasIcon = (b) => !!b.querySelector("i[class*='fa-'], svg, img") || ["::before", "::after"].some((p) => /url|"\\f|"[\uf000-\uf8ff]/.test(getComputedStyle(b, p).content));
  const parents = new Map();
  for (const b of buttons.filter((n) => n.matches("button,[role=button]") && name(n))) {
    const k = b.parentElement; const list = parents.get(k) ?? []; list.push(b); parents.set(k, list);
  }
  for (const [, group] of parents) {
    if (group.length < 3) continue;
    const withIcon = group.filter(hasIcon);
    if (withIcon.length >= Math.ceil(group.length / 2) && withIcon.length < group.length)
      for (const b of group.filter((n) => !hasIcon(n))) out.push({ kind: "missing-icon", where: where(b), text: name(b).slice(0, 30) });
  }
  for (const t of target.querySelectorAll("table")) if (visible(t)) {
    const r = t.getBoundingClientRect(), p = t.parentElement.getBoundingClientRect();
    if (r.width > p.width + 1 && !["auto", "scroll"].includes(getComputedStyle(t.parentElement).overflowX)) out.push({ kind: "table-too-wide", where: where(t), by: Math.round(r.width - p.width) });
    if (!t.querySelector("th")) out.push({ kind: "table-no-header", where: where(t) });
  }
  return out;
  }
}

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
