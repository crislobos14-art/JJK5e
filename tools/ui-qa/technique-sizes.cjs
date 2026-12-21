// Technique tables at every size (2.93): panel 260–860 px and pop-ups 280×260–900×700, text at 80–160 %, folds open and closed.
// Reports horizontal scroll, controls outside the window, clipped text, overlapping controls, tiny targets and collapsed blocks.
// Usage: node tools/ui-qa/technique-tables.mjs --out tools/ui-qa/out && node tools/ui-qa/technique-sizes.cjs [filter]
// Needs Playwright (PLAYWRIGHT=path to the package, default "playwright"); Foundry core styles are not loaded.
const fs = require("fs");
const path = require("path");
let chromium;
try { ({ chromium } = require(process.env.PLAYWRIGHT ?? "playwright")); } catch { console.log("Playwright not found: set PLAYWRIGHT to the package path."); process.exit(process.env.CI ? 1 : 0); }
const ROOT = path.resolve(__dirname, "../..");
const OUT = path.join(__dirname, "out");
const styles = JSON.parse(fs.readFileSync(ROOT + "/module.json", "utf8")).styles.map((f) => `<link rel="stylesheet" href="file://${ROOT}/${f}">`).join("");
const fa = `<link rel="stylesheet" href="file://${process.env.FONTAWESOME ?? "/opt/npm-tools/node_modules/@fortawesome/fontawesome-free/css/all.min.css"}">`;
const pick = (list) => list.filter((p) => / L(1|6|20)( |$)|\(state\)/.test(p.key));
const inline = pick(JSON.parse(fs.readFileSync(path.join(OUT, "panels.json"), "utf8")));
const wins = pick(JSON.parse(fs.readFileSync(path.join(OUT, "windows.json"), "utf8")));
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const zoomed = (h, z) => h.replace(/zoom: [0-9.]+/g, `zoom: ${z}`);
const openAll = (h, open) => open ? h.replace(/<details([^>]*?)\s*(open)?>/g, "<details$1 open>") : h;
const frame = (mode, w, h, html) => mode === "inline"
  ? `<div class="application jjk5e-ui jjk5e-panel-app" style="width:${w}px;margin:6px"><section class="window-content" style="padding:8px;overflow:hidden auto">${html}</section></div>`
  : `<div class="application jjk5e-ui jjk5e-tracker-window" style="width:${w}px;height:${h}px;display:flex;flex-direction:column;margin:6px"><section class="window-content" style="flex:1">${html}</section></div>`;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1000, height: 900 } });
  const all = {};
  const runs = [];
  for (const w of [260, 320, 400, 480, 640, 860]) for (const z of [0.8, 1, 1.3, 1.6]) for (const open of [false, true]) runs.push(["inline", w, 0, z, open]);
  for (const [w, h] of [[280, 260], [360, 420], [460, 600], [640, 500], [900, 700]]) for (const z of [0.8, 1, 1.3, 1.6]) for (const open of [false, true]) runs.push(["window", w, h, z, open]);
  for (const [mode, w, h, z, open] of runs) {
    const list = (mode === "inline" ? inline : wins).filter((p) => !only || only.test(p.key));
    const body = list.map((p, i) => `<div data-k="${i}">${frame(mode, w, h, openAll(zoomed(p.html, z), open))}</div>`).join("");
    fs.writeFileSync(path.join(OUT, "sizes.html"), `<!DOCTYPE html><html><head><meta charset=utf-8>${fa}${styles}</head><body class="jjk5e-ui theme-dark" style="background:#111">${body}</body></html>`);
    await pg.goto("file://" + path.join(OUT, "sizes.html")); await pg.waitForTimeout(150);
    const issues = await pg.evaluate(({ z }) => {
      const out = [];
      const R = (e) => { let r = e.getBoundingClientRect(); let l = r.left, t = r.top, rt = r.right, bt = r.bottom;
        for (let p = e.parentElement; p && !p.matches("[data-k]"); p = p.parentElement) { const cs = getComputedStyle(p);
          if (cs.overflowY !== "visible" && p.matches(".jjk-tt-roster, .jjk-ttg-list")) { const q = p.getBoundingClientRect(); t = Math.max(t, q.top); bt = Math.min(bt, q.bottom); } }
        return { left: l, top: t, right: rt, bottom: bt, width: bt > t ? rt - l : 0, height: Math.max(0, bt - t) }; };
      const txt = (e) => (e.textContent || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 28);
      for (const wrap of document.querySelectorAll("[data-k]")) {
        const k = wrap.dataset.k, wc = wrap.querySelector(".window-content"), wr = R(wc);
        if (wc.scrollWidth > wc.clientWidth + 1) out.push([k, `horizontal scroll ${wc.scrollWidth - wc.clientWidth}px`]);
        for (const p of wc.querySelectorAll(".jjk-tt-panel, .jjk-tt-popup, .jjk-tt-fold, .jjk-tt-ref")) if (p.scrollWidth > p.clientWidth + 1) out.push([k, `${p.className.split(" ").slice(0,2).join(".")} scrolls ${p.scrollWidth - p.clientWidth}px`]);
        const btns = [...wc.querySelectorAll("button, summary, .jjk-tt-stat, .jjk-tt-info")].filter((e) => { const r = R(e); return r.width && r.height && !e.closest("details:not([open]) > :not(summary)"); });
        for (const e of btns) {
          const r = R(e), t = txt(e);
          if (r.right > wr.right + 1 || r.left < wr.left - 1) out.push([k, `outside: ${e.tagName} "${t}"`]);
          if (e.tagName !== "SPAN" && e.scrollWidth > e.clientWidth + 1) out.push([k, `text clipped: ${e.tagName} "${t}"`]);
          if (e.tagName === "BUTTON" && e.scrollHeight > e.clientHeight + 2) out.push([k, `text cut vertically: "${t}"`]);
          if (z >= 1 && e.tagName === "BUTTON" && (r.height < 20 || r.width < 20)) out.push([k, `tiny target ${Math.round(r.width)}×${Math.round(r.height)} "${t}"`]);
        }
        // Overlap between controls (the zoom bar is sticky by design: skip it against scrolled content).
        const ctl = btns.filter((e) => e.tagName === "BUTTON" || e.tagName === "SUMMARY");
        for (let i = 0; i < ctl.length; i++) for (let j = i + 1; j < ctl.length; j++) {
          const a = R(ctl[i]), c = R(ctl[j]);
          if (ctl[i].contains(ctl[j]) || ctl[j].contains(ctl[i])) continue;
          const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left), oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
          if (ox > 2 && oy > 2) out.push([k, `overlap "${txt(ctl[i])}" × "${txt(ctl[j])}"`]);
        }
        for (const td of wc.querySelectorAll("td, th")) { const r = R(td); if (r.width && td.scrollWidth > td.clientWidth + 1) out.push([k, `cell clipped "${txt(td)}"`]); if (r.right > wr.right + 1) out.push([k, `cell outside "${txt(td)}"`]); }
        for (const e of wc.querySelectorAll(".jjk-tt-uses, .jjk-tt-strip, .jjk-tt-panel, table")) { const r = R(e); if (r.width > 0 && r.width < 40) out.push([k, `collapsed ${e.className || e.tagName} ${Math.round(r.width)}px`]); }
      }
      return out;
    }, { z });
    const list2 = (mode === "inline" ? inline : wins).filter((p) => !only || only.test(p.key));
    for (const [k, m] of issues) { const key = `${mode} ${w}${h ? "×" + h : ""} z${z}${open ? " open" : ""}`; (all[m.replace(/\d+px/g, "Npx")] ??= new Set()).add(`${list2[k].key.replace(/ L\d+.*?(\[|$)/, " $1")} @ ${key}`); }
  }
  // D&D5e 6.1 ActivityChoiceDialog delegates clicks on [data-action=choose].
  const file = path.join(OUT, "choices.json");
  if (fs.existsSync(file)) {
    const fixtures = JSON.parse(fs.readFileSync(file, "utf8"));
    if (fixtures.cases.length !== 2) throw Error("Missing activity selector fixtures");
    await pg.addScriptTag({ content: "const choiceTable = item => item.html; " + fixtures.render });
    for (const fixture of fixtures.cases) await pg.evaluate(item => {
      document.body.innerHTML = '<div class="activity-choice"><section class="window-content"><menu></menu></section></div>';
      const root = document.querySelector(".activity-choice");
      const ids = [...item.ids, "extra"];
      for (const id of ids) {
        const li = document.createElement("li");
        li.innerHTML = '<button data-action="choose" data-activity-id="' + id + '">' + id + '</button>';
        root.querySelector("menu").append(li);
      }
      const clicks = [];
      root.onclick = e => clicks.push(e.target.closest("[data-action=choose]")?.dataset.activityId);
      renderTechniqueChoice({ item }, root);
      renderTechniqueChoice({ item }, root);
      const button = root.querySelector('.jjk-activity-table [data-action="choose"]:enabled');
      const shown = [...root.querySelectorAll('[data-action="choose"]:enabled')].map(b => b.dataset.activityId);
      if (!button || clicks.length || root.querySelectorAll(".jjk-activity-table").length !== 1 ||
          ids.some(id => !shown.includes(id)) || shown.some(id => !ids.includes(id))) throw Error("Invalid technique choices");
      button.click();
      if (clicks.length !== 1 || clicks[0] !== button.dataset.activityId) throw Error("Incorrect selection");
    }, fixture);
    console.log("Native choice fixtures passed");
  }
  await b.close();
  const keys = Object.keys(all);
  console.log(`issue kinds: ${keys.length}`);
  process.exitCode = keys.length ? 1 : 0;
  for (const m of keys.sort((a, b) => all[b].size - all[a].size).slice(0, 60)) console.log(`${all[m].size}× ${m}  e.g. ${[...all[m]].slice(0, 2).join(" | ")}`);
})();
