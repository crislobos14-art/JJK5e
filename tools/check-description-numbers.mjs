#!/usr/bin/env node
// Compares each technique's activity data with the numbers in its own description, which is the
// manual's text: CE costs, damage dice and saving throw abilities. Known, reviewed differences live
// in tools/description-numbers-allow.json with the reason. Exit code 1 on any new difference.
import fs from "node:fs";

const ABILITY = { str: "strength", dex: "dexterity", con: "constitution", int: "intelligence", wis: "wisdom", cha: "charisma" };
const allow = JSON.parse(fs.readFileSync(new URL("./description-numbers-allow.json", import.meta.url), "utf8"));
const allowed = new Set(Object.keys(allow));
const text = (html) => String(html ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;| /g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");

const findings = [];
for (const pack of ["jjk5e-techniques","jjk5e-feats","jjk5e-class-features","jjk5e-equipment","jjk5e-backgrounds","jjk5e-races","jjk5e-classes"]) {
  for (const item of JSON.parse(fs.readFileSync(`data/${pack}.json`, "utf8")).documents) {
    const desc = text(item.system?.description?.value);
    const lower = desc.toLowerCase();
    const ceNumbers = new Set([...desc.matchAll(/(\d+)\s*(?:(?:additional|extra|more|bonus)\s+)?(?:CE|cursed energy|RCE)\b/gi)].map((m) => Number(m[1])));
    const dice = new Set([...lower.matchAll(/(\d+)d(\d+)/g)].map((m) => `${m[1]}d${m[2]}`));
    const dieSizes = new Set([...lower.matchAll(/\d*d(\d+)/g)].map((m) => m[1]));
    const costs = item.flags?.jjk5e?.ceCosts ?? {};
    for (const [id, activity] of Object.entries(item.system?.activities ?? {})) {
      const where = `${item.name} | ${activity.name}`;
      const fixed=[...desc.matchAll(/\bDC\s+(\d+)\s+(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw/gi)];
      if (fixed.length===1 && activity.type==="save" && Object.keys(item.system.activities).length===1 &&
          (activity.save?.dc?.calculation || Number(activity.save?.dc?.formula)!==Number(fixed[0][1]) ||
           !activity.save?.ability?.some(a=>ABILITY[a]===fixed[0][2].toLowerCase())))
        findings.push({key:`${item._id}.${id}.fixed`,where,what:"Fixed save differs from description"});
      const cost = Number(costs[id]);
      if (Number.isFinite(cost) && cost > 0 && ceNumbers.size && !ceNumbers.has(cost))
        findings.push({ key: `${item._id}.${id}.ce`, where, what: `CE ${cost} not in description (${[...ceNumbers].join(", ")})` });
      for (const part of activity.damage?.parts ?? []) {
        if (!part.denomination || part.custom?.enabled) continue;
        const die = part.number ? `${part.number}d${part.denomination}` : null;
        if (die && dice.size && !dice.has(die) && !dieSizes.has(String(part.denomination)))
          findings.push({ key: `${item._id}.${id}.dice.${die}`, where, what: `${die} not in description (${[...dice].join(", ")})` });
      }
      for (const ability of activity.save?.ability ?? []) {
        // A "cursed energy saving throw" uses the caster's CE ability, which the module resolves per actor.
        const ceSave = /cursed energy sav|ce sav/.test(lower) && ["int", "wis", "cha"].includes(ability);
        const named = lower.includes(ABILITY[ability]) || new RegExp(`\\b${ability}\\b\\.?\\s*sav`).test(lower);
        if (ABILITY[ability] && !ceSave && !named)
          findings.push({ key: `${item._id}.${id}.save.${ability}`, where, what: `${ABILITY[ability]} save not named in description` });
      }
    }
  }
}
const fresh = findings.filter((f) => !allowed.has(f.key));
const stale = [...allowed].filter((k) => !findings.some((f) => f.key === k));
if (process.argv.includes("--list")) for (const f of findings) console.log(`${f.key}\t${f.where}\t${f.what}`);
for (const f of fresh) console.error(`NEW: ${f.where}: ${f.what} [${f.key}]`);
for (const k of stale) console.error(`STALE allow entry (no longer differs): ${k}`);
console.log(JSON.stringify({ differences: findings.length, allowed: allowed.size, fresh: fresh.length, stale: stale.length }));
process.exit(fresh.length || stale.length ? 1 : 0);
