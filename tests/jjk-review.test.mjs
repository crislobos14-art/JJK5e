import test from "node:test";
import assert from "node:assert/strict";
import {catalogue,lookup,compactTests} from "../tools/jjk-review.mjs";

test("Review finds variants and exact IDs without dumping compendium text",()=>{
  const docs=catalogue();
  const rows=lookup(docs,"ALLy Alterátion",2).split("\n");
  assert.equal(rows[0],"6 coincidencias");
  assert.equal(rows.at(-1),"… +4");
  assert.equal(rows.length,4);
  const hit=lookup(docs,"PDD97g8ETyVvBxYc");
  assert.match(hit,/1 coincidencias\nTransfiguration .*save:con EM:1/);
  assert.throws(()=>lookup(docs,"  "),/Falta/);
});

test("Compact test output keeps the failing assertion and removes successful cases",()=>{
  const tap="ok 1 - success\nnot ok 2 - foo\n  error: |\n    expected 0\n# tests 2\n# pass 1\n# fail 1";
  const result=compactTests(tap,1);
  assert.match(result,/not ok 2 - foo/);
  assert.match(result,/expected 0/);
  assert.doesNotMatch(result,/success/);
  assert.equal(compactTests("ok 1 - foo\n# tests 1\n# pass 1",0),"# tests 1\n# pass 1");
});
