/**
 * The six characters that every release goes through (3.58): what a real sheet has at that level, and nothing else. The class gives what
 * its advancement grants up to that level, the technique what its manual page gives, and the feats are the ones of the build.
 * The module knows nothing about them: they only live in the tests.
 */
export const HEROES = {
  A: { name: "Dark and Light", cls: "Warrior", technique: "Dark and Light", level: 8, feats: ["Immense Cursed Energy", "Irradiated Light", "Defensive Constructs"], background: "Genius", scores: { str: 16, dex: 14, con: 14, int: 10, wis: 10, cha: 20 }, ce: 18 },
  B: { name: "Vengeful Spirit", cls: "Warrior", technique: "Vengeful Spirit Manipulation", level: 11, feats: ["Partial Manifestation Versatility", "Technique Storage", "Reverse Cursed Technique"], scores: { str: 18, dex: 14, con: 16, int: 10, wis: 10, cha: 18 } },
  C: { name: "Support Specialist", cls: "Support Specialist", technique: "Heart Catch", level: 5, feats: [], scores: { str: 8, dex: 14, con: 14, int: 14, wis: 20, cha: 10 } },
  D: { name: "Ten Shadows", cls: "Shikigami User", technique: "Ten Shadows", level: 11, feats: [], scores: { str: 12, dex: 16, con: 14, int: 12, wis: 20, cha: 10 } },
  E: { name: "Limitless", cls: "Strategist", technique: "Limitless", level: 11, feats: [], stages: [[1, "Six Eyes (Dormant)"], [6, "Six Eyes (Stirring)"], [14, "Six Eyes (Awakened)"]], scores: { str: 10, dex: 16, con: 14, int: 14, wis: 20, cha: 10 } },
  F: { name: "Blood Manipulation", cls: "Scout", technique: "Blood Manipulation", level: 11, feats: [], scores: { str: 10, dex: 18, con: 18, int: 10, wis: 18, cha: 10 } }
};

/** Source for a scene of scene.mjs: `hero("A", { level, feats, ce, flags })` → [actor, enemy]; `every(actor)` → its activities. */
export const PARTY = `const HERO = ${JSON.stringify(HEROES)}; const ALL = Object.fromEntries(["feats", "techniques", "class-features", "classes", "backgrounds", "races", "equipment"].map(p => [p, docs(p)]));
  const byId = new Map(Object.values(ALL).flat().map(d => [d._id, d]));
  const sheet = (letter, o = {}) => { const h = HERO[letter], level = o.level ?? h.level, cls = structuredClone(ALL.classes.find(d => d.name === h.cls)); cls.system.levels = level;
    const granted = Object.values(cls.system.advancement).filter(x => x.type === "ItemGrant" && (x.level ?? 1) <= level).flatMap(x => x.configuration.items).map(i => byId.get(i.uuid.split(".").at(-1))).filter(d => d && !d.flags?.jjk5e?.cePool);
    const technique = ALL.techniques.filter(d => d.flags?.jjk5e?.technique === h.technique && (Number(d.flags.jjk5e.level) || 0) <= level && (!/Reversal/.test(d.name) || o.reversals)); const root = ALL.techniques.find(d => d.name === "Innate Technique: " + h.technique);
    const feats = [...h.feats, ...(h.stages ?? []).filter(([from]) => from <= level).slice(-1).map(([, n]) => n), ...(o.feats ?? [])].map(n => ALL.feats.find(d => d.name === n && (!d.flags.jjk5e.forTechniques || d.flags.jjk5e.forTechniques.includes(h.technique))) ?? ALL["class-features"].find(d => d.name === n) ?? n);
    const names = new Set(), items = [cls, ...granted, ...(root ? [root] : []), ...technique, ...feats, ...(h.background ? ALL.backgrounds.filter(d => d.name === h.background) : [])].filter(d => { const n = d.name ?? d; if (names.has(n)) return false; names.add(n); return true; }).map(d => typeof d === "string" ? d : structuredClone(d));
    const cemod = Math.floor((Math.max(h.scores.wis, h.scores.cha) - 10) / 2), prof = 1 + Math.ceil(level / 4), ability = h.scores.cha > h.scores.wis ? "cha" : "wis";
    return { name: h.name, level, ce: o.ce ?? h.ce ?? level + cemod + prof, items, system: { abilities: Object.fromEntries(Object.entries(h.scores).map(([k, value]) => [k, { value }])), attributes: { prof, spellcasting: ability, hp: { value: 80, max: 80 } }, details: { level } }, flags: { jjk5e: { technique: h.technique, ...(o.flags ?? {}) } } }; };
  const hero = (letter, o = {}) => { const a = addCharacter(w, sheet(letter, o)); w.foundryExtra.placeToken(a, { x: 1000, y: 1000 }); const e = addTarget(w, { name: "Enemy", hp: 900, ac: 13 }); w.foundryExtra.placeToken(e, { x: 1100, y: 1000, disposition: -1 }); w.foundryExtra.openCanvas(); w.foundryExtra.autoDialogs(); w.foundryExtra.target(e); return [a, e]; };
  const every = a => [...a.items].flatMap(i => [...(i.system.activities?.values?.() ?? [])]), of = (a, item) => a.items.find(i => i.name === item || i.name.startsWith(item)), on = (a, item, name) => [...(of(a, item)?.system.activities?.values?.() ?? [])].find(x => x.name.startsWith(name)), left = a => ceOf(a).value;
  /** Every activity of the sheet, one for each turn of a combat, with the energy that the character has. What was refused says why. */
  const play = async (letter, o = {}) => { const [a, e] = hero(letter, o), c = await w.startCombat(a, e), out = { used: 0, refused: 0, over: [] }, max = ceOf(a).max; await calm();
    for (const x of every(a)) { if (!a.items.get(x.item.id)) continue; do { await c.next(); await calm(2); } while (c.combatant?.actor !== a);
      const pool = [...a.items].find(i => i.flags?.jjk5e?.cePool); await pool.update({ "system.uses.spent": 0 }); if (hp(a) < 40) await a.update({ "system.attributes.hp.value": 80 }); w.foundryExtra.target(e); w.dice.length = 0; const before = left(a);
      const r = await x.use({}, { configure: false }, {}); await calm(4); const now = left(a); if (r || now < before) out.used++; else out.refused++; if (now < 0 || now > max) out.over.push([x.item.name, x.name, now, max]); }
    await c.end(); await calm(8); for (const x of [...w.game.actors]) if (x.flags?.jjk5e?.domainState?.open) await api.closeDomain(x); await calm(8); out.zones = [...w.foundryExtra.scene.regions].filter(r => r.flags?.jjk5e?.domain).length;
    for (const tk of [...w.foundryExtra.scene.tokens]) await tk.delete?.(); return out; };`;
