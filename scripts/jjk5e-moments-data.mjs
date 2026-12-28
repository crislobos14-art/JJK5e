/**
 * JJK5e — when each reaction can be used (3.57). One row for each activity of the module that answers something, read by
 * jjk5e-reactions.mjs. The key is the id of the activity, so that the copies that are already on a sheet use it too.
 *
 *   on      the moments that call it:
 *             aimed    an attack is declared against somebody       hit / missed   the result of that attack
 *             saving   somebody has to make a saving throw          saved          that throw is made
 *             hurt     somebody has lost hit points                 down           somebody falls to 0
 *             energy   somebody uses cursed energy                  domain         a domain opens
 *             turn     the turn of somebody starts                  near           somebody moves next to its owner
 *             teleport somebody is moved by a teleport              focus          its owner fails a save to concentrate
 *   who     whose moment it is: "self" (as when nothing is said), "other", "any", "mine" (its owner is who acts), "roller" (another
 *           creature has made that roll) "own" (what is done to its owner, and the attacks of its owner) or "killer" (its owner took the last hit points), or "mount" (what its owner rides)
 *   feet    how far; `to: "subject"` measures to whoever suffers it instead of to whoever does it
 *   sees    its owner has to see that creature
 *   melee, ranged, weapon, technique, attack, types, shape, ability, ok, sure     what the moment has to be like
 *   marked  the creature has that effect, or one of that technique, from its owner
 *   until   the last level of its owner that uses it (a later level has another activity)
 *   during (how the name of an effect of its owner begins), domain (its owner's domain is open)     what its owner needs
 *   aim     whom the activity targets: "source" or "subject"
 *   then    what it does to that moment, besides the activity itself:
 *             worse / better  that roll is made with disadvantage or advantage      miss / win / fail   its result
 *             add             a formula added to it                                 less                damage that does not happen
 *             swing           one weapon attack against whoever called it           beats               an attack roll against the damage
 *             catches         an attack roll against the roll of the attack: equal or higher, it misses
 *             again           the attack that missed, made again against somebody that many feet from its target
 *             redirect        the attack is against its owner instead (Mounted Combatant)
 *             negate          the save that the module asks for decides it (Cursed Shield)
 *             next            what its effect would do to the next roll, on this one when it is already made
 *             fails           { … } the same, when the target fails the save of the activity
 *   stars   that attack breaks the order of the stars of Hate Separation (jjk5e-stars.mjs)
 *   adds    against a save or an attack of its owner it gives that formula to the roll, and not the Armor Class of its effect
 *   ammo    that attack was made with the item of the activity as its ammunition
 *   ward    the defence that it raises: while it stands there is nothing to offer
 *   stands  its owner has to be in one of its places: the row says it, because the module does not follow them
 *   before  it has to be chosen before the roll
 *   once    its effect is only for that roll: when the roll is already made, the effect is not left waiting for the next one
 *   loss    the CE steps of the activity are the hit points lost
 *   free    the manual names no moment for it, or only the table can tell: it is never offered, and stays on the sheet
 */
const self = (on, more = {}) => ({ on: [on].flat(), ...more }), free = (why) => ({ free: why });
const ATTACKED = "aimed", FOE = { aim: "source" };

export const MOMENTS = Object.freeze({
  /* ---- innate techniques ---- */
  OuJ0Q9ywU3SspZxe: free("fall"),
  HHt4hG5MQzCTafuK: self(ATTACKED, { then: { worse: true } }),
  t7LJ1kATAFwWTpMQ: self(ATTACKED, { who: "other", feet: 5, to: "subject", dodging: true, aim: "subject", then: { worse: true } }),
  b2gex8XcWCXeP4G3: self(ATTACKED),
  bwReaction002CEa: free("open"),
  "5vgr5IVvwIXwGnMd": self("down", { who: "other", feet: 120, to: "subject", sees: true, being: "spirit", aim: "subject" }),
  vXAXQp4RV4HyCbqB: free("open"), Ey0Oqh6SLzT1rcMR: self(ATTACKED), hu5HV6g6tZYBf8Vu: free("open"),
  MandalaHarden001: free("open"), MandalaSlick0001: free("open"), MandalaShell0001: free("open"),
  V6swR8hZFSeJkXVb: self(ATTACKED, { who: "any", sees: true }),
  Qf6ypgza9y6wPskF: self(ATTACKED, { then: { worse: true } }),
  cDZqmBgEf1AjCNHG: self(ATTACKED, { melee: true, ...FOE }), GuerillaTinyPart: self(ATTACKED, { melee: true, ...FOE }),
  GuerillaMedPart1: self(ATTACKED, { melee: true, ...FOE }), GuerillaLargePrt: self(ATTACKED, { melee: true, ...FOE }),
  uYNLpYVeMNEcRGOe: free("open"),
  LBVlO7eNrfULztpx: self("turn", { who: "other", marked: "Fate", aim: "subject" }),
  eZpx6XSp6yxWOe7X: free("open"), h3AOjB7J7vTbtnKY: free("open"), k4NRn59a7soTaGx9: free("open"),
  "6Nb6SZGCJ2I9PX0n": self(ATTACKED, { melee: true, feet: 5, ...FOE }),
  YViYoxBURaJd434p: self(ATTACKED, { domain: true }),
  PGfjGscigHI5RyTB: self("hurt"),
  N3pi3RIALBo5knuc: free("open"),
  hSZWONcn4CVabFLO: self("saving", { before: true }),
  xQU9k3CG7lF6BEpj: self(["missed", "saved"], { who: "ally", feet: 15, to: "roller", ok: false, then: { add: "@abilities.int.mod" } }),
  bnixF7T8xqXctZ5h: self([ATTACKED, "saving"], { sees: true }),
  No9KmbGtcneLQgGi: free("open"),
  "4aEwGySubtb2WGSz": self(["missed", "saved"], { who: "roll", ok: false }),
  c5fwBy4Igz2S5uCZ: self("hurt", { who: "any", feet: 10, to: "subject", sees: true, aim: "subject", then: { less: "half" }, instead: true }),
  A5Xa3C8jrRwuQgM6: self("hurt", { who: "any", domain: true, aim: "subject", then: { less: "half" }, instead: true, costs: "nothing" }),
  "5rA6Nn0tE6dkoFCV": self([ATTACKED], { who: "any", feet: 60, sees: true, ...FOE, costs: "nothing", then: { fails: { worse: true } }, once: true }),
  GyzMO0Gq5npdBKci: self(["hit", "saved"], { who: "roller", ok: true, sees: true, during: ["Prayer (", "Crescendo"] }),
  pdv5BU842aD3j9bS: self("hurt", { who: "puppet", ranged: true, aim: "subject", then: { less: "1d12 + @details.level" }, instead: true }),
  pZKg6UrTUuDaEMX6: self(["missed", "saved", "hit"], { who: "roll", ok: false, orHit: true }),
  lzbo6ZrJFbpS0kof: self(["missed", "saved", "hit"], { who: "roll", ok: false, orHit: true, costs: "nothing" }),
  SliceReaction001: free("open"),
  "65BKEHCfUk8GGVuH": self(ATTACKED), SkyShapeAlly0001: self(ATTACKED, { who: "other", feet: 5, to: "subject", dodging: true, aim: "subject" }),
  "5EJNgzTlXThWRMQJ": self("saved", { ok: true, shape: ["cone", "line"] }),
  o85XZjwW0XVmbNRR: self(["hit", "saved"], { who: "roller", ok: true, marked: "In the Cursed Fog", then: { worse: true } }),
  "1wNx9Qj41WZSGVIR": self("hurt", { who: "other", feet: 5, to: "subject", types: ["slashing", "piercing"], aim: "subject" }),
  eeUeptYrPITakZuR: self("hurt", { who: "other", feet: 5, to: "subject", types: ["slashing", "piercing"], aim: "subject" }),
  tEkKaJYif8FUrtLK: free("place"),
  ZYDoOOjcalF9uP1m: self([ATTACKED, "saving"]),
  "7XOi7avGmoip40nk": free("open"),
  akoyaBelu1j40XNt: self(ATTACKED), XfNxQcO26sDUAC0J: self("hurt", { attack: true }),
  XfT7bemrx8fjtLcE: self("missed", { who: "ally", sees: true, to: "roller", tool: true, aim: "source", then: { better: true } }),
  nCXaUY7ZzL3xGLo4: self("down", { who: "killer", being: "curse", aim: "subject" }),
  DigestionGuard01: self(ATTACKED),
  /* ---- reversals ---- */
  eGBc09FV9WqJ83U1: free("open"), Z6NkFzlwwXNqq4K0: free("open"), yRbeconVovNYASXp: free("open"),
  Y4YJ3hjkkDPDMKRq: self("teleport", { who: "other", feet: 60, to: "subject", sees: true, foe: true, aim: "subject", costs: "nothing" }),
  qWHnHecd13R6ExwJ: self([ATTACKED, "saving"], { technique: true, then: { negate: true } }),
  iDDMRSZhS7reJKiU: free("open"),
  Tmh3pCHViOtoPrbe: self("hurt", { attack: true, during: ["Soft Beats Hard"], then: { beats: true } }), z62c11PUbFwLynsM: self("hurt", { attack: true, during: ["Soft Beats Hard"], then: { beats: true }, costs: "nothing" }),
  WXaJ2kTOUtBHKcxS: self("down", { who: "other", sees: true }),
  Ovo9aSb2P8IrfR9F: free("open"),
  GQncrWbMc9ZWG4DP: self("saving", { before: true, who: "other", sees: true, aim: "subject" }),
  tapxN4JtczFg5XZk: self(["hit", "saved"], { who: "roller", ok: true, then: { add: "-1d10" }, instead: true }),
  kFSP0E0XaviUEKfl: self(ATTACKED, { who: "any", ranged: true, sees: true, feet: 120, to: "subject", ...FOE, costs: "nothing", then: { miss: true }, once: true }),
  MassDecreaseReac: free("open"),
  "9RB9GWZCe7RgRGt9": self(ATTACKED, { melee: true, feet: 10, ...FOE, then: { fails: { miss: true } }, once: true }),
  /* ---- feats ---- */
  OzAsTpmgXLCCfngk: self([ATTACKED, "saving"], { sure: true }), IEzwtJesWIj39TzJ: self([ATTACKED, "saving"], { sure: true }),
  XOSfycPUVPyc96rl: self([ATTACKED, "saving", "domain"], { sure: true, sees: true, ward: "hollowWickerProtection" }),
  tHOSbbzwvdYegJ6X: self([ATTACKED, "saving", "domain"], { ward: "simpleDomainBarrier" }), wwjUOeAohIbRQrMH: self([ATTACKED, "saving", "domain"], { technique: true, ward: "simpleDomainBarrier" }),
  P9Zs4Ivxat1VaafR: self("saving", { ability: ["str", "dex", "con"], then: { next: true } }),
  "4QRGT4GbewQF1Xwt": self(ATTACKED), sUe5ynj33eA6bhwN: self(ATTACKED), m8yLfY2XwWJwr41w: self(ATTACKED),
  "68pMhkYT3BamKJYG": self("hit", { melee: true, wields: "fin", once: true }),
  scKwxXb1hFgBOxPf: self("hurt", { saved: "dex", wields: "shield", then: { less: "all" }, instead: true }),
  zUD30hjVLHPg5s75: self("energy", { who: "other", feet: 10, foe: true, ...FOE, then: { swing: true } }),
  "9q8TUJUvLGGIw2R3": self("energy", { who: "other", feet: 5, foe: true, technique: true, ...FOE, then: { swing: true } }),
  IFXp8uqTP12H8U9q: self(ATTACKED, { who: "other", feet: 5, foe: true, notWith: "Sentinel", ...FOE }),
  CF1p2QLls1qVEIHf: self("hurt"),
  HateRepelAttack1: self("hit", { stars: true, costs: "nothing", then: { redirect: true } }),
  MountedTakesHit1: self(ATTACKED, { who: "mount", then: { redirect: true } }),
  F5sEdjcffnNMW06B: self("hurt", { attack: true, melee: true, during: ["Kirin"], ...FOE, loss: true, costs: "nothing" }),
  yzFqzQj7oTE8XuQg: self(ATTACKED, { during: ["Blood Crystallization"], once: true }),
  wFXXw8tjAvu2ji9m: free("open"),
  VEM2rDGIcThDiozK: self([ATTACKED, "saving"], { foe: true, ...FOE }),
  LgfKAKNtRpT2rQAi: free("open"), bjQNjov0ucG06ILz: free("open"),
  "6myPwHvhmbp9J5bi": free("chain"),
  jvkk6ead1wg8O3b8: free("open"),
  jXUdq5w2P1V5iiIg: self(ATTACKED, { once: true }), UyLHpBbkuG7vJWqm: self(ATTACKED, { who: "other", feet: 5, to: "subject", dodging: true, aim: "subject", once: true }),
  slXxfPKTSGzE5tG0: self([ATTACKED, "saving", "missed"], { who: "own", during: ["Gradient (active)"], once: true, adds: "@jjk.cemod" }),
  "6STTnzQChOqS8D13": self(["hit", "saved"], { who: "roller", ok: true, stored: true, aim: "roller" }),
  JT234T44PNaxfWeZ: free("open"),
  ld1Mhzg11Unkh2UE: self(ATTACKED, { feet: 10, ...FOE }),
  "7cjgbs0OFwmtgeIL": self("hurt", { feet: 30, during: ["Inverse"], ...FOE }),
  ioYrXlMkJHpr07YM: free("open"),
  dDn14mENHutzpIc0: free("offered"),
  "9cgIKbRvFRf4lz2s": self("hurt", { who: "any", feet: 30, to: "subject", aim: "subject", then: { less: "(1 + floor(min(@details.level, 6) / 6) + floor(min(@details.level, 11) / 11) + floor(min(@details.level, 18) / 18))d8 + @jjk.cemod" } }),
  JipUNDpondqnAqQ3: self("hit", { melee: true, ...FOE }),
  iIeTbPzTOd4TLRlU: self(ATTACKED, { during: ["Maculation (active)"], stands: true }),
  egVbqXMSscvG7AQE: self("down", { who: "any", feet: 10, to: "subject", ally: true, aim: "subject" }),
  u8QnBvsioiOIFzqU: self("hit", { who: "roller", sees: true, ...FOE, then: { miss: true }, once: true }),
  v0z0PU7g2ziJDzAQ: self("saved", { who: "roller", ok: true, sees: true, aim: "roller", then: { fail: true }, once: true }),
  mO03FVBZbC4mtnDz: self(ATTACKED, { weapon: true, ...FOE }),
  N8hXRJgDV418EzcX: self([ATTACKED, "saving"], { who: "own", during: ["Celestial Raiment"], adds: "@prof" }),
  ob4aL0vEOTKn1k5C: self(ATTACKED, { melee: true, feet: 10, ...FOE, then: { fails: { worse: true } }, once: true }), FnR02810yOmG8buU: self(ATTACKED, { melee: true, feet: 10, ...FOE, then: { fails: { worse: true } }, once: true }),
  OBtrREkjx1p45w61: self("saved", { who: "spirit", ok: false, aim: "subject", then: { add: "@prof" }, instead: true }),
  SKpJVsos3ZgxNpZu: self(ATTACKED, { until: 5, feet: 30, sees: true, ...FOE, then: { worse: true }, once: true }), DazzlingGlareDmg: self(ATTACKED, { feet: 30, sees: true, ...FOE, then: { worse: true }, once: true }),
  R5VRdUUoutV0TRTV: self("saving", { who: "any", sees: true, aim: "subject", then: { next: true } }),
  "4VXzppRSbxohfbta": self("down", { who: "killer", being: "curse", aim: "subject" }),
  "2rJshEMt3ux4jIu7": free("open"),
  EWOYocikkp7cWCvj: self(ATTACKED, { then: { ac: "1d6 + 2 + 2 * floor(min(@details.level, 10) / 10)" } }), KqoXuKpxpW0nmvyc: self(ATTACKED, { then: { ac: "1d6" } }),
  /* ---- classes ---- */
  "8xTVg1O2sqf620HO": self("near", { who: "other", feet: 5, foe: true }),
  lQCcip7D0oLqtfhT: free("pick"), MAqRIwYbhUwiSbCW: free("pick"),
  nYfupPKuaTshaYXn: free("adapted"), "0Nui1xxAKFuxx63U": free("adapted"),
  Mauk5jgpXHDy9Hv2: free("check"), rYItz1ipvPTvbNC5: free("check"),
  sXxNojVtrJCS1fA0: self(ATTACKED, { then: { worse: true } }),
  hhy10MoTQncE9Nuj: self("hurt", { who: "other", attack: true, feet: 5, to: "subject", sees: true, wields: "guard", aim: "subject", then: { less: "1d10 + @prof" }, instead: true }),
  VVpUKaVdGFuT1a9E: self("hurt", { who: "other", attack: true, feet: 5, to: "subject", sees: true, wields: "guard", aim: "subject", then: { less: "1d12 + @prof" }, instead: true }),
  Q3VAywokb6Bw2Ggu: self(ATTACKED, { who: "other", feet: 5, to: "subject", sees: true, ...FOE, then: { worse: true }, once: true }),
  WRVAVH7NdEHYmqI5: self(ATTACKED, { who: "other", feet: 10, to: "subject", sees: true, ...FOE, then: { worse: true }, once: true }),
  /* ---- equipment and origins ---- */
  Upgg7wDfCaglC07r: self("hurt", { feet: 30, ...FOE }),
  CFKsJsRLJxkGgtY4: self(ATTACKED, { then: { ac: "parry" } }),
  lcujxNIodYoHszUf: self("hit", { feet: 20, ...FOE }),
  eYHaeArGgNPGancy: self("focus"),
  rHlTLJMtTFdO5LcM: self("hit", { melee: true, weapon: true, ...FOE, then: { catches: true } }),
  JJKrCKMg9LPOlguH: self("missed", { who: "roll", ammo: true, then: { again: 15 } }),
  "9kDVMwHhVoxkAnBH": self("hurt", { types: ["piercing", "slashing"], feet: 5, ...FOE })
});
/** Everything that calls something: what the rows above name, for the filters and the tests. Pure. */
export const kindsOf = (rule) => (rule?.on ?? []);
