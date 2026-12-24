// 3.52: the parts taken out of jjk5e.js get everything they use, and the JJK card of the sheet does not repeat what the sheet shows.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { PARTS } from "./harness/source.mjs";
import { createEnv } from "./harness/foundry-mock.mjs";

const read = (file) => fs.readFileSync(new URL(`../scripts/${file}`, import.meta.url), "utf8"), main = read("jjk5e.js");
const list = (text) => text.split(",").map((n) => n.trim()).filter(Boolean).sort();

test("jjk5e.js hands every part what it asks for, once, after everything else has loaded", () => {
  assert.ok(PARTS.length >= 15);
  const start = main.indexOf("// 3.52: the parts of this file");
  for (const file of PARTS) {
    const part = read(file), [, wanted] = /^let ([\w$, ]+);$/m.exec(part), [, fn, taken] = /^export function (link\w+)\(d\) \{ \(\{ ([^}]*) \} = d\); \}$/m.exec(part);
    const calls = [...main.matchAll(new RegExp(`^${fn}\\(\\{ ([^}]*) \\}\\);$`, "gm"))];
    assert.equal(calls.length, 1, file);
    assert.deepEqual([list(taken), list(calls[0][1])], [list(wanted), list(wanted)], file);
    assert.ok(calls[0].index > start, `${file}: handed over at the end`);
    // A part never touches Foundry while it loads: hooks and settings are registered by jjk5e.js, in the same order as before.
    assert.doesNotMatch(part, /^(?:Hooks|game|onHook)\b/m, file);
    // A copied value goes stale if it is assigned again later.
    for (const name of list(wanted)) assert.doesNotMatch(main, new RegExp(`^let (?:[^;]*[ ,])?${name.replace("$", "\\$")}\\b[ =,;]`, "m"), `${file}: ${name}`);
  }
});

const JSDOM = (() => { try { return createRequire(import.meta.url)("jsdom").JSDOM; } catch { return null; } })();
test("The JJK card folds what is used once in a while and shows the energy only without the meter", { skip: !JSDOM && "jsdom not installed" }, async () => {
  const card = async (settings, items, before = () => {}) => {
    const env = createEnv({ settings }), dom = new JSDOM(`<div class="sheet"><div class="sidebar"><div class="card"><div class="stats"></div></div></div></div>`);
    Object.assign(env.context, { document: dom.window.document, HTMLElement: dom.window.HTMLElement });
    await env.boot();
    const actor = env.addActor({ type: "character", items }), app = { actor }, root = dom.window.document.querySelector(".sheet"), draw = () => { env.jjk.addSheetStrip(app, root); return root.querySelector(".jjk-sheetcard"); };
    before(env, actor);
    return { draw, dom, el: draw() };
  };
  const pool = { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "20", spent: 0 } } }, cls = { name: "Warrior", type: "class", system: { identifier: "warrior", levels: 5 } };
  const usual = await card({ ceMeter: true }, [pool, cls]), acts = (el, at) => [...el.querySelectorAll(`${at} [data-a]`)].map((b) => b.dataset.a);
  assert.equal(usual.el.querySelector('[data-a="panel"], .jjk-sc-ce'), null, "the meter of the sheet has both");
  assert.deepEqual(acts(usual.el, ".jjk-sc-main"), ["rest"]);
  assert.deepEqual(acts(usual.el, ".jjk-sc-more"), ["create", "pointbuy", "technique", "levelup", "leveldown", "hotbar", "school"]);
  assert.equal(usual.el.querySelector(".jjk-sc-more").open, false);
  // Unfolded by the player: the next render keeps it.
  usual.el.querySelector(".jjk-sc-more").open = true; usual.el.querySelector(".jjk-sc-more").dispatchEvent(new usual.dom.window.Event("toggle"));
  assert.equal(usual.draw().querySelector(".jjk-sc-more").open, true);
  const bare = await card({ ceMeter: false }, [pool, cls]);
  assert.ok(bare.el.querySelector(".jjk-sc-ce") && bare.el.querySelector('[data-a="panel"]'), "without the meter the card has them");
  const fresh = await card({ ceMeter: true }, [pool]);
  assert.equal(fresh.el.querySelector(".jjk-sc-more").open, true, "a character without a class starts with its creation in sight");
  assert.ok(fresh.el.querySelector('[data-a="create"].jjk-primary'));
});
