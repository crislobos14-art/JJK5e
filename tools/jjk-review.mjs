#!/usr/bin/env node
/** Short, local-only queries for the team. No source dumps, network or generated index. */
import {readFileSync,readdirSync} from "node:fs";
import {spawnSync} from "node:child_process";
import {fileURLToPath,pathToFileURL} from "node:url";
import {techniqueComponents} from "../scripts/jjk5e-rules.mjs";
import {tableActivities,spellRange} from "../scripts/jjk5e-creativity.mjs";

const root=new URL("../",import.meta.url);
const json=path=>JSON.parse(readFileSync(new URL(path,root),"utf8"));
const matchKey=s=>String(s??"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const suites={
  mesa:["mesa-212","health-table","table-2502","tokyo-212","inspiration-212","mindsets-212","transfig-pool","strategist-creativity"],
  calendario:["tokyo-212","health-table","table-2502","mesa-212"],
  tecnicas:["innate-spells","spellbook-components","strategist-creativity","transfig-pool","mesa-212"],
  recorrido:["smoke-all"]
};

export function catalogue() {
  const docs=[];
  const manifest=json("module.json");
  for (const {type,name} of manifest.packs) {
    if (type!=="Item") continue;
    for (const raw of json("data/"+name+".json").documents) {
      const doc=tableActivities(raw);
      docs.push({pack:name,doc});
    }
  }
  return docs;
}
export function lookup(docs,query,limit=12) {
  const q=matchKey(query);
  if (!q) throw Error("Falta el nombre de la técnica o el ID");
  const hits=[];
  for (const {doc:d,pack} of docs) {
    const f=d.flags?.jjk5e??{};
    const byName=matchKey(d.name)===q || matchKey(d._id)===q;
    const group=matchKey(f.technique)===q;
    const contains=matchKey(d.name).includes(q);
    const acts=Object.entries(d.system.activities??{});
    if (!acts.length && (byName||group||contains)) hits.push([byName?0:2,pack+" "+d._id+" "+d.name]);
    for (const [id,a] of acts) {
      const exact=matchKey(id)===q || matchKey(a.name)===q;
      if (!byName && !exact && !group && !contains && !matchKey(a.name).includes(q)) continue;
      const r=spellRange(d,a);
      const {properties:props}=techniqueComponents(d,a);
      const components=["vocal","somatic","material","concentration"].map((k,i)=>props.has(k)?"VSMC"[i]:"").join("");
      const price=f.ceCosts?.[id];
      const details=[a.type,a.activation?.type,r?.units && (r.value??"")+r.units,components,
        a.save?.ability?.length && "save:"+[a.save.ability].flat().join("/"),price!=null && "EM:"+price].filter(Boolean).join(" ");
      hits.push([exact?0:byName?1:group?2:3,[d.name, a.name===d.name?"":a.name,details,id].filter(Boolean).join(" · ")]);
    }
  }
  hits.sort((a,b)=>a[0]-b[0]);
  return [hits.length+" coincidencias",...hits.slice(0,limit).map(t=>t[1]),...(hits.length>limit?["… +"+(hits.length-limit)]:[])].join("\n");
}
export function compactTests(stdout,code) {
  const lines=stdout.split(/\r?\n/);
  const summary=lines.filter(l=>/^(?:# |ℹ )(?:tests|pass|fail|skipped|duration_ms)\s/.test(l)).slice(-5);
  const failures=lines.filter(l=>/^(?:not ok |✖ |\s*(?:error:|[\w.]*Error\b|at .*\/tests\/))/.test(l));
  const detail=code!==0 ? (failures.length?failures:lines.filter(Boolean)).slice(0,14) : [];
  if (code!==0) {
    const start=lines.findIndex(l=>/^\s*error:\s*[|>]$/.test(l));
    if (start>=0) detail.push(...lines.slice(start+1,start+7).filter(Boolean));
  }
  return [...detail,...summary].map(s=>s.slice(0,220)).join("\n");
}
function main([cmd,...args]) {
  if (cmd==="buscar") console.log(lookup(catalogue(),args.join(" ")));
  else if (cmd==="probar" && (Object.hasOwn(suites,args[0]) || args[0]==="todo")) {
    const files=args[0]==="todo"?readdirSync(new URL("tests/",root)).filter(f=>f.endsWith(".test.mjs")).map(f=>"tests/"+f):suites[args[0]].map(x=>"tests/"+x+".test.mjs");
    const result=spawnSync(process.execPath,["--test","--test-reporter=tap",...files],
      {cwd:fileURLToPath(root),encoding:"utf8",maxBuffer:32*1024*1024});
    if (result.error) throw result.error;
    console.log(compactTests(result.stdout+"\n"+result.stderr,result.status));
    process.exitCode=result.status??1;
  } else if (cmd==="estado") {
    const docs=catalogue(), manifest=json("module.json");
    console.log("JJK5e",manifest.version,"·",manifest.packs.length,"compendios ·",manifest.relationships.requires.length,"módulos requeridos");
    console.log(docs.length,"entradas ·",docs.reduce((n,{doc})=>n+Object.keys(doc.system.activities??{}).length,0),"actividades normalizadas ·",
      docs.filter(({doc})=>doc.flags?.jjk5e?.domainActivity).length,"dominios");
  } else {
    console.log("node tools/jjk-review.mjs estado | buscar <nombre o ID> | probar mesa|calendario|tecnicas|recorrido|todo");
    if (cmd) process.exitCode=2;
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) main(process.argv.slice(2));
