// Smoke run: every domain expansion opens and closes, with and without Midi-QOL.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createEnv } from "../harness/foundry-mock.mjs";

const ROOT = fileURLToPath(new URL("../../data/", import.meta.url));
const docs = ["jjk5e-techniques", "jjk5e-feats"].flatMap((p) => JSON.parse(readFileSync(ROOT + p + ".json", "utf8")).documents);
const domains = docs.filter((d) => d.flags?.jjk5e?.domainActivity);
const POOL = { name: "Cursed Energy (Sorcerer)", type: "feat", flags: { jjk5e: { cePool: true } }, system: { uses: { max: "60", spent: 0 } } };
const failures = [];
let total = 0;
for (const midi of [true, false]) for (const dom of domains) {
  total++;
  const env = createEnv({ settings: { domainPreview: false } });
  if (!midi) env.game.modules.get("midi-qol").active = false;
  await env.boot();
  const J = env.jjk;
  const actor = env.addActor({ name: "S", system: { abilities: { wis: { value: 18 } }, attributes: { prof: 6 }, details: { level: 20 } },
    flags: { jjk5e: { technique: dom.flags.jjk5e.technique } }, items: [POOL, structuredClone(dom)] });
  const item = actor.items.find((i) => i.flags?.jjk5e?.domainActivity);
  const id = item.flags.jjk5e.domainActivity;
  const act = item.system.activities.get?.(id) ?? item.system.activities[id];
  Object.assign(act, { id, item, actor });
  const usage = { scaling: 0, jjkLuck: true };   // 3.45: Luck of the Draw rolls its cost first and then calls the use again; this is that second call
  let open = false, still = false, err = null;
  try {
    const pre = env.Hooks.call("dnd5e.preUseActivity", act, usage, {}, {});
    const cons = pre === false ? false : env.Hooks.call("dnd5e.preActivityConsumption", act, usage, {});
    if (pre !== false && cons !== false) { await env.Hooks.run("dnd5e.postUseActivity", act, usage, {}); await env.settle(); }
    open = !!J.getDomain(actor)?.open;
    if (open) { await J.closeDomain?.(actor); await env.settle(); }
    still = !!J.getDomain(actor)?.open;
  } catch (e) { err = String(e?.message ?? e); }
  const errs = env.errors.map((e) => String(e?.message ?? e).slice(0, 200));
  if (!open || still || err || errs.length) failures.push({ midi, name: dom.name, open, still, err, errs });
}
process.stdout.write(JSON.stringify({ total, failures }));
