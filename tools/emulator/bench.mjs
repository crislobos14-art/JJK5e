/**
 * JJK5e emulator benchmark: times the module's own work in Node, with no canvas and no network.
 *
 *   node --experimental-vm-modules --no-warnings tools/emulator/bench.mjs [--json] [--load] [--root <other checkout>]
 *
 * It compares two checkouts of the module on the same machine. It says nothing about frames per second or a real server.
 * --load: 5, 10, 20 and 40 creatures in a combat with two domains in a clash, summons and an effect on every creature.
 * Scenarios: 1 character, 6 players, and 20, 40 and 60 tokens; ten rounds of combat with one technique a turn.
 */
import path from "node:path";
import { pathToFileURL } from "node:url";
import fs from "node:fs";

const args = process.argv.slice(2), root = path.resolve(args.includes("--root") ? args[args.indexOf("--root") + 1] : new URL("../..", import.meta.url).pathname);
const { createWorld, addCharacter, addTarget } = await import(pathToFileURL(path.join(root, "tools/emulator/world.mjs")).href);
const docs = (pack) => JSON.parse(fs.readFileSync(path.join(root, `data/jjk5e-${pack}.json`), "utf8")).documents;
const TECHNIQUES = ["Fa Jin", "Limitless", "Shrine", "Blood Manipulation", "Divergent Fist", "Disaster Flames"], feats = docs("feats"), techniques = docs("techniques");
const ms = (start) => Number(process.hrtime.bigint() - start) / 1e6, median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0, round = (n) => Math.round(n * 100) / 100;

const leaves = (o, at = "") => Object.entries(o ?? {}).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? leaves(v, `${at}${k}.`) : [`${at}${k}`]));

async function scenario(players, tokens, idle = 0, load = false) {
  const boot = process.hrtime.bigint(), w = await createWorld({ profile: "v14", midi: true }), row = { players, tokens, idle, boot: ms(boot) };
  const made = process.hrtime.bigint(), heroes = [];
  for (let i = 0; i < players; i++) {
    const technique = TECHNIQUES[i % TECHNIQUES.length], own = feats.filter((f) => f.flags.jjk5e?.forTechniques?.includes(technique)).slice(0, 5).map((f) => f.name);
    const hero = addCharacter(w, { level: 11, ce: 5000, items: [...own, ...techniques.filter((d) => d.flags?.jjk5e?.technique === technique)], flags: { jjk5e: { technique } } });
    hero.name = `Hero ${i}`; w.foundryExtra.placeToken(hero, { x: 1000 + 100 * i, y: 1000 }); heroes.push(hero);
  }
  const foes = [];
  for (let i = players; i < tokens; i++) { const foe = addTarget(w, { name: `Foe ${i}`, hp: 90000 }); w.foundryExtra.placeToken(foe, { x: 1000 + 100 * (i % 12), y: 1100 + 100 * Math.floor(i / 12), disposition: -1 }); foes.push(foe); }
  if (!foes.length) { const foe = addTarget(w, { name: "Foe", hp: 90000 }); w.foundryExtra.placeToken(foe, { x: 1000, y: 1100, disposition: -1 }); foes.push(foe); }
  // The parts of Foundry's interface the module measures to stay clear of them.
  w.document.body.insertAdjacentHTML("beforeend", '<div id="sidebar"></div><div id="ui-bottom"><div id="hotbar"></div><div id="players"></div></div><div id="notifications"></div><div id="chat-notifications"><div></div></div><nav id="navigation"></nav>');
  let reads = 0; const box = w.window.Element.prototype.getBoundingClientRect;
  w.window.Element.prototype.getBoundingClientRect = function () { reads++; return box.call(this); };
  for (let i = 0; i < idle; i++) addTarget(w, { name: `Idle ${i}`, hp: 10 });   // actors of the directory that are not in the scene
  w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); await w.settle(); row.create = ms(made);
  // The emulator runs every timer at once. Long ones are held here, as they would be during a turn.
  const context = w.context ?? w.ctx, now = context.setTimeout; context.setTimeout = (fn, wait) => (wait >= 10000 ? 1 : now(fn, wait));
  if (load) {
    const caster = (technique, x) => { const a = addCharacter(w, { level: 18, ce: 5000, items: techniques.filter((d) => d.flags?.jjk5e?.technique === technique), flags: { jjk5e: { technique, refinement: 100 } } }); a.name = technique; w.foundryExtra.placeToken(a, { x, y: 1300, disposition: x > 1500 ? -1 : 1 }); return a; };
    for (const d of docs("shikigami")) w.addActor({ ...structuredClone(d), folder: { name: "JJK Shikigami" } });
    for (const who of [...heroes, ...foes]) await who.createEmbeddedDocuments("ActiveEffect", [{ name: "Load", changes: [{ key: "system.attributes.ac.bonus", mode: 2, value: "+1" }], flags: {} }]);
    const [ten, shrine] = [caster("Ten Shadows", 1200), caster("Shrine", 1700)], dogs = [...ten.items.find((i) => i.name === "Divine Dogs").system.activities.values()].find((a) => a.name.startsWith("Summon 2"));
    await dogs.use({}, { configure: false }, {}); await w.settle();
    for (const who of [ten, shrine]) { const i = who.items.find((x) => x.flags?.jjk5e?.domainActivity); w.foundryExtra.target(); await i.system.activities.get(i.flags.jjk5e.domainActivity).use({}, { configure: false }, {}); for (let k = 0; k < 15; k++) await w.settle(); }
    row.domains = [ten, shrine].filter((a) => a.flags.jjk5e.domainState?.open).length; heroes.push(ten); foes.push(shrine);
  }
  let events = 0; for (const name of ["call", "callAll"]) { const real = w.Hooks[name]; w.Hooks[name] = function (...a) { events++; return real.apply(this, a); }; }
  const count = { updateActor: 0, updateActiveEffect: 0, updateItem: 0, createChatMessage: 0 };
  const writes = {};
  for (const name of Object.keys(count)) w.Hooks.on(name, (_doc, changes) => { count[name]++; if (args.includes("--writes") && name === "updateActor") { const key = leaves(changes).map((k) => k.replace(/[A-Za-z0-9]{16}/g, "ID")).sort().slice(0, 4).join(" "); writes[key] = (writes[key] ?? 0) + 1; } });
  const combat = await w.startCombat(...heroes, ...foes), turns = [], uses = [], memory = process.memoryUsage().heapUsed;
  const pick = (hero) => [...hero.items].flatMap((i) => [...(i.system.activities?.values?.() ?? [])].filter((a) => a.activation?.type === "action" && ["attack", "save"].includes(a.type) && i.flags?.jjk5e?.technique && !i.flags.jjk5e.domainActivity))[0];
  const first = foes[0];
  for (let r = 0; r < 10; r++) for (const _ of combat.combatants) {
    const actor = w.game.combat.combatant.actor, activity = heroes.includes(actor) ? pick(actor) : null;
    if (activity) { w.foundryExtra.target(first); const t = process.hrtime.bigint(); await activity.use({}, { configure: false }, {}); await w.settle(); uses.push(ms(t)); }
    const t = process.hrtime.bigint(); await combat.next(); turns.push(ms(t));
  }
  row.turn = median(turns); row.turnMax = Math.max(...turns); row.use = median(uses); row.total = [...turns, ...uses].reduce((a, b) => a + b, 0);
  row.events = events / Math.max(1, turns.length + uses.length); row.draws = reads / Math.max(1, turns.length + uses.length);
  row.heap = (process.memoryUsage().heapUsed - memory) / 1048576;
  // Dragging a token and the passing of time: the hooks that run most often outside a turn.
  const moves = [], clock = [], frames = () => new Promise((done) => setTimeout(done, 20)), token = [...w.foundryExtra.scene.tokens].find((x) => x.actor === heroes[0]);
  for (let i = 0; i < 100; i++) { const t = process.hrtime.bigint(); await token.update({ x: 1000 + 10 * i, y: 1000 }); w.Hooks.callAll("updateToken", token, { _id: token.id, x: 1000 + 10 * i }, {}, "gm"); await new Promise((done) => setImmediate(done)); moves.push(ms(t)); }
  await frames();
  for (let i = 0; i < 20; i++) { const t = process.hrtime.bigint(); w.Hooks.callAll("updateWorldTime", w.game.time.worldTime + 6 * i, 6, {}, "gm"); await w.settle(); clock.push(ms(t)); }
  row.move = median(moves); row.clock = median(clock); row.layout = reads;
  await combat.end();
  if (args.includes("--writes")) console.log(writes);
  return { ...Object.fromEntries(Object.entries(row).map(([k, v]) => [k, round(v)])), ...count, errors: w.errors.length };
}

// layout: size reads that force the browser to lay the page out again. events and draws: hooks called and size reads for each turn or use.
const rows = [];
await scenario(1, 2); // warm-up: the first world compiles every module
const LOAD = [5, 10, 20, 40].map((n) => [Math.min(6, Math.ceil(n / 2)), n - 2, 0, true]);
for (const [players, tokens, idle, load] of args.includes("--load") ? LOAD : [[1, 2], [6, 12], [6, 20], [6, 40], [6, 60], [6, 60, 400]]) rows.push(await scenario(players, tokens, idle, load));
if (args.includes("--json")) console.log(JSON.stringify(rows)); else console.table(rows);
process.exit(0);
