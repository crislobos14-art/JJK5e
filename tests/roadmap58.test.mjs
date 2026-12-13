import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../scripts/sealed-ink-events.mjs",import.meta.url),"utf8");
const navigate=Function(source.slice(source.indexOf("function panelNavigation("),source.indexOf("function drawPanelNow("))+";return panelNavigation")();
test("Sealed Ink keyboard wraps visible controls and leaves other shortcuts alone",()=>{
 const actions=[];
 const buttons=[0,1,2,3].map(i=>({disabled:i===1,getAttribute:()=>String(i===0),focus:()=>actions.push(i),click:()=>actions.push("activate")}));
 const run=(key,i,extra={})=>navigate({key,currentTarget:{querySelectorAll:()=>buttons},target:buttons[i],preventDefault(){},stopPropagation(){},...extra});
 run("ArrowLeft",0);run("ArrowRight",3);run("ArrowRight",0);run("End",2);run("Home",3);
 run("Tab",0);run("ArrowRight",0,{ctrlKey:true});run("Enter",2);
 assert.deepEqual(actions,[3,"activate",0,2,"activate",3,"activate",0]);
});
