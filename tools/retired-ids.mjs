#!/usr/bin/env node
/**
 * Activities and effects that a published version had and the current one no longer has: scripts/jjk5e-retired.mjs.
 * The updater of characters removes them without asking; anything else that is not in the compendium was added by the table.
 *   node tools/retired-ids.mjs            adds what the last releases retired (needs the tags: git fetch --tags)
 *   node tools/retired-ids.mjs --all      reads every release again
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const FILE = new URL("../scripts/jjk5e-retired.mjs", import.meta.url), PACKS = ["techniques", "feats", "class-features", "equipment", "races", "backgrounds"];
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "ignore"] });
export const idsOf = (documents, into = new Set()) => {
  for (const doc of documents ?? []) { for (const id of Object.keys(doc.system?.activities ?? {})) into.add(id); for (const e of doc.effects ?? []) if (e?._id) into.add(e._id); }
  return into;
};
const now = new Set(), seen = new Set();
for (const pack of PACKS) idsOf(JSON.parse(fs.readFileSync(new URL(`../data/jjk5e-${pack}.json`, import.meta.url), "utf8")).documents, now);
if (fs.existsSync(FILE)) for (const id of (await import(FILE.href)).RETIRED) seen.add(id);
const tags = git("tag", "--sort=-creatordate").trim().split("\n").filter((tag) => /^v\d/.test(tag)), list = process.argv.includes("--all") ? tags : tags.slice(0, 5);
for (const tag of list) for (const pack of PACKS) {
  try { idsOf(JSON.parse(git("show", `${tag}:data/jjk5e-${pack}.json`)).documents, seen); } catch { /* that version did not have the pack */ }
}
const retired = [...seen].filter((id) => !now.has(id)).sort(), rows = [];
for (let i = 0; i < retired.length; i += 10) rows.push(retired.slice(i, i + 10).join(" "));
fs.writeFileSync(FILE, `/** Activities and effects of earlier versions that the compendium no longer has. Written by tools/retired-ids.mjs. */\nexport const RETIRED = new Set(\`\n${rows.join("\n")}\n\`.trim().split(/\\s+/));\n`);
console.log(`${list.length} release(s), ${retired.length} retired id(s)`);
