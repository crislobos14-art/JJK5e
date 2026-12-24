/**
 * JJK5e — per-activity effect choreography (pure data + lookup, tested).
 *
 * A choreography replaces the generic "sigil at the caster, one shape at the targets" for activities
 * that deserve their own staging. Each moment is a list of steps:
 *   { shape, at: "source" | "target" | "between" | "area", delay (ms), scale | size (grid units),
 *     color, below }
 * Moments:
 *   cast — the usage card (Midi or native). "target" steps play on the card's targets.
 *   hit / miss — one attack result against one target.
 *   area — the template or Region the activity placed ("area" steps play at its centre, sized to it).
 * Shapes are white-ink webm files in effects/ tinted by Sequencer, so one file serves light and dark.
 */

export const LIGHT = "#fff6c8";   // the technique's own colour (FX_TABLE)
export const DAWN = "#ffd27a";    // warmer light for impacts
export const DARK = "#3a1f5c";    // reversal: deep violet ink
export const DUSK = "#7b5cc4";    // the edge of the dark, readable on dark maps
export const SICK = "#d8f06a";    // Irradiated Light

const S = (shape, at, extra = {}) => ({ shape, at, delay: 0, ...extra });

/** Light Construct and Dark Construct strikes share a staging; only the ink changes. */
const strike = (main, edge) => ({
  cast: [S("sigil", "source", { color: main, scale: 1.5, below: true })],
  hit: [
    S("slash", "target", { color: main, scale: 1.7 }),
    S("flare", "target", { color: edge, scale: 1.3, delay: 110 }),
    S(main === LIGHT ? "stars" : "smoke", "target", { color: edge, scale: 1.2, delay: 240, below: main !== LIGHT })
  ],
  miss: [S("streak", "between", { color: main })]
});

const lightBeam = {
  cast: [S("flare", "source", { color: LIGHT, scale: 1.2 })],
  hit: [
    S("beam", "between", { color: LIGHT }),
    S("flare", "target", { color: DAWN, scale: 1.6, delay: 260 }),
    S("burst", "target", { color: LIGHT, scale: 1.3, delay: 300 })
  ],
  miss: [S("beam", "between", { color: LIGHT, missed: true })]
};

const rainOfLight = {
  cast: [S("sigil", "source", { color: LIGHT, scale: 1.7, below: true }), S("rise", "source", { color: LIGHT, scale: 1.3, delay: 120 })],
  area: [S("rain", "area", { color: LIGHT, delay: 150 }), S("ring", "area", { color: DAWN, below: true, delay: 650 })],
  target: [S("flare", "target", { color: DAWN, scale: 1.1, delay: 700 })]
};

export const CHOREO = {
  // Light Constructs: forming the bar, the strike/throw, the beam (6th level).
  S6EdYAtrPkgs1rHd: { cast: [S("rise", "source", { color: LIGHT, scale: 1.5 }), S("flare", "source", { color: LIGHT, scale: 1.1, delay: 300 })] },
  LightCantrip0001: { cast: [S("flare", "source", { color: LIGHT, scale: 1.3 })] },
  LWbfaI1BvAmLEHo5: strike(LIGHT, DAWN),
  LightBeamAct0001: lightBeam,
  IF6ShpMab1LGYOdF: lightBeam,                                   // Hyperspeed: Light Beam
  // Light Techniques.
  DoKKYxnV31QiXUSk: rainOfLight,
  OtKbgunrTjifi2uE: rainOfLight,
  dVjIsbJKfQ0R0yOC: {                                            // Dark of Dawn: a blinding flash, then the dark settles
    cast: [S("flare", "source", { color: LIGHT, scale: 3.2 }), S("ring", "source", { color: DAWN, scale: 2.6, below: true, delay: 120 })],
    area: [S("wave", "area", { color: LIGHT, delay: 200 })],
    target: [S("smoke", "target", { color: DARK, scale: 1.4, below: true, delay: 450 })]
  },
  // Dark Constructs and the vortex.
  "7B4chJWglItc6EQW": { cast: [S("smoke", "source", { color: DARK, scale: 1.6, below: true }), S("rise", "source", { color: DUSK, scale: 1.3, delay: 200 })] },
  "2gksxrFeEWdqmcnT": strike(DARK, DUSK),
  z0ZuXBlsQJj8QDH1: {
    cast: [S("smoke", "source", { color: DARK, scale: 1.8, below: true })],
    area: [S("vortex", "area", { color: DARK, below: true, delay: 100 }), S("vortex", "area", { color: DUSK, scale: 0.6, delay: 250 })],
    target: [S("crack", "target", { color: DUSK, scale: 1.1, delay: 600 })]
  },
  HYyYEzjQxtbFtOSu: { cast: [S("vortex", "source", { color: DUSK, scale: 1.6 })], target: [S("vortex", "target", { color: DARK, scale: 1.2, below: true })] },
  DarkVortexAbsorb: { cast: [S("vortex", "source", { color: DARK, scale: 1.3, below: true }), S("ring", "source", { color: DUSK, scale: 1.4, delay: 150 })] },
  // Maximum: Light Speed — a line of light from the caster through every target.
  tW4lM8f36bJueMrg: {
    cast: [S("flare", "source", { color: LIGHT, scale: 1.8 })],
    target: [S("streak", "between", { color: LIGHT, delay: 120 }), S("burst", "target", { color: DAWN, scale: 1.4, delay: 380 })]
  },
  BGCv2fqxUr3ijgOo: { cast: [S("streak", "source", { color: LIGHT, scale: 1.4 })], target: [S("flare", "target", { color: DAWN, scale: 1.1 })] },
  // Reverse Transcendence.
  uGMRYbw6JHekj9j3: { cast: [S("flare", "source", { color: LIGHT, scale: 1.4 })], target: [S("streak", "between", { color: LIGHT }), S("flare", "target", { color: DAWN, scale: 1.6, delay: 220 })] },
  "4wGVlzePJGLw8ttL": { cast: [S("flare", "source", { color: LIGHT, scale: 3 }), S("wave", "source", { color: DAWN, scale: 3, delay: 150 })], target: [S("burst", "target", { color: LIGHT, scale: 1.3, delay: 400 })] },
  // ████ and Dark: Darkness.
  "8LJXdv7in6ukvTx8": { cast: [S("smoke", "source", { color: DARK, scale: 1.4, below: true })], area: [S("smoke", "area", { color: DARK, below: true })] },
  // Feats of the technique.
  SKpJVsos3ZgxNpZu: { cast: [S("flare", "source", { color: LIGHT, scale: 1.3 })], target: [S("flare", "target", { color: DAWN, scale: 1.1, delay: 80 })] },   // Dazzling Glare
  DazzlingGlareDmg: { cast: [S("flare", "source", { color: LIGHT, scale: 1.3 })], target: [S("burst", "target", { color: DAWN, scale: 1.2, delay: 120 })] },
  LightShieldAct01: { cast: [S("rise", "source", { color: LIGHT, scale: 1.4 }), S("ring", "source", { color: DAWN, scale: 1.3, below: true, delay: 150 })] },    // Defensive Constructs
  LightPanelAct001: { cast: [S("rise", "source", { color: LIGHT, scale: 1.2 })], area: [S("frames", "area", { color: LIGHT })] },
  OA3Xx0b7iRQsgfhr: {                                            // Light Speed Versatility: the bonus-action Light Speed
    cast: [S("flare", "source", { color: LIGHT, scale: 1.4 })],
    target: [S("streak", "between", { color: LIGHT, delay: 100 }), S("burst", "target", { color: DAWN, scale: 1.2, delay: 330 })]
  },
  // Irradiated Light: the target glows a sickly yellow.
  W7hC5ELSyxOqFha5: { cast: [], target: [S("rise", "target", { color: SICK, scale: 1.3 }), S("stars", "target", { color: SICK, scale: 1.1, delay: 220 })] }
};

/** The activity id behind an activity, its uuid or a bare id (pure). */
export function activityKey(activity) {
  if (!activity) return null;
  if (typeof activity === "string") return activity.split(".").pop() || null;
  return activity.id ?? (activity.uuid ? String(activity.uuid).split(".").pop() : null);
}

/** The choreography for an activity, or null (pure, tested). */
export function choreoFor(activity) {
  const key = activityKey(activity);
  return (key && Object.hasOwn(CHOREO, key)) ? CHOREO[key] : null;
}

/** True when the activity has its own staging for that moment (pure, tested). */
export function hasMoment(activity, moment) {
  const c = choreoFor(activity);
  return !!(c && Array.isArray(c[moment]) && c[moment].length);
}

/** The steps for one moment, delays clamped to 0–3000 ms (pure, tested). */
export function stepsFor(activity, moment) {
  const c = choreoFor(activity);
  return (c?.[moment] ?? []).map((s) => ({ ...s, delay: Math.max(0, Math.min(3000, Number(s.delay) || 0)) }));
}

/** The sound a staged step makes (pure, tested): light shapes have their own, the dark folds in. One per shape and moment. */
export const STEP_SOUNDS = ["beam", "rain", "streak", "flare", "dark"];
export function soundFor(step) {
  if (!step) return null;
  if (["beam", "rain", "streak", "flare"].includes(step.shape)) return step.shape;
  if (["smoke", "vortex"].includes(step.shape) && [DARK, DUSK].includes(step.color)) return "dark";
  return null;
}
export function soundSteps(steps = []) {
  const seen = new Set(), out = [];
  for (const s of steps) {
    const name = soundFor(s);
    if (name && !seen.has(name)) { seen.add(name); out.push({ name, delay: Math.max(0, Number(s.delay) || 0) }); }
  }
  return out;
}
