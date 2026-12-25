/** What run.mjs and resize.mjs share: the windows of the module and the geometry check that runs inside the page. */
// chooseTechnique, configureMaximumOutput, openInsectStorage and levelUp need compendium data, an Insect Storage
// summon or dnd5e's AdvancementManager, which this page does not have: they stop at their own guard, by design.
export const APPS = ["openPanel", "chooseCEAbility", "configureCreativity", "openSummons",
  "openVowManager", "openBreakthroughs", "recordManualBreakthroughs", "openGMStart", "openGMDashboard",
  "showIntegrationDiagnostics", "pointBuy", "openVows", "openCareer", "openTransfigReserve", "openSpiritReserve",
  "openDomainHUD", "openBarriers", "openReversals", "openGMGrant", "createCharacterWizard", "openOptionalRules"];
// 3.41: windows that only a menu or a setting opens, and everything the emulator saw (tools/emulator/surfaces.mjs).
APPS.push("toggleMenu", "techniqueBuilder", "generateMission", "fallDamage", "createVow", "customizeShikigami", "setup.openSetup", "setup.openHealth", "inspector.openInspector", "actorInspector.openActorInspector", "monitor.openMonitor", "monitor.openUpgrades");

export function inspect() {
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
    // A box of its own that scrolls sideways brings it back into sight.
    const sideways = (() => { for (let e = n.parentElement; e && e !== target; e = e.parentElement) if (["auto", "scroll"].includes(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && !e.matches(".window-content")) return true; return false; })();
    if (!sideways && (r.right > win.right + 1 || r.left < win.left - 1)) out.push({ kind: "outside-window", where: where(n), px: Math.round(Math.max(r.right - win.right, win.left - r.left)) });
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
  // Only what is seen of each: a control half scrolled out does not cover the footer below.
  const shown = (n) => { const r = n.getBoundingClientRect(), o = { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
    for (let e = n.parentElement; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.overflowX === "visible" && cs.overflowY === "visible") continue;
      const b = e.getBoundingClientRect(); o.left = Math.max(o.left, b.left); o.right = Math.min(o.right, b.right); o.top = Math.max(o.top, b.top); o.bottom = Math.min(o.bottom, b.bottom); }
    return o; };
  for (let i = 0; i < buttons.length; i++) for (let j = i + 1; j < buttons.length; j++) {
    const a = shown(buttons[i]), b = shown(buttons[j]);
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
