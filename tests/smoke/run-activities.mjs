// Smoke run: every activity of every JJK item goes through the JJK pre/post-use hooks.
// Prints a JSON array of failures (thrown errors or console errors) to stdout.
// --nomidi: Midi-QOL off. --player: used by a player with no GM online. --player --withgm: a player, GM online (queries).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { tableActivities } from "../../scripts/jjk5e-creativity.mjs";
import { createEnv } from "../harness/foundry-mock.mjs";

const ROOT = fileURLToPath(new URL("../../data/", import.meta.url));
const manifest = JSON.parse(readFileSync(new URL("../../module.json", import.meta.url), "utf8"));
const PACKS = manifest.packs.filter(p => p.type === "Item").map(p => p.name);
const noMidi = process.argv.includes("--nomidi");

/** Mirrors the dnd5e activity DataModel method that a few output handlers call. */
function updateSource(changes) {
  for (const [path, value] of Object.entries(changes ?? {})) {
    const keys = path.split(".");
    let node = this;
    for (const key of keys.slice(0, -1)) node = node[key] ??= {};
    node[keys.at(-1)] = value;
  }
  return changes;
}

const failures = [];
const visited = [];
for (const pack of PACKS) {
  const docs = JSON.parse(readFileSync(ROOT + pack + ".json", "utf8")).documents.map(tableActivities)
    .filter((d) => d.system?.activities && Object.keys(d.system.activities).length);
  for (const src of docs) {
    const env = createEnv();
    if (noMidi) env.game.modules.get("midi-qol").active = false;
    const PLAYER = process.argv.includes("--player");
    await env.boot();
    const tech = src.flags?.jjk5e?.technique;
    const actor = env.addActor({ name: "Tester",
      system: { abilities: { wis: { value: 20 }, cha: { value: 18 }, str: { value: 16 }, dex: { value: 16 }, con: { value: 16 } },
        attributes: { prof: 6, inspiration: !!src.flags?.jjk5e?.mindset, hp: { value: 150, max: 150 } }, details: { level: 20 } },
      flags: { jjk5e: tech ? { technique: tech } : {} },
      items: [structuredClone(src), { name: "Cursed Energy", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "200", spent: 0 } } }] });
    const item = actor.items.find((i) => i.name === src.name);
    if (PLAYER) { actor.testUserPermission = () => true; env.game.user = { id: "p", isGM: false, active: true, name: "P", targets: new Set(), can: () => false }; env.game.users.activeGM = null;
      if (process.argv.includes("--withgm")) { const player = env.game.user, gm = { id: "gm", isGM: true, active: true, isSelf: false, name: "GM", targets: new Set() };
        env.game.users.activeGM = { ...gm, async query(key, payload) { env.game.user = { ...gm, isSelf: true }; try { return await env.context.CONFIG.queries[key](payload, { user: player }); } finally { env.game.user = player; } } }; } }
    for (const [id, a] of Object.entries(src.system.activities)) {
      visited.push(pack+"/"+src._id+"/"+id);
      const errBefore = env.errors.length;
      const activity = { ...structuredClone(a), id, uuid: `${item.uuid}.Activity.${id}`, item, actor, updateSource,
        effects: (a.effects ?? []).map((e) => ({ ...e })) };
      let threw = null;
      try {
        env.jjk.activityCost(activity);
        const usage = { scaling: 0 };
        const pre = env.Hooks.call("dnd5e.preUseActivity", activity, usage, {}, {});
        if (pre !== false) {
          env.Hooks.call("dnd5e.preActivityConsumption", activity, usage, {});
          await env.Hooks.run("dnd5e.postUseActivity", activity, usage, { message: null });
        }
        await env.settle();
      } catch (e) { threw = String(e?.message ?? e); }
      const errs = env.errors.slice(errBefore).map((e) => String(e?.message ?? e).slice(0, 200));
      if (threw || errs.length) failures.push({ pack, item: src.name, activity: a.name, id, threw, errs });
    }
  }
}
const fingerprint=createHash("sha256").update(visited.sort().join("\n")).digest("hex");
process.stdout.write(JSON.stringify({ total:visited.length, fingerprint, failures }));
