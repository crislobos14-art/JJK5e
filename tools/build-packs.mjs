// Compile src/packs/<pack>/*.json into LevelDB packs/<pack> with the official Foundry CLI.
import { compilePack } from "@foundryvtt/foundryvtt-cli";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { tableActivities } from "../scripts/jjk5e-creativity.mjs";

const SRC = "src/packs";
const OUT = "packs";
fs.rmSync(OUT, { recursive: true, force: true });
const manifest = JSON.parse(fs.readFileSync("module.json", "utf8"));
const declared = new Set(manifest.packs.map((p) => p.name));
const temp = fs.mkdtempSync(path.join(os.tmpdir(),"jjk-packs-"));
try {
  for (const name of fs.readdirSync(SRC)) {
    if (!declared.has(name)) throw new Error(`src/packs/${name} is not declared in module.json`);
    let source=path.join(SRC,name);
    if (["jjk5e-class-features","jjk5e-techniques"].includes(name)) {
      const stage=path.join(temp,name);
      fs.mkdirSync(stage);
      for (const file of fs.readdirSync(source).filter(f=>f.endsWith(".json"))) {
        const document=JSON.parse(fs.readFileSync(path.join(source,file),"utf8"));
        fs.writeFileSync(path.join(stage,file),JSON.stringify(tableActivities(document)));
      }
      source=stage;
    }
    await compilePack(source, path.join(OUT, name), { log: false });
    console.log(`packed ${name}`);
  }
} finally { fs.rmSync(temp,{recursive:true,force:true}); }
for (const name of declared) {
  if (!fs.existsSync(path.join(OUT, name))) throw new Error(`pack ${name} was not built`);
}
