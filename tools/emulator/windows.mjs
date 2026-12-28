/**
 * Draws the windows of the module in the emulator and presses their controls, as a person who tries every button once.
 * The emulator's ApplicationV2 has no DOM of its own: `render` here builds the frame, asks the window for its HTML and
 * runs its hooks, so the real handlers of `DEFAULT_OPTIONS.actions` answer the real buttons.
 */
export function windowDriver(w, { calm, dialogs = 12 } = {}) {
  const doc = w.context.document, api = w.context.foundry.applications.api, App = api.ApplicationV2, apps = new Map();
  Object.assign(App.prototype, {
    async render(options = {}) {
      const first = !this.element?.isConnected;
      if (first) {
        const frame = doc.createElement("div");
        frame.className = [...(this.constructor.DEFAULT_OPTIONS?.classes ?? [])].join(" ");
        frame.innerHTML = '<header class="window-header"></header><section class="window-content"></section>';
        doc.body.append(frame);
        Object.defineProperty(this, "element", { value: frame, writable: true, configurable: true });
      }
      const content = this.element.querySelector(".window-content"), context = await this._prepareContext?.(options) ?? {};
      this._replaceHTML?.(await this._renderHTML?.(context, options), content, options);
      this.rendered = true;
      if (first) await this._onFirstRender?.(context, options);
      await this._onRender?.(context, options);
      apps.set(this.constructor.name, this);
      return this;
    },
    async close() { this.element?.remove(); this.rendered = false; this._onClose?.({}); return this; },
    setPosition(position) { return position; }, _onRender() {}, _onFirstRender() {}, _onClose() {}, bringToFront() {}
  });
  // What a browser and Foundry have, and jsdom does not.
  w.context.window.HTMLElement.prototype.scrollIntoView = function () {};
  w.context.foundry.utils.saveDataToFile = () => {};
  // A form that asks again after a wrong answer would never end with automatic answers.
  let asked = 0;
  const limit = () => { for (const kind of ["confirm", "prompt", "wait"]) {
    if (api.DialogV2[kind].limited) continue;
    const ask = api.DialogV2[kind];
    api.DialogV2[kind] = Object.assign(async (options = {}) => (asked++ > dialogs ? null : ask(options)), { limited: true });
  } };
  const actionsOf = (app) => { const out = {}; for (let C = app.constructor; C && C !== App; C = Object.getPrototypeOf(C)) for (const [key, value] of Object.entries((Object.hasOwn(C, "DEFAULT_OPTIONS") ? C.DEFAULT_OPTIONS : {})?.actions ?? {})) out[key] ??= value; return Object.assign(out, app.options?.actions ?? {}); };
  /** One name for each different control: its action and what it changes, without ids. */
  const nameOf = (el) => [el.dataset.action, ...Object.entries(el.dataset).filter(([key]) => !["action", "id", "uuid", "tooltip", "actor", "item"].includes(key)).map(([, value]) => String(value).slice(0, 14))].join("|");
  /** Presses every control once, the tabs last. Returns { pressed, bad }: a control without a handler, that throws or that never ends. */
  async function pressAll(app, { skip = [] } = {}) {
    const seen = new Set(), bad = {};
    limit();
    for (let turn = 0; turn < 500; turn++) {
      const free = [...app.element.querySelectorAll("[data-action]")].filter((el) => !seen.has(nameOf(el)) && !skip.includes(el.dataset.action));
      const el = free.find((x) => !/tab/i.test(x.dataset.action)) ?? free[0];
      if (!el) break;
      const name = nameOf(el), found = actionsOf(app)[el.dataset.action], handler = found?.handler ?? found;
      seen.add(name);
      if (el.disabled) continue;
      if (typeof handler !== "function") { bad[name] = "no handler"; continue; }
      asked = 0;
      let timer;
      const late = new Promise((done) => { timer = setTimeout(() => done("late"), 5000); });
      try { if (await Promise.race([Promise.resolve(handler.call(app, { preventDefault() {}, stopPropagation() {}, target: el, currentTarget: el }, el)).then(() => "done"), late]) === "late") bad[name] = "never ends"; }
      catch (err) { bad[name] = String(err?.stack ?? err).split("\n").slice(0, 3).join(" "); }
      clearTimeout(timer);
      await calm(8);
      if (!app.element?.isConnected) await app.render({ force: true });
    }
    return { pressed: seen.size, bad };
  }
  return { apps, pressAll, patience: () => { limit(); asked = 0; } };
}
