import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { automationNote, noteKey } from "../scripts/jjk5e-technique-notes.mjs";
import { sheetIndex, matchingEntries } from "../scripts/sealed-ink-workspace.mjs";

test("2.98 | busca por actividad, tipo, técnica y nombre sin depender de las tildes",()=>{
  globalThis.game={i18n:{lang:"es",has:()=>true,localize:()=>"Dote"}};
  const items=[{id:"a",name:"Luz",type:"feat",flags:{jjk5e:{technique:"Dark and Light",reversal:true}},
    system:{activities:new Map([["1",{name:"Expansión"}]])}},
    {id:"b",name:"Ritual",type:"feat",system:{activities:{a:{name:"Acción adicional"}}}}];
  items.push({id:"oculto",isHidden:true,name:"No visible"});
  items[0].system.activities.set("2",{name:"Secreta",isHidden:true});
  const index=sheetIndex({items});
  assert.equal(matchingEntries(index,"secreta").length,0);
  assert.deepEqual(matchingEntries(index,"  expansion DARK inversión dote ").map(r=>r.id),["a"]);
  assert.deepEqual(matchingEntries(index,"ritual ACCION").map(r=>r.id),["b"]);
  assert.equal(matchingEntries(index," ").length,2);
  assert.equal(matchingEntries(index,"ausente").length,0);
});

test("2.98 | notas traducidas sin colisiones ni cambios en cifras",()=>{
  const notes=new Map();
  const numbers=text=>(text.match(/\d+/g)??[]).sort();
  for (const pack of ["class-features","feats","equipment","races","shikigami"]) {
    const rows=JSON.parse(fs.readFileSync(new URL("../data/jjk5e-"+pack+".json",import.meta.url),"utf8")).documents;
    for (const row of rows) {
      const note=row.flags?.jjk5e?.automationNotes;
      if(!note)continue;
      const key=noteKey(note);
      if(notes.has(key))assert.equal(notes.get(key),note);
      notes.set(key,note);
      const es=automationNote(note,"es-CL");
      assert.notEqual(es,note,row.name);
      assert.deepEqual(numbers(es),numbers(note),row.name);
      assert.equal(automationNote(note,"en"),note);
    }
  }
  assert.ok(notes.size>=167);
  assert.equal(automationNote("Custom note","es"),"Custom note");
});
