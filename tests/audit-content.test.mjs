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
