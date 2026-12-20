import test from "node:test";
import assert from "node:assert/strict";
import { auditContent } from "../tools/audit-content.mjs";

test("Auditoría | distingue actividades por objeto, incluidos los de una invocación", () => {
  const item = { _id:"i", name:"Objeto", flags:{jjk5e:{ceCosts:{a:1}}},
    system:{activities:{a:{_id:"a",type:"attack",effects:[{_id:"e"}]}}},effects:[{_id:"e"}] };
  const other = structuredClone(item);
  other.system.activities={};
  const packs = { items:[item], actors:[{_id:"s",name:"Invocación",items:[other]}] };
  assert.match(auditContent(packs).errors.join(), /Invocación.*ceCosts/);
  other.system.activities=item.system.activities;
  assert.deepEqual(auditContent(packs).errors,[]);
  other.effects=[];
  assert.match(auditContent(packs).errors.join(), /efecto ausente/);
});

test("Auditoría | detecta problemas de progresión, técnica, tablas y compendios", () => {
  const packs = { feats:[{_id:"x",name:"Dote",flags:{jjk5e:{reversal:true,technique:"Desconocida"}},
    system:{advancement:{a:{level:21,configuration:{items:[{uuid:"Compendium.jjk5e.feats.Item.y"}]}}}}}],
    tables:[{_id:"t",name:"Tabla",formula:"1d6",results:[{range:[1,2]},{range:[2,5]}]}] };
  const errors=auditContent(packs).errors.join();
  for (const pattern of [/desconocida/, /nivel de avance/, /referencia rota/, /solapado/, /incompleta/])
    assert.match(errors,pattern);
});

test("Auditoría | detecta requisitos, efectos de margen y escalados sin destino",()=>{
  const row={_id:"test",name:"Prueba",flags:{jjk5e:{
    prereq:{features:[["ausente"]],classes:["desconocida"]},
    failBy:{a:[{by:5,effects:["x"]}]},dmgScale:{a:[[3,"1d6"],[1,"1d4"]]},
    activityLevel:{b:3},ceCosts:{a:-1}
  }},system:{activities:{a:{_id:"a",type:"save"}}}};
  const {errors}=auditContent({feats:[row]});
  for(const pattern of [/ausente/,/desconocida/,/efecto inválido/,/desordenado/,/sin actividad/,/ceCosts/])
    assert.match(errors.join(),pattern);
});
