// 3.57.2 in the emulator: the windows of RCT, the GM's answer, the undo and the notices that a scene leaves.
import test from "node:test";
import assert from "node:assert/strict";
import { run, skip } from "./harness/scene.mjs";

const HELP = `const api = M.api, ce = x => ceOf(x).value, pool = a => a.items.find(i => i.name.endsWith("(Healing Pool)")), spent = a => Number(pool(a).system.uses.spent) || 0, limbs = a => ({ ...(a.flags.jjk5e.limbs ?? {}) }), causes = a => Object.fromEntries(Object.entries(a.flags.jjk5e.limbCauses ?? {}).filter(([, x]) => x).map(([k, x]) => [k, x.cause]));
  const warrior = (flags = {}, o = {}) => { const r = kit("", ["Reverse Cursed Technique", "Reverse Cursed Technique (Healing Pool)", ...(o.items ?? [])], { ce: 18, level: 8, hp: 100, flags: { jjk5e: { rctUnlocked: true, ...flags } } }); w.foundryExtra.target(); return r; };
  const seen = []; const pick = (f) => w.foundryExtra.autoDialogs({ pick: (form) => { seen.push(form.textContent.replace(/\\s+/g, " ").trim().slice(0, 60)); f(form); } });
  const told = () => [...w.game.messages].map(m => (m.content ?? "").replace(/<[^>]+>/g, " ").replace(/\\s+/g, " ").trim());`;
const go = (body, midi = true, player = false) => run(`${HELP}\n${body}`, midi, player);

for (const midi of [true, false]) for (const player of [true, false]) test(`Two arms in one use from the panel; the GM says once what took them (${midi ? "Midi-QOL" : "dnd5e alone"}, ${player ? "player" : "GM"})`, { skip }, () => {
  const out = go(`const [a] = warrior({ limbs: { rarm: "lost", larm: "lost" } });
    pick(form => { for (const x of form.querySelectorAll('input[name="limb"]')) x.checked = true; for (const x of form.querySelectorAll('input[value="physical"]')) x.checked = true; });
    await api.rct.limb(a); await calm(12);
    return { limbs: limbs(a), causes: causes(a), ce: ce(a), pool: spent(a), told: told().filter(x => /regrows/.test(x)).length };`, midi, player);
  assert.deepEqual(out, { limbs: { rarm: "ok", larm: "ok" }, causes: {}, ce: 14, pool: 40, told: 1 });
});

test("A limb that the GM puts down to Soul Damage stays lost and nothing is spent", { skip }, () => {
  const out = go(`const [a] = warrior({ limbs: { rarm: "lost" }, soulAwareness: 10 });
    pick(form => { for (const x of form.querySelectorAll('input[name="limb"]')) x.checked = true; for (const x of form.querySelectorAll('input[value="soul"]')) x.checked = true; });
    await api.rct.limb(a); await calm(12); const first = [limbs(a), causes(a), ce(a), spent(a)]; seen.length = 0;
    await api.rct.limb(a); await calm(12); return [...first, seen.length];`);
  assert.deepEqual(out, [{ rarm: "lost" }, { rarm: "soul" }, 18, 0, 0]);
});

test("The zipper gives the limb back for a while, and its cause returns with the loss", { skip }, () => {
  const out = go(`const zip = docs("equipment").find(d => d.name === "Cursed Zipper"); const [a] = warrior({ limbs: { rarm: "lost" }, limbCauses: { rarm: { cause: "soul", source: "Soul Split Katana" } } }, { items: [zip] });
    w.foundryExtra.autoDialogs(); await use(act(a, "Cursed Zipper", "Hold")); await calm(10); const on = [limbs(a), causes(a)];
    await a.deleteEmbeddedDocuments("ActiveEffect", [...a.effects].filter(e => e.flags.jjk5e?.zipped).map(e => e.id)); await calm(10); return [...on, limbs(a), causes(a)];`);
  assert.deepEqual(out, [{ rarm: "ok" }, {}, { rarm: "lost" }, { rarm: "soul" }]);
});

for (const midi of [true, false]) test(`The undo of the energy of a use of RCT takes back the whole use, and nothing that came later (${midi ? "Midi-QOL" : "dnd5e alone"})`, { skip }, () => {
  const out = go(`const [a, e] = warrior({ limbs: { rarm: "lost", larm: "lost" }, limbCauses: { rarm: { cause: "physical", source: "Cleave" }, larm: { cause: "physical" } } });
    await a.update({ "system.attributes.hp.value": 40 }); const c = await w.startCombat(a, e); await calm(10);
    const how = () => api.rct.how(a), before = how(); const got = await api.rct.treat(a, { limbs: ["rarm"], hp: 2 }); await calm(10);
    const after = [got, hp(a), ce(a), spent(a), limbs(a), how()]; await a.update({ "system.attributes.hp.value": hp(a) - 15 }); await calm();
    await press("data-jjk5e-ce-undo"); await calm(20);
    return { before, after, undone: [hp(a), ce(a), spent(a), limbs(a), a.flags.jjk5e.limbCauses.rarm.source], how: how(), again: await api.rct.treat(a, { limbs: ["rarm"] }) };`, midi);
  assert.deepEqual(out, { before: "bonus", after: [40, 60, 14, 40, { rarm: "ok", larm: "lost" }, null], undone: [25, 18, 0, { rarm: "lost", larm: "lost" }, "Cleave"], how: "bonus", again: 20 });
});
