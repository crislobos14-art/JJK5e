import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

const src = fs.readFileSync(new URL("../scripts/jjk-technique-trackers.mjs", import.meta.url), "utf8");

test("3.17.1 · la ventana de la tabla tiene un botón de minimizar junto al de cerrar", () => {
  assert.match(src, /jjkMinimize: function \(\) \{ return this\.minimized \? this\.maximize\(\) : this\.minimize\(\); \}/);
  assert.match(src, /_renderFrame\(options\)[^]*data-action="close"[^]*insertAdjacentHTML\("beforebegin"[^]*fa-window-minimize[^]*data-action="jjkMinimize"/);
});
