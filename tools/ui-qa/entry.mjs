/**
 * Browser build of the Node test harness, for the UI quality pass (tools/ui-qa/run.mjs).
 * The module's real scripts render into a real Chrome DOM with the module's real stylesheets.
 * This is not Foundry: core and dnd5e styles are absent, so geometry checks cover the module's own surfaces.
 */
globalThis.setImmediate ??= (fn) => setTimeout(fn, 0);
import { createEnv } from "../../tests/harness/foundry-mock.mjs";
import es from "../../lang/es.json";
import en from "../../lang/en.json";
import techniques from "../../data/jjk5e-techniques.json";
import rules from "../../data/jjk5e-rules.json";

// dnd5e's own type names (Foundry provides them under TYPES); a Spanish stand-in for the check.
const CORE = { TYPES: { Item: { weapon: "Arma", equipment: "Equipo", feat: "Rasgo", class: "Clase", spell: "Conjuro", consumable: "Consumible", tool: "Herramienta", loot: "Botín", container: "Contenedor", race: "Especie", background: "Trasfondo" } } };
const get = (o, k) => String(k).split(".").reduce((a, p) => (a == null ? undefined : a[p]), o);

export async function setup({ lang = "es", settings = {} } = {}) {
  const env = createEnv({ settings });
  const dict = lang === "es" ? es : en;
  const localize = (k) => { const v = get(dict, k) ?? get(en, k) ?? get(CORE, k); return typeof v === "string" ? v : k; };
  Object.assign(env.game.i18n, { lang, has: (k) => typeof (get(dict, k) ?? get(en, k) ?? get(CORE, k)) === "string", localize,
    format: (k, data = {}) => localize(k).replace(/\{(\w+)\}/g, (_, n) => data[n] ?? `{${n}}`) });
  class CharacterActorSheet {}
  class NPCActorSheet {}
  env.game.dnd5e = { applications: { actor: { CharacterActorSheet, NPCActorSheet } } };
  env.game.user.targets = new Set();
  installApplications(env);
  // Documents the hotbar button creates in a real world.
  env.context.CONFIG.Macro = { documentClass: { create: async (data) => ({ ...data, id: "macro" + Math.random().toString(36).slice(2) }) } };
  env.game.macros = [];
  env.game.settings.settings ??= new Map();
  env.context.foundry.utils.saveDataToFile ??= () => {};
  env.game.user.assignHotbarMacro = async () => true;
  const registered = {};
  env.context.foundry.applications.apps = { DocumentSheetConfig: { registerSheet: (doc, scope, cls, opts) => { registered[opts.types[0]] = cls; } } };
  Object.assign(globalThis, { game: env.game, Hooks: env.Hooks, ui: env.context.ui, foundry: env.context.foundry, CONFIG: env.context.CONFIG,
    fromUuid: env.context.fromUuid, fromUuidSync: env.context.fromUuidSync, dnd5e: env.context.dnd5e, ChatMessage: env.context.ChatMessage, canvas: null });
  await import("../../scripts/sealed-ink.mjs");
  await import("../../scripts/sealed-ink-prefs.mjs");
  await import("../../scripts/sealed-ink-events.mjs");
  await env.boot();
  // The self-test needs a real world (scripts/jjk5e-selftest.mjs is not part of this page): its button only has to answer.
  const mod = env.game.modules.get("jjk5e"); if (mod?.api) mod.api.selfTest ??= async () => [];
  return { env, rules: rules.documents ?? rules, techniques: techniques.documents ?? techniques, CharacterActorSheet, NPCActorSheet, registered };
}

/**
 * ApplicationV2 and DialogV2 that put real windows in the page: the module's own _renderHTML/_replaceHTML and
 * dialog content render into an element with the merged DEFAULT_OPTIONS classes and width, then the render hooks fire.
 */
function installApplications(env) {
  const api = env.context.foundry.applications.api;
  const windows = (globalThis.QA_WINDOWS ??= []);
  const stage = () => document.getElementById("stage");
  const mergeOptions = (cls, extra = {}) => {
    const chain = [];
    for (let c = cls; c && c !== Object; c = Object.getPrototypeOf(c)) if (Object.hasOwn(c, "DEFAULT_OPTIONS")) chain.unshift(c.DEFAULT_OPTIONS);
    const out = { classes: [], window: {}, position: {}, actions: {} };
    for (const o of [...chain, extra]) {
      out.classes.push(...(o.classes ?? []));
      Object.assign(out.window, o.window ?? {}); Object.assign(out.position, o.position ?? {}); Object.assign(out.actions, o.actions ?? {});
      for (const [k, v] of Object.entries(o)) if (!["classes", "window", "position", "actions"].includes(k)) out[k] = v;
    }
    return out;
  };
  const frame = (opts, title) => {
    const root = document.createElement("div");
    root.className = ["application", ...new Set(opts.classes)].join(" ");
    const width = Math.min(Number(opts.position?.width) || 520, globalThis.innerWidth - 30);
    root.style.width = width + "px";
    if (Number(opts.position?.height)) root.style.height = Math.min(Number(opts.position.height), 900) + "px";
    root.innerHTML = `<header class="window-header"><h1 class="window-title"></h1></header><section class="window-content"></section>`;
    // Foundry localizes window titles given as keys.
    root.querySelector(".window-title").textContent = env.game.i18n.localize(title ?? opts.window?.title ?? "");
    stage().append(root);
    return root;
  };
  class ApplicationV2 {
    static DEFAULT_OPTIONS = {};
    constructor(options = {}) { this.options = mergeOptions(this.constructor, options); this.rendered = false; this.id = "app-" + Math.random().toString(36).slice(2); }
    get title() { return this.options.window?.title ?? ""; }
    async render(options = {}) {
      const context = (await this._prepareContext?.(options)) ?? {};
      const html = await this._renderHTML(context, options);
      if (!this.element) this.element = frame(this.options, this.title);
      const content = this.element.querySelector(".window-content");
      this._replaceHTML(html, content, options);
      // data-action buttons run the class's actions, as ApplicationV2 does.
      if (!this._qaActions) { this._qaActions = true; this.element.addEventListener("click", (event) => {
        const target = event.target.closest("[data-action]"); const fn = this.options.actions?.[target?.dataset.action];
        if (!fn) return; const handler = typeof fn === "function" ? fn : fn.handler; event.preventDefault();
        Promise.resolve(handler.call(this, event, target)).catch((e) => (globalThis.QA_ERRORS ??= []).push("action " + target.dataset.action + ": " + (e?.stack ?? e)));
      }); }
      this.rendered = true;
      await this._onRender?.(context, options);
      for (const h of ["renderApplicationV2", "render" + this.constructor.name]) env.Hooks.callAll(h, this, this.element, context, options);
      if (!windows.includes(this)) windows.push(this);
      return this;
    }
    _renderHTML() { return ""; }
    _replaceHTML(result, content) { if (typeof result === "string") content.innerHTML = result; else if (result instanceof Node) content.replaceChildren(result); }
    async close() { this.element?.remove(); this.rendered = false; }
    bringToFront() {} setPosition() {} minimize() {} maximize() {} changeTab() {}
  }
  const dialog = (kind) => async (config = {}) => {
    const opts = { classes: ["dialog", ...(config.classes ?? [])], window: config.window ?? {}, position: config.position ?? { width: 480 } };
    const root = frame(opts, config.window?.title);
    const content = root.querySelector(".window-content");
    const form = document.createElement("form"); form.className = "dialog-form standard-form";
    form.innerHTML = typeof config.content === "string" ? config.content : "";
    if (config.content instanceof Node) form.append(config.content);
    const footer = document.createElement("footer"); footer.className = "form-footer";
    const buttons = config.buttons ?? [config.ok ?? { action: "ok", label: "OK" }, ...(kind === "confirm" ? [{ action: "no", label: "No" }] : [])];
    for (const b of buttons) { const el = document.createElement("button"); el.type = "button"; el.dataset.action = b.action ?? "ok"; el.textContent = b.label ?? (kind === "prompt" ? "Confirm" : b.action); if (b.icon) { const i = document.createElement("i"); i.className = b.icon; el.prepend(i, " "); } footer.append(el); }
    form.append(footer); content.append(form);
    const app = { element: root, options: opts, rendered: true, close: async () => root.remove() };
    config.render?.(new Event("render"), app);
    env.Hooks.callAll("renderDialogV2", app, root); env.Hooks.callAll("renderApplicationV2", app, root);
    windows.push(app);
    return null;
  };
  api.ApplicationV2 = ApplicationV2;
  api.DialogV2 = Object.assign(class DialogV2 extends ApplicationV2 {}, { prompt: dialog("prompt"), wait: dialog("wait"), confirm: dialog("confirm"), input: dialog("input") });
}
