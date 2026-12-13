import test from "node:test";
import assert from "node:assert/strict";
test("Foundry report excludes skips and records the environment",async()=>{
 const old=globalThis.Hooks;
 try {
  globalThis.Hooks={on(){},once(){}};
  const {testCounts,reportHtml,testEnvironment}=await import("../scripts/jjk5e-selftest.mjs");
  const rows=[{ok:true},{ok:true,skipped:true},{ok:false,error:"<bad>"}];
  assert.deepEqual(testCounts(rows),{passed:1,failed:1,skipped:1});
  assert.match(reportHtml(rows),/1\/3/);
  assert.match(reportHtml(rows),/&lt;bad&gt;/);
  const env=testEnvironment({version:"14",system:{id:"dnd5e",version:"6"},modules:new Map([["dae",{active:true,version:"demo"}]])});
  assert.match(env,/dae demo/);assert.match(env,/midi-qol off/);
 } finally {globalThis.Hooks=old;}
});
