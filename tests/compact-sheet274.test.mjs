import test from "node:test";
import assert from "node:assert/strict";
import {enhanceNativeSpellbook} from "../scripts/sealed-ink-workspace.mjs";

class Node {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.listeners={};this.attrs={};}
 append(...nodes){this.children.push(...nodes);}
 prepend(n){this.children.unshift(n);n.parent=this;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 querySelector(q){return this.children.find(n=>"."+n.className===q);}
 replaceWith(n){this.parent.children[0]=n;n.parent=this.parent;}
 remove(){this.parent.children=[];}
 async click(){await this.listeners.click({preventDefault(){},stopPropagation(){}});}
}
test("Compact spellbook · controls, actor isolation, permission changes and refresh",async()=>{
 const oldGame=globalThis.game, oldDoc=globalThis.document;
 try{
  const calls=[];
  const api=Object.fromEntries(["openPanel","openReversals","openBreakthroughs","syncTechniqueNow"].map(k=>[k,(a,...args)=>calls.push([k,a.uuid,...args])]));
  globalThis.game={i18n:{lang:"es"},modules:new Map([["jjk5e",{api}]])};
  globalThis.document={createElement:tag=>new Node(tag)};
  const actor={uuid:"Actor.a",isOwner:true,type:"character",flags:{jjk5e:{technique:"Limitless"}},items:[]};
  const app={actor}, spells=new Node("div");
  const draw=()=>{enhanceNativeSpellbook(app,{querySelector:()=>spells});return spells.children[0];};
  const first=draw();
  assert.equal(first.dataset.folded,"true");
  assert.equal(first.children.some(n=>n.tagName==="DETAILS"),false);
  const [toggle,rct,rev,bt]=first.children[0].children;
  assert.equal(toggle.attrs["aria-expanded"],"false");
  await toggle.click();assert.equal(first.dataset.folded,"false");
  await rct.click();await rev.click();await bt.click();
  assert.deepEqual(calls,[["openPanel","Actor.a","body"],["openReversals","Actor.a"],["openBreakthroughs","Actor.a"]]);
  game.i18n.lang="en";
  const next=draw();
  assert.equal(next.dataset.folded,"false");
  assert.equal(spells.children.length,1);
  await next.children[0].children[0].click();assert.equal(next.dataset.folded,"true");
  await next.children[0].children[0].click();
  app.actor={...actor,uuid:"Actor.b"};
  assert.equal(draw().dataset.folded,"true");
  await rev.click();assert.equal(calls.length,3);
  app.actor.isOwner=false;draw();assert.equal(spells.children.length,0);
 }finally{globalThis.game=oldGame;globalThis.document=oldDoc;}
});
