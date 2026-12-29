/**
 * JJK5e — limits and choices the table used to keep in mind (3.30): once per turn or round, extra reactions for one
 * feature, the size of a guarding tool, Piercer, Durable, the death saves of Shears of Three Fates. Pure functions:
 * plain data in, plain data out. scripts/jjk5e-limit-wiring.mjs connects them to Foundry.
 */

const turn = (extra = {}) => ({ per: "turn", n: 1, ...extra }), round = (extra = {}) => ({ per: "round", n: 1, ...extra });
/**
 * Uses the rules cap, by activity id. `group` is shared by several activities of the item ("one of the following");
 * `target` counts each creature on its own. Electric Energy, Marcado and Blood Burst keep their own older counters.
 */
export const USE_LIMITS = Object.freeze({
  // Techniques
  hWdEU61tFCDYEOJ5: turn(), qxwr7MCLQF64tLOc: turn(), ouA0eQeNTPbAg5Zb: turn(), haVK6Y2XrWnA1sBw: turn(), r345egQt42krWnAD: turn(),
  mPzLOB6LwDMub0oR: turn(), zWZRzJ7xwCIZO67r: turn(), gZAPVoQZiZ4rkhTu: turn(), G0keUGeOLwqn2zt8: turn(),
  JVgDGXhMR3fNB5BQ: turn({ group: "spray" }), juuzoROFZzMH1knm: turn({ group: "spray" }),
  NmXVtv6gLY8sVL2e: turn(), "6n7ztqbNWA03K4hw": turn(), A9PRkjaMadqhfm1a: turn(), "11e01xD5dgvWWq2W": turn(), V7fED709mCReQflf: turn(),
  plhNIcwccxFsLMJP: turn(), l71aF9Qo5eXCITwG: turn({ group: "digestion" }), QYRnTygBGHGnzYOb: turn({ group: "digestion" }), DigestionSpeed01: turn({ group: "digestion" }), DigestionGuard01: turn({ group: "digestion" }), DigestionHurry01: turn({ group: "digestion" }),
  Ax6kkdh9ljdOKEzP: turn({ group: "bomb" }), LivingBombTiny01: turn({ group: "bomb" }), LivingBombSmall1: turn({ group: "bomb" }), LivingBombLarge1: turn({ group: "bomb" }),
  ZeEZxJQIvCJbhNXh: turn(), BbMsDIlRoSMylz1C: turn(), NkfJzYQfdGx0r59c: turn(), WM0j8F1YA0qCZcLT: turn(),
  // Twice when the user has not moved since its last turn.
  wqNmo3B5pwpFvfao: turn({ n: 2 }),
  D941KeaQof2fVEWL: round({ group: "prowess" }), nRz5TtM7pnHLQl3u: round({ group: "prowess" }), Qf6ypgza9y6wPskF: round({ group: "prowess" }),
  wC1Gs0wUW6UEk2BI: turn(),
  "7I2bFGdGpPZaTmFh": round(), T9ncbeSRuf9g99Ja: round(), IeeSqAIKV25sYw2C: round({ target: true }), "9WjeHauKpt0kOIgs": round({ target: true }),
  LibkVXhrWQuBNhX9: round({ target: true }), ETOPgLOKqEaLcAOg: round({ target: true }),
  // Cursed tools: the second attack of the Dragonfly Knuckles.
  UL6cfwtLabFHAFaK: turn(),
  // Feats
  OAalhcbCD5UTCA78: turn(), ZIfIXZTAqUmXmR9u: turn(), DNKYEefgorqt0CC3: turn(), gCstaBNOw05DrClZ: turn(), Vw8ulIM7DOVsFGQy: turn(),
  "9uxA45C9ZGg2cRX2": turn(), "5eTNqTjccswcW8MH": turn(), SkirmishRedSave1: turn(), SkirmishRedDmg01: turn(), jtwAr9qjqwfeHwW5: turn(), jhXeoMft6mfwjmwu: turn(),
  E2691k5Yf4n2s6Mo: turn({ group: "restoration" }), goucRF7q8lO8Eqfq: turn({ group: "restoration" }), LgfKAKNtRpT2rQAi: turn({ group: "restoration" }),
  vXJ7VUUI2HuWUNSd: turn({ group: "claw" }), aP7sv8u8JpsgokPZ: turn({ group: "claw" }), zzIU25oDtaB1Ikmh: turn(), zfcCJEgwCu4K3hYx: turn(), aA7NdoeFhaEe1XXe: turn(),
  fLz0HrhMYVdW03nQ: round(), "9r9Gu8ca9eKKN6xk": round(), LVL4VC62KVY6gFsb: round(), Jd57kaNpTBURdDFd: round({ group: "destined" }), DestinedOneSave1: round({ group: "destined" }),
  // Class features and cursed tools
  xn3NjuJcSAg2sDW9: round(),
  MumDhe0oyfjknxBO: turn({ group: "front" }), EZjfah4mPFVna7fo: turn({ group: "front" }), "3CTgd7Tu4jARbzaT": turn({ group: "front" }),
  PeWX3XacVt63a86H: turn(), "3BclauINRlQQM2t9": turn(), nSeaBPbKQZk2eVVQ: turn(),
  // 3.32: found by reading every "once per turn" of the manuals again. Wing King Imitation shoots three lines as its one free action.
  "2cUDqkMm4IqTNfDG": turn(), yeV8F2czuJFM8Ed2: turn(), v9ss24w8aOAbQREB: turn(), "6Y20vzbRskj57gj8": turn(), ahsdDDLy7vI1nanY: turn(), AetherSplitCube1: turn({ target: true }), uOweOCwhKYX1KgkR: turn(),
  VUfvQg06LTflb0f5: turn({ n: 3 }),
  // 3.56: «You can spend 1 CE to gain an additional reaction each round» (Combat IQ).
  SiejWGgxs13QdBxS: round(),
  // 3.57: «you can launch up to two Sound Blasts […] At 11th level you can make up to three»: the first one is the action (Jacked Audio).
  QZslfH06BotZdDRL: turn({ levels: { 11: 2 } }),
  // 3.65: Soul Awareness, «once per turn».
  SoulTouchNextAt1: turn(), SoulHarmReadyAt1: turn(), SoulHarmReadyAt2: turn(),
  piercer: turn()
});
/** Uses that take the place of one attack of the Attack action: they spend an attack, not an action (3.32). */
export const REPLACES_ATTACK = Object.freeze(new Set(["r345egQt42krWnAD", "MnsCHVI8HS7kbXrd", "651MhZdeI7xhonCW", "BiUJjyUJ5oqD5tRp", "4paFjPNu3b466ZR7", "v9ss24w8aOAbQREB", "6Y20vzbRskj57gj8", "ahsdDDLy7vI1nanY",
  "fLz0HrhMYVdW03nQ", "QzFDMV0IXGLPeejj"]));
/** Where a use is counted: one entry per limit and, when it is per creature, per target. */
export function limitKeys(activityId, itemId, targets = []) {
  const rule = USE_LIMITS[activityId];
  if (!rule) return [];
  const base = `${itemId}|${rule.group ?? activityId}`;
  return rule.target ? targets.map((uuid) => `${base}|${String(uuid).replaceAll(".", "_")}`) : [base];
}
/** Targets (or the limit itself) already used up in this turn or round. `now` is { turn, round }; null out of combat. */
export function limitSpent(activityId, itemId, used, now, targets = [], level = 0) {
  const rule = USE_LIMITS[activityId], stamp = rule && now?.[rule.per];
  if (!stamp) return [];
  const most = Object.entries(rule.levels ?? {}).reduce((n, [from, more]) => (level >= Number(from) ? more : n), rule.n);
  const keys = limitKeys(activityId, itemId, targets);
  return keys.map((key, i) => (used?.[key]?.at === stamp && used[key].n >= most ? (rule.target ? targets[i] : key) : null)).filter(Boolean);
}
/** The ledger after one more use: old turns and rounds drop out, so it never grows. */
export function limitAdd(activityId, itemId, used, now, targets = []) {
  const rule = USE_LIMITS[activityId], stamp = rule && now?.[rule.per];
  if (!stamp) return null;
  const out = Object.fromEntries(Object.entries(used ?? {}).filter(([, row]) => row?.at === now.turn || row?.at === now.round));
  for (const key of limitKeys(activityId, itemId, targets)) out[key] = { at: stamp, n: (out[key]?.at === stamp ? out[key].n : 0) + 1 };
  return out;
}

/** Reactions a feature adds for one use only: Boogie Down (Boogie, 2) and Tool Mastery (Combat Tool Improvement, 1). */
export const EXTRA_REACTIONS = Object.freeze([
  { feature: "Boogie Down", n: 2, technique: "Boogie Woogie" },
  { feature: "Tool Mastery", n: 1, activities: ["akoyaBelu1j40XNt", "XfNxQcO26sDUAC0J"] },
  // «You gain one extra action and reaction»: any reaction, while the effect lasts.
  { feature: "Flowing Red Scale: Stack", n: 1, effect: true },
  // «additional reactions equal to half of your proficiency bonus (rounded up) […] At 18th level […] equal to your proficiency bonus.»
  { feature: "Quick Inversion", byProficiency: 18, activities: ["PGfjGscigHI5RyTB"] },
  // «a number of additional reactions equal to your Cursed Energy modifier that can only be used to mark other creatures»
  { feature: "Effective Marking", byCE: true, activities: ["No9KmbGtcneLQgGi"] },
  // «At the cost of one CE, […] use the reactions from effective markings for other purposes»: from the same ones, once the ordinary reaction is gone.
  { feature: "Comet Reactions", pool: "Effective Marking", byCE: true, any: true, after: true, pays: 1 }
]);
/** How many of those reactions somebody has each round. Pure. */
export const extraReactionsOf = (rule, actor, ce = 0) => {
  if (rule?.byCE) return Math.max(0, Math.floor(Number(ce) || 0));
  const prof = Number(actor?.system?.attributes?.prof) || 2, level = Number(actor?.system?.details?.level) || 1;
  return rule?.byProficiency ? (level >= rule.byProficiency ? prof : Math.ceil(prof / 2)) : rule?.n ?? 0;
};
/** `has`: the actor owns that feature. `active`: an effect with that name is on the actor. */
export const extraReactionRule = (activityId, flags, has, active = () => false) => EXTRA_REACTIONS.find((r) => r.effect ? active(r.feature) : has(r.feature) &&
  (r.any || (r.activities ? r.activities.includes(activityId) : flags?.technique === r.technique && !!flags.tokenSwap?.[activityId]))) ?? null;

/** Combat Tool Improvement by the size of the tool; Tool Mastery adds +1 AC and one die; the tool's own bonuses count. */
export const TOOL_SIZES = Object.freeze({ tiny: [1, 1, 4], sm: [2, 2, 4], med: [3, 2, 6], lg: [4, 2, 8], huge: [5, 2, 10] });
export function toolGuard(size, { mastery = false, ac = 0, damage = 0 } = {}) {
  const [bonus, dice, die] = TOOL_SIZES[size] ?? TOOL_SIZES.med, extra = Math.max(0, Math.floor(Number(damage) || 0));
  return { ac: bonus + (mastery ? 1 : 0) + Math.max(0, Math.floor(Number(ac) || 0)), formula: `${dice + (mastery ? 1 : 0)}d${die}${extra ? ` + ${extra}` : ""}` };
}

/** Faster Throws: these body parts of Self-Destruction may take an action or a bonus action. */
export const THROW_CHOICE = Object.freeze({ feature: "Faster Throws", activities: ["lEBikCWWNICLhYT8", "NU0xajTEMJzTa0in", "c0cqZN6p0L2MLGKd"] });
/** The type to use without asking: the only one left this turn. "ask" when both are, null when neither is. */
export const throwType = ({ action, bonus }) => (action && bonus ? "ask" : action ? "action" : bonus ? "bonus" : null);

/** Durable: a Hit Die restores at least twice the Constitution modifier, and never less than 2. */
export const durableHitDie = (part, con) => `max(${Math.max(2, 2 * (Number(con) || 0))}, ${part})`;

/** Piercer: the die worth rerolling (the lowest against its own average), or null when every die is above average. */
export function piercerDie(dice) {
  const low = dice.map((d, i) => ({ ...d, i })).filter((d) => d.faces > 1 && d.value <= d.faces / 2);
  return low.sort((a, b) => a.value / a.faces - b.value / b.faces)[0]?.i ?? null;
}

/** Shears of Three Fates: a plain d20 each turn. 10 or more succeeds; a natural 1 is two failures, as in any death save. */
export function fateSave(count, d20) {
  const fails = d20 >= 10 ? 0 : d20 === 1 ? 2 : 1;
  const next = { success: (Number(count?.success) || 0) + (fails ? 0 : 1), failure: Math.min(3, (Number(count?.failure) || 0) + fails) };
  return { ...next, fails: next.failure - (Number(count?.failure) || 0), end: next.failure >= 3 ? "death" : next.success >= 3 ? "free" : null };
}

/** How far a shape moves: `feet` along one of eight directions ("n", "ne"…), in pixels. */
export function compassStep(direction, feet, pixelsPerFoot) {
  const y = /^n/.test(direction) ? -1 : /^s/.test(direction) ? 1 : 0, x = /e$/.test(direction) ? 1 : /w$/.test(direction) ? -1 : 0;
  const by = Math.max(0, Number(feet) || 0) * pixelsPerFoot;
  return { x: Math.round(x * by), y: Math.round(y * by) };
}
