#!/usr/bin/env node
/**
 * Static audit of the Sealed Ink interface layer (Sealed Ink 2.0, phase 1).
 *
 * Reports, without a browser or Foundry:
 *  - CSS: selectors repeated inside one file, rules that reach outside the module's own classes, hard-coded colours.
 *  - Palette: WCAG contrast of the design tokens against their surfaces.
 *  - Controls: data-action values with no handler, handlers keyed on an action that no control emits.
 *  - Lifecycle: MutationObserver / setInterval / global listeners without a matching teardown in the same file.
 *
 * `--check` exits 1 when a rule marked as a gate fails (unscoped global selectors, palette below AA, controls without
 * handler). Counts that only describe the code (duplicates, hex colours) are reported, not gated.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const CSS = ["styles/sealed-ink-tokens.css", "styles/sealed-ink.css", "styles/sealed-ink-2.css", "styles/jjk5e.css", "styles/jjk-identity.css", "styles/jjk-fx.css"]
  .filter((p) => fs.existsSync(path.join(ROOT, p)));
const JS = fs.readdirSync(path.join(ROOT, "scripts")).filter((f) => /\.(m?js)$/.test(f)).map((f) => "scripts/" + f);
const TEMPLATES = fs.readdirSync(path.join(ROOT, "templates")).filter((f) => f.endsWith(".hbs")).map((f) => "templates/" + f);

/* ---------------------------------------------------------------- CSS */

/** Flatten a stylesheet into [selector, body, line] triples, descending into @media/@container/@supports/@layer. */
export function cssRules(text) {
  const out = [];
  const src = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const walk = (s, offset, context) => {
    let i = 0;
    while (i < s.length) {
      const open = s.indexOf("{", i);
      if (open < 0) break;
      const head = s.slice(i, open).trim();
      let depth = 1, j = open + 1;
      while (j < s.length && depth) { if (s[j] === "{") depth++; else if (s[j] === "}") depth--; j++; }
      const body = s.slice(open + 1, j - 1);
      const line = src.slice(0, offset + i).split("\n").length + (s.slice(i, open).match(/^\s*/)[0].split("\n").length - 1);
      if (/^@(media|container|supports|layer|scope)/.test(head)) walk(body, offset + open + 1, context + head + " ");
      else if (!head.startsWith("@")) out.push({ selector: head.replace(/\s+/g, " "), body: body.trim(), line, context: context.trim() });
      i = j;
    }
  };
  walk(src, 0, "");
  return out;
}

/** Module-owned scopes: a rule is safe when every selector in its list is anchored to one of these. */
const SCOPES = [/\.jjk/, /jjk5e/, /\.sealed-ink/, /\.si-/, /#jjk/, /\[data-jjk/, /\.ink-/, /:root/, /@keyframes/, /\.fluid-/,
  /--jjk/, /\bjjk-/];
/** Split a selector list at top-level commas only (not inside :is(), :where(), :not() or attribute values). */
export function splitSelectors(list) {
  const parts = [];
  let depth = 0, start = 0;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { parts.push(list.slice(start, i)); start = i + 1; }
  }
  parts.push(list.slice(start));
  return parts.map((s) => s.trim()).filter(Boolean);
}
export function unscopedSelectors(rules) {
  return rules.flatMap((r) => splitSelectors(r.selector)
    .filter((s) => s && !/^(from|to|\d+%)$/.test(s) && !SCOPES.some((re) => re.test(s)))
    .map((s) => ({ selector: s, line: r.line })));
}

export function duplicateSelectors(rules) {
  const seen = new Map(), dups = [];
  for (const r of rules) {
    const key = r.context + "|" + r.selector;
    if (seen.has(key)) dups.push({ selector: r.selector, lines: [seen.get(key), r.line] });
    else seen.set(key, r.line);
  }
  return dups;
}

const HEX = /#[0-9a-fA-F]{3,8}\b/g;

/* ---------------------------------------------------------------- contrast */

export function luminance(hex) {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Token pairs that carry text: foreground token, background token, minimum ratio (4.5 body text, 3 large/UI). */
export const CONTRAST_PAIRS = [
  ["text", "bg", 4.5], ["text", "surface", 4.5], ["text", "raised", 4.5],
  ["text-muted", "bg", 4.5], ["text-muted", "surface", 4.5], ["text-muted", "raised", 4.5],
  ["ce", "bg", 4.5], ["ce", "surface", 4.5], ["rct", "surface", 4.5], ["danger", "surface", 4.5],
  ["domain", "surface", 4.5], ["grade", "surface", 4.5], ["success", "surface", 4.5], ["warning", "surface", 4.5],
  ["border-strong", "surface", 3]
];

export function tokenValues(text) {
  const values = {};
  const root = /:root\s*\{([\s\S]*?)\}/.exec(text)?.[1] ?? "";
  for (const [, name, value] of root.matchAll(/--jjk-si-([a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) values[name] = value;
  return values;
}

/* ---------------------------------------------------------------- controls and lifecycle */

export function actionInventory(files) {
  const emitted = new Map();
  for (const f of files) {
    const text = read(f);
    for (const m of text.matchAll(/data-action=["']([A-Za-z][\w-]*)["']|dataset\.action\s*=\s*["']([A-Za-z][\w-]*)["']/g)) {
      const name = m[1] ?? m[2];
      if (!emitted.has(name)) emitted.set(name, new Set());
      emitted.get(name).add(f);
    }
  }
  const all = files.map((f) => [f, read(f)]);
  const missing = [];
  for (const [name, where] of emitted) {
    // A handler mentions the action outside the attribute that emits it: a key, a case, a comparison or a call.
    const handled = all.some(([, text]) => {
      const stripped = text.replace(/data-action=["'][^"']*["']/g, "").replace(/dataset\.action\s*=\s*["'][^"']*["']/g, "");
      return new RegExp(`["'\`]${name}["'\`]|\\b${name}\\s*[:(]|\\.${name}\\b|case\\s+["']${name}["']`).test(stripped);
    });
    if (!handled) missing.push({ action: name, files: [...where] });
  }
  return { emitted: emitted.size, missing };
}

export function lifecycle(files) {
  const issues = [];
  for (const f of files) {
    // Lines marked "@app-lifetime" (on the line or the one before) live as long as the page: not counted as leaks.
    const lines = read(f).split("\n");
    const text = lines.filter((line, i) => !/@app-lifetime/.test(line) && !/@app-lifetime/.test(lines[i - 1] ?? "")).join("\n");
    const count = (re) => (text.match(re) ?? []).length;
    const observers = count(/new MutationObserver\b/g), disconnects = count(/\.disconnect\(\)/g);
    if (observers > disconnects) issues.push({ file: f, kind: "MutationObserver", created: observers, released: disconnects });
    const intervals = count(/\bsetInterval\(/g), clears = count(/\bclearInterval\(/g);
    if (intervals > clears) issues.push({ file: f, kind: "setInterval", created: intervals, released: clears });
    const globalAdds = count(/\b(?:document|window)\.addEventListener\(/g), globalRemoves = count(/\b(?:document|window)\.removeEventListener\(/g);
    if (globalAdds > globalRemoves) issues.push({ file: f, kind: "global listener", created: globalAdds, released: globalRemoves });
  }
  return issues;
}

/* ---------------------------------------------------------------- report */

export function audit() {
  const css = CSS.map((f) => {
    const text = read(f), rules = cssRules(text);
    return { file: f, rules: rules.length, duplicates: duplicateSelectors(rules), unscoped: unscopedSelectors(rules),
      hex: (text.replace(/:root\s*\{[\s\S]*?\}/, "").match(HEX) ?? []).length };
  });
  const tokens = fs.existsSync(path.join(ROOT, "styles/sealed-ink-tokens.css")) ? tokenValues(read("styles/sealed-ink-tokens.css")) : {};
  const palette = CONTRAST_PAIRS.filter(([a, b]) => tokens[a] && tokens[b])
    .map(([a, b, min]) => ({ pair: `${a} / ${b}`, ratio: Math.round(contrast(tokens[a], tokens[b]) * 100) / 100, min }))
    .map((p) => ({ ...p, ok: p.ratio >= p.min }));
  const controls = actionInventory([...JS, ...TEMPLATES]);
  return { css, palette, controls, lifecycle: lifecycle(JS) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = audit();
  const summary = {
    css: r.css.map((c) => ({ file: c.file, rules: c.rules, duplicates: c.duplicates.length, unscoped: c.unscoped.length, hex: c.hex })),
    palette: r.palette, actions: r.controls.emitted, actionsWithoutHandler: r.controls.missing, lifecycle: r.lifecycle
  };
  if (process.argv.includes("--detail")) {
    for (const c of r.css) {
      for (const u of c.unscoped) console.log(`UNSCOPED ${c.file}:${u.line} ${u.selector}`);
      for (const d of c.duplicates) console.log(`DUPLICATE ${c.file}:${d.lines.join(",")} ${d.selector}`);
    }
  }
  console.log(JSON.stringify(summary, null, 1));
  if (process.argv.includes("--check")) {
    const bad = r.css.reduce((n, c) => n + c.unscoped.length, 0) + r.palette.filter((p) => !p.ok).length + r.controls.missing.length;
    process.exit(bad ? 1 : 0);
  }
}
