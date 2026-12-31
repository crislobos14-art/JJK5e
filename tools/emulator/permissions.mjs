/**
 * Who may write on what, for a world with a player's client and the GM's (createWorld({ user: "player", gmClient: true })).
 *
 * The harness says that everything belongs to everybody. In Foundry a player owns their characters and whatever names them in `ownership`;
 * a write on anything else throws «lacks permission». Only what the module writes is judged: what the test does to somebody else's creature,
 * and what Midi-QOL sends to the GM, run on the GM's client.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
Error.stackTraceLimit = Math.max(Error.stackTraceLimit, 60);
const PLUMBING = ["dnd5e-lite.mjs", "foundry-extra.mjs", "permissions.mjs", "advancement.mjs"].map((f) => path.join(HERE, f)), MOCK = "foundry-mock.mjs";

/** The first file of the stack that is not plumbing: "module", "midi" or "test". */
function writer() {
  for (const line of String(new Error().stack).split("\n").slice(1)) {
    if (/node:internal|<anonymous>\)?$/.test(line) || line.includes(MOCK) || PLUMBING.some((f) => line.includes(f))) continue;
    if (/[\\/]scripts[\\/][\w.-]+\.m?js/.test(line)) return "module";
    if (line.includes("midi-lite.mjs")) return "midi";
    if (/\.mjs|\.js|\[eval/.test(line)) return "test";
  }
  return "test";
}

export function installPermissions(env) {
  const { context: ctx, game } = env, Owner = Object.getPrototypeOf(ctx.Item), Doc = Object.getPrototypeOf(Owner), denied = [];
  const actorOf = (doc) => { let d = doc; while (d && d.documentName !== "Actor") d = d.documentName === "Token" ? d.actor : d.parent; return d ?? null; };
  const mine = (doc) => {
    if (game.user.isGM) return true;
    const actor = actorOf(doc);
    if (!actor) return true;
    const level = actor.ownership?.[game.user.id] ?? actor.ownership?.default;
    return level === undefined ? actor.type === "character" : Number(level) >= 3;
  };
  /** false: go on. true: the GM's client does it. The module's own write throws, as in Foundry. */
  const guard = (doc, what) => {
    if (mine(doc)) return false;
    if (writer() !== "module") return !!env.asGM;
    const actor = actorOf(doc), err = new Error(`User ${game.user.name} lacks permission to ${what} ${doc.documentName} [${doc.id}]${doc === actor ? "" : ` in parent Actor [${actor.id}]`}`);
    denied.push(err);
    throw err;
  };
  const owned = { configurable: true, get() { return mine(this); } };
  Object.defineProperty(Doc.prototype, "isOwner", owned);
  for (const Cls of [ctx.TokenDocument, ctx.Token]) Object.defineProperty(Cls.prototype, "isOwner", { configurable: true, get() { return mine(this.document ?? this); } });
  ctx.Actor.prototype.testUserPermission = function (user, level) {
    if (user?.isGM) return true;
    const own = this.ownership?.[user?.id] ?? this.ownership?.default ?? (this.type === "character" ? 3 : 0), need = { NONE: 0, LIMITED: 1, OBSERVER: 2, OWNER: 3 }[level] ?? Number(level);
    return own >= need;
  };
  const wrap = (proto, name, what) => { const real = proto[name]; if (real) proto[name] = async function (...args) { return guard(this, what) ? env.asGM(() => real.apply(this, args)) : real.apply(this, args); }; };
  wrap(Doc.prototype, "update", "update"); wrap(Doc.prototype, "delete", "delete");
  for (const proto of new Set([Owner.prototype, ctx.Actor.prototype, ctx.Item.prototype])) for (const [name, what] of [["createEmbeddedDocuments", "create in"], ["updateEmbeddedDocuments", "update in"], ["deleteEmbeddedDocuments", "delete in"]]) if (Object.hasOwn(proto, name)) wrap(proto, name, what);
  for (const proto of [ctx.Actor.prototype, ctx.Item.prototype, ctx.ActiveEffect.prototype]) for (const name of ["update", "delete"]) if (Object.hasOwn(proto, name)) wrap(proto, name, name);
  // The damage of somebody else's creature is applied by the GM: with the button of the card or by Midi-QOL.
  const hurt = ctx.Actor.prototype.applyDamage;
  ctx.Actor.prototype.applyDamage = function (...args) { return !mine(this) && writer() !== "module" ? env.asGM(() => hurt.apply(this, args)) : hurt.apply(this, args); };
  wrap(ctx.TokenDocument.prototype, "update", "update"); wrap(ctx.TokenDocument.prototype, "delete", "delete");
  // The GM uses what is not the player's, with the targets that the test chose.
  for (const { documentClass: Cls } of Object.values(ctx.CONFIG.DND5E.activityTypes)) {
    const use = Cls?.prototype?.use;
    if (use) Cls.prototype.use = function (...args) {
      if (mine(this.item) || writer() === "module") return use.apply(this, args);
      return env.asGM(() => { game.user.targets = new Set(game.users.get("p1").targets); return use.apply(this, args); });
    };
  }
  return { denied, mine };
}
