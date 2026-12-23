// 3.32: one use pays once, and undoing it returns exactly what it took, used in the emulator. Skipped without jsdom.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const hasJsdom = (() => { try { createRequire(import.meta.url).resolve("jsdom"); return true; } catch { return false; } })();
const skip = !hasJsdom && "jsdom not installed";
const root = new URL("../", import.meta.url);
/** The emulator links ES modules through node:vm, which needs its flag: each scenario runs in its own process. */
function run(body, midi = true) {
  const code = `import fs from "node:fs";
    import { createWorld, addCharacter, addTarget, ceOf } from ${JSON.stringify(new URL("tools/emulator/world.mjs", root).href)};
    const docs = pack => JSON.parse(fs.readFileSync(new URL("data/jjk5e-" + pack + ".json", ${JSON.stringify(root.href)}))).documents;
    const strategist = (level = 20) => { const c = docs("classes").find(d => d.name === "Strategist"); c.system.levels = level; return c; };
    const w = await createWorld({ profile: "v14", midi: ${midi} });
    const act = (a, item, name) => [...a.items.find(i => i.name === item).system.activities.values()].find(x => x.name.startsWith(name));
    const use = async (activity, usage = {}) => { const r = await activity.use(usage, { configure: false }, {}); await w.settle(); return r; };
    /** A character with a whole innate technique, an adjacent enemy, a scene and answered dialogs. */
    const kit = (technique, extra = ["Reverse Cursed Technique", "Cursed Technique Reversal"], o = {}) => {
      const a = addCharacter(w, { ce: 500, items: [...extra, ...docs("techniques").filter(d => d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } }, ...o });
      w.foundryExtra.placeToken(a, { x: 1000, y: 1000 });
      const e = addTarget(w, { name: "Enemy", hp: 9000 });
      w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 });
      w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e);
      return [a, e];
    };
    const other = (name = "Third") => { const x = addTarget(w, { name, hp: 9000 }); w.foundryExtra.placeToken(x, { x: 1000, y: 1100, disposition: -1 }); return x; };
    const changes = (a, name) => Object.fromEntries([...a.effects].filter(e => e.name === name).flatMap(e => [...(e.system?.changes?.length ? e.system.changes : e.changes ?? [])]).map(c => [c.key, String(c.value)]));
    const names = a => [...a.effects].map(e => e.name);
    const seconds = d => Number(d?.value) * ({ seconds: 1, rounds: 6, minutes: 60 }[d?.units] ?? 0) || Number(d?.seconds) || Number(d?.rounds) * 6;
    const out = await (async () => { ${body} })();
    console.log("RESULT" + JSON.stringify({ out, errors: w.errors.map(e => String(e?.stack ?? e)) }));`;
  const text = execFileSync(process.execPath, ["--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", code],
    { cwd: fileURLToPath(root), encoding: "utf8" });
  const { out, errors } = JSON.parse(text.split("RESULT").at(-1));
  assert.deepEqual(errors, []);
  return out;
}

const SCENE = `const scene = (a, e) => { w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); if (e) { w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.target(e); } w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); };
  /** Formulas of every damage roll made while fn runs. */
  const formulas = async fn => { const out = [], id = w.Hooks.on("dnd5e.preRollDamageV2", c => { out.push(c.rolls.map(r => [r.parts.join(" + "), r.options?.type ?? [...(r.options?.types ?? [])][0]])); }); await fn(); await w.settle(); w.Hooks.off?.("dnd5e.preRollDamageV2", id); return out; };`;


const NEED = `const ce = who => ceOf(who).value, both = (x, y = x) => Promise.all([x.use({}, { configure: false }, {}), y.use({}, { configure: false }, {})]).then(() => w.settle()), api = w.game.modules.get("jjk5e").api, turn = who => { const { attacks, action, bonus, actionsSpent } = who.flags.jjk5e.turnState ?? {}; return { action: !!action, bonus: !!bonus, attacks: attacks ?? 0, spent: actionsSpent ?? 0 }; };`;

test("A double click pays once: a limited use, an action and a bonus action", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), jin = act(a, "Negative Jin", "Negative Jin"), blast = act(a, "Fist of Explosive Power", "Blunt"), edge = act(a, "Fist of Explosive Power", "Edged"), c = await w.startCombat(a, e);
    const s = [ce(a)]; await both(jin); s.push(ce(a)); await both(blast, edge); s.push(ce(a)); await c.next(); await c.next(); await use(blast); s.push(ce(a)); await c.end();
    // Out of combat there is no action to spend, but the same button still counts once per click that finished.
    await both(blast); s.push(ce(a)); await use(blast); s.push(ce(a)); return s;`);
  assert.deepEqual(out, [500, 498, 495, 492, 489, 486]);
});

test("Undoing a use returns its limit, its action and its counter, and leaves what later uses took", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), jin = act(a, "Negative Jin", "Negative Jin"), blast = act(a, "Fist of Explosive Power", "Blunt"), c = await w.startCombat(a, e), limits = () => (a.flags.jjk5e.useLimits ?? []).map(r => r.key.split("|")[1] + ":" + r.n), value = () => a.flags.jjk5e.techTrackers?.jin?.value ?? null;
    await use(jin); await use(blast); const spent = [turn(a), limits(), (a.flags.jjk5e.operations ?? []).length];
    // Something else is counted after the blast: undoing the blast must not touch it.
    await a.setFlag("jjk5e", "useLimits", [...a.flags.jjk5e.useLimits, { key: "other|later", at: a.flags.jjk5e.useLimits[0].at, n: 1 }]);
    await api.undoLastCE(a); await w.settle(); const undone = [turn(a), limits(), ce(a), (a.flags.jjk5e.operations ?? []).length];
    await use(blast); return { spent, undone, again: [turn(a), ce(a)] };`);
  assert.deepEqual(out.spent[0], { action: true, bonus: false, attacks: 0, spent: 1 }); assert.equal(out.spent[2], 2);
  assert.deepEqual(out.undone, [{ action: false, bonus: false, attacks: 0, spent: 0 }, ["ZeEZxJQIvCJbhNXh:1", "later:1"], 498, 1]);
  assert.deepEqual(out.again, [{ action: true, bonus: false, attacks: 0, spent: 1 }, 495]);
});

test("Undo of a counted resource returns what this use added, not the later change", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Black Bird Manipulation", undefined, { level: 11, abilities: { wis: 18 } }), c = await w.startCombat(a, e), crows = () => a.flags.jjk5e.techTrackers?.crows?.value ?? null;
    await use(act(a, "Cursed Crows", "Imbue")); const made = crows(); await a.update({ "flags.jjk5e.techTrackers.crows.value": made + 3 }); await api.undoLastCE(a); await w.settle(); return { made, left: crows() };`);
  assert.equal(out.made, 4); assert.equal(out.left, 6);
});

test("Two owners of one actor share the turn; a turn that changes mid-use is not blocked", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), blast = act(a, "Fist of Explosive Power", "Blunt"), c = await w.startCombat(a, e);
    await use(act(a, "Negative Jin", "Negative Jin")); const start = ce(a), seen = api.combatInteractionState?.(a)?.action;
    // The other owner's client spent the action: this one only receives the update of the actor.
    const key = [w.game.combat.id, w.game.combat.round, w.game.combat.turn, w.game.combat.combatant.id].join(":"), state = { key, action: true, bonus: false, free: false, moved: false, full: false, lockMovement: false, attacks: 0, actionsSpent: 1, actionBy: "other" };
    a.flags.jjk5e.turnState = state; w.Hooks.callAll("updateActor", a, { flags: { jjk5e: { turnState: state } } }, {}, "anotherOwner"); await w.settle(); const shared = api.combatInteractionState?.(a)?.action;
    await c.next(); await c.next(); await use(blast); return { start, seen, shared, next: ce(a) };`, true);
  assert.equal(out.shared, true); assert.notEqual(out.seen, true); assert.equal(out.next, out.start - 3);
});

test("Two different unlinked tokens of one creature keep their own uses", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Fa Jin", undefined, { level: 11 }), [b] = kit("Fa Jin", undefined, { level: 11 }), c = await w.startCombat(a, e);
    await Promise.all([act(a, "Negative Jin", "Negative Jin").use({}, { configure: false }, {}), act(b, "Negative Jin", "Negative Jin").use({}, { configure: false }, {})]); await w.settle(); return [ce(a), ce(b)];`);
  assert.deepEqual(out, [498, 498]);
});

test("A second GM's request goes to the active GM; a player cannot act through an actor it does not own", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Eight Heads", undefined, { level: 11 }), log = [], active = w.game.users.activeGM, query = Object.keys(w.context.CONFIG.queries).find(k => /technique/.test(k));
    // Refused: unknown action, inactive user and an actor of somebody else.
    const stranger = { id: "p9", active: true, isGM: false, targets: new Set() }; const ask = (action, user, actor = a) => w.context.CONFIG.queries[query]({ action, payload: { actorUuid: actor.uuid } }, { user });
    const own = a.testUserPermission; a.testUserPermission = u => u.id !== "p9"; log.push(await ask("forcedMove", stranger), await ask("deleteEverything", w.game.user), await ask("forcedMove", { ...stranger, active: false })); a.testUserPermission = own;
    return log;`);
  assert.deepEqual(out, [false, false, false]);
});

test("A use that replaces an attack spends one attack, not the action, and only while attacks are left", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Hair Manipulation", undefined, { level: 11 }), sting = act(a, "Scorpion Hair", "Scorpion stinger"), c = await w.startCombat(a, e), s = [ce(a)];
    await use(sting); s.push(ce(a)); const one = turn(a); await use(sting); s.push(ce(a)); await c.next(); await c.next(); await use(sting); s.push(ce(a)); return { s, one };`);
  assert.deepEqual(out.s, [500, 499, 499, 498]); assert.deepEqual(out.one, { action: true, bonus: false, attacks: 1, spent: 1 });
});

test("With two GMs, the one that is not active asks the active one to move the pushed creature", { skip }, () => {
  const out = run(SCENE + NEED + `const [a, e] = kit("Limitless", undefined, { level: 11 }), asked = [], red = a.items.find(i => /Reversal Red/i.test(i.name)), push = [...red.system.activities.values()].find(x => red.flags.jjk5e.forcedMove?.[x.id]);
    const me = w.game.user; w.game.users.activeGM = { ...me, id: "gm2", isSelf: false, query: async (_key, { action, payload }) => { asked.push([action, payload.actorUuid === a.uuid, payload.results?.length]); return true; } };
    await use(push); return asked;`);
  assert.ok(out.some(([action, mine, n]) => action === "forcedMove" && mine && n === 1), JSON.stringify(out));
});
