// Integridad estructural. Las cifras de las reglas se revisan aparte con check-description-numbers.
import fs from "node:fs";
import { pathToFileURL } from "node:url";

export function auditContent(packs) {
  const errors = [], roots = new Set(), ids = new Set();
  const features=new Set(), classes=new Set();
  const norm=value=>String(value).toLowerCase().replace(/[^a-z0-9]/g,"");
  const counts = { prerequisites:0, bindings:0, documents:0, activities:0, costs:0, advancements:0, links:0, reversals:0, effects:0, tables:0 };
  for (const [pack, rows] of Object.entries(packs)) for (const row of rows) {
    const key = pack + "." + row._id;
    if (!row._id || ids.has(key)) errors.push(key+" · identificador ausente o duplicado");
    ids.add(key);
    features.add(norm(row.name));
    if (row.type==="class") classes.add(row.system.identifier);
    const root = row.flags?.jjk5e?.techniqueRoot;
    if (root && roots.has(root)) errors.push(key+" · técnica duplicada "+root);
    if (root) roots.add(root);
  }
  for (const [pack, rows] of Object.entries(packs)) for (const row of rows) {
    counts.documents++;
    const fail = message => errors.push(pack+"/"+row.name+" ("+row._id+") · "+message);
    function link(uuid) {
      if (typeof uuid !== "string" || !uuid.startsWith("Compendium.jjk5e.")) return;
      const [, , name, type, id] = uuid.split(".");
      counts.links++;
      if (!ids.has(name+"."+(id ?? type))) fail("referencia rota "+uuid);
    }
    function checkItem(item) {
      const f = item.flags?.jjk5e ?? {}, acts = item.system?.activities ?? {};
      for (const name of [f.technique,...(f.forTechniques ?? [])]) {
        if (name && !roots.has(name)) fail("técnica desconocida "+name);
      }
      if (f.reversal) {
        counts.reversals++;
        if (!f.technique) fail("reversal sin técnica");
      }
      for (const [field,value] of Object.entries({level:f.level,reversalLevel:f.reversalLevel})) {
        if (value != null && (!Number.isInteger(value) || value<1 || value>20)) fail(field+" fuera de 1–20");
      }
      const effects = new Set((item.effects ?? []).map(e=>e._id));
      counts.effects += effects.size;
      const pre=f.prereq??{};
      for(const [kind,entries] of Object.entries(pre)) {
        if(!["features","classes","prefixes","techniques"].includes(kind))continue;
        for(const value of entries.flat()){
          counts.prerequisites++;
          const ok=kind==="classes"?classes.has(value):kind==="techniques"?roots.has(value):
            kind==="prefixes"?[...features].some(name=>name.startsWith(norm(value))):features.has(norm(value));
          if(!ok)fail("requisito sin destino "+kind+" · "+value);
        }
      }
      if(f.domainActivity && !Object.hasOwn(acts,f.domainActivity))fail("dominio sin actividad "+f.domainActivity);
      for(const field of ["failBy","ceModCaps","activityLevel","dmgScale","trackerUse","activityComponents"]){
        for(const [id,value] of Object.entries(f[field]??{})){
          counts.bindings++;
          if(!Object.hasOwn(acts,id))fail(field+" sin actividad "+id);
          if(field==="failBy")for(const tier of value){
            if(!(tier.by>0) || !tier.effects?.length || tier.effects.some(e=>!effects.has(e)))fail("umbral o efecto inválido "+id);
          }
          if(field==="dmgScale" && value.some(([level],k)=>!Number.isInteger(level)||level<0||level>20||
            (k>0 && level<=value[k-1][0])))fail("escalado desordenado "+id);
        }
      }
      for (const [id,act] of Object.entries(acts)) {
        counts.activities++;
        if (id!==act._id || !act.type) fail("actividad inválida "+id);
        for (const effect of act.effects ?? []) if (effect._id && !effects.has(effect._id)) fail(id+" apunta a efecto ausente "+effect._id);
      }
      for (const field of ["ceCosts","ceSteps"]) for (const [id,cost] of Object.entries(f[field] ?? {})) {
        counts.costs++;
        if (!Object.hasOwn(acts,id) || !Number.isFinite(cost) || cost<0) fail(field+" inválido "+id);
      }
      for (const adv of Object.values(item.system?.advancement ?? {})) {
        counts.advancements++;
        if (adv.level != null && (!Number.isInteger(adv.level) || adv.level<0 || adv.level>20)) fail("nivel de avance "+adv.level);
        for (const grant of adv.configuration?.items ?? []) link(grant.uuid ?? grant);
      }
    }
    checkItem(row);
    for (const embedded of row.items ?? []) checkItem(embedded);
    if (row.results) {
      counts.tables++;
      const spans = row.results.map(r=>r.range).sort((a,b)=>a[0]-b[0]);
      for (const result of row.results) link(result.documentUuid);
      for (const [i,[lo,hi]] of spans.entries()) {
        if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo>hi || (i && lo!==spans[i-1][1]+1)) fail("rango discontinuo o solapado "+lo+"–"+hi);
      }
      const die = /^1?d(\d+)$/i.exec(row.formula);
      if (die && (spans[0]?.[0]!==1 || spans.at(-1)?.[1]!==Number(die[1]))) fail("cobertura incompleta de "+row.formula);
    }
  }
  return {counts, errors};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const packs = {};
  for (const {name,type} of JSON.parse(fs.readFileSync("module.json","utf8")).packs) {
    if (type==="JournalEntry") continue;
    const rows = JSON.parse(fs.readFileSync("data/"+name+".json","utf8")).documents;
    if (!rows.length) throw Error("Compendio vacío "+name);
    packs[name]=rows;
  }
  const report=auditContent(packs);
  console.log(JSON.stringify(report,null,2));
  if (report.errors.length) process.exitCode=1;
}
