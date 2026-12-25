import { readdirSync, readFileSync } from "node:fs";
import { mainSource } from "./harness/source.mjs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";

const src = mainSource();
const css = readFileSync(new URL("../styles/jjk5e.css", import.meta.url), "utf8");
const en = JSON.parse(readFileSync(new URL("../lang/en.json", import.meta.url), "utf8"));
const es = JSON.parse(readFileSync(new URL("../lang/es.json", import.meta.url), "utf8"));
const grab = name => src.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`))[0];

// Minimal DOM: enough for rows, cells, wrapping and closest().
function cell(tag, text, colSpan = 1) { return { tagName: tag, textContent: text, colSpan, dataset: {} }; }
function makeTable(rows, { editing = false, inputs = false } = {}) {
  const classes = new Set();
  const parent = { classList: { contains: () => false } };
  const table = {
    rows: rows.map(cells => ({ cells })), tHead: null, dataset: {}, parentElement: parent,
    classList: { add: c => classes.add(c), toggle: (c, on) => on ? classes.add(c) : classes.delete(c), contains: c => classes.has(c) },
    closest: () => editing ? {} : null, querySelector: () => inputs ? {} : null,
    before(w) { this.wrap = w; }, classes
  };
  return table;
}
const ctx = () => ({ document: { createElement: () => ({ className: "", append(t) { t.parentElement = this; }, classList: { contains() { return true; } } }) }, Number, String, Math });

test("cells get their column header, following colspan, and the table is wrapped once", () => {
  const fitTable = runInNewContext(grab("tableHeads") + grab("fitTable") + "\nfitTable;", ctx());
  const table = makeTable([[cell("TH", "d6"), cell("TH", "Result", 2)], [cell("TD", "1"), cell("TD", "Curse"), cell("TD", "Grade 4")]]);
  assert.equal(fitTable(table), true);
  assert.equal(table.rows[1].cells[0].dataset.label, "d6");
  assert.equal(table.rows[1].cells[2].dataset.label, "Result");
  assert.equal(table.dataset.jjkCols, "3");
  assert.ok(table.classes.has("jjk-fit-labeled") && !table.classes.has("jjk-fit-form"));
  assert.ok(table.wrap, "wrapped");
});

test("tables being edited are never changed, and editable grids keep their columns", () => {
  const fitTable = runInNewContext(grab("tableHeads") + grab("fitTable") + "\nfitTable;", ctx());
  const edited = makeTable([[cell("TH", "A")], [cell("TD", "x")]], { editing: true });
  assert.equal(fitTable(edited), false);
  assert.equal(edited.wrap, undefined);
  const grid = makeTable([[cell("TH", "Score")], [cell("TD", "8")]], { inputs: true });
  fitTable(grid);
  assert.ok(grid.classes.has("jjk-fit-form"));
  assert.ok(/:not\(\.jjk-fit-form\)/.test(css), "card view skips editable grids");
});

test("views: automatic by container width, plus four forced views, translated in both languages", () => {
  for (const view of ["auto", "comfortable", "compact", "stacked", "scroll"]) {
    assert.ok(en.JJK5E.Settings.tableView[view] && es.JJK5E.Settings.tableView[view], view);
  }
  assert.ok(/container: jjk-table \/ inline-size/.test(css));
  assert.ok(/@container jjk-table \(max-width: 420px\)/.test(css) && /@container jjk-table \(max-width: 560px\)/.test(css) && /@container jjk-table \(min-width: 760px\)/.test(css));
  assert.ok(/\[data-jjk-tables=stacked\]/.test(css) && /\[data-jjk-tables=scroll\]/.test(css));
  assert.ok(!/:not\(\[data-jjk-tables\]\)/.test(css), "auto rules never leak into a forced view");
  assert.ok(/data-jjk-cols="2"/.test(css), "two-column lookup tables are not split into cards");
});

test("every module dialog and window is resizable", () => {
  const calls = src.match(/DialogV2\.(?:prompt|confirm|wait)\(\{[\s\S]{0,400}?\}\)?/g) ?? [];
  for (const call of calls) assert.ok(/resizable:\s*true/.test(call), call.slice(0, 80));
});

test("row spans preserve mobile labels and removed headers clear generated labels",()=>{
  const fit=runInNewContext(grab("tableHeads")+grab("fitTable")+"\nfitTable;",ctx());
  const table=makeTable([[cell("TH","Nivel"),cell("TH","EM")],[{...cell("TD","6"),rowSpan:2},cell("TD","3")],[cell("TD","4")]]);
  fit(table);
  assert.equal(table.rows[2].cells[0].dataset.label,"EM");
  table.rows[0].cells.pop();
  fit(table);
  assert.equal(table.rows[2].cells[0].dataset.label,undefined);
});

test("Grouped headings align with row spans, preserving author labels",()=>{
 const fit=runInNewContext(grab("tableHeads")+grab("fitTable")+"\nfitTable;",ctx());
 const table=makeTable([
  [{...cell("TH","Nivel"),rowSpan:2},cell("TH","EM",2)],
  [cell("TH","Inicial"),cell("TH","Máxima")],
  [cell("TD","8"),cell("TD","12"),cell("TD","18")]
 ]);
 table.tHead={rows:table.rows.slice(0,2)};
 const row=table.rows[2].cells;
 row[0].dataset.label="Nivel del PJ";
 fit(table);
 assert.deepEqual(row.map(c=>c.dataset.label),["Nivel del PJ","EM · Inicial","EM · Máxima"]);
 assert.equal(table.rows[1].cells[0].dataset.label,undefined);
 table.rows[1].cells[0].textContent="Actual";
 fit(table);assert.equal(row[1].dataset.label,"EM · Actual");
});

test("Table observer skips unrelated changes and releases replaced roots",()=>{
 const observers=[],frames=[];
 class HTMLElement {
  isConnected=true;
  contains(node){return node===change.addedNodes[0];}
  matches(){return true;}
 }
 const ctx={HTMLElement, FIT_SCOPE:".jjk5e-ui", fitTables(root){root.paints=(root.paints??0)+1;},
  requestAnimationFrame:fn=>frames.push(fn),
  MutationObserver:class{constructor(cb){this.cb=cb;observers.push(this);}observe(){}disconnect(){this.done=true;}}
 };
 const attach=runInNewContext(grab("changedTables")+grab("disconnectTables275")+grab("fitTablesIn")+"\nfitTablesIn;",ctx);
 const a=new HTMLElement(),b=new HTMLElement(),app={};
 a.querySelectorAll=b.querySelectorAll=()=>[];
 attach(app,a);
 const change={target:{},addedNodes:[{matches:()=>true}]};
 observers[0].cb([{target:{},addedNodes:[]}]);assert.equal(frames.length,0);
 observers[0].cb([change]);observers[0].cb([change]);assert.equal(frames.length,1);
 attach(app,b);assert.equal(observers[0].done,true);
 frames.shift()();assert.equal(a.paints,1);
 observers[1].cb([change]);frames.shift()();assert.equal(b.paints,2);
});

test("Comfortable and compact tables scroll in their own box when the window is narrow (3.52.1)", () => {
  assert.match(css, /@container \(max-width: 640px\) \{\s*:where\(\[data-jjk-tables=comfortable\], \[data-jjk-tables=compact\]\) \.jjk-table-wrap \{ overflow-x: auto;/);
});

test("Every dialog of the module can be resized and carries its style", () => {
  const scripts = new URL("../scripts/", import.meta.url), bad = [];
  let seen = 0;
  for (const file of readdirSync(scripts).filter((f) => /\.m?js$/.test(f))) {
    const text = readFileSync(new URL(file, scripts), "utf8");
    for (const m of text.matchAll(/DialogV2\)?\??\.?\s*(?:wait|prompt|confirm|input)?\(\{/g)) {
      let end = m.index + m[0].length;
      for (let depth = 1; depth && end < text.length; end++) depth += (text[end] === "{") - (text[end] === "}");
      const call = text.slice(m.index, end);
      seen++;
      if (!/jjk5e-ui/.test(call) || !/resizable/.test(call)) bad.push(`${file}:${text.slice(0, m.index).split("\n").length}`);
    }
  }
  assert.ok(seen > 60, `${seen} dialogs found`);
  assert.deepEqual(bad, []);
});
