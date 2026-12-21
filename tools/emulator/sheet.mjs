/**
 * Render an actor sheet the way Foundry 14 does for the module's hooks: build a dnd5e-6-like sheet element,
 * then fire render<Class> for every class of the sheet's chain (most derived first) down to ApplicationV2.
 * The module's own hooks (Sealed Ink, JJK tab, technique tables, header buttons) then decorate it.
 *
 * The native part is a skeleton (tabs, item lists, header), not dnd5e's real templates: judge what the MODULE adds.
 */
import fs from "node:fs";
import path from "node:path";
import { ROOT, MANIFEST } from "./world.mjs";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function itemRow(i) {
  const uses = i.system?.uses?.max ? `<div class="item-detail item-uses">${i.system.uses.value}/${i.system.uses.max}</div>` : "";
  return `<li class="item" data-item-id="${i.id}" data-entry-id="${i.id}" data-item-name="${esc(i.name)}" data-type="${i.type}">
    <div class="item-row"><div class="item-name item-action" data-action="use"><img class="item-image" alt=""><span class="title">${esc(i.name)}</span></div>${uses}</div></li>`;
}
function list(items, cls = "") { return `<ol class="item-list unlist ${cls}">${items.map(itemRow).join("")}</ol>`; }

function skeleton(doc, actor, cls, tab) {
  const s = actor.system, hp = s.attributes.hp;
  const groups = { inventory: actor.items.filter((i) => ["weapon", "equipment", "consumable", "tool", "loot", "container"].includes(i.type)),
    features: actor.items.filter((i) => ["feat", "race", "background", "class", "subclass"].includes(i.type)),
    spells: actor.items.filter((i) => i.type === "spell") };
  const tabs = [...(cls.TABS ?? [])].map((t) => t.tab ?? t);
  const abilities = Object.entries(s.abilities).map(([k, a]) => `<div class="ability-score" data-ability="${k}"><span class="label">${k.toUpperCase()}</span><span class="mod">${a.mod >= 0 ? "+" : ""}${a.mod}</span><span class="score">${a.value}</span></div>`).join("");
  const body = (t) => {
    if (t === "details") return `<div class="abilities">${abilities}</div><div class="skills">${Object.entries(s.skills).map(([k, sk]) => `<div class="skill" data-key="${k}">${k} ${sk.total >= 0 ? "+" : ""}${sk.total}</div>`).join("")}</div>`;
    if (t === "spells") return `<section class="top"></section><div class="items-list">${list(groups.spells, "spells")}</div>`;
    if (t === "inventory" || t === "features") return `<div class="items-list">${list(groups[t])}</div>`;
    if (t === "effects") return `<ol class="effects-list">${[...actor.effects].map((e) => `<li class="effect" data-effect-id="${e.id}">${esc(e.name)}</li>`).join("")}</ol>`;
    if (t === "jjk") return `<div class="jjk-tab-host"></div>`;
    return "";
  };
  const el = doc.createElement("div");
  el.id = `${cls.name}-Actor-${actor.id}`;
  el.className = `application sheet dnd5e2 actor ${actor.type} standard-form vertical-tabs themed theme-light`;
  el.innerHTML = `<header class="window-header"><h1 class="window-title">${esc(actor.name)}</h1><button type="button" class="header-control fa-solid fa-ellipsis-vertical" data-action="toggleControls"></button></header>
  <section class="window-content"><form class="sheet-body">
    <header class="sheet-header"><div class="portrait"></div><div class="name"><h1 class="document-name">${esc(actor.name)}</h1></div>
      <div class="meter-group"><div class="meter hit-points"><span class="label">HP</span><span class="value">${hp.value}</span> / <span class="max">${hp.max}</span>${hp.temp ? ` <span class="temp">+${hp.temp}</span>` : ""}</div></div>
      <div class="ac"><span class="value">${s.attributes.ac.value}</span></div><div class="proficiency">+${s.attributes.prof}</div></header>
    <nav class="tabs tabs-right" data-group="primary">${tabs.map((t) => `<a class="item control${t === tab ? " active" : ""}" data-action="tab" data-group="primary" data-tab="${t}"><span>${t}</span></a>`).join("")}</nav>
    <section class="tab-body">${tabs.map((t) => `<section class="tab ${t}${t === tab ? " active" : ""}" data-tab="${t}" data-group="primary">${body(t)}</section>`).join("")}</section>
  </form></section>`;
  return el;
}

/** The sheet class the module registered for this actor type, else dnd5e's own. */
export function sheetClass(world, type, { sealed = true } = {}) {
  const entries = Object.values(world.context.CONFIG.Actor.sheetClasses?.[type] ?? {});
  return (sealed && entries.find((e) => e.cls?.jjkSealedInk)?.cls) || entries.find((e) => e.id?.startsWith("dnd5e."))?.cls;
}

/** Render `actor`'s sheet into the world's document. Returns { app, element, hooks, errors }. */
export async function renderSheet(world, actor, { tab = "details", sealed = true } = {}) {
  const Cls = sheetClass(world, actor.type, { sealed });
  if (!Cls) throw new Error(`No sheet class registered for ${actor.type}`);
  const app = new Cls({ document: actor, tab });
  const element = skeleton(world.document, actor, Cls, tab);
  world.document.body.append(element);
  Object.assign(app, { element, rendered: true, window: { title: actor.name } });
  const mark = { errors: world.errors.length, log: world.log.length };
  const hooks = [];
  for (let c = Cls; c && c.name; c = Object.getPrototypeOf(c)) {
    hooks.push(`render${c.name}`);
    try { world.Hooks.callAll(`render${c.name}`, app, element, { actor, tab }, { isFirstRender: true }); } catch (e) { world.errors.push(e); }
    if (c.name === "ApplicationV2") break;
  }
  await world.settle();
  await new Promise((r) => setTimeout(r, 20));
  await world.settle();
  const errors = [...world.errors.slice(mark.errors).map((e) => e?.stack ?? String(e)), ...world.log.slice(mark.log).filter((l) => l.level === "error").map((l) => l.text)];
  return { app, element, hooks, errors };
}

/** Render every tab of the sheet into one HTML page with the module's CSS. Returns the file path. */
export async function writeSheetPreview(world, actor, outFile, { sealed = true } = {}) {
  const Cls = sheetClass(world, actor.type, { sealed });
  const tabs = [...(Cls.TABS ?? [])].map((t) => t.tab ?? t);
  const parts = [];
  const errors = [];
  for (const tab of tabs) {
    const r = await renderSheet(world, actor, { tab, sealed });
    parts.push(`<h2 class="emu-tab">${tab}</h2>${r.element.outerHTML}`);
    errors.push(...r.errors);
    r.element.remove();
  }
  const rel = (p) => path.relative(path.dirname(path.resolve(outFile)), path.join(ROOT, p)).split(path.sep).join("/");
  const page = `<!DOCTYPE html><html lang="${world.game.i18n.lang}"><head><meta charset="utf-8"><title>${esc(actor.name)} — JJK5e emulator</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>/* Stand-in for Foundry/dnd5e core CSS. :where() keeps it below the module's own rules. */
body{background:#1b1622;margin:0;padding:16px;font-family:Signika,system-ui,sans-serif;color:#ddd}
.emu-note,.emu-tab{max-width:1000px;margin:12px auto 6px;font:600 13px system-ui;opacity:.75;text-transform:uppercase;letter-spacing:.08em}
:where(.application){max-width:1000px;margin:0 auto 24px;background:#e9e3d6;color:#191813;border:1px solid #444;border-radius:6px;overflow:hidden}
:where(.window-header){display:flex;align-items:center;gap:8px;padding:4px 8px;background:#191813;color:#eee}
:where(.window-title){font-size:14px;margin:0;flex:1}
:where(.sheet-header){display:flex;gap:16px;align-items:center;padding:8px}
:where(nav.tabs){display:flex;gap:6px;padding:6px 8px;border-bottom:1px solid #999}
:where(nav.tabs .item.active){font-weight:700;text-decoration:underline}
:where(.tab){display:none;padding:8px}:where(.tab.active){display:block}
:where(.abilities){display:flex;gap:8px}:where(.ability-score){display:flex;flex-direction:column;align-items:center;border:1px solid #999;padding:4px 8px}
:where(.item-list){list-style:none;margin:0;padding:0}:where(.item-row){display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid #ccc}
</style>
${MANIFEST.styles.map((s) => `<link rel="stylesheet" href="${rel(s)}">`).join("\n")}</head>
<body><p class="emu-note">${esc(actor.name)} · ${Cls.name} · Foundry ${world.profile.foundry} · dnd5e ${world.profile.dnd5e}. The native sheet is a skeleton; what matters is what the module adds.</p>
${parts.join("\n")}</body></html>`;
  fs.mkdirSync(path.dirname(path.resolve(outFile)), { recursive: true });
  fs.writeFileSync(outFile, page);
  return { file: path.resolve(outFile), errors, tabs };
}
