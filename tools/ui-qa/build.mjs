// node tools/ui-qa/build.mjs  -> tools/ui-qa/out/ (git-ignored). Uses the esbuild already on this machine.
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const here = path.dirname(new URL(import.meta.url).pathname);
const root = path.resolve(here, "../..");
const require = createRequire(import.meta.url);
const esbuild = require(process.env.ESBUILD ?? "/opt/npm-tools/node_modules/esbuild");
const files = {};
for (const f of readdirSync(path.join(root, "scripts"))) if (/\.(m?js)$/.test(f)) files["scripts/" + f] = readFileSync(path.join(root, "scripts", f), "utf8");
mkdirSync(path.join(here, "out"), { recursive: true });
await esbuild.build({
  entryPoints: [path.join(here, "entry.mjs")], bundle: true, format: "esm", splitting: true, outdir: path.join(here, "out"),
  platform: "browser", logLevel: "warning",
  alias: { "node:fs": path.join(here, "shims/fs.mjs"), "node:vm": path.join(here, "shims/vm.mjs"),
    "node:path": path.join(here, "shims/path.mjs"), "node:url": path.join(here, "shims/url.mjs") },
  plugins: [{ name: "files", setup(b) {
    b.onResolve({ filter: /^virtual:files$/ }, () => ({ path: "files", namespace: "virtual" }));
    b.onLoad({ filter: /.*/, namespace: "virtual" }, () => ({ contents: "export default " + JSON.stringify(files), loader: "js" }));
  } }]
});
console.log("ui-qa bundle ok");
