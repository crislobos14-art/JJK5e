/**
 * JJK5e — tables of journals, items and chat that fit their window. Taken out of jjk5e.js in 3.52 without changing what it does.
 * jjk5e.js calls linkContentTables at the end of its own file and hands over what these functions share with the rest.
 */
import { MODULE_ID } from "./jjk5e-base.mjs";

let FIT_SCOPE, captureMidiUsage, ceUsageKey, setting;
export function linkContentTables(d) { ({ FIT_SCOPE, captureMidiUsage, ceUsageKey, setting } = d); }

/** True when a document comes from this module's compendiums or carries its data. */
function isModuleDoc(doc) {
  for (let d = doc, i = 0; d && i < 4; d = d.parent, i++) {
    const src = String(d._stats?.compendiumSource ?? d.flags?.core?.sourceId ?? "");
    if (String(d.pack ?? "").startsWith(`${MODULE_ID}.`) || src.startsWith(`Compendium.${MODULE_ID}.`) || d.flags?.[MODULE_ID]) return true;
  }
  return false;
}
/** Mark the tables of a module document so styles/jjk5e.css draws them in Sealed Ink. */
// Retain every affected table until the next frame, including nested tables.
function changedTables(records, dirty) {
  for (const record of records) {
    let table = (record.target.nodeType === 3 ? record.target.parentElement : record.target)?.closest?.("table");
    while (table) {
      dirty.add(table);
      table = table.parentElement?.closest?.("table");
    }
    for (const node of record.addedNodes ?? []) {
      if (node.matches?.("table")) dirty.add(node);
      for (const nested of node.querySelectorAll?.("table") ?? []) dirty.add(nested);
    }
  }
}
export function inkTables(app, element) {
  const doc = app?.document;
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app?.element);
  if (!doc || !root?.querySelectorAll || !isModuleDoc(doc)) return;
  if (doc.documentName === "RollTable") root.classList.add("jjk5e-rolltable");
  markInkTables(root);
  // Journal pages can render after the sheet's hook: watch for tables that arrive later.
  // A full re-render can replace the root: follow the new one and drop the observer of the old one.
  if (app._jjkInkRoot !== root) disconnectInkTables(app);
  if (!app._jjkInkObserver && typeof MutationObserver === "function") {
    let queued = false;
    const dirty = new Set();
    const observer = new MutationObserver(records => {
      changedTables(records, dirty);
      if (queued || !dirty.size) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (app._jjkInkObserver !== observer) return;
        if (root.isConnected) {
          const tables = [...dirty].filter(table => root.contains(table));
          dirty.clear();
          markInkTables(root, tables);
          // A journal may have had no tables at all when the render hook ran.
          if (app._jjkFitRoot !== root && root.querySelector(".jjk-ink-table")) fitTablesIn(app, root);
        }
        else disconnectInkTables(app);
      });
    });
    app._jjkInkObserver = observer;
    app._jjkInkRoot = root;
    observer.observe(root, { childList: true, subtree: true, characterData: true });
  }
}
export function disconnectInkTables(app) {
  app?._jjkInkObserver?.disconnect();
  if (!app) return;
  app._jjkInkObserver = null;
  app._jjkInkRoot = null;
}

function markInkTables(root, tables = root.querySelectorAll("table")) {
  for (const table of tables) {
    if (table.closest(".jjk5e-ui, [contenteditable=true], prose-mirror, .editor-content.editable, textarea") || table.isContentEditable) continue;
    table.classList.remove?.("jjk-ink-roll", "jjk-ink-keyed");
    table.classList.add("jjk-ink-table");
    // A first column of dice ranges (1, 2–3, 01–05…) marks a lookup table: rows get the hover cue.
    const cells = [...table.querySelectorAll("tbody tr > td:first-child")].map((td) => td.textContent.trim());
    if (cells.length && cells.every((c) => /^\d{1,3}(?:\s*[–-]\s*\d{1,3})?$/.test(c))) table.classList.add("jjk-ink-roll");
    // Short first cells (a level, a name) read as row keys; a prose first column is left as plain text.
    else if (cells.length && cells.every((c) => c.length <= 32)) table.classList.add("jjk-ink-keyed");
  }
}

/** Rows, chips and links with a data-action respond to Enter/Space like buttons and are reachable with Tab. */
const KEY_CLICKABLE = "[data-action]:not(button, input, select, textarea, option, a[href], form)";
export function keyboardActions(root) {
  if (!root?.matches?.(".jjk5e-ui")) return;
  for (const el of root.querySelectorAll(KEY_CLICKABLE)) {
    if (!el.hasAttribute("tabindex")) el.tabIndex = 0;
    if (!el.hasAttribute("role")) el.setAttribute("role", "button");
  }
  if (root.dataset.jjkKeys) return;
  root.dataset.jjkKeys = "1";
  root.addEventListener("keydown", (ev) => {
    // Already handled by a row's own key listener (career, school lists): do not click twice.
    if ((ev.key !== "Enter" && ev.key !== " ") || ev.defaultPrevented) return;
    // A real control (button, link, field) handles its own keys, even inside a clickable row.
    if (ev.target?.closest?.("button, a[href], input, select, textarea") && ev.target !== ev.target.closest?.(KEY_CLICKABLE)) return;
    const el = ev.target?.closest?.(KEY_CLICKABLE);
    if (!el || !root.contains(el) || ev.target.isContentEditable) return;
    ev.preventDefault(); ev.stopPropagation();
    if (ev.repeat || el.matches('[aria-disabled="true"], [disabled]')) return;
    el.click();
  });
}

export const TABLE_VIEWS = ["auto", "comfortable", "compact", "stacked", "scroll"];

function tableView() {
  try { const v = setting("tableView"); return TABLE_VIEWS.includes(v) ? v : "auto"; } catch { return "auto"; }
}
/** Header text for each column, following colspan, from <thead> or a first row made only of <th>. */
function tableHeads(table) {
  const rows = [...(table.tHead?.rows ?? [])];
  if (!rows.length) {
    const first = [...(table.rows ?? [])].find(r => r.cells.length && [...r.cells].every(c=>c.tagName==="TH"));
    if (first) rows.push(first);
  }
  const heads=[], until=[];
  for (const [index,row] of rows.entries()) {
    let col=0;
    for (const cell of row.cells) {
      while (until[col]>index) col++;
      const label=(cell.textContent.trim() || cell.getAttribute?.("aria-label") || cell.title || "").replace(/\s+/g," ");
      for (let i=0;i<(Number(cell.colSpan)||1);i++,col++) {
        heads[col]=[...new Set([heads[col],label].filter(Boolean))].join(" · ");
        until[col]=cell.rowSpan===0?Infinity:index+(Number(cell.rowSpan)||1);
      }
    }
  }
  return { headerRows:new Set(rows), heads };
}
/** Wrap a table in a sized scroll container and label its cells so the stacked view can show the column name. */
function fitTable(table) {
  // Never touch a table being edited: the wrapper or the labels would be saved into the document.
  if (table.isContentEditable || table.closest("[contenteditable=true], prose-mirror, .editor-content.editable, textarea")) return false;
  let wrap = table.parentElement;
  if (!wrap?.classList?.contains("jjk-table-wrap")) {
    wrap = document.createElement("div");
    wrap.className = "jjk-table-wrap";
    table.before(wrap);
    wrap.append(table);
  }
  const { headerRows, heads } = tableHeads(table);
  let cols = heads.length;
  const spans=[];
  let section;
  let index=0;
  for (const tr of table.rows ?? []) {
    if (headerRows.has(tr)) continue;
    // A rowspan of zero ends with its own row group.
    if (section !== tr.parentElement) {
      section = tr.parentElement;
      spans.length = 0;
    }
    let col = 0;
    for (const cell of tr.cells) {
      while (spans[col]>index) col++;
      const label = heads[col];
      if (cell.dataset.label==null || cell.dataset.jjkAutoLabel==="1") {
        if (label) {
          if (cell.dataset.label!==label) cell.dataset.label=label;
          cell.dataset.jjkAutoLabel="1";
        } else {
          delete cell.dataset.label;
          delete cell.dataset.jjkAutoLabel;
        }
      }
      const width=Number(cell.colSpan)||1;
      for(let k=0;k<width;k++) spans[col+k]=cell.rowSpan===0?Infinity:index+(Number(cell.rowSpan)||1);
      col += width;
    }
    index++;
    cols = Math.max(cols, col);
  }
  table.classList.add("jjk-fit");
  table.dataset.jjkCols = String(cols);
  table.classList.toggle("jjk-fit-labeled", heads.length > 0);
  // Editable grids (point buy, roll table results) keep their columns: cards would separate inputs from their row.
  table.classList.toggle("jjk-fit-form", !!table.querySelector("input, select, textarea") || !!table.closest(".jjk-gm-table, .jjk-ink-share"));
  return true;
}
export function fitTables(root, { force = false, tables } = {}) {
  if (!root?.querySelectorAll) return 0;
  const inScope = force || root.matches?.(FIT_SCOPE);
  let n = 0;
  for (const table of tables ?? root.querySelectorAll("table")) {
    if (!inScope && !table.closest(FIT_SCOPE) && !table.classList.contains("jjk-ink-table")) continue;
    if (fitTable(table)) n += 1;
  }
  if (n) root.dataset.jjkTables = tableView();
  return n;
}
export function fitTablesIn(app, element) {
  const root = element instanceof HTMLElement ? element : (element?.[0] ?? app?.element);
  if (!root?.querySelectorAll) return;
  fitTables(root);
  // Foundry can replace the entire application root during a render.
  if (app._jjkFitRoot!==root) disconnectTables275(app);
  if (app._jjkFitObserver || typeof MutationObserver!=="function" ||
      (!root.matches?.(FIT_SCOPE) && !root.querySelector(".jjk-ink-table"))) return;
  let queued=false;
  const dirty=new Set();
  const observer=new MutationObserver(records=>{
    changedTables(records,dirty);
    if (queued || !dirty.size) return;
    queued=true;
    requestAnimationFrame(()=>{
      queued=false;
      if (app._jjkFitObserver!==observer) return;
      if (root.isConnected) {
        const tables=[...dirty].filter(table=>root.contains(table));
        dirty.clear();
        fitTables(root,{tables});
      } else disconnectTables275(app);
    });
  });
  app._jjkFitRoot=root;
  app._jjkFitObserver=observer;
  observer.observe(root,{childList:true,subtree:true,characterData:true});
}
export function disconnectTables275(app) {
  app._jjkFitObserver?.disconnect();
  app._jjkFitObserver=null;
  app._jjkFitRoot=null;
}

export function applyTableView() {
  const view = tableView();
  for (const node of document.querySelectorAll("[data-jjk-tables]")) node.dataset.jjkTables = view;
}

export function bindNativeWorkflow(activity, usageConfig) {
  const workflow = usageConfig.workflow ?? globalThis.MidiQOL?.Workflow?.workflowFor?.(activity);
  if (workflow?.activity && ceUsageKey(workflow.activity) === ceUsageKey(activity)) {
    return captureMidiUsage({ workflow, usage: usageConfig }) !== false;
  }
  return true;
}
