#!/usr/bin/env node
/**
 * Every module window resized while it is open (3.52.1): wide, narrow, low and back, in one page, as a person drags its corner.
 * run.mjs draws each window at one size; this one looks for what only breaks on the way: content that can no longer be reached, a table
 * that keeps the shape of the size before, a footer pushed out, errors in a resize observer.
 *   PLAYWRIGHT=… FONTAWESOME=… node tools/ui-qa/resize.mjs [--only=openPanel,…] [--view=stacked] [--system=path/to/dnd5e.css] [--shots]
 * --view forces one of the five table views (auto, comfortable, compact, stacked, scroll).
 * --system adds the stylesheet of dnd5e. Foundry's core styles are a stand-in (flex buttons, hidden overflow): this is not Foundry.
 */
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { APPS, inspect } from "./inspect.mjs";
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT ?? "/opt/npm-tools/node_modules/playwright");
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, "../.."), args = process.argv.slice(2), arg = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const only = arg("only")?.split(","), system = arg("system"), view = arg("view"), port = 9100 + Math.floor(Math.random() * 300), served = mkdtempSync(path.join(os.tmpdir(), "jjk-resize-"));
mkdirSync(path.join(served, "modules")); symlinkSync(root, path.join(served, "modules", "jjk5e"));
try { symlinkSync(process.env.FONTAWESOME ?? "/opt/npm-tools/node_modules/@fortawesome/fontawesome-free", path.join(served, "fa")); } catch { /* no icons */ }
if (system) copyFileSync(system, path.join(served, "system.css"));
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: served, stdio: "ignore" });
await new Promise((r) => setTimeout(r, 700));
/** Foundry's defaults that a window of the module has to live with. */
const CORE = `.window-content { display: flex; flex-direction: column; overflow: hidden; min-height: 0; } button { display: flex; align-items: center; justify-content: center; gap: 4px; min-height: 28px; } .application { max-height: 100vh; } .dialog-form { display: flex; flex-direction: column; min-height: 0; } table { width: 100%; border-collapse: collapse; }`;
const STEPS = [[1500, 900], [900, 700], [640, 600], [480, 420], [360, 640], [300, 300], [760, 260], [1100, 800], [340, 800], null];
const TARGETS = [...APPS.map((app) => ({ app })), ...["body", "gm", "combat", "domain"].map((a) => ({ app: "openPanel", args: a })), { s: "dialogs" }, { s: "journal" }, { s: "sc", tab: "jjk", ws: "combat" }, { s: "sc", tab: "spells" }, { s: "sc", tab: "features" }, { s: "sn", tab: "jjk", ws: "combat" }, { s: "character", tab: "spells" }];

/** What a person can no longer reach, and what stayed wrong after going back to the first size. */
function reach() {
  const out = [];
  for (const win of window.QA.live) {
    if (!win.isConnected) continue;
    const box = win.getBoundingClientRect(), name = win.querySelector(".window-title")?.textContent ?? "?", content = win.querySelector(".window-content");
    if (!content || win.matches(".journal-sheet")) continue;   // Foundry scrolls a journal by itself
    const where = (n) => n.tagName.toLowerCase() + (n.classList.length ? "." + [...n.classList].slice(0, 2).join(".") : "");
    const scrolls = (n) => ["auto", "scroll"].includes(getComputedStyle(n).overflowY);
    // Something with a hidden overflow holds more than it shows, and nothing inside scrolls it.
    for (const n of [content, ...content.querySelectorAll("*")]) {
      const cs = getComputedStyle(n);
      if (n.closest("details:not([open]) > :not(summary), [hidden]") || n.clientHeight <= 2 || n.scrollHeight <= n.clientHeight + 3) continue;
      if (["hidden", "clip"].includes(cs.overflowY) && cs.textOverflow !== "ellipsis" && !cs.webkitLineClamp.match(/\d/) && !/^(svg|img|i|button|summary|input|select|textarea)$/i.test(n.tagName) && !n.matches(".jjk-head"))   // its seal is drawn past the edge on purpose
        out.push({ win: name, kind: "unreachable", where: where(n), by: n.scrollHeight - n.clientHeight });
    }
    // Buttons of the footer below the window with nothing that scrolls to them.
    for (const b of content.querySelectorAll("button")) {
      const r = b.getBoundingClientRect(); if (!r.width || r.top < box.bottom - 2) continue;
      let up = b.parentElement, ok = false; for (; up && up !== win; up = up.parentElement) if (scrolls(up) && up.scrollHeight > up.clientHeight + 1) { ok = true; break; }
      if (!ok) out.push({ win: name, kind: "button-below", where: where(b), text: b.textContent.trim().slice(0, 30) });
    }
    // A scrolling box so low that it cannot be read.
    for (const n of content.querySelectorAll("*")) if (scrolls(n) && n.scrollHeight > n.clientHeight + 20 && n.clientHeight > 0 && n.clientHeight < 40 && !n.matches("textarea, select")) out.push({ win: name, kind: "slit", where: where(n), by: n.clientHeight });
  }
  return out;
}
/** The shape of the tables and of the main blocks, to compare the first size with the same size later. */
const shape = () => window.QA.live.map((win) => [...win.querySelectorAll("table, .jjk-tt-panel, [data-view], [class*='-grid']")].map((n) => { const r = n.getBoundingClientRect(); return [n.className, getComputedStyle(n).display, Math.round(r.width / 4), Math.round(r.height / 8)].join(":"); }).join("|"));

const browser = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] }), report = [];
try {
  for (const c of TARGETS.filter((x) => !only || only.includes(x.app ?? x.s))) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } }), label = c.app ? c.app + (c.args ? `(${c.args})` : "") : `${c.s}${c.ws ? "-" + c.ws : c.tab ? "-" + c.tab : ""}`;
    await page.route("**/page.html*", async (route) => { const res = await route.fetch(), html = await res.text();
      await route.fulfill({ response: res, body: html.replace("</style>", `</style>${system ? '<link rel="stylesheet" href="/system.css">' : ""}<style>${CORE}</style>`) }); });
    const q = new globalThis.URLSearchParams({ s: c.s ?? "app", w: 800, h: 800, ...(c.app ? { app: c.app } : {}), ...(c.args ? { args: c.args } : {}), ...(c.tab ? { tab: c.tab } : {}), ...(c.ws ? { ws: c.ws } : {}) });
    await page.goto(`http://127.0.0.1:${port}/modules/jjk5e/tools/ui-qa/page.html?${q}`);
    await page.waitForFunction(() => window.QA?.ready === true, null, { timeout: 30000 });
    const found = [];
    await page.evaluate(() => { window.QA.live = [...new Set([...(window.QA.targets ?? []), ...(globalThis.QA_WINDOWS ?? []).map((w) => w.element)])].filter((e) => e?.isConnected); for (const w of window.QA.live) w._first = [w.style.width, w.style.height]; window.QA.targets = window.QA.live; });
    if (view) await page.evaluate((v) => { for (const n of document.querySelectorAll("[data-jjk-tables]")) n.dataset.jjkTables = v; }, view);
    const before = await page.evaluate(shape);
    for (const step of STEPS) {
      await page.evaluate((size) => { for (const w of window.QA.live) [w.style.width, w.style.height] = size ? size.map((n) => n + "px") : w._first; }, step);
      // The sidebar of dnd5e takes a quarter of a second to follow.
      await page.waitForTimeout(step ? 140 : 700);
      const at = step ? step.join("×") : "back";
      for (const f of [...await page.evaluate(reach), ...(await page.evaluate(inspect)).filter((f) => !["no-target", "missing-icon", "duplicate-button", "table-no-header", "off-centre"].includes(f.kind))]) found.push({ at, ...f });
      if (args.includes("--shots") && found.some((f) => f.at === at)) await page.screenshot({ path: path.join(here, "out", `resize-${label}-${at}.png`.replace(/[()]/g, "_")), fullPage: true });
    }
    const after = await page.evaluate(shape);
    before.forEach((b, i) => { if (b !== after[i]) { const x = b.split("|"), y = (after[i] ?? "").split("|"), k = x.findIndex((v, j) => v !== y[j]); found.push({ at: "back", kind: "not-restored", where: `${x[k]} → ${y[k]}` }); } });
    const errors = await page.evaluate(() => window.QA.errors.slice());
    report.push({ label, windows: before.length, found, errors }); await page.close();
  }
} finally { await browser.close(); server.kill(); }
mkdirSync(path.join(here, "out"), { recursive: true }); writeFileSync(path.join(here, "out", "resize.json"), JSON.stringify(report, null, 1));
const tally = new Map();
for (const r of report) for (const f of r.found) { const k = `${f.kind} · ${f.where ?? f.a}`; const t = tally.get(k) ?? { n: 0, in: new Set(), at: new Set() }; t.n++; t.in.add(r.label + (f.win ? ` «${f.win}»` : "")); t.at.add(f.at); tally.set(k, t); }
console.log(`${report.length} window(s) and groups, ${report.reduce((n, r) => n + r.windows, 0)} frames, ${STEPS.length} sizes each · ${tally.size} kind(s) of problem · ${report.reduce((n, r) => n + r.errors.length, 0)} error(s)`);
for (const [k, t] of [...tally].sort((a, b) => b[1].n - a[1].n)) console.log(`${t.n}× ${k} · ${[...t.at].join(" ")} · ${[...t.in].slice(0, 3).join(", ")}`);
for (const r of report) for (const e of r.errors) console.log("ERROR", r.label, e.slice(0, 200));
process.exitCode = tally.size ? 1 : 0;
