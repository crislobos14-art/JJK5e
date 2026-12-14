/** Animation and aura tables, and pure helpers that pick from them (moved out of jjk5e.js). */

/** Animation sets by theme. proj = projectile (stretch), melee, impact (on target), area (centered), cone, line, buff. */
export const ANIM_THEMES = {
  ce: { proj: "jb2a.energy_strands.range.standard.purple.01", melee: "jb2a.unarmed_strike.magical.01.blue",
    impact: "jb2a.impact.001.blue", area: "jb2a.shatter.blue", cone: "jb2a.energy_strands.range.standard.purple.01",
    buff: "jb2a.energy_strands.complete.blue.01", line: "jb2a.energy_beam.normal.blue.01" },
  physical: { melee: "jb2a.unarmed_strike.physical.01.blue", impact: "jb2a.impact.003.blue", area: "jb2a.ground_cracks.orange.01",
    proj: "jb2a.throwable.launch.cannon_ball.01.black", buff: "jb2a.extras.tmfx.border.circle.outpulse.01.normal" },
  fist: { melee: "jb2a.flurry_of_blows.magical.01.blue", impact: "jb2a.impact.004.blue", area: "jb2a.ground_cracks.orange.01",
    proj: "jb2a.energy_strands.range.standard.purple.01", buff: "jb2a.static_electricity.01.blue" },
  blade: { melee: "jb2a.sword.melee.01.white", impact: "jb2a.melee_generic.slash.01.orange",
    proj: "jb2a.melee_generic.slash.01.orange", area: "jb2a.melee_generic.whirlwind.01.orange", targetOnly: true },
  fire: { proj: "jb2a.fire_bolt.orange", impact: "jb2a.explosion.01.orange", area: "jb2a.fireball.explosion.orange",
    cone: "jb2a.burning_hands.01.orange", line: "jb2a.fire_jet.orange", buff: "jb2a.shield_themed.above.fire.01.orange",
    melee: "jb2a.flames.01.orange" },
  cold: { proj: "jb2a.spell_projectile.ice_shard.blue", impact: "jb2a.impact_themed.ice_shard.blue",
    area: "jb2a.ice_spikes.radial.burst.white", cone: "jb2a.cone_of_cold.blue", line: "jb2a.ray_of_frost.blue",
    buff: "jb2a.shield_themed.above.ice.01.blue" },
  lightning: { proj: "jb2a.chain_lightning.primary.blue", impact: "jb2a.static_electricity.01.blue",
    area: "jb2a.thunderwave.center.blue", line: "jb2a.lightning_bolt.wide.blue", cone: "jb2a.lightning_bolt.wide.blue",
    buff: "jb2a.static_electricity.02.blue", melee: "jb2a.static_electricity.03.blue" },
  water: { proj: "jb2a.energy_beam.normal.blue.01", impact: "jb2a.liquid.splash.blue", area: "jb2a.water_splash.circle.01.blue",
    cone: "jb2a.water_splash.cone.01.blue", buff: "jb2a.liquid.blob.blue" },
  earth: { proj: "jb2a.boulder.toss.02.01.stone.brown", impact: "jb2a.ground_cracks.01.orange", area: "jb2a.ground_cracks.orange.02",
    buff: "jb2a.shield_themed.above.molten_earth.01.orange", melee: "jb2a.impact.ground_crack.orange.01" },
  blood: { proj: "jb2a.bullet.01.orange", impact: "jb2a.claws.200px.red", area: "jb2a.bats.complete.01.red",
    buff: "jb2a.bats.loop.01.red", melee: "jb2a.claws.200px.red" },
  shadow: { proj: "jb2a.eldritch_blast.purple", impact: "jb2a.black_tentacles.dark_purple", area: "jb2a.darkness.black",
    buff: "jb2a.shield_themed.above.eldritch_web.01.dark_purple", summon: "jb2a.smoke.puff.ring.01.white",
    melee: "jb2a.claws.200px.red" },
  void: { proj: "jb2a.overcharged_sphere.01.01.dark_purple", impact: "jb2a.sphere_of_annihilation.200px.purple",
    area: "jb2a.sphere_of_annihilation.600px.purple", line: "jb2a.disintegrate.green", buff: "jb2a.energy_field.01.blue" },
  nature: { proj: "jb2a.spell_projectile.ice_shard.blue", impact: "jb2a.entangle.green", area: "jb2a.vine.complete.nature.group.01.green",
    buff: "jb2a.swirling_leaves" },
  wind: { proj: "jb2a.gust_of_wind.veryfast", impact: "jb2a.side_impact.part.smoke.blue.01", area: "jb2a.whirlwind",
    cone: "jb2a.gust_of_wind.default", line: "jb2a.wind_stream.white", buff: "jb2a.wind_lines.01.01.white" },
  sound: { proj: "jb2a.soundwave.02.blue", impact: "jb2a.soundwave.01.blue", area: "jb2a.thunderwave.center.blue",
    cone: "jb2a.soundwave.02.blue", buff: "jb2a.music_notations.beamed_quavers.blue" },
  star: { proj: "jb2a.celestial_bodies.asteroid.disk.iron.red.01", impact: "jb2a.twinkling_stars.points05.white",
    area: "jb2a.particle_burst.01.star.bluepurple", buff: "jb2a.twinkling_stars.points04.white" },
  gun: { proj: "jb2a.bullet.01.orange", impact: "jb2a.impact.005.orange", area: "jb2a.explosion.01.orange",
    line: "jb2a.lasershot.blue" },
  mind: { proj: "jb2a.magic_missile.purple", impact: "jb2a.dizzy_stars", area: "jb2a.sleep.cloud.01.pink",
    buff: "jb2a.eyes.01.dark_green.few" },
  barrier: { buff: "jb2a.shield.01.complete.01.blue", area: "jb2a.energy_wall", impact: "jb2a.ward.rune.yellow.01" },
  heal: { impact: "jb2a.healing_generic.200px.green", area: "jb2a.cure_wounds.400px.blue", buff: "jb2a.healing_generic.400px.green" },
  curse: { proj: "jb2a.eldritch_blast.purple", impact: "jb2a.toll_the_dead.green.skull_smoke", area: "jb2a.toll_the_dead.green.shockwave" }
};

/** Keywords (technique name, item name, description) that pick the theme. First match wins. */
export const ANIM_RULES = [
  ["heal", /\b(reverse cursed technique|rct|heal(?:s|ing)?|regenerat|restor)/i],
  ["barrier", /\b(barrier|curtain|veil|shield|ward|wall|simple domain|hollow wicker)/i],
  ["void", /\b(limitless|infinity|hollow purple|purple|blue\b|red\b|void|black hole|gravity|antigravity|sphere)/i],
  ["shadow", /\b(ten shadows|shadow|darkness|dark|abyss|shikigami|chimera)/i],
  ["fire", /\b(fire|flame|blaze|blazing|burn|ember|magma|volcan|disaster flames|heat|explosi)/i],
  ["cold", /\b(ice|frost|cold|freez|snow|glacier)/i],
  ["lightning", /\b(lightning|electr|thunder|spark|amber|voltage|plasma)/i],
  ["water", /\b(water|tide|wave|flood|ocean|sea\b|disaster tides|rain)/i],
  ["earth", /\b(earth|rock|stone|boulder|construction|quake|ground)/i],
  ["blood", /\b(blood|crimson|piercing blood|flowing red)/i],
  ["nature", /\b(plant|verdure|vine|root|flower|tree|wood)/i],
  ["wind", /\b(wind|storm|sky|air|gust|tornado|disaster storms)/i],
  ["sound", /\b(sound|voice|song|speech|music|rockstar|melody|scream|roar)/i],
  ["star", /\b(star|moon|celestial|cosmic|meteor|starlight|comet)/i],
  ["gun", /\b(gun|bullet|cannon|missile|shot|fever|pachinko)/i],
  ["mind", /\b(mind|illusion|mirage|fate|laplace|psychic|madness|faceless|charm|paraly)/i],
  ["blade", /\b(sword|blade|cleave|dismantle|slash|cut|shrine|katana|sever|new shadow style)/i],
  ["fist", /\b(fist|punch|divergent|black flash|strike|kick|martial|fa jin|ratio)/i],
  ["curse", /\b(curse|cursed spirit|rot|vermin|disaster|spirit)/i]
];

/** Return a usable Sequencer path, walking down to a parent key for range-based entries. */
export function animPath(file) {
  if (!file) return null;
  if (!file.startsWith("jb2a.") || !globalThis.Sequencer?.Database?.entryExists) return file;
  return Sequencer.Database.entryExists(file) ? file : null;
}

export function damageKind(activity) {
  const types = [...(activity?.damage?.parts ?? [])].flatMap((p) => [...(p.types ?? [])]);
  if (!types.length && activity?.type === "heal") return "healing";
  return types[0] ?? null;
}

/** Same hue, lightness 78 % and saturation at most 70 %: a tint that keeps JB2A's detail readable. */
export function lightHex(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex ?? ""));
  if (!m) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = ((h * 60) + 360) % 360;
  const l0 = (max + min) / 2, s0 = d ? d / (1 - Math.abs(2 * l0 - 1)) : 0;
  const sat = Math.min(0.7, s0), l = 0.78, a = sat * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

/** Limit the sprite footprint to the scene rectangle, independently of the domain rules. */
export function domainVisualSize(scene, { x, y }, gridUnits) {
  const { sceneRect, size } = scene?.dimensions ?? {};
  if (!sceneRect || ![x, y, size, gridUnits, sceneRect.x, sceneRect.y, sceneRect.width, sceneRect.height].every(Number.isFinite)) return 0;
  const edge = Math.min(x - sceneRect.x, y - sceneRect.y,
    sceneRect.x + sceneRect.width - x, sceneRect.y + sceneRect.height - y);
  return Math.max(0, Math.min(gridUnits * size, 2 * edge));
}

export const TMFX_AURAS = {
  zone: { filterType: "glow", filterId: "jjk5e-zone", outerStrength: 5, innerStrength: 0, color: 0x220000, quality: 0.5, padding: 10,
    animated: { color: { active: true, loopDuration: 1200, animType: "colorOscillation", val1: 0x000000, val2: 0xd00000 } } },
  domain: { filterType: "glow", filterId: "jjk5e-domain", outerStrength: 7, innerStrength: 1, color: 0x4b1d6e, quality: 0.5, padding: 12,
    animated: { color: { active: true, loopDuration: 3000, animType: "colorOscillation", val1: 0x2a0a40, val2: 0xa76fd6 } } }
};

export function auraKind(effect) {
  const f = effect?.flags?.jjk5e ?? {};
  if (f.kind === "zone") return "zone";
  if (f.kind === "domain" || f.domainOpen) return "domain";
  return null;
}
