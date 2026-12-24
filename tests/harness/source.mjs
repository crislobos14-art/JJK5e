/** The text of jjk5e.js together with the parts that were taken out of it (3.52), for the tests that check how something is written. */
import fs from "node:fs";
const at = (file) => new URL(`../../scripts/${file}`, import.meta.url), read = (file) => fs.readFileSync(at(file), "utf8").replace(/\r\n/g, "\n");
export const PARTS = fs.readdirSync(at("")).filter((file) => /^jjk5e-[\w-]+\.mjs$/.test(file) && read(file).includes("Taken out of jjk5e.js in 3.52"));
export const mainSource = () => [read("jjk5e.js"), ...PARTS.map((file) => read(file).replace(/^export /gm, ""))].join("\n");
