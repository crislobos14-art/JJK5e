import test from "node:test";
import { mainSource } from "./harness/source.mjs";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const chrome = process.env.JJK_CHROME || "/usr/bin/google-chrome";
test("Sealed Ink: late journal, key repeat and geometry at five widths", {skip: !existsSync(chrome)}, () => {
  const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const js = mainSource();
  const css = JSON.parse(read("module.json")).styles.map(read).join("\n");
  const names = ["changedTables","inkTables","disconnectInkTables","markInkTables","keyboardActions","tableView","tableHeads","fitTable","fitTables","fitTablesIn","disconnectTables275"];
  const source = names.map(name => {
    const start = js.indexOf("function " + name + "(");
    assert.ok(start >= 0, name);
    return js.slice(start, js.indexOf("\n}", start) + 2);
  });
  const constants = js.match(/^const (?:FIT_SCOPE|TABLE_VIEWS|KEY_CLICKABLE) = .*/gm);
  const dir = mkdtempSync(join(tmpdir(), "jjk-ui-"));
  try {
    const file = join(dir, "test.html");
    writeFileSync(file, "<!doctype html><style>button i{margin-right:6px}" + css + "</style>" +
      read("tests/fixtures/ink-controls.html").replace("SOURCE", [...constants,...source].join("\n")));
    // A busy machine can take its time to start Chrome: a minute, and a second start only when that ran out. The page itself is judged once.
    const draw = profile => execFileSync(chrome, ["--headless","--disable-gpu","--no-first-run","--user-data-dir="+join(dir,profile),"--virtual-time-budget=3000","--dump-dom",pathToFileURL(file).href], {encoding:"utf8", timeout:60000, maxBuffer:4194304, windowsHide:true});
    let dom;
    try { dom = draw("profile"); } catch (err) { if (err.code !== "ETIMEDOUT") throw err; dom = draw("profile-2"); }
    assert.equal(dom.match(/<pre id="result">([^<]*)<\/pre>/)?.[1], "PASS");
  } finally {
    rmSync(dir, {recursive:true,force:true,maxRetries:3});
  }
});
