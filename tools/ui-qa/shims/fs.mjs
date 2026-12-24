// Browser stand-in for node:fs used by tests/harness/foundry-mock.mjs: files are embedded at build time.
import files from "virtual:files";
const find = (p) => { const key = Object.keys(files).find((k) => String(p).replace(/\\/g, "/").replace(/\/\.\//g, "/").endsWith(k)); if (!key) throw new Error("ui-qa: no embedded file " + p); return files[key]; };
export const readFileSync = (p) => find(p);
/** Names of the embedded files of a folder. */
export const readdirSync = (p) => { const dir = /([\w-]+)\/?$/.exec(String(p).replace(/\\/g, "/"))?.[1]; return Object.keys(files).filter((k) => k.startsWith(dir + "/")).map((k) => k.slice(dir.length + 1)); };
export default { readFileSync, readdirSync };
