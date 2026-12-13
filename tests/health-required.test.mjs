import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const manifest = JSON.parse(readFileSync(new URL("../module.json",import.meta.url)));
const required = manifest.relationships.requires;
const original = globalThis.Hooks;
globalThis.Hooks = {once(){},on(){}};
const {compatibilityIssues} = await import("../scripts/jjk-setup.mjs");
globalThis.Hooks = original;
const modules = Object.fromEntries(required.map(({id,compatibility})=>[id,{active:true,version:compatibility.minimum}]));
function report(installed, deps=required) {
  return compatibilityIssues({required:deps,modules:installed,foundry:"14.371",dnd5e:"6.1.2"})
    .find(i=>i.id==="required-modules");
}
test("No required alert for healthy minimums or missing optional modules",()=>{
  assert.equal(report(modules),undefined);
  assert.equal(report({...modules,calendaria:{active:true,version:"v1.1.3"}}),undefined);
});
for (const {id} of required) test("Detect missing, inactive and outdated "+id,()=>{
  const current={...modules};
  delete current[id];
  for (const mod of [null,{...modules[id],active:false},{active:true,version:"v0.0.1"}]) {
    if (mod) current[id]=mod;
    const issue=report(current,new Set(required));
    assert.equal(issue?.severity,"error");
    assert.equal(issue.data.list,id);
  }
  current[id]=modules[id];
  assert.equal(report(current),undefined);
});
