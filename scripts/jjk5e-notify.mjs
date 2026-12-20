// 3.1: avisos de JJK sin repeticiones. El mismo aviso (mismo tipo y texto) dentro de la ventana de tiempo no abre
// otra notificación: se cuenta en la que ya está visible («(×3)») cuando Foundry permite actualizarla.
// Los avisos permanentes y los distintos se muestran siempre.
export const NOTIFY_WINDOW_MS = 4000;

/**
 * @param {() => object} sink  Devuelve ui.notifications (se lee en cada llamada, porque ui se crea tarde).
 * @param {{ windowMs?: number, now?: () => number }} [options]
 */
export function createNotifier(sink, { windowMs = NOTIFY_WINDOW_MS, now = () => Date.now() } = {}) {
  const recent = new Map();
  function send(level, message, options) {
    const target = sink?.();
    const show = target?.[level];
    if (typeof show !== "function") return null;
    const time = now();
    for (const [key, entry] of recent) if (time - entry.at > windowMs) recent.delete(key);
    const key = level + "\u0000" + String(message);
    const previous = recent.get(key);
    if (previous && !options?.permanent) {
      previous.count += 1;
      previous.at = time;
      try {
        if (previous.note && typeof target.update === "function") {
          target.update(previous.note, { message: `${message} (×${previous.count})` });
        }
      } catch { /* the first notice is still on screen */ }
      return previous.note;
    }
    const note = show.call(target, message, options);
    if (!options?.permanent) recent.set(key, { at: time, count: 1, note });
    return note;
  }
  return {
    info: (message, options) => send("info", message, options),
    warn: (message, options) => send("warn", message, options),
    error: (message, options) => send("error", message, options),
    /** Avisos agrupados ahora mismo (diagnóstico y pruebas). */
    pending: () => recent.size
  };
}

/**
 * Vista de `ui` para un módulo: igual que el ui global, salvo `notifications.info/warn/error`, que agrupan repeticiones.
 * Lee `root.ui` en cada acceso, porque Foundry lo crea después de cargar los módulos.
 */
export function jjkUI(root = globalThis, options) {
  const notices = createNotifier(() => root.ui?.notifications, options);
  const notifications = new Proxy({}, {
    get(_, prop) {
      if (prop === "info" || prop === "warn" || prop === "error") return notices[prop];
      const real = root.ui?.notifications;
      const value = real?.[prop];
      return typeof value === "function" ? value.bind(real) : value;
    },
    has: (_, prop) => prop in (root.ui?.notifications ?? {})
  });
  return new Proxy({}, {
    get(_, prop) {
      if (prop === "notifications") return root.ui?.notifications ? notifications : undefined;
      return root.ui?.[prop];
    },
    has: (_, prop) => prop in (root.ui ?? {}),
    set(_, prop, value) { if (root.ui) root.ui[prop] = value; return true; }
  });
}
