import test from "node:test";
import assert from "node:assert/strict";
import {matchingRules,evaluateCondition,validCondition} from "../scripts/jjk5e-vow-engine.mjs";
const target={cmp:["target.uuid","==","$target"]};
const hp={cmp:["hp.pct","<=",50]};
test("Missing target is not proof of a vow violation",()=>{
 const v={state:"active",target:"A",watch:[{when:"damageDealt",if:{not:target},then:"alert"}]};
 const check=ctx=>matchingRules(v,"damageDealt",ctx).length;
 assert.equal(check({}),0);
 assert.equal(check({target:{uuid:"A"}}),0);
 assert.equal(check({target:{uuid:"B"}}),1);
 delete v.target;assert.equal(check({target:{uuid:"B"}}),0);
 assert.equal(evaluateCondition({cmp:["target.uuid","!=","A"]},{}),false);
});
test("Compound vows preserve unknown values and genuine zero",()=>{
 assert.equal(evaluateCondition({not:{all:[hp,target]}},{hp:{pct:0}}),false);
 assert.equal(evaluateCondition({any:[hp,target]},{hp:{pct:0}}),true);
 assert.equal(evaluateCondition(hp,{hp:{pct:null}}),false);
 assert.equal(evaluateCondition({not:hp},{hp:{pct:""}}),false);
 for(const invalid of [{all:[]},{any:[]},{not:hp,all:[hp]},{cmp:["hp.pct","in",4]}])assert.equal(validCondition(invalid),false);
 assert.deepEqual(matchingRules({state:"active",watch:[null,{when:"hp",then:"invalid"}]},"hp",{}),[]);
});
