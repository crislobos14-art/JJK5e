import {JSDOM} from "jsdom";
import assert from "node:assert/strict";
import {openMonitor,openUpgrades} from "../scripts/jjk-monitor.mjs";

const dom=new JSDOM("<main></main>");
const actor={name:"<img src=x>",uuid:"Actor.A",type:"character",hasPlayerOwner:true,isOwner:true,
  system:{attributes:{hp:{value:10,max:12}}},items:[],effects:[{name:"<script>"}]};
let reviews=0,opened=0;
actor.sheet={render(){opened++;}};
const engine={combatInteractionState:()=>({active:true,ce:{value:2,max:8,pending:false}}),
  maintenance:{errors:()=>[{action:"test",message:"<img src=x>",count:1}]},
  cePending:()=>false,findPool:()=>null,
  outdatedItems:async()=>[{item:{name:"<img src=x>",id:"x"},src:{pack:"p",id:"y"}}],
  updateAutomation:async()=>++reviews};
const hooks=new Map();
class ApplicationV2 {
  constructor(){
    this.content=document.createElement("div");
    document.body.append(this.content);
  }
  async render(){this._replaceHTML(await this._renderHTML(),this.content);this.rendered=true;return this;}
  close(){this._onClose();this.content.remove();}
  _onClose(){this.rendered=false;}
  async press(key){
    const el=this.content.querySelector('[data-action="'+key+'"]');
    assert.ok(el && !el.disabled,key);
    await this.constructor.DEFAULT_OPTIONS.actions[key].call(this,{},el);
    await new Promise(resolve=>setTimeout(resolve,5));
  }
}
Object.assign(globalThis,{document:dom.window.document,foundry:{applications:{api:{ApplicationV2}}},
  Hooks:{on(k,cb){hooks.set(k,cb);return cb;},off(k){hooks.delete(k);}},
  game:{actors:[actor],i18n:{lang:"es"},modules:{get:()=>({api:engine})},user:{isGM:true}}});
const monitor=await openMonitor();
assert.equal(monitor.content.querySelectorAll("article").length,1);
assert.equal(monitor.content.querySelector("img,script"),null);
await monitor.press("sheet");
assert.equal(opened,1);
await monitor.press("issues");
assert.equal(monitor.content.querySelectorAll("article").length,0);
actor.system.attributes.hp.value=0;
await monitor.press("refresh");
assert.equal(monitor.content.querySelectorAll("article").length,1);
game.user.isGM=false;
hooks.get("updateUser")();
assert.equal(hooks.size,0);
assert.equal(monitor.rendered,false);
game.user.isGM=true;
const inspector=await openUpgrades();
assert.equal(inspector.content.querySelector("img"),null);
await inspector.press("scan");
assert.equal(reviews,0);
await inspector.press("review");
assert.equal(reviews,1);
game.user.isGM=false;
hooks.get("updateUser")();
assert.equal(inspector.rendered,false);
assert.equal(hooks.size,0);
dom.window.close();
console.log("GM monitor and migration controls OK");
